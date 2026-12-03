import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { FeedbackModule } from '../feedback/feedback.module';
import { QueueService } from './queue.service';
import { QueueController } from './queue.controller';
import { ClientIpThrottlerGuard, PublicQueueController } from './public-queue.controller';

/**
 * File d'attente : ticket pris par QR code, appel au guichet, écran TV,
 * avis du client après le service (relié au ticket) et statistiques d'attente.
 */
@Module({
  imports: [PrismaModule, FeedbackModule],
  controllers: [QueueController, PublicQueueController],
  providers: [QueueService, ClientIpThrottlerGuard],
  exports: [QueueService],
})
export class QueueModule {}
