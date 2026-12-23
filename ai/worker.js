// Runs one small AI model in the background, on the student's own device. The page starts one worker per engine (ui/ai.js).
// Page → worker: { id, engine, task, data }. Worker → page, each with the same id: { type: 'load', loaded } (bytes),
// { type: 'ready' }, { type: 'step', done } (0–1), { type: 'result', value } or { type: 'error', message }.
// Nothing is sent anywhere else: the models are files of this site, and recordings and texts stay in this worker.
import { env, AutoModelForCTC, AutoModelForTokenClassification, AutoTokenizer, Tensor, pipeline } from './runtime/transformers.js';
import { Verbs, pickTag } from './gector.js';
import { reviewText } from './review.js';
import { Speller } from './spelling.js';
import { logProbs } from './phones.js';
import { checkReading } from './reading.js';
import { coveredPoints } from './ideas.js';
import { BlankListener } from './blank.js';

const MAX_THREADS = 4;
const START_ID = 50265;                 // the grammar model's own mark for the start of a sentence
const MAX_PIECES = 5;                   // longer words are cut, as in the model's training
const OPTIONS = { device: 'wasm', dtype: 'q8' };
const EDIT_LIMITS = { keepBias: 0.35, minProb: 0.65 };   // chosen on 70 learner errors and 250 correct sentences
const here = (path) => new URL(path, import.meta.url).href;

const settings = new URL(import.meta.url).searchParams;   // ?model=<folder under models/>&lists=<fingerprint>&runtime=<fingerprint>, from ui/ai.js
const CACHE = 'ai-models';
const model = settings.get('model');
const runtimeFile = (name) => here(`runtime/${name}?v=${settings.get('runtime')}`);

let onBytes = () => {};
/** Every download goes through here, so the page can show how much has arrived. */
async function countedFetch(url, options) {
  const response = await fetch(url, options);
  if (!response.ok || !response.body) return response;
  const counter = new TransformStream({ transform(chunk, out) { onBytes(chunk.byteLength); out.enqueue(chunk); } });
  return new Response(response.body.pipeThrough(counter), { status: response.status, headers: response.headers });
}
/** A small text file of the model, kept in the browser's cache next to the model itself. */
async function textFile(name) {
  const url = here(`models/${model}/${name}?v=${settings.get('lists')}`);
  const cache = self.caches ? await caches.open(CACHE) : null;
  const kept = await cache?.match(url);
  if (kept) return kept.text();
  const response = await countedFetch(url);
  if (!response.ok) throw new Error(`cannot fetch ${url}: ${response.status}`);
  await cache?.put(url, response.clone());
  return response.text();
}

// The library's "remote" host is this very site: that way it asks for sizes first and keeps every file in the browser's
// cache, so each model is downloaded once. A changed model has a new folder name (lib/ai_files.js).
env.allowLocalModels = false;
env.remoteHost = here('models/');
env.remotePathTemplate = '{model}/';
env.cacheKey = CACHE;
env.fetch = countedFetch;
env.backends.onnx.wasm.wasmPaths = { mjs: runtimeFile('ort-wasm-simd-threaded.mjs'), wasm: runtimeFile('ort-wasm-simd-threaded.wasm') };
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.min(MAX_THREADS, navigator.hardwareConcurrency || 1) : 1;

// ---- the four engines: load() once, then tasks by name ----
const ENGINES = {
  /** Speech → text. transcribe({ chunks }) → one string per chunk of 16 kHz sound.
      answer({ audio, sentence, accepted }) → what was said for the blank of a sentence (blank.js). */
  speech: {
    async load() {
      const listen = await pipeline('automatic-speech-recognition', model, OPTIONS);
      const blanks = new BlankListener({ model: listen.model, tokenizer: listen.tokenizer, processor: listen.processor, Tensor });
      return {
        answer: (job) => blanks.answer(job),
        async transcribe({ chunks }, step) {
          const texts = [];
          for (const [i, chunk] of chunks.entries()) {
            texts.push((await listen(chunk)).text.trim());
            step((i + 1) / chunks.length);
          }
          return texts;
        },
      };
    },
  },
  /** Speech → sounds. check({ audio, words }) → which words of the sentence had an unclear sound. */
  sounds: {
    async load() {
      const [net, names] = await Promise.all([AutoModelForCTC.from_pretrained(model, OPTIONS), textFile('symbols.json').then(JSON.parse)]);
      const blank = names.indexOf('[PAD]');
      return {
        async check({ audio, words }) {
          const { logits } = await net({ input_values: new Tensor('float32', evenLoudness(audio), [1, audio.length]) });
          const ids = words.map((w) => ({ text: w.text, readings: w.readings.map((r) => r.split(' ').map((p) => names.indexOf(p))) }));
          return checkReading(logProbs(logits.data, logits.dims[2]), ids, { names, blank });
        },
      };
    },
  },
  /** Text → grammar suggestions. review({ text }) → [{ start, end, original, replacement, why }]. */
  grammar: {
    async load() {
      const [net, tokenizer, table, words] = await Promise.all([AutoModelForTokenClassification.from_pretrained(model, { ...OPTIONS, use_external_data_format: true }), AutoTokenizer.from_pretrained(model), textFile('verbs.txt'), textFile('words.txt')]);
      const tools = { tag: makeTagger(net, tokenizer), verbs: new Verbs(table), speller: new Speller(words) };
      return { review: ({ text }, step) => reviewText(text, { ...tools, onProgress: step }) };
    },
  },
  /** Text → which ideas it mentions. cover({ text, points, cut }) → one true/false per point. */
  meaning: {
    async load() {
      const embed = await pipeline('feature-extraction', model, OPTIONS);
      const vectors = async (texts) => (await embed(texts, { pooling: 'mean', normalize: true })).tolist();
      return { cover: (data, step) => coveredPoints(data, vectors, step) };
    },
  },
};

/** The phoneme model expects sound with mean 0 and variance 1. */
function evenLoudness(audio) {
  const mean = audio.reduce((s, v) => s + v, 0) / audio.length;
  const spread = Math.sqrt(audio.reduce((s, v) => s + (v - mean) ** 2, 0) / audio.length + 1e-7);
  return audio.map((v) => (v - mean) / spread);
}

/** words → one { label, prob } per word, the first for the start of the sentence (see gector.js). */
function makeTagger(net, tokenizer) {
  const labels = net.config.id2label;
  const names = Array.from({ length: Object.keys(labels).length }, (_, i) => labels[i]);
  const whole = (numbers) => new Tensor('int64', BigInt64Array.from(numbers, BigInt), [1, numbers.length]);
  return async (words) => {
    const ids = [START_ID];
    const first = [0];
    words.forEach((w) => { first.push(ids.length); ids.push(...tokenizer.encode(` ${w}`, { add_special_tokens: false }).slice(0, MAX_PIECES)); });
    const { logits } = await net({ input_ids: whole(ids), attention_mask: whole(ids.map(() => 1)) });
    return first.map((t) => pickTag(logits.data.subarray(t * names.length, (t + 1) * names.length), names, EDIT_LIMITS));
  };
}

// ---- messages ----
let ready = null;
let loaded = 0;
/** Loads the engine once; `tell` hears about every byte that arrives. */
function engineOf(name, tell) {
  onBytes = (count) => { loaded += count; tell(loaded); };
  ready ||= ENGINES[name].load().catch((e) => { ready = null; throw e; });
  return ready;
}

async function answer({ id, engine, task, data }) {
  const send = (type, more) => self.postMessage({ id, type, ...more });
  try {
    const tasks = await engineOf(engine, (bytes) => send('load', { loaded: bytes }));
    send('ready');
    send('result', { value: task ? await tasks[task](data, (done) => send('step', { done })) : true });
  } catch (e) {
    send('error', { message: String(e?.message || e) });
  }
}
/** One message at a time: a model cannot run twice at once. */
let queue = Promise.resolve();
self.onmessage = ({ data }) => { queue = queue.then(() => answer(data)); };
