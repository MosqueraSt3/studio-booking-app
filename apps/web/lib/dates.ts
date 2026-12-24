/**
 * The calendar day on the studio's clock, as YYYY-MM-DD. Never use toISOString() for this: it answers in UTC,
 * where the next day starts at 7 p.m. in Colombia.
 */
export const localDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** First and last moment of a day at the studio (Colombia has no daylight saving time). */
export const dayStart = (day: string) => `${day}T00:00:00-05:00`;
export const dayEnd = (day: string) => `${day}T23:59:59-05:00`;
