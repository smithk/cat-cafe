// Watercolour and pencil tools used to paint the pictures in assets/. The game itself does not load this.

let seed = 7;
export const setSeed = (n) => { seed = n; };
export const rnd = (a = 0, b = 1) => { seed = (seed * 48271) % 2147483647; return a + (seed / 2147483647) * (b - a); };
const INK = '#4b3830';

function cloud(size, cells, octaves, tint, strength) {
  const c = new OffscreenCanvas(size, size);
  const g = c.getContext('2d');
  const image = g.createImageData(size, size);
  const total = new Float32Array(size * size);
  for (let o = 0, n = cells, amp = 0.5; o < octaves; o++, n *= 2, amp /= 2) {
    const grid = Array.from({ length: n * n }, () => rnd());
    const at = (x, y) => grid[(y % n) * n + (x % n)];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = (x / size) * n, fy = (y / size) * n, ix = fx | 0, iy = fy | 0;
      const s = (v) => v * v * (3 - 2 * v), tx = s(fx - ix), ty = s(fy - iy);
      const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * tx, low = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * tx;
      total[y * size + x] += (top + (low - top) * ty) * amp;
    }
  }
  total.forEach((v, i) => {
    const k = Math.max(0, Math.min(1, (v - 0.3) * 2.4));
    image.data.set([...tint, 255 * strength * k], i * 4);
  });
  g.putImageData(image, 0, 0);
  return c;
}
const BLOTS = cloud(512, 5, 5, [70, 40, 50], 0.34);
const LIGHT = cloud(512, 4, 4, [255, 250, 230], 0.42);
const GRAIN = cloud(512, 128, 2, [80, 60, 50], 0.13);

export const path = (d) => (d instanceof Path2D ? d : new Path2D(d));
export const box = (x, y, w, h, r = 0) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
export const oval = (x, y, rx, ry = rx, turn = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); return p; };

// One wash of colour: uneven pigment inside, darker where the paint dried at the edge.
export function wash(g, color, d, { edge = 0.3, wet = 1, line = 1.8, shade = 0 } = {}) {
  const p = path(d);
  g.save();
  g.fillStyle = color; g.fill(p);
  g.clip(p);
  for (const [tile, zoom] of [[BLOTS, 0.55], [LIGHT, 0.45], [GRAIN, 0.4]]) {
    const pattern = g.createPattern(tile, 'repeat');
    pattern.setTransform(new DOMMatrix().translate(rnd(0, 300), rnd(0, 300)).rotate(rnd(0, 90)).scale(zoom));
    g.globalAlpha = tile === GRAIN ? 1 : wet;
    g.fillStyle = pattern; g.fill(p);
  }
  g.globalAlpha = edge; g.globalCompositeOperation = 'multiply'; g.strokeStyle = color; g.lineJoin = 'round';
  g.lineWidth = 9; g.stroke(p); g.lineWidth = 4; g.stroke(p);
  g.restore();
  if (shade) hatch(g, p, shade);
  if (line) pencil(g, p, line);
}

export function pencil(g, d, width = 1.8, color = INK, strength = 0.85) {
  const p = path(d);
  g.save(); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = color;
  g.globalAlpha = strength; g.lineWidth = width; g.stroke(p);
  g.globalAlpha = strength * 0.45; g.lineWidth = width * 0.6; g.translate(rnd(-1.3, 1.3), rnd(-1.3, 1.3)); g.stroke(p);
  g.restore();
}

// Slanted pencil shading, on the right and lower part of a shape.
export function hatch(g, d, strength = 0.2, from = null) {
  g.save(); g.clip(path(d)); g.strokeStyle = INK; g.lineCap = 'round';
  const { x0, x1, y0, y1 } = from ?? { x0: 0, x1: g.boxW ?? 400, y0: 0, y1: g.boxH ?? 400 };
  for (let x = x0; x < x1 + (y1 - y0); x += rnd(3.5, 6)) {
    const across = (x - x0) / (x1 - x0 + y1 - y0);
    g.globalAlpha = strength * Math.max(0, across * 1.7 - 0.5) * rnd(0.6, 1); g.lineWidth = rnd(0.6, 1.2);
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x - (y1 - y0), y1); g.stroke();
  }
  g.restore();
}

// Paints at `zoom` pixels per unit, then wobbles every edge a little, as a hand would.
export function picture(width, height, zoom, paint, origin = [0, 0], wobble = 3) {
  const raw = document.createElement('canvas');
  raw.width = Math.round(width * zoom); raw.height = Math.round(height * zoom);
  const g = raw.getContext('2d');
  g.scale(zoom, zoom); g.translate(-origin[0], -origin[1]);
  g.boxW = width; g.boxH = height;
  paint(g);
  const out = document.createElement('canvas');
  out.width = raw.width; out.height = raw.height;
  const o = out.getContext('2d');
  document.getElementById('push').setAttribute('scale', wobble * zoom);
  document.getElementById('noise').setAttribute('baseFrequency', 0.028 / zoom);
  o.filter = 'url(#wobble)';
  o.drawImage(raw, 0, 0);
  return out;
}
