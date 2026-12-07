import Link from "next/link";
import { Landing } from "@/components/Landing";
import { Price } from "@/components/Price";
import { Footer } from "@/components/Site";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/vendor/accordion";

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
      <main id="main">
        <Landing />

        <section id="price" className="mx-auto max-w-[1360px] scroll-mt-10 px-5 pt-24 pb-28 sm:px-10">
          <h2 className="mb-12 max-w-[16ch] text-[clamp(2.4rem,5vw,4.6rem)]">What it would cost you</h2>
          <Price />
          <p className="mt-12 max-w-[70ch] text-muted">You can&apos;t buy it yet. This is the price we plan to charge once accounts are ready; until then it&apos;s free to use in your browser. For comparison, Made Tech&apos;s hazard system is listed on the government&apos;s Digital Marketplace from £16,000 a year for up to 4,000 homes, with set-up charged by the day.</p>
        </section>

        <section className="paper dawn">
          <div className="mx-auto grid max-w-[1360px] gap-x-20 gap-y-12 px-5 py-24 sm:px-10 lg:grid-cols-[2fr_3fr]">
            <div>
              <h2 className="text-[clamp(2.4rem,5vw,4.6rem)]">Fair questions</h2>
              <h3 className="mt-10 text-2xl">Not built yet</h3>
              <ul className="mt-2">
                {["Accounts, so a team can share one board", "Email reminders before a deadline", "Photos and letters on a case", "Removing one person's details on request", "Phase 3 hazards, when there's a date"].map((t) => <li key={t} className="border-t border-line py-2.5">{t}</li>)}
              </ul>
            </div>
            <Accordion type="multiple" defaultValue={[QUESTIONS[0][0]]}>
              {QUESTIONS.map(([q, a]) => (
                <AccordionItem key={q} value={q}><AccordionTrigger>{q}</AccordionTrigger><AccordionContent>{a}{q.startsWith("Can it") && <> <Link className="link" href="/method">See the results</Link>.</>}</AccordionContent></AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
