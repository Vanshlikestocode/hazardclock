# Rules table

Every deadline Hazardclock calculates, from the legislation itself. All checked **7 December 2026**.
The app's copy is `src/lib/rules.ts`; a test fails if this file and the code disagree on a quote.

## Sources

| Short name | What it is | Link |
|---|---|---|
| 2025 Regs | SI 2025/1042, Hazards in Social Housing (Prescribed Requirements) (England) Regulations 2025, in force 27 Oct 2025 | https://www.legislation.gov.uk/uksi/2025/1042 |
| 2026 Regs | SI 2026/1195, the Amendment Regulations, made 13 Nov 2026, in force **30 Nov 2026** (Phase 2) | https://www.legislation.gov.uk/uksi/2026/1195/made |
| HHSRS 2026 | SI 2026/571, which renumbers the hazard list Phase 2 points at | https://www.legislation.gov.uk/uksi/2026/571/made |
| LTA 1985 | Landlord and Tenant Act 1985, s.10A (who is covered; the "all reasonable endeavours" defence) | https://www.legislation.gov.uk/ukpga/1985/70/section/10A |
| Guidance | MHCLG, Awaab's Law Phase 2 guidance for social landlords, updated 30 Nov 2026 | https://www.gov.uk/government/publications/awaabs-law-phase-2-guidance-for-social-housing-landlords/awaabs-law-phase-2-guidance-for-social-landlords |
| Bank holidays | GOV.UK bank holidays feed, England and Wales, published to 26 Dec 2029 | https://www.gov.uk/bank-holidays.json |

legislation.gov.uk had not yet merged the 2026 amendments into the 2025 text on the check date, so both instruments were read.

## Deadlines

| Id | Duty | Deadline | Rule | Quote |
|---|---|---|---|---|
| emergency | Emergency: investigate and finish safety work | 24 elapsed hours from having reasonable grounds | 2025 Regs, reg 5(4), 5(8)(a) | "the period of 24 hours beginning— (a) where Condition 1 applies, at the time that Condition 1 begins to apply" |
| emergency-found | A standard, renewed or further investigation finds an emergency | Safety work within 24 elapsed hours of that investigation | 2025 Regs, reg 5(4)(b), 5(8)(b) | "where Condition 2 applies, at the time that the investigation that identifies the relevant safety work is completed" |
| investigate | Potential significant hazard: investigate | 10 working days, day 1 is the day after awareness | 2025 Regs, reg 6(4) | "the period of 10 working days beginning on the day after the day on which the lessor becomes aware of the issue of concern" |
| investigate-extended | Tenant asks for an in-person inspection before the investigation ends | 10 working days from the day after the request | 2025 Regs, reg 6(2)(b), 6(4) | "the period of 10 working days beginning on the day after the day on which the lessee requests the physical inspection" |
| renewed | Tenant asks for an in-person inspection after a remote investigation | 10 working days from the day after the request | 2025 Regs, reg 7(2) | "before the end of the period of 10 working days beginning on the day after the day on which the lessee makes that request" |
| further | Further investigation needed to work out the repair | As soon as reasonably practicable (no fixed date) | 2025 Regs, reg 8(2) | "The lessor must secure that the further investigation is completed by a competent investigator as soon as reasonably practicable." |
| summary | Written summary to the tenant, unless all required work is finished first | 3 working days from the day after the investigation | 2025 Regs, reg 9(4) | "the period of 3 working days beginning on the day after the day on which the relevant investigation is completed" |
| safety | Significant hazard: finish safety work | 5 working days from the day after the investigation | 2025 Regs, reg 11(2)(a) | "within the period of 5 working days beginning on the day after the day on which the relevant investigation is completed" |
| prevent-begin | Begin work to stop it recurring, or take steps to | 5 working days from the day after the investigation (or the further investigation, if the work had to wait for it) | 2025 Regs, reg 13(2) | "Before the end of the period of 5 working days beginning with the relevant day" |
| prevent-12w | If it could not begin in 5 working days, it must begin | As soon as reasonably practicable, and within 12 weeks of the investigation that found the hazard | 2025 Regs, reg 13(3)(b) | "before the end of the period of 12 weeks beginning with the day after the day on which the relevant investigation that determined that the social home is affected by a significant hazard or emergency hazard is completed" |
| rehouse | Safety work cannot be finished in time: alternative accommodation, free to the tenant | From the moment the 24 hours or 5 working days end | 2025 Regs, reg 16(1) | "from the time that the initial remediation period ends until the appropriate time, unless the lessee refuses" |
| advice | Anyone staying on while it is unsafe: written safety advice | Before the 24 hours or 5 working days end, or as soon as practicable after | 2025 Regs, reg 17(2) | "before the end of the initial remediation period or as soon as reasonably practicable thereafter" |
| update | Keep the tenant informed until the work is done | No fixed date | 2025 Regs, reg 14(2) | "The lessor must take reasonable steps to keep the lessee informed about the timing and progress of the required work" |

## How days are counted

- **Working day**, 2025 Regs reg 2: "any day other than— (a) a Saturday or Sunday, (b) Christmas Day or Good Friday, or (c) a day which is a bank holiday under the Banking and Financial Dealings Act 1971 in England and Wales."
- **Day 1** is the day after the trigger. If that day is not a working day, the count starts on the next one. The deadline is the end (midnight, UK time) of the last working day.
- **24 hours is elapsed time.** It runs through nights, weekends and bank holidays. Guidance 1.4: "The exception is the 24 hour timeframe for emergency hazards, which starts as soon as a landlord becomes aware of a potential hazard." When clocks change, 24 real hours still pass, so the wall-clock time shifts by one hour. *(Our reading: the Regulations don't mention clock changes.)*
- **12 weeks** is 84 calendar days, day 1 being the day after the investigation.
- Past 26 December 2029 there is no published bank holiday list, so the app refuses to calculate a working-day deadline instead of guessing.

## Which hazards count

- **Emergency** (since 27 Oct 2025): any HHSRS hazard except overcrowding that a reasonable landlord "would make safe within 24 hours" (reg 3, as amended).
- **Significant** (reg 3 as amended): one a reasonable landlord "would make safe within 15 working days" but not 24 hours, **and** of these types:
  - since 27 Oct 2025: damp and mould;
  - since **30 Nov 2026** (Phase 2; HHSRS Sch 1 paras 2, 3, 14A, 18A, 21, 22, 23, 23A, 29): excess cold, excess heat, domestic hygiene (including pests, sanitation, food), falls on the level, falls on stairs, falls between levels, electrical, fire and explosions, structural collapse.
- **Not covered as significant yet:** all other hazards, such as indoor air pollutants (carbon monoxide), water supply, security and noise. They still count when they are emergencies. Phase 3 will add them; the guidance gives no date.
- **Excluded fire hazards:** fire risks from the structure, external walls, common parts and flat entrance doors of multi-home buildings, which the Fire Safety Order covers (reg 3(2) as amended).
- **Homes covered** (LTA 1985 s.10A; Guidance 1.5): tenancies of social homes let by registered providers. Not licences, long leases or shared ownership. This matters for supported housing, which is often let on licence.
- **Known before the start date** (reg 21): the clock runs only once the problem is reported again, or materially changes, on or after the start date.

## Where the law changed our plan

1. Our brief said "a person must confirm before any clock starts". In law the clock starts when the landlord **becomes aware** (Guidance 4: "Triage is part of this initial determination and is not a separate step in the timeframes"). So a person still confirms the category, but the deadline is always counted **from awareness**. Unconfirmed reports sit at the top of the board showing what each choice would mean.
2. Our research said Phase 2 added all emergency hazards. They have applied since 27 October 2025.
3. Our research missed the new "15 working days" test and the excluded fire hazards.
