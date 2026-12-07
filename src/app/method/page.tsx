import type { Metadata } from "next";
import Link from "next/link";
import { Footer, Header } from "@/components/Site";
import { SOURCES } from "@/lib/rules";
import results from "@/lib/triage-results.json";

export const metadata: Metadata = { title: "How it suggests a category" };
const { government: g, independent: t } = results.sets;

export default function Method() {
  const rows: [string, (s: typeof g.shipped) => string][] = [
    ["Emergencies it failed to call emergencies", (s) => `${s.emergenciesMissed} of ${s.emergencies}`],
    ["Emergency or significant reports it called neither", (s) => `${s.calledNeither} of ${s.urgent}`],
    ["Routine reports it flagged anyway", (s) => `${s.falseAlarms} of ${s.routine}`],
    ["Exactly right", (s) => `${s.correct} of ${s.emergencies + (s.urgent - s.emergencies) + s.routine}`],
  ];
  return (
    <>
      <Header />
      <main id="main" className="mx-auto max-w-[1200px] px-5 pt-10 pb-24 sm:px-8">
        <h1 className="max-w-[14ch] text-[clamp(2.8rem,7vw,6rem)]">How it suggests a category</h1>
        <p className="mt-4 max-w-[65ch] text-xl">It missed {g.shipped.emergenciesMissed} of {g.shipped.emergencies} emergencies in the government&apos;s own examples, and {t.shipped.emergenciesMissed} of {t.shipped.emergencies} in a harder set written to fool it. So treat it as a second pair of eyes.</p>
        <h2 className="mt-20 text-4xl">Test results</h2>
        <div className="mt-6 grid gap-10 md:grid-cols-2">
          {([["The government's own examples", g.shipped], ["Written to fool it", t.shipped]] as const).map(([name, s]) => (
            <figure key={name}>
              <div aria-hidden className="flex flex-wrap gap-1.5">{Array.from({ length: s.emergencies }, (_, i) => <span key={i} style={{ animationDelay: `${i * 22}ms` }} className={`drop h-9 w-7 rounded-[2px] ${i < s.emergencies - s.emergenciesMissed ? "bg-panel shadow-[0_0_14px_#ffb98a55]" : "border-2 border-overdue"}`} />)}</div>
              <figcaption className="mt-3 text-lg"><strong>{name}:</strong> each window is an emergency. It caught the {s.emergencies - s.emergenciesMissed} lit ones and missed {s.emergenciesMissed}.</figcaption>
            </figure>
          ))}
        </div>
        <div className="mt-10 overflow-x-auto" tabIndex={0} role="region" aria-label="Test results">
          <table className="w-full min-w-[34rem] text-left">
            <thead><tr className="border-b border-edge align-bottom"><th className="py-2 pr-4">On text it had never seen</th><th className="py-2 pr-4">Government examples ({g.n})</th><th className="py-2">Written to fool it ({t.n})</th></tr></thead>
            <tbody>{rows.map(([l, f]) => <tr key={l} className="tnum border-b border-line"><th className="py-3 pr-4 font-normal">{l}</th><td className="py-3 pr-4 font-bold">{f(g.shipped)}</td><td className="py-3 font-bold">{f(t.shipped)}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="mt-4 max-w-[70ch] text-muted">It raises too many false alarms on purpose: checking a dripping tap costs minutes, and missing a gas leak can cost a life.</p>
        <h2 className="mt-20 text-4xl">How it works</h2>
        <ol className="mt-4 max-w-[70ch] list-decimal space-y-2 pl-5">
          <li>A small statistical model reads the words and scores the three categories.</li>
          <li>Safety rules look for danger (gas, exposed wiring, no heating, sewage, a door that won&apos;t lock) and for people at risk (babies, pregnancy, older people, breathing problems, disability).</li>
          <li>The more urgent of the two answers is shown. The rules can raise the model&apos;s answer and never lower it.</li>
          <li>A person reads it, decides, and puts their name to it. The suggestion can&apos;t start, lower or close anything.</li>
        </ol>
        <p className="mt-3 max-w-[70ch]">It runs inside your browser, so the report isn&apos;t sent anywhere.</p>
        <h2 className="mt-20 text-4xl">What we can&apos;t claim</h2>
        <ul className="mt-4 max-w-[70ch] list-disc space-y-2 pl-5">
          <li>It has never been tested on real tenants&apos; reports. We know of no public set.</li>
          <li>It learned from {results.trainedOn} made-up reports written by an AI from the government&apos;s criteria. The {t.n} harder reports were also AI-written, separately, and no housing professional has checked their labels.</li>
          <li>The {g.n} government examples come from the <a className="link" href={SOURCES.triage.url}>MHCLG hazards guidance</a>. That&apos;s a small set, so one case moves the score a lot. We had read five of them, on damp, before writing the safety rules.</li>
          <li>We scored both sets twice. A code review found that a phrase like &ldquo;no smoke alarm&rdquo; could hide a danger, so we fixed the rules and scored again. One answer changed.</li>
          <li>It reads English only, and knows nothing about the household beyond what you type.</li>
        </ul>
        <p className="mt-8"><Link className="link" href="/app?space=demo&view=new">Try it in the demo</Link></p>
      </main>
      <Footer />
    </>
  );
}
