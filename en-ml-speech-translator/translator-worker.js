import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';

env.allowLocalModels = false;
env.useBrowserCache = true;

const MODEL_ID = 'Xenova/nllb-200-distilled-600M';

let translator = null;
let initPromise = null;
let activeDevice = 'wasm';

function makeProgressTracker() {
  const files = new Map();
  let lastPost = 0;

  return (p) => {
    if (!p || !p.file) return;
    if (p.status === 'initiate' || p.status === 'download') {
      if (!files.has(p.file)) files.set(p.file, { loaded: 0, total: 0 });
    }
    if (p.status === 'progress' && p.total) {
      files.set(p.file, { loaded: p.loaded, total: p.total });
    } else if (p.status === 'done') {
      const prev = files.get(p.file) || { loaded: 0, total: 0 };
      const doneSize = prev.total || prev.loaded || 1;
      files.set(p.file, { loaded: doneSize, total: doneSize });
    }

    const now = performance.now();
    if (p.status === 'done' || now - lastPost > 80) {
      lastPost = now;
      let loaded = 0;
      let total = 0;
      for (const entry of files.values()) {
        loaded += entry.loaded;
        total += entry.total;
      }
      if (total > 0) {
        const percent = Math.min(99, Math.round((loaded / total) * 100));
        self.postMessage({
          type: 'progress',
          percent,
          loaded,
          total,
          file: p.file,
        });
      }
    }
  };
}

async function hasUsableWebGPU() {
  try {
    if (!self.navigator || !self.navigator.gpu) return false;
    const adapter = await self.navigator.gpu.requestAdapter();
    return Boolean(adapter);
  } catch (_) {
    return false;
  }
}

async function loadTranslator() {
  if (translator) return translator;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const progress_callback = makeProgressTracker();
    const baseOptions = {
      dtype: 'q8',
      progress_callback,
    };

    const canWebGPU = await hasUsableWebGPU();
    if (canWebGPU) {
      try {
        self.postMessage({ type: 'status', message: 'Loading NLLB-200 (q8) on WebGPU...' });
        translator = await pipeline('translation', MODEL_ID, {
          ...baseOptions,
          device: 'webgpu',
        });
        activeDevice = 'webgpu';
      } catch (gpuErr) {
        console.warn('[Translator] WebGPU init failed, falling back to WASM:', gpuErr);
        self.postMessage({ type: 'status', message: 'WebGPU unavailable — loading NLLB-200 (q8) on WASM...' });
        translator = await pipeline('translation', MODEL_ID, {
          ...baseOptions,
          device: 'wasm',
        });
        activeDevice = 'wasm';
      }
    } else {
      self.postMessage({ type: 'status', message: 'Loading NLLB-200 (q8) on WASM CPU...' });
      translator = await pipeline('translation', MODEL_ID, {
        ...baseOptions,
        device: 'wasm',
      });
      activeDevice = 'wasm';
    }

    self.postMessage({ type: 'progress', percent: 100, loaded: 1, total: 1, file: MODEL_ID });
    self.postMessage({ type: 'ready', device: activeDevice });
    return translator;
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

self.onmessage = async (event) => {
  const { type, text, id } = event.data || {};

  if (type === 'init') {
    try {
      await loadTranslator();
    } catch (err) {
      self.postMessage({
        type: 'error',
        error: err && err.message ? err.message : String(err),
      });
    }
    return;
  }

  if (type === 'translate') {
    try {
      const cleanText = (text || '').trim();
      if (!cleanText) return;

      if (!translator) {
        await loadTranslator();
      }

      self.postMessage({ type: 'status', message: `Translating via ${activeDevice.toUpperCase()}...` });
      const output = await translator(cleanText, {
        src_lang: 'eng_Latn',
        tgt_lang: 'mal_Mlym',
        max_new_tokens: 256,
      });

      const malayalam = output && output[0] && output[0].translation_text
        ? output[0].translation_text.trim()
        : '';

      self.postMessage({
        type: 'translated',
        id,
        english: cleanText,
        malayalam,
      });
      self.postMessage({ type: 'status', message: `Ready (${activeDevice.toUpperCase()})` });
    } catch (err) {
      self.postMessage({
        type: 'error',
        error: err && err.message ? err.message : String(err),
      });
    }
  }
};
