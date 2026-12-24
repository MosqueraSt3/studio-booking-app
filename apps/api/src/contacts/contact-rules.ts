import { ContactType } from '@studio/types';
import { dayKey, isoWeekday, minutesOfDay, shiftDay } from '../common/utils/studio-time';

/** Days before the same client may be written to again: at most one contact a week. */
export const CONTACT_GAP_DAYS = 7;

/**
 * What may be sent to a client, by her authorisations (Ley 1581): an offer only with her promotions authorisation,
 * the retouch reminder with the signed service consent, and the permission request once, to whoever has not given it.
 */
export const allowedTypes = (c: { promotions: boolean; consentForm: string | null; permissionAskedAt: Date | string | null }) => {
  const types: ContactType[] = [];
  if (c.consentForm || c.promotions) types.push(ContactType.REMINDER);
  if (c.promotions) types.push(ContactType.OFFER);
  else if (!c.permissionAskedAt) types.push(ContactType.PERMISSION);
  return types;
};

const easter = (year: number) => {
  // Anonymous Gregorian algorithm
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

/** The next Monday, or the same day if it is one (Ley 51 de 1983, "ley Emiliani"). */
const toMonday = (key: string) => shiftDay(key, (8 - isoWeekday(key)) % 7);

/** Colombia's public holidays of a year, as YYYY-MM-DD. */
export const colombianHolidays = (year: number) => {
  const md = (m: number, d: number) => `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const e = easter(year);
  return new Set([
    md(1, 1), md(5, 1), md(7, 20), md(8, 7), md(12, 8), md(12, 25),
    ...[md(1, 6), md(3, 19), md(6, 29), md(8, 15), md(10, 12), md(11, 1), md(11, 11)].map(toMonday),
    shiftDay(e, -3), shiftDay(e, -2), // Holy Thursday and Good Friday
    shiftDay(e, 43), shiftDay(e, 64), shiftDay(e, 71), // Ascension, Corpus Christi, Sacred Heart, on Mondays
  ]);
};

/**
 * Whether a promotional message may be sent now (Ley 2300 de 2023, art. 3 and art. 5 par. 3): Monday to Friday 7 a. m.
 * to 7 p. m., Saturday 8 a. m. to 3 p. m., never on Sundays or holidays. The reason is shown to the team.
 */
export const contactWindow = (now = new Date()): { open: boolean; reason?: string } => {
  const day = dayKey(now);
  const weekday = isoWeekday(day);
  const minutes = minutesOfDay(now);
  if (colombianHolidays(Number(day.slice(0, 4))).has(day)) return { open: false, reason: 'Hoy es festivo' };
  if (weekday === 7) return { open: false, reason: 'Hoy es domingo' };
  if (weekday === 6) {
    return minutes >= 8 * 60 && minutes < 15 * 60 ? { open: true } : { open: false, reason: 'Los sábados solo de 8 a. m. a 3 p. m.' };
  }
  return minutes >= 7 * 60 && minutes < 19 * 60 ? { open: true } : { open: false, reason: 'Entre semana solo de 7 a. m. a 7 p. m.' };
};
