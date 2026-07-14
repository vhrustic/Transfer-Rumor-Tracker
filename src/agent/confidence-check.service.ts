import { Injectable, Logger } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';

export interface ConfidenceCheckResult {
  sufficient: boolean;
  reasoning: string;
  reformulatedQuery: string | null;
}

@Injectable()
export class ConfidenceCheckService {
  private readonly logger = new Logger(ConfidenceCheckService.name);
  private client: GoogleGenAI;
  private readonly model: string;

  constructor() {
    this.client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    this.model = process.env.SYNTHESIS_MODEL || 'gemini-2.5-flash';
  }

  async check(
    originalQuestion: string,
    answer: string,
    consideredChunkTitles: string[],
  ): Promise<ConfidenceCheckResult> {
const prompt = `You are reviewing whether an answer is well-supported, given the question and the source material it was allowed to use.

Question: "${originalQuestion}"

Answer given: "${answer}"

Titles of chunks the answer was allowed to draw from:
${consideredChunkTitles.map((t) => `- ${t}`).join('\n')}

Judge carefully — there are two different situations, and only one of them should trigger a retry:

1. RETRY-WORTHY: The answer is vague, hedged, or says information is missing, AND the chunk titles above suggest the corpus likely covers this topic in general but a different search phrasing might surface more specific chunks (e.g. question asks about a detail like a date, number, or specific event that a differently-worded query might find).

2. NOT RETRY-WORTHY: The answer says information is missing, AND the chunk titles above show the corpus is about a related topic but has no plausible connection to what was asked (e.g. asking about squad numbers when all chunks are about transfer negotiations — no reformulation will invent a fact that was never reported). In this case the honest "not available" answer IS the correct, sufficient answer.

Only propose a reformulatedQuery for case 1. If case 2 applies, sufficient should be true — an honest "not available" answer is a GOOD answer, not a failure.

Respond with ONLY a JSON object, no markdown fences:
{"sufficient": true, "reasoning": "one short sentence explaining which case applies", "reformulatedQuery": null}`;

    const response = await this.client.models.generateContent({
      model: this.model,
      contents: prompt,
      config: { temperature: 0 },
    });

    const text = response.text;
    if (!text) {
      throw new Error('Confidence check model returned no text response');
    }

    const cleaned = text.replace(/```json|```/g, '').trim();

    try {
      return JSON.parse(cleaned);
    } catch (err) {
      this.logger.error(`Failed to parse confidence check response: ${cleaned}`);
      // Fail safe: if we can't parse the judge's response, treat as
      // sufficient rather than looping forever on a broken judge call.
      return { sufficient: true, reasoning: 'confidence check unparseable', reformulatedQuery: null };
    }
  }
}
