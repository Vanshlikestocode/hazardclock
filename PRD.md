# Hazardclock: product requirements

**One line.** Know which Awaab's Law deadline is next, why, and prove you met it: from £600 a year, no consultants.

## Users and jobs

Small registered providers in England: under 1,000 homes, often 2-10 office staff, running repairs from email and a spreadsheet.

| User | Job |
|---|---|
| Housing/repairs officer | "When a tenant reports something, tell me what I must do and by when, without reading the Regulations again." |
| Manager or chief executive | "Show me in ten seconds what is overdue or about to be." |
| Whoever answers a complaint | "Give me the whole dated story of this case for the Ombudsman, the Regulator or a solicitor." |

About 1,100 private registered providers own fewer than 1,000 homes (83% of 1,343; RSH 2026 briefing).

## Why they would switch

| Rival | What it is | Our edge |
|---|---|---|
| Made Tech Hazard Case Management | £16,000/yr for up to 4,000 homes, plus £819 a day to implement (its G-Cloud price list) | A 300-home landlord pays us £600. No implementation days. |
| Fixflo with Aidenn | Property-management repairs suite; price on request plus £75/month; mainly private renting | Only Awaab's Law, social housing, public price, try without talking to sales |
| M3Central | About £3 a home a year plus set-up (unverified, from a search summary) | £1 a home, every date shows its regulation and how it was counted |
| A spreadsheet | Free; what most of them use | Bank holidays, resets, rehousing triggers and an audit trail that shows edits |

Specific and checkable: each date shows the rule, the quote and the days it skipped; the app never holds tenant data on a server.

## v1 scope

In: no-sign-up demo; live board; log a report; suggested category with human confirmation; every deadline in `RULES.md`; append-only audit trail; evidence pack; CSV import for homes and reports; workspace backup and restore; pricing; plain legal wording.

Out (planned, shown as planned): accounts and shared workspaces, email reminders, repairs contractor hand-off, photo evidence, written-summary letters, per-person redaction, Phase 3 hazards, private renting.

## Rules the product never breaks

- The model suggests; a named person decides. It never lowers, closes or dismisses a case.
- Deadlines count from awareness, never from when someone clicked confirm.
- History is added to, never edited. A mistake is corrected by a new entry with a reason.
- Tenant data stays in the browser.
- It is an aid, not legal advice, and says so wherever a date is shown.

## Price

£1 a home a year, minimum £600, excluding VAT. No payment flow in v1. Ceiling at 100% share of small providers is roughly £0.7m a year, so private renting is the second market once the Renters' Rights Act extension starts (no date yet).

## Metrics

- Activation: a visitor confirms a category and sees a deadline (target 40% of demo starts). Not measured in v1: no analytics are installed.
- Retention: a landlord logs or closes a case in 3 of 4 weeks.
- Outcome: share of duties met on time.
- **Month-6 kill line:** fewer than 15 paying landlords, or under £10,000 a year recurring: stop.

## Biggest risks

1. A wrong label harms a tenant. Mitigation: push towards urgent, human confirms, publish the miss rate.
2. A wrong date. Mitigation: each rule tested; sources and check date shown.
3. Browser-only data can be lost. Mitigation: backup prompts; accounts are the first planned feature, and probably a condition of the first sale.
4. Tiny budgets and a small market.
