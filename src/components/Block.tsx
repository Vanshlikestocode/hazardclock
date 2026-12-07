"use client";
import { animate, stagger } from "animejs";
import Link from "next/link";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { DEMO_HOMES, demoEvents } from "@/lib/demo";
import { position, type Bucket } from "@/lib/duties";
import { fold, type Event } from "@/lib/events";
import { BUCKETS, timeLeft } from "@/lib/show";

const PANEL: Record<Bucket, string> = {
  decide: "bg-decide text-white", overdue: "bg-overdue text-white", soon: "bg-soon text-fg", ontime: "bg-ontime text-white",
  open: "bg-panel text-white", noclock: "bg-panel text-white", closed: "bg-panel text-white",
};
const LIVE: Bucket[] = ["decide", "overdue", "soon", "ontime"];

// What's behind each window, so the block looks lived in.
function Glass({ i }: { i: number }) {
  const kind = (i * 7 + 3) % 5;
  return (
    <svg viewBox="0 0 60 44" preserveAspectRatio="none" className="block h-full w-full" aria-hidden>
      <rect width="60" height="44" fill="#a9c3cc" />
      {kind === 0 && <path d="M0 0h13q-3 22 1 44H0zM60 0H47q3 22-1 44h14z" fill="#efe6d8" />}
      {kind === 1 && <path d="M0 0h60v20H0z" fill="#dfe3df" />}
      {kind === 2 && <g fill="#3f6b57"><path d="M38 44c0-12-7-14-9-19 7 1 10 6 11 10 0-7 3-12 8-14 0 7-5 9-6 23z" /><path fill="#b5623f" d="M34 38h12l-2 6h-8z" /></g>}
      {kind === 3 && <path d="M0 0h30v44H0z" fill="#e6cfc0" />}
      <path d="M4 44 30 0h12L16 44z" fill="#fff" opacity=".35" />
      <path d="M29 0h2v44h-2zM0 0h60v2H0zM0 42h60v2H0zM0 0h2v44H0zM58 0h2v44h-2z" fill="#fff" />
    </svg>
  );
}

const ticker = (f: () => void) => { const t = setInterval(f, 60_000); return () => clearInterval(t); };
const minute = () => Math.floor(Date.now() / 60_000);

export function Block() {
  const at = useSyncExternalStore(ticker, minute, () => 0) * 60_000;
  const root = useRef<HTMLUListElement>(null);
  const status = useMemo(() => {
    if (!at) return new Map<string, { bucket: Bucket; text: string; id: string }>();
    const { cases } = fold(demoEvents(at).map((e, i) => ({ ...e, seq: i + 1, prev: "", hash: "" }) as Event));
    return new Map([...cases.values()].map((c) => {
      const p = position(c, at);
      return [c.home.ref, { bucket: p.bucket, id: c.id, text: p.bucket === "decide" ? "Decide" : p.next ? timeLeft(p.next, at).replace(" working ", " ").replace(" days left", " days").replace(" day left", " day") : "" }];
    }));
  }, [at]);

  const ready = at > 0;
  useEffect(() => {
    if (!ready || !root.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const a = animate(root.current.querySelectorAll("[data-live]"), { scaleY: [0, 1], transformOrigin: "50% 100%", delay: stagger(70, { start: 150 }), duration: 420, ease: "out(4)" });
    return () => { a.revert(); };
  }, [ready]);

  return (
    <div className="relative">
      {/* Roof */}
      <div aria-hidden className="mx-auto flex h-9 w-[94%] items-end gap-6 px-4 sm:gap-10 sm:px-8"><span className="h-full w-16 bg-[#b9c2bc]" /><span className="h-5 w-2 bg-edge" /><span className="ml-auto h-7 w-24 bg-[#b9c2bc]" /></div>
      <div className="border-t-[10px] border-[#9aa69f] bg-[#cdd4cf] p-2.5 sm:p-4">
        <ul ref={root} className="grid grid-cols-4 gap-x-2 gap-y-2.5 sm:grid-cols-6 sm:gap-x-3 sm:gap-y-3" aria-label="Fernley Court, a made-up block of 24 homes">
          {DEMO_HOMES.map((h, i) => {
            const s = status.get(h.ref), live = s && LIVE.includes(s.bucket);
            const panel = (
              <>
                <span className="block h-11 overflow-hidden sm:h-14"><Glass i={i} /></span>
                <span className="relative block h-9 bg-panel sm:h-10">
                  {live && <span data-live className={`absolute inset-0 ${PANEL[s.bucket]}`} />}
                  <span className={`tnum relative flex h-full items-center px-1.5 text-[0.8rem] leading-tight font-bold sm:px-2 ${live ? PANEL[s.bucket].split(" ")[1] : "text-white"}`}>
                    {live ? s.text : i + 1}
                  </span>
                </span>
              </>
            );
            return (
              <li key={h.ref} className="bg-[#eef1ee] shadow-[0_2px_0_#9aa69f]">
                {live ? (
                  <Link href={`/app?space=demo&case=${s.id}`} className="block transition-transform hover:-translate-y-1" aria-label={`${h.address}: ${BUCKETS[s.bucket].short}, ${s.text}. Open in the demo`}>{panel}</Link>
                ) : <div>{panel}<span className="sr-only">: nothing running</span></div>}
              </li>
            );
          })}
        </ul>
        <div aria-hidden className="mt-3 flex h-16 items-end justify-between bg-[#b9c2bc] px-4">
          <span className="mb-auto mt-2 bg-panel-deep px-2.5 py-1 font-sign text-[0.95rem] text-white">Fernley Court</span>
          <span className="flex h-13 w-20 gap-1 border-4 border-b-0 border-white bg-white"><span className="flex-1 bg-panel" /><span className="flex-1 bg-panel" /></span>
          <span className="hidden h-8 w-28 bg-[#9aa69f] sm:block" />
        </div>
      </div>
      <div aria-hidden className="h-3 bg-[#6f8f6d]" />
    </div>
  );
}
