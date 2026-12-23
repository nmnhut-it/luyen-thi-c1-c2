// Finds what a student said for the blank of a sentence. The student reads the sentence, or some words before and after the blank.
// The page knows these words, so the speech model is led through them and only has to listen for the missing part. A student who
// says only the answer is understood too, but far less often. Measured by blank_bench.mjs in the bench folder (see its README.md).
import { american } from './similar.js';

const START = 1, END = 2;                 // the model's own marks for the start and end of a text
const RATE = 16000;
const PIECES_PER_SECOND = 7;
const MIN_PIECES = 10;
const PIECES_PER_WORD = 3;                // of an answer …
const PIECES_AFTER = 7;                   // … and the few words after it that show where it ends
const SECONDS_PER_WORD = 0.22;            // nobody reads faster: a recording this long holds the whole sentence
/** The accepted answer is taken when it is at most this much less likely (log) than what the model wrote by itself. Chosen on two
    Vietnamese speakers: 108 of 122 right answers are found, and 14 of 234 other forms of the word pass as right. */
const FIT_MARGIN = 2;
const MOST_TRIED = 4;                     // accepted answers compared with the recording; each costs time
const BLANK = '___';

const wordsOf = (text) => text.replace(/[^\p{L}\p{N}'’\-\s]/gu, ' ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
const plain = (word) => word.toLowerCase().replace(/[’']/g, '');
/** { before, after }: the text on both sides of the blank. */
export function sidesOf(sentence) {
  const [before = '', after = ''] = sentence.replace(/\s+/g, ' ').split(BLANK);
  return { before: before.trim(), after: after.trim() };
}
/** How many words two lists share, in the same order. */
function shared(a, b) {
  let row = new Array(b.length + 1).fill(0);
  a.forEach((x) => { const next = [0]; b.forEach((y, j) => next.push(x === y ? row[j] + 1 : Math.max(row[j + 1], next[j]))); row = next; });
  return row[b.length];
}
/** The place where the read part begins or ends: heard words speak for a piece of the text, words not heard against it. */
function bestPiece(pieces, said) {
  const points = pieces.map((words) => 2 * shared(words.map((w) => plain(wordsOf(w).join(''))), said) - words.length);
  const top = Math.max(0, ...points);
  return top ? pieces[points.indexOf(top)].join(' ') : '';
}
/** The part of the sentence that was read, on both sides of the blank. `heard`: a first plain transcription.
    Both sides are empty when the student said only the answer. */
export function partRead(heard, { before, after }) {
  const said = wordsOf(heard).map(plain);
  const [left, right] = [before, after].map((text) => text.split(' ').filter(Boolean));
  return { before: bestPiece(left.map((_, i) => left.slice(i)), said), after: bestPiece(right.map((_, i) => right.slice(0, right.length - i)), said) };
}
/** The model went on after the known beginning; the answer ends where the known text goes on. `length`: words of the answer,
    for the case that the next words were misheard. */
export function answerPart(text, after, length) {
  const said = wordsOf(text);
  const [first, second] = wordsOf(after).map(plain);
  if (!first) return said.join(' ');
  const at = said.findIndex((w, i) => i > 0 && plain(w) === first);
  const later = second ? said.findIndex((w, i) => i > 1 && plain(w) === second) - 1 : -1;
  const end = at > 0 ? at : later > 0 ? later : length;
  return said.slice(0, end).join(' ');
}
/** The model writes American spelling and guesses hyphens. A student who said the right word gets the spelling of the answer. */
export function fitSpelling(said, accepted) {
  const key = (text) => wordsOf(text.replace(/-/g, ' ')).map((w) => american(plain(w))).join('');
  return accepted.find((a) => key(a) === key(said));
}
const put = ({ before, after }, answer) => `${[before, before ? answer : answer.charAt(0).toUpperCase() + answer.slice(1)].filter(Boolean).join(' ')}${/^[\p{L}\p{N}(“"‘]/u.test(after) ? ' ' : ''}${after}`;

function logProb({ data, dims: [, , size] }, row, id) {
  const line = data.subarray(row * size, (row + 1) * size);
  let max = -Infinity;
  for (const v of line) if (v > max) max = v;
  let sum = 0;
  for (const v of line) sum += Math.exp(v - max);
  return line[id] - max - Math.log(sum);
}

/** The speech model with the two extra questions this file needs. Parts come from transformers.js. */
export class BlankListener {
  constructor({ model, tokenizer, processor, Tensor }) { Object.assign(this, { model, tokenizer, processor, Tensor }); }
  ids(text) { return [START, ...(text ? this.tokenizer.encode(text, { add_special_tokens: false }) : [])]; }
  tensor(ids) { return new this.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]); }
  /** The recording goes through the first half of the model once; every later question uses the result. */
  async open(audio) {
    const inputs = await this.processor(audio);
    const { last_hidden_state: { type, data, dims } } = await this.model.sessions.model.run({ input_values: inputs.input_values.ort_tensor });
    return { ...inputs, encoder_outputs: new this.Tensor(type, data, dims) };
  }
  /** What the model hears after a text that is already known. */
  async goOn(sound, known, pieces) {
    const ids = this.ids(known);
    const out = await this.model.generate({ ...sound, decoder_input_ids: this.tensor(ids), max_new_tokens: pieces });
    return this.tokenizer.decode(out.tolist()[0].map(Number).slice(ids.length), { skip_special_tokens: true }).trim();
  }
  /** Log likelihood of a whole text, given the recording. */
  async score(sound, text) {
    const ids = [...this.ids(text), END];
    const { logits } = await this.model({ ...sound, decoder_input_ids: this.tensor(ids.slice(0, -1)) });
    return ids.slice(1).reduce((sum, id, i) => sum + logProb(logits, i, id), 0);
  }
  /** @param {{ audio: Float32Array, sentence: string, accepted: string[] }} job sentence with its blank as ___
      @returns {Promise<{ text: string, alone: boolean }>} the answer; `alone`: nothing of the sentence was read with it */
  async answer({ audio, sentence, accepted }) {
    const sound = await this.open(audio);
    const seconds = audio.length / RATE;
    const all = sidesOf(sentence);
    const length = wordsOf(accepted[0]).length;
    const isLong = seconds > (wordsOf(`${all.before} ${all.after}`).length + length) * SECONDS_PER_WORD;
    const heard = isLong ? '' : await this.goOn(sound, '', Math.max(MIN_PIECES, Math.ceil(seconds * PIECES_PER_SECOND)));
    const place = isLong ? all : partRead(heard, all);
    const alone = !place.before && !place.after;
    const said = alone ? wordsOf(heard).join(' ') : answerPart(await this.goOn(sound, place.before, length * PIECES_PER_WORD + PIECES_AFTER), place.after, length);
    return { text: fitSpelling(said, accepted) || await this.closest(sound, place, said, accepted) || said, alone };
  }
  /** The accepted answer that the recording fits about as well as `said`, or undefined. */
  async closest(sound, place, said, accepted) {
    const own = await this.score(sound, put(place, said));
    const scores = [];
    for (const a of accepted.slice(0, MOST_TRIED)) scores.push([await this.score(sound, put(place, a)), a]);
    const [score, best] = scores.sort((x, y) => y[0] - x[0])[0];
    return own - score <= FIT_MARGIN ? best : undefined;
  }
}
