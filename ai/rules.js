// Mistakes Vietnamese students make again and again and a pattern can find for certain. They run before the grammar model,
// so the student gets the exact Vietnamese reason. A rule: `find` (pattern), `fix` (match groups → corrected text), `why`.
// No lookbehind in the patterns: iPhones before iOS 16.4 cannot read a script that contains one.
import { ASKED_FOR, SHORT_ADJECTIVES, any, capital, comparative, keepCase, re, tenseOf } from './rules_tools.js';
import { GRAMMAR_RULES } from './rules_grammar.js';
import { WORD_RULES } from './rules_words.js';
import { FORM_RULES } from './rules_verbs.js';
import { PAST_MODALS } from './wordlists.js';

const COMPARATIVES = 'better|worse|bigger|smaller|easier|harder|faster|slower|cheaper|taller|shorter|stronger|weaker|higher|lower|older|younger|happier|healthier|busier|earlier|longer|richer|poorer|safer|nicer|cleaner|larger|closer|warmer|hotter|cooler|colder|friendlier';
const COUNTED_NOUNS = 'people|adults|workers|students|women|men|citizens|cars|houses|buildings|cities|homes|schools|families|children|generations';
const PLACES = 'village|city|town|country|school|class|classroom|house|family|area|neighbourhood|neighborhood|hometown|street|room|garden|region|world|park|library';
const UNCOUNTABLE = 'information|advice|homework|furniture|equipment|knowledge|luggage|traffic|evidence|software|housework|pollution';
const PERSON = 'me|him|her|us|them|you|people|students|children|teenagers';
const MISSING_APOSTROPHE = { dont: "don't", doesnt: "doesn't", didnt: "didn't", cant: "can't", isnt: "isn't", arent: "aren't", wasnt: "wasn't", werent: "weren't", havent: "haven't", hasnt: "hasn't", hadnt: "hadn't", shouldnt: "shouldn't", couldnt: "couldn't", wouldnt: "wouldn't", mustnt: "mustn't", im: "I'm", ive: "I've", youre: "you're", theyre: "they're", thats: "that's", whats: "what's", theres: "there's" };
const WRITTEN_APART = { alot: 'a lot', infact: 'in fact', aswell: 'as well', atleast: 'at least', eventhough: 'even though', eachother: 'each other', hardwork: 'hard work', highschool: 'high school', ofcourse: 'of course', infront: 'in front', incase: 'in case', everytime: 'every time', eventhought: 'even though', donnot: 'do not', donot: 'do not', alittle: 'a little', abit: 'a bit', inorder: 'in order', eachday: 'each day', everynight: 'every night' };
const AFTER_VERY = { harm: 'harmful', danger: 'dangerous', success: 'successful', beauty: 'beautiful', health: 'healthy', importance: 'important', difficulty: 'difficult', convenience: 'convenient', benefit: 'beneficial', peace: 'peaceful', pollution: 'polluted', independence: 'independent', confidence: 'confident' };
const PARTICIPLES = { went: 'gone', did: 'done', saw: 'seen', took: 'taken', gave: 'given', wrote: 'written', spoke: 'spoken', ate: 'eaten', drank: 'drunk', began: 'begun', broke: 'broken', chose: 'chosen', drove: 'driven', fell: 'fallen', flew: 'flown', forgot: 'forgotten', knew: 'known', grew: 'grown', swam: 'swum', sang: 'sung', threw: 'thrown', wore: 'worn', stole: 'stolen', became: 'become', came: 'come', ran: 'run' };
/** School verbs that never take -ed. Verbs with two right forms (learned, learnt) are left out on purpose. */
const IRREGULAR = new Set('become begin break bring build buy catch choose come cost cut deal do draw drink drive eat fall feed feel fight find fly forget get give go grow hear hit hold hurt keep know leave lend let lose make mean meet pay put read ride ring rise run say see sell send set shake shoot shut sing sit sleep speak spend stand steal stick strike swim take teach tell think throw understand wake wear win write'.split(' '));
/** After everyone, nobody… the verb is singular. Only verbs that cannot be read as something else here. */
const AFTER_EVERYONE = 'have|go|want|need|know|help|love|think|feel|work|live|use|try|make|take|get|say|come|do|learn|play|study|enjoy|agree|believe|become|understand|care|hope|speak|look|bring|share|eat';
const DOUBLE_PLURAL = { childrens: 'children', feets: 'feet', teeths: 'teeth', mices: 'mice' };

const isPlural = (rest) => /^\s+(a lot of|lots of|a number of|a few|a variety of|many|some|several|few|various|\d+|two|three|four|five|six|seven|eight|nine|ten|[a-z]+s\b)/i.test(rest);
const thereBe = (rest) => (isPlural(rest) || !/^\s+(a|an|one|no|nowhere|nothing|something|someone|somebody|nobody|enough|little|much)\b/i.test(rest) ? 'are' : 'is');

const SLIPS = { doens: "doesn't", dosen: "doesn't", dosn: "doesn't", deosn: "doesn't", doen: "doesn't", didin: "didn't", cann: "can't", dont: "don't", didnt: "didn't", doesnt: "doesn't", cant: "can't" };
/** "does'nt", "doens't", "dont'" → the right short form; null for one that is right. */
function shortForm(a, end, b) {
  const word = a || b;
  const right = SLIPS[word.toLowerCase()];
  if (right) return keepCase(word, right);
  return end === 'nt' ? `${word}n't` : null;
}

/** fix(groups, { match, rest, start, text, tense, verbs }): `rest` is the text after the match, `text` the whole sentence,
    `tense` as in tenseOf(). */
const RULES = [
  { find: re("\\b(he|she|it) (dont|don't|donot|do not)\\b"), fix: ([who, not]) => `${who} ${/ /.test(not) ? 'does not' : "doesn't"}`, why: 'Với he, she, it, phủ định ở hiện tại đơn là doesn\'t (does not) + động từ nguyên mẫu.' },
  { find: re(`\\b(?:(doens|dosen|dosn|deosn|doen|did|does|do|is|are|was|were|ca|wo|could|would|should|have|has|had)'(t|nt)|(didin|cann|dont|didnt|doesnt|cant)'t?)(?![a-z])`), fix: ([a, end, b]) => shortForm(a, end, b), why: 'Dạng rút gọn viết đúng là don\'t, doesn\'t, didn\'t, can\'t.' },
  { find: re(`\\b(${any(MISSING_APOSTROPHE)})\\b`), fix: ([w]) => keepCase(w, MISSING_APOSTROPHE[w.toLowerCase()]), why: 'Dạng rút gọn cần dấu nháy đơn: don\'t, can\'t, I\'m.' },
  { find: /\bi(?=\s|'(?:m|ve|d|ll)\b|$)/g, fix: () => 'I', why: 'Đại từ I luôn viết hoa.' },
  { find: re('^(\\s*(?:although|though|even though)\\b[^,;]*,)\\s*but\\b'), fix: ([a]) => a, why: 'Câu đã có although hoặc though nên không dùng thêm but.' },
  { find: re('^(\\s*(?:although|even though)\\b[^,;]*?) but\\b'), fix: ([a]) => `${a},`, why: 'Câu đã có although hoặc though nên không dùng thêm but.' },
  { find: re('^(\\s*because\\b(?! of)[^,;]*,)\\s*so\\b(?! that| far| much| many)'), fix: ([a]) => a, why: 'Câu đã có because nên không dùng thêm so.' },
  { find: re('\\b(I|we|you|they|he|she) (also |still )?very (like|love|enjoy|want|hate|need|appreciate)(s?)\\b'), fix: ([who, adv = '', verb, s]) => `${who} ${adv}really ${verb}${s}`, why: 'very không đứng trước động từ. Dùng really, hoặc viết like … very much.' },
  { find: re('\\b(discuss(?:es|ed|ing)?|mention(?:s|ed|ing)?|emphasi[sz](?:e|es|ed|ing)|marr(?:y|ies|ied)|resembles?|comprises?) (about|on|with|to|of)\\b'), fix: ([verb, prep]) => dropPreposition(verb, prep), why: 'Động từ này đi thẳng với tân ngữ, không cần giới từ.' },
  { find: re('\\b(am|is|are|was|were|be|been|get|gets|got|getting) married with\\b'), fix: ([be]) => `${be} married to`, why: 'Cụm đúng là be married to + người.' },
  { find: re(`\\bmore (${COMPARATIVES})\\b(?! (?:${COUNTED_NOUNS})\\b)`), fix: ([adj]) => adj, why: 'Tính từ đã ở dạng so sánh hơn (-er, better, worse) không đi với more.' },
  { find: re(`\\b(is|are|was|were|be|become|becomes|became|gets?|feels?|looks?)( much| far| even| a lot)? more (${SHORT_ADJECTIVES})\\b(?!-)`), fix: ([be, much = '', adj]) => `${be}${much} ${comparative(adj.toLowerCase())}`, why: 'Tính từ ngắn so sánh hơn bằng cách thêm -er, không dùng more.' },
  { find: re('\\bthe most (?!interest|honest|modest)([a-z]{2,}est|best|worst)\\b'), fix: ([adj]) => `the ${adj}`, why: 'Tính từ đã ở dạng so sánh nhất (-est, best, worst) không đi với most.' },
  { find: re("(^\\s*|[,;:] |\\b(?:and|but|that|because|so|if|when|where|think|believe|know|say) )(there) (?:have|has)\\b(?! (?:been|to be|\\w+ been)\\b)"), fix: ([before, there], { rest }) => `${before}${there} ${thereBe(rest)}`, why: 'Để nói một nơi “có” gì, dùng there is, there are, không dùng there have.' },
  { find: re(`^(\\s*(?:in|at) (?:my|our|this|that|the) (?:[a-z]+ )?(?:${PLACES})),? (?:have|has)\\b`), fix: ([where], { rest }) => `${where}, there ${thereBe(rest)}`, why: 'Câu thiếu chủ ngữ. Để nói một nơi “có” gì, dùng there is, there are.' },
  { find: re('\\b(said|told (?:me|him|her|us|them|you)|thought|promised)( that)? (I|he|she|it|we|they|you) (will|can|may)\\b'), fix: ([v, that = '', who, modal]) => `${v}${that} ${who} ${PAST_MODALS[modal.toLowerCase()]}`, why: 'Câu tường thuật với said, told, thought: will lùi thành would, can thành could.' },
  { find: re(`\\bsuggest(s|ed)? (${PERSON}) to\\b`), fix: ([end = '', who]) => `advise${end === 'ed' ? 'd' : end} ${who} to`, why: 'Không dùng suggest + người + to. Dùng advise + người + to, hoặc suggest that + mệnh đề.' },
  { find: re('\\b(explain(?:s|ed)?) (me|us|him|her)\\b(?= (?:the|how|why|what|that|this|a|my|about)\\b)'), fix: ([v, who]) => `${v} to ${who}`, why: 'explain đi với to trước người nghe: explain to me.' },
  { find: re('\\b(very|so|really|is|are|was|were|be|more|most|a) (harm|use|help|care|hope|peace|wonder|success|colou?r|stress|pain|power|meaning|cheer) full\\b'), fix: ([before, word]) => `${before} ${word}ful`, why: 'Đuôi tính từ là -ful, viết liền và chỉ có một chữ l: useful, helpful.' },
  { find: re(`\\bvery (${any(AFTER_VERY)})\\b`), fix: ([noun]) => `very ${AFTER_VERY[noun.toLowerCase()]}`, why: 'Sau very cần tính từ, không dùng danh từ.' },
  { find: re('\\baccording to me\\b'), fix: (_, { match }) => keepCase(match, 'in my opinion'), why: 'Để nêu ý kiến của người viết, dùng in my opinion. according to dành cho ý kiến của người khác.' },
  { find: re('\\bin the other hand\\b'), fix: (_, { match }) => keepCase(match, 'on the other hand'), why: 'Cụm từ cố định là on the other hand.' },
  { find: re('\\bin (?:the )?internet\\b'), fix: () => 'on the internet', why: 'Giới từ đi với the internet là on.' },
  { find: re('\\b(?:in nowadays|now a days?|nowaday)\\b'), fix: (_, { match }) => keepCase(match, 'nowadays'), why: 'Viết liền một từ: nowadays, không có giới từ đứng trước.' },
  { find: re('^(\\s*)beside(,| that,| this,)'), fix: ([space, rest]) => `${space}Besides${rest}`, why: 'beside nghĩa là “bên cạnh”, besides nghĩa là “ngoài ra”.' },
  { find: re(`\\b(${any(WRITTEN_APART)})\\b`), fix: ([w]) => keepCase(w, WRITTEN_APART[w.toLowerCase()]), why: 'Cụm này viết tách thành hai từ.' },
  { find: re('\\beveryday\\b(?=\\s*(?:[.,!?]|$)| (?:to|after|before|at|with|because|and|but|for|so)\\b)'), fix: () => 'every day', why: 'every day (mỗi ngày) viết rời. everyday viết liền là tính từ, đứng trước danh từ.' },
  { find: re(`\\b(let|lets|make|makes|made) (${PERSON}) to (?=[a-z])`), fix: ([v, who]) => `${v} ${who} `, why: 'Sau let, make + người dùng động từ nguyên mẫu không “to”.' },
  { find: re('\\b(can|could) able to\\b'), fix: ([modal]) => modal, why: 'can đã có nghĩa “có thể” nên không đi với able to.' },
  { find: re('\\bI and (my|the) ([a-z]+)\\b'), fix: ([my, noun], { start }) => `${start === 0 ? capital(my) : my} ${noun} and I`, why: 'Trong tiếng Anh, I đứng sau cùng: my friends and I.' },
  { find: re('\\b(go|goes|went|going|come|comes|came|coming|gets?|got|returns?|returned|back) to home\\b'), fix: ([v]) => `${v} home`, why: 'home sau go, come, get không cần “to”.' },
  { find: re('\\b(go|goes|went|going|gone) to (shopping|swimming|fishing|camping|jogging|cycling|hiking|skating|dancing|sightseeing|running)\\b(?! (?:class|classes|lessons?|clubs?|practice|school|centres?|centers?|pools?|competitions?|malls?|events?)\\b)'), fix: ([v, ing]) => `${v} ${ing}`, why: 'Hoạt động giải trí dùng go + V-ing, không có “to”: go shopping, go swimming.' },
  { find: re('\\b(listen(?:s|ed|ing)?) (music|songs|the radio|podcasts|me|him|her|them|my|your|their|our|his|people|teachers|others)\\b'), fix: ([v, what]) => `${v} to ${what}`, why: 'listen luôn đi với “to” trước tân ngữ.' },
  { find: re('\\b(wait(?:s|ed|ing)?) (me|him|her|us|them|you|my|the bus|the train)\\b'), fix: ([v, what]) => `${v} for ${what}`, why: 'wait luôn đi với for trước tân ngữ.' },
  { find: re(`\\bmany (${UNCOUNTABLE})s?\\b`), fix: ([noun], { match }) => keepCase(match, `a lot of ${noun}`), why: 'Danh từ này không đếm được: không thêm -s và không đi với many.' },
  { find: re(`\\b(${UNCOUNTABLE})s\\b`), fix: ([noun]) => noun, why: 'Danh từ này không đếm được nên không thêm -s.' },
  { find: re('\\bchildrens(?= (?:health|future|education|books?|clothes|toys?|games?|parents|lives|rights|hospital|rooms?|day)\\b)'), fix: (_, { match }) => keepCase(match, "children's"), why: 'Sở hữu cách của children là children\'s.' },
  { find: re(`\\b(${any(DOUBLE_PLURAL)})\\b`), fix: ([w]) => keepCase(w, DOUBLE_PLURAL[w.toLowerCase()]), why: 'Danh từ này đã ở dạng số nhiều nên không thêm -s.' },
  { find: re(`(^\\s*|, |\\b(?:if|when|because|and|but|so|that|where|while|then) )(every(?:one|body)|some(?:one|body)|no ?(?:one|body)) (${AFTER_EVERYONE})\\b`), fix: ([before, who, verb], { verbs, text }) => (ASKED_FOR.test(text) ? null : `${before}${who} ${verbs.change(verb.toLowerCase(), 'VB', 'VBZ')}`), why: 'everyone, someone, nobody… là số ít nên động từ ở hiện tại đơn thêm -s/-es.' },
  { find: re('\\ban advice\\b'), fix: () => 'a piece of advice', why: 'advice không đếm được. “Một lời khuyên” là a piece of advice.' },
  { find: re('\\bsince (one|two|three|four|five|six|seven|eight|nine|ten|\\d{1,2}|many|several|a few) (years?|months?|weeks?|days?|hours?|minutes?)\\b(?! ago)'), fix: ([n, unit]) => `for ${n} ${unit}`, why: 'for + khoảng thời gian (for two years), since + mốc thời gian (since 2020).' },
  { find: re("\\b(I|we|they|you)(?: am| are|'m|'re) (agree|disagree|think|hope|believe|want)\\b"), fix: ([who, v]) => `${who} ${v}`, why: 'agree, think, hope, want là động từ thường, không đứng sau be.' },
  { find: re("\\bit(?: is|'s) depends? (?:on|in|of)\\b"), fix: (_, { match }) => `${match.slice(0, 2)} depends on`, why: 'depend là động từ thường, không đứng sau be. Giới từ đi kèm là on.' },
  { find: re('\\b(spend|spends|spent) ((?:[a-z]+ ){1,4}?(?:time|hours?|minutes|money|days?|weekends?)) to ([a-z]+)\\b'), fix: ([v, what, verb], { verbs }) => { const ing = verbs.change(verb, 'VB', 'VBG'); return ing && !/ing /.test(what) ? `${v} ${what} ${ing}` : null; }, why: 'spend + thời gian, tiền bạc + V-ing.' },
  { find: re('\\b(takes?|took|taken) ((?:[a-z]+ ){0,5}?(?:time|hours?|minutes?|days?|weeks?|months?|years?)) for ([a-z]+ing)\\b'), fix: ([v, what, ing], { verbs }) => { const base = verbs.change(ing, 'VBG', 'VB'); return base ? `${v} ${what} to ${base}` : null; }, why: 'It takes + người + thời gian + “to” + động từ nguyên mẫu.' },
  { find: re(`\\b(have|has|had|haven't|hasn't|hadn't|'ve) ((?:never|ever|already|just|also|not) )?(${any(PARTICIPLES)})\\b`), fix: ([have, adv = '', past]) => `${have} ${adv}${PARTICIPLES[past.toLowerCase()]}`, why: 'Sau have, has, had dùng quá khứ phân từ (V3/-ed), không dùng dạng quá khứ đơn.' },
  { find: re('\\b(?:(have|has|had|was|were|been|be|is|are|get|got) )?([a-z]+ed)\\b'), fix: ([helper, wrong], { verbs }) => irregular(helper, wrong, verbs), why: 'Động từ bất quy tắc: dạng quá khứ không thêm -ed mà phải học thuộc.' },
  { find: re('\\b(that|which|will|can|may|might|could|would|to|not|also|badly|seriously) effect(s|ed)?(?= (?:our|the|my|your|his|her|their|people|us|me|them|you|human|children|students|everyone)\\b)'), fix: ([before, end = '']) => `${before} affect${end}`, why: 'affect là động từ (ảnh hưởng đến), effect là danh từ (sự ảnh hưởng).' },
  { find: re('\\b(an|the|bad|good|negative|positive|great|big|serious|harmful|strong) affect(s)?\\b'), fix: ([before, end = '']) => `${before} effect${end}`, why: 'effect là danh từ (sự ảnh hưởng), affect là động từ (ảnh hưởng đến).' },
  { find: re('\\b(needs?|wants?|gains?) (more )?independent\\b(?! [a-z]+s\\b)'), fix: ([v, more = '']) => `${v} ${more}independence`, why: 'Sau need, want, gain cần danh từ: independence.' },
];

/** "meeted" → "met", "have eated" → "have eaten"; null for a word that is right or not known. */
function irregular(helper, wrong, verbs) {
  const word = wrong.toLowerCase();
  const stem = word.slice(0, -2);
  const base = [stem, word.endsWith('eed') ? '' : `${stem}e`, stem.replace(/(.)\1$/, '$1')].find((w) => IRREGULAR.has(w));   // heared, choosed, cutted
  return base ? [helper, verbs.change(base, 'VB', helper ? 'VBN' : 'VBD')].filter(Boolean).join(' ') : null;
}

function dropPreposition(verb, prep) {
  const pairs = { discuss: 'about', mention: 'about', emphasi: 'on', marr: 'with', resembl: 'to with', compris: 'of' };
  const stem = Object.keys(pairs).find((s) => verb.toLowerCase().startsWith(s));
  if (!pairs[stem].split(' ').includes(prep.toLowerCase())) return null;
  return /^married$/i.test(verb) ? null : verb;
}

/** Cuts the words that are the same on both sides, so only the changed part is marked. */
function trim(start, original, replacement) {
  const a = original.split(' ');
  const b = replacement.split(' ');
  let from = start;
  while (a.length > 1 && b.length > 1 && a[0] === b[0]) { from += a.shift().length + 1; b.shift(); }
  while (a.length > 1 && b.length > 1 && a[a.length - 1] === b[b.length - 1]) { a.pop(); b.pop(); }
  return { start: from, end: from + a.join(' ').length, original: a.join(' '), replacement: b.join(' ') };
}

/** All rule hits in one sentence, in order, none overlapping. `usualTense`: 'past' or 'present', for a sentence that shows none. */
export function findRuleHits(sentence, verbs, usualTense = 'present') {
  const text = sentence.replace(/[’‘]/g, "'");
  const tense = tenseOf(text) || usualTense;
  const hits = [];
  [...RULES, ...GRAMMAR_RULES, ...WORD_RULES, ...FORM_RULES].forEach(({ find, fix, why }) => {
    for (const m of text.matchAll(find)) {
      const fixed = fix(m.slice(1), { match: m[0], rest: text.slice(m.index + m[0].length), start: m.index, text, tense, verbs });
      if (fixed === null || fixed === m[0]) continue;
      const hit = { ...trim(m.index, m[0], fixed), why };
      if (!hits.some((h) => h.start < hit.end && hit.start < h.end)) hits.push(hit);
    }
  });
  return hits.sort((a, b) => a.start - b.start);
}

/** The sentence with every hit corrected. */
export function applyHits(sentence, hits) {
  return hits.reduceRight((s, h) => s.slice(0, h.start) + h.replacement + s.slice(h.end), sentence);
}
