import { Controller, Get, Param } from '@nestjs/common'
import { ChristmasTreesService } from './christmas-trees.service'

@Controller('christmas-trees')
export class ChristmasTreesController {
  constructor(private readonly service: ChristmasTreesService) {}

  @Get(':treeId/share-code')
  getShareCode(@Param('treeId') treeId: string) {
    return this.service.getShareCode(treeId)
  }
}
