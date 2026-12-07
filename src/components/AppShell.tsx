"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Board } from "./Board";
import { CaseView } from "./CaseView";
import { Evidence } from "./Evidence";
import { Records } from "./Records";
import { ReportForm } from "./ReportForm";
import { Logo } from "./Site";
import { useWorkspace } from "./useWorkspace";

const onBackup = (f: () => void) => { addEventListener("hazardclock-backup", f); return () => removeEventListener("hazardclock-backup", f); };

export function AppShell() {
  const q = useSearchParams();
  const space = q.get("space") === "mine" ? "mine" : "demo";
  const view = q.get("view"), caseId = q.get("case"), linked = q.get("linked") ?? undefined;
  const { view: ws, error } = useWorkspace(space);
  const backedUp = useSyncExternalStore(onBackup, () => localStorage.getItem("hazardclock-backed-up"), () => null);
  const screen = `${space}|${view}|${caseId}|${linked}`;
  const c = caseId && ws ? ws.cases.get(caseId) : undefined;

  // A new screen starts at the top, for eyes and for screen readers.
  useEffect(() => { scrollTo(0, 0); document.getElementById("main")?.focus({ preventScroll: true }); }, [screen]);
  useEffect(() => { document.title = `${space === "demo" ? "Demo" : "My homes"} | Hazardclock`; }, [space, screen]);

  const link = (href: string, text: string, current: boolean) => <Link href={href} aria-current={current ? "page" : undefined} className={`inline-flex min-h-11 items-center border-b-4 px-1 ${current ? "border-panel font-bold" : "border-transparent hover:border-line"}`}>{text}</Link>;
  return (
    <>
      <header className="no-print border-b-2 border-fg bg-surface">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-x-8 px-5 pt-2 sm:px-8">
          <Logo />
          <nav aria-label="Workspace" className="flex flex-wrap gap-x-5">
            {link(`/app?space=${space}`, "Board", !view && !caseId)}
            {link(`/app?space=${space}&view=new`, "Log a report", view === "new")}
            {link(`/app?space=${space}&view=records`, "Homes and files", view === "records")}
          </nav>
        </div>
      </header>
      <div className={`no-print ${space === "demo" ? "bg-soon" : "bg-sunk"}`}>
        <p className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-x-6 px-5 py-1 sm:px-8">
          {space === "demo" ? (
            <><strong>Demo: a made-up landlord. Change anything you like.</strong>
              <button className="link min-h-11" onClick={async () => { try { await ws?.resetDemo(); toast.success("Demo reset"); } catch { toast.error("The demo couldn't be reset."); } }}>Reset the demo</button>
              <Link className="link inline-flex min-h-11 items-center" href="/app?space=mine">Use it for your homes</Link></>
          ) : (
            <><span className="py-2"><strong>Your homes, in this browser only.</strong> {ws && ws.events.length > 0 && backedUp !== ws.events.at(-1)!.hash && "You have changes that aren't backed up."}</span>
              {ws && ws.events.length > 0 && backedUp !== ws.events.at(-1)!.hash && <Link className="link inline-flex min-h-11 items-center" href="/app?space=mine&view=records">Back up</Link>}
              <Link className="link inline-flex min-h-11 items-center" href="/app?space=demo">See the demo</Link></>
          )}
        </p>
      </div>
      <main id="main" tabIndex={-1} className="mx-auto max-w-[1360px] px-5 pb-20 outline-none sm:px-8">
        {ws?.broken && <p role="alert" className="mt-6 border-l-8 border-overdue bg-overdue-bg p-4"><strong>The history was altered.</strong> Entry {ws.broken} doesn&apos;t match its seal, so something was changed or removed outside Hazardclock.</p>}
        {error ? <div role="alert" className="mt-10"><h1 className="text-4xl">Your browser won&apos;t let Hazardclock save</h1><p className="mt-3 max-w-[60ch]">It keeps everything in this browser, and storage is blocked or full. Try leaving private browsing. ({error})</p></div>
          : !ws ? <p className="mt-10" role="status">Opening your cases…</p>
          : caseId && !c ? <div className="mt-10"><h1 className="text-4xl">That case isn&apos;t here</h1><p className="mt-3">Cases live in the browser they were made in.</p><Link className="btn mt-5" href={`/app?space=${space}`}>Go to the board</Link></div>
          : c && view === "evidence" ? <Evidence ws={ws} c={c} />
          : c ? <CaseView key={c.id} ws={ws} c={c} />
          : view === "new" ? <ReportForm key={linked} ws={ws} linkedTo={linked} />
          : view === "records" ? <Records key={space} ws={ws} />
          : <Board ws={ws} />}
        <p className="mt-16 border-t border-line pt-4 text-muted">An aid, not legal advice. You decide what each hazard is and what the law asks of you. <Link className="link" href="/rules">Check the rules</Link>.</p>
      </main>
    </>
  );
}
