// Shared by the rule tables (rules.js, rules_grammar.js, rules_words.js).
export const capital = (w) => w[0].toUpperCase() + w.slice(1);
/** The correction starts with a capital letter when the student's word did. */
export const keepCase = (from, to) => (from[0] === from[0].toUpperCase() ? capital(to) : to);
export const any = (map) => Object.keys(map).join('|');
export const re = (source, flags = 'gi') => new RegExp(source, flags);

export const SHORT_ADJECTIVES = 'tall|short|big|small|cheap|fast|slow|high|low|old|young|strong|weak|long|hot|cold|warm|cool|easy|happy|busy|early|nice|large|hard|rich|poor|dirty|noisy|heavy';
export const WEEKDAYS = 'monday|tuesday|wednesday|thursday|friday|saturday|sunday';
/** What may follow a finished phrase: a mark, the end, or a joining word. Put it in a lookahead. */
export const CLAUSE_END = "\\s*(?:[.,!?;:]|$)| (?:and|but|or|because|so|when|if|while|after|before|every|with|in|at|on|last|yesterday|today)\\b";

/** "it is vital that everyone help": after these the verb has no -s. */
export const ASKED_FOR = /\b(suggest|recommend|insist|demand|request|propose|important|essential|necessary|vital|crucial)/i;

// ---- tense of a sentence ----
export const PAST_SIGN = re(`\\b(?:yesterday|ago|last (?:night|week|month|year|summer|winter|spring|autumn|weekend|time|${WEEKDAYS})|in (?:19|20)\\d\\d|was|were|did|didn't|had(?! better)|went|came|said|told|asked|thought)\\b`, 'i');
const PRESENT_SIGN = /\b(?:am|is|are|do|does|don't|doesn't|has|have|can|will|now|every|usually|(?:it|he|she|that|there)'s|I'm|(?:they|we|you)'re)\b/i;
/** 'past', 'present', 'mixed', or '' without any sign. */
export function tenseOf(sentence) {
  const [past, present] = [PAST_SIGN, PRESENT_SIGN].map((sign) => sign.test(sentence));
  if (past && present) return 'mixed';
  return past ? 'past' : present ? 'present' : '';
}

// ---- the base form after a helping verb ----
/** These past forms are also the base form of another verb: saw (wood), fell (a tree), found (a school). */
const PAST_OF = { saw: 'see', fell: 'fall', found: 'find' };
const FOUNDING = /^ (?:the|a|an|this|that|his|her|their)(?: [a-z]+){0,2} (?:company|business|school|club|organi[sz]ation|institute|city|university|charity|group|team|programme|program)\b/i;
/** "did went" → "did go", "can speaks" → "can speak"; null when the second word can be a base form. */
export function baseAfter([before, verb], { rest, verbs }) {
  const word = verb.toLowerCase();
  if (PAST_OF[word]) return FOUNDING.test(rest) ? null : `${before} ${PAST_OF[word]}`;
  const tags = verbs.tagsOf(word);
  return tags.includes('VB') || !tags.some((t) => t === 'VBZ' || t === 'VBD') ? null : `${before} ${verbs.baseOf(word)}`;
}

export function comparative(adj) {
  if (adj.endsWith('y')) return `${adj.slice(0, -1)}ier`;
  if (adj.endsWith('e')) return `${adj}r`;
  return /^(big|hot|fat|thin|wet|sad|fit|slim)$/.test(adj) ? `${adj}${adj.slice(-1)}er` : `${adj}er`;
}
export const superlative = (adj) => comparative(adj).replace(/er$/, 'est');
export function adverb(adj) {
  if (adj.endsWith('y')) return `${adj.slice(0, -1)}ily`;
  if (adj.endsWith('le')) return `${adj.slice(0, -1)}y`;
  return adj.endsWith('ic') ? `${adj}ally` : `${adj}ly`;
}
/** "a" or "an" by sound: an hour, a useful idea. */
export const article = (word) => ((/^[aeiou]/i.test(word) && !/^(uni|use|usu|eu|one)/i.test(word)) || /^(hour|honest)/i.test(word) ? 'an' : 'a');
/** The form of be for a subject, in the present or the past. */
export function beFor(subject, past = false) {
  const who = subject.toLowerCase();
  if (/^(we|they|you)$/.test(who)) return past ? 'were' : 'are';
  if (past) return 'was';
  return who === 'i' ? 'am' : 'is';
}
