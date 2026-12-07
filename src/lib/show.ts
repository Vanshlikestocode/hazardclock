import { HOUR, london, showDated, showDay, showTime, workingDaysLeft } from "./calendar";
import type { Bucket, Duty } from "./duties";
import type { Level } from "./events";

const span = (ms: number) => {
  const m = Math.floor(ms / 60_000), h = Math.floor(m / 60);
  return h >= 48 ? `${Math.floor(h / 24)} days` : h ? `${h}h ${m % 60}m` : `${m}m`;
};

export function timeLeft(d: Pick<Duty, "due" | "days" | "status">, now: number): string {
  if (d.due === null) return "No fixed date";
  if (now >= d.due) return `${span(now - d.due)} over`;
  if (!d.days && d.due - now <= 48 * HOUR) return `${span(d.due - now)} left`;
  const n = workingDaysLeft(now, d.due);
  return n === 0 ? "Ends today" : `${n} working day${n === 1 ? "" : "s"} left`;
}

/** Working-day and week deadlines end at midnight, which people read as the day before. */
export const dueText = (d: Pick<Duty, "due">, year = false) => {
  if (d.due === null) return "as soon as you reasonably can";
  return london(d.due).time === "00:00" ? `by the end of ${showDay(london(d.due - 1).day)}${year ? ` ${london(d.due - 1).day.slice(0, 4)}` : ""}` : `by ${year ? showDated(d.due) : showTime(d.due)}`;
};

export const BUCKETS: Record<Bucket, { title: string; short: string; help: string }> = {
  decide: { title: "Needs your decision", short: "Decide", help: "The law's clock counts from when you found out, so decide these first." },
  overdue: { title: "Overdue", short: "Overdue", help: "Act now, and record what you did to try to meet the deadline." },
  soon: { title: "Due soon", short: "Due soon", help: "An emergency, or no more than two working days after today." },
  ontime: { title: "On time", short: "On time", help: "Running, with more than two working days to go." },
  open: { title: "No date left to meet", short: "Open", help: "Every dated step is done. Finish any remaining work, then close the case." },
  noclock: { title: "No Awaab's Law clock", short: "No clock", help: "A person decided these aren't covered. Other repair duties still apply." },
  closed: { title: "Closed", short: "Closed", help: "" },
};
export const LEVEL_NAMES: Record<Level, string> = { emergency: "Emergency", significant: "Significant", neither: "Neither" };
