import { Injectable, Logger } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { RerankedChunk } from '../rerank/rerank.service';

export interface Citation {
  articleId: string;
  source: string;
  publishedAt: string;
  title: string;
}

export interface SynthesisResult {
  answer: string;
  citations: Citation[];
}

@Injectable()
export class SynthesisService {
  private readonly logger = new Logger(SynthesisService.name);
  private client: GoogleGenAI;
  private readonly model: string;

  constructor() {
    this.client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    this.model = process.env.SYNTHESIS_MODEL || 'gemini-2.5-flash';
  }

  async synthesize(
    question: string,
    chunks: RerankedChunk[],
  ): Promise<SynthesisResult> {
    const prompt = this.buildPrompt(question, chunks);

    const response = await this.client.models.generateContent({
      model: this.model,
      contents: prompt,
      config: { temperature: 0.2 }, // low, not zero — a little room for natural phrasing, but not creative liberty with facts
    });

    const text = response.text;
    if (!text) {
      throw new Error('Synthesis model returned no text response');
    }

    return this.parseResult(text, chunks);
  }

  private buildPrompt(question: string, chunks: RerankedChunk[]): string {
    const chunkList = chunks
      .map(
        (c) =>
          `ID: ${c.articleId}\nDate: ${c.publishedAt}\nSource: ${c.source}\nTitle: ${c.title}\nText: ${c.text}`,
      )
      .join('\n---\n');

    return `Answer the question using ONLY the information in the chunks below. Do not use any outside knowledge.

Question: "${question}"

Chunks:
${chunkList}

Rules:
- Every factual claim in your answer must be traceable to a specific chunk. Reference chunks inline using [ID] notation.
- If chunks disagree or a fact appears to have changed over time, say so explicitly rather than silently picking one version.
- If the chunks don't contain enough information to answer, say that clearly instead of guessing.
- Be concise — 2-4 sentences is usually enough.

Respond with ONLY a JSON object, no markdown fences, in this exact format:
{"answer": "your answer text with [ID] markers inline", "usedChunkIds": ["id1", "id2"]}`;
  }

  private parseResult(text: string, chunks: RerankedChunk[]): SynthesisResult {
    const cleaned = text.replace(/```json|```/g, '').trim();

    let parsed: { answer: string; usedChunkIds: string[] };
    try {
      parsed = JSON.parse(cleaned);
    } catch (err) {
      this.logger.error(`Failed to parse synthesis response: ${cleaned}`);
      throw new Error('Synthesis model returned invalid JSON');
    }

    // Build citations from the chunks the model actually says it used —
    // not just "top 5 regardless," so the citation list reflects what
    // genuinely grounded the answer.
    const citations: Citation[] = parsed.usedChunkIds
      .map((id) => chunks.find((c) => c.articleId === id))
      .filter((c): c is RerankedChunk => Boolean(c))
      .map((c) => ({
        articleId: c.articleId,
        source: c.source,
        publishedAt: c.publishedAt,
        title: c.title,
      }));

    return { answer: parsed.answer, citations };
  }
}
