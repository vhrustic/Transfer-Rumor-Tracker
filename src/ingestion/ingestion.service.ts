import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Article } from './entities/article.entity';
import seedData from './fixtures/seed-articles.json';
import { RSS_FEEDS } from './rss-feeds.config';
import Parser from 'rss-parser';

interface SeedArticle {
  source: string;
  title: string;
  content: string;
  publishedAt: string;
  url: string;
}

@Injectable()
export class IngestionService {
  private readonly rssParser = new Parser();

  constructor(
    @InjectRepository(Article)
    private readonly articleRepo: Repository<Article>,
  ) { }

  async seedFromFixture(): Promise<{ inserted: number; skipped: number }> {
    const articles = seedData as SeedArticle[];
    let inserted = 0;
    let skipped = 0;

    for (const item of articles) {
      const existing = await this.articleRepo.findOne({
        where: { title: item.title, source: item.source },
      });

      if (existing) {
        skipped++;
        continue;
      }

      const article = this.articleRepo.create({
        source: item.source,
        title: item.title,
        content: item.content,
        publishedAt: new Date(item.publishedAt),
        url: item.url,
      });

      await this.articleRepo.save(article);
      inserted++;
    }

    return { inserted, skipped };
  }

  async ingestRssFeeds(): Promise<{
    inserted: number;
    skipped: number;
    skippedNoDate: number;
    failedFeeds: string[];
  }> {
    let inserted = 0;
    let skipped = 0;
    let skippedNoDate = 0;
    const failedFeeds: string[] = [];

    for (const feed of RSS_FEEDS) {
      try {
        const parsed = await this.rssParser.parseURL(feed.url);

        for (const item of parsed.items) {
          if (!item.title || !item.link) {
            continue; // malformed entry, not worth failing the whole feed over
          }

          // Real feeds sometimes omit a usable date entirely. Rather than
          // defaulting to "now" (which would silently corrupt every
          // recency/rerank calculation downstream), we skip the item and
          // count it, so you can SEE how often this happens instead of
          // it happening invisibly.
          const dateStr = item.isoDate || item.pubDate;
          if (!dateStr) {
            skippedNoDate++;
            continue;
          }

          const publishedAt = new Date(dateStr);
          if (isNaN(publishedAt.getTime())) {
            skippedNoDate++;
            continue;
          }

          const rawContent =
            item.contentSnippet || item.content || item.summary || '';
          const content = this.stripHtml(rawContent).trim();

          if (!content) {
            continue; // nothing worth embedding
          }

          const wasInserted = await this.saveIfNew({
            source: feed.name,
            title: item.title,
            content,
            publishedAt,
            url: item.link,
          });

          wasInserted ? inserted++ : skipped++;
        }
      } catch (err) {
        console.error(
          `Failed to fetch/parse feed "${feed.name}": ${(err as Error).message}`,
        );
        failedFeeds.push(feed.name);
      }
    }

    return { inserted, skipped, skippedNoDate, failedFeeds };
  }

  // Shared save-with-dedupe logic — pulled out of seedFromFixture so both
  // the seed path and the RSS path use exactly one idempotency rule
  // (match on title + source), rather than two implementations drifting apart.
  private async saveIfNew(data: {
    source: string;
    title: string;
    content: string;
    publishedAt: Date;
    url: string;
  }): Promise<boolean> {
    const existing = await this.articleRepo.findOne({
      where: { title: data.title, source: data.source },
    });

    if (existing) {
      return false;
    }

    const article = this.articleRepo.create(data);
    await this.articleRepo.save(article);
    return true;
  }

  private stripHtml(html: string): string {
    return html
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, ' ')
      .trim();
  }

  async findAll(source?: string): Promise<Article[]> {
    const query = this.articleRepo
      .createQueryBuilder('article')
      .orderBy('article.publishedAt', 'DESC');

    if (source) {
      query.where('article.source = :source', { source });
    }

    return query.getMany();
  }

  async findOne(id: string): Promise<Article | null> {
    return this.articleRepo.findOne({ where: { id } });
  }
}
