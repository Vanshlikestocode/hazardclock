import Link from "next/link";
import { Block } from "@/components/Block";
import { Price } from "@/components/Price";
import { Footer, Header } from "@/components/Site";
import { TryIt } from "@/components/TryIt";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/vendor/accordion";
import SlideTextButton from "@/components/vendor/SlideTextButton";
import { SOURCES } from "@/lib/rules";

const STEPS = [
  ["Emergency", "24 hours", "Investigate it and make the home safe."],
  ["Significant hazard", "10 working days", "Investigate it."],
  ["Investigation done", "3 working days", "Give the tenant a written summary."],
  ["Hazard found", "5 working days", "Finish the safety work, and start on stopping it coming back."],
  ["Can't start yet", "12 weeks", "The latest that preventive work may begin."],
];
const QUESTIONS = [
  ["Where do tenants' details go?", "Nowhere. Everything you type stays in your browser, on your computer. There is no Hazardclock server holding it, and the site is set up so the browser refuses to send it anywhere else. That also means it's only on that one computer, so download a backup."],
  ["Can it get the category wrong?", "Yes. It's tuned to shout too often, and it still misses some. In our tests it failed to flag some emergencies, and the results are published. That's why a named person decides every case."],
  ["Why does the clock start before I confirm?", "Because the law says so. Time runs from when you became aware of the problem. If you confirm two days later, Hazardclock still counts from the day you knew."],
  ["Does it cover everything in Awaab's Law?", "It covers every fixed deadline in the Regulations as they stand from 30 November 2026, and reminds you of the duties with no fixed date. It doesn't cover Phase 3, which has no date yet, or private renting."],
  ["Will the history stand up?", "Entries can be added but not changed, and each one is sealed to the one before, so an edit or a gap in the middle shows up. Someone with full control of the computer could still rebuild it, or cut off the newest entries. An exported evidence pack records the seal on the day you export it."],
];

export default function Home() {
  return (
    <>
      <Header />
      <main id="main">
        <section className="mx-auto grid max-w-[1360px] items-end gap-x-12 gap-y-10 px-5 pt-6 sm:px-8 lg:grid-cols-[5fr_6fr]">
          <div className="lg:pb-16">
            <h1 className="text-[clamp(2.6rem,5.4vw,4.6rem)]">Which home&apos;s clock runs out next?</h1>
            <p className="mt-5 max-w-[48ch] text-xl">Awaab&apos;s Law gives social landlords hours or days to act on a dangerous home. Hazardclock counts them for you, shows the rule behind each date, and keeps the evidence.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <SlideTextButton href="/app?space=demo" text="Try the demo" hoverText="No sign-up" />
              <SlideTextButton href="/app?space=mine" text="Use it for your homes" variant="ghost" />
            </div>
            <p className="mt-4 text-muted">For landlords in England with up to about 1,000 homes.</p>
          </div>
          <Block />
        </section>

        <section className="mx-auto mt-20 max-w-[1360px] px-5 sm:px-8">
          <h2 className="mb-6 text-4xl">Try one report</h2>
          <TryIt />
        </section>

        <section className="mt-20 bg-panel-deep py-16 text-white">
          <div className="mx-auto max-w-[1360px] px-5 sm:px-8">
            <h2 className="max-w-[20ch] text-4xl">Five deadlines, and each one sets off the next</h2>
            <dl className="mt-8">
              {STEPS.map(([when, limit, what]) => (
                <div key={when} className="grid gap-x-8 border-t border-white/30 py-4 md:grid-cols-[1fr_1.2fr_2fr] md:items-baseline">
                  <dt className="text-lg">{when}</dt>
                  <dd className="font-sign text-3xl text-soon">{limit}</dd>
                  <dd className="text-lg">{what}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 max-w-[65ch]">Bank holidays, weekends, clock changes, tenants asking for a second visit, and when you owe someone another place to stay: all counted, from <a className="link" href={SOURCES.regs.url}>the Regulations</a> themselves. <Link className="link" href="/rules">Read every rule we use</Link>.</p>
          </div>
        </section>

        <section id="price" className="mx-auto mt-20 max-w-[1360px] px-5 sm:px-8">
          <h2 className="mb-8 text-4xl">Priced for a small landlord</h2>
          <Price />
          <p className="mt-8 max-w-[65ch] text-muted">You can&apos;t buy it yet. This is the price we plan to charge once accounts are ready; until then it&apos;s free to use in your browser. For comparison, Made Tech&apos;s hazard system is listed on the government&apos;s Digital Marketplace from £16,000 a year for up to 4,000 homes, with set-up charged by the day.</p>
        </section>

        <section className="mx-auto mt-20 grid max-w-[1360px] gap-x-12 gap-y-10 px-5 sm:px-8 lg:grid-cols-[3fr_2fr]">
          <div>
            <h2 className="mb-4 text-4xl">Fair questions</h2>
            <Accordion type="multiple">
              {QUESTIONS.map(([q, a]) => (
                <AccordionItem key={q} value={q}><AccordionTrigger>{q}</AccordionTrigger><AccordionContent>{a}{q.startsWith("Can it") && <> <Link className="link" href="/method">See the results</Link>.</>}</AccordionContent></AccordionItem>
              ))}
            </Accordion>
          </div>
          <div className="self-start border-2 border-fg p-6">
            <h2 className="text-2xl">Planned, not working yet</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>Accounts, so a team can share one board</li>
              <li>Email reminders before a deadline</li>
              <li>Photos and letters on a case</li>
              <li>Removing one person&apos;s details on request</li>
              <li>Phase 3 hazards, when there&apos;s a date</li>
            </ul>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
