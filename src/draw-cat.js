// Draws a cat from a jointed skeleton. A pose is a set of joint positions, so any pose
// can melt into any other. (0, 0) is the floor under the cat, and it faces right.

const INK = '#4b3830';
const TAU = Math.PI * 2;
const PAD = -5; // height of a paw that stands on the floor

// Spine: hip (hx, hy, hr), chest (cx, cy, cr), and how far the back arches between them.
// Head: x, y, tilt, turn (left to right), nod (up and down).
// Paws: a and b are the front ones, c and d the back ones. a and c are on the far side.
// Tail: ta is the angle it leaves the body at, tb how much every joint bends.
const STAND = {
  hx: -26, hy: -39, hr: 20, cx: 22, cy: -40, cr: 19, arch: 2, x: 43, y: -73, tilt: 0, turn: 0.3, nod: 0.05,
  ax: 20, ay: PAD, bx: 31, by: PAD, cxx: -36, cy2: PAD, dx: -24, dy: PAD, haunch: 0, tuck: 0,
  ta: -2.6, tb: 0.2, tw: 0.09, puff: 0, eyes: 1, wide: 0, lid: 0, ears: 0, happy: 0, mouth: 0, gait: 0, gallop: 0, squash: 0, slope: 0, fz: 0, bz: 0,
};
const SIT = {
  ...STAND, hx: -10, hy: -25, hr: 26, cx: 4, cy: -51, cr: 18.5, arch: 3, x: 8, y: -88, turn: 0.12,
  ax: 6, ay: PAD, bx: 19, by: PAD, cxx: 2, cy2: PAD, dx: 14, dy: PAD, haunch: 1, ta: 2.75, tb: -0.6, tw: 0.07,
};
const LIE = { ...SIT, hx: -19, hy: -23, hr: 23.5, cx: 14, cy: -21, cr: 20, arch: 5, tuck: 1, haunch: 0.8 };
const POSES = {
  sit: SIT,
  walk: { ...STAND, hy: -43, cy: -44, x: 47, y: -74, ax: 21, bx: 29, cxx: -33, dx: -26, gait: 14 },
  run: { ...STAND, hy: -37, cy: -38, x: 50, y: -64, turn: 0.45, gait: 26, gallop: 1, ears: 0.3, wide: 0.35, ta: -2.9, tb: 0.06 },
  flee: { ...STAND, hy: -42, cy: -41, arch: 7, x: 48, y: -64, turn: 0.45, gait: 27, gallop: 1, ears: 0.9, wide: 1, ta: -2.1, tb: 0.02, puff: 1 },
  sleep: { ...LIE, x: 31, y: -25, tilt: 0.24, turn: 0.1, nod: 0.3, eyes: 0, tw: 0.02 },
  belly: { ...LIE, hy: -21, cy: -20, arch: -2, x: 45, y: -25, tilt: 0.85, turn: -0.1, nod: -0.2, eyes: 0, happy: 1, tuck: 0, haunch: 0, ax: 3, ay: -56, bx: 19, by: -54, cxx: -33, cy2: -52, dx: -16, dy: -57, ta: 3.0, tb: 0.05, tw: 0.08 },
  rub: { ...LIE, hy: -21, cy: -20, arch: -2, x: 45, y: -25, tilt: 1, turn: 0.1, nod: -0.35, eyes: 0, happy: 1, tuck: 0, haunch: 0, ax: 3, ay: -56, bx: 19, by: -54, cxx: -33, cy2: -52, dx: -16, dy: -57, ta: 3.0, tb: 0.05, tw: 0.16 },
  loaf: { ...LIE, x: 22, y: -55, eyes: 0.75, turn: 0.2, tw: 0.05 },
  eat: { ...STAND, cy: -33, arch: 6, x: 50, y: -33, tilt: 0.22, turn: 0.35, nod: 0.7, eyes: 0, happy: 1 },
  sniff: { ...STAND, cy: -35, arch: 5, x: 56, y: -44, tilt: 0.1, turn: 0.55, nod: 0.45, ta: -2.4 },
  paw: { ...SIT, x: 12, turn: 0.5, eyes: 0.7, lid: 0.5 },
  wiggle: { ...STAND, hy: -41, cy: -25, arch: 0, x: 44, y: -42, turn: 0.4, wide: 1, ax: 32, bx: 42, ta: -2.7, tb: 0.1, tw: 0.2 },
  bat: { ...STAND, hy: -40, cy: -32, x: 44, y: -56, turn: 0.45, nod: 0.3, wide: 0.9, tw: 0.16 },
  groom: { ...SIT, x: 15, y: -78, tilt: 0.3, turn: 0.4, nod: 0.7, eyes: 0, happy: 0.4 },
  scratch: { ...SIT, hx: -14, cx: 2, cy: -49, x: 10, y: -82, tilt: 0.42, turn: -0.2, eyes: 0, happy: 0.8 },
  knead: { ...SIT, cy: -46, x: 14, y: -78, nod: 0.45, tilt: 0.06, eyes: 0, happy: 1, bx: 25, ax: 11 },
  love: { ...SIT, x: 13, y: -86, tilt: 0.16, turn: 0.2, eyes: 0, happy: 1, ta: -2.5, tb: 0.2, tw: 0.13 },
  nuzzle: { ...SIT, x: 13, y: -94, tilt: 0.12, nod: -0.35, eyes: 0, happy: 1, ta: -2.5, tb: 0.2, tw: 0.13 },
  chin: { ...SIT, cy: -54, x: 11, y: -95, tilt: -0.22, turn: 0.3, nod: -1.1, eyes: 0, happy: 1 },
  arch: { ...STAND, hy: -48, cy: -37, arch: 9, x: 42, y: -66, tilt: 0.05, eyes: 0, happy: 1, dy: PAD, ta: -1.75, tb: 0.09, tw: 0.12 },
  snug: { ...LIE, x: 31, y: -27, tilt: 0.16, turn: 0.1, nod: 0.05, eyes: 0, happy: 1, tw: 0.05 },
  content: { ...SIT, y: -90, tilt: 0.06, eyes: 0, happy: 0.7 },
  grumpy: { ...SIT, x: -3, y: -84, tilt: -0.14, turn: -0.25, nod: 0.25, ears: 0.75, lid: 1, eyes: 0.8, tw: 0.3 },
  swat: { ...SIT, x: 3, y: -86, turn: 0.3, nod: 0.45, ears: 0.7, wide: 0.4 },
  tailback: { ...SIT, x: -6, y: -84, tilt: -0.1, turn: -1, nod: 0.45, ears: 0.6, wide: 0.5, ta: -2.7, tb: 0.05, tw: 0.4 },
  scared: { ...SIT, hy: -23, cy: -39, x: 7, y: -65, nod: 0.1, ears: 1, wide: 1, puff: 0.5 },
  smug: { ...SIT, y: -90, tilt: -0.07, turn: 0.25, nod: -0.25, eyes: 0.55, lid: 0.8, happy: 0.35 },
  ask: { ...SIT, y: -89, nod: -0.25, wide: 0.8, tw: 0.12 },
  stretch: { ...STAND, hx: -30, hy: -50, cx: 22, cy: -20, arch: -7, x: 40, y: -41, tilt: -0.12, turn: 0.2, nod: -0.2, ax: 50, bx: 61, eyes: 0, happy: 0.6, mouth: 1, ta: -2.1, tb: 0.16 },
  crouch: { ...STAND, hy: -29, cy: -27, arch: 5, x: 41, y: -54, wide: 0.5, ta: 3.1, tb: 0.05 },
  launch: { ...STAND, hx: -29, hy: -40, cx: 26, cy: -43, arch: -3, x: 52, y: -70, turn: 0.5, nod: -0.25, ax: 53, ay: -45, bx: 62, by: -38, cxx: -62, cy2: -19, dx: -55, dy: -12, wide: 0.5, ears: 0.25, ta: 3.05, tb: 0.02 },
  leap: { ...STAND, hx: -22, hy: -44, cx: 21, cy: -46, arch: 7, x: 45, y: -76, turn: 0.45, ax: 34, ay: -27, bx: 44, by: -23, cxx: -20, cy2: -19, dx: -10, dy: -16, wide: 0.5, ta: -2.9, tb: 0.1 },
  land: { ...STAND, hx: -26, hy: -48, cx: 21, cy: -39, arch: 3, x: 45, y: -65, turn: 0.45, nod: 0.45, ax: 38, ay: -9, bx: 48, by: -6, cxx: -38, cy2: -28, dx: -28, dy: -24, wide: 0.6, ta: -2.2, tb: 0.05 },
};

// Walking towards the player and away. Here x runs across the cat instead of along it, and
// fz and bz say how much nearer the front and back paws are.
const FRONT = { hx: 0, hy: -43, hr: 21, cx: 0, cy: -36, cr: 19, arch: 0, x: 0, y: -70, tilt: 0, turn: 0, slope: 0, ax: 10, bx: -10, cxx: 14, dx: -14, fz: 6, bz: -7, ta: -0.4, tb: -0.13 };
const BACK = { ...FRONT, hy: -39, hr: 22.5, cy: -50, cr: 18, y: -82, ax: 9, bx: -9, cxx: 12, dx: -12, fz: -8, bz: 5, ta: -1.5, tb: 0.03 };

// Small things a cat does now and then while it sits, lies down or strolls.
const FIDGETS = {
  glance: { on: 'sit loaf', do: (t, e) => { t.turn = mix(t.turn, -1.25, e); t.x -= 4 * e; } }, // over its shoulder
  tilt: { on: 'sit loaf', do: (t, e) => { t.tilt += 0.34 * e; t.wide += 0.4 * e; } },
  up: { on: 'sit loaf walk', do: (t, e) => { t.nod -= 0.75 * e; t.y -= 3 * e; } },
  sniff: { on: 'sit loaf walk', do: (t, e, now) => { t.nod += (-0.45 + Math.sin(now * 14) * 0.12) * e; t.x += 4 * e; t.y += Math.sin(now * 14) * 1.2 * e; } }, // smells the air
  shake: { on: 'sit walk', do: (t, e, now) => { t.turn = mix(t.turn, Math.sin(now * 24) * 0.8, e); t.tilt += Math.sin(now * 24) * 0.13 * e; t.ears += 0.35 * e; t.eyes *= 1 - e; } },
  ripple: { on: 'sit walk loaf', do: (t, e, now) => { t.arch += (2 + Math.sin(now * 19) * 3.4) * e; t.hx += Math.sin(now * 19) * 1.8 * e; } }, // its back twitches
  hunch: { on: 'sit loaf', do: (t, e) => { t.arch += 9 * e; t.cy -= 3 * e; t.y += 5 * e; t.eyes *= 1 - e; t.happy = Math.max(t.happy, e); } }, // stretches its back
  low: { on: 'walk', do: (t, e, now) => { t.y += (17 + Math.sin(now * 9) * 1.5) * e; t.x += 5 * e; t.nod += 0.4 * e; } }, // smells the floor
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


const BUILDS = {
  round: { fat: 1.17, head: 1.06, leg: 1.12, tail: 6.6 },
  scruffy: { fat: 1.03, head: 1, leg: 1, tail: 5.8 },
  sleek: { fat: 0.9, head: 0.97, leg: 0.88, tail: 4.8 },
};
const JOINTS = 8; // in the tail
const FREE_TAIL = (pose) => !['launch', 'leap', 'land', 'crouch', 'flee', 'belly', 'rub'].includes(pose); // the tail is not busy balancing
const nearest = (a, goal) => a + Math.round((goal - a) / TAU) * TAU; // turns the short way round
const smooth = (k) => k * k * (3 - 2 * k);

// A soft tube through some joints. Each joint is [x, y, radius].
function tube(joints) {
  const line = [];
  const at = (i) => joints[Math.max(0, Math.min(joints.length - 1, i))];
  for (let i = 0; i < joints.length - 1; i++) {
    const [p, a, b, n] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const steps = joints.length > 5 ? 3 : 6;
    for (let s = 0; s < steps; s++) {
      const k = s / steps, k2 = k * k, k3 = k2 * k;
      line.push([0, 1, 2].map((j) => (j === 2 ? mix(a[2], b[2], smooth(k))
        : 0.5 * (2 * a[j] + (b[j] - p[j]) * k + (2 * p[j] - 5 * a[j] + 4 * b[j] - n[j]) * k2 + (3 * a[j] - p[j] - 3 * b[j] + n[j]) * k3))));
    }
  }
  line.push(at(joints.length - 1));
  const angle = line.map((_, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); });
  const path = new Path2D();
  const end = line.length - 1;
  path.arc(line[0][0], line[0][1], line[0][2], angle[0] + Math.PI / 2, angle[0] - Math.PI / 2 + (angle[0] + Math.PI / 2 > angle[0] - Math.PI / 2 ? TAU : 0));
  for (let i = 1; i < end; i++) path.lineTo(line[i][0] + Math.sin(angle[i]) * line[i][2], line[i][1] - Math.cos(angle[i]) * line[i][2]);
  path.arc(line[end][0], line[end][1], line[end][2], angle[end] - Math.PI / 2, angle[end] + Math.PI / 2);
  for (let i = end - 1; i > 0; i--) path.lineTo(line[i][0] - Math.sin(angle[i]) * line[i][2], line[i][1] + Math.cos(angle[i]) * line[i][2]);
  path.closePath();
  return path;
}

// Where the middle joint of a two-bone limb must be. `side` picks which way it bends.
function joint(x0, y0, x1, y1, upper, lower, side) {
  const d = Math.max(1, Math.min(upper + lower - 0.5, Math.hypot(x1 - x0, y1 - y0)));
  const a = Math.atan2(y1 - y0, x1 - x0) + side * Math.acos(Math.max(-1, Math.min(1, (upper * upper + d * d - lower * lower) / (2 * upper * d))));
  return [x0 + Math.cos(a) * upper, y0 + Math.sin(a) * upper];
}

const STILL = { x: 0, y: 0, vx: 0, vy: 0, face: 1, ground: { x: 0, y: 0, id: 0 }, air: false, pitch: 0, squash: 0 };
// Far front, near front, far back, near back. A walking cat moves a back paw, then the front
// paw on the same side, then the other two.
const WALK_BEAT = [0.25, 0.75, 0.5, 0];
const RUN_BEAT = [0.62, 0.5, 0.12, 0];

export class CatFigure {
  constructor(def, offset) {
    this.def = def;
    this.build = BUILDS[def.build] ?? BUILDS.scruffy;
    this.p = { ...SIT };
    this.step = 0;
    this.feet = Array.from({ length: 4 }, () => ({ x: 0, y: 0, lift: 0, swing: null, free: true, lx: 0, ly: PAD, bend: 0 }));
    this.ground = 0;
    this.pitch = 0;
    this.offset = offset * 3.7; // so cats do not blink together
    this.far = tint(def.fur, -0.2);
    this.dark = tint(def.fur, -0.3);
    this.light = def.pattern === 'socks' ? def.patches : tint(def.fur, 0.5);
    this.sock = def.pattern === 'socks' ? def.patches : def.pattern === 'plain' ? def.fur : tint(def.fur, 0.35);
    this.tailColor = def.pattern === 'patches' || def.pattern === 'stripes' ? def.patches : def.fur;
    this.tailAngles = Array.from({ length: JOINTS }, (_, i) => SIT.ta + SIT.tb * i);
    this.look = { x: 0, y: 0 };
    this.lean = 0;
    this.signal = 'loose';
    this.view = 'side';
    this.turning = 0;
  }

  // Chooses between the side, front and back view. Returns true at the moment it changes.
  turnTo(vx, vy, walking, dt) {
    const real = Math.hypot(vx, vy * 2);
    const depth = walking && real > 16 ? (vy * 2) / real : 0;
    const enough = this.view === 'side' ? 0.78 : 0.6; // so it does not flicker between two views
    const want = depth > enough ? 'front' : depth < -enough ? 'back' : 'side';
    this.turning = want === this.view ? Math.max(0, this.turning - dt / 0.12) : this.turning + dt / 0.09;
    if (this.turning < 1) return false;
    this.turning = 1;
    this.view = want;
    this.swapped = true;
    return true;
  }

  // A small movement now and then, different for every cat, and never two at once.
  fidget(pose, target, now) {
    const slot = Math.floor(now / 4.3), k = (now / 4.3 - slot) * 4.3;
    const length = 1.9;
    if (k > length) return;
    const dice = Math.abs(Math.sin(slot * 127.1 + this.offset * 311.7) * 43758.5) % 1;
    const choices = Object.values(FIDGETS).filter((f) => f.on.split(' ').includes(pose));
    const chosen = choices[Math.floor(dice * (choices.length + 1.5))]; // sometimes nothing
    if (chosen) chosen.do(target, smooth(Math.min(1, k / 0.3, (length - k) / 0.45)), now);
  }

  // Moves the skeleton towards a pose, then adds small habits.
  // `m` is how the cat moves through the room. `look` is where it looks, from -1 to 1.
  update(pose, dt, t, m = STILL, look = null) {
    const speed = Math.hypot(m.vx, m.vy);
    const target = { ...(POSES[pose] ?? SIT) };
    const now = t + this.offset;
    const wave = (f, a = 1) => Math.sin(now * f) * a;
    const every = (gap, length, shift = 0) => { const k = ((now + shift) % gap) / length; return k < 1 ? Math.sin(k * Math.PI) : 0; };
    if (target.gait) { // the body points where the cat is going: towards the player, away, or in between
      const depth = speed > 16 ? (m.vy * 2) / Math.hypot(m.vx, m.vy * 2) : 0;
      const short = Math.max(0.62, Math.sqrt(1 - depth * depth)); // seen partly from the front, it looks shorter
      target.slope = (depth * 0.36) / short;
      for (const k of ['hx', 'cx', 'ax', 'bx', 'cxx', 'dx']) target[k] *= short;
      const apart = depth * (depth > 0 ? 8 : 4); // left and right paws no longer hide behind each other
      target.ax += apart; target.cxx += apart; target.bx -= apart; target.dx -= apart;
      target.x = mix(target.x * short, target.x, 0.3);
      target.hy += target.hx * target.slope; target.cy += target.cx * target.slope; target.y += target.cx * target.slope;
      target.turn = mix(target.turn, 0, Math.abs(depth) * 0.7);
    }
    if (this.view !== 'side') {
      const { turn } = target;
      Object.assign(target, this.view === 'front' ? FRONT : BACK, { turn: turn * 0.3 });
      if (target.gallop) { target.y += 5; target.fz *= 1.4; target.bz *= 1.4; }
    }
    this.fidget(pose, target, now);
    if (this.swapped) { // a new view starts in its own shape
      this.swapped = false;
      Object.assign(this.p, target);
      [target.ax, target.bx, target.cxx, target.dx].forEach((x, i) => Object.assign(this.feet[i], { free: true, swing: null, lift: 0, lx: x, ly: PAD }));
    }
    const asleep = pose === 'sleep' || pose === 'belly' || pose === 'rub';
    this.breath = wave(asleep ? 1.7 : 2.4, asleep ? 1.5 : 0.6);
    this.beans = 0;

    if (pose === 'sit' || pose === 'loaf') {
      target.x += wave(0.6, 3);
      target.turn += wave(0.43, 0.35);
      target.tilt += every(9, 1.8) * 0.25;
      target.mouth = every(23, 1.6); // a yawn
      if (target.mouth > 0.25) { target.eyes = 0; target.nod = -0.5; }
      if (pose === 'sit' && now % 19 < 2.4) Object.assign(target, POSES.scratch);

    }
    if (pose === 'sit' && now % 19 < 2.4) { // the back paw reaches the ear
      const s = Math.sin(now * 30);
      Object.assign(target, { haunch: 0, dx: -5 + s * 3, dy: -69 + s * 5, x: target.x + s * 1.2, ears: 0.25 });
    }
    if (pose === 'eat') { target.y += wave(7, 3.5); target.nod += wave(7, 0.12); target.mouth = Math.max(0, wave(14, 0.3)); }
    if (pose === 'sniff') { target.x += wave(3, 5); target.y += wave(13, 1.4); target.nod += wave(3, 0.2); }
    if (pose === 'groom') { // lick a paw, then rub the ear with it
      const rub = now % 5 > 3;
      const s = wave(rub ? 7 : 6);
      Object.assign(target, rub ? { bx: 30, by: -96 + s * 9, tilt: 0.4, nod: 0.4 } : { bx: 27, by: -64 + s * 2, nod: 0.6 + s * 0.2, mouth: Math.max(0, s) * 0.3 });
    }
    if (pose === 'paw') { const tap = Math.max(0, Math.sin(now * 3.2)) ** 4; target.bx = 33 + tap * 21; target.by = -42 + tap * 8; target.nod = 0.1; }
    if (pose === 'bat') { const s = wave(7); target.bx = 45 + Math.max(0, s) * 14; target.by = -20 - Math.max(0, s) * 18; target.ax = 34 + Math.max(0, -s) * 14; target.ay = PAD - Math.max(0, -s) * 18; target.x += wave(3.5, 3); }
    if (pose === 'wiggle') { target.hx += wave(17, 3.4); target.hy += wave(17, 1.6); }
    if (pose === 'knead') { const s = wave(4.2); target.by = PAD - Math.max(0, s) * 13; target.ay = PAD - Math.max(0, -s) * 13; target.cx += s * 2.4; target.tilt += s * 0.06; target.x += s * 2; }
    if (pose === 'belly') { target.bx += wave(1.3, 3); target.by += every(6, 0.5) * -6; target.dx += every(7.3, 0.4) * 5; this.beans = 1; }
    if (pose === 'rub') { // it wriggles, and its paws knead the air
      const s = wave(6);
      target.by += s * 6; target.ay -= s * 6; target.dy -= s * 4; target.cy2 += s * 4;
      target.hx += wave(3, 2.5); target.x += wave(3, 2); target.tilt += wave(3, 0.1); this.beans = 1;
    }
    if (pose === 'nuzzle') { target.y += wave(5, 3.5); target.turn += wave(2.5, 0.35); target.x += wave(2.5, 4); }
    if (pose === 'chin') { target.tilt += wave(3, 0.06); target.dx += 0; }
    if (pose === 'arch') { target.hy += wave(4, 2.5); target.arch += wave(4, 2); target.dy = PAD; }
    if (pose === 'swat') { const s = Math.max(0, Math.sin(now * 9)); target.bx = 28 + s * 22; target.by = -34 - s * 8; this.beans = s; }
    if (pose === 'grumpy' && this.shake) { const s = wave(26, 3.5); target.bx = 29 + s; target.by = -30 + s; }
    if (pose === 'scared') { target.x += wave(48, 1.1); target.hx += wave(44, 0.7); }
    if (pose === 'love') { target.tilt += wave(3.4, 0.14); target.x += wave(3.4, 4); target.turn += wave(3.4, 0.25); }
    if (pose === 'ask') {
      target.tilt = wave(1.2, 0.24);
      const up = every(3.4, 1.4);
      if (up > 0) { target.bx = 24 + up * 14; target.by = PAD - up * 50 + wave(12, 2.5) * up; this.beans = up; }
      target.mouth = every(3.4, 0.5, 1.7) * 0.7;
    }
    if (this.hang) { target.ta = 2.3; target.tb = -0.1; target.tw = 0.1; }

    this.holdTail(target, pose);
    this.p.ta = nearest(this.p.ta, target.ta);

    // Curious cats follow things with their eyes, and with their head when they are free to.
    const free = !asleep && target.eyes > 0.4 && !['eat', 'groom', 'grumpy', 'swat', 'tailback'].includes(pose);
    const glance = free && look ? look : { x: 0, y: 0 };
    const quick = 1 - Math.exp(-dt * 9);
    this.look.x += (glance.x - this.look.x) * quick;
    this.look.y += (glance.y - this.look.y) * quick;
    if (free && look) {
      const lead = target.gait ? 0.3 : 0.75;
      target.turn = mix(target.turn, look.x, lead);
      target.nod = mix(target.nod, look.y * 0.8, lead);
      target.x += look.x * 3;
    }

    const ease = 1 - Math.exp(-dt * (['launch', 'leap', 'land', 'crouch', 'flee', 'swat', 'grumpy', 'tailback', 'paw', 'bat', 'wiggle'].includes(pose) ? 22 : asleep ? 5 : 12));
    for (const k in this.p) this.p[k] = mix(this.p[k], target[k], ease);

    this.pitch = mix(this.pitch, m.pitch, 1 - Math.exp(-dt * 20));
    this.p.squash = mix(this.p.squash, m.squash, 1 - Math.exp(-dt * 26));
    this.moveFeet(dt, m, speed);
    const { gait, gallop } = this.p;
    const beat = this.step * TAU;
    const moving = m.air ? 0 : Math.min(1, gait / 14, speed / 60);
    this.bob = { // the body answers the legs
      hip: Math.sin(beat * (gallop > 0.5 ? 1 : 2)) * mix(1.7, 4.5, gallop) * moving,
      chest: Math.sin(beat * (gallop > 0.5 ? 1 : 2) + mix(1.5, 2.6, gallop)) * mix(1.4, 4.5, gallop) * moving,
      arch: Math.cos(beat) * mix(1.6, 6, gallop) * moving, // the back gives a little with every step
      sway: Math.sin(beat) * 2.4 * moving,
      head: Math.sin(beat * (gallop > 0.5 ? 1 : 2) + 0.8) * mix(0.9, 2.5, gallop) * moving,
    };

    // The tail follows through: each joint is a little slower than the one before.
    const swing = ['paw', 'wiggle', 'bat', 'grumpy', 'swat', 'tailback'].includes(pose) ? 7 : pose === 'flee' ? 20 : asleep ? 0.9 : 2.1;
    this.lean = mix(this.lean, Math.min(1, speed / 350), quick);
    for (let i = 0; i < JOINTS; i++) {
      const bend = this.p.ta + this.p.tb * i;
      let goal = (this.p.tb < -0.4 ? Math.max(-0.05, bend) : bend) + // a tail around the paws ends flat on the floor
        Math.sin(now * swing - i * 0.65) * this.p.tw * (1 + i * 0.35) + this.lean * 0.05 * i;
      goal += this.tailMood(i / (JOINTS - 1), pose, now, every);
      this.tailAngles[i] = nearest(this.tailAngles[i], goal);
      this.tailAngles[i] += (goal - this.tailAngles[i]) * (1 - Math.exp(-dt * (15 - i * 1.3)));
    }

    this.blink = now % 4.1 < 0.14 || (now % 13 > 0.3 && now % 13 < 0.42) ? 0 : 1;
    this.earL = every(5.3, 0.3) * 0.5 + every(11, 1.2, 4) * 0.3; // each ear has a mind of its own
    this.earR = every(7.9, 0.3) * 0.5 + every(13, 1.4, 2) * 0.35;
    this.boil = Math.floor(t * 5); // the pencil line is redrawn a few times a second
  }

  // How the tail is held for each signal (see src/sim/tail.js). Angles: -1.57 is up, -3.14 is
  // straight back, and past that is down.
  holdTail(target, pose) {
    if (!FREE_TAIL(pose) || this.hang || this.signal === 'loose' || this.signal === 'puffed') return;
    const hold = (ta, tb) => { target.ta = ta; target.tb = tb; target.tw = 0.04; };
    const raised = ['up', 'hook', 'quiver'].includes(this.signal);
    const sits = target.haunch > 0.5;
    if (this.signal === 'low' || this.signal === 'tucked') target.ears = Math.max(target.ears, 0.5);
    if (this.view !== 'side') {
      if (raised) hold(this.view === 'front' ? -0.3 : -1.5, this.view === 'front' ? -0.17 : 0);
      if (this.signal === 'low' || this.signal === 'tucked') hold(this.view === 'front' ? 0.7 : 1.3, 0.04);
    } else if (raised) hold(sits ? -2.35 : -1.95, sits ? 0.12 : 0.05);
    else if (this.signal === 'lash') hold(sits ? -3.05 : -2.75, 0.03);
    else if (sits) hold(SIT.ta, SIT.tb); // close around its paws
    else if (this.signal === 'low') hold(-3.6, 0.05);
    else if (this.signal === 'tucked') hold(-4.1, -0.26);
    else target.tw = 0.04;
  }

  // How the tail moves. `u` runs from 0 at the body to 1 at the tip.
  tailMood(u, pose, now, every) {
    if (!FREE_TAIL(pose)) return 0;
    const style = this.def.tail; // the accent of this cat; what the tail means stays the same
    const lively = style === 'flicky' ? 1.25 : style === 'proud' ? 1 : 0.8;
    const wrapped = this.p.tb < -0.3;
    switch (this.signal) {
      case 'up': return 0;
      case 'hook': return Math.max(0, u - 0.5) * (this.view === 'side' ? 3.6 : 1.8);
      case 'quiver': return Math.sin(now * 38 - u * 2) * 0.13 * u;
      case 'low': case 'tucked': return 0;
      case 'lash': { const s = Math.sin(now * 10 * lively - u * 1.8); return (this.view === 'side' ? Math.max(-0.25, s) : s) * 0.6 * (0.25 + u); }
      case 'swish': { const s = Math.sin(now * 4.6 * lively - u * 1.6); return wrapped ? -(0.5 + 0.5 * s) * u * 0.95 : s * 0.42 * (0.2 + u); }
      case 'twitch': return -(every(1.7, 0.26) + every(1.7, 0.22, 1.3)) * u ** 3 * 1.7 * lively;
    }
    const resting = ['sit', 'loaf', 'sleep', 'snug', 'smug', 'content'].includes(pose);
    if (style === 'proud') { // carried high
      if (pose === 'walk') return this.view === 'side' ? 0.2 - u * 0.25 : 0;
      return resting ? -every(8.3, 3.2) * u * u * 1.5 : 0;
    }
    if (style === 'flicky') { // the tip is never quite still
      return -every(4.7, 0.24) * u ** 3 * (pose === 'sleep' ? 0.6 : 1.3) + (pose === 'walk' ? Math.sin(now * 5 - u * 4) * 0.1 * u : 0);
    }
    if (pose === 'walk') return (this.view === 'side' ? -0.2 : 0) + Math.sin(now * 2.6 - u * 3) * 0.2 * u; // sweepy: slow and heavy
    return resting ? -every(7.2, 1.7) * u * (pose === 'sleep' ? 0.3 : 0.6) : 0;
  }

  // Which part of the cat is at this place? Uses the pose it is really in, so a belly is only
  // easy to reach when the cat shows it. Returns null outside the cat.
  spotAt(x, y, margin = 0) {
    const { p, build } = this;
    const far = (px, py) => Math.hypot(x - px, y - py);
    const hx = x - p.x, hy = y - p.y;
    const a = hx * Math.cos(p.tilt) + hy * Math.sin(p.tilt), b = hy * Math.cos(p.tilt) - hx * Math.sin(p.tilt); // as the head sees it
    if ((a / (41 * build.head + margin)) ** 2 + (b / (31 * build.head + margin)) ** 2 < 1 || (Math.abs(a) < 34 && b < 0 && b > -56 - margin)) return b > 13 && this.view !== 'back' ? 'chin' : 'head';
    const flipped = p.ay < -40 && p.dy < -40;
    const paws = p.tuck > 0.5 ? [[p.cx + 6, -5], [p.cx + 17, -5]] : this.feet.filter((_, i) => i < 2 || p.haunch < 0.5).map((f) => [f.lx + 3, f.ly]);
    if (p.haunch > 0.5) paws.push([p.hx + 27, -5]);
    if (paws.some(([px, py]) => far(px, py) < (flipped ? 10 : 13) + margin)) return 'paws';
    const wrapped = p.haunch > 0.5 && !this.hang && p.tb < -0.3;
    const body = () => {
      const k = Math.max(0, Math.min(1, ((x - p.hx) * (p.cx - p.hx) + (y - p.hy) * (p.cy - p.hy)) / ((p.cx - p.hx) ** 2 + (p.cy - p.hy) ** 2)));
      const px = mix(p.hx, p.cx, k), py = mix(p.hy, p.cy, k), size = mix(p.hr, p.cr, k) * build.fat + 4;
      if (far(px, py) > size + margin) return null;
      if (flipped) return 'belly';
      if (this.view !== 'side') return this.view === 'front' && y > p.cy ? 'belly' : 'back';
      // The underside when it stands, the front when it sits.
      const under = ((x - px) * -(p.cy - p.hy) + (y - py) * (p.cx - p.hx)) / Math.hypot(p.cx - p.hx, p.cy - p.hy);
      return under > size * 0.3 ? 'belly' : 'back';
    };
    const tail = !this.boxed && this.tailJoints?.slice(2).some(([px, py]) => far(px, py) < 13 + margin) ? 'tail' : null;
    return wrapped ? tail ?? body() : body() ?? tail;
  }

  // A loose pencil line: one firm stroke and one faint stroke that wanders.
  line(g, path, width = 2.2) {
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.globalAlpha = 0.9; g.lineWidth = width; g.stroke(path);
    g.save();
    g.translate(Math.sin(this.boil * 2.1) * 0.8, Math.cos(this.boil * 3.3) * 0.8);
    g.globalAlpha = 0.35; g.lineWidth = width * 0.6; g.stroke(path);
    g.restore();
    g.globalAlpha = 1;
  }
  // The outline goes under the paint, so joints that overlap show no lines inside.
  paint(g, path, color, width = 2.2) {
    if (width) this.line(g, path, width * 2);
    g.fillStyle = color; g.fill(path);
    g.fillStyle = coatPattern(g); g.fill(path);
  }

  // Every paw on the floor stays exactly where it was put down until it takes its next step.
  moveFeet(dt, m, speed) {
    const { p } = this;
    const run = p.gallop > 0.5;
    const planted = run ? 0.42 : 0.62; // the part of a stride that a paw is down
    const walking = !m.air && speed > 16;
    const real = Math.hypot(m.vx, m.vy * 2); // speed over the floor, which is seen at an angle
    const straight = speed > 1 ? Math.abs(m.vx) / real : 1;
    const reach = (run ? 27 : Math.max(9, Math.min(22, real * 0.22))) * mix(0.72, 1, straight);
    const stride = walking ? Math.max(0.26, Math.min(0.85, (2 * reach) / (real * planted))) : 0.4; // seconds
    if (walking) this.step = (this.step + dt / stride) % 1;
    const same = m.ground.id === this.ground;
    this.ground = m.ground.id;
    const rests = [[p.ax, p.ay], [p.bx, p.by], [p.cxx, p.cy2], [p.dx, p.dy]];
    const inRoom = (lx) => m.x - m.ground.x + lx * m.face;
    const y0 = m.y - m.ground.y;

    this.feet.forEach((foot, i) => {
      const [rx, ry] = rests[i];
      if (m.air || ry < PAD - 6) { Object.assign(foot, { free: true, swing: null, lift: 0, lx: rx, ly: ry }); return; }
      const home = { x: inRoom(rx), y: y0 + ry - PAD + rx * p.slope + (i < 2 ? p.fz : p.bz) };
      if (foot.free || !same) Object.assign(foot, { free: false, swing: null, lift: 0, x: same ? inRoom(foot.lx) : home.x, y: home.y });
      let bend = i < 2 ? 0 : 0.68; // how the wrist or the ankle leans; see frontLeg and backLeg
      const away = Math.hypot(home.x - foot.x, home.y - foot.y);

      if (walking) {
        const k = (this.step + (run ? RUN_BEAT : WALK_BEAT)[i]) % 1;
        if (k >= planted) {
          const s = (k - planted) / (1 - planted);
          if (foot.swing?.s0 === undefined) foot.swing = { x: foot.x, y: foot.y, s0: s };
          const part = smooth(Math.min(1, (s - foot.swing.s0) / Math.max(0.05, 1 - foot.swing.s0)));
          const ahead = (1 - s) * (1 - planted) * stride + (planted * stride) / 2; // where the body will be by then
          foot.x = mix(foot.swing.x, home.x + m.vx * ahead, part);
          foot.y = mix(foot.swing.y, home.y + m.vy * ahead, part);
          foot.lift = Math.sin(part ** 0.75 * Math.PI) * (run ? 15 : i < 2 ? 12 : 9); // up quickly, down gently
          // The paw hangs behind as the leg is picked up, then flicks forward to land.
          bend = i < 2 ? mix(1.3, -0.2, smooth(Math.max(0, (s - 0.25) / 0.75))) : mix(-0.5, 0.85, smooth(s));
        } else {
          const late = (k / planted) ** 2;
          bend = i < 2 ? mix(-0.15, 0.5, late) : mix(0.75, 0, late); // it rolls off its toes
          foot.swing = null; foot.lift = 0;
        }
      } else { // standing: shuffle into place, a paw or two at a time
        if (!foot.swing && away > 3.5 && this.feet.filter((o) => o.swing).length < 2) foot.swing = { x: foot.x, y: foot.y, t: 0 };
        if (foot.swing) {
          if (foot.swing.t === undefined) foot.swing = { x: foot.x, y: foot.y, t: 0 }; // it was mid-step when the cat stopped
          foot.swing.t += dt / 0.15;
          const part = smooth(Math.min(1, foot.swing.t));
          foot.x = mix(foot.swing.x, home.x, part);
          foot.y = mix(foot.swing.y, home.y, part);
          foot.lift = Math.sin(part * Math.PI) * Math.min(7, away);
          if (foot.swing.t >= 1) { foot.swing = null; foot.lift = 0; }
        }
      }
      foot.bend = mix(foot.bend, bend, 1 - Math.exp(-dt * 28));
      foot.lx = (foot.x - (m.x - m.ground.x)) / m.face;
      foot.ly = PAD + foot.y - y0 - foot.lift;
    });
  }

  paw(g, x, y, color, raised, tip = 0) {
    const s = this.build.leg;
    if (tip > 0.02) { // toes down
      g.save(); g.translate(x, y); g.rotate(tip);
      this.paw(g, 0, 0, color, raised);
      g.restore();
      return;
    }
    const foot = new Path2D();
    foot.ellipse(x + (raised ? 0 : 3.5), y, (raised ? 8.4 : 9.6) * s, (raised ? 8.2 : 6) * s, 0, 0, TAU);
    this.paint(g, foot, color, 1.9);
    if (raised && this.beans > 0.3) {
      g.fillStyle = '#e59a94'; g.globalAlpha = this.beans; g.beginPath(); g.ellipse(x, y + 2, 3.6 * s, 2.8 * s, 0, 0, TAU);
      for (const [dx, dy] of [[-4.4, -2], [0, -4.4], [4.4, -2]]) { g.moveTo(x + dx * s + 1.6, y + dy * s); g.arc(x + dx * s, y + dy * s, 1.6 * s, 0, TAU); }
      g.fill(); g.globalAlpha = 1;
    } else {
      g.strokeStyle = INK; g.lineWidth = 1.2; g.globalAlpha = 0.65; g.beginPath();
      for (const dx of [4, 8.4]) { g.moveTo(x + dx * s, y); g.lineTo(x + (dx + 0.8) * s, y + 4.4 * s); }
      g.stroke(); g.globalAlpha = 1;
    }
  }

  frontLeg(g, index, near) {
    const { p, bob, build } = this;
    const s = build.leg;
    const { lx: x, ly: y, free, bend } = this.feet[index];
    const walk = free ? 0 : Math.min(1, p.gait / 14);
    const rest = near ? p.bx : p.ax;
    const sx = p.cx + (near ? 5 : -1) + Math.max(-8, Math.min(8, (x - rest) * 0.25)) * walk; // the shoulder glides along
    const sy = p.cy + bob.chest + 6;
    const raised = free && y < PAD - 14;
    let [ex, ey] = joint(sx, sy, x, y, 21, 21, raised ? -1 : 1); // the elbow bends back
    ey = Math.min(ey, Math.max(-7, y - 2));
    let [wx, wy] = [mix(ex, x, 0.6), mix(ey, y - 1, 0.6)];
    if (walk > 0) { // a straighter leg with a wrist that folds
      const tx = x + Math.sin(bend) * 10, ty = y - Math.cos(bend) * 10;
      const long = Math.max(15, Math.hypot(tx - sx, ty - sy) / 2 + 0.4);
      const [nx, ny] = joint(sx, sy, tx, ty, long, long, 1);
      ex = mix(ex, nx, walk); ey = mix(ey, ny, walk); wx = mix(wx, tx, walk); wy = mix(wy, ty, walk);
    }
    this.paint(g, tube([[sx, sy, 9.5 * s], [ex, ey, 7.4 * s], [wx, wy, 6 * s], [x, y - 1, 5.8 * s]]), near ? this.def.fur : this.far, 1.9);
    this.paw(g, x, y, this.sock, raised, Math.max(0, bend - 0.3) * 0.7 * walk);
  }

  backLeg(g, index, near) {
    const { p, bob, build } = this;
    const s = build.leg;
    const { lx: x, ly: y, free, bend } = this.feet[index];
    const color = near ? this.def.fur : this.far;
    if (p.haunch > 0.5) { // folded: a round thigh with the long foot in front of it
      if (near || p.tuck < 0.5) this.paint(g, tube([[p.hx + 4, -6, 6 * s], [p.hx + 26, -5, 5.6 * s]]), this.sock, 1.9);
      if (near) { const thigh = new Path2D(); thigh.ellipse(p.hx + 3, p.hy + 6, p.hr * 0.72 * build.fat, p.hr * 0.66 * build.fat, -0.25, 0, TAU); this.paint(g, thigh, color, 1.6); }
      return;
    }
    const sx = p.hx + (near ? 1 : -4), sy = p.hy + bob.hip + 3;
    const up = free && y < PAD - 25;
    const hx = up ? x - 2 : x - Math.sin(bend) * 14.2, hy = up ? y + 13 : y - Math.cos(bend) * 14.2; // the ankle, which on a cat sits high
    const [kx, ky] = joint(sx, sy, hx, hy, 19, 17, -1); // the knee bends forward
    this.paint(g, tube([[sx, sy, 13.5 * s], [kx, ky, 9.5 * s], [hx, hy, 5.4 * s], [x, y - 1, 5.6 * s]]), color, 1.9);
    this.paw(g, x, y, this.sock, up, up || free ? 0 : Math.max(0, 0.3 - bend) * 0.6);
  }

  tail(g) {
    const { p, build, def, bob } = this;
    let x = p.hx - p.hr * 0.7, y = p.hy + bob.hip - 2 + p.haunch * 12;
    if (this.view !== 'side') { x = bob.sway; y = p.hy + bob.hip - 6; }
    const length = 9.4;
    const joints = [[x, y, build.tail]];
    this.tailAngles.forEach((a, i) => {
      x += Math.cos(a) * length; y += Math.sin(a) * length;
      if (!this.hang && y > -5.5) { // the floor stops it, and it slides along
        y = -5.5;
        if (p.tb < -0.4 && Math.cos(a) < 0.5) x += length * 0.55;
      }
      const fluff = 1 + p.puff * 1.5 * Math.sin(((i + 1) / JOINTS) * 2.4) + (def.build === 'scruffy' ? 0.15 * i * 0.4 : 0);
      joints.push([x, y, build.tail * fluff * (i === JOINTS - 1 ? 0.86 : 1)]);
    });
    this.tailJoints = joints;
    this.paint(g, tube(joints), this.tailColor, 2);
    if (def.pattern === 'stripes') {
      g.strokeStyle = this.dark; g.globalAlpha = 0.5; g.lineCap = 'round'; g.lineWidth = 3.4; g.beginPath();
      for (let i = 2; i < joints.length - 1; i += 2) { const [jx, jy, r] = joints[i], a = this.tailAngles[i] + Math.PI / 2; g.moveTo(jx - Math.cos(a) * r * 0.8, jy - Math.sin(a) * r * 0.8); g.lineTo(jx + Math.cos(a) * r * 0.8, jy + Math.sin(a) * r * 0.8); }
      g.stroke(); g.globalAlpha = 1;
    }
    if (def.pattern === 'socks') this.paint(g, tube(joints.slice(-3)), this.sock, 0);
  }

  body(g) {
    const { p, def, build, bob } = this;
    const hr = p.hr * build.fat + this.breath, cr = p.cr * mix(1, build.fat, 0.6) + this.breath * 0.5;
    const hip = [p.hx, p.hy + bob.hip], chest = [p.cx, p.cy + bob.chest];
    const angle = Math.atan2(chest[1] - hip[1], chest[0] - hip[0]);
    const lift = p.arch + bob.arch;
    const middle = [mix(hip[0], chest[0], 0.5) + Math.sin(angle) * lift, mix(hip[1], chest[1], 0.5) - Math.cos(angle) * lift];
    const spine = [[...hip, hr], [...middle, mix(hr, cr, 0.5) * 0.99], [...chest, cr], [mix(chest[0], p.x, 0.42), mix(chest[1], p.y + bob.head, 0.42), cr * 0.78]];
    const b = tube(spine);
    this.paint(g, b, def.fur, 2.2);
    g.save();
    g.clip(b);
    const along = (k, up, rx, ry, color, turn = 0) => { // a patch placed along the back
      const [a, c, s] = k < 0.5 ? [hip, middle, k * 2] : [middle, chest, k * 2 - 1];
      const size = mix(hr, cr, k);
      g.fillStyle = color; g.beginPath();
      g.ellipse(mix(a[0], c[0], s) + Math.sin(angle) * size * up, mix(a[1], c[1], s) - Math.cos(angle) * size * up, rx, ry, angle + turn, 0, TAU); g.fill();
    };
    const belly = p.ay < -40 && p.dy < -40 ? -1 : 1; // on its back, the pale side is up
    if (def.pattern === 'patches') { along(0.05, 0.6 * belly, 21, 16, def.patches, 0.3); along(0.8, 0.95 * belly, 13, 9, def.patches, -0.3); }
    if (def.pattern === 'stripes') for (let i = 0; i < 6; i++) along(i / 5 - 0.1, 0.9 * belly, 3.2, 15, def.patches, i % 2 ? 0.1 : -0.12);
    g.fillStyle = this.light; g.globalAlpha = def.pattern === 'socks' ? 1 : 0.8; g.beginPath();
    if (belly < 0) g.ellipse(middle[0], middle[1] - 12, 34, 13, 0, 0, TAU);
    else g.ellipse(chest[0] + cr * 0.6, chest[1] + cr * 0.35, cr * 0.66, cr * 0.95, 0.15, 0, TAU);
    g.fill(); g.globalAlpha = 1;
    const low = g.createLinearGradient(0, Math.min(hip[1] - hr, chest[1] - cr), 0, 0); // shade underneath
    low.addColorStop(0.45, '#4b283000'); low.addColorStop(1, '#4b283048');
    g.fillStyle = low; g.fillRect(-110, -150, 230, 155);
    g.strokeStyle = this.dark; g.lineWidth = 1.1; g.globalAlpha = 0.42; g.beginPath(); // short pencil hairs
    for (let i = 0; i < 14; i++) { const k = i / 13, s = ((i * 7) % 5) / 5 - 0.5, x = mix(hip[0] - hr * 0.6, chest[0] + cr * 0.3, k), y = mix(hip[1], chest[1], k) + s * 22; g.moveTo(x, y); g.quadraticCurveTo(x - 4, y + 1, x - 6, y + 4); }
    g.stroke(); g.restore(); g.globalAlpha = 1;
    if (def.build === 'scruffy') {
      const tufts = new Path2D();
      for (const [k, size] of [[0.1, 5], [0.24, 3.6], [0.74, 4.4]]) { const size2 = mix(hr, cr, k), x = mix(hip[0], chest[0], k) + Math.sin(angle) * (size2 + lift * 0.6), y = mix(hip[1], chest[1], k) - Math.cos(angle) * (size2 + lift * 0.6); tufts.moveTo(x + 4, y); tufts.quadraticCurveTo(x - 1, y - size, x - 7, y - size); tufts.quadraticCurveTo(x - 4, y - 1, x - 5, y + 1); }
      this.line(g, tufts, 1.8);
    }
  }

  // One leg seen from the front or from behind.
  frontalLeg(g, index, color, top, width) {
    const s = this.build.leg;
    const { lx: x, ly: y, lift } = this.feet[index];
    const side = index % 2 ? -1 : 1; // b and d are on the left
    const sx = side * width + this.bob.sway;
    const out = side * lift * 0.22; // a lifted leg bends outwards a little
    this.paint(g, tube([[sx, top, 9 * s], [mix(sx, x, 0.55) + out, mix(top, y, 0.55), 7.4 * s], [x, y - 1, 6.4 * s]]), color, 1.9);
    const foot = new Path2D();
    foot.ellipse(x, y, 8.8 * s, (6.2 + lift * 0.12) * s, 0, 0, TAU);
    this.paint(g, foot, this.sock, 1.9);
    if (this.view === 'back') return;
    g.strokeStyle = INK; g.lineWidth = 1.2; g.globalAlpha = 0.65; g.beginPath();
    for (const dx of [-2.8, 2.8]) { g.moveTo(x + dx * s, y + 0.5); g.lineTo(x + dx * s, y + 4.8 * s); }
    g.stroke(); g.globalAlpha = 1;
  }

  frontalBody(g) {
    const { p, def, build, bob } = this;
    const front = this.view === 'front';
    const hr = p.hr * build.fat + this.breath, cr = p.cr * mix(1, build.fat, 0.6);
    const hx = bob.sway, cx = -bob.sway * 0.6, hy = p.hy + bob.hip, cy = p.cy + bob.chest; // hips and shoulders roll against each other
    const b = tube(front ? [[hx, hy, hr], [cx, cy, cr]] : [[cx, cy, cr], [hx, hy, hr]]);
    this.paint(g, b, def.fur, 2.2);
    g.save(); g.clip(b);
    const spot = (x, y, rx, ry, color, a = 1) => { g.globalAlpha = a; g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); g.globalAlpha = 1; };
    if (def.pattern === 'patches') { spot(hx - 15, hy - 8, 15, 14, def.patches); if (!front) spot(hx + 13, hy + 12, 11, 9, def.patches); }
    if (def.pattern === 'stripes') for (let i = 0; i < 4; i++) for (const s of front ? [-1, 1] : [0]) spot(hx + s * 21, hy - 17 + i * 9, front ? 9 : 13 - i, 2.3, def.patches);
    if (front) spot(cx, cy + 5, cr * 0.62, cr * 0.95, this.light, def.pattern === 'socks' ? 1 : 0.8);
    const low = g.createLinearGradient(0, hy - hr, 0, hy + hr);
    low.addColorStop(0.45, '#4b283000'); low.addColorStop(1, '#4b283048');
    g.fillStyle = low; g.fillRect(-60, -120, 120, 120);
    g.restore();
  }

  drawFrontal(g) {
    const { p, def, bob } = this;
    if (this.view === 'front') {
      this.tail(g);
      for (const i of [2, 3]) this.frontalLeg(g, i, this.far, p.hy + bob.hip + 8, 12);
      this.frontalBody(g);
      for (const i of [0, 1]) this.frontalLeg(g, i, def.fur, p.cy + bob.chest + 9, 9.5);
      this.collar(g);
      this.head(g);
    } else {
      for (const i of [0, 1]) this.frontalLeg(g, i, this.far, p.cy + bob.chest + 14, 8.5);
      this.head(g);
      for (const i of [2, 3]) this.frontalLeg(g, i, def.fur, p.hy + bob.hip + 9, 11.5);
      this.frontalBody(g);
      this.tail(g);
    }
  }

  ear(g, side) {
    const { p, def } = this;
    const twitch = side < 0 ? this.earL : this.earR;
    const turn = p.turn * -3.5;
    g.save();
    g.translate(side * 21 + turn, -19 - p.nod * -2);
    g.rotate(side * (0.12 + p.ears * 0.95 + twitch * 0.5));
    g.scale(1 - Math.max(0, p.turn * side) * 0.18, 1 - p.ears * 0.18);
    const outer = new Path2D('M-15 8Q-13 -14 -3 -27Q0 -31 3 -27Q13 -14 15 8Q0 14 -15 8Z');
    this.paint(g, outer, side < 0 && def.pattern === 'patches' ? def.patches : def.fur);
    if (this.view === 'back') { g.restore(); return; }
    this.paint(g, new Path2D('M-8 5Q-7 -10 -1 -19Q0 -21 1 -19Q7 -10 8 5Q0 9 -8 5Z'), '#eaa8a2', 0);
    g.strokeStyle = this.light; g.lineCap = 'round'; g.lineWidth = 1.7; g.beginPath(); // fluff in the ear
    g.moveTo(-side * 6, 5); g.quadraticCurveTo(-side * 5, -3, -side * 1, -7); g.moveTo(-side * 2, 6); g.quadraticCurveTo(-side * 1, 0, side * 2, -3); g.stroke();
    g.restore();
  }

  head(g) {
    const { p, def, build, bob } = this;
    g.save();
    g.translate(p.x, p.y + bob.head);
    g.rotate(p.tilt);
    g.scale(build.head, build.head);
    this.headAt = g.getTransform();
    // Features slide across a round face when the head turns. That is what makes it look solid.
    const fx = (this.fx = p.turn * 9), fy = (this.fy = p.nod * 7);
    this.ear(g, -1);
    this.ear(g, 1);
    const face = new Path2D(); // wide and soft, with fluffy cheeks
    face.moveTo(0, -29); face.bezierCurveTo(23, -30, 38, -16, 39, 3); face.quadraticCurveTo(40, 7, 44, 9); face.quadraticCurveTo(39, 11, 37, 11); face.quadraticCurveTo(37, 16, 39, 18); face.quadraticCurveTo(33, 19, 30, 18);
    face.bezierCurveTo(18, 31, -18, 31, -30, 18); face.quadraticCurveTo(-33, 19, -39, 18); face.quadraticCurveTo(-37, 16, -37, 11); face.quadraticCurveTo(-39, 11, -44, 9); face.quadraticCurveTo(-40, 7, -39, 3); face.bezierCurveTo(-38, -16, -23, -30, 0, -29);
    this.paint(g, face, def.fur);
    g.save(); g.clip(face);
    if (def.pattern === 'patches') { g.fillStyle = def.patches; g.beginPath(); g.ellipse(-20 + fx * 0.7, -12 + fy * 0.5, 19, 19, -0.5, 0, TAU); g.fill(); }
    if (def.pattern === 'stripes') {
      g.strokeStyle = def.patches; g.lineWidth = 4.4; g.lineCap = 'round'; g.beginPath();
      for (const dx of [-10, 0, 10]) { g.moveTo(dx * 1.2 + fx * 0.6, -33); g.lineTo(dx + fx * 0.8, (dx ? -18 : -15) + fy * 0.5); }
      for (const s of [-1, 1]) for (const dy of [2, 10]) { g.moveTo(s * 42, dy); g.lineTo(s * 31 + fx * 0.4, dy + 1); }
      g.stroke();
    }
    if (this.view === 'back') { // only fur to see
      g.fillStyle = coatPattern(g); g.fill(face);
      g.restore(); g.restore();
      return;
    }
    g.fillStyle = this.light;
    if (def.pattern === 'socks') { g.beginPath(); g.moveTo(fx * 0.7, -27 + fy); g.quadraticCurveTo(7 + fx, -4, 12 + fx, 12 + fy); g.lineTo(-12 + fx, 12 + fy); g.quadraticCurveTo(-7 + fx, -4, fx * 0.7, -27 + fy); g.fill(); }
    g.beginPath(); g.ellipse(-7 + fx * 1.15, 13 + fy, 11, 8.6, 0, 0, TAU); g.ellipse(7 + fx * 1.15, 13 + fy, 11, 8.6, 0, 0, TAU); g.fill();
    g.fillStyle = '#ea8778'; g.globalAlpha = 0.34 + p.happy * 0.3; g.beginPath(); g.ellipse(-26 + fx * 0.7, 10 + fy * 0.8, 7, 4.6, 0, 0, TAU); g.ellipse(26 + fx * 0.7, 10 + fy * 0.8, 7, 4.6, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
    g.fillStyle = coatPattern(g); g.fill(face);
    g.restore();
    this.eyes(g);

    const mx = fx * 1.25, my = fy + 1;
    if (p.mouth > 0.12) {
      const m = new Path2D(); m.ellipse(mx, my + 13 + p.mouth * 4.5, 3.6 + p.mouth * 4, 1 + p.mouth * 8, 0, 0, TAU); this.paint(g, m, '#8c3a42', 1);
      g.save(); g.clip(m); g.fillStyle = '#ec9a98'; g.beginPath(); g.ellipse(mx, my + 16 + p.mouth * 11, 5, 5.5, 0, 0, TAU); g.fill();
      if (p.mouth > 0.6) { g.fillStyle = '#fffaf0'; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(mx + s * 5.6, my + 8); g.lineTo(mx + s * 3.4, my + 14.5); g.lineTo(mx + s * 1.6, my + 8); } g.fill(); }
      g.restore();
    } else {
      const m = new Path2D(); m.moveTo(mx, my + 8); m.lineTo(mx, my + 11); m.quadraticCurveTo(mx - 3.5, my + 15.5, mx - 7.5, my + 11.5 - p.happy); m.moveTo(mx, my + 11); m.quadraticCurveTo(mx + 3.5, my + 15.5, mx + 7.5, my + 11.5 - p.happy); this.line(g, m, 1.8);
    }
    const nose = new Path2D(); nose.moveTo(mx - 4, my + 4.4); nose.quadraticCurveTo(mx, my + 2.6, mx + 4, my + 4.4); nose.quadraticCurveTo(mx + 3, my + 8.8, mx, my + 9); nose.quadraticCurveTo(mx - 3, my + 8.8, mx - 4, my + 4.4);
    this.paint(g, nose, '#d9787a', 0.7);
    g.strokeStyle = def.pattern === 'socks' ? '#e6e1e8' : INK; g.lineWidth = 1.1; g.lineCap = 'round'; g.globalAlpha = 0.6; g.beginPath();
    for (const s of [-1, 1]) for (const [dy, end] of [[9, 3], [12, 12], [15, 21]]) { const x = mx + s * 16; g.moveTo(x, dy + fy); g.quadraticCurveTo(x + s * 14, dy + fy - 3 + this.earR * 3, x + s * 28, end + fy + this.breath); }
    g.stroke();
    g.restore();
    g.globalAlpha = 1;
  }

  eyes(g) {
    const { p, def, look } = this;
    const open = p.eyes * this.blink;
    const lash = def.pattern === 'socks' ? '#1f1c2b' : '#3a2822';
    for (const side of [-1, 1]) {
      const x = side * 17 + this.fx, y = -2 + this.fy;
      const thin = 1 - Math.max(0, p.turn * side) * 0.16;
      if (open < 0.2) {
        const lid = new Path2D();
        if (p.happy > 0.4) lid.arc(x, y + 5, 8, 1.15 * Math.PI, 1.85 * Math.PI); else lid.arc(x, y - 4, 8, 0.16 * Math.PI, 0.84 * Math.PI);
        g.strokeStyle = def.pattern === 'socks' ? '#f0e9e0' : lash; g.lineCap = 'round'; g.lineWidth = 2.8; g.stroke(lid);
        continue;
      }
      const r = 10.4 + p.wide * 1.7;
      const eye = new Path2D(); eye.ellipse(x, y, r * thin, r * Math.min(1, open), 0, 0, TAU);
      g.save();
      g.fillStyle = lash; g.lineWidth = 3.6; g.strokeStyle = lash; g.stroke(eye); g.clip(eye);
      const iris = g.createRadialGradient(x, y + 5, 1, x, y, r + 1);
      iris.addColorStop(0, tint(def.eyes, 0.55)); iris.addColorStop(0.65, def.eyes); iris.addColorStop(1, tint(def.eyes, -0.45));
      g.fillStyle = iris; g.fillRect(x - 14, y - 14, 28, 28);
      const px = x + look.x * 3.4 + p.turn * 1.2, py = y + look.y * 2.8;
      g.fillStyle = '#1d1413'; g.beginPath(); g.ellipse(px, py, (5.4 + p.wide * 1.9) * thin, r * 0.74, 0, 0, TAU); g.fill();
      g.fillStyle = '#fffef8'; g.beginPath(); g.ellipse(px + 3, py - 4.4, 3.2, 3.5, 0, 0, TAU); g.ellipse(px - 3.2, py + 3.8, 1.7, 1.7, 0, 0, TAU); g.fill();
      if (p.lid > 0.1) { g.fillStyle = def.fur; g.beginPath(); g.moveTo(x - 15, y - 15); g.lineTo(x + 15, y - 15); g.lineTo(x + 15, y - 5 + side * -2); g.lineTo(x - 15, y - 5 + side * 2); g.closePath(); g.globalAlpha = p.lid; g.fill(); }
      g.restore();
      const top = new Path2D(); // a stronger upper lid, with a little flick
      top.ellipse(x, y, r * thin + 0.6, r * Math.min(1, open) + 0.6, 0, Math.PI * 1.08, Math.PI * 1.92);
      top.moveTo(x + side * r * thin, y - 3); top.lineTo(x + side * (r * thin + 3.6), y - 6.4);
      g.strokeStyle = lash; g.lineCap = 'round'; g.lineWidth = 2.5; g.stroke(top);
    }
  }

  // Cat eyes shine in the dark. Called after the light has been painted.
  shine(g, strength) {
    if (!this.headAt || this.view === 'back' || this.p.eyes * this.blink < 0.3) return;
    g.save();
    g.setTransform(this.headAt);
    g.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      const x = side * 17 + this.fx, y = -2 + this.fy;
      const glow = g.createRadialGradient(x, y, 2, x, y, 19);
      glow.addColorStop(0, '#d8ffb0c0'); glow.addColorStop(0.45, '#9fdc7a66'); glow.addColorStop(1, '#9fdc7a00');
      g.globalAlpha = strength; g.fillStyle = glow; g.fillRect(x - 19, y - 19, 38, 38);
    }
    g.restore();
  }

  collar(g) {
    const { p, build, bob } = this;
    const hy = p.y + bob.head;
    const x = mix(p.cx, p.x, 0.36), y = mix(p.cy, hy, 0.36), a = Math.atan2(hy - p.cy, p.x - p.cx) + Math.PI / 2;
    g.save(); g.translate(x, y); g.rotate(a);
    const w = 15.5 * mix(1, build.fat, 0.8);
    const band = new Path2D(); band.ellipse(0, 0, w, 6, 0, 0.1, Math.PI - 0.1);
    g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 8.4; g.stroke(band); g.strokeStyle = this.def.collar ?? '#b5545f'; g.lineWidth = 4.8; g.stroke(band);
    g.restore();
    const tag = new Path2D(); tag.arc(x + Math.cos(a + 1.3) * 9, y + Math.sin(a + 1.3) * 9 + 2, 4.8, 0, TAU); // a little bell
    this.paint(g, tag, '#e9bd52', 1.2);
    g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + Math.cos(a + 1.3) * 9 - 3, y + Math.sin(a + 1.3) * 9 + 3); g.lineTo(x + Math.cos(a + 1.3) * 9 + 3, y + Math.sin(a + 1.3) * 9 + 3); g.stroke();
  }

  draw(g) {
    const { p } = this;
    const wrapped = p.haunch > 0.5 && !this.hang && p.tb < -0.3; // the tail lies around the paws
    g.save();
    if (Math.abs(this.pitch) > 0.01) { g.translate(0, -40); g.rotate(-this.pitch); g.translate(0, 40); }
    g.scale(1 + p.squash, 1 - p.squash);
    if (this.view !== 'side') {
      g.scale(1 + this.turning * 0.2, 1);
      this.drawFrontal(g);
      g.restore();
      return;
    }
    g.scale(1 - this.turning * 0.35, 1);
    if (!wrapped && !this.boxed) this.tail(g);
    this.backLeg(g, 2, false);
    if (p.tuck < 0.5) this.frontLeg(g, 0, false);
    this.body(g);
    if (p.tuck < 0.5) this.frontLeg(g, 1, true);
    this.backLeg(g, 3, true);
    if (wrapped && !this.boxed) this.tail(g);
    if (p.tuck >= 0.5) { this.paw(g, p.cx + 6, -5, this.sock, false); this.paw(g, p.cx + 17, -5, this.sock, false); }
    this.collar(g);
    this.head(g);
    if (p.gait < 1 && p.by < -58 && p.haunch > 0.5) this.frontLeg(g, 1, true); // a paw in front of the face
    g.restore();
  }
}
