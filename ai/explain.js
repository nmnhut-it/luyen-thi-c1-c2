// Why a correction was made, in Vietnamese, for the changes the grammar model suggests. A change is
// { del, ins, prev, next }: words removed, words added, and the corrected words before and after.
// CASES are tried in order; the first that fits gives the reason.
import { BE, DETERMINERS, DO, HAVE, MODALS, PAST_MODALS, PREPOSITIONS } from './wordlists.js';
import { FEELINGS } from './rules_grammar.js';
import { AFTER_PREPOSITION_WHY, DO_WHY, EMBEDDED_WHY, FEELING_WHY, MODAL_WHY, ONE_NOUN_WHY, PAST_WHY, PURPOSE_WHY, THIRD_PERSON_WHY, TO_WHY } from './reasons.js';
import { pluralOf } from './nouns.js';
import { comparative, superlative } from './rules_tools.js';
import { isTypo, sharedStem } from './similar.js';

const list = (s) => s.split(' ');
const GERUND_VERBS = list('enjoy avoid finish mind suggest practise practice keep consider risk imagine deny admit quit recommend');
const TO_VERBS = list('want need decide hope plan agree learn try refuse promise expect offer afford choose prefer like love allow encourage ask tell help');
const CAUSING_VERBS = list('make let help');
const PLURAL_BEFORE = list('many few these those several some two three four five six seven eight nine ten both various');
const SINGULAR_BEFORE = list('a an one every each this that another either neither');
const UNCOUNTABLE = list('information advice homework furniture equipment knowledge news luggage traffic research progress pollution housework evidence software');
const PRONOUNS = list('i you he she it we they there who which that');
const THIS_THESE = list('this that these those');
const LINKERS = list('that which who whom whose where when what how if whether why');
const TIME_CLAUSE = list('if when unless until before after');
const ARTICLES = ['a', 'an', 'the'];
const TIME = /^(\d+|(mon|tues|wednes|thurs|fri|satur|sun)day|january|february|march|april|may|june|july|august|september|october|november|december|weekends?|morning|afternoon|evening|night|noon|midnight|summer|winter|spring|autumn)$/;
const LENGTH_OF_TIME = /^(minute|hour|day|week|month|year|decade|century|centurie)s?$/;
const POSSESSIVES = list('my your his her its our their');
const OBJECTS = list('me him her it us them');
const ACTIVITY_SUBJECT = /^(hobby|hobbies|job|dream|goal|aim|habit|interest|plan|way|problem|solution|idea|activity|thing|task|duty|advice)$/;
/** Words that sound or look alike, with the reason that tells them apart. */
const SOUND_ALIKE = [
  ["their there they're", 'their nghĩa là “của họ”, there nghĩa là “ở đó”, they\'re là they are.'],
  ["its it's", 'its nghĩa là “của nó”, it\'s là it is hoặc it has.'],
  ["your you're", 'your nghĩa là “của bạn”, you\'re là you are.'],
  ['then than', 'than dùng để so sánh, then nghĩa là “sau đó”.'],
  ['affect effect', 'affect là động từ (ảnh hưởng đến), effect là danh từ (sự ảnh hưởng).'],
  ['to too two', 'too nghĩa là “quá” hoặc “cũng”, two là số 2.'],
  ['lose loose losing loosing loses looses', 'lose là động từ (thua, mất), loose là tính từ (lỏng, rộng).'],
  ['that than', 'Sau so sánh hơn (better, taller, more…) dùng than.'],
  ['fishes fish', 'Số nhiều thường dùng của fish là fish, không thêm -es.'],
  ['flood floods flooding', 'flood là một trận lũ lụt (đếm được), flooding là tình trạng ngập lụt nói chung.'],
].map(([words, why]) => [list(words), why]);
/** Words students use as nouns, though a dictionary also lists them as verbs. */
const MAINLY_NOUNS = list('game book film question shop park photo picture project rule school sport step subject task tool tree word part side group team field flower friend fruit garden letter lesson list machine map market meal message minute month mountain number object page paper party pen pet plane plate price product program reason recipe river road rock room sea seat second ship skill stone store story street student table ticket time town toy uniform village visitor voice wall website week window');
const SKIPPED = list("not n't never always often usually also really just still already only even probably");
const SHORT_WORD = 5;
const PART_OF_SPEECH = [[/ly$/, 'trạng từ'], [/(tion|sion|ment|ness|ity|ence|ance|ism|ship|dom)$/, 'danh từ'], [/(ful|less|ous|ive|able|ible|al|ic|ant|ent|thy)$/, 'tính từ']];

const low = (w = '') => w.toLowerCase();
const isIn = (words, w) => words.includes(low(w));
const quote = (words) => `“${words.filter(Boolean).join(' ')}”`;
const one = (words) => (words.length === 1 ? low(words[0]) : '');
const glued = (words) => low(words.join(''));   // "it" + "'s" → "it's"
const soundAlike = (c) => SOUND_ALIKE.find(([set]) => set.includes(glued(c.del)) && set.includes(glued(c.ins)));
const has = (words, w) => words.some((x) => low(x) === w);
const partOf = (w) => (w.length > SHORT_WORD ? PART_OF_SPEECH.find(([end]) => end.test(w))?.[1] : undefined);   // not "want"
const before = (c, n = 1) => low(c.prev[c.prev.length - n]);

/** The nearest word before the change that is not "not", "always" and the like. */
const governor = (c) => low([...c.prev].reverse().find((w) => !isIn(SKIPPED, w)));
const isPluralOf = (many, single) => !!single && (many === pluralOf(single) || many === `${single}s`);
/** "cat → cats" after "two", "problem → problems" after "serious", but not "go → goes" after "she" or "can". */
function isNoun(c, verbs) {
  const g = governor(c);
  if ([c.del, c.ins].some((words) => MAINLY_NOUNS.includes(one(words)))) return true;
  if (isIn([...PRONOUNS, ...MODALS, ...DO, 'to'], g)) return isIn(['this', 'that'], g) && isIn([...BE, ...HAVE, ...DO, ...MODALS], c.next[0]);
  if (!verbs.baseOf(one(c.del)) || isIn(DETERMINERS, g) || isIn(['me', 'him', 'us', 'them'], g) || isIn(PREPOSITIONS, g) || /^\d+$/.test(g) || partOf(g) === 'tính từ') return true;
  return isIn([...BE, ...HAVE, ...MODALS], c.next[0]);
}

// ---- verb forms: what the word before asks for, then the tense ----
const PASSIVE = 'Câu bị động: be + quá khứ phân từ (V3/-ed).';
const AFTER = [
  [(g) => MODALS.includes(g), 'VB', () => MODAL_WHY],
  [(g) => DO.includes(g), 'VB', () => DO_WHY],
  [(g) => g === 'to', 'VB', () => TO_WHY],
  [(g) => g === 'to', 'VBG', () => '“to” ở đây là giới từ nên theo sau là V-ing: look forward to, be used to.'],
  [(g) => HAVE.includes(g), 'VBN', () => 'Sau have, has, had dùng quá khứ phân từ (V3/-ed).'],
  [(g, c) => BE.includes(g) && ACTIVITY_SUBJECT.test(before(c, 2)), 'VBG', () => 'Danh động từ (V-ing) làm bổ ngữ sau be: My hobby is reading.'],
  [(g) => BE.includes(g), 'VBG', () => 'be + V-ing: thì tiếp diễn.'],
  [(g) => BE.includes(g), 'VBN', () => PASSIVE],
  [(g) => PREPOSITIONS.includes(g), 'VBG', () => AFTER_PREPOSITION_WHY],
  [(g, c, verbs) => GERUND_VERBS.includes(verbs.baseOf(g)), 'VBG', (g) => `Sau ${g}, động từ ở dạng V-ing, không có “to”.`],
];
const TENSE = {
  VBZ: THIRD_PERSON_WHY,
  VB: 'Ở vị trí này dùng động từ nguyên mẫu, không thêm -s, -ed hay -ing.',
  VBD: PAST_WHY,
  VBN: 'Ở vị trí này dùng quá khứ phân từ (V3/-ed).',
  VBG: 'Ở vị trí này dùng dạng V-ing.',
};
const PAST_PERFECT = 'Việc xảy ra trước một việc khác trong quá khứ: had + quá khứ phân từ (V3/-ed).';
/** One verb became two: "live" → "have lived", "study" → "are studying", "am" → "have been". */
function longerTense(c, verbs) {
  const [helper, verb] = c.ins.map(low);
  if (helper === 'had') return PAST_PERFECT;
  if (isIn(HAVE, helper)) return verb === 'been' && verbs.tagsOf(low(c.next[0])).includes('VBG') ? 'Việc bắt đầu trong quá khứ và vẫn đang tiếp diễn: have, has + been + V-ing.' : 'Việc bắt đầu trong quá khứ và kéo dài tới hiện tại: have, has + quá khứ phân từ (V3/-ed).';
  if (!verbs.tagsOf(verb).includes('VBG')) return PASSIVE;
  return isIn(['was', 'were'], helper) ? 'Việc đang diễn ra tại một thời điểm trong quá khứ: was, were + V-ing.' : 'Việc đang diễn ra ở hiện tại: am, is, are + V-ing.';
}
const isLongerTense = (c, verbs) => c.del.length === 1 && c.ins.length === 2 && isIn([...HAVE, ...BE], c.ins[0]) && !!verbs.baseOf(one(c.del)) && verbs.baseOf(one(c.del)) === verbs.baseOf(low(c.ins[1]));
const modalReason = (c) => (has([...c.prev, ...c.next], 'if') ? 'Điều kiện không có thật: mệnh đề chính dùng would, could + động từ nguyên mẫu.' : 'Khi kể lại việc trong quá khứ, will đổi thành would, can đổi thành could, may đổi thành might.');

/** "makes the sea level rise": a causing verb a few words back, with its object in between. */
const isAfterMake = (c, verbs) => c.prev.slice(-6, -1).some((w) => CAUSING_VERBS.includes(verbs.baseOf(low(w))));
function verbReason(c, verbs) {
  const [from, to] = [low(c.del[c.del.length - 1]), one(c.ins)];
  if (isIn(BE, from) && isIn(BE, to)) return 'Động từ be phải hợp với chủ ngữ và thì: is, was đi với số ít; are, were đi với số nhiều.';
  const tags = verbs.tagsOf(to);
  const g = governor(c);
  const rule = AFTER.find(([fits, tag]) => tags.includes(tag) && fits(g, c, verbs));
  if (rule) return rule[2](g);
  if (to === 'had' && isIn(HAVE, from) && verbs.tagsOf(low(c.next[0])).includes('VBN')) return PAST_PERFECT;
  if (tags.includes('VBD') && has(c.prev, 'if') && c.next.some((w) => isIn(['would', 'could', 'might'], w))) return 'Điều kiện không có thật ở hiện tại: if + quá khứ đơn, would + động từ nguyên mẫu.';
  if (tags.includes('VB') && isAfterMake(c, verbs)) return 'Sau make, let, help + người hoặc vật dùng động từ nguyên mẫu không “to”.';
  if (tags.includes('VB') && verbs.tagsOf(from).includes('VBZ')) return 'Với chủ ngữ số nhiều hoặc I, you, we, they, động từ ở hiện tại đơn không thêm -s/-es.';
  return TENSE[tags.includes('VBD') ? 'VBD' : tags[0]];
}
const isVerbChange = (c, verbs) => {
  const [from, to] = [low(c.del[c.del.length - 1]), one(c.ins)];
  return (c.del.length === 1 || low(c.del[0]) === 'to') && !!verbs.baseOf(from) && verbs.baseOf(from) === verbs.baseOf(to);
};

// ---- nouns ----
function pluralReason(c) {
  const g = governor(c);
  if (c.prev.slice(-5).map(low).join(' ').includes('one of')) return 'Sau one of the… dùng danh từ số nhiều.';
  return isIn(PLURAL_BEFORE, g) || /^\d+$/.test(g) ? `Sau ${g} dùng danh từ số nhiều.` : 'Danh từ đếm được chỉ nhiều người hoặc nhiều vật cần thêm -s/-es.';
}
function singularReason(c) {
  const g = governor(c);
  if (isIn(['people', 'police', 'media'], one(c.ins))) return `${one(c.ins)} đã là danh từ số nhiều nên không thêm -s.`;
  if (isIn(UNCOUNTABLE, one(c.ins))) return `${one(c.ins)} không đếm được nên không thêm -s.`;
  return isIn(SINGULAR_BEFORE, g) ? `Sau ${g} dùng danh từ số ít.` : 'Danh từ này dùng ở số ít.';
}

// ---- added and removed words ----
/** The words around the change as a phrase to remember: "arrived at", "good at maths". */
const near = (c, words) => quote([c.prev[c.prev.length - 1], ...words, isIn(DETERMINERS, c.next[0]) || !/\w/.test(c.next[0] || '') ? '' : c.next[0]]);
function toReason(c, verbs) {
  const at = [1, 2].find((n) => TO_VERBS.includes(verbs.baseOf(before(c, n)) || before(c, n)));
  if (!at) return verbs.tagsOf(low(c.next[0])).includes('VB') ? 'Thiếu “to” trước động từ nguyên mẫu.' : `Thiếu giới từ: ${near(c, c.ins)}.`;
  return `${verbs.baseOf(before(c, at)) || before(c, at)} ${at === 2 ? '+ người ' : ''}+ “to” + động từ nguyên mẫu.`;
}
function addedReason(c, verbs) {
  const w = one(c.ins);
  if (w === 'the') return /(est|most|best|worst|first|last|only|same)$/.test(low(c.next[0])) ? 'So sánh nhất và các từ first, last, only, same cần có the.' : 'Dùng the trước người hoặc vật đã xác định, tức là người đọc biết đó là ai, là gì.';
  if (w === 'a' || w === 'an') return ONE_NOUN_WHY;
  if (w === 'to') return toReason(c, verbs);
  if (isIn(PREPOSITIONS, w)) return `Thiếu giới từ: ${near(c, c.ins)}.`;
  if (isIn(BE, w)) return 'Câu thiếu động từ be (am, is, are, was, were).';
  if (isIn([...HAVE, ...DO, ...MODALS], w)) return 'Câu thiếu trợ động từ.';
  if (isIn(LINKERS, w)) return 'Thiếu từ nối giữa hai mệnh đề.';
  const follows = c.next.find((x) => !isIn(SKIPPED, x));
  if (isIn(PRONOUNS, w)) return isIn([...BE, ...HAVE, ...DO, ...MODALS], follows) || verbs.baseOf(low(follows)) ? 'Mệnh đề thiếu chủ ngữ.' : `Thiếu tân ngữ sau động từ: ${near(c, c.ins)}.`;
  return `Câu thiếu ${quote(c.ins)}.`;
}
function removedReason(c, verbs) {
  const w = one(c.del);
  if (before(c) === w || low(c.next[0]) === w) return 'Từ này bị lặp.';
  if (isIn(ARTICLES, w)) return 'Danh từ không đếm được, hoặc danh từ nói chung, không cần mạo từ ở đây.';
  if (w === 'to' && isIn(MODALS, governor(c))) return AFTER[0][2]();
  if (w === 'will' && c.prev.some((x) => isIn(TIME_CLAUSE, x))) return 'Trong mệnh đề nói về tương lai bắt đầu bằng if, when, until…, dùng hiện tại đơn, không dùng will.';
  if (w === 'more' || w === 'most') return 'Tính từ đã ở dạng so sánh không đi với more hoặc most.';
  if (isIn(BE, w) && verbs.baseOf(low(c.next[0]))) return 'Hai động từ đứng liền nhau: bỏ be trước động từ thường.';
  if (w === 'so' || w === 'but') return `Hai vế câu đã có từ nối khác, không cần thêm ${w}.`;
  if (isIn(PRONOUNS, w) && !isIn(LINKERS, w)) return 'Câu đã có chủ ngữ, không nhắc lại bằng đại từ.';
  if (isIn(PREPOSITIONS, w)) return `Không cần giới từ ở đây: ${near(c, [])}.`;
  return `Thừa ${quote(c.del)}.`;
}

// ---- one word for another ----
function prepositionReason(c) {
  if (isIn(['since', 'for'], one(c.ins)) && c.next.slice(0, 3).some((w) => TIME.test(low(w)) || LENGTH_OF_TIME.test(low(w)))) return 'for + khoảng thời gian (for two years), since + mốc thời gian (since 2020).';
  if (TIME.test(low(c.next[0]))) return 'Giới từ chỉ thời gian: in + năm, tháng; on + ngày, thứ; at + giờ.';
  return `Giới từ đi với từ này: ${near(c, c.ins)}.`;
}
function wordFormReason(c, verbs) {
  const [from, to] = [one(c.del), one(c.ins)];
  if (verbs.baseOf(to) && !verbs.baseOf(from)) return 'Vị trí này cần động từ.';
  const part = partOf(to);
  if (part && part !== partOf(from)) return `Vị trí này cần ${part}.`;
  return partOf(from) === 'tính từ' && isIn(DETERMINERS, governor(c)) ? 'Vị trí này cần danh từ.' : 'Kiểm tra lại dạng từ hoặc chính tả.';
}

/** The moved word tells which rule of word order it is. */
function orderReason(c) {
  const helpers = [...BE, ...DO, ...HAVE, ...MODALS];
  if (isIn(helpers, c.ins[0]) && has(c.next, '?')) return 'Trong câu hỏi, be và trợ động từ (do, have, can, will…) đứng trước chủ ngữ.';
  if (c.del.some((w) => isIn(helpers, w))) return EMBEDDED_WHY;
  return low(c.ins[0]) === 'such' ? 'Trật tự từ: such + a, an + tính từ + danh từ.' : 'Trật tự từ trong cụm này chưa đúng.';
}

const CASES = [
  [(c) => FEELINGS[one(c.del)] === one(c.ins) || FEELINGS[one(c.ins)] === one(c.del), () => FEELING_WHY],
  [(c) => low(c.del.join(' ')) === low(c.ins.join(' ')), () => 'Viết hoa chữ đầu câu, đại từ I, tên riêng, tên ngôn ngữ, thứ và tháng.'],
  [(c) => c.moved, orderReason],
  [(c) => low(c.ins[0]) === 'it' && !!one(c.del) && one(c.del) === low(c.ins[1]), () => 'Câu thiếu chủ ngữ it: It is hot today.'],
  [isLongerTense, longerTense],
  [(c, verbs) => c.ins.length === 2 && low(c.ins[0]) === 'to' && verbs.tagsOf(one(c.del)).includes('VBG') && verbs.baseOf(one(c.del)) === low(c.ins[1]), () => 'Ở vị trí này dùng “to” + động từ nguyên mẫu.'],
  [(c) => [POSSESSIVES, OBJECTS].some((set) => isIn(set, one(c.del)) && isIn(set, one(c.ins))), () => 'Đại từ phải hợp với người hoặc vật được nhắc tới: he đi với his, him; she đi với her; they đi với their, them.'],
  [(c) => one(c.del) === 'it' && one(c.ins) === 'there', () => 'Để nói một nơi “có” gì, dùng there is, there are.'],
  [(c) => PAST_MODALS[one(c.del)] === one(c.ins), modalReason],
  [(c, verbs) => one(c.del) === 'for' && one(c.ins) === 'to' && verbs.tagsOf(low(c.next[0])).includes('VB'), () => PURPOSE_WHY],
  [(c) => one(c.ins) === 'any' && ['no', 'some'].includes(one(c.del)), () => 'Trong câu phủ định và câu hỏi dùng any, không dùng no hoặc some.'],
  [(c) => !c.del.length, addedReason],
  [(c) => !c.ins.length, removedReason],
  [(c) => c.del.length === 2 && isIn(ARTICLES, c.del[0]) && low(c.del[1]) === one(c.ins), (c, verbs) => removedReason({ ...c, del: [c.del[0]], ins: [], next: c.ins }, verbs)],
  [(c) => ['a an', 'an a'].includes(`${one(c.del)} ${one(c.ins)}`), () => 'an đứng trước nguyên âm (an hour, an idea), a đứng trước phụ âm (a university). Xét theo âm đọc, không theo chữ viết.'],
  [(c) => isIn(ARTICLES, one(c.del)) && isIn(ARTICLES, one(c.ins)), () => 'the đi với người hoặc vật đã xác định. a, an đi với một người hoặc vật nhắc tới lần đầu.'],
  [(c) => isIn(THIS_THESE, one(c.del)) && isIn(THIS_THESE, one(c.ins)), () => 'this, that đi với danh từ số ít; these, those đi với danh từ số nhiều.'],
  [(c) => low(c.ins[0]) === 'been' && /ing$/.test(low(c.ins[1])), () => 'Việc bắt đầu trong quá khứ và vẫn đang tiếp diễn: have, has + been + V-ing.'],
  [soundAlike, (c) => soundAlike(c)[1]],
  [(c, verbs) => isPluralOf(one(c.ins), one(c.del)) && isNoun(c, verbs), pluralReason],
  [(c, verbs) => isPluralOf(one(c.del), one(c.ins)) && (isNoun(c, verbs) || c.prev.slice(-4).some((w) => isIn(['a', 'an'], w))), singularReason],   // "a football club fans"
  [isVerbChange, verbReason],
  [(c) => c.del.length === 2 && c.ins.length === 2 && isPluralOf(low(c.ins[0]), low(c.del[0])), (c) => `Danh từ và động từ cùng ở số nhiều: ${quote(c.ins)}.`],
  [(c) => isIn(PREPOSITIONS, one(c.del)) && isIn(PREPOSITIONS, one(c.ins)), prepositionReason],
  [(c) => low(c.del[0]) === 'more' && /er$/.test(one(c.ins)), () => 'Tính từ ngắn so sánh hơn bằng cách thêm -er, không dùng more.'],
  [(c) => !!one(c.del) && comparative(one(c.del)) === one(c.ins), () => 'So sánh hơn: tính từ ngắn thêm -er.'],
  [(c) => !!one(c.del) && superlative(one(c.del)) === one(c.ins), () => 'So sánh nhất: the + tính từ ngắn thêm -est.'],
  [(c) => ['who', 'which'].includes(one(c.ins)) && isIn(LINKERS, one(c.del)), () => 'who chỉ người, which chỉ vật.'],
  [(c) => isIn(list('much many little few less fewer'), one(c.ins)), () => 'many, few đi với danh từ đếm được; much, little đi với danh từ không đếm được.'],
  [(c) => one(c.ins) === `${one(c.del)}ly`, () => 'Từ bổ nghĩa cho động từ hoặc tính từ là trạng từ (-ly).'],
  [(c, verbs) => isTypo(one(c.del), one(c.ins)) && !partOf(one(c.ins)) && !partOf(one(c.del)) && !verbs.baseOf(one(c.del)), () => 'Kiểm tra lại chính tả.'],
  [(c) => !!one(c.del) && !!one(c.ins) && sharedStem(one(c.del), one(c.ins)), wordFormReason],
];

export function explain(change, verbs) {
  const found = CASES.find(([fits]) => fits(change, verbs));
  return (found && found[1](change, verbs)) || `Nên viết ${quote(change.ins)}.`;
}
