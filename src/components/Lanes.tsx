"use client";
import { useState } from "react";
import { addDays, offIfKnown as dayOff, endOf, fromLondon, HOUR, london, showDay } from "@/lib/calendar";
import type { Duty } from "@/lib/duties";
import { RULES } from "@/lib/rules";
import { timeLeft } from "@/lib/show";

const DAY = 24 * HOUR, MAX_DAYS = 35;

/** Every dated duty on one stretch of real days, so it shows which overlap. With `scrub`, drag to ask about another day. */
export function Lanes({ duties, now, scrub = false }: { duties: Duty[]; now: number; scrub?: boolean }) {
  const [ahead, setAhead] = useState<number | null>(null);
  const all = duties.filter((d): d is Duty & { due: number } => d.due !== null && d.status !== "ended");
  if (!all.length) return null;
  // An old case that's still running shows the last ten days and what's to come, not where it began.
  const oldest = Math.min(...all.map((d) => d.start)), running = all.some((d) => d.done === null && d.status !== "late");
  const from = fromLondon(london(running && now - oldest > (MAX_DAYS - 10) * DAY ? now - 10 * DAY : oldest).day, "00:00");
  const dated = all.filter((d) => Math.max(d.due, d.done ?? 0) > from || (d.done === null && d.status !== "late"));
  const ends = Math.max(now + DAY, ...dated.map((d) => Math.max(d.due, d.done ?? 0)));
  // A 12-week deadline would squash the rest, so it runs off the edge instead.
  const days: string[] = []; for (let d = london(from).day; endOf(d) <= ends + DAY && days.length < MAX_DAYS; d = addDays(d, 1)) days.push(d);
  const to = endOf(days.at(-1)!), x = (t: number) => Math.min(100, Math.max(0, ((t - from) / (to - from)) * 100));
  const at = ahead ?? now, live = at >= from && at <= to;
  return (
    <div className="lanes">
      <div className="time relative">
        <div aria-hidden className="absolute inset-0 flex">{days.map((d) => <span key={d} className={`flex-1 border-l border-fg/10 ${dayOff(d) ? "hatch-day" : ""}`} />)}</div>
        <ul className="relative grid gap-2 py-2">
          {dated.map((d) => {
            const met = d.done !== null && d.done <= at, end = Math.min(met ? d.done! : at, d.due), dropped = d.done === null && d.status === "late", late = dropped || (met ? d.done! >= d.due : at >= d.due);
            return (
              <li key={d.rule + d.start} className="drop px-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-4 text-[0.95rem] leading-tight"><span className="font-bold">{RULES[d.rule].title}</span><span className={`tnum ${met && !late ? "text-ontime" : late ? "text-overdue" : ""}`}>{dropped ? "Missed" : met ? (late ? "Done late" : "Done in time") : timeLeft(d, at)}</span></span>
                <span aria-hidden className="relative mt-1 block h-3">
                  <span className="absolute inset-y-0 rounded-l-[2px] border border-edge bg-surface" style={{ left: `${x(d.start)}%`, right: `${100 - x(d.due)}%` }} />
                  <span className={`absolute inset-y-0 rounded-l-[2px] ${late ? "bg-red" : met ? "bg-ontime" : "bg-soon"}`} style={{ left: `${x(d.start)}%`, right: `${100 - x(Math.max(d.start, end))}%` }} />
                  <span className="absolute -inset-y-1 w-[3px] bg-fg" style={{ left: `calc(${x(d.due)}% - 3px)` }} />
                </span>
              </li>
            );
          })}
        </ul>
        {live && !scrub && <span aria-hidden className="absolute inset-y-0 w-[2px] bg-fg/60" style={{ left: `${x(at)}%` }} />}
        {scrub && <input type="range" min={0} max={Math.round((to - from) / HOUR)} step={1} value={Math.round((Math.min(at, to) - from) / HOUR)} onChange={(e) => setAhead(from + +e.target.value * HOUR)} onKeyDown={(e) => { const s = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (s) { e.preventDefault(); setAhead(Math.min(to, Math.max(from, at + s * DAY))); } }} aria-label="Look at another day" aria-valuetext={`${showDay(london(at).day)}. ${dated.map((d) => `${RULES[d.rule].title}: ${d.done !== null && d.done <= at ? "done" : timeLeft(d, at)}`).join(". ")}`} />}
      </div>
      <p className="mt-1 flex flex-wrap justify-between gap-x-6 text-[0.9rem] text-muted"><span>{showDay(days[0])}</span>{scrub && <span className="text-fg">{ahead === null ? "Drag to look ahead" : <>{at < now ? "On" : "If nothing more is done by"} {showDay(london(at).day)}, {london(at).time} <button className="link min-h-6 px-2" onClick={() => setAhead(null)}>Back to now</button></>}</span>}<span>{showDay(days.at(-1)!)}</span></p>
    </div>
  );
}
