import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { QueueService } from './queue.service';
import { QueueFeedbackDto, TakeTicketDto } from './dto/queue.dto';

/**
 * Limiteur par client réel : derrière le proxy (Dokploy), req.ip est l'adresse du proxy,
 * ce qui reviendrait à limiter tout le monde ensemble. On prend la première adresse de X-Forwarded-For.
 */
@Injectable()
export class ClientIpThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const fwd = req.headers?.['x-forwarded-for'];
    const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0]?.trim();
    return first || req.ip || 'unknown';
  }
}

/**
 * Routes publiques (sans compte) de la file d'attente : le client scanne le QR code de l'établissement,
 * prend un ticket, suit sa position, puis donne son avis une fois servi. L'écran TV lit /display.
 */
@ApiTags('Public · File d’attente')
@Controller('public/queue')
@UseGuards(ClientIpThrottlerGuard)
export class PublicQueueController {
  constructor(private readonly queue: QueueService) {}

  @Get('tickets/:token')
  @Throttle({ default: { limit: 120, ttl: 60000 } })
  @ApiOperation({ summary: 'Suivi d’un ticket (position, attente estimée, guichet appelé)' })
  ticket(@Param('token') token: string) {
    return this.queue.publicTicket(token);
  }

  @Post('tickets/:token/cancel')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Annuler son ticket (tant qu’il n’est pas appelé)' })
  cancel(@Param('token') token: string) {
    return this.queue.cancelTicket(token);
  }

  @Post('tickets/:token/feedback')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Donner son avis après le service' })
  feedback(@Param('token') token: string, @Body() dto: QueueFeedbackDto) {
    return this.queue.ticketFeedback(token, dto);
  }

  @Get(':site')
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @ApiOperation({ summary: 'Services ouverts et attente estimée (code ou ID de l’établissement)' })
  context(@Param('site') site: string) {
    return this.queue.publicContext(site);
  }

  @Post(':site/tickets')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 6, ttl: 60000 } })
  @ApiOperation({ summary: 'Prendre un ticket' })
  take(@Param('site') site: string, @Body() dto: TakeTicketDto) {
    return this.queue.takeTicket(site, dto.serviceId);
  }

  @Get(':site/display')
  @Throttle({ default: { limit: 120, ttl: 60000 } })
  @ApiOperation({ summary: 'Données de l’écran d’appel (TV en salle d’attente)' })
  display(@Param('site') site: string) {
    return this.queue.publicDisplay(site);
  }
}
