"use client";
import Link from "next/link";
import { showFull } from "@/lib/calendar";
import { position } from "@/lib/duties";
import type { Case } from "@/lib/events";
import { CHECKED, HAZARDS, SOURCES, TENURES } from "@/lib/rules";
import { LEVEL_NAMES } from "@/lib/show";
import { DutyRow, Trail } from "./CaseView";
import type { WorkspaceView } from "./useWorkspace";

export function Evidence({ ws, c }: { ws: WorkspaceView; c: Case }) {
  const p = position(c, ws.now), d = c.decisions.at(-1);
  const facts: [string, string][] = [
    ["Home", `${c.home.address} (${c.home.ref}), ${TENURES[c.home.tenure].toLowerCase()}`],
    ["Reported", c.text],
    ["Source", c.source],
    ["Landlord first knew", showFull(c.awareAt)],
    ["Category", d ? `${LEVEL_NAMES[d.data.level]}, ${HAZARDS[d.data.hazard].label.toLowerCase()}. Decided by ${d.by}, recorded ${showFull(d.at)}` : "Not decided"],
    ["Status", c.closed ? `Closed ${showFull(c.closed.at)} by ${c.closed.by}. ${c.closed.data.reason}` : "Open"],
    ["Produced", showFull(ws.now)],
  ];
  return (
    <article className="mt-6">
      <p className="no-print mb-6 flex flex-wrap gap-3"><button className="btn" onClick={() => print()}>Print or save as PDF</button><Link className="btn btn-quiet" href={`/app?space=${ws.space}&case=${c.id}`}>Back to the case</Link></p>
      <div className="paper opens px-5 py-7 shadow-[0_20px_80px_#000a] sm:px-12 sm:py-12 print:p-0 print:shadow-none">
      {ws.space === "demo" && <p className="mb-3 font-bold">Demo: this landlord and these homes are made up.</p>}
      <h1 className="text-4xl">Evidence pack: case {c.id}</h1>
      <dl className="mt-5">{facts.map(([k, v]) => <div key={k} className="grid gap-x-6 border-t border-line py-2 sm:grid-cols-[11rem_minmax(0,1fr)] print:grid-cols-[11rem_minmax(0,1fr)]"><dt className="font-bold">{k}</dt><dd className="whitespace-pre-wrap">{v}</dd></div>)}</dl>
      <h2 className="mt-8 text-2xl">Deadlines and whether they were met</h2>
      {p.duties.length ? <ul className="mt-2">{p.duties.map((x, i) => <DutyRow key={i} d={x} now={ws.now} />)}</ul> : <p className="mt-2">{p.outOfScope ?? "No decision has been recorded, so no deadline has been calculated."}</p>}
      <h2 className="mt-8 text-2xl">Audit trail</h2>
      <Trail ws={ws} c={c} />
      <h2 className="mt-8 text-2xl">About this record</h2>
      <p className="mt-2">Deadlines calculated from the {SOURCES.regs.name} as amended by SI 2026/1195, checked {CHECKED}. Entries are dated by the computer they were made on. {ws.broken ? `The seal on this record is broken at entry ${ws.broken}: something was changed or removed.` : "Every entry's seal was checked when this was produced, and none was broken."}</p>
      <p className="mt-2">Last seal (SHA-256): <code className="text-[0.85rem] break-all">{ws.events.at(-1)?.hash}</code></p>
      <p className="mt-2">This is a record kept by the landlord. It isn&apos;t legal advice or a finding that the law was followed.</p>
      </div>
    </article>
  );
}
