"use client";
import Link from "next/link";
import { position, type Bucket } from "@/lib/duties";
import { RULES } from "@/lib/rules";
import { BUCKETS, dueText, LEVEL_NAMES, timeLeft } from "@/lib/show";
import { LEVELS } from "@/lib/triage-core";
import { showTime } from "@/lib/calendar";
import { Ruler } from "./Ruler";
import { Upcoming } from "./Upcoming";
import type { WorkspaceView } from "./useWorkspace";

const ORDER: Bucket[] = ["decide", "overdue", "soon", "ontime", "open", "noclock", "closed"];
const EDGE: Record<Bucket, string> = { decide: "border-decide", overdue: "border-overdue", soon: "border-soon", ontime: "border-ontime", open: "border-edge", noclock: "border-line", closed: "border-line" };

export function Board({ ws }: { ws: WorkspaceView }) {
  const { now, space } = ws;
  const rows = [...ws.cases.values()].map((c) => ({ c, p: position(c, now) }));
  const group = (b: Bucket) => rows.filter((r) => r.p.bucket === b).sort((x, y) => (b === "decide" ? LEVELS.indexOf(y.c.suggestion.level) - LEVELS.indexOf(x.c.suggestion.level) : 0) || (x.p.next?.due ?? x.c.awareAt) - (y.p.next?.due ?? y.c.awareAt));

  if (!rows.length) return (
    <div className="mt-10 max-w-[60ch]">
      <h1 className="text-4xl">Nothing reported yet</h1>
      <p className="mt-3 text-lg">Add your homes, then log the first report. Everything stays in this browser.</p>
      <p className="mt-6 flex flex-wrap gap-3"><Link className="btn" href={`/app?space=${space}&view=records`}>Add homes</Link><Link className="btn btn-quiet" href={`/app?space=demo`}>Look at the demo first</Link></p>
    </div>
  );

  const n = (b: Bucket) => group(b).length;
  const says = [n("decide") && `${n("decide")} need${n("decide") === 1 ? "s" : ""} a decision`, n("overdue") && `${n("overdue")} overdue`, n("soon") && `${n("soon")} due soon`].filter(Boolean).join(", ");
  const coming = rows.filter((r) => !r.c.closed).flatMap((r) => r.p.duties).filter((d) => d.status === "soon" || d.status === "ontime");

  return (
    <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0">
        <h1 className="text-[clamp(2rem,4vw,3rem)]">{says ? `${says}.` : "Nothing urgent."}</h1>
        {ORDER.map((b) => {
          const list = group(b);
          if (!list.length) return null;
          const body = (
            <ul className="mt-3 grid gap-2">
              {list.map(({ c, p }) => (
                <li key={c.id}>
                  <Link href={`/app?space=${space}&case=${encodeURIComponent(c.id)}`} className={`group grid gap-x-6 gap-y-2 rounded-sm border-l-8 bg-surface p-4 hover:bg-white hover:shadow-[0_0_0_2px_var(--color-fg)] sm:grid-cols-[10.5rem_minmax(0,1fr)] ${EDGE[b]}`}>
                    <span className="tnum font-sign text-2xl leading-tight">
                      {b === "decide" ? `${timeLeft({ due: c.awareAt, status: "overdue" }, now).replace(" over", "")} waiting` : b === "closed" || b === "noclock" || !p.next ? BUCKETS[b].short : timeLeft(p.next, now)}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold group-hover:underline">
                        {b === "decide" ? `Decide: suggested ${LEVEL_NAMES[c.suggestion.level].toLowerCase()}` : p.next && b !== "noclock" && b !== "closed" ? `${RULES[p.next.rule].title}, ${dueText(p.next)}` : c.closed ? c.closed.data.reason : (p.outOfScope ?? "Ready to close")}
                      </span>
                      <span className="block truncate text-muted">{c.home.address}: {c.text}</span>
                      {b === "decide" && <span className="block text-muted">Known since {showTime(c.awareAt)}</span>}
                      {p.next && ["overdue", "soon", "ontime"].includes(b) && <span className="mt-2 block max-w-[30rem]"><Ruler duty={p.next} now={now} /></span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          );
          return b === "closed" || b === "noclock" ? (
            <details key={b} className="mt-8"><summary className="min-h-11 py-2 font-sign text-2xl">{BUCKETS[b].title} ({list.length})</summary>{BUCKETS[b].help && <p className="text-muted">{BUCKETS[b].help}</p>}{body}</details>
          ) : (
            <section key={b} className="mt-9" aria-labelledby={`g-${b}`}><h2 id={`g-${b}`} className="text-2xl">{BUCKETS[b].title} ({list.length})</h2><p className="text-muted">{BUCKETS[b].help}</p>{body}</section>
          );
        })}
      </div>
      <aside className="min-w-0 overflow-hidden xl:sticky xl:top-6 xl:self-start"><Upcoming duties={coming} now={now} /></aside>
    </div>
  );
}
