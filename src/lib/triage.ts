import { floor, hazardOf, learned, LEVELS, signs, type Sign, type Weights } from "./triage-core";
import type { Hazard } from "./rules";
import raw from "./triage-weights.json";

const WEIGHTS = raw as unknown as Weights;
export type Suggestion = { level: (typeof LEVELS)[number]; hazard: Hazard; signs: Sign[] };

/** A suggestion for a person to accept or change. It never decides anything itself. */
export function suggest(text: string): Suggestion {
  return {
    level: LEVELS[Math.max(floor(text), learned(WEIGHTS, text))],
    hazard: (hazardOf(text) ?? "other") as Hazard,
    signs: signs(text),
  };
}
