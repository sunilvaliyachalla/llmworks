/* Write a letter: a ladybird waits at the start, arrows show the way, and the child pulls it along the road. ?s=ml|en|num */
(() => {
  const $ = id => document.getElementById(id), set = { ml: 'ml', en: 'en', num: 'num' }[new URLSearchParams(location.search).get('s')] || 'ml', S = STROKES[set];
  const HUES = ['#e5484d', '#1c7ed6', '#2b8a3e', '#9c36b5', '#d9480f', '#0b7285', '#c2255c', '#5f3dc4'];
  const NEN = 'Zero One Two Three Four Five Six Seven Eight Nine Ten'.split(' '), NML = 'പൂജ്യം ഒന്ന് രണ്ട് മൂന്ന് നാല് അഞ്ച് ആറ് ഏഴ് എട്ട് ഒമ്പത് പത്ത്'.split(' ');
  const P = Object.fromEntries(PICS.list.map(p => [p.id, p]));
  const keys = Object.keys(S).sort((a, b) => set === 'num' ? a - b : 0); if (set === 'num') keys.push(keys.shift()); // 1 to 10, then 0
  const info = k => set === 'en' ? { say: [{ t: k, l: 'en' }, { gap: 1 }, { t: P[k].word, l: 'en' }], word: P[k].word, pic: k } : set === 'num' ? { say: [{ t: NEN[k], l: 'en' }, { t: NML[k], l: 'ml' }], word: NML[k], n: +k } : (p => ({ say: p ? [{ t: k, l: 'ml' }, { gap: 1 }, { t: p.ml, l: 'ml' }] : [{ t: k, l: 'ml' }], word: p ? p.ml : '', pic: p && p.id }))(PICS.ml && PICS.ml(k));
  $('home').href = './#' + { ml: 'malayalam', en: 'english', num: 'maths' }[set];

  let ac; const tone = (f, at, d, v) => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d); } catch (_) {} };
  const done = new Set(); let at = 0, key, w, h, lines, k = 1, ox = 0, oy = 0, si = 0, pos = 0, demo = 0, pid = null, spoke = false, won = false, walking = false, timer = 0, road = 40;
  const svg = $('svg'), hue = () => HUES[at % HUES.length];
  const X = p => ox + p[0] * k, Y = p => oy + p[1] * k, path = (l, a, b) => l.slice(a, b).map((p, i) => (i ? 'L' : 'M') + X(p).toFixed(1) + ' ' + Y(p).toFixed(1)).join('');
  const BUG = '<circle class="ring" r="30" fill="none" stroke="#2b8a3e" stroke-width="6"/><g class="body"><ellipse cx="17" cy="0" rx="10" ry="11" fill="#2c3e50"/><path d="M23 -7 Q32 -14 34 -20 M23 7 Q32 14 34 20" stroke="#2c3e50" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse rx="21" ry="20" fill="#ff3b3b" stroke="#2c3e50" stroke-width="3"/><path d="M-21 0 H16" stroke="#2c3e50" stroke-width="3"/><circle cx="-6" cy="-10" r="4.500" fill="#2c3e50"/><circle cx="-6" cy="10" r="4.500" fill="#2c3e50"/><circle cx="7" cy="-9" r="3.500" fill="#2c3e50"/><circle cx="7" cy="9" r="3.500" fill="#2c3e50"/><circle cx="21" cy="-4" r="2.500" fill="#fff"/><circle cx="21" cy="4" r="2.500" fill="#fff"/></g>';

  function load(i, quiet) {
    at = (i + keys.length) % keys.length; key = keys[at]; [w, h] = S[key]; lines = S[key][2].map(f => { const a = []; for (let j = 0; j < f.length; j += 2) a.push([f[j], f[j + 1]]); return a; });
    const t = info(key); $('say').innerHTML = `<b>${key}</b><span>🔊 ${t.word}</span>`; $('pick').hidden = true; restart(); spoke = false;
    if (!quiet) { spoke = true; LSVoice.say(t.say); } else LSVoice.say(t.say).then(ok => { if (ok) spoke = true; });
    show();
  }
  function restart() { stop(); won = false; si = pos = 0; $('win').hidden = true; $('win').innerHTML = ''; $('next').classList.remove('go'); size(); }
  function size() {
    const r = $('board').getBoundingClientRect(), bw = Math.max(200, r.width - 12), bh = Math.max(160, r.height - 12), m = 34; svg.setAttribute('viewBox', `0 0 ${bw} ${bh}`);
    k = Math.min((bw - 2 * m) / Math.max(w, 60), (bh - 2 * m) / h, 1.5); ox = (bw - w * k) / 2; oy = (bh - h * k) / 2; road = Math.max(22, Math.min(46, k * (set === 'ml' ? 52 : 42))); draw();
  }
  /* road, colour already laid, arrows still to come, then the ladybird */
  function draw() {
    const all = lines.map(l => path(l, 0)).join(''), st = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
    let ar = ''; const cur = lines[si], seen = [];
    if (cur && !won) { const gap = Math.max(4, Math.round(64 / (14 * k))); for (let i = Math.floor(pos) + gap; i < cur.length - 1; i += gap) { const a = cur[i - 1], b = cur[i + 1], g = Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.3, x = X(cur[i]), y = Y(cur[i]); if (seen.some(q => Math.hypot(q[0] - x, q[1] - y) < 22)) continue; /* on the way back only the first arrow shows */ seen.push([x, y]); ar += `<path d="M-7 -8 L6 0 L-7 8" transform="translate(${X(cur[i]).toFixed(1)} ${Y(cur[i]).toFixed(1)}) rotate(${g.toFixed(0)})"/>`; } }
    svg.innerHTML = `<path d="${all}" ${st} stroke="#74c0fc" stroke-width="${road + 8}"/><path d="${all}" ${st} stroke="#e7f5ff" stroke-width="${road}"/>` +
      `<path id="paint" d="" ${st} stroke="${hue()}" stroke-width="${road - 4}"/><g fill="none" stroke="#1c7ed6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${ar}</g>` +
      (cur && !won && lines.length > 1 ? lines.map((l, i) => i > si ? `<g><circle cx="${X(l[0])}" cy="${Y(l[0])}" r="13" fill="#fff" stroke="#2b8a3e" stroke-width="4"/><text x="${X(l[0])}" y="${Y(l[0]) + 6}" font-size="17" font-weight="800" text-anchor="middle" fill="#2b8a3e">${i + 1}</text></g>` : '').join('') : '') +
      (won ? '' : `<g class="bug" id="bug">${BUG}</g>`);
    move();
  }
  function move() {
    const cur = lines[Math.min(si, lines.length - 1)], n = Math.floor(pos); $('paint').setAttribute('d', won ? lines.map(l => path(l, 0)).join('') : lines.slice(0, si).map(l => path(l, 0)).join('') + (n > 0 ? path(cur, 0, n + 1) : ''));
    const b = $('bug'); if (!b) return; const p = cur[Math.min(n, cur.length - 1)], q = cur[Math.min(n + 2, cur.length - 1)], o = n + 2 < cur.length ? p : cur[cur.length - 3] || p, z = n + 2 < cur.length ? q : p;
    b.setAttribute('transform', `translate(${X(p).toFixed(1)} ${Y(p).toFixed(1)})`); b.querySelector('.body').setAttribute('transform', `rotate(${(Math.atan2(z[1] - o[1], z[0] - o[0]) * 57.3).toFixed(0)})`);
  }
  /* the ladybird walks the whole letter once by itself */
  function show() {
    stop(); if (won) restart(); si = 0; pos = 0; draw(); const total = lines.reduce((a, l) => a + l.length, 0), ms = Math.max(2200, Math.min(6500, total * 14 * k * 3.4)); let t0 = null, last = -1; const me = ++demo; walking = true;
    const step = t => {
      if (me !== demo) return; if (t0 === null) t0 = t + 500; let n = Math.max(0, (t - t0) / ms) * total, i = 0; while (i < lines.length && n >= lines[i].length) { n -= lines[i].length; i++; }
      if (i >= lines.length) { si = lines.length - 1; pos = lines[si].length - 1; move(); timer = setTimeout(() => { if (me === demo) { stop(); si = pos = 0; draw(); } }, 500); return; }
      if (i !== si) { si = i; pos = 0; draw(); } if (Math.floor(n) !== last) { pos = last = Math.floor(n); move(); } requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function stop() { demo++; walking = false; clearTimeout(timer); pid = null; }
  const where = e => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const near = (p, i) => { const q = lines[si][i]; return Math.hypot(X(q) - p[0], Y(q) - p[1]); };
  /* moves on to the furthest point close to the finger, a short way ahead, so nothing can be skipped */
  function follow(p) {
    const l = lines[si], n = Math.floor(pos), far = Math.min(l.length - 1, n + Math.max(4, Math.ceil(80 / (14 * k)))), tol = Math.max(30, road * .8); let best = -1, d = tol;
    for (let i = n; i <= far; i++) { const q = near(p, i) + (i - n) * .2; if (q < d) { d = q; best = i; } /* at a turn the earlier point wins */ }
    if (best > n) { pos = best; move(); }
    if (pos >= l.length - 1 - 24 / (14 * k)) { pos = l.length - 1; finish(); }
  }
  function finish() {
    si++; pos = 0; tone(660, 0, .16, .18); tone(880, .09, .2, .18);
    if (si < lines.length) { draw(); $('bug').classList.remove('on'); return; }
    won = true; pid = null; done.add(key); draw(); const t = info(key); [523, 659, 784, 1047].forEach((f, i) => tone(f, .1 + i * .12, .35, .18)); LSVoice.say(t.say); $('next').classList.add('go');
    const me = demo; timer = setTimeout(() => { if (me !== demo) return; const near5 = id => PICS.svg(id, null, true).replace('0 0 420 290', '75 0 300 290');
      $('win').innerHTML = `<div class="pic ${t.n ? 'many' : ''}">${t.pic ? PICS.svg(t.pic, null, true, 'one') : t.n ? near5('A').repeat(t.n) : '🌟'}<div>${key}${t.word ? ' ' + t.word : ''}</div></div>`; $('win').hidden = false; }, 450);
    for (let i = 0; i < 12; i++) { const s = document.createElement('span'); s.className = 'fall'; s.textContent = ['⭐', '🎈', '🌸', '💛', '🦋'][i % 5]; s.style.left = Math.random() * 92 + '%'; s.style.animationDelay = Math.random() * .8 + 's'; document.body.append(s); setTimeout(() => s.remove(), 3900); }
  }
  const board = $('board');
  board.addEventListener('pointerdown', e => {
    if (won || pid !== null || e.button > 0) return; if (walking) { stop(); si = pos = 0; draw(); }
    const p = where(e); if (!spoke) { spoke = true; LSVoice.say(info(key).say); }
    if (near(p, Math.floor(pos)) > Math.max(58, road * 1.5)) { tone(300, 0, .1, .06); const b = $('bug'); b.classList.remove('on'); return; }
    pid = e.pointerId; try { board.setPointerCapture(pid); } catch (_) {} $('bug').classList.add('on'); follow(p);
  });
  board.addEventListener('pointermove', e => { if (e.pointerId === pid && !won) (e.getCoalescedEvents ? [...e.getCoalescedEvents(), e] : [e]).forEach(q => { if (!won && pid !== null) follow(where(q)); }); });
  const up = e => { if (e.pointerId === pid) { pid = null; const b = $('bug'); if (b) b.classList.remove('on'); } }; board.addEventListener('pointerup', up); board.addEventListener('pointercancel', up);
  document.addEventListener('touchmove', e => { if ($('pick').hidden && e.cancelable) e.preventDefault(); }, { passive: false });
  $('see').addEventListener('click', show); $('again').addEventListener('click', restart); $('next').addEventListener('click', () => load(at + 1)); $('say').addEventListener('click', () => { spoke = true; LSVoice.say(info(key).say); });
  $('all').addEventListener('click', () => { stop(); const g = $('grid'); g.innerHTML = ''; keys.forEach((c, i) => { const b = document.createElement('button'); b.textContent = c; b.style.background = HUES[i % HUES.length]; if (done.has(c)) b.className = 'done'; b.addEventListener('click', () => load(i)); g.append(b); }); $('pick').hidden = false; });
  addEventListener('resize', () => { stop(); size(); });
  window.__write = { lines: () => lines, state: () => ({ si, pos, won, key, walking }), at: (s, i) => [X(lines[s][i]), Y(lines[s][i])], keys, load };
  load(0, true);
})();
