// Finds misspelled words and offers the most likely right one. The word list (words.txt) has one line per class, common
// words first; then a line of words that are known but never offered, a line of names, and a line of names that always need their
// capital letter. Pure code, no browser APIs.
const LONG_WORD = 6;            // shorter words are only compared with words one letter away
const VERY_LONG_WORD = 8;
const COMMON_CLASSES = 5;       // a wrong first letter is only looked for among these
const LETTERS = [...'abcdefghijklmnopqrstuvwxyz'];
const SMALL_WORDS = 'the and with every each some many from this that for not my in on at to of do is a'.split(' ');
const MIN_LETTERS = 3;
/** Lower is likelier. The class of a word (0–7) is added, so a common word wins when the letters fit equally well. */
const COST = { edit: 10, sameSound: -4, otherEnding: 4, swapped: -1, otherStart: 5, mostUsed: -6, mostUsedSwapped: -6 };

/** Letters added, missing, wrong or swapped between two words; stops counting above `limit`. */
export function editDistance(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let [older, old] = [[], Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(old[j] + 1, row[j - 1] + 1, old[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], older[j - 2] + 1);
    }
    if (Math.min(...row) > limit) return limit + 1;
    [older, old] = [old, row];
  }
  return old[b.length];
}

/** The consonants of a word, doubled letters once: a rough picture of how it sounds. */
const skeleton = (w) => w[0] + w.slice(1).replace(/ph/g, 'f').replace(/[ck]/g, 'k').replace(/z/g, 's').replace(/[aeiouywh]/g, '').replace(/(.)\1+/g, '$1');
const isSwap = (a, b) => a.length === b.length && [...a].sort().join('') === [...b].sort().join('');

export class Speller {
  constructor(text) {
    const lines = text.split('\n').map((l) => l.split(' '));
    this.capitals = new Set(lines.pop());
    this.names = new Set(lines.pop());
    this.classOf = new Map(lines.flatMap((words, c) => words.map((w) => [w, c])));
    this.offered = Object.fromEntries(LETTERS.map((l) => [l, []]));
    lines.slice(0, -1).flat().forEach((w) => this.offered[w[0]].push(w));
  }
  isKnown(word) {
    return this.classOf.has(word.toLowerCase());
  }
  /** A name without its capital letter: "sunday". Names that are also ordinary words (may, mark) do not count. */
  needsCapital(word) {
    return this.capitals.has(word) || (this.names.has(word) && !this.classOf.has(word));
  }
  /** A capital at the start of a sentence may belong to a name the list does not have. Only clear slips count there:
      swapped letters ("Becuase"), or a long word that is almost an everyday one ("Goverment"). */
  isClearSlip(word, right) {
    if (!right) return false;
    if (isSwap(word, right)) return true;
    return word.length >= LONG_WORD && this.classOf.get(right) < COMMON_CLASSES && (editDistance(word, right, 1) <= 1 || skeleton(word) === skeleton(right));
  }
  /** How badly a candidate fits; Infinity when it is too far away. */
  cost(word, sound, candidate) {
    const limit = [1, 2, 3][(word.length >= LONG_WORD) + (word.length >= VERY_LONG_WORD)];
    const edits = editDistance(word, candidate, limit);
    if (edits > limit) return Infinity;
    const other = skeleton(candidate);
    const alike = other === sound;
    if (edits === 3 && !(alike && candidate.at(-1) === word.at(-1) && this.classOf.get(candidate) < COMMON_CLASSES)) return Infinity;   // "imidiatly"
    if (edits === 2 && !alike && (word.length < VERY_LONG_WORD || editDistance(other, sound, 1) > 1)) return Infinity;
    const group = this.classOf.get(candidate) || COST.mostUsed;
    const swapped = isSwap(word, candidate) ? COST.swapped + (group < 0 ? COST.mostUsedSwapped : 0) : 0;
    return edits * COST.edit + group + swapped + (alike ? COST.sameSound : 0) + (candidate.at(-1) === word.at(-1) ? 0 : COST.otherEnding);
  }
  /** The likeliest right spelling, or '' when nothing is close enough. */
  suggest(word) {
    const w = word.toLowerCase();
    const plural = w.replace(/ys$/, 'ies');
    if (plural !== w && this.isKnown(plural)) return plural;       // "familys"
    const sound = skeleton(w);
    const otherStart = [w.slice(1), w[1] + w[0] + w.slice(2), ...LETTERS.flatMap((l) => [l + w, l + w.slice(1)])].filter((c) => c[0] !== w[0] && this.classOf.get(c) < COMMON_CLASSES);
    const scored = [...this.offered[w[0]].map((c) => [this.cost(w, sound, c), c]), ...otherStart.map((c) => [this.cost(w, sound, c) + COST.otherStart, c])];
    const [cost, best] = scored.reduce((a, b) => (b[0] < a[0] ? b : a), [Infinity, '']);
    return cost < Infinity ? best : this.otherVowel(w, sound) || this.apart(w);
  }
  /** A long everyday word whose first letter is wrong too: "inviroment". */
  otherVowel(w, sound) {
    if (w.length < VERY_LONG_WORD) return '';
    const near = LETTERS.flatMap((l) => this.offered[l]).filter((c) => this.classOf.get(c) < COMMON_CLASSES && editDistance(w, c, 2) <= 2 && editDistance(skeleton(c).slice(1), sound.slice(1), 1) <= 1);
    return near.sort((a, b) => editDistance(w, a, 2) - editDistance(w, b, 2))[0] || '';
  }
  /** Two everyday words without the space: "inmany" → "in many". */
  apart(w) {
    const first = SMALL_WORDS.find((x) => w.startsWith(x) && w.length - x.length >= MIN_LETTERS && this.classOf.get(w.slice(x.length)) < COMMON_CLASSES);
    return first ? `${first} ${w.slice(first.length)}` : '';
  }
}

const NOT_CHECKED = /[^a-z]/;      // names, numbers, words with accents
const capital = (w) => w[0].toUpperCase() + w.slice(1);

/** What is wrong with one word: { replacement, maybeName }, replacement null when there is no good guess; null when nothing is
    wrong. `maybeName`: it starts the sentence with a capital, so it could also be a name the list does not have. */
function checkWord(word, isFirst, speller) {
  const plain = isFirst ? word[0].toLowerCase() + word.slice(1) : word;
  if (plain.length < MIN_LETTERS || NOT_CHECKED.test(plain)) return null;
  if (plain === word && speller.needsCapital(plain)) return { replacement: capital(plain) };
  if (speller.isKnown(plain) || speller.names.has(plain)) return null;
  const right = speller.suggest(plain) || null;
  if (plain === word) return { replacement: right };
  return speller.isClearSlip(plain, right) ? { replacement: capital(right), maybeName: !isSwap(plain, right) } : null;
}
/** Misspelled words of a sentence: [{ start, end, original, replacement, maybeName }]. */
export function misspellings(spans, speller) {
  return spans.map(({ word, start, end }, i) => ({ start, end, original: word, wrong: checkWord(word, i === 0, speller) }))
    .filter((x) => x.wrong).map(({ wrong, ...x }) => ({ ...x, ...wrong }));
}
