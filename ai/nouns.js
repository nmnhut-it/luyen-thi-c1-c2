// Plural and singular of a noun, with the irregular ones students meet at school.
const IRREGULAR = { child: 'children', man: 'men', woman: 'women', person: 'people', foot: 'feet', tooth: 'teeth', mouse: 'mice', goose: 'geese', life: 'lives', wife: 'wives', knife: 'knives', leaf: 'leaves', shelf: 'shelves', half: 'halves', wolf: 'wolves', thief: 'thieves', loaf: 'loaves', potato: 'potatoes', tomato: 'tomatoes', hero: 'heroes', echo: 'echoes', gas: 'gases', bus: 'buses', crisis: 'crises', analysis: 'analyses', phenomenon: 'phenomena', movie: 'movies', cookie: 'cookies', tie: 'ties', pie: 'pies', zombie: 'zombies' };
const SINGLE = Object.fromEntries(Object.entries(IRREGULAR).map(([one, many]) => [many, one]));

export function pluralOf(word) {
  const known = IRREGULAR[word.toLowerCase()];
  if (known) return word[0] === word[0].toUpperCase() ? known[0].toUpperCase() + known.slice(1) : known;
  if (/(s|x|z|ch|sh)$/i.test(word)) return `${word}es`;
  return /[^aeiou]y$/i.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`;
}
export function singularOf(word) {
  const known = SINGLE[word.toLowerCase()];
  if (known) return word[0] === word[0].toUpperCase() ? known[0].toUpperCase() + known.slice(1) : known;
  if (/ies$/i.test(word)) return `${word.slice(0, -3)}y`;
  return word.slice(0, /(ss|x|z|ch|sh)es$/i.test(word) ? -2 : -1);
}
