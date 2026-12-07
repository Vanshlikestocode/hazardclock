// Pure text functions shared by the app and ml/train.mjs. No imports, so Node can run it as is.

const NEGATORS = new Set(["no", "not", "isnt", "arent", "wasnt", "without", "never", "nothing", "dont", "doesnt", "didnt"]);

export function features(text: string): string[] {
  const words = text.toLowerCase().replace(/[’']/g, "").match(/[a-z]+|\d+/g) ?? [];
  const stems = words.map((w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w));
  const out = new Set<string>();
  let negated = 0;
  stems.forEach((w, i) => {
    out.add(negated > 0 ? `no_${w}` : w);
    if (i) out.add(`${stems[i - 1]} ${w}`);
    negated = NEGATORS.has(words[i]) ? 3 : negated - 1;
  });
  return [...out];
}

export type Sign = { label: string; phrase: string; danger: boolean };

// Written from the criteria sections of the MHCLG hazards guidance, before any test text was read.
// `danger`: an emergency on its own. Otherwise: someone more at risk, or already harmed.
const DANGER: [string, RegExp][] = [
  ["Gas or fumes", /\b(smel\w*|stink\w*|whiff|leak\w*)\b[^.]{0,20}\bgas\b|\bgas\b[^.]{0,60}\b(smel\w*|leak\w*|hiss\w*)|\b(rotten )?eggs?\b|carbon monoxide|\bco (alarm|detector)|\bfumes\b/],
  ["Electrical danger", /\b(exposed|bare|live|hanging|loose)\b[^.]{0,20}\b(wir\w+|cables?|conductors?)|\b(wir\w+|cables?|conductors?)\b[^.]{0,25}\b(exposed|bare|showing|hanging|sticking|out)\b|\bspark\w*|\belectric\w* shock|\bgot a shock\b|\b(sockets?|fuse ?box|consumer unit|plugs?|switch\w*|lights?)\b[^.]{0,40}\b(hot|warm|buzz\w*|burn\w*|smok\w*|melt\w*|crackl\w*|scorch\w*|wet|water|drip\w*)|\b(water|leak\w*|drip\w*)\b[^.]{0,40}\b(sockets?|electric\w*|fuse ?box|lights?|wir\w+)/],
  ["Fire risk", /\b(smoke|fire|heat) (alarms?|detectors?)\b|\bburning smell|\bsmell\w* (of )?burning|\bon fire\b|\bfire door/],
  ["No heating", /\b(no|without|lost|aint got|havent got|hasnt got)\b[^.]{0,20}\b(heat\w*|boiler|radiators?)\b|\b(heat\w*|boiler|radiators?)\b[^.]{0,35}\b(broke\w*|not work\w*|isnt work\w*|stopped|packed in|packed up|gone|dead|off|failed|out|wont|fault\w*|conked|knackered)\b|\bfreezing\b|\bhypotherm\w*/],
  ["Could collapse", /\b(ceiling|wall|roof|chimney|balcony|floor|joists?|stairs?|staircase|railings?|bann?ister|parapet)\b[^.]{0,45}\b(collaps\w*|sag\w*|bulg\w*|bow\w*|fall\w* (in|down|off|through)|came down|come down|coming down|caved?|caving|lean\w*|rott\w+|giv\w+ way|gave way|loose|snapped|missing|broke\w*|wobbl\w*|crack\w* (wider|bigger|suddenly|overnight))|\bcracks?\b[^.]{0,80}\b(wider|bigger|widen\w*|grow\w*|daylight|suddenly|overnight)/],
  ["Sewage or no toilet", /\bsewage\b|\bsoil pipe|\bfoul\b|\braw waste\b|\b(no|only|cant use|wont flush)\b[^.]{0,25}\b(toilet|loo|wc)\b|\b(toilet|loo|wc)\b[^.]{0,35}\b(overflow\w*|backing up|backed up|blocked|wont flush|not flush\w*|not work\w*|broke\w*|unusable)/],
  ["No water", /\b(no|without|lost) (any |the |our |all )?(running )?water\b|\b(water|taps?)\b[^.]{0,30}\b(stopped|run dry|dry|splutter\w*|gone off|cut off)\b/],
  ["Flood or major leak", /\bflood\w*|\bpouring\b|\bburst\b|\bgushing\b|\bwater (is )?(coming|running) (through|down)/],
  ["Home not secure", /\b(front|back|main|external|patio|balcony)? ?(door|window|lock)\b[^.]{0,35}\b(wont (lock|close|shut)|cant (lock|close|shut)|not (lock|clos|shut)\w*|kicked in|forced|smashed|hanging|broke\w*|off (its|the) hinges|broken lock|insecure)|\bcant (lock|close|shut|secure)\b|\bbreak[ -]?in\b|\bbroken (into|lock)\b|\bcant get out\b|\bstuck (shut|inside)|\btrapped\b/],
];
const RISK: [string, RegExp][] = [
  ["Baby or child", /\b(bab(y|ies)|newborn|infants?|toddlers?|child\w*|kids?|sons?|daughters?|little (one|boy|girl)|grand(son|daughter|kids|child\w*)|\d+ ?(weeks?|months?|mths?|wks?) old|(1|2|3|4|5|one|two|three|four|five) ?(years?|yrs?|yo|yr)[ -]old)\b/],
  ["Pregnancy", /\bpregnan\w*|\bexpecting\b/],
  ["Older person", /\belderly\b|\bpension\w*|\bnan(na|ny)?\b|\bgran(ny|dma|dad|dpa|dmother|dfather|dparents?)?s?\b|\b(old|elderly) (lady|man|woman|gentleman|couple)\b|\bolder (person|man|woman|tenant|resident)|\b(6[5-9]|[789]\d) ?(years?|yrs?|yo|yr)?[ -]?(old)\b|\baged? (6[5-9]|[789]\d)\b/],
  ["Breathing or chest", /\basthma\w*|\binhalers?\b|\bbreath\w*|\bwheez\w*|\bchest\b|\bcopd\b|\bbronch\w*|\bpneumonia\b|\blungs?\b|\brespiratory\b|\bcough\w*|\boxygen\b|\bcystic\b/],
  ["Illness or disability", /\bcancer\b|\bchemo\w*|\bimmun\w*|\bheart\b|\bstroke\b|\bdementia\b|\balzheimer\w*|\bparkinson\w*|\bepilep\w*|\bdiabet\w*|\bwheelchair\b|\bdisab\w*|\bmobility\b|\bwalking (frame|stick)\b|\bzimmer\b|\bosteopor\w*|\bblind\b|\bautis\w*|\blearning (disab|diff)\w*|\bcpap\b|\bmental health\b/],
  ["Already hurt or ill", /\bhospital\w*|\ba ?& ?e\b|\bambulance\b|\b999\b|\bdoctors?\b|\bgp\b|\b(feel\w*|being|been|getting|got) (really |very )?(ill|sick|poorly|dizzy)\b|\bheadaches?\b|\bfell\b|\bfallen\b|\binjur\w*|\bburn(t|ed) (my|her|his)\b|\brash\b|\binfection\b|\bcollapsed\b/],
];
// Enough to say "this is about a possible hazard", so that a person at risk makes it an emergency.
const HAZARD: [string, RegExp][] = [
  ["damp", /\bdamp\w*|\bmou?ld\w*|\bcondensation\b|\bfung\w*|\bblack (spots?|patch\w*|stuff)/],
  ["fire", /\bsmoke alarm|\bfire\b|\bgas (smell|leak)|\bsmell\w* (of )?gas|\bburning\b|\bexplo\w*/],
  ["cold", /\bheat(ing|er|ers)\b|\bboiler\b|\bradiators?\b|\bcold\b|\bfreez\w*|\bdraught\w*/],
  ["electrical", /\belectric\w*|\bsockets?\b|\bwir(e|es|ing)\b|\bfuse\w*|\bshock\b|\bspark\w*/],
  ["structure", /\bceiling\b|\bcrack\w*|\bcollaps\w*|\bchimney\b|\broof\b|\bsag\w*|\bbulg\w*|\bplaster\w*/],
  ["falls", /\bstairs?\w*|\btrip\w*|\bslip\w*|\bfall(s|ing|en)?\b|\bfell\b|\bbann?ister\b|\bhandrail\b|\brailings?\b|\bbalcony\b|\bfloorboards?\b|\bsteps?\b|\buneven\b/],
  ["hygiene", /\brats?\b|\bmice\b|\bmouse\b|\bcockroach\w*|\bbed ?bugs?\b|\bpests?\b|\binfest\w*|\bsewage\b|\bdrains?\b|\btoilet\b|\bloo\b|\bshower\b|\bbath\b|\bsink\b/],
  ["heat", /\boverheat\w*|\btoo hot\b|\bboiling\b|\bheatwave\b|\bsweltering\b/],
  ["other", /\bgas\b|\bcarbon monoxide\b|\bfumes\b|\bno water\b|\bleak\w*|\block\b|\bwindow\b|\bdoor\b|\basbestos\b/],
];

const clean = (t: string) => t.toLowerCase().replace(/[’']/g, "").replace(/\s+/g, " ");
/** Only clear, direct denials are ignored, so that a stray "no" can't hide a real danger. */
const denied = (t: string, at: number) => /\b(no|not|isnt|without|never had|dont have)( any| a| the)? (smell(s)? of |signs? of |issues? with )?$/.test(t.slice(Math.max(0, at - 30), at));

// Elsewhere "no" is often the danger itself: no smoke alarm, not breathing well.
const DENIABLE = new Set(["Gas or fumes", "Electrical danger", "Could collapse", "Sewage or no toilet", "Flood or major leak"]);

export function signs(text: string): Sign[] {
  const t = clean(text), found: Sign[] = [];
  for (const [list, danger] of [[DANGER, true], [RISK, false]] as const)
    for (const [label, re] of list) {
      // Overlapping matches too: "no gas smell upstairs, but gas leaking in the kitchen" must still count.
      const all = new RegExp(re.source, "g");
      for (let m = all.exec(t); m; all.lastIndex = m.index + 1, m = all.exec(t)) {
        if (DENIABLE.has(label) && denied(t, m.index)) continue;
        found.push({ label, phrase: m[0].trim().slice(0, 60), danger });
        break;
      }
    }
  return found;
}

export const hazardOf = (text: string): string | null => HAZARD.find(([, re]) => re.test(clean(text)))?.[0] ?? null;

export const LEVELS = ["neither", "significant", "emergency"] as const;
/** The lowest level the safety rules allow: they can raise the model's answer, never lower it. */
export function floor(text: string): number {
  const s = signs(text);
  if (s.some((x) => x.danger)) return 2;
  if (s.length) return hazardOf(text) ? 2 : 1;
  return 0;
}

export type Weights = { vocab: Record<string, [number, number, number]>; bias: [number, number, number]; emergencyAt: number; neitherAt: number };
export function probabilities(w: Weights, text: string): [number, number, number] {
  const f = features(text).filter((x) => Object.hasOwn(w.vocab, x));
  const norm = Math.sqrt(f.length) || 1;
  const z = w.bias.map((b, k) => b + f.reduce((s, x) => s + w.vocab[x][k] / norm, 0));
  const top = Math.max(...z), e = z.map((x) => Math.exp(x - top)), sum = e.reduce((a, b) => a + b);
  return e.map((x) => x / sum) as [number, number, number];
}
export function learned(w: Weights, text: string): number {
  const p = probabilities(w, text);
  return p[2] >= w.emergencyAt ? 2 : p[0] >= w.neitherAt ? 0 : 1;
}
