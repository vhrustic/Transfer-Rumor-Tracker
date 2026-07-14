import { Module } from '@nestjs/common';
import { EmbeddingModule } from '../embedding/embedding.module';
import { RetrievalService } from './retrieval.service';
import { RetrievalController } from './retrieval.controller';
import { RerankModule } from 'src/rerank/rerank.module';

@Module({
  imports: [EmbeddingModule, RerankModule],
  controllers: [RetrievalController],
  providers: [RetrievalService],
  exports: [RetrievalService]
})
export class RetrievalModule { }
