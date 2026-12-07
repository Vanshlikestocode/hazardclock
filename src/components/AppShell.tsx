"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Board } from "./Board";
import { CaseView } from "./CaseView";
import { Estate } from "./Estate";
import { Evidence } from "./Evidence";
import { Records } from "./Records";
import { ReportForm } from "./ReportForm";
import { Logo } from "./Site";
import { useWorkspace } from "./useWorkspace";

const onStored = (f: () => void) => { addEventListener("hazardclock-stored", f); return () => removeEventListener("hazardclock-stored", f); };
const useStored = (key: string) => useSyncExternalStore(onStored, () => localStorage.getItem(key), () => null);

export function AppShell() {
  const q = useSearchParams(), router = useRouter();
  const space = q.get("space") === "mine" ? "mine" : "demo";
  const view = q.get("view"), caseId = q.get("case"), linked = q.get("linked") ?? undefined;
  const { view: ws, error } = useWorkspace(space);
  const backedUp = useStored("hazardclock-backed-up"), hidden = useStored("hazardclock-block") === "hidden";
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  const screen = `${space}|${view}|${caseId}|${linked}`;
  const c = caseId && ws ? ws.cases.get(caseId) : undefined;
  const onBoard = !view && !caseId;

  // Looking ahead, and a home picked for a report, last only as long as their screen. Neither goes in the address bar:
  // a home's reference may be personal, and addresses reach the web host.
  const [offset, setOffset] = useState(0), [hoverRef, setHover] = useState<string | null>(null);
  const [chosen, setHome] = useState(""), [pressed, setPressed] = useState(""), [shown, setShown] = useState(screen);
  if (shown !== screen) { setShown(screen); setOffset(0); setHover(null); setHome(pressed); setPressed(""); }
  const home = linked ? (ws?.cases.get(linked)?.home.ref ?? "") : chosen;

  const damp = c && space === "demo" && (c.decisions.at(-1)?.data.hazard ?? c.suggestion.hazard) === "damp";
  const mould = !damp ? (space === "demo" && !c ? 0.6 : 0) : c.acts.some((a) => a.data.kind === "safety-done") ? 0.12 : 0.85;
  const scene = !!ws && !error && !failed && !hidden && (onBoard || (!!c && view !== "evidence") || view === "new") && (!caseId || !!c);

  // A new screen starts at the top, for eyes and for screen readers.
  useEffect(() => { scrollTo(0, 0); document.getElementById("main")?.focus({ preventScroll: true }); }, [screen]);
  useEffect(() => { document.title = `${space === "demo" ? "Demo" : "My homes"} | Hazardclock`; }, [space, screen]);

  const link = (href: string, text: string, current: boolean) => <Link href={href} aria-current={current ? "page" : undefined} className={`inline-flex min-h-11 items-center border-b-2 px-1 transition-colors ${current ? "border-panel" : "border-transparent hover:border-edge"}`}>{text}</Link>;
  const small = "link inline-flex min-h-11 items-center";
  const unsaved = ws && ws.events.length > 0 && backedUp !== ws.events.at(-1)!.hash;
  return (
    <>
      <header className="no-print z-40 border-b border-line bg-bg lg:sticky lg:top-0">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 px-5 py-2 lg:h-[4.25rem] lg:flex-nowrap lg:py-0">
          <Logo />
          <nav aria-label="Workspace" className="flex flex-wrap items-center gap-x-5 max-sm:order-3">
            {link(`/app?space=${space}`, "Board", onBoard)}
            {link(`/app?space=${space}&view=records`, "Homes and files", view === "records")}
          </nav>
          <p className="flex flex-wrap items-center gap-x-5 text-[0.95rem] max-lg:order-4 max-lg:basis-full lg:ml-auto">
            {space === "demo" ? (
              <><span className="text-muted max-sm:sr-only">A made-up landlord. Change anything.</span>
                <button className={small} onClick={async () => { try { await ws?.resetDemo(); toast.success("Demo reset"); } catch { toast.error("The demo couldn't be reset."); } }}>Reset the demo</button>
                <Link className={small} href="/app?space=mine">Use it for your homes</Link></>
            ) : (
              <><span className="text-muted">Your homes, in this browser only. {unsaved && <span className="text-soon">You have changes that aren&apos;t backed up.</span>}</span>
                {unsaved && <Link className={small} href="/app?space=mine&view=records">Back up</Link>}
                <Link className={small} href="/app?space=demo">See the demo</Link></>
            )}
          </p>
          <Link className="btn max-lg:ml-auto" aria-current={view === "new" ? "page" : undefined} href={`/app?space=${space}&view=new`}>Log a report</Link>
        </div>
      </header>
      <div className={scene ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,40rem)]" : ""}>
        {scene && (
          <div className={`no-print relative lg:sticky lg:top-[4.25rem] lg:h-[calc(100svh-4.25rem)] ${c ? "h-[34svh]" : "h-[40svh]"}`}>
            <Estate ws={ws} open={c?.home.ref ?? null} hovered={view === "new" ? home || hoverRef : hoverRef} setHover={setHover} offset={offset} mould={mould} onFail={fail}
              onPick={(p) => { if (view === "new") { if (!linked) setHome(p.home.ref); } else if (p.caseId && p.bucket !== "closed") router.push(`/app?space=${space}&case=${encodeURIComponent(p.caseId)}`); else { setPressed(p.home.ref); router.push(`/app?space=${space}&view=new`); } }} />
            <button className="link absolute bottom-2 left-5 min-h-11 text-[0.95rem] shadowed" onClick={() => { localStorage.setItem("hazardclock-block", "hidden"); dispatchEvent(new Event("hazardclock-stored")); }}>Hide the building</button>
          </div>
        )}
        <main id="main" tabIndex={-1} className={`min-w-0 px-5 pb-16 outline-none sm:px-8 ${scene ? "" : "mx-auto max-w-[62rem]"}`}>
          {ws?.broken && <p role="alert" className="mt-6 border-l-8 border-red bg-overdue-bg p-4"><strong>The history was altered.</strong> Entry {ws.broken} doesn&apos;t match its seal, so something was changed or removed outside Hazardclock.</p>}
          {error ? <div role="alert" className="mt-10"><h1 className="text-4xl">Your browser won&apos;t let Hazardclock save</h1><p className="mt-3 max-w-[60ch]">It keeps everything in this browser, and storage is blocked or full. Try leaving private browsing. ({error})</p></div>
            : !ws ? <p className="mt-10" role="status">Opening your cases…</p>
            : caseId && !c ? <div className="mt-10"><h1 className="text-4xl">That case isn&apos;t here</h1><p className="mt-3">Cases live in the browser they were made in.</p><Link className="btn mt-5" href={`/app?space=${space}`}>Go to the board</Link></div>
            : c && view === "evidence" ? <Evidence ws={ws} c={c} />
            : c ? <CaseView key={c.id} ws={ws} c={c} />
            : view === "new" ? <ReportForm key={linked} ws={ws} linkedTo={linked} home={home} setHome={setHome} windows={scene} />
            : view === "records" ? <Records key={space} ws={ws} />
            : <Board ws={ws} offset={offset} setOffset={setOffset} hover={hoverRef} setHover={setHover} />}
          <p className="no-print mt-14 border-t border-line pt-4 text-[0.95rem] text-muted">An aid, not legal advice. You decide what each hazard is and what the law asks of you. <Link className="link" href="/rules">Check the rules</Link>.{hidden && !failed && <> <button className="link min-h-11" onClick={() => { localStorage.removeItem("hazardclock-block"); dispatchEvent(new Event("hazardclock-stored")); }}>Show the building</button></>}</p>
        </main>
      </div>
    </>
  );
}
