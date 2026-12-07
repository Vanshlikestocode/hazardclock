"use client";
import { LayoutGroup, MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { HOUR, showTime } from "@/lib/calendar";
import { position, type Bucket } from "@/lib/duties";
import { RULES } from "@/lib/rules";
import { BUCKETS, dueText, LEVEL_NAMES, timeLeft } from "@/lib/show";
import { LEVELS } from "@/lib/triage-core";
import { ORDER } from "@/lib/windows";
import { Ahead } from "./Ahead";
import { TONE } from "./Estate";
import { Ruler } from "./Ruler";
import type { WorkspaceView } from "./useWorkspace";

const INK: Record<Bucket, string> = { decide: "text-decide", overdue: "text-overdue", soon: "text-soon", ontime: "text-ontime", open: "text-muted", noclock: "text-muted", closed: "text-muted" };
const QUIET: Bucket[] = ["noclock", "closed"];

export function Board({ ws, offset, setOffset, hover, setHover }: { ws: WorkspaceView; offset: number; setOffset: (h: number) => void; hover: string | null; setHover: (ref: string | null) => void }) {
  const { space } = ws, now = ws.now + offset * HOUR;
  const [only, setOnly] = useState<Bucket | null>(null);
  const [find, setFind] = useState(""), words = useDeferredValue(find).trim().toLowerCase();
  const all = useMemo(() => [...ws.cases.values()].map((c) => ({ c, p: position(c, now) })), [ws.cases, now]);
  const coming = useMemo(() => [...ws.cases.values()].filter((c) => !c.closed).flatMap((c) => position(c, ws.now).duties).filter((d) => d.status === "soon" || d.status === "ontime"), [ws.cases, ws.now]);
  const n = (b: Bucket) => all.filter((r) => r.p.bucket === b).length;
  const rows = all.filter(({ c, p }) => (!only || p.bucket === only) && (!words || `${c.home.address} ${c.home.ref} ${c.text} ${c.id}`.toLowerCase().includes(words)));
  const group = (b: Bucket) => rows.filter((r) => r.p.bucket === b).sort((x, y) => (b === "decide" ? LEVELS.indexOf(y.c.suggestion.level) - LEVELS.indexOf(x.c.suggestion.level) : 0) || (x.p.next?.due ?? x.c.awareAt) - (y.p.next?.due ?? y.c.awareAt));

  if (!all.length) return (
    <div className="opens mt-10 max-w-[60ch]">
      <h1 className="text-[clamp(2.4rem,4vw,3.6rem)]">{ws.homes.size ? "Nothing reported yet" : "All the lights are off"}</h1>
      <p className="mt-4 text-xl">{ws.homes.size ? "When a tenant reports something, log it and its window lights up." : "Add your homes and each one gets a window. When something is reported, it lights up."}</p>
      <p className="mt-6 flex flex-wrap gap-3">{ws.homes.size ? <Link className="btn" href={`/app?space=${space}&view=new`}>Log the first report</Link> : <Link className="btn" href={`/app?space=${space}&view=records`}>Add homes</Link>}<Link className="btn btn-quiet" href="/app?space=demo">Look at the demo first</Link></p>
    </div>
  );

  const says = [n("decide") && `${n("decide")} need${n("decide") === 1 ? "s" : ""} a decision`, n("overdue") && `${n("overdue")} overdue`, n("soon") && `${n("soon")} due soon`].filter(Boolean).join(", ");
  
  const moves = all.length <= 60; // sliding hundreds of rows at once would stutter

  return (
    <MotionConfig reducedMotion="user">
      <div className="opens pt-6">
        <h1 className="text-[clamp(1.9rem,3vw,2.8rem)]">{says ? `${says}.` : "Nothing urgent."}</h1>
        <div className="mt-5"><Ahead duties={coming} now={ws.now} offset={offset} setOffset={setOffset} says={says} /></div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {ORDER.slice(0, 5).map((b) => n(b) > 0 && <button key={b} aria-pressed={only === b} onClick={() => setOnly(only === b ? null : b)} className={`tnum inline-flex min-h-10 items-center gap-2 rounded-sm px-3 font-bold transition-[opacity,scale] active:scale-95 ${TONE[b] ?? "bg-sunk"} ${only && only !== b ? "opacity-55" : ""}`}>{n(b)}<span className="font-normal">{BUCKETS[b].short}</span></button>)}
          <input type="search" aria-label="Find a case" placeholder="Find a home or a word" value={find} onChange={(e) => setFind(e.target.value)} className="field min-w-44 flex-1 basis-44" />
        </div>
        {!rows.length && <p className="mt-8 text-lg">No case matches. <button className="link min-h-11" onClick={() => { setFind(""); setOnly(null); }}>Show them all</button></p>}
        <LayoutGroup>
          {ORDER.map((b) => {
            const list = group(b);
            if (!list.length) return null;
            const body = (
              <ul className="mt-2">
                {list.map(({ c, p }) => {
                  const inner = (
                    <Link href={`/app?space=${space}&case=${encodeURIComponent(c.id)}`} onMouseEnter={() => setHover(c.home.ref)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(c.home.ref)} onBlur={() => setHover(null)} className={`job ${INK[b]} ${hover === c.home.ref ? "lit" : ""}`}>
                      <span className="tnum text-[1.25rem] leading-tight font-bold">{b === "decide" ? `${timeLeft({ due: c.awareAt, status: "overdue" }, now).replace(" over", "")} waiting` : QUIET.includes(b) || !p.next ? BUCKETS[b].short : timeLeft(p.next, now)}</span>
                      <span className="min-w-0 text-fg">
                        <span className="block leading-snug font-bold">{b === "decide" ? `Decide: suggested ${LEVEL_NAMES[c.suggestion.level].toLowerCase()}` : p.next && !QUIET.includes(b) ? `${RULES[p.next.rule].title}, ${dueText(p.next)}` : c.closed ? c.closed.data.reason : (p.outOfScope ?? "Ready to close")}</span>
                        <span className="block truncate text-muted"><span className="text-fg">{c.home.address}</span>: {c.text}</span>
                        {b === "decide" && <span className="block text-muted">Known since {showTime(c.awareAt)}</span>}
                        {p.next && ["overdue", "soon", "ontime"].includes(b) && <span className="mt-1.5 block max-w-[24rem]"><Ruler duty={p.next} now={now} /></span>}
                      </span>
                    </Link>
                  );
                  return moves ? <motion.li key={c.id} layout="position" layoutId={c.id} transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}>{inner}</motion.li> : <li key={c.id}>{inner}</li>;
                })}
              </ul>
            );
            return QUIET.includes(b) ? (
              <details key={b} className="mt-7" open={!!words || undefined}><summary className="min-h-11 py-2 font-sign text-[1.4rem]">{BUCKETS[b].title} ({list.length})</summary>{BUCKETS[b].help && <p className="text-muted">{BUCKETS[b].help}</p>}{body}</details>
            ) : (
              <section key={b} className="mt-7" aria-labelledby={`g-${b}`}><h2 id={`g-${b}`} className="text-[1.4rem]">{BUCKETS[b].title} ({list.length})</h2><p className="text-[0.95rem] text-muted">{BUCKETS[b].help}</p>{body}</section>
            );
          })}
        </LayoutGroup>
      </div>
    </MotionConfig>
  );
}
