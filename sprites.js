// Everything visible, drawn as vectors in tile units (one tile = 1 x 1).
(function (root) {
  const INK = '#2a0d14', POD = '#6fae2e', POD_DARK = '#3f7320', POD_LIGHT = '#b6dd62', CREAM = '#fff1cf';
  const TAU = Math.PI * 2;

  function shape(c, fill, path, line) {
    c.beginPath(); path(); c.fillStyle = fill; c.fill();
    if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(); }
  }
  const oval = (c, x, y, rx, ry, fill, line, rot = 0) => shape(c, fill, () => c.ellipse(x, y, rx, ry, rot, 0, TAU), line);
  const box = (c, x, y, w, h, r, fill, line) => shape(c, fill, () => c.roundRect(x, y, w, h, r), line);
  const FACE = { up: 0, right: TAU / 4, down: TAU / 2, left: -TAU / 4 };

  // Seen from above, nose up, centred on 0,0. mode: awake | asleep | copy | scream
  function frog(c, mode = 'awake', dir = 'up', leap = 0, blink = false) {
    const them = mode === 'copy' || mode === 'scream';
    const skin = them ? '#8fae6a' : '#ff7a1a', dark = them ? '#5d7a45' : '#cf4d0c', pale = them ? '#b9cf98' : '#ffc267';
    c.save();
    c.rotate(FACE[dir]);
    c.lineCap = c.lineJoin = 'round';
    for (const s of [-1, 1]) {
      const legs = (w, col) => {
        c.lineWidth = w; c.strokeStyle = col; c.beginPath();
        c.moveTo(s * 0.16, 0.16);
        c.lineTo(s * (0.36 - leap * 0.12), 0.1 + leap * 0.16);
        c.lineTo(s * (0.29 - leap * 0.06), 0.36 + leap * 0.16);
        if (mode === 'scream' && s > 0) { c.moveTo(0.16, -0.1); c.lineTo(0.2, -0.62); }
        else { c.moveTo(s * 0.18, -0.1); c.lineTo(s * 0.34, -0.2 - leap * 0.14); }
        c.stroke();
      };
      legs(0.17, INK); legs(0.1, dark);
    }
    oval(c, 0, 0.03, 0.25, 0.33, skin, 0.045);
    c.save(); // shadow plane and stripe, clipped to the body
    c.beginPath(); c.ellipse(0, 0.03, 0.23, 0.31, 0, 0, TAU); c.clip();
    oval(c, 0.2, 0.18, 0.17, 0.34, dark);
    oval(c, -0.07, 0.02, 0.055, 0.2, pale);
    if (them) { // seams, like a pod
      c.lineWidth = 0.025; c.strokeStyle = POD_DARK; c.beginPath();
      for (const s of [-1, 0, 1]) { c.moveTo(s * 0.05, -0.28); c.quadraticCurveTo(s * 0.26, 0.05, s * 0.05, 0.36); }
      c.stroke();
    }
    c.restore();
    for (const s of [-1, 1]) {
      const x = s * 0.15, y = -0.21;
      if (mode === 'asleep' || blink) {
        oval(c, x, y, 0.105, 0.1, dark, 0.035);
        c.lineWidth = 0.035; c.strokeStyle = INK; c.beginPath(); c.arc(x, y - 0.03, 0.06, 0.4, Math.PI - 0.4); c.stroke();
      } else {
        oval(c, x, y, 0.115, 0.115, CREAM, 0.035);
        if (!them) { oval(c, x, y - 0.02, 0.055, 0.065, INK); oval(c, x - 0.03, y - 0.05, 0.02, 0.02, CREAM); }
      }
    }
    if (!them) { // your beanie
      box(c, -0.13, -0.13, 0.26, 0.19, [0.03, 0.03, 0.12, 0.12], '#2f4858', 0.035);
      oval(c, 0, 0.07, 0.05, 0.05, CREAM, 0.025);
    }
    if (mode === 'scream') oval(c, 0, -0.04, 0.09, 0.13, INK);
    c.restore();
  }

  // age 0..1: a swelling seed pod that splits before it hatches. Centred on 0,0.
  function pod(c, age = 0.6, time = 0) {
    const ripe = age > 0.7, s = 0.55 + age * 0.45;
    c.save();
    if (ripe) c.rotate(Math.sin(time * 26) * 0.09);
    c.scale(s, s);
    c.lineWidth = 0.06; c.strokeStyle = POD_DARK; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0.3, -0.24); c.quadraticCurveTo(0.42, -0.42, 0.28, -0.46); c.stroke();
    c.rotate(0.7);
    oval(c, 0, 0, 0.29, 0.46, POD, 0.05);
    c.save();
    c.beginPath(); c.ellipse(0, 0, 0.27, 0.44, 0, 0, TAU); c.clip();
    oval(c, 0.2, 0.12, 0.19, 0.42, POD_DARK);
    c.lineWidth = 0.035; c.strokeStyle = POD_LIGHT; c.beginPath();
    for (const k of [-0.24, -0.1, 0.12]) { c.moveTo(0, -0.46); c.quadraticCurveTo(k * 2, 0, 0, 0.46); }
    c.stroke();
    if (ripe) { oval(c, 0, 0, 0.1, 0.32, INK); oval(c, 0, -0.06, 0.05, 0.05, CREAM); oval(c, 0, 0.1, 0.05, 0.05, CREAM); }
    c.restore();
    c.restore();
  }

  function coffee(c, time = 0) {
    c.strokeStyle = CREAM; c.lineWidth = 0.05; c.lineCap = 'round';
    c.beginPath();
    for (const x of [-0.12, 0.08]) { c.moveTo(x, -0.2); c.quadraticCurveTo(x + 0.1 * Math.sin(time * 4), -0.32, x, -0.42); }
    c.stroke();
    c.lineWidth = 0.09; c.strokeStyle = INK; c.beginPath(); c.arc(0.2, 0.06, 0.13, -1.4, 1.4); c.stroke();
    c.lineWidth = 0.045; c.strokeStyle = '#d92b1c'; c.stroke();
    box(c, -0.28, -0.14, 0.5, 0.46, [0.04, 0.04, 0.16, 0.16], '#d92b1c', 0.045);
    box(c, -0.21, -0.05, 0.08, 0.27, 0.04, '#ff8264');
    oval(c, -0.03, -0.13, 0.25, 0.075, '#4a1c0e', 0.04);
  }

  // Vehicles sit at 0,0 to len,1 and are drawn facing right; flip for leftward lanes.
  function vehicle(c, kind, len, look, flip, time) {
    c.save();
    if (flip) { c.translate(len, 0); c.scale(-1, 1); }
    c.fillStyle = 'rgba(255,226,140,.2)';
    c.beginPath(); c.moveTo(len - 0.05, 0.25); c.lineTo(len + 0.85, 0.02); c.lineTo(len + 0.85, 0.98); c.lineTo(len - 0.05, 0.75); c.fill();
    box(c, 0.1, 0.2, len - 0.14, 0.76, 0.14, 'rgba(20,4,12,.4)');
    for (const x of [0.28, len - 0.52]) { box(c, x, 0.07, 0.28, 0.86, 0.05, '#17090d'); }
    if (kind === 'truck') {
      box(c, 0.04, 0.12, len - 0.85, 0.76, 0.05, '#7a4a2a', 0.045);
      c.strokeStyle = '#54301a'; c.lineWidth = 0.03; c.beginPath();
      for (const y of [0.31, 0.5, 0.69]) { c.moveTo(0.08, y); c.lineTo(len - 0.85, y); }
      c.stroke();
      for (const [x, y] of [[0.42, 0.36], [0.98, 0.62], [1.5, 0.38]]) { c.save(); c.translate(x, y); pod(c, 0.55); c.restore(); }
      box(c, len - 0.78, 0.13, 0.72, 0.74, 0.14, '#c9bfa6', 0.045);
      box(c, len - 0.44, 0.2, 0.17, 0.6, 0.05, '#29444b');
    } else {
      const [base, dark, light] = [['#f3e3bd', '#c9b184', '#fffaf0'], ['#c92a1e', '#8c1512', '#f2694f'], ['#76b3ad', '#437f80', '#b4ddd4'], ['#33262e', '#1c1218', '#66545e']][look];
      box(c, 0.04, 0.12, len - 0.08, 0.76, [0.05, 0.2, 0.2, 0.05], base, 0.045);
      box(c, 0.07, 0.68, len - 0.16, 0.17, 0.08, dark);
      for (const y of [0.13, 0.76]) { box(c, 0, y, 0.5, 0.11, 0.05, light, 0.025); box(c, -0.01, y + 0.02, 0.09, 0.07, 0.02, '#ff4a2a'); }
      box(c, 0.42, 0.21, 0.82, 0.58, 0.13, '#29444b', 0.03);
      box(c, 0.58, 0.23, 0.42, 0.54, 0.07, base);
    }
    for (const y of [0.19, 0.69]) oval(c, len - 0.08, y + 0.06, 0.05, 0.08, '#fff0a8');
    c.restore();
  }

  function log(c, len, row) {
    box(c, 0.04, 0.2, len - 0.04, 0.74, 0.3, 'rgba(8,30,34,.45)');
    box(c, 0.02, 0.12, len - 0.04, 0.72, 0.3, '#8d5630', 0.045);
    box(c, 0.1, 0.58, len - 0.3, 0.2, 0.1, '#5f3620');
    box(c, 0.2, 0.2, len - 0.7, 0.07, 0.03, '#b97c48');
    c.strokeStyle = '#5f3620'; c.lineWidth = 0.035; c.lineCap = 'round'; c.beginPath();
    for (let x = 0.4; x < len - 0.9; x += 0.75) { const y = 0.36 + ((x * 7 + row) % 3) * 0.08; c.moveTo(x, y); c.lineTo(x + 0.4, y); }
    c.stroke();
    oval(c, len - 0.2, 0.48, 0.15, 0.32, '#dba468', 0.04);
    oval(c, len - 0.2, 0.48, 0.07, 0.17, '#b97c48');
  }

  // Giant pods lashed together. They tremble, then open.
  function raft(c, len, state, time) {
    for (let i = 0; i < len; i++) {
      c.save();
      c.translate(i + 0.5, 0.5);
      if (state === 'shake') c.translate(Math.sin(time * 42 + i) * 0.035, 0);
      oval(c, 0.03, 0.08, 0.47, 0.4, 'rgba(8,30,34,.45)');
      if (state === 'open') {
        oval(c, 0, 0, 0.48, 0.44, POD_DARK, 0.045);
        oval(c, 0, 0, 0.37, 0.3, INK);
        c.fillStyle = POD_LIGHT; c.beginPath();
        for (let k = -2; k <= 2; k++) for (const s of [-1, 1]) { c.moveTo(k * 0.13 - 0.05, s * 0.3); c.lineTo(k * 0.13, s * 0.1); c.lineTo(k * 0.13 + 0.05, s * 0.3); }
        c.fill();
      } else {
        const hot = state === 'shake';
        oval(c, 0, 0, 0.47, 0.41, hot ? '#a9a52c' : POD, 0.045);
        c.save(); c.beginPath(); c.ellipse(0, 0, 0.45, 0.39, 0, 0, TAU); c.clip();
        oval(c, 0.1, 0.34, 0.5, 0.24, POD_DARK);
        c.strokeStyle = POD_LIGHT; c.lineWidth = 0.035; c.beginPath();
        for (const k of [-0.5, -0.2, 0.2]) { c.moveTo(-0.47, 0); c.quadraticCurveTo(0, k, 0.47, 0); }
        c.stroke();
        if (hot) oval(c, 0, 0, 0.36, 0.05, INK);
        c.restore();
      }
      c.restore();
    }
  }

  function ground(c) {
    const W = 13;
    // riverbank and houses
    c.fillStyle = '#4c5a2a'; c.fillRect(0, 0, W, 1);
    // river
    const river = c.createLinearGradient(0, 1, 0, 6);
    river.addColorStop(0, '#0c4a52'); river.addColorStop(1, '#177070');
    c.fillStyle = river; c.fillRect(0, 1, W, 5);
    c.strokeStyle = 'rgba(180,226,206,.28)'; c.lineWidth = 0.045; c.lineCap = 'round';
    for (let i = 0; i < 48; i++) {
      const x = (i * 5.37) % W, y = 1.2 + ((i * 1.93) % 4.7);
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 0.2, y - 0.09, x + 0.42, y); c.stroke();
    }
    c.fillStyle = 'rgba(5,24,28,.5)'; c.fillRect(0, 1, W, 0.16);
    // verges
    for (const y of [6, 12]) {
      c.fillStyle = '#7b7a34'; c.fillRect(0, y, W, 1);
      c.fillStyle = '#5b5c28'; c.fillRect(0, y + 0.88, W, 0.12);
      c.strokeStyle = '#a5a04a'; c.lineWidth = 0.04;
      for (let i = 0; i < 30; i++) {
        const x = (i * 3.71) % W, z = y + 0.25 + ((i * 0.37) % 0.55);
        c.beginPath(); c.moveTo(x, z); c.lineTo(x - 0.05, z - 0.13); c.moveTo(x, z); c.lineTo(x + 0.06, z - 0.12); c.stroke();
      }
    }
    // road
    c.fillStyle = '#4b2f3c'; c.fillRect(0, 7, W, 5);
    c.fillStyle = '#38212c'; c.fillRect(0, 7, W, 0.1);
    c.strokeStyle = '#d9b36a'; c.lineWidth = 0.05;
    c.setLineDash([0.5, 0.5]); c.beginPath();
    for (const y of [8, 9, 10, 11]) { c.moveTo(0.25, y); c.lineTo(W, y); }
    c.stroke(); c.setLineDash([]);
    // hedge between houses
    for (const x of [1, 2, 4, 5, 7, 8, 10, 11]) {
      oval(c, x + 0.5, 0.55, 0.56, 0.47, '#1d3520');
      oval(c, x + 0.42, 0.42, 0.42, 0.32, '#2f5230');
      oval(c, x + 0.32, 0.32, 0.15, 0.1, '#4d7843');
    }
  }

  function house(c, h, time) {
    const x = h.x, lit = h.turned > 0 ? POD_LIGHT : '#ffd672';
    box(c, x + 0.1, 0.4, 0.8, 0.57, 0.03, CREAM, 0.045);
    box(c, x + 0.62, 0.43, 0.26, 0.52, 0.02, '#d5bd8d');
    shape(c, '#c92a1e', () => { c.moveTo(x + 0.01, 0.53); c.lineTo(x + 0.5, 0.03); c.lineTo(x + 0.99, 0.53); c.closePath(); }, 0.045);
    oval(c, x + 0.5, 0.35, 0.16, 0.13, INK); // attic window: that's where you live
    if (h.hidden && time % 3.1 > 0.15) for (const s of [-1, 1]) oval(c, x + 0.5 + s * 0.065, 0.35, 0.045, 0.05, '#ff9a3a');
    for (const w of [0.2, 0.62]) box(c, x + w, 0.6, 0.18, 0.15, 0.02, lit, 0.03);
    box(c, x + 0.36, 0.84, 0.28, 0.1, 0.02, h.pod && h.pod.age > 0.5 ? '#a6e84a' : INK, 0.02); // cellar
  }

  function owner(c, them, up, blink) { // a homeowner, seen from the front
    const skin = them ? '#9fc07c' : '#e8a95c';
    box(c, -0.24, 0.12, 0.48, 0.4, [0.16, 0.16, 0, 0], them ? '#56704a' : '#b5483a', 0.035);
    oval(c, 0, 0.02, 0.24, 0.17, skin, 0.035);
    for (const s of [-1, 1]) {
      oval(c, s * 0.13, -0.12, 0.09, 0.09, blink ? skin : CREAM, 0.03);
      if (!them && !blink) oval(c, s * 0.13, -0.12 - (up ? 0.04 : 0), 0.04, 0.045, INK);
    }
    c.strokeStyle = INK; c.lineWidth = 0.03; c.beginPath();
    if (them || up) { c.moveTo(-0.09, 0.08); c.lineTo(0.09, 0.08); } else c.arc(0, 0.02, 0.11, 0.5, Math.PI - 0.5);
    c.stroke();
  }

  // What a house's own cameras show you: attic, living room, cellar. Fits 2.5 x 2.
  function feed(c, h, n, time) {
    c.save();
    c.beginPath(); c.roundRect(0, 0, 2.5, 2, 0.12); c.clip();
    if (!h.hidden && !h.turned) { // no signal
      c.fillStyle = '#3d4a4b'; c.fillRect(0, 0, 2.5, 2);
      const tick = Math.floor(time * 9);
      for (let i = 0; i < 26; i++) {
        c.fillStyle = i % 2 ? 'rgba(205,225,215,.22)' : 'rgba(16,24,26,.35)';
        c.fillRect(((i * 0.71 + tick * 0.37) % 2.8) - 0.3, (i * 0.31 + tick * 0.13) % 2, 0.55, 0.05);
      }
    } else {
      const them = h.turned > 0, up = h.doubt > 0.05;
      c.fillStyle = them ? '#5d7a55' : '#5f8c88'; c.fillRect(0, 0, 2.5, 2);
      c.fillStyle = '#241318'; c.fillRect(0, 0, 2.5, 0.36);
      if (h.hidden) for (const s of [-1, 1]) oval(c, 1.6 + s * 0.09, 0.19, 0.06, 0.07, '#ff9a3a');
      box(c, 0.32, 0.72, 1.86, 0.56, 0.12, '#7a4a2a', 0.04);
      [0.85, 1.65].forEach((x, i) => { c.save(); c.translate(x, 0.84); owner(c, them, up, !them && (time + i) % 3.7 < 0.15); c.restore(); });
      box(c, 0.24, 1.08, 2.02, 0.26, 0.08, '#94603a', 0.04);
      c.fillStyle = '#1a1015'; c.fillRect(0, 1.36, 2.5, 0.64);
      if (h.pod) { c.save(); c.translate(1.25, 1.69); c.scale(0.72, 0.72); pod(c, h.pod.age, time); c.restore(); }
      if (h.doubt > 0) { // how close they are to finding you
        const m = Math.ceil(h.doubt / 0.34);
        for (let i = 0; i < m; i++) oval(c, 2.3 - i * 0.24, 0.18, 0.09, 0.09, '#ff3b26', 0.02);
      }
      c.fillStyle = 'rgba(10,20,20,.16)';
      for (let y = 0; y < 2; y += 0.16) c.fillRect(0, y, 2.5, 0.06);
    }
    c.fillStyle = CREAM; c.font = '700 .42px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(n, 0.12, 0.2);
    c.restore();
    if (h.pod || h.turned) {
      c.strokeStyle = h.turned || h.pod.age > 0.6 ? '#ff3b26' : POD_LIGHT; c.lineWidth = 0.09;
      c.beginPath(); c.roundRect(0.04, 0.04, 2.42, 1.92, 0.1); c.stroke();
    }
  }

  root.Sprites = { frog, pod, coffee, vehicle, log, raft, ground, house, feed, INK, CREAM };
})(this);
