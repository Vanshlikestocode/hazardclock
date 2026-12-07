import type { Bucket, Status } from "@/lib/duties";

type Tone = Bucket | Status;
const TONES: Partial<Record<Tone, [string, string]>> = {
  // word colours, then a shape so colour is never the only cue
  decide: ["bg-decide text-bg", "?"], overdue: ["bg-red text-white", "!"], late: ["bg-overdue-bg text-overdue", "!"],
  soon: ["bg-soon text-ink", "◔"], ontime: ["bg-ontime-bg text-ontime", "●"], met: ["bg-sunk text-fg", "✓"],
};
const WORDS: Record<Status, string> = { overdue: "Overdue", soon: "Due soon", ontime: "On time", open: "No fixed date", met: "Met", late: "Missed", ended: "No longer needed" };

export function Tag({ tone, children }: { tone: Tone; children?: React.ReactNode }) {
  const [cls, shape] = TONES[tone] ?? ["bg-sunk text-fg", "○"];
  return <span className={`inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[0.9rem] font-bold whitespace-nowrap print:bg-transparent! print:px-0 print:text-fg! ${cls}`}><span aria-hidden>{shape}</span><span>{children ?? WORDS[tone as Status]}</span></span>;
}

export function Field({ id, label, hint, error, children }: { id: string; label: React.ReactNode; hint?: React.ReactNode; error?: string | null; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block font-bold">{label}</label>
      {hint && <p id={`${id}-hint`} className="text-muted">{hint}</p>}
      <div className="mt-1.5">{children}</div>
      {error && <p id={`${id}-error`} role="alert" className="mt-1 font-bold text-overdue">{error}</p>}
    </div>
  );
}
