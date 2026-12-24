# Data governance

What personal data the app stores, why, who sees it, where it goes and for how long, under Colombia's
Ley 1581 de 2012 (habeas data) and Decreto 1377 de 2013 (now in Decreto 1074 de 2015). Reviewed on
2026-12-13. The data controller is the studio owner, a natural person; the public data-processing policy
is the privacy page of the studio's website. Companion document: `docs/performance.md`.

## 1. Inventory

Class: **P** personal, **S** sensitive (Ley 1581 art. 5: health, among others), **O** operational,
**F** financial, **E** evidence of consent.

| Data | Class | Purpose | Who sees it in the app | Leaves the app through |
|---|---|---|---|---|
| `users.full_name`, `phone`, `email` (clients) | P | Identify the client, confirm and remind appointments | ADMIN, STAFF | Clients CSV export; never to Lumen |
| `users.birth_date`, `favorite_color` | P | Optional: birthday greeting, personal touch | ADMIN, STAFF | Clients CSV export |
| `users.avatar_url` | P | Optional photo | ADMIN, STAFF | — |
| `users.consent_form_signed_at`, `consent_form_version` | E | Proof that the client signed the treatment consent (the form itself stays on paper) | ADMIN, STAFF | — |
| `users.promotions_consent`, `_at`, `_source` | E | Proof of authorisation for promotional messages (#20) | ADMIN, STAFF | Lumen gets only the yes/no |
| `client_notes.content` | P (risk of S) | Professional notes on the client (style, preferences) | ADMIN, STAFF: all notes, because the `is_private` flag is stored but not enforced (security finding S8) | — |
| `patch_tests.notes` | **S risk** | Result of the patch test before lash services | ADMIN, STAFF | — |
| `bookings.notes`, `cancellation_reason` | P / O | Context of an appointment | ADMIN, STAFF | Bookings CSV export |
| `bookings` dates, service, price, deposit, fine, source | O / F | Agenda, finances, Lumen analysis | ADMIN, STAFF | CSV export; Lumen (pseudonymised client id) |
| `reviews.rating`, `comment`, `consent_at` | P / E | Satisfaction survey | ADMIN, STAFF | Lumen gets ratings only, not comments |
| `daily_incomes`, `report_expenses`, `financial_reports.notes`, `staff.commission_pct` | F | Fortnightly finances, commissions | ADMIN, STAFF | Finance CSV exports; Lumen gets amounts and percentages, never expense names |
| `balance_sheets`, `balance_items` (what the studio owns and owes at the end of each month) | F | Balance general | ADMIN only | — (not exported, Lumen has no grant) |
| `pocket_movements` (opening balance of each pocket, money in and out with a short note), `report_configs.staff_paid`, `owner_withdrawn` | F | Balance general filled from the fortnights | ADMIN only | — (not exported, Lumen has no grant) |
| `client_contacts` (type and date of each WhatsApp message opened from Actividad, never its text), `message_templates` | E / O | One permission request per client, at most one contact a week, proof of what was sent (#22) | ADMIN, STAFF; texts edited by ADMIN | Her data report |
| `refresh_tokens` | Security | Sessions of the team | — | — |

Lumen reads through the `lumen_reader` role, which has **column-level** grants on 11 tables (only 3 columns of
`users`, none of them name, phone or email) and pseudonymises the client id on its side (Lumen ADR 0004).

## 2. Current state (2026-12-13)

- **Policy published:** yes, on the studio's website (privacy page), with the controller, purposes, rights and
  the channel to exercise them.
- **Treatment consent recorded in the app:** none of the clients has `consent_form_signed_at` filled in, although
  the paper form is signed in the studio. The evidence exists only on paper.
- **Promotions authorisation:** no client has it yet, so no promotional message may be sent (the win-back work,
  #21–#23, is on hold for this reason).
- **Data quality:** about two thirds of the clients have an empty-string phone (`''`) instead of `NULL`, so the
  database cannot tell "unknown" from "blank" and cannot enforce a unique phone. Booking times are mostly logged
  after the fact: analyse days, not hours.
- **Backups:** daily, encrypted, in iCloud Drive since 2026-12-19 (docs/backups.md).
- **Audit trail:** sign-ins, exports, deletions and changes to prices, commissions and finances (#34). It stores who, when and
  from which IP, never clients' names, phones or notes. Only ADMIN reads it.

## 3. Rules

### Collection and consent
1. Collect only what the agenda needs: name and phone are required; email, birth date, colour and photo are optional.
2. **No health data in the app.** Allergies, conditions or medication go on the paper consent form only. `client_notes`
   and `patch_tests.notes` record the result ("apta / no apta, repetir en N días"), never the medical reason.
3. When registering a client, record the date and version of the signed treatment consent
   (`consent_form_signed_at`, `consent_form_version`). The paper form is kept in the studio's locked archive.
4. Promotions only with an explicit, separate yes, stored with date and source (#20). Reminders of the client's own
   appointments do not need it.

### Access
| Area | ADMIN | STAFF (today) | STAFF (proposed) |
|---|---|---|---|
| Agenda, bookings, clients, notes | yes | yes | yes |
| Statistics | yes | yes | yes |
| CSV exports (client data) | yes | yes | **no** |
| Finances: read | yes | yes | own income only |
| Finances: edit entries, expenses, commission | yes | yes | **no** |
| Staff, services, availability | yes | no | no |

The proposed column needs the owner's decision (security finding S2).

### Retention
| Data | Kept while | Then |
|---|---|---|
| Active client (a booking in the last 3 years) | indefinitely | — |
| Inactive client (no booking for 3 years) | 3 years after the last booking | **Anonymise:** name → "Clienta anonimizada", phone, birth date, colour and photo → `NULL`, email → an address that identifies nobody, notes deleted. Bookings and ratings stay for the history, without identity. |
| Survey comments | 3 years | The text is deleted automatically when someone signs in; the rating stays |
| Free-text booking notes and cancellation reasons | with the booking | Cleared when the client is anonymised |
| Finances | 10 years (commercial books, Código de Comercio art. 60) | Delete |
| Audit trail | 1 year | Deleted automatically when someone signs in |
| Expired refresh tokens | 30 days after expiry | Deleted automatically when someone signs in |
| CSV exports on a laptop | while in use | Delete the file; never send it by WhatsApp or email |

**Review:** the Clients screen tells the ADMIN when someone has gone 3 years without a booking and lists them. Nobody is erased
automatically.

Anonymise instead of delete so the studio keeps its history and Lumen keeps its trends. **How:** in the client's file,
"Eliminar datos" (ADMIN). A client without bookings is deleted whole. It refuses while she has an upcoming booking, and it
cannot be undone. Backups keep the old data until they expire (12 months at most): after restoring one, erase again whoever
had asked for it.

### Rights of the client
- **Consult** what is stored: answer within 10 business days (Ley 1581 art. 14). "Descargar sus datos" in her file gives the text.
- **Correct, update or delete / revoke** authorisation: answer within 15 business days (art. 15).
- Channel: the WhatsApp and email published in the privacy policy. Whoever receives the request writes it down with
  the date; the ADMIN answers.
- Deletion is anonymisation (above) unless a legal duty requires keeping a record, such as an invoice.

### Backups
- Daily encrypted `pg_dump` of `lashes_studio`, stored outside the studio's computer.
- Keep 30 daily and 12 monthly copies.
- Every quarter, restore the latest copy into a scratch database and check the row counts.
- Backups are personal data too: the same retention applies, and the key never lives next to the copies.

### Quality
- Phones in one format (`+57` plus 10 digits), `NULL` when unknown, unique when present.
- Look for duplicate clients by name and phone before creating one.

## 4. Work items

| Issue | What |
|---|---|
| #36 | Automated, encrypted backups with a quarterly restore test |
| #37 | Anonymise instead of delete; export one client's data; retention jobs |
| #38 | Phone quality and recording the signed consent |
| #33 | STAFF access to exports and finances (owner's decision) |
| #34 | Audit trail of sensitive actions |
