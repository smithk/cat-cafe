import { wash, pencil, box, oval, rnd, setSeed, path } from './paint.js';

// The room picture is larger than the room, so any screen shape is filled.
export const VIEW = { x: -420, y: -320, width: 2240, height: 1400 };
export const PANE = { x: 484, y: 54, width: 302, height: 196 };
const X0 = VIEW.x, X1 = VIEW.x + VIEW.width, Y0 = VIEW.y, Y1 = VIEW.y + VIEW.height;
const WALL = 436;

const leaf = (g, x, y, a, s, c) => wash(g, c, oval(x, y, 9 * s, 5 * s, a), { line: 0.9 });
function trailing(g, x, y, lengths) {
  pencil(g, `M${x} ${Y0}V${y - 26}M${x} ${y - 60}L${x - 24} ${y}M${x} ${y - 60}L${x + 24} ${y}`, 1.6, '#7a5a42');
  lengths.forEach((n, i) => {
    let px = x - 20 + (i * 40) / (lengths.length - 1), py = y + 6;
    for (let k = 0; k < n; k++) { const nx = px + Math.sin(k * 0.9 + i) * 5 + (i - lengths.length / 2) * 1.4; pencil(g, `M${px} ${py}L${nx} ${py + 12}`, 1.3, '#55773f'); px = nx; py += 12; leaf(g, px + (k % 2 ? 7 : -7), py, k % 2 ? 0.5 : -0.5, 0.95 - k * 0.03, k % 3 ? '#7fa65c' : '#98ba72'); }
  });
  wash(g, '#c87a56', path(`M${x - 28} ${y - 6}H${x + 28}L${x + 20} ${y + 26}H${x - 20}Z`), { line: 1.8 });
  for (let i = -2; i <= 2; i++) leaf(g, x + i * 10, y - 10 - (2 - Math.abs(i)) * 5, i * 0.5 - 1.5, 1.1, i % 2 ? '#7fa65c' : '#8fb268');
}
function frame(g, x, y, w, h, paint) {
  wash(g, '#94643f', box(x, y, w, h, 3), { line: 1.8 }); wash(g, '#f6ead0', box(x + 8, y + 8, w - 16, h - 16), { line: 1.1 });
  g.save(); g.clip(box(x + 9, y + 9, w - 18, h - 18)); g.translate(x + w / 2, y + h / 2); paint(); g.restore();
}

export function paintRoom(g) {
  setSeed(4242);
  // wallpaper
  wash(g, '#f1dcb8', box(X0, Y0, X1 - X0, WALL - Y0), { line: 0, edge: 0, wet: 0.35 });
  for (let x = X0; x < X1; x += 80) wash(g, '#ebcfa3', box(x, Y0, 40, WALL - Y0), { line: 0, edge: 0.05, wet: 0.25 });
  for (let x = X0 + 20, i = 0; x < X1; x += 40, i++) for (let y = Y0 + 20 + (i % 2) * 45; y < 280; y += 90) {
    pencil(g, `M${x} ${y + 14}Q${x + 2} ${y + 4} ${x} ${y - 4}M${x} ${y + 8}l-6 -5M${x} ${y + 5}l6 -5`, 1.1, '#a9ab78', 0.65);
    wash(g, i % 4 < 2 ? '#dba08a' : '#c98f8f', oval(x, y - 6, 3.6), { line: 0.4, edge: 0.1 });
  }
  // panelling
  wash(g, '#93b09a', box(X0, 300, X1 - X0, WALL - 300), { line: 1.5, edge: 0.1 });
  for (let x = X0 + 10; x < X1; x += 92) { wash(g, '#a4bfa8', box(x, 322, 74, 84, 3), { line: 1.3, edge: 0.45 }); pencil(g, box(x + 8, 330, 58, 68, 2), 0.9, '#5f7d68', 0.6); }
  wash(g, '#f3e4c8', box(X0, 288, X1 - X0, 16), { line: 1.6 }); wash(g, '#ecdcbc', box(X0, WALL - 20, X1 - X0, 22), { line: 1.6 });

  // floor boards, narrower towards the wall
  const rows = [0, 26, 58, 97, 144, 200, 266, 344, 436, 545, 660];
  rows.slice(0, -1).forEach((r, i) => {
    const y = WALL + 2 + r, h = rows[i + 1] - r;
    let x = X0 - rnd(0, 200);
    while (x < X1) {
      const w = rnd(210, 340);
      wash(g, ['#c08a58', '#b67e4e', '#c89563', '#ba8353', '#ad7647'][Math.floor(rnd(0, 5))], box(x, y, w, h), { line: 1.1, edge: 0.22, wet: 0.45 });
      for (let k = 0; k < 2 + h / 26; k++) { const gy = y + rnd(4, h - 4), gx = x + rnd(5, w * 0.5); pencil(g, `M${gx} ${gy}q${rnd(20, 60)} ${rnd(-4, 4)} ${rnd(60, w * 0.5)} 0`, 0.9, '#7d5230', 0.4); }
      if (rnd() < 0.3) pencil(g, oval(x + w * rnd(0.2, 0.8), y + h / 2, 7, h * 0.13), 1, '#7d5230', 0.6);
      pencil(g, `M${x + 5} ${y + h * 0.3}h.5M${x + 5} ${y + h * 0.7}h.5`, 2.4, '#6b4427', 0.7);
      x += w;
    }
  });
  // rug
  const rug = oval(700, 755, 402, 120);
  for (let a = -0.5; a < 0.5; a += 0.045) for (const s of [0, Math.PI]) { const x = 700 + Math.cos(a + s) * 400, y = 755 + Math.sin(a + s) * 119; pencil(g, `M${x} ${y}l${s ? -17 : 17} ${rnd(-3, 5)}`, 2.6, '#ead2a4'); }
  wash(g, '#ad5360', rug, { line: 2.2, edge: 0.4 }); wash(g, '#ecd6ac', oval(700, 755, 366, 104), { line: 1.2 }); wash(g, '#6f938d', oval(700, 755, 352, 98), { line: 1.2 });
  wash(g, '#b85f69', oval(700, 755, 300, 80), { line: 1.2 }); wash(g, '#d98f86', oval(700, 755, 176, 45), { line: 1.2 }); wash(g, '#ecd6ac', oval(700, 755, 92, 23), { line: 1.1 });
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; wash(g, i % 2 ? '#ecd6ac' : '#e3b65f', oval(700 + Math.cos(a) * 326, 755 + Math.sin(a) * 89, 9, 4.5), { line: 0.8 }); }
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, x = 700 + Math.cos(a) * 238, y = 755 + Math.sin(a) * 62; wash(g, '#f0dfba', oval(x, y, 13, 5, Math.sin(a) * 0.4), { line: 0.8 }); wash(g, '#ad5360', oval(x, y, 4, 2), { line: 0.4 }); }

  // window: the panes are cut out, and the game paints the sky behind them
  wash(g, '#f5e8cf', box(462, 34, 346, 238, 6), { line: 2.2 }); pencil(g, box(474, 45, 322, 214, 3), 1.2);
  g.save(); g.globalCompositeOperation = 'destination-out'; g.fill(box(PANE.x, PANE.y, PANE.width, PANE.height)); g.restore();
  pencil(g, box(PANE.x, PANE.y, PANE.width, PANE.height), 2);
  wash(g, '#f5e8cf', box(630, 54, 11, 196), { line: 1.4 }); wash(g, '#f5e8cf', box(484, 140, 302, 9), { line: 1.4 });
  pencil(g, 'M500 130L540 66M514 132L548 78M664 236L704 172', 1.4, '#ffffff', 0.5);
  wash(g, '#e9d8b8', box(446, 262, 378, 17, 4), { line: 2 });
  for (const [s, x] of [[1, 440], [-1, 830]]) { // curtains
    const c = path(`M${x} 28Q${x + s * 62} 60 ${x + s * 66} 110Q${x + s * 60} 170 ${x + s * 22} 196Q${x + s * 42} 240 ${x + s * 36} 284H${x - s * 10}Q${x - s * 4} 150 ${x} 28Z`);
    wash(g, '#c9747a', c, { line: 1.9, edge: 0.4 }); g.save(); g.clip(c);
    pencil(g, `M${x + s * 14} 30Q${x + s * 40} 90 ${x + s * 18} 194M${x + s * 30} 36Q${x + s * 58} 100 ${x + s * 20} 194M${x + s * 8} 200Q${x + s * 14} 240 ${x + s * 8} 284M${x + s * 20} 200Q${x + s * 28} 240 ${x + s * 24} 284`, 1.5, '#8c3f4c', 0.75);
    for (let i = 0; i < 26; i++) wash(g, '#f4dcc2', oval(x + s * rnd(0, 62), rnd(40, 280), 2.6), { line: 0, edge: 0 }); g.restore();
    wash(g, '#e3b65f', box(Math.min(x, x + s * 28) - 2, 190, 32, 9, 4), { line: 1.3 });
  }
  pencil(g, 'M424 26H846', 6, '#7a5236', 1); for (const x of [420, 850]) wash(g, '#e0b45c', oval(x, 26, 8), { line: 1.5 });
  for (const [x, c, f] of [[512, '#c87a56', 0], [562, '#7ba39c', 1], [762, '#d9b265', 2]]) { // window sill
    for (let i = -2; i <= 2; i++) f === 1 ? wash(g, '#8fae74', oval(x + i * 5, 238 - (2 - Math.abs(i)) * 3, 4, 11, i * 0.35), { line: 1 }) : leaf(g, x + i * 6, 240 - (i % 2 ? 6 : 0), i * 0.6 - 1.5, 1, '#7fa65c');
    if (f === 2) for (const [dx, dy] of [[-9, -34], [2, -42], [11, -32]]) { pencil(g, `M${x} 244L${x + dx} ${246 + dy}`, 1.2, '#55773f'); wash(g, '#e8b0a0', oval(x + dx, 244 + dy, 5.5), { line: 0.9 }); }
    wash(g, c, path(`M${x - 13} 244H${x + 13}L${x + 9} 264H${x - 9}Z`), { line: 1.5 });
  }

  // menu board
  wash(g, '#94643f', box(92, 40, 236, 196, 6), { line: 2.2 }); wash(g, '#3b4a43', box(106, 54, 208, 168, 2), { line: 1.8 });
  pencil(g, `M210 40L180 ${10}M210 40L240 10`, 1.6);
  g.fillStyle = '#f6ecd3'; g.textAlign = 'center'; g.font = '700 30px "Segoe Print", "Chalkboard SE", cursive'; g.fillText('Cat Cafe', 210, 92);
  g.font = '19px "Segoe Print", "Chalkboard SE", cursive'; g.textAlign = 'left';
  g.fillText('fish bun', 128, 130); g.fillText('tea', 128, 158); g.fillText('more fish bun', 128, 186);
  pencil(g, 'M124 102Q168 108 296 101', 1.6, '#e7b9a0'); pencil(g, 'M236 122Q246 114 257 122Q246 130 236 122ZM257 122l7-5v10z', 1.6, '#f0cf8d');
  pencil(g, 'M184 144h18q0 13-9 13t-9-13M202 147q7 0 3 7M190 140q-2-4 1-7M196 140q-2-4 1-7', 1.5, '#a9d2cf'); pencil(g, 'M272 206q-3-13 6-14l3-6 4 6h6l3-6 3 6q7 3 3 14z', 1.6, '#e7b9a0');
  wash(g, '#94643f', box(150, 226, 120, 9, 2), { line: 1.3 }); wash(g, '#f6ecd3', box(170, 220, 20, 6, 2), { line: 0.8 }); wash(g, '#e7a9a0', box(200, 220, 15, 6, 2), { line: 0.8 });

  // pictures to the left and between things
  frame(g, -70, 60, 110, 134, () => { wash(g, '#b9cfc4', box(-60, -70, 120, 140), { line: 0 }); wash(g, '#5b5668', path('M-26 60Q-34 6 -16 -4L-18 -30L-4 -18H10L22 -30L20 -4Q34 10 28 60Z'), { line: 1.6 }); pencil(g, 'M-8 -6h5M9 -6h5M1 1l3 3 3-3', 2, '#f3d774'); });
  frame(g, -190, 100, 92, 74, () => { wash(g, '#f0c9a0', box(-60, -50, 120, 60), { line: 0 }); wash(g, '#8fb0a8', path('M-60 10Q-20 -14 10 8T60 4V50H-60Z'), { line: 1.2 }); wash(g, '#e58f6d', oval(16, -10, 9), { line: 1 }); });
  // bunting
  pencil(g, `M850 20Q1010 92 1180 18T1500 22T1830 10`, 1.8, '#7a5a42');
  for (let i = 0; i < 24; i++) { const t = i / 24, x = 862 + t * 950, y = i < 8 ? 24 + Math.sin(((x - 850) / 330) * Math.PI) * 33 : 20 + Math.sin(((x - 1180) / 320) * Math.PI) ** 2 * 14; wash(g, ['#c9747a', '#e3b65f', '#7ba39c', '#ecd6ac'][i % 4], path(`M${x - 11} ${y}L${x + 11} ${y + 1}L${x} ${y + 26}Z`), { line: 1.2 }); }

  // counter with cakes and a coffee machine
  const cx = 1150;
  wash(g, '#9c6a44', box(cx, 176, 320, 11, 2), { line: 1.8 }); pencil(g, `M${cx + 30} 187v14l-14-14M${cx + 220} 187v14l-14-14`, 2);
  [['#d98f86', 24, 24], ['#7ba39c', 20, 30], ['#ecd6ac', 26, 20], ['#e3b65f', 20, 28], ['#6c7ca6', 24, 22], ['#d98f86', 20, 30], ['#a4bfa8', 26, 24]].forEach(([c, w, h], i) => { const x = cx + 16 + i * 42; wash(g, c, box(x, 176 - h, w, h, 4), { line: 1.4 }); i % 2 ? wash(g, '#94643f', box(x - 1, 172 - h, w + 2, 6, 2), { line: 1 }) : pencil(g, `M${x + w} ${180 - h}q9 5 0 13`, 2.2, '#7a5a42'); });
  wash(g, '#8a5a3a', box(cx + 6, 326, 700, 146, 3), { line: 2.2 });
  for (let x = cx + 18; x < X1; x += 96) { wash(g, '#a4714a', box(x, 346, 82, 108, 3), { line: 1.5, edge: 0.4 }); pencil(g, `M${x + 41} 376q-14 -14 -18 0t18 24q14 -10 18 -24t-18 0z`, 1.3, '#6b452a', 0.7); }
  wash(g, '#e2c79c', box(cx - 8, 310, 720, 20, 5), { line: 2.2 }); wash(g, '#6b452a', box(cx + 4, 466, 700, 10), { line: 1.2 });
  // coffee machine
  wash(g, '#b5545f', box(cx + 24, 232, 92, 24, 6), { line: 1.9 }); wash(g, '#8f9ea0', box(cx + 30, 254, 80, 32, 2), { line: 1.6 }); wash(g, '#b5545f', box(cx + 24, 292, 92, 18, 4), { line: 1.8 });
  for (const x of [cx + 50, cx + 88]) { wash(g, '#3c3433', box(x - 9, 264, 18, 7, 2), { line: 1.1 }); wash(g, '#f3e4c8', path(`M${x - 8} 280h16l-3 12h-10z`), { line: 1.1 }); wash(g, '#e0b45c', oval(x, 243, 5), { line: 1.1 }); }
  wash(g, '#ecd6ac', box(cx + 30, 222, 24, 11, 3), { line: 1 }); wash(g, '#7ba39c', box(cx + 60, 220, 22, 13, 3), { line: 1 });
  // cake under glass
  wash(g, '#dfe6e2', path(`M${cx + 140} 306h84l-8 -7h-68z`), { line: 1.4 }); wash(g, '#d99a6a', box(cx + 152, 276, 60, 24, 3), { line: 1.5 }); wash(g, '#f6dcd4', path(`M${cx + 150} 280q0-12 32-12t32 12q-3 8-8 1-6 9-12 1-6 8-12 0-6 9-14 0-6 8-12 0-4 6-6-2z`), { line: 1.3 });
  for (const x of [162, 182, 202]) wash(g, '#c04d55', oval(cx + x, 268, 4.6), { line: 1 }); pencil(g, `M${cx + 145} 299V270Q${cx + 146} 246 ${cx + 182} 246Q${cx + 218} 246 ${cx + 219} 270V299`, 1.8, '#7f9fa4'); pencil(g, `M${cx + 153} 284V268Q${cx + 156} 256 ${cx + 166} 253`, 2.4, '#ffffff', 0.7); wash(g, '#e0b45c', oval(cx + 182, 243, 4.5), { line: 1.1 });
  // jar of fish biscuits, further right
  wash(g, '#dbe8e2', box(cx + 252, 262, 48, 48, 8), { line: 1.6 }); for (const [x, y] of [[262, 300], [280, 302], [270, 290], [288, 288], [262, 278]]) wash(g, '#d2893f', oval(cx + x, y, 7, 4, 0.3), { line: 0.9 }); wash(g, '#94643f', box(cx + 250, 254, 52, 11, 3), { line: 1.5 });

  trailing(g, 885, 82, [7, 10, 6, 9]); trailing(g, -20 - 260, 70, [8, 11, 7, 10]);
  // skirting shadow where the wall meets the floor
  const s = g.createLinearGradient(0, WALL, 0, WALL + 60); s.addColorStop(0, '#4a2c1c55'); s.addColorStop(1, '#4a2c1c00'); g.fillStyle = s; g.fillRect(X0, WALL, X1 - X0, 60);
}

export function paintSky(g, night) {
  setSeed(99);
  const { width: w, height: h } = PANE;
  const sky = g.createLinearGradient(0, 0, 0, h);
  (night ? ['#1d2547', '#36406f', '#6a6494'] : ['#8fc3dc', '#bfe0e2', '#f8ecc8']).forEach((c, i) => sky.addColorStop(i / 2, c));
  wash(g, sky, box(0, 0, w, h), { line: 0, edge: 0 });
  if (night) { wash(g, '#fbf0c4', oval(236, 40, 19), { line: 0.8 }); wash(g, '#e6d9a6', oval(230, 36, 4), { line: 0 }); wash(g, '#e6d9a6', oval(242, 47, 3), { line: 0 }); }
  else { wash(g, '#fbd978', oval(236, 42, 20), { line: 0.9 }); for (let i = 0; i < 12; i++) { const a = i * 0.524; pencil(g, `M${236 + Math.cos(a) * 26} ${42 + Math.sin(a) * 26}L${236 + Math.cos(a) * 33} ${42 + Math.sin(a) * 33}`, 1.6, '#e0a040', 0.8); } }
  wash(g, night ? '#2f3a5e' : '#a9c89a', path(`M0 128Q60 96 130 124T${w} 112V${h}H0Z`), { line: 1 });
  [[4, 60, 44, 0], [52, 92, 38, 1], [96, 70, 50, 0], [152, 104, 36, 1], [192, 66, 48, 0], [246, 86, 52, 1]].forEach(([x, t, b, roof], i) => {
    const y = h - t; wash(g, night ? ['#4a4a70', '#575078', '#434a6c'][i % 3] : ['#e2b48c', '#d9998a', '#e9d0a4'][i % 3], box(x, y, b, t), { line: 1.2 });
    wash(g, night ? '#3a3558' : '#b5655a', path(roof ? `M${x - 4} ${y}L${x + b / 2} ${y - 24}L${x + b + 4} ${y}Z` : `M${x - 3} ${y - 7}H${x + b + 3}V${y + 1}H${x - 3}Z`), { line: 1.2 });
    for (let wy = y + 10; wy < h - 14; wy += 19) for (let wx = x + 7; wx < x + b - 9; wx += 14) wash(g, night ? (rnd() < 0.6 ? '#ffd67c' : '#5d5c86') : '#8fb0bc', box(wx, wy, 8, 11, 1), { line: 0.7 });
  });
  wash(g, night ? '#2b3d4c' : '#7fa86a', path(`M0 ${h - 8}Q20 ${h - 30} 44 ${h - 12}Q70 ${h - 30} 96 ${h - 10}Q130 ${h - 26} 160 ${h - 10}Q200 ${h - 28} 230 ${h - 9}Q270 ${h - 28} ${w} ${h - 12}V${h}H0Z`), { line: 1.1 });
}

export function paintPendant(g) { // 100 x 90, hangs from its top middle
  setSeed(31);
  pencil(g, 'M50 0V22', 2.6); wash(g, '#e0b45c', box(43, 18, 14, 11, 3), { line: 1.4 });
  wash(g, '#fff3cd', oval(50, 70, 13, 11), { line: 1.3 });
  wash(g, '#5f8c86', path('M43 28H57Q86 36 94 68Q50 78 6 68Q14 36 43 28Z'), { line: 2.1 }); pencil(g, 'M18 60Q22 42 40 35', 3, '#cfe6de', 0.8); pencil(g, 'M7 68Q50 78 93 68', 2.6, '#e0b45c');
}
