// Word choice: fixed phrases, prepositions and pairs of words that Vietnamese students mix up, when a pattern can find the
// mistake for certain. Same shape as in rules.js: `find`, `fix` (null = this one is right after all), `why`.
import { CLAUSE_END, WEEKDAYS, any, keepCase, re } from './rules_tools.js';

const swap = (map) => ([word, ...rest]) => [keepCase(word, map[word.toLowerCase()]), ...rest].join(' ');
const NO_PREPOSITION = 'đi thẳng với tân ngữ, không cần giới từ.';

// ---- pairs of verbs ----
const TELL = { say: 'tell', says: 'tells', said: 'told' };
const SAY = { tell: 'say', tells: 'says', told: 'said' };
const TEACH = { learn: 'teach', learns: 'teaches', learned: 'taught', learnt: 'taught' };
const LEND = { borrow: 'lend', borrowed: 'lent' };
const DO = { make: 'do', makes: 'does', made: 'did', making: 'doing' };
const MAKE = { do: 'make', does: 'makes', did: 'made', done: 'made', doing: 'making' };
const HAVE = { make: 'have', makes: 'has', made: 'had', making: 'having' };
const TURN_ON = { open: 'turn on', opens: 'turns on', opened: 'turned on', opening: 'turning on' };
const TURN_OFF = { close: 'turn off', closes: 'turns off', closed: 'turned off', closing: 'turning off' };
const MACHINES = 'lights?|tv|television|fan|air conditioner|radio';
const SWITCH_WHY = 'Bật, tắt thiết bị điện dùng turn on, turn off, không dùng open, close.';
const LISTENER = "(me|us|him|her|them)(?= (?:that|about|how|what|why|I|he|she|it|we|they|you|not)\\b)";
const VERB_PAIRS = [
  { find: re(`\\b(${any(TELL)}) ${LISTENER}`), fix: swap(TELL), why: 'say không đi thẳng với người nghe. Khi có người nghe, dùng tell: He told me that he was busy.' },
  { find: re(`\\b(I|he|she|we|they|you) (${any(SAY)}) that (?=(?:I|he|she|it|we|they|you|there|the|my|his|her|our|their)\\b)`), fix: ([who, verb]) => `${who} ${SAY[verb.toLowerCase()]} that `, why: 'tell cần có người nghe (told me). Khi không nêu người nghe, dùng say: He said that he was busy.' },
  { find: re(`\\b(${any(TEACH)}) (me|him|us|them|her) (English|how|to|maths|about|a lot|many)\\b`), fix: swap(TEACH), why: 'learn nghĩa là “học”, teach nghĩa là “dạy”.' },
  { find: re(`\\b(${any(LEND)}) (me|him|us)\\b`), fix: swap(LEND), why: 'borrow nghĩa là “mượn” của người khác, lend nghĩa là “cho mượn”.' },
  { find: re('\\b(can|could|may) I lend (your)\\b'), fix: ([modal, your]) => `${modal} I borrow ${your}`, why: 'borrow nghĩa là “mượn” của người khác, lend nghĩa là “cho mượn”.' },
  { find: re(`\\b(${any(DO)})( (?:my|your|his|her|our|their|the|some|a lot of))? (homework|housework|exercises?|the shopping|research)(?=${CLAUSE_END}| for\\b)`), fix: ([verb, whose = '', what]) => `${DO[verb.toLowerCase()]}${whose} ${what}`, why: 'Cụm cố định: do homework, do housework, do exercise.' },
  { find: re(`\\b(I|we|they|he|she|you|to|and|often|always|sometimes|never|have|has|had|students|people) (${any(MAKE)}) ((?:a|an|many|some|the same|a lot of|lots of|any|too many|no)(?: [a-z]+)? (?:mistakes?|decisions?|efforts?|noise|progress|friends))\\b`), fix: ([before, verb, what]) => `${before} ${MAKE[verb.toLowerCase()]} ${what}`, why: 'Cụm cố định: make a mistake, make a decision, make an effort, make a noise.' },
  { find: re(`\\b(${any(HAVE)}) ((?:a|the|our|my|his|her)(?: (?:small|big|birthday|farewell|surprise))* party)\\b`), fix: swap(HAVE), why: 'Tổ chức tiệc là have a party hoặc throw a party.' },
  { find: re(`\\b(${any(TURN_ON)}) (the|my|your|his|her|our) (${MACHINES})\\b`), fix: swap(TURN_ON), why: SWITCH_WHY },
  { find: re(`\\b(${any(TURN_OFF)}) (the|my|your|his|her|our) (${MACHINES})\\b`), fix: swap(TURN_OFF), why: SWITCH_WHY },
];

// ---- words that look alike ----
const LOOK_ALIKE = [
  { find: re("\\b(to|can|will|may|might|could|would|don't|didn't|doesn't|not|never|I|we|they|you) loose (the|a|my|your|our|their|his|her|this|that|weight|money|time|it|control|hope|touch|some|everything|games?|match(?:es)?)\\b"), fix: ([before, after]) => `${before} lose ${after}`, why: 'lose là động từ (thua, mất), loose là tính từ (lỏng, rộng).' },
  { find: re('\\b(keep|keeps|kept|stay|stays|stayed|be|please) quite(?=\\s*(?:[.,!?;]|$)| (?:in|when|and|during|while|for)\\b)'), fix: ([before]) => `${before} quiet`, why: 'quiet nghĩa là “yên tĩnh”, quite nghĩa là “khá”.' },
  { find: re('\\b(a|very|so|too|the) quite (place|room|street|village|area|town|life|evening|library|neighbourhood|and)\\b'), fix: ([before, after]) => `${before} quiet ${after}`, why: 'quiet nghĩa là “yên tĩnh”, quite nghĩa là “khá”.' },
];

// ---- nouns used as verbs, nouns without 's ----
const WHO_BREATHES = "to|can|can't|cannot|could|couldn't|will|should|I|we|you|they|people|and";
const OWNERS = { people: "people's", children: "children's", women: "women's", men: "men's", students: "students'", teenagers: "teenagers'", parents: "parents'" };
const THEIRS = 'health|life|lives|awareness|attention|living standards?|quality of life|mental health|physical health|habits?|lifestyles?|behaviou?r|opinions?|safety|incomes?|knowledge|mood|way of life|future|needs';
/** Only after these: "give people life" and "people needs help" are something else. */
const OWNER_AFTER = 'improve|improves|improving|affect|affects|affecting|affected|protect|protects|protecting|change|changes|changing|changed|harm|harms|damage|damages|influence|influences|raise|raises|raising|attract|attracts|attracting|threaten|threatens|increase|increases|reduce|reduces|destroy|destroys|ruin|on|of|for|to|in|about';
const MISSING_ENDINGS = [
  { find: re(`\\b(${WHO_BREATHES}) breath(?= (?:fresh|clean|polluted|dirty|the|in|better|easily|deeply|air|this|more|well|normally)\\b)`), fix: ([who]) => `${who} breathe`, why: 'breathe (có chữ e ở cuối) là động từ “hít thở”, breath là danh từ “hơi thở”.' },
  { find: re(`\\b(${OWNER_AFTER}) (${any(OWNERS)}) (${THEIRS})\\b(?! (?:in|on|at|with|near|to)\\b)`), fix: ([before, who, what]) => `${before} ${OWNERS[who.toLowerCase()]} ${what}`, why: 'Nói một thứ của ai cần sở hữu cách: people\'s health, children\'s future, students\' lives.' },
];

// ---- amounts ----
const PLURALS = 'students|children|friends|cars|trees|things|books|problems|hours|days|times|places|vehicles|houses|buildings|words|subjects|lessons|exercises|tests|exams|animals|plants|jobs|games|films|movies|chores|mistakes|tourists|visitors|motorbikes|motorcycles|bikes|clothes|languages|countries|cities|activities|skills|opportunities|advantages|disadvantages|benefits';
const GROUPS = 'students|people|teenagers|children|young people|old people|parents|countries|schools|families|teachers|women|men';
const UNCOUNTED = 'money|water|information|advice|homework|luggage|rice|milk|sugar|salt|bread|traffic|knowledge|food|help|fun|furniture|rain|music|experience';
const MOST_WHY = 'most + danh từ (most students), hoặc most of the + danh từ (most of the students).';
const AMOUNTS = [
  { find: re(`\\b(how )?much (people|${PLURALS})\\b(?!')`), fix: ([how, noun], { match }) => (how ? null : keepCase(match, `many ${noun}`)), why: 'many đi với danh từ đếm được số nhiều, much đi với danh từ không đếm được.' },
  { find: re(`\\ba few (${UNCOUNTED})(?=${CLAUSE_END}| (?:to|for|about|from|of)\\b)`), fix: ([noun], { match }) => keepCase(match, `a little ${noun}`), why: 'a few đi với danh từ đếm được số nhiều, a little đi với danh từ không đếm được.' },
  { find: re('\\ba lots of\\b'), fix: (_, { match }) => keepCase(match, 'a lot of'), why: 'Viết a lot of hoặc lots of, không viết a lots of.' },
  { find: re('\\b(have|has|had|are|is|were|was|eat|with|do|spend|drink|get|learn|make|need|see|meet|buy) lot of\\b'), fix: ([before]) => `${before} a lot of`, why: 'Viết a lot of hoặc lots of, không viết lot of.' },
  { find: re(`\\b(?:the )?most of (${GROUPS})\\b`), fix: ([who], { match }) => keepCase(match, `most ${who}`), why: MOST_WHY },
  { find: re(`\\balmost (${GROUPS})\\b(?!')`), fix: ([who], { match }) => keepCase(match, `most ${who}`), why: 'almost nghĩa là “gần như”. Trước danh từ, “hầu hết” là most: most people.' },
  { find: re('\\balmost of (the|my|our|his|her|their|them|us)\\b'), fix: ([who], { match }) => keepCase(match, `most of ${who}`), why: 'almost nghĩa là “gần như”. “Hầu hết” là most: most of my friends.' },
  { find: re('\\bothers (people|students|countries|things|places|children|subjects|jobs|problems|animals|ways|friends|cities|schools|activities|languages|members|teachers)\\b'), fix: ([noun], { match }) => keepCase(match, `other ${noun}`), why: 'other đứng trước danh từ. others đứng một mình, không có danh từ theo sau.' },
  { find: re('\\banother (people|things|students|countries|places|problems|ways|reasons|subjects|activities|children|jobs|cities|languages|schools)\\b'), fix: ([noun], { match }) => keepCase(match, `other ${noun}`), why: 'another đi với danh từ số ít. Trước danh từ số nhiều dùng other.' },
  { find: re("\\beach others\\b(?!')"), fix: (_, { match }) => match.slice(0, -1), why: 'each other không thêm -s.' },
];

// ---- prepositions ----
const OWNER = 'the|my|your|his|her|their|our';
const AFFECTED = `our|my|your|his|her|their|people|us|me|them|human|humans|children|students|teenagers|the (?:environment|economy|climate|planet|earth|world|air|water)`;
const NOUN_COMING = /\b(?:a|an|the|no|any|some|have|has|had|bad|good|great|big|huge|serious|negative|positive|harmful|strong|direct)\s+$/i;   // "a great affect on": effect is meant
const PREPOSITIONS = [
  { find: re('\\b(go|goes|went|going|gone|come|comes|came|coming) to (there|here|abroad|upstairs|downstairs)\\b'), fix: ([verb, where]) => `${verb} ${where}`, why: 'here, there, abroad là trạng từ chỉ nơi chốn nên không có giới từ đứng trước.' },
  { find: re('\\b(?:to|in|at) abroad\\b'), fix: () => 'abroad', why: 'abroad là trạng từ nên không có giới từ đứng trước: study abroad, travel abroad.' },
  { find: re('\\b(can|could|please|to|will|should|must|may|you) contact with (me|him|her|us|them|you|the|my|your)\\b'), fix: ([before, who]) => `${before} contact ${who}`, why: `contact (động từ) ${NO_PREPOSITION}` },
  { find: re(`\\b(enter|enters|entered|entering) (?:to|into|in) ((?:${OWNER}|a|an|this|that) (?:room|house|class|classroom|school|university|building|college|kitchen|shop|library|hospital))\\b`), fix: ([verb, where]) => `${verb} ${where}`, why: `enter ${NO_PREPOSITION}` },
  { find: re(`\\b(I|you|we|they|he|she|to|can|could|must|should|will|please|not) (answer|answers|answered) (?:to|for) ((?:${OWNER}|this|these|all|some)(?: [a-z]+)? (?:questions?|letters?|emails?|phones?|messages?))\\b`), fix: ([who, verb, what]) => `${who} ${verb} ${what}`, why: `answer (động từ) ${NO_PREPOSITION}` },
  { find: re(`\\b(affects?|affected|affecting) (?:to|on) (${AFFECTED})\\b`), fix: ([verb, what], { start, text }) => (NOUN_COMING.test(text.slice(0, start)) ? null : `${verb} ${what}`), why: `affect (động từ) ${NO_PREPOSITION} Danh từ effect mới đi với on: have an effect on.` },
  { find: re(`\\b(effects?|influences?|impacts?) to (${AFFECTED})\\b`), fix: ([noun, what]) => `${noun} on ${what}`, why: 'effect, influence, impact đi với giới từ on.' },
  { find: re('\\b(I|we|they|you|he|she|students|people|teenagers|children) (lack|lacks|lacked) of\\b'), fix: ([who, verb]) => `${who} ${verb}`, why: `lack (động từ) ${NO_PREPOSITION} Danh từ lack mới đi với of: a lack of sleep.` },
  { find: re('\\b(reasons?) of (the|this|that|my|our|his|her|their)\\b'), fix: ([noun, next]) => `${noun} for ${next}`, why: 'reason đi với giới từ for: the reason for the delay.' },
  { find: re('\\b(solutions?) of (the|this|these|that|our|my)\\b'), fix: ([noun, next]) => `${noun} to ${next}`, why: 'solution đi với giới từ to: a solution to the problem.' },
  { find: re('\\bfamous (?:with|about|by) (its|their|his|her|beautiful|many|delicious|the(?! (?:age|time|end)\\b))\\b'), fix: ([next]) => `famous for ${next}`, why: 'Nổi tiếng về điều gì là famous for.' },
  { find: re(`\\b((?:take|takes|took|taking|taken) part|participat(?:e|es|ed|ing)) (?:at|on|to|into)\\b(?! (?:${WEEKDAYS}|weekends?|the weekend|\\d))`), fix: ([verb]) => `${verb} in`, why: 'Cụm cố định: take part in, participate in.' },
  { find: re('\\b(say|says|said|saying) (hello|goodbye|hi|thanks|thank you|sorry) with (me|him|her|them|us|you|everyone|my|his|the)\\b'), fix: ([verb, what, who]) => `${verb} ${what} to ${who}`, why: 'say hello, say goodbye, say sorry đi với to + người.' },
  { find: re('\\b(prefer(?:s|red)?) ((?!to )(?:[a-z]+ ){1,3}?)(?:more )?than\\b'), fix: ([verb, what]) => (/\b(rather|less|other|better|something|anything|[a-z]+er)\b/i.test(what) ? null : `${verb} ${what}to`), why: 'So sánh hai thứ với prefer: prefer A to B (prefer tea to coffee).' },
  { find: re('\\b(prefer(?:s|red)? to (?:[a-z]+ ){1,6}?)than\\b'), fix: ([before]) => (/\b(rather|more|less|other|better)\b/i.test(before) ? null : `${before}rather than`), why: 'prefer + “to” + động từ nguyên mẫu + rather than + động từ nguyên mẫu.' },
];

// ---- time words ----
/** "the club we took part in last year": here in, on, at belong to the verb before them. */
function dropBeforeTime([time], { match, start, text, verbs }) {
  const [before = ''] = text.slice(0, start).match(/[a-z']+(?=\s*$)/i) || [];
  return /'s$/i.test(before) || verbs.tagsOf(before.toLowerCase()).length ? null : keepCase(match, time);
}
const TIMES = [
  { find: re(`\\b(?:in|on|at) ((?:last|next|every) (?:${WEEKDAYS}|week|month|year|summer|winter|spring|autumn|weekend|night|morning|afternoon|evening|day)|this (?:morning|afternoon|evening|weekend))\\b(?!'| (?:of|life|lives)\\b)`), fix: dropBeforeTime, why: 'last, next, every, this + thời gian không có giới từ đứng trước.' },
  { find: re('\\b(?:in|on|at) (yesterday|today|tomorrow|tonight)(?=\\s*(?:[.,!?;]|$)| (?:and|but|because|I|we|they|he|she|morning|afternoon|evening)\\b)'), fix: dropBeforeTime, why: 'yesterday, today, tomorrow, tonight không có giới từ đứng trước.' },
  { find: re('\\bevery day (life|lives|activities|clothes|objects|things|language|tasks|problems|routines?)\\b'), fix: ([noun], { match }) => keepCase(match, `everyday ${noun}`), why: 'everyday viết liền là tính từ, đứng trước danh từ. every day viết rời nghĩa là “mỗi ngày”.' },
  { find: re('\\bhow long time\\b'), fix: (_, { match }) => match.slice(0, 8), why: 'how long đã có nghĩa “bao lâu” nên không thêm time.' },
];

// ---- verb patterns ----
const ing = (before) => (groups, { verbs }) => { const form = verbs.change(groups[groups.length - 1].toLowerCase(), 'VB', 'VBG'); return form ? `${before(groups)} ${form}` : null; };
const PATTERNS = [
  { find: re("\\b(am|is|are|was|were|'m|'re|'s)( very| so| really| always| quite)? busy to ([a-z]+)\\b"), fix: ing(([be, very = '']) => `${be}${very} busy`), why: 'Sau be busy dùng V-ing: be busy doing homework.' },
  { find: re('\\b((?:have|has|had|having|with|no|some|great|any|much) (?:difficulty|difficulties|trouble)) to ([a-z]+)\\b'), fix: ing(([before]) => before), why: 'Sau have difficulty, have trouble dùng V-ing: have difficulty learning English.' },
  { find: re("\\b(would rather|had better|'d rather|'d better)( not)? to ([a-z]+)\\b"), fix: ([before, not = '', verb]) => `${before}${not} ${verb}`, why: 'Sau would rather, had better dùng động từ nguyên mẫu không “to”.' },
  { find: re('\\btoo (tired|young|old|busy|shy|lazy|weak|ill|sick|scared|full|sleepy) for (going|doing|playing|working|studying|walking|driving|running|eating|getting|taking|making|talking|learning|reading|living|watching)\\b'), fix: ([adj, verb], { verbs }) => `too ${adj} to ${verbs.change(verb.toLowerCase(), 'VBG', 'VB')}`, why: 'too + tính từ + “to” + động từ nguyên mẫu.' },
];

// ---- fixed phrases ----
const PHRASES = { 'as i know': 'as far as I know', 'for examples': 'for example', 'by this way': 'in this way', 'with this way': 'in this way', 'in generally': 'in general', 'in shortly': 'in short', 'as the result': 'as a result', 'last but not the least': 'last but not least' };
const FIXED = [
  { find: re(`\\b(${any(PHRASES)})(?=,)`), fix: ([phrase], { start, text }) => (/\b(far|long|much|soon)\s+$/i.test(text.slice(0, start)) ? null : keepCase(phrase, PHRASES[phrase.toLowerCase()])), why: 'Đây là cụm cố định, cần viết đúng từng từ.' },
  { find: re('(^\\s*|, |\\b(?:but|and|because|so) )(on|to|with|as|for|by|from|following|according to) my (own |personal )?opinion(?=,| I\\b)'), fix: ([before, word, own = '']) => `${before}${keepCase(word, 'in')} my ${own}opinion`, why: 'Cụm cố định là in my opinion.' },
  { find: re('\\b(in my (?:own |personal )?opinion),? I (?:think|believe)(?: that)?\\b'), fix: ([opinion]) => `${opinion},`, why: 'In my opinion đã nêu ý kiến của người viết nên không cần thêm I think.' },
  { find: re('^(\\s*)me and my ([a-z]+)\\b'), fix: ([space, noun]) => `${space}My ${noun} and I`, why: 'Chủ ngữ dùng I, không dùng me, và I đứng sau cùng: My friends and I.' },
  { find: re('\\bhow do you think (?:about|of)\\b'), fix: (_, { match }) => keepCase(match, 'what do you think about'), why: 'Để hỏi ý kiến, dùng what do you think about, không dùng how.' },
  { find: re('\\b(go|goes|went|going) to the bed\\b'), fix: ([verb]) => `${verb} to bed`, why: 'go to bed (đi ngủ) không có the.' },
  { find: re(`\\b(have|has|had|having|eat|eats|ate) (?:a|the) (breakfast|lunch|dinner)(?=${CLAUSE_END}| together\\b)`), fix: ([verb, meal]) => `${verb} ${meal}`, why: 'Khi nói về bữa ăn hằng ngày, breakfast, lunch, dinner không có mạo từ.' },
  { find: re('\\b(play(?:s|ed|ing)?) the (football|soccer|badminton|volleyball|basketball|tennis|table tennis|chess)\\b(?! (?:match|game|matches|games))'), fix: ([verb, sport]) => `${verb} ${sport}`, why: 'Tên môn thể thao không đi với the. Tên nhạc cụ mới đi với the: play the piano.' },
  { find: re('\\b(protect|protects|protecting|love|loves|loving|in|with|about|save|destroy|destroys|destroying|harm|harms|to) the nature\\b(?! (?:of|reserve|park|and))'), fix: ([before]) => `${before} nature`, why: 'nature (thiên nhiên) không đi với the.' },
  { find: re('\\bviet ?nam (people|food|culture|students?|teenagers|dishes|families|teachers|language|children|women|men|traditions)\\b'), fix: ([noun]) => `Vietnamese ${noun}`, why: 'Tính từ chỉ quốc tịch là Vietnamese: Vietnamese people, Vietnamese food.' },
];

export const WORD_RULES = [...VERB_PAIRS, ...LOOK_ALIKE, ...MISSING_ENDINGS, ...AMOUNTS, ...PREPOSITIONS, ...TIMES, ...PATTERNS, ...FIXED];
