import { fromLondon } from "./calendar";
import { DEMO_HOMES } from "./demo";
import type { Draft } from "./events";
import { suggest } from "./triage";

// One invented report, from call to closed, for the landing page. The engine works out every date in it.
const T = (d: string, t: string) => fromLondon(d, t);
export const CALL = T("2026-12-07", "18:40");
export const STORY_TEXT = "The mould in the back bedroom has come through the new paint. My little girl sleeps in there and her cough is getting worse.";
export const SAFE = T("2026-12-08", "15:30"), DONE = T("2026-12-17", "15:40");
const by = "Priya (demo)", caseId = "S15";
const visit = T("2026-12-08", "09:10");

export const storyDrafts = (): (Draft & { at: number })[] => [
  { type: "report", caseId, by, at: CALL, data: { home: DEMO_HOMES[14], text: STORY_TEXT, awareAt: CALL, source: "Phone", suggestion: suggest(STORY_TEXT) } },
  { type: "decide", caseId, by, at: T("2026-12-07", "18:52"), data: { level: "emergency", hazard: "damp", startedAt: CALL, reason: "A child's breathing is getting worse" } },
  { type: "investigation", caseId, by: "Sam (demo)", at: visit, data: { kind: "emergency", investigator: "Sam, surveyor", inPerson: true, finding: "emergency", safety: true, prevent: true, further: false, at: visit, note: "" } },
  { type: "act", caseId, by: "Sam (demo)", at: SAFE, data: { kind: "safety-done", at: SAFE, note: "" } },
  { type: "act", caseId, by, at: T("2026-12-09", "10:00"), data: { kind: "summary", at: T("2026-12-09", "10:00"), note: "" } },
  { type: "act", caseId, by, at: T("2026-12-14", "09:00"), data: { kind: "prevent-begun", at: T("2026-12-14", "09:00"), note: "" } },
  { type: "act", caseId, by, at: DONE, data: { kind: "prevent-done", at: DONE, note: "" } },
];

const TIMES: [number, number][] = [[0, CALL], [0.16, visit], [0.34, SAFE], [0.52, T("2026-12-09", "10:00")], [0.76, T("2026-12-14", "09:00")], [1, DONE]];
/** The moment in the story at a point in the scroll. */
export function storyTime(q: number): number {
  for (let i = 1; i < TIMES.length; i++) if (q <= TIMES[i][0]) { const [a, x] = TIMES[i - 1], [b, y] = TIMES[i]; return x + ((y - x) * (q - a)) / (b - a); }
  return DONE;
}
