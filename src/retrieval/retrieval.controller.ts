import { Controller, Post, Body } from '@nestjs/common';
import { RetrievalService } from './retrieval.service';
import { RerankService } from 'src/rerank/rerank.service';

@Controller('query')
export class RetrievalController {
  constructor(private readonly retrievalService: RetrievalService,
    private readonly rerankService: RerankService
  ) { }

  @Post()
  async query(@Body() body: { question: string; topK?: number }) {
    const rawResults = await this.retrievalService.search(
      body.question,
      body.topK ?? 15,
    );

    const [pureRelevance, withRecency] = await Promise.all([
      this.rerankService.rerank(body.question, rawResults, 'relevance'),
      this.rerankService.rerank(
        body.question,
        rawResults,
        'relevance_and_recency',
      ),
    ]);

    const format = (list: typeof rawResults, scoreKey: string) =>
      list.slice(0, 5).map((c, i) => ({
        rank: i + 1,
        [scoreKey]: (c as any)[scoreKey],
        publishedAt: c.publishedAt,
        source: c.source,
        title: c.title,
      }));

    return {
      question: body.question,
      vectorSearchOnly: format(rawResults, 'score'),
      rerankedPureRelevance: format(pureRelevance, 'rerankScore'),
      rerankedWithRecency: format(withRecency, 'rerankScore'),
    };
  }
}
