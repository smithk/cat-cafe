// Starts the game and connects touches and buttons to the simulation.

import { Cafe, TICKS_PER_SECOND, MAX_OBJECTS } from './sim/cafe.js';
import { tailSignal, TAIL_MEANS } from './sim/tail.js';
import { makeContent } from './sim/content.js';
import { Display, ROOM_PICTURES } from './draw.js';
import { VERSION } from './version.js';
import { loadSaved, save, setAside, loadSetAside, exportFile } from './storage.js';
import { play, wakeSound, isMuted, setMuted } from './sound.js';

const $ = (id) => document.getElementById(id);

// Browsers sometimes drop the click when a tap follows a drag very quickly,
// so the buttons used while building listen to the finger itself.
function onTap(button, action) {
  let finger = null;
  button.addEventListener('pointerdown', (e) => { finger = e.pointerId; });
  button.addEventListener('pointercancel', () => { finger = null; });
  button.addEventListener('pointerup', (e) => {
    const r = button.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (finger === e.pointerId && inside) action();
    finger = null;
  });
  button.addEventListener('click', (e) => { if (e.detail === 0) action(); }); // keyboard and screen readers
}

async function readList(name) {
  const response = await fetch(`data/${name}.json`);
  if (!response.ok) throw new Error(`Could not load data/${name}.json.`);
  const text = await response.text();
  try { return JSON.parse(text)[name]; } catch (e) {
    throw new Error(`There is a typing mistake in data/${name}.json. Look for a missing comma or quote mark.\n\n${e.message}`);
  }
}

function loadPicture(file) {
  return new Promise((done) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => done(null); // a plain box is drawn instead
    image.src = file;
  });
}

const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

async function start() {
  const content = makeContent(...await Promise.all([readList('cats'), readList('objects')]));
  const pictures = new Map(await Promise.all([...content.objects.values()].map(async (o) => [o.id, await loadPicture(`assets/objects/${o.picture}`)])));
  const room = Object.fromEntries(await Promise.all(Object.entries(ROOM_PICTURES).map(async ([k, f]) => [k, await loadPicture(`assets/room/${f}`)])));

  let cafe;
  const saved = loadSaved();
  try { cafe = saved ? Cafe.load(content, saved) : Cafe.create(content, newSeed()); } catch {
    setAside();
    cafe = Cafe.create(content, newSeed());
  }
  const display = new Display($('room'), pictures, room);
  let selected = null;

  // ---- the furniture tray ----
  const tray = $('tray');
  const layout = () => display.resize(tray.classList.contains('closed') ? 0 : tray.offsetHeight);
  for (const o of content.objects.values()) {
    const item = document.createElement('div');
    item.dataset.kind = o.id;
    item.setAttribute('role', 'button');
    item.setAttribute('aria-label', o.name);
    item.style.backgroundImage = `url("assets/objects/${encodeURIComponent(o.picture)}")`;
    tray.append(item);
  }
  onTap($('toggle-tray'), () => { tray.classList.toggle('closed'); layout(); });
  window.addEventListener('resize', layout);
  layout();

  // ---- touching the room: every finger can hold its own object ----
  const fingers = new Map();

  function pointAt(e) { display.finger = { ...display.toRoom(e.clientX, e.clientY), time: display.time }; }

  function pointerDown(e) {
    wakeSound();
    pointAt(e);
    const kind = e.target.dataset?.kind;
    if (kind) fingers.set(e.pointerId, { kind, x: e.clientX, y: e.clientY });
    else if (e.target === $('room')) {
      $('diary').hidden = $('menu').hidden = true;
      const hit = display.find(cafe, e.clientX, e.clientY);
      if (!hit) {
        const what = display.findFixture(e.clientX, e.clientY);
        if (what) switchRoom(what);
        selected = null;
        return;
      }
      if (hit.isCat) { // a tap is one pat, and moving the finger strokes the cat
        const f = { cat: hit.thing.id, at: null, time: 0 };
        fingers.set(e.pointerId, f);
        return pat(f, e);
      }
      if ([...fingers.values()].some((f) => f.id === hit.thing.id)) return;
      const at = display.toRoom(e.clientX, e.clientY);
      fingers.set(e.pointerId, {
        id: hit.thing.id, x: e.clientX, y: e.clientY,
        dx: hit.thing.x - at.x, dy: hit.thing.y - hit.thing.z - at.y,
      });
    } else return;
    e.preventDefault();
  }

  function pat(f, e) {
    const at = display.toRoom(e.clientX, e.clientY);
    const now = performance.now();
    if (f.at && (now - f.time < 400 || Math.hypot(at.x - f.at.x, at.y - f.at.y) < 14)) return;
    const where = display.spot(f.cat, at.x, at.y) ?? display.spot(f.cat, at.x, at.y, f.at ? 4 : 30) ?? (f.at ? null : 'back');
    if (!where) return; // the finger has left the cat
    f.at = at;
    f.time = now;
    cafe.apply({ type: 'pet', cat: f.cat, where });
  }

  function pointerMove(e) {
    pointAt(e);
    const f = fingers.get(e.pointerId);
    if (!f) return;
    if (f.cat) return pat(f, e);
    if (!f.moving && Math.hypot(e.clientX - f.x, e.clientY - f.y) < 9) return;
    const at = display.toRoom(e.clientX, e.clientY);
    if (f.kind && !f.id) {
      if (cafe.state.objects.length >= MAX_OBJECTS) { fingers.delete(e.pointerId); return note('The cafe is full. Remove something first.'); }
      f.dx = 0;
      f.dy = content.objects.get(f.kind).height / 2;
      f.id = cafe.apply({ type: 'place', kind: f.kind, x: at.x, y: at.y + f.dy });
    }
    f.moving = true;
    selected = f.id;
    f.at = { x: at.x + f.dx, y: at.y + f.dy };
    cafe.apply({ type: 'move', id: f.id, ...f.at });
  }

  function pointerUp(e) {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    wakeSound();
    if (f.moving) cafe.apply({ type: 'drop', id: f.id, ...f.at });
    else if (e.type === 'pointercancel') return;
    else if (f.cat) return;
    else if (f.id) {
      // The first tap only chooses an object, so it can be removed without setting it off.
      const o = cafe.object(f.id);
      if (o && (selected === f.id || cafe.isTipped(o) || cafe.isEmpty(o))) cafe.apply({ type: 'tap', id: f.id });
      selected = f.id;
    }
    else {
      const id = cafe.apply({ type: 'place', kind: f.kind, x: 450 + Math.random() * 500, y: 640 + Math.random() * 220 });
      if (id) selected = id;
      else note('The cafe is full. Remove something first.');
    }
  }
  document.addEventListener('pointerdown', pointerDown);
  document.addEventListener('pointermove', pointerMove);
  document.addEventListener('pointerup', pointerUp);
  document.addEventListener('pointercancel', pointerUp);
  for (const type of ['gesturestart', 'contextmenu', 'dragstart']) document.addEventListener(type, (e) => e.preventDefault());

  function switchRoom(what) { cafe.apply({ type: 'set room', what, on: !cafe.state.room[what] }); play('click'); }
  onTap($('night'), () => switchRoom('night'));
  onTap($('lights'), () => switchRoom('lights'));
  onTap($('use'), () => cafe.apply({ type: 'tap', id: selected }));
  onTap($('flip'), () => cafe.apply({ type: 'flip', id: selected }));
  onTap($('remove'), () => { cafe.apply({ type: 'remove', id: selected }); selected = null; });

  // ---- panels ----
  const note = (text) => { $('menu-note').textContent = text; if (text) { $('menu').hidden = false; $('diary').hidden = true; } };
  const toggle = (id, other) => { $(id).hidden = !$(id).hidden; $(other).hidden = true; $('menu-note').textContent = ''; resetRestart(); $('bring-back').hidden = !loadSetAside(); };
  $('open-diary').onclick = () => { toggle('diary', 'menu'); diaryShown = ''; };
  $('open-menu').onclick = () => toggle('menu', 'diary');
  for (const b of document.querySelectorAll('.close')) b.onclick = () => { b.closest('.panel').hidden = true; };

  const showSound = () => { $('sound').textContent = isMuted() ? 'Sound: off' : 'Sound: on'; };
  $('sound').onclick = () => { setMuted(!isMuted()); showSound(); };
  showSound();
  $('version').textContent = `Version ${VERSION}`;
  $('debug').onclick = () => {
    $('debug-view').hidden = !$('debug-view').hidden;
    $('debug').textContent = $('debug-view').hidden ? 'Show cat thoughts' : 'Hide cat thoughts';
  };

  function replaceCafe(next) {
    cafe = next;
    selected = null;
    fingers.clear();
    display.reset();
    diaryShown = '';
    save(cafe.state);
  }
  $('export').onclick = async () => { if (await exportFile(cafe.state)) note('Your cafe file is ready.'); };
  $('import').onclick = () => $('import-file').click();
  $('import-file').onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 2e6) throw new Error('too big');
      const next = Cafe.load(content, JSON.parse(await file.text()));
      save(cafe.state);
      setAside();
      replaceCafe(next);
      $('bring-back').hidden = !loadSetAside();
      note('Cafe opened.');
    } catch { note('That file is not a Cat Cafe file. Your cafe has not changed.'); }
  };
  // Swaps the two cafes, so tapping it twice returns to where you were.
  $('bring-back').onclick = () => {
    try {
      const next = Cafe.load(content, loadSetAside());
      save(cafe.state);
      setAside();
      replaceCafe(next);
      note('Your previous cafe is back. Tap again to swap.');
    } catch { note('The previous cafe could not be opened.'); }
  };
  let sure = false;
  function resetRestart() { sure = false; $('restart').textContent = 'Start a new cafe'; }
  $('restart').onclick = () => {
    if (!sure) { sure = true; $('restart').textContent = 'Tap again to replace this cafe'; return; }
    save(cafe.state);
    setAside();
    replaceCafe(Cafe.create(content, newSeed()));
    resetRestart();
    $('bring-back').hidden = !loadSetAside();
    note('A new cafe is open.');
  };

  let diaryShown = '';
  function showDiary() {
    if ($('diary').hidden) return;
    const { diary, tick } = cafe.state;
    const key = `${diary.at(-1)?.tick}:${diary.length}:${Math.floor(tick / 600)}`;
    if (key === diaryShown) return;
    diaryShown = key;
    $('diary-list').replaceChildren(...[...diary].reverse().map((d) => {
      const li = document.createElement('li');
      const minutes = Math.floor((tick - d.tick) / TICKS_PER_SECOND / 60);
      const when = document.createElement('small');
      when.textContent = minutes < 1 ? 'just now' : minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`;
      li.append(when, d.text);
      return li;
    }));
  }

  function showDebug() {
    const view = $('debug-view');
    if (view.hidden) return;
    const label = (target) => (typeof target === 'number' ? cafe.object(target) && cafe.def(cafe.object(target)).name : target && content.cats.get(target).name) || '';
    view.replaceChildren(...cafe.state.cats.map((c) => {
      const pre = document.createElement('pre');
      const bar = (v) => '█'.repeat(Math.round(v * 10)).padEnd(10, '·');
      const scares = Object.entries(c.memory.scares).filter(([, v]) => v > 0.05).map(([id]) => label(Number(id))).filter(Boolean);
      pre.textContent = [
        `${content.cats.get(c.id).name}: ${c.act.type} ${label(c.act.target)}`,
        ...Object.entries(c.needs).map(([k, v]) => `${k.padEnd(8)} ${bar(v)}`),
        ...Object.entries(c.memory.friends).map(([id, v]) => `likes ${label(id)}: ${v.toFixed(2)}`),
        `tail: ${tailSignal(cafe, c)} (${TAIL_MEANS[tailSignal(cafe, c)]})`,
        `petting: likes ${content.cats.get(c.id).petting?.likes.join(', ') || '-'}\n  dislikes ${content.cats.get(c.id).petting?.dislikes.join(', ') || '-'}`,
        scares.length ? `scared by: ${scares.join(', ')}` : '',
        'last choice:',
        ...c.options.map((o) => `${o.chosen ? '▶' : ' '} ${o.score.toFixed(2)} ${o.type} ${label(o.target)}\n       ${o.why}`),
      ].filter(Boolean).join('\n');
      return pre;
    }));
  }

  // The buttons go away by themselves, so they do not cover a cat for long.
  let chosen = null;
  let chosenAt = 0;
  $('object-buttons').addEventListener('pointerdown', () => { chosenAt = performance.now(); });
  function placeButtons() {
    if (selected !== chosen || (selected && cafe.object(selected)?.held)) { chosen = selected; chosenAt = performance.now(); }
    if (selected && performance.now() - chosenAt > 6000) selected = null;
    const box = $('object-buttons');
    const o = selected && cafe.object(selected);
    box.hidden = !o || o.held || !!cafe.state.cats.some((c) => c.carrying === o.id);
    if (box.hidden) return;
    $('use').hidden = !cafe.def(o).triggers.includes('tap');
    const at = display.toScreen(o.x, o.y - o.z);
    const limit = window.innerHeight - (tray.classList.contains('closed') ? 0 : tray.offsetHeight) - 70;
    box.style.left = `${Math.min(window.innerWidth - 116, Math.max(116, at.x))}px`;
    box.style.top = `${Math.min(limit, at.y + 14)}px`;
  }

  // ---- time ----
  const TICK = 1000 / TICKS_PER_SECOND;
  let before = performance.now();
  let waiting = 0;
  let lastSave = before;
  function frame(now) {
    const dt = Math.min((now - before) / 1000, 0.1);
    waiting += Math.min(now - before, 500); // the cafe simply pauses while nobody is looking
    before = now;
    while (waiting >= TICK) {
      display.remember(cafe);
      cafe.step();
      waiting -= TICK;
      if (cafe.state.tick % 5 === 0) { showDebug(); showDiary(); }
    }
    for (const event of cafe.drainEvents()) { play(event.type); display.react(cafe, event); }
    display.draw(cafe, waiting / TICK, selected, dt);
    const { night, lights } = cafe.state.room;
    if ($('night').dataset.on !== String(night)) { $('night').dataset.on = night; $('night').textContent = night ? '🌙' : '☀️'; }
    if ($('lights').dataset.on !== String(lights)) $('lights').dataset.on = lights;
    placeButtons();
    if (now - lastSave > 5000) { lastSave = now; save(cafe.state); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  const saveNow = () => save(cafe.state);
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  navigator.storage?.persist?.().catch(() => {});
  keepUpToDate(saveNow);
}

// Works offline, but moves to a new version as soon as one is published.
async function keepUpToDate(saveNow) {
  if (!('serviceWorker' in navigator)) return;
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (local && !location.search.includes('offline-test')) return; // no stale files while working on the game
  const hadVersion = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadVersion) { saveNow(); location.reload(); }
  });
  try {
    const worker = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const check = () => { if (!document.hidden) worker.update().catch(() => {}); };
    document.addEventListener('visibilitychange', check);
    setInterval(check, 10 * 60 * 1000);
  } catch { /* the game still works online */ }
}

start().catch((error) => {
  $('trouble').hidden = false;
  $('trouble').textContent = `The cafe could not open.\n\n${error.message}`;
  console.error(error);
});
