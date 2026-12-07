"use client";
import { addDays, offIfKnown as dayOff, HOUR, london, showDay } from "@/lib/calendar";
import type { Duty } from "@/lib/duties";

const DAYS = 14;
/** The next fortnight, with a mark for each deadline. Drag it to see the board as it would be if nobody acted. */
export function Ahead({ duties, now, offset, setOffset, says }: { duties: Duty[]; now: number; offset: number; setOffset: (h: number) => void; says: string }) {
  const first = london(now).day, sim = now + offset * HOUR, today = london(sim).day, max = (DAYS - 1) * 24;
  const days = Array.from({ length: DAYS }, (_, i) => addDays(first, i));
  const ends = days.map((d) => duties.filter((x) => x.due !== null && london(x.due - 1).day === d));
  return (
    <div>
      <div className="time ahead h-[4.6rem]">
        <div aria-hidden className="flex h-full gap-[3px]">
          {days.map((d, i) => (
            <span key={d} className={`flex flex-1 flex-col items-center rounded-[3px] pt-1.5 leading-none ${dayOff(d) ? "hatch-night text-muted" : "bg-sunk"} ${d < today ? "opacity-45" : ""}`}>
              <span className="text-[0.7rem] max-sm:hidden">{showDay(d).slice(0, 2)}</span><span className="tnum mt-1 text-[0.85rem] font-bold sm:text-[1rem]">{+d.slice(8)}</span>
              <span className="mt-auto flex flex-col-reverse items-center gap-[2px] pb-1.5">{Array.from({ length: Math.min(3, ends[i].length) }, (_, k) => <span key={k} className={`h-[5px] w-3.5 rounded-[1px] ${ends[i][k].status === "soon" ? "bg-soon" : "bg-ontime"}`} />)}{ends[i].length > 3 && <span className="text-[0.65rem] font-bold">+{ends[i].length - 3}</span>}</span>
            </span>
          ))}
        </div>
        <input type="range" min={0} max={max} step={1} value={offset} onChange={(e) => setOffset(+e.target.value)} onKeyDown={(e) => { const s = e.key === "ArrowRight" ? 24 : e.key === "ArrowLeft" ? -24 : 0; if (s) { e.preventDefault(); setOffset(Math.min(max, Math.max(0, offset + s))); } }} aria-label="Look ahead" aria-valuetext={`${today === first ? "Today" : showDay(today)}. ${says}`} />
      </div>
      <p className="mt-2 min-h-7 text-[0.95rem]">{offset < 1 ? <span className="text-muted">Each mark is a deadline. Drag to see what happens if nobody acts.</span> : <><strong>If nobody acts by {showDay(today)}.</strong> <button className="link min-h-7 px-2" onClick={() => setOffset(0)}>Back to now</button></>}</p>
      <p className="sr-only">Deadlines by day: {days.map((d, i) => `${showDay(d)}, ${ends[i].length}`).join("; ")}.</p>
    </div>
  );
}
