"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { addDays, offIfKnown as dayOff, HOUR, london, showDay, showFull, showTime } from "@/lib/calendar";
import { DEMO_HOMES, demoEvents } from "@/lib/demo";
import { position, preview, type Bucket } from "@/lib/duties";
import { chain, fold, type Case, type Draft, type Event, type Level } from "@/lib/events";
import { RULES } from "@/lib/rules";
import { BUCKETS, dueText, LEVEL_NAMES, timeLeft } from "@/lib/show";
import { CALL, DONE, SAFE, STORY_TEXT, storyDrafts, storyTime } from "@/lib/story";
import { suggest } from "@/lib/triage";
import { describe } from "./CaseView";
import { Lanes } from "./Lanes";
import { Logo } from "./Site";
import { useCourt, useStill } from "./useCourt";
import SlideTextButton from "./vendor/SlideTextButton";

const DAYS = 21, DUSK = 16.35;
// The demo's dates are set once, as the page loads, so its clocks really run down.
let LOADED = Math.floor(Date.now() / 60_000) * 60_000;
const fresh = (f: () => void) => { if (Date.now() - LOADED > HOUR) { LOADED = Math.floor(Date.now() / 60_000) * 60_000; f(); } return () => {}; };
const useNow = () => useSyncExternalStore(fresh, () => LOADED, () => 0);
const raw = (drafts: Draft[]) => drafts.map((e, i) => ({ ...e, seq: i + 1, prev: "", hash: "" }) as Event);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const TONE: Partial<Record<Bucket, string>> = { decide: "bg-white text-ink", overdue: "bg-red text-white", soon: "bg-soon text-ink", ontime: "bg-[#9fe8cd] text-ink" };
const LIVE: Bucket[] = ["decide", "overdue", "soon", "ontime"];

function wording(c: Case, sim: number) {
  const p = position(c, sim);
  return { p, text: p.bucket === "decide" ? "Decide" : p.next ? timeLeft(p.next, sim) : BUCKETS[p.bucket].short };
}

export function Landing() {
  const now = useNow(), still = useStill();
  const [offset, setOffset] = useState(0); // hours ahead of now
  const [flat, setFlat] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [made, setMade] = useState<{ flat: number; level: Level; at: number }[]>([]);
  const [story, setStory] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null), wrap = useRef<HTMLDivElement>(null), pinBox = useRef<HTMLDivElement>(null), hero = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null), opener = useRef<HTMLElement | null>(null);

  const start = useRef(0);
  const cases = useMemo(() => {
    if (!now) return new Map<number, Case>();
    const drafts: Draft[] = demoEvents(now);
    const first = fold(raw(drafts)).cases;
    for (const m of made) { const c = [...first.values()].find((x) => x.home.ref === DEMO_HOMES[m.flat].ref); if (c) drafts.push({ type: "decide", caseId: c.id, by: "You", at: m.at, data: { level: m.level, hazard: c.suggestion.hazard, startedAt: c.awareAt, reason: "Decided on the home page" } } as Draft); }
    return new Map([...fold(raw(drafts)).cases.values()].map((c) => [DEMO_HOMES.findIndex((h) => h.ref === c.home.ref), c]));
  }, [now, made]);
  const sim = now + offset * HOUR;
  const status = useMemo(() => Array.from({ length: 24 }, (_, i) => { const c = cases.get(i); return c ? position(c, sim).bucket : null; }), [cases, sim]);
  const today = now ? london(sim).day : null, off = today ? dayOff(today) : null;
  const count = (b: Bucket) => status.filter((s) => s === b).length;

  // --- Scene ---
  const { court, live } = useCourt(canvas, { still, onFrame: (pins, inside) => {
    hero.current?.style.setProperty("--in", String(inside));
    for (const p of pins) { const n = pinBox.current?.querySelector<HTMLElement>(`[data-pin="${p.flat}"]`); if (n) { n.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; n.style.opacity = String(p.show); n.style.visibility = "visible"; } }
  } });

  // --- Scroll ---
  useEffect(() => {
    const read = () => { const r = wrap.current!.getBoundingClientRect(); setStory(clamp(-r.top / (r.height - innerHeight))); };
    read(); addEventListener("scroll", read, { passive: true }); addEventListener("resize", read);
    return () => { removeEventListener("scroll", read); removeEventListener("resize", read); };
  }, []);
  const telling = story > 0.06;
  const q = clamp((story - 0.54) / 0.18), told = storyTime(q);
  const waited = clamp((story - 0.31) / 0.1) * 12 * 60_000; // the minutes nobody has read it yet
  const upTo = story < 0.52 ? CALL : Math.max(told, CALL + 12 * 60_000);
  const storyCase = fold(raw(storyDrafts().filter((e) => e.at <= upTo))).cases.get("S15")!;
  const storyPos = position(storyCase, Math.max(told, CALL));

  useEffect(() => {
    if (!court.current) return;
    const l = london(told), hourTold = (told - CALL) / HOUR + 18.67;
    const board = story > 0.94;
    court.current.set(telling
      ? { status: board ? status : Array.from({ length: 24 }, (_, i) => (i === 14 && story < 0.72 ? storyPos.bucket : null)), hour: story < 0.54 ? DUSK + clamp(story / 0.2) * 2.4 : story < 0.73 ? hourTold : hourTold + clamp((story - 0.73) / 0.06) * 16.2 - clamp((story - 0.83) / 0.08) * 0.7, story, flat: null, hover, mould: story < 0.54 ? 0.3 + 0.7 * clamp((story - 0.3) / 0.14) : told >= DONE ? 0 : told >= SAFE ? 0.4 : 1, rain: 1 - clamp((q - 0.2) / 0.3), held: !!dayOff(l.day) && q > 0 && q < 1, dark: clamp((story - 0.28) / 0.04) * (1 - clamp((story - 0.5) / 0.03)), warm: clamp((story - 0.83) / 0.1), dim: clamp((story - 0.06) / 0.06) * (1 - clamp((story - 0.93) / 0.03)) }
      : { status, hour: DUSK + offset, story, flat, hover, mould: 0.62 + 0.38 * clamp(offset / (24 * 14)), rain: 1, held: !!off && offset > 0, dim: 0, dark: 0, warm: 0 });
  }, [telling, story, status, offset, flat, hover, off, q, told, storyPos.bucket, live, court]);
  useEffect(() => { if (telling && flat !== null) setFlat(null); }, [telling, flat]); // eslint-disable-line react-hooks/set-state-in-effect

  const enter = useCallback((i: number) => { opener.current = document.activeElement as HTMLElement; scrollTo({ top: 0, behavior: still ? "auto" : "smooth" }); start.current = Date.now(); setFlat(i); }, [still]);
  const leave = useCallback(() => { setFlat(null); const back = opener.current; requestAnimationFrame(() => back?.focus?.({ preventScroll: true })); }, []);
  useEffect(() => {
    if (flat === null) return;
    panel.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => e.key === "Escape" && leave();
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  }, [flat, leave]);

  useEffect(() => {
    const move = (e: PointerEvent) => court.current?.pointer((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, e.pointerType === "mouse");
    addEventListener("pointermove", move, { passive: true }); return () => removeEventListener("pointermove", move);
  }, [court]);

  const down = useRef<[number, number] | null>(null), slide = useRef<number | null>(null);
  const strip = today ? Array.from({ length: DAYS }, (_, i) => { const d = addDays(london(now).day, i); return { d, off: dayOff(d) }; }) : [];
  const line = !now ? "" : [count("overdue") && `${count("overdue")} overdue`, count("soon") && `${count("soon")} due soon`, count("decide") && `${count("decide")} undecided`].filter(Boolean).join(", ");
  const soonest = [...cases].flatMap(([i, c]) => { const due = position(c, sim).next?.due; return due && due > sim ? [{ i, due }] : []; }).sort((a, b) => a.due - b.due)[0];
  const order = [...cases].filter(([i]) => LIVE.includes(status[i]!)).sort((a, b) => LIVE.indexOf(status[a[0]]!) - LIVE.indexOf(status[b[0]]!));

  return (
    <div ref={wrap} className="court relative bg-night">
      <div className="sticky top-0 h-svh overflow-hidden">
        <picture><source media="(max-aspect-ratio: 17/20)" srcSet="/court-tall.webp" /><img src="/court.webp" alt="" className="absolute inset-0 size-full object-cover" /></picture>
        <canvas ref={canvas} aria-hidden className={`absolute inset-0 size-full touch-pan-y transition-opacity duration-1000 ${live === "on" ? "opacity-100" : "opacity-0"} ${hover !== null && flat === null ? "cursor-pointer" : ""}`}
          onPointerMove={(e) => { if (e.pointerType !== "mouse" && slide.current !== null) { court.current?.pan((e.clientX - slide.current) / innerWidth); slide.current = e.clientX; } if (!telling && flat === null && e.pointerType === "mouse") setHover(court.current?.pick(e.clientX, e.clientY) ?? null); }}
          onPointerLeave={() => setHover(null)} onPointerDown={(e) => { down.current = [e.clientX, e.clientY]; slide.current = innerWidth < innerHeight ? e.clientX : null; }}
          onClick={(e) => { const d = down.current; if (telling || flat !== null || (d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 8)) return; const i = court.current?.pick(e.clientX, e.clientY); if (i !== null && i !== undefined) enter(i); }} />
        <div aria-hidden className="court-shade pointer-events-none absolute inset-0" style={{ opacity: telling ? 0 : flat === null ? 1 : 0.25 }} />

        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-linear-to-b from-night/80 to-transparent" />
        <header className="absolute inset-x-0 top-0 z-40 mx-auto flex max-w-[1480px] items-center justify-between gap-6 px-5 py-3 sm:px-10">
          <Logo />
          <nav aria-label="Main" className="flex items-center gap-x-6">{[["/rules", "The rules"], ["/#price", "Price"]].map(([h, t]) => <Link key={h} href={h} className="hidden min-h-11 items-center hover:underline sm:inline-flex">{t}</Link>)}<SlideTextButton href="/app?space=demo" text="Open the demo" hoverText="No sign-up" /></nav>
        </header>

        {/* Hero */}
        <div ref={hero} className={`transition-opacity duration-500 ${telling ? "pointer-events-none opacity-0" : ""}`} inert={telling}>
          <div className={`pointer-events-none absolute top-[4.8rem] left-0 z-10 w-full max-w-[64rem] px-5 transition-all duration-500 sm:top-[12svh] sm:px-10 ${flat !== null ? "-translate-x-6" : ""}`} style={{ opacity: flat !== null && live === "off" ? 0 : "calc(1 - var(--in, 0) * 5)" }} inert={flat !== null}>
            <h1 className="text-[clamp(2.05rem,5.7vw,5.9rem)] leading-[0.98]">Behind these windows, clocks are running.</h1>
            <p className="mt-3 max-w-[40ch] text-[1.05rem] sm:mt-4 sm:text-xl">Awaab&apos;s Law gives social landlords hours or days to make a dangerous home safe.</p>
          </div>

          <div ref={pinBox} className="pointer-events-none absolute inset-0 overflow-hidden" inert={flat !== null}>
            {[...Array(24).keys()].map((i) => { const c = cases.get(i), s = status[i], on = c && s && LIVE.includes(s); if (!on && hover !== i) return null; return (
              <span key={i} data-pin={i} className="absolute top-0 left-0" style={{ visibility: "hidden" }}>{on
                ? <button onClick={() => enter(i)} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} aria-label={`${i + 1} · ${wording(c, sim).text.replace(" working ", " ").replace(" left", "")}. Flat ${i + 1}`} className="pointer-events-auto absolute -translate-x-1/2 -translate-y-full p-1.5"><span className={`tnum block rounded-sm px-1.5 py-0.5 text-[0.72rem] leading-tight font-bold whitespace-nowrap shadow-[0_2px_10px_#0008] transition-transform sm:text-[0.82rem] ${TONE[s]} ${hover === i ? "scale-125" : ""}`}><span className="max-sm:hidden">{i + 1} · </span>{wording(c, sim).text.replace(" working ", " ").replace(" left", "")}</span></button>
                : <span className="absolute -translate-x-1/2 -translate-y-full rounded-sm bg-white px-1.5 py-0.5 text-[0.82rem] leading-tight font-bold whitespace-nowrap text-ink">Flat {i + 1} · nothing reported</span>}</span>
            ); })}
          </div>

          {/* Time */}
          <div className={`absolute inset-x-0 bottom-0 z-20 px-4 pb-4 transition-all duration-500 sm:px-10 sm:pb-7 ${flat !== null ? "pointer-events-none translate-y-8" : ""}`} style={{ opacity: flat !== null && live === "off" ? 0 : "calc(1 - var(--in, 0) * 5)" }} inert={flat !== null}>
            <div className="mx-auto max-w-[1400px]">
              <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-1">
                <p className="text-[1.25rem] leading-tight font-bold sm:text-[1.7rem]">
                  {today && <>{offset < 1 ? "Today" : `If nobody acts by ${showDay(today)}`}: <span className={count("overdue") ? "text-[#ff9d8f]" : ""}>{line}</span></>}
                </p>
                <p className="min-h-6 text-[1rem]">{off && offset ? <><strong>{off === "Saturday" || off === "Sunday" ? off : `${off}, a holiday`}.</strong> Working-day clocks stop. The 24-hour ones don&apos;t.</> : soonest ? <>Flat {soonest.i + 1} runs out in <Tick key={sim} from={sim} due={soonest.due} run={!offset && !still} /></> : "Choose a window to step inside."}</p>
              </div>
              <div className="time mt-3">
                <div aria-hidden className="flex gap-[3px]">{strip.map(({ d, off: o }, i) => { const past = i < Math.floor(offset / 24), here = d === today; return <span key={d} className={`relative flex h-9 flex-1 flex-col items-center justify-center rounded-[3px] leading-none sm:h-[3.4rem] ${o ? "hatch-night text-white/75" : past ? "bg-white/75 text-ink" : "bg-[#14251f]/85 text-white"} ${here ? "outline-2 outline-white" : ""}`}><span className="hidden text-[0.75rem] sm:block">{showDay(d).slice(0, 2)}</span><span className="tnum mt-1 text-[0.8rem] font-bold max-sm:hidden sm:text-[1.05rem]">{+d.slice(8)}</span></span>; })}</div>
                <input type="range" min={0} max={(DAYS - 1) * 24} step={1} value={offset} onChange={(e) => setOffset(+e.target.value)} onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); setOffset((o) => clamp(o + (e.key === "ArrowRight" ? 24 : -24), 0, (DAYS - 1) * 24)); } }} aria-label="Move time forward" aria-valuetext={today ? `${showDay(today)}. ${line}` : undefined} />
              </div>
              <ul className={`mt-2 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] ${live === "off" ? "" : "sm:hidden"}`} aria-label="Homes with a clock running">
                {order.map(([i, c]) => { const s = status[i]!; return <li key={i}><button onClick={() => enter(i)} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} className={`tnum inline-flex min-h-11 items-center gap-2 rounded-sm px-3 text-[0.95rem] font-bold whitespace-nowrap ${TONE[s]}`}>Flat {i + 1}<span className="font-normal">{wording(c, sim).text}</span></button></li>; })}
              </ul>
            </div>
          </div>
          {flat !== null && <Visit ref={panel} flat={flat} c={cases.get(flat) ?? null} sim={sim} mine={made.some((m) => m.flat === flat)} decide={(level) => { setMade((m) => [...m, { flat, level, at: sim }]); panel.current?.focus({ preventScroll: true }); }} leave={leave} />}
        </div>

        {/* One report, start to finish */}
        <section aria-label="One report, start to finish" className="pointer-events-none absolute inset-0">
          <div aria-hidden className="story-shade absolute inset-0" style={{ opacity: Math.max(ease(story, 0.18, 0.22) * (1 - ease(story, 0.27, 0.3)), ease(story, 0.42, 0.45) * (1 - ease(story, 0.7, 0.73)), ease(story, 0.92, 0.95)) }} />
          <div aria-hidden className="hush absolute inset-0" style={{ opacity: ease(story, 0.06, 0.09) * (1 - ease(story, 0.14, 0.17)) }} />
          <Scene s={story} a={0.06} b={0.16} side="middle"><p className="big">Awaab Ishak was two when he died, after breathing mould at home.</p><p className="mt-5 text-xl sm:text-2xl">Now, in his name, a clock starts as soon as a landlord hears.</p></Scene>
          <Scene s={story} a={0.19} b={0.295}><p className="text-lg">Flat 15 calls.</p><blockquote className="big mt-2">{STORY_TEXT.split(" ").map((x, i, all) => <span key={i} style={{ opacity: 0.25 + 0.75 * clamp(((story - 0.195) / 0.05) * all.length - i) }}>{x} </span>)}</blockquote></Scene>
          <Scene s={story} a={0.33} b={0.43} side="middle"><p className="big shadowed">You have the torch.</p></Scene>
          <Scene s={story} a={0.43} b={0.55}><Decision on={ease(story, 0.44, 0.47)} live={story > 0.43 && story < 0.55} /></Scene>
          <Scene s={story} a={0.56} b={0.73}><Clocks c={storyCase} at={told} /></Scene>
          <Scene s={story} a={0.735} b={0.83}><Proof open={clamp((story - 0.745) / 0.05)} /></Scene>
          <Scene s={story} a={0.85} b={0.925} side="middle"><p className="big shadowed">One home safe. Then the next.</p></Scene>
          <Scene s={story} a={0.95} b={1}><div className={`min-w-0 ${story > 0.95 ? "pointer-events-auto" : ""}`} inert={story <= 0.95}><p className="big">This is your board.</p><ul className="mt-5">{order.slice(0, 6).map(([i, c]) => <li key={i}><Link href={`/app?space=demo&case=${c.id}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} className="row"><span className={`tnum w-[8.5rem] shrink-0 rounded-sm px-2 py-0.5 ${TONE[status[i]!]}`}>{wording(c, sim).text.replace(" left", "").replace(" working", "")}</span><span className="min-w-0 flex-1 truncate">Flat {i + 1}: {c.text}</span></Link></li>)}</ul><p className="mt-6"><SlideTextButton href="/app?space=demo" text="Work the board" hoverText="No sign-up" /></p></div></Scene>
          <p className="stamp shadowed tnum" style={{ opacity: ease(story, 0.18, 0.2) * (1 - ease(story, 0.73, 0.75)) }}><span className="block text-[1.9rem] leading-none sm:text-[3.4rem]">{left(preview(CALL).emergency - (q > 0 ? Math.min(told, SAFE) : CALL + waited))}</span><span className="mt-1 block font-normal sm:text-xl">{q > 0 && told >= SAFE ? "left when the home was made safe" : "left to make it safe"}</span><span className="block font-normal sm:text-lg">{showDay(london(told).day)}, {london(q > 0 ? told : CALL + waited).time}{dayOff(london(told).day) ? ", a day that doesn't count" : ""}</span></p>
        </section>
      </div>

      <div aria-hidden className="h-[860svh]" />
    </div>
  );
}

const left = (ms: number) => { const t = Math.max(0, Math.floor(ms / 1000)), p = (n: number) => String(n).padStart(2, "0"); return `${p(Math.floor(t / 3600))}:${p(Math.floor(t / 60) % 60)}:${p(t % 60)}`; };
const ease = (x: number, a: number, b: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A line that holds still over the scene while the scroll is between a and b. */
function Scene({ s, a, b, side = "", children }: { s: number; a: number; b: number; side?: string; children: React.ReactNode }) {
  const o = Math.min(ease(s, a, a + 0.03), b >= 1 ? 1 : 1 - ease(s, b - 0.03, b));
  return <div className={`scene ${side}`} style={{ opacity: o, transform: `translateY(${s < (a + b) / 2 ? (1 - o) * 28 : (o - 1) * 28}px)` }}>{children}</div>;
}

function Tick({ from, due, run }: { from: number; due: number; run: boolean }) {
  const el = useRef<HTMLSpanElement>(null);
  const show = (ms: number) => { const t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), p = (n: number) => String(n).padStart(2, "0"); return h >= 48 ? `${Math.floor(h / 24)} days` : `${p(h)}:${p(Math.floor(t / 60) % 60)}:${p(t % 60)}`; };
  useEffect(() => { if (!run) return; const f = () => { if (el.current) el.current.textContent = show(due - Date.now()); }; const t = setInterval(f, 1000); f(); return () => clearInterval(t); }, [due, run]);
  return <span ref={el} className="tnum ml-1 font-sign text-[1.5rem] text-white">{show(due - from)}</span>;
}

function Visit({ ref, flat, c, sim, mine, decide, leave }: { ref: React.Ref<HTMLDivElement>; flat: number; c: Case | null; sim: number; mine: boolean; decide: (l: Level) => void; leave: () => void }) {
  const p = c ? position(c, sim) : null, pre = c ? preview(c.awareAt) : null, level = c?.decisions.at(-1)?.data.level;
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-label={`Flat ${flat + 1}`} className="visit paper absolute z-30 overflow-y-auto p-5 outline-none max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[56svh] sm:top-[6.5rem] sm:right-10 sm:max-h-[calc(100svh-8rem)] sm:w-[26rem] sm:p-8">
      <button onClick={leave} className="link -mt-2 -ml-1 min-h-11 px-1">Step back outside</button>
      <div className="flex items-center justify-between gap-4"><h2 className="mt-1 text-4xl">Flat <span className="tnum">{flat + 1}</span></h2>{level && <span key={level} className={`inked ${mine ? "fresh" : ""}`}>{LEVEL_NAMES[level]}</span>}</div>
      {!c || !p || !pre ? <p className="mt-3 text-lg">Nothing has been reported here.</p> : (
        <>
          <blockquote className="mt-2 text-[1.05rem] leading-snug sm:text-[1.2rem]">“{c.text}”</blockquote>
          <p className="mt-2 text-muted">{c.source}, {showTime(c.awareAt)}</p>
          {p.bucket === "decide" ? (
            <div className="mt-6">
{c.suggestion.signs.some((s) => s.label === "Gas or fumes") && <p className="mb-4 bg-red p-3 font-bold text-white">Gas? Tell them to leave and call 0800 111 999 now.</p>}
              <p className="font-sign text-2xl">How dangerous is it?</p>
              <div className="mt-3 grid gap-2">
                {(["emergency", "significant", "neither"] as const).map((l) => (
                  <button key={l} onClick={() => decide(l)} className="group rounded-sm border-2 border-edge px-3 py-1.5 sm:p-3 text-left transition-colors hover:border-fg hover:bg-fg hover:text-bg focus-visible:outline-fg">
                    <span className="font-sign text-xl">{LEVEL_NAMES[l]}</span>
                    <span className="block">{l === "emergency" ? `Make it safe by ${showTime(pre.emergency)}` : l === "significant" ? `Investigate by the end of ${showDay(london(pre.significant.due - 1).day)}` : "No Awaab's Law clock"}</span>
                  </button>
                ))}
              </div>
              <p className="mt-3 text-muted">Hazardclock suggests {LEVEL_NAMES[c.suggestion.level].toLowerCase()}. It can be wrong.</p>
            </div>
          ) : (
            <div className="mt-6">
              {p.next ? (
                <>
                  <Run key={`${p.next.rule}${mine}`} text={timeLeft(p.next, sim)} tone={p.bucket} />
                  <p className="mt-2 text-xl font-bold">{RULES[p.next.rule].title}, {dueText(p.next)}</p>
                  <p className="mt-1 text-muted">{RULES[p.next.rule].limit}{p.next.due !== null && `, from when ${p.next.because}`}.</p>
                  {mine && sim - c.awareAt > HOUR / 2 && <p className="mt-3">The law counts from the first report, so {p.bucket === "overdue" ? "the time had already gone" : "some of the time had already gone"}.</p>}
                </>
              ) : <p className="text-lg">{p.outOfScope ?? "Every dated step is done."}</p>}
              {p.next?.days && <div aria-hidden className="mt-5 flex flex-wrap gap-1">{p.next.days.map((d, k) => <span key={d.day} style={{ animationDelay: `${0.5 + k * 0.05}s` }} className={`drop flex h-11 w-8 flex-col items-center justify-center rounded-[3px] text-[0.95rem] leading-none font-bold ${d.off ? "hatch" : d.day === p.next!.days!.at(-1)!.day ? "bg-fg text-bg" : d.day < london(sim).day ? "bg-sunk" : "border-2 border-edge"}`}>{+d.day.slice(8)}</span>)}</div>}
              {p.next?.due && !p.next.days && <div aria-hidden className="mt-5 flex h-11 gap-[3px]">{[...Array(24).keys()].map((k) => <span key={k} style={{ animationDelay: `${0.5 + k * 0.04}s` }} className={`drop flex-1 rounded-[2px] ${k / 24 < (sim - p.next!.start) / (p.next!.due! - p.next!.start) ? "bg-sunk" : "bg-soon"}`} />)}</div>}
            </div>
          )}
          {p.bucket !== "decide" && <p className="mt-7"><SlideTextButton href={`/app?space=demo&case=${c.id}`} text="Open the case file" hoverText="In the demo" /></p>}
        </>
      )}
    </div>
  );
}

/** A time that runs up to its value, so a clock starting is something you see. */
function Run({ text, tone }: { text: string; tone: Bucket }) {
  return <p className={`clockface tnum font-sign text-[2.9rem] leading-none ${tone === "overdue" ? "text-overdue" : tone === "soon" ? "text-fg" : "text-ontime"}`}>{text}</p>;
}

const signs = suggest(STORY_TEXT);
function Decision({ on, live }: { on: number; live: boolean }) {
  const [pick, setPick] = useState<Level | null>(null), pre = preview(CALL);
  const marked = (() => { let rest: (string | React.ReactElement)[] = [STORY_TEXT]; for (const s of signs.signs) rest = rest.flatMap((r, i) => { if (typeof r !== "string") return [r]; const k = r.toLowerCase().indexOf(s.phrase); return k < 0 ? [r] : [r.slice(0, k), <mark key={`${s.label}${i}`} className="reads" style={{ "--on": on } as React.CSSProperties}>{r.slice(k, k + s.phrase.length)}</mark>, r.slice(k + s.phrase.length)]; }); return rest; })();
  return <div className={live ? "pointer-events-auto" : ""} inert={!live}>
    <blockquote className="text-xl leading-relaxed sm:text-2xl">{marked}</blockquote>
    <p className="big mt-6">How dangerous is it?</p>
    <div className="mt-4 flex flex-wrap gap-2">{(["emergency", "significant", "neither"] as const).map((l) => <button key={l} aria-pressed={pick === l} onClick={() => setPick(l)} className="call">{LEVEL_NAMES[l]}</button>)}</div>
    <p role="status" className="mt-4 min-h-[5.5rem] text-lg sm:text-xl">{pick && <span key={pick} className="drop block">{pick === "emergency" ? `Then it must be safe by ${showTime(pre.emergency)}. Priya, in this story, agrees.` : pick === "significant" ? `Then nobody has to look until ${showDay(london(pre.significant.due - 1).day)}. Priya, in this story, calls it an emergency.` : "Then no clock runs at all. Priya, in this story, calls it an emergency."}</span>}</p>
  </div>;
}

function Clocks({ c, at }: { c: Case; at: number }) {
  return <><p className="big">Every clock, running at once.</p><div className="mt-4 sm:mt-6"><Lanes duties={position(c, at).duties} now={at} /></div></>;
}

function Proof({ open }: { open: number }) {
  const [file, setFile] = useState<Event[]>([]);
  useEffect(() => { let on = true; void chain(undefined, storyDrafts(), CALL).then((e) => { if (on) setFile(e); }); return () => { on = false; }; }, []);
  return (
    <>
      <h2 className="big paper px-4 pt-6 pb-3">The wall is dry. Here is the proof.</h2>
      <ol className="file paper" style={{ "--open": open } as React.CSSProperties}>{file.map((e, i) => <li key={e.seq} style={{ "--i": i } as React.CSSProperties}><span className="tnum w-[6.6rem] shrink-0 text-[0.9rem] text-muted max-sm:hidden">{showFull(e.at).replace("December 2026 at", "Dec").replace(" GMT", "")}</span><span className="min-w-0 flex-1 text-[0.95rem] leading-tight font-bold">{describe(e).split(/[.,:(] ?| Tue| to the/)[0]}</span><span className="tnum shrink-0 text-[0.85rem] text-muted">seal {e.hash.slice(0, 6)}</span></li>)}</ol>
    </>
  );
}
