import { Injectable, Logger } from '@nestjs/common';
import { AuditAction, Prisma } from '@studio/db';
import { PrismaService } from '../prisma/prisma.service';
import type { AuditDetail } from './audit-detail';
import type { AuditEntity } from './audit.decorator';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Retention times: DATA_GOVERNANCE.md */
const EVENT_DAYS = 365;
const EXPIRED_TOKEN_DAYS = 30;
const SURVEY_COMMENT_DAYS = 3 * 365;
const PAGE_SIZE = 50;

export interface AuditRecord {
  action: AuditAction;
  entity: AuditEntity;
  entityId?: string;
  userId?: string;
  ip?: string;
  detail?: AuditDetail;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Never throws: the action already happened, so failing here would report a false error to the user. */
  async record({ detail, ...event }: AuditRecord) {
    try {
      await this.prisma.auditEvent.create({
        data: { ...event, ...(detail && { detail: { ...detail } as Prisma.InputJsonObject }) },
      });
    } catch (error) {
      this.logger.error(`Could not record ${event.action} ${event.entity}`, error);
    }
  }

  /** Old data is deleted here, so no scheduler is needed. */
  async recordLogin(userId: string, ip?: string) {
    await this.record({ action: AuditAction.LOGIN, entity: 'session', userId, ip });
    await this.deleteOldData().catch((error: unknown) => this.logger.error('Could not delete old data', error));
  }

  private async deleteOldData() {
    const before = (days: number) => ({ lt: new Date(Date.now() - days * DAY_MS) });
    await this.prisma.auditEvent.deleteMany({ where: { createdAt: before(EVENT_DAYS) } });
    await this.prisma.refreshToken.deleteMany({ where: { expiresAt: before(EXPIRED_TOKEN_DAYS) } });
    await this.prisma.review.updateMany({
      where: { createdAt: before(SURVEY_COMMENT_DAYS), comment: { not: null } },
      data: { comment: null },
    });
  }

  /** Failed sign-ins in the last day, so the app can warn when someone is guessing passwords. */
  async recentFailedLogins() {
    const count = await this.prisma.auditEvent.count({
      where: { action: AuditAction.LOGIN_FAILED, createdAt: { gte: new Date(Date.now() - DAY_MS) } },
    });
    return { count };
  }

  /** The typed email is not stored: it may be someone else's, or a password in the wrong field. */
  async recordFailedLogin(email: string, ip?: string) {
    const user = await this.prisma.user.findUnique({ where: { email }, select: { id: true } }).catch(() => null);
    await this.record({ action: AuditAction.LOGIN_FAILED, entity: 'session', userId: user?.id, ip });
  }

  async list(page: number) {
    const rows = await this.prisma.auditEvent.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE + 1,
      include: { user: { select: { fullName: true } } },
    });
    const events = rows.slice(0, PAGE_SIZE);
    const labels = await this.labels(events);
    return {
      hasMore: rows.length > PAGE_SIZE,
      events: events.map(({ user, userId: _userId, ...event }) => ({
        ...event,
        userName: user?.fullName ?? null,
        label: (event.entityId && labels.get(event.entityId)) ?? null,
      })),
    };
  }

  /** Names of the services, professionals and fortnights involved. Clients are never named. */
  private async labels(events: Array<{ entity: string; entityId: string | null }>) {
    const ids = (entity: AuditEntity) =>
      events.flatMap((e) => (e.entity === entity && e.entityId ? [e.entityId] : []));

    const [services, staff, reports] = await Promise.all([
      this.prisma.service.findMany({ where: { id: { in: ids('service') } }, select: { id: true, name: true } }),
      this.prisma.staff.findMany({
        where: { id: { in: ids('staff') } },
        select: { id: true, user: { select: { fullName: true } } },
      }),
      this.prisma.financialReport.findMany({
        where: { id: { in: ids('finance_report') } },
        select: { id: true, year: true, month: true, period: true },
      }),
    ]);
    return new Map<string, string>([
      ...services.map((s) => [s.id, s.name] as const),
      ...staff.map((s) => [s.id, s.user.fullName] as const),
      ...reports.map((r) => [r.id, `${r.period}ª quincena ${String(r.month).padStart(2, '0')}/${r.year}`] as const),
    ]);
  }
}
