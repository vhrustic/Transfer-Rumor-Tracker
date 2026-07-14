import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IngestionModule } from './ingestion/ingestion.module';
import { Article } from './ingestion/entities/article.entity';
import { EmbeddingModule } from './embedding/embedding.module';
import { RetrievalModule } from './retrieval/retrieval.module';
import { QueryModule } from './query/query.module';
import { AgentModule } from './agent/agent.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USER || 'tracker',
      password: process.env.DB_PASSWORD || 'tracker',
      database: process.env.DB_NAME || 'transfer_tracker',
      entities: [Article],
      synchronize: false,
    }),
    IngestionModule,
    EmbeddingModule,
    RetrievalModule,
    QueryModule,
    AgentModule
  ],
})
export class AppModule { }