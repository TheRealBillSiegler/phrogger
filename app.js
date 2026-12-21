// Screen, sound and controls. The rules live in game.js, the drawing in sprites.js.
{
  const G = Phrogger, S = Sprites, $ = (id) => document.getElementById(id);
  const canvas = $('screen'), c = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const STEP = 1 / 60;
  let g = G.newGame(Date.now() | 0), mode = 'title', T = 48, dpr = 1, ground = null;
  let time = 0, last = 0, bank = 0, shake = 0, bits = [], note = null, hi = 0;
  try { hi = +localStorage.getItem('phrogger.hi') || 0; } catch {}

  // ---- sound ----
  let ac = null, out = null, muted = false;
  try { muted = localStorage.getItem('phrogger.mute') === '1'; } catch {}
  function wake() {
    if (!ac) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      ac = new A();
      out = ac.createGain();
      out.gain.value = muted ? 0 : 0.5;
      out.connect(ac.destination);
      theremin();
      ac.onstatechange = soundLabel;
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  }
  // Browsers may hold sound back until the visitor clicks, taps or presses a key.
  const blocked = () => !muted && ac?.state !== 'running';
  function soundLabel() { $('mute').textContent = muted ? 'Unmute' : blocked() ? 'Turn on sound' : 'Mute'; }
  function tone(type, from, to, len, vol = 0.2, at = 0) {
    if (!ac) return;
    const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + at;
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len);
    v.gain.setValueAtTime(vol, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(v).connect(out);
    o.start(t); o.stop(t + len);
  }
  function hiss(len, freq, vol = 0.3) {
    if (!ac) return;
    const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; v.gain.value = vol;
    s.connect(f).connect(v).connect(out); s.start();
  }
  let lead = null, leadVol = null;
  const TUNE = [220, 330, 311, 247, 262, 208, 220, 165];
  function theremin() { // a slow, sliding B-movie theremin
    lead = ac.createOscillator(); leadVol = ac.createGain();
    const vib = ac.createOscillator(), depth = ac.createGain();
    vib.frequency.value = 5.5; depth.gain.value = 5;
    vib.connect(depth).connect(lead.frequency);
    leadVol.gain.value = 0;
    lead.connect(leadVol).connect(out); lead.start(); vib.start();
  }
  let beat = -1;
  function music() {
    if (!lead) return;
    const on = mode === 'title' || (mode === 'play' && g.state === 'play');
    leadVol.gain.setTargetAtTime(on ? 0.05 : 0, ac.currentTime, 0.3);
    const b = Math.floor(time / 1.1);
    if (b !== beat) { beat = b; lead.frequency.setTargetAtTime(TUNE[b % TUNE.length] * (g.alarm ? 2 : 1), ac.currentTime, 0.18); }
  }
  const SOUND = {
    hop: () => tone('square', 260, 520, 0.07, 0.07),
    bump: () => tone('square', 110, 80, 0.08, 0.1),
    squash: () => { hiss(0.18, 900); tone('sine', 300, 70, 0.18, 0.3); },
    coffee: () => [523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.12, 0.2, i * 0.07)),
    home: () => [392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.18, 0.2, i * 0.09)),
    life: () => [784, 988, 1175].forEach((f, i) => tone('square', f, f, 0.1, 0.08, i * 0.08)),
    clear: () => [392, 494, 587, 784, 988].forEach((f, i) => tone('triangle', f, f, 0.3, 0.22, i * 0.13)),
    scream: () => { tone('sawtooth', 380, 1500, 0.9, 0.16); tone('sawtooth', 401, 1580, 0.9, 0.12); },
    splat: () => { hiss(0.25, 1400, 0.5); tone('square', 160, 40, 0.3, 0.2); },
    splash: () => hiss(0.5, 700, 0.6),
    swallowed: () => { tone('sine', 400, 50, 0.5, 0.4); hiss(0.2, 500); },
    snatched: () => tone('sawtooth', 1400, 160, 1.1, 0.16),
    asleep: () => [330, 262, 208, 156].forEach((f, i) => tone('sine', f, f * 0.94, 0.4, 0.25, i * 0.25)),
    lost: () => { tone('sawtooth', 500, 90, 0.8, 0.15); hiss(0.3, 600); },
    hatch: () => { hiss(0.3, 1200, 0.25); tone('sine', 90, 260, 0.4, 0.25); },
    podhouse: () => tone('sine', 120, 210, 0.5, 0.22),
    evicted: () => [440, 330, 220].forEach((f, i) => tone('square', f, f, 0.14, 0.12, i * 0.13)),
    drop: () => tone('sine', 200, 80, 0.2, 0.2),
  };

  // ---- reacting to the game ----
  const NOTES = {
    podhouse: 'Camera feed: there’s a pod in a cellar!',
    scream: 'You’ve been spotted. Run!',
    lost: 'That family isn’t the family any more',
    evicted: 'The owners found you. That hideout’s gone.',
    splat: 'Flattened', splash: 'Lost to the river', swallowed: 'Swallowed by a pod',
    snatched: 'They got you', asleep: 'You fell asleep',
    clear: 'Five houses, and nobody knows. Yet.',
    life: 'Extra life',
  };
  function burst(x, y, colors, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, v = 1 + Math.random() * 3;
      bits.push({ x: x + 0.5, y: y + 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.6, r: 0.05 + Math.random() * 0.08, k: colors[i % colors.length] });
    }
  }
  const GOO = ['#6fae2e', '#b6dd62', '#3f7320'];
  function react() {
    for (const e of g.events) {
      SOUND[e.type]?.();
      if (NOTES[e.type]) { 
        const n = g.houses.findIndex((h) => h.x === e.x) + 1;
        const text = e.type === 'podhouse' ? `Camera ${n}: there’s a pod in the cellar!` : NOTES[e.type];
        note = { text, t: 2.4 }; $('say').textContent = text;
      }
      if (e.type === 'level') note = { text: 'Night ' + g.level, t: 2 };
      if (['squash', 'hatch', 'lost', 'swallowed'].includes(e.type)) burst(e.x, e.row, GOO);
      if (e.type === 'splash') burst(e.x, e.row, ['#b4e2ce', '#e9fbf2']);
      if (e.type === 'splat') burst(e.x, e.row, ['#ff7a1a', '#ffc267', '#c92a1e']);
      if (e.type === 'home') burst(e.x, 0, ['#ffc267', '#fff1cf']);
      if (['scream', 'splat', 'snatched', 'lost'].includes(e.type) && !calm.matches) shake = 0.35;
      if (e.type === 'over') show('over');
    }
    g.events.length = 0;
    if (g.score > hi) { hi = g.score; try { localStorage.setItem('phrogger.hi', hi); } catch {} }
  }

  // ---- drawing ----
  const at = (x, y, fn) => { c.save(); c.translate(x, y); fn(); c.restore(); };
  function player() {
    const p = g.p, k = p.t, x = p.fx + (p.x - p.fx) * k, y = p.frow + (p.row - p.frow) * k;
    const leap = Math.sin(k * Math.PI), cause = g.state === 'dying' && g.cause;
    if (g.state === 'clear' || g.state === 'over' || cause === 'splash' || cause === 'swallowed') return;
    at(x + 0.5, y + 0.5, () => {
      if (cause === 'splat') { c.scale(1.35, 0.55); S.frog(c, 'asleep', p.dir); return; }
      if (cause === 'snatched') return S.frog(c, g.timer > 1.1 ? 'awake' : 'scream', 'up');
      if (cause === 'asleep') return S.frog(c, g.timer > 0.6 ? 'asleep' : 'copy', 'up');
      c.scale(1 + leap * 0.15, 1 + leap * 0.15);
      S.frog(c, 'awake', p.dir, leap, g.awake < 30 && time % 1.6 > 1.35);
    });
  }
  function eyelids() { // the picture closes in as you get drowsy
    if (g.state !== 'play' || g.awake > 40) return;
    const shut = (1 - g.awake / 40) * 2.6 + (calm.matches ? 0 : Math.sin(time * 1.7) * 0.12);
    c.fillStyle = 'rgba(42,13,20,.93)';
    for (const [y, s] of [[0, 1], [13, -1]]) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(13, y); c.lineTo(13, y + s * shut * 0.45);
      c.quadraticCurveTo(6.5, y + s * shut * 1.55, 0, y + s * shut * 0.45); c.fill();
    }
  }
  function draw() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.drawImage(ground, 0, 0, T * 13, T * 13);
    c.scale(T, T);
    if (shake > 0) c.translate((Math.random() - 0.5) * shake * 0.3, (Math.random() - 0.5) * shake * 0.3);

    for (const b of g.houses) {
      S.house(c, b, time);
    }
    for (const l of g.lanes) for (const i of l.items) {
      if (i.x > 13.9 || i.x + l.len < -0.9) continue;
      at(i.x, l.row, () => {
        if (l.kind === 'log') S.log(c, l.len, l.row);
        else if (l.kind === 'raft') S.raft(c, l.len, G.raftState(i), time);
        else S.vehicle(c, l.kind, l.len, i.look, l.v < 0, time);
      });
    }
    for (const d of g.pods) at(d.x + 0.5, d.row + 0.5, () => S.pod(c, d.age, time));
    if (g.coffee && (g.coffee.t > 3 || time % 0.4 > 0.15)) at(g.coffee.x + 0.5, g.coffee.row + 0.55, () => S.coffee(c, time));
    for (const f of g.copies) {
      at(f.x + 0.5, f.row + 0.5, () => {
        if (!g.alarm) { // the stretch it can see
          c.fillStyle = 'rgba(214,240,120,.3)';
          c.beginPath(); c.moveTo(f.dir * 0.2, 0); c.lineTo(f.dir * (G.GAZE + 0.3), -0.46); c.lineTo(f.dir * (G.GAZE + 0.3), 0.46); c.fill();
        }
        S.frog(c, g.alarm ? 'scream' : 'copy', f.dir > 0 ? 'right' : 'left');
      });
    }
    if (mode !== 'title') player();
    for (const b of bits) { c.globalAlpha = Math.min(1, b.t * 3); c.fillStyle = b.k; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    if (mode !== 'title') { eyelids(); if (g.awake < 40 && g.state === 'play') player(); }
    if (g.alarm > 0) { c.strokeStyle = 'rgba(217,43,28,' + (calm.matches ? 0.7 : 0.45 + 0.35 * Math.sin(time * 14)) + ')'; c.lineWidth = 0.3; c.strokeRect(0, 0, 13, 13); }
    if (note && mode === 'play') {
      c.font = '700 .5px "Barlow Condensed", "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const w = Math.min(12, c.measureText(note.text).width + 0.8);
      const y = g.p.row > 5 ? 3.1 : 9.1; // keep clear of the player
      c.globalAlpha = Math.min(1, note.t * 3);
      c.fillStyle = S.INK; c.beginPath(); c.roundRect(6.5 - w / 2, y, w, 0.8, 0.1); c.fill();
      c.fillStyle = S.CREAM; c.fillText(note.text, 6.5, y + 0.42); c.globalAlpha = 1;
    }
  }
  const feeds = $('feeds'), fc = feeds.getContext('2d');
  function drawFeeds() {
    const k = feeds.width / 13;
    fc.setTransform(k, 0, 0, k, 0, 0);
    fc.clearRect(0, 0, 13, 2);
    g.houses.forEach((h, i) => { fc.save(); fc.translate(i * 2.625, 0); S.feed(fc, h, i + 1, calm.matches ? 0 : time); fc.restore(); });
  }
  function hud() {
    drawFeeds();
    const set = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
    set('score', g.score.toLocaleString()); set('hi', hi.toLocaleString());
    set('night', String(g.level)); set('lives', String(g.lives));
    const a = Math.round(g.awake);
    $('awake').style.transform = 'scaleX(' + a / 100 + ')';
    $('meter').classList.toggle('low', a < 30);
  }
  function size() {
    const w = canvas.clientWidth;
    if (!w) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    T = w / 13;
    canvas.width = canvas.height = Math.round(w * dpr);
    feeds.width = canvas.width;
    feeds.height = Math.round(canvas.width * 2 / 13);
    ground = document.createElement('canvas');
    ground.width = ground.height = canvas.width;
    const k = ground.getContext('2d');
    k.scale(canvas.width / 13, canvas.width / 13);
    S.ground(k);
    draw();
  }

  // ---- loop ----
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    if (mode !== 'paused') {
      time += dt;
      bank += dt;
      while (bank >= STEP) { bank -= STEP; if (mode === 'title') G.moveLanes(g, STEP); else G.step(g, STEP); }
      if (mode !== 'title') react();
      shake = Math.max(0, shake - dt);
      if (note && (note.t -= dt) <= 0) note = null;
      for (const b of bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; }
      bits = bits.filter((b) => b.t > 0);
      draw();
      hud();
    }
    if (ac) music();
    requestAnimationFrame(frame);
  }

  // ---- menus and controls ----
  function show(m) {
    mode = m;
    $('card').hidden = m === 'play';
    $('pause').textContent = m === 'paused' ? 'Resume' : 'Pause';
    $('pause').disabled = m === 'title' || m === 'over';
    if (m === 'play') { canvas.focus({ preventScroll: true }); return; }
    const over = m === 'over';
    $('cardhead').textContent = m === 'title' ? 'They don’t know you’re here' : over ? 'You’re one of them now' : 'Paused';
    $('cardtext').textContent = m === 'title' ? 'Sneak into five houses, live in the walls, and watch the families on their own cameras. Something is wrong with some of them.'
      : over ? `You lasted ${g.level} ${g.level === 1 ? 'night' : 'nights'}, hid in ${g.saved} ${g.saved === 1 ? 'house' : 'houses'} and scored ${g.score.toLocaleString()}.`
        : 'Everyone is perfectly calm. Take your time.';
    $('go').textContent = m === 'title' ? 'Start' : over ? 'Play again' : 'Resume';
    $('go').focus({ preventScroll: true });
  }
  function go() {
    wake();
    if (mode !== 'paused') { g = G.newGame(Date.now() | 0); bits = []; note = { text: 'Night 1', t: 1.6 }; }
    show('play');
  }
  function pause() { if (mode === 'play') show('paused'); else if (mode === 'paused') go(); }
  function mute() {
    if (blocked()) return wake();
    muted = !muted;
    if (out) out.gain.value = muted ? 0 : 0.5;
    wake();
    soundLabel();
    try { localStorage.setItem('phrogger.mute', muted ? '1' : '0'); } catch {}
  }
  const move = (d) => { if (mode === 'play') G.hop(g, d); };
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const d = KEYS[e.code];
    if (d && mode === 'play') { e.preventDefault(); if (!e.repeat) move(d); }
    else if (e.code === 'KeyP' || e.code === 'Escape') { if (!e.repeat) pause(); }
    else if (e.code === 'KeyM') { if (!e.repeat) mute(); }
    else if (e.code === 'Space' && mode === 'play') e.preventDefault();
  });
  $('go').onclick = go;
  $('pause').onclick = pause;
  $('mute').onclick = mute;
  for (const type of ['pointerdown', 'pointerup', 'keydown']) {
    addEventListener(type, (e) => {
      // The sound button and M do their own waking, so one press never starts and mutes at once.
      if (e.code !== 'KeyM' && !$('mute').contains(e.target)) wake();
    }, true);
  }
  for (const b of document.querySelectorAll('#pad button')) b.addEventListener('pointerdown', (e) => { e.preventDefault(); move(b.dataset.d); });
  let from = null; // swipe to steer, tap to hop forward
  canvas.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointerup', (e) => {
    if (!from) return;
    const x = e.clientX - from[0], y = e.clientY - from[1];
    from = null;
    if (Math.hypot(x, y) < 14) move('up');
    else move(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up'));
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ac?.suspend(); else if (ac) wake();
    if (document.hidden && mode === 'play') show('paused');
  });
  addEventListener('blur', () => { if (mode === 'play') show('paused'); });

  // Field guide pictures use the same sprites as the game.
  const GUIDE = {
    frog: (k) => S.frog(k), copy: (k) => S.frog(k, 'copy'),
    camera: (k) => { k.scale(0.36, 0.36); k.translate(-1.25, -1); S.feed(k, { hidden: true, doubt: 0, turned: 0, pod: { age: 0.55 } }, '', 1); }, pod: (k) => S.pod(k, 0.9),
    coffee: (k) => S.coffee(k, 1), raft: (k) => { k.translate(-0.5, -0.5); S.raft(k, 1, 'open', 0); },
    truck: (k) => { k.scale(0.36, 0.36); k.translate(-1.4, -0.5); S.vehicle(k, 'truck', 2.8, 0, false, 0); },
  };
  for (const e of document.querySelectorAll('canvas[data-s]')) {
    e.width = e.height = 160;
    const k = e.getContext('2d');
    k.scale(150, 150); k.translate(0.533, 0.533);
    GUIDE[e.dataset.s](k);
  }

  const watch = new ResizeObserver(size);
  watch.observe(canvas);
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => (mode === 'title' ? {} : { g, over: mode === 'over' }));
  function start(saved) {
    size();
    if (saved?.g?.houses) { g = saved.g; show(saved.over ? 'over' : 'paused'); } else show('title');
    draw(); hud();
    wake();
    soundLabel();
    requestAnimationFrame(frame);
  }
  if (hot?.ready) hot.ready(start); else start(hot?.data);
}
