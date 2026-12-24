# Lashes Studio — Project Context

This is a TypeScript monorepo for a lashes studio booking web application built with Turborepo, NestJS, Next.js 14, Prisma, and PostgreSQL.

## Quick orientation

```
apps/api        NestJS backend — runs on port 3001
apps/web        Next.js 14 (App Router) — runs on port 3000
packages/db     Prisma schema and generated client (@studio/db)
packages/schemas Zod validation schemas (@studio/schemas)
packages/types  TypeScript interfaces (@studio/types)
packages/ui     Shared React components (@studio/ui)
packages/config Shared ESLint and TypeScript configs (@studio/config)
e2e             Browser test of the whole app, desktop and phone (@studio/e2e). New screens: add them to SCREENS
```

## Essential commands

```bash
# Use the pinned Node version (24, from .nvmrc)
nvm use

# Install all dependencies
pnpm install

# Start everything in dev mode
pnpm dev

# Start only the API
pnpm --filter @studio/api dev

# Start only the web app
pnpm --filter @studio/web dev

# Run all tests
pnpm test

# Use the app in a browser, against the production images and an empty database (Docker, Chrome, ports 80 and 443)
pnpm --filter @studio/e2e e2e

# Run lint across all packages
pnpm lint

# Build everything (what CI runs)
pnpm build

# Prisma: create a migration after schema changes
pnpm --filter @studio/db exec prisma migrate dev --name <migration-name>

# Prisma: apply migrations in production
pnpm --filter @studio/db exec prisma migrate deploy

# Prisma: run the seed script
pnpm --filter @studio/db exec prisma db seed

# Prisma: open Prisma Studio (visual DB browser)
pnpm --filter @studio/db exec prisma studio

# Open Swagger/OpenAPI docs (dev only)
open http://localhost:3001/api/docs
```

## Architecture rules

- **No Prisma in controllers** — all DB access goes through NestJS services
- **No `any` types** — use `unknown` and narrow, or define a proper interface
- **Shared validation** — Zod schemas in @studio/schemas are the single source of truth. NestJS uses them via ZodValidationPipe. Next.js uses them in form validation
- **Environment variables** — validated at startup via Zod in `apps/api/src/config/env.ts`. Never access `process.env` directly outside that file
- **Auth** — JWT access token (15min) carried as Bearer in Authorization header. Refresh token (7 days) in httpOnly cookie. Never store access token in localStorage
- **Roles** — ADMIN, STAFF, CLIENT. Admin routes require ADMIN or STAFF. Public booking routes require no auth
- **Business days** — use `dayStart`, `dayEnd`, `dayKey` and `minutesOfDay` from `common/utils/studio-time.ts`. Never `setHours`/`getHours`: servers run in UTC
  In the web app use `lib/dates.ts`, never `toISOString()` for a day: in UTC tomorrow starts at 7 p.m.
- **Phones** — the app is used mostly on a phone. Every screen must work at 375 px: bottom tabs (`MobileNav`), lists instead of
  wide tables below `md`, dialogs that scroll, no action that only appears on hover, and a question before deleting
- **Password hashes** — `PrismaService` omits `passwordHash` from every query; only the login asks for it
- **Audit log** — mark routes that export, delete or change prices, commissions or finances with `@Audit(action, entity)`. Never put
  personal data in its detail: only the values listed in `audit/audit-detail.ts` are copied
- **Erased clients** — `anonymizedAt` marks a client whose data was erased: her bookings still count in income and statistics, but she
  must not appear in lists, searches or follow-ups
- **Failed requests** — load lists with `useRemote` and show `LoadFailed`: an empty list must mean "no data", never "no connection".
  Do not swallow errors with an empty `catch`; what a screen does not handle is shown by `ErrorNotice`. Never retry a change automatically
- **Enums** — use Prisma enums for BookingStatus, UserRole, ReminderChannel, ReminderStatus. Never use raw strings for these values

Diagrams (Spanish) of production, publishing, booking states, surveys and data: `docs/arquitectura.md`. Update them in the same PR when a change
alters what they show.

## Domain model (quick reference)

| Entity | Key relations |
|--------|--------------|
| User | Base identity (CLIENT / STAFF / ADMIN) |
| Staff | 1:1 extension of User with studio profile |
| Service | Belongs to ServiceCategory, offered by many Staff |
| AvailabilitySlot | Belongs to Staff, one per time window per day |
| Booking | Client (User) + Staff + Service + time window |
| BookingReminder | Belongs to Booking, sent via WHATSAPP / EMAIL / SMS |
| ClientNote | Staff note on a Client, always is_private=true in MVP |

## Booking status machine

```
PENDING → CONFIRMED   (staff confirms)
PENDING → CANCELLED   (client or admin cancels)
CONFIRMED → COMPLETED (appointment happened)
CONFIRMED → CANCELLED (requires cancellation_reason)
CONFIRMED → NO_SHOW   (client did not appear)
COMPLETED → CANCELLED (correction, requires cancellation_reason)
CANCELLED → PENDING   (the appointment is taken up again)
```

Any other transition throws a `BadRequestException`.

## Availability conflict detection

When creating a booking, always run this check inside a transaction with `SELECT ... FOR UPDATE`:

```sql
SELECT id FROM bookings
WHERE staff_id = $staffId
  AND status NOT IN ('CANCELLED', 'NO_SHOW')
  AND starts_at < $endsAt
  AND ends_at > $startsAt
FOR UPDATE
```

If any row is returned, throw `ConflictException('Ese horario ya está ocupado')`.

## MVP scope (Sprint 1 focus)

Sprint 1 delivers:
- Full monorepo scaffold
- Prisma schema with all MVP tables + migrations + seed
- NestJS: Auth, Services, Availability, Bookings, Clients, Stats modules
- Next.js: Admin dashboard (login, agenda, calendar, booking form, client list/detail, services, availability, stats)

**Not in MVP:** Stripe, portfolio gallery, reviews, patch test tracking, Google Calendar sync, retail products.

## Code style

- Arrow functions for React components: `const MyComponent = () => { ... }`
- Named exports for components, default exports for Next.js pages/layouts
- Services are `@Injectable()` classes with constructor-injected dependencies
- DTOs use `class-validator` decorators AND have a corresponding Zod schema in @studio/schemas
- Tailwind CSS only — no CSS modules, no styled-components, no inline style objects
- File naming: `kebab-case.ts` for all files, `PascalCase.tsx` for React components

## Environment setup

Node 24 is required (pinned in `.nvmrc`, same as the landing page): run `nvm use` first.
Copy `.env.example` to `.env` in both `apps/api` and `apps/web` and fill in values.
PostgreSQL must be running on localhost:5432 with a database named `lashes_studio`.

Default seed admin credentials:
- Email: admin@lashesstudio.com
- Password: the one you set in `SEED_ADMIN_PASSWORD` (the seed refuses to run without it, or in production)

To change a team member's email or password: `pnpm --filter @studio/db account`.
Publishing: see docs/deploy.md.

## Decisions log

See DECISIONS.md at repo root for architecture decisions made during development.

## Brand manual

See BRAND.md at repo root for the brand standard: colors, typography, and logo usage rules.
Any design work (new screens, restyling existing ones) must follow BRAND.md — use the `brand.*`
Tailwind color tokens (`bg-brand-brown`, `text-brand-cream`, etc.) instead of default Tailwind
colors or raw hex values.

- Fonts: Urbanist for everything (`font-sans`, the default) and Sacramento (`font-firma`) only for
  one- or two-word accents. Same fonts as the landing page (`../NVSLandingPage`).
- Bubbleboddy and Autography have NO commercial license: never use them.

## Claude Code setup

Same structure as the other Natalia Vásquez Studio repos:

- `AGENTS.md` is the project context; `CLAUDE.md` is a symlink to it. Both are committed.
- `.claude/settings.json` (committed): shared permissions and hooks.
- `.claude/hooks/validar.sh`: Stop hook. On changed lines only, blocks raw hex colors, default
  Tailwind palette classes and the unlicensed fonts; then typechecks `apps/web` if it changed.
- `.claude/settings.local.json` (gitignored): personal overrides.

## Current sprint

**Sprint 1** — Monorepo scaffold + NestJS backend + admin frontend
