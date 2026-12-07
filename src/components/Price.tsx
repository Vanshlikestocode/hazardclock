"use client";
import { useState } from "react";
import CountUp from "./vendor/CountUp";

export function Price() {
  const [homes, setHomes] = useState(300);
  const price = Math.max(600, homes);
  return (
    <div className="grid items-end gap-8 md:grid-cols-2">
      <div>
        <label htmlFor="homes" className="font-bold">How many homes do you let? <span className="tnum font-sign text-2xl">{homes.toLocaleString("en-GB")}</span></label>
        <input id="homes" type="range" min={20} max={1500} step={10} value={homes} onChange={(e) => setHomes(+e.target.value)} className="mt-3 h-11 w-full accent-panel" />
        <p className="text-muted">£1 a home a year, with a £600 minimum. Prices exclude VAT.</p>
      </div>
      <div>
        <p className="tnum font-sign text-6xl sm:text-7xl" aria-hidden>£<CountUp to={price} from={600} separator="," duration={0.5} /></p>
        <p className="sr-only" aria-live="polite">{`£${price.toLocaleString("en-GB")} a year`}</p>
        <p aria-hidden className="text-xl">a year</p>
      </div>
    </div>
  );
}
