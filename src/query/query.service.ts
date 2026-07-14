import { Injectable } from '@nestjs/common';
import { RetrievalService } from '../retrieval/retrieval.service';
import { RerankService } from '../rerank/rerank.service';
import { SynthesisService } from './synthesis.service';

@Injectable()
export class QueryService {
  constructor(
    private readonly retrievalService: RetrievalService,
    private readonly rerankService: RerankService,
    private readonly synthesisService: SynthesisService,
  ) {}

  async answer(question: string) {
    // Cast a wide net at the cheap vector-search stage...
    const rawResults = await this.retrievalService.search(question, 15);

    // ...then let the LLM reranker do the expensive, careful reordering.
    const reranked = await this.rerankService.rerank(
      question,
      rawResults,
      'relevance_and_recency',
    );

    // Only the top handful actually go into the synthesis prompt —
    // keeps the prompt focused and avoids diluting it with weak matches.
    const topChunks = reranked.slice(0, 5);

    const result = await this.synthesisService.synthesize(question, topChunks);

    return {
      question,
      answer: result.answer,
      citations: result.citations,
      // Debug view — shows what was available vs what was actually used,
      // useful for spotting cases where synthesis ignored good chunks.
      debug: {
        consideredChunks: topChunks.map((c) => ({
          articleId: c.articleId,
          title: c.title,
          publishedAt: c.publishedAt,
          rerankScore: c.rerankScore,
        })),
      },
    };
  }
}
