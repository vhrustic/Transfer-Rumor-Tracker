import { Controller, Post, Body } from '@nestjs/common';
import { AgentService } from './agent.service';

@Controller('agent/answer')
export class AgentController {
  constructor(private readonly agentService: AgentService) {}

  @Post()
  async answer(@Body() body: { question: string }) {
    return this.agentService.answer(body.question);
  }
}
