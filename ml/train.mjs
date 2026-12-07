// Trains the triage model on ml/train.json only, then scores it on the two held-out sets.
// Thresholds come from cross-validation on the training set; the test sets never touch them.
import { readFileSync, writeFileSync } from "node:fs";
import { features, floor, learned, probabilities, LEVELS } from "../src/lib/triage-core.ts";

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const y = (r) => LEVELS.indexOf(r.label);

function fit(rows) {
  const df = {};
  const X = rows.map((r) => features(r.text));
  X.forEach((f) => f.forEach((w) => (df[w] = (df[w] ?? 0) + 1)));
  const words = Object.keys(df).filter((w) => df[w] >= 2);
  const vocab = Object.fromEntries(words.map((w) => [w, [0, 0, 0]]));
  const w = { vocab, bias: [0, 0, 0] };
  const L2 = 0.002, STEP = 4;
  for (let it = 0; it < 500; it++) {
    const g = {}, gb = [0, 0, 0];
    rows.forEach((r, i) => {
      const p = probabilities(w, r.text), f = X[i].filter((x) => vocab[x]), n = Math.sqrt(f.length) || 1;
      for (let k = 0; k < 3; k++) {
        const d = p[k] - (k === y(r) ? 1 : 0);
        gb[k] += d;
        for (const x of f) (g[x] ??= [0, 0, 0])[k] += d / n;
      }
    });
    for (let k = 0; k < 3; k++) {
      w.bias[k] -= (STEP * gb[k]) / rows.length / 4;
      for (const x of words) vocab[x][k] -= STEP * ((g[x]?.[k] ?? 0) / rows.length + L2 * vocab[x][k]);
    }
  }
  return w;
}

const train = read("train.json");
// Shuffle with a fixed seed, then 5-fold out-of-fold probabilities.
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const rows = train.map((r) => [rnd(), r]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const oof = rows.map(() => null);
for (let k = 0; k < 5; k++) {
  const w = fit(rows.filter((_, i) => i % 5 !== k));
  rows.forEach((r, i) => { if (i % 5 === k) oof[i] = probabilities(w, r.text); });
}
// Catch 95% of training emergencies; call "neither" only where at most 3% of urgent reports would be dropped.
const at = (v, q) => [...v].sort((a, b) => a - b)[Math.floor(q * v.length)];
const emergencyAt = at(rows.flatMap((r, i) => (y(r) === 2 ? [oof[i][2]] : [])), 0.05);
const neitherAt = at(rows.flatMap((r, i) => (y(r) > 0 ? [oof[i][0]] : [])), 0.97);
const w = { ...fit(rows), emergencyAt, neitherAt };
for (const x in w.vocab) w.vocab[x] = w.vocab[x].map((v) => +v.toFixed(3));
w.bias = w.bias.map((v) => +v.toFixed(3));
writeFileSync(new URL("../src/lib/triage-weights.json", import.meta.url), JSON.stringify(w));

const methods = { rules: (t) => floor(t), model: (t) => learned(w, t), shipped: (t) => Math.max(floor(t), learned(w, t)) };
const out = { trainedOn: train.length, sets: {} };
for (const [name, f] of [["government", "test_gov.json"], ["independent", "test_independent.json"]]) {
  const set = read(f);
  out.sets[name] = { n: set.length };
  for (const [m, predict] of Object.entries(methods)) {
    const grid = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (const r of set) grid[y(r)][predict(r.text)]++;
    const sum = (a) => a.reduce((x, z) => x + z);
    out.sets[name][m] = {
      grid, // rows: true neither, significant, emergency; columns: suggested
      emergencies: sum(grid[2]), emergenciesMissed: grid[2][0] + grid[2][1],
      urgent: sum(grid[1]) + sum(grid[2]), calledNeither: grid[1][0] + grid[2][0],
      falseAlarms: grid[0][1] + grid[0][2], routine: sum(grid[0]), correct: grid[0][0] + grid[1][1] + grid[2][2],
    };
  }
}
writeFileSync(new URL("../src/lib/triage-results.json", import.meta.url), JSON.stringify(out, null, 1));
for (const [n, s] of Object.entries(out.sets)) for (const m of Object.keys(methods)) console.log(n, s.n, m, JSON.stringify(s[m]));
