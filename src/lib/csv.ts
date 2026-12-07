import { fromLondon } from "./calendar";
import { TENURES, type Tenure } from "./rules";
import type { Home } from "./events";

export const MAX_ROWS = 5000;

/** RFC 4180, plus semicolons and tabs, which spreadsheets in some locales export. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, "");
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const sep = [",", ";", "\t"].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const endRow = () => { row.push(cell); cell = ""; if (row.some((x) => x.trim())) rows.push(row); row = []; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; endRow(); }
    else cell += ch;
  }
  if (quoted) throw new Error("A quotation mark is opened but never closed.");
  if (cell || row.length) endRow();
  return rows;
}

/** Spreadsheets run cells that start like a formula, so those get a leading apostrophe. */
export function toCsv(rows: (string | number)[][]): string {
  return "﻿" + rows.map((r) => r.map((v) => {
    const s = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
    return /[",;\t\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  }).join(",")).join("\r\n");
}

export type ImportResult<T> = { good: T[]; bad: { line: number; problem: string }[] };
export type ReportRow = { home: Home; awareAt: number; text: string; source: string };

function table(text: string, required: string[]) {
  const [head, ...rows] = parseCsv(text);
  if (!head) throw new Error("The file is empty.");
  const cols = head.map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const missing = required.filter((r) => !cols.includes(r));
  if (missing.length) throw new Error(`The first row must name these columns: ${required.join(", ")}. Missing: ${missing.join(", ")}.`);
  if (rows.length > MAX_ROWS) throw new Error(`That file has ${rows.length} rows. The most at once is ${MAX_ROWS}.`);
  return rows.map((r, i) => ({ line: i + 2, get: (c: string) => (cols.includes(c) ? (r[cols.indexOf(c)] ?? "").trim() : "") }));
}

export function readHomes(text: string): ImportResult<Home> {
  const good = new Map<string, Home>(), bad: ImportResult<Home>["bad"] = [];
  for (const { line, get } of table(text, ["ref", "address"])) {
    const ref = get("ref"), address = get("address"), tenure = get("tenure").toLowerCase() || "tenancy";
    const problem =
      !ref ? "No reference" : !address ? "No address" : ref.length > 60 || address.length > 300 ? "Too long"
      : good.has(ref) ? `Reference ${ref} appears twice`
      : !Object.hasOwn(TENURES, tenure) ? `Tenure must be one of: ${Object.keys(TENURES).join(", ")}` : null;
    if (problem) bad.push({ line, problem });
    else good.set(ref, { ref, address, tenure: tenure as Tenure });
  }
  return { good: [...good.values()], bad };
}

/** "2026-12-07 09:30" or "07/12/2026 09:30" (day first). No time means midnight, the safest reading. */
export function readMoment(v: string): number | null {
  const iso = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d{1,2}):(\d\d)(?::\d\d)?)?$/.exec(v);
  const uk = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?: (\d{1,2}):(\d\d)(?::\d\d)?)?$/.exec(v);
  const p = iso ? iso.slice(1) : uk ? [uk[3], uk[2], uk[1], uk[4], uk[5]] : null;
  if (!p) return null;
  const two = (x: string | undefined) => (x ?? "0").padStart(2, "0");
  if (+two(p[3]) > 23 || +two(p[4]) > 59) return null;
  try { return fromLondon(`${p[0]}-${two(p[1])}-${two(p[2])}`, `${two(p[3])}:${two(p[4])}`); } catch { return null; }
}

export function readReports(text: string, homes: Map<string, Home>, now: number, existing: Set<string> = new Set()): ImportResult<ReportRow> {
  const good: ReportRow[] = [], bad: ImportResult<ReportRow>["bad"] = [];
  const seen = new Set(existing);
  for (const { line, get } of table(text, ["home_ref", "aware", "report"])) {
    const home = homes.get(get("home_ref")), awareAt = readMoment(get("aware")), report = get("report");
    const key = reportKey(get("home_ref"), awareAt ?? 0, report);
    const problem =
      !home ? `No home with reference "${get("home_ref")}". Import homes first`
      : awareAt === null ? "Date must look like 2026-12-07 09:30 or 07/12/2026 09:30"
      : awareAt > now ? "The date is in the future"
      : awareAt < fromLondon("2025-10-27", "00:00") ? "The date is before Awaab's Law began on 27 October 2025"
      : !report ? "No report text" : report.length > 4000 ? "Report is over 4,000 characters"
      : seen.has(key) ? "Already imported" : null;
    if (problem) bad.push({ line, problem });
    else { seen.add(key); good.push({ home: home!, awareAt: awareAt!, text: report, source: get("source") || "CSV import" }); }
  }
  return { good, bad };
}
export const reportKey = (ref: string, awareAt: number, text: string) => JSON.stringify([ref, awareAt, text]);
