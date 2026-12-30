// Repaints assets/objects and assets/room from the drawings in tools/art, using Chrome.
// Only needed after changing a drawing there. It overwrites those pictures.
// Usage: node tools/make-art.js [part of a file name]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn(process.execPath, [new URL('./serve.js', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), '8125'], { stdio: 'ignore' });
const browser = spawn(chrome, ['--headless=new', '--remote-debugging-port=9444', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'cat-art-'))}`, 'http://localhost:8125/cat-cafe/tools/art/index.html'], { stdio: 'ignore' });
try {
  let page;
  for (let i = 0; i < 50 && !page; i++) { await wait(200); try { page = (await (await fetch('http://127.0.0.1:9444/json')).json()).find((t) => t.type === 'page'); } catch { /* still starting */ } }
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => { socket.onopen = r; });
  const waiting = new Map();
  let n = 0;
  socket.onmessage = (e) => { const d = JSON.parse(e.data); waiting.get(d.id)?.(d.result); };
  const run = async (expression) => {
    const r = await new Promise((done) => { waiting.set(++n, done); socket.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } })); });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
    return r.result.value;
  };
  let files;
  for (let i = 0; i < 50 && !files; i++) { await wait(200); files = await run('window.files'); }
  for (const [i, file] of files.entries()) {
    if (!file.includes(process.argv[2] ?? '')) continue;
    const bytes = Buffer.from((await run(`render(${i})`)).split(',')[1], 'base64');
    writeFileSync(new URL(`../${file}`, import.meta.url), bytes);
    console.log(file, `${Math.round(bytes.length / 1024)} KB`);
  }
} finally { browser.kill(); server.kill(); }
process.exit(0);
