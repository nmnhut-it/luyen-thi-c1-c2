// Reviews a student's text: pattern rules and spelling first, then the grammar model, then one suggestion per changed
// stretch, with its position in the student's own text and a Vietnamese reason. `tag` runs the model (see gector.js);
// without it only the rules and the word list are used. Guesses about the content are dropped (isTrusted).
import { correctWords, isClitic, joinWords, splitWords, wordSpans } from './gector.js';
import { applyHits, findRuleHits } from './rules.js';
import { explain } from './explain.js';
import { PAST_SIGN, tenseOf } from './rules_tools.js';
import { BE, FUNCTION_WORDS, PARTICLES, PAST_MODALS } from './wordlists.js';
import { american, isTypo, sharedStem } from './similar.js';
import { misspellings } from './spelling.js';

const SPELLING_WHY = 'Từ này viết sai chính tả. Bên cạnh là từ gần giống nhất.';
const MAYBE_NAME_WHY = 'Nếu đây không phải tên riêng, từ này viết sai chính tả.';
const CAPITAL_WHY = 'Tên riêng, tên các ngày và các tháng viết hoa chữ cái đầu.';
const NOT_IN_LIST_WHY = 'Từ điển không có từ này. Kiểm tra lại chính tả.';
const ABBREVIATION = /\b(?:mr|mrs|ms|dr|st|vs|etc|e\.g|i\.e|no|p)\.$/i;
const MAX_WORDS = 80;         // longer "sentences" are lists or missing full stops: the model has a length limit
const MIN_WORDS = 3;
const MOVE_REACH = 4;         // "where is the station" → "where the station is"
const PLURAL_SIGNS = /^(these|those|many|few|several|both|all|some|\d+|two|three|four|five|six|seven|eight|nine|ten)$/;
const PROPER = /^(i|english|vietnamese|viet|vietnam|nam|asia|asian|asean|american|america|british|england|chinese|china|japanese|japan|korean|korea|french|france|european|europe|australia|australian|hanoi|ha|noi|ho|chi|minh|hue|christmas|tet|(mon|tues|wednes|thurs|fri|satur|sun)day|january|february|march|april|may|june|july|august|september|october|november|december|mr|mrs|ms)$/i;
const CONTENT_SWAPS = ['say tell speak talk', 'make do', 'learn study teach', 'borrow lend', 'look see watch', 'fun funny', 'win beat', 'rise raise', 'job work', 'travel trip', 'person people', 'child children', 'house home', 'big large'].map((s) => s.split(' '));

/** Sentences with their position: [{ start, text }]. A line break always ends a sentence. */
export function splitSentences(text) {
  const out = [];
  let from = 0;
  const push = (to) => {
    const raw = text.slice(from, to);
    if (raw.trim()) out.push({ start: from + raw.length - raw.trimStart().length, text: raw.trim() });
    from = to;
  };
  for (const m of text.matchAll(/[.!?]+["”’)]*(?=\s|$)|\n+/g)) {
    const end = m.index + m[0].length;
    if (m[0][0] === '.' && ABBREVIATION.test(text.slice(from, end))) continue;
    push(end);
  }
  push(text.length);
  return out;
}

/** Longest-common-subsequence diff: [{ i1, i2, j1, j2 }] for every stretch where the word lists differ. */
export function diffWords(a, b) {
  const len = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) len[i][j] = a[i] === b[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  const same = (i, j) => i < a.length && j < b.length && a[i] === b[j];
  const out = [];
  let [i, j] = [0, 0];
  while (i < a.length || j < b.length) {
    if (same(i, j)) { i += 1; j += 1; continue; }
    const [i1, j1] = [i, j];
    while ((i < a.length || j < b.length) && !same(i, j)) {
      if (j >= b.length || (i < a.length && len[i + 1][j] >= len[i][j + 1])) i += 1; else j += 1;
    }
    out.push({ i1, i2: i, j1, j2: j });
  }
  return out;
}

/** A word that is taken out and put back a few words later is one change of word order, not two mistakes. */
function joinMoves(changes, a, b) {
  const removed = (c) => (c.j1 === c.j2 ? a.slice(c.i1, c.i2).join(' ').toLowerCase() : '');
  const added = (c) => (c.i1 === c.i2 ? b.slice(c.j1, c.j2).join(' ').toLowerCase() : '');
  return changes.reduce((out, c) => {
    const last = out[out.length - 1];
    const near = last && !last.moved && c.i1 - last.i2 <= MOVE_REACH;
    const moved = near && ((removed(last) && removed(last) === added(c)) || (added(last) && added(last) === removed(c)));
    if (!moved) return [...out, c];
    return [...out.slice(0, -1), { i1: last.i1, i2: c.i2, j1: last.j1, j2: c.j2, moved: true }];
  }, []);
}

/** One entry per rule hit (with every change that touches it) and one per other change, in text order. */
function stretches(a, b, spans, hits, text) {
  const changes = joinMoves(diffWords(a, b), a, b);
  const shift = (i, atEnd) => i + changes.filter((c) => (atEnd ? c.i2 <= i : c.i2 < i || (c.i2 === i && c.i1 < i))).reduce((n, c) => n + (c.j2 - c.j1) - (c.i2 - c.i1), 0);
  const free = new Set(changes);
  const groups = hits.map((hit) => {
    const own = ownWords(hit, spans, text);
    const g = { hit, own, i1: own.i1, i2: own.i2 };
    changes.filter((c) => c.i1 <= g.i2 && c.i2 >= g.i1).forEach((c) => { free.delete(c); g.i1 = Math.min(g.i1, c.i1); g.i2 = Math.max(g.i2, c.i2); });
    return { ...g, j1: shift(g.i1, false), j2: shift(g.i2, true) };
  });
  return [...neighbours(groups).flatMap((list) => untangle(list, a, b)), ...free].sort((x, y) => x.i1 - y.i1);
}
/** The words a rule hit covers, and those words after the correction. */
function ownWords(hit, spans, text) {
  const i1 = spans.findIndex((s) => s.end > hit.start);
  const i2 = spans.filter((s) => s.start < hit.end).length;
  return { i1, i2, words: splitWords(text.slice(spans[i1].start, hit.start) + hit.replacement + text.slice(hit.end, Math.max(hit.end, spans[i2 - 1].end))) };
}
/** Groups that share changed words, as lists. */
const neighbours = (groups) => groups.reduce((out, g) => {
  const last = out[out.length - 1];
  if (last && last[last.length - 1].i2 > g.i1) last.push(g); else out.push([g]);
  return out;
}, []);
/** Mistakes side by side ("recieved alot", "by give advices") share one changed stretch. If the corrections of the rules are
    still there, every mistake gets its own words back; else they become one suggestion with all the reasons. */
function untangle(list, a, b) {
  const [i1, i2] = [Math.min(...list.map((g) => g.i1)), Math.max(...list.map((g) => g.i2))];
  const [j1, j2] = [Math.min(...list.map((g) => g.j1)), Math.max(...list.map((g) => g.j2))];
  const parts = [];
  let [i, j] = [i1, j1];
  const between = (toI, toJ) => {   // false when words were only added or only taken out: those are shown with their neighbour
    const same = a.slice(i, toI).join(' ') === b.slice(j, toJ).join(' ');
    if (!same) parts.push({ i1: i, i2: toI, j1: j, j2: toJ });
    return same || (toI > i && toJ > j);
  };
  const isSplit = list.every(({ hit, own }) => {
    const at = placeOf(own.words, b, j, j2);
    if (at < 0 || !between(own.i1, at)) return false;
    [i, j] = [own.i2, at + own.words.length];
    return parts.push({ hit, i1: own.i1, i2: own.i2, j1: at, j2: j });
  }) && between(i2, j2);
  return isSplit ? parts : [{ hit: { why: [...new Set(list.map((g) => g.hit.why))].join(' ') }, i1, i2, j1, j2 }];
}
/** Where `words` stand in b between two places, or -1. */
function placeOf(words, b, from, to) {
  for (let at = from; at + words.length <= to; at++) if (words.every((w, k) => b[at + k] === w)) return at;
  return -1;
}

const isWord = (w) => /[\p{L}\p{N}]/u.test(w);
/** Keeps changes of grammar; drops changes of content, punctuation and capital letters the model only guesses at. */
export function isTrusted({ del, ins, prev, next, first, moved }, verbs) {
  if (moved) return true;
  const all = [...del, ...ins];
  if (!all.some(isWord) || all.some((w) => /\d/.test(w))) return false;
  if (joinWords(del).toLowerCase() === joinWords(ins).toLowerCase()) return first ? /^\p{Lu}/u.test(ins[0]) : del.every((w, i) => w === ins[i] || PROPER.test(w));
  const [from, to] = [del.map((w) => w.toLowerCase()), ins.map((w) => w.toLowerCase())];
  if (isBadEdit(from, to, prev, next, verbs) || isTaste(from, to, prev, next, verbs)) return false;
  if (from.length === 1 && to.length === 1 && verbs.baseOf(from[0]) && verbs.baseOf(from[0]) === verbs.baseOf(to[0])) return true;   // like → likes
  const lost = from.filter((w) => isWord(w) && !FUNCTION_WORDS.has(w) && !to.includes(w));
  const added = to.filter((w) => isWord(w) && !FUNCTION_WORDS.has(w) && !from.includes(w));
  if (!lost.length && !added.length) return true;
  if (lost.length !== 1 || added.length !== 1) return false;
  if (from.length > 1 && !agreesWith(from, prev)) return false;
  return american(lost[0]) !== american(added[0]) && isSameWord(lost[0], added[0], verbs);
}
/** Edits that never help: a word twice ("the the"), "a uniforms", a lost particle, "we are taking" without its be. */
function isBadEdit(from, to, prev, next, verbs) {
  const after = (next[0] || '').toLowerCase();
  if (!to.length) return PARTICLES.includes(from.join(' ')) || (BE.includes(from.join(' ')) && !verbs.tagsOf(after).includes('VB'));
  const line = [(prev[prev.length - 1] || '').toLowerCase(), ...to, after];
  return line.some((w, i) => i > 0 && isWord(w) && (w === line[i - 1] || (/^an?$/.test(line[i - 1]) && from.some((x) => w === `${x}s`))));
}
const NOW = /^(now|moment|present|currently|look|listen|while|when|today)$/i;
const OWNERS = /^(my|your|his|her|its|our|their)$/;
const FOR_WHOM = /^(important|useful|good|bad|necessary|helpful|easy|hard|difficult|possible|interesting)$/i;
/** Prepositions that are all right after a feeling: "surprised at the news" stays. */
const FELT_WITH = { surprised: 'at by', shocked: 'at by', amazed: 'at by', disappointed: 'with by in at', satisfied: 'with by', annoyed: 'at with by about', bored: 'with of by', tired: 'of from', excited: 'about by', worried: 'about by', confused: 'about by' };
/** Both ways are right, so the student keeps their own: "it rained" → "it was raining", "important for me" → "important to me",
    "my" → "a", "will" → "would" in a sentence without a past form, "excited to see" → "excited about seeing". */
function isTaste(from, to, prev, next, verbs) {
  const isPastForm = (w) => PAST_SIGN.test(w) || (verbs.tagsOf(w.toLowerCase()).includes('VBD') && !verbs.tagsOf(w.toLowerCase()).includes('VB'));
  if (from.length === 1 && PAST_MODALS[from[0]] === to.join(' ')) return ![...prev, ...next].some(isPastForm);
  const goesOn = from.length === 1 && to.length === 2 && BE.includes(to[0]) && verbs.tagsOf(to[1]).includes('VBG') && verbs.baseOf(from[0]) === verbs.baseOf(to[1]);
  if (goesOn) return ![...prev, ...next].some((w) => NOW.test(w));
  if (OWNERS.test(from.join(' ')) && /^(a|an|the)$/.test(to.join(' '))) return true;
  const feeling = FELT_WITH[(prev[prev.length - 1] || '').toLowerCase()]?.split(' ');
  if (feeling && from[0] === 'to') return verbs.tagsOf(to[to.length - 1] || '').includes('VBG');
  if (feeling && feeling.includes(from.join(' '))) return true;
  return from.join(' ') === 'for' && to.join(' ') === 'to' && FOR_WHOM.test(prev[prev.length - 1] || '');
}
/** Two words changed at once ("problem is" → "problems are") is believable only when a word before asks for it. */
const agreesWith = (from, prev) => from[0] === 'to' || from[0] === 'more' || PLURAL_SIGNS.test((prev[prev.length - 1] || '').toLowerCase());
function isSameWord(x, y, verbs) {
  const base = verbs.baseOf(x);
  return (!!base && base === verbs.baseOf(y)) || sharedStem(x, y) || CONTENT_SWAPS.some((set) => set.includes(x) && set.includes(y)) || isTypo(x, y);
}
/** For showing: an added or removed word comes with the word before it (after a comma: the word that follows), and "n't", "'s" stay with their word. */
function widen(c, a, b) {
  const w = { ...c };
  if (w.i1 === w.i2 || w.j1 === w.j2) {
    if (w.i1 > 0 && w.j1 > 0 && isWord(a[w.i1 - 1])) { w.i1 -= 1; w.j1 -= 1; } else if (w.i2 < a.length && w.j2 < b.length) { w.i2 += 1; w.j2 += 1; }
  }
  if (w.i1 > 0 && w.j1 > 0 && (isClitic(a[w.i1]) || isClitic(b[w.j1]))) { w.i1 -= 1; w.j1 -= 1; }
  if (isClitic(a[w.i2]) && a[w.i2] === b[w.j2]) { w.i2 += 1; w.j2 += 1; }
  return w;
}

function toSuggestion(c, { spans, a, b, sentence, verbs }) {
  const change = { del: a.slice(c.i1, c.i2), ins: b.slice(c.j1, c.j2), prev: b.slice(0, c.j1), next: b.slice(c.j2), first: c.i1 === 0, moved: c.moved };
  if (!c.hit && !isTrusted(change, verbs)) return null;
  const w = widen(c, a, b);
  const [start, end] = [spans[w.i1].start, spans[w.i2 - 1].end];
  const original = sentence.text.slice(start, end);
  const replacement = joinWords(b.slice(w.j1, w.j2));
  if (original === replacement) return null;
  return { start: sentence.start + start, end: sentence.start + end, original, replacement, why: c.hit ? c.hit.why : explain(change, verbs) };
}

function spellingWhy({ original, replacement, maybeName }) {
  if (original.toLowerCase() === replacement.toLowerCase()) return CAPITAL_WHY;
  return maybeName ? MAYBE_NAME_WHY : SPELLING_WHY;
}
/** Where the words a rule corrected stand in the corrected sentence: [{ from, to }], counted in words. */
function ruleWords(hits, fixed) {
  const spans = wordSpans(fixed);
  let shift = 0;
  return hits.map((h) => {
    const start = h.start + shift;
    const end = start + h.replacement.length;
    shift += h.replacement.length - (h.end - h.start);
    return { certain: h.certain, from: spans.findIndex((s) => s.end > start), to: spans.filter((s) => s.start < end).length };
  }).filter((r) => r.certain && r.to > r.from);
}
/** The model must not bend what a rule corrected ("what time you get up" stays). Only another tense may pass, in a text about the past. */
function keepRuleWords(before, after, { kept, verbs, isPastText }) {
  const isPast = (c) => isPastText && c.i2 - c.i1 === 1 && c.j2 - c.j1 === 1 && verbs.tagsOf(after[c.j1].toLowerCase()).includes('VBD') && verbs.baseOf(after[c.j1].toLowerCase()) === verbs.baseOf(before[c.i1].toLowerCase());
  const out = [];
  let at = 0;
  diffWords(before, after).forEach((c) => {
    const undone = kept.some((k) => c.i1 < k.to && c.i2 > k.from) && !isPast(c);
    out.push(...after.slice(at, c.j1), ...(undone ? before.slice(c.i1, c.i2) : after.slice(c.j1, c.j2)));
    at = c.j2;
  });
  return [...out, ...after.slice(at)];
}

/** Pattern rules, then misspelled words outside them. Words without a good guess come separately, as `unknown`. */
function sureHits(text, spans, { verbs, speller, usualTense }) {
  const rules = findRuleHits(text, verbs, usualTense).map((h) => ({ ...h, certain: true }));
  const free = (x) => !rules.some((h) => h.start < x.end && x.start < h.end);
  const wrong = speller ? misspellings(spans, speller).filter(free) : [];
  const fixed = wrong.filter((x) => x.replacement).map((x) => ({ ...x, why: spellingWhy(x) }));
  return { hits: [...rules, ...fixed].sort((x, y) => x.start - y.start), unknown: wrong.filter((x) => !x.replacement).map((x) => ({ ...x, why: NOT_IN_LIST_WHY })) };
}

async function reviewSentence(sentence, { tag, verbs, speller, usualTense }) {
  const spans = wordSpans(sentence.text);
  const { hits, unknown } = sureHits(sentence.text, spans, { verbs, speller, usualTense });
  const a = spans.map((s) => s.word);
  const fixed = applyHits(sentence.text, hits);
  let b = splitWords(fixed);
  if (tag && b.length >= MIN_WORDS && b.length <= MAX_WORDS) b = keepRuleWords(b, await correctWords(b, tag, verbs), { kept: ruleWords(hits, fixed), verbs, isPastText: usualTense === 'past' || PAST_SIGN.test(sentence.text) });
  const found = stretches(a, b, spans, hits, sentence.text).map((c) => toSuggestion(c, { spans, a, b, sentence, verbs })).filter(Boolean);
  const extra = unknown.map((x) => ({ ...x, start: x.start + sentence.start, end: x.end + sentence.start })).filter((x) => !found.some((f) => f.start < x.end && x.start < f.end));
  return [...found, ...extra].sort((x, y) => x.start - y.start);
}

/** 'past' when more sentences are told in the past than in the present. */
function usualTenseOf(sentences) {
  const count = (tense) => sentences.filter((s) => tenseOf(s.text) === tense).length;
  return count('past') > count('present') ? 'past' : 'present';
}

/** @returns {Promise<{start: number, end: number, original: string, replacement: string|null, why: string}[]>} in text order */
export async function reviewText(text, { tag, verbs, speller, onProgress = () => {} }) {
  const sentences = splitSentences(text);
  const usualTense = usualTenseOf(sentences);
  const out = [];
  for (const [i, sentence] of sentences.entries()) {
    out.push(...await reviewSentence(sentence, { tag, verbs, speller, usualTense }));
    onProgress((i + 1) / sentences.length);
  }
  return out;
}

/** The text with one suggestion put in. */
export const applySuggestion = (text, s) => text.slice(0, s.start) + s.replacement + text.slice(s.end);
