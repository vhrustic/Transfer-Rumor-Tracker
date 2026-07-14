import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Article } from '../ingestion/entities/article.entity';
import { EmbeddingService } from './embedding.service';
import { QdrantService } from './qdrant.service';

@Injectable()
export class EmbeddingPipelineService {
  private readonly logger = new Logger(EmbeddingPipelineService.name);

  constructor(
    @InjectRepository(Article)
    private readonly articleRepo: Repository<Article>,
    private readonly embeddingService: EmbeddingService,
    private readonly qdrantService: QdrantService,
  ) { }

  async embedPendingArticles(): Promise<{
    processed: number;
    skipped: number;
  }> {
    const pending = await this.articleRepo.find({
      where: { embeddedAt: IsNull() },
    });

    if (pending.length === 0) {
      return { processed: 0, skipped: 0 };
    }

    // Batch-embed all pending articles in one API call.
    // "One chunk per article" for Phase 2 — chunk text is just the article content.
    const texts = pending.map((a) => a.content);
    const vectors = await this.embeddingService.embedTexts(texts);

    for (let i = 0; i < pending.length; i++) {
      const article = pending[i];
      const vector = vectors[i];

      await this.qdrantService.upsertChunk(article.id, vector, {
        articleId: article.id,
        title: article.title,
        text: article.content,
        source: article.source,
        publishedAt: article.publishedAt.toISOString(),
      });

      article.embeddedAt = new Date();
      await this.articleRepo.save(article);

      this.logger.log(`Embedded article: ${article.title}`);
    }

    return { processed: pending.length, skipped: 0 };
  }
}
