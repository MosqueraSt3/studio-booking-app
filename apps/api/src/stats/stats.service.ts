import { Injectable } from '@nestjs/common';
import { BookingStatus, ContactType } from '@studio/types';
import { PrismaService } from '../prisma/prisma.service';
import {
  AT_RISK_AFTER_DUE_DAYS,
  DEFAULT_RETOUCH_INTERVAL_DAYS,
  LOST_AFTER_DUE_DAYS,
  type FollowUpBucket,
  dayEnd,
  dayKey,
  dayStart,
  daysBetween,
  followUpBucket,
  isoWeekday,
  shiftDay,
  visitCycleDays,
} from '../common/utils/studio-time';

interface ServiceStat {
  serviceId: string;
  serviceName: string;
  categoryName: string;
  isRetouch: boolean;
  bookings: number;
  completed: number;
  retouches: number;
  revenue: number;
}

interface Visit {
  day: string;
  revenue: number;
  services: string[];
  /** Retouch interval of each service in the visit (null: not tracked). */
  retouchIntervals: Array<number | null>;
}

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary() {
    const today = dayKey(new Date());
    const [year, month] = today.split('-').map(Number);
    // The week runs from Sunday to Saturday
    const sunday = shiftDay(today, -(isoWeekday(today) % 7));
    const weekStart = dayStart(sunday);
    const weekEnd = dayEnd(shiftDay(sunday, 6));

    const monthStart = dayStart(`${today.slice(0, 7)}-01`);
    const monthEnd = dayEnd(new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10));

    const todayStart = dayStart(today);
    const todayEnd = dayEnd(today);

    const [bookingsThisWeek, revenueThisMonth, monthlyBookings, upcomingToday] =
      await Promise.all([
        this.prisma.booking.count({
          where: {
            status: { in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
            startsAt: { gte: weekStart, lte: weekEnd },
          },
        }),
        this.prisma.booking.aggregate({
          _sum: { priceCharged: true },
          where: {
            status: BookingStatus.COMPLETED,
            startsAt: { gte: monthStart, lte: monthEnd },
          },
        }),
        this.prisma.booking.findMany({
          where: {
            startsAt: { gte: monthStart, lte: monthEnd },
            status: { notIn: [BookingStatus.CANCELLED] },
          },
          select: { status: true },
        }),
        this.prisma.booking.count({
          where: {
            status: BookingStatus.CONFIRMED,
            startsAt: { gte: todayStart, lte: todayEnd },
          },
        }),
      ]);

    const totalNonCancelled = monthlyBookings.length;
    const noShows = monthlyBookings.filter((b) => b.status === BookingStatus.NO_SHOW).length;
    const noShowRate =
      totalNonCancelled > 0 ? Math.round((noShows / totalNonCancelled) * 100) : 0;

    return {
      bookings_this_week: bookingsThisWeek,
      revenue_this_month: Number(revenueThisMonth._sum.priceCharged ?? 0),
      no_show_rate_this_month: noShowRate,
      upcoming_today: upcomingToday,
    };
  }

  async getServiceStats(from: string, to: string): Promise<ServiceStat[]> {
    const bookings = await this.prisma.booking.findMany({
      where: {
        status: { notIn: [BookingStatus.CANCELLED] },
        startsAt: { gte: new Date(from), lte: new Date(to) },
      },
      include: {
        service: { include: { category: true } },
      },
    });

    const map = new Map<string, ServiceStat>();

    for (const booking of bookings) {
      // Track service and retouch separately
      const key = `${booking.serviceId}:${booking.isRetouch}`;
      if (!map.has(key)) {
        map.set(key, {
          serviceId: booking.serviceId,
          serviceName: booking.service.name,
          categoryName: booking.service.category.name,
          isRetouch: booking.isRetouch,
          bookings: 0,
          completed: 0,
          retouches: 0,
          revenue: 0,
        });
      }
      const stat = map.get(key)!;
      stat.bookings++;
      if (booking.status === BookingStatus.COMPLETED) {
        stat.completed++;
        stat.revenue += Number(booking.priceCharged);
      }
      if (booking.isRetouch) stat.retouches++;
    }

    return [...map.values()].sort((a, b) => b.revenue - a.revenue || b.bookings - a.bookings);
  }

  // ── Booking source ─────────────────────────────────────────────────────────

  /**
   * Bookings (not cancelled) and new clients per source in the range. A new client is one whose
   * first completed booking falls in the range; she counts under that booking's source.
   */
  async getSourceStats(from: string, to: string) {
    const range = { gte: new Date(from), lte: new Date(to) };
    const [bookings, firsts] = await Promise.all([
      this.prisma.booking.groupBy({
        by: ['source'],
        where: { status: { notIn: [BookingStatus.CANCELLED] }, startsAt: range },
        _count: { _all: true },
      }),
      this.prisma.booking.groupBy({
        by: ['clientId'],
        where: { status: BookingStatus.COMPLETED },
        _min: { startsAt: true },
      }),
    ]);
    const firstInRange = firsts.filter(
      (f) => f._min.startsAt && f._min.startsAt >= range.gte && f._min.startsAt <= range.lte,
    );
    const firstBookings = await this.prisma.booking.findMany({
      where: {
        status: BookingStatus.COMPLETED,
        OR: firstInRange.map((f) => ({ clientId: f.clientId, startsAt: f._min.startsAt! })),
      },
      select: { clientId: true, source: true },
    });
    const newBySource = new Map<string | null, Set<string>>();
    for (const b of firstInRange.length ? firstBookings : []) {
      const set = newBySource.get(b.source) ?? new Set<string>();
      set.add(b.clientId);
      newBySource.set(b.source, set);
    }
    const sources = new Set<string | null>([...bookings.map((b) => b.source), ...newBySource.keys()]);
    return [...sources]
      .map((source) => ({
        source,
        bookings: bookings.find((b) => b.source === source)?._count._all ?? 0,
        newClients: newBySource.get(source)?.size ?? 0,
      }))
      .sort((a, b) => (a.source === null ? 1 : b.source === null ? -1 : b.bookings - a.bookings));
  }

  // ── Client activity ────────────────────────────────────────────────────────

  /**
   * A "visit" is one client on one studio day: several completed bookings the same day
   * (e.g. lashes + brows) count as a single visit.
   */
  async getClientActivity(from: string, to: string) {
    const bookings = await this.prisma.booking.findMany({
      where: { status: { not: BookingStatus.PENDING } },
      select: {
        clientId: true,
        startsAt: true,
        status: true,
        priceCharged: true,
        fineAmount: true,
        service: { select: { name: true, retouchIntervalDays: true } },
        client: {
          select: { fullName: true, phone: true, promotionsConsent: true, consentFormVersion: true, anonymizedAt: true },
        },
      },
      orderBy: { startsAt: 'asc' },
    });
    const upcoming = await this.prisma.booking.findMany({
      where: {
        status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
        startsAt: { gt: new Date() },
      },
      select: { clientId: true },
      distinct: ['clientId'],
    });
    const hasUpcoming = new Set(upcoming.map((b) => b.clientId));
    // Last WhatsApp contact of each client, and when she was asked for permission (#22)
    const contacts = await this.prisma.clientContact.findMany({
      select: { clientId: true, type: true, sentAt: true },
      orderBy: { sentAt: 'asc' },
    });
    const lastContact = new Map<string, Date>();
    const permissionAsked = new Map<string, Date>();
    for (const k of contacts) {
      lastContact.set(k.clientId, k.sentAt);
      if (k.type === ContactType.PERMISSION && !permissionAsked.has(k.clientId)) permissionAsked.set(k.clientId, k.sentAt);
    }

    const clients = new Map<
      string,
      {
        name: string;
        phone: string | null;
        promotions: boolean;
        consentForm: string | null;
        anonymized: boolean;
        visits: Visit[];
      }
    >();
    let cancelled = 0;
    let noShow = 0;
    let completedInRange = 0;

    for (const b of bookings) {
      const day = dayKey(b.startsAt);
      const inRange = day >= from && day <= to;
      if (b.status === BookingStatus.CANCELLED) {
        if (inRange) cancelled++;
        continue;
      }
      if (b.status === BookingStatus.NO_SHOW) {
        if (inRange) noShow++;
        continue;
      }
      if (b.status !== BookingStatus.COMPLETED) continue;
      if (inRange) completedInRange++;

      const c = clients.get(b.clientId) ?? {
        name: b.client.fullName,
        phone: b.client.phone,
        promotions: b.client.promotionsConsent,
        consentForm: b.client.consentFormVersion,
        anonymized: b.client.anonymizedAt !== null,
        visits: [],
      };
      const last = c.visits[c.visits.length - 1];
      const revenue = Number(b.priceCharged) + Number(b.fineAmount);
      if (last?.day === day) {
        last.revenue += revenue;
        if (!last.services.includes(b.service.name)) last.services.push(b.service.name);
        last.retouchIntervals.push(b.service.retouchIntervalDays);
      } else {
        c.visits.push({ day, revenue, services: [b.service.name], retouchIntervals: [b.service.retouchIntervalDays] });
      }
      clients.set(b.clientId, c);
    }

    // Previous window of equal length, for retention
    const rangeDays = daysBetween(from, to) + 1;
    const prevFrom = shiftDay(from, -rangeDays);
    const prevTo = shiftDay(from, -1);

    let visits = 0;
    let revenue = 0;
    let newClients = 0;
    let prevActive = 0;
    let retained = 0;
    const returnGaps: number[] = [];
    const top: Array<{ id: string; name: string; visits: number; revenue: number; lastVisit: string; isNew: boolean }> = [];

    for (const [id, c] of clients) {
      const inRange = c.visits.filter((v) => v.day >= from && v.day <= to);
      const wasActiveBefore = c.visits.some((v) => v.day >= prevFrom && v.day <= prevTo);
      if (wasActiveBefore) prevActive++;
      if (inRange.length === 0) continue;
      if (wasActiveBefore) retained++;

      const isNew = c.visits[0].day >= from;
      if (isNew) newClients++;
      visits += inRange.length;
      const clientRevenue = inRange.reduce((s, v) => s + v.revenue, 0);
      revenue += clientRevenue;

      c.visits.forEach((v, i) => {
        if (i > 0 && v.day >= from && v.day <= to) returnGaps.push(daysBetween(c.visits[i - 1].day, v.day));
      });

      top.push({
        id,
        name: c.name,
        visits: inRange.length,
        revenue: clientRevenue,
        lastVisit: inRange[inRange.length - 1].day,
        isNew,
      });
    }

    const activeClients = top.length;
    returnGaps.sort((a, b) => a - b);
    const median = returnGaps.length
      ? returnGaps.length % 2
        ? returnGaps[(returnGaps.length - 1) / 2]
        : (returnGaps[returnGaps.length / 2 - 1] + returnGaps[returnGaps.length / 2]) / 2
      : null;
    const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : null);

    // Monthly trend: the 12 months ending with the range's last month
    const [toYear, toMonth] = to.split('-').map(Number);
    const trend = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(Date.UTC(toYear, toMonth - 12 + i, 1));
      const key = d.toISOString().slice(0, 7);
      return { month: key, newClients: 0, returningClients: 0, visits: 0 };
    });
    for (const c of clients.values()) {
      const firstMonth = c.visits[0].day.slice(0, 7);
      const seen = new Set<string>();
      for (const v of c.visits) {
        const row = trend.find((t) => t.month === v.day.slice(0, 7));
        if (!row) continue;
        row.visits++;
        if (seen.has(row.month)) continue;
        seen.add(row.month);
        if (row.month === firstMonth) row.newClients++;
        else row.returningClients++;
      }
    }

    // Lifetime loyalty distribution
    const loyalty = [
      { label: '1 visita', min: 1, max: 1, clients: 0 },
      { label: '2–3 visitas', min: 2, max: 3, clients: 0 },
      { label: '4–6 visitas', min: 4, max: 6, clients: 0 },
      { label: '7+ visitas', min: 7, max: Infinity, clients: 0 },
    ];
    for (const c of clients.values()) {
      const bucket = loyalty.find((l) => c.visits.length >= l.min && c.visits.length <= l.max);
      if (bucket) bucket.clients++;
    }

    // Follow-up list, as of today (independent of the selected range)
    const today = dayKey(new Date());
    const followUp: Array<{
      id: string;
      name: string;
      phone: string | null;
      /** Authorised promotions (Ley 1581); without it only reminders or a permission request. */
      promotions: boolean;
      /** Signed paper consent version (v01, v02), null when not recorded. */
      consentForm: string | null;
      lastVisit: string;
      daysSince: number;
      lastServices: string[];
      totalVisits: number;
      cycleDays: number;
      bucket: FollowUpBucket;
      lastContactAt: string | null;
      permissionAskedAt: string | null;
    }> = [];
    for (const [id, c] of clients) {
      if (hasUpcoming.has(id) || c.anonymized) continue;
      const last = c.visits[c.visits.length - 1];
      const daysSince = daysBetween(last.day, today);
      const cycleDays = visitCycleDays(last.retouchIntervals);
      const bucket = followUpBucket(daysSince, cycleDays);
      if (!bucket) continue;
      followUp.push({
        id,
        name: c.name,
        phone: c.phone,
        promotions: c.promotions,
        consentForm: c.consentForm,
        lastVisit: last.day,
        daysSince,
        lastServices: last.services,
        totalVisits: c.visits.length,
        cycleDays,
        bucket,
        lastContactAt: lastContact.get(id)?.toISOString() ?? null,
        permissionAskedAt: permissionAsked.get(id)?.toISOString() ?? null,
      });
    }
    followUp.sort((a, b) => a.daysSince - b.daysSince);

    const totalAttempted = completedInRange + cancelled + noShow;

    return {
      range: { from, to, prevFrom, prevTo },
      summary: {
        activeClients,
        newClients,
        returningClients: activeClients - newClients,
        visits,
        revenue,
        avgTicket: visits > 0 ? Math.round(revenue / visits) : 0,
        avgVisitsPerClient: activeClients > 0 ? Math.round((visits / activeClients) * 10) / 10 : 0,
        medianReturnDays: median,
        prevActiveClients: prevActive,
        retainedClients: retained,
        retentionPct: pct(retained, prevActive),
        cancelled,
        noShow,
        cancellationPct: pct(cancelled, totalAttempted),
        noShowPct: pct(noShow, totalAttempted),
      },
      trend,
      loyalty: loyalty.map(({ label, clients: n }) => ({ label, clients: n })),
      // Erased clients count in the totals but are never listed
      topClients: top
        .filter((c) => !clients.get(c.id)?.anonymized)
        .sort((a, b) => b.revenue - a.revenue || b.visits - a.visits)
        .slice(0, 10),
      followUp,
      thresholds: {
        defaultCycle: DEFAULT_RETOUCH_INTERVAL_DAYS,
        atRiskAfterDue: AT_RISK_AFTER_DUE_DAYS,
        lostAfterDue: LOST_AFTER_DUE_DAYS,
      },
    };
  }
}
