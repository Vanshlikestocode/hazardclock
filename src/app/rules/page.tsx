import type { Metadata } from "next";
import { Footer, Header } from "@/components/Site";
import { CHECKED, HAZARDS, RULES, SOURCES } from "@/lib/rules";
import { LAST_KNOWN_DAY } from "@/lib/calendar";

export const metadata: Metadata = { title: "The rules" };

export default function Rules() {
  return (
    <>
      <Header />
      <main id="main" className="mx-auto max-w-[1200px] px-5 pt-10 pb-24 sm:px-8">
        <h1 className="max-w-[14ch] text-[clamp(2.8rem,7vw,6rem)]">The rules behind every date</h1>
        <p className="mt-4 max-w-[65ch] text-xl">Taken from the law itself, as it applies from 30 November 2026. Last checked {CHECKED}.</p>
        <h2 className="mt-20 text-4xl">Deadlines</h2>
        <div className="mt-4">
          {Object.entries(RULES).map(([id, r]) => (
            <article key={id} className="group grid gap-x-12 gap-y-3 border-t border-line py-7 transition-colors hover:bg-surface md:grid-cols-[4fr_5fr]">
              <div><p className="font-sign text-[clamp(1.7rem,3.2vw,2.7rem)] leading-[1.05] text-panel">{r.limit}</p><h3 className="mt-2 font-sans text-xl tracking-normal">{r.title}</h3></div>
              <div><blockquote className="text-lg text-muted transition-colors group-hover:text-fg">“{r.quote}”</blockquote><p className="mt-2"><a className="link" href={SOURCES.regs.url}>2025 Regulations</a>, {r.reg.replace("Reg", "regulation")}</p></div>
            </article>
          ))}
        </div>
        <h2 className="mt-20 text-4xl">How days are counted</h2>
        <ul className="mt-4 max-w-[70ch] list-disc space-y-2 pl-5">
          <li>A working day is any day except Saturdays, Sundays, Christmas Day, Good Friday and bank holidays in England and Wales (regulation 2).</li>
          <li>Day 1 is the day after. The deadline is midnight at the end of the last working day.</li>
          <li>The 24 hours is real time. It doesn&apos;t stop at night, at weekends or on bank holidays. When the clocks change, 24 real hours still pass. That last part is our reading; the Regulations don&apos;t mention it.</li>
          <li>Time runs from when you became aware, even if you decide the category later.</li>
          <li>Bank holidays are published up to {LAST_KNOWN_DAY.slice(0, 4)}. After that, Hazardclock won&apos;t guess.</li>
        </ul>
        <h2 className="mt-20 text-4xl">Which hazards count</h2>
        <p className="mt-3 max-w-[70ch]">An <strong>emergency</strong> is any hazard except overcrowding that a reasonable landlord would make safe within 24 hours. A <strong>significant</strong> hazard is one they would make safe within 15 working days, if it&apos;s one of these:</p>
        <table className="mt-4 w-full max-w-[700px] text-left">
          <thead><tr className="border-b border-edge"><th className="py-2 pr-4">Significant hazard</th><th className="py-2">Covered from</th></tr></thead>
          <tbody>{Object.values(HAZARDS).map((h) => <tr key={h.label} className="border-b border-line"><td className="py-2 pr-4">{h.label}</td><td className="py-2">{h.since === "2025-10-27" ? "27 October 2025" : h.since ? "30 November 2026" : "Not covered"}</td></tr>)}</tbody>
        </table>
        <p className="mt-4 max-w-[70ch]">It covers tenancies of social homes let by registered providers: not licences, leaseholds or shared ownership. If you knew about a problem before its start date, the clock starts when it&apos;s reported again or gets worse.</p>
        <h2 className="mt-20 text-4xl">Sources</h2>
        <ul className="mt-3 space-y-1">{Object.values(SOURCES).map((s) => <li key={s.url}><a className="link" href={s.url}>{s.name}</a></li>)}</ul>
      </main>
      <Footer />
    </>
  );
}
