/* Speaks English and Malayalam. Malayalam: the phone's own voice first, the small sound files in ml/ when it has none. */
(() => {
  const S = 'speechSynthesis' in window ? window.speechSynthesis : null;
  const player = new Audio();
  let run = 0, keep = null;
  const voices = () => { try { return S ? S.getVoices() || [] : []; } catch (_) { return []; } };
  const norm = v => (v.lang || '').toLowerCase().replace('_', '-');
  const pick = l => {
    const v = voices();
    if (l === 'ml') return v.find(x => norm(x).startsWith('ml')) || null;
    return v.find(x => norm(x) === 'en-in') || v.find(x => norm(x) === 'en-gb') ||
           v.find(x => norm(x).startsWith('en')) || null;
  };
  if (S) { voices(); try { S.addEventListener('voiceschanged', voices); } catch (_) {} }

  function clip(text, me) {
    const files = String(text).split(/\s*,\s*/).map(t => (window.ML_CLIPS || {})[t]);
    if (files.some(f => !f)) return Promise.resolve(false);
    return files.reduce((p, f) => p.then(ok => !ok || me !== run ? ok : new Promise(done => {
      let t = setTimeout(() => end(true), 6000);
      const end = r => { clearTimeout(t); player.onended = player.onerror = null; done(r); };
      player.onended = () => end(true);
      player.onerror = () => end(false);
      player.src = 'ml/' + f;
      const q = player.play();
      if (q && q.catch) q.catch(() => end(false));
    })), Promise.resolve(true));
  }
  function voice(text, l, me) {
    return new Promise(done => {
      const v = pick(l);
      if (!S || (l === 'ml' && !v)) return done(false);
      const u = keep = new SpeechSynthesisUtterance(text);
      u.lang = l === 'ml' ? 'ml-IN' : (v ? v.lang.replace('_', '-') : 'en-IN');
      if (v) u.voice = v;
      u.rate = 0.85; u.pitch = 1.08;
      let over = false, started = false;
      const end = r => { if (!over) { over = true; clearTimeout(a); clearTimeout(b); done(r); } };
      const a = setTimeout(() => { if (!started && me === run) { try { S.cancel(); } catch (_) {} end(false); } }, 2600);
      const b = setTimeout(() => end(true), 12000);
      u.onstart = () => { started = true; };
      u.onend = () => end(true);
      u.onerror = () => end(started);
      try { S.speak(u); } catch (_) { end(false); }
    });
  }
  function stop() {
    run++;
    try { player.pause(); } catch (_) {}
    try { if (S && (S.speaking || S.pending)) S.cancel(); } catch (_) {}
  }
  /* parts: [{t:'One', l:'en'}, {gap:1}, {t:'ഒന്ന്', l:'ml'}]. gap is a short pause. Resolves true if everything was heard. */
  async function say(parts) {
    stop();
    const me = run;
    let all = true;
    for (const p of [].concat(parts)) {
      if (me !== run) return null;
      if (p.gap) { await new Promise(r => setTimeout(r, window.LSVoice.gap)); continue; }
      let ok = await voice(p.t, p.l, me);
      if (!ok && me === run && p.l === 'ml') ok = await clip(p.t, me);
      if (!ok) all = false;
    }
    return me === run ? all : null;
  }
  window.LSVoice = { gap: 380, say, stop, hasMl: () => !!pick('ml') };
})();
