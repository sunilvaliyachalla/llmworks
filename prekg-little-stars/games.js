/* Little Stars games: one page, ?g=name. Five short rounds, no losing: a wrong tap says its own name and the child tries again. */
(() => {
  const $ = id => document.getElementById(id), rnd = n => Math.floor(Math.random() * n), one = a => a[rnd(a.length)];
  const mix = a => { a = a.slice(); for (let i = a.length; i-- > 1;) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const NEN = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'], NML = ['പൂജ്യം', 'ഒന്ന്', 'രണ്ട്', 'മൂന്ന്', 'നാല്', 'അഞ്ച്', 'ആറ്'];
  const COL = [['Red', 'ചുവപ്പ്', '#ef4444'], ['Blue', 'നീല', '#2f80ed'], ['Yellow', 'മഞ്ഞ', '#ffd000'], ['Green', 'പച്ച', '#22a84a']];
  const SHAPE = { circle: ['Circle', 'വട്ടം', '<circle cx="50" cy="50" r="42"/>'], square: ['Square', 'ചതുരം', '<rect x="10" y="10" width="80" height="80" rx="3"/>'], triangle: ['Triangle', 'ത്രികോണം', '<path d="M50 8 L94 90 L6 90 Z"/>'], star: ['Star', 'നക്ഷത്രം', '<path d="M50 5 L63 37 L97 39 L71 61 L80 94 L50 76 L20 94 L29 61 L3 39 L37 37 Z"/>'], heart: ['Heart', 'ഹൃദയം', '<path d="M50 92 C-20 45 14 4 50 30 C86 4 120 45 50 92 Z"/>'] };
  const shape = (k, c) => `<svg viewBox="-4 -4 108 108"><g fill="${c}" stroke="#2c3e50" stroke-width="5" stroke-linejoin="round">${SHAPE[k][2]}</g></svg>`;
  const balloon = c => `<svg viewBox="0 0 100 140"><path d="M50 104 Q40 118 52 126 Q60 132 50 138" fill="none" stroke="#2c3e50" stroke-width="3"/><path d="M43 106 L57 106 L50 96 Z" fill="${c}" stroke="#2c3e50" stroke-width="4" stroke-linejoin="round"/><ellipse cx="50" cy="52" rx="41" ry="48" fill="${c}" stroke="#2c3e50" stroke-width="5"/><path d="M27 34 Q32 20 45 18" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>`;
  const basket = c => `<svg viewBox="0 0 140 110"><path d="M26 48 Q30 6 70 6 Q110 6 114 48" fill="none" stroke="#2c3e50" stroke-width="7"/><path d="M10 46 L130 46 L114 104 L26 104 Z" fill="${c}" stroke="#2c3e50" stroke-width="5" stroke-linejoin="round"/><path d="M18 64 H122 M22 84 H118" stroke="#2c3e50" stroke-width="3"/></svg>`;
  const carrot = '<svg viewBox="0 0 100 140"><path d="M50 42 Q26 26 32 6 Q48 14 50 30 Q50 8 64 4 Q74 22 54 42 Z" fill="#40a02b" stroke="#2c3e50" stroke-width="4" stroke-linejoin="round"/><path d="M22 46 Q50 30 78 46 Q76 96 50 136 Q24 96 22 46 Z" fill="#fb8c2e" stroke="#2c3e50" stroke-width="5" stroke-linejoin="round"/><path d="M28 66 H44 M58 82 H70 M36 98 H48" stroke="#2c3e50" stroke-width="4" stroke-linecap="round"/></svg>';
  const pic = id => PICS.svg(id, null, true), near = id => pic(id).replace('0 0 420 290', '75 0 300 290'), P = Object.fromEntries(PICS.list.map(p => [p.id, p]));
  const POOL = [...'ABCDEFGHIKLMOPRSTUVWZ'];
  const VOW = 'അ അണ്ണാൻ 🐿️,ആ ആന 🐘,ഇ ഇല 🍃,ഈ ഈച്ച 🪰,ഉ ഉറുമ്പ് 🐜,ഊ ഊഞ്ഞാൽ 🛝,എ എലി 🐭,ഏ ഏണി 🪜,ഐ ഐസ്ക്രീം 🍦,ഒ ഒട്ടകം 🐪,ഓ ഓടം ⛵'.split(',').map(s => s.split(' '));
  VOW[5][2] = ''; // no picture of a swing in every phone, so it is used as a letter only
  const NEAR = ['അആ', 'ഇഈ', 'ഉഊ', 'എഏഐ', 'ഒഓ'], NEARE = ['BCDEGPTVZ', 'AHJK', 'FLMNSX', 'IY', 'QUW', 'O', 'R'];
  let ml = true;
  const L = (m, e) => ml ? { t: m, l: 'ml' } : { t: e, l: 'en' }, G = { gap: 1 };
  const nm = id => L(P[id].ml, P[id].word), num = n => L(NML[n], NEN[n]), T = (m, e) => ml ? m : e;
  const others = (pool, not, n) => mix(pool.filter(x => ![].concat(not).includes(x))).slice(0, n);
  /* three answers from groups that do not sound alike */
  const apart = (pool, ans, groups) => { const g = x => groups.findIndex(s => s.includes(x)), out = [ans]; for (const x of mix(pool)) if (out.length < 3 && out.every(o => g(o) !== g(x))) out.push(x); return mix(out); };
  const picks = (ids, ans, cls) => ids.map(id => ({ html: pic(id), ok: id === ans, say: nm(id), cls }));

  /* Each game: name (Malayalam, English), fixed language if any, round(i, used) => { text, ask, show, opts, after } */
  const GAMES = {
    mlfind: { n: ['അക്ഷരം എവിടെ?', 'Find the letter'], only: 'ml', tab: 'malayalam', bag: () => VOW, round: v => ({ text: 'എവിടെ?', ask: [{ t: v[0], l: 'ml' }, G, { t: 'എവിടെ', l: 'ml' }], opts: apart(VOW.map(x => x[0]), v[0], NEAR).map(x => ({ html: `<b>${x}</b>`, ok: x === v[0], say: { t: x, l: 'ml' } })), after: [{ t: v[0], l: 'ml' }, G, { t: v[1], l: 'ml' }] }) },
    mlpic: { n: ['ചിത്രം എവിടെ?', 'Find the picture'], only: 'ml', tab: 'malayalam', bag: () => VOW.filter(v => v[2]), round: v => ({ text: `<em>${v[0]}</em> ${v[1]}`, ask: [{ t: v[0], l: 'ml' }, G, { t: v[1], l: 'ml' }], opts: mix([v, ...others(VOW.filter(x => x[2]), [v], 2)]).map(x => ({ html: `<b>${x[2]}</b>`, cls: 'pic', ok: x === v, say: { t: x[1], l: 'ml' } })), after: [{ t: v[1], l: 'ml' }] }) },
    enfind: { n: ['Find the letter', 'Find the letter'], only: 'en', tab: 'english', bag: () => [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], round: c => ({ text: 'Find the letter', ask: [{ t: 'Find', l: 'en' }, G, { t: c, l: 'en' }], opts: apart([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], c, NEARE).map(x => ({ html: `<b>${x}</b>`, ok: x === c, say: { t: x, l: 'en' } })), after: [{ t: c, l: 'en' }, G, { t: P[c].word, l: 'en' }] }) },
    enpic: { n: ['A for Apple', 'A for Apple'], only: 'en', tab: 'english', bag: () => PICS.list.map(p => p.id), round: c => ({ text: `<em>${c}</em> ${P[c].word}`, ask: [{ t: c, l: 'en' }, G, { t: P[c].word, l: 'en' }], opts: picks(mix([c, ...others(POOL, c, 2)]), c), after: [{ t: P[c].word, l: 'en' }] }) },
    count: { n: ['എത്ര?', 'How many?'], tab: 'maths', bag: () => [1, 2, 3, 4, 5], round: n => { const id = one([...'ABCDKMOR']); return { text: T('എത്ര?', 'How many?'), ask: [L('എത്ര', 'How many')], show: Array(n).fill(`<span class="small near">${near(id)}</span>`).join(''), opts: mix([n, ...others([1, 2, 3, 4, 5], n, 2)]).map(x => ({ html: `<b>${x}</b>`, ok: x === n, say: num(x) })), after: [num(n)] }; } },
    feed: { n: ['കാരറ്റ് കൊടുക്കാം', 'Feed the rabbit'], tab: 'maths', bag: () => [1, 2, 3, 4, 5], sort: true, round: n => ({ text: `<em>${n} 🥕</em>`, ask: [num(n), L('കാരറ്റ്', n > 1 ? 'carrots' : 'carrot')], show: pic('R'), cls: 'six', count: n, opts: Array(6).fill(0).map(() => ({ html: carrot, ok: true })), after: [L('നന്നായി', 'Yum yum')] }) },
    more: { n: ['കൂടുതൽ എവിടെ?', 'Which has more?'], tab: 'maths', bag: () => [[1, 3], [1, 4], [2, 4], [2, 5], [1, 5], [3, 5]], round: q => { const id = one([...'ABMOG']); return { text: T('കൂടുതൽ എവിടെ?', 'Which has more?'), ask: [L('കൂടുതൽ എവിടെ', 'Which has more')], opts: mix(q).map(x => ({ html: near(id).repeat(x), cls: 'plate', ok: x === q[1], say: num(x) })), after: [num(q[1])] }; } },
    size: { n: ['വലുത്, ചെറുത്', 'Big and small'], tab: 'maths', bag: () => [1, 0, 1, 0, 1], keep: true, round: b => { const id = one(POOL); return { text: b ? T('വലുത് ഏത്?', 'Which is big?') : T('ചെറുത് ഏത്?', 'Which is small?'), ask: [b ? L('വലുത് ഏത്', 'Which is big') : L('ചെറുത് ഏത്', 'Which is small')], opts: mix([1, 0]).map(x => ({ html: pic(id), cls: 'one', s: x ? 1.05 : .45, ok: x === b, say: x ? L('വലുത്', 'Big') : L('ചെറുത്', 'Small') })), after: [b ? L('വലുത്', 'Big') : L('ചെറുത്', 'Small')] }; } },
    shapes: { n: ['രൂപങ്ങൾ', 'Shapes'], tab: 'maths', bag: () => Object.keys(SHAPE), round: k => { const c = one(COL)[2]; return { text: `${T(SHAPE[k][1], SHAPE[k][0])} ${T('എവിടെ?', '')}`, ask: ml ? [L(SHAPE[k][1]), L('എവിടെ')] : [{ t: 'Find the ' + SHAPE[k][0], l: 'en' }], opts: mix([k, ...others(Object.keys(SHAPE), k, 2)]).map(x => ({ html: shape(x, c), ok: x === k, say: L(SHAPE[x][1], SHAPE[x][0]) })), after: [L(SHAPE[k][1], SHAPE[k][0])] }; } },
    pattern: { n: ['അടുത്തത് ഏത്?', 'What comes next?'], tab: 'maths', bag: () => [0, 1, 2, 3, 4], round: i => { const [a, b] = mix(COL).slice(0, 2), ks = mix(Object.keys(SHAPE)), k1 = ks[0], k2 = i % 2 ? ks[1] : k1; const A = shape(k1, a[2]), B = shape(k2, b[2]); return { text: T('അടുത്തത് ഏത്?', 'What comes next?'), ask: [L('അടുത്തത് ഏത്', 'What comes next')], show: [A, B, A, B].map(s => `<span class="bead">${s}</span>`).join('') + '<span class="bead">❓</span>', opts: mix([[A, 1, a], [B, 0, b]]).map(([h, ok, c]) => ({ html: h, ok: !!ok, say: L(c[1], c[0]) })), after: [L(a[1], a[0])] }; } },
    shadow: { n: ['നിഴൽ ആരുടെ?', 'Whose shadow?'], tab: 'games', bag: () => POOL, round: id => ({ text: T('നിഴൽ ആരുടെ?', 'Whose shadow?'), ask: [L('നിഴൽ ആരുടെ', 'Whose shadow is this')], show: `<span class="dark">${pic(id)}</span>`, opts: picks(mix([id, ...others(POOL, 'ABLMOST'.includes(id) ? [...'ABLMOST'] : id, 2)]), id), after: [nm(id)] }) }, // round shadows look alike, so only one at a time
    odd: { n: ['വേറെ ഏത്?', 'Which is different?'], tab: 'games', bag: () => POOL, round: id => { const o = one(others(POOL, id, 5)); return { text: T('വേറെ ഏത്?', 'Which is different?'), ask: [L('വേറെ ഏത്', 'Which one is different')], opts: picks(mix([id, o, o, o]), id), after: [nm(id)] }; } },
    missing: { n: ['ആരെ കാണാനില്ല?', 'Who is missing?'], tab: 'games', bag: () => POOL, round: id => { const two = others(POOL, id, 2), seen = mix([id, ...two]); const row = h => seen.map(x => `<span class="small">${h && x === id ? '<svg viewBox="0 0 100 70"><text x="50" y="56" font-size="58" text-anchor="middle">❓</text></svg>' : pic(x)}</span>`).join(''); return { text: T('ആരെ കാണാനില്ല?', 'Who is missing?'), look: { html: row(0), ask: [L('നോക്കാം', 'Look'), ...seen.map(nm)], text: '👀' }, ask: [L('ആരെ കാണാനില്ല', 'Who is missing')], show: row(1), opts: picks(mix([id, ...others(POOL, seen, 2)]), id), after: [nm(id)] }; } },
    sort: { n: ['കൊട്ടയിൽ ഇടാം', 'Colour baskets'], tab: 'games', bag: () => [0, 1, 2, 0, 1, 2, 3], round: (i, r) => { const set = i < 3 && r < 3 ? [0, 1, 2] : mix([i, ...others([0, 1, 2, 3], i, 2)]); return { text: T('ഏത് കൊട്ടയിൽ?', 'Which basket?'), ask: [L(COL[i][1], COL[i][0])], show: shape(one(Object.keys(SHAPE)), COL[i][2]), opts: set.map(x => ({ html: basket(COL[x][2]), ok: x === i, say: L(COL[x][1], COL[x][0]) })), after: [L(COL[i][1], COL[i][0])] }; } },
    pop: { n: ['ബലൂൺ പൊട്ടിക്കാം', 'Pop the balloons'], tab: 'games', bag: () => [0, 1, 2, 0, 1, 2, 3], round: i => { const k = 2 + rnd(3), rest = others([0, 1, 2, 3], i, 3); return { text: `${T(COL[i][1], COL[i][0])} ${balloon(COL[i][2])}`, ask: [L(COL[i][1], COL[i][0]), L('ബലൂൺ', 'balloons')], cls: 'six', count: k, opts: mix(Array(6).fill(0).map((_, j) => j < k ? i : rest[j % 3])).map(x => ({ html: balloon(COL[x][2]), cls: 'bob', ok: x === i, say: L(COL[x][1], COL[x][0]) })), after: [L('നന്നായി', 'Well done')] }; } },
    memory: { n: ['ഒരുപോലെ രണ്ട്', 'Find the pairs'], tab: 'games', bag: () => [2, 2, 3, 3, 3], keep: true, round: n => { const ids = mix(POOL).slice(0, n); return { text: T('ഒരുപോലെ രണ്ട്', 'Find two the same'), ask: [L('ഒരുപോലെ രണ്ട്', 'Find two the same')], cls: 'cards', pairs: n, opts: mix([...ids, ...ids]).map(id => ({ html: pic(id), cls: 'back', id, say: nm(id) })), after: [L('നന്നായി', 'Well done')] }; } },
    puzzle: { n: ['ചിത്രം ചേർക്കാം', 'Picture puzzle'], tab: 'games', bag: () => [...'AEFGHLMOSTVW'], round: id => ({ text: T('ഇത് എവിടെ?', 'Where does it go?'), ask: [L('ഇത് എവിടെ', 'Where does it go')], puzzle: id, after: [nm(id)] }) }
  };
  window.GAMES = GAMES;
  const id = new URLSearchParams(location.search).get('g'), game = GAMES[id] || GAMES.pop, ROUNDS = 5;
  document.querySelectorAll('#home,#home2').forEach(a => a.href = './#' + game.tab);
  try { ml = sessionStorage.gameLang !== 'en'; } catch (_) {}
  if (game.only) { ml = game.only === 'ml'; $('lang').style.visibility = 'hidden'; }

  /* sounds */
  let ac; const tone = (f, at, d, v) => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d); } catch (_) {} };
  const yes = () => { tone(660, 0, .2, .2); tone(880, .11, .3, .2); }, soft = () => tone(230, 0, .16, .1), cheer = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .13, .4, .2));

  let bag = [], r = 0, cur = null, item = null, locked = true, token = 0, misses = 0, left = 0, open = null, slots = [];
  const speak = parts => LSVoice.say(parts);
  /* waits for the voice, but never too long and never too short */
  const said = (parts, min, max) => Promise.race([Promise.all([speak(parts), wait(min)]), wait(max)]);

  function label() { $('name').textContent = T(game.n[0], game.n[1]); $('lang').textContent = ml ? 'അ' : 'A'; $('well').textContent = T('നന്നായി! 🎉', 'Well done! 🎉'); document.title = 'Little Stars: ' + T(game.n[0], game.n[1]); }
  function stars() { $('stars').innerHTML = Array.from({ length: ROUNDS }, (_, i) => `<i class="${i < r ? 'on' : ''}">⭐</i>`).join(''); }
  function start() {
    r = 0; bag = game.keep || game.sort ? game.bag() : mix(game.bag());
    $('start').hidden = $('end').hidden = true; $('play').hidden = false; next();
  }
  function next() { item = bag[r % bag.length]; cur = game.round(item, r); draw(); }
  async function draw() {
    const me = ++token; misses = 0; open = null; left = cur.count || cur.pairs || 1; locked = true; stars();
    const box = $('opts'), show = $('show'); box.className = 'opts ' + (cur.cls || ''); box.innerHTML = ''; show.innerHTML = cur.show || '';
    if (cur.look) {
      $('text').innerHTML = `<em>${cur.look.text}</em>`; show.innerHTML = cur.look.html;
      await said(cur.look.ask, 3200, 9000); if (me !== token) return;
      show.innerHTML = cur.show; delete cur.look;
    }
    $('text').innerHTML = cur.text;
    if (cur.puzzle) return puzzle();
    cur.opts.forEach((o, i) => {
      const b = document.createElement('button'); b.className = 'opt ' + (o.cls || ''); b.innerHTML = o.html; if (o.s) b.style.setProperty('--s', o.s); if (o.cls === 'bob') b.style.animationDelay = -i * .7 + 's';
      b.addEventListener('click', () => tap(o, b)); o.b = b; box.append(b);
    });
    locked = false; speak(cur.ask);
  }
  function wrong(b, say, good) {
    soft(); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); misses++;
    speak([say, G, ...cur.ask].filter(Boolean));
    if (misses >= 2) good.forEach(x => x.classList.add('hint'));
  }
  function tap(o, b) {
    if (locked || b.classList.contains('good') || b.classList.contains('gone')) return;
    if (cur.pairs) return flip(o, b);
    if (!o.ok) return wrong(b, o.say, cur.opts.filter(x => x.ok && !x.b.classList.contains('good')).map(x => x.b));
    b.classList.remove('hint', 'no', 'bob'); b.classList.add('good'); yes(); left--;
    if (cur.count && left) return void speak([num(cur.count - left)]);
    win(cur.count ? [num(cur.count), G, ...cur.after] : cur.after);
  }
  async function flip(o, b) {
    if (!b.classList.contains('back')) return;
    b.classList.remove('back'); tone(520, 0, .12, .12); speak([o.say]);
    if (!open) { open = o; return; }
    const a = open; open = null;
    if (a.id === o.id) { [a.b, b].forEach(x => x.classList.add('good')); yes(); if (!--left) win([o.say, G, ...cur.after]); return; }
    const me = token; locked = true; await wait(1300); if (me !== token) return; [a.b, b].forEach(x => x.classList.add('back')); locked = false;
  }
  function puzzle() {
    const id = cur.puzzle, wide = 'EFHMVW'.includes(id), box = $('opts'), quarter = i => pic(id).replace('viewBox="0 0 420 290"', wide ? `viewBox="${i % 2 * 210} ${(i >> 1) * 145} 210 145"` : `viewBox="${70 + i % 2 * 140} ${(i >> 1) * 145} 140 145"`);
    const bd = document.createElement('div'); bd.className = 'board' + (wide ? '' : ' tall'); box.append(bd); let order = mix([0, 1, 2, 3]);
    slots = [0, 1, 2, 3].map(i => { const s = document.createElement('button'); s.className = 'slot'; s.setAttribute('aria-label', 'place ' + (i + 1)); s.innerHTML = quarter(i); bd.append(s); s.addEventListener('click', () => put(i, s)); return s; });
    const piece = () => { $('show').innerHTML = order.length ? `<span class="piece${wide ? '' : ' tall'}">${quarter(order[0])}</span>` : ''; };
    function put(i, s) {
      if (locked || s.classList.contains('good')) return;
      if (i !== order[0]) return wrong(s, null, [slots[order[0]]]);
      s.classList.remove('hint'); s.classList.add('good'); yes(); misses = 0; order = order.slice(1); piece();
      if (!order.length) win(cur.after);
    }
    piece(); window.__piece = () => order[0]; locked = false; speak(cur.ask);
  }
  async function win(parts) {
    const me = token; locked = true; r++; stars(); await said(parts, 1300, 5000); if (me !== token) return;
    if (r < ROUNDS) return next();
    token++; $('play').hidden = true; $('end').hidden = false; $('sun').innerHTML = pic('S'); cheer(); speak([L('നന്നായി', 'Well done')]);
    for (let i = 0; i < 14; i++) { const s = document.createElement('span'); s.className = 'fall'; s.textContent = one(['⭐', '🎈', '🌸', '💛']); s.style.left = rnd(94) + '%'; s.style.animationDelay = Math.random() * 1.4 + 's'; document.body.append(s); setTimeout(() => s.remove(), 5200); }
  }
  $('go').addEventListener('click', () => { yes(); start(); });
  $('again').addEventListener('click', start);
  $('ask').addEventListener('click', () => { if (!locked && cur) speak(cur.ask); });
  $('lang').addEventListener('click', () => { ml = !ml; try { sessionStorage.gameLang = ml ? 'ml' : 'en'; } catch (_) {} label(); if (!$('play').hidden && !locked) { cur = game.round(item, r); draw(); } });
  label(); stars();
})();
