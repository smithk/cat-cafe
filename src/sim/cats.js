// How cats think. Every few seconds a cat lists what it could do, scores each
// option from its needs, traits, memory and what is nearby, and picks one of the best.
//
// Rule: this file only looks at object PROPERTIES and ACTIONS, never at which
// object it is. A newly invented object must work without changes here.

import { ROOM, NEEDS, TICKS_PER_SECOND } from './cafe.js';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const seconds = (s) => Math.round(s * TICKS_PER_SECOND);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const WALK = 10;
const RUN = 34;
const DEPTH = 2; // the floor is seen at an angle, so a step towards the player looks half as long
// How fast each need grows, per second.
const GROWTH = { sleepy: 0.006, hungry: 0.004, playful: 0.009, curious: 0.009, company: 0.007 };
const FASTER = { lazy: 'sleepy', greedy: 'hungry', playful: 'playful', nosy: 'curious', clingy: 'company' };

const is = (cafe, cat, trait) => cafe.catDef(cat).traits.includes(trait);
const nameOf = (cafe, cat) => cafe.catDef(cat).name;
const friend = (cat, other) => cat.memory.friends[other.id] ?? 0;
const resting = (cat) => cat.act.phase === 'do' && ['nap', 'petted', 'perch', 'hide', 'explore'].includes(cat.act.type);

export function say(cafe, cat, icon, forSeconds = 3) {
  cat.thought = { icon, until: cafe.state.tick + seconds(forSeconds) };
}

function befriend(cat, other, amount) {
  // Friendship grows more slowly the stronger it is, so quarrels still matter between good friends.
  const now = friend(cat, other);
  cat.memory.friends[other.id] = clamp(now + (amount > 0 ? amount * (1 - Math.max(0, now)) : amount), -1, 1);
}

function fearOf(cafe, cat, o) {
  const { fears } = cafe.catDef(cat);
  let fear = cat.memory.scares[o.id] ?? 0;
  for (const p of cafe.def(o).properties) {
    const quiet = p === 'noisy' && !cafe.isRolling(o);
    if (fears.includes(p)) fear += quiet ? 0.25 : 0.7;
    else if (p === 'scary' && !is(cafe, cat, 'brave')) fear += cafe.isRolling(o) ? 0.4 : 0.15;
  }
  return fear;
}

function loveOf(cafe, cat, o) {
  const { loves } = cafe.catDef(cat);
  return cafe.def(o).properties.filter((p) => loves.includes(p)).length * 0.4 + (cat.memory.places[o.id] ?? 0) * 0.25;
}

// ---- choosing ----

function listOptions(cafe, cat) {
  const { objects, cats, tick } = cafe.state;
  const n = cat.needs;
  const def = cafe.catDef(cat);
  const options = [];
  const add = (type, target, score, why, extra = {}) => {
    const place = target ?? cat;
    const far = target ? distance(cat, place) / 5000 : 0;
    const again = cat.recent[type] ? 0.45 * clamp(1 - (tick - cat.recent[type]) / seconds(50)) : 0;
    options.push({ type, target: target?.id ?? null, score: score - far - again, why, ...extra });
  };

  for (const o of objects) {
    if (o.held || cats.some((c) => c !== cat && c.carrying === o.id)) continue;
    const has = (p) => cafe.has(o, p);
    const love = loveOf(cafe, cat, o);
    const fear = fearOf(cafe, cat, o);
    // Would the cat have to sit next to something it cannot stand?
    let nearby = 0;
    for (const other of objects) if (other !== o && distance(o, other) < 170) nearby += 0.3 * fearOf(cafe, cat, other);
    // Favourite things matter most when they also meet a need, so a cat does not nap all day just because it loves cushions.
    const put = (type, need, score, why) => add(type, o, score + love * (0.25 + 0.75 * need) - fear - Math.min(nearby, 0.5), why);

    const users = cafe.riders(o).filter((c) => c !== cat);
    const full = users.some((c) => friend(cat, c) < 0.35) || users.length > 1;
    const comfy = (has('soft') ? 0.45 : 0) + (has('warm') ? 0.4 : 0);

    if (comfy && !o.on) {
      if (!full) put('nap', n.sleepy, n.sleepy * (0.6 + comfy), 'sleepy, and it is comfy');
      if (users.length && def.habit === 'steals spots') put('steal spot', 0.5, 0.3 + n.sleepy * 0.6 + (is(cafe, cat, 'bossy') ? 0.15 : 0), 'someone is in a good spot');
    }
    if (has('tasty') && !cafe.isEmpty(o)) {
      // A very hungry cat puts up with things it dislikes.
      put('eat', n.hungry, n.hungry * 1.1 + 0.3 * clamp((n.hungry - 0.7) * 3.3) + Math.min(fear, 0.8) * clamp((n.hungry - 0.5) * 2.5), 'hungry');
      if (def.habit === 'steals food' && cafe.def(o).width <= 130) put('steal food', n.hungry, n.hungry * 0.7 + 0.2, 'food nobody is guarding');
    }
    if (has('breakable') && !cafe.isTipped(o)) {
      put('knock over', n.playful, n.playful * (def.habit === 'knocks things over' ? 1 : 0.25), 'it could fall over');
    }
    if (has('high') && !full) put('perch', n.curious, 0.15 + n.curious * 0.5, 'a good view');
    if (has('hideable') && !full) put('explore', n.curious, 0.1 + n.curious * 0.5, 'something to climb into');
    if (cafe.def(o).triggers.includes('cat touches it') && cafe.def(o).actions.length) {
      const fun = (has('shiny') ? 0.15 : 0) + (cafe.def(o).actions.includes('roll') ? 0.2 : 0);
      put('play with', n.playful, n.playful * (0.7 + fun), 'it reacts to a touch');
    }
    if (o.changedAt > (cat.memory.seen[o.id] ?? 0)) {
      add('sniff', o, 0.15 + n.curious * 0.9 - fear * 0.3, 'it is new or has moved');
    }
  }

  for (const other of cats) {
    if (other === cat) continue;
    const like = friend(cat, other);
    add('visit', other, n.company * 0.9 + like * 0.3, 'wants company');
    if (!resting(other) && !other.carrying) add('chase', other, n.playful * 0.8, 'wants to play');
  }
  add('ask', null, n.company * (is(cafe, cat, 'clingy') ? 1.05 : 0.8), 'wants a pat from you');
  add('zoom', null, n.playful ** 2 * 0.95, 'too much energy');
  add('nap', null, n.sleepy * 0.75, 'sleepy, the floor will do');
  add('wander', null, 0.2 + n.curious * 0.45, 'having a look around');
  add('groom', null, 0.2, 'fur needs tidying');
  return options.sort((a, b) => b.score - a.score);
}

function choose(cafe, cat) {
  const options = listOptions(cafe, cat);
  // The best few, weighted so that clearly better ideas usually win.
  const best = options.slice(0, 4).filter((o) => o.score > options[0].score - 0.3);
  const weights = best.map((o) => Math.exp((o.score - options[0].score) * 9));
  let roll = cafe.random() * weights.reduce((a, b) => a + b, 0);
  let chosen = best[0];
  for (let i = 0; i < best.length; i++) {
    roll -= weights[i];
    if (roll <= 0) { chosen = best[i]; break; }
  }
  cat.options = options.slice(0, 7).map(({ type, target, score, why }) => ({ type, target, score: Math.round(score * 100) / 100, why, chosen: type === chosen.type && target === chosen.target }));
  begin(cafe, cat, chosen.type, chosen.target);
}

const THOUGHTS = {
  nap: 'sleepy', 'steal spot': 'sneaky', eat: 'food', 'steal food': 'sneaky', 'knock over': 'sneaky', perch: 'up', explore: 'look',
  'play with': 'play', sniff: 'look', visit: 'company', chase: 'play', ask: 'company', zoom: 'play', hide: 'scared', flee: 'scared',
};

function begin(cafe, cat, type, target = null) {
  const { tick } = cafe.state;
  const act = { type, target, phase: 'go', run: ['zoom', 'chase', 'hide', 'flee'].includes(type), giveUp: tick + seconds(25) };
  if (type === 'wander') Object.assign(act, randomSpot(cafe));
  if (type === 'zoom') Object.assign(act, randomSpot(cafe), { laps: 4 });
  if (type === 'ask') Object.assign(act, { x: 550 + cafe.random() * 300, y: ROOM.floorBottom });
  cat.act = act;
  cat.recent[type] = tick;
  if (THOUGHTS[type]) say(cafe, cat, THOUGHTS[type], 3);
  if (type === 'groom' || (type === 'nap' && target === null)) settle(cafe, cat, type === 'nap' ? 18 : 5);
}

function randomSpot(cafe) {
  return {
    x: ROOM.side + cafe.random() * (ROOM.width - ROOM.side * 2),
    y: ROOM.floorTop + 40 + cafe.random() * (ROOM.floorBottom - ROOM.floorTop - 40),
  };
}

function settle(cafe, cat, forSeconds) {
  cat.act.phase = 'do';
  cat.act.run = false;
  cat.act.started = cafe.state.tick;
  cat.act.until = cafe.state.tick + seconds(forSeconds * (0.8 + cafe.random() * 0.4));
}

function rest(cafe, cat, forSeconds = 1) {
  cat.act = { type: 'sit', target: null, phase: 'do' };
  settle(cafe, cat, forSeconds);
}

// ---- moving ----

function leave(cat) {
  cat.on = null;
  cat.inside = false;
}

// Where a cat has to get up onto (or into) something for what it wants to do.
// Tall things to hide in are hidden behind instead.
function seatFor(cafe, cat) {
  const { act } = cat;
  const o = typeof act.target === 'number' && act.type !== 'carry' ? cafe.object(act.target) : null;
  if (!o || o.held) return null;
  if (o.on) { // the thing stands on something else: sit next to it
    const base = cafe.object(o.on);
    return { base, inside: false, dx: clamp(o.x - base.x + (o.x > base.x ? -75 : 75), -90, 90) };
  }
  const inside = act.type === 'explore' || act.type === 'hide';
  const onto = inside || act.type === 'steal spot' || act.type === 'perch'
    || (act.type === 'nap' && (cafe.has(o, 'soft') || cafe.isSurface(o)))
    || (act.type === 'play with' && cafe.def(o).actions.includes('roll'));
  if (!onto) return null;
  const sharing = cafe.riders(o).filter((c) => c !== cat);
  const room = Math.max(0, cafe.def(o).width / 2 - 30) * 0.3;
  const dx = act.type === 'steal spot' || (inside && !sharing.length) ? 0 : sharing.length ? (sharing[0].dx > 0 ? -45 : 45) : clamp(cat.x - o.x, -room, room);
  const things = inside ? [] : cafe.state.objects.filter((x) => x.on === o.id);
  if (things.length) { // sit where there is room, not behind the teacup
    const reach = Math.max(0, cafe.def(o).width / 2 - 35);
    const space = (d) => Math.min(100, ...things.map((x) => Math.abs(x.x - o.x - d)), ...sharing.map((c) => Math.abs(c.dx - d)));
    const best = [0, -0.5, 0.5, -1, 1].map((k) => k * reach).reduce((a, b) => (space(b) > space(a) + 1 ? b : a));
    return { base: o, inside, behind: false, dx: best };
  }
  return { base: o, inside, behind: inside && cafe.isTall(o), dx };
}

// A free place on the floor beside something, to jump from or land on.
function besides(cafe, o, towards) {
  const reach = cafe.def(o).width / 2 + 58;
  const fits = (x) => x > 45 && x < ROOM.width - 45;
  const side = towards < o.x ? -1 : 1;
  const x = fits(o.x + side * reach) ? o.x + side * reach : o.x - side * reach;
  return { x: clamp(x, 45, ROOM.width - 45), y: clamp(o.y + 24, ROOM.floorTop, ROOM.floorBottom) };
}

// ---- jumping ----
// A jump is a crouch, then a real arc: up fast, slow at the top, down fast.

function startJump(cafe, cat, to, crouch) {
  const jump = { x0: cat.x, y0: cat.y, z0: cat.z, x1: 0, y1: 0, z1: 0, dx: 0, base: null, inside: false, wasInside: cat.inside, at: cafe.state.tick, crouch, air: 0, arrive: false, ...to };
  cat.jump = jump;
  aim(cafe, jump);
  const peak = peakOf(jump);
  jump.air = Math.max(4, Math.round((Math.sqrt(peak - jump.z0) + Math.sqrt(peak - jump.z1)) / 3.4));
  if (Math.abs(jump.x1 - cat.x) > 5) cat.dir = jump.x1 > cat.x ? 1 : -1;
  if (!crouch) leave(cat);
}

function aim(cafe, jump) { // the furniture may be moving
  const base = jump.base && cafe.object(jump.base);
  if (!base) return;
  jump.x1 = base.x + jump.dx;
  jump.y1 = base.y;
  jump.z1 = base.z + (jump.inside ? cafe.insideHeight(base) : cafe.seat(base));
}

const peakOf = (j) => Math.max(j.z0, j.z1) + 14 + Math.abs(j.z1 - j.z0) * 0.06 + Math.abs(j.x1 - j.x0) * 0.05;

// Where a jumping cat is at any moment. The display uses this too, for smooth arcs.
export function jumpAt(j, tick) {
  const k = clamp((tick - j.at - j.crouch) / j.air);
  const peak = peakOf(j);
  const up = Math.sqrt(peak - j.z0);
  const top = up / (up + Math.sqrt(peak - j.z1));
  const z = k < top ? peak - (peak - j.z0) * ((k - top) / top) ** 2 : peak - (peak - j.z1) * ((k - top) / (1 - top)) ** 2;
  return { x: j.x0 + (j.x1 - j.x0) * k, y: j.y0 + (j.y1 - j.y0) * k, z, k, top };
}

function jumpDown(cafe, cat, towards, crouch) {
  const base = cafe.object(cat.on);
  if (!base || (cat.inside && cafe.isTall(base))) return leave(cat); // it was only standing behind it
  const spot = besides(cafe, base, towards);
  startJump(cafe, cat, { x1: spot.x, y1: spot.y, z1: 0 }, crouch);
}

function keepJumping(cafe, cat) {
  const { jump } = cat;
  const { tick } = cafe.state;
  if (jump.base) {
    const base = cafe.object(jump.base);
    if (!base || base.held) { // it was taken away in mid-air
      jump.lost = true;
      cat.jump = null;
      leave(cat);
      say(cafe, cat, 'surprised', 3);
      return rest(cafe, cat, 2);
    }
    aim(cafe, jump);
  }
  const from = cat.on && cafe.object(cat.on);
  if (tick - jump.at <= jump.crouch) {
    if (from) { jump.x0 = from.x + cat.dx; jump.y0 = from.y; }
    return;
  }
  const at = jumpAt(jump, tick);
  leave(cat);
  cat.x = at.x; cat.y = at.y; cat.z = at.z;
  // Passing over the rim: from now on the box is in front of the cat, or no longer is.
  cat.inside = jump.inside ? at.k > Math.max(0.6, at.top) : jump.wasInside && at.k < Math.min(0.4, at.top);
  if (at.k < 1) return;
  cat.jump = null;
  cat.inside = jump.inside;
  if (jump.base) { cat.on = jump.base; cat.dx = cat.dxTo = jump.dx; }
  if (jump.arrive) arrive(cafe, cat);
}

export function dropCarried(cafe, cat) {
  const o = cafe.object(cat.carrying);
  cat.carrying = null;
  if (o) { o.x = clamp(cat.x + cat.dir * 45, 50, ROOM.width - 50); o.y = cat.y; o.z = 0; }
}

// Where the cat is heading: beside an object, next to a cat, or a plain spot.
function goal(cafe, cat) {
  const { act } = cat;
  if (typeof act.target === 'string') {
    const other = cafe.cat(act.target);
    return other && { x: clamp(other.x + (cat.x < other.x ? -95 : 95), ROOM.side, ROOM.width - ROOM.side), y: other.y };
  }
  if (act.target !== null && act.type !== 'carry') {
    const o = cafe.object(act.target);
    if (!o || o.held) return null;
    const seat = seatFor(cafe, cat);
    if (seat) return seat.behind ? { x: seat.base.x, y: seat.base.y } : besides(cafe, seat.base, cat.x);
    if (act.type === 'nap') { // lies down in front of a warm thing, beside any cat already there
      const y = Math.min(ROOM.floorBottom, o.y + 34);
      const free = (x) => cafe.state.cats.every((c) => c === cat || c.on || Math.abs(c.x - x) > 110 || Math.abs(c.y - y) > 40);
      const x = [0, -130, 130, -260, 260].map((d) => o.x + d).find((v) => v > ROOM.side && v < ROOM.width - ROOM.side && free(v));
      return { x: x ?? clamp(o.x, ROOM.side, ROOM.width - ROOM.side), y };
    }
    const side = cafe.def(o).width / 2 + 38;
    const left = (cat.x < o.x && o.x - side > ROOM.side) || o.x + side > ROOM.width - ROOM.side;
    return { x: clamp(o.x + (left ? -side : side), 40, ROOM.width - 40), y: o.y };
  }
  return { x: act.x ?? cat.x, y: act.y ?? cat.y };
}

// Cats go around furniture that is in the way, in front of it or behind it.
function stepAround(cafe, cat, to, step, speed) {
  const { act } = cat;
  if ((act.detour ?? 0) > seconds(6)) return step; // boxed in: squeeze through rather than get stuck
  for (const o of cafe.state.objects) {
    if (o.on || o.held || o.z > 0 || o.id === act.target || o.id === cat.carrying) continue;
    const rx = cafe.def(o).width / 2 + 28;
    const ry = 32;
    const inside = (x, y) => ((x - o.x) / rx) ** 2 + ((y - o.y) / ry) ** 2 < 1;
    if (!inside(cat.x + step.x, cat.y + step.y) || inside(to.x, to.y)) continue;
    let nx = (cat.x - o.x) / rx ** 2;
    let ny = (cat.y - o.y) / ry ** 2;
    const length = Math.hypot(nx, ny) || 1;
    nx /= length;
    ny /= length;
    if (step.x * nx + step.y * ny >= 0) continue; // already walking away from it
    if (act.around?.id !== o.id) {
      const front = o.y - ry < ROOM.floorTop + 5 || (o.y + ry < ROOM.floorBottom - 5 && cat.y + to.y >= o.y * 2);
      act.around = { id: o.id, front };
    }
    // Slide along the edge, towards the chosen side until past the middle, then on towards the goal.
    let sign = Math.sign(-ny * step.x + nx * step.y) || 1;
    if ((cat.x - o.x) * (to.x - cat.x) < 0 && Math.abs(nx) > 0.05) sign = (nx > 0) === act.around.front ? 1 : -1;
    act.detour = (act.detour ?? 0) + 1;
    const part = speed / Math.hypot(ny, nx * DEPTH);
    return { x: -ny * sign * part, y: nx * sign * part };
  }
  return step;
}

function walk(cafe, cat) {
  const to = goal(cafe, cat);
  if (!to || cafe.state.tick > cat.act.giveUp) {
    if (cat.carrying) dropCarried(cafe, cat);
    say(cafe, cat, 'puzzled');
    return rest(cafe, cat, 2);
  }
  const seat = seatFor(cafe, cat);
  if (cat.on) {
    if (seat?.base.id === cat.on && seat.inside === cat.inside) { cat.dxTo = seat.dx; return arrive(cafe, cat); }
    const hurry = ['hide', 'flee'].includes(cat.act.type);
    return jumpDown(cafe, cat, to.x, hurry ? 0 : 3);
  }
  const d = Math.hypot(to.x - cat.x, (to.y - cat.y) * DEPTH);
  const speed = cat.act.run ? RUN : WALK;
  if (d <= speed) {
    cat.x = to.x;
    cat.y = to.y;
    if (!seat) return arrive(cafe, cat);
    if (cat.act.type === 'nap' && cafe.riders(seat.base).some((c) => c !== cat && friend(cat, c) < 0.35)) { // someone got there first
      say(cafe, cat, 'sad');
      return rest(cafe, cat, 3);
    }
    if (seat.behind) {
      Object.assign(cat, { on: seat.base.id, inside: true, dx: 0, dxTo: 0 });
      return arrive(cafe, cat);
    }
    const height = cafe.seat(seat.base);
    return startJump(cafe, cat, { base: seat.base.id, inside: seat.inside, dx: seat.dx, arrive: true }, cat.act.run ? 1 : height > 120 ? 6 : 3);
  }
  const step = stepAround(cafe, cat, to, { x: ((to.x - cat.x) / d) * speed, y: ((to.y - cat.y) / d) * speed }, speed);
  if (Math.abs(step.x) > 2) cat.dir = step.x > 0 ? 1 : -1;
  cat.x = clamp(cat.x + step.x, 40, ROOM.width - 40);
  cat.y = clamp(cat.y + step.y, ROOM.floorTop, ROOM.floorBottom);
  if (cat.act.run) {
    for (const o of cafe.state.objects) {
      if (cafe.has(o, 'breakable') && !o.on && !o.held && o.z === 0 && distance(o, cat) < 45 && cafe.random() < (is(cafe, cat, 'clumsy') ? 0.6 : 0.08)) {
        cafe.tip(o, cat, 'ran straight into');
      }
    }
  }
}

// ---- arriving and doing ----

function arrive(cafe, cat) {
  const { act } = cat;
  const me = nameOf(cafe, cat);
  const o = typeof act.target === 'number' ? cafe.object(act.target) : null;
  const other = typeof act.target === 'string' ? cafe.cat(act.target) : null;
  if (o) {
    cat.memory.seen[o.id] = cafe.state.tick;
    if (o.x !== cat.x) cat.dir = o.x > cat.x ? 1 : -1;
    if (o.on && cat.on === o.on) cat.dir = o.x > cafe.object(o.on).x + cat.dxTo ? 1 : -1;
  }
  if (other) cat.dir = other.x > cat.x ? 1 : -1;

  switch (act.type) {
    case 'nap': {
      const taken = cafe.riders(o).filter((c) => c !== cat);
      if (taken[0]) cafe.log(`${me} and ${nameOf(cafe, taken[0])} shared ${cafe.name(o)}.`);
      cat.memory.places[o.id] = clamp((cat.memory.places[o.id] ?? 0) + 0.2);
      return settle(cafe, cat, 24);
    }
    case 'steal spot': {
      const victims = cafe.riders(o).filter((c) => c !== cat);
      for (const v of victims) {
        if (v.carrying) dropCarried(cafe, v);
        rest(cafe, v, 5);
        jumpDown(cafe, v, o.x + (cafe.random() < 0.5 ? -1 : 1), 0); // off you go
        befriend(v, cat, -0.15);
        say(cafe, v, 'annoyed', 5);
      }
      if (victims[0]) {
        const them = nameOf(cafe, victims[0]);
        cafe.log(cafe.pick([`${me} pushed ${them} off ${cafe.name(o)}.`, `${me} sat down on ${cafe.name(o)}. ${them} was already on it.`]));
        cafe.emit('mew', { cat: victims[0].id });
      }
      act.type = 'nap';
      cat.memory.places[o.id] = clamp((cat.memory.places[o.id] ?? 0) + 0.2);
      say(cafe, cat, 'smug', 4);
      return settle(cafe, cat, 20);
    }
    case 'eat':
      if (cafe.isEmpty(o)) {
        say(cafe, cat, 'sad', 5);
        cafe.log(`${me} came for ${cafe.name(o)}, but it was already gone.`);
        cafe.emit('mew', { cat: cat.id });
        return rest(cafe, cat, 4);
      }
      return settle(cafe, cat, 5);
    case 'steal food': {
      if (cafe.isEmpty(o)) { say(cafe, cat, 'sad', 4); return rest(cafe, cat, 3); }
      for (const c of cafe.state.cats) {
        if (c !== cat && c.act.type === 'eat' && c.act.target === o.id && c.act.phase === 'do') {
          cafe.log(`${me} took ${cafe.name(o)} while ${nameOf(cafe, c)} was still eating it.`);
          befriend(c, cat, -0.15);
          rest(cafe, c, 4);
          say(cafe, c, 'annoyed', 4);
        }
      }
      o.on = null;
      cat.carrying = o.id;
      cafe.log(cafe.pick([`${me} ran off with ${cafe.name(o)}.`, `${me} is moving ${cafe.name(o)} somewhere private.`]));
      cat.act = { type: 'carry', target: o.id, phase: 'go', run: true, giveUp: cafe.state.tick + seconds(15), x: cat.x < ROOM.width / 2 ? ROOM.width - 130 : 130, y: 620 + cafe.random() * 280 };
      return;
    }
    case 'carry':
      dropCarried(cafe, cat);
      o.changedAt = cafe.state.tick;
      act.type = 'eat';
      return settle(cafe, cat, 5);
    case 'knock over':
      return settle(cafe, cat, 5);
    case 'perch':
      cat.memory.places[o.id] = clamp((cat.memory.places[o.id] ?? 0) + 0.1);
      return settle(cafe, cat, 14);
    case 'explore':
    case 'hide':
      return settle(cafe, cat, act.type === 'hide' ? 9 : 13);
    case 'play with':
      settle(cafe, cat, 7);
      if (cat.on === o.id && !cafe.isRolling(o)) cafe.log(`${me} climbed onto ${cafe.name(o)} and went for a drive.`);
      return cafe.activate(o, cat);
    case 'sniff':
      return settle(cafe, cat, 3);
    case 'visit':
      settle(cafe, cat, 8);
      say(cafe, cat, 'love', 4);
      if (!resting(other) && !other.carrying && other.act.phase === 'do' && other.act.type !== 'eat') {
        rest(cafe, other, 8);
        other.dir = cat.x > other.x ? 1 : -1;
      }
      return;
    case 'chase':
      if (other.needs.playful > 0.3 && !other.carrying && !resting(other)) {
        begin(cafe, other, 'zoom');
        befriend(cat, other, 0.05);
        befriend(other, cat, 0.05);
        cafe.log(`${me} and ${nameOf(cafe, other)} chased each other around the room.`);
        begin(cafe, cat, 'zoom');
      } else {
        say(cafe, other, 'annoyed', 4);
        befriend(other, cat, -0.05);
        cafe.log(`${me} pounced on ${nameOf(cafe, other)}, who did not want to play.`);
        rest(cafe, cat, 3);
      }
      cat.needs.playful = clamp(cat.needs.playful - 0.4);
      return;
    case 'zoom':
      if (act.laps > 1) Object.assign(act, randomSpot(cafe), { laps: act.laps - 1 });
      else {
        cat.needs.playful = clamp(cat.needs.playful - 0.6);
        if (cafe.random() < 0.4) cafe.log(`${me} ran around for no reason.`);
        rest(cafe, cat, 3);
      }
      return;
    case 'ask':
      cafe.emit('mew', { cat: cat.id });
      return settle(cafe, cat, 9);
    case 'wander':
      cat.needs.curious = clamp(cat.needs.curious - 0.35);
      return rest(cafe, cat, 3);
    default:
      return rest(cafe, cat, 3);
  }
}

// What changes while the cat is busy, each tick.
function keepDoing(cafe, cat) {
  const { act, needs } = cat;
  const per = (rate) => rate / TICKS_PER_SECOND;
  if (act.type === 'nap') needs.sleepy = clamp(needs.sleepy - per(0.035));
  if (act.type === 'perch' || act.type === 'explore') needs.curious = clamp(needs.curious - per(0.045));
  if (act.type === 'eat') {
    needs.hungry = clamp(needs.hungry - per(0.14));
    if (cafe.object(act.target)?.held) { say(cafe, cat, 'annoyed'); return rest(cafe, cat, 3); }
  }
  if (act.type === 'visit') {
    const other = cafe.cat(act.target);
    needs.company = clamp(needs.company - per(0.08));
    other.needs.company = clamp(other.needs.company - per(0.05));
    befriend(cat, other, per(0.02));
    befriend(other, cat, per(0.015));
  }
  if (act.type === 'ask') needs.company = clamp(needs.company - per(0.03));
  if (act.type === 'knock over') {
    const o = cafe.object(act.target);
    // The player may have moved it, or tidied it, while the cat was staring at it.
    if (o.held || cafe.isTipped(o) || distance(o, cat) > 160) { say(cafe, cat, 'annoyed'); return rest(cafe, cat, 2); }
  }
  if (cafe.state.tick >= act.until) finish(cafe, cat);
}

function finish(cafe, cat) {
  const { act } = cat;
  const me = nameOf(cafe, cat);
  const o = typeof act.target === 'number' ? cafe.object(act.target) : null;
  if (act.type === 'eat' && o) {
    if (!cafe.isEmpty(o)) {
      const brave = cafe.has(o, 'smelly') && cafe.catDef(cat).fears.includes('smelly');
      cafe.log(brave ? `${me} held its breath and ate ${cafe.name(o)}.` : `${me} ate ${cafe.name(o)}.`);
      o.emptyUntil = cafe.state.tick + seconds(25);
      say(cafe, cat, 'smug', 3);
    }
  }
  if (act.type === 'knock over' && o) {
    const base = o.on && cafe.object(o.on);
    if (base) {
      const push = cat.dir || 1;
      o.on = null;
      o.z = base.z + cafe.seat(base);
      o.x = clamp(base.x + push * (cafe.def(base).width / 2 + 30), 50, ROOM.width - 50);
      o.y = Math.min(ROOM.floorBottom, base.y + 30);
      cafe.tip(o, cat, `looked straight ahead and pushed`);
      cafe.state.diary.at(-1).text = `${me} slowly pushed ${cafe.name(o)} off ${cafe.name(base)}.`;
    } else cafe.tip(o, cat, cafe.pick(['tapped once, tapped twice, and knocked over', 'looked right at everyone and tipped over']));
    cat.needs.playful = clamp(cat.needs.playful - 0.45);
    say(cafe, cat, 'smug', 4);
    return rest(cafe, cat, 4);
  }
  if (act.type === 'play with') {
    cat.needs.playful = clamp(cat.needs.playful - 0.5);
    cat.needs.curious = clamp(cat.needs.curious - 0.3);
  }
  if (act.type === 'sniff') {
    cat.needs.curious = clamp(cat.needs.curious - 0.35);
    if (o && cafe.catDef(cat).fears.some((p) => cafe.has(o, p))) say(cafe, cat, 'yuck', 3);
    else if (o && cafe.random() < 0.35) cafe.log(`${me} inspected ${cafe.name(o)}.`);
  }
  if (act.type === 'nap') { // wake up slowly
    cat.act = { type: 'stretch', target: null, phase: 'do' };
    return settle(cafe, cat, 1.8);
  }
  if (act.type === 'visit') cafe.log(`${me} spent some time with ${nameOf(cafe, cafe.cat(act.target))}.`);
  if (act.type === 'ask' && cat.needs.company > 0.4) say(cafe, cat, 'sad', 3);
  if (act.type === 'hide' && cafe.random() < 0.35) cafe.log(`${me} came out of hiding.`);
  choose(cafe, cat);
}

// ---- being petted ----
// Every cat likes some spots and dislikes others. Nothing bad happens when a player
// guesses wrong: the cat shows what it thinks, and if that is ignored it walks away.

const PURRS = {
  head: (me) => `${me} pushed its head into your hand.`,
  chin: (me) => `${me} held its chin up for more.`,
  back: (me) => `${me} arched its back to be stroked.`,
  belly: (me) => `${me} wriggled happily while its belly was rubbed.`,
  tail: (me) => `${me} let you touch its tail.`,
  paws: (me) => `${me} played with your finger.`,
};
const GRUMBLES = {
  head: (me) => `${me} ducked away from your hand.`,
  chin: (me) => `${me} did not want its chin touched.`,
  back: (me) => `${me} did not want to be stroked.`,
  belly: (me) => `${me} showed its belly. It was not an invitation.`,
  tail: (me) => `${me} would like its tail back.`,
  paws: (me) => `${me} pulled its paw away.`,
};

const FLOP = 4; // pats it enjoys in a row before it rolls over

export function petCat(cafe, cat, where) {
  const { tick } = cafe.state;
  const { likes = [], dislikes = [] } = cafe.catDef(cat).petting ?? {};
  const me = nameOf(cafe, cat);
  const { act } = cat;
  const asleep = act.type === 'nap' && act.phase === 'do';
  const before = cat.petted && tick - cat.petted.at < seconds(5) ? cat.petted : null;
  // A cat that has rolled over is asking for a belly rub, even if it normally dislikes them.
  const showing = !!before?.rolled && (act.type === 'petted' || asleep);
  const again = before?.where === where ? before.again + 1 : 1;
  // A spot it neither likes nor dislikes is fine for a while.
  const how = likes.includes(where) || (showing && where === 'belly') ? 'love' : dislikes.includes(where) || again > 6 ? 'no' : 'fine';
  const grumbles = how === 'no' ? (before?.grumbles ?? 0) + 1 : 0;
  const happy = how === 'love' ? (before?.happy ?? 0) + 1 : how === 'no' ? 0 : before?.happy ?? 0;
  cat.petted = { where, how, again, grumbles, happy, rolled: 0, at: tick, until: tick + seconds(how === 'no' ? 1.8 : 2.6) };

  const wasAsking = act.type === 'ask' && act.phase === 'do';
  // Busy cats notice, but carry on with what they are doing.
  const busy = cat.jump || cat.carrying || ['flee', 'hide', 'eat', 'carry', 'knock over'].includes(act.type) || (act.type === 'play with' && act.phase === 'do');
  if (how !== 'no' && !busy && !cat.inside && (showing || (how === 'love' && (where === 'belly' || happy >= FLOP)))) {
    cat.petted.rolled = showing ? before.rolled : tick;
    cat.petted.until = tick + seconds(5);
  }
  if (how === 'no') {
    say(cafe, cat, 'annoyed', 2.5);
    cafe.emit('mew', { cat: cat.id });
    cafe.log(GRUMBLES[where](me));
    if (busy) return;
    if (grumbles >= 3) { // it has said so clearly enough
      cat.petted = null;
      begin(cafe, cat, 'wander');
      say(cafe, cat, 'annoyed', 3);
      cat.act.x = cat.x < ROOM.width / 2 ? Math.min(ROOM.width - 100, cat.x + 380) : Math.max(100, cat.x - 380);
      return;
    }
  } else {
    cat.needs.company = clamp(cat.needs.company - (how === 'love' ? 0.3 : 0.15));
    say(cafe, cat, how === 'love' ? 'love' : 'smug', 2.5);
    cafe.emit(how === 'love' ? 'purr' : 'hum', { cat: cat.id });
    if (wasAsking) cafe.log(`${me} asked for a pat and got one.`);
    else if (cat.petted.rolled === tick) cafe.log(`${me} rolled over for a belly rub.`);
    else if (how === 'love') cafe.log(PURRS[where](me));
    if (busy || asleep) return; // a happy cat sleeps on
  }
  cat.act = { type: 'petted', target: null, phase: 'do', started: tick, until: cat.petted.until };
}

// ---- being scared ----

export function startle(cafe, cat, o, cause) {
  const { tick } = cafe.state;
  if (cat.calmUntil > tick || cat.on === o.id || cat.jump) return;
  const { fears } = cafe.catDef(cat);
  const reach = is(cafe, cat, 'shy') ? 330 : 230;
  if (distance(cat, o) > reach) return;
  const afraid = cafe.def(o).properties.some((p) => fears.includes(p) && p !== 'smelly') || (cafe.has(o, 'scary') && !is(cafe, cat, 'brave'));
  if (!afraid) return;
  cat.calmUntil = tick + seconds(12);
  cat.memory.scares[o.id] = clamp((cat.memory.scares[o.id] ?? 0) + 0.2, 0, 0.8);
  if (cat.carrying) dropCarried(cafe, cat);
  const asleep = cat.act.type === 'nap' && cat.act.phase === 'do';
  const me = nameOf(cafe, cat);
  if (cause === cat) cafe.log(`${me} touched ${cafe.name(o)} and scared itself.`);
  else if (cause) { cafe.log(`${nameOf(cafe, cause)} set off ${cafe.name(o)} and ${me} fled.`); befriend(cat, cause, -0.05); }
  else cafe.log(asleep ? `${me} was woken up by ${cafe.name(o)} and fled.` : `${me} ran away from ${cafe.name(o)}.`);

  const hole = cafe.state.objects
    .filter((h) => h !== o && !h.held && cafe.has(h, 'hideable') && !cafe.riders(h).length && fearOf(cafe, cat, h) < 0.6)
    .sort((a, b) => distance(cat, a) - distance(cat, b))[0];
  if (hole) begin(cafe, cat, 'hide', hole.id);
  else {
    begin(cafe, cat, 'flee');
    cat.act.x = cat.x < o.x ? ROOM.side : ROOM.width - ROOM.side;
    cat.act.y = 560 + cafe.random() * 330;
  }
}

// Smells are noticed in passing, without a full panic.
function notice(cafe, cat) {
  const { tick } = cafe.state;
  if (cat.calmUntil > tick || cat.jump || !cafe.catDef(cat).fears.includes('smelly')) return;
  const o = cafe.state.objects.find((x) => cafe.has(x, 'smelly') && !cafe.isEmpty(x) && !x.held && distance(x, cat) < 130
    && !(cat.act.type === 'eat' && cat.act.target === x.id));
  if (!o) return;
  cat.calmUntil = tick + seconds(20);
  if (cat.carrying) dropCarried(cafe, cat);
  cafe.log(`${nameOf(cafe, cat)} smelled ${cafe.name(o)} and left at once.`);
  begin(cafe, cat, 'flee');
  say(cafe, cat, 'yuck', 4);
  cat.act.x = clamp(cat.x + (cat.x < o.x ? -350 : 350), ROOM.side, ROOM.width - ROOM.side);
  if (Math.abs(cat.act.x - o.x) < 200) cat.act.x = o.x < ROOM.width / 2 ? o.x + 400 : o.x - 400;
  cat.act.y = clamp(cat.y + 100, ROOM.floorTop, ROOM.floorBottom);
}

// ---- every tick ----

export function thinkAndMove(cafe, cat) {
  const { tick } = cafe.state;
  const def = cafe.catDef(cat);
  for (const need of NEEDS) {
    const faster = def.traits.some((t) => FASTER[t] === need) ? 1.6 : 1;
    cat.needs[need] = clamp(cat.needs[need] + (GROWTH[need] * faster) / TICKS_PER_SECOND);
  }
  for (const id in cat.memory.scares) cat.memory.scares[id] = Math.max(0, cat.memory.scares[id] - 0.0002);
  if (cat.thought && cat.thought.until <= tick) cat.thought = null;
  if (cat.petted && tick - cat.petted.at > seconds(6)) cat.petted = null;
  if (tick % 5 === 0) notice(cafe, cat);

  if (cat.jump) keepJumping(cafe, cat);
  else if (cat.act.phase === 'go') walk(cafe, cat);
  else keepDoing(cafe, cat);

  // Stay on top of (or inside) whatever the cat is using.
  const o = cat.on ? cafe.object(cat.on) : null;
  if (cat.on && !o) leave(cat);
  if (o) {
    const step = (cat.dxTo ?? cat.dx) - cat.dx; // walks along the top, if it has to
    cat.dx += Math.max(-9, Math.min(9, step));
    cat.x = o.x + cat.dx;
    cat.y = o.y;
    cat.z = o.z + (cat.inside ? cafe.insideHeight(o) : cafe.seat(o));
    cat.fall = 0;
  } else if (!cat.jump && cat.z > 0) { // whatever it was on is gone
    cat.fall = (cat.fall ?? 0) + 6;
    cat.z = Math.max(0, cat.z - cat.fall);
  }

  const loot = cat.carrying ? cafe.object(cat.carrying) : null;
  if (loot) { loot.x = cat.x + cat.dir * 62; loot.y = cat.y; loot.z = 30; loot.on = null; }
}
