import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Article } from '../ingestion/entities/article.entity';
import { EmbeddingService } from './embedding.service';
import { QdrantService } from './qdrant.service';
import { EmbeddingPipelineService } from './embedding-pipeline.service';
import { EmbeddingController } from './embedding.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Article])],
  controllers: [EmbeddingController],
  providers: [EmbeddingService, QdrantService, EmbeddingPipelineService],
  exports: [QdrantService, EmbeddingService],
})
export class EmbeddingModule {}