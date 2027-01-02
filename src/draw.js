// Draws the cafe. It only reads the simulation state and never changes it.

import { ROOM } from './sim/cafe.js';
import { jumpAt } from './sim/cats.js';
import { CatFigure } from './draw-cat.js';
import { tailSignal } from './sim/tail.js';
import { Light, PENDANTS } from './light.js';

// Where assets/room/room.webp sits around the room, and the hole for the window panes.
const VIEW = { x: -420, y: -320, width: 2240, height: 1400 };
const PANE = { x: 484, y: 54, width: 302, height: 196 };
export const ROOM_PICTURES = { room: 'room.webp', day: 'day.webp', night: 'night.webp', pendant: 'pendant.png' };

const THOUGHTS = {
  sleepy: '💤', sneaky: '😼', food: '🐟', up: '⬆️', look: '👀', play: '🧶', company: '🐾', scared: '❗', love: '💛',
  surprised: '❗', annoyed: '💢', sad: '💧', smug: '✨', yuck: '🤢', puzzled: '❓',
};
const TAU = Math.PI * 2;

export class Display {
  constructor(canvas, pictures, room) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d', { alpha: false });
    this.pictures = pictures;
    this.room = room;
    this.last = new Map(); // positions one tick ago, to draw smooth movement
    this.figures = new Map();
    this.bits = []; // hearts, dust, notes
    this.light = new Light();
    this.time = 0;
    this.resize(0);
  }

  reset() { this.last.clear(); this.figures.clear(); this.bits = []; }

  resize(trayHeight) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * ratio);
    this.canvas.height = Math.round(this.h * ratio);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.ratio = ratio;
    const free = this.h - trayHeight;
    this.scale = Math.min(this.w / ROOM.width, free / ROOM.height);
    this.left = (this.w - ROOM.width * this.scale) / 2;
    this.top = free - ROOM.height * this.scale;
    this.view = { s: this.scale * ratio, x: this.left * ratio, y: this.top * ratio };
    this.light.resize(this.canvas.width, this.canvas.height);
    // The room picture is scaled once here, so each frame only has to copy it.
    this.background = document.createElement('canvas');
    this.background.width = this.canvas.width;
    this.background.height = this.canvas.height;
    const b = this.background.getContext('2d');
    b.imageSmoothingQuality = 'high';
    this.useRoom(b);
    if (this.room.room) b.drawImage(this.room.room, VIEW.x, VIEW.y, VIEW.width, VIEW.height);
  }

  toRoom(px, py) { return { x: (px - this.left) / this.scale, y: (py - this.top) / this.scale }; }
  toScreen(x, y) { return { x: x * this.scale + this.left, y: y * this.scale + this.top }; }
  useRoom(g) { g.setTransform(this.view.s, 0, 0, this.view.s, this.view.x, this.view.y); }

  remember(cafe) { // call just before each simulation step
    for (const c of cafe.state.cats) this.last.set(c.id, { x: c.x, y: c.y, z: c.z });
    for (const o of cafe.state.objects) this.last.set(o.id, { x: o.x, y: o.y, z: o.z });
  }

  between(thing, part) {
    const was = this.last.get(thing.id);
    if (!was || thing.held || Math.hypot(was.x - thing.x, was.y - thing.y) > 250) return thing;
    const mix = (k) => was[k] + (thing[k] - was[k]) * part;
    return { x: mix('x'), y: mix('y'), z: mix('z') };
  }

  // Back to front. A cat on something is drawn just after it, a cat inside something just before.
  order(cafe) {
    const depth = (t, isCat) => {
      if (isCat) return t.jump || !t.on ? (t.inside ? (cafe.object(t.jump?.base)?.y ?? t.y) - 0.5 : t.y + 0.2) : t.y + (t.inside ? -0.5 : 0.6);
      if (t.held) return 5000;
      return t.y + (t.on ? 0.8 : cafe.state.cats.some((c) => c.carrying === t.id) ? 1 : 0);
    };
    return [
      ...cafe.state.objects.map((o) => ({ thing: o, isCat: false, depth: depth(o, false) })),
      ...cafe.state.cats.map((c) => ({ thing: c, isCat: true, depth: depth(c, true) })),
    ].sort((a, b) => a.depth - b.depth);
  }

  // Hearts, notes and stars for things that just happened.
  react(cafe, event) {
    const thing = event.cat ? cafe.cat(event.cat) : cafe.object(event.id);
    if (!thing) return;
    const y = thing.y - thing.z;
    const top = y - (event.cat ? 130 : cafe.def(thing).height);
    const add = (kind, n, spread, up) => { for (let i = 0; i < n; i++) this.bits.push({ kind, x: thing.x + (Math.random() - 0.5) * spread, y: top + Math.random() * 20, vx: (Math.random() - 0.5) * 50, vy: -up * (0.6 + Math.random() * 0.8), age: -i * 0.12, life: 1.5 }); };
    if (event.type === 'hum') add('heart', 1, 40, 45);
    if (event.type === 'purr') add('heart', 5, 60, 55);
    if (event.type === 'ding') add('note', 3, 50, 60);
    if (event.type === 'clink') add('star', 6, 70, 80);
  }

  figure(cafe, c, dt, part) {
    let f = this.figures.get(c.id);
    const at = this.between(c, part);
    if (!f) {
      f = { rig: new CatFigure(cafe.catDef(c), cafe.state.cats.indexOf(c) + 1), jump: null, face: c.dir, side: c.dir, x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, land: 0 };
      this.figures.set(c.id, f);
    }
    const base = c.on ? cafe.object(c.on) : null;
    let pose = this.pose(cafe, c);
    let look = this.interest(cafe, c, f);
    let pitch = 0;
    let squash = 0;
    let air = false;
    const clock = cafe.state.tick - 1 + part;

    if (c.jump) { if (f.jump?.at !== c.jump.at) f.offset = null; f.jump = c.jump; }
    const j = f.jump;
    if (j && (j.lost || clock >= j.at + j.crouch + j.air)) {
      f.jump = null;
      if (!j.lost) { f.land = 0.22; Object.assign(f, { x: j.x1, y: j.y1, z: j.z1, vx: 0, vy: 0 }); }
    }
    if (f.jump && clock >= j.at + j.crouch) {
      // In the air: tip along the arc, stretch out, tuck at the top, then reach for the landing.
      air = true;
      f.offset ??= { x: f.x - j.x0, y: f.y - j.y0 };
      const now = jumpAt(j, clock), next = jumpAt(j, clock + 0.2), before = jumpAt(j, clock - 0.2);
      const left = 1 - now.k;
      Object.assign(f, { x: now.x + f.offset.x * left, y: now.y + f.offset.y * left, z: now.z, vx: 0, vy: 0 });
      f.side = j.x1 >= j.x0 ? 1 : -1;
      const climb = Math.atan2(next.z - before.z, Math.abs(next.x - before.x) + 6);
      const steep = Math.min(1, 0.3 + Math.abs(j.z1 - j.z0) / 320); // small hops stay level
      pitch = Math.max(-0.7, Math.min(1.05, climb * 0.8)) * steep * Math.min(1, left * 5);
      const phase = now.k / now.top;
      pose = phase < 0.75 ? 'launch' : now.k < now.top + (1 - now.top) * 0.35 ? 'leap' : 'land';
      squash = pose === 'launch' ? 0.09 : 0;
    } else if (f.jump) {
      pose = 'crouch';
      squash = 0.07;
      this.follow(f, { x: j.x0, y: j.y0 }, dt);
      f.side = j.x1 >= j.x0 ? 1 : -1;
      look = { x: 0.7, y: j.z1 > j.z0 + 60 ? -1 : j.z1 < j.z0 - 60 ? 1 : 0 };
    } else if (base) {
      const old = f.on === c.on ? f.x - base.x : null;
      Object.assign(f, { x: at.x, y: at.y, z: at.z, vx: 0, vy: 0 });
      const along = old === null || dt <= 0 ? 0 : (f.x - base.x - old) / dt;
      if (Math.abs(along) > 25) { pose = 'walk'; f.vx = along; f.side = Math.sign(along); } else f.side = c.dir;
    } else {
      this.follow(f, at, dt);
      f.z = at.z;
      const speed = Math.hypot(f.vx, f.vy);
      if (speed > 22 && !['walk', 'run', 'flee'].includes(pose)) pose = speed > 210 ? 'run' : 'walk'; // still slowing down
      if (speed < 14 && ['walk', 'run', 'flee'].includes(pose) && c.act.phase !== 'go') pose = 'sit';
      if (Math.abs(f.vx) > 24) f.side = Math.sign(f.vx); else if (speed < 14) f.side = c.dir;
      if (f.z > 4) { pose = 'land'; air = true; }
    }
    f.on = c.on;
    if (f.land > 0) { f.land -= dt; if (!f.jump) { pose = 'crouch'; squash = 0.16 * Math.max(0, f.land / 0.22); } }

    // Walking towards the player or away has its own view. The cat changes sides behind that turn.
    const turned = f.rig.turnTo(f.vx, f.vy, !air && !base && ['walk', 'run', 'flee'].includes(pose), dt);
    if (turned) f.face = f.side;
    if (f.rig.view === 'side') f.face += (f.side - f.face) * (1 - Math.exp(-dt * 18));
    f.scale = (f.face < 0 ? -1 : 1) * Math.max(0.5, Math.abs(f.face));
    f.rig.boxed = !!(base && c.inside && !cafe.isTall(base)); // its tail is in the box too
    f.rig.signal = tailSignal(cafe, c);
    f.rig.shake = c.petted?.where === 'paws';
    f.rig.hang = !!(base && !c.inside && !f.jump && cafe.seat(base) > 80);
    // Paws are pinned to the floor, or to the thing the cat stands on.
    const ground = base ? { x: base.x, y: base.y, id: base.id } : { x: 0, y: 0, id: 0 };
    f.rig.update(pose, dt, this.time, { x: f.x, y: f.y, vx: f.vx, vy: f.vy, face: f.scale, ground, air, pitch, squash }, look);
    if (!air && Math.hypot(f.vx, f.vy) > 220 && Math.random() < dt * 9) this.bits.push({ kind: 'dust', x: f.x - f.side * 40, y: f.y, vx: -f.side * 30, vy: -14, age: 0, life: 0.6 });
    return f;
  }

  // The body speeds up and slows down like something with weight, instead of starting and stopping dead.
  follow(f, to, dt) {
    const stiff = 11;
    for (let left = dt; left > 0; left -= 0.01) {
      const h = Math.min(0.01, left);
      f.vx += (stiff * stiff * (to.x - f.x) - 2 * stiff * f.vx) * h;
      f.vy += (stiff * stiff * (to.y - f.y) - 2 * stiff * f.vy) * h;
      f.x += f.vx * h;
      f.y += f.vy * h;
    }
  }

  // What a cat is looking at: your finger, what it is busy with, or something moving nearby.
  interest(cafe, c, f) {
    const near = (p, reach) => p && Math.hypot(p.x - f.x, p.y - f.y) < reach;
    const finger = this.finger && this.time - this.finger.time < 1.5 ? this.finger : null;
    let at = null;
    if (near(finger, 520)) at = finger;
    else if (typeof c.act.target === 'string') { const o = cafe.cat(c.act.target); at = o && { x: o.x, y: o.y - o.z - 80 }; }
    else if (c.act.target && c.act.target !== c.on) { const o = cafe.object(c.act.target); at = o && { x: o.x, y: o.y - o.z - cafe.def(o).height / 2 }; }
    if (!at) {
      const moving = cafe.state.objects.find((o) => (o.held || cafe.isRolling(o)) && near(o, 600)) ?? cafe.state.cats.find((o) => o !== c && o.act.run && near(o, 500));
      if (moving) at = { x: moving.x, y: moving.y - moving.z - 40 };
    }
    if (!at) return null;
    const limit = (v) => Math.max(-1, Math.min(1, v));
    return { x: limit(((at.x - f.x) * c.dir) / 220), y: limit((at.y - (f.y - f.z - 80)) / 220) };
  }

  pose(cafe, c) {
    const busy = (cafe.state.tick - (c.act.started ?? 0)) / 10; // seconds
    const { act } = c;
    const icon = c.thought?.icon;
    if (act.phase === 'go') return ['flee', 'hide'].includes(act.type) ? 'flee' : act.run ? 'run' : 'walk';
    const pet = c.petted && c.petted.until > cafe.state.tick ? c.petted : null;
    if (pet && !c.inside) {
      const asleep = act.type === 'nap';
      if (act.type === 'petted' || asleep) {
        if (pet.rolled) { // first it flops down, then it rolls over
          const { tick } = cafe.state;
          if (tick - pet.rolled < 5) return 'snug';
          return pet.where === 'belly' && tick - pet.at < 14 ? 'rub' : 'belly';
        }
        if (pet.how === 'love') return asleep && pet.where !== 'belly' ? 'snug' : { head: 'nuzzle', chin: 'chin', back: 'arch', belly: 'belly', tail: 'arch', paws: 'bat' }[pet.where];
        if (pet.how === 'fine') return asleep ? 'snug' : 'content';
        return { belly: 'swat', tail: 'tailback' }[pet.where] ?? 'grumpy';
      }
    }
    if (c.inside) return act.type === 'hide' ? 'scared' : 'sit';
    if (act.type === 'nap') {
      if (icon === 'smug') return 'smug';
      const bed = c.on ? cafe.object(c.on) : null;
      if (bed && cafe.has(bed, 'soft') && busy < 3.5) return 'knead';
      return busy > 9 && (c.act.started ?? 0) % 3 === 0 ? 'belly' : 'sleep'; // some naps are deeper than others
    }
    if (icon === 'love' && act.type !== 'visit') return 'love';
    if (icon === 'smug') return 'smug';
    if (act.type === 'play with') return c.on && !cafe.object(act.target)?.on ? 'loaf' : busy < 1.3 ? 'wiggle' : 'bat';
    return { eat: 'eat', sniff: 'sniff', 'knock over': 'paw', groom: 'groom', visit: 'love', ask: 'ask', perch: 'loaf', stretch: 'stretch' }[act.type] ?? 'sit';
  }

  draw(cafe, part, selected, dt) {
    const { g, light } = this;
    this.time += dt;
    const t = this.time;
    light.update(cafe, dt, t);
    this.useRoom(g);
    this.drawSky(g, t);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.background, 0, 0);
    this.useRoom(g);
    this.drawPendants(g, t);

    const items = this.order(cafe).map((i) => {
      if (i.isCat) return { ...i, figure: this.figure(cafe, i.thing, dt, part) };
      const p = this.between(i.thing, part);
      return { ...i, at: p };
    });
    for (const i of items) this.drawShadow(g, cafe, i);
    for (const i of items) {
      const p = i.figure ?? i.at;
      g.save();
      g.translate(p.x, p.y - p.z);
      if (i.isCat) { g.scale(p.scale, 1); i.figure.rig.draw(g); }
      else this.drawObject(g, cafe, i.thing, t);
      g.restore();
    }
    light.apply(g, this.canvas, this.view);
    this.useRoom(g);

    // Everything below is drawn on top of the light, so it stays easy to see.
    for (const i of items) if (i.isCat) this.drawShine(g, cafe, items, i);
    for (const i of items) if (!i.isCat && i.thing.id === selected) this.drawSelection(g, cafe, i.thing, i.at);
    this.drawBits(g, dt);
    for (const i of items) {
      if (i.isCat && i.thing.thought) this.drawThought(g, i.figure.x + i.thing.dir * 30, i.figure.y - i.figure.z - 172, i.thing.thought.icon, t);
    }
  }

  drawSky(g, t) {
    const { x, y, width, height } = PANE;
    const night = this.light.night;
    g.save();
    g.beginPath(); g.rect(x - 4, y - 4, width + 8, height + 8); g.clip();
    if (this.room.day) g.drawImage(this.room.day, x - 3, y - 3, width + 6, height + 6);
    if (night > 0 && this.room.night) { g.globalAlpha = night; g.drawImage(this.room.night, x - 3, y - 3, width + 6, height + 6); }
    g.fillStyle = '#fff6d8';
    for (let i = 0; i < 26; i++) {
      g.globalAlpha = night * (0.45 + 0.5 * Math.sin(t * (1 + (i % 5) * 0.4) + i * 2));
      if (g.globalAlpha > 0.02 && night > 0.02) { g.beginPath(); g.arc(x + ((i * 83) % width), y + ((i * 47) % 86), 1 + (i % 3) * 0.5, 0, TAU); g.fill(); }
    }
    for (let i = 0; i < 3; i++) { // clouds drift past
      const cx = x + ((i * 150 + t * (5 + i)) % (width + 160)) - 80, cy = y + 34 + i * 19;
      g.globalAlpha = 0.72 - night * 0.55; g.fillStyle = night > 0.5 ? '#aab2d8' : '#fffaf0';
      g.beginPath(); g.ellipse(cx, cy, 36, 8, 0, 0, TAU); g.ellipse(cx - 11, cy - 6, 15, 10, 0, 0, TAU); g.ellipse(cx + 10, cy - 8, 18, 12, 0, 0, TAU); g.fill();
    }
    g.restore();
  }

  drawPendants(g, t) {
    const top = -this.top / this.scale;
    PENDANTS.forEach((p, i) => {
      g.save();
      g.translate(p.x, Math.min(top, -60));
      const length = p.y - Math.min(top, -60);
      g.rotate(Math.sin(t * 0.7 + i * 2) * 0.006);
      g.strokeStyle = '#4b3830'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, length); g.stroke();
      if (this.room.pendant) g.drawImage(this.room.pendant, -50, length, 100, 90);
      g.restore();
    });
  }

  drawShadow(g, cafe, { thing, isCat, figure, at }) {
    if (thing.on) return;
    const p = figure ?? at;
    const s = this.light.shadow(p.x, p.y);
    const rx = isCat ? (figure.rig.view === 'side' ? 52 : 34) : cafe.def(thing).width * 0.5;
    const tall = isCat ? 60 : Math.min(cafe.def(thing).height, 150);
    const soft = Math.max(0.25, 1 - p.z / 300);
    g.save();
    g.translate(p.x, p.y);
    g.fillStyle = '#3a1f24';
    g.globalAlpha = 0.3 * soft; g.beginPath(); g.ellipse(0, 1, rx, 11, 0, 0, TAU); g.fill();
    for (const [k, a] of [[1, 0.07], [0.8, 0.08], [0.6, 0.08]]) { // a soft edge, made of three layers
      g.globalAlpha = a * s.strength * soft; g.beginPath();
      g.ellipse(s.x * tall * 0.75 * k, 4 + s.y * tall * 0.3 * k, rx * (0.95 + Math.abs(s.x) * 0.5) * k, (13 + Math.abs(s.y) * 14) * k, s.x * s.y * 0.3, 0, TAU); g.fill();
    }
    g.restore();
  }

  drawObject(g, cafe, o, t) {
    const { width, height, properties, actions } = cafe.def(o);
    const { tick } = cafe.state;
    const rolling = cafe.isRolling(o);
    if (o.shakeUntil > tick) g.rotate(Math.sin(t * 40) * 0.09 * Math.min(1, (o.shakeUntil - tick) / 6));
    else if (rolling) { g.translate(0, Math.sin(t * 40) * 1.2); g.rotate(Math.sin(t * 17) * 0.012); }
    if (o.held) { g.rotate(Math.sin(t * 5) * 0.03); g.scale(1.05, 1.05); }
    if (properties.includes('soft')) { // soft things sink under a cat
      const load = cafe.riders(o).some((c) => !this.figures.get(c.id)?.jump) ? 1 : 0;
      const sink = this.sink ??= new Map();
      const now = (sink.get(o.id) ?? 0) + (load - (sink.get(o.id) ?? 0)) * 0.15;
      sink.set(o.id, now); g.scale(1 + now * 0.04, 1 - now * 0.1);
    }
    if (o.flip) g.scale(-1, 1);
    if (cafe.isTipped(o)) { g.translate(-height * 0.4, -width * 0.42); g.rotate(-Math.PI / 2 + 0.12); g.translate(0, height * 0.45); }
    const picture = this.pictures.get(o.kind);
    if (cafe.isEmpty(o)) this.drawCrumbs(g, width);
    else if (picture) g.drawImage(picture, -width / 2, -height, width, height);
    else { g.fillStyle = '#d9ab73'; g.fillRect(-width / 2, -height, width, height); }

    const on = this.light.glow.get(o.id) ?? 0;
    if (on > 0) { // the lit part itself
      g.globalCompositeOperation = 'lighter';
      const r = width * 0.62, y = -height * 0.8;
      const lit = g.createRadialGradient(0, y, 2, 0, y, r);
      lit.addColorStop(0, `rgba(255,214,130,${0.6 * on})`); lit.addColorStop(1, 'rgba(255,190,90,0)');
      g.fillStyle = lit; g.fillRect(-r, y - r, r * 2, r * 2);
      g.globalCompositeOperation = 'source-over';
    }
    const warmFood = properties.includes('tasty') && !cafe.isEmpty(o);
    const kettle = properties.includes('warm') && !actions.includes('glow');
    if ((warmFood || kettle) && !cafe.isTipped(o)) this.drawSteam(g, t + o.id, kettle ? width * 0.28 : 0, -height + 4);
    if (properties.includes('shiny') && !cafe.isTipped(o)) this.drawTwinkle(g, (t * 0.32 + o.id * 0.37) % 1, -width * 0.2, -height * 0.72);
  }

  drawSteam(g, t, x, y) {
    g.save();
    g.strokeStyle = '#fffaf0'; g.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const k = (t * 0.35 + i * 0.5) % 1;
      g.globalAlpha = Math.sin(k * Math.PI) * 0.55; g.lineWidth = 3 + k * 3;
      const px = x + (i - 0.5) * 12, py = y - k * 34;
      g.beginPath(); g.moveTo(px, py); g.bezierCurveTo(px + 7, py - 6, px - 7 + Math.sin(t) * 3, py - 13, px + 3, py - 20); g.stroke();
    }
    g.restore();
  }

  drawTwinkle(g, k, x, y) {
    if (k > 0.22) return;
    const s = Math.sin((k / 0.22) * Math.PI) * 13;
    g.fillStyle = '#fffbe2'; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? s * 0.22 : s; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    g.fill();
  }

  // Any eaten food, invented ones too, leaves an empty plate until it is refilled.
  drawCrumbs(g, width) {
    const r = width / 2 - 2;
    for (const [color, y, rx, ry] of [['#aebcb8', -7, r, 10], ['#f0f1e6', -10, r, 10], ['#d6ded6', -10, r * 0.72, 6]]) { g.fillStyle = color; g.beginPath(); g.ellipse(0, y, rx, ry, 0, 0, TAU); g.fill(); }
    g.strokeStyle = '#4b3830'; g.lineWidth = 1.8; g.beginPath(); g.ellipse(0, -10, r, 10, 0, 0, TAU); g.moveTo(r, -9); g.ellipse(0, -7, r, 10, 0, 0, Math.PI); g.stroke();
    g.fillStyle = '#b8742f';
    for (const [x, y, size] of [[-0.4, -11, 3.2], [-0.12, -8, 2.3], [0.1, -13, 2.8], [0.36, -9, 3.6], [0.22, -7, 1.8]]) { g.beginPath(); g.arc(x * r, y, size, 0, TAU); g.fill(); }
  }

  drawShine(g, cafe, items, item) {
    const f = item.figure;
    const x = f.x + f.face * f.rig.p.x, y = f.y - f.z + f.rig.p.y;
    const dark = this.light.darkness(x, y);
    if (dark < 0.15) return;
    const hidden = items.some((o) => !o.isCat && o.depth > item.depth && Math.abs(o.thing.x - x) < cafe.def(o.thing).width / 2 && y < o.thing.y - o.thing.z && y > o.thing.y - o.thing.z - cafe.def(o.thing).height);
    if (!hidden) f.rig.shine(g, Math.min(1, dark * 1.1));
  }

  drawSelection(g, cafe, o, p) {
    const { width, height } = cafe.def(o);
    g.save();
    g.translate(p.x, p.y - p.z);
    g.setLineDash([13, 10]); g.lineDashOffset = -this.time * 14; g.lineCap = 'round';
    g.beginPath(); g.roundRect(-width / 2 - 13, -height - 13, width + 26, height + 26, 20);
    g.strokeStyle = '#4b383066'; g.lineWidth = 8; g.stroke(); g.strokeStyle = '#fff6e0'; g.lineWidth = 5; g.stroke();
    g.restore();
  }

  drawBits(g, dt) {
    this.bits = this.bits.filter((b) => b.age < b.life);
    for (const b of this.bits) {
      b.age += dt;
      if (b.age < 0) continue;
      b.x += b.vx * dt; b.y += b.vy * dt;
      const k = b.age / b.life;
      g.save();
      g.translate(b.x + Math.sin(b.age * 5) * 4, b.y);
      g.globalAlpha = Math.min(1, (1 - k) * 2);
      const s = Math.min(1, b.age * 6);
      g.scale(s, s);
      g.lineWidth = 1.8; g.strokeStyle = '#4b3830';
      if (b.kind === 'dust') { g.globalAlpha *= 0.4; g.fillStyle = '#f0dcb8'; g.beginPath(); g.arc(0, -4, 5 + k * 9, 0, TAU); g.fill(); }
      else if (b.kind === 'heart') { g.fillStyle = '#d9626c'; g.beginPath(); g.moveTo(0, 9); g.bezierCurveTo(-17, -3, -8, -14, 0, -5); g.bezierCurveTo(8, -14, 17, -3, 0, 9); g.fill(); g.stroke(); }
      else if (b.kind === 'star') this.drawTwinkle(g, 0.11, 0, 0);
      else { g.fillStyle = '#e3b65f'; g.beginPath(); g.ellipse(-3, 7, 6, 4.5, -0.3, 0, TAU); g.fill(); g.stroke(); g.lineWidth = 2.6; g.beginPath(); g.moveTo(3, 6); g.lineTo(3, -12); g.quadraticCurveTo(10, -9, 10, -2); g.stroke(); }
      g.restore();
    }
  }

  drawThought(g, x, y, icon, t) {
    y = Math.max(y, 48 - this.top / this.scale) + Math.sin(t * 2.2 + x) * 2;
    g.fillStyle = '#fffaee'; g.strokeStyle = '#4b3830'; g.lineWidth = 2.2;
    for (const [dx, dy, r] of [[-6, 52, 4.5], [-2, 41, 7]]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, TAU); g.fill(); g.stroke(); }
    g.beginPath(); // a little cloud
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; g.arc(x + Math.cos(a) * 25, y + Math.sin(a) * 22, 12, a - 1.1, a + 1.1); }
    g.closePath(); g.fill(); g.stroke();
    g.font = '33px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#4a3730';
    g.fillText(THOUGHTS[icon] ?? '❓', x, y + 3);
    g.textBaseline = 'alphabetic';
  }

  // What is under a finger? Small things get a bigger touch area.
  find(cafe, px, py) {
    const { x, y } = this.toRoom(px, py);
    const under = (margin) => this.order(cafe).reverse().find(({ thing, isCat }) => {
      const width = isCat ? 120 : cafe.def(thing).width;
      const height = isCat ? 125 : cafe.def(thing).height;
      const padX = margin ? Math.max(6, (84 - width) / 2) : 0;
      const padY = margin ? Math.max(6, (84 - height) / 2) : 0;
      const seen = (isCat && this.figures.get(thing.id)) || thing; // where it is on screen
      if (isCat && seen.rig && !margin) return this.spot(thing.id, x, y) !== null;
      const foot = seen.y - seen.z;
      return Math.abs(x - seen.x) < width / 2 + padX && y < foot + padY && y > foot - height - padY;
    });
    return under(false) ?? under(true) ?? null; // exactly under the finger comes first
  }

  // Which part of a cat is at a place in the room, or null.
  spot(id, x, y, margin = 0) {
    const f = this.figures.get(id);
    return f ? f.rig.spotAt((x - f.x) / f.scale, y - f.y + f.z, margin) : null;
  }

  // The window and the ceiling lights can be tapped too.
  findFixture(px, py) {
    const { x, y } = this.toRoom(px, py);
    if (PENDANTS.some((p) => Math.abs(x - p.x) < 60 && y < p.y + 100)) return 'lights';
    if (x > PANE.x && x < PANE.x + PANE.width && y > PANE.y && y < PANE.y + PANE.height) return 'night';
    return null;
  }
}
