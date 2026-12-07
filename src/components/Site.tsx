import Link from "next/link";
import { CHECKED } from "@/lib/rules";

export function Logo() {
  return (
    <Link href="/" className="flex min-h-11 items-center gap-2.5 font-sign text-xl">
      <svg viewBox="0 0 20 20" className="size-6" aria-hidden><path d="M0 0h9v9H0zM11 0h9v9h-9zM0 11h9v9H0z" fill="var(--color-panel)" /><path d="M11 11h9v9h-9z" fill="var(--color-soon)" /></svg>
      Hazardclock
    </Link>
  );
}

export function Header() {
  return (
    <header className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-x-8 gap-y-1 px-5 py-3 sm:px-8">
      <Logo />
      <nav aria-label="Main" className="flex flex-wrap gap-x-6 text-[1rem]">
        {[["/rules", "The rules"], ["/method", "How it suggests"], ["/#price", "Price"], ["/app?space=demo", "Open the demo"]].map(([h, t]) => (
          <Link key={h} href={h} className={`min-h-11 items-center hover:underline ${t === "Open the demo" ? "hidden sm:inline-flex" : "inline-flex"}`}>{t}</Link>
        ))}
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="no-print border-t border-line">
      <div className="mx-auto grid max-w-[1360px] gap-6 px-5 py-8 sm:px-8 md:grid-cols-[2fr_1fr]">
        <p className="max-w-[70ch] text-muted">
          Hazardclock helps you keep track. It isn&apos;t legal advice, and it can be wrong. You decide what each hazard is and what
          the law asks of you. Rules checked against legislation.gov.uk on {CHECKED}. Contains public sector information licensed
          under the <a className="link" href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">Open Government Licence v3.0</a>. Not connected with the government.
        </p>
        <p className="text-muted">If someone smells gas, they should call the National Gas Emergency Service on <a className="link whitespace-nowrap" href="tel:0800111999">0800 111 999</a>. If life is at risk, 999.</p>
      </div>
    </footer>
  );
}
