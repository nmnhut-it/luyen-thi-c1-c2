// How alike two words are: the same word in another form, in another spelling, or with a typing mistake.
const MIN_TYPO_LENGTH = 5;
const MIN_STEM = 3;
const STEM_SHARE = 0.6;

/** "different" and "difference": the same beginning, for most of the shorter word. */
export function sharedStem(a, b) {
  const short = Math.min(a.length, b.length);
  let n = 0;
  while (n < short && a[n] === b[n]) n += 1;
  return n >= MIN_STEM && n >= short * STEM_SHARE;
}
const VARIANTS = [
  [/^maths$/, 'math'], [/^mum(s?)$/, 'mom$1'], [/^whilst$/, 'while'], [/^amongst$/, 'among'], [/^grey/, 'gray'], [/^tyre/, 'tire'], [/^yog(h?)urt/, 'yogurt'],
  [/^(lear|bur|spoi|spel|dream|lean|smel|spil)([nl]?)t$/, '$1$2ed'], [/^(to|after|for|back|up|down)wards$/, '$1ward'], [/visor/, 'viser'], [/dgement/, 'dgment'],
  [/(col|hon|lab|fav|neighb|behavi|hum|rum|harb|flav|od|vap|vig|sav|endeav|glam)our/, '$1or'], [/^(defen|offen|licen|practi)[cs]/, '$1s'], [/ae|oe/, 'e'],
  [/([iy])s(e|ed|es|er|ers|ing|ation|ations)$/, '$1z$2'], [/ll(ed|ing|er|ers|ment|ful)$/, 'l$1'], [/(l|ll)$/, 'l'], [/(t|b)re(s?)$/, '$1er$2'], [/mme(s?)$/, 'm$1'], [/ogue(s?)$/, 'og$1'],
];
/** The same word in British and American spelling, or in two spellings that are both right, gives the same result. */
export const american = (w) => VARIANTS.reduce((word, [find, put]) => word.replace(find, put), w);
/** One letter added, missing or wrong, or two swapped. */
export function isTypo(x, y) {
  if (Math.min(x.length, y.length) < MIN_TYPO_LENGTH || Math.abs(x.length - y.length) > 1) return false;
  let i = 0;
  while (x[i] === y[i]) i += 1;
  const [p, q] = [x.slice(i), y.slice(i)];
  return p.slice(1) === q.slice(1) || p.slice(1) === q || p === q.slice(1) || (p[0] === q[1] && p[1] === q[0] && p.slice(2) === q.slice(2));
}
