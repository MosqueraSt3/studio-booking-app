# Content workflow: the app's part

Every week [Lumen](https://github.com/MosqueraSt3/lumen-beauty-intelligence) proposes five short-video ideas
for the studio, built from this week's trends and the studio's own data (Lumen's `docs/content-workflow.md`
and ADR 0009). This app is where that data starts and where the videos are judged: a video worked if it
brought bookings, not only views.

```mermaid
flowchart LR
    A[App: bookings, services,<br/>survey, finances] -->|lumen_reader, read-only| L[Lumen: brief<br/>aggregates only]
    L --> C[Claude: trends + 5 ideas]
    C --> P[Studio records and publishes]
    P --> N[New bookings]
    N -->|how did you hear of us| A
```

## What the app gives Lumen today

Read through the `lumen_reader` role, column by column, with IDs pseudonymised by Lumen:

| Data | Used in the content brief for |
|---|---|
| Completed bookings by service and day | Top services, slow and busy weekdays, the pay-cycle effect |
| Each service's retouch interval | Clients due for a retouch, at risk or lapsed (counts only) |
| Services each client has had | Cross-sell gaps ("N of M lash clients never tried brows") |
| Fortnightly finances | Ranking services by value per hour; amounts never leave Lumen |
| Survey ratings | Average rating, once there are enough answers |

No names, phones, notes or health data are readable by that role, and none reach the ideas.

## What the app still needs

| Issue | Why it matters for content |
|---|---|
| [#24](https://github.com/MosqueraSt3/NataliaVasquezStudioMonoRepo/issues/24) How the client heard of the studio | The main measure: bookings per source and per video |
| [#20](https://github.com/MosqueraSt3/NataliaVasquezStudioMonoRepo/issues/20) Promotions consent per client | Direct offers only to clients who authorised them; the rest see public posts |
| [#21](https://github.com/MosqueraSt3/NataliaVasquezStudioMonoRepo/issues/21) Promotions box in the survey | A second way to collect that consent |
| [#22](https://github.com/MosqueraSt3/NataliaVasquezStudioMonoRepo/issues/22) WhatsApp messages by contact type | Reminder, permission and offer templates that match the rules |
| [#23](https://github.com/MosqueraSt3/NataliaVasquezStudioMonoRepo/issues/23) Win-back contact log | Measures campaigns that run next to the videos |

When Lumen starts reading a new column (for example the booking source of #24), its grant is added to
`lumen_reader` and documented in a Lumen ADR, as the existing grants are.

## Not here

The human process (who records, the weekly calendar, recording standards, the monthly review) is in the
studio's content handbook, kept outside the repositories because it is for the team, not code.
