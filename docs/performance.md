# Performance

Measured on 2026-12-13. Goal: API under 300 ms and the survey page under 2 s on a phone with mobile data.

## Method

- **Data:** never the real database. `scripts/perf/synthetic-years.sql` copies the demo database
  (`lashes_demo`, 6 months, 110 fictional clients) nine times back in time, giving 5 years: 2,800 bookings,
  1,100 clients, 420 survey answers. The real studio logs about 530 bookings a year, so this is roughly its
  size in 2031.
- **Timing:** `scripts/perf/bench-api.sh <database>` starts the built API in production mode, signs in as the
  demo admin and reports the median and maximum of 7 requests per route after one warm-up (local machine,
  Postgres 16 in Docker).

## Results (median ms, 6 months → 5 years)

| Route | 6 months | 5 years | Response at 5 years |
|---|---:|---:|---:|
| Agenda, today | 3 | 2 | < 1 KB |
| Bookings, one month | 7 | 7 | 30 KB |
| Clients list (paginated) | 3 | 4 | 6 KB |
| Client activity, one year | 11 | 54 | 250 KB |
| Statistics, one year | 3 | 5 | < 1 KB |
| Services, one year | 10 | 17 | 1 KB |
| Booking sources, one year | 9 | 10 | < 1 KB |
| Annual finances | 4 | 4 | 5 KB |
| CSV export, all bookings | 20 | 119 | 834 KB |
| CSV export, clients | 8 | 32 | 175 KB |

Every route stays well under the 300 ms goal. The two that grow with the number of clients are client
activity (it returns every client with their visits) and the CSV exports, both linear and acceptable.

**Web bundle** (`next build`): 87 KB of shared JavaScript; the heaviest page is 105 KB first load; the survey
(`/encuesta/[token]`) is 97 KB. That downloads in under a second on 4G.

**Indexes:** bookings (staff + dates, client + date), `booking_reminders` (schedule + status) and unique keys on
`users.email`, `reviews.booking_id`, `bookings.survey_token` cover the current queries. `client_notes` has no
index on `client_id`; with a few hundred notes it does not matter yet.

## Published app (2026-12-19)

The server answers in about 7 ms and sits idle; the wait is the network. Ibagué to New York is 82 ms per round trip, and
the connection measured loses packets at times: about one answer in four took an extra half second, also against
other sites. So what matters is the number of round trips.

| Screen | Before, real connection | After, simulated 82 ms, no loss |
|---|---:|---:|
| Open Agenda | 4.1 s | 0.3 s |
| Go to Statistics | 0.9 s | 0.1 s |
| Go to Clients | 2.0 s | 0.3 s |

The columns are not the same conditions: part of the difference is the packet loss. What changed:

- The API is served under `app.<domain>/api`. On its own domain the browser asked permission (CORS preflight) before every
  request.
- The menu downloads its pages in advance and keeps them for 5 minutes; they are empty shells without data.
- The clients list no longer downloads the page of every client shown.
- HTTP/3 is open (UDP 443). Caddy already announced it, but the port was closed.

## Conclusion

No optimisation is worth doing now. Revisit when:

- client activity passes ~200 ms or 1 MB: paginate it or compute it in SQL;
- `client_notes` passes a few thousand rows: add an index on `(client_id, created_at)`;
- the survey page has not been measured with Lighthouse on a mid-range phone yet.

## How to repeat

```bash
docker exec lashes_postgres psql -U postgres -c "create database lashes_perf template lashes_demo"
docker exec -i lashes_postgres psql -U postgres -d lashes_perf < scripts/perf/synthetic-years.sql
pnpm turbo build --filter=@studio/api
scripts/perf/bench-api.sh lashes_demo && scripts/perf/bench-api.sh lashes_perf
```
