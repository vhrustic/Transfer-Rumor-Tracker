import { Controller, Get, Post } from '@nestjs/common';
import { EmbeddingPipelineService } from './embedding-pipeline.service';
import { QdrantService } from './qdrant.service';

@Controller('ingest')
export class EmbeddingController {
  constructor(
    private readonly embeddingPipelineService: EmbeddingPipelineService,
    private readonly qdrantService: QdrantService
  ) { }

  @Post('embed')
  async embed() {
    return this.embeddingPipelineService.embedPendingArticles();
  }

  @Get('debug/points')
  async debugPoints() {
    const client = this.qdrantService.getClient();
    const result = await client.scroll(this.qdrantService.getCollectionName(), {
      limit: 5,
      with_payload: true,
      with_vector: false, // we just want to eyeball payloads, not 1536 floats
    });
    return result.points;
  }
}
