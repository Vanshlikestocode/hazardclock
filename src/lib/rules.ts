export const CHECKED = "7 December 2026";
export const SOURCES = {
  regs: { name: "2025 Regulations (SI 2025/1042)", url: "https://www.legislation.gov.uk/uksi/2025/1042" },
  amend: { name: "2026 Amendment Regulations (SI 2026/1195)", url: "https://www.legislation.gov.uk/uksi/2026/1195/made" },
  act: { name: "Landlord and Tenant Act 1985, section 10A", url: "https://www.legislation.gov.uk/ukpga/1985/70/section/10A" },
  guidance: { name: "MHCLG Phase 2 guidance", url: "https://www.gov.uk/government/publications/awaabs-law-phase-2-guidance-for-social-housing-landlords/awaabs-law-phase-2-guidance-for-social-landlords" },
  triage: { name: "MHCLG hazards guidance", url: "https://www.gov.uk/government/publications/awaabs-law-phase-2-hazards-guidance-for-social-landlords/awaabs-law-phase-2-guidance-to-support-triaging-of-hazards" },
  holidays: { name: "GOV.UK bank holidays", url: "https://www.gov.uk/bank-holidays" },
} as const;

type Rule = { title: string; limit: string; reg: string; quote: string };
export const RULES = {
  emergency: { title: "Investigate the emergency", limit: "24 hours", reg: "Reg 5(4), 5(8)(a)", quote: "the period of 24 hours beginning— (a) where Condition 1 applies, at the time that Condition 1 begins to apply" },
  "emergency-safe": { title: "Make the home safe", limit: "24 hours", reg: "Reg 5(4), 5(8)(a)", quote: "the period of 24 hours beginning— (a) where Condition 1 applies, at the time that Condition 1 begins to apply" },
  "emergency-found": { title: "Make safe (emergency found)", limit: "24 hours", reg: "Reg 5(4)(b), 5(8)(b)", quote: "where Condition 2 applies, at the time that the investigation that identifies the relevant safety work is completed" },
  investigate: { title: "Investigate", limit: "10 working days", reg: "Reg 6(4)", quote: "the period of 10 working days beginning on the day after the day on which the lessor becomes aware of the issue of concern" },
  "investigate-extended": { title: "Investigate in person", limit: "10 working days from the request", reg: "Reg 6(2)(b), 6(4)", quote: "the period of 10 working days beginning on the day after the day on which the lessee requests the physical inspection" },
  renewed: { title: "Investigate again, in person", limit: "10 working days from the request", reg: "Reg 7(2)", quote: "before the end of the period of 10 working days beginning on the day after the day on which the lessee makes that request" },
  further: { title: "Finish the further investigation", limit: "As soon as reasonably practicable", reg: "Reg 8(2)", quote: "The lessor must secure that the further investigation is completed by a competent investigator as soon as reasonably practicable." },
  summary: { title: "Give the tenant a written summary", limit: "3 working days", reg: "Reg 9(4)", quote: "the period of 3 working days beginning on the day after the day on which the relevant investigation is completed" },
  safety: { title: "Finish the safety work", limit: "5 working days", reg: "Reg 11(2)(a)", quote: "within the period of 5 working days beginning on the day after the day on which the relevant investigation is completed" },
  "safety-rehoused": { title: "Finish the safety work", limit: "As soon as reasonably practicable, because the household has been offered somewhere else", reg: "Reg 5(5), 11(2)(b)", quote: "where the lessor complies with Part 6 (temporary rehousing etc.), as soon as reasonably practicable thereafter" },
  "prevent-begin": { title: "Begin work to stop it coming back, or take steps to", limit: "5 working days", reg: "Reg 13(2)", quote: "Before the end of the period of 5 working days beginning with the relevant day" },
  "prevent-12w": { title: "Begin work to stop it coming back", limit: "12 weeks at the latest", reg: "Reg 13(3)(b)", quote: "before the end of the period of 12 weeks beginning with the day after the day on which the relevant investigation that determined that the social home is affected by a significant hazard or emergency hazard is completed" },
  "prevent-done": { title: "Finish the work to stop it coming back", limit: "Within a reasonable period", reg: "Reg 13(4)", quote: "The lessor must secure that the relevant supplementary preventative work is completed within a reasonable period." },
  rehouse: { title: "Offer somewhere else to stay if it won't be safe", limit: "When the safety deadline ends", reg: "Reg 16(1)", quote: "from the time that the initial remediation period ends until the appropriate time, unless the lessee refuses" },
  advice: { title: "Give written safety advice to anyone staying", limit: "Before the safety deadline ends", reg: "Reg 17(2)", quote: "before the end of the initial remediation period or as soon as reasonably practicable thereafter" },
} satisfies Record<string, Rule>;
export type RuleId = keyof typeof RULES;

/** `since`: the day a significant hazard of this type came into scope; null if it hasn't. */
export const HAZARDS = {
  damp: { label: "Damp and mould", since: "2025-10-27" },
  cold: { label: "Excess cold, no heating", since: "2026-11-30" },
  heat: { label: "Excess heat", since: "2026-11-30" },
  falls: { label: "Falls", since: "2026-11-30" },
  structure: { label: "Structural collapse", since: "2026-11-30" },
  fire: { label: "Fire and explosions, inside the home", since: "2026-11-30" },
  electrical: { label: "Electrical", since: "2026-11-30" },
  hygiene: { label: "Hygiene, pests, toilets and drains", since: "2026-11-30" },
  "fire-common": { label: "Fire safety of shared parts, outside walls or flat front doors", since: null },
  overcrowding: { label: "Overcrowding", since: null },
  other: { label: "Anything else (gas fumes, water supply, security, noise)", since: null },
} as const;
export type Hazard = keyof typeof HAZARDS;
export const EMERGENCY_SINCE = "2025-10-27";

export const TENURES = {
  tenancy: "Tenancy",
  licence: "Licence",
  shared: "Shared ownership or leasehold",
} as const;
export type Tenure = keyof typeof TENURES;
