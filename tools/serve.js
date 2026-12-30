// A tiny local web server for trying the game on this computer: node tools/serve.js
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const port = Number(process.argv[2] ?? 8123);
createServer(async (request, response) => {
  // Same address shape as GitHub Pages, so path mistakes show up here first.
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  if (!path.startsWith('/cat-cafe/')) { response.writeHead(302, { location: '/cat-cafe/' }); return response.end(); }
  const file = normalize(join(root, path.slice('/cat-cafe/'.length) || 'index.html'));
  try {
    if (!file.startsWith(root) || file.includes(`${sep}.git${sep}`)) throw new Error('no');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    response.end(body);
  } catch { response.writeHead(404); response.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/cat-cafe/`));
