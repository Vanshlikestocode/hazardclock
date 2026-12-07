import { ACTS, chain, firstBroken, type Draft, type Event, type Home } from "./events";
import { HAZARDS, TENURES } from "./rules";

export type Space = "demo" | "mine";
const channel = (s: Space) => `hazardclock-${s}`;

function open(space: Space): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open(channel(space), 1);
    r.onupgradeneeded = () => r.result.createObjectStore("events", { keyPath: "seq" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}

async function run<T>(space: Space, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await open(space);
  try {
    return await new Promise<T>((ok, no) => {
      const tx = db.transaction("events", mode, { durability: "strict" });
      const req = work(tx.objectStore("events"));
      tx.oncomplete = () => ok(req?.result as T);
      tx.onabort = () => no(tx.error ?? req?.error);
    });
  } finally { db.close(); }
}

const announce = (space: Space) => {
  const c = new BroadcastChannel(channel(space));
  c.postMessage("changed");
  c.close();
};

export function onChange(space: Space, f: () => void): () => void {
  const c = new BroadcastChannel(channel(space));
  c.onmessage = f;
  return () => c.close();
}

export const load = (space: Space) => run<Event[]>(space, "readonly", (s) => s.getAll() as IDBRequest<Event[]>);

/** Adds to the end of the trail. If another tab got there first, the last seal has changed and we try again. */
export async function append(space: Space, drafts: (Draft & { at?: number })[], now = Date.now()): Promise<Event[]> {
  if (!drafts.length) return [];
  for (let attempt = 0; ; attempt++) {
    let stale = false;
    const events = await chain((await load(space)).at(-1), drafts, now);
    try {
      await run(space, "readwrite", (s) => {
        const last = s.openCursor(null, "prev");
        last.onsuccess = () => {
          if ((last.result?.value.hash ?? "") === events[0].prev) for (const e of events) s.add(e);
          else { stale = true; s.transaction.abort(); }
        };
      });
      announce(space);
      return events;
    } catch (err) {
      if (!stale || attempt >= 5) throw err;
    }
  }
}

/** Replaces the whole workspace in one step: restore from backup, reset the demo, or erase. */
export async function replace(space: Space, events: Event[]): Promise<void> {
  await run(space, "readwrite", (s) => { s.clear(); for (const e of events) s.add(e); });
  announce(space);
}

export const backup = (events: Event[]) => JSON.stringify({ format: "hazardclock-1", events });

const KINDS: Record<string, string[]> = { homes: ["homes"], report: ["home", "text", "awareAt", "suggestion"], decide: ["level", "hazard", "startedAt"], investigation: ["at", "kind", "finding"], act: ["at", "kind"], close: ["reason"], reopen: ["reason"], void: ["seq", "reason"] };

const LEVELS = ["emergency", "significant", "neither"];
const isHome = (h: Home) => !!h && typeof h.ref === "string" && typeof h.address === "string" && Object.hasOwn(TENURES, h.tenure);
function readable(e: Event): boolean {
  if (!Number.isFinite(e.at) || (e.type !== "homes" && typeof e.caseId !== "string")) return false;
  switch (e.type) {
    case "homes": return Array.isArray(e.data.homes) && e.data.homes.every(isHome);
    case "report": return isHome(e.data.home) && typeof e.data.text === "string" && Number.isFinite(e.data.awareAt) && LEVELS.includes(e.data.suggestion?.level) && Object.hasOwn(HAZARDS, e.data.suggestion.hazard) && Array.isArray(e.data.suggestion.signs);
    case "decide": return LEVELS.includes(e.data.level) && Object.hasOwn(HAZARDS, e.data.hazard) && Number.isFinite(e.data.startedAt);
    case "investigation": return Number.isFinite(e.data.at) && LEVELS.includes(e.data.finding) && ["standard", "emergency", "renewed", "further"].includes(e.data.kind);
    case "act": return Number.isFinite(e.data.at) && Object.hasOwn(ACTS, e.data.kind);
    default: return true;
  }
}

export async function readBackup(text: string): Promise<Event[]> {
  let file: { format?: string; events?: Event[] };
  try { file = JSON.parse(text); } catch { throw new Error("That isn't a Hazardclock backup file."); }
  if (file?.format !== "hazardclock-1" || !Array.isArray(file.events)) throw new Error("That isn't a Hazardclock backup file.");
  const odd = file.events.find((e) => !e || !Object.hasOwn(KINDS, e.type) || typeof e.by !== "string" || !e.data || KINDS[e.type].some((k) => !(k in e.data)));
  if (odd) throw new Error("The backup contains an entry this version can't read. Nothing was changed.");
  if (!file.events.every(readable)) throw new Error("The backup contains an entry this version can't read. Nothing was changed.");
  const bad = await firstBroken(file.events);
  if (bad) throw new Error(`The backup's history was altered or cut at entry ${bad}. Nothing was changed.`);
  return file.events;
}
