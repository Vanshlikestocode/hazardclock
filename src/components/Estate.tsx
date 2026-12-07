"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { HOUR } from "@/lib/calendar";
import type { Bucket } from "@/lib/duties";
import { panes as windows, type Pane } from "@/lib/windows";
import type { WorkspaceView } from "./useWorkspace";
import { useCourt, useStill } from "./useCourt";

const DUSK = 17.4, LIVE: Bucket[] = ["decide", "overdue", "soon", "ontime"];
export const TONE: Partial<Record<Bucket, string>> = { decide: "bg-white text-ink", overdue: "bg-red text-white", soon: "bg-soon text-ink", ontime: "bg-[#9fe8cd] text-ink" };
const short = (address: string) => /^(?:Flat |Apartment |Room )?(\d{1,4}[a-z]?)\b/i.exec(address)?.[1];

/** The block as the way in: one window per home, lit by its most urgent case. */
export function Estate({ ws, open, hovered, setHover: setHovered, onPick, offset, mould, onFail }: { ws: WorkspaceView; /** The home whose case is open. */ open: string | null; hovered: string | null; setHover: (ref: string | null) => void; onPick: (p: Pane) => void; offset: number; mould: number; onFail: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), pins = useRef<HTMLDivElement>(null), still = useStill();
  const [out, setOut] = useState(true), demo = ws.space === "demo";
  const panes = useMemo(() => windows(ws.homes.values(), ws.cases.values(), ws.now + offset * HOUR, open), [ws, offset, open]);
  const at = (ref: string | null) => { const i = panes.findIndex((p) => p.home.ref === ref); return i < 0 ? null : i; };
  const flat = at(open), hover = at(hovered), setHover = (i: number | null) => setHovered(i === null ? null : panes[i].home.ref);
  const { court, live, stir } = useCourt(canvas, { still, app: true, sign: demo ? "FERNLEY COURT" : "YOUR HOMES", onFrame: (all, inside) => {
    for (const p of all) { const n = pins.current?.querySelector<HTMLElement>(`[data-pin="${p.flat}"]`); if (n) { n.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; n.style.opacity = String(p.show); n.style.visibility = p.show > 0.02 ? "visible" : "hidden"; } }
    setOut(inside < 0.05);
  } });
  useEffect(() => { if (live === "off") onFail(); }, [live, onFail]);
  useEffect(() => {
    court.current?.set({ status: Array.from({ length: 24 }, (_, i) => panes[i]?.bucket), hour: DUSK + offset, flat, hover, mould, rain: 1, peek: !demo });
    stir.current();
  }, [court, stir, live, panes, offset, flat, hover, mould, demo]);
  const under = (e: React.PointerEvent | React.MouseEvent) => { const i = court.current?.pick(e.clientX, e.clientY) ?? null; return i !== null && panes[i] ? i : null; };
  return (
    <div className="absolute inset-0 overflow-hidden bg-night">
      <canvas ref={canvas} aria-hidden className={`absolute inset-0 size-full touch-pan-y transition-opacity duration-1000 ${live === "on" ? "opacity-100" : "opacity-0"} ${hover !== null && flat === null ? "cursor-pointer" : ""}`}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); court.current?.pointer(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2, e.pointerType === "mouse"); if (flat === null && e.pointerType === "mouse") { const i = under(e); if (i !== hover) setHover(i); } }}
        onPointerLeave={() => setHover(null)} onClick={(e) => { if (flat !== null) return; const i = under(e); if (i !== null) onPick(panes[i]); }} />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-t from-bg via-transparent via-20% to-transparent lg:bg-linear-to-l lg:via-12%" />
      <div ref={pins} className="pointer-events-none absolute inset-0" inert={flat !== null || !out}>
        {panes.map((p, i) => {
          const on = p.bucket && LIVE.includes(p.bucket), n = short(p.home.address), brief = p.text.replace(" working ", " ").replace(" left", "");
          if (!on && hover !== i) return null;
          return <span key={p.home.ref} data-pin={i} className={`absolute top-0 left-0 ${hover === i ? "z-10" : ""}`} style={{ visibility: "hidden" }}>
            <button tabIndex={on ? 0 : -1} onClick={() => onPick(p)} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} aria-label={hover === i ? undefined : `${n ? `${n} · ` : ""}${brief}. ${p.home.address}`} className={`absolute -translate-x-1/2 -translate-y-full p-1 ${on ? "pointer-events-auto" : ""}`}>
              <span className={`tnum pointer-events-none block rounded-sm px-1.5 py-0.5 text-[0.72rem] leading-tight font-bold whitespace-nowrap shadow-[0_2px_10px_#0008] transition-transform sm:text-[0.8rem] ${(p.bucket && TONE[p.bucket]) ?? "bg-fg text-ink"} ${hover === i ? "scale-115" : ""}`}>{hover === i ? <span className="block max-w-44 truncate">{p.home.address}{p.text ? `, ${p.text}` : p.bucket ? "" : ", nothing reported"}</span> : <><span className="max-sm:hidden">{n ? `${n} · ` : ""}{brief}</span><span className="sm:hidden">{n ?? "•"}</span></>}</span>
            </button>
          </span>;
        })}
      </div>
    </div>
  );
}
