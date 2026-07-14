import { Injectable } from '@nestjs/common';
import { EmbeddingService } from '../embedding/embedding.service';
import { QdrantService } from '../embedding/qdrant.service';

export interface RetrievedChunk {
  articleId: string;
  title: string;
  text: string;
  source: string;
  publishedAt: string;
  score: number;
}

@Injectable()
export class RetrievalService {
  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly qdrantService: QdrantService,
  ) {}

  async search(question: string, topK: number = 10): Promise<RetrievedChunk[]> {
    const [queryVector] = await this.embeddingService.embedTexts([question]);

    const results = await this.qdrantService.search(queryVector, topK);

    return results.map((r) => ({
      articleId: r.payload.articleId,
      title: r.payload.title,
      text: r.payload.text,
      source: r.payload.source,
      publishedAt: r.payload.publishedAt,
      score: r.score,
    }));
  }
}
