import { Controller, Get, Post, Param, Query } from '@nestjs/common';
import { IngestionService } from './ingestion.service';

@Controller()
export class IngestionController {
  constructor(private readonly ingestionService: IngestionService) { }

  @Post('ingest/seed')
  async seed() {
    return this.ingestionService.seedFromFixture();
  }

  @Get('articles')
  async findAll(@Query('source') source?: string) {
    return this.ingestionService.findAll(source);
  }

  @Get('articles/:id')
  async findOne(@Param('id') id: string) {
    return this.ingestionService.findOne(id);
  }

  @Post('ingest/rss')
  async ingestRss() {
    return this.ingestionService.ingestRssFeeds();
  }
}
