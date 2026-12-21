// Phrogger rules. No DOM in here: a game is one plain JSON object, advanced by step().
// Units are tiles and seconds. Row 0 is the top (houses), row 12 is the start.
(function (root) {
  const COLS = 13, ROWS = 13, MEDIAN = 6, START = 12;
  const HOUSES = [0, 3, 6, 9, 12];
  const HOP = 0.11;         // seconds per hop
  const ALARM = 4;          // seconds a scream lasts
  const SCREAM = 0.5;       // head start before screamers give chase
  const GAZE = 3;           // how many tiles ahead a copy can see
  const DOUBT = 0.34;       // suspicion per slip-up; at 1 the owners find you
  const TURNED = 10;        // seconds a taken-over house stays shut
  const MAX_THREATS = 4;    // copies plus unhatched median pods
  const RAFT = { shut: 4.4, shake: 1.3, open: 1.4 };

  const LANES = [
    { row: 1, kind: 'log', v: 1.1, len: 4, n: 3 },
    { row: 2, kind: 'raft', v: -1.4, len: 2, n: 5 },
    { row: 3, kind: 'log', v: 2.0, len: 5, n: 3 },
    { row: 4, kind: 'log', v: 0.8, len: 3, n: 4 },
    { row: 5, kind: 'raft', v: -1.6, len: 3, n: 4 },
    { row: 7, kind: 'truck', v: -1.5, len: 2.8, n: 3 },
    { row: 8, kind: 'car', v: 3.3, len: 1.7, n: 2 },
    { row: 9, kind: 'car', v: -2.0, len: 1.7, n: 4 },
    { row: 10, kind: 'car', v: 1.6, len: 1.7, n: 4 },
    { row: 11, kind: 'car', v: -1.2, len: 1.7, n: 4 },
  ];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function rand(g) { // mulberry32, seeded so games can be replayed in tests
    let t = (g.seed = (g.seed + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = (g, a) => a[Math.floor(rand(g) * a.length)];

  function rules(level) {
    const k = level - 1;
    return {
      speed: Math.min(1 + k * 0.1, 1.8),
      awake: Math.max(34 - k * 2, 22),      // seconds from wide awake to asleep
      cellarPodEvery: Math.max(15 - k, 8),
      cellarPodGrow: Math.max(24 - k * 2, 13),
      dropEvery: Math.max(12 - k, 6),
      podGrow: Math.max(11 - k * 0.5, 7),
    };
  }

  function buildLanes(g) {
    return LANES.map((d) => {
      const pad = d.len + 1, span = COLS + pad * 2;
      const n = d.n + (d.kind === 'car' && g.level >= 3 ? 1 : 0);
      const gap = span / n, items = [];
      for (let i = 0; i < n; i++) {
        const slack = Math.max(0, gap - d.len - 1.6);
        items.push({
          x: -pad + i * gap + rand(g) * Math.min(slack, 1.5),
          look: Math.floor(rand(g) * 4),
          // Only every other raft opens, so there is always an honest way across.
          clock: d.kind === 'raft' && i % 2 ? rand(g) * 7 : null,
        });
      }
      return { ...d, pad, span, items };
    });
  }

  function newGame(seed = 1) {
    const g = {
      seed, level: 1, score: 0, lives: 3, nextLife: 10000, saved: 0,
      state: 'play', timer: 0, cause: null, events: [],
    };
    startLevel(g);
    return g;
  }

  function startLevel(g) {
    const r = rules(g.level);
    g.lanes = buildLanes(g);
    g.houses = HOUSES.map((x) => ({ x, hidden: false, pod: null, doubt: 0, turned: 0 }));
    g.pods = [];
    g.copies = [];
    g.coffee = null;
    g.alarm = 0;
    g.cellarPodIn = r.cellarPodEvery;
    g.dropIn = r.dropEvery * 0.6;
    g.coffeeIn = 9;
    g.state = 'play';
    // From the second night on, one of them is already in town.
    if (g.level > 1) addCopy(g, 1, MEDIAN);
    spawn(g, 100);
  }

  function spawn(g, awake) {
    g.p = { x: 6, row: START, fx: 6, frow: START, t: 1, dir: 'up', best: START, next: null };
    g.awake = awake;
    g.alarm = 0;
    g.cause = null;
    g.state = 'play';
  }

  function addCopy(g, x, row) {
    if (g.copies.length >= MAX_THREATS) return;
    g.copies.push({ x: clamp(x, 0, COLS - 1), row, dir: x < 6 ? 1 : -1, wait: 0 });
  }

  function emit(g, type, x, row) { g.events.push({ type, x, row }); }

  function add(g, n) {
    g.score += n;
    if (g.score >= g.nextLife) { g.lives++; g.nextLife += 10000; emit(g, 'life'); }
  }

  function raftState(item) {
    if (item.clock === null) return 'shut';
    const c = item.clock % (RAFT.shut + RAFT.shake + RAFT.open);
    return c < RAFT.shut ? 'shut' : c < RAFT.shut + RAFT.shake ? 'shake' : 'open';
  }

  const isRiver = (row) => row >= 1 && row <= 5;

  function under(g) { // the log or raft carrying the player
    const lane = g.lanes.find((l) => l.row === g.p.row), c = g.p.x + 0.5;
    const item = lane.items.find((i) => c > i.x - 0.12 && c < i.x + lane.len + 0.12);
    return item && { lane, item };
  }

  function die(g, cause) {
    if (g.state !== 'play') return;
    g.state = 'dying';
    g.timer = 1.5;
    g.cause = cause;
    emit(g, cause, g.p.x, g.p.row);
    // Fall asleep or get caught, and a copy of you stays behind.
    if (cause === 'asleep' || cause === 'snatched') {
      addCopy(g, g.p.x, g.p.row >= MEDIAN && g.p.row < START ? MEDIAN : START);
    }
  }

  function suspect(g, h) { // the owners heard something
    h.doubt += DOUBT;
    if (h.doubt < 1) return;
    h.doubt = 0;
    h.hidden = false;
    h.pod = null;
    emit(g, 'evicted', h.x, 0);
  }

  function sees(f, x, row) {
    const d = (x - f.x) * f.dir;
    return f.row === row && d > -0.4 && d <= GAZE;
  }

  function hop(g, dir) {
    if (g.state !== 'play') return false;
    const p = g.p;
    if (p.t < 1) { p.next = dir; return false; }
    const ox = p.x, orow = p.row;
    let x = p.x + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0);
    let row = p.row + (dir === 'up' ? -1 : dir === 'down' ? 1 : 0);
    p.dir = dir;
    if (row > START) return false;
    if (isRiver(row)) { if (x < -0.5 || x > COLS - 0.5) return false; }
    else if (row > 0) {
      x = Math.round(x);
      if (dir === 'up' || dir === 'down') x = clamp(x, 0, COLS - 1);
      else if (x < 0 || x >= COLS) return false;
    }

    if (row === 0) {
      const house = g.houses.find((b) => Math.abs(b.x - x) <= 0.65);
      if (!house || house.turned > 0) { emit(g, 'bump', x, 1); return false; }
      if (house.hidden) {
        if (house.pod) { house.pod = null; add(g, 150); emit(g, 'squash', house.x, 0); }
        else { emit(g, 'bump', x, 1); suspect(g, house); } // thumping on your own roof
        return false;
      }
      house.hidden = true;
      g.saved++;
      add(g, 200 + Math.round(g.awake) * 2);
      emit(g, 'home', house.x, 0);
      if (g.houses.every((b) => b.hidden)) {
        add(g, 1000);
        g.state = 'clear';
        g.timer = 2.6;
        emit(g, 'clear');
      } else spawn(g, Math.min(100, g.awake + 35));
      return true;
    }

    Object.assign(p, { x, row, fx: ox, frow: orow, t: 0 });
    emit(g, 'hop', x, row);
    if (row < p.best) { p.best = row; add(g, 10); }

    const pod = g.pods.findIndex((d) => d.row === row && Math.abs(d.x - x) < 0.6);
    if (pod >= 0) { g.pods.splice(pod, 1); add(g, 50); emit(g, 'squash', x, row); }

    if (!g.alarm && g.copies.some((f) => sees(f, ox, orow) || sees(f, x, row))) {
      g.alarm = ALARM + SCREAM;
      emit(g, 'scream', x, row);
      for (const h of g.houses) if (h.hidden) suspect(g, h);
    }
    if (g.copies.some((f) => f.row === row && Math.abs(f.x - x) < 0.6)) die(g, 'snatched');
    return true;
  }

  function moveLanes(g, dt) {
    const speed = rules(g.level).speed;
    for (const l of g.lanes) {
      const v = l.v * speed * (g.alarm && l.row > MEDIAN ? 1.45 : 1);
      for (const i of l.items) {
        i.x += v * dt;
        if (i.x >= COLS + l.pad) i.x -= l.span;
        if (i.x < -l.pad) i.x += l.span;
        if (i.clock !== null) i.clock += dt;
      }
    }
  }

  function moveCopies(g, dt) {
    const chasing = g.alarm > 0 && g.alarm < ALARM;
    for (const f of g.copies) {
      if (g.alarm > 0) {
        if (f.row === g.p.row) {
          f.dir = g.p.x >= f.x ? 1 : -1;
          if (chasing) f.x += f.dir * Math.min(3 * dt, Math.abs(g.p.x - f.x));
        }
        continue;
      }
      if (f.wait > 0) { f.wait -= dt; if (f.wait <= 0) f.dir *= -1; continue; }
      f.x += f.dir * 0.9 * dt;
      if (f.x <= 0 || f.x >= COLS - 1) { f.x = clamp(f.x, 0, COLS - 1); f.wait = 0.8; }
    }
    if (chasing && g.copies.some((f) => f.row === g.p.row && Math.abs(f.x - g.p.x) < 0.55)) die(g, 'snatched');
  }

  function growPods(g, dt) {
    const r = rules(g.level);
    for (const d of g.pods) d.age += dt / r.podGrow;
    for (const d of g.pods.filter((q) => q.age >= 1)) {
      addCopy(g, d.x, d.row);
      emit(g, 'hatch', d.x, d.row);
    }
    g.pods = g.pods.filter((q) => q.age < 1);

    for (const b of g.houses) {
      b.doubt = Math.max(0, b.doubt - dt / 60);
      b.turned = Math.max(0, b.turned - dt);
      if (!b.pod) continue;
      b.pod.age += dt / r.cellarPodGrow;
      if (b.pod.age >= 1) { // the family is replaced, and you have to get out
        b.pod = null;
        b.hidden = false;
        b.doubt = 0;
        b.turned = TURNED;
        addCopy(g, b.x, MEDIAN);
        emit(g, 'lost', b.x, 0);
      }
    }
    g.cellarPodIn -= dt;
    if (g.cellarPodIn <= 0) {
      const open = g.houses.filter((b) => b.hidden && !b.pod);
      if (open.length) {
        const b = pick(g, open);
        b.pod = { age: 0 };
        emit(g, 'podhouse', b.x, 0);
        g.cellarPodIn = r.cellarPodEvery;
      }
    }

    g.dropIn -= dt;
    if (g.dropIn <= 0 && g.pods.length + g.copies.length < MAX_THREATS) {
      const lane = g.lanes.find((l) => l.kind === 'truck');
      const truck = lane.items.find((i) => i.x > 0 && i.x < COLS - lane.len);
      const x = truck && Math.round(truck.x + 1.6);
      const taken = truck && (g.pods.some((d) => d.x === x) || (g.p.row === MEDIAN && Math.abs(g.p.x - x) < 1));
      if (truck && !taken) {
        g.pods.push({ x, row: MEDIAN, age: 0 });
        g.dropIn = r.dropEvery;
        emit(g, 'drop', x, MEDIAN);
      }
    }
  }

  function brew(g, dt) {
    const c = g.coffee;
    if (c) {
      c.t -= dt;
      if (c.row === g.p.row && Math.abs(c.x - g.p.x) < 0.6) {
        g.awake = Math.min(100, g.awake + 40);
        add(g, 50);
        emit(g, 'coffee', c.x, c.row);
        g.coffee = null;
      } else if (c.t <= 0) g.coffee = null;
    } else if ((g.coffeeIn -= dt) <= 0) {
      g.coffee = { x: 1 + Math.floor(rand(g) * 11), row: 6 + Math.floor(rand(g) * 6), t: 11 };
      g.coffeeIn = 9;
    }
  }

  function step(g, dt) {
    moveLanes(g, dt);
    if (g.state !== 'play') {
      if (g.state === 'over') return;
      g.timer -= dt;
      if (g.timer > 0) return;
      if (g.state === 'clear') { g.level++; startLevel(g); emit(g, 'level'); }
      else if (--g.lives > 0) spawn(g, 100);
      else { g.state = 'over'; emit(g, 'over'); }
      return;
    }

    const p = g.p;
    p.t = Math.min(1, p.t + dt / HOP);
    g.alarm = Math.max(0, g.alarm - dt);

    if (isRiver(p.row)) {
      const u = under(g);
      if (!u) return die(g, 'splash');
      if (raftState(u.item) === 'open') return die(g, 'swallowed');
      const dx = u.lane.v * rules(g.level).speed * dt;
      p.x += dx;
      p.fx += dx;
      if (p.x < -0.6 || p.x > COLS - 0.4) return die(g, 'splash');
    } else if (p.row > MEDIAN && p.row < START) {
      const l = g.lanes.find((q) => q.row === p.row);
      if (l.items.some((i) => p.x + 0.78 > i.x + 0.08 && p.x + 0.22 < i.x + l.len - 0.08)) return die(g, 'splat');
    }

    moveCopies(g, dt);
    if (g.state !== 'play') return;
    growPods(g, dt);
    brew(g, dt);
    g.awake -= (100 / rules(g.level).awake) * dt;
    if (g.awake <= 0) { g.awake = 0; return die(g, 'asleep'); }

    if (p.t >= 1 && p.next) { const d = p.next; p.next = null; hop(g, d); }
  }

  const api = { COLS, ROWS, MEDIAN, START, HOUSES, GAZE, newGame, step, hop, moveLanes, raftState, rules, spawn, addCopy };
  if (typeof module !== 'undefined') module.exports = api; else root.Phrogger = api;
})(this);
