"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { fromInput, fromLondon, toInput } from "@/lib/calendar";
import { suggest } from "@/lib/triage";
import { Field } from "./ui";
import { getName, setName, type WorkspaceView } from "./useWorkspace";

const STEPS = [["home"], ["text"], ["aware", "by"]];

/** One question at a time: which home, what was said, when. */
export function ReportForm({ ws, linkedTo, home, setHome, windows }: { ws: WorkspaceView; linkedTo?: string; home: string; setHome: (ref: string) => void; windows: boolean }) {
  const router = useRouter(), form = useRef<HTMLFormElement>(null);
  const before = linkedTo ? ws.cases.get(linkedTo) : undefined;
  const [step, setStep] = useState(home && ws.homes.has(home) ? 1 : 0);
  const [f, setF] = useState(() => ({ text: "", aware: toInput(Date.now()), source: "Phone", by: getName() }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const homes = [...ws.homes.values()], where = ws.homes.get(home);
  const heard = useDeferredValue(f.text), signs = heard.trim() ? suggest(heard).signs : [];
  const moved = useRef(false);
  useEffect(() => { if (moved.current) form.current?.querySelector<HTMLElement>(step < 2 ? `#${STEPS[step][0]}` : "[data-last]")?.focus({ preventScroll: true }); moved.current = false; }, [step]);
  const go = (n: number) => { moved.current = true; setStep(n); };

  if (!homes.length) return <div className="mt-8"><h1 className="text-4xl">Add a home first</h1><p className="mt-3">A report needs a home to belong to.</p><Link className="btn mt-5" href={`/app?space=${ws.space}&view=records`}>Add homes</Link></div>;

  async function next(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const now = Date.now(), errs: Record<string, string> = {};
    let awareAt = 0;
    if (!where) errs.home = "Choose a home";
    if (step > 0 && !f.text.trim()) errs.text = "Write what was reported";
    if (step > 1) {
      try { awareAt = fromInput(f.aware); } catch { errs.aware = "Enter a date and time"; }
      if (!errs.aware && awareAt > now + 60_000) errs.aware = "That's in the future";
      if (!errs.aware && awareAt < fromLondon("2025-10-27", "00:00")) errs.aware = "Awaab's Law began on 27 October 2025";
      if (!f.by.trim()) errs.by = "Enter your name";
    }
    setErrors(errs);
    const at = STEPS.findIndex((keys) => keys.some((k) => errs[k]));
    if (at >= 0 && at !== step) return go(at);
    if (at >= 0) return document.getElementById(STEPS[at].find((k) => errs[k])!)?.focus();
    if (step < 2) return go(step + 1);
    const caseId = crypto.randomUUID().slice(0, 13).toUpperCase();
    setBusy(true);
    try {
      await ws.add([{ type: "report", caseId, by: f.by.trim(), data: { home: where!, text: f.text.trim(), awareAt: Math.min(awareAt, now), source: f.source, ...(linkedTo ? { linkedTo } : {}), suggestion: suggest(f.text) } }]);
      setName(f.by.trim());
      router.push(`/app?space=${ws.space}&case=${caseId}`);
    } catch { toast.error("It wasn't saved. Your browser may be out of space."); setBusy(false); }
  }
  const aria = (k: string) => ({ id: k, "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `${k}-error` : `${k}-hint` });

  return (
    <form ref={form} onSubmit={next} noValidate className="grid max-w-[44rem] gap-6 pt-6">
      <div>
        <h1 className="text-[clamp(2.2rem,4vw,3.2rem)]">{before ? "Log a change" : "Log a report"}</h1>
        {before && <p className="mt-3">This starts a new clock for {before.home.address}, linked to the earlier case. Use it when the problem is reported again, gets worse, or starts affecting someone&apos;s health.</p>}
        <ol className="mt-4 flex gap-1.5" aria-label={`Step ${step + 1} of 3`}>{[0, 1, 2].map((i) => <li key={i} aria-hidden className={`h-1.5 flex-1 rounded-sm transition-colors duration-300 ${i <= step ? "bg-panel" : "bg-sunk"}`} />)}</ol>
      </div>
      {step > 0 && where && <p className="flex flex-wrap items-center gap-x-4 text-xl"><span className="min-w-0 font-bold">{where.address}</span>{!before && <button type="button" className="link min-h-11 text-[1rem]" onClick={() => go(0)}>Change home</button>}</p>}
      {step > 1 && <p className="line-clamp-2 border-l-4 border-panel pl-4 text-muted">{f.text}</p>}
      {/* The last step takes focus on its box, so a second Enter can't save a time nobody has read. */}
      <div key={step} data-last={step === 2 || undefined} tabIndex={-1} className="opens grid gap-6 outline-none">
        {step === 0 && <Field id="home" label={<span className="font-sign text-[1.6rem]">Which home?</span>} hint={windows ? "Choose it here, or press its window on the building." : undefined} error={errors.home}>
          <select {...aria("home")} value={home} onChange={(e) => { setHome(e.target.value); setErrors({}); }} className="field"><option value="">Choose a home</option>{homes.map((h) => <option key={h.ref} value={h.ref}>{h.address} ({h.ref})</option>)}</select>
        </Field>}
        {step === 1 && <>
          <Field id="text" label={<span className="font-sign text-[1.6rem]">What was reported?</span>} hint="Say who is at risk and how (a baby, asthma), but leave out names. Use their own words if you can." error={errors.text}>
            <textarea {...aria("text")} rows={5} maxLength={4000} value={f.text} onChange={set("text")} className="field text-xl leading-relaxed" />
          </Field>
          <div role="status" className="min-h-8">
            {signs.some((s) => s.label === "Gas or fumes") && <p className="unfolds mb-3 bg-red p-3 font-bold text-white">Gas? Tell the tenant to leave and call 0800 111 999 now.</p>}
            {signs.length > 0 && <p>It noticed {signs.map((s) => `“${s.phrase}” (${s.label.toLowerCase()})`).join(", ")}.</p>}
          </div>
        </>}
        {step === 2 && <>
          <div className="grid items-end gap-6 sm:grid-cols-2">
            <Field id="aware" label="When did you first know?" hint="UK time. Includes when a contractor or officer was told." error={errors.aware}>
              <input {...aria("aware")} type="datetime-local" value={f.aware} onChange={set("aware")} className="field" />
            </Field>
            <Field id="source" label="How did you hear?" hint="Where the first report came from.">
              <select id="source" value={f.source} onChange={set("source")} className="field" aria-describedby="source-hint">{["Phone", "Email", "Web form", "In person", "Contractor", "Housing officer", "Support worker", "Inspection", "Solicitor or Ombudsman"].map((s) => <option key={s}>{s}</option>)}</select>
            </Field>
          </div>
          <Field id="by" label="Your name" hint="Kept in the audit trail." error={errors.by}><input {...aria("by")} autoComplete="name" maxLength={80} value={f.by} onChange={set("by")} className="field max-w-sm" /></Field>
        </>}
      </div>
      <div className="flex flex-wrap gap-3"><button key={step} className="btn" disabled={busy} onClick={(e) => { if (e.detail > 1) e.preventDefault(); }}>{step < 2 ? "Next" : "Save report"}</button>{step > (before ? 1 : 0) && <button type="button" className="btn btn-quiet" onClick={() => go(step - 1)}>Back</button>}</div>
    </form>
  );
}
