// Draws a cat from a small skeleton. A pose is a set of joint positions, so any pose
// can melt into any other. (0, 0) is the floor under the cat, and it faces right.

const INK = '#4b3830';
const TAU = Math.PI * 2;

// body: hip and chest circles. fx: front feet, bx: back feet. tuck: legs folded away.
const STAND = { hx: -30, hy: -44, hr: 23, cx: 27, cy: -46, cr: 22, x: 50, y: -78, tilt: 0, f1: 24, f2: 38, b1: -40, b2: -26, lift1: 0, lift2: 0, reach: 0, tuck: 0, tail: 1, curl: 0.5, puff: 0, eyes: 1, wide: 0, ears: 0, happy: 0, mouth: 0, gait: 0, squash: 0, haunch: 0 };
const SIT = { ...STAND, hx: -12, hy: -28, hr: 29, cx: 5, cy: -60, cr: 20, x: 11, y: -96, f1: 8, f2: 23, b1: -4, b2: 10, tail: 0, curl: 0.6, haunch: 1 };
const POSES = {
  sit: SIT,
  walk: { ...STAND, gait: 13 },
  run: { ...STAND, hy: -40, cy: -42, x: 58, y: -66, gait: 27, ears: 0.35, wide: 0.5, tail: 0.6 },
  flee: { ...STAND, hy: -50, cy: -48, hr: 24, x: 54, y: -68, gait: 28, ears: 1, wide: 1, tail: 1.1, puff: 1 },
  sleep: { ...SIT, hx: -20, hy: -25, hr: 27, cx: 16, cy: -22, cr: 23, x: 39, y: -25, tilt: 0.2, tuck: 1, eyes: 0, tail: -0.6, curl: 1, haunch: 0.6 },
  loaf: { ...SIT, hx: -20, hy: -26, hr: 27, cx: 16, cy: -27, cr: 25, x: 30, y: -60, tuck: 1, eyes: 0.6, tail: -0.9, curl: 0.2, haunch: 0.5 },
  eat: { ...STAND, hy: -44, cy: -36, x: 58, y: -30, tilt: 0.35, eyes: 0.35 },
  sniff: { ...STAND, cy: -40, x: 63, y: -44, tilt: 0.2, tail: 0.8 },
  paw: { ...SIT, x: 16, tilt: 0.08, eyes: 0.6, tail: 0.15 },
  bat: { ...STAND, hy: -46, cy: -34, x: 52, y: -56, wide: 0.8, tail: 1 },
  groom: { ...SIT, x: 20, y: -84, tilt: 0.35, eyes: 0, reach: 0.8 },
  love: { ...SIT, x: 18, y: -93, tilt: 0.15, eyes: 0, happy: 1 },
  scared: { ...SIT, hx: -14, hy: -26, cy: -46, x: 12, y: -72, ears: 1, wide: 1, puff: 0.7, tail: -0.4 },
  smug: { ...SIT, y: -98, tilt: -0.08, eyes: 0.4, happy: 0.3 },
  ask: { ...SIT, y: -98, wide: 0.7, tail: 0.3 },
  stretch: { ...STAND, hx: -32, hy: -54, cx: 26, cy: -22, x: 50, y: -40, tilt: -0.2, f1: 62, f2: 74, eyes: 0, mouth: 1, tail: 1.3 },
  crouch: { ...STAND, hy: -32, cy: -28, x: 48, y: -50, wide: 0.6 },
  leap: { ...STAND, hy: -46, cy: -58, x: 54, y: -86, f1: 58, f2: 68, b1: -66, b2: -56, lift1: 34, lift2: 8, tail: 0.4 },
};

// Paint texture that is laid over every coat.
let coat = null;
function coatPattern(g) {
  if (coat) return coat;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const p = c.getContext('2d');
  let s = 11;
  const r = () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 70; i++) {
    const x = r() * 256, y = r() * 256, size = 14 + r() * 38, dark = r() < 0.55;
    for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) {
      const b = p.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, size);
      b.addColorStop(0, dark ? '#5a302018' : '#fffbe820'); b.addColorStop(0.75, dark ? '#5a302014' : '#fffbe814'); b.addColorStop(1, '#5a302000');
      p.fillStyle = b; p.fillRect(0, 0, 256, 256);
    }
  }
  for (let i = 0; i < 1500; i++) { p.fillStyle = r() < 0.5 ? '#4a302014' : '#fff8e61c'; p.fillRect(r() * 256, r() * 256, 1.4, 1.4); }
  coat = g.createPattern(c, 'repeat');
  return coat;
}

const mix = (a, b, k) => a + (b - a) * k;
function tint(hex, amount) { // negative is darker
  const n = parseInt(hex.slice(1), 16);
  const to = amount < 0 ? [60, 30, 40] : [255, 250, 235];
  const k = Math.abs(amount);
  return `rgb(${[16, 8, 0].map((sh, i) => Math.round(mix((n >> sh) & 255, to[i], k))).join(',')})`;
}

const BUILDS = { round: { fat: 1.17, head: 1.04, leg: 14 }, scruffy: { fat: 1.02, head: 1, leg: 13 }, sleek: { fat: 0.88, head: 0.95, leg: 11 } };

export class CatFigure {
  constructor(def, offset) {
    this.def = def;
    this.build = BUILDS[def.build] ?? BUILDS.scruffy;
    this.p = { ...SIT };
    this.stride = 0;
    this.offset = offset * 3.7; // so cats do not blink together
    this.dark = tint(def.fur, -0.28);
    this.light = def.pattern === 'socks' ? def.patches : tint(def.fur, 0.45);
    this.sock = def.pattern === 'socks' ? def.patches : def.fur;
    this.tailColor = def.pattern === 'patches' || def.pattern === 'stripes' ? def.patches : def.fur;
    this.markLine = def.pattern === 'socks' ? '#2b2838' : INK;
  }

  // Moves the skeleton towards a pose. Small habits are added on top.
  update(pose, dt, t, speed = 1) {
    const target = { ...(POSES[pose] ?? SIT) };
    const now = t + this.offset;
    const wave = (f, a = 1) => Math.sin(now * f) * a;
    const every = (gap, length, shift = 0) => { const k = ((now + shift) % gap) / length; return k < 1 ? Math.sin(k * Math.PI) : 0; };
    this.breath = wave(pose === 'sleep' ? 1.7 : 2.4, pose === 'sleep' ? 1.6 : 0.7);
    if (pose === 'eat') { target.y += wave(8, 4); target.mouth = 0.25 + wave(16, 0.25); }
    if (pose === 'sniff') { target.x += wave(3, 5); target.y += wave(11, 1.5); }
    if (pose === 'groom') { target.y += wave(5.5, 5); target.x += wave(5.5, 3); }
    if (pose === 'paw') { const tap = Math.max(0, Math.sin(now * 3.2)); target.reach = 0.35 + tap ** 4 * 1.2; }
    if (pose === 'bat') { target.reach = Math.max(0, wave(6)); target.x += wave(3, 4); target.squash = wave(6, 0.03); }
    if (pose === 'scared') { target.x += wave(48, 1.2); }
    if (pose === 'love') { target.tilt += wave(4, 0.13); target.x += wave(4, 4); }
    if (pose === 'ask') { target.tilt = wave(1.3, 0.2); target.reach = every(3.4, 1) * 1.1; target.mouth = every(3.4, 0.5, 1.4) * 0.8; }
    if (pose === 'sit' || pose === 'loaf') { target.x += wave(0.6, 4); target.tilt += every(9, 1.8) * 0.22; target.mouth = every(23, 1.5) * 0.9; if (target.mouth > 0.3) target.eyes = 0; }
    const ease = 1 - Math.exp(-dt * (['leap', 'crouch', 'flee'].includes(pose) ? 22 : pose === 'sleep' ? 5 : 11));
    for (const k in this.p) this.p[k] = mix(this.p[k], target[k], ease);
    this.stride += dt * (target.gait > 20 ? 21 : 9.5) * speed;
    this.blink = (now % 4.1 < 0.14 || (now % 13 > 0.3 && now % 13 < 0.42)) ? 0 : 1;
    this.twitch = every(5.3, 0.35) + every(7.9, 0.25);
    this.swish = wave(this.p.puff > 0.5 ? 22 : pose === 'paw' ? 5 : 1.9);
    this.boil = Math.floor(t * 5); // the pencil line is redrawn a few times a second
  }

  // A loose pencil line: one firm stroke and one faint stroke that wanders.
  line(g, path, width = 2.3) {
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.globalAlpha = 0.9; g.lineWidth = width; g.stroke(path);
    g.save();
    g.translate(Math.sin(this.boil * 2.1) * 0.9, Math.cos(this.boil * 3.3) * 0.9);
    g.globalAlpha = 0.4; g.lineWidth = width * 0.6; g.stroke(path);
    g.restore();
    g.globalAlpha = 1;
  }
  paint(g, path, color, width) {
    g.fillStyle = color; g.fill(path);
    g.fillStyle = coatPattern(g); g.fill(path);
    if (width !== 0) this.line(g, path, width);
  }
  limb(g, path, color, width) {
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = INK; g.lineWidth = width + 4.4; g.stroke(path);
    g.strokeStyle = color; g.lineWidth = width; g.stroke(path);
    g.strokeStyle = coatPattern(g); g.stroke(path);
  }

  leg(g, fromX, fromY, footX, lift, phase, color, back) {
    const { p, build } = this;
    const a = this.stride + phase;
    const x = footX + Math.sin(a) * p.gait;
    const y = -5 - lift - Math.max(0, Math.cos(a)) * p.gait * 0.5;
    const leg = new Path2D();
    leg.moveTo(fromX, fromY);
    leg.quadraticCurveTo(mix(fromX, x, 0.45) + (back ? -7 : 5), mix(fromY, y, 0.55), x, y);
    this.limb(g, leg, color, build.leg);
    const paw = new Path2D();
    paw.ellipse(x + 4, y + 1, build.leg * 0.78, 6, 0, 0, TAU);
    this.paint(g, paw, this.sock, 1.9);
    g.strokeStyle = INK; g.lineWidth = 1.1; g.globalAlpha = 0.7;
    g.beginPath(); g.moveTo(x + 6, y + 1); g.lineTo(x + 7, y + 5); g.moveTo(x + 10, y); g.lineTo(x + 11, y + 4); g.stroke(); g.globalAlpha = 1;
  }

  tail(g) {
    const { p, def } = this;
    const bx = p.hx - p.hr * 0.75, by = p.hy + p.hr * 0.25;
    const up = p.tail, w = this.swish;
    const tail = new Path2D();
    tail.moveTo(bx, by);
    if (up < -0.75) tail.bezierCurveTo(bx - 14, by + 16, bx - 10 + w * 7, by + 44, bx - 4 + w * 13, by + 56); // hangs down
    else if (up < 0) tail.bezierCurveTo(bx - 18, -2, p.hx, 0, p.hx + 34 + w * 2, -7);
    else tail.bezierCurveTo(bx - 28, by + mix(12, -6, up), bx - mix(34, 12, up) + w * 6, by - mix(6, 42, up), bx - mix(26, 24, up) + w * 9, by - mix(20, 60, up));
    if (up < -0.75 && !this.hang) return this.tailLow(g, bx, by);
    this.limb(g, tail, this.tailColor, 10 + p.puff * 11);
    if (def.pattern === 'stripes' && up >= 0) { g.save(); g.setLineDash([5, 9]); g.strokeStyle = this.dark; g.lineCap = 'butt'; g.lineWidth = 9 + p.puff * 11; g.globalAlpha = 0.45; g.stroke(tail); g.restore(); }
  }
  tailLow(g, bx, by) {
    const tail = new Path2D();
    tail.moveTo(bx, by); tail.bezierCurveTo(bx - 20, 0, this.p.hx, 0, this.p.hx + 30 + this.swish * 2, -6);
    this.limb(g, tail, this.tailColor, 10);
  }

  bodyPath(grow = 0) {
    const { p, build } = this;
    const hr = p.hr * build.fat + this.breath + grow, cr = p.cr * (1 + (build.fat - 1) * 0.6) + this.breath * 0.5 + grow;
    const angle = Math.atan2(p.cy - p.hy, p.cx - p.hx);
    const open = Math.acos(Math.max(-1, Math.min(1, (hr - cr) / Math.max(1, Math.hypot(p.cx - p.hx, p.cy - p.hy)))));
    const b = new Path2D();
    b.arc(p.hx, p.hy, hr, angle + open, angle - open + TAU);
    b.arc(p.cx, p.cy, cr, angle - open, angle + open);
    b.closePath();
    return { b, hr, cr, angle, open };
  }

  body(g) {
    const { p, def } = this;
    const { b, hr, cr, angle } = this.bodyPath();
    this.paint(g, b, def.fur, 0);
    g.save();
    g.clip(b);
    const along = (k, up, r, squeeze, color, turn = 0) => { // a patch placed along the back
      const x = mix(p.hx, p.cx, k), y = mix(p.hy, p.cy, k), size = mix(hr, cr, k);
      g.fillStyle = color;
      g.beginPath(); g.ellipse(x + Math.sin(angle) * size * up, y - Math.cos(angle) * size * up, r, r * squeeze, angle + turn, 0, TAU); g.fill();
    };
    if (def.pattern === 'patches') { along(0.02, 0.65, 23, 0.7, def.patches, 0.3); along(0.75, 0.9, 13, 0.7, def.patches, -0.3); }
    if (def.pattern === 'stripes') for (let i = 0; i < 6; i++) along(i / 5 - 0.12, 0.85, 3.4, 5, def.patches, i % 2 ? 0.1 : -0.12);
    // pale chest and belly
    g.globalAlpha = def.pattern === 'socks' ? 1 : 0.75;
    g.fillStyle = this.light;
    g.beginPath(); g.ellipse(p.cx + cr * 0.62, p.cy + cr * 0.45, cr * 0.62, cr * 0.85, 0.2, 0, TAU); g.fill();
    g.globalAlpha = 1;
    // shade under the body
    const low = g.createLinearGradient(0, Math.min(p.hy - hr, p.cy - cr), 0, 0);
    low.addColorStop(0.45, '#4b283000'); low.addColorStop(1, '#4b283052');
    g.fillStyle = low; g.fillRect(-110, -150, 230, 155);
    g.fillStyle = coatPattern(g); g.fill(b);
    // short pencil hairs
    g.strokeStyle = this.dark; g.lineWidth = 1.2; g.globalAlpha = 0.5;
    g.beginPath();
    for (let i = 0; i < 16; i++) { const k = i / 15, s = ((i * 7) % 5) / 5 - 0.4, x = mix(p.hx - hr * 0.7, p.cx + cr * 0.4, k), y = mix(p.hy, p.cy, k) + s * 26; g.moveTo(x, y); g.lineTo(x - 7, y + 3); }
    g.stroke();
    g.restore();
    this.line(g, b);
    if (def.build === 'scruffy') {
      g.strokeStyle = INK; g.lineWidth = 1.9; g.beginPath();
      for (const [k, size] of [[0.12, 5], [0.24, 3.5], [0.78, 4.5]]) { const x = mix(p.hx, p.cx, k) + Math.sin(angle) * mix(hr, cr, k), y = mix(p.hy, p.cy, k) - Math.cos(angle) * mix(hr, cr, k); g.moveTo(x + 4, y); g.quadraticCurveTo(x - 1, y - size, x - 7, y - size); g.quadraticCurveTo(x - 4, y - 1, x - 5, y + 1); }
      g.stroke();
    }
    if (p.haunch > 0.1) { // folded back leg
      g.globalAlpha = p.haunch;
      const h = new Path2D(); h.arc(p.hx + 2, p.hy + 5, hr * 0.66, -1.9, 1.3); this.line(g, h, 1.8); g.globalAlpha = 1;
    }
  }

  head(g) {
    const { p, def, build } = this;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.tilt);
    g.scale(build.head, build.head);
    this.headAt = g.getTransform();
    const flat = p.ears;
    for (const s of [-1, 1]) {
      const pull = s === 1 ? this.twitch * 0.3 : 0;
      const tipX = s * (26 + flat * 13), tipY = -46 + flat * 23 + pull * 14;
      const ear = new Path2D();
      ear.moveTo(s * 31, -6); ear.quadraticCurveTo(s * 32, -28, tipX, tipY); ear.quadraticCurveTo(s * 13, -36, s * 6, -23); ear.closePath();
      this.paint(g, ear, s < 0 && def.pattern === 'patches' ? def.patches : def.fur);
      const inner = new Path2D();
      inner.moveTo(s * 25, -15); inner.quadraticCurveTo(s * 27, -28, mix(tipX, 0, 0.06), tipY + 9); inner.quadraticCurveTo(s * 16, -31, s * 13, -23); inner.closePath();
      this.paint(g, inner, '#e3a09a', 0);
      g.strokeStyle = this.light; g.lineWidth = 1.5; g.beginPath(); g.moveTo(s * 15, -20); g.lineTo(s * 20, -30); g.moveTo(s * 19, -18); g.lineTo(s * 23, -27); g.stroke();
    }
    const face = new Path2D(); // round, with fluffy cheeks
    face.moveTo(0, -27); face.bezierCurveTo(22, -28, 35, -14, 35, 2); face.lineTo(39, 8); face.lineTo(33, 9); face.lineTo(35, 16); face.lineTo(28, 16);
    face.bezierCurveTo(18, 29, -18, 29, -28, 16); face.lineTo(-35, 16); face.lineTo(-33, 9); face.lineTo(-39, 8); face.lineTo(-35, 2); face.bezierCurveTo(-35, -14, -22, -28, 0, -27);
    this.paint(g, face, def.fur, 0);
    g.save(); g.clip(face);
    if (def.pattern === 'patches') { g.fillStyle = def.patches; g.beginPath(); g.ellipse(-20, -12, 18, 17, -0.5, 0, TAU); g.fill(); }
    if (def.pattern === 'stripes') {
      g.strokeStyle = def.patches; g.lineWidth = 4.4; g.lineCap = 'round'; g.beginPath();
      g.moveTo(0, -30); g.lineTo(0, -15); g.moveTo(-10, -29); g.lineTo(-7, -17); g.moveTo(10, -29); g.lineTo(7, -17); g.moveTo(-36, 1); g.lineTo(-26, 3); g.moveTo(-36, 9); g.lineTo(-27, 9); g.moveTo(36, 1); g.lineTo(28, 3); g.moveTo(36, 9); g.lineTo(29, 9); g.stroke();
    }
    g.fillStyle = this.light; g.beginPath(); g.ellipse(-4, 13, 11, 9, 0, 0, TAU); g.ellipse(9, 13, 11, 9, 0, 0, TAU); g.fill();
    if (def.pattern === 'socks') { g.beginPath(); g.moveTo(2, -22); g.lineTo(9, 10); g.lineTo(-5, 10); g.closePath(); g.fill(); }
    g.fillStyle = '#e58a7c'; g.globalAlpha = 0.28 + p.happy * 0.35; g.beginPath(); g.ellipse(-23, 9, 7, 4.5, 0, 0, TAU); g.ellipse(27, 9, 7, 4.5, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
    g.fillStyle = coatPattern(g); g.fill(face);
    g.restore();
    this.line(g, face);
    this.eyes(g);
    // nose, mouth, whiskers
    const nose = new Path2D(); nose.moveTo(-2, 5); nose.quadraticCurveTo(2.5, 3, 7, 5); nose.quadraticCurveTo(5, 10, 2.5, 10); nose.quadraticCurveTo(0, 10, -2, 5);
    this.paint(g, nose, '#cf6f70', 1.2);
    if (p.mouth > 0.12) { const m = new Path2D(); m.ellipse(2.5, 14 + p.mouth * 4, 4 + p.mouth * 3, 1 + p.mouth * 7.5, 0, 0, TAU); this.paint(g, m, '#8c3a42', 1.6); }
    else { const m = new Path2D('M2.5 10V13Q-2 18 -7 14M2.5 13Q7 18 12 14'); this.line(g, m, 1.7); }
    g.strokeStyle = def.pattern === 'socks' ? '#d8d3dd' : INK; g.lineWidth = 1.2; g.globalAlpha = 0.75; g.beginPath();
    for (const [x0, y0, x1, y1] of [[-17, 10, -46, 4], [-17, 13, -47, 14], [-16, 16, -43, 23], [22, 10, 51, 4], [22, 13, 52, 14], [21, 16, 48, 23]]) { g.moveTo(x0, y0); g.quadraticCurveTo(mix(x0, x1, 0.5), y0 - 2 + this.twitch * 3, x1, y1 + this.breath); }
    g.stroke();
    g.restore();
    g.globalAlpha = 1;
  }

  eyes(g) {
    const { p, def } = this;
    const open = p.eyes * this.blink;
    for (const x of [-13, 17]) {
      if (open < 0.2) {
        const lid = new Path2D();
        if (p.happy > 0.4) lid.arc(x, 1, 7, 1.15 * Math.PI, 1.85 * Math.PI); else lid.arc(x, -6, 7, 0.15 * Math.PI, 0.85 * Math.PI);
        g.strokeStyle = def.pattern === 'socks' ? '#f0e9e0' : INK; g.lineCap = 'round'; g.lineWidth = 2.6; g.stroke(lid);
        continue;
      }
      const r = 8.2 + p.wide * 1.8;
      const eye = new Path2D(); eye.ellipse(x, -3, r, r * Math.min(1, open * 1.05), 0, 0, TAU);
      g.save();
      g.fillStyle = tint(def.eyes, 0.25); g.fill(eye); g.clip(eye);
      g.fillStyle = def.eyes; g.beginPath(); g.arc(x, -6, r, 0, TAU); g.fill();
      g.fillStyle = '#211614'; g.beginPath(); g.ellipse(x + 1.5, -3, 3.6 + p.wide * 2.2, r * 0.8, 0, 0, TAU); g.fill();
      g.fillStyle = '#fffdf4'; g.beginPath(); g.arc(x + 4, -6.5, 2.4, 0, TAU); g.arc(x - 2, 0.5, 1.2, 0, TAU); g.fill();
      g.restore();
      g.strokeStyle = this.markLine; g.lineWidth = 2; g.stroke(eye);
    }
  }

  // Cat eyes shine in the dark. Called after the light has been painted.
  shine(g, strength) {
    if (!this.headAt || this.p.eyes * this.blink < 0.3) return;
    g.save();
    g.setTransform(this.headAt);
    g.globalCompositeOperation = 'lighter';
    for (const x of [-13, 17]) {
      const glow = g.createRadialGradient(x, -3, 1, x, -3, 17);
      glow.addColorStop(0, '#d8ffb0'); glow.addColorStop(0.4, '#9fdc7a66'); glow.addColorStop(1, '#9fdc7a00');
      g.globalAlpha = strength; g.fillStyle = glow; g.fillRect(x - 17, -20, 34, 34);
    }
    g.restore();
  }

  collar(g) {
    const { p, build } = this;
    const x = mix(p.cx, p.x, 0.5), y = mix(p.cy, p.y, 0.5), a = Math.atan2(p.y - p.cy, p.x - p.cx) + Math.PI / 2;
    g.save(); g.translate(x, y); g.rotate(a);
    const band = new Path2D(); band.ellipse(0, 3, 18 * build.fat, 6, 0, 0, Math.PI);
    this.limb(g, band, this.def.collar ?? '#b5545f', 4);
    g.restore();
    const tag = new Path2D(); tag.arc(x + 9, y + 13, 4.4, 0, TAU);
    this.paint(g, tag, '#e6b94e', 1.4);
  }

  draw(g) {
    const { p } = this;
    g.save();
    g.scale(1 + p.squash, 1 - p.squash);
    const legs = 1 - p.tuck;
    const hipY = p.hy + 6, chestY = p.cy + 8;
    this.tail(g);
    if (legs > 0.25) {
      this.leg(g, p.hx - 4, hipY, p.b1, p.lift2, Math.PI, this.dark, true);
      this.leg(g, p.cx, chestY, p.f1, p.lift1, 0.4, this.dark, false);
    }
    this.body(g);
    if (legs > 0.25) {
      this.leg(g, p.hx + 2, hipY + 6, p.b2, p.lift2, 0, this.def.fur, true);
      if (p.reach < 0.12) this.leg(g, p.cx + 5, chestY + 4, p.f2, p.lift1, Math.PI + 0.4, this.def.fur, false);
    } else {
      const paw = new Path2D(); paw.ellipse(p.cx + 14, -6, 13, 6, 0, 0, TAU); this.paint(g, paw, this.sock, 1.9);
    }
    this.collar(g);
    this.head(g);
    if (legs > 0.25 && p.reach >= 0.12) { // a paw held out
      const arm = new Path2D(), x = p.cx + 16 + p.reach * 32, y = p.cy + 14 - p.reach * 10;
      arm.moveTo(p.cx + 8, p.cy + 10); arm.quadraticCurveTo(p.cx + 16, p.cy + 26, x, y);
      this.limb(g, arm, this.def.fur, this.build.leg);
      const paw = new Path2D(); paw.ellipse(x + 3, y, 9, 8, 0, 0, TAU); this.paint(g, paw, this.sock, 1.9);
    }
    g.restore();
  }
}
