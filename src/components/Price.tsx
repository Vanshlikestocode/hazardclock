"use client";
import { useState } from "react";
import CountUp from "./vendor/CountUp";

const PER = 10, MAX = 1500;
/** Drag to light a window for every ten homes; the price follows. */
export function Price() {
  const [homes, setHomes] = useState(800);
  const price = Math.max(600, homes), lit = Math.round(homes / PER);
  return (
    <div className="grid items-center gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <div>
        <p className="tnum text-[clamp(4rem,9vw,8rem)] leading-none font-bold tracking-tight text-panel" aria-hidden>£<CountUp to={price} from={600} separator="," duration={0.5} /></p>
        <p className="sr-only" aria-live="polite">{`£${price.toLocaleString("en-GB")} a year`}</p>
        <p aria-hidden className="mt-2 text-2xl">a year, for <span className="tnum font-bold">{homes.toLocaleString("en-GB")}</span> homes</p>
        <p className="mt-4 max-w-[46ch] text-muted">£1 a home a year, with a £600 minimum. Prices exclude VAT.</p>
      </div>
      <div className="relative">
        <div aria-hidden className="grid grid-cols-[repeat(25,minmax(0,1fr))] gap-[3px] sm:gap-1.5">
          {Array.from({ length: MAX / PER }, (_, i) => { const at = Math.floor(i / 6) , on = i < lit; return <span key={i} style={{ order: (5 - (i % 6)) * 25 + at }} className={`aspect-[4/5] rounded-[2px] transition-[background-color,box-shadow] duration-300 ${on ? "bg-panel shadow-[0_0_14px_#ffb98a66]" : "bg-sunk"}`} />; })}
        </div>
        <div className="mt-4">
          <label htmlFor="homes">How many homes do you let?</label>
          <input id="homes" type="range" min={20} max={MAX} step={10} value={homes} onChange={(e) => setHomes(+e.target.value)} className="mt-1 h-11 w-full accent-panel" />
        </div>
      </div>
    </div>
  );
}
