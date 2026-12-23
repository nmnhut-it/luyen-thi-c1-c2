// Small closed word groups shared by the grammar explanations and by the filter for the model's suggestions.
const list = (s) => s.split(' ');
export const BE = list("be am is are was were been being 'm 're 's");
export const HAVE = list("have has had having 've");
export const DO = list('do does did');
export const MODALS = list("can could will would shall should may might must cannot ca wo 'll");
/** What a modal becomes in a text about the past, and after an unreal condition. */
export const PAST_MODALS = { will: 'would', can: 'could', may: 'might' };
export const PREPOSITIONS = list('about above across after against along among around as at before behind below beside between by despite down during for from in inside into like near of off on onto out outside over past since than through throughout to toward towards under until up upon via with within without');
/** Words that a noun follows. */
export const DETERMINERS = list('a an the this that these those my your his her its our their some any many few several more most other another all both each every no two three four five six seven eight nine ten hundred thousand million');
/** Parts of phrasal verbs: a suggestion to drop one is usually wrong ("come down on"). */
export const PARTICLES = list('up down out off away back over through around along on in');
export const FUNCTION_WORDS = new Set([...BE, ...HAVE, ...DO, ...MODALS, ...PREPOSITIONS,
  ...list("n't 'd a an the this that these those my your his her its our their mine yours i you he she it we they me him us them there here who which whom whose what where when why how if whether because so but and or nor yet although though while also too very more most much many little few less fewer least some any no not never all both each every other another others one ones such own same then than just only even ever still already again now well really quite rather lot lots kind being having myself yourself himself herself itself ourselves themselves someone anyone everyone nobody something anything everything nothing")]);
