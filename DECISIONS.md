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

### D008 — Promotions consent and booking source
Promotions need their own prior, express and provable authorisation (Ley 1581 de 2012); the service consent
(reminders, follow-up) does not imply it. Each client keeps `promotions_consent` (false by default), when and
how it was given (`CONSENTIMIENTO_FISICO`, `WHATSAPP`, `ENCUESTA`) and the revocation date, set through
`PATCH admin/clients/:id/consent`: granting requires the source, revoking keeps the date. The signed paper
consent is recorded only as its version (v01, v02) and date: **health answers stay on paper and never enter
the app.** *Clientes → Actividad* shows per client what may be sent: offers (authorised), the retouch reminder
(signed consent) or only a permission request.

Each booking may carry `source` (how the client heard of the studio) and an optional `source_code` (the video
or campaign she mentioned), so content is judged by the bookings it brings (*Estadísticas → ¿Cómo se
enteraron?*). Both are optional. None of these columns is granted to Lumen's `lumen_reader`; reading
`source` from Lumen needs its own grant and a Lumen ADR.

### D009 — Ready to publish (#35)
- **One server with Docker Compose**, web and API on two names of the same domain so the `sameSite=lax` session
  cookie works. Redis was never used and is gone. Steps and hosting comparison in `docs/deploy.md`.
- **Studio time, not server time.** Day boundaries are computed for Bogotá; `setHours` followed the server's zone,
  so a host in UTC would have shown evening bookings on the wrong day.
- **Password hashes never leave the API.** `GET /admin/bookings/:id` used to include the professional's hash;
  `PrismaService` now omits it from every query.
- **Inactive professionals lose access at once**, and "deleting" one deactivates them: bookings, notes and income
  are studio history. Private notes are for their author and ADMIN.
- **Reusing a revoked refresh token closes all that user's sessions**, except within 10 seconds of its rotation
  (two tabs refreshing at once).
- **The API does not start in production** with the example secret or password, or without https.
- The web sends a CSP with a nonce per request, so pages are rendered on demand instead of at build time.
