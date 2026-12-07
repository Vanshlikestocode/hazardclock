"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { fromInput, london, showDated, showDay, showFull, showTime, toInput } from "@/lib/calendar";
import { position, preview, scopeProblem, type Duty } from "@/lib/duties";
import { ACTS, type ActKind, type Body, type Case, type Draft, type Event, type Investigation, type Level } from "@/lib/events";
import { HAZARDS, RULES, SOURCES, TENURES, type Hazard, type RuleId } from "@/lib/rules";
import { dueText, LEVEL_NAMES, timeLeft } from "@/lib/show";
import { Lanes } from "./Lanes";
import { Ruler } from "./Ruler";
import { Field, Tag } from "./ui";
import { getName, setName, type WorkspaceView } from "./useWorkspace";

export const describe = (e: Event, ref?: string): string => {
  const showTime = showDated;
  switch (e.type) {
    case "report": return `Report logged (${e.data.source}), known since ${showTime(e.data.awareAt)}. Suggested: ${LEVEL_NAMES[e.data.suggestion.level].toLowerCase()}`;
    case "decide": return `Decided: ${LEVEL_NAMES[e.data.level].toLowerCase()}, ${HAZARDS[e.data.hazard].label.toLowerCase()}. Clock from ${showTime(e.data.startedAt)}. ${e.data.reason}`;
    case "investigation": return `${e.data.kind[0].toUpperCase()}${e.data.kind.slice(1)} investigation finished ${showTime(e.data.at)} by ${e.data.investigator}, ${e.data.inPerson ? "in person" : "remotely"}. Found: ${e.data.finding === "neither" ? "no significant or emergency hazard" : e.data.finding + " hazard"}${e.data.safety ? "; safety work needed" : ""}${e.data.prevent ? "; preventive work needed" : ""}${e.data.further ? "; further investigation needed" : ""}. ${e.data.note}`;
    case "act": return `${ACTS[e.data.kind]}, ${showTime(e.data.at)}. ${e.data.note}`;
    case "close": return `Closed. ${e.data.reason}`;
    case "reopen": return `Reopened. ${e.data.reason}`;
    case "void": return `Entry ${e.data.seq} struck out. ${e.data.reason}`;
    case "homes": return `Homes added or corrected: ${e.data.homes.filter((h) => !ref || h.ref === ref).slice(0, 3).map((h) => `${h.address} (${h.ref}), ${TENURES[h.tenure].toLowerCase()}`).join("; ")}${!ref && e.data.homes.length > 3 ? ` and ${e.data.homes.length - 3} more` : ""}`;
  }
};

/** Saves with the person's name; one place for the checks every form shares. */
function useSave(ws: WorkspaceView) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (by: string, bodies: Body[], done: string): Promise<boolean> => {
    if (!by.trim()) { setError("Enter your name."); return false; }
    setBusy(true);
    try {
      const added = await ws.add(bodies.map((b) => ({ ...b, by: by.trim() }) as Draft)), e = added.at(-1);
      setName(by.trim()); setError(null);
      const undo = e && (e.type === "decide" || e.type === "investigation" || e.type === "act") ? async () => {
        try { await ws.add([{ type: "void", caseId: e.caseId, by: e.by, data: { seq: e.seq, reason: "Undone straight after it was recorded" } }]); toast("Undone. Both entries stay on the record."); } catch { toast.error("It couldn't be undone. Strike it out below."); }
      } : null;
      toast.success(done, undo ? { duration: 8000, action: { label: "Undo", onClick: () => void undo() } } : undefined);
      return true;
    } catch { setError("It wasn't saved. Your browser may be out of space."); return false; }
    finally { setBusy(false); }
  };
  return { error, setError, busy, save };
}

function moment(v: string, c: Case): number | string {
  let t: number;
  try { t = fromInput(v); } catch { return "Enter a date and time."; }
  const now = Date.now();
  if (t > now + 60_000) return "That time is in the future. Record it once it has happened.";
  // Form times have no seconds, so the same minute counts as not before.
  if (t < c.awareAt - 60_000) return `That's before you knew about the problem (${showTime(c.awareAt)}).`;
  return Math.max(c.awareAt, Math.min(t, now));
}

const Name = ({ id, value, set }: { id: string; value: string; set: (v: string) => void }) => (
  <Field id={id} label="Your name"><input id={id} className="field max-w-sm" maxLength={80} autoComplete="name" value={value} onChange={(e) => set(e.target.value)} /></Field>
);
const Problem = ({ text }: { text: string | null }) => (text ? <p role="alert" className="border-l-4 border-red bg-overdue-bg p-3 font-bold">{text}</p> : null);

function Decide({ ws, c, onDone }: { ws: WorkspaceView; c: Case; onDone?: () => void }) {
  const last = c.decisions.at(-1)?.data;
  const [level, setLevel] = useState<Level | null>(null);
  const [hazard, setHazard] = useState<Hazard>(last?.hazard ?? c.suggestion.hazard);
  const [reason, setReason] = useState("");
  const [started, setStarted] = useState(last?.level === "emergency" ? toInput(last.startedAt) : c.investigations.length ? "" : toInput(c.awareAt));
  const [by, setBy] = useState(getName);
  const { error, setError, busy, save } = useSave(ws);
  const title = useRef<HTMLHeadingElement>(null), changing = !!onDone;
  useEffect(() => { if (changing) title.current?.focus({ preventScroll: true }); }, [changing]);
  const p = preview(c.awareAt);
  const rank: Level[] = ["neither", "significant", "emergency"];
  const floorLevel = last?.level ?? c.suggestion.level;
  const lower = level !== null && rank.indexOf(level) < rank.indexOf(floorLevel);
  const problem = level && level !== "neither" ? scopeProblem(c, { level, hazard }) : null;
  const choices: [Level, string, string][] = [
    ["emergency", "A reasonable landlord would make it safe within 24 hours.", `Investigate and make safe by ${showTime(p.emergency)}`],
    ["significant", "A reasonable landlord would make it safe within 15 working days.", `Investigate by the end of ${showDay(london(p.significant.due - 1).day)}`],
    ["neither", "Not a possible emergency or significant hazard.", "No Awaab's Law clock"],
  ];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!level) return setError("Choose one of the three.");
    if ((lower || level === "neither" || last) && reason.trim().length < 5) return setError(lower ? `Say why this is less urgent than ${last ? "before" : "suggested"}. It goes on the record.` : "Say why. It goes on the record.");
    let startedAt = c.awareAt;
    if (level === "emergency" && started !== toInput(c.awareAt)) {
      const t = moment(started, c);
      if (typeof t === "string") return setError(t);
      if (reason.trim().length < 5) return setError("Say what made you think it was an emergency later.");
      startedAt = t;
    }
    if (await save(by, [{ type: "decide", caseId: c.id, data: { level, hazard, startedAt, reason: reason.trim() } }], "Decision recorded")) { onDone?.(); document.getElementById("main")?.focus({ preventScroll: true }); scrollTo({ top: 0 }); }
  }

  return (
    <form onSubmit={submit} className="opens grid gap-6">
      <div>
        <h2 ref={title} tabIndex={-1} className="text-[clamp(1.8rem,3vw,2.5rem)] outline-none">{last ? "Change the decision" : "Your decision"}</h2>
        {!last && <p className="mt-2 max-w-[65ch]">
          <strong>Suggested: {LEVEL_NAMES[c.suggestion.level].toLowerCase()}.</strong>{" "}
          {c.suggestion.signs.length ? <>It noticed {c.suggestion.signs.map((s) => `“${s.phrase}” (${s.label.toLowerCase()})`).join(", ")}.</> : "It saw no particular danger signs, which doesn't mean there are none."}{" "}
          It can be wrong, so read the report yourself. <Link className="link" href="/method">How it suggests</Link>
        </p>}
        {c.suggestion.signs.some((s) => s.label === "Gas or fumes") && <p className="mt-3 border-l-4 border-red bg-overdue-bg p-3 font-bold">Gas? Tell the tenant to leave and call 0800 111 999 now.</p>}
      </div>
      <fieldset>
        <legend className="sr-only">What is it?</legend>
        <div className="border-b border-line">
          {choices.map(([l, what, when]) => (
            <label key={l} className="choice">
              <input type="radio" name="level" className="size-5 shrink-0 translate-y-0.5 accent-ink" checked={level === l} onChange={() => setLevel(l)} />
              <span><span className="block font-sign text-[1.6rem] leading-tight">{LEVEL_NAMES[l]}</span><span className="block font-bold">{when}</span><span className="block text-muted">{what}</span></span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-muted">Dates count from {showTime(c.awareAt)}, when you first knew.</p>
      </fieldset>
      {level && <div className="unfolds grid gap-6">
      <Field id="hazard" label="Type of hazard"><select id="hazard" className="field max-w-lg" value={hazard} onChange={(e) => setHazard(e.target.value as Hazard)}>{Object.entries(HAZARDS).map(([k, h]) => <option key={k} value={k}>{h.label}</option>)}</select></Field>
      {problem && <p className="border-l-4 border-soon bg-soon-bg p-3"><strong>No clock would start.</strong> {problem} Other legal duties still apply, so keep the case open.</p>}
      {level === "emergency" && <details open={started !== toInput(c.awareAt)}><summary className="min-h-11 py-2 underline">It only looked like an emergency later</summary><Field id="started" label="When did you have reason to think so?" hint="The 24 hours counts from this time instead."><input id="started" type="datetime-local" className="field max-w-sm" value={started} onChange={(e) => setStarted(e.target.value)} aria-describedby="started-hint" /></Field></details>}
      <Field id="reason" label={lower || level === "neither" || last ? "Why?" : "Why? (optional)"}><textarea id="reason" rows={2} maxLength={1000} className="field" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      <Name id="decide-by" value={by} set={setBy} />
      <Problem text={error} />
      <div className="flex flex-wrap gap-3"><button className="btn" disabled={busy}>Confirm decision</button>{onDone && <button type="button" className="btn btn-quiet" onClick={onDone}>Cancel</button>}</div>
      </div>}
    </form>
  );
}

/** What usually gets recorded next, so the common case is one press. */
const LIKELY: Partial<Record<RuleId, ActKind | "investigation">> = { emergency: "investigation", investigate: "investigation", "investigate-extended": "investigation", renewed: "investigation", further: "investigation", "emergency-safe": "safety-done", "emergency-found": "safety-done", safety: "safety-done", "safety-rehoused": "safety-done", summary: "summary", "prevent-begin": "prevent-begun", "prevent-12w": "prevent-begun", "prevent-done": "prevent-done", advice: "advice" };

type Answers = { kind: "renewed" | "further"; investigator: string; inPerson: "" | "yes" | "no"; finding: Level | ""; safety: boolean; prevent: boolean; further: boolean };
const BLANK: Answers = { kind: "renewed", investigator: "", inPerson: "", finding: "", safety: false, prevent: false, further: false };

function Record({ ws, c }: { ws: WorkspaceView; c: Case }) {
  const decision = c.decisions.at(-1)?.data;
  const invs = c.investigations.map((i) => i.data);
  const [kind, setKind] = useState<ActKind | "investigation" | "close" | "">("");
  const [at, setAt] = useState("");
  const [note, setNote] = useState("");
  const [by, setBy] = useState(getName);
  // An emergency decided later needs its own visit, however many came before.
  const first = !invs.some((i) => decision?.level !== "emergency" || i.at >= decision.startedAt);
  const [inv, setInv] = useState<Answers>(BLANK);
  const { error, setError, busy, save } = useSave(ws);

  function choose(k: typeof kind) { setKind(k); setError(null); setNote(""); setAt(toInput(Date.now())); setInv(BLANK); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!kind) return;
    let body: Body;
    if (kind === "close") {
      if (note.trim().length < 5) return setError("Say why it can be closed.");
      body = { type: "close", caseId: c.id, data: { reason: note.trim() } };
    } else {
      const t = moment(at, c);
      if (typeof t === "string") return setError(t);
      if (kind === "investigation") {
        if (!inv.investigator.trim()) return setError("Say who investigated. They must be competent to judge the hazard.");
        if (!inv.inPerson) return setError("Say whether it was in person.");
        if (!inv.finding) return setError("Say what the investigation found.");
        if (inv.finding === "neither" && note.trim().length < 5) return setError("Say why there is no hazard. The tenant must be told.");
        if (inv.finding === "emergency" && !inv.safety) return setError("An emergency needs work to make the home safe. Tick it, and if that's already done, record it as finished next.");
        if (inv.finding === "significant" && !inv.safety && !inv.prevent && !inv.further) return setError("Tick what's needed. If nothing is, the finding should be no hazard.");
        const none = inv.finding === "neither";
        const data: Investigation & { at: number; note: string } = {
          kind: first ? (decision?.level === "emergency" ? "emergency" : "standard") : inv.kind,
          investigator: inv.investigator.trim(), inPerson: inv.inPerson === "yes", finding: inv.finding,
          safety: !none && inv.safety, prevent: !none && inv.prevent, further: !none && inv.further, at: t, note: note.trim(),
        };
        body = { type: "investigation", caseId: c.id, data };
      } else {
        if (kind === "contact" && !note.trim()) return setError("Write what happened.");
        body = { type: "act", caseId: c.id, data: { kind, at: t, note: note.trim() } };
      }
    }
    if (await save(by, [body], "Added to the record")) setKind("");
  }
  const pos = position(c, ws.now), likely = pos.next ? LIKELY[pos.next.rule] : undefined;
  const openDuties = pos.duties.filter((d) => ["overdue", "soon", "ontime", "open"].includes(d.status));

  return (
    <form onSubmit={submit} noValidate className="grid gap-5 border-t-2 border-panel pt-5">
      <h2 className="text-2xl">Record what happened</h2>
      {likely && kind === "" && <div><button type="button" className="btn" onClick={() => choose(likely)}>{likely === "investigation" ? "Investigation finished" : ACTS[likely]}</button></div>}
      <Field id="kind" label="What happened?">
        <select id="kind" className="field max-w-xl" value={kind} onChange={(e) => choose(e.target.value as typeof kind)}>
          <option value="">Choose</option>
          <option value="investigation">Investigation finished</option>
          {Object.entries(ACTS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          <option value="close">Close the case</option>
        </select>
      </Field>
      {kind === "investigation" && (
        <div className="unfolds grid gap-5">
          {!first && <Field id="ikind" label="Which kind?"><select id="ikind" className="field max-w-xl" value={inv.kind} onChange={(e) => setInv({ ...inv, kind: e.target.value as "renewed" })}><option value="renewed">Renewed: a fresh look at whether it&apos;s a hazard</option><option value="further">Further: working out what repair it needs</option></select></Field>}
          <Field id="investigator" label="Who investigated?" hint="Someone with the skills to judge this hazard, such as a surveyor or electrician."><input id="investigator" className="field max-w-sm" maxLength={120} value={inv.investigator} onChange={(e) => setInv({ ...inv, investigator: e.target.value })} aria-describedby="investigator-hint" /></Field>
          <Choice name="inPerson" legend="Did they visit?" value={inv.inPerson} set={(v) => setInv({ ...inv, inPerson: v as "yes" })} options={[["yes", "Yes, in person"], ["no", "No, from photos or a call"]]} />
          <Choice name="finding" legend="What did they find?" value={inv.finding} set={(v) => setInv({ ...inv, finding: v as Level })} options={[["emergency", "An emergency hazard"], ["significant", "A significant hazard"], ["neither", "No significant or emergency hazard"]]} />
          {inv.finding && inv.finding !== "neither" && (
            <fieldset><legend className="font-bold">What&apos;s needed?</legend>{!first && <p className="text-muted">Tick everything still to do. A renewed look that leaves something out ends that deadline.</p>}
              {([["safety", "Work to make the home safe"], ["prevent", "Work to stop it coming back"], ["further", "A further investigation before that can be worked out"]] as const).map(([k, t]) => (
                <label key={k} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-panel" checked={inv[k]} onChange={(e) => setInv({ ...inv, [k]: e.target.checked })} />{t}</label>
              ))}
            </fieldset>
          )}
        </div>
      )}
      {kind === "close" && openDuties.length > 0 && <p className="border-l-4 border-soon bg-soon-bg p-3"><strong>Still to do:</strong> {[...new Set(openDuties.map((d) => RULES[d.rule].title.toLowerCase()))].join("; ")}. Closing doesn&apos;t end those duties.</p>}
      {kind && (
        <div className="unfolds grid gap-5">
          {kind !== "close" && <Field id="at" label="When? (UK time)"><input id="at" type="datetime-local" className="field max-w-sm" value={at} onChange={(e) => setAt(e.target.value)} /></Field>}
          <Field id="note" label={kind === "close" ? "Why can it be closed?" : "Note"}><textarea id="note" rows={2} maxLength={2000} className="field" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <Name id="record-by" value={by} set={setBy} />
          <Problem text={error} />
          <div><button className="btn" disabled={busy}>{kind === "close" ? "Close case" : "Add to the record"}</button></div>
        </div>
      )}
    </form>
  );
}

function Choice({ name, legend, value, set, options }: { name: string; legend: string; value: string; set: (v: string) => void; options: [string, string][] }) {
  return <fieldset><legend className="font-bold">{legend}</legend>{options.map(([v, t]) => <label key={v} className="flex min-h-11 items-center gap-3"><input type="radio" name={name} className="size-5 accent-panel" checked={value === v} onChange={() => set(v)} />{t}</label>)}</fieldset>;
}

export function DutyRow({ d, now }: { d: Duty; now: number }) {
  const r = RULES[d.rule];
  return (
    <li className="avoid-break grid gap-x-6 gap-y-1 border-t border-line py-4 sm:grid-cols-[9.5rem_minmax(0,1fr)]">
      <div><Tag tone={d.status} /></div>
      <div>
        <p className="font-bold">{r.title}</p>
        {(d.due !== null || d.done !== null) && <p>{d.due !== null && `Due ${dueText(d, true)}. `}{d.done !== null && `Done ${showDated(d.done)}.`}</p>}
        <p className="text-muted">{r.limit}{d.due !== null && d.rule !== "rehouse" && d.rule !== "advice" && `, counted from when ${d.because}`}.</p>
        <details className="no-print"><summary className="min-h-11 py-2 underline">Show the rule</summary>
          <blockquote className="border-l-4 border-panel pl-3 text-muted">“{r.quote}”</blockquote>
          <p className="mt-1"><a className="link" href={SOURCES.regs.url}>{SOURCES.regs.name}</a>, {r.reg}</p>
          {(d.days || d.due) && <div className="mt-3"><Ruler big duty={d} now={now} /></div>}
        </details>
        <p className="hidden text-muted print:block">{r.reg}: “{r.quote}”</p>
      </div>
    </li>
  );
}

function Strike({ ws, c, e }: { ws: WorkspaceView; c: Case; e: Event }) {
  const [reason, setReason] = useState("");
  const [by, setBy] = useState(getName);
  const { error, setError, busy, save } = useSave(ws);
  return (
    <details className="no-print">
      <summary className="min-h-11 py-2 underline">Strike out entry {e.seq}</summary>
      <form className="grid gap-3 pb-3" onSubmit={async (ev) => { ev.preventDefault(); if (reason.trim().length < 5) return setError("Say what was wrong."); await save(by, [{ type: "void", caseId: c.id, data: { seq: e.seq, reason: reason.trim() } }], "Struck out. Both entries stay on the record."); }}>
        <Field id={`why-${e.seq}`} label="What was wrong with it?"><input id={`why-${e.seq}`} className="field" maxLength={500} value={reason} onChange={(x) => setReason(x.target.value)} /></Field>
        <Name id={`by-${e.seq}`} value={by} set={setBy} />
        <Problem text={error} />
        <div><button className="btn btn-quiet" disabled={busy}>Strike out</button></div>
      </form>
    </details>
  );
}

export function Trail({ ws, c, editable = false }: { ws: WorkspaceView; c: Case; editable?: boolean }) {
  return (
    <ol className="mt-3">
      {c.trail.map((e) => {
        const gone = ws.voided.get(e.seq);
        return (
          <li key={e.seq} className="avoid-break grid gap-x-6 border-t border-line py-3 sm:grid-cols-[9.5rem_minmax(0,1fr)]">
            <p className="tnum text-muted">#{e.seq}, {showDated(e.at)}</p>
            <div>
              <p className={gone !== undefined ? "line-through" : ""}>{describe(e, c.home.ref)}</p>
              {gone !== undefined && <p className="font-bold text-overdue">Struck out: {gone}</p>}
              <p className="text-muted">{e.by}</p>
              {editable && gone === undefined && (e.type === "decide" || e.type === "investigation" || e.type === "act") && <Strike ws={ws} c={c} e={e} />}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Reopen({ ws, c }: { ws: WorkspaceView; c: Case }) {
  const [by, setBy] = useState(getName);
  const [reason, setReason] = useState("");
  const { error, setError, busy, save } = useSave(ws);
  return (
    <form className="grid gap-4 border-t-2 border-edge pt-5" onSubmit={async (e) => { e.preventDefault(); if (reason.trim().length < 5) return setError("Say why."); await save(by, [{ type: "reopen", caseId: c.id, data: { reason: reason.trim() } }], "Reopened"); }}>
      <h2 className="text-2xl">This case is closed</h2>
      <Field id="re" label="Why reopen it?"><input id="re" className="field" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      <Name id="re-by" value={by} set={setBy} /><Problem text={error} />
      <div><button className="btn btn-quiet" disabled={busy}>Reopen</button></div>
    </form>
  );
}

export function CaseView({ ws, c }: { ws: WorkspaceView; c: Case }) {
  const [changing, setChanging] = useState(false);
  const p = position(c, ws.now);
  const decision = c.decisions.at(-1)?.data;
  const next = p.next && !c.closed ? p.next : null;
  const quoted = c.text.length > 320 ? "text-lg" : "font-sign text-[clamp(1.25rem,1.9vw,1.65rem)] leading-snug";
  return (
    <div className="grid gap-10 pt-4">
      <div className="opens">
        <Link className="link inline-flex min-h-11 items-center" href={`/app?space=${ws.space}`}>Back to the board</Link>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-6 gap-y-2"><h1 className="min-w-0 text-[clamp(2rem,3.4vw,3.1rem)]">{c.home.address}</h1>{decision && <span key={decision.level + c.decisions.length} className={`inked ${c.trail.at(-1)?.type === "decide" ? "fresh" : ""} ${decision.level === "emergency" ? "" : "text-fg"}`}>{LEVEL_NAMES[decision.level]}</span>}</div>
        <blockquote className={`mt-4 max-w-[60ch] whitespace-pre-wrap ${quoted}`}>{c.text}</blockquote>
        <p className="mt-3 text-muted">{c.source}. You first knew on {showFull(c.awareAt)}. Case {c.id}.{decision && <> {HAZARDS[decision.hazard].label}.</>}{c.linkedTo && <> Follows <Link className="link" href={`/app?space=${ws.space}&case=${c.linkedTo}`}>case {c.linkedTo}</Link>.</>}</p>
      </div>

      {next && !changing && (
        <section aria-labelledby="next" className="opens" style={{ animationDelay: "90ms" }}>
          <p key={next.rule} className={`clockface tnum text-[clamp(2.7rem,5.2vw,4.6rem)] leading-none font-bold tracking-tight ${next.status === "overdue" ? "text-overdue" : next.status === "soon" ? "text-soon" : "text-ontime"}`}>{timeLeft(next, ws.now)}</p>
          <h2 id="next" className="mt-3 text-[1.7rem]">{RULES[next.rule].title}{next.due !== null && `, ${dueText(next)}`}</h2>
          <p className="mt-1 text-muted">{RULES[next.rule].limit}{next.due !== null && next.rule !== "rehouse" && next.rule !== "advice" && `, counted from when ${next.because}`}. {RULES[next.rule].reg}.</p>
          {next.due !== null && <div className="mt-5"><Ruler big play duty={next} now={ws.now} /></div>}
        </section>
      )}
      {!c.closed && (!decision || changing) && <Decide key={c.id} ws={ws} c={c} onDone={decision ? () => setChanging(false) : undefined} />}
      {p.outOfScope && !c.closed && <p className="border-l-4 border-edge bg-surface p-5"><strong>No Awaab&apos;s Law clock.</strong> {p.outOfScope} Other repair and safety duties may still apply.</p>}
      {c.closed ? <Reopen ws={ws} c={c} /> : decision && !changing && <Record ws={ws} c={c} />}

      {p.duties.length > 0 && <section aria-labelledby="duties"><h2 id="duties" className="text-[1.7rem]">Every deadline</h2><div className="mt-4"><Lanes duties={p.duties} now={ws.now} scrub={!c.closed} /></div><ul className="mt-5">{p.duties.map((d, i) => <DutyRow key={i} d={d} now={ws.now} />)}</ul>{!c.closed && c.investigations.some((i) => i.data.finding !== "neither") && <p className="border-t border-line pt-3 text-muted">Keep the tenant told about timing and progress until the work is done, and tell them when it is (Reg 14).</p>}</section>}

      <p className="flex flex-wrap gap-3">
        <Link className="btn btn-quiet" href={`/app?space=${ws.space}&case=${c.id}&view=evidence`}>Evidence pack</Link>
        <Link className="btn btn-quiet" href={`/app?space=${ws.space}&view=new&linked=${c.id}`}>It got worse, or was reported again</Link>
        {decision && !c.closed && !changing && <button className="btn btn-quiet" onClick={() => { setChanging(true); scrollTo({ top: 0 }); }}>Change the decision</button>}
      </p>

      <section aria-labelledby="trail"><h2 id="trail" className="text-[1.7rem]">Audit trail</h2><p className="text-muted">Entries can be added or struck out, never changed.</p><Trail ws={ws} c={c} editable={!c.closed} /></section>
    </div>
  );
}
