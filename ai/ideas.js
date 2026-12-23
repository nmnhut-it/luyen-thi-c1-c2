// Which ideas a text mentions: every piece of the text is compared with example sentences for each idea (a "point"), and
// counts only for the point it is closest to, so one general sentence cannot tick several boxes. `vectors(texts)` turns
// texts into unit vectors with the small meaning model (worker.js).
const MIN_WORDS = 3;
const LONG_SENTENCE = 14;       // spoken sentences run on: a long one is also compared in two halves
const BATCH = 8;

const wordCount = (s) => s.trim().split(/\s+/).filter(Boolean).length;
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);

/** Sentences, and for long ones also the parts around commas and linking words. */
export function piecesOf(text) {
  const sentences = text.split(/\n+/).flatMap((line) => line.match(/[^.!?]+[.!?]*/g) || []).map((s) => s.trim()).filter((s) => wordCount(s) >= MIN_WORDS);
  return sentences.flatMap((s) => {
    if (wordCount(s) <= LONG_SENTENCE) return [s];
    const parts = s.split(/[,;:]\s+|\s+(?=(?:and|but|because|so|when|if|although|which)\s)/i).filter((p) => wordCount(p) > MIN_WORDS);
    return parts.length > 1 ? [s, ...parts] : [s];
  });
}

/**
 * @param {{ text: string, points: { en: string, examples: string[] }[], cut: number }} data
 * @returns {Promise<{ covered: boolean, score: number }[]>} one entry per point
 */
export async function coveredPoints({ text, points, cut }, vectors, step = () => {}) {
  const pieces = piecesOf(text);
  const examples = points.flatMap((p, i) => [p.en, ...p.examples].map((sentence) => ({ i, sentence })));
  const all = [...examples.map((x) => x.sentence), ...pieces];
  const found = [];
  for (let at = 0; at < all.length; at += BATCH) {
    found.push(...await vectors(all.slice(at, at + BATCH)));
    step(Math.min(1, (at + BATCH) / all.length));
  }
  const best = points.map(() => 0);
  found.slice(examples.length).forEach((piece) => {
    const scores = points.map((_, i) => Math.max(...examples.map((x, k) => (x.i === i ? dot(piece, found[k]) : -1))));
    const top = scores.indexOf(Math.max(...scores));
    best[top] = Math.max(best[top], scores[top]);
  });
  return best.map((score) => ({ covered: score >= cut, score }));
}
