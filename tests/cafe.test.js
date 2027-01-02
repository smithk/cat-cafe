import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { makeContent, checkContent, PROPERTIES, ACTIONS, TRIGGERS } from '../src/sim/content.js';
import { Cafe, NEEDS, ROOM, MAX_OBJECTS } from '../src/sim/cafe.js';
import { tailSignal, TAIL_MEANS } from '../src/sim/tail.js';
import { VERSION } from '../src/version.js';

const root = new URL('../', import.meta.url);
const text = (f) => readFileSync(new URL(f, root), 'utf8');
const cats = JSON.parse(text('data/cats.json')).cats;
const objects = JSON.parse(text('data/objects.json')).objects;
const content = makeContent(cats, objects);
const run = (cafe, ticks) => { for (let i = 0; i < ticks; i++) cafe.step(); return cafe; };
const copy = (x) => JSON.parse(JSON.stringify(x));

function checkSane(cafe) {
  for (const c of cafe.state.cats) {
    for (const v of [c.x, c.y, c.z, ...NEEDS.map((n) => c.needs[n])]) assert.ok(Number.isFinite(v), `${c.id} has a broken number`);
    assert.ok(c.x >= 0 && c.x <= ROOM.width && c.y >= ROOM.floorTop && c.y <= ROOM.floorBottom, `${c.id} left the room: ${c.x}, ${c.y}`);
    for (const n of NEEDS) assert.ok(c.needs[n] >= 0 && c.needs[n] <= 1);
  }
  for (const o of cafe.state.objects) assert.ok(o.x >= 0 && o.x <= ROOM.width && o.y >= ROOM.floorTop && o.y <= ROOM.floorBottom && o.z >= 0, `${o.kind} left the room`);
}

function randomPlayer(cafe, random, kinds) {
  const pick = (l) => l[Math.floor(random() * l.length)];
  const id = pick(cafe.state.objects)?.id;
  const at = { x: random() * 1600 - 100, y: random() * 1100 - 50 };
  return pick([
    { type: 'place', kind: pick(kinds), ...at }, { type: 'move', id, ...at }, { type: 'drop', id, ...at }, { type: 'drop', id, ...at },
    { type: 'flip', id }, { type: 'remove', id }, { type: 'tap', id }, { type: 'tap', id }, { type: 'pet', cat: pick(cafe.state.cats).id, where: pick(['head', 'chin', 'back', 'belly', 'tail', 'paws']) },
  ]);
}

function seeded(seed) { return () => ((seed = (seed * 48271) % 2147483647) / 2147483647); }

test('the same seed and actions always give the same cafe', () => {
  const play = () => {
    const cafe = Cafe.create(content, 42);
    const random = seeded(5);
    for (let i = 0; i < 6000; i++) { if (i % 25 === 0) cafe.apply(copy(randomPlayer(cafe, random, [...content.objects.keys()]))); cafe.step(); }
    return cafe.state;
  };
  assert.deepEqual(play(), play());
});

test('the state survives being turned into text and back', () => {
  const a = run(Cafe.create(content, 3), 2000);
  const b = new Cafe(content, copy(a.state));
  assert.deepEqual(copy(run(a, 1500).state), copy(run(b, 1500).state));
});

test('cats and objects stay sane while a player does random things', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const cafe = Cafe.create(content, seed);
    const random = seeded(seed);
    for (let i = 0; i < 6000; i++) {
      if (i % 9 === 0) cafe.apply(randomPlayer(cafe, random, [...content.objects.keys()]));
      cafe.step();
      if (i % 50 === 0) { checkSane(cafe); JSON.stringify(cafe.state); }
    }
    assert.ok(cafe.state.objects.length <= MAX_OBJECTS);
  }
});

test('invented objects work without new cat code', () => {
  const random = seeded(77);
  const some = (l) => l.filter(() => random() < 0.35);
  const invented = Array.from({ length: 40 }, (_, i) => ({
    id: `thing-${i}`, name: `thing ${i}`, picture: 'x.svg', width: 40 + random() * 250, height: 40 + random() * 250,
    properties: some(PROPERTIES), actions: some(ACTIONS), triggers: some(TRIGGERS),
  }));
  const cafe = Cafe.create(makeContent(cats, invented), 9);
  const used = new Set();
  for (const o of invented) cafe.apply({ type: 'place', kind: o.id, x: random() * 1400, y: 500 + random() * 400 });
  for (let i = 0; i < 20000; i++) {
    cafe.step();
    for (const c of cafe.state.cats) if (typeof c.act.target === 'number') used.add(c.act.target);
    if (i % 100 === 0) checkSane(cafe);
  }
  assert.ok(used.size > 10, `cats only used ${used.size} invented objects`);
});

test('the cat code never mentions a particular object', () => {
  const code = text('src/sim/cats.js');
  for (const o of objects) assert.ok(!new RegExp(`['"\`]${o.id}['"\`]`).test(code), `cats.js mentions ${o.id}`);
  assert.ok(!code.includes('.kind'));
});

test('the simulation uses no browser features or unseeded randomness', () => {
  for (const f of readdirSync(new URL('src/sim/', root))) {
    assert.ok(!/\b(window|document|localStorage|navigator|Date|performance)\b\s*[.(]|Math\.random/.test(text(`src/sim/${f}`)), f);
  }
});

test('five minutes with the cats is eventful, and nobody gets stuck', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const cafe = Cafe.create(content, seed);
    const seen = new Set();
    const did = Object.fromEntries(cats.map((c) => [c.id, new Set()]));
    for (let i = 0; i < 3000; i++) {
      cafe.step();
      cafe.state.diary.forEach((d) => seen.add(`${d.tick}${d.text}`));
      for (const c of cafe.state.cats) did[c.id].add(c.act.type);
    }
    assert.ok(seen.size >= 15, `seed ${seed}: only ${seen.size} diary lines`);
    for (const c of cats) assert.ok(did[c.id].size >= 5, `seed ${seed}: ${c.name} only did ${[...did[c.id]]}`);
  }
});

test('needs do not stay stuck at full, and bad habits do not fade', () => {
  const full = {};
  let early = 0;
  let late = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const cafe = Cafe.create(content, seed);
    const last = {};
    for (let i = 0; i < 18000; i++) {
      cafe.step();
      for (const c of cafe.state.cats) {
        for (const n of NEEDS) if (c.needs[n] > 0.95) full[`${c.id} ${n}`] = (full[`${c.id} ${n}`] ?? 0) + 1;
        if (last[c.id] !== c.act && c.act.type === 'steal spot') { if (i < 9000) early++; else late++; }
        last[c.id] = c.act;
      }
    }
  }
  for (const [need, ticks] of Object.entries(full)) assert.ok(ticks / 180000 < 0.3, `${need} was full ${Math.round(ticks / 1800)}% of the time`);
  assert.ok(early >= 10 && late >= early * 0.5, `stolen spots: ${early} early, ${late} late`);
});

test('cats walk around furniture', () => {
  const wall = { ...objects[0], id: 'block', width: 200, height: 100, properties: [], actions: [], triggers: [] };
  for (const y of [500, 640, 760, 900]) {
    const cafe = Cafe.create(makeContent([cats[1]], [wall]), 1);
    const id = cafe.apply({ type: 'place', kind: 'block', x: 700, y });
    const block = cafe.object(id);
    const c = cafe.state.cats[0];
    Object.assign(c, { x: 300, y });
    c.act = { type: 'wander', target: null, phase: 'go', x: 1100, y, giveUp: 9999 };
    for (let i = 0; i < 200 && c.act.phase === 'go'; i++) {
      cafe.step();
      assert.ok(((c.x - block.x) / 100) ** 2 + ((c.y - block.y) / 20) ** 2 > 1, `walked through it at y ${y}`);
    }
    assert.ok(Math.abs(c.x - 1100) < 40, `arrived from y ${y}, got to ${c.x}`);
  }
});

test('cats napping by the same warm thing lie side by side', () => {
  const heater = { ...objects[0], id: 'warm-thing', properties: ['warm'] };
  const cafe = Cafe.create(makeContent(cats, [heater]), 1);
  const target = cafe.apply({ type: 'place', kind: 'warm-thing', x: 700, y: 600 });
  for (const c of cafe.state.cats) { c.needs.sleepy = 1; c.act = { type: 'nap', target, phase: 'go', giveUp: 9999 }; }
  run(cafe, 90);
  const xs = cafe.state.cats.map((c) => { assert.equal(c.act.type, 'nap'); assert.equal(c.act.phase, 'do'); return c.x; }).sort((a, b) => a - b);
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] > 100, `too close: ${xs}`);
});

test('day, night and lights are switched by actions and are saved', () => {
  const cafe = Cafe.create(content, 1);
  assert.equal(cafe.apply({ type: 'set room', what: 'night', on: true }), 'night');
  assert.equal(cafe.apply({ type: 'set room', what: 'lights', on: false }), 'lights');
  for (const bad of [{ what: 'night', on: 'yes' }, { what: '__proto__', on: true }, {}]) assert.equal(cafe.apply({ type: 'set room', ...bad }), null);
  assert.deepEqual(Cafe.load(content, copy(cafe.state)).state.room, { night: true, lights: false });
});

test('cats jump from beside furniture, in an arc, and get down again', () => {
  const cafe = Cafe.create(content, 3);
  const shelf = cafe.state.objects.find((o) => o.kind === 'shelf');
  const c = cafe.state.cats[2];
  c.act = { type: 'perch', target: shelf.id, phase: 'go', giveUp: 9999 };
  let from = null;
  let highest = 0;
  let last = { x: c.x, y: c.y, z: c.z };
  for (let i = 0; i < 400 && c.on !== shelf.id; i++) {
    cafe.step();
    if (c.jump) { from ??= c.jump.x0; highest = Math.max(highest, c.z); }
    assert.ok(Math.hypot(c.x - last.x, c.y - last.y) < 60, 'no sudden sideways moves');
    last = { x: c.x, y: c.y, z: c.z };
  }
  assert.equal(c.on, shelf.id);
  assert.ok(Math.abs(from - shelf.x) > content.objects.get('shelf').width / 2, 'started beside it');
  assert.ok(highest > cafe.seat(shelf), 'went above the top');
  c.act = { type: 'wander', target: null, phase: 'go', x: 300, y: 800, giveUp: 9999 };
  for (let i = 0; i < 40 && (c.on || c.jump); i++) cafe.step();
  assert.equal(c.z, 0);
  assert.equal(c.on, null);
});

test('a cat on a shelf does not sit behind what stands there', () => {
  for (const place of [-90, -30, 0, 60, 90]) {
    const cafe = Cafe.create(content, 3);
    const shelf = cafe.state.objects.find((o) => o.kind === 'shelf');
    const cup = cafe.state.objects.find((o) => o.kind === 'teacup');
    cafe.apply({ type: 'drop', id: cup.id, x: shelf.x + place, y: shelf.y - cafe.seat(shelf) });
    const c = cafe.state.cats[0];
    c.act = { type: 'perch', target: shelf.id, phase: 'go', giveUp: 9999 };
    for (let i = 0; i < 400 && c.on !== shelf.id; i++) cafe.step();
    assert.equal(c.on, shelf.id);
    assert.ok(Math.abs(c.dx - (cup.x - shelf.x)) >= 85, `cup at ${place}, cat at ${c.dx}`);
  }
});

test('cats react to where they are petted', () => {
  const pet = (id, where, times = 1) => {
    const cafe = Cafe.create(content, 2);
    const c = cafe.cat(id);
    c.needs.company = 0.8;
    for (let i = 0; i < times; i++) { cafe.apply({ type: 'pet', cat: id, where }); run(cafe, 5); }
    return c;
  };
  for (const def of cats) {
    for (const where of def.petting.likes) { const c = pet(def.id, where); assert.equal(c.petted.how, 'love'); assert.ok(c.needs.company < 0.55); assert.equal(c.act.type, 'petted'); }
    for (const where of def.petting.dislikes) {
      const c = pet(def.id, where);
      assert.equal(c.petted.how, 'no');
      assert.ok(c.needs.company > 0.79 && c.needs.company < 0.82, 'a wrong guess costs nothing');
      assert.equal(pet(def.id, where, 3).act.type, 'wander', 'walks away when ignored');
    }
  }
  assert.equal(pet('mochi', 'head').petted.how, 'fine');
  assert.equal(pet('mochi', 'head', 7).petted.how, 'no', 'enough is enough');
  assert.equal(Cafe.create(content, 1).apply({ type: 'pet', cat: 'mochi', where: 'elbow' }), null);
});

test('a cat that enjoys being petted rolls over and welcomes a belly rub', () => {
  for (const def of cats) {
    const cafe = Cafe.create(content, 2);
    cafe.state.objects = []; // nothing that could scare it away
    const c = cafe.cat(def.id);
    const pet = (where) => { cafe.apply({ type: 'pet', cat: def.id, where }); run(cafe, 5); };
    const spot = def.petting.likes.find((s) => s !== 'belly');
    for (let i = 0; i < 3; i++) pet(spot);
    assert.ok(!c.petted.rolled, 'not at once');
    pet(spot);
    assert.ok(c.petted.rolled, 'rolls over');
    for (let i = 0; i < 9; i++) { pet('belly'); assert.equal(c.petted.how, 'love'); assert.ok(c.petted.rolled); }
    run(cafe, 80);
    assert.ok(!c.petted, 'gets up again');
    pet('belly');
    assert.equal(c.petted.how, def.petting.dislikes.includes('belly') ? 'no' : 'love', 'the invitation is over');
  }
});

test('tails show what cats really feel', () => {
  const cafe = Cafe.create(content, 2);
  const c = cafe.cat('mochi');
  const is = (signal, change) => {
    Object.assign(c, { act: { type: 'sit', target: null, phase: 'do', started: 0, until: 99 }, thought: null, petted: null, carrying: null, calmUntil: 0 });
    c.needs.company = 0.5;
    c.memory.friends.biscuit = 0;
    change();
    assert.equal(tailSignal(cafe, c), signal);
  };
  const act = (type, phase, target = null) => { c.act = { type, phase, target, started: 0, until: 99 }; };
  is('loose', () => {});
  is('puffed', () => act('flee', 'go'));
  is('tucked', () => act('hide', 'do'));
  is('low', () => { c.calmUntil = 50; });
  is('up', () => act('visit', 'go', 'biscuit'));
  is('hook', () => { act('visit', 'go', 'biscuit'); c.memory.friends.biscuit = 0.6; });
  is('quiver', () => act('ask', 'do'));
  is('twitch', () => act('sniff', 'do'));
  is('swish', () => act('play with', 'do'));
  is('quiver', () => cafe.apply({ type: 'pet', cat: 'mochi', where: 'chin' }));
  is('lash', () => cafe.apply({ type: 'pet', cat: 'mochi', where: 'paws' }));
  is('swish', () => { for (let i = 0; i < 4; i++) cafe.apply({ type: 'pet', cat: 'mochi', where: 'head' }); }); // the warning
  const seen = new Set();
  const life = Cafe.create(content, 4);
  for (let i = 0; i < 9000; i++) { life.step(); for (const cat of life.state.cats) seen.add(tailSignal(life, cat)); }
  for (const s of seen) assert.ok(TAIL_MEANS[s], s);
  assert.ok(seen.size >= 7, `only ${[...seen]}`);
});

test('cats never slide or teleport over the floor', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const cafe = Cafe.create(content, seed);
    const last = {};
    for (let i = 0; i < 6000; i++) {
      cafe.step();
      for (const c of cafe.state.cats) {
        const was = last[c.id];
        if (was && !was.on && !c.on && !was.jump && !c.jump) {
          const moved = Math.hypot(c.x - was.x, c.y - was.y);
          assert.ok(moved < 48, `${c.id} jumped ${moved.toFixed(0)} sideways while ${c.act.type}`);
          if (was.phase === 'do' && c.act.phase === 'do') assert.ok(moved < 35, `${c.id} slid ${moved.toFixed(0)} during ${c.act.type}`);
        }
        last[c.id] = { x: c.x, y: c.y, on: c.on, jump: !!c.jump, phase: c.act.phase };
      }
    }
  }
});

test('bad actions are ignored', () => {
  const cafe = Cafe.create(content, 1);
  const before = copy(cafe.state);
  for (const a of [null, {}, { type: 'place', kind: 'dragon', x: 1, y: 1 }, { type: 'place', kind: 'bun', x: NaN, y: 1 }, { type: 'move', id: 1 }, { type: 'remove', id: 999 }, { type: 'pet', cat: 'nobody' }]) {
    assert.equal(cafe.apply(a), null);
  }
  assert.deepEqual(copy(cafe.state), before);
});

test('a small thing can stand on a high thing, and falls when it is taken away', () => {
  const cafe = Cafe.create(content, 1);
  const cup = cafe.state.objects.find((o) => o.kind === 'teacup');
  assert.ok(cup.on);
  cafe.apply({ type: 'remove', id: cup.on });
  run(cafe, 30);
  assert.equal(cup.z, 0);
  assert.ok(cafe.isTipped(cup));
  cafe.apply({ type: 'tap', id: cup.id });
  assert.ok(!cafe.isTipped(cup));
});

test('a saved cafe loads again, and damaged files are refused or repaired', () => {
  const cafe = run(Cafe.create(content, 8), 3000);
  const again = Cafe.load(content, copy(cafe.state));
  assert.equal(again.state.objects.length, cafe.state.objects.length);
  assert.deepEqual(copy(again.state.diary), copy(cafe.state.diary));
  assert.deepEqual(again.state.cats[0].needs, cafe.state.cats[0].needs);
  for (const bad of [null, {}, [], { format: 2 }, 'hello']) assert.throws(() => Cafe.load(content, bad));
  const odd = copy(cafe.state);
  odd.objects.push(null, { id: 1, kind: 'bun' }, { id: 500, kind: 'dragon' }, { id: 501, kind: 'bun', x: 'left', y: 1e99, on: 501 });
  odd.cats = [null, { id: 'mochi', x: -500, needs: { sleepy: 40 }, memory: 7 }];
  odd.diary = [4, { text: 5 }, { text: 'fine', tick: 1 }];
  const repaired = Cafe.load(content, odd);
  checkSane(run(repaired, 2000));
  assert.equal(repaired.state.cats.length, cats.length);
});

test('mistakes in the data files get a readable message', () => {
  assert.deepEqual(checkContent(cats, objects), []);
  assert.match(checkContent(cats, [{ ...objects[0], properties: ['fluffy'] }])[0], /"fluffy" is not a choice/);
});

test('every picture exists, and the offline list is complete', () => {
  for (const o of objects) assert.ok(existsSync(new URL(`assets/objects/${o.picture}`, root)), o.picture);
  const worker = text('sw.js');
  assert.match(worker, new RegExp(`VERSION = '${VERSION.replaceAll('.', '\\.')}'`), 'sw.js and src/version.js must match');
  for (const m of worker.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)) assert.ok(existsSync(new URL(m[1], root)), m[1]);
  for (const f of readdirSync(new URL('src/', root), { recursive: true }).filter((x) => x.endsWith('.js'))) {
    assert.ok(worker.includes(`'src/${f.replaceAll('\\', '/')}'`), `sw.js does not list src/${f}`);
  }
});
