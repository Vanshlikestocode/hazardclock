"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { fromInput, fromLondon, toInput } from "@/lib/calendar";
import { suggest } from "@/lib/triage";
import { Field } from "./ui";
import { getName, setName, type WorkspaceView } from "./useWorkspace";

export function ReportForm({ ws, linkedTo }: { ws: WorkspaceView; linkedTo?: string }) {
  const router = useRouter();
  const before = linkedTo ? ws.cases.get(linkedTo) : undefined;
  const [f, setF] = useState(() => ({ home: before?.home.ref ?? "", text: "", aware: toInput(Date.now()), source: "Phone", by: getName() }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const homes = [...ws.homes.values()];

  if (!homes.length) return <div className="mt-8"><h1 className="text-4xl">Add a home first</h1><p className="mt-3">A report needs a home to belong to.</p><Link className="btn mt-5" href={`/app?space=${ws.space}&view=records`}>Add homes</Link></div>;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const now = Date.now(), errs: Record<string, string> = {};
    let awareAt = 0;
    try { awareAt = fromInput(f.aware); } catch { errs.aware = "Enter a date and time"; }
    if (!ws.homes.has(f.home)) errs.home = "Choose a home";
    if (!f.text.trim()) errs.text = "Write what was reported";
    if (!errs.aware && awareAt > now + 60_000) errs.aware = "That's in the future";
    if (!errs.aware && awareAt < fromLondon("2025-10-27", "00:00")) errs.aware = "Awaab's Law began on 27 October 2025";
    if (!f.by.trim()) errs.by = "Enter your name";
    setErrors(errs);
    const bad = ["home", "text", "aware", "by"].find((k) => errs[k]);
    if (bad) return document.getElementById(bad)?.focus();
    const caseId = crypto.randomUUID().slice(0, 13).toUpperCase();
    setBusy(true);
    try {
      await ws.add([{ type: "report", caseId, by: f.by.trim(), data: { home: ws.homes.get(f.home)!, text: f.text.trim(), awareAt: Math.min(awareAt, now), source: f.source, ...(linkedTo ? { linkedTo } : {}), suggestion: suggest(f.text) } }]);
      setName(f.by.trim());
      router.push(`/app?space=${ws.space}&case=${caseId}`);
    } catch { toast.error("It wasn't saved. Your browser may be out of space."); setBusy(false); }
  }
  const aria = (k: string) => ({ id: k, "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `${k}-error` : `${k}-hint` });

  return (
    <form onSubmit={save} noValidate className="mt-6 grid max-w-[44rem] gap-6">
      <h1 className="text-4xl">{before ? "Log a change" : "Log a report"}</h1>
      {before && <p>This starts a new clock for {before.home.address}, linked to the earlier case. Use it when the problem is reported again, gets worse, or starts affecting someone&apos;s health.</p>}
      <Field id="home" label="Which home?" error={errors.home}>
        <select {...aria("home")} value={f.home} onChange={set("home")} className="field"><option value="">Choose a home</option>{homes.map((h) => <option key={h.ref} value={h.ref}>{h.address} ({h.ref})</option>)}</select>
      </Field>
      <Field id="text" label="What was reported?" hint="Say who is at risk and how (a baby, asthma), but leave out names. Use their own words if you can." error={errors.text}>
        <textarea {...aria("text")} rows={5} maxLength={4000} value={f.text} onChange={set("text")} className="field" />
      </Field>
      <div className="grid items-end gap-6 sm:grid-cols-2">
        <Field id="aware" label="When did you first know?" hint="UK time. Includes when a contractor or officer was told." error={errors.aware}>
          <input {...aria("aware")} type="datetime-local" value={f.aware} onChange={set("aware")} className="field" />
        </Field>
        <Field id="source" label="How did you hear?" hint="Where the first report came from.">
          <select id="source" value={f.source} onChange={set("source")} className="field" aria-describedby="source-hint">{["Phone", "Email", "Web form", "In person", "Contractor", "Housing officer", "Support worker", "Inspection", "Solicitor or Ombudsman"].map((s) => <option key={s}>{s}</option>)}</select>
        </Field>
      </div>
      <Field id="by" label="Your name" hint="Kept in the audit trail." error={errors.by}><input {...aria("by")} autoComplete="name" maxLength={80} value={f.by} onChange={set("by")} className="field max-w-sm" /></Field>
      <div><button className="btn" disabled={busy}>Save report</button></div>
    </form>
  );
}
