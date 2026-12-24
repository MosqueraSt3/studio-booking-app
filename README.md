# Natalia Vásquez Studio · Booking and management app

The app a lash, brow and micropigmentation studio in Ibagué, Colombia, uses every day: agenda, bookings,
clients, services, fortnightly finances and a post-appointment satisfaction survey. It is also the data
source of [Lumen](https://github.com/MosqueraSt3/lumen-beauty-intelligence), the studio's market
intelligence platform, which reads it through a read-only, column-restricted database role.

Built and run by Steven Mosquera for the studio, and published with its permission. The screenshots use
**fictional demo data** (`packages/db/prisma/demo-data.ts`); no real client appears in this repository.

| Client activity and follow-up | Bookings |
|---|---|
| ![Client activity: active, new and returning clients, loyalty and who to contact](docs/img/actividad.jpg) | ![Bookings list with status and survey button](docs/img/citas.jpg) |
| **Satisfaction survey (client side)** | **Sending the survey** |
| ![Public survey page: 1 to 5 stars, optional comment and data-use consent](docs/img/encuesta.jpg) | ![Survey window: send by WhatsApp, copy link, or open on the studio's device](docs/img/encuesta-envio.jpg) |
| **Services with retouch cycle** | **Statistics** |
| ![Services grouped by section, with price, retouch price and cycle](docs/img/servicios.jpg) | ![Weekly and monthly figures and revenue per service](docs/img/estadisticas.jpg) |

## What it does

- **Agenda, calendar and bookings** with the status machine PENDING → CONFIRMED → COMPLETED / CANCELLED /
  NO_SHOW, deposits and no-show fines, and conflict detection inside a transaction (`SELECT … FOR UPDATE`).
- **Retouch cycle per service.** Each service says how many days until the client is due again; the client
  follow-up list (*Clientes → Actividad*) groups clients into *due*, *at risk* and *lapsed* from that cycle, with
  a one-click WhatsApp message.
- **Satisfaction survey.** For a completed booking, staff send a secret link by WhatsApp or open it on the
  studio's device. The public page asks for 1–5 stars, an optional comment and the data-use authorisation
  required by Colombian law (Ley 1581 de 2012). Answers are private, one per booking, rate limited.
- **Fortnightly finances** (*quincenas*): daily income, fixed expenses carried over between periods, and an
  annual overview. CSV exports for bookings, clients and finances.
- **Services, staff and availability** management.

## Architecture

```
apps/api         NestJS 10 · REST API · JWT access token + httpOnly refresh cookie · Swagger in dev
apps/web         Next.js 14 (App Router) · Tailwind with the studio's brand tokens · Spanish UI
packages/db      Prisma 5 schema, migrations, seed and demo data (PostgreSQL 16)
packages/schemas Zod schemas shared by API and web
packages/types   Shared TypeScript types
```

Turborepo and pnpm workspaces; PostgreSQL in Docker Compose. How to publish it: [docs/deploy.md](docs/deploy.md).

**Design decisions** are logged in [DECISIONS.md](DECISIONS.md). Some highlights:

- Only the studio team signs in; client accounts cannot log in, and the login is rate limited (D007).
- The survey link is a random token; the public page shows the service and the day, never client data (D006).
- Times are stored in UTC and reported in Bogotá time; analysis works with days, because many bookings are
  logged after the fact.
- **Privacy by design with Lumen:** the analytics role `lumen_reader` has column-level grants only. It cannot
  read names, phones, emails, notes or survey comments, and Lumen pseudonymises the IDs it extracts.
- **Content workflow:** the same data feeds Lumen's weekly short-video ideas; how bookings are measured
  against those videos is in [docs/content-workflow.md](docs/content-workflow.md).

## Run it locally

Requires Node 24 (`.nvmrc`), pnpm 10 and Docker.

```bash
nvm use
pnpm install
cp .env.example .env                       # set POSTGRES_PASSWORD
docker compose up -d                       # PostgreSQL 16
cp apps/api/.env.example apps/api/.env     # same password; and apps/web/.env.example → apps/web/.env
pnpm --filter @studio/db exec prisma migrate deploy
SEED_ADMIN_PASSWORD='…' pnpm --filter @studio/db exec prisma db seed   # 12 characters or more
pnpm dev                                   # web on :3000, API on :3001 (Swagger at /api/docs)
```

The seed creates an admin (see `packages/db/prisma/seed.ts`), the services and two weeks of availability.
For screenshots or a demo, fill a **separate** database whose name contains `demo` with fictional clients,
bookings and survey answers (the script refuses any other database):

```bash
DATABASE_URL=postgresql://…/lashes_demo pnpm --filter @studio/db db:demo
```

## Security, performance and data

- [Diagrams (Spanish)](docs/arquitectura.md): production, publishing, booking states, surveys, data and permissions.
- [Performance](docs/performance.md): latency of the main routes with 5 years of synthetic data, and how to repeat it.
- [Data governance](DATA_GOVERNANCE.md): personal-data inventory, access, retention, client rights and backups (Ley 1581).
- [Backups](docs/backups.md): daily encrypted copies, and how to restore them.

## Status

In daily use at the studio since Q4 2026, online since 19 December 2026. Next steps are tracked as issues:
deleting bookings created by mistake, changing a booking's service, a security,
performance and data-governance review, and inviting clients to leave a Google review after the survey.

## License

Code under the [MIT License](LICENSE). The studio's name, logos and brand assets (`apps/web/public/brand`,
`BRAND.md`) belong to Natalia Vásquez Studio and are not covered by the license.
