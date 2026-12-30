const HISTORY_KEY = 'en-ml-translator-history-v2';
const MAX_HISTORY = 30;

const LANGUAGES = {
  en: {
    name: 'English', native: 'English', ttsTag: 'en-IN', nllb: 'eng_Latn',
    asrPack: 'en-ru-uk.tzf.gz', asrBytes: 33400935, asrLang: 'en',
    placeholder: 'Speak into your microphone or type English text…',
    samples: ['Hello, how are you today?', 'Thank you very much for your help.', 'Where is the nearest railway station?'],
  },
  ml: {
    name: 'Malayalam', native: 'മലയാളം', ttsTag: 'ml-IN', nllb: 'mal_Mlym',
    asrPack: 'ta-te-kn-ml.tzf.gz', asrBytes: 38749394, asrLang: 'ml',
    placeholder: 'മൈക്രോഫോണിൽ സംസാരിക്കുക അല്ലെങ്കിൽ ഇവിടെ ടൈപ്പ് ചെയ്യുക…',
    samples: ['ഹലോ, ഇന്ന് നിങ്ങൾക്ക് സുഖമാണോ?', 'നിങ്ങളുടെ സഹായത്തിന് വളരെ നന്ദി.', 'ഏറ്റവും അടുത്തുള്ള റെയിൽവേ സ്റ്റേഷൻ എവിടെയാണ്?'],
  },
  ta: {
    name: 'Tamil', native: 'தமிழ்', ttsTag: 'ta-IN', nllb: 'tam_Taml',
    asrPack: 'ta-te-kn-ml.tzf.gz', asrBytes: 38749394, asrLang: 'ta',
    placeholder: 'மைக்ரோஃபோனில் பேசுங்கள் அல்லது இங்கே தட்டச்சு செய்யவும்…',
    samples: ['வணக்கம், நீங்கள் எப்படி இருக்கிறீர்கள்?', 'உங்கள் உதவிக்கு மிக்க நன்றி.'],
  },
  te: {
    name: 'Telugu', native: 'తెలుగు', ttsTag: 'te-IN', nllb: 'tel_Telu',
    asrPack: 'ta-te-kn-ml.tzf.gz', asrBytes: 38749394, asrLang: 'te',
    placeholder: 'మైక్రోఫోన్‌లో మాట్లాడండి లేదా ఇక్కడ టైప్ చేయండి…',
    samples: ['నమస్కారం, మీరు ఎలా ఉన్నారు?', 'మీ సహాయానికి చాలా ధన్యవాదాలు.'],
  },
  kn: {
    name: 'Kannada', native: 'ಕನ್ನಡ', ttsTag: 'kn-IN', nllb: 'kan_Knda',
    asrPack: 'ta-te-kn-ml.tzf.gz', asrBytes: 38749394, asrLang: 'kn',
    placeholder: 'ಮೈಕ್ರೊಫೋನ್‌ನಲ್ಲಿ ಮಾತನಾಡಿ ಅಥವಾ ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ…',
    samples: ['ನಮಸ್ಕಾರ, ನೀವು ಹೇಗಿದ್ದೀರಿ?', 'ನಿಮ್ಮ ಸಹಾಯಕ್ಕೆ ತುಂಬಾ ಧನ್ಯವಾದಗಳು.'],
  },
  hi: {
    name: 'Hindi', native: 'हिन्दी', ttsTag: 'hi-IN', nllb: 'hin_Deva',
    asrPack: 'hi-mr-ur.tzf.gz', asrBytes: 31845582, asrLang: 'hi',
    placeholder: 'माइक्रोफ़ोन में बोलें या यहाँ हिन्दी टाइप करें…',
    samples: ['नमस्ते, आज आप कैसे हैं?', 'आपकी मदद के लिए बहुत धन्यवाद।'],
  },
  mr: {
    name: 'Marathi', native: 'मराठी', ttsTag: 'mr-IN', nllb: 'mar_Deva',
    asrPack: 'hi-mr-ur.tzf.gz', asrBytes: 31845582, asrLang: 'mr',
    placeholder: 'मायक्रोफोनमध्ये बोला किंवा येथे टाइप करा…',
    samples: ['नमस्कार, तुम्ही कसे आहात?'],
  },
  ur: {
    name: 'Urdu', native: 'اردو', ttsTag: 'ur-IN', nllb: 'urd_Arab',
    asrPack: 'hi-mr-ur.tzf.gz', asrBytes: 31845582, asrLang: 'ur',
    placeholder: 'مائیکروفون میں بولیں یا یہاں اردو ٹائپ کریں…',
    samples: ['السلام علیکم، آپ کیسے ہیں؟'],
  },
  bn: {
    name: 'Bengali', native: 'বাংলা', ttsTag: 'bn-IN', nllb: 'ben_Beng',
    asrPack: 'bn.tzf.gz', asrBytes: 35834382, asrLang: 'bn',
    placeholder: 'মাইক্রোফোনে বলুন অথবা এখানে বাংলা লিখুন…',
    samples: ['হ্যালো, আপনি কেমন আছেন?'],
  },
  gu: {
    name: 'Gujarati', native: 'ગુજરાતી', ttsTag: 'gu-IN', nllb: 'guj_Gujr',
    asrPack: 'gu-bn-pa-si-or-as.tzf.gz', asrBytes: 38290793, asrLang: 'gu',
    placeholder: 'માઇક્રોફોનમાં બોલો અથવા અહીં ટાઇપ કરો…',
    samples: ['નમસ્તે, તમે કેમ છો?'],
  },
  pa: {
    name: 'Punjabi', native: 'ਪੰਜਾਬੀ', ttsTag: 'pa-IN', nllb: 'pan_Guru',
    asrPack: 'gu-bn-pa-si-or-as.tzf.gz', asrBytes: 38290793, asrLang: 'pa',
    placeholder: 'ਮਾਈਕ੍ਰੋਫੋਨ ਵਿੱਚ ਬੋਲੋ ਜਾਂ ਇੱਥੇ ਟਾਈਪ ਕਰੋ…',
    samples: ['ਸਤ ਸ੍ਰੀ ਅਕਾਲ, ਤੁਸੀਂ ਕਿਵੇਂ ਹੋ?'],
  },
  or: {
    name: 'Odia', native: 'ଓଡ଼ିଆ', ttsTag: 'or-IN', nllb: 'ory_Orya',
    asrPack: 'gu-bn-pa-si-or-as.tzf.gz', asrBytes: 38290793, asrLang: 'or',
    placeholder: 'ମାଇକ୍ରୋଫୋନରେ କହନ୍ତୁ କିମ୍ବା ଏଠାରେ ଟାଇପ୍ କରନ୍ତୁ…',
    samples: ['ନମସ୍କାର, ଆପଣ କେମିତି ଅଛନ୍ତି?'],
  },
  as: {
    name: 'Assamese', native: 'অসমীয়া', ttsTag: 'as-IN', nllb: 'asm_Beng',
    asrPack: 'gu-bn-pa-si-or-as.tzf.gz', asrBytes: 38290793, asrLang: 'as',
    placeholder: 'মাইক্ৰফোনত কওক বা ইয়াত টাইপ কৰক…',
    samples: ['নমস্কাৰ, আপুনি কেনে আছে?'],
  },
  ru: {
    name: 'Russian', native: 'Русский', ttsTag: 'ru-RU', nllb: 'rus_Cyrl',
    asrPack: 'en-ru-uk.tzf.gz', asrBytes: 33400935, asrLang: 'ru',
    placeholder: 'Говорите в микрофон или введите текст на русском…',
    samples: ['Привет, как у тебя дела сегодня?', 'Большое спасибо за вашу помощь.'],
  },
};

const PAAR_FROM_EN = {
  as: { id: 'udgamlabs/Paar-en-as', mb: 28.8 },
  bn: { id: 'udgamlabs/Paar-en-bn', mb: 28.8 },
  gu: { id: 'udgamlabs/Paar-en-gu', mb: 28.7 },
  hi: { id: 'udgamlabs/Paar-en-hi', mb: 28.7 },
  kn: { id: 'udgamlabs/Paar-en-kn', mb: 28.8 },
  ml: { id: 'udgamlabs/Paar-en-ml', mb: 28.9 },
  mr: { id: 'udgamlabs/Paar-en-mr', mb: 28.8 },
  or: { id: 'udgamlabs/Paar-en-or', mb: 28.8 },
  pa: { id: 'udgamlabs/Paar-en-pa', mb: 28.7 },
  ta: { id: 'udgamlabs/Paar-en-ta', mb: 28.9 },
  te: { id: 'udgamlabs/Paar-en-te', mb: 28.8 },
  ur: { id: 'udgamlabs/Paar-en-ur', mb: 28.6 },
};

const DRA_LANGS = new Set(['ml', 'ta', 'te', 'kn']);

function getFromEnSpec(tgt) {
  if (PAAR_FROM_EN[tgt]) {
    const p = PAAR_FROM_EN[tgt];
    return {
      modelId: p.id,
      label: `Paar En→${tgt.toUpperCase()} (${p.mb} MB)`,
      sizeLabel: `~${p.mb} MB`,
      dtype: 'q8',
      splitSentences: true,
      maxNewTokens: 200,
      numBeams: 1,
      allowWebGPU: false,
    };
  }
  if (tgt === 'ru') {
    return {
      modelId: 'Xenova/opus-mt-en-ru',
      label: 'OPUS-MT En→Ru (118 MB)',
      sizeLabel: '~118 MB',
      dtype: 'q8',
      splitSentences: true,
      maxNewTokens: 200,
      numBeams: 1,
      allowWebGPU: false,
    };
  }
  return null;
}

function getToEnSpec(src) {
  if (DRA_LANGS.has(src)) {
    return {
      modelId: 'client-onnx-hub/opus-mt-dra-en',
      label: `OPUS-MT ${src.toUpperCase()}→En (147 MB)`,
      sizeLabel: '~147 MB',
      dtype: 'q8',
      splitSentences: true,
      maxNewTokens: 200,
      numBeams: 1,
      allowWebGPU: false,
    };
  }
  if (src === 'hi') {
    return {
      modelId: 'Xenova/opus-mt-hi-en',
      label: 'OPUS-MT Hi→En (116 MB)',
      sizeLabel: '~116 MB',
      dtype: 'q8',
      splitSentences: true,
      maxNewTokens: 200,
      numBeams: 1,
      allowWebGPU: false,
    };
  }
  if (src === 'ru') {
    return {
      modelId: 'Xenova/opus-mt-ru-en',
      label: 'OPUS-MT Ru→En (118 MB)',
      sizeLabel: '~118 MB',
      dtype: 'q8',
      splitSentences: true,
      maxNewTokens: 200,
      numBeams: 1,
      allowWebGPU: false,
    };
  }
  return {
    modelId: 'Xenova/opus-mt-mul-en',
    label: `OPUS-MT ${src.toUpperCase()}→En (118 MB)`,
    sizeLabel: '~118 MB',
    dtype: 'q8',
    splitSentences: true,
    maxNewTokens: 200,
    numBeams: 1,
    allowWebGPU: false,
  };
}

function getTranslationRoute(src, tgt, engineMode) {
  if (src === tgt) {
    return { same: true, steps: [], summary: 'Source and target are identical (echo).' };
  }
  if (engineMode === 'nllb') {
    return {
      same: false,
      pivot: false,
      steps: [{
        modelId: 'Xenova/nllb-200-distilled-600M',
        label: `NLLB-200 ${src.toUpperCase()}→${tgt.toUpperCase()} (912 MB)`,
        sizeLabel: '~912 MB q8',
        dtype: 'q8',
        splitSentences: false,
        maxNewTokens: 256,
        numBeams: 1,
        allowWebGPU: true,
        srcLangTag: LANGUAGES[src].nllb,
        tgtLangTag: LANGUAGES[tgt].nllb,
      }],
      summary: `Direct: NLLB-200 (~912 MB, desktop only).`,
    };
  }
  if (src === 'en') {
    const step = getFromEnSpec(tgt);
    return {
      same: false,
      pivot: false,
      steps: [step],
      summary: `Direct: ${step.label} — 1 model in RAM.`,
    };
  }
  if (tgt === 'en') {
    const step = getToEnSpec(src);
    return {
      same: false,
      pivot: false,
      steps: [step],
      summary: `Direct: ${step.label} — 1 model in RAM.`,
    };
  }
  const s1 = getToEnSpec(src);
  const s2 = getFromEnSpec(tgt);
  return {
    same: false,
    pivot: true,
    steps: [s1, s2],
    summary: `Strict-RAM pivot: ${s1.label} → clear RAM → ${s2.label} (never both in RAM at once).`,
  };
}

const isMobileOrLowMem =
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
  Boolean(navigator.deviceMemory && navigator.deviceMemory <= 4);

// DOM elements
const titleSrc = document.getElementById('title-src');
const titleTgt = document.getElementById('title-tgt');
const srcCardTitle = document.getElementById('src-card-title');
const tgtCardTitle = document.getElementById('tgt-card-title');
const coiBadge = document.getElementById('coi-badge');
const offlineBadge = document.getElementById('offline-badge');

const asrSizeLabel = document.getElementById('asr-size-label');
const transSizeLabel = document.getElementById('trans-size-label');
const ttsSizeLabel = document.getElementById('tts-size-label');
const asrStatus = document.getElementById('asr-status');
const transStatus = document.getElementById('trans-status');
const ttsStatus = document.getElementById('tts-status');
const asrProgress = document.getElementById('asr-progress');
const transProgress = document.getElementById('trans-progress');
const ttsProgress = document.getElementById('tts-progress');

const ramStatus = document.getElementById('ram-status');
const lowRamCheckbox = document.getElementById('low-ram-mode');
const clearRamBtn = document.getElementById('clear-ram-btn');

const srcLangSelect = document.getElementById('src-lang');
const tgtLangSelect = document.getElementById('tgt-lang');
const swapLangBtn = document.getElementById('swap-lang-btn');
const engineModeSelect = document.getElementById('engine-mode');
const routeHint = document.getElementById('route-hint');

const initBtn = document.getElementById('init-btn');
const micBtn = document.getElementById('mic-btn');
const micBtnLabel = document.getElementById('mic-btn-label');
const levelBar = document.getElementById('level-bar');
const asrLiveIndicator = document.getElementById('asr-live-indicator');

const ttsModeSelect = document.getElementById('tts-mode');
const autoSpeakCheckbox = document.getElementById('auto-speak');

const sourceText = document.getElementById('source-text');
const samplesRow = document.getElementById('samples-row');
const manualTranslateBtn = document.getElementById('manual-translate-btn');
const clearInputBtn = document.getElementById('clear-input-btn');
const targetText = document.getElementById('target-text');
const audioMeta = document.getElementById('audio-meta');
const pivotNote = document.getElementById('pivot-note');
const ttsNote = document.getElementById('tts-note');
const speakBtn = document.getElementById('speak-btn');
const copyBtn = document.getElementById('copy-btn');
const historyList = document.getElementById('history-list');
const historyCount = document.getElementById('history-count');
const clearHistoryBtn = document.getElementById('clear-history-btn');

// Populate language dropdowns
const LANG_KEYS = Object.keys(LANGUAGES);
for (const key of LANG_KEYS) {
  const l = LANGUAGES[key];
  const label = l.native !== l.name ? `${l.name} (${l.native})` : l.name;
  srcLangSelect.add(new Option(label, key));
  tgtLangSelect.add(new Option(label, key));
}
srcLangSelect.value = 'en';
tgtLangSelect.value = 'ml';
lowRamCheckbox.checked = false;

// Strict RAM worker references (null when cleared from RAM!)
let asrWorker = null;
let asrActivePack = null;
let asrLoadedPack = null;
let asrLoadedLang = null;
let asrLoading = false;

let translatorWorker = null;
let transActiveModelId = null;
let transLoadedModelId = null;
let transLoadedLabel = null;
let transLoading = false;
let transRunSeq = 0;

let ttsWorker = null;
let offlineTtsLoaded = false;
let offlineTtsLoading = false;

let audioCtx = null;
let workletNode = null;
let playbackCtx = null;
let currentSourceNode = null;
let mediaStream = null;
let isRecording = false;
let lastOutput = '';
let lastOutputLang = 'ml';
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

function formatMb(bytes) {
  return `${(bytes / 1e6).toFixed(1)} MB`;
}

function setEngineState(el, text, cls = '') {
  el.textContent = text;
  el.className = cls ? `engine-state ${cls}` : 'engine-state';
}

function setTtsNote(text, tone = '') {
  ttsNote.textContent = text;
  ttsNote.className = tone ? `tts-note ${tone}` : 'tts-note';
}

function updateRamStatus() {
  const active = [];
  if (asrWorker && (asrLoadedPack || asrLoading)) {
    active.push(`ASR (${asrLoadedPack || 'loading'})`);
  }
  if (translatorWorker && (transLoadedModelId || transLoading)) {
    active.push(`Translator (${transLoadedLabel || 'loading'})`);
  }
  if (ttsWorker && (offlineTtsLoaded || offlineTtsLoading)) {
    active.push('TTS (MMS-TTS-MAL)');
  }
  if (active.length === 0) {
    ramStatus.textContent = 'In RAM: None (0 active — cached on disk)';
    ramStatus.className = 'ram-label empty';
  } else {
    ramStatus.textContent = `In RAM (${active.length}): ${active.join(' • ')}`;
    ramStatus.className = 'ram-label';
  }
}

// Worker Termination = True WASM linear memory reclamation by browser/OS
function releaseAsrWorker(reason = 'Cleared') {
  if (isRecording) {
    cleanupAudioGraphSync();
    isRecording = false;
    micBtnLabel.textContent = 'Start Microphone';
    micBtn.classList.remove('recording');
    asrLiveIndicator.hidden = true;
  }
  if (asrWorker) {
    asrWorker.terminate();
    asrWorker = null;
  }
  asrActivePack = null;
  asrLoadedPack = null;
  asrLoadedLang = null;
  asrLoading = false;
  asrProgress.value = 0;
  setEngineState(asrStatus, reason, '');
  updateButtons();
  updateRamStatus();
}

function releaseTranslatorWorker(reason = 'Cleared') {
  if (translatorWorker) {
    translatorWorker.terminate();
    translatorWorker = null;
  }
  transActiveModelId = null;
  transLoadedModelId = null;
  transLoadedLabel = null;
  transLoading = false;
  transProgress.value = 0;
  setEngineState(transStatus, reason, '');
  updateButtons();
  updateRamStatus();
}

function releaseTtsWorker(reason) {
  if (currentSourceNode) {
    try { currentSourceNode.stop(); } catch (_) {}
    currentSourceNode = null;
  }
  if (ttsWorker) {
    ttsWorker.terminate();
    ttsWorker = null;
  }
  offlineTtsLoaded = false;
  offlineTtsLoading = false;
  ttsProgress.value = 0;
  if (reason) setEngineState(ttsStatus, reason, '');
  updateButtons();
  updateRamStatus();
}

function freeAllRam() {
  stopAllPlayback();
  transRunSeq++;
  releaseAsrWorker('Cleared');
  releaseTranslatorWorker('Cleared');
  releaseTtsWorker(ttsModeSelect.value === 'offline' && tgtLangSelect.value === 'ml' ? 'Cleared' : undefined);
  updateBrowserVoiceHint();
  setTtsNote('All active models cleared from RAM. Cached files stay on disk.', 'ok');
}

clearRamBtn.addEventListener('click', freeAllRam);

// Online / COI badges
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

// Voice helpers
function findVoiceForLang(langKey) {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const code = (langKey || 'ml').toLowerCase();
  return voices.find((v) => (v.lang || '').toLowerCase().startsWith(code)) || null;
}

function updateBrowserVoiceHint() {
  const tgt = tgtLangSelect.value;
  const lang = LANGUAGES[tgt];
  const offlineOpt = ttsModeSelect.querySelector('option[value="offline"]');
  if (offlineOpt) {
    offlineOpt.disabled = tgt !== 'ml';
  }
  if (tgt !== 'ml' && ttsModeSelect.value === 'offline') {
    ttsModeSelect.value = 'browser';
    releaseTtsWorker();
  }
  if (ttsModeSelect.value === 'offline' && tgt === 'ml') {
    ttsSizeLabel.textContent = 'MMS-TTS-MAL · ~114 MB';
    if (offlineTtsLoaded) {
      setEngineState(ttsStatus, 'Ready (Offline ONNX)', 'ready');
    } else if (!offlineTtsLoading) {
      setEngineState(ttsStatus, 'Cleared', '');
    }
    return;
  }

  ttsSizeLabel.textContent = `Browser ${lang.ttsTag} · 0 MB`;
  if (!('speechSynthesis' in window)) {
    setEngineState(ttsStatus, 'Unavailable', 'error');
    setTtsNote('Web Speech API unavailable in this browser.', 'warn');
    return;
  }
  const voice = findVoiceForLang(tgt);
  if (voice) {
    setEngineState(ttsStatus, `Ready (${voice.lang})`, 'ready');
    setTtsNote(`System voice detected: ${voice.name}`, 'ok');
  } else if (/Android/i.test(navigator.userAgent || '')) {
    setEngineState(ttsStatus, `System ${lang.ttsTag}`, '');
    setTtsNote(
      tgt === 'ml'
        ? 'Tap Replay to test Android Speech Services (ml-IN), or switch to Offline MMS-TTS.'
        : `Tap Replay to test Android Speech Services (${lang.ttsTag}).`,
      ''
    );
  } else {
    setEngineState(ttsStatus, `No ${lang.ttsTag} voice`, '');
    setTtsNote(
      tgt === 'ml'
        ? 'No system ml-IN voice found. Switch to "Offline MMS-TTS-MAL (114 MB)" for offline speech.'
        : `No system ${lang.ttsTag} voice found on this device.`,
      'warn'
    );
  }
}

if ('speechSynthesis' in window) {
  window.speechSynthesis.addEventListener('voiceschanged', updateBrowserVoiceHint);
}

// Language pair UI sync + automatic eviction of unused models from RAM
function renderSamples(src) {
  const lang = LANGUAGES[src];
  samplesRow.innerHTML = '';
  for (const phrase of lang.samples || []) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sample-chip';
    btn.textContent = phrase.length > 36 ? `${phrase.slice(0, 34)}…` : phrase;
    btn.title = phrase;
    btn.addEventListener('click', () => {
      sourceText.value = phrase;
      sourceText.focus();
    });
    samplesRow.appendChild(btn);
  }
}

function syncLanguageUI({ evict = true, autoLoad = false } = {}) {
  const src = srcLangSelect.value;
  const tgt = tgtLangSelect.value;
  const srcL = LANGUAGES[src];
  const tgtL = LANGUAGES[tgt];
  const engineMode = engineModeSelect.value;
  const route = getTranslationRoute(src, tgt, engineMode);

  titleSrc.textContent = srcL.name;
  titleSrc.lang = src;
  titleTgt.textContent = tgtL.native;
  titleTgt.lang = tgt;
  srcCardTitle.textContent = srcL.name;
  srcCardTitle.lang = src;
  tgtCardTitle.textContent = tgtL.native;
  tgtCardTitle.lang = tgt;
  sourceText.placeholder = srcL.placeholder;
  sourceText.lang = src;
  targetText.lang = tgt;
  if (!lastOutput) {
    targetText.textContent = `${tgtL.name} translation will appear here…`;
    targetText.classList.add('placeholder');
  }
  asrSizeLabel.textContent = `${srcL.asrPack.replace('.tzf.gz', '')} · ~${Math.round((srcL.asrBytes + 2.65e6) / 1e6)} MB`;
  if (route.same) {
    transSizeLabel.textContent = 'Same language (no model)';
  } else if (route.pivot) {
    transSizeLabel.textContent = `${route.steps[0].sizeLabel} → ${route.steps[1].sizeLabel}`;
  } else {
    transSizeLabel.textContent = `${route.steps[0].label}`;
  }
  routeHint.textContent = route.summary;
  renderSamples(src);

  if (evict) {
    transRunSeq++;
    // Evict TinyASR if source pack changed (keep if same pack e.g. ml <-> ta or en <-> ru)
    if (asrWorker && asrActivePack !== srcL.asrPack) {
      releaseAsrWorker('Cleared (pack changed)');
    } else if (asrWorker && asrLoadedPack === srcL.asrPack && asrLoadedLang !== srcL.asrLang) {
      asrLoadedLang = srcL.asrLang;
    }

    // Evict Translator if selected model route changed
    const desiredFirstId = route.steps[0] ? route.steps[0].modelId : null;
    if (translatorWorker && transActiveModelId !== desiredFirstId) {
      releaseTranslatorWorker('Cleared (model changed)');
    }

    // Evict Offline Malayalam TTS if target is no longer Malayalam
    if (tgt !== 'ml' && ttsWorker) {
      releaseTtsWorker();
    }
  }

  updateBrowserVoiceHint();
  updateButtons();
  updateRamStatus();

  if (autoLoad) {
    loadActivePairModels();
  }
}

srcLangSelect.addEventListener('change', () => syncLanguageUI({ evict: true, autoLoad: true }));
tgtLangSelect.addEventListener('change', () => syncLanguageUI({ evict: true, autoLoad: true }));
swapLangBtn.addEventListener('click', () => {
  const prevSrc = srcLangSelect.value;
  srcLangSelect.value = tgtLangSelect.value;
  tgtLangSelect.value = prevSrc;
  lastOutput = '';
  pivotNote.hidden = true;
  audioMeta.hidden = true;
  speakBtn.disabled = true;
  copyBtn.disabled = true;
  syncLanguageUI({ evict: true, autoLoad: true });
});

engineModeSelect.addEventListener('change', () => {
  if (engineModeSelect.value === 'nllb' && isMobileOrLowMem) {
    const ok = window.confirm(
      'NLLB-200 (~912 MB) uses heavy RAM and can crash mobile Chrome tabs ("Aw, Snap!"). Use NLLB-200 anyway?'
    );
    if (!ok) {
      engineModeSelect.value = 'light';
      return;
    }
  }
  syncLanguageUI({ evict: true, autoLoad: true });
});

ttsModeSelect.addEventListener('change', () => {
  if (ttsModeSelect.value === 'browser') {
    releaseTtsWorker();
    updateBrowserVoiceHint();
  } else {
    if (tgtLangSelect.value !== 'ml') {
      ttsModeSelect.value = 'browser';
      updateBrowserVoiceHint();
      return;
    }
    if (lowRamCheckbox.checked && translatorWorker) {
      releaseTranslatorWorker('Cleared (for TTS)');
    }
    ttsSizeLabel.textContent = 'MMS-TTS-MAL · ~114 MB';
    setEngineState(ttsStatus, offlineTtsLoaded ? 'Ready (Offline ONNX)' : 'Cleared (loads on demand)', offlineTtsLoaded ? 'ready' : '');
    setTtsNote('Offline Malayalam AI Voice loads on demand (~114 MB, cached on disk).', '');
  }
  updateRamStatus();
});

function updateButtons() {
  const srcL = LANGUAGES[srcLangSelect.value];
  const route = getTranslationRoute(srcLangSelect.value, tgtLangSelect.value, engineModeSelect.value);
  const desiredFirstId = route.steps[0] ? route.steps[0].modelId : null;
  const asrReadyForSrc = Boolean(asrWorker && asrLoadedPack === srcL.asrPack && !asrLoading);
  const transReadyForRoute = !desiredFirstId || Boolean(translatorWorker && transLoadedModelId === desiredFirstId && !transLoading);
  micBtn.disabled = !asrReadyForSrc;
  if (asrLoading || transLoading || offlineTtsLoading) {
    initBtn.textContent = 'Loading…';
    initBtn.disabled = true;
  } else if (asrReadyForSrc && transReadyForRoute && (ttsModeSelect.value !== 'offline' || tgtLangSelect.value !== 'ml' || offlineTtsLoaded)) {
    initBtn.textContent = 'Models Ready';
    initBtn.disabled = true;
  } else {
    initBtn.textContent = lowRamCheckbox.checked ? 'Load Mic (ASR)' : 'Load Models';
    initBtn.disabled = false;
  }
}

// Worker factories
function spawnAsrWorker() {
  if (asrWorker) releaseAsrWorker();
  const w = new Worker('./asr-worker.js');
  asrWorker = w;
  w.onmessage = (e) => {
    if (asrWorker !== w) return;
    const { type, message, percent, loaded, total, cached, packFile, lang, threads, variant, hasPunctuation, text, segment, isFinal, error } = e.data;
    if (type === 'status') {
      setEngineState(asrStatus, message);
    } else if (type === 'progress') {
      asrProgress.value = percent;
      const label = cached ? 'Cached' : `${percent}%`;
      const size = total ? ` (${formatMb(loaded || 0)} / ${formatMb(total)})` : '';
      setEngineState(asrStatus, `${label}${size}`);
    } else if (type === 'ready') {
      asrLoadedPack = packFile;
      asrLoadedLang = lang;
      asrLoading = false;
      asrProgress.value = 100;
      const modeTag = threads > 1 ? `${threads}t` : '1t';
      const simdTag = variant && variant.includes('relaxed') ? 'rSIMD' : 'SIMD';
      const puncTag = hasPunctuation ? '+punct' : '';
      setEngineState(asrStatus, `Ready (${lang} ${modeTag} ${simdTag}${puncTag})`, 'ready');
      updateButtons();
      updateRamStatus();
    } else if (type === 'transcript') {
      if (text) sourceText.value = text;
      if (isFinal) {
        const toTranslate = (segment || text || '').trim();
        if (toTranslate) {
          if (lowRamCheckbox.checked && !isRecording) {
            releaseAsrWorker('Cleared (for Translator)');
          }
          runTranslation(toTranslate);
        }
      }
    } else if (type === 'error') {
      asrLoading = false;
      setEngineState(asrStatus, `Error: ${error}`, 'error');
      updateButtons();
      updateRamStatus();
    }
  };
  w.onerror = (err) => {
    if (asrWorker !== w) return;
    asrLoading = false;
    setEngineState(asrStatus, `Worker error: ${err.message}`, 'error');
    updateButtons();
    updateRamStatus();
  };
  return w;
}

function ensureAsrReady(srcKey) {
  const lang = LANGUAGES[srcKey];
  if (asrWorker && (asrLoadedPack === lang.asrPack || asrActivePack === lang.asrPack)) {
    asrLoadedLang = lang.asrLang;
    return;
  }
  // In strict 1-model mode, free translator & TTS before loading ASR
  if (lowRamCheckbox.checked) {
    releaseTranslatorWorker('Cleared (for ASR)');
    releaseTtsWorker();
  }
  const w = spawnAsrWorker();
  asrActivePack = lang.asrPack;
  asrLoading = true;
  asrProgress.value = 0;
  setEngineState(asrStatus, 'Initializing…');
  updateButtons();
  updateRamStatus();
  w.postMessage({
    type: 'init',
    packFile: lang.asrPack,
    packBytesEst: lang.asrBytes,
    lang: lang.asrLang,
  });
}

function ensureTranslatorWorker(spec) {
  if (translatorWorker && (transLoadedModelId === spec.modelId || transActiveModelId === spec.modelId)) {
    return translatorWorker;
  }
  // Terminate previous translator worker so its WASM linear memory is freed.
  // Never clear TinyASR unless the user explicitly enabled Strict 1-Model RAM.
  releaseTranslatorWorker('Switching model…');
  if (lowRamCheckbox.checked) {
    releaseAsrWorker('Cleared (for Translator)');
    releaseTtsWorker();
  }
  const w = new Worker('./translator-worker.js', { type: 'module' });
  translatorWorker = w;
  transActiveModelId = spec.modelId;
  transLoadedModelId = null;
  transLoadedLabel = spec.label;
  updateRamStatus();
  return w;
}

function runSingleTranslationStep(spec, text, runId) {
  return new Promise((resolve, reject) => {
    const w = ensureTranslatorWorker(spec);
    transLoading = true;
    const reqId = `${runId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setEngineState(transStatus, `Loading ${spec.label}…`);
    updateButtons();
    updateRamStatus();

    const cleanup = () => {
      if (translatorWorker === w) {
        w.onmessage = null;
        w.onerror = null;
      }
    };

    w.onmessage = (e) => {
      if (runId !== transRunSeq || translatorWorker !== w) {
        cleanup();
        reject(new Error('CANCELLED'));
        return;
      }
      const { type, message, percent, loaded, total, device, modelId, label, output, latencyMs, error } = e.data;
      if (type === 'status') {
        setEngineState(transStatus, message);
      } else if (type === 'progress') {
        transProgress.value = percent;
        const size = total > 1000 ? ` (${formatMb(loaded || 0)} / ${formatMb(total)})` : '';
        setEngineState(transStatus, `${percent}%${size}`);
      } else if (type === 'ready') {
        transLoadedModelId = modelId;
        transLoadedLabel = label;
        transLoading = false;
        transProgress.value = 100;
        const devLabel = device === 'webgpu' ? 'WebGPU' : 'WASM';
        setEngineState(transStatus, `Ready (${devLabel})`, 'ready');
        updateButtons();
        updateRamStatus();
      } else if (type === 'translated') {
        transLoadedModelId = modelId;
        transLoadedLabel = label;
        transLoading = false;
        transProgress.value = 100;
        setEngineState(transStatus, `Ready (${(device || 'wasm').toUpperCase()})`, 'ready');
        updateButtons();
        updateRamStatus();
        cleanup();
        resolve({ output: output || '', latencyMs: latencyMs || 0, label: label || spec.label });
      } else if (type === 'error') {
        transLoading = false;
        setEngineState(transStatus, `Error: ${error}`, 'error');
        updateButtons();
        updateRamStatus();
        cleanup();
        reject(new Error(error));
      }
    };

    w.onerror = (err) => {
      transLoading = false;
      cleanup();
      reject(new Error(err.message || 'Translator worker crashed'));
    };

    w.postMessage({ type: 'translate', spec, text, requestId: reqId });
  });
}

async function runTranslation(rawText) {
  const txt = (rawText || '').trim();
  if (!txt) return;
  const src = srcLangSelect.value;
  const tgt = tgtLangSelect.value;
  const route = getTranslationRoute(src, tgt, engineModeSelect.value);
  const runId = ++transRunSeq;

  pivotNote.hidden = true;
  audioMeta.hidden = true;

  if (route.same) {
    lastOutput = txt;
    lastOutputLang = tgt;
    targetText.textContent = txt;
    targetText.classList.remove('placeholder');
    speakBtn.disabled = false;
    copyBtn.disabled = false;
    addHistoryItem(src, tgt, txt, txt);
    if (autoSpeakCheckbox.checked) speakText(txt, tgt);
    return;
  }

  targetText.textContent = `Translating ${LANGUAGES[src].name} → ${LANGUAGES[tgt].name}…`;
  targetText.classList.add('placeholder');

  try {
    let current = txt;
    let totalMs = 0;
    let pivotEn = '';

    for (let i = 0; i < route.steps.length; i++) {
      const step = route.steps[i];
      if (route.pivot && i > 0) {
        pivotEn = current;
        pivotNote.hidden = false;
        pivotNote.textContent = `via EN: ${pivotEn}`;
        // Guarantee Step 1's WASM RAM is 100% cleared before Step 2 starts!
        // TinyASR remains loaded and ready in RAM.
        releaseTranslatorWorker('Cleared Step 1');
      }
      if (route.pivot) {
        setEngineState(transStatus, `Step ${i + 1}/2: ${step.label}`);
      }
      const res = await runSingleTranslationStep(step, current, runId);
      current = res.output;
      totalMs += res.latencyMs;
    }

    if (runId !== transRunSeq) return;
    lastOutput = current;
    lastOutputLang = tgt;
    if (lastOutput) {
      targetText.textContent = lastOutput;
      targetText.classList.remove('placeholder');
      speakBtn.disabled = false;
      copyBtn.disabled = false;
      audioMeta.hidden = false;
      audioMeta.textContent = route.pivot ? `Pivot • ${totalMs}ms` : `${totalMs}ms`;
      addHistoryItem(src, tgt, txt, lastOutput);
      if (autoSpeakCheckbox.checked) {
        speakText(lastOutput, tgt);
      }
    } else {
      targetText.textContent = 'No translation returned.';
      targetText.classList.add('placeholder');
    }
  } catch (err) {
    if (err && err.message === 'CANCELLED') return;
    targetText.textContent = `Translation error: ${err.message}`;
    targetText.classList.add('placeholder');
  }
}

function loadActivePairModels() {
  const src = srcLangSelect.value;
  const tgt = tgtLangSelect.value;
  ensureAsrReady(src);

  if (!lowRamCheckbox.checked) {
    const route = getTranslationRoute(src, tgt, engineModeSelect.value);
    const spec = route.steps[0];
    if (spec && transActiveModelId !== spec.modelId && !transLoading) {
      const w = ensureTranslatorWorker(spec);
      transLoading = true;
      w.onmessage = (e) => {
        if (translatorWorker !== w) return;
        const { type, message, percent, loaded, total, device, modelId, label, error } = e.data;
        if (type === 'status') setEngineState(transStatus, message);
        else if (type === 'progress') {
          transProgress.value = percent;
          const size = total > 1000 ? ` (${formatMb(loaded || 0)} / ${formatMb(total)})` : '';
          setEngineState(transStatus, `${percent}%${size}`);
        } else if (type === 'ready') {
          transLoadedModelId = modelId;
          transLoadedLabel = label;
          transLoading = false;
          transProgress.value = 100;
          setEngineState(transStatus, `Ready (${device === 'webgpu' ? 'WebGPU' : 'WASM'})`, 'ready');
          updateButtons();
          updateRamStatus();
        } else if (type === 'error') {
          transLoading = false;
          setEngineState(transStatus, `Error: ${error}`, 'error');
          updateButtons();
          updateRamStatus();
        }
      };
      w.postMessage({ type: 'init', spec });
    }
    if (ttsModeSelect.value === 'offline' && tgt === 'ml' && !offlineTtsLoaded && !offlineTtsLoading) {
      spawnAndInitTts();
    }
  }
  updateButtons();
  updateRamStatus();
}

// Load button
initBtn.addEventListener('click', () => {
  unlockPlaybackAudio();
  loadActivePairModels();
});

// Audio unlock + Mic capture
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

function cleanupAudioGraphSync() {
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
    mediaStream = null;
  }
  if (workletNode) {
    try { workletNode.disconnect(); } catch (_) {}
    workletNode = null;
  }
  if (audioCtx) {
    audioCtx.close().catch(() => {});
    audioCtx = null;
  }
  levelBar.style.width = '0%';
}

async function startMic() {
  const srcL = LANGUAGES[srcLangSelect.value];
  if (!asrWorker || asrLoadedPack !== srcL.asrPack) return;
  unlockPlaybackAudio();
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone requires HTTPS and a modern browser.');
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

    asrWorker.postMessage({ type: 'start', lang: srcL.asrLang });

    workletNode.port.onmessage = (ev) => {
      const msg = ev.data;
      if (msg && msg.type === 'audio' && msg.chunk && asrWorker) {
        const pct = Math.min(100, Math.round((msg.peak || 0) * 240));
        levelBar.style.width = `${pct}%`;
        asrWorker.postMessage({ type: 'audio-chunk', chunk: msg.chunk }, [msg.chunk.buffer]);
      } else if (msg && msg.type === 'flushed' && asrWorker) {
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
    cleanupAudioGraphSync();
  }
}

async function stopMic() {
  isRecording = false;
  micBtnLabel.textContent = 'Start Microphone';
  micBtn.classList.remove('recording');
  asrLiveIndicator.hidden = true;

  if (workletNode && asrWorker) {
    const node = workletNode;
    const flushed = new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (asrWorker) asrWorker.postMessage({ type: 'stop' });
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
  } else if (asrWorker) {
    asrWorker.postMessage({ type: 'stop' });
  }
  cleanupAudioGraphSync();
}

micBtn.addEventListener('click', () => {
  if (isRecording) stopMic();
  else startMic();
});

// Manual translate & clear
manualTranslateBtn.addEventListener('click', () => {
  unlockPlaybackAudio();
  runTranslation(sourceText.value);
});
sourceText.addEventListener('keydown', (ev) => {
  if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
    ev.preventDefault();
    unlockPlaybackAudio();
    runTranslation(sourceText.value);
  }
});
clearInputBtn.addEventListener('click', () => {
  sourceText.value = '';
  sourceText.focus();
});

// History
function formatTime(ts) {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch (_) {
    return '';
  }
}

function addHistoryItem(src, tgt, input, output) {
  if (!input || !output) return;
  if (history.length > 0 && history[0].src === src && history[0].tgt === tgt && history[0].input === input && history[0].output === output) {
    return;
  }
  history.unshift({ src, tgt, input, output, ts: Date.now() });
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
    enDiv.textContent = `[${(item.src || 'en').toUpperCase()}→${(item.tgt || 'ml').toUpperCase()}] ${item.input}`;

    const mlDiv = document.createElement('div');
    mlDiv.className = 'history-ml';
    mlDiv.lang = item.tgt || 'ml';
    mlDiv.textContent = item.output;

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
      unlockPlaybackAudio();
      lastOutput = item.output;
      lastOutputLang = item.tgt || 'ml';
      targetText.textContent = item.output;
      targetText.lang = lastOutputLang;
      targetText.classList.remove('placeholder');
      speakBtn.disabled = false;
      copyBtn.disabled = false;
      speakText(item.output, lastOutputLang);
    });

    const cpBtn = document.createElement('button');
    cpBtn.type = 'button';
    cpBtn.className = 'btn btn-ghost btn-sm';
    cpBtn.textContent = 'Copy';
    cpBtn.addEventListener('click', () => copyToClipboard(item.output, cpBtn));

    meta.append(timeEl, playBtn, cpBtn);
    li.append(copyWrap, meta);
    historyList.appendChild(li);
  }
}

clearHistoryBtn.addEventListener('click', () => {
  history = [];
  saveHistory();
  renderHistory();
});

async function copyToClipboard(text, btn) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    const orig = btn.textContent;
    btn.textContent = 'Copied';
    setTimeout(() => { btn.textContent = orig; }, 1400);
    setTtsNote('Copied translation to clipboard.', 'ok');
  } catch (_) {
    setTtsNote('Clipboard permission denied; copy manually.', 'warn');
  }
}

// TTS Worker (spawned strictly on demand for Malayalam offline TTS)
function spawnAndInitTts() {
  if (lowRamCheckbox.checked) {
    releaseAsrWorker('Cleared (for TTS)');
    releaseTranslatorWorker('Cleared (for TTS)');
  }
  if (ttsWorker) return ttsWorker;
  const w = new Worker('./tts-worker.js', { type: 'module' });
  ttsWorker = w;
  offlineTtsLoading = true;
  ttsProgress.value = 0;
  setEngineState(ttsStatus, 'Initializing…');
  updateRamStatus();

  w.onmessage = (e) => {
    if (ttsWorker !== w) return;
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
      if (ttsModeSelect.value === 'offline') setEngineState(ttsStatus, 'Ready (Offline ONNX)', 'ready');
      updateButtons();
      updateRamStatus();
    } else if (type === 'audio' && audio) {
      if (requestId === speakReqSeq) {
        playFloat32Audio(audio, samplingRate);
        audioMeta.hidden = false;
        audioMeta.textContent = `${durationSec}s • ${synthesisMs}ms`;
        setTtsNote(`Played offline via MMS-TTS-MAL (${samplingRate} Hz).`, 'ok');
      }
    } else if (type === 'error') {
      offlineTtsLoading = false;
      setEngineState(ttsStatus, 'Error', 'error');
      setTtsNote(`TTS error: ${error}`, 'warn');
      updateButtons();
      updateRamStatus();
    }
  };
  w.onerror = (err) => {
    if (ttsWorker !== w) return;
    offlineTtsLoading = false;
    setTtsNote(`TTS worker error: ${err.message}`, 'warn');
    updateRamStatus();
  };
  w.postMessage({ type: 'init' });
  return w;
}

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
  unlockPlaybackAudio();
  if (!playbackCtx) return;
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

function speakText(text, langKey) {
  if (!text) return;
  const reqId = ++speakReqSeq;
  const lang = LANGUAGES[langKey] || LANGUAGES.ml;

  if (ttsModeSelect.value === 'offline' && langKey === 'ml') {
    stopAllPlayback();
    const w = ttsWorker || spawnAndInitTts();
    setTtsNote(
      offlineTtsLoaded ? 'Synthesizing Malayalam offline…' : 'Loading MMS-TTS-MAL (~114 MB, cached on disk)…',
      ''
    );
    w.postMessage({ type: 'speak', text, requestId: reqId });
    return;
  }

  if (!('speechSynthesis' in window)) {
    setTtsNote('Browser TTS unavailable on this device.', 'warn');
    return;
  }
  stopAllPlayback();
  const voice = findVoiceForLang(langKey);
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang.ttsTag;
  utterance.rate = 0.95;
  if (voice) {
    utterance.voice = voice;
    setTtsNote(`Speaking via ${voice.name} (${voice.lang}).`, 'ok');
  } else {
    setTtsNote(
      langKey === 'ml' && /Android/i.test(navigator.userAgent || '')
        ? 'Requested Android Speech Services (ml-IN). Switch to Offline MMS-TTS if silent.'
        : `Requested system voice (${lang.ttsTag}).`,
      ''
    );
  }
  window.speechSynthesis.speak(utterance);
}

speakBtn.addEventListener('click', () => {
  unlockPlaybackAudio();
  if (lastOutput) speakText(lastOutput, lastOutputLang);
});

copyBtn.addEventListener('click', () => copyToClipboard(lastOutput, copyBtn));

// Boot
syncLanguageUI({ evict: false });
renderHistory();
