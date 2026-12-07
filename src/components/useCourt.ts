"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Court, Pin } from "@/scene/court";

export const useStill = () => useSyncExternalStore((f) => { const m = matchMedia("(prefers-reduced-motion: reduce)"); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, () => matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);

/** Runs the 3D block on a canvas: loaded late, and stopped when it's off screen, hidden or (on the board) left alone. */
export function useCourt(canvas: React.RefObject<HTMLCanvasElement | null>, o: { still: boolean; app?: boolean; sign?: string; onFrame: (pins: Pin[], inside: number) => void }) {
  const [live, setLive] = useState<"poster" | "on" | "off">("poster");
  const court = useRef<Court | null>(null), stir = useRef(() => {}), draw = useRef(o.onFrame);
  useEffect(() => { draw.current = o.onFrame; });
  const { still, app = false, sign } = o;
  useEffect(() => {
    const el = canvas.current!, stop = new AbortController(), { signal } = stop;
    let seen = true, idle = false, rest: ReturnType<typeof setTimeout> | undefined, io: IntersectionObserver | undefined;
    const sync = () => court.current?.run(seen && !idle && !document.hidden);
    // Something changed while it was resting: draw long enough to show it.
    stir.current = () => { if (idle && !document.hidden && seen) { court.current?.run(true); setTimeout(sync, 1500); } };
    const wake = () => { clearTimeout(rest); rest = setTimeout(() => { idle = true; sync(); }, 25_000); if (idle) { idle = false; sync(); } };
    const boot = setTimeout(async () => {
      try {
        const { createCourt } = await import("@/scene/court");
        if (signal.aborted) return;
        court.current = createCourt(el, { still, app, sign, onSlow: () => setLive("off"), onFrame: (p, i) => draw.current(p, i) });
        el.addEventListener("webglcontextlost", () => setLive("off"), { signal });
        io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }); io.observe(el);
        document.addEventListener("visibilitychange", sync, { signal });
        // A board stays open all day, so a computer nobody is touching shouldn't be drawing rain.
        if (app) { for (const e of ["pointermove", "pointerdown", "keydown", "scroll"]) addEventListener(e, wake, { signal, passive: true, capture: true }); wake(); }
        sync(); setLive("on");
      } catch { if (!signal.aborted) setLive("off"); }
    }, 60);
    return () => { stop.abort(); clearTimeout(boot); clearTimeout(rest); io?.disconnect(); court.current?.dispose(); court.current = null; };
  }, [canvas, still, app, sign]);
  return { court, live, stir };
}
