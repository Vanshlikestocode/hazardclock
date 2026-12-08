# Hazardclock

**[Try it live](https://hazardclock.vercel.app)**: no sign-up needed.

[![Hazardclock home page](docs/images/home.jpg)](https://hazardclock.vercel.app)

![Hazardclock in use](docs/images/in-use.jpg)

Helps small social landlords in England meet Awaab's Law deadlines. It shows which home's clock runs out next, the rule behind each date, and the evidence for what was done.

An aid, not legal advice.

![A brick block of flats at night, with red, amber and green windows where a deadline is running](public/og.png)

## What it does

- **Board:** a 3D block where each window is a home, lit by its most urgent deadline, beside a working list. Drag the next fortnight to see what happens if nobody acts.
- **Suggestion:** reads a report and suggests emergency, significant or neither. A person has to confirm before any clock starts. It missed 2 of 17 emergencies in the government's examples and 10 of 60 in a harder set, and it flags many routine reports ([details](ml/README.md)).
- **Deadlines:** 24 hours, then 10, 3 and 5 working days, then 12 weeks, plus second visits and rehousing. Each one cites its regulation ([rules table](RULES.md)).
- **Audit trail:** entries can be added or struck out, never changed. Each is sealed to the one before, so edits made outside the app show up.
- **Files:** CSV import for homes and reports, a printable evidence pack, full backup and restore.

Everything stays in the browser's own storage. There is no server, account or tracking.

Planned, not built: accounts, email reminders, photos, removing one person's details.

## Run it

Needs Node 22.18 or later.

```bash
npm ci
npm run dev        # http://localhost:3911
```

```bash
npm run lint && npm run types && npm test
npm run build && npm run e2e      # needs: npx playwright install chromium
BASE_URL=https://example.com npm run e2e
```

## How it's made

Next.js static export, with no backend. The block is three.js, built entirely in code. Every change is an event in IndexedDB; cases and deadlines are worked out from those events by pure functions in `src/lib`. All dates are UK dates whatever the device says. See [ARCHITECTURE.md](ARCHITECTURE.md), [PRD.md](PRD.md) and [DESIGN.md](DESIGN.md).

## Limits

- Rules checked on 7 December 2026 against SI 2025/1042 as amended by SI 2026/1195. They need checking again when the law changes.
- Covers tenancies from registered providers in England. Not licences, leaseholds or shared ownership.
- One browser, one set of records: no sharing between colleagues yet.
- No landlord has used it yet.

## Licence

MIT. Contains public sector information under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Young Serif is under the SIL Open Font Licence (`src/app/fonts/OFL.txt`), and three.js is MIT. Components in `src/components/vendor` are adapted from React Bits (MIT + Commons Clause), Kokonut UI and Watermelon UI, and keep their own licences.
