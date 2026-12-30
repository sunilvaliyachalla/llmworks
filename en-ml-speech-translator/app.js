const HISTORY_KEY = 'en-ml-translator-history-v1';
const MAX_HISTORY = 30;

const initBtn = document.getElementById('init-btn');
const micBtn = document.getElementById('mic-btn');
const micBtnLabel = document.getElementById('mic-btn-label');
const levelBar = document.getElementById('level-bar');
const asrLiveIndicator = document.getElementById('asr-live-indicator');

const manualTranslateBtn = document.getElementById('manual-translate-btn');
const clearInputBtn = document.getElementById('clear-input-btn');
const speakBtn = document.getElementById('speak-btn');
const copyBtn = document.getElementById('copy-btn');
const clearHistoryBtn = document.getElementById('clear-history-btn');
const autoSpeakCheckbox = document.getElementById('auto-speak');
const transModeSelect = document.getElementById('trans-mode');
const transSizeLabel = document.getElementById('trans-size-label');
const ttsModeSelect = document.getElementById('tts-mode');
const ttsSizeLabel = document.getElementById('tts-size-label');

const TRANS_META = {
  paar: { name: 'Paar En→Ml', size: '~29 MB', note: 'Fast, mobile-safe (distilled from IndicTrans2).' },
  nllb: { name: 'NLLB-200', size: '~912 MB q8', note: 'Heavy desktop model — may crash mobile Chrome tabs.' },
};

const isMobileOrLowMem =
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
  Boolean(navigator.deviceMemory && navigator.deviceMemory <= 4);

const coiBadge = document.getElementById('coi-badge');
const offlineBadge = document.getElementById('offline-badge');
const asrStatus = document.getElementById('asr-status');
const transStatus = document.getElementById('trans-status');
const ttsStatus = document.getElementById('tts-status');
const asrProgress = document.getElementById('asr-progress');
const transProgress = document.getElementById('trans-progress');
const ttsProgress = document.getElementById('tts-progress');

const englishText = document.getElementById('english-text');
const malayalamText = document.getElementById('malayalam-text');
const audioMeta = document.getElementById('audio-meta');
const ttsNote = document.getElementById('tts-note');
const historyList = document.getElementById('history-list');
const historyCount = document.getElementById('history-count');

const asrWorker = new Worker('./asr-worker.js');
const translatorWorker = new Worker('./translator-worker.js', { type: 'module' });
const ttsWorker = new Worker('./tts-worker.js', { type: 'module' });

let audioCtx = null;
let workletNode = null;
let playbackCtx = null;
let currentSourceNode = null;
let mediaStream = null;
let isRecording = false;
let asrLoaded = false;
let transLoaded = false;
let transLoadedKey = null;
let transLoading = false;
let asrLoading = false;
let offlineTtsLoaded = false;
let offlineTtsLoading = false;
let lastMalayalam = '';
let speakReqSeq = 0;
let history = loadHistory();

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY) : [];
  } catch (_) {
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
  } catch (_) {}
}

function setEngineState(el, text, cls = '') {
  el.textContent = text;
  el.className = cls ? `engine-state ${cls}` : 'engine-state';
}

function setTtsNote(text, tone = '') {
  ttsNote.textContent = text;
  ttsNote.className = tone ? `tts-note ${tone}` : 'tts-note';
}

function formatMb(bytes) {
  return `${(bytes / 1e6).toFixed(1)} MB`;
}

function updateOnlineBadge() {
  if (navigator.onLine) {
    offlineBadge.textContent = 'Static • GitHub Pages';
    offlineBadge.className = 'status-chip subtle';
  } else {
    offlineBadge.textContent = 'Offline mode (using cache)';
    offlineBadge.className = 'status-chip ok';
  }
}

window.addEventListener('online', updateOnlineBadge);
window.addEventListener('offline', updateOnlineBadge);
updateOnlineBadge();

if (window.crossOriginIsolated) {
  coiBadge.textContent = 'Cross-Origin Isolated • SharedArrayBuffer Ready';
  coiBadge.classList.add('ok');
} else {
  coiBadge.textContent = 'Single-threaded WASM Mode';
  coiBadge.classList.add('warn');
}

function findMalayalamVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => (v.lang || '').toLowerCase().startsWith('ml')) || null;
}

function updateBrowserVoiceHint() {
  if (ttsModeSelect.value !== 'browser') return;
  if (!('speechSynthesis' in window)) {
    setEngineState(ttsStatus, 'Unavailable', 'error');
    setTtsNote('Web Speech API is unavailable in this browser. Switch to Offline AI Voice (MMS-TTS-MAL).', 'warn');
    return;
  }
  const mlVoice = findMalayalamVoice();
  if (mlVoice) {
    setEngineState(ttsStatus, `Ready (${mlVoice.lang})`, 'ready');
    setTtsNote(`System Malayalam voice detected: ${mlVoice.name}`, 'ok');
  } else if (/Android/i.test(navigator.userAgent || '')) {
    setEngineState(ttsStatus, 'System ml-IN', '');
    setTtsNote('Tap Replay to test Android Speech Services (ml-IN), or switch to Offline MMS-TTS.', '');
  } else {
    setEngineState(ttsStatus, 'No ml-IN voice', '');
    setTtsNote('No system ml-IN voice found. Switch to "Offline MMS-TTS · 114 MB" for offline speech.', 'warn');
  }
}

if ('speechSynthesis' in window) {
  window.speechSynthesis.addEventListener('voiceschanged', updateBrowserVoiceHint);
}
updateBrowserVoiceHint();

function updateButtons() {
  micBtn.disabled = !asrLoaded;
  if (asrLoaded && transLoaded && (!offlineTtsLoading || ttsModeSelect.value === 'browser')) {
    initBtn.textContent = 'Models Ready';
    initBtn.disabled = true;
  } else if (asrLoading || transLoading) {
    initBtn.textContent = 'Loading…';
    initBtn.disabled = true;
  } else {
    initBtn.textContent = 'Load Models';
    initBtn.disabled = false;
  }
}

function formatTime(ts) {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch (_) {
    return '';
  }
}

function addHistoryItem(en, ml) {
  if (!en || !ml) return;
  if (history.length > 0 && history[0].en === en && history[0].ml === ml) return;
  history.unshift({ en, ml, ts: Date.now() });
  if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;
  saveHistory();
  renderHistory();
}

function renderHistory() {
  historyCount.textContent = `${history.length} ${history.length === 1 ? 'item' : 'items'}`;
  if (history.length === 0) {
    historyList.innerHTML = '<li class="history-empty">Translations you speak or type will appear here.</li>';
    return;
  }

  historyList.innerHTML = '';
  for (const item of history) {
    const li = document.createElement('li');
    li.className = 'history-item';

    const copyWrap = document.createElement('div');
    copyWrap.className = 'history-copy';

    const enDiv = document.createElement('div');
    enDiv.className = 'history-en';
    enDiv.textContent = item.en;

    const mlDiv = document.createElement('div');
    mlDiv.className = 'history-ml';
    mlDiv.lang = 'ml';
    mlDiv.textContent = item.ml;

    copyWrap.append(enDiv, mlDiv);

    const meta = document.createElement('div');
    meta.className = 'history-meta';

    const timeEl = document.createElement('span');
    timeEl.className = 'history-time';
    timeEl.textContent = formatTime(item.ts);

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'btn btn-ghost btn-sm';
    playBtn.textContent = 'Play';
    playBtn.addEventListener('click', () => {
      lastMalayalam = item.ml;
      malayalamText.textContent = item.ml;
      malayalamText.classList.remove('placeholder');
      speakBtn.disabled = false;
      copyBtn.disabled = false;
      speakMalayalam(item.ml);
    });

    const cpBtn = document.createElement('button');
    cpBtn.type = 'button';
    cpBtn.className = 'btn btn-ghost btn-sm';
    cpBtn.textContent = 'Copy';
    cpBtn.addEventListener('click', async () => {
      await copyToClipboard(item.ml, cpBtn);
    });

    meta.append(timeEl, playBtn, cpBtn);
    li.append(copyWrap, meta);
    historyList.appendChild(li);
  }
}

renderHistory();

async function copyToClipboard(text, btn) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    const orig = btn.textContent;
    btn.textContent = 'Copied';
    setTimeout(() => { btn.textContent = orig; }, 1400);
    setTtsNote('Copied Malayalam text to clipboard.', 'ok');
  } catch (_) {
    setTtsNote('Clipboard permission denied; please copy manually.', 'warn');
  }
}

function getSelectedTransKey() {
  return transModeSelect.value || 'paar';
}

function triggerLoadModels() {
  const modelKey = getSelectedTransKey();
  if (!asrLoaded && !asrLoading) {
    asrLoading = true;
    setEngineState(asrStatus, 'Initializing…');
    asrWorker.postMessage({ type: 'init' });
  }
  if ((!transLoaded || transLoadedKey !== modelKey) && !transLoading) {
    transLoading = true;
    setEngineState(transStatus, 'Initializing…');
    translatorWorker.postMessage({ type: 'init', modelKey });
  }
  if (ttsModeSelect.value === 'offline' && !offlineTtsLoaded && !offlineTtsLoading) {
    offlineTtsLoading = true;
    setEngineState(ttsStatus, 'Initializing…');
    ttsWorker.postMessage({ type: 'init' });
  }
  updateButtons();
}

initBtn.addEventListener('click', triggerLoadModels);

transModeSelect.addEventListener('change', () => {
  const key = getSelectedTransKey();
  if (key === 'nllb' && isMobileOrLowMem) {
    const ok = window.confirm(
      'NLLB-200 (~912 MB) uses heavy RAM and can crash mobile Chrome tabs ("Aw, Snap!"). Switch to NLLB-200 anyway?'
    );
    if (!ok) {
      transModeSelect.value = transLoadedKey || 'paar';
      return;
    }
  }
  const activeKey = getSelectedTransKey();
  const meta = TRANS_META[activeKey] || TRANS_META.paar;
  transSizeLabel.textContent = `${meta.name} · ${meta.size}`;
  if (transLoaded && transLoadedKey === activeKey) {
    transProgress.value = 100;
    setEngineState(transStatus, `Ready (${meta.name})`, 'ready');
  } else {
    transLoaded = false;
    transProgress.value = 0;
    setEngineState(transStatus, 'Loads on demand');
  }
  updateButtons();
});

ttsModeSelect.addEventListener('change', () => {
  if (ttsModeSelect.value === 'offline') {
    ttsSizeLabel.textContent = 'MMS-TTS-MAL · ~114 MB';
    if (offlineTtsLoaded) {
      ttsProgress.value = 100;
      setEngineState(ttsStatus, 'Ready (Offline ONNX)', 'ready');
      setTtsNote('Offline Malayalam AI Voice is loaded and cached locally.', 'ok');
    } else if (offlineTtsLoading) {
      setEngineState(ttsStatus, 'Loading…');
    } else {
      setEngineState(ttsStatus, 'Loads on demand');
      setTtsNote('Click Load Models or Replay to download & cache MMS-TTS-MAL (~114 MB).', '');
    }
  } else {
    ttsSizeLabel.textContent = 'Browser ml-IN · 0 MB';
    updateBrowserVoiceHint();
  }
});

// Worker message handlers
asrWorker.onmessage = (e) => {
  const { type, message, percent, loaded, total, cached, threads, variant, hasPunctuation, text, segment, isFinal, error } = e.data;
  if (type === 'status') {
    setEngineState(asrStatus, message);
  } else if (type === 'progress') {
    asrProgress.value = percent;
    const label = cached ? 'Cached' : `${percent}%`;
    const size = total ? ` (${formatMb(loaded || 0)} / ${formatMb(total)})` : '';
    setEngineState(asrStatus, `${label}${size}`);
  } else if (type === 'ready') {
    asrLoaded = true;
    asrLoading = false;
    asrProgress.value = 100;
    const modeTag = threads > 1 ? `${threads}t` : '1t';
    const simdTag = variant && variant.includes('relaxed') ? 'rSIMD' : 'SIMD';
    const puncTag = hasPunctuation ? '+punct' : '';
    setEngineState(asrStatus, `Ready (${modeTag} ${simdTag}${puncTag})`, 'ready');
    updateButtons();
  } else if (type === 'transcript') {
    if (text) englishText.value = text;
    if (isFinal) {
      const toTranslate = (segment || text || '').trim();
      if (toTranslate) {
        const modelKey = getSelectedTransKey();
        malayalamText.textContent = 'വിവർത്തനം ചെയ്യുന്നു…';
        malayalamText.classList.add('placeholder');
        if ((!transLoaded || transLoadedKey !== modelKey) && !transLoading) {
          transLoading = true;
          updateButtons();
        }
        translatorWorker.postMessage({ type: 'translate', text: toTranslate, id: Date.now(), modelKey });
      }
    }
  } else if (type === 'error') {
    asrLoading = false;
    setEngineState(asrStatus, `Error: ${error}`, 'error');
    updateButtons();
  }
};

asrWorker.onerror = (err) => {
  asrLoading = false;
  setEngineState(asrStatus, `Worker error: ${err.message}`, 'error');
  updateButtons();
};

translatorWorker.onmessage = (e) => {
  const { type, message, percent, loaded, total, device, modelKey, latencyMs, english, malayalam, error } = e.data;
  if (type === 'status') {
    setEngineState(transStatus, message);
  } else if (type === 'progress') {
    transProgress.value = percent;
    const size = total > 1000 ? ` (${formatMb(loaded || 0)} / ${formatMb(total)})` : '';
    setEngineState(transStatus, `${percent}%${size}`);
  } else if (type === 'ready') {
    transLoaded = true;
    transLoading = false;
    transLoadedKey = modelKey || getSelectedTransKey();
    const meta = TRANS_META[transLoadedKey] || TRANS_META.paar;
    transSizeLabel.textContent = `${meta.name} · ${meta.size}`;
    transProgress.value = 100;
    const devLabel = device === 'webgpu' ? 'WebGPU' : 'WASM';
    setEngineState(transStatus, `Ready (${devLabel})`, 'ready');
    updateButtons();
  } else if (type === 'translated') {
    lastMalayalam = malayalam || '';
    if (lastMalayalam) {
      malayalamText.textContent = lastMalayalam;
      malayalamText.classList.remove('placeholder');
      speakBtn.disabled = false;
      copyBtn.disabled = false;
      if (typeof latencyMs === 'number') {
        const meta = TRANS_META[modelKey || transLoadedKey || 'paar'];
        audioMeta.hidden = false;
        audioMeta.textContent = `${meta.name} • ${latencyMs}ms`;
      }
      addHistoryItem(english, lastMalayalam);
      if (autoSpeakCheckbox.checked) {
        speakMalayalam(lastMalayalam);
      }
    } else {
      malayalamText.textContent = 'No translation returned.';
      malayalamText.classList.add('placeholder');
    }
  } else if (type === 'error') {
    transLoading = false;
    setEngineState(transStatus, `Error: ${error}`, 'error');
    malayalamText.textContent = `Translation error: ${error}`;
    malayalamText.classList.add('placeholder');
    updateButtons();
  }
};

translatorWorker.onerror = (err) => {
  transLoading = false;
  setEngineState(transStatus, `Worker error: ${err.message}`, 'error');
  updateButtons();
};

ttsWorker.onmessage = (e) => {
  const { type, message, ready, percent, loaded, total, cached, requestId, audio, samplingRate, durationSec, synthesisMs, error } = e.data;
  if (type === 'status') {
    if (ttsModeSelect.value === 'offline') setEngineState(ttsStatus, message, ready ? 'ready' : '');
  } else if (type === 'progress') {
    ttsProgress.value = percent;
    const label = cached ? 'Cached' : `${percent}%`;
    const size = total ? ` (${formatMb(loaded || 0)} / ${formatMb(total)})` : '';
    if (ttsModeSelect.value === 'offline') setEngineState(ttsStatus, `${label}${size}`);
  } else if (type === 'ready') {
    offlineTtsLoaded = true;
    offlineTtsLoading = false;
    ttsProgress.value = 100;
    if (ttsModeSelect.value === 'offline') {
      setEngineState(ttsStatus, 'Ready (Offline ONNX)', 'ready');
    }
    updateButtons();
  } else if (type === 'audio' && audio) {
    if (requestId === speakReqSeq) {
      playFloat32Audio(audio, samplingRate);
      audioMeta.hidden = false;
      audioMeta.textContent = `${durationSec}s • ${synthesisMs}ms`;
      setTtsNote(`Played offline via MMS-TTS-MAL (${samplingRate} Hz).`, 'ok');
    }
  } else if (type === 'error') {
    offlineTtsLoading = false;
    if (ttsModeSelect.value === 'offline') setEngineState(ttsStatus, `Error`, 'error');
    setTtsNote(`TTS error: ${error}`, 'warn');
  }
};

ttsWorker.onerror = (err) => {
  offlineTtsLoading = false;
  setTtsNote(`TTS worker error: ${err.message}`, 'warn');
};

function unlockPlaybackAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!playbackCtx) playbackCtx = new AudioCtx();
    if (playbackCtx.state === 'suspended') {
      playbackCtx.resume().catch(() => {});
    }
  } catch (_) {}
}

// Microphone capture via AudioWorklet (16 kHz Mono Float32 PCM)
async function startMic() {
  if (!asrLoaded) return;
  unlockPlaybackAudio();
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone requires HTTPS and a modern mobile/desktop browser.');
    }
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
      });
    } catch (constraintErr) {
      if (constraintErr && constraintErr.name === 'OverconstrainedError') {
        mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } else {
        throw constraintErr;
      }
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioCtx();
    await audioCtx.audioWorklet.addModule('./audio-processor.js');

    const source = audioCtx.createMediaStreamSource(mediaStream);
    workletNode = new AudioWorkletNode(audioCtx, 'pcm-16k-processor', {
      processorOptions: { chunkSize: 1600 },
    });

    asrWorker.postMessage({ type: 'start' });

    workletNode.port.onmessage = (ev) => {
      const msg = ev.data;
      if (msg && msg.type === 'audio' && msg.chunk) {
        const pct = Math.min(100, Math.round((msg.peak || 0) * 240));
        levelBar.style.width = `${pct}%`;
        asrWorker.postMessage({ type: 'audio-chunk', chunk: msg.chunk }, [msg.chunk.buffer]);
      } else if (msg && msg.type === 'flushed') {
        asrWorker.postMessage({ type: 'stop' });
      }
    };

    source.connect(workletNode);
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }

    isRecording = true;
    micBtnLabel.textContent = 'Stop & Translate';
    micBtn.classList.add('recording');
    asrLiveIndicator.hidden = false;
  } catch (err) {
    setEngineState(asrStatus, `Mic error: ${err.message}`, 'error');
    await cleanupAudioGraph();
  }
}

async function cleanupAudioGraph() {
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
    mediaStream = null;
  }
  if (workletNode) {
    workletNode.disconnect();
    workletNode = null;
  }
  if (audioCtx) {
    try { await audioCtx.close(); } catch (_) {}
    audioCtx = null;
  }
  levelBar.style.width = '0%';
}

async function stopMic() {
  isRecording = false;
  micBtnLabel.textContent = 'Start Microphone';
  micBtn.classList.remove('recording');
  asrLiveIndicator.hidden = true;

  if (workletNode) {
    // Flush trailing samples inside the worklet before finishing the ASR session
    const node = workletNode;
    const flushed = new Promise((resolve) => {
      const timer = setTimeout(() => {
        asrWorker.postMessage({ type: 'stop' });
        resolve();
      }, 250);
      const prev = node.port.onmessage;
      node.port.onmessage = (ev) => {
        if (prev) prev(ev);
        if (ev.data && ev.data.type === 'flushed') {
          clearTimeout(timer);
          resolve();
        }
      };
    });
    node.port.postMessage({ type: 'flush' });
    await flushed;
  } else {
    asrWorker.postMessage({ type: 'stop' });
  }
  await cleanupAudioGraph();
}

micBtn.addEventListener('click', () => {
  if (isRecording) stopMic();
  else startMic();
});

// Manual translation
function translateManualText() {
  const txt = englishText.value.trim();
  if (!txt) return;
  unlockPlaybackAudio();
  const modelKey = getSelectedTransKey();
  const meta = TRANS_META[modelKey] || TRANS_META.paar;
  audioMeta.hidden = true;
  const isReady = transLoaded && transLoadedKey === modelKey;
  malayalamText.textContent = isReady
    ? 'വിവർത്തനം ചെയ്യുന്നു…'
    : `Loading ${meta.name} (${meta.size}, cached locally after first run)…`;
  malayalamText.classList.add('placeholder');
  if (!isReady && !transLoading) {
    transLoading = true;
    setEngineState(transStatus, 'Initializing…');
    updateButtons();
  }
  translatorWorker.postMessage({ type: 'translate', text: txt, id: Date.now(), modelKey });
}

manualTranslateBtn.addEventListener('click', translateManualText);
englishText.addEventListener('keydown', (ev) => {
  if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
    ev.preventDefault();
    translateManualText();
  }
});

document.querySelectorAll('.sample-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    englishText.value = chip.dataset.sample || '';
    englishText.focus();
  });
});

clearInputBtn.addEventListener('click', () => {
  englishText.value = '';
  englishText.focus();
});

clearHistoryBtn.addEventListener('click', () => {
  history = [];
  saveHistory();
  renderHistory();
});

// Dual-mode Malayalam Speech Output
function stopAllPlayback() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (currentSourceNode) {
    try { currentSourceNode.stop(); } catch (_) {}
    currentSourceNode = null;
  }
}

async function playFloat32Audio(float32Array, samplingRate) {
  stopAllPlayback();
  if (!playbackCtx) {
    playbackCtx = new AudioContext();
  }
  if (playbackCtx.state === 'suspended') {
    try { await playbackCtx.resume(); } catch (_) {}
  }
  const buffer = playbackCtx.createBuffer(1, float32Array.length, samplingRate);
  buffer.copyToChannel(float32Array, 0);
  const src = playbackCtx.createBufferSource();
  src.buffer = buffer;
  src.connect(playbackCtx.destination);
  currentSourceNode = src;
  src.onended = () => {
    if (currentSourceNode === src) currentSourceNode = null;
  };
  src.start();
}

function speakMalayalam(text) {
  if (!text) return;
  const reqId = ++speakReqSeq;

  if (ttsModeSelect.value === 'offline') {
    stopAllPlayback();
    if (!offlineTtsLoaded && !offlineTtsLoading) {
      offlineTtsLoading = true;
      setEngineState(ttsStatus, 'Initializing…');
    }
    setTtsNote(
      offlineTtsLoaded
        ? 'Synthesizing Malayalam speech offline…'
        : 'Downloading & caching MMS-TTS-MAL (~114 MB)…',
      ''
    );
    ttsWorker.postMessage({ type: 'speak', text, requestId: reqId });
    return;
  }

  audioMeta.hidden = true;
  if (!('speechSynthesis' in window)) {
    setTtsNote('Browser TTS is unavailable. Switch to "Offline AI Voice (MMS-TTS-MAL)".', 'warn');
    return;
  }

  stopAllPlayback();
  const mlVoice = findMalayalamVoice();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'ml-IN';
  utterance.rate = 0.95;

  if (mlVoice) {
    utterance.voice = mlVoice;
    setTtsNote(`Speaking via ${mlVoice.name} (${mlVoice.lang}).`, 'ok');
  } else {
    setTtsNote('No system ml-IN voice found. Switch to "Offline AI Voice (MMS-TTS-MAL)" for offline speech.', 'warn');
  }

  window.speechSynthesis.speak(utterance);
}

speakBtn.addEventListener('click', () => {
  if (lastMalayalam) speakMalayalam(lastMalayalam);
});

copyBtn.addEventListener('click', () => {
  copyToClipboard(lastMalayalam, copyBtn);
});
