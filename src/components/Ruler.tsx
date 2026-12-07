"use client";
import { animate, stagger } from "animejs";
import { useEffect, useRef } from "react";
import { HOUR, london, showDay } from "@/lib/calendar";
import type { Duty } from "@/lib/duties";

/** The days (or hours) a deadline is made of. Days the law doesn't count are hatched out. */
export function Ruler({ duty, now, big = false, play = false }: { duty: Pick<Duty, "days" | "due" | "start">; now: number; big?: boolean; play?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const key = `${duty.start}-${duty.due}`;
  useEffect(() => {
    if (!play || !box.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const a = animate(box.current.querySelectorAll("[data-cell]"), { opacity: [0, 1], translateY: [6, 0], delay: stagger(28), duration: 220, ease: "out(3)" });
    return () => { a.revert(); };
  }, [play, key]);

  const today = london(now).day;
  if (duty.due === null) return null;
  if (duty.days) {
    const skipped = [...new Set(duty.days.filter((d) => d.off && d.off !== "Saturday" && d.off !== "Sunday").map((d) => d.off))];
    let n = 0;
    return (
      <div ref={box}>
        <p className="sr-only">
          Counted from {showDay(duty.days[0].day)} to {showDay(duty.days.at(-1)!.day)}, skipping weekends{skipped.length ? ` and ${skipped.join(", ")}` : ""}.
        </p>
        <div aria-hidden className={`flex ${big ? "flex-wrap gap-1" : "gap-px"}`}>
          {duty.days.map((d) => {
            const last = d.day === duty.days!.at(-1)!.day, past = d.day < today;
            if (!d.off) n++;
            return (
              <span key={d.day} data-cell title={d.off ?? showDay(d.day)}
                className={`${big ? "h-14 w-[38px]" : "h-5 min-w-0 flex-1 max-w-7"} tnum relative flex flex-col items-center justify-center rounded-[3px] leading-none ${
                  d.off ? "hatch text-muted" : last ? "bg-fg text-white" : past ? "bg-edge text-white" : "border border-edge bg-surface"} ${d.day === today ? "ring-3 ring-soon" : ""}`}>
                {big && <><span className="text-[0.7rem]">{showDay(d.day).slice(0, 2)}</span><span className="mt-1 text-[1rem] font-bold">{+d.day.slice(8)}</span></>}
                {big && !d.off && <span className="sr-only">{n}</span>}
              </span>
            );
          })}
        </div>
        {big && <p className="mt-2 text-[0.95rem] text-muted">Hatched days don&apos;t count{skipped.length ? `: weekends, ${skipped.join(", ")}` : ""}. The last day is black.</p>}
      </div>
    );
  }
  const part = Math.min(1, Math.max(0, (now - duty.start) / (duty.due - duty.start)));
  const hours = duty.due - duty.start <= 25 * HOUR;
  return (
    <div ref={box}>
      <div aria-hidden className={`flex gap-px ${big ? "h-10" : "h-5"}`}>
        {Array.from({ length: hours ? 24 : 12 }, (_, i, N = hours ? 24 : 12) => (
          <span key={i} data-cell className={`flex-1 rounded-[2px] ${i / N < part ? "bg-edge" : "border border-edge bg-surface"}`} />
        ))}
      </div>
      {big && <p className="mt-2 text-[0.95rem] text-muted">{hours ? "One block is an hour. Nights, weekends and bank holidays all count." : "One block is a week."}</p>}
    </div>
  );
}
