"use client";
import { useState } from "react";
import { fromLondon, london, showDay, showTime } from "@/lib/calendar";
import { preview } from "@/lib/duties";
import type { Level } from "@/lib/events";
import { LEVEL_NAMES } from "@/lib/show";
import { suggest } from "@/lib/triage";
import { Ruler } from "./Ruler";

const EXAMPLES = [
  "The mould in the back bedroom is back and my little girl's cough is getting worse",
  "Big damp patch spreading on the living room wall, wallpaper coming off",
  "Can I paint the hallway a different colour?",
];

export function TryIt() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<{ s: ReturnType<typeof suggest>; at: number } | null>(null);
  const [level, setLevel] = useState<Level | null>(null);
  const run = (t: string) => { setText(t); setLevel(null); setResult(t.trim() ? { s: suggest(t), at: Date.now() } : null); };
  const p = result && preview(result.at);

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div>
        <label htmlFor="try" className="font-sign text-xl">A tenant gets in touch. What did they say?</label>
        <textarea id="try" rows={4} maxLength={4000} value={text} onChange={(e) => { setText(e.target.value); setResult(null); setLevel(null); }} className="field mt-2" />
        <div className="mt-3 flex flex-wrap gap-2"><button className="btn" onClick={() => run(text)} disabled={!text.trim()}>Suggest a category</button></div>
        <p className="mt-6 font-bold">Or pick one</p>
        <ul className="mt-1">
          {EXAMPLES.map((e) => <li key={e}><button onClick={() => run(e)} className="link min-h-11 py-1.5 text-left">{e}</button></li>)}
        </ul>
      </div>
      <div aria-live="polite" className="min-h-72 border-l-4 border-panel bg-surface p-5 sm:p-7">
        {!result || !p ? <p className="text-muted">The suggestion and its dates will appear here. What you type stays in this browser.</p> : (
          <>
            <p className="font-sign text-2xl">Suggested: {LEVEL_NAMES[result.s.level].toLowerCase()}</p>
            <p className="mt-1 text-muted">
              {result.s.signs.length ? <>Because of: {result.s.signs.map((x) => `“${x.phrase}”`).join(", ")}.</> : result.s.level === "neither" ? "No danger signs found, which doesn't mean there are none." : "From the wording overall."}
            </p>
            <fieldset className="mt-5">
              <legend className="font-bold">Now you decide. It can&apos;t.</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {(["emergency", "significant", "neither"] as const).map((l) => (
                  <label key={l} className="btn btn-quiet has-checked:border-panel has-checked:bg-panel has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3">
                    <input type="radio" name="try-level" className="sr-only" checked={level === l} onChange={() => setLevel(l)} />{LEVEL_NAMES[l]}
                  </label>
                ))}
              </div>
            </fieldset>
            {level === "emergency" && <div className="mt-5"><p className="mb-3 font-sign text-xl">Investigate and make safe by {showTime(p.emergency)}</p><Ruler play big duty={{ start: result.at, due: p.emergency }} now={result.at} /></div>}
            {level === "significant" && <div className="mt-5"><p className="mb-3 font-sign text-xl">Investigate by the end of {showDay(london(p.significant.due - 1).day)}</p><Ruler play big duty={{ start: fromLondon(london(result.at).day, "00:00"), ...p.significant }} now={result.at} /></div>}
            {level === "neither" && <p className="mt-5">No Awaab&apos;s Law clock. Hazardclock would ask why, and keep your answer on record.</p>}
          </>
        )}
      </div>
    </div>
  );
}
