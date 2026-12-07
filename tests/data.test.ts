import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fromLondon } from "../src/lib/calendar";
import { parseCsv, readHomes, readMoment, readReports, toCsv } from "../src/lib/csv";
import { demoEvents } from "../src/lib/demo";
import { position } from "../src/lib/duties";
import { chain, firstBroken, fold, type Draft } from "../src/lib/events";
import { RULES } from "../src/lib/rules";
import { append, backup, load, readBackup, replace } from "../src/lib/store";
import { suggest } from "../src/lib/triage";
import { features, floor, learned, LEVELS, type Weights } from "../src/lib/triage-core";
import weights from "../src/lib/triage-weights.json";
import results from "../src/lib/triage-results.json";

const NOW = fromLondon("2026-12-07", "12:00");
const note = (reason: string): Draft => ({ type: "close", caseId: "C", by: "T", data: { reason } });

describe("audit trail", () => {
  it("detects an edit, a deletion and a reorder", async () => {
    const e = await chain(undefined, [note("a"), note("b"), note("c")], NOW);
    expect(await firstBroken(e)).toBeNull();
    expect(await firstBroken(e.map((x, i) => (i === 1 ? { ...x, by: "Someone else" } : x)))).toBe(2);
    expect(await firstBroken([e[0], e[2]])).toBe(2);
    expect(await firstBroken([e[1], e[0], e[2]])).toBe(1);
  });
  it("two tabs writing at once both land, in one unbroken chain", async () => {
    await replace("mine", []);
    await Promise.all([append("mine", [note("a"), note("b")]), append("mine", [note("c")]), append("mine", [note("d")])]);
    const e = await load("mine");
    expect(e).toHaveLength(4);
    expect(await firstBroken(e)).toBeNull();
  });
  it("backs up and restores exactly, and refuses a doctored file", async () => {
    const e = await load("mine");
    expect(await readBackup(backup(e))).toEqual(e);
    await expect(readBackup(backup(e).replace('"reason":"a"', '"reason":"z"'))).rejects.toThrow(/altered/);
    await expect(readBackup("{}")).rejects.toThrow(/backup/);
    await expect(readBackup("null")).rejects.toThrow(/backup/);
    await expect(readBackup(JSON.stringify({ format: "hazardclock-1", events: [{ type: "evil" }] }))).rejects.toThrow(/can't read/);
  });
});

describe("CSV", () => {
  it("reads quotes, commas, line breaks, semicolons and a byte-order mark", () => {
    expect(parseCsv('﻿a,b\r\n"x, ""y""\nz",2\r\n\r\n')).toEqual([["a", "b"], ['x, "y"\nz', "2"]]);
    expect(parseCsv("a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
    expect(() => parseCsv('a,"b')).toThrow(/never closed/);
  });
  it("defuses formulas on the way out", () => expect(toCsv([["=cmd()", "@x", "ok", -5]])).toBe("﻿'=cmd(),'@x,ok,-5"));
  it("imports good homes and explains bad ones", () => {
    const r = readHomes("Ref,Address,Tenure\nA,1 High St,\nA,2 High St,\n,3 High St,\nB,4 High St,castle\nC,5 High St,Licence");
    expect(r.good.map((h) => [h.ref, h.tenure])).toEqual([["A", "tenancy"], ["C", "licence"]]);
    expect(r.bad.map((b) => b.line)).toEqual([3, 4, 5]);
    expect(() => readHomes("name\nx")).toThrow(/ref, address/);
  });
  it("reads UK and ISO dates and nothing ambiguous", () => {
    expect(readMoment("07/12/2026 09:30")).toBe(fromLondon("2026-12-07", "09:30"));
    expect(readMoment("2026-12-07 09:30")).toBe(fromLondon("2026-12-07", "09:30"));
    expect(readMoment("7/12/2026")).toBe(fromLondon("2026-12-07", "00:00"));
    for (const bad of ["12/13/2026", "7 Dec", "2026-02-30", "07/12/26", "07/12/2026 25:00"]) expect(readMoment(bad)).toBeNull();
  });
  it("imports reports, refusing unknown homes, the future and duplicates", () => {
    const homes = new Map([["A", { ref: "A", address: "1 High St", tenure: "tenancy" as const }]]);
    const r = readReports("home_ref,aware,report\nA,07/12/2026 09:00,damp\nA,07/12/2026 09:00,damp\nZ,07/12/2026 09:00,damp\nA,08/12/2026 09:00,damp\nA,01/01/2025,damp", homes, NOW);
    expect(r.good).toHaveLength(1);
    expect(r.bad.map((b) => b.line)).toEqual([3, 4, 5, 6]);
  });
});

describe("triage", () => {
  it.each([
    "there is a smell of gas in the kitchen", "carbon monoxide alarm keeps going off", "bare wires hanging out the wall",
    "no heating and my nan is 84", "mould in the bedroom and my baby is wheezing", "only toilet is blocked", "front door wont lock",
  ])("pushes to emergency: %s", (t) => expect(suggest(t).level).toBe("emergency"));
  it("someone at risk is never called neither", () => {
    for (const t of ["my baby room needs a new blind", "asthma leaflet please", "pregnant and moving in"]) expect(suggest(t).level).not.toBe("neither");
  });
  it("the rules only ever raise the model's answer", () => {
    for (const f of ["train", "test_gov", "test_independent"])
      for (const { text } of JSON.parse(readFileSync(`ml/${f}.json`, "utf8")))
        expect(LEVELS.indexOf(suggest(text).level)).toBeGreaterThanOrEqual(Math.max(floor(text), learned(weights as unknown as Weights, text)));
  });
  it("copes with empty, huge, foreign and hostile text", () => {
    for (const t of ["", " ", "😀".repeat(50), "конец газ", "__proto__ constructor toString", "a".repeat(20000), "gas ".repeat(5000)]) expect(LEVELS).toContain(suggest(t).level);
    expect(features("__proto__ constructor")).toContain("constructor");
  });
  it("published results match the shipped model", () => {
    const gov = JSON.parse(readFileSync("ml/test_gov.json", "utf8")) as { text: string; label: string }[];
    const missed = gov.filter((r) => r.label === "emergency" && suggest(r.text).level !== "emergency").length;
    expect(missed).toBe(results.sets.government.shipped.emergenciesMissed);
  });
});

describe("demo", () => {
  it.each(["2026-12-07 12:00", "2026-12-27 03:00", "2027-03-29 01:30", "2028-02-29 23:59"])("always has work in every column, at %s", async (when) => {
    const now = fromLondon(when.slice(0, 10), when.slice(11));
    const events = await chain(undefined, demoEvents(now), now);
    const buckets = new Set([...fold(events).cases.values()].map((c) => position(c, now).bucket));
    for (const b of ["decide", "overdue", "soon", "ontime", "noclock", "closed"] as const) expect(buckets).toContain(b);
    expect(events.every((e) => e.at <= now)).toBe(true);
  });
});

it("every quote in the app is in RULES.md", () => {
  const md = readFileSync("RULES.md", "utf8");
  for (const [id, r] of Object.entries(RULES)) if (!["safety-rehoused", "prevent-done"].includes(id)) expect(md).toContain(r.quote);
});

describe("from the independent review", () => {
  it("a denial can't hide a danger", () => {
    for (const t of ["there isnt a smoke alarm", "Landlord fitted no smoke alarm in the hallway", "no smell of gas upstairs but a strong smell of gas in the kitchen", "no gas smell in the hall but gas leaking in the kitchen", "no smell of gas outside but the carbon monoxide alarm is sounding"]) expect(suggest(t).level, t).toBe("emergency");
    expect(suggest("he is not breathing well because of the paint").level).not.toBe("neither");
    expect(suggest("no smell of gas upstairs but a strong smell of gas in the kitchen").signs.map((s) => s.label)).toContain("Gas or fumes");
  });
  it("a save racing a restore in another tab never breaks the chain", async () => {
    const n = (reason: string): Draft => ({ type: "close", caseId: "C", by: "T", data: { reason } });
    const base = await chain(undefined, [n("z")], 1);
    for (let k = 0; k < 40; k++) {
      await replace("mine", []);
      await append("mine", [n("a"), n("b"), n("c")]);
      await Promise.all([append("mine", [n("d")]), (async () => { for (let j = 0; j < k; j++) await new Promise((r) => setImmediate(r)); await replace("mine", base); })()]);
      expect(await firstBroken(await load("mine"))).toBeNull();
    }
  });
  it("a well-sealed backup with missing parts is refused", async () => {
    const odd = { type: "report", caseId: "C", by: "T", data: { home: {}, text: "x", awareAt: 1, suggestion: {} } } as unknown as Draft;
    await expect(readBackup(backup(await chain(undefined, [odd], 1)))).rejects.toThrow(/can't read/);
  });
  it("a real backup is accepted", async () => {
    const events = await chain(undefined, demoEvents(Date.now()), 1);
    expect(await readBackup(backup(events))).toHaveLength(events.length);
  });
});
