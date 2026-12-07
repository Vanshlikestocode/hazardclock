import type { Hazard, Tenure } from "./rules";
import type { Suggestion } from "./triage";

export type Level = "emergency" | "significant" | "neither";
export type Home = { ref: string; address: string; tenure: Tenure };
export type InvestigationKind = "standard" | "emergency" | "renewed" | "further";
export type Investigation = {
  kind: InvestigationKind; investigator: string; inPerson: boolean; finding: Level; safety: boolean; prevent: boolean; further: boolean;
};
export type ActKind = "inspection-request" | "summary" | "safety-done" | "prevent-steps" | "prevent-begun" | "prevent-done" | "rehoused" | "rehouse-refused" | "advice" | "contact";
export const ACTS: Record<ActKind, string> = {
  "inspection-request": "Tenant asked for an in-person inspection",
  summary: "Written summary given to the tenant",
  "safety-done": "Safety work finished: the home is safe",
  "prevent-steps": "Steps taken to start preventive work (booked, ordered, surveyed)",
  "prevent-begun": "Preventive work begun",
  "prevent-done": "Preventive work finished",
  rehoused: "Somewhere else to stay provided",
  "rehouse-refused": "Somewhere else to stay offered and refused",
  advice: "Written safety advice given",
  contact: "Contact, access attempt or note",
};

export type Body =
  | { type: "homes"; data: { homes: Home[] } }
  | { type: "report"; caseId: string; data: { home: Home; text: string; awareAt: number; source: string; linkedTo?: string; suggestion: Suggestion } }
  | { type: "decide"; caseId: string; data: { level: Level; hazard: Hazard; startedAt: number; reason: string } }
  | { type: "investigation"; caseId: string; data: Investigation & { at: number; note: string } }
  | { type: "act"; caseId: string; data: { kind: ActKind; at: number; note: string } }
  | { type: "close"; caseId: string; data: { reason: string } }
  | { type: "reopen"; caseId: string; data: { reason: string } }
  | { type: "void"; caseId: string; data: { seq: number; reason: string } };
export type Draft = Body & { by: string };
export type Event = Draft & { seq: number; at: number; prev: string; hash: string };

function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${canonical(x)}`).join(",")}}`;
  return JSON.stringify(v);
}

async function hashOf(e: Omit<Event, "hash">): Promise<string> {
  const body: Record<string, unknown> = { ...e };
  delete body.hash;
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical(body)));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function chain(last: Event | undefined, drafts: (Draft & { at?: number })[], now: number): Promise<Event[]> {
  const out: Event[] = [];
  for (const d of drafts) {
    const p = out.at(-1) ?? last;
    const e = { ...d, at: d.at ?? now, seq: (p?.seq ?? 0) + 1, prev: p?.hash ?? "" } as Omit<Event, "hash">;
    out.push({ ...e, hash: await hashOf(e) } as Event);
  }
  return out;
}

/** The seq of the first entry that is missing, reordered or altered, or null if the trail is whole. */
export async function firstBroken(events: Event[]): Promise<number | null> {
  let prev = "";
  for (const [i, e] of events.entries()) {
    if (e.seq !== i + 1 || e.prev !== prev || e.hash !== (await hashOf(e))) return i + 1;
    prev = e.hash;
  }
  return null;
}

export type Case = {
  id: string; home: Home; text: string; awareAt: number; source: string; linkedTo?: string; suggestion: Suggestion;
  decisions: Extract<Event, { type: "decide" }>[];
  investigations: Extract<Event, { type: "investigation" }>[];
  acts: Extract<Event, { type: "act" }>[];
  closed: Extract<Event, { type: "close" }> | null;
  trail: Event[];
};
export type Workspace = { homes: Map<string, Home>; cases: Map<string, Case>; voided: Map<number, string> };

export function fold(events: Event[]): Workspace {
  const homes = new Map<string, Home>(), cases = new Map<string, Case>(), voided = new Map<number, string>();
  for (const e of events) if (e.type === "void") voided.set(e.data.seq, e.data.reason);
  for (const e of events) {
    if (e.type === "homes") {
      for (const h of e.data.homes) {
        const old = homes.get(h.ref);
        homes.set(h.ref, h);
        // A correction to a home, such as how it is let, reaches its open cases and their audit trails.
        if (old && (old.tenure !== h.tenure || old.address !== h.address)) for (const c of cases.values()) if (c.home.ref === h.ref && !c.closed) { c.home = h; c.trail.push(e); }
      }
      continue;
    }
    if (e.type === "report") {
      cases.set(e.caseId, { id: e.caseId, ...e.data, decisions: [], investigations: [], acts: [], closed: null, trail: [e] });
      continue;
    }
    const c = cases.get(e.caseId);
    if (!c) continue;
    c.trail.push(e);
    if (voided.has(e.seq)) continue;
    if (e.type === "decide") c.decisions.push(e);
    else if (e.type === "investigation") c.investigations.push(e);
    else if (e.type === "act") c.acts.push(e);
    else if (e.type === "close") c.closed = e;
    else if (e.type === "reopen") { c.closed = null; c.home = homes.get(c.home.ref) ?? c.home; }
  }
  for (const c of cases.values()) {
    c.investigations.sort((a, b) => a.data.at - b.data.at || a.seq - b.seq);
    c.acts.sort((a, b) => a.data.at - b.data.at || a.seq - b.seq);
  }
  return { homes, cases, voided };
}
