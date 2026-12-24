import { dayEnd, dayKey, dayStart, minutesOfDay } from './studio-time';

// Hosts usually run in UTC: these must give Bogotá's calendar whatever the server's time zone.
describe('studio day boundaries', () => {
  it('a 7 p. m. appointment belongs to the same studio day, though it is the next day in UTC', () => {
    const sevenPm = new Date('2026-12-17T00:00:00Z');
    expect(dayKey(sevenPm)).toBe('2026-12-16');
    expect(minutesOfDay(sevenPm)).toBe(19 * 60);
    expect(sevenPm >= dayStart('2026-12-16') && sevenPm <= dayEnd('2026-12-16')).toBe(true);
  });

  it('a day starts and ends at 5:00 UTC', () => {
    expect(dayStart('2026-12-16').toISOString()).toBe('2026-12-16T05:00:00.000Z');
    expect(dayEnd('2026-12-16').toISOString()).toBe('2026-12-17T04:59:59.999Z');
  });
});
