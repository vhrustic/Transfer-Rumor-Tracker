import { Module } from '@nestjs/common';
import { RetrievalModule } from '../retrieval/retrieval.module';
import { RerankModule } from '../rerank/rerank.module';
import { QueryService } from './query.service';
import { QueryController } from './query.controller';
import { SynthesisService } from './synthesis.service';

@Module({
  imports: [RetrievalModule, RerankModule],
  controllers: [QueryController],
  providers: [QueryService, SynthesisService],
  exports: [QueryService]
})
export class QueryModule { }
