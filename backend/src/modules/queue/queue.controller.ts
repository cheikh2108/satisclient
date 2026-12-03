import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { OrganizationGuard } from '../auth/guards/organization.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { QueueService, QueueUser } from './queue.service';
import {
  CallNextDto,
  CreateQueueCounterDto,
  CreateQueueServiceDto,
  UpdateQueueCounterDto,
  UpdateQueueServiceDto,
} from './dto/queue.dto';

const MANAGERS = [
  UserRole.super_admin,
  UserRole.org_admin,
  UserRole.director,
  UserRole.quality_manager,
  UserRole.service_manager,
];
const DESK = [...MANAGERS, UserRole.agent];

@ApiTags('File d’attente')
@ApiBearerAuth('JWT')
@Controller('queue')
@UseGuards(JwtAuthGuard, RolesGuard, OrganizationGuard)
export class QueueController {
  constructor(private readonly queue: QueueService) {}

  private user(req: { user: QueueUser }): QueueUser {
    return req.user;
  }

  // ── Configuration ──────────────────────────────────────

  @Get('sites')
  @Roles(...DESK)
  @ApiOperation({ summary: 'Établissements accessibles pour la file d’attente' })
  sites(@Request() req) {
    return this.queue.listSites(this.user(req));
  }

  @Get('config')
  @Roles(...DESK)
  @ApiOperation({ summary: 'Services et guichets d’un établissement' })
  @ApiQuery({ name: 'siteId', required: true })
  config(@Request() req, @Query('siteId', ParseUUIDPipe) siteId: string) {
    return this.queue.listConfig(this.user(req), siteId);
  }

  @Post('services')
  @Roles(...MANAGERS)
  @ApiOperation({ summary: 'Ajouter un service (ex. Caisse, préfixe A)' })
  createService(@Request() req, @Body() dto: CreateQueueServiceDto) {
    return this.queue.createService(this.user(req), dto);
  }

  @Patch('services/:id')
  @Roles(...MANAGERS)
  @ApiOperation({ summary: 'Modifier, activer ou désactiver un service' })
  updateService(
    @Request() req,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateQueueServiceDto,
  ) {
    return this.queue.updateService(this.user(req), id, dto);
  }

  @Post('counters')
  @Roles(...MANAGERS)
  @ApiOperation({ summary: 'Ajouter un guichet' })
  createCounter(@Request() req, @Body() dto: CreateQueueCounterDto) {
    return this.queue.createCounter(this.user(req), dto);
  }

  @Patch('counters/:id')
  @Roles(...MANAGERS)
  @ApiOperation({ summary: 'Renommer, activer ou désactiver un guichet' })
  updateCounter(
    @Request() req,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateQueueCounterDto,
  ) {
    return this.queue.updateCounter(this.user(req), id, dto);
  }

  @Get('links')
  @Roles(...MANAGERS)
  @ApiOperation({ summary: 'Lien et QR code de prise de ticket, lien de l’écran TV' })
  @ApiQuery({ name: 'siteId', required: true })
  links(@Request() req, @Query('siteId', ParseUUIDPipe) siteId: string) {
    return this.queue.links(this.user(req), siteId);
  }

  // ── Guichet ────────────────────────────────────────────

  @Get('desk')
  @Roles(...DESK)
  @ApiOperation({ summary: 'Vue guichet : ticket en cours et clients en attente' })
  @ApiQuery({ name: 'siteId', required: true })
  @ApiQuery({ name: 'counterId', required: false })
  desk(
    @Request() req,
    @Query('siteId', ParseUUIDPipe) siteId: string,
    @Query('counterId') counterId?: string,
  ) {
    return this.queue.desk(this.user(req), siteId, counterId || undefined);
  }

  @Post('desk/call-next')
  @HttpCode(HttpStatus.OK)
  @Roles(...DESK)
  @ApiOperation({ summary: 'Appeler le client suivant' })
  callNext(@Request() req, @Body() dto: CallNextDto) {
    return this.queue.callNext(this.user(req), dto);
  }

  @Post('tickets/:id/recall')
  @HttpCode(HttpStatus.OK)
  @Roles(...DESK)
  @ApiOperation({ summary: 'Rappeler le ticket (il réapparaît sur l’écran)' })
  recall(@Request() req, @Param('id', ParseUUIDPipe) id: string) {
    return this.queue.recall(this.user(req), id);
  }

  @Post('tickets/:id/start')
  @HttpCode(HttpStatus.OK)
  @Roles(...DESK)
  @ApiOperation({ summary: 'Le client est au guichet : début du service' })
  start(@Request() req, @Param('id', ParseUUIDPipe) id: string) {
    return this.queue.start(this.user(req), id);
  }

  @Post('tickets/:id/complete')
  @HttpCode(HttpStatus.OK)
  @Roles(...DESK)
  @ApiOperation({ summary: 'Service terminé : le client est invité à donner son avis' })
  complete(@Request() req, @Param('id', ParseUUIDPipe) id: string) {
    return this.queue.complete(this.user(req), id);
  }

  @Post('tickets/:id/no-show')
  @HttpCode(HttpStatus.OK)
  @Roles(...DESK)
  @ApiOperation({ summary: 'Client absent à l’appel' })
  noShow(@Request() req, @Param('id', ParseUUIDPipe) id: string) {
    return this.queue.noShow(this.user(req), id);
  }

  // ── Statistiques ───────────────────────────────────────

  @Get('stats')
  @Roles(...MANAGERS)
  @ApiOperation({ summary: 'Temps d’attente, fréquentation et satisfaction liée à la file' })
  @ApiQuery({ name: 'siteId', required: false })
  @ApiQuery({ name: 'days', required: false, example: 30 })
  stats(@Request() req, @Query('siteId') siteId?: string, @Query('days') days?: string) {
    return this.queue.stats(this.user(req), {
      siteId: siteId || undefined,
      days: days ? Number(days) : undefined,
    });
  }
}
