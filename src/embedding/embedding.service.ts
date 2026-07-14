import { Injectable } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';

@Injectable()
export class EmbeddingService {
  private client: GoogleGenAI;
  private readonly model: string;
  private readonly dimensions: number;

  constructor() {
    this.client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    this.model = process.env.EMBEDDING_MODEL || 'gemini-embedding-001';
    this.dimensions = parseInt(process.env.EMBEDDING_DIMENSIONS || '768', 10);
  }

  async embedTexts(texts: string[]): Promise<number[][]> {
    const vectors: number[][] = [];

    for (const text of texts) {
      const response = await this.client.models.embedContent({
        model: this.model,
        contents: text,
        config: {
          outputDimensionality: this.dimensions,
        },
      });

      const values = response.embeddings?.[0]?.values;
      if (!values) {
        throw new Error('Embedding API returned no values for a text');
      }

      vectors.push(this.normalize(values));
    }

    return vectors;
  }

  private normalize(vector: number[]): number[] {
    const magnitude = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
    return magnitude === 0 ? vector : vector.map((v) => v / magnitude);
  }

  async embedText(text: string): Promise<number[]> {
    const [vector] = await this.embedTexts([text]);
    return vector;
  }
}
