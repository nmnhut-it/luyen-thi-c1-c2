// Grammar corrections from a GECToR tagger. The model gives every word one edit tag ("$APPEND_the", "$TRANSFORM_VERB_VB_VBZ",
// "$KEEP" …); this file splits text into words, applies the tags and repeats until nothing changes.
// `tag(words)` runs the model (worker.js) and resolves to one { label, prob } per word, the first for $START.
// Words as in the model's training text: "don't" is "do" + "n't", "I'm" is "I" + "'m".
import { pluralOf, singularOf } from './nouns.js';

const WORD = /[\p{L}\p{N}_]+?(?=n't\b)|n't\b|'(?:s|m|re|ve|ll|d)\b|[\p{L}\p{N}_]+|[^\p{L}\p{N}_\s]/giu;
/** Missing from the table (the model has tags of its own for them), or with only one of two right forms there. */
const COMMON_VERBS = 'be|am|are,is,was|were,been,being\nhave,has,had,had,having\ndo,does,did,done,doing\nlearn,learns,learned|learnt,learned|learnt,learning\n'
  + 'dream,dreams,dreamed|dreamt,dreamed|dreamt,dreaming\nburn,burns,burned|burnt,burned|burnt,burning\nspell,spells,spelled|spelt,spelled|spelt,spelling\nsmell,smells,smelled|smelt,smelled|smelt,smelling\nlean,leans,leaned|leant,leaned|leant,leaning\n';
const START = '$START';
const KEEP = '$KEEP';
const MAX_PASSES = 5;
const VERB_TAGS = ['VB', 'VBZ', 'VBD', 'VBN', 'VBG'];

const straight = (text) => text.replace(/[’‘]/g, "'");
/** Words with their place in the text: [{ word, start, end }]. */
export const wordSpans = (text) => [...straight(text).matchAll(WORD)].map((m) => ({ word: m[0], start: m.index, end: m.index + m[0].length }));
export const splitWords = (text) => wordSpans(text).map((s) => s.word);
export const isClitic = (word) => /^(n't|'(s|m|re|ve|ll|d))$/i.test(word || '');

/** Text back from words: no space before closing marks and "n't", or after opening marks. */
export const joinWords = (words) => words.join(' ').replace(/ (n't|'(?:s|m|re|ve|ll|d))(?![\w'])/gi, '$1').replace(/ ([.,;:!?)\]}%”])/g, '$1').replace(/([([{“]) /g, '$1');

/** Verb table: one line per verb, "go,goes,went,gone,going", alternatives split by "|" (verbs.txt). */
export class Verbs {
  constructor(text) {
    this.forms = new Map();
    `${COMMON_VERBS}${text.trim()}`.split('\n').forEach((line) => {
      const cells = line.split(',').map((c) => c.split('|'));
      cells.forEach((words, tag) => words.forEach((w) => {
        const key = `${w}_${VERB_TAGS[tag]}`;
        if (!this.forms.has(key)) this.forms.set(key, cells);
      }));
    });
  }
  /** change('go', 'VB', 'VBZ') → 'goes'; undefined when the word is not that form. */
  change(word, from, to) {
    return this.forms.get(`${word}_${from}`)?.[VERB_TAGS.indexOf(to)][0];
  }
  /** Every form this word can be: tagsOf('put') → ['VB', 'VBD', 'VBN']. */
  tagsOf(word) {
    return VERB_TAGS.filter((t) => this.forms.has(`${word}_${t}`));
  }
  /** The dictionary form, or '' for a word that is not a known verb. */
  baseOf(word) {
    const tag = this.tagsOf(word)[0];
    return tag ? this.change(word, tag, 'VB') : '';
  }
}

const capital = (w) => w[0].toUpperCase() + w.slice(1).toLowerCase();
const SIMPLE_EDITS = {
  $DELETE: () => '',
  $TRANSFORM_CASE_CAPITAL: capital,
  $TRANSFORM_CASE_LOWER: (w) => w.toLowerCase(),
  $TRANSFORM_CASE_UPPER: (w) => w.toUpperCase(),
  $TRANSFORM_AGREEMENT_PLURAL: pluralOf,
  $TRANSFORM_AGREEMENT_SINGULAR: singularOf,
  $TRANSFORM_SPLIT_HYPHEN: (w) => w.replace(/-/g, ' '),
  $MERGE_SPACE: (w) => `${w} $MERGE_SPACE`,
  $MERGE_HYPHEN: (w) => `${w} $MERGE_HYPHEN`,
};

function applyTag(word, label, verbs) {
  if (label.startsWith('$APPEND_')) return `${word} ${label.slice(8)}`;
  if (word === START || label === KEEP) return word;
  if (label.startsWith('$REPLACE_')) return label.slice(9);
  if (label.startsWith('$TRANSFORM_VERB_')) return verbs.change(word, ...label.slice(16).split('_')) ?? word;
  return SIMPLE_EDITS[label]?.(word) ?? word;
}

/** The tag of one word from its row of scores. Unsure edits and edits that only add punctuation count as "keep". */
export function pickTag(row, labels, { keepBias, minProb }) {
  const max = row.reduce((a, b) => Math.max(a, b), -Infinity);
  let sum = 0;
  for (const v of row) sum += Math.exp(v - max);
  let best = 0;
  let prob = Math.exp(row[0] - max) / sum + keepBias;
  row.forEach((v, i) => { const p = Math.exp(v - max) / sum; if (i && p > prob) { best = i; prob = p; } });
  const label = labels[best];
  const word = label.match(/^\$(?:APPEND|REPLACE)_(.*)$/)?.[1];
  const usable = prob >= minProb && !label.startsWith('@@') && (word === undefined || /^[a-z0-9]/i.test(word));
  return { label: usable ? label : KEEP, prob };
}

/** Corrects one sentence. @returns {Promise<string[]>} the corrected words */
export async function correctWords(words, tag, verbs) {
  let now = words;
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    const tags = await tag(now);
    const edited = [START, ...now].map((w, i) => applyTag(w, tags[i].label, verbs)).filter(Boolean).join(' ')
      .replace(/ \$MERGE_HYPHEN /g, '-').replace(/ \$MERGE_SPACE /g, '');
    const next = splitWords(edited.replace(START, ''));
    if (next.join(' ') === now.join(' ')) break;
    now = next;
  }
  return now;
}
