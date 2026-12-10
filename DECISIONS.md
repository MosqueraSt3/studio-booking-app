# Architecture Decisions

## Sprint 1

### D001 — Token storage
Access token stored in memory (React state/context) only. Refresh token in httpOnly cookie. This prevents XSS token theft.

### D002 — Price currency
All prices stored in COP (Colombian Pesos) as Decimal(10,2). No currency conversion in MVP.

### D003 — Availability time format
`start_time` and `end_time` stored as `String` in "HH:MM" format rather than DateTime to avoid timezone issues with daily recurring slots.

### D004 — Client notes always private
`is_private` defaults to `true` on `client_notes`. No public note support in MVP.

### D005 — Admin booking status default
Bookings created via `POST /admin/bookings` default to `CONFIRMED` (not `PENDING`) since admin pre-confirms on behalf of client.

### D006 — Client satisfaction survey
After a COMPLETED booking, staff open "Encuesta" in Citas → Lista de citas to get a secret link
(`/encuesta/<token>`, random 24 chars in `bookings.survey_token`), send it by WhatsApp or open it on the
studio's device. The public page shows only the service and the day, never client data. The answer is a
`reviews` row (one per booking, `is_visible = false`: private feedback, never published) with the moment the
client accepted the Ley 1581 de 2012 authorisation in `consent_at`, which is required. Links accept answers
for 30 days after the appointment. The public endpoints are rate limited (30 reads, 5 answers a minute per IP).
The link only works for clients once the app is reachable from the internet (`NEXT_PUBLIC_APP_URL`).

### D007 — Only the studio team signs in
There is no client portal, so `POST /auth/login` rejects CLIENT accounts with the same "Invalid credentials"
as an unknown email, after a dummy bcrypt comparison so both take as long. Clients created without a password
get the hash of a random value (they used to share a fixed default one); migration
`20261210200000_reset_default_client_passwords` replaced the existing ones. Login is limited to 5 attempts a
minute per IP and refresh to 60. Behind a proxy or tunnel (#8), set Express `trust proxy` so the limit sees
the client's IP and not the proxy's.
