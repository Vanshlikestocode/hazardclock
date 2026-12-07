import { position, type Bucket } from "./duties";
import type { Case, Home } from "./events";
import { timeLeft } from "./show";

export const ORDER: Bucket[] = ["decide", "overdue", "soon", "ontime", "open", "noclock", "closed"];
export type Pane = { home: Home; bucket: Bucket | null; caseId: string | null; text: string };

/** Which home sits behind each of the block's 24 windows. Homes keep the landlord's own order, so a window stays put;
    with more than 24, the most urgent get one. */
export function panes(homes: Iterable<Home>, cases: Iterable<Case>, now: number, open?: string | null, size = 24): Pane[] {
  const worst = new Map<string, { c: Case; bucket: Bucket; text: string; due: number }>();
  for (const c of cases) {
    const p = position(c, now), old = worst.get(c.home.ref), due = p.next?.due ?? Infinity;
    const gap = old ? ORDER.indexOf(p.bucket) - ORDER.indexOf(old.bucket) : -1;
    if (gap < 0 || (gap === 0 && due < old!.due)) worst.set(c.home.ref, { c, bucket: p.bucket, due, text: p.bucket === "decide" ? "Decide" : p.next ? timeLeft(p.next, now) : "" });
  }
  let list = [...homes];
  if (list.length > size) {
    const rank = (h: Home) => { const w = worst.get(h.ref); return h.ref === open ? -1 : w ? ORDER.indexOf(w.bucket) : 99; };
    const keep = new Set([...list].sort((a, b) => rank(a) - rank(b) || (worst.get(a.ref)?.due ?? 0) - (worst.get(b.ref)?.due ?? 0)).slice(0, size));
    list = list.filter((h) => keep.has(h));
  }
  return list.map((home) => { const w = worst.get(home.ref); return { home, bucket: w?.bucket ?? null, caseId: w?.c.id ?? null, text: w?.text ?? "" }; });
}
