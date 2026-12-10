/**
 * Fills a DEMO database with fictional clients, bookings and survey answers, for screenshots and demos.
 * Nothing here is real: names are combinations of common first names and surnames, phones are 300 000 00xx,
 * emails are @example.com. Run after the seed, only against a database whose name contains "demo":
 *
 *   DATABASE_URL=postgresql://.../lashes_demo pnpm --filter @studio/db exec prisma migrate deploy
 *   DATABASE_URL=... pnpm --filter @studio/db exec prisma db seed
 *   DATABASE_URL=... pnpm --filter @studio/db exec ts-node --project tsconfig.json prisma/demo-data.ts
 */
import { BookingStatus, PrismaClient, UserRole } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import * as bcrypt from 'bcryptjs';

const url = process.env.DATABASE_URL ?? '';
const dbName = url.split('/').pop()?.split('?')[0] ?? '';
if (!dbName.includes('demo')) {
  console.error(`Refusing to write demo data into "${dbName}": the database name must contain "demo".`);
  process.exit(1);
}

const prisma = new PrismaClient();

// Deterministic pseudo-random numbers (mulberry32), so every run builds the same demo
let state = 20261210;
const rand = () => {
  state |= 0;
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(items: T[]): T => items[Math.floor(rand() * items.length)];

const FIRST = ['Laura', 'Valentina', 'Camila', 'Daniela', 'Sofía', 'Paula', 'Juliana', 'Andrea', 'Carolina',
  'Mariana', 'Natalia', 'Isabella', 'Sara', 'Manuela', 'Ana María', 'Luisa', 'Gabriela', 'María José'];
const LAST = ['Rodríguez', 'Gómez', 'López', 'Martínez', 'García', 'Hernández', 'Ramírez', 'Torres', 'Díaz',
  'Moreno', 'Vargas', 'Rojas', 'Castro', 'Ortiz', 'Ruiz', 'Suárez', 'Reyes', 'Cárdenas'];
const COMMENTS = ['Me encantó el resultado, muy natural.', 'Súper puntual y el lugar muy agradable.',
  'Duraron perfectas hasta el retoque.', 'Me gustaría más horarios los sábados.', 'Excelente atención.'];

const DAY_MS = 86_400_000;
const CLIENTS = 110;
const HISTORY_DAYS = 180;

/** A Bogotá wall-clock time (UTC-5, no DST) as a UTC Date. */
const bogota = (day: Date, hour: number) =>
  new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour + 5));

const workday = (d: Date) => (d.getUTCDay() === 0 ? new Date(d.getTime() + DAY_MS) : d);

async function main() {
  const staff = await prisma.staff.findFirst({ orderBy: { displayOrder: 'asc' } });
  const services = await prisma.service.findMany({ where: { isActive: true } });
  if (!staff || services.length === 0) throw new Error('Run the seed first: no staff or services found.');
  if ((await prisma.user.count({ where: { role: UserRole.CLIENT } })) > 0) {
    console.log('Demo data already present: nothing to do.');
    return;
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today.getTime() - HISTORY_DAYS * DAY_MS);
  let bookings = 0;
  let reviews = 0;

  for (let i = 1; i <= CLIENTS; i++) {
    const client = await prisma.user.create({
      data: {
        email: `clienta${String(i).padStart(2, '0')}@example.com`,
        fullName: `${pick(FIRST)} ${pick(LAST)}`,
        phone: `30000000${String(i).padStart(2, '0')}`,
        // Clients do not sign in: a random password nobody knows
        passwordHash: await bcrypt.hash(randomBytes(16).toString('hex'), 4),
        role: UserRole.CLIENT,
      },
    });
    const service = pick(services);
    const cycle = service.retouchIntervalDays ?? 21;
    const loyalty = rand();
    let day = workday(new Date(start.getTime() + Math.floor(rand() * (HISTORY_DAYS - 10)) * DAY_MS));
    let visit = 0;

    while (day.getTime() <= today.getTime() + 7 * DAY_MS) {
      const startsAt = bogota(day, pick([9, 10, 11, 14, 15, 16]));
      const past = day.getTime() < today.getTime();
      const roll = rand();
      const status = !past
        ? BookingStatus.CONFIRMED
        : roll > 0.08
          ? BookingStatus.COMPLETED
          : roll > 0.02
            ? BookingStatus.CANCELLED
            : BookingStatus.NO_SHOW;
      const isRetouch = visit > 0 && service.retouchPrice !== null && rand() < 0.7;
      const booking = await prisma.booking.create({
        data: {
          clientId: client.id,
          staffId: staff.id,
          serviceId: service.id,
          startsAt,
          endsAt: new Date(startsAt.getTime() + service.durationMinutes * 60_000),
          status,
          isRetouch,
          priceCharged: isRetouch && service.retouchPrice ? service.retouchPrice : service.price,
          depositAmount: rand() < 0.3 ? 20000 : 0,
          fineAmount: status === BookingStatus.NO_SHOW ? 10000 : 0,
          cancellationReason: status === BookingStatus.CANCELLED ? 'Reprogramó por viaje' : null,
        },
      });
      bookings++;

      // Survey answers for about half of the completed bookings of the last two months
      if (status === BookingStatus.COMPLETED && today.getTime() - day.getTime() < 60 * DAY_MS && rand() < 0.5) {
        const r = rand();
        await prisma.review.create({
          data: {
            clientId: client.id,
            staffId: staff.id,
            bookingId: booking.id,
            rating: r < 0.05 ? 3 : r < 0.3 ? 4 : 5,
            comment: rand() < 0.4 ? pick(COMMENTS) : null,
            isVisible: false,
            consentAt: new Date(startsAt.getTime() + 6 * 3_600_000),
          },
        });
        reviews++;
      }

      visit++;
      if (rand() > 0.35 + 0.6 * loyalty) break; // she stops coming
      day = workday(new Date(day.getTime() + Math.max(7, Math.round(cycle * (0.8 + rand() * 0.5))) * DAY_MS));
    }
  }
  console.log(`Demo data: ${CLIENTS} clients, ${bookings} bookings, ${reviews} survey answers.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
