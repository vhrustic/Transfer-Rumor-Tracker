import { Injectable, Logger } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { RetrievedChunk } from '../retrieval/retrieval.service';

export interface RerankedChunk extends RetrievedChunk {
  rerankScore: number;
  rerankReasoning: string;
}

type RerankMode = 'relevance' | 'relevance_and_recency';

@Injectable()
export class RerankService {
  private readonly logger = new Logger(RerankService.name);
  private client: GoogleGenAI;
  private readonly model: string;

  constructor() {
    this.client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    this.model = process.env.RERANK_MODEL || 'gemini-2.5-flash';
  }

  async rerank(
    question: string,
    chunks: RetrievedChunk[],
    mode: RerankMode,
  ): Promise<RerankedChunk[]> {
    const prompt = this.buildPrompt(question, chunks, mode);

    const response = await this.client.models.generateContent({
      model: this.model,
      contents: prompt,
      config: {
        temperature: 0, // deterministic scoring, not creative variance
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error('Rerank model returned no text response');
    }

    const scores = this.parseScores(text);

    const scored: RerankedChunk[] = chunks.map((chunk) => {
      const match = scores.find((s) => s.id === chunk.articleId);
      return {
        ...chunk,
        rerankScore: match?.score ?? 0,
        rerankReasoning: match?.reasoning ?? 'no score returned',
      };
    });

    return scored.sort((a, b) => b.rerankScore - a.rerankScore);
  }

  private buildPrompt(
    question: string,
    chunks: RetrievedChunk[],
    mode: RerankMode,
  ): string {
    const chunkList = chunks
      .map(
        (c) =>
          `ID: ${c.articleId}\nDate: ${c.publishedAt}\nSource: ${c.source}\nText: ${c.text}`,
      )
      .join('\n---\n');

    const recencyInstruction =
      mode === 'relevance_and_recency'
        ? `\nIMPORTANT: Some chunks discuss an evolving situation where later events supersede earlier ones (e.g. a rumor followed by a denial followed by a confirmation). When multiple chunks describe the same evolving fact, score the chunk that reflects the CURRENT, most up-to-date, resolving state of that fact highest — even if an earlier chunk uses more similar wording to the question. Use the Date field to determine what is current.`
        : '';

    return `You are scoring how well each text chunk answers a question, on a scale of 0-10.

Question: "${question}"
${recencyInstruction}

Chunks:
${chunkList}

Respond with ONLY a JSON array, no other text, no markdown fences. Format:
[{"id": "chunk-id", "score": 8, "reasoning": "one short sentence"}]`;
  }

  private parseScores(
    text: string,
  ): Array<{ id: string; score: number; reasoning: string }> {
    const cleaned = text.replace(/```json|```/g, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch (err) {
      this.logger.error(`Failed to parse rerank response: ${cleaned}`);
      throw new Error('Rerank model returned invalid JSON');
    }
  }
}
