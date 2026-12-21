const test = require('node:test');
const assert = require('node:assert');
const G = require('../game.js');
const DT = 1 / 60;
const run = (g, s) => { for (let i = 0; i < s * 60; i++) G.step(g, DT); };
const quiet = () => { // a game with an empty road, so a test controls everything in it
  const g = G.newGame(3);
  for (const l of g.lanes) if (l.row > 6) l.items = [];
  g.dropIn = g.coffeeIn = g.bedPodIn = 1e9;
  return g;
};
const put = (g, x, row) => Object.assign(g.p, { x, row, fx: x, frow: row, t: 1 });

test('running out of wakefulness costs a life and leaves a copy', () => {
  const g = quiet();
  run(g, 34.2);
  assert.equal(g.cause, 'asleep');
  assert.equal(g.phrogs.length, 1);
  run(g, 2);
  assert.equal(g.lives, 2);
  assert.equal(g.state, 'play');
});

test('phrogs ignore a still frog but scream at a hop in their gaze', () => {
  const g = quiet();
  put(g, 6, 6);
  g.phrogs = [{ x: 3.5, row: 6, dir: 1, wait: 0 }];
  run(g, 8);
  assert.equal(g.state, 'play', 'walked past a still frog');
  assert.equal(g.alarm, 0);
  g.phrogs = [{ x: 4, row: 6, dir: 1, wait: 0 }];
  G.hop(g, 'right');
  assert.ok(g.alarm > 0);
  run(g, 2);
  assert.equal(g.cause, 'snatched');
});

test('a hop behind a phrog goes unseen', () => {
  const g = quiet();
  put(g, 6, 6);
  g.phrogs = [{ x: 8, row: 6, dir: 1, wait: 0 }];
  G.hop(g, 'left');
  assert.equal(g.alarm, 0);
});

test('a ripe bed pod steals the sleeper; kicking it first saves them', () => {
  const g = quiet();
  g.beds[2].frog = true;
  g.beds[2].pod = { age: 0.999 };
  run(g, 0.5);
  assert.equal(g.beds[2].frog, false);
  assert.equal(g.phrogs.length, 1);
  g.beds[1].frog = true;
  g.beds[1].pod = { age: 0.5 };
  put(g, 3, 1);
  G.hop(g, 'up');
  assert.equal(g.beds[1].pod, null);
  assert.equal(g.beds[1].frog, true);
});

test('a dropped pod hatches unless squashed', () => {
  const g = quiet();
  g.pods = [{ x: 6, row: 6, age: 0 }, { x: 9, row: 6, age: 0.99 }];
  run(g, 0.5);
  assert.equal(g.phrogs.length, 1);
  g.phrogs = [];
  put(g, 6, 7);
  G.hop(g, 'up');
  assert.equal(g.pods.length, 0);
});

test('filling all five beds starts the next night', () => {
  const g = quiet();
  g.beds.forEach((b, i) => { b.frog = i !== 2; });
  put(g, 6, 1);
  G.hop(g, 'up');
  assert.equal(g.state, 'clear');
  run(g, 3);
  assert.equal(g.level, 2);
  assert.equal(g.state, 'play');
});

// Search over real play: every bed must be reachable, hazards and all.
function solve(g0) {
  let front = [g0];
  for (let depth = 0; depth < 160; depth++) {
    const seen = new Map();
    for (const g of front) for (const a of [null, 'up', 'left', 'right', 'down']) {
      const c = structuredClone(g);
      c.events = [];
      if (a) G.hop(c, a);
      for (let i = 0; i < 8 && c.state === 'play'; i++) G.step(c, DT);
      if (c.saved > g0.saved) return c;
      if (c.state !== 'play') continue;
      const key = c.p.row + ':' + Math.round(c.p.x * 2) + ':' + !!c.alarm;
      if (!seen.has(key)) seen.set(key, c);
    }
    front = [...seen.values()];
    if (!front.length) return null;
  }
  return null;
}
for (const level of [1, 4, 9]) test('night ' + level + ' can be won', () => {
  let g = G.newGame(level * 7);
  g.level = level - 1;
  g.state = 'clear';
  g.timer = 0;
  G.step(g, DT);
  let trips = 0;
  while (g.state !== 'clear') {
    g = solve(g);
    assert.ok(g, 'stuck on trip ' + trips);
    assert.ok(++trips < 25, 'beds are lost faster than they fill');
  }
});
