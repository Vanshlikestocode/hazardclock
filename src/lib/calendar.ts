import bankHolidays from "../../data/bank-holidays.json";

/** A calendar day in England, "YYYY-MM-DD". */
export type Day = string;
export const HOUR = 3_600_000;

const HOLIDAYS = new Map(bankHolidays["england-and-wales"].events.map((e) => [e.date, e.title]));
/** The GOV.UK feed is complete to the end of this year. After it we refuse to count. */
export const LAST_KNOWN_DAY: Day = `${[...HOLIDAYS.keys()].sort().at(-1)!.slice(0, 4)}-12-31`;
export const FIRST_KNOWN_DAY: Day = `${[...HOLIDAYS.keys()].sort()[0].slice(0, 4)}-01-01`;

const LONDON = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London", hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});

export function london(ms: number): { day: Day; time: string } {
  const p = Object.fromEntries(LONDON.formatToParts(ms).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** UK wall-clock time to an instant. A time that happens twice (October) means the earlier
 *  one, which gives the earlier deadline; a time that never happens (March) moves forward. */
export function fromLondon(day: Day, time: string): number {
  const asUtc = Date.parse(`${day}T${time}:00Z`);
  if (Number.isNaN(asUtc) || new Date(asUtc).toISOString().slice(0, 10) !== day) throw new RangeError(`Not a date: ${day} ${time}`);
  for (const t of [asUtc - HOUR, asUtc]) {
    const l = london(t);
    if (l.day === day && l.time === time) return t;
  }
  return asUtc;
}

export function addDays(day: Day, n: number): Day {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * 24 * HOUR).toISOString().slice(0, 10);
}

/** Why a day is not a working day (2025 Regs, reg 2), or null if it is one. */
export function dayOff(day: Day): string | null {
  if (day > LAST_KNOWN_DAY || day < FIRST_KNOWN_DAY) throw new RangeError(`Bank holidays are only published up to ${LAST_KNOWN_DAY}`);
  const holiday = HOLIDAYS.get(day);
  if (holiday) return holiday;
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  if (weekday === 0) return "Sunday";
  if (weekday === 6) return "Saturday";
  return null;
}

/** For drawing only: a day past the published bank holidays shows as plain instead of stopping the page. */
export const offIfKnown = (day: Day) => (day < FIRST_KNOWN_DAY || day > LAST_KNOWN_DAY ? null : dayOff(day));

export type CountedDay = { day: Day; off: string | null };

/** The run of days after `trigger` up to and including the nth working day. */
export function countWorkingDays(trigger: Day, n: number): CountedDay[] {
  const days: CountedDay[] = [];
  for (let d = trigger, left = n; left > 0; ) {
    d = addDays(d, 1);
    const off = dayOff(d);
    days.push({ day: d, off });
    if (!off) left--;
  }
  return days;
}

/** The instant a day ends in England (the next midnight; 23 or 25 hours later on clock-change days). */
export const endOf = (day: Day) => fromLondon(addDays(day, 1), "00:00");

/** Working days still to come after today, up to and including the day a deadline ends. */
export function workingDaysLeft(now: number, due: number): number {
  const last = london(due - 1).day;
  let n = 0;
  for (let d = addDays(london(now).day, 1); d <= last; d = addDays(d, 1)) if (!dayOff(d)) n++;
  return n;
}

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", ...o });
const D = fmt({ weekday: "short", day: "numeric", month: "short" });
const DT = fmt({ weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const DTY = fmt({ weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const FULL = fmt({ day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "short" });
export const showDay = (day: Day) => D.format(Date.parse(`${day}T12:00:00Z`));
export const showTime = (ms: number) => DT.format(ms);
/** With the year, for anything that may be read long afterwards. */
export const showDated = (ms: number) => DTY.format(ms);
export const showFull = (ms: number) => FULL.format(ms);
export const toInput = (ms: number) => { const l = london(ms); return `${l.day}T${l.time}`; };
export const fromInput = (v: string) => fromLondon(v.slice(0, 10), v.slice(11, 16));
