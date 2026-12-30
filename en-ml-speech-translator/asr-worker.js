/**
 * TinyASR WebAssembly Worker (Real ABI verified from dkaraush/tinyasr/web/)
 * ------------------------------------------------------------------------
 * Exports used:
 *   tinyasr_alloc(n) / tinyasr_dealloc(ptr, n)
 *   tinyasr_clock()
 *   tinyasr_load(asrPtr, asrLen, vadPtr, vadLen, errPtr, errLen)
 *   tinyasr_set_para(modelsPtr, paraPtr, paraLen, errPtr, errLen)
 *   tinyasr_set_parallel_for(modelsPtr, fnPtr, userPtr, numThreads)   [mt only]
 *   tinyasr_web_parallel_for() / tinyasr_web_task(task, ctx, i)        [mt only]
 *   tinyasr_session_new(modelsPtr, langCStr, clockFn, beam, lowCpu, errPtr, errLen)
 *   tinyasr_session_push(sessionPtr, pcmPtr, sampleCount) -> JSON events ptr
 *   tinyasr_session_finish(sessionPtr) -> JSON events ptr
 *   tinyasr_session_free(sessionPtr)
 *
 * Imports provided:
 *   Single-threaded: { env: { now } } (exports memory)
 *   Multithreaded:   { env: { memory, now, parallel_for } } (shared memory)
 */

const CACHE_NAME = 'tinyasr-models-v1';
const HF_BASE = 'https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models/';
let activePackFile = 'en-ru-uk.tzf.gz';
let activePackBytesEst = 33400935;
let activeLang = 'en';
const VAD_FILE = 'silero_vad.onnx.gz';
const VAD_BYTES_EST = 1936861;
const PARA_FILE = 'tinypar.tpar.gz';
const PARA_BYTES_EST = 714848;
const BEAM = 1; // Greedy full-context pass (matches TinyASR web demo)
const SPIN = 2000;

const HELPER_SOURCE = `
onmessage = (ev) => {
  const w = ev.data;
  const e = new WebAssembly.Instance(w.mod, {
    env: {
      memory: w.memory,
      now: () => performance.now() / 1000,
      parallel_for: () => { throw new Error('nested parallel step'); },
    },
  }).exports;
  e.__stack_pointer.value = w.top;
  e.__wasm_init_tls(w.tls);
  postMessage('up');
  const ctl = w.ctl;
  const runTask = e[w.name + '_web_task'];
  let seen = 0;
  for (;;) {
    for (let k = 0; Atomics.load(ctl, 0) === seen; k++) {
      if (k > w.spin) Atomics.wait(ctl, 0, seen);
    }
    seen = Atomics.load(ctl, 0);
    const n = ctl[1];
    const task = ctl[4];
    const ctx = ctl[5];
    for (;;) {
      const i = Atomics.add(ctl, 2, 1);
      if (i >= n) break;
      runTask(task, ctx, i);
    }
    Atomics.add(ctl, 3, 1);
    Atomics.notify(ctl, 3);
  }
};
`;

const decoder = new TextDecoder();
const encoder = new TextEncoder();

let MEM = null;
let H = 0;
let ctl = null;
let runTask = null;
let exportsObj = null;
let modelsPtr = 0;
let sessionPtr = 0;
let initPromise = null;

// Live session transcript state
let committedWords = [];
let openWords = [];
let tailWords = [];
let committedTranslatedCount = 0;
let lastFinalSegment = '';

function mem() {
  return new Uint8Array(MEM.buffer);
}

function readCStr(ptr) {
  if (!ptr) return null;
  const m = mem();
  let end = ptr;
  while (m[end] !== 0) end++;
  return decoder.decode(m.slice(ptr, end));
}

function putBytes(bytes) {
  const ptr = exportsObj.tinyasr_alloc(bytes.length);
  mem().set(bytes, ptr);
  return [ptr, bytes.length];
}

function putCStr(text) {
  return putBytes(encoder.encode(`${text}\0`));
}

function freeBuf([ptr, len]) {
  exportsObj.tinyasr_dealloc(ptr, len);
}

function withPcm(float32Chunk, fn) {
  const byteLen = float32Chunk.length * 4;
  const ptr = exportsObj.tinyasr_alloc(byteLen);
  new Float32Array(MEM.buffer, ptr, float32Chunk.length).set(float32Chunk);
  try {
    return fn(ptr);
  } finally {
    exportsObj.tinyasr_dealloc(ptr, byteLen);
  }
}

function parallelFor(n, task, ctx) {
  ctl[1] = n;
  ctl[4] = task;
  ctl[5] = ctx;
  Atomics.store(ctl, 2, 0);
  Atomics.store(ctl, 3, 0);
  Atomics.add(ctl, 0, 1);
  Atomics.notify(ctl, 0);
  for (;;) {
    const i = Atomics.add(ctl, 2, 1);
    if (i >= n) break;
    runTask(task, ctx, i);
  }
  for (let k = 0, done; (done = Atomics.load(ctl, 3)) < H; k++) {
    if (k > SPIN) Atomics.wait(ctl, 3, done, 1);
  }
}

async function gunzipIfNeeded(arrayBuffer) {
  const head = new Uint8Array(arrayBuffer, 0, Math.min(2, arrayBuffer.byteLength));
  if (head.length < 2 || head[0] !== 0x1f || head[1] !== 0x8b) {
    return arrayBuffer;
  }
  const stream = new Blob([arrayBuffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

async function fetchBinary(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  return res.arrayBuffer();
}

async function pickWasm(prefix) {
  try {
    const relaxed = await fetchBinary(`./wasm/${prefix}-relaxed.wasm`);
    if (WebAssembly.validate(relaxed)) {
      return { bytes: relaxed, variant: `${prefix}-relaxed.wasm` };
    }
  } catch (_) {
    // Fall through to standard SIMD WASM
  }
  const standard = await fetchBinary(`./wasm/${prefix}.wasm`);
  return { bytes: standard, variant: `${prefix}.wasm` };
}

async function instantiateTinyAsr() {
  const now = () => performance.now() / 1000;
  const ua = (self.navigator && self.navigator.userAgent) || '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const lowMem = Boolean(self.navigator && self.navigator.deviceMemory && self.navigator.deviceMemory <= 4);
  const maxThreads = (!isMobile && !lowMem && self.crossOriginIsolated && typeof SharedArrayBuffer === 'function')
    ? Math.min(4, Math.max(1, navigator.hardwareConcurrency || 1))
    : 1;

  if (maxThreads > 1) {
    const helpers = [];
    let helperUrl = null;
    let timeoutId = null;
    try {
      const mt = await pickWasm('tinyasr-mt');
      MEM = new WebAssembly.Memory({ initial: 1024, maximum: 16384, shared: true });
      ctl = new Int32Array(new SharedArrayBuffer(64));
      const mod = new WebAssembly.Module(mt.bytes);
      const ex = new WebAssembly.Instance(mod, {
        env: { memory: MEM, now, parallel_for: parallelFor },
      }).exports;

      runTask = ex.tinyasr_web_task;
      if (!runTask) throw new Error('tinyasr_web_task export missing');

      const STACK = 1 << 20;
      const alloc = ex.tinyasr_alloc;
      helperUrl = URL.createObjectURL(new Blob([HELPER_SOURCE], { type: 'text/javascript' }));

      await new Promise((resolve, reject) => {
        let up = 0;
        timeoutId = setTimeout(() => reject(new Error('helper worker startup timed out')), 10000);
        for (let k = 1; k < maxThreads; k++) {
          const w = new Worker(helperUrl);
          helpers.push(w);
          w.onerror = w.onmessageerror = (err) => {
            err.preventDefault?.();
            reject(err);
          };
          w.onmessage = () => {
            if (++up === maxThreads - 1) resolve();
          };
          w.postMessage({
            mod,
            name: 'tinyasr',
            memory: MEM,
            ctl,
            top: alloc(STACK) + STACK,
            tls: alloc(ex.__tls_size.value),
            spin: SPIN,
          });
        }
      });

      H = helpers.length;
      for (const w of helpers) {
        w.onerror = w.onmessageerror = w.onmessage = null;
      }
      return { exports: ex, threads: H + 1, variant: mt.variant };
    } catch (err) {
      for (const w of helpers) w.terminate();
      H = 0;
      runTask = null;
      ctl = null;
      console.warn('[TinyASR] Falling back to single-threaded WASM:', err);
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      if (helperUrl) URL.revokeObjectURL(helperUrl);
    }
  }

  const single = await pickWasm('tinyasr');
  const ex = new WebAssembly.Instance(new WebAssembly.Module(single.bytes), {
    env: { now },
  }).exports;
  MEM = ex.memory;
  return { exports: ex, threads: 1, variant: single.variant };
}

async function fetchWithCache(url, estimatedSize, onProgress) {
  let cache = null;
  try {
    cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(url);
    if (cached) {
      const buf = await cached.arrayBuffer();
      if (onProgress) onProgress(buf.byteLength, buf.byteLength, true);
      return buf;
    }
  } catch (_) {
    // Cache API unavailable (e.g. restricted private mode); proceed without caching
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} downloading ${url}`);
  }

  const headerTotal = Number(response.headers.get('content-length')) || 0;
  const total = headerTotal || estimatedSize;

  if (!response.body) {
    const buf = await response.arrayBuffer();
    if (cache) {
      try { await cache.put(url, new Response(buf, { headers: { 'Content-Type': 'application/octet-stream' } })); } catch (_) {}
    }
    if (onProgress) onProgress(buf.byteLength, buf.byteLength, false);
    return buf;
  }

  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    if (onProgress) onProgress(loaded, Math.max(total, loaded), false);
  }

  const blob = new Blob(chunks, { type: 'application/octet-stream' });
  const buf = await blob.arrayBuffer();
  if (cache) {
    try {
      await cache.put(url, new Response(buf, { headers: { 'Content-Type': 'application/octet-stream' } }));
    } catch (_) {
      // Ignore quota errors
    }
  }
  return buf;
}

function joinWords(words) {
  let out = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!w || typeof w.text !== 'string') continue;
    if (w.text === '\n' || w.text === '\n\n') {
      out += w.text;
    } else {
      if (out && !out.endsWith('\n') && !w.join) out += ' ';
      out += w.text;
    }
  }
  return out.trim();
}

function resetTranscript() {
  committedWords = [];
  openWords = [];
  tailWords = [];
  committedTranslatedCount = 0;
  lastFinalSegment = '';
}

function processEvents(events, isFinish = false) {
  if (!Array.isArray(events)) return;
  let sawEou = false;
  let sawChange = false;
  let sawReplace = false;

  for (const ev of events) {
    if (ev.type === 'commit' && Array.isArray(ev.words)) {
      committedWords.push(...ev.words);
      openWords = [];
      tailWords = [];
      sawChange = true;
    } else if (ev.type === 'replace' && Array.isArray(ev.words)) {
      committedWords = [...ev.words];
      openWords = [];
      tailWords = [];
      sawChange = true;
      sawReplace = true;
    } else if (ev.type === 'partial') {
      openWords = Array.isArray(ev.open) ? ev.open : [];
      tailWords = Array.isArray(ev.tail) ? ev.tail : [];
      sawChange = true;
    } else if (ev.type === 'eou' && typeof ev.p === 'number' && ev.p > 0.5) {
      sawEou = true;
    }
  }

  const fullWords = committedWords.concat(openWords, tailWords);
  const fullText = joinWords(fullWords);

  if (sawEou && !isFinish && committedWords.length > committedTranslatedCount) {
    const segWords = committedWords.slice(committedTranslatedCount);
    const segment = joinWords(segWords);
    committedTranslatedCount = committedWords.length;
    if (segment) {
      lastFinalSegment = segment;
      self.postMessage({
        type: 'transcript',
        text: fullText,
        segment,
        isFinal: true,
        reason: 'eou',
      });
    }
    return;
  }

  if (isFinish) {
    if (committedWords.length > committedTranslatedCount) {
      const segWords = committedWords.slice(committedTranslatedCount);
      const segment = joinWords(segWords);
      committedTranslatedCount = committedWords.length;
      if (segment) {
        lastFinalSegment = segment;
        self.postMessage({
          type: 'transcript',
          text: fullText,
          segment,
          isFinal: true,
          reason: 'stop',
        });
      }
    } else if (sawReplace && fullText && fullText !== lastFinalSegment && committedTranslatedCount === 0) {
      lastFinalSegment = fullText;
      self.postMessage({
        type: 'transcript',
        text: fullText,
        segment: fullText,
        isFinal: true,
        reason: 'stop',
      });
    } else if (fullText && committedTranslatedCount === 0 && !lastFinalSegment) {
      lastFinalSegment = fullText;
      self.postMessage({
        type: 'transcript',
        text: fullText,
        segment: fullText,
        isFinal: true,
        reason: 'stop',
      });
    } else if (fullText) {
      self.postMessage({
        type: 'transcript',
        text: fullText,
        isFinal: false,
      });
    }
    return;
  }

  if (sawChange && fullText) {
    self.postMessage({
      type: 'transcript',
      text: fullText,
      isFinal: false,
    });
  }
}

function startSession(lang) {
  finishSession(false);
  resetTranscript();
  if (lang) activeLang = lang;
  const langBuf = putCStr(activeLang);
  const errPtr = exportsObj.tinyasr_alloc(512);
  mem()[errPtr] = 0;
  try {
    sessionPtr = exportsObj.tinyasr_session_new(
      modelsPtr,
      langBuf[0],
      exportsObj.tinyasr_clock(),
      BEAM,
      0,
      errPtr,
      512
    );
    const errMsg = readCStr(errPtr);
    if (!sessionPtr) {
      throw new Error(errMsg || `Could not create TinyASR session for "${activeLang}"`);
    }
  } finally {
    freeBuf(langBuf);
    exportsObj.tinyasr_dealloc(errPtr, 512);
  }
}

function finishSession(emitFinal = true) {
  if (!sessionPtr) return;
  const s = sessionPtr;
  sessionPtr = 0;
  try {
    const jsonPtr = exportsObj.tinyasr_session_finish(s);
    if (emitFinal && jsonPtr) {
      const jsonStr = readCStr(jsonPtr);
      if (jsonStr) processEvents(JSON.parse(jsonStr), true);
    }
  } finally {
    exportsObj.tinyasr_session_free(s);
  }
}

async function initEngine(opts = {}) {
  const packFile = opts.packFile || activePackFile;
  const packBytesEst = Number(opts.packBytesEst) || activePackBytesEst;
  if (opts.lang) activeLang = opts.lang;

  if (modelsPtr && packFile === activePackFile) {
    self.postMessage({
      type: 'ready',
      packFile: activePackFile,
      lang: activeLang,
      threads: H + 1,
      variant: 'cached',
      hasPunctuation: true,
    });
    return;
  }
  if (initPromise) return initPromise;

  activePackFile = packFile;
  activePackBytesEst = packBytesEst;

  initPromise = (async () => {
    self.postMessage({ type: 'status', message: 'Loading TinyASR runtime…' });
    const runtime = await instantiateTinyAsr();
    exportsObj = runtime.exports;

    const totalEst = packBytesEst + VAD_BYTES_EST + PARA_BYTES_EST;
    const fileProgress = {
      [packFile]: 0,
      [VAD_FILE]: 0,
      [PARA_FILE]: 0,
    };
    const fileTotals = {
      [packFile]: packBytesEst,
      [VAD_FILE]: VAD_BYTES_EST,
      [PARA_FILE]: PARA_BYTES_EST,
    };
    let lastReport = 0;
    const report = (file, loaded, total, cached) => {
      fileProgress[file] = loaded;
      fileTotals[file] = Math.max(fileTotals[file], total || 0);
      const sumLoaded = fileProgress[packFile] + fileProgress[VAD_FILE] + fileProgress[PARA_FILE];
      const sumTotal = Math.max(totalEst, fileTotals[packFile] + fileTotals[VAD_FILE] + fileTotals[PARA_FILE]);
      const now = performance.now();
      if (loaded >= total || now - lastReport > 80) {
        lastReport = now;
        const percent = Math.min(99, Math.round((sumLoaded / sumTotal) * 100));
        self.postMessage({
          type: 'progress',
          percent,
          loaded: sumLoaded,
          total: sumTotal,
          file,
          cached: Boolean(cached),
        });
      }
    };

    self.postMessage({ type: 'status', message: `Fetching ${packFile} & Silero VAD…` });
    const [modelGz, vadGz, paraGz] = await Promise.all([
      fetchWithCache(HF_BASE + packFile, packBytesEst, (l, t, c) => report(packFile, l, t, c)),
      fetchWithCache(HF_BASE + VAD_FILE, VAD_BYTES_EST, (l, t, c) => report(VAD_FILE, l, t, c)),
      fetchWithCache(HF_BASE + PARA_FILE, PARA_BYTES_EST, (l, t, c) => report(PARA_FILE, l, t, c)).catch(() => null),
    ]);

    self.postMessage({ type: 'status', message: `Initializing ${packFile}…` });
    const [modelBuf, vadBuf, paraBuf] = await Promise.all([
      gunzipIfNeeded(modelGz),
      gunzipIfNeeded(vadGz),
      paraGz ? gunzipIfNeeded(paraGz).catch(() => null) : Promise.resolve(null),
    ]);

    const asrBytes = new Uint8Array(modelBuf);
    const vadBytes = new Uint8Array(vadBuf);
    const asrMem = putBytes(asrBytes);
    const vadMem = putBytes(vadBytes);
    const errPtr = exportsObj.tinyasr_alloc(256);
    mem()[errPtr] = 0;

    let loadedModels = 0;
    try {
      loadedModels = exportsObj.tinyasr_load(asrMem[0], asrMem[1], vadMem[0], vadMem[1], errPtr, 256);
      const errMsg = readCStr(errPtr);
      if (!loadedModels) {
        throw new Error(errMsg || 'tinyasr_load returned NULL');
      }
    } finally {
      freeBuf(asrMem);
      freeBuf(vadMem);
      exportsObj.tinyasr_dealloc(errPtr, 256);
    }

    if (paraBuf) {
      const paraMem = putBytes(new Uint8Array(paraBuf));
      const pErr = exportsObj.tinyasr_alloc(256);
      mem()[pErr] = 0;
      try {
        exportsObj.tinyasr_set_para(loadedModels, paraMem[0], paraMem[1], pErr, 256);
      } finally {
        freeBuf(paraMem);
        exportsObj.tinyasr_dealloc(pErr, 256);
      }
    }

    if (H > 0 && typeof exportsObj.tinyasr_set_parallel_for === 'function') {
      exportsObj.tinyasr_set_parallel_for(loadedModels, exportsObj.tinyasr_web_parallel_for(), 0, H + 1);
    }

    modelsPtr = loadedModels;
    self.postMessage({ type: 'progress', percent: 100, loaded: totalEst, total: totalEst, file: packFile });
    self.postMessage({
      type: 'ready',
      packFile,
      lang: activeLang,
      threads: runtime.threads,
      variant: runtime.variant,
      hasPunctuation: Boolean(paraBuf),
    });
  })();

  try {
    await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

self.onmessage = async (event) => {
  const data = event.data || {};
  const { type } = data;

  try {
    if (type === 'init') {
      await initEngine(data);
    } else if (type === 'start') {
      if (!modelsPtr) await initEngine(data);
      startSession(data.lang);
      self.postMessage({ type: 'started', lang: activeLang });
    } else if (type === 'audio-chunk') {
      if (!modelsPtr) return;
      if (!sessionPtr) startSession(activeLang);
      const chunk = data.chunk instanceof Float32Array ? data.chunk : new Float32Array(data.chunk);
      if (chunk.length === 0) return;
      const jsonPtr = withPcm(chunk, (ptr) => exportsObj.tinyasr_session_push(sessionPtr, ptr, chunk.length));
      if (jsonPtr) {
        const jsonStr = readCStr(jsonPtr);
        if (jsonStr) processEvents(JSON.parse(jsonStr), false);
      }
    } else if (type === 'stop') {
      finishSession(true);
      self.postMessage({ type: 'stopped' });
    }
  } catch (err) {
    self.postMessage({
      type: 'error',
      error: err && err.message ? err.message : String(err),
    });
  }
};
