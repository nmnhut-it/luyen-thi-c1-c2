// Scores how clearly each expected sound was said, from the frame-by-frame output of the phoneme model.
//
// For every expected sound the likelihood of the expected sequence is compared with the same sequence where that one
// sound is replaced by another, or left out. No time alignment is needed. The formulas are checked against a full
// recount in tests/phones.test.mjs. Input: log-probabilities, one Float64Array per frame. Pure code, no browser APIs.
const NEG = -1e30;
const DELETED = -1;

function logAdd(a, b) {
  if (a < b) [a, b] = [b, a];
  return b <= NEG ? a : a + Math.log1p(Math.exp(b - a));
}

/** Turns the model's flat logits (frames × symbols) into one row of log-probabilities per frame. */
export function logProbs(logits, symbols) {
  const rows = [];
  for (let at = 0; at < logits.length; at += symbols) {
    const row = Float64Array.from(logits.subarray(at, at + symbols));
    const max = Math.max(...row);
    let sum = 0;
    for (const v of row) sum += Math.exp(v - max);
    const z = max + Math.log(sum);
    rows.push(row.map((v) => v - z));
  }
  return rows;
}

/** The symbol of each state of a CTC sequence: blank, sound, blank, sound, …, blank. */
const statesOf = (seq, blank) => Array.from({ length: 2 * seq.length + 1 }, (_, s) => (s % 2 ? seq[(s - 1) / 2] : blank));
const table = (frames, states) => Array.from({ length: frames }, () => new Float64Array(states).fill(NEG));

/** a[t][s]: log mass of frames 0..t that end in state s. */
function forward(logp, sym) {
  const a = table(logp.length, sym.length);
  a[0][0] = logp[0][sym[0]];
  if (sym.length > 1) a[0][1] = logp[0][sym[1]];
  for (let t = 1; t < logp.length; t++) {
    for (let s = 0; s < sym.length; s++) {
      let v = a[t - 1][s];
      if (s > 0) v = logAdd(v, a[t - 1][s - 1]);
      if (s > 1 && s % 2 && sym[s] !== sym[s - 2]) v = logAdd(v, a[t - 1][s - 2]);
      a[t][s] = v + logp[t][sym[s]];
    }
  }
  return a;
}

/** b[t][s]: log mass of the frames after t, given state s at frame t. */
function backward(logp, sym) {
  const last = logp.length - 1;
  const n = sym.length;
  const b = table(logp.length, n);
  b[last][n - 1] = 0;
  if (n > 1) b[last][n - 2] = 0;
  for (let t = last - 1; t >= 0; t--) {
    const go = (s) => b[t + 1][s] + logp[t + 1][sym[s]];
    for (let s = 0; s < n; s++) {
      let v = go(s);
      if (s + 1 < n) v = logAdd(v, go(s + 1));
      if (s + 2 < n && s % 2 && sym[s] !== sym[s + 2]) v = logAdd(v, go(s + 2));
      b[t][s] = v;
    }
  }
  return b;
}

/** Log mass that is ready to enter the state of sound i with symbol q at frame t. */
function entering({ a, seq }, i, q, t) {
  if (t === 0) return i === 0 ? 0 : NEG;
  const s = 2 * i + 1;
  const viaBlank = a[t - 1][s - 1];
  return i && seq[i - 1] !== q ? logAdd(viaBlank, a[t - 1][s - 2]) : viaBlank;
}

function withReplaced(ctx, i, q) {
  const { logp, b, seq, blank } = ctx;
  const s = 2 * i + 1;
  const next = seq[i + 1];
  let state = NEG;
  let total = NEG;
  for (let t = 0; t < logp.length; t++) {
    state = logAdd(state, entering(ctx, i, q, t)) + logp[t][q];
    let leave = NEG;
    if (t === logp.length - 1) leave = next === undefined ? 0 : NEG;
    else {
      leave = b[t + 1][s + 1] + logp[t + 1][blank];
      if (next !== undefined && next !== q) leave = logAdd(leave, b[t + 1][s + 2] + logp[t + 1][next]);
    }
    total = logAdd(total, state + leave);
  }
  return total;
}

function withDeleted(ctx, i) {
  const { logp, a, b, seq, blank } = ctx;
  const s = 2 * i + 1;
  const last = logp.length - 1;
  if (seq.length === 1) return logp.reduce((sum, row) => sum + row[blank], 0);
  if (i + 1 === seq.length) return logAdd(a[last][s - 1], a[last][s - 2]);
  const next = seq[i + 1];
  let total = NEG;
  for (let t = 0; t < logp.length; t++) total = logAdd(total, entering(ctx, i, next, t) + logp[t][next] + b[t][s + 2]);
  return total;
}

/**
 * @param {Float64Array[]} logp log-probabilities per frame
 * @param {number[]} seq the expected sounds (symbol ids)
 * @param {number} blank id of the CTC blank
 * @param {number[]} alternatives symbol ids a sound may be mistaken for
 * @returns {{prob: number, other: number, otherProb: number}[]} per sound: how likely it was said as expected, and the
 *   strongest other reading (DELETED = the sound was not heard)
 */
export function scorePhones(logp, seq, blank, alternatives) {
  if (!seq.length || logp.length < seq.length) return seq.map(() => ({ prob: 0, other: DELETED, otherProb: 1 }));
  const sym = statesOf(seq, blank);
  const ctx = { logp, seq, blank, a: forward(logp, sym), b: backward(logp, sym) };
  return seq.map((want, i) => {
    const readings = [...new Set([want, ...alternatives])].map((q) => [q, withReplaced(ctx, i, q)]);
    readings.push([DELETED, withDeleted(ctx, i)]);
    const top = Math.max(...readings.map(([, v]) => v));
    const weights = readings.map(([q, v]) => [q, Math.exp(v - top)]);
    const sum = weights.reduce((n, [, w]) => n + w, 0);
    const other = weights.filter(([q]) => q !== want).reduce((x, y) => (y[1] > x[1] ? y : x));
    return { prob: weights[0][1] / sum, other: other[0], otherProb: other[1] / sum };
  });
}

/** Log likelihood that the frames spell exactly this sequence. */
export function sequenceScore(logp, seq, blank) {
  if (!seq.length) return logp.reduce((sum, row) => sum + row[blank], 0);
  const a = forward(logp, statesOf(seq, blank))[logp.length - 1];
  return logAdd(a[a.length - 1], a[a.length - 2]);
}

export { DELETED };
