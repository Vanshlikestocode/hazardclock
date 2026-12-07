import { addDays, dayOff, fromLondon, HOUR, london } from "./calendar";
import type { ActKind, Draft, Home, Investigation, Level } from "./events";
import type { Hazard } from "./rules";
import { suggest } from "./triage";

// A made-up landlord. Dates are set relative to now, so the demo board is always live.
export const DEMO_HOMES: Home[] = Array.from({ length: 24 }, (_, i) => ({
  ref: `FC${String(i + 1).padStart(2, "0")}`,
  address: `Flat ${i + 1}, Fernley Court`,
  tenure: i === 19 ? "licence" : "tenancy",
}));

type Step = Draft & { at: number };

export function demoEvents(now: number): Step[] {
  const steps: Step[] = [];
  const daysBack = (n: number, time = "10:15") => {
    let d = london(now).day;
    for (let left = n; left > 0; ) { d = addDays(d, -1); if (!dayOff(d)) left--; }
    return fromLondon(d, time);
  };
  const hoursBack = (h: number) => now - h * HOUR;
  const MIN = HOUR / 60;

  function report(flat: number, awareAt: number, source: string, text: string) {
    const caseId = `D${String(flat).padStart(2, "0")}`;
    steps.push({ type: "report", caseId, by: "Priya (demo)", at: awareAt + 4 * MIN, data: { home: DEMO_HOMES[flat - 1], text, awareAt, source, suggestion: suggest(text) } });
    const self = {
      decide(level: Level, hazard: Hazard, reason: string) {
        steps.push({ type: "decide", caseId, by: "Priya (demo)", at: awareAt + 12 * MIN, data: { level, hazard, startedAt: awareAt, reason } });
        return self;
      },
      investigate(at: number, data: Partial<Investigation>, note: string) {
        steps.push({ type: "investigation", caseId, by: "Sam (demo)", at: at + 20 * MIN, data: { kind: "standard", investigator: "Sam, surveyor", inPerson: true, finding: "significant", safety: true, prevent: true, further: false, ...data, at, note } });
        return self;
      },
      act(kind: ActKind, at: number, note: string) {
        steps.push({ type: "act", caseId, by: "Priya (demo)", at: at + MIN, data: { kind, at, note } });
        return self;
      },
      close(at: number, reason: string) {
        steps.push({ type: "close", caseId, by: "Priya (demo)", at, data: { reason } });
        return self;
      },
    };
    return self;
  }

  report(7, hoursBack(0.6), "Phone", "There's a smell of gas in the hallway by the meter cupboard, been there since I got up.");
  report(15, hoursBack(3), "Email", "The mould in the back bedroom has come through the new paint. My little girl sleeps in there and her cough is getting worse.");
  report(3, hoursBack(17), "Phone", "Boiler has packed in, no heating or hot water since last night. Mr Okafor is 81.")
    .decide("emergency", "cold", "No heating, older tenant, cold weather");
  report(12, hoursBack(27), "Contractor", "Found bare wires behind the cooker in Flat 12 while fitting the extractor. Toddler in the home.")
    .decide("emergency", "electrical", "Exposed live parts within a child's reach")
    .investigate(hoursBack(20), { kind: "emergency", finding: "emergency", prevent: false, investigator: "J. Bell, electrician" }, "Cable damaged. Part not on the van.");
  report(18, daysBack(11), "Web form", "Damp patch on the bedroom wall keeps spreading, wallpaper is peeling off.")
    .decide("significant", "damp", "Spreading damp in a bedroom")
    .act("contact", daysBack(5, "16:40"), "Called to book a visit, no answer. Left a voicemail.");
  report(22, daysBack(9), "Email", "Black mould round both windows in the living room and it smells musty all the time.")
    .decide("significant", "damp", "Mould in the main living space");
  report(5, daysBack(3), "Phone", "Third stair from the bottom is loose and the handrail has come away from the wall at the top.")
    .decide("significant", "falls", "Trip risk, two adults, no one vulnerable");
  report(9, daysBack(8), "Housing officer", "Condensation and mould behind the wardrobe in the main bedroom, extractor fan not working.")
    .decide("significant", "damp", "Extractor failed, mould in a bedroom")
    .investigate(daysBack(2, "14:00"), {}, "Fan seized. Mould across one wall. Clean, dehumidify, replace the fan.");
  report(14, daysBack(4), "Phone", "Mice in the kitchen again, droppings in the cupboards, hole behind the washing machine.")
    .decide("significant", "hygiene", "Pests in a food area")
    .investigate(daysBack(2, "11:00"), {}, "Entry point behind the washing machine. Bait now, block and repoint later.")
    .act("summary", daysBack(1, "09:30"), "Emailed to the tenant")
    .act("safety-done", daysBack(1, "12:00"), "Cupboards cleaned, bait laid, hole sealed temporarily")
    .act("prevent-steps", daysBack(1, "15:00"), "Bricklayer booked");
  report(2, daysBack(2, "09:05"), "Web form", "Kitchen cupboard door has dropped on its hinge and won't line up.")
    .decide("neither", "other", "Cosmetic. Sent to routine repairs.");
  report(20, daysBack(2, "13:30"), "Support worker", "Radiator in the bedroom stays cold, the rest of the flat is warm.")
    .decide("significant", "cold", "One room can't be heated");
  const socket = daysBack(4, "09:00");
  report(24, socket, "Phone", "Socket in the lounge is sparking when I plug the lamp in.")
    .decide("emergency", "electrical", "Sparking socket")
    .investigate(socket + 3 * HOUR, { kind: "emergency", finding: "emergency", prevent: false, investigator: "J. Bell, electrician" }, "Loose neutral.")
    .act("safety-done", socket + 4 * HOUR, "Socket replaced and circuit tested")
    .close(socket + 5 * HOUR, "Made safe within 4 hours. No further work needed.");

  steps.sort((a, b) => a.at - b.at);
  const homes: Step = { type: "homes", by: "Demo", at: (steps[0]?.at ?? now) - HOUR, data: { homes: DEMO_HOMES } };
  return [homes, ...steps].map((s) => ({ ...s, at: Math.min(s.at, now) }));
}
