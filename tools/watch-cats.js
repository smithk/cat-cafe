// Prints what the cats get up to, without opening the game. Handy when tuning.
// Usage: npm run watch-cats -- [minutes] [seed]
import { readFileSync } from 'node:fs';
import { makeContent } from '../src/sim/content.js';
import { Cafe } from '../src/sim/cafe.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)))[f];
const [minutes = 5, seed = 1] = process.argv.slice(2).map(Number);
const cafe = Cafe.create(makeContent(read('cats'), read('objects')), seed);
const time = {};
let shown = 0;
for (let i = 0; i < minutes * 600; i++) {
  cafe.step();
  for (const c of cafe.state.cats) ((time[c.id] ??= {})[c.act.type] ??= 0, time[c.id][c.act.type] += 0.1);
  for (const d of cafe.state.diary.filter((x) => x.tick >= shown)) console.log(`${(d.tick / 600).toFixed(1).padStart(5)} min  ${d.text}`);
  shown = cafe.state.tick + 1;
}
console.log('\nSeconds spent on each thing:');
for (const [id, t] of Object.entries(time)) console.log(id.padEnd(9), Object.entries(t).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v)}`).join(', '));
for (const c of cafe.state.cats) console.log(c.id.padEnd(9), JSON.stringify(c.needs, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v), JSON.stringify(c.memory.friends, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
