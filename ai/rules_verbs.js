// Verb forms a pattern can correct for certain: -s after he, she, it; the base form after can, will, to; "used to"; nouns
// used as verbs. Same shape as in rules.js: `find`, `fix` (null = this one is right after all), `why`.
import { ASKED_FOR, CLAUSE_END, WEEKDAYS, article, baseAfter, re } from './rules_tools.js';
import { AFTER_PREPOSITION_WHY, MODAL_WHY, ONE_NOUN_WHY, PAST_WHY, PURPOSE_WHY, THIRD_PERSON_WHY, TO_WHY } from './reasons.js';

const PRONOUN = 'I|we|you|they|he|she|it';
const isBase = (verb, verbs) => verbs.tagsOf(verb.toLowerCase()).includes('VB');

// ---- he, she, it + verb ----
const LINKS = 'and|but|because|so|if|when|think|thinks|know|knows|hope|believe|sure|that|although|though|while|since|before|after|as|where|how|what|why|until|than';
const TIMES = `yesterday|today|nowadays|sometimes|usually|then|now|ago|day|morning|afternoon|evening|night|week|month|year|summer|weekend|${WEEKDAYS}`;
const OPENING = `(^\\s*|[,;:] |\\b(?:${LINKS}|${TIMES}) )`;
const HOW_OFTEN = '( also| always| often| usually| really| never| sometimes| still| only| just| even)?';
/** Verbs only: "free", "busy", "close" are verbs too, but after "it" they mostly miss an "is". */
const COMMON_VERBS = 'go|come|make|take|get|give|have|want|need(?! not\\b)|like|love|hate|know|feel|say|tell|see|look|become|begin|start|stop|try|help|keep|leave|live|work|play|study|learn|teach|write|speak|talk|listen|watch|eat|drink|sleep|buy|sell|pay|spend|use(?! to\\b)|cause|bring|show|mean|depend|contain|include|provide|protect|reduce|improve|increase|affect|happen|seem|appear|allow|enjoy|hope|believe|agree|understand|remember|forget|prefer|wear|walk|run|drive|ride|visit|travel|wait|worry|cook|grow|build|lose|win|find|meet|stay|sit|stand|rain|snow|sound|taste|smell|belong|create|develop|destroy|encourage|require|explain|move|change|finish|follow|join|choose|decide|prepare|produce|receive|remain|fall|send|share|sing|dance|smile|cry|laugh|earn|succeed|carry|catch|throw|fight|break|call|ask|attract|offer|think|save|solve|plant|collect|recycle|repair|celebrate|communicate|suffer|serve|warn|connect|express|prevent|threaten|pollute';
const DIRECT_QUESTION = /^\s*(?:what|how|why|where|when)\b.*\?$/i;   // "What it mean?" gets a "does" instead (rules_grammar.js)
const TWO_PEOPLE = /\b(?:I|you|he|she|it|we|they) and $/i;            // "she and he go"
/** `tense`: the one this rule is for; a sentence with mixed signs of tense is left to the grammar model. */
const thirdPerson = (tense, tag) => ([opening, who, often = '', verb], { text, start, tense: found, verbs }) => {
  const before = text.slice(0, start) + opening;
  if (found !== tense || DIRECT_QUESTION.test(text) || TWO_PEOPLE.test(before) || (/that $/i.test(before) && ASKED_FOR.test(before))) return null;
  return `${opening}${who}${often} ${verbs.change(verb.toLowerCase(), 'VB', tag)}`;
};
const THIRD_PERSON = re(`${OPENING}(he|she|it)${HOW_OFTEN} (${COMMON_VERBS})\\b(?!')`);
const SUBJECT_RULES = [
  { find: THIRD_PERSON, fix: thirdPerson('present', 'VBZ'), why: THIRD_PERSON_WHY },
  { find: THIRD_PERSON, fix: thirdPerson('past', 'VBD'), why: PAST_WHY },
];

// ---- after can, will, should, to ----
const MODAL = "can|could|will|would|should|must|might|cannot|can't|couldn't|won't|wouldn't|shouldn't";
const BETWEEN = '(?: (?:not|also|never|always|easily))?';
/** Finite forms that cannot be read as a noun or an adjective ("Can parents help?", "Can interested students join?"). */
const CLEAR_FORMS = 'goes|comes|has|is|makes|gets|takes|gives|knows|says|becomes|does|wants|brings|keeps|thinks|feels|learns|eats|buys|finds|tells|speaks|writes|enjoys|improves|provides|reduces|protects|affects|went|saw|took|gave|wrote|spoke|ate|drank|began|chose|drove|fell|flew|forgot|knew|grew|swam|sang|threw|wore|became|came|ran|felt|thought|bought|brought|got|built|made|met|said|slept|told|taught|understood|won|kept|found|had|did';
const PAST_ONLY = 'went|saw|took|gave|wrote|spoke|ate|drank|began|chose|drove|flew|forgot|knew|grew|swam|sang|threw|wore|became|came|ran|got|bought|brought|had|felt|met|slept|told|taught|understood|won|found';
const NOUN_WILL = /\b(?:the|a|an|my|his|her|its|their|your|our|own|free|strong|good|last|political)\s+$/i;          // "a can contains", "free will is"
const DOING_ALL_ONE_CAN = /\b(?:what|whatever|all|everything|anything|much|hard|best|most|as|way|thing|than)\b/i;    // "all we can is wait"
function afterModal([modal, verb], context) {
  const before = context.text.slice(0, context.start);
  return NOUN_WILL.test(before) || DOING_ALL_ONE_CAN.test(before) ? null : baseAfter([modal, verb], context);
}
const SECOND_MODAL = { can: 'be able to', could: 'be able to', must: 'have to' };
const GOAL = 'want|wants|wanted|hope|hopes|try|tries|trying|tried|able|need|needs|how|order|hard|easy|easier|difficult|chance|opportunity|ability|likely|possible';   // not "the key to success"
const MODAL_RULES = [
  { find: re("\\b(will|would|won't|may|might|should|must)( not| never| also)? (can|could|must)(?= (?:not )?[a-z]+)"), fix: ([modal, not = '', second], { text, start }) => (NOUN_WILL.test(text.slice(0, start)) || modal.toLowerCase() === second.toLowerCase() ? null : `${modal}${not} ${SECOND_MODAL[second.toLowerCase()]}`), why: 'Hai động từ khuyết thiếu không đứng liền nhau: will can → will be able to, will must → will have to.' },
  { find: re(`\\b((?:${MODAL}|(?:${GOAL}) to)${BETWEEN}) success\\b(?! (?:story|stories|rates?|come|make|bring|mean|depend)\\b)`), fix: ([before], { start }) => (start === 0 ? null : `${before} succeed`), why: 'success là danh từ (sự thành công), succeed là động từ (thành công).' },
  { find: re(`\\b((?:(?:${PRONOUN}|this|that|which|who|people) (?:${MODAL})|(?:${MODAL}) (?:${PRONOUN}))${BETWEEN}) ([a-z]+)\\b(?!')`), fix: afterModal, why: MODAL_WHY },
  { find: re(`\\b((?:${MODAL})${BETWEEN}) (${CLEAR_FORMS})\\b(?!')`), fix: afterModal, why: MODAL_WHY },
  { find: re(`\\b(to) (${PAST_ONLY})\\b`), fix: baseAfter, why: TO_WHY },
];

// ---- used to ----
const USED_TO_RULES = [
  { find: re(`\\b((?:${PRONOUN}|my [a-z]+)(?: also| never| always)? used to) ([a-z]+ing)\\b`), fix: ([before, ing], { verbs }) => { const base = verbs.change(ing.toLowerCase(), 'VBG', 'VB'); return base ? `${before} ${base}` : null; }, why: 'used to + động từ nguyên mẫu nói về thói quen trong quá khứ. be used to + V-ing nghĩa là đã quen với một việc.' },
  { find: re(`(^\\s*|, |\\bwhen )(${PRONOUN}) use to ([a-z]+)\\b`), fix: ([before, who, verb], { verbs }) => (isBase(verb, verbs) ? `${before}${who} used to ${verb}` : null), why: 'Thói quen trong quá khứ viết là used to + động từ nguyên mẫu. used có chữ d ở cuối.' },
];

// ---- for + verb: "for improve my English", "thanks for help me" ----
const AFTER_FOR = re("\\bfor (improve|protect|learn|become|get|know|eat|find|meet|speak|write|bring|choose|earn|join|reduce|tell|ask|give|keep|understand|continue|have|do|be|go|make|see|take|build|help|create|develop|solve|save|repair|clean|celebrate|communicate|relax)\\b(?![-'])");
const ALSO_NOUNS = /^(?:help|save|clean|repair|build)$/i;             // "for help", "for clean water"
const OBJECT_NEXT = /^ (?:the|a|an|my|our|your|his|her|their|people|others|them|him|me|us|poor|children|new|old|more|money|time)\b/i;
const ING_WANTED = /\b(?:thanks?|thank you|sorry|responsible|famous|known|blamed?|apologi[sz]ed?|punished|praised|forgive|reasons?|excuse|used|useful|good|great|perfect|ideal|suitable|tips|methods?)(?: (?:you|him|her|me|them|us|so much|very much))?\s+$/i;
const verbAfterFor = (wantsIng, change) => ([verb], { text, start, rest, verbs }) => {
  const isNoun = ALSO_NOUNS.test(verb) && !OBJECT_NEXT.test(rest);
  return isNoun || ING_WANTED.test(text.slice(0, start)) !== wantsIng ? null : change(verb, verbs);
};
const FOR_RULES = [
  { find: AFTER_FOR, fix: verbAfterFor(true, (verb, verbs) => `for ${verbs.change(verb.toLowerCase(), 'VB', 'VBG')}`), why: AFTER_PREPOSITION_WHY },
  { find: AFTER_FOR, fix: verbAfterFor(false, (verb) => `to ${verb}`), why: PURPOSE_WHY },
];

// ---- "I am student" ----
const ROLES = 'student|pupil|teacher|doctor|engineer|nurse|farmer|worker|singer|driver|businessman|businesswoman|scientist|lawyer|writer|artist|actor|actress|pilot|chef|designer|programmer|journalist|footballer|tour guide|shopkeeper|waiter|waitress|housewife|policeman|volunteer|member|teenager|child|girl|boy|musician|architect';
const KINDS = 'good|young|new|famous|hard-working|hardworking|great|successful|talented|excellent|high school|secondary school|bad|poor|rich|normal';
const ROLE_RULE = {
  find: re(`\\b((?:I am|I'm|I was|he is|he's|he was|she is|she's|she was|you are|(?:father|mother|brother|sister|friend|uncle|aunt|cousin) (?:is|was)|become|becomes|became|being|be)(?: not| also| only| just| still)?) ((?:${KINDS}) )?(${ROLES})(?=${CLAUSE_END}| (?:of|who|from|for|now|like|here|there|too|that|than)\\b)`),
  fix: ([before, kind = '', role]) => `${before} ${article(kind || role)} ${kind}${role}`,
  why: ONE_NOUN_WHY,
};

export const FORM_RULES = [...SUBJECT_RULES, ...MODAL_RULES, ...USED_TO_RULES, ...FOR_RULES, ROLE_RULE];
