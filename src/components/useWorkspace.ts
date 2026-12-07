"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { HOUR } from "@/lib/calendar";
import { demoEvents } from "@/lib/demo";
import { chain, firstBroken, fold, type Draft, type Event } from "@/lib/events";
import * as store from "@/lib/store";

export type WorkspaceView = {
  space: store.Space; events: Event[]; now: number; broken: number | null;
  homes: ReturnType<typeof fold>["homes"]; cases: ReturnType<typeof fold>["cases"]; voided: ReturnType<typeof fold>["voided"];
  add: (drafts: Draft[]) => Promise<Event[]>; replace: (events: Event[]) => Promise<void>; resetDemo: () => Promise<void>;
};

async function seedDemo() {
  const now = Date.now();
  toast.dismiss(); // an Undo left on screen would strike out the wrong entry
  await store.replace("demo", await chain(undefined, demoEvents(now), now));
}

export function useWorkspace(space: store.Space): { view: WorkspaceView | null; error: string | null } {
  const [loaded, setLoaded] = useState<{ space: store.Space; events: Event[]; broken: number | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    let live = true;
    const refresh = async () => {
      try {
        let events = await store.load(space);
        // A day-old demo would show everything overdue, so it starts afresh.
        if (space === "demo" && (!events.length || Date.now() - Math.max(...events.map((e) => e.at)) > 24 * HOUR)) { await seedDemo(); events = await store.load(space); }
        const broken = await firstBroken(events);
        if (live) { setNow(Date.now()); setLoaded({ space, events, broken }); setError(null); }
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : String(e));
      }
    };
    void refresh();
    const stop = store.onChange(space, refresh);
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    const wake = () => setNow(Date.now());
    document.addEventListener("visibilitychange", wake);
    return () => { live = false; stop(); clearInterval(tick); document.removeEventListener("visibilitychange", wake); };
  }, [space]);

  const add = useCallback(async (drafts: Draft[]) => {
    const added = await store.append(space, drafts);
    if (space === "mine") void navigator.storage?.persist?.();
    return added;
  }, [space]);
  const replace = useCallback((events: Event[]) => { toast.dismiss(); return store.replace(space, events); }, [space]);

  const view = useMemo(
    () => (loaded && loaded.space === space ? { ...loaded, ...fold(loaded.events), now, add, replace, resetDemo: seedDemo } : null),
    [loaded, space, now, add, replace],
  );
  return { view, error };
}

export const getName = () => localStorage.getItem("hazardclock-name") ?? "";
export const setName = (n: string) => localStorage.setItem("hazardclock-name", n);

export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
