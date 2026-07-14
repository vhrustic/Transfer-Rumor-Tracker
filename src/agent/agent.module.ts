import { Module } from '@nestjs/common';
import { QueryModule } from '../query/query.module';
import { AgentService } from './agent.service';
import { AgentController } from './agent.controller';
import { ConfidenceCheckService } from './confidence-check.service';

@Module({
  imports: [QueryModule],
  controllers: [AgentController],
  providers: [AgentService, ConfidenceCheckService],
})
export class AgentModule {}
