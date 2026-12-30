import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';

env.allowLocalModels = false;
env.useBrowserCache = true;

// Keep ONNX Runtime Web single-threaded inside this worker so peak RAM stays
// phone-safe. Switching models also terminates this worker from app.js so
// WebAssembly linear memory is fully reclaimed by the OS immediately.
if (env.backends && env.backends.onnx && env.backends.onnx.wasm) {
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.wasm.proxy = false;
}

let translator = null;
let loadedModelId = null;
let loadingModelId = null;
let initPromise = null;
let activeDevice = 'wasm';

function makeProgressTracker(modelId) {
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
          modelId,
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
  const parts = normalized.match(/[^.!?\u0964\u0965]+[.!?\u0964\u0965]*|\S+/g) || [normalized];
  const merged = [];
  for (const part of parts) {
    const clean = part.trim();
    if (!clean) continue;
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
    loadedModelId = null;
  }
}

async function loadModel(spec) {
  const modelId = spec.modelId;
  const label = spec.label || modelId;
  const dtype = spec.dtype || 'q8';

  if (translator && loadedModelId === modelId) return translator;
  if (initPromise && loadingModelId === modelId) {
    await initPromise;
    return translator;
  }
  if (initPromise) {
    try { await initPromise; } catch (_) {}
  }

  loadingModelId = modelId;
  initPromise = (async () => {
    if (translator && loadedModelId !== modelId) {
      self.postMessage({ type: 'status', modelId, message: 'Clearing previous model…' });
      await disposeCurrent();
    }

    const progress_callback = makeProgressTracker(modelId);
    const baseOptions = { dtype, progress_callback };
    const canWebGPU = Boolean(spec.allowWebGPU) && (await hasUsableWebGPU());

    if (canWebGPU) {
      try {
        self.postMessage({ type: 'status', modelId, message: `Loading ${label} (WebGPU)…` });
        translator = await pipeline('translation', modelId, { ...baseOptions, device: 'webgpu' });
        activeDevice = 'webgpu';
      } catch (gpuErr) {
        console.warn('[Translator] WebGPU fallback to WASM:', gpuErr);
        self.postMessage({ type: 'status', modelId, message: `Loading ${label} (WASM)…` });
        translator = await pipeline('translation', modelId, { ...baseOptions, device: 'wasm' });
        activeDevice = 'wasm';
      }
    } else {
      self.postMessage({ type: 'status', modelId, message: `Loading ${label}…` });
      translator = await pipeline('translation', modelId, { ...baseOptions, device: 'wasm' });
      activeDevice = 'wasm';
    }

    loadedModelId = modelId;
    self.postMessage({ type: 'progress', modelId, percent: 100, loaded: 1, total: 1, file: modelId });
    self.postMessage({ type: 'ready', modelId, label, device: activeDevice });
  })();

  try {
    await initPromise;
    return translator;
  } catch (err) {
    loadedModelId = null;
    throw err;
  } finally {
    initPromise = null;
    loadingModelId = null;
  }
}

self.onmessage = async (event) => {
  const { type, spec, text, requestId } = event.data || {};

  if (type === 'init') {
    try {
      await loadModel(spec);
    } catch (err) {
      self.postMessage({
        type: 'error',
        requestId,
        error: err && err.message ? err.message : String(err),
      });
    }
    return;
  }

  if (type === 'dispose') {
    await disposeCurrent();
    self.postMessage({ type: 'disposed' });
    return;
  }

  if (type === 'translate') {
    try {
      const cleanText = (text || '').trim();
      if (!cleanText) {
        self.postMessage({ type: 'translated', requestId, input: '', output: '', modelId: spec.modelId, latencyMs: 0 });
        return;
      }

      const pipe = await loadModel(spec);
      self.postMessage({ type: 'status', modelId: spec.modelId, message: `Translating (${spec.label})…` });

      const t0 = performance.now();
      let output = '';

      if (spec.splitSentences) {
        const sentences = splitIntoSentences(cleanText);
        const parts = [];
        for (const s of sentences) {
          const opts = {
            max_new_tokens: spec.maxNewTokens || 200,
            num_beams: spec.numBeams || 1,
          };
          const res = await pipe(s, opts);
          const piece = res && res[0] && res[0].translation_text ? res[0].translation_text.trim() : '';
          if (piece) parts.push(piece);
        }
        output = parts.join(' ');
      } else {
        const opts = {
          max_new_tokens: spec.maxNewTokens || 256,
          num_beams: spec.numBeams || 1,
        };
        if (spec.srcLangTag && spec.tgtLangTag) {
          opts.src_lang = spec.srcLangTag;
          opts.tgt_lang = spec.tgtLangTag;
        }
        const res = await pipe(cleanText, opts);
        output = res && res[0] && res[0].translation_text ? res[0].translation_text.trim() : '';
      }

      const latencyMs = Math.round(performance.now() - t0);
      self.postMessage({
        type: 'translated',
        requestId,
        input: cleanText,
        output,
        modelId: spec.modelId,
        label: spec.label,
        device: activeDevice,
        latencyMs,
      });
    } catch (err) {
      self.postMessage({
        type: 'error',
        requestId,
        error: err && err.message ? err.message : String(err),
      });
    }
  }
};
