import { describe, expect, it } from "vitest";
import { addDays, countWorkingDays, dayOff, endOf, fromInput, fromLondon, HOUR, LAST_KNOWN_DAY, london, toInput, workingDaysLeft } from "../src/lib/calendar";

const last = (trigger: string, n: number) => countWorkingDays(trigger, n).at(-1)!.day;

describe("working days (reg 2)", () => {
  it("skips weekends, bank holidays, Christmas Day and Good Friday", () => {
    expect(dayOff("2026-12-07")).toBeNull();
    expect(dayOff("2026-12-12")).toBe("Saturday");
    expect(dayOff("2026-12-13")).toBe("Sunday");
    expect(dayOff("2026-12-25")).toBe("Christmas Day");
    expect(dayOff("2026-12-28")).toBe("Boxing Day"); // 26 December 2026 is a Saturday
    expect(dayOff("2027-03-26")).toBe("Good Friday");
    expect(dayOff("2027-03-29")).toBe("Easter Monday");
  });
  it("starts on the day after the trigger", () => {
    expect(last("2026-12-07", 1)).toBe("2026-12-08");
    expect(last("2026-12-07", 10)).toBe("2026-12-21");
  });
  it.each(["2026-12-11", "2026-12-12", "2026-12-13"])("a Friday, Saturday or Sunday trigger (%s) counts from Monday", (d) => expect(last(d, 1)).toBe("2026-12-14"));
  it("counts across Christmas and New Year", () => {
    expect(last("2026-12-18", 10)).toBe("2027-01-06"); // 21-24, 29-31, 4-6 January
    expect(last("2026-12-24", 3)).toBe("2026-12-31");
  });
  it("counts across Easter", () => expect(last("2027-03-25", 3)).toBe("2027-04-01"));
  it("does not count Scottish or Northern Irish holidays", () => {
    expect(dayOff("2027-01-04")).toBeNull();
    expect(dayOff("2027-03-17")).toBeNull();
  });
  it("refuses past the published list", () => {
    expect(LAST_KNOWN_DAY).toBe("2029-12-31");
    expect(() => countWorkingDays("2029-12-28", 5)).toThrow(RangeError);
  });
  it("handles a leap day", () => expect(last("2028-02-28", 1)).toBe("2028-02-29"));
  it("counts what is left after today", () => {
    const due = endOf("2026-12-14");
    expect(workingDaysLeft(fromLondon("2026-12-11", "15:00"), due)).toBe(1);
    expect(workingDaysLeft(fromLondon("2026-12-14", "15:00"), due)).toBe(0);
  });
});

describe("UK time", () => {
  it("reads British Summer Time and GMT", () => {
    expect(fromLondon("2027-07-01", "09:00")).toBe(Date.parse("2027-07-01T08:00Z"));
    expect(fromLondon("2026-12-07", "09:00")).toBe(Date.parse("2026-12-07T09:00Z"));
  });
  it("an hour that happens twice means the first", () => expect(fromLondon("2027-10-31", "01:30")).toBe(Date.parse("2027-10-31T00:30Z")));
  it("an hour that never happens moves forward", () => expect(london(fromLondon("2027-03-28", "01:30"))).toEqual({ day: "2027-03-28", time: "02:30" }));
  it("days are 23 and 25 hours long when the clocks change", () => {
    expect(endOf("2027-03-28") - fromLondon("2027-03-28", "00:00")).toBe(23 * HOUR);
    expect(endOf("2027-10-31") - fromLondon("2027-10-31", "00:00")).toBe(25 * HOUR);
  });
  it("just after midnight BST belongs to the UK day, not the UTC one", () => expect(london(Date.parse("2027-06-30T23:30Z")).day).toBe("2027-07-01"));
  it("rejects dates that don't exist", () => expect(() => fromLondon("2026-02-30", "10:00")).toThrow());
  it("form values survive a round trip", () => expect(fromInput(toInput(Date.parse("2027-07-01T08:00Z")))).toBe(Date.parse("2027-07-01T08:00Z")));
  it("adds days over a year end", () => expect(addDays("2026-12-31", 1)).toBe("2027-01-01"));
});
