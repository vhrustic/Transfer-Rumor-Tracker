import { Controller, Post, Body } from '@nestjs/common';
import { QueryService } from './query.service';

@Controller('answer')
export class QueryController {
  constructor(private readonly queryService: QueryService) {}

  @Post()
  async answer(@Body() body: { question: string }) {
    return this.queryService.answer(body.question);
  }
}
