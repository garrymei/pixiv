import { Module } from '@nestjs/common'
import { ChristmasTreesController } from './christmas-trees.controller'
import { ChristmasTreesService } from './christmas-trees.service'

@Module({ controllers: [ChristmasTreesController], providers: [ChristmasTreesService] })
export class ChristmasTreesModule {}
