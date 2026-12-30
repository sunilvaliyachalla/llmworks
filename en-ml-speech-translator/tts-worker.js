/**
 * Offline Malayalam TTS Worker (facebook/mms-tts-mal ONNX export)
 * ----------------------------------------------------------------
 * Note: `Xenova/mms-tts-mal` is not published on Hugging Face. This worker uses
 * `naklitechie/mms-tts-ml-ONNX`, a verbatim ONNX export of Meta's
 * `facebook/mms-tts-mal` (CC-BY-NC-4.0), with:
 *   - model.onnx (114.3 MB, float32, cached in Cache API)
 *   - vocab.json + config.json (16 kHz VITS sampling rate)
 *   - ONNX inputs:  input_ids (int64 [1, seq]), attention_mask (int64 [1, seq])
 *   - ONNX outputs: waveform (float32 [1, n_samples]), spectrogram
 *
 * Executed via onnxruntime-web directly (because the repo provides vocab.json
 * without tokenizer.json and stores model.onnx at the repository root).
 */

import * as ort from 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/ort.wasm.min.mjs';

const CACHE_NAME = 'mms-tts-mal-v1';
const MODEL_BASE = 'https://huggingface.co/naklitechie/mms-tts-ml-ONNX/resolve/main/';
const MODEL_URL = `${MODEL_BASE}model.onnx`;
const VOCAB_URL = `${MODEL_BASE}vocab.json`;
const CONFIG_URL = `${MODEL_BASE}config.json`;
const MODEL_BYTES_EST = 114321939;

// Single-threaded WASM inside a dedicated Web Worker avoids nested cross-origin
// sub-worker spawning issues on static CDN hosts like GitHub Pages.
ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/';
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;

let session = null;
let vocab = null;
let padId = 0;
let samplingRate = 16000;
let initPromise = null;

// Map legacy ZWJ chillu sequences produced by some MT models to atomic Unicode chillus
// present in facebook/mms-tts-mal vocab.json.
function normalizeMalayalam(text) {
  return String(text || '')
    .normalize('NFC')
    .replace(/\u0d23\u0d4d\u200d/g, '\u0d7a') // ൺ
    .replace(/\u0d28\u0d4d\u200d/g, '\u0d7b') // ൻ
    .replace(/\u0d30\u0d4d\u200d/g, '\u0d7c') // ർ
    .replace(/\u0d32\u0d4d\u200d/g, '\u0d7d') // ൽ
    .replace(/\u0d33\u0d4d\u200d/g, '\u0d7e') // ൾ
    .replace(/[\u200b\u200c\u200d\ufeff]/g, '')
    .replace(/[.,!?;:"()[\]{}…–—/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function encodeText(text) {
  const cleaned = normalizeMalayalam(text);
  const rawIds = [];
  for (const ch of cleaned) {
    if (Object.prototype.hasOwnProperty.call(vocab, ch)) {
      rawIds.push(vocab[ch]);
    }
  }
  if (rawIds.length === 0) {
    return null;
  }
  // VitsTokenizer has add_blank = true: interleave pad_token (0) around every token
  const withBlanks = new BigInt64Array(rawIds.length * 2 + 1);
  withBlanks[0] = BigInt(padId);
  for (let i = 0; i < rawIds.length; i++) {
    withBlanks[i * 2 + 1] = BigInt(rawIds[i]);
    withBlanks[i * 2 + 2] = BigInt(padId);
  }
  return withBlanks;
}

async function fetchJsonWithCache(url) {
  let cache = null;
  try {
    cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(url);
    if (hit) return hit.json();
  } catch (_) {}

  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  const text = await res.text();
  if (cache) {
    try {
      await cache.put(url, new Response(text, { headers: { 'Content-Type': 'application/json' } }));
    } catch (_) {}
  }
  return JSON.parse(text);
}

async function fetchModelWithCache(url, onProgress) {
  let cache = null;
  try {
    cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(url);
    if (hit) {
      const buf = await hit.arrayBuffer();
      if (onProgress) onProgress(buf.byteLength, buf.byteLength, true);
      return new Uint8Array(buf);
    }
  } catch (_) {}

  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);

  const total = Number(res.headers.get('content-length')) || MODEL_BYTES_EST;
  if (!res.body) {
    const buf = await res.arrayBuffer();
    if (cache) {
      try {
        await cache.put(url, new Response(buf, { headers: { 'Content-Type': 'application/octet-stream' } }));
      } catch (_) {}
    }
    if (onProgress) onProgress(buf.byteLength, buf.byteLength, false);
    return new Uint8Array(buf);
  }

  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;
  let lastPost = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    const now = performance.now();
    if (loaded >= total || now - lastPost > 80) {
      lastPost = now;
      if (onProgress) onProgress(loaded, Math.max(total, loaded), false);
    }
  }

  const blob = new Blob(chunks, { type: 'application/octet-stream' });
  const buf = await blob.arrayBuffer();
  if (cache) {
    try {
      await cache.put(url, new Response(buf, { headers: { 'Content-Type': 'application/octet-stream' } }));
    } catch (_) {}
  }
  return new Uint8Array(buf);
}

async function initEngine() {
  if (session) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    self.postMessage({ type: 'status', message: 'Fetching MMS-TTS-MAL metadata...' });
    const [vocabData, configData] = await Promise.all([
      fetchJsonWithCache(VOCAB_URL),
      fetchJsonWithCache(CONFIG_URL),
    ]);

    vocab = vocabData;
    padId = Object.prototype.hasOwnProperty.call(vocab, '—') ? vocab['—'] : 0;
    samplingRate = Number(configData.sampling_rate) || 16000;

    self.postMessage({ type: 'status', message: 'Downloading Offline Malayalam TTS (~114 MB)...' });
    const modelBytes = await fetchModelWithCache(MODEL_URL, (loaded, total, cached) => {
      const percent = Math.min(99, Math.round((loaded / total) * 100));
      self.postMessage({ type: 'progress', percent, loaded, total, cached: Boolean(cached) });
    });

    self.postMessage({ type: 'status', message: 'Creating ONNX Runtime Web session...' });
    session = await ort.InferenceSession.create(modelBytes, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
    });

    self.postMessage({ type: 'progress', percent: 100, loaded: MODEL_BYTES_EST, total: MODEL_BYTES_EST });
    self.postMessage({ type: 'ready', samplingRate });
  })();

  try {
    await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

self.onmessage = async (event) => {
  const { type, text, requestId } = event.data || {};

  try {
    if (type === 'init') {
      await initEngine();
    } else if (type === 'speak') {
      if (!session) await initEngine();
      const ids = encodeText(text);
      if (!ids) {
        self.postMessage({
          type: 'error',
          error: 'No Malayalam characters supported by MMS-TTS-MAL were found in the text.',
        });
        return;
      }

      self.postMessage({ type: 'status', message: 'Synthesizing Malayalam speech...' });
      const seqLen = ids.length;
      const mask = new BigInt64Array(seqLen);
      mask.fill(1n);

      const inputIds = new ort.Tensor('int64', ids, [1, seqLen]);
      const attentionMask = new ort.Tensor('int64', mask, [1, seqLen]);

      const t0 = performance.now();
      const outputs = await session.run({
        input_ids: inputIds,
        attention_mask: attentionMask,
      });
      const ms = Math.round(performance.now() - t0);

      const waveform = outputs.waveform;
      if (!waveform || !waveform.data) {
        throw new Error('ONNX model did not return a waveform tensor');
      }

      const audio = new Float32Array(waveform.data);
      self.postMessage(
        {
          type: 'audio',
          requestId,
          audio,
          samplingRate,
          durationSec: Number((audio.length / samplingRate).toFixed(2)),
          synthesisMs: ms,
        },
        [audio.buffer]
      );
      self.postMessage({ type: 'status', message: 'Ready (Offline ONNX)', ready: true });
    }
  } catch (err) {
    self.postMessage({
      type: 'error',
      error: err && err.message ? err.message : String(err),
    });
  }
};
