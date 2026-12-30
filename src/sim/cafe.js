// The cafe simulation: objects, physics, actions and time.
// No browser code here, so it can run in tests and later on a server.
// Same content + same state + same actions = same result, always.

import { thinkAndMove, startle, dropCarried, say } from './cats.js';

export const TICKS_PER_SECOND = 10;
export const ROOM = { width: 1400, height: 1000, floorTop: 480, floorBottom: 940, side: 70 };
export const NEEDS = ['sleepy', 'hungry', 'playful', 'curious', 'company'];
export const MAX_OBJECTS = 60;
const MAX_DIARY = 80;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const seconds = (s) => Math.round(s * TICKS_PER_SECOND);

const START = [
  ['shelf', 1010, 510], ['heater', 190, 540], ['lamp', 790, 512], ['plant', 420, 520],
  ['cushion', 310, 700], ['box', 1120, 760], ['vacuum', 700, 860], ['bun', 640, 650],
  ['bell', 900, 690], ['teacup', 1060, 512],
];

export class Cafe {
  constructor(content, state) {
    this.content = content;
    this.state = state;
    this.events = []; // short-lived things for the display and sounds, never saved
  }

  static create(content, seed = 1) {
    const cafe = new Cafe(content, { format: 1, rng: seed >>> 0, tick: 0, nextId: 1, room: { night: false, lights: true }, objects: [], cats: [], diary: [] });
    for (const [kind, x, y] of START) {
      if (content.objects.has(kind)) cafe.apply({ type: 'place', kind, x, y });
    }
    const cup = cafe.state.objects.find((o) => o.kind === 'teacup');
    const shelf = cafe.state.objects.find((o) => o.kind === 'shelf');
    if (cup && shelf) cafe.apply({ type: 'drop', id: cup.id, x: shelf.x + 60, y: shelf.y - cafe.seat(shelf) });
    cafe.addMissingCats();
    cafe.log('The cafe opened its doors.');
    return cafe;
  }

  // Builds a clean state from a saved file. Anything odd in the file is dropped.
  static load(content, saved) {
    if (!saved || saved.format !== 1 || !Array.isArray(saved.objects) || !Array.isArray(saved.cats)) {
      throw new Error('This is not a Cat Cafe file.');
    }
    const num = (v, lo, hi, fallback) => (Number.isFinite(v) ? clamp(v, lo, hi) : fallback);
    const int = (v, fallback) => Math.floor(num(v, 0, 2 ** 40, fallback));
    const cafe = new Cafe(content, {
      format: 1, rng: int(saved.rng, 1) >>> 0, tick: int(saved.tick, 0), nextId: 1,
      room: { night: saved.room?.night === true, lights: saved.room?.lights !== false }, objects: [], cats: [], diary: [],
    });
    const s = cafe.state;
    const used = new Set();
    for (const o of saved.objects.slice(0, MAX_OBJECTS)) {
      const id = int(o?.id, 0);
      if (!id || used.has(id) || !content.objects.has(o.kind)) continue;
      used.add(id);
      const until = (v) => clamp(int(v, 0), 0, s.tick + seconds(120));
      s.objects.push({
        ...cafe.newObject(id, o.kind, num(o.x, 0, ROOM.width, 700), num(o.y, ROOM.floorTop, ROOM.floorBottom, 700)),
        z: num(o.z, 0, 900, 0), on: int(o.on, 0) || null, flip: o.flip === true, glowing: o.glowing === true,
        emptyUntil: until(o.emptyUntil), tippedUntil: until(o.tippedUntil), changedAt: Math.min(int(o.changedAt, 0), s.tick),
      });
      s.nextId = Math.max(s.nextId, id + 1);
    }
    for (const o of s.objects) {
      const base = o.on && cafe.object(o.on);
      if (o.on && (!base || base === o || base.on || !cafe.isSurface(base))) o.on = null;
    }
    cafe.addMissingCats();
    const numbers = (from, lo, keep) => Object.fromEntries(Object.entries(from && typeof from === 'object' ? from : {})
      .filter(([k, v]) => keep(k) && Number.isFinite(v)).map(([k, v]) => [k, clamp(v, lo, 1)]));
    const isObject = (k) => used.has(Number(k));
    for (const c of s.cats) {
      const old = saved.cats.find((x) => x?.id === c.id);
      if (!old) continue;
      c.x = num(old.x, ROOM.side, ROOM.width - ROOM.side, c.x);
      c.y = num(old.y, ROOM.floorTop, ROOM.floorBottom, c.y);
      c.dir = old.dir === -1 ? -1 : 1;
      for (const n of NEEDS) c.needs[n] = num(old.needs?.[n], 0, 1, c.needs[n]);
      c.memory.places = numbers(old.memory?.places, 0, isObject);
      c.memory.scares = numbers(old.memory?.scares, 0, isObject);
      c.memory.friends = numbers(old.memory?.friends, -1, (k) => content.cats.has(k));
      for (const id of used) {
        const seen = old.memory?.seen?.[id];
        if (Number.isFinite(seen)) c.memory.seen[id] = clamp(seen, 0, s.tick);
      }
    }
    if (Array.isArray(saved.diary)) {
      s.diary = saved.diary.slice(-MAX_DIARY).filter((d) => typeof d?.text === 'string')
        .map((d) => ({ tick: Math.min(int(d.tick, 0), s.tick), text: d.text.slice(0, 200) }));
    }
    return cafe;
  }

  addMissingCats() {
    let i = 0;
    for (const def of this.content.cats.values()) {
      i += 1;
      if (this.state.cats.some((c) => c.id === def.id)) continue;
      this.state.cats.push({
        id: def.id, x: 200 + ((i * 330) % 1000), y: 760 + ((i * 47) % 120), z: 0, dir: 1, on: null, dx: 0, dxTo: 0, inside: false, jump: null, fall: 0,
        needs: Object.fromEntries(NEEDS.map((n) => [n, 0.2 + this.random() * 0.4])),
        memory: { places: {}, friends: {}, scares: {}, seen: {} },
        act: { type: 'sit', phase: 'do', until: this.state.tick + seconds(1 + this.random() * 3) },
        carrying: null, thought: null, calmUntil: 0, recent: {}, options: [],
      });
    }
  }

  newObject(id, kind, x, y) {
    return {
      id, kind, x, y, z: 0, vz: 0, on: null, flip: false, held: false, glowing: false,
      emptyUntil: 0, tippedUntil: 0, rollUntil: 0, rollX: 0, rollY: 0, shakeUntil: 0,
      timerAt: this.state.tick + seconds(30 + this.random() * 40), changedAt: this.state.tick,
    };
  }

  // ---- small helpers, also used by the cats ----

  random() { // mulberry32
    this.state.rng = (this.state.rng + 0x6d2b79f5) >>> 0;
    let t = this.state.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  pick(list) { return list[Math.floor(this.random() * list.length)]; }
  object(id) { return this.state.objects.find((o) => o.id === id); }
  cat(id) { return this.state.cats.find((c) => c.id === id); }
  def(o) { return this.content.objects.get(o.kind); }
  catDef(c) { return this.content.cats.get(c.id); }
  has(o, property) { return this.def(o).properties.includes(property); }
  name(o) { return `the ${this.def(o).name}`; }
  isTall(o) { return this.def(o).height > 150; }
  // How high a cat sits inside something: just high enough to peek over the rim.
  insideHeight(o) { return this.isTall(o) ? 0 : Math.max(8, this.def(o).height - 80); }
  isSurface(o) { return this.has(o, 'high'); }
  isEmpty(o) { return o.emptyUntil > this.state.tick; }
  isTipped(o) { return o.tippedUntil > this.state.tick; }
  isRolling(o) { return o.rollUntil > this.state.tick; }
  seat(o) {
    const d = this.def(o);
    return Number.isFinite(d.seat) ? d.seat : d.height * (d.properties.includes('soft') ? 0.6 : 1);
  }
  riders(o) { return this.state.cats.filter((c) => c.on === o.id); }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drainEvents() { const e = this.events; this.events = []; return e; }

  log(text) {
    const { diary, tick } = this.state;
    if (diary.slice(-6).some((d) => d.text === text && tick - d.tick < seconds(60))) return;
    diary.push({ tick, text });
    if (diary.length > MAX_DIARY) diary.shift();
  }

  // ---- actions: the only way a player changes the cafe ----

  apply(action) {
    const s = this.state;
    const spot = Number.isFinite(action?.x) && Number.isFinite(action?.y);
    const o = this.object(action?.id);
    switch (action?.type) {
      case 'place': {
        if (!spot || !this.content.objects.has(action.kind) || s.objects.length >= MAX_OBJECTS) return null;
        const made = this.newObject(s.nextId++, action.kind, 0, 0);
        s.objects.push(made);
        this.moveTo(made, action.x, action.y);
        return made.id;
      }
      case 'move': // while a finger is dragging it
        if (!o || !spot) return null;
        this.freeFromCat(o);
        o.held = true;
        delete o.baseX;
        o.on = null;
        this.moveTo(o, action.x, action.y);
        return o.id;
      case 'drop': {
        if (!o || !spot) return null;
        this.freeFromCat(o);
        o.held = false;
        delete o.baseX;
        delete o.fell;
        o.on = null;
        o.vz = 0;
        o.changedAt = s.tick;
        this.moveTo(o, action.x, action.y);
        const base = this.isSurface(o) || this.def(o).width > 130 ? null : s.objects.find((b) => b !== o && !b.held && this.isSurface(b)
          && Math.abs(action.x - b.x) < this.def(b).width / 2 && Math.abs(action.y - (b.y - this.seat(b))) < 55);
        if (base) {
          o.on = base.id;
          o.y = base.y;
          o.z = this.seat(base);
        }
        for (const c of this.riders(o)) this.log(`${this.catDef(c).name} got a free ride on ${this.name(o)}.`);
        return o.id;
      }
      case 'flip':
        if (!o) return null;
        o.flip = !o.flip;
        return o.id;
      case 'remove':
        if (!o) return null;
        this.freeFromCat(o);
        for (const c of this.riders(o)) {
          say(this, c, 'surprised', 3);
          this.log(`${this.catDef(c).name} was using ${this.name(o)} when it vanished.`);
        }
        s.objects = s.objects.filter((x) => x !== o);
        for (const x of s.objects) if (x.on === o.id) x.on = null;
        for (const c of s.cats) {
          if (c.on === o.id) { c.on = null; c.inside = false; }
          if (c.act.target === o.id) c.act = { type: 'sit', phase: 'do', until: s.tick + seconds(2) };
          for (const m of ['places', 'scares', 'seen']) delete c.memory[m][o.id];
        }
        return o.id;
      case 'tap':
        if (!o) return null;
        if (this.isTipped(o)) o.tippedUntil = 0;
        else if (this.isEmpty(o)) { o.emptyUntil = 0; o.changedAt = s.tick; }
        else if (this.def(o).triggers.includes('tap')) this.activate(o, null);
        return o.id;
      case 'set room': // day or night, ceiling lights on or off
        if (!['night', 'lights'].includes(action.what) || typeof action.on !== 'boolean') return null;
        s.room[action.what] = action.on;
        return action.what;
      case 'pet': {
        const c = this.cat(action.cat);
        if (!c) return null;
        c.needs.company = Math.max(0, c.needs.company - 0.3);
        say(this, c, 'love', 2.5);
        this.emit('purr', { cat: c.id });
        if (c.act.type === 'ask' && c.act.phase === 'do') this.log(`${this.catDef(c).name} asked for a pat and got one.`);
        return c.id;
      }
      default:
        return null;
    }
  }

  moveTo(o, x, y) {
    const half = Math.min(this.def(o).width / 2, 200);
    o.x = clamp(x, half, ROOM.width - half);
    o.y = clamp(y, ROOM.floorTop, ROOM.floorBottom);
    o.z = clamp(o.y - y, 0, ROOM.floorTop); // held up against the wall
    o.vz = 0;
  }

  freeFromCat(o) {
    for (const c of this.state.cats) if (c.carrying === o.id) { dropCarried(this, c); say(this, c, 'annoyed', 3); }
  }

  // ---- things objects do ----

  activate(o, cat) {
    const { actions } = this.def(o);
    if (!actions.length || o.held) return;
    const t = this.state.tick;
    if (actions.includes('glow')) o.glowing = !o.glowing;
    if (actions.includes('shake')) o.shakeUntil = t + seconds(1);
    if (actions.includes('make a sound')) this.emit('ding', { id: o.id });
    if (actions.includes('roll') && !o.on) {
      const angle = this.random() * Math.PI * 2;
      o.rollX = Math.cos(angle) >= 0 ? 13 : -13;
      o.rollY = Math.sin(angle) * 6;
      o.rollUntil = t + seconds(9 + this.random() * 5);
      this.emit('whirr', { id: o.id });
    }
    this.alarm(o, cat);
  }

  // Noisy and scary objects are noticed by nearby cats when they do something.
  alarm(o, cause = null) {
    if (!this.has(o, 'noisy') && !this.has(o, 'scary')) return;
    for (const c of this.state.cats) startle(this, c, o, cause);
  }

  tip(o, cat, how) {
    if (this.isTipped(o)) return;
    o.tippedUntil = this.state.tick + seconds(75);
    this.emit('clink', { id: o.id });
    if (cat) this.log(`${this.catDef(cat).name} ${how} ${this.name(o)}.`);
    else if (how) this.log(`${how} ${this.name(o)}.`);
  }

  // ---- time ----

  step() {
    const s = this.state;
    s.tick += 1;
    for (const o of s.objects) this.stepObject(o);
    for (const c of s.cats) thinkAndMove(this, c);
  }

  stepObject(o) {
    const s = this.state;
    if (o.held) return;
    if (s.cats.some((c) => c.carrying === o.id)) return;
    if (o.on) {
      const base = this.object(o.on);
      const half = this.def(base).width / 2 - 20;
      o.x = clamp(o.x + (base.x - (o.baseX ?? base.x)), base.x - half, base.x + half);
      o.baseX = base.x;
      o.y = base.y;
      o.z = base.z + this.seat(base);
    } else {
      delete o.baseX;
      if (o.z > 0) {
        o.vz += 5;
        o.fell = (o.fell ?? 0) + o.vz;
        o.z = Math.max(0, o.z - o.vz);
        if (o.z === 0) {
          if (o.fell > 90 && this.has(o, 'breakable')) this.tip(o, null, '');
          o.vz = 0;
          delete o.fell;
        }
      }
    }
    if (this.isRolling(o)) {
      o.x += o.rollX;
      o.y += o.rollY;
      const half = this.def(o).width / 2;
      if (o.x < half || o.x > ROOM.width - half) { o.rollX *= -1; o.rollY = (this.random() - 0.5) * 12; }
      if (o.y < ROOM.floorTop || o.y > ROOM.floorBottom) o.rollY *= -1;
      o.x = clamp(o.x, half, ROOM.width - half);
      o.y = clamp(o.y, ROOM.floorTop, ROOM.floorBottom);
      for (const other of s.objects) {
        if (other !== o && !other.on && other.z === 0 && !other.held && this.has(other, 'breakable') && Math.hypot(other.x - o.x, other.y - o.y) < half + 10) {
          const driver = this.riders(o)[0];
          if (driver) this.tip(other, driver, `rode ${this.name(o)} straight into`);
          else this.tip(other, null, `${this.name(o)[0].toUpperCase()}${this.name(o).slice(1)} bumped over`);
        }
      }
      if (s.tick % 5 === 0) this.alarm(o);
    } else if (this.def(o).triggers.includes('timer') && s.tick >= o.timerAt) {
      o.timerAt = s.tick + seconds(80 + this.random() * 60);
      this.activate(o, null);
    }
  }
}
