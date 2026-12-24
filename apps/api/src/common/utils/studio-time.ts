// Business day boundaries are the studio's local calendar, not UTC
export const STUDIO_TZ = 'America/Bogota';

const dayKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: STUDIO_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: STUDIO_TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** Studio-local calendar day as YYYY-MM-DD */
export const dayKey = (d: Date) => dayKeyFormatter.format(d);

/** Studio-local time as HH:mm */
export const timeKey = (d: Date) => timeFormatter.format(d);

// Colombia has no daylight saving time, so the offset is fixed. Never use setHours/getHours for business days:
// they follow the server's time zone, which is UTC on most hosts.
const STUDIO_OFFSET = '-05:00';

/** First instant of a studio-local day (YYYY-MM-DD) */
export const dayStart = (key: string) => new Date(`${key}T00:00:00.000${STUDIO_OFFSET}`);

/** Last instant of a studio-local day (YYYY-MM-DD) */
export const dayEnd = (key: string) => new Date(`${key}T23:59:59.999${STUDIO_OFFSET}`);

/** Studio-local minutes since midnight */
export const minutesOfDay = (d: Date) => {
  const [h, m] = timeKey(d).split(':').map(Number);
  return h * 60 + m;
};

export const daysBetween = (fromKey: string, toKey: string) =>
  Math.round((Date.parse(`${toKey}T00:00:00Z`) - Date.parse(`${fromKey}T00:00:00Z`)) / 86_400_000);

export const shiftDay = (key: string, days: number) =>
  new Date(Date.parse(`${key}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** ISO weekday of a YYYY-MM-DD key: 1 = Monday … 7 = Sunday */
export const isoWeekday = (key: string) => {
  const day = new Date(`${key}T00:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
};

export const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

// Follow-up buckets are relative to the client's retouch cycle: the retouch interval of the services in the
// client's last visit (Service.retouchIntervalDays). Services without one fall back to the lash cycle: fills happen every
// ~2–3 weeks (median gap in real data: 14 days, p75: 19).
export const DEFAULT_RETOUCH_INTERVAL_DAYS = 21;
// Past the cycle, how long until a client counts as at risk and then as lost. With the default 21-day cycle these
// give the original fixed thresholds: due at 21, at risk at 45, lost at 90 days.
export const AT_RISK_AFTER_DUE_DAYS = 24;
export const LOST_AFTER_DUE_DAYS = 69;

export type FollowUpBucket = 'due' | 'at_risk' | 'lost';

/** The cycle of a visit: the shortest retouch interval among its services (the first one to come due). */
export const visitCycleDays = (intervals: Array<number | null>): number => {
  const known = intervals.filter((d): d is number => d !== null && d > 0);
  return known.length ? Math.min(...known) : DEFAULT_RETOUCH_INTERVAL_DAYS;
};

export const followUpBucket = (daysSince: number, cycleDays = DEFAULT_RETOUCH_INTERVAL_DAYS): FollowUpBucket | null =>
  daysSince >= cycleDays + LOST_AFTER_DUE_DAYS
    ? 'lost'
    : daysSince >= cycleDays + AT_RISK_AFTER_DUE_DAYS
      ? 'at_risk'
      : daysSince >= cycleDays
        ? 'due'
        : null;
