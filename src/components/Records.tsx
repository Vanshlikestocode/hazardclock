"use client";
import { useState } from "react";
import { toast } from "sonner";
import { london, showFull } from "@/lib/calendar";
import { readHomes, readReports, reportKey, toCsv, type ImportResult } from "@/lib/csv";
import { position } from "@/lib/duties";
import type { Draft, Home } from "@/lib/events";
import { RULES, TENURES, type Tenure } from "@/lib/rules";
import { backup, readBackup } from "@/lib/store";
import { suggest } from "@/lib/triage";
import { BUCKETS } from "@/lib/show";
import { describe } from "./CaseView";
import { Field } from "./ui";
import { download, getName, setName, type WorkspaceView } from "./useWorkspace";

type Pending = { what: "homes" | "reports"; drafts: (by: string) => Draft[]; good: number; bad: ImportResult<unknown>["bad"] };
const MAX = 20 * 1024 * 1024;

const FileButton = ({ id, label, accept, onChange }: { id: string; label: string; accept: string; onChange: React.ChangeEventHandler<HTMLInputElement> }) => (
  <label htmlFor={id} className="btn btn-quiet cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3">{label}<input id={id} type="file" accept={accept} onChange={onChange} className="sr-only" /></label>
);

export function Records({ ws }: { ws: WorkspaceView }) {
  const [by, setBy] = useState(getName);
  const [pending, setPending] = useState<Pending | null>(null);
  const [problem, setProblem] = useState<{ where: string; text: string } | null>(null);
  const [home, setHome] = useState<Home>({ ref: "", address: "", tenure: "tenancy" });
  const [erase, setErase] = useState("");
  const [restore, setRestore] = useState<{ events: Awaited<ReturnType<typeof readBackup>> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState<Pending["what"] | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const today = london(ws.now).day;
  const trouble = (where: string) => (problem?.where === where ? <p role="alert" className="mt-3 border-l-4 border-red bg-overdue-bg p-3 font-bold">{problem.text}</p> : null);

  async function attempt(where: string, work: () => Promise<void> | void) {
    if (busy) return;
    setBusy(true);
    try { setProblem(null); await work(); } catch (e) { setProblem({ where, text: e instanceof Error ? e.message : "That didn't work. Nothing was changed." }); }
    finally { setBusy(false); }
  }
  const needName = () => { if (!by.trim()) { document.getElementById("rec-by")?.focus(); throw new Error("Enter your name at the top first. It goes in the audit trail."); } setName(by.trim()); return by.trim(); };

  const read = (where: string, file: File | undefined, use: (t: string) => Promise<void> | void) => {
    if (file) void attempt(where, async () => { if (file.size > MAX) throw new Error("That file is over 20 MB."); await use(await file.text()); });
  };
  const readFile = (where: string, use: (t: string) => Promise<void> | void) => (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; e.target.value = ""; read(where, file, use); };
  const takeCsv = (what: Pending["what"]) => (text: string) => {
    setPending(null);
    if (what === "homes") {
      const r = readHomes(text);
      setPending({ what, good: r.good.length, bad: r.bad, drafts: (by) => [{ type: "homes", by, data: { homes: r.good } }] });
    } else {
      const seen = new Set([...ws.cases.values()].map((c) => reportKey(c.home.ref, c.awareAt, c.text)));
      const r = readReports(text, ws.homes, Date.now(), seen);
      setPending({ what, good: r.good.length, bad: r.bad, drafts: (by) => r.good.map((x): Draft => ({ type: "report", by, caseId: crypto.randomUUID().slice(0, 13).toUpperCase(), data: { ...x, suggestion: suggest(x.text) } })) });
    }
  };

  const exportCases = () => download(`hazardclock-deadlines-${today}.csv`, toCsv([
    ["case", "home", "address", "known since", "position", "duty", "rule", "due before", "done", "status"],
    ...[...ws.cases.values()].flatMap((c) => {
      const p = position(c, ws.now), head = [c.id, c.home.ref, c.home.address, showFull(c.awareAt), BUCKETS[p.bucket].short];
      return p.duties.length ? p.duties.map((d) => [...head, RULES[d.rule].title, RULES[d.rule].reg, d.due === null ? "no fixed date" : showFull(d.due), d.done === null ? "" : showFull(d.done), d.status]) : [[...head, "", "", "", "", ""]];
    }),
  ]), "text/csv");
  const exportTrail = () => download(`hazardclock-audit-${today}.csv`, toCsv([["entry", "recorded", "by", "case", "what", "struck out", "seal"], ...ws.events.map((e) => [e.seq, showFull(e.at), e.by, "caseId" in e ? e.caseId : "", describe(e), ws.voided.get(e.seq) ?? "", e.hash])]), "text/csv");


  return (
    <div className="mt-6 grid gap-12">
      <div><h1 className="text-[clamp(2.2rem,4vw,3.2rem)]">Homes and files</h1><div className="mt-4"><Field id="rec-by" label="Your name" hint="Kept in the audit trail with anything you add."><input id="rec-by" className="field max-w-sm" maxLength={80} autoComplete="name" value={by} onChange={(e) => setBy(e.target.value)} aria-describedby="rec-by-hint" /></Field></div></div>

      <section aria-labelledby="add"><h2 id="add" className="text-2xl">{editing ? `Correct ${editing}` : "Add one home"}</h2>
        <form className="mt-3 grid gap-4 md:grid-cols-[1fr_2fr_1.4fr_auto] md:items-end" onSubmit={(e) => { e.preventDefault(); void attempt("home", async () => {
          const h = { ...home, ref: home.ref.trim(), address: home.address.trim() };
          if (!h.ref || !h.address) throw new Error("Enter a reference and an address.");
          if (h.ref !== editing && ws.homes.has(h.ref)) throw new Error(`${h.ref} is already used by ${ws.homes.get(h.ref)!.address}.`);
          await ws.add([{ type: "homes", by: needName(), data: { homes: [h] } }]);
          setHome({ ref: "", address: "", tenure: "tenancy" }); toast.success(editing ? "Home corrected" : "Home added"); setEditing(null);
        }); }}>
          <Field id="ref" label="Reference"><input id="ref" className="field" maxLength={60} value={home.ref} readOnly={editing !== null} onChange={(e) => setHome({ ...home, ref: e.target.value })} /></Field>
          <Field id="address" label="Address"><input id="address" className="field" maxLength={300} value={home.address} onChange={(e) => setHome({ ...home, address: e.target.value })} /></Field>
          <Field id="tenure" label="Let as"><select id="tenure" className="field" value={home.tenure} onChange={(e) => setHome({ ...home, tenure: e.target.value as Tenure })}>{Object.entries(TENURES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>
          <button className="btn" disabled={busy}>{editing ? "Save home" : "Add home"}</button>
        </form>{trouble("home")}
      </section>

      <section aria-labelledby="csv"><h2 id="csv" className="text-2xl">Import from a spreadsheet</h2>
        <p className="mt-1 max-w-[65ch] text-muted">Save it as CSV. Nothing is added until you&apos;ve seen what was read. Every imported report waits for a person to decide.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {(["homes", "reports"] as const).map((what) => (
            <div key={what} onDragOver={(e) => { e.preventDefault(); setOver(what); }} onDragLeave={() => setOver(null)} onDrop={(e) => { e.preventDefault(); setOver(null); read("csv", e.dataTransfer.files[0], takeCsv(what)); }} className={`grid min-h-44 place-content-center justify-items-center gap-3 rounded-sm border-2 border-dashed p-5 text-center transition-[background-color,border-color,scale] ${over === what ? "scale-[1.02] border-panel bg-sunk" : "border-edge"}`}>
              <FileButton id={`csv-${what}`} label={`Choose a ${what} file`} accept=".csv,text/csv" onChange={readFile("csv", takeCsv(what))} />
              <span className="text-muted max-sm:hidden">or drop it here</span>
              {what === "homes" ? <button className="link min-h-8" onClick={() => download("homes-template.csv", toCsv([["ref", "address", "tenure"], ["H001", "1 Example Street", "tenancy"], ["H002", "Room 2, Example House", "licence"]]), "text/csv")}>Homes template</button>
                : <button className="link min-h-8" onClick={() => download("reports-template.csv", toCsv([["home_ref", "aware", "report", "source"], ["H001", "07/12/2026 09:30", "Damp in the back bedroom, spreading", "Phone"]]), "text/csv")}>Reports template</button>}
            </div>
          ))}
        </div>
        {trouble("csv")}
        {pending && (
          <div className="mt-4 border-l-8 border-panel bg-surface p-5" role="status">
            <p className="font-sign text-xl">{pending.good} {pending.what} ready to add{pending.bad.length ? `, ${pending.bad.length} rows with a problem` : ""}</p>
            {pending.bad.length > 0 && <ul className="mt-2 max-h-60 overflow-y-auto" tabIndex={0} aria-label="Rows with a problem">{pending.bad.slice(0, 200).map((b) => <li key={b.line}>Row {b.line}: {b.problem}</li>)}</ul>}
            <div className="mt-4 flex flex-wrap gap-3">
              {pending.good > 0 && <button className="btn" disabled={busy} onClick={() => attempt("csv", async () => { await ws.add(pending.drafts(needName())); toast.success(`${pending.good} ${pending.what} added`); setPending(null); })}>Add {pending.good} {pending.what}</button>}
              <button className="btn btn-quiet" onClick={() => setPending(null)}>Cancel</button>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="out"><h2 id="out" className="text-2xl">Export</h2>
        <div className="mt-3 flex flex-wrap gap-3"><button className="btn btn-quiet" onClick={exportCases}>All deadlines (CSV)</button><button className="btn btn-quiet" onClick={exportTrail}>Whole audit trail (CSV)</button></div>
        <p className="mt-2 text-muted">For one case, open it and choose Evidence pack.</p>
      </section>

      {ws.space === "mine" && (
        <section aria-labelledby="keep"><h2 id="keep" className="text-2xl">Backup</h2>
          <p className="mt-1 max-w-[65ch]">Your records exist only in this browser, on this computer. Clearing the browser&apos;s data deletes them. The backup file holds tenants&apos; details, so store it safely.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="btn" onClick={() => { download(`hazardclock-backup-${today}.json`, backup(ws.events), "application/json"); if (ws.broken) { toast.error("The history is broken, so this file can't be restored. Keep it as evidence only."); return; } localStorage.setItem("hazardclock-backed-up", ws.events.at(-1)?.hash ?? ""); dispatchEvent(new window.Event("hazardclock-stored")); }}>Download a backup</button>
            <FileButton id="restore" label="Restore from a backup" accept=".json,application/json" onChange={readFile("backup", async (t) => setRestore({ events: await readBackup(t) }))} />
          </div>{trouble("backup")}
          {restore && <div className="mt-4 border-l-8 border-red bg-surface p-5"><p className="font-bold">Replace everything here ({ws.events.length} entries) with the backup ({restore.events.length} entries)? This can&apos;t be undone.</p><div className="mt-4 flex flex-wrap gap-3"><button className="btn btn-danger" onClick={() => attempt("backup", async () => { await ws.replace(restore.events); setRestore(null); toast.success("Backup restored"); })}>Replace everything</button><button className="btn btn-quiet" onClick={() => setRestore(null)}>Cancel</button></div></div>}
          <details className="mt-6"><summary className="min-h-11 py-2 underline">Erase everything</summary>
            <form className="mt-2 grid max-w-md gap-3" onSubmit={(e) => { e.preventDefault(); if (erase !== "ERASE") return; void attempt("erase", async () => { await ws.replace([]); setErase(""); toast.success("Everything was erased"); }); }}>
              <Field id="erase" label="Type ERASE to delete every home and case" hint="Download a backup first. This can't be undone."><input id="erase" className="field" value={erase} onChange={(e) => setErase(e.target.value)} autoComplete="off" aria-describedby="erase-hint" /></Field>
              <div><button className="btn btn-danger" disabled={erase !== "ERASE"}>Erase everything</button></div>
            </form>{trouble("erase")}
          </details>
        </section>
      )}

      <section aria-labelledby="list"><h2 id="list" className="text-2xl">Homes ({ws.homes.size})</h2>
        {ws.homes.size > 0 && <div className="mt-3 max-h-[32rem] overflow-auto" tabIndex={0} role="region" aria-labelledby="list"><table className="w-full text-left"><thead className="sticky top-0 bg-bg"><tr className="border-b border-edge"><th className="py-2 pr-4">Reference</th><th className="py-2 pr-4">Address</th><th className="py-2 pr-4">Let as</th><th className="py-2"><span className="sr-only">Correct</span></th></tr></thead><tbody>{[...ws.homes.values()].map((h) => <tr key={h.ref} className="border-b border-line align-top"><td className="py-2 pr-4">{h.ref}</td><td className="py-2 pr-4">{h.address}</td><td className="py-2 pr-4">{TENURES[h.tenure]}</td><td className="py-1"><button className="link min-h-11" aria-label={`Correct ${h.ref}`} onClick={() => { setEditing(h.ref); setHome(h); document.getElementById("address")?.focus(); }}>Correct</button></td></tr>)}</tbody></table></div>}
      </section>
    </div>
  );
}
