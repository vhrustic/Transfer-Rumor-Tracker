import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import { Article } from './ingestion/entities/article.entity';

dotenv.config();

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USER || 'tracker',
  password: process.env.DB_PASSWORD || 'tracker',
  database: process.env.DB_NAME || 'transfer_tracker',
  entities: [Article],
  migrations: ['src/migrations/*.ts'],
  synchronize: false,
  logging: false,
});
