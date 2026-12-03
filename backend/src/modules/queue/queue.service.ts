import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { Prisma, QueueTicketStatus, UserRole } from '@prisma/client';
import { randomBytes } from 'crypto';
import * as QRCode from 'qrcode';
import { PrismaService } from '../../prisma/prisma.service';
import { FeedbackService } from '../feedback/feedback.service';
import { CreateFeedbackDto } from '../feedback/dto/create-feedback.dto';
import {
  CallNextDto,
  CreateQueueCounterDto,
  CreateQueueServiceDto,
  QueueFeedbackDto,
  UpdateQueueCounterDto,
  UpdateQueueServiceDto,
} from './dto/queue.dto';

export interface QueueUser {
  id: string;
  organizationId: string;
  role: UserRole;
}

const TIME_ZONE = 'Africa/Dakar';
const ACTIVE_AT_COUNTER: QueueTicketStatus[] = ['called', 'serving'];
/** Durée de service par défaut tant qu'il n'y a pas assez d'historique (minutes). */
const DEFAULT_SERVICE_MINUTES = 5;
/** Délai pendant lequel le client peut encore donner son avis après le service. */
const FEEDBACK_WINDOW_MS = 48 * 3600 * 1000;

/** Jour courant (AAAA-MM-JJ) dans le fuseau de l'établissement. */
export function dayKeyOf(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

const minutesBetween = (a?: Date | null, b?: Date | null) =>
  a && b ? Math.max(0, (b.getTime() - a.getTime()) / 60000) : null;
const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const round1 = (x: number | null) => (x === null ? null : Math.round(x * 10) / 10);

@Injectable()
export class QueueService {
  private readonly logger = new Logger(QueueService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly feedbackService: FeedbackService,
    private readonly configService: ConfigService,
  ) {}

  // ════════════════════════════════════════════════════════
  // Accès
  // ════════════════════════════════════════════════════════

  /** Vérifie que l'utilisateur peut agir sur cet établissement (même organisation, site assigné pour les agents). */
  private async assertSiteAccess(user: QueueUser, siteId: string) {
    const site = await this.prisma.site.findUnique({
      where: { id: siteId },
      select: { id: true, organizationId: true, name: true },
    });
    if (!site) throw new NotFoundException('Établissement introuvable');
    if (user.role === UserRole.super_admin) return site;
    if (site.organizationId !== user.organizationId)
      throw new ForbiddenException('Établissement hors de votre organisation');
    if (user.role === UserRole.agent || user.role === UserRole.service_manager) {
      const u = await this.prisma.user.findUnique({
        where: { id: user.id },
        select: { assignedSiteIds: true },
      });
      if (u?.assignedSiteIds?.length && !u.assignedSiteIds.includes(siteId)) {
        throw new ForbiddenException("Vous n'êtes pas affecté à cet établissement");
      }
    }
    return site;
  }

  /** Établissements où l'utilisateur peut travailler (les agents n'ont pas accès à la liste générale des sites). */
  async listSites(user: QueueUser) {
    const where: Prisma.SiteWhereInput = { deletedAt: null, isActive: true };
    if (user.role !== UserRole.super_admin) where.organizationId = user.organizationId;
    if (user.role === UserRole.agent || user.role === UserRole.service_manager) {
      const u = await this.prisma.user.findUnique({
        where: { id: user.id },
        select: { assignedSiteIds: true },
      });
      if (u?.assignedSiteIds?.length) where.id = { in: u.assignedSiteIds };
    }
    return this.prisma.site.findMany({
      where,
      select: { id: true, name: true, code: true },
      orderBy: { name: 'asc' },
      take: 200,
    });
  }

  /** Résout l'établissement public (code ou ID), refuse s'il est désactivé ou si l'abonnement est coupé. */
  private async resolvePublicSite(siteParam: string) {
    if (!siteParam?.trim()) throw new BadRequestException('Paramètre site requis');
    const site = await this.prisma.site.findFirst({
      where: { OR: [{ code: siteParam }, { id: siteParam }], deletedAt: null },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            logoUrl: true,
            primaryColor: true,
            subscriptionStatus: true,
          },
        },
      },
    });
    if (!site) throw new NotFoundException('Établissement introuvable');
    if (!site.isActive)
      throw new BadRequestException("Cet établissement n'accepte plus de tickets");
    const st = site.organization.subscriptionStatus;
    if (st === 'suspended' || st === 'expired')
      throw new BadRequestException('La file d’attente est indisponible pour le moment');
    return site;
  }

  private newToken() {
    return randomBytes(24).toString('base64url');
  }

  // ════════════════════════════════════════════════════════
  // Estimation de l'attente
  // ════════════════════════════════════════════════════════

  /** Durée moyenne de service (minutes) sur les 7 derniers jours pour un service. */
  private async avgServiceMinutes(serviceId: string): Promise<number> {
    const since = new Date(Date.now() - 7 * 864e5);
    const rows = await this.prisma.queueTicket.findMany({
      where: { serviceId, status: 'done', completedAt: { gte: since }, calledAt: { not: null } },
      select: { calledAt: true, completedAt: true },
      orderBy: { completedAt: 'desc' },
      take: 200,
    });
    const d = rows
      .map((r) => minutesBetween(r.calledAt, r.completedAt) as number)
      .filter((m) => m > 0.2 && m < 120);
    return d.length >= 3 ? (avg(d) as number) : DEFAULT_SERVICE_MINUTES;
  }

  /** Nombre de guichets ayant appelé dans l'établissement depuis 30 minutes (au moins 1). */
  private async activeCounters(siteId: string): Promise<number> {
    const since = new Date(Date.now() - 30 * 60000);
    const rows = await this.prisma.queueTicket.findMany({
      where: { siteId, counterId: { not: null }, calledAt: { gte: since } },
      select: { counterId: true },
      distinct: ['counterId'],
    });
    return Math.max(1, rows.length);
  }

  private async estimateMinutes(siteId: string, serviceId: string, ahead: number) {
    if (ahead <= 0) return 0;
    const [per, counters] = await Promise.all([
      this.avgServiceMinutes(serviceId),
      this.activeCounters(siteId),
    ]);
    return Math.max(1, Math.round((ahead * per) / counters));
  }

  // ════════════════════════════════════════════════════════
  // Public : prise de ticket, suivi, avis, écran TV
  // ════════════════════════════════════════════════════════

  async publicContext(siteParam: string) {
    const site = await this.resolvePublicSite(siteParam);
    const today = dayKeyOf();
    const services = await this.prisma.queueService.findMany({
      where: { siteId: site.id, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    if (!services.length)
      throw new BadRequestException(
        "La file d'attente n'est pas encore ouverte dans cet établissement",
      );
    const waiting = await this.prisma.queueTicket.groupBy({
      by: ['serviceId'],
      where: { siteId: site.id, dayKey: today, status: 'waiting' },
      _count: { _all: true },
    });
    const byService = new Map(waiting.map((w) => [w.serviceId, w._count._all]));
    return {
      site: { id: site.id, name: site.name, code: site.code },
      organization: {
        name: site.organization.name,
        logoUrl: site.organization.logoUrl,
        primaryColor: site.organization.primaryColor,
      },
      services: await Promise.all(
        services.map(async (s) => {
          const w = byService.get(s.id) ?? 0;
          return {
            id: s.id,
            name: s.name,
            prefix: s.prefix,
            waiting: w,
            estimatedMinutes: await this.estimateMinutes(site.id, s.id, w),
          };
        }),
      ),
    };
  }

  async takeTicket(siteParam: string, serviceId: string) {
    const site = await this.resolvePublicSite(siteParam);
    const service = await this.prisma.queueService.findFirst({
      where: { id: serviceId, siteId: site.id, isActive: true },
    });
    if (!service) throw new NotFoundException('Service indisponible');
    const today = dayKeyOf();

    // Numérotation journalière par service ; on réessaie en cas de prise simultanée.
    for (let attempt = 0; attempt < 6; attempt++) {
      const last = await this.prisma.queueTicket.findFirst({
        where: { serviceId: service.id, dayKey: today },
        orderBy: { number: 'desc' },
        select: { number: true },
      });
      const number = (last?.number ?? 0) + 1;
      try {
        const ticket = await this.prisma.queueTicket.create({
          data: {
            organizationId: site.organizationId,
            siteId: site.id,
            serviceId: service.id,
            number,
            label: `${service.prefix}-${String(number).padStart(3, '0')}`,
            dayKey: today,
            publicToken: this.newToken(),
          },
        });
        return { token: ticket.publicToken, label: ticket.label };
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') continue;
        throw e;
      }
    }
    throw new ConflictException('Trop de demandes simultanées, réessayez');
  }

  private async ticketByToken(token: string) {
    const t = await this.prisma.queueTicket.findUnique({
      where: { publicToken: token },
      include: {
        service: { select: { id: true, name: true, prefix: true } },
        counter: { select: { name: true } },
        site: {
          select: {
            id: true,
            name: true,
            organization: { select: { name: true, logoUrl: true, primaryColor: true } },
          },
        },
      },
    });
    if (!t) throw new NotFoundException('Ticket introuvable');
    return t;
  }

  async publicTicket(token: string) {
    const t = await this.ticketByToken(token);
    let ahead = 0;
    let estimatedMinutes: number | null = null;
    if (t.status === 'waiting') {
      ahead = await this.prisma.queueTicket.count({
        where: {
          serviceId: t.serviceId,
          dayKey: t.dayKey,
          status: 'waiting',
          number: { lt: t.number },
        },
      });
      estimatedMinutes = await this.estimateMinutes(t.siteId, t.serviceId, ahead + 1);
    }
    const canGiveFeedback =
      t.status === 'done' &&
      !t.feedbackId &&
      !!t.completedAt &&
      Date.now() - t.completedAt.getTime() < FEEDBACK_WINDOW_MS;
    return {
      label: t.label,
      status: t.status,
      service: t.service.name,
      counter: t.counter?.name ?? null,
      ahead,
      estimatedMinutes,
      issuedAt: t.issuedAt,
      calledAt: t.calledAt,
      recallCount: t.recallCount,
      site: { name: t.site.name },
      organization: t.site.organization,
      canGiveFeedback,
      feedbackGiven: !!t.feedbackId,
    };
  }

  async cancelTicket(token: string) {
    const t = await this.ticketByToken(token);
    const r = await this.prisma.queueTicket.updateMany({
      where: { id: t.id, status: 'waiting' },
      data: { status: 'cancelled' },
    });
    if (!r.count) throw new BadRequestException('Ce ticket ne peut plus être annulé');
    return { status: 'cancelled' };
  }

  async ticketFeedback(token: string, dto: QueueFeedbackDto) {
    const t = await this.ticketByToken(token);
    if (t.status !== 'done' || !t.completedAt)
      throw new BadRequestException("L'avis est disponible une fois le service terminé");
    if (t.feedbackId)
      throw new ConflictException('Vous avez déjà donné votre avis pour ce passage');
    if (Date.now() - t.completedAt.getTime() > FEEDBACK_WINDOW_MS)
      throw new BadRequestException('Le délai pour donner votre avis est dépassé');

    const payload: CreateFeedbackDto = {
      siteId: t.siteId,
      organizationId: t.organizationId,
      overallRating: dto.overallRating,
      comment: dto.comment || undefined,
      respondentName: dto.respondentName || undefined,
      respondentEmail: dto.respondentEmail || undefined,
      isAnonymous: !dto.respondentName && !dto.respondentEmail,
      needsResponse: dto.needsResponse ?? false,
      feedbackChannel: 'queue',
      serviceDate: t.dayKey,
    };
    const feedback = await this.feedbackService.create(payload);

    const linked = await this.prisma.queueTicket.updateMany({
      where: { id: t.id, feedbackId: null },
      data: { feedbackId: feedback.id },
    });
    if (!linked.count) {
      await this.prisma.feedback.delete({ where: { id: feedback.id } }).catch(() => undefined);
      throw new ConflictException('Vous avez déjà donné votre avis pour ce passage');
    }
    return { ok: true };
  }

  async publicDisplay(siteParam: string) {
    const site = await this.resolvePublicSite(siteParam);
    const today = dayKeyOf();
    const [called, waiting, services] = await Promise.all([
      this.prisma.queueTicket.findMany({
        where: {
          siteId: site.id,
          dayKey: today,
          calledAt: { not: null },
          status: { in: ['called', 'serving', 'done'] },
        },
        orderBy: { calledAt: 'desc' },
        take: 8,
        select: {
          label: true,
          status: true,
          calledAt: true,
          recallCount: true,
          counter: { select: { name: true } },
          service: { select: { name: true } },
        },
      }),
      this.prisma.queueTicket.groupBy({
        by: ['serviceId'],
        where: { siteId: site.id, dayKey: today, status: 'waiting' },
        _count: { _all: true },
      }),
      this.prisma.queueService.findMany({
        where: { siteId: site.id, isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true, prefix: true },
      }),
    ]);
    const w = new Map(waiting.map((x) => [x.serviceId, x._count._all]));
    return {
      site: { name: site.name },
      organization: {
        name: site.organization.name,
        logoUrl: site.organization.logoUrl,
        primaryColor: site.organization.primaryColor,
      },
      calls: called.map((c) => ({
        label: c.label,
        counter: c.counter?.name ?? '—',
        service: c.service.name,
        calledAt: c.calledAt,
        recallCount: c.recallCount,
        active: c.status !== 'done',
      })),
      services: services.map((s) => ({
        name: s.name,
        prefix: s.prefix,
        waiting: w.get(s.id) ?? 0,
      })),
      serverTime: new Date(),
    };
  }

  // ════════════════════════════════════════════════════════
  // Configuration (services, guichets)
  // ════════════════════════════════════════════════════════

  async listConfig(user: QueueUser, siteId: string) {
    await this.assertSiteAccess(user, siteId);
    const [services, counters] = await Promise.all([
      this.prisma.queueService.findMany({
        where: { siteId },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.queueCounter.findMany({ where: { siteId }, orderBy: { name: 'asc' } }),
    ]);
    return { services, counters };
  }

  private uniqueGuard<T>(p: Promise<T>, msg: string): Promise<T> {
    return p.catch((e) => {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException(msg);
      throw e;
    });
  }

  async createService(user: QueueUser, dto: CreateQueueServiceDto) {
    const site = await this.assertSiteAccess(user, dto.siteId);
    return this.uniqueGuard(
      this.prisma.queueService.create({
        data: {
          organizationId: site.organizationId,
          siteId: site.id,
          name: dto.name,
          prefix: dto.prefix,
        },
      }),
      `Le préfixe ${dto.prefix} est déjà utilisé dans cet établissement`,
    );
  }

  async updateService(user: QueueUser, id: string, dto: UpdateQueueServiceDto) {
    const s = await this.prisma.queueService.findUnique({ where: { id } });
    if (!s) throw new NotFoundException('Service introuvable');
    await this.assertSiteAccess(user, s.siteId);
    return this.uniqueGuard(
      this.prisma.queueService.update({ where: { id }, data: dto }),
      'Ce préfixe est déjà utilisé dans cet établissement',
    );
  }

  async createCounter(user: QueueUser, dto: CreateQueueCounterDto) {
    const site = await this.assertSiteAccess(user, dto.siteId);
    return this.uniqueGuard(
      this.prisma.queueCounter.create({
        data: { organizationId: site.organizationId, siteId: site.id, name: dto.name },
      }),
      `Le guichet « ${dto.name} » existe déjà`,
    );
  }

  async updateCounter(user: QueueUser, id: string, dto: UpdateQueueCounterDto) {
    const c = await this.prisma.queueCounter.findUnique({ where: { id } });
    if (!c) throw new NotFoundException('Guichet introuvable');
    await this.assertSiteAccess(user, c.siteId);
    return this.uniqueGuard(
      this.prisma.queueCounter.update({ where: { id }, data: dto }),
      'Ce nom de guichet existe déjà',
    );
  }

  /** Liens à afficher dans l'établissement : prise de ticket (QR code) et écran TV. */
  async links(user: QueueUser, siteId: string) {
    await this.assertSiteAccess(user, siteId);
    const site = await this.prisma.site.findUnique({
      where: { id: siteId },
      select: { id: true, code: true, name: true },
    });
    const ref = encodeURIComponent(site?.code || siteId);
    const base = (
      this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000'
    ).replace(/\/$/, '');
    const ticketUrl = `${base}/public/queue?site=${ref}`;
    const displayUrl = `${base}/public/queue/display?site=${ref}`;
    const qrDataUrl = await QRCode.toDataURL(ticketUrl, {
      errorCorrectionLevel: 'H',
      type: 'image/png',
      width: 640,
      margin: 2,
    });
    return { siteName: site?.name, ticketUrl, displayUrl, qrDataUrl };
  }

  // ════════════════════════════════════════════════════════
  // Guichet
  // ════════════════════════════════════════════════════════

  private readonly deskTicketSelect = {
    id: true,
    label: true,
    status: true,
    issuedAt: true,
    calledAt: true,
    servedAt: true,
    recallCount: true,
    service: { select: { id: true, name: true } },
  } satisfies Prisma.QueueTicketSelect;

  async desk(user: QueueUser, siteId: string, counterId?: string) {
    await this.assertSiteAccess(user, siteId);
    if (counterId) {
      const c = await this.prisma.queueCounter.findFirst({ where: { id: counterId, siteId } });
      if (!c) throw new NotFoundException('Guichet introuvable dans cet établissement');
    }
    const today = dayKeyOf();
    const [current, waiting, services, servedToday] = await Promise.all([
      counterId
        ? this.prisma.queueTicket.findFirst({
            where: { counterId, status: { in: ACTIVE_AT_COUNTER } },
            select: this.deskTicketSelect,
            orderBy: { calledAt: 'desc' },
          })
        : Promise.resolve(null),
      this.prisma.queueTicket.findMany({
        where: { siteId, dayKey: today, status: 'waiting' },
        orderBy: { issuedAt: 'asc' },
        take: 50,
        select: { id: true, label: true, issuedAt: true, serviceId: true },
      }),
      this.prisma.queueService.findMany({
        where: { siteId, isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true, prefix: true },
      }),
      counterId
        ? this.prisma.queueTicket.count({ where: { counterId, dayKey: today, status: 'done' } })
        : Promise.resolve(0),
    ]);
    return { current, waiting, services, servedToday };
  }

  private async counterOf(user: QueueUser, counterId: string) {
    const counter = await this.prisma.queueCounter.findUnique({ where: { id: counterId } });
    if (!counter || !counter.isActive)
      throw new NotFoundException('Guichet introuvable ou désactivé');
    await this.assertSiteAccess(user, counter.siteId);
    return counter;
  }

  async callNext(user: QueueUser, dto: CallNextDto) {
    const counter = await this.counterOf(user, dto.counterId);
    const busy = await this.prisma.queueTicket.findFirst({
      where: { counterId: counter.id, status: { in: ACTIVE_AT_COUNTER } },
      select: { label: true },
    });
    if (busy) throw new ConflictException(`Terminez d'abord le ticket ${busy.label}`);

    const where: Prisma.QueueTicketWhereInput = {
      siteId: counter.siteId,
      dayKey: dayKeyOf(),
      status: 'waiting',
    };
    if (dto.serviceIds?.length) where.serviceId = { in: dto.serviceIds };

    // Deux guichets peuvent appeler en même temps : on « réserve » le ticket avec une mise à jour conditionnelle.
    for (let attempt = 0; attempt < 6; attempt++) {
      const next = await this.prisma.queueTicket.findFirst({
        where,
        orderBy: { issuedAt: 'asc' },
        select: { id: true },
      });
      if (!next) return { ticket: null };
      const r = await this.prisma.queueTicket.updateMany({
        where: { id: next.id, status: 'waiting' },
        data: { status: 'called', calledAt: new Date(), counterId: counter.id, agentId: user.id },
      });
      if (r.count)
        return {
          ticket: await this.prisma.queueTicket.findUnique({
            where: { id: next.id },
            select: this.deskTicketSelect,
          }),
        };
    }
    throw new ConflictException('File très sollicitée, réessayez');
  }

  private async transition(
    user: QueueUser,
    id: string,
    from: QueueTicketStatus[],
    data: Prisma.QueueTicketUpdateManyMutationInput,
    err: string,
  ) {
    const t = await this.prisma.queueTicket.findUnique({ where: { id } });
    if (!t) throw new NotFoundException('Ticket introuvable');
    await this.assertSiteAccess(user, t.siteId);
    const r = await this.prisma.queueTicket.updateMany({
      where: { id: t.id, status: { in: from } },
      data,
    });
    if (!r.count) throw new BadRequestException(err);
    return this.prisma.queueTicket.findUnique({
      where: { id: t.id },
      select: this.deskTicketSelect,
    });
  }

  recall(user: QueueUser, id: string) {
    return this.transition(
      user,
      id,
      ['called'],
      { calledAt: new Date(), recallCount: { increment: 1 } },
      'Seul un ticket appelé peut être rappelé',
    );
  }

  start(user: QueueUser, id: string) {
    return this.transition(
      user,
      id,
      ['called'],
      { status: 'serving', servedAt: new Date() },
      'Ce ticket ne peut pas passer en service',
    );
  }

  complete(user: QueueUser, id: string) {
    return this.transition(
      user,
      id,
      ['called', 'serving'],
      { status: 'done', completedAt: new Date() },
      'Ce ticket ne peut pas être clôturé',
    );
  }

  noShow(user: QueueUser, id: string) {
    return this.transition(
      user,
      id,
      ['called'],
      { status: 'no_show', completedAt: new Date() },
      'Seul un ticket appelé peut être marqué absent',
    );
  }

  // ════════════════════════════════════════════════════════
  // Statistiques
  // ════════════════════════════════════════════════════════

  async stats(user: QueueUser, opts: { siteId?: string; days?: number }) {
    const days = Math.min(Math.max(opts.days || 30, 1), 365);
    const since = new Date(Date.now() - days * 864e5);
    const where: Prisma.QueueTicketWhereInput = { issuedAt: { gte: since } };
    if (opts.siteId) {
      await this.assertSiteAccess(user, opts.siteId);
      where.siteId = opts.siteId;
    } else if (user.role !== UserRole.super_admin) {
      where.organizationId = user.organizationId;
    }

    const rows = await this.prisma.queueTicket.findMany({
      where,
      take: 50000,
      orderBy: { issuedAt: 'desc' },
      select: {
        status: true,
        issuedAt: true,
        calledAt: true,
        servedAt: true,
        completedAt: true,
        feedbackId: true,
        service: { select: { id: true, name: true } },
        counter: { select: { id: true, name: true } },
        agent: { select: { id: true, firstName: true, lastName: true } },
        feedback: { select: { overallRating: true } },
      },
    });
    type Row = (typeof rows)[number];

    const done = rows.filter((r) => r.status === 'done');
    const waits = rows
      .map((r) => minutesBetween(r.issuedAt, r.calledAt))
      .filter((m): m is number => m !== null);
    const serviceTimes = done
      .map((r) => minutesBetween(r.servedAt ?? r.calledAt, r.completedAt))
      .filter((m): m is number => m !== null);
    const rated = done.filter((r) => r.feedback?.overallRating);

    const group = (keyOf: (r: Row) => { id: string; name: string } | null) => {
      const m = new Map<
        string,
        {
          id: string;
          name: string;
          tickets: number;
          served: number;
          waits: number[];
          ratings: number[];
        }
      >();
      for (const r of rows) {
        const k = keyOf(r);
        if (!k) continue;
        const g = m.get(k.id) ?? {
          id: k.id,
          name: k.name,
          tickets: 0,
          served: 0,
          waits: [],
          ratings: [],
        };
        g.tickets++;
        if (r.status === 'done') g.served++;
        const w = minutesBetween(r.issuedAt, r.calledAt);
        if (w !== null) g.waits.push(w);
        if (r.feedback?.overallRating) g.ratings.push(r.feedback.overallRating);
        m.set(k.id, g);
      }
      return [...m.values()]
        .map((g) => ({
          id: g.id,
          name: g.name,
          tickets: g.tickets,
          served: g.served,
          avgWaitMinutes: round1(avg(g.waits)),
          avgRating: round1(avg(g.ratings)),
          feedbacks: g.ratings.length,
        }))
        .sort((a, b) => b.tickets - a.tickets);
    };

    // On lit seulement la partie « heure » : en fr-FR, format() renvoie « 23 h », pas « 23 ».
    const hourFmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: TIME_ZONE,
      hour: '2-digit',
      hourCycle: 'h23',
    });
    const hourOf = (d: Date) =>
      Number(hourFmt.formatToParts(d).find((p) => p.type === 'hour')?.value ?? 0) % 24;
    const byHour = Array.from({ length: 24 }, (_, h) => ({ hour: h, tickets: 0 }));
    for (const r of rows) byHour[hourOf(r.issuedAt)].tickets++;

    // Lien attente ↔ satisfaction : note moyenne selon la durée d'attente
    const buckets = [
      { label: '< 10 min', max: 10 },
      { label: '10-20 min', max: 20 },
      { label: '20-40 min', max: 40 },
      { label: '> 40 min', max: Infinity },
    ].map((b) => ({ ...b, ratings: [] as number[] }));
    for (const r of rated) {
      const w = minutesBetween(r.issuedAt, r.calledAt);
      if (w === null) continue;
      const b = buckets.find((x) => w < x.max);
      if (b && r.feedback?.overallRating) b.ratings.push(r.feedback.overallRating);
    }

    return {
      days,
      tickets: rows.length,
      served: done.length,
      noShow: rows.filter((r) => r.status === 'no_show').length,
      cancelled: rows.filter((r) => r.status === 'cancelled').length,
      avgWaitMinutes: round1(avg(waits)),
      avgServiceMinutes: round1(avg(serviceTimes)),
      feedbackRate: done.length
        ? Math.round((done.filter((r) => r.feedbackId).length / done.length) * 1000) / 10
        : 0,
      avgRating: round1(avg(rated.map((r) => r.feedback?.overallRating ?? 0))),
      byService: group((r) => r.service),
      byCounter: group((r) => r.counter),
      byAgent: group((r) =>
        r.agent
          ? {
              id: r.agent.id,
              name: `${r.agent.firstName ?? ''} ${r.agent.lastName ?? ''}`.trim() || 'Agent',
            }
          : null,
      ),
      byHour,
      ratingByWait: buckets.map((b) => ({
        label: b.label,
        avgRating: round1(avg(b.ratings)),
        feedbacks: b.ratings.length,
      })),
    };
  }

  // ════════════════════════════════════════════════════════
  // Nettoyage nocturne : tickets restés ouverts la veille
  // ════════════════════════════════════════════════════════

  @Cron('0 3 * * *', { timeZone: TIME_ZONE })
  async closeStaleTickets() {
    const today = dayKeyOf();
    const now = new Date();
    const [w, c, s] = await this.prisma.$transaction([
      this.prisma.queueTicket.updateMany({
        where: { dayKey: { lt: today }, status: 'waiting' },
        data: { status: 'cancelled' },
      }),
      this.prisma.queueTicket.updateMany({
        where: { dayKey: { lt: today }, status: 'called' },
        data: { status: 'no_show', completedAt: now },
      }),
      this.prisma.queueTicket.updateMany({
        where: { dayKey: { lt: today }, status: 'serving' },
        data: { status: 'done', completedAt: now },
      }),
    ]);
    if (w.count + c.count + s.count) {
      this.logger.log(
        `Tickets de la veille clôturés : ${w.count} en attente, ${c.count} appelés, ${s.count} en service`,
      );
    }
  }
}
