import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';

env.allowLocalModels = false;
env.useBrowserCache = true;

// Keep ONNX Runtime Web single-threaded inside this worker to avoid spawning
// multiple large WASM heaps that trigger Android Chrome OOM ("Aw, Snap!").
if (env.backends && env.backends.onnx && env.backends.onnx.wasm) {
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.wasm.proxy = false;
}

const MODELS = {
  paar: {
    id: 'udgamlabs/Paar-en-ml',
    label: 'Paar En→Ml (28.9 MB)',
    dtype: 'q8',
    splitSentences: true,
    useLangTags: false,
    maxNewTokens: 200,
    numBeams: 1,
    allowWebGPU: false, // Tiny 17M Marian model is ~200ms on CPU WASM and avoids GPU init spikes
  },
  nllb: {
    id: 'Xenova/nllb-200-distilled-600M',
    label: 'NLLB-200 (912 MB)',
    dtype: 'q8',
    splitSentences: false,
    useLangTags: true,
    maxNewTokens: 256,
    numBeams: 1,
    allowWebGPU: true,
  },
};

let translator = null;
let loadedKey = null;
let loadingKey = null;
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

function splitIntoSentences(text) {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const parts = normalized.match(/[^.!?]+[.!?]*|\S+/g) || [normalized];
  const merged = [];
  for (const part of parts) {
    const clean = part.trim();
    if (!clean) continue;
    // Merge very short fragments with the previous sentence only if small
    if (merged.length > 0 && clean.length < 3) {
      merged[merged.length - 1] += ` ${clean}`;
    } else {
      merged.push(clean);
    }
  }
  return merged;
}

async function disposeCurrent() {
  if (translator) {
    try {
      if (typeof translator.dispose === 'function') {
        await translator.dispose();
      }
    } catch (_) {}
    translator = null;
    loadedKey = null;
  }
}

async function loadTranslator(requestedKey = 'paar') {
  const key = MODELS[requestedKey] ? requestedKey : 'paar';
  const cfg = MODELS[key];

  if (translator && loadedKey === key) return { pipe: translator, cfg, key };
  if (initPromise && loadingKey === key) {
    await initPromise;
    return { pipe: translator, cfg, key };
  }
  if (initPromise) {
    try { await initPromise; } catch (_) {}
  }

  loadingKey = key;
  initPromise = (async () => {
    if (translator && loadedKey !== key) {
      self.postMessage({ type: 'status', message: 'Releasing previous model…' });
      await disposeCurrent();
    }

    const progress_callback = makeProgressTracker();
    const baseOptions = {
      dtype: cfg.dtype,
      progress_callback,
    };

    const canWebGPU = cfg.allowWebGPU && (await hasUsableWebGPU());
    if (canWebGPU) {
      try {
        self.postMessage({ type: 'status', message: `Loading ${cfg.label} on WebGPU…` });
        translator = await pipeline('translation', cfg.id, {
          ...baseOptions,
          device: 'webgpu',
        });
        activeDevice = 'webgpu';
      } catch (gpuErr) {
        console.warn('[Translator] WebGPU init failed, falling back to WASM:', gpuErr);
        self.postMessage({ type: 'status', message: `Loading ${cfg.label} on WASM…` });
        translator = await pipeline('translation', cfg.id, {
          ...baseOptions,
          device: 'wasm',
        });
        activeDevice = 'wasm';
      }
    } else {
      self.postMessage({ type: 'status', message: `Loading ${cfg.label}…` });
      translator = await pipeline('translation', cfg.id, {
        ...baseOptions,
        device: 'wasm',
      });
      activeDevice = 'wasm';
    }

    loadedKey = key;
    self.postMessage({ type: 'progress', percent: 100, loaded: 1, total: 1, file: cfg.id });
    self.postMessage({
      type: 'ready',
      modelKey: key,
      modelLabel: cfg.label,
      device: activeDevice,
    });
  })();

  try {
    await initPromise;
    return { pipe: translator, cfg, key };
  } catch (err) {
    loadedKey = null;
    throw err;
  } finally {
    initPromise = null;
    loadingKey = null;
  }
}

self.onmessage = async (event) => {
  const { type, text, id, modelKey } = event.data || {};

  if (type === 'init' || type === 'set-model') {
    try {
      await loadTranslator(modelKey || loadedKey || 'paar');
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

      const { pipe, cfg, key } = await loadTranslator(modelKey || loadedKey || 'paar');
      self.postMessage({ type: 'status', message: `Translating (${cfg.label})…` });

      const t0 = performance.now();
      let malayalam = '';

      if (cfg.splitSentences) {
        const sentences = splitIntoSentences(cleanText);
        const outputs = [];
        for (const s of sentences) {
          const out = await pipe(s, {
            max_new_tokens: cfg.maxNewTokens,
            num_beams: cfg.numBeams,
          });
          const piece = out && out[0] && out[0].translation_text ? out[0].translation_text.trim() : '';
          if (piece) outputs.push(piece);
        }
        malayalam = outputs.join(' ');
      } else {
        const opts = {
          max_new_tokens: cfg.maxNewTokens,
          num_beams: cfg.numBeams,
        };
        if (cfg.useLangTags) {
          opts.src_lang = 'eng_Latn';
          opts.tgt_lang = 'mal_Mlym';
        }
        const out = await pipe(cleanText, opts);
        malayalam = out && out[0] && out[0].translation_text ? out[0].translation_text.trim() : '';
      }

      const latencyMs = Math.round(performance.now() - t0);
      self.postMessage({
        type: 'translated',
        id,
        english: cleanText,
        malayalam,
        modelKey: key,
        latencyMs,
      });
      self.postMessage({
        type: 'ready',
        modelKey: key,
        modelLabel: cfg.label,
        device: activeDevice,
      });
    } catch (err) {
      self.postMessage({
        type: 'error',
        error: err && err.message ? err.message : String(err),
      });
    }
  }
};
