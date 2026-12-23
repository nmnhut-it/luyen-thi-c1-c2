// Checks a sentence read aloud: which words had a sound that was not clear. Works on the output of the phoneme model
// (phones.js does the scoring). Only sounds and places where the check proved reliable on Vietnamese speakers are
// reported; vowels and r are never reported, because British and American readings differ. Pure code.
import { DELETED, scorePhones, sequenceScore } from './phones.js';

const VOWELS = new Set('AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW'.split(' '));
/** Below this probability a sound counts as unclear, by place in the word. Chosen on 294 labelled sentences of two
    Vietnamese speakers: about nine in ten words marked with these values had an error an expert also marked. */
const REPORTED = {
  start: { SH: 0.4, TH: 0.3, CH: 0.3, P: 0.2, DH: 0.2 },
  middle: { TH: 0.3, V: 0.3, CH: 0.2, SH: 0.1, K: 0.1, L: 0.1, S: 0.05 },
  end: { V: 0.5, TH: 0.5, T: 0.4, L: 0.4, F: 0.4, CH: 0.4, SH: 0.4, JH: 0.4, Z: 0.3, S: 0.2, P: 0.2, K: 0.1, N: 0.1, D: 0.02 },
};
const WEAK_WORDS = new Set('the a an and of to at it that was his as is with for'.split(' '));   // said fast and weakly by everybody
const CLEAR_SOUND = 0.5;
const MIN_CLEAR_SHARE = 0.45;   // below this the recording does not match the sentence
const MAX_REPORTED = 3;

/** For words with several dictionary readings, the one that fits the recording best. */
function pickReadings(logp, words, blank) {
  const chosen = words.map((w) => w.readings[0]);
  let best = sequenceScore(logp, chosen.flat(), blank);
  words.forEach((w, i) => w.readings.slice(1).forEach((reading) => {
    const old = chosen[i];
    chosen[i] = reading;
    const score = sequenceScore(logp, chosen.flat(), blank);
    if (score > best) best = score; else chosen[i] = old;
  }));
  return chosen;
}
function placeOf(names, i) {
  if (names.slice(i + 1).every((p) => !VOWELS.has(p))) return 'end';
  return i === 0 ? 'start' : 'middle';
}
/** "it takes" is said with one t: the same sound across two words is not reported. */
const isMerged = (name, nextWord) => nextWord?.[0] === name;

/**
 * @param {Float64Array[]} logp log-probabilities per frame
 * @param {{text: string, readings: number[][]}[]} words the sentence, each word with its possible readings (symbol ids)
 * @param {{names: string[], blank: number}} symbols
 * @returns {{heard: boolean, weak: {word: number, sound: string, place: string, missing: boolean, prob: number}[]}}
 */
export function checkReading(logp, words, { names, blank }) {
  const chosen = pickReadings(logp, words, blank);
  const alternatives = names.map((_, i) => i).filter((i) => i !== blank && !names[i].startsWith('['));
  const scores = scorePhones(logp, chosen.flat(), blank, alternatives);
  const share = scores.filter((s) => s.prob >= CLEAR_SOUND).length / Math.max(1, scores.length);
  if (share < MIN_CLEAR_SHARE) return { heard: false, weak: [] };
  const weak = [];
  let at = 0;
  chosen.forEach((reading, w) => {
    const sounds = reading.map((id) => names[id]);
    const next = chosen[w + 1]?.map((id) => names[id]);
    const found = sounds.map((sound, i) => ({ word: w, sound, place: placeOf(sounds, i), missing: scores[at + i].other === DELETED, prob: scores[at + i].prob, last: i === sounds.length - 1 }))
      .filter((x) => !VOWELS.has(x.sound) && x.prob < (REPORTED[x.place][x.sound] ?? 0) && !WEAK_WORDS.has(words[w].text.toLowerCase()) && !(x.last && isMerged(x.sound, next)));
    if (found.length) weak.push(found.reduce((a, b) => (b.prob < a.prob ? b : a)));
    at += reading.length;
  });
  return { heard: true, weak: weak.sort((a, b) => a.prob - b.prob).slice(0, MAX_REPORTED).sort((a, b) => a.word - b.word) };
}
