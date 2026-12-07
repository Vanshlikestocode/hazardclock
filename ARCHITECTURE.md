# Architecture

A static Next.js site. No server code, no database, no accounts, no analytics, no outside requests.

    browser
      UI (React)  ->  store.ts (append)  ->  IndexedDB, one database per workspace (demo / mine)
                          |
                    events[]  (append-only, SHA-256 chained)
                          |
           cases.ts   fold events into cases
           duties.ts  cases + now -> duties with due dates      (pure)
           calendar.ts  UK time, working days, bank holidays     (pure)
           triage.ts  text -> suggested category and reasons     (pure, weights in JSON)

## Decisions

| Decision | Why | Cost |
|---|---|---|
| Events are the only stored data | The audit trail is the database, so it can't drift from it | Rebuilt on each load; fine to thousands of cases |
| Nothing derived is stored | A rule fix corrects every date at once | - |
| Hash chain | An edited or missing entry is detected on load, import and export | Tamper-*evident*, not tamper-proof: someone with the browser could rebuild the whole chain. Exported packs print the last hash, which pins history up to then |
| Correct by voiding | `void` entries name the entry and the reason; both stay visible | - |
| IndexedDB, not localStorage | Room for thousands of entries, atomic appends, safe with two tabs open | - |
| Static export | Tenant data can't reach a server that doesn't exist; a strict CSP (`connect-src 'self'`) enforces it | Reminders and sharing need accounts later |
| Triage is logistic regression plus safety rules, max of both | Runs instantly offline, inspectable, no API. Rules can only raise | Trained on synthetic text; see `ml/README.md` |

## The block

`src/scene/court.ts` draws it, knowing only window numbers and statuses. `src/lib/windows.ts` (pure, tested) decides which home sits behind each of the 24 windows. `useCourt.ts` loads it late and stops it when it isn't needed. The board works the same without it.

## Time

All law is UK time. Instants are stored as UTC; form values are read as Europe/London whatever the device is set to. Working-day deadlines end at London midnight. The 24 hours is elapsed time.

## Testing

Unit (Vitest): calendar, duties, events, CSV, triage. Browser (Playwright + axe) against the production build at 375 px and desktop, then against the live URL.
