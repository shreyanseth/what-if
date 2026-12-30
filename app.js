'use strict';
{
const $ = id => document.getElementById(id);
const cv = $('view'), c = cv.getContext('2d'), TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { a = hex(a); b = hex(b); return '#' + a.map((v, i) => Math.round(lerp(v, b[i], t)).toString(16).padStart(2, '0')).join(''); };
const num = (v, d = 0) => v.toLocaleString('en', { maximumFractionDigits: d, minimumFractionDigits: d });
const short = v => v.toLocaleString('en', { maximumFractionDigits: 1 });
const sig = v => v >= 100 ? num(v) : v >= 10 ? num(v, 1) : num(v, 2);

/* Physics */
const G = 9.81, JUMP_SPEED = Math.sqrt(2 * G * 0.45), LIFT_DAY = 1.407;
const jump = g => ({ height: 0.45 / g, air: 2 * JUMP_SPEED / (G * g), fall: Math.sqrt(20 / (G * g)) });
const moon = d => ({ pull: 1 / d ** 3, size: 1 / d, month: 27.3 * d ** 1.5 });
const spin = t => ({ speed: 40075 / t, cancel: (LIFT_DAY / t) ** 2, scale: 60 * (1 - (LIFT_DAY / t) ** 2) / (1 - (LIFT_DAY / 24) ** 2) });
const metres = m => m < 1 ? num(m * 100) + ' cm' : num(m, 1) + ' m';

const scenes = {
  gravity: {
    label: 'Gravity', min: 0.1, max: 3, start: 0.38,
    presets: [['Moon', 0.165], ['Mars', 0.38], ['Earth', 1], ['Jupiter', 2.53]],
    show: v => num(v, 2) + ' g',
    title: v => Math.abs(v - 1) < 0.015 ? 'What if gravity stayed just as it is?' : v < 1 ? `What if gravity were ${num(v * 100)}% as strong?` : `What if gravity were ${short(v)} times stronger?`,
    story: v => v < 0.25 ? 'Every hop becomes a slow flight. Flick a ball and watch how long it takes to land.' : v < 0.85 ? 'You could clear obstacles that stop you on Earth, and thrown balls hang in the air.' : v < 1.2 ? 'This is home. A decent jump lifts you about 45 cm and is over in a blink.' : v < 2 ? 'Your legs have to work harder, and everything you drop hits the ground sooner.' : 'You would barely leave the ground, and simply standing up would be exhausting.',
    facts: v => { const j = jump(v); return [[metres(j.height), 'jump height'], [num(j.air, 1) + ' s', 'time in the air'], [num(60 * v) + ' kg', 'how heavy 60 kg feels']]; }
  },
  moon: {
    label: 'Distance to the Moon', min: 0.1, max: 2, start: 0.3,
    presets: [['10× closer', 0.1], ['Half', 0.5], ['Today', 1], ['Double', 2]],
    show: v => num(Math.round(384.4 * v)) + ',000 km',
    title: v => Math.abs(v - 1) < 0.015 ? 'What if the Moon stayed where it is?' : v < 1 ? `What if the Moon were ${short(1 / v)} times closer?` : `What if the Moon were ${short(v)} times farther away?`,
    story: v => v < 0.2 ? 'The Moon fills the sky, and the sea would sweep far inland with every tide.' : v < 0.7 ? 'Moonlit nights get much brighter, and low-lying coasts flood again and again.' : v < 1.25 ? 'This is our Moon: far enough away that about 30 Earths would fit in the gap.' : 'Nights grow darker and tides shrink, leaving mostly the ones raised by the Sun.',
    facts: v => { const m = moon(v); return [[sig(m.pull) + '×', 'tidal pull'], [sig(m.size) + '×', 'size in the sky'], [num(m.month, 1) + ' days', 'to orbit Earth']]; }
  },
  spin: {
    label: 'Length of a day', min: 1.3, max: 48, start: 6,
    presets: [['Lift-off', 1.4], ['Jupiter', 9.9], ['Today', 24], ['Double', 48]],
    show: v => short(v) + ' h',
    title: v => Math.abs(v - 24) < 0.4 ? 'What if a day stayed 24 hours long?' : `What if a day lasted ${short(v)} hours?`,
    story: v => v <= LIFT_DAY ? 'At the equator, spin has beaten gravity. Anything not tied down floats away.' : v < 4 ? 'Everyone at the equator feels strangely light, and the Sun races across the sky.' : v < 20 ? 'Sunrise comes around sooner, and winds and storms would twist into tighter bands.' : v < 28 ? 'This is our day. The equator is already moving faster than a passenger jet.' : 'Long afternoons bake the ground, and long nights give it time to turn cold.',
    facts: v => { const s = spin(v); return [[num(s.speed) + ' km/h', 'speed at the equator'], [num(Math.max(0, s.scale), 1) + ' kg', 'scale reading for 60 kg'], [num(24 / v, 1), 'sunrises every 24 hours']]; }
  }
};

/* State and controls */
let name = 'gravity', value = 0.38, paused = matchMedia('(prefers-reduced-motion:reduce)').matches;
let W = 0, H = 0, ground = 0, top = 0, clock = 0, last = 0;
const S = () => scenes[name];
const toPos = v => 1000 * Math.log(v / S().min) / Math.log(S().max / S().min);
const fromPos = p => S().min * (S().max / S().min) ** (p / 1000);

const refresh = () => {
  const s = S(), p = toPos(value);
  $('dial').value = p; $('dial').style.setProperty('--p', p / 10 + '%');
  $('dial').setAttribute('aria-valuetext', s.show(value));
  $('dial-value').textContent = s.show(value);
  $('title').textContent = s.title(value);
  $('story').textContent = s.story(value);
  $('facts').innerHTML = s.facts(value).map(([a, b]) => `<div><dt>${b}</dt><dd>${a.replace(/ (\S+)$/, ' <small>$1</small>')}</dd></div>`).join('');
  for (const b of $('presets').children) b.setAttribute('aria-pressed', Math.abs(b.dataset.v / value - 1) < 0.005);
  $('pause').textContent = paused ? 'Play' : 'Pause';
};
const setValue = v => {
  value = clamp(v, S().min, S().max); refresh();
  clearTimeout(setValue.t);
  setValue.t = setTimeout(() => { try { history.replaceState(null, '', `#${name}=${+value.toFixed(3)}`); } catch {} }, 250);
};
const setScene = (n, v) => {
  name = n; const s = S();
  $('dial-label').textContent = s.label;
  $('presets').innerHTML = s.presets.map(([t, x]) => `<button data-v="${x}">${t}</button>`).join('');
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-pressed', b.dataset.scene === n));
  $('throw').hidden = n !== 'gravity';
  setValue(v || s.start); measure();
};
const fromHash = () => {
  const [n, v] = location.hash.slice(1).split('=');
  Object.hasOwn(scenes, n) ? setScene(n, parseFloat(v) || 0) : setScene('gravity');
};

/* Drawing helpers */
const blob = (x, y, rx, ry, col, rot = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); c.fill(); };
const box = (x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const shape = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); };
const limb = (pts, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(...pts[0]); pts.length > 2 ? c.quadraticCurveTo(...pts[1], ...pts[2]) : c.lineTo(...pts[1]); c.stroke(); };
const sky = (a, b, h = H) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H); };
const hills = (y, amp, len, off, col) => {
  c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= W + 12; x += 12) c.lineTo(x, y - amp * (0.6 * Math.sin(x / len + off) + 0.4 * Math.sin(x / len * 2.3 + off * 3)));
  c.lineTo(W + 12, H); c.fill();
};
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const starList = Array.from({ length: 150 }, () => [rnd(), rnd(), 0.6 + rnd() * 1.3]);
const stars = (alpha, shift = 0) => { c.globalAlpha = clamp(alpha, 0, 1); for (const [x, y, r] of starList) blob((x + shift) % 1 * W, y * ground, r, r, '#fff'); c.globalAlpha = 1; };

/* A person; m is pixels per metre, (x, y) is the point under the feet */
const person = (x, y, m, lift, tilt = 0) => {
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(m, m);
  const skin = '#8d5638', suit = '#f0503c', dark = '#b83224', leg = '#20384a';
  limb([[-0.1, -0.78], [-0.2 - lift * 0.12, -0.45], [-0.13 - lift * 0.18, -0.06 - lift * 0.14]], 0.17, leg);
  limb([[0.1, -0.78], [0.2 + lift * 0.2, -0.5], [0.13 + lift * 0.05, -0.06]], 0.17, '#2c4b61');
  box(-0.25 - lift * 0.18, -0.09 - lift * 0.14, 0.27, 0.1, '#fff', 0.04); box(0.05 + lift * 0.05, -0.09, 0.27, 0.1, '#fff', 0.04);
  limb([[-0.2, -1.24], [-0.38, -1.1 - lift * 0.25], [-0.36 - lift * 0.1, -0.84 - lift * 0.85]], 0.13, dark);
  box(-0.25, -1.36, 0.5, 0.66, suit, 0.17); box(0.08, -1.36, 0.17, 0.66, dark, 0.12);
  limb([[0.2, -1.24], [0.38, -1.1 - lift * 0.25], [0.36 + lift * 0.1, -0.84 - lift * 0.85]], 0.13, suit);
  blob(-0.36 - lift * 0.1, -0.84 - lift * 0.85, 0.075, 0.075, skin); blob(0.36 + lift * 0.1, -0.84 - lift * 0.85, 0.075, 0.075, skin);
  blob(0, -1.56, 0.2, 0.22, skin);
  c.fillStyle = '#1b1512'; c.beginPath(); c.ellipse(0, -1.61, 0.215, 0.19, 0, Math.PI * 0.95, TAU * 1.02); c.fill();
  blob(-0.07, -1.55, 0.024, 0.03, '#1b1512'); blob(0.08, -1.55, 0.024, 0.03, '#1b1512');
  c.strokeStyle = '#fff'; c.lineWidth = 0.028; c.beginPath(); c.arc(0.005, -1.49, 0.065, 0.2, Math.PI - 0.2); c.stroke();
  c.restore();
};

/* Gravity */
const looks = [ // [g, sky top, sky low, far, mid, ground, star strength]
  [0.165, '#0c1420', '#34465a', '#5c6b7a', '#7d8a96', '#a8b2ba', 1],
  [0.38, '#a34a2a', '#f4b57c', '#cf7d4e', '#b85f36', '#96431f', 0],
  [1, '#1f80c2', '#c4ebfa', '#8ccbd0', '#5fae7c', '#3c9150', 0],
  [2.53, '#7c3020', '#f0c08a', '#d29260', '#a85a38', '#6d2e20', 0]
];
const lookAt = g => {
  let i = 0; while (i < 2 && g > looks[i + 1][0]) i++;
  const a = looks[i], b = looks[i + 1], t = clamp(Math.log(g / a[0]) / Math.log(b[0] / a[0]), 0, 1);
  return a.map((v, k) => k && k < 6 ? mix(v, b[k], t) : lerp(v, b[k], t));
};
let balls = [], hop = { y: 0, v: 0, rest: 0.4 };
const kinds = [['#ffffff', '#f0503c'], ['#ffd23f', '#d99a10'], ['#2e6fd8', '#a9ccff'], ['#f58ab0', '#ffffff']];
const metre = () => (ground - top) / (W < 640 ? 4 : 5);
const addBall = (x, y, vx, vy) => { balls.push({ x, y, vx, vy, r: 0.16 + Math.random() * 0.12, a: 0, k: kinds[Math.floor(Math.random() * 4)] }); if (balls.length > 40) balls.shift(); };
const stepGravity = dt => {
  const g = G * value, wide = W / metre();
  if (hop.y > 0 || hop.v > 0) { hop.y += hop.v * dt - g * dt * dt / 2; hop.v -= g * dt; if (hop.y <= 0) hop = { y: 0, v: 0, rest: 0.7 }; }
  else if ((hop.rest -= dt) < 0) hop.v = JUMP_SPEED;
  for (const b of balls) {
    b.x += b.vx * dt; b.y += b.vy * dt - g * dt * dt / 2; b.vy -= g * dt; b.a += b.vx / b.r * dt;
    if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) < 0.35 ? 0 : Math.abs(b.vy) * 0.72; b.vx *= 0.985; }
    if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.8; }
    if (b.x > wide - b.r) { b.x = wide - b.r; b.vx = -Math.abs(b.vx) * 0.8; }
  }
  for (let i = 0; i < balls.length; i++) for (let j = 0; j < i; j++) {
    const p = balls[i], q = balls[j], dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 0.001, gap = p.r + q.r - d;
    if (gap <= 0) continue;
    const nx = dx / d, ny = dy / d, v = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
    p.x += nx * gap / 2; p.y += ny * gap / 2; q.x -= nx * gap / 2; q.y -= ny * gap / 2;
    if (v < 0) { p.vx -= v * nx * 0.85; p.vy -= v * ny * 0.85; q.vx += v * nx * 0.85; q.vy += v * ny * 0.85; }
  }
};
const drawGravity = () => {
  const k = lookAt(value), m = metre(), px = W * (W < 640 ? 0.5 : 0.6);
  sky(k[1], k[2], ground); stars(k[6]);
  const sx = W * 0.86, sr = Math.min(W, H) * 0.075, sy = W < 1000 ? top + sr * 1.8 : top * 0.85 + 30;
  c.globalAlpha = 0.16; blob(sx, sy, sr * 1.7, sr * 1.7, '#fff'); c.globalAlpha = 1; blob(sx, sy, sr, sr, '#fff6dc');
  hills(ground - m * 1.15, m * 0.55, W / 7 + 60, 1.2, k[3]);
  hills(ground - m * 0.45, m * 0.3, W / 10 + 50, 4, k[4]);
  c.fillStyle = k[5]; c.fillRect(0, ground - m * 0.12, W, H);
  c.globalAlpha = 0.12; for (let i = 0; i < 12; i++) blob(((i * 0.618) % 1) * W, ground + 24 + (i * 37) % Math.max(40, H - ground), 26 + i % 4 * 12, 6 + i % 3 * 2, '#000'); c.globalAlpha = 1;
  // height ruler
  const rx = px - m * 1.05; c.font = '600 14px Figtree,sans-serif'; c.textAlign = 'right';
  c.fillStyle = '#fff'; c.fillRect(rx, ground - m * 3, 3, m * 3);
  for (let i = 0; i <= 6; i++) { c.fillRect(rx - (i % 2 ? 6 : 12), ground - i * m / 2 - 1, i % 2 ? 6 : 12, 3); if (i && !(i % 2)) c.fillText(i / 2 + ' m', rx - 18, ground - i * m / 2 + 5); }
  const top1 = jump(value).height; c.setLineDash([6, 7]); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(rx, ground - top1 * m); c.lineTo(px + m * 0.8, ground - top1 * m); c.stroke(); c.setLineDash([]);
  c.globalAlpha = 0.28; const sh = 1 / (1 + hop.y * 0.5); blob(px, ground + 3, m * 0.42 * sh, m * 0.07 * sh, '#000');
  for (const b of balls) { const s = 1 / (1 + b.y * 0.4); blob(b.x * m, ground + 3, b.r * m * s, b.r * m * 0.2 * s, '#000'); } c.globalAlpha = 1;
  person(px, ground - hop.y * m, m, hop.y > 0 ? clamp(hop.y * 5, 0, 1) : 0);
  for (const b of balls) {
    const x = b.x * m, y = ground - b.y * m, r = b.r * m;
    c.save(); c.translate(x, y); c.rotate(b.a); blob(0, 0, r, r, b.k[0]); c.fillStyle = b.k[1];
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, i * TAU / 3, i * TAU / 3 + TAU / 6); c.fill(); }
    c.restore(); c.globalAlpha = 0.18; c.fillStyle = '#000'; c.beginPath(); c.arc(x, y, r, 0.1, 2.2); c.fill(); c.globalAlpha = 1;
  }
};

/* Moon */
const house = (x, y, w, h, wall, roof) => {
  box(x, y - h, w, h + 60, wall); c.globalAlpha = 0.15; box(x + w * 0.62, y - h, w * 0.38, h + 60, '#000'); c.globalAlpha = 1;
  shape([[x - w * 0.1, y - h], [x + w / 2, y - h - w * 0.5], [x + w * 1.1, y - h]], roof);
  box(x + w * 0.16, y - h * 0.75, w * 0.24, w * 0.28, '#ffe08a', 2); box(x + w * 0.6, y - h * 0.75, w * 0.24, w * 0.28, '#ffe08a', 2);
};
const drawMoon = () => {
  const m = moon(value), u = Math.min(W, H * 1.2), bright = clamp(Math.log10(m.size + 1), 0, 1);
  sky(mix('#04202b', '#0b4252', bright), mix('#14596a', '#5fb0ae', bright), ground); stars(1 - bright * 0.5);
  const mx = W * (W < 640 ? 0.42 : 0.55), my = lerp(top, ground, W < 640 ? 0.25 : 0.12), r = u * 0.021 / value;
  c.globalAlpha = 0.09; blob(mx, my, r * 1.35 + 14, r * 1.35 + 14, '#fff'); c.globalAlpha = 1;
  c.save(); c.beginPath(); c.arc(mx, my, r, 0, TAU); c.clip();
  c.fillStyle = '#f3ecd6'; c.fillRect(mx - r, my - r, 2 * r, 2 * r);
  for (const [x, y, s] of [[-.35, -.3, .27], [.12, -.45, .16], [.3, .05, .25], [-.2, .35, .2], [-.6, .15, .12], [.45, .5, .13], [.05, .02, .09]]) { blob(mx + x * r, my + y * r, s * r, s * r * 0.92, '#d5ccb2'); blob(mx + (x + .02) * r, my + (y + .025) * r, s * r * 0.86, s * r * 0.78, '#dfd7bf'); }
  c.globalAlpha = 0.16; c.fillStyle = '#0b4252'; c.beginPath(); c.arc(mx, my, r, 0, TAU); c.arc(mx - r * 0.28, my - r * 0.2, r * 1.03, 0, TAU, true); c.fill(); c.restore(); c.globalAlpha = 1;
  const base = ground - 20, amp = Math.min((ground - top) * 0.36, 7 * m.pull ** 0.42), tide = Math.sin(clock * 0.9), sea = base - amp * tide;
  const horizon = base - (ground - top) * 0.3;
  c.fillStyle = '#16606e'; c.fillRect(0, horizon, W, H);
  c.fillStyle = '#f3ecd6'; for (let i = 0; i < 11; i++) { const w = (r * 0.9 + 18) * (0.45 + 0.55 * Math.abs(Math.sin(i * 2.1 + clock * 0.8))); c.globalAlpha = 0.5 - i * 0.03; c.fillRect(mx - w / 2, horizon + 5 + i * (i * 1.1 + 5), w, 2 + i * 0.3); } c.globalAlpha = 1;
  // coast, rising to the right
  const s = clamp(W / 1100, 0.55, 1.15), L = W * (W < 640 ? 0.36 : 0.52), at = t => base + 34 - (ground - top) * 0.42 * t ** 1.5;
  const X = t => L + (W - L) * t;
  c.fillStyle = '#c9a56b'; c.beginPath(); c.moveTo(L - W * 0.22, H); c.quadraticCurveTo(L, base + 40, X(0.3), at(0.3) + 6); c.lineTo(W, at(0.75)); c.lineTo(W, H); c.fill();
  c.fillStyle = '#1d5a4a'; c.beginPath(); c.moveTo(X(0.1), H); c.lineTo(X(0.12), at(0.12) + 12); for (let t = 0.14; t <= 1.02; t += 0.04) c.lineTo(X(t), at(t)); c.lineTo(W + 2, at(1)); c.lineTo(W + 2, H); c.fill();
  house(X(0.2), at(0.24), 54 * s, 42 * s, '#e9e2d0', '#c8452f'); house(X(0.38), at(0.42), 62 * s, 54 * s, '#f0b95b', '#7f3524'); house(X(0.57), at(0.61), 56 * s, 46 * s, '#d8e6e3', '#30586b');
  const lx = X(0.84), ly = at(0.84) + 8, lh = 150 * s;
  c.globalAlpha = 0.16; shape([[lx, ly - lh - 12 * s], [0, ly - lh - 130 * s], [0, ly - lh + 50 * s]], '#fff3b8'); c.globalAlpha = 1;
  shape([[lx - 20 * s, ly + 20], [lx - 13 * s, ly - lh], [lx + 13 * s, ly - lh], [lx + 20 * s, ly + 20]], '#fff');
  for (const f of [0.15, 0.55]) shape([[lx - (19 - f * 7) * s, ly - lh * f], [lx - (17.6 - f * 7) * s, ly - lh * (f + 0.2)], [lx + (17.6 - f * 7) * s, ly - lh * (f + 0.2)], [lx + (19 - f * 7) * s, ly - lh * f]], '#d93c29');
  c.globalAlpha = 0.14; shape([[lx + 5 * s, ly + 20], [lx + 4 * s, ly - lh], [lx + 13 * s, ly - lh], [lx + 20 * s, ly + 20]], '#000'); c.globalAlpha = 1;
  box(lx - 17 * s, ly - lh - 4 * s, 34 * s, 5 * s, '#14313c'); box(lx - 9 * s, ly - lh - 22 * s, 18 * s, 18 * s, '#ffe58f'); shape([[lx - 13 * s, ly - lh - 22 * s], [lx, ly - lh - 38 * s], [lx + 13 * s, ly - lh - 22 * s]], '#d93c29');
  // boat, then the front water
  const wave = x => sea + Math.sin(x / 70 + clock * 1.6) * 4 + Math.sin(x / 31 - clock * 1.1) * 2, bx = W * 0.2, by = wave(bx) + 5;
  c.save(); c.translate(bx, by); c.rotate(Math.sin(clock * 1.4) * 0.06); c.scale(s * 1.3, s * 1.3);
  box(-2, -74, 4, 66, '#5b3524'); shape([[5, -72], [42, -18], [5, -14]], '#fff'); shape([[-5, -64], [-30, -18], [-5, -14]], '#f3cf9a');
  c.fillStyle = '#d93c29'; c.beginPath(); c.moveTo(-42, -10); c.lineTo(46, -10); c.quadraticCurveTo(34, 14, 10, 14); c.lineTo(-16, 14); c.quadraticCurveTo(-36, 12, -42, -10); c.fill(); c.restore();
  c.globalAlpha = 0.9; const g = c.createLinearGradient(0, sea, 0, H); g.addColorStop(0, '#1f8790'); g.addColorStop(1, '#073440'); c.fillStyle = g;
  c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 10; x += 10) c.lineTo(x, wave(x)); c.lineTo(W + 10, H); c.fill();
  c.globalAlpha = 0.6; c.strokeStyle = '#d9f5ee'; c.lineWidth = 2.5; c.beginPath(); for (let x = 0; x <= W + 10; x += 10) c.lineTo(x, wave(x)); c.stroke(); c.globalAlpha = 1;
};

/* Spin */
let phase = 0.13, floatY = 0;
const tree = (x, y, s, col, trunk) => { limb([[x, y], [x + 4 * s, y - 40 * s], [x - 2 * s, y - 80 * s]], 9 * s, trunk); limb([[x + 1 * s, y - 45 * s], [x + 22 * s, y - 60 * s], [x + 34 * s, y - 86 * s]], 5 * s, trunk); blob(x, y - 92 * s, 66 * s, 17 * s, col); blob(x + 26 * s, y - 104 * s, 50 * s, 14 * s, col); };
const elephant = (x, y, s, tilt) => {
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s); const a = '#7e8a92', d = '#626e77';
  for (const [lx, k] of [[-38, d], [22, d], [-54, a], [36, a]]) box(lx, -46, 21, 46, k, 6);
  limb([[-62, -84], [-80, -70], [-76, -46]], 5, d);
  blob(0, -80, 66, 45, a); blob(66, -96, 32, 32, a); limb([[90, -88], [112, -52], [98, -22]], 14, a); limb([[80, -74], [92, -62], [104, -66]], 6, '#fff');
  blob(48, -94, 23, 31, d, 0.15); blob(80, -104, 3, 3.6, '#14212b'); c.restore();
};
const stepSpin = dt => {
  phase = (phase + dt / (3.8 * value ** 0.6)) % 1; // softened so short days never flash
  const goal = value <= LIFT_DAY ? 1 : 0; floatY += (goal - floatY) * Math.min(1, dt * (goal ? 0.5 : 2.2));
};
const drawSpin = () => {
  const a = phase * TAU, up = Math.sin(a), day = clamp(up * 2.2 + 0.35, 0, 1), dusk = clamp(1 - Math.abs(up) * 2.6, 0, 1), dim = 1 - day;
  sky(mix(mix('#081826', '#1f7db8', day), '#27506f', dusk * 0.6), mix(mix('#1b3c50', '#bfe6ee', day), '#ff8f5a', dusk), ground);
  stars(1 - day * 1.4, phase);
  const hz = ground - (ground - top) * 0.16, cx = W * 0.5, rx = W * 0.46, R = Math.min(W, H) * 0.06, ry = Math.max(60, hz - top - R * 1.8);
  const sx = cx - Math.cos(a) * rx, sy = hz - up * ry;
  c.globalAlpha = 0.18; blob(sx, sy, R * 1.7, R * 1.7, '#fff'); c.globalAlpha = 1; blob(sx, sy, R, R, mix('#fff3c4', '#ffb347', dusk));
  blob(cx + Math.cos(a) * rx, hz + up * ry, R * 0.6, R * 0.6, '#e6ebe8');
  const n = col => mix(col, '#0d2030', dim * 0.72), s = clamp(W / 1200, 0.5, 1.15);
  hills(hz + 6, 16, W / 8 + 50, 2, n('#b98a4c'));
  tree(W * 0.1, hz + 26, s * 0.8, n('#5f7d34'), n('#5b3a24')); tree(W * 0.9, hz + 30, s, n('#5f7d34'), n('#5b3a24')); tree(W * 0.36, hz + 14, s * 0.5, n('#6f8a40'), n('#5b3a24'));
  hills(hz + 34, 7, W / 6 + 40, 5, n('#d9a552'));
  c.fillStyle = n('#c08a3c'); c.fillRect(0, ground - 14, W, H);
  c.globalAlpha = 0.2; for (let i = 0; i < 14; i++) blob(((i * 0.618) % 1) * W, ground + 14 + (i * 31) % Math.max(30, H - ground), 30, 4, '#5a3410'); c.globalAlpha = 1;
  const m = (ground - top) / 3.9, rise = (ground - top) * 0.42 * floatY, bob = k => Math.sin(clock * 0.9 + k) * 9 * floatY, px = W * (W < 640 ? 0.3 : 0.4), ex = W * (W < 640 ? 0.68 : 0.64), es = m / 62;
  c.globalAlpha = 0.25 * (1 - floatY * 0.6); blob(ex, ground + 4, 78 * es, 9 * es, '#000'); blob(px, ground + 10, m * 0.5, m * 0.07, '#000'); c.globalAlpha = 1;
  elephant(ex, ground + 4 - rise * 0.7 + bob(2), es, floatY * 0.22 + bob(1) * 0.004);
  // scale: the needle follows the real reading
  box(px - m * 0.45, ground - 6, m * 0.9, 16, '#20384a', 5); box(px - m * 0.16, ground - 2, m * 0.32, 8, '#fff', 3);
  c.fillStyle = '#d93c29'; c.fillRect(px - m * 0.15 + m * 0.29 * clamp(spin(value).scale / 61, 0, 1), ground - 2, 2.5, 8);
  person(px, ground - 6 - rise + bob(0), m, floatY, -floatY * 0.3);
  for (let i = 0; i < 5; i++) { const x = W * (0.12 + i * 0.19), q = (7 + i % 3 * 4) * s; blob(x, ground + 6 + i % 2 * 10 - rise * (0.4 + i * 0.22) + bob(i * 1.7), q * 1.3, q, n('#8a6236'), floatY * i); }
};

/* Loop */
const draws = { gravity: drawGravity, moon: drawMoon, spin: drawSpin }, steps = { gravity: stepGravity, moon() {}, spin: stepSpin };
function measure() {
  const dpr = Math.min(devicePixelRatio || 1, 2), st = $('stage'); W = st.clientWidth; H = st.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  ground = $('dock').offsetTop - (W < 640 ? 34 : 52); top = Math.min($('ask').offsetTop + $('ask').offsetHeight, ground - 180);
}
const frame = now => {
  const dt = Math.min((now - last) / 1000, 0.033); last = now;
  if (!paused) { clock += dt; steps[name](dt); }
  draws[name](); requestAnimationFrame(frame);
};

/* Input */
$('dial').addEventListener('input', e => setValue(fromPos(+e.target.value)));
$('presets').addEventListener('click', e => e.target.dataset.v && setValue(+e.target.dataset.v));
document.querySelector('nav').addEventListener('click', e => e.target.dataset.scene && setScene(e.target.dataset.scene));
$('pause').addEventListener('click', () => { paused = !paused; refresh(); });
$('throw').addEventListener('click', () => { if (paused) { paused = false; refresh(); } addBall(0.4, 1.2, 2 + Math.random() * 2.5, 3 + Math.random() * 1.5); });
$('share').addEventListener('click', async () => {
  const url = `${location.href.split('#')[0]}#${name}=${+value.toFixed(3)}`;
  try { await navigator.clipboard.writeText(url); $('share').textContent = 'Copied'; } catch { prompt('Copy this link', url); }
  setTimeout(() => $('share').textContent = 'Copy link', 1600);
});
let grab = null;
cv.addEventListener('pointerdown', e => { grab = { x: e.offsetX, y: e.offsetY, t: e.timeStamp, v: value }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { if (grab && name === 'moon') setValue(grab.v * Math.exp((grab.x - e.offsetX) / 300)); });
cv.addEventListener('pointerup', e => {
  if (grab && name === 'gravity') {
    const m = metre(), t = Math.max(0.05, (e.timeStamp - grab.t) / 1000);
    addBall(e.offsetX / m, Math.max(0.3, (ground - e.offsetY) / m), clamp((e.offsetX - grab.x) / m / t, -9, 9), clamp((grab.y - e.offsetY) / m / t, -9, 9));
  }
  grab = null;
});
cv.addEventListener('pointercancel', () => grab = null);
addEventListener('hashchange', fromHash);
new ResizeObserver(measure).observe($('stage')); new ResizeObserver(measure).observe($('ask')); new ResizeObserver(measure).observe($('dock'));
fromHash();
[[1.2, 2.4, 1.2], [2.2, 3, -0.6], [3, 1.6, 0.9]].forEach(([x, y, v]) => addBall(x, y, v, 0));
requestAnimationFrame(frame);
}
