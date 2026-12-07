import { countWorkingDays, endOf, fromLondon, addDays, HOUR, london, showDated, showDay, workingDaysLeft, type CountedDay } from "./calendar";
import type { Case } from "./events";
import { EMERGENCY_SINCE, HAZARDS, type RuleId } from "./rules";

export type Status = "overdue" | "soon" | "ontime" | "open" | "met" | "late" | "ended";
export type Duty = {
  rule: RuleId; status: Status;
  /** When the period started and what started it. */
  start: number; because: string;
  /** Exclusive end of the period; null when the law sets no fixed date. */
  due: number | null;
  done: number | null;
  /** Days walked to reach a working-day deadline. */
  days?: CountedDay[];
};
export type Bucket = "decide" | "overdue" | "soon" | "ontime" | "open" | "noclock" | "closed";
export type Position = { bucket: Bucket; duties: Duty[]; next: Duty | null; outOfScope: string | null };

const WEEKDAYS = (start: number, n: number) => {
  const days = countWorkingDays(london(start).day, n);
  return { days, due: endOf(days.at(-1)!.day) };
};

/** Why Awaab's Law sets no deadline for the latest decision, or null if it does. */
export function scopeProblem(c: Pick<Case, "home" | "awareAt">, d: { level: string; hazard: keyof typeof HAZARDS; startedAt?: number }): string | null {
  if (d.level === "neither") return "A person decided this is not a possible significant or emergency hazard.";
  if (c.home.tenure === "licence") return "This home is let on a licence, and Awaab's Law covers tenancies only.";
  if (c.home.tenure === "shared") return "Awaab's Law does not cover shared ownership or leasehold homes.";
  if (d.hazard === "overcrowding") return "Awaab's Law does not cover overcrowding.";
  if (d.hazard === "fire-common") return "Fire risks in shared parts, outside walls and flat front doors fall under the Fire Safety Order instead.";
  const since = d.level === "emergency" ? EMERGENCY_SINCE : HAZARDS[d.hazard].since;
  if (!since) return "This type of hazard is only covered when it is an emergency. Phase 3 will add it; no date is set.";
  if (c.awareAt < fromLondon(since, "00:00"))
    return `You knew about this before the rules covered it on ${showDay(since)} ${since.slice(0, 4)}. The clock starts only if it is reported again or gets worse: log that as a new report.`;
  return null;
}

export function position(c: Case, now: number): Position {
  try { return work(c, now); } catch (e) {
    // Past the published bank holidays. One case must not take the whole board down.
    if (!(e instanceof RangeError)) throw e;
    return { bucket: c.closed ? "closed" : "overdue", duties: [], next: null, outOfScope: "Hazardclock can't work out this case's dates, because bank holidays that far ahead aren't published. Work them out yourself now." };
  }
}

function work(c: Case, now: number): Position {
  const duties: Duty[] = [];
  const decision = c.decisions.at(-1)?.data;
  const problem = decision ? scopeProblem(c, decision) : null;
  const act = (kinds: string[], from = -Infinity) => c.acts.find((a) => kinds.includes(a.data.kind) && a.data.at >= from)?.data.at ?? null;

  if (decision) {
    const invs = c.investigations.map((e) => e.data);
    const first = invs.find((i) => i.kind !== "further");
    const requests = c.acts.filter((a) => a.data.kind === "inspection-request").map((a) => a.data.at);
    // A finding can be covered when the desk decision was not: any emergency is, for one.
    const covered = (level: string) => scopeProblem(c, { level, hazard: decision.hazard }) === null;

    const add = (d: Omit<Duty, "status">, ended: number | null = null) => {
      const due = d.due, done = d.done !== null && ended !== null && d.done > ended ? null : d.done;
      let status: Status;
      if (done !== null) status = due === null || done < due ? "met" : "late";
      else if (ended !== null) status = due !== null && ended >= due ? "late" : "ended";
      else if (due === null) status = "open";
      else if (now >= due) status = "overdue";
      else status = !d.days && due - now <= 48 * HOUR ? "soon" : workingDaysLeft(now, due) <= 2 ? "soon" : "ontime";
      duties.push({ ...d, done, status });
    };

    // First investigation (regs 5 and 6).
    const emergencyDuty = (start: number) => ({ rule: "emergency" as RuleId, start, because: `there was reason to believe it was an emergency (${showDated(start)})`, due: start + 24 * HOUR, done: invs.find((i) => i.kind !== "further" && i.at >= start)?.at ?? null });
    const standardDuties = () => {
      const asked = requests.find((r) => !first || r <= first.at);
      const original = { rule: "investigate" as RuleId, start: c.awareAt, because: `you became aware (${showDated(c.awareAt)})`, done: first?.at ?? null, ...WEEKDAYS(c.awareAt, 10) };
      if (asked === undefined) return [original];
      // Once the tenant has asked for a visit, only a visit will do (reg 6(3)(c)).
      const extended = { rule: "investigate-extended" as RuleId, start: asked, because: `the tenant asked for an inspection (${showDated(asked)})`, done: invs.find((i) => i.inPerson && i.kind !== "further" && i.at >= asked)?.at ?? null, ...WEEKDAYS(asked, 10) };
      return asked >= original.due ? [original, extended] : [extended];
    };
    const deskDuties = (d: Case["decisions"][number]["data"]) => (scopeProblem(c, d) ? [] : d.level === "emergency" ? [emergencyDuty(d.startedAt)] : standardDuties());

    // A deadline that had already passed stays on the list even if the decision was changed later.
    const current = deskDuties(decision);
    c.decisions.slice(0, -1).forEach((old, i) => {
      const changed = c.decisions[i + 1].at;
      for (const d of deskDuties(old.data))
        if (![...duties, ...current].some((x) => x.rule === d.rule && x.start === d.start) && Math.min(d.done ?? Infinity, changed) >= d.due) add(d, Math.max(changed, d.done ?? 0));
    });
    for (const d of current) add(d);

    // What each investigation sets off.
    let level: string = "neither"; // of the hazard whose safety period is running
    let periodEnd = 0; // end of the "initial remediation period" (reg 15(2))
    let needsSafety = false, needsPrevent = false, awaiting = false;
    // Acts before these moments belong to an earlier hazard, so they can't satisfy a new one.
    let safetyFrom = c.awareAt, stayFrom = c.awareAt, preventFrom = c.awareAt;
    let found: number | null = null; // the investigation that found the hazard (reg 13(3)(b))

    invs.forEach((inv, i) => {
      const inForce = c.decisions.findLast((d) => d.seq < c.investigations[i].seq)?.data;
      // Nothing is owed only if neither the decision at the time nor any finding so far was covered.
      if (problem && (!inForce || scopeProblem(c, inForce)) && !invs.slice(0, i + 1).some((x) => x.finding !== "neither" && covered(x.finding))) return;
      const later = invs.slice(i + 1);
      // A later look ends a duty if it finds no hazard, or no such work left to do (regs 5(6), 11(3), 13(5)).
      const endedBy = (what: "safety" | "prevent" | "further") => later.find((x) => x.finding === "neither" || (x.kind === "renewed" && !x.further && !x[what]))?.at ?? null;
      const ended = endedBy("safety");
      const because = `the ${inv.kind} investigation finished (${showDated(inv.at)})`;
      // The first look after someone thought it was an emergency is the emergency investigation, and shares its 24 hours.
      const grounds = [inForce, decision].find((d) => d?.level === "emergency" && d.startedAt <= inv.at && inv.kind !== "further" && invs.find((x) => x.kind !== "further" && x.at >= d.startedAt) === inv)?.startedAt;
      const reason = grounds ?? inv.at;
      // Work can be done during a first visit, before it's written up, but older work is what that visit looked at.
      if (i === 0) safetyFrom = preventFrom = Math.max(c.awareAt, inv.at - 24 * HOUR);
      const isCovered = inv.finding !== "neither" && covered(inv.finding);

      const between = (kind: string, from: number) => c.acts.some((a) => a.data.kind === kind && a.data.at >= from && a.data.at <= inv.at);
      const prior = level !== "neither" || i > 0;
      const renewed = inv.kind === "renewed" && !inv.further;
      if (i > 0 && (between("prevent-done", preventFrom) || (renewed && !inv.prevent && needsPrevent))) {
        needsPrevent = false; preventFrom = inv.at; found = null;
        if (!needsSafety) level = "neither";
      }
      if (i > 0 && (between("safety-done", safetyFrom) || (renewed && !inv.safety && needsSafety))) {
        needsSafety = false; level = "neither";
        if (!needsPrevent && !awaiting) found = null;
      }
      awaiting = inv.further;

      if (inv.finding === "neither") { level = "neither"; needsSafety = needsPrevent = false; found = null; safetyFrom = stayFrom = preventFrom = inv.at; }
      else if (isCovered) {
        found ??= inv.at;
        if (level === "neither" || (inv.finding === "emergency" && level !== "emergency")) {
          // A new hazard, or an upgrade to emergency: new safety work with its own period.
          needsSafety = false;
          level = inv.finding;
          periodEnd = level === "emergency" ? reason + 24 * HOUR : WEEKDAYS(inv.at, 5).due;
          // Making safe during a first or emergency visit can come before it is written up.
          if (prior) safetyFrom = stayFrom = reason;
        }
      }

      // Written summary (reg 9), unless all the required work finished first.
      const sum = WEEKDAYS(inv.at, 3);
      const given = act(["summary"], inv.at);
      const workFrom = i === 0 ? safetyFrom : reason;
      const safe = act(["safety-done"], workFrom), prevented = act(["prevent-done"], workFrom);
      const anyWork = inv.safety || inv.prevent;
      const allWork = anyWork && !inv.further && (!inv.safety || safe !== null) && (!inv.prevent || prevented !== null);
      const workAt = allWork ? Math.max(inv.safety ? safe! : 0, inv.prevent ? prevented! : 0) : null;
      add({ rule: "summary", start: inv.at, because, done: workAt !== null && workAt < sum.due ? Math.max(workAt, inv.at) : given, ...sum });

      if (!isCovered) return;

      // Safety work (regs 5 and 11) and rehousing if it can't be done in time (Part 6).
      const newSafety = inv.safety && !needsSafety;
      if (newSafety || (inv.further && !needsSafety)) {
        const done = act(["safety-done"], safetyFrom);
        const moved = act(["rehoused", "rehouse-refused"], stayFrom), refused = act(["rehouse-refused"], stayFrom);
        const advice = act(["advice"], stayFrom);
        const part6 = moved !== null && moved <= periodEnd && (refused === null || advice !== null);
        if (newSafety) {
          needsSafety = true;
          const limit = level !== "emergency" ? WEEKDAYS(inv.at, 5) : { due: reason + 24 * HOUR };
          const rule: RuleId = part6 ? "safety-rehoused" : level !== "emergency" ? "safety" : grounds !== undefined ? "emergency-safe" : "emergency-found";
          const start = rule === "emergency-safe" ? reason : inv.at;
          add({ rule, start, because: rule === "emergency-safe" ? `there was reason to believe it was an emergency (${showDated(start)})` : because, done, ...(part6 ? { due: null } : limit) }, ended);
        }
        // A further investigation that finds no safety work also ends this (reg 16(2)(d)).
        const over = ended ?? (newSafety ? null : later.find((x) => x.kind === "further" && !x.safety)?.at ?? null);
        if (done === null || done >= periodEnd) {
          if (!(over !== null && over < periodEnd)) {
            // Not yet safe: this is owed at periodEnd, so it must be planned before then.
            add({ rule: "rehouse", start: inv.at, because, due: periodEnd, done: moved !== null && moved <= periodEnd ? Math.min(moved, periodEnd - 1) : moved }, done ?? over);
            if (refused !== null || (moved === null && now >= periodEnd)) add({ rule: "advice", start: inv.at, because, due: periodEnd, done: advice }, done ?? over);
          }
        }
      }

      // Further investigation (reg 8).
      if (inv.further) add({ rule: "further", start: inv.at, because, due: null, done: later.find((x) => x.kind === "further")?.at ?? null }, endedBy("further"));

      // Work to stop it recurring (reg 13); waits for the further investigation if there is one.
      if (inv.prevent && !needsPrevent && !inv.further) {
        needsPrevent = true;
        const begun = act(["prevent-begun", "prevent-done"], preventFrom);
        const steps = act(["prevent-steps"], preventFrom);
        const either = [begun, steps].filter((x) => x !== null);
        add({ rule: "prevent-begin", start: inv.at, because, done: either.length ? Math.min(...either) : null, ...WEEKDAYS(inv.at, 5) }, endedBy("prevent"));
        if (steps !== null && (begun === null || steps < begun) && (begun === null || begun >= WEEKDAYS(inv.at, 5).due))
          add({ rule: "prevent-12w", start: found!, because: `the hazard was found (${showDated(found!)})`, due: endOf(addDays(london(found!).day, 84)), done: begun }, endedBy("prevent"));
        if (begun !== null) add({ rule: "prevent-done", start: begun, because: `preventive work began (${showDated(begun)})`, due: null, done: act(["prevent-done"], preventFrom) }, endedBy("prevent"));
      }
    });

    // Renewed investigation (reg 7).
    if (!problem || duties.length) for (const r of requests) {
      const before = invs.filter((i) => i.at < r);
      const last = before.at(-1);
      if (!last || before.some((i) => i.inPerson)) continue;
      const begun = act(["prevent-begun"]), safe = act(["safety-done"]);
      const pendingEmergency = before.some((i) => i.finding === "emergency" && i.safety) && (safe === null || safe > r);
      if ((begun !== null && begun < r) || pendingEmergency || last.further) continue;
      add({ rule: "renewed", start: r, because: `the tenant asked for an inspection (${showDated(r)})`, done: invs.find((i) => i.at >= r && i.inPerson)?.at ?? null, ...WEEKDAYS(r, 10) });
      break;
    }
  }
  // A missed deadline from a changed decision stays listed, but doesn't put the case back on the clock.
  const outOfScope = problem && !duties.some((d) => d.rule !== "emergency" && d.rule !== "investigate") ? problem : null;

  const live = duties.filter((d) => d.status === "overdue" || d.status === "soon" || d.status === "ontime").sort((a, b) => a.due! - b.due!);
  const next = live[0] ?? duties.find((d) => d.status === "open") ?? null;
  const bucket: Bucket = c.closed ? "closed" : !decision ? "decide" : outOfScope ? "noclock" : ((next?.status as Bucket | undefined) ?? "open");
  return { bucket, duties, next, outOfScope };
}

/** What each choice would mean for a report nobody has confirmed yet. The law counts from awareness. */
export function preview(awareAt: number) {
  return { emergency: awareAt + 24 * HOUR, significant: WEEKDAYS(awareAt, 10) };
}
