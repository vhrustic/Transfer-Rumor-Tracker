import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { QdrantClient } from '@qdrant/js-client-rest';

export interface ChunkPayload {
  articleId: string;
  title: string;
  text: string;
  source: string;
  publishedAt: string; // ISO string — Qdrant payloads are JSON, not native Date
}

@Injectable()
export class QdrantService implements OnModuleInit {
  private readonly logger = new Logger(QdrantService.name);
  private client: QdrantClient;
  private readonly collectionName: string;
  private readonly vectorSize: number;

  constructor() {
    this.client = new QdrantClient({
      url: process.env.QDRANT_URL || 'http://localhost:6333',
    });
    this.collectionName = process.env.QDRANT_COLLECTION || 'transfer_chunks';
    this.vectorSize = parseInt(
      process.env.EMBEDDING_DIMENSIONS || '768',
      10,
    );
  }

  // Runs once when the app boots — makes sure the collection is ready
  // before any request tries to use it.
  async onModuleInit() {
    await this.ensureCollection();
  }

  private async ensureCollection() {
    const collections = await this.client.getCollections();
    const exists = collections.collections.some(
      (c) => c.name === this.collectionName,
    );

    if (!exists) {
      this.logger.log(`Creating Qdrant collection "${this.collectionName}"`);
      await this.client.createCollection(this.collectionName, {
        vectors: {
          size: this.vectorSize,
          distance: 'Cosine', // meaning-similarity, standard choice for text embeddings
        },
      });
    }
  }

  async upsertChunk(
    id: string,
    vector: number[],
    payload: ChunkPayload,
  ): Promise<void> {
    await this.client.upsert(this.collectionName, {
      wait: true,
      points: [
        {
          id,
          vector,
          payload: payload as unknown as Record<string, unknown>,
        },
      ],
    });
  }

  async search(
    vector: number[],
    limit: number = 10,
  ): Promise<Array<{ id: string; score: number; payload: ChunkPayload }>> {
    const result = await this.client.search(this.collectionName, {
      vector,
      limit,
      with_payload: true,
    });

    return result.map((point) => ({
      id: String(point.id),
      score: point.score,
      payload: point.payload as unknown as ChunkPayload,
    }));
  }

  getClient(): QdrantClient {
    return this.client;
  }

  getCollectionName(): string {
    return this.collectionName;
  }
}
