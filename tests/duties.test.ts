import { describe, expect, it } from "vitest";
import { endOf, fromLondon, HOUR } from "../src/lib/calendar";
import { fold, type ActKind, type Event, type Home, type Investigation, type Level } from "../src/lib/events";
import { position, preview, scopeProblem } from "../src/lib/duties";
import type { Hazard, RuleId } from "../src/lib/rules";

const T = (d: string, t = "10:00") => fromLondon(d, t);
const HOME: Home = { ref: "H1", address: "1 Test Street", tenure: "tenancy" };

class Builder {
  events: Event[] = [];
  constructor(public aware: number, home: Home = HOME) {
    this.push("report", { home, text: "x", awareAt: aware, source: "Phone", suggestion: { level: "significant", hazard: "damp", signs: [] } });
  }
  push(type: string, data: object, at = 0) {
    this.events.push({ seq: this.events.length + 1, at, by: "T", type, caseId: "C", data, prev: "", hash: "" } as unknown as Event);
    return this;
  }
  decide(level: Level, hazard: Hazard = "damp", startedAt = this.aware) { return this.push("decide", { level, hazard, startedAt, reason: "r" }); }
  inv(at: number, d: Partial<Investigation> = {}) {
    return this.push("investigation", { kind: "standard", investigator: "S", inPerson: true, finding: "significant", safety: true, prevent: false, further: false, ...d, at, note: "" });
  }
  act(kind: ActKind, at: number) { return this.push("act", { kind, at, note: "" }); }
  at(now: number) { return position(fold(this.events).cases.get("C")!, now); }
  duty(rule: RuleId, now: number) { return this.at(now).duties.find((d) => d.rule === rule); }
}

const MON = T("2026-12-07"); // aware Monday 7 December 2026, 10:00

describe("before a person decides", () => {
  it("runs no clock, and shows what each choice would mean from awareness", () => {
    const p = new Builder(MON).at(MON + HOUR);
    expect(p.bucket).toBe("decide");
    expect(p.duties).toEqual([]);
    expect(preview(MON).emergency).toBe(T("2026-12-08"));
    expect(preview(MON).significant.due).toBe(endOf("2026-12-21"));
  });
});

describe("emergency (reg 5)", () => {
  it("ends 24 hours after awareness however late someone confirms", () => {
    const d = new Builder(MON).decide("emergency", "electrical").duty("emergency", MON + 23 * HOUR)!;
    expect(d.due).toBe(MON + 24 * HOUR);
    expect(d.status).toBe("soon");
  });
  it("is overdue at exactly 24 hours, not a moment before", () => {
    const b = new Builder(MON).decide("emergency", "electrical");
    expect(b.duty("emergency", MON + 24 * HOUR - 1)!.status).toBe("soon");
    expect(b.duty("emergency", MON + 24 * HOUR)!.status).toBe("overdue");
  });
  it("runs straight through a weekend and bank holidays", () => {
    const xmas = T("2026-12-24", "16:00");
    expect(new Builder(xmas).decide("emergency", "cold").duty("emergency", xmas)!.due).toBe(T("2026-12-25", "16:00"));
  });
  it("is 24 real hours when the clocks change", () => {
    const spring = T("2027-03-27", "14:00"), autumn = T("2027-10-30", "14:00");
    expect(new Builder(spring).decide("emergency", "cold").duty("emergency", spring)!.due).toBe(T("2027-03-28", "15:00"));
    expect(new Builder(autumn).decide("emergency", "cold").duty("emergency", autumn)!.due).toBe(T("2027-10-31", "13:00"));
  });
  it("counts from when grounds arose, if that was later", () => {
    expect(new Builder(MON).decide("emergency", "cold", MON + 50 * HOUR).duty("emergency", MON)!.due).toBe(MON + 74 * HOUR);
  });
  it("investigation and safety work share the same 24 hours", () => {
    const b = new Builder(MON).decide("emergency", "electrical").inv(MON + 20 * HOUR, { kind: "emergency", finding: "emergency" });
    expect(b.duty("emergency", MON + 21 * HOUR)!.status).toBe("met");
    expect(b.duty("emergency-safe", MON + 21 * HOUR)!.due).toBe(MON + 24 * HOUR);
    expect(b.act("safety-done", MON + 25 * HOUR).duty("emergency-safe", MON + 30 * HOUR)!.status).toBe("late");
  });
  it("accepts a home made safe during the visit, before it was written up", () => {
    const b = new Builder(MON).decide("emergency", "electrical").act("safety-done", MON + 2 * HOUR).inv(MON + 3 * HOUR, { kind: "emergency", finding: "emergency" });
    expect(b.duty("emergency-safe", MON + 4 * HOUR)!.status).toBe("met");
    expect(b.duty("rehouse", MON + 4 * HOUR)).toBeUndefined();
  });
  it("found by a standard investigation: 24 hours from that investigation", () => {
    const at = T("2026-12-10", "15:00");
    const b = new Builder(MON).decide("significant").inv(at, { finding: "emergency" });
    expect(b.duty("emergency-found", at)!.due).toBe(at + 24 * HOUR);
  });
  it("an emergency visit that finds a significant hazard gives 5 working days", () => {
    const b = new Builder(MON).decide("emergency").inv(MON + HOUR, { kind: "emergency", finding: "significant" });
    expect(b.duty("safety", MON + HOUR)!.due).toBe(endOf("2026-12-14"));
  });
});

describe("standard investigation (reg 6)", () => {
  it("10 working days, starting the day after awareness", () => {
    const d = new Builder(MON).decide("significant").duty("investigate", MON)!;
    expect(d.due).toBe(endOf("2026-12-21"));
    expect(d.days!.filter((x) => !x.off)).toHaveLength(10);
  });
  it("same deadline at 00:01 and 23:59", () => {
    for (const t of ["00:01", "23:59"]) { const s = T("2026-12-07", t); expect(new Builder(s).decide("significant").duty("investigate", s)!.due).toBe(endOf("2026-12-21")); }
  });
  it("is met until midnight and overdue at midnight", () => {
    const b = () => new Builder(MON).decide("significant");
    expect(b().duty("investigate", endOf("2026-12-21") - 1)!.status).toBe("soon");
    expect(b().duty("investigate", endOf("2026-12-21"))!.status).toBe("overdue");
    expect(b().inv(T("2026-12-21", "23:59")).duty("investigate", T("2027-01-05"))!.status).toBe("met");
    expect(b().inv(T("2026-12-22", "00:00")).duty("investigate", T("2027-01-05"))!.status).toBe("late");
  });
  it("a request for an inspection restarts the 10 days", () => {
    const b = new Builder(MON).decide("significant").act("inspection-request", T("2026-12-10"));
    expect(b.duty("investigate", MON)).toBeUndefined();
    expect(b.duty("investigate-extended", MON)!.due).toBe(endOf("2026-12-24"));
  });
  it("warns in the last two working days", () => {
    const b = new Builder(MON).decide("significant");
    expect(b.at(T("2026-12-16", "12:00")).bucket).toBe("ontime");
    expect(b.at(T("2026-12-17", "12:00")).bucket).toBe("soon"); // Friday and Monday left
  });
});

describe("written summary (reg 9)", () => {
  const DONE = T("2026-12-11", "15:00"); // Friday
  it("3 working days after the investigation", () => expect(new Builder(MON).decide("significant").inv(DONE).duty("summary", DONE)!.due).toBe(endOf("2026-12-16")));
  it("is owed even when nothing was found", () => {
    const b = new Builder(MON).decide("significant").inv(DONE, { finding: "neither", safety: false });
    expect(b.at(DONE).duties.map((d) => d.rule)).toEqual(["investigate", "summary"]);
  });
  it("is not owed if all the work finishes first", () => {
    const b = new Builder(MON).decide("significant").inv(DONE, { prevent: true }).act("safety-done", T("2026-12-14")).act("prevent-done", T("2026-12-15"));
    expect(b.duty("summary", T("2026-12-20"))!.status).toBe("met");
  });
  it("is still owed if only some of the work finished, or it finished late", () => {
    expect(new Builder(MON).decide("significant").inv(DONE, { prevent: true }).act("safety-done", T("2026-12-14")).duty("summary", T("2026-12-20"))!.status).toBe("overdue");
    expect(new Builder(MON).decide("significant").inv(DONE).act("safety-done", T("2026-12-17")).duty("summary", T("2026-12-20"))!.status).toBe("overdue");
  });
  it("each investigation needs its own; one given before doesn't count", () => {
    const b = new Builder(MON).decide("significant").act("summary", T("2026-12-09")).inv(DONE);
    expect(b.duty("summary", DONE)!.done).toBeNull();
  });
});

describe("safety work (reg 11) and rehousing (Part 6)", () => {
  const DONE = T("2026-12-18", "15:00"), END = endOf("2026-12-29"); // 21-24 and 29 December
  const b = () => new Builder(MON).decide("significant").inv(DONE);
  it("5 working days, over Christmas", () => expect(b().duty("safety", DONE)!.due).toBe(END));
  it("flags rehousing at the same moment", () => {
    expect(b().duty("rehouse", DONE)!.due).toBe(END);
    expect(b().duty("rehouse", END)!.status).toBe("overdue");
    expect(b().duty("advice", END)!.status).toBe("overdue");
  });
  it("drops rehousing once the home is safe in time", () => expect(b().act("safety-done", T("2026-12-29")).duty("rehouse", END)).toBeUndefined());
  it("shows rehousing as missed if the home was made safe late", () => expect(b().act("safety-done", T("2026-12-30")).duty("rehouse", T("2026-12-31"))!.status).toBe("late"));
  it("rehousing in time removes the fixed date", () => {
    const d = b().act("rehoused", T("2026-12-29"));
    expect(d.duty("safety", END)).toBeUndefined();
    expect(d.duty("safety-rehoused", END)!.due).toBeNull();
  });
  it("rehousing too late does not", () => expect(b().act("rehoused", T("2026-12-30")).duty("safety", T("2026-12-31"))!.status).toBe("overdue"));
  it("a refusal needs written safety advice too", () => {
    const refused = () => b().act("rehouse-refused", T("2026-12-22"));
    expect(refused().duty("safety", DONE)!.due).toBe(END);
    expect(refused().duty("advice", DONE)!.status).not.toBe("met");
    expect(refused().act("advice", T("2026-12-22")).duty("safety-rehoused", DONE)!.due).toBeNull();
  });
  it("stops when a later investigation finds no hazard", () => {
    const d = b().inv(T("2026-12-22"), { kind: "renewed", finding: "neither", safety: false });
    expect(d.duty("safety", T("2027-01-10"))!.status).toBe("ended");
    expect(d.duty("rehouse", T("2027-01-10"))).toBeUndefined();
  });
});

describe("preventive work (reg 13)", () => {
  const DONE = T("2026-12-07", "15:00");
  const b = () => new Builder(MON).decide("significant").inv(DONE, { safety: false, prevent: true });
  it("begin or take steps in 5 working days", () => {
    expect(b().duty("prevent-begin", DONE)!.due).toBe(endOf("2026-12-14"));
    expect(b().act("prevent-begun", T("2026-12-14")).duty("prevent-begin", T("2026-12-20"))!.status).toBe("met");
  });
  it("after steps, 12 weeks from the investigation", () => {
    const d = b().act("prevent-steps", T("2026-12-09")).duty("prevent-12w", DONE)!;
    expect(d.due).toBe(endOf("2027-03-01"));
  });
  it("waits for a further investigation, but the 12 weeks still runs from the first", () => {
    const d = new Builder(MON).decide("significant").inv(DONE, { prevent: true, further: true });
    expect(d.duty("prevent-begin", DONE)).toBeUndefined();
    expect(d.duty("further", DONE)!.status).toBe("open");
    d.inv(T("2026-12-17"), { kind: "further", safety: false, prevent: true }).act("prevent-steps", T("2026-12-18"));
    expect(d.duty("prevent-begin", T("2026-12-17"))!.due).toBe(endOf("2026-12-24"));
    expect(d.duty("prevent-12w", T("2026-12-18"))!.due).toBe(endOf("2027-03-01"));
  });
  it("finishing has no fixed date", () => expect(b().act("prevent-begun", T("2026-12-09")).duty("prevent-done", DONE)!.due).toBeNull());
});

describe("renewed investigation (reg 7)", () => {
  const DONE = T("2026-12-10");
  const remote = (d: Partial<Investigation> = {}) => new Builder(MON).decide("significant").inv(DONE, { inPerson: false, finding: "neither", safety: false, ...d });
  it("10 working days from the request after a remote investigation", () => {
    const b = remote().act("inspection-request", T("2026-12-14"));
    expect(b.duty("renewed", DONE)!.due).toBe(endOf("2026-12-30"));
    expect(b.inv(T("2026-12-18"), { kind: "renewed" }).duty("renewed", T("2026-12-19"))!.status).toBe("met");
  });
  it("not if someone already visited, preventive work began, or a further investigation is due", () => {
    expect(remote({ inPerson: true }).act("inspection-request", T("2026-12-14")).duty("renewed", DONE)).toBeUndefined();
    expect(remote({ finding: "significant", prevent: true }).act("prevent-begun", T("2026-12-11")).act("inspection-request", T("2026-12-14")).duty("renewed", DONE)).toBeUndefined();
    expect(remote({ finding: "significant", further: true }).act("inspection-request", T("2026-12-14")).duty("renewed", DONE)).toBeUndefined();
  });
});

describe("worked examples from the guidance, section 10", () => {
  it("10.2: day 6 investigation, safe by day 11, summary by day 9", () => {
    const at = T("2026-12-15");
    const b = new Builder(MON).decide("significant").inv(at, { prevent: true });
    expect(b.duty("summary", at)!.due).toBe(endOf("2026-12-18"));
    expect(b.duty("safety", at)!.due).toBe(endOf("2026-12-22"));
    expect(b.duty("prevent-begin", at)!.due).toBe(endOf("2026-12-22"));
  });
  it("10.7: everything finished inside 24 hours leaves nothing owed", () => {
    const b = new Builder(MON).decide("emergency", "electrical").inv(MON + 2 * HOUR, { kind: "emergency", finding: "emergency" }).act("safety-done", MON + 3 * HOUR);
    expect(b.at(MON + 100 * HOUR).duties.every((d) => d.status === "met")).toBe(true);
  });
});

describe("scope (reg 3, reg 21, s.10A)", () => {
  const ask = (level: Level, hazard: Hazard, aware = MON, home = HOME) => scopeProblem({ home, awareAt: aware }, { level, hazard });
  it("covers all eight Phase 1 and 2 hazards", () => {
    for (const h of ["damp", "cold", "heat", "falls", "structure", "fire", "electrical", "hygiene"] as const) expect(ask("significant", h)).toBeNull();
  });
  it("other hazards only as emergencies", () => {
    expect(ask("significant", "other")).toMatch(/Phase 3/);
    expect(ask("emergency", "other")).toBeNull();
  });
  it("never overcrowding, shared-part fire safety, licences or shared ownership", () => {
    for (const l of ["significant", "emergency"] as const) {
      expect(ask(l, "overcrowding")).not.toBeNull();
      expect(ask(l, "fire-common")).not.toBeNull();
      expect(ask(l, "damp", MON, { ...HOME, tenure: "licence" })).not.toBeNull();
      expect(ask(l, "damp", MON, { ...HOME, tenure: "shared" })).not.toBeNull();
    }
  });
  it("Phase 2 hazards known before 30 November 2026 need a new report", () => {
    expect(ask("significant", "falls", T("2026-11-29", "23:59"))).toMatch(/reported again/);
    expect(ask("significant", "falls", T("2026-11-30", "00:00"))).toBeNull();
    expect(ask("significant", "damp", T("2026-11-29"))).toBeNull();
    expect(ask("emergency", "falls", T("2026-11-29"))).toBeNull();
  });
  it("out of scope sets no date, but the case stays open", () => expect(new Builder(MON).decide("neither").at(MON).bucket).toBe("noclock"));
});

it("voiding an entry undoes its effect but keeps it in the trail", () => {
  const b = new Builder(MON).decide("significant").inv(T("2026-12-08"));
  b.push("void", { seq: 3, reason: "wrong case" });
  const c = fold(b.events).cases.get("C")!;
  expect(b.at(MON).duties.map((d) => d.rule)).toEqual(["investigate"]);
  expect(c.trail).toHaveLength(4);
});

// Each of these came from the independent review: an ordinary path that used to lose a clock.
describe("no path loses a clock", () => {
  const live = (b: Builder, rule: RuleId, now: number) => b.at(now).duties.filter((d) => d.rule === rule && ["soon", "ontime", "overdue"].includes(d.status));
  it("an emergency found after an out-of-scope decision", () => {
    const found = T("2026-12-08");
    for (const b of [new Builder(MON).decide("neither"), new Builder(MON).decide("significant", "other"), new Builder(T("2026-11-20")).decide("significant", "electrical")]) {
      b.inv(found, { finding: "emergency" });
      expect(b.duty("emergency-found", found)!.due).toBe(found + 24 * HOUR);
      expect(b.at(found + HOUR).bucket).toBe("soon");
      expect(b.at(found + HOUR).outOfScope).toBeNull();
    }
    expect(new Builder(MON).decide("neither").inv(found).duty("safety", found)!.due).toBe(endOf("2026-12-15"));
  });
  it("but tenure and excluded hazards still exclude it, and no finding means no clock", () => {
    expect(new Builder(MON, { ...HOME, tenure: "licence" }).decide("neither").inv(T("2026-12-08"), { finding: "emergency" }).at(T("2026-12-09")).bucket).toBe("noclock");
    expect(new Builder(MON).decide("neither").inv(T("2026-12-08"), { finding: "neither", safety: false }).at(T("2026-12-09")).bucket).toBe("noclock");
  });
  it("an uncovered hazard that turns out not to be an emergency owes a summary only", () => {
    const b = new Builder(MON).decide("emergency", "other").inv(MON + HOUR, { kind: "emergency", finding: "significant", prevent: true });
    expect(b.at(MON + 2 * HOUR).duties.map((d) => d.rule)).toEqual(["emergency", "summary"]);
  });
  for (const finding of ["emergency", "significant"] as const) it(`a second ${finding} finding after the first was made safe`, () => {
    const again = T("2026-12-10");
    const b = new Builder(MON).decide("significant").inv(T("2026-12-08"), { finding }).act("safety-done", T("2026-12-08", "15:00")).act("summary", T("2026-12-08", "16:00")).inv(again, { kind: "renewed", finding });
    expect(live(b, finding === "emergency" ? "emergency-found" : "safety", again + HOUR)).toHaveLength(1);
    expect(live(b, "summary", again + HOUR)).toHaveLength(1);
    expect(live(b, "rehouse", again + HOUR)).toHaveLength(1);
    expect(live(b.act("safety-done", again + HOUR).act("summary", again + HOUR), finding === "emergency" ? "emergency-found" : "safety", again + 2 * HOUR)).toHaveLength(0);
  });
  it("preventive work needed again after it was finished", () => {
    const again = T("2027-01-11");
    const b = new Builder(MON).decide("significant").inv(MON + HOUR, { safety: false, prevent: true }).act("prevent-begun", T("2026-12-09")).act("prevent-done", T("2026-12-10")).inv(again, { kind: "renewed", safety: false, prevent: true });
    expect(live(b, "prevent-begin", again)).toHaveLength(1);
  });
  it("a refusal of rehousing doesn't carry over to a later emergency", () => {
    const found = T("2026-12-10");
    const b = new Builder(MON).decide("significant").inv(T("2026-12-08")).act("rehouse-refused", T("2026-12-09")).act("advice", T("2026-12-09")).inv(found, { kind: "renewed", finding: "emergency" });
    expect(b.duty("emergency-found", found)!.due).toBe(found + 24 * HOUR);
  });
  it("a tenant who asked for a visit isn't answered by a remote look", () => {
    const b = new Builder(MON).decide("significant").act("inspection-request", T("2026-12-08")).inv(T("2026-12-09"), { inPerson: false, finding: "neither", safety: false });
    expect(b.duty("investigate-extended", T("2027-02-01"))!.status).toBe("overdue");
    expect(b.inv(T("2026-12-10"), { kind: "renewed", finding: "neither", safety: false }).duty("investigate-extended", T("2027-02-01"))!.status).toBe("met");
  });
  it("a request after the deadline doesn't hide that it was missed", () => {
    const b = new Builder(MON).decide("significant").act("inspection-request", T("2027-01-05"));
    expect(b.duty("investigate", T("2027-01-05", "12:00"))!.status).toBe("overdue");
  });
  it("a renewed look that needs no further investigation starts the preventive clock", () => {
    const b = new Builder(MON).decide("significant").inv(T("2026-12-08"), { prevent: true, further: true }).inv(T("2026-12-10"), { kind: "renewed", prevent: true });
    expect(b.duty("prevent-begin", T("2026-12-10"))!.due).toBe(endOf("2026-12-17"));
  });
  it("changing the decision keeps an emergency already missed, and drops one that wasn't", () => {
    const b = new Builder(MON).push("decide", { level: "emergency", hazard: "electrical", startedAt: MON, reason: "" }, MON);
    const to = (at: number) => { const x = new Builder(MON); x.events = [...b.events]; return x.push("decide", { level: "significant", hazard: "electrical", startedAt: MON, reason: "" }, at); };
    expect(to(T("2026-12-10")).duty("emergency", T("2026-12-10"))!.status).toBe("late");
    expect(to(MON + HOUR).duty("emergency", T("2026-12-10"))).toBeUndefined();
  });
  it("an emergency decided after an earlier visit needs its own visit", () => {
    const b = new Builder(MON).decide("significant").inv(T("2026-12-08")).decide("emergency", "damp", T("2026-12-10"));
    expect(b.duty("emergency", T("2026-12-10", "12:00"))!.done).toBeNull();
  });
  it("correcting how a home is let reaches its cases, on the record", () => {
    const wrong: Home = { ...HOME, tenure: "licence" };
    const b = new Builder(MON, wrong);
    b.events.unshift({ seq: 0, at: 0, by: "T", type: "homes", data: { homes: [wrong] }, prev: "", hash: "" });
    b.decide("emergency");
    expect(b.at(MON).bucket).toBe("noclock");
    b.push("homes", { homes: [HOME] });
    expect(b.at(MON).bucket).toBe("soon");
    expect(fold(b.events).cases.get("C")!.trail.at(-1)!.type).toBe("homes");
  });
  it("a date past the published bank holidays is flagged without breaking the rest", () => {
    const p = new Builder(T("2029-12-28")).decide("significant").at(T("2029-12-28", "12:00"));
    expect(p.bucket).toBe("overdue");
    expect(p.outOfScope).toMatch(/bank holidays/);
  });
});

describe("second review", () => {
  it("a summary is still owed after changing the decision to neither", () => {
    const b = new Builder(MON).decide("emergency").inv(MON + HOUR, { kind: "emergency", finding: "neither", safety: false }).decide("neither");
    expect(b.duty("summary", T("2026-12-20"))!.status).toBe("overdue");
  });
  it("found, cleared, found again, under a neither decision", () => {
    const b = new Builder(MON).decide("neither").inv(T("2026-12-08")).inv(T("2026-12-09"), { kind: "renewed", finding: "neither", safety: false }).inv(T("2026-12-14"), { kind: "renewed" });
    expect(b.at(T("2026-12-14")).duties.filter((d) => d.rule === "safety" && d.status === "ontime")).toHaveLength(1);
  });
  it("a second emergency leaves the first one's clock alone", () => {
    const b = new Builder(MON).decide("emergency").inv(MON + 2 * HOUR, { kind: "emergency", finding: "emergency" }).decide("emergency", "damp", T("2026-12-14"));
    expect(b.duty("emergency-safe", T("2026-12-14"))!.due).toBe(MON + 24 * HOUR);
    const c = new Builder(MON).decide("significant").inv(T("2026-12-08")).act("safety-done", T("2026-12-08", "11:00")).decide("emergency", "damp", T("2026-12-09")).inv(T("2026-12-09", "11:00"), { kind: "emergency", finding: "emergency" }).act("safety-done", T("2026-12-09", "12:00")).decide("emergency", "damp", T("2026-12-14"));
    expect(c.duty("emergency-safe", T("2026-12-14"))!.status).toBe("met");
  });
  it("work before an investigation doesn't satisfy what it says is still needed", () => {
    const a = new Builder(MON).decide("significant").inv(T("2026-12-08"), { safety: false, further: true }).act("safety-done", T("2026-12-08", "11:00")).inv(T("2026-12-15"), { kind: "further" });
    expect(a.duty("safety", T("2026-12-16"))!.done).toBeNull();
    const b = new Builder(MON).decide("significant").act("safety-done", T("2026-12-08")).inv(T("2026-12-16"));
    expect(b.duty("safety", T("2026-12-16"))!.done).toBeNull();
    expect(b.duty("summary", T("2026-12-16"))!.done).toBeNull();
  });
  it("a visit that should have been an emergency one shares the emergency's 24 hours", () => {
    const b = new Builder(MON).decide("significant").inv(T("2026-12-08", "06:00"), { finding: "emergency" }).decide("emergency");
    expect(b.duty("emergency-safe", T("2026-12-08"))!.due).toBe(MON + 24 * HOUR);
  });
  it("a renewed look that finds no safety work ends that duty", () => {
    const b = new Builder(MON).decide("significant").inv(T("2026-12-08")).inv(T("2026-12-10"), { kind: "renewed", safety: false, prevent: true });
    expect(b.duty("safety", T("2027-01-10"))!.status).toBe("ended");
    expect(b.duty("rehouse", T("2027-01-10"))).toBeUndefined();
    const f = new Builder(MON).decide("significant").inv(T("2026-12-08"), { safety: false, prevent: true, further: true }).inv(T("2026-12-10"), { kind: "renewed", safety: false, prevent: true });
    expect(f.duty("further", T("2027-01-10"))!.status).toBe("ended");
    expect(f.duty("rehouse", T("2027-01-10"))).toBeUndefined();
  });
  it("a fixed hazard doesn't backdate the next one", () => {
    const at = T("2027-02-01");
    const a = new Builder(MON).decide("significant").inv(T("2026-12-08"), { safety: false, prevent: true }).act("prevent-done", T("2026-12-10")).inv(at, { kind: "renewed" });
    expect(a.duty("rehouse", at)!.due).toBe(endOf("2027-02-08"));
    const b = new Builder(MON).decide("significant").inv(T("2026-12-08")).act("safety-done", T("2026-12-09")).inv(at, { kind: "renewed", safety: false, prevent: true }).act("prevent-steps", T("2027-02-02"));
    expect(b.duty("prevent-12w", T("2027-02-03"))!.status).toBe("ontime");
  });
  it("an ended duty stays ended when later work finishes", () => {
    const b = new Builder(MON).decide("significant").inv(T("2026-12-08")).inv(T("2026-12-09"), { kind: "renewed", finding: "neither", safety: false }).inv(T("2027-01-04"), { kind: "renewed" }).act("safety-done", T("2027-01-05"));
    expect(b.at(T("2027-01-06")).duties.filter((d) => d.rule === "safety").map((d) => d.status)).toEqual(["ended", "met"]);
  });
  it("changing the decision respects an inspection request, met or missed", () => {
    const redo = (b: Builder, level: Level, at: number) => b.push("decide", { level, hazard: "damp", startedAt: at, reason: "" }, at);
    const met = redo(new Builder(MON).decide("significant").act("inspection-request", T("2026-12-16")).inv(T("2026-12-29")), "emergency", T("2026-12-30"));
    expect(met.duty("investigate", T("2026-12-30"))).toBeUndefined();
    const missed = redo(new Builder(MON).decide("significant").act("inspection-request", T("2026-12-08")), "neither", T("2027-02-01"));
    expect(missed.duty("investigate-extended", T("2027-02-02"))!.status).toBe("late");
  });
});
