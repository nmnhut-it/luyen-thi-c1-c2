// Grammar mistakes of Vietnamese students that a pattern can find for certain: clauses and questions, helping verbs, tenses,
// adjectives and adverbs. Same shape as in rules.js: `find`, `fix` (null = this one is right after all), `why`.
import { CLAUSE_END, SHORT_ADJECTIVES, WEEKDAYS, adverb, article, baseAfter, beFor, keepCase, re, superlative } from './rules_tools.js';
import { DO_WHY, EMBEDDED_WHY, FEELING_WHY, MODAL_WHY } from './reasons.js';

/** How people feel (-ed) against what causes the feeling (-ing). */
export const FEELINGS = { interesting: 'interested', boring: 'bored', exciting: 'excited', surprising: 'surprised', disappointing: 'disappointed', tiring: 'tired', confusing: 'confused', frightening: 'frightened', embarrassing: 'embarrassed', worrying: 'worried', satisfying: 'satisfied', relaxing: 'relaxed', annoying: 'annoyed', shocking: 'shocked' };

const PEOPLE = 'I|we|they|you|he|she|people|parents|students|children|friends?|teenagers|brother|sister|mother|father|everyone|everybody';
const BE_LIKE = "(?: am| is| are| was| were| be| been| get| gets| got| become| became|'m|'re|'s)";
const VERY = '(?: (?:very|so|really|too|quite|always|often|also|never|not|a bit))*';
const feelingOf = ([before, word]) => `${before} ${FEELINGS[word.toLowerCase()]}`;
const FEELING_RULES = [
  `\\b((?:${PEOPLE})${BE_LIKE}${VERY}) (interesting|exciting|confusing|worrying|embarrassing|annoying)(?= (?:in|about)\\b(?! (?:many|some|several|all|different) ways))`,
  `\\b((?:${PEOPLE})${BE_LIKE}${VERY}) (disappointing|satisfying|annoying|surprising)(?= (?:with|at)\\b(?! (?:first|times|all|least|the (?:same|beginning|end|moment|time))\\b))`,
  `\\b((?:I|we|they|you|he|she) (?:feel|feels|felt|am feeling|is feeling|are feeling)${VERY}) (interesting|boring|exciting|surprising|disappointing|tiring|confusing|worrying|relaxing|annoying|embarrassing)(?=${CLAUSE_END}| (?:about|to)\\b)`,
  `\\b((?:I|we)${BE_LIKE}${VERY}) (exciting|surprising|disappointing|tiring|confusing|worrying|relaxing)(?=\\s*(?:[.,!?;]|$)| (?:to|that|when|because|after)\\b)`,
].map((find) => ({ find: re(find), fix: feelingOf, why: FEELING_WHY }));

// ---- questions ----
const ASKING = 'know|knows|knew|wonder|wonders|wondered|wondering|ask|asks|asked|tell|tells|told|understand|understood|remember|forget|forgot|explain|explained|show|sure|idea|see|find out|imagine|learn';
const QUESTION = '(?:what|which|whose|how many|how much) (?!do|does|did|is|are|was|were|can|could|will|would|should|has|have|had|am)[a-z]+|what (?:kind|type|sort) of [a-z]+|how (?:long|often|old|far|much|many|tall|big|high|well|important)|what|where|when|why|how|who';
const PRONOUN = 'I|you|he|she|it|we|they';
const OWNER = 'the|my|your|his|her|their|our';
/** "where is the post office", "how long is each lesson": a subject of two or three words at the end of the clause. */
const PLACE_QUESTION = 'where|when|what|how (?:long|often|old|far|much|many|tall|big|high|important)';
const LONGER_SUBJECT = `(?:this|that|these|those|each|every) [a-z]+|(?:${OWNER}|this|that|these|those|each|every) [a-z]+ (?!(?:now|today|tomorrow|then|here|there|like|about|for|from|at|in|on)\\b|[a-z]+(?:ing|ed)\\b)[a-z]+`;
const AFTER_HELPER = { do: 'VB', does: 'VBZ', did: 'VBD' };
function embedded([asking, who = '', question, helper, subject, verb], { verbs }) {
  const form = verbs.change(verb.toLowerCase(), 'VB', AFTER_HELPER[helper.toLowerCase()]);
  return form ? `${asking}${who} ${question} ${subject} ${form}` : null;
}
const HELPER = /\b(am|is|are|was|were|do|does|did|have|has|had|can|could|will|would|shall|should|may|might|must)\b/i;
const ASKED_NOUNS = 'sports?|subjects?|films?|movies?|books?|music|food|drinks?|colou?rs?|clothes|time|day|year|month|games?|languages?|job|school|grade|class|country|city|animals?|activit(?:y|ies)|things?|kind of [a-z]+|type of [a-z]+|sort of [a-z]+';
/** "Where you live?" → "Where do you live?"; "What he wants?" → "What does he want?". */
function askedWithoutDo([space, question, who, verb, rest], { verbs }) {
  const word = verb.toLowerCase();
  const tag = ['VB', 'VBZ', 'VBD'].find((t) => verbs.tagsOf(word).includes(t));
  const next = (rest.match(/^ ([a-z]+)/i) || ['', ''])[1].toLowerCase();
  const isHelper = HELPER.test(verb) && !/^(do|have)$/.test(word);
  if (!tag || isHelper || HELPER.test(rest) || (word === 'have' && verbs.tagsOf(next).includes('VBN'))) return null;
  const helper = { VB: /^(he|she|it)$/i.test(who) ? 'does' : 'do', VBZ: 'does', VBD: 'did' }[tag];
  return `${space}${question} ${helper} ${who} ${verbs.baseOf(word)}${rest}`;
}
const QUESTION_RULES = [
  { find: re(`\\b(${ASKING})( me| him| her| us| them| you)? (${QUESTION}) (do|does|did) (${PRONOUN}|(?:${OWNER}) [a-z]+) ([a-z]+)\\b`), fix: embedded, why: EMBEDDED_WHY },
  { find: re(`\\b(${ASKING})( me| him| her| us| them| you)? (${QUESTION}) (am|is|are|was|were|can|could|will|would|should|has|have|had) (${PRONOUN}|(?:this|that|(?:${OWNER}) [a-z]+)(?=\\s*(?:[.,!?;]|$)))\\b`), fix: ([asking, who = '', question, helper, subject]) => `${asking}${who} ${question} ${subject} ${helper}`, why: EMBEDDED_WHY },
  { find: re(`\\b(${ASKING})( me| him| her| us| them| you)? (${PLACE_QUESTION}) (is|are|was|were) (${LONGER_SUBJECT})(?=\\s*(?:[.,!?;]|$))`), fix: ([asking, who = '', question, be, subject]) => `${asking}${who} ${question} ${subject} ${be}`, why: EMBEDDED_WHY },
  { find: re(`\\b(${ASKING})( me| him| her| us| them| you)? (what) (is|are|was|were) ((?:${OWNER}|this|that) [a-z]+) (like|about|for)\\b(?=\\s*(?:[.,!?;]|$))`), fix: ([asking, who = '', question, be, subject, last]) => `${asking}${who} ${question} ${subject} ${be} ${last}`, why: EMBEDDED_WHY },
  { find: re(`^(\\s*)(where|when|why|who|(?:what|which)(?: (?:${ASKED_NOUNS}))?|how(?: (?:often|long|far|much|many|early|late|fast)(?: (?:${ASKED_NOUNS}|money|people|hours|days|friends|times))?)?) (${PRONOUN}) ([a-z]+)\\b(?!')([^,]*)(?=\\?$)`), fix: askedWithoutDo, why: 'Câu hỏi có động từ thường cần trợ động từ do, does, did đứng trước chủ ngữ.' },
  { find: re('\\b((?:did|does|do) (?:I|you|he|she|we|they)|^\\s*(?:did|does) it) ([a-z]+)\\b'), fix: baseAfter, why: DO_WHY },
  { find: re("\\b(am|are|is)( not|n't) (agree|disagree|want|know|think|understand|believe|have|go|eat|speak|come)\\b"), fix: ([be, not, verb]) => `${NOT_BE[be.toLowerCase()]}${not} ${verb}`, why: 'Phủ định của động từ thường dùng do, does + not, không dùng be + not.' },
  { find: re("\\b(didn't|doesn't|don't|did not|does not|do not) ([a-z]+)\\b"), fix: baseAfter, why: DO_WHY },
];

// ---- verbs after other verbs ----
const NOT_BE = { am: 'do', are: 'do', is: 'does' };
const CLAUSE_START = '(^\\s*|[,;:] |\\b(?:and|but|because|so|if|when|think) )';
const PLAIN_VERBS = 'go|be|have|see|buy|learn|become|do|get|make|know|eat|find|take|meet|improve|speak|write|bring|choose|earn|pass|join|spend|protect|reduce|tell|say|ask|give|stay|leave|keep|understand|live|continue';
/** These are nouns too ("I need help"), so the next word must show that a verb is meant. */
const NOUNLIKE_VERBS = 'help(?= (?:people|my|them|him|her|others|poor|you)\\b)|study(?= (?:English|abroad|at|in|hard|harder|medicine)\\b)|work(?= (?:as|abroad|for)\\b)|play(?= (?:football|games|with|the|badminton|volleyball|basketball|chess)\\b)|travel(?= (?:to|around|abroad)\\b)|watch(?= (?:TV|a|the|films|movies)\\b)|visit(?= (?:the|my|his|her|our)\\b)';
const DOING_ALL_ONE_CAN = /\b(what|whatever|all|everything|anything|much|hard|best|most|as|way|thing)\b/i;   // "everything I can to help"
function dropTo([modal, verb], { verbs, text, start }) {
  const before = text.slice(0, start);
  if (!verbs.tagsOf(verb.toLowerCase()).includes('VB') || /\ba $/i.test(before) || (/^(can|could)$/i.test(modal) && DOING_ALL_ONE_CAN.test(before))) return null;
  return `${modal} ${verb}`;
}
const MANY_PEOPLE = '(?:(?:many|some|a lot of|lots of|several|a few|few|more|no|too many|so many|two|three|four|five|\\d+|old|young|poor|rich|a|an|one|millions of|thousands of|a number of|a large number of) )*';
const PERSON_NOUNS = 'people|students|children|teenagers|men|women|workers|families|tourists|friends|person|man|woman|boys?|girls?';
const THEIR_VERBS = 'live|lives|work|works|study|studies|learn|learns|play|plays|use|uses|want|wants|think|thinks|go|goes|come|comes|have|has|need|needs|know|knows|do|does|speak|speaks|make|makes|believe|believes|prefer|prefers|suffer|suffers|visit|visits|take|takes';
const VERB_RULES = [
  { find: re(`${CLAUSE_START}((?:I|we|they|you|he|she|people|students|everyone)(?: (?:really|also|always|just|still|don't|didn't|doesn't|do not|did not|does not))*) (want|wants|wanted|need|needs|needed|hope|hopes|hoped|decide|decides|decided|plan|plans|planned|would like) (${PLAIN_VERBS}|${NOUNLIKE_VERBS})\\b`), fix: ([before, who, verb, next]) => `${before}${who} ${verb} to ${next}`, why: 'want, need, hope, decide, plan, would like + “to” + động từ nguyên mẫu.' },
  { find: re("\\b(must|should|might|would|can|could|cannot|mustn't|shouldn't|can't|couldn't|wouldn't|won't) to ([a-z]+)\\b"), fix: dropTo, why: MODAL_WHY },
  { find: re(`\\b(there (?:are|were|is|was) ${MANY_PEOPLE}(?:${PERSON_NOUNS})) (${THEIR_VERBS})\\b`), fix: ([before, verb]) => `${before} who ${verb}`, why: 'Câu đã có there is, there are. Để nói thêm người đó làm gì, dùng mệnh đề quan hệ: There are many people who live here.' },
];

// ---- a verb as the subject: "Learn English is fun" ----
const SUBJECT_VERBS = 'eat|learn|read|do|go|have|get|listen|make|spend|protect|write|speak|take|keep|buy|recycle|stay|live(?= (?:in|with|on|alone|together|far|away|near)\\b)';
/** Nouns too: "Travel by plane is expensive" is right, "Travel abroad is expensive" is not. */
const SUBJECT_MAYBE = '(?:study|work|sleep|travel|help|use|play|smoke|drink|plant|walk|ride|cook|watch|wear|practi[sc]e)(?= (?:too much|too many|more|the|a|an|your|my|our|English|football|games|computer|video|sports|well|together|hard|abroad|early|late|enough)\\b)';
const RESULT = 'is|makes|helps|brings|gives|causes|(?:can|will) (?:help|make|cause|bring|be|improve|give)';
const NOT_THE_SUBJECT = /\b(what|which|that|who|whatever|where|when|if|it|he|she|they|we|you|I|there|this|sure|because)\b/i;   // "Eat what is good"
function gerundSubject([opening, verb, middle, result], { text, verbs }) {
  const ing = verbs.change(verb.toLowerCase(), 'VB', 'VBG');
  return !ing || NOT_THE_SUBJECT.test(middle) || /\?\s*$/.test(text) ? null : `${opening}${keepCase(verb, ing)} ${middle}${result}`;
}

// ---- tenses ----
const FINISHED_TIME = `yesterday|last (?:night|week|month|year|summer|winter|spring|autumn|weekend|${WEEKDAYS})|in (?:19|20)\\d\\d|(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|a few|many|several) (?:years|months|weeks|days|hours|minutes) ago|(?:a|an) (?:year|month|week|hour) ago`;
const OTHER_CLAUSE = /\b(since|until|till|by|from|that|which|who|where|what|I|he|she|we|they|and|given|made|bought|held|you [a-z]+)\b/i;
/** "I have seen him yesterday" → "I saw him yesterday". */
function simplePast([who, adv = '', verb, middle, time], { verbs }) {
  const word = verb.toLowerCase();
  if (OTHER_CLAUSE.test(middle) || !(word === 'been' || verbs.tagsOf(word).includes('VBN'))) return null;
  const next = middle.trim().split(' ')[0].toLowerCase();
  if (word === 'been' && verbs.tagsOf(next).includes('VBG')) return null;
  const past = word === 'been' ? (next === 'to' ? 'went' : beFor(who, true)) : verbs.change(word, 'VBN', 'VBD');
  return `${who} ${adv}${past} ${middle}${time}`;
}
const TENSE_RULES = [
  { find: re(`^(\\s*(?:(?!if|when|because|although|while|after|before|unless)[a-z]+(?: [a-z]+){0,3}, )?)(${SUBJECT_VERBS}|${SUBJECT_MAYBE}) ((?:[a-z]+ ){1,5}?)(${RESULT})\\b`), fix: gerundSubject, why: 'Động từ làm chủ ngữ của câu có dạng V-ing: Learning English is fun.' },
  { find: re(`\\b(I|we|they|you|he|she|it)(?: have| has|'ve) ((?:just|already|also|never) )?([a-z]+) ((?:[a-z]+ ){0,5}?)(${FINISHED_TIME})\\b(?!')`), fix: simplePast, why: 'Khi có thời điểm đã kết thúc trong quá khứ (yesterday, last year, in 2019, two days ago), dùng quá khứ đơn, không dùng hiện tại hoàn thành.' },
  { find: re('\\b(I|he|she|it|we|they|you) (have|has|had) ((?:\\d+|[a-z]+(?:-[a-z]+)?) years? old)\\b'), fix: ([who, have, age]) => `${who} ${beFor(who, /^had$/i.test(have))} ${age}`, why: 'Khi nói tuổi, dùng be: I am sixteen years old.' },
];

// ---- adjectives, adverbs, comparing ----
const HOW_VERBS = 'run|runs|ran|walk|walks|walked|drive|drives|drove|speak|speaks|spoke|sing|sings|sang|dance|dances|danced|work|works|worked|write|writes|wrote|talk|talks|talked|answer|answers|answered|move|moves|moved|behave|behaves|behaved|read|reads|shout|shouts|shouted|cry|cries|cried|smile|smiles|smiled|live|lives|lived|rise|rises|rose|change|changes|changed|increase|increases|increased|improve|improves|improved|develop|develops|developed|play|plays|played|draw|draws|drew|learn|learns|learned|study|studies|studied|sleep|sleeps|slept|cook|cooks|cooked|swim|swims|swam';
const THEIR_OBJECT = ' English| Vietnamese| football| badminton| volleyball| basketball| chess| the piano| the guitar| the questions?';
const HOW_ADJECTIVES = 'quick|slow|careful|careless|beautiful|clear|polite|quiet|happy|bad|angry|sad|nervous|fluent|regular|rapid|sudden|serious|significant|dramatic|gradual|comfortable|successful|independent|easy|heavy|effective|correct|wonderful|perfect|peaceful|good';
const NOUN_BEFORE = /\b(?:the|a|an|my|your|his|her|its|our|their|this|that|these|those|some|any|no|of|in|on|for|with|at|about|more|most|hard|good|new|make|makes|made|keep|find)\s+$/i;   // "make their answers clear"
const howWell = ([verb, object = '', very = '', adj], { text, start }) => (NOUN_BEFORE.test(text.slice(0, start)) ? null : `${verb}${object}${very} ${adj.toLowerCase() === 'good' ? 'well' : adverb(adj.toLowerCase())}`);
const NOT_AFTER_VERY = '(?:often|much|soon|nearly|well|rarely|seldom|many|few|little|like|love|enjoy|want|hate|need|appreciate|[a-z]+ly)\\b';
const NOUN_FOR_ADJECTIVE = [['success', 'successful', 'man|men|woman|women|person|people|businessman|businesswoman|student|students|doctor|career|future|life'], ['danger', 'dangerous', 'places?|animals?|sports?|roads?|situations?|diseases?|jobs?|people'], ['health', 'healthy', 'lifestyle|body|life|diet|person|people|lives']];
const DESCRIBED = 'day|man|woman|girl|boy|person|place|book|film|movie|city|teacher|story|trip|house|idea|game|school|country|friend|job|party|meal|song|village|experience|holiday';
const THINGS = 'car|house|dress|shirt|bag|bike|bicycle|book|flower|hat|dog|cat|phone|pen|room|table|motorbike|skirt|coat|box';
const LOOKS = 'red|blue|green|yellow|black|white|pink|purple|orange|brown|grey|gray|big|small|beautiful|new|old|long|short|nice|large|expensive|cheap';
const ADJECTIVE_RULES = [
  { find: re(`\\b(${HOW_VERBS})(${THEIR_OBJECT})?( very| so| really| quite| too)? (${HOW_ADJECTIVES})(?=\\s*(?:[.,!?;]|$)| (?:and|because|but|when|if|last|yesterday|today|every|enough|at|on|in|with|for|from|of|than)\\b)`), fix: howWell, why: 'Từ bổ nghĩa cho động từ là trạng từ: speak well, run quickly, sing beautifully.' },
  { find: re(`(^\\s*|[,;:] |\\b(?:and|but|because|so|if|when|think|that) )(I|he|she|it|we|they|you) very (?!${NOT_AFTER_VERY})([a-z]+)\\b`), fix: ([before, who, adj]) => `${before}${who} ${beFor(who)} very ${adj}`, why: 'Câu thiếu động từ be (am, is, are, was, were) trước tính từ.' },
  { find: re('\\b((?:am|is|are|was|were|be)(?: very| so| really| also| not)?) harm (?:to|for)\\b'), fix: ([be]) => `${be} harmful to`, why: 'Sau be cần tính từ: harmful to (có hại cho).' },
  ...NOUN_FOR_ADJECTIVE.map(([noun, adj, things]) => ({ find: re(`\\b(a|an|many|some|become|became|are|were|be|very|most) ${noun} (${things})\\b`), fix: ([before, thing]) => `${before} ${adj} ${thing}`, why: `Trước danh từ cần tính từ: ${adj}.` })),
  { find: re(`\\bthe most (${SHORT_ADJECTIVES})\\b(?!-)`), fix: ([adj]) => `the ${superlative(adj.toLowerCase())}`, why: 'Tính từ ngắn so sánh nhất bằng cách thêm -est, không dùng most.' },
  { find: re('\\bas (?!more|less|fewer|rather|other|better|worse|such)([a-z]+) than\\b'), fix: ([adj]) => (/er$/i.test(adj) ? null : `as ${adj} as`), why: 'So sánh bằng: as + tính từ hoặc trạng từ + as.' },
  { find: re('\\bthe same( (?:age|size|height|weight|colour|color|price|length|hobby|hobbies|opinion|name))? (than|like|with)\\b'), fix: ([noun = '', word]) => (noun || /than/i.test(word) ? `the same${noun} as` : null), why: 'the same đi với as: the same age as me.' },
  { find: re(`\\b(am|is|are|was|were|be|'s) so (?!many|much|few|little|far|long)([a-z]+) (${DESCRIBED})\\b(?! (?:after|and|by)\\b)`), fix: ([be, adj, noun]) => `${be} such ${article(adj)} ${adj} ${noun}`, why: 'so đứng trước tính từ. Trước cụm tính từ + danh từ dùng such: such a beautiful day.' },
  { find: re(`\\b(?:a|an) (${THINGS}) (${LOOKS})(?=\\s*(?:[.,!?;]|$))`), fix: ([thing, adj], { match }) => keepCase(match, `${article(adj)} ${adj} ${thing}`), why: 'Tính từ đứng trước danh từ: a red car.' },
];

// ---- joining clauses ----
const FINITE = "am|is|are|was|were|has|have|had|did|do|does|can|could|will|would|didn't|doesn't|don't|isn't|wasn't|weren't|aren't";
/** "those who try despite the risks can win" is right: before a noun, only the start of a clause is certain. */
const althoughClause = ([clause], { match, start, text }) => (OWNED.test(clause) && !/(^|[,;:]|\band|\bbut)\s*$/i.test(text.slice(0, start)) ? null : `${keepCase(match, 'although')} ${clause}`);
const OWNED = re(`^(?:${OWNER}) `, 'i');
const NEXT_CLAUSE = ',(?= (?:I|we|they|he|she|it|you|my|our|the)\\b)';   // not "because the graduate, at this stage, will …"
const CLAUSE_RULES = [
  { find: re('\\bdespite of\\b'), fix: (_, { match }) => match.slice(0, -3), why: 'despite không đi với of. Dạng có of là in spite of.' },
  { find: re(`\\b(?:despite|in spite of) ((?:${PRONOUN}|there|(?:${OWNER}) [a-z]+) (?:${FINITE}))\\b`), fix: althoughClause, why: 'despite, in spite of đi với danh từ hoặc V-ing. Trước một mệnh đề (chủ ngữ + động từ) dùng although.' },
  { find: re(`^(\\s*)(?:although|though|even though) ((?:${OWNER}|its) [a-z]+)${NEXT_CLAUSE}`), fix: ([space, noun]) => `${space}Despite ${noun},`, why: 'although đi với mệnh đề (chủ ngữ + động từ). Trước danh từ dùng despite hoặc in spite of.' },
  { find: re(`\\bbecause ((?:${OWNER}|its) [a-z]+)(?=\\.|$|${NEXT_CLAUSE})`), fix: ([noun], { match }) => `${match.slice(0, 7)} of ${noun}`, why: 'because đi với mệnh đề. Trước danh từ dùng because of.' },
  { find: re(`\\bbecause of ((?:I|he|she|we|they|it) (?:${FINITE}|like|likes|want|wants|need|needs|love|loves))\\b`), fix: ([clause], { match }) => `${match.slice(0, 7)} ${clause}`, why: 'because of đi với danh từ hoặc V-ing. Trước một mệnh đề (chủ ngữ + động từ) dùng because.' },
  { find: re('\\bneither ((?:[a-z]+ ){1,4}?)or\\b'), fix: ([first], { match }) => `${match.slice(0, 7)} ${first}nor`, why: 'neither đi với nor, either đi với or.' },
];

export const GRAMMAR_RULES = [...FEELING_RULES, ...QUESTION_RULES, ...VERB_RULES, ...TENSE_RULES, ...ADJECTIVE_RULES, ...CLAUSE_RULES];
