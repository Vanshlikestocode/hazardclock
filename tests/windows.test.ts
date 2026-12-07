import { expect, test } from "vitest";
import { HOUR } from "../src/lib/calendar";
import { demoEvents } from "../src/lib/demo";
import { fold, type Event, type Home } from "../src/lib/events";
import { panes } from "../src/lib/windows";

const now = Date.parse("2026-12-07T10:00:00Z");
const ws = fold(demoEvents(now).map((e, i) => ({ ...e, seq: i + 1, prev: "", hash: "" }) as Event));

test("every home keeps its own window, lit by its case", () => {
  const p = panes(ws.homes.values(), ws.cases.values(), now);
  expect(p.map((x) => x.home.ref)).toEqual([...ws.homes.keys()]);
  expect(p[6]).toMatchObject({ bucket: "decide", caseId: "D07", text: "Decide" });
  expect(p[11].bucket).toBe("overdue");
  expect(p[0]).toMatchObject({ bucket: null, caseId: null });
});

test("a home with several cases shows the most urgent", () => {
  const c = ws.cases.get("D22")!, later = { ...c, id: "NEW", decisions: [], investigations: [], acts: [], awareAt: now - HOUR };
  expect(panes([c.home], [c, later], now)[0].caseId).toBe("NEW");
  expect(panes([c.home], [later, c], now)[0].caseId).toBe("NEW");
});

test("past 24 homes, urgent ones and the open one get the windows, in order", () => {
  const homes: Home[] = Array.from({ length: 500 }, (_, i) => ({ ref: `X${i}`, address: `${i} Road`, tenure: "tenancy" }));
  const urgent = { ...ws.cases.get("D12")!, home: homes[400] };
  const p = panes(homes, [urgent], now, "X450");
  expect(p).toHaveLength(24);
  expect(p.slice(-2).map((x) => x.home.ref)).toEqual(["X400", "X450"]);
});

test("nothing to show", () => expect(panes([], [], now)).toEqual([]));
