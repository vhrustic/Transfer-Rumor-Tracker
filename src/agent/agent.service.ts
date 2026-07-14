import { Injectable, Logger } from '@nestjs/common';
import { QueryService } from '../query/query.service';
import { ConfidenceCheckService } from './confidence-check.service';

@Injectable()
export class AgentService {
  private readonly logger = new Logger(AgentService.name);

  constructor(
    private readonly queryService: QueryService,
    private readonly confidenceCheckService: ConfidenceCheckService,
  ) {}

  async answer(question: string) {
    const attempts: Array<{
      query: string;
      sufficient: boolean;
      reasoning: string;
    }> = [];

    // Attempt 1: run the pipeline as-is.
    let currentQuery = question;
    let result = await this.queryService.answer(currentQuery);

    const check = await this.confidenceCheckService.check(
      question, // always judge against the ORIGINAL question, not the reformulated one
      result.answer,
      result.debug.consideredChunks.map((c) => c.title),
    );

    attempts.push({
      query: currentQuery,
      sufficient: check.sufficient,
      reasoning: check.reasoning,
    });

    // Attempt 2: only if the judge said insufficient AND gave us something
    // better to try. One retry max — this is a learning project, not a
    // production agent, and unbounded retries are how you get silent
    // runaway API costs.
    if (!check.sufficient && check.reformulatedQuery) {
      this.logger.log(
        `Confidence check failed. Retrying with reformulated query: "${check.reformulatedQuery}"`,
      );

      currentQuery = check.reformulatedQuery;
      result = await this.queryService.answer(currentQuery);

      const secondCheck = await this.confidenceCheckService.check(
        question,
        result.answer,
        result.debug.consideredChunks.map((c) => c.title),
      );

      attempts.push({
        query: currentQuery,
        sufficient: secondCheck.sufficient,
        reasoning: secondCheck.reasoning,
      });
    }

    return {
      question,
      answer: result.answer,
      citations: result.citations,
      agentTrace: {
        attempts,
        totalAttempts: attempts.length,
      },
    };
  }
}
