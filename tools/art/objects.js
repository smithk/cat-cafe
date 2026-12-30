import { wash, pencil, hatch, box, oval, rnd, setSeed, path } from './paint.js';

const flower = (g, x, y, r, petal, middle = '#f0c45a') => {
  for (let i = 0; i < 5; i++) wash(g, petal, oval(x + Math.cos(i * 1.257) * r, y + Math.sin(i * 1.257) * r, r * 0.75), { line: 0.8 });
  wash(g, middle, oval(x, y, r * 0.55), { line: 0.8 });
};
const book = (g, x, base, w, h, color, tilt = 0) => {
  g.save(); g.translate(x, base); g.rotate(tilt);
  wash(g, color, box(0, -h, w, h, 1.5), { line: 1.3 });
  pencil(g, `M2 ${-h + 8}H${w - 2}M2 ${-h + 12}H${w - 2}M2 -9H${w - 2}`, 1, '#f6e4b8', 0.9);
  if (w > 14) wash(g, '#f3dfb0', box(w / 2 - 3, -h * 0.62, 6, h * 0.22, 1), { line: 0.6 });
  g.restore();
};

// Each one is [width, height, paint]. The size must match data/objects.json.
export const OBJECTS = {
  cushion: [200, 80, (g) => {
    const body = path('M16 32Q8 18 24 15Q100 3 176 15Q192 18 184 32Q193 50 185 64Q180 75 166 73Q100 80 34 73Q20 75 15 64Q7 50 16 32Z');
    wash(g, '#c4606c', body, { line: 2.2, shade: 0.35 });
    const top = path('M24 25Q100 12 176 25Q184 35 172 42Q100 54 28 42Q16 35 24 25Z');
    wash(g, '#e2949a', top, { line: 1.2 });
    g.save(); g.clip(top);
    for (const [x, y] of [[44, 31], [72, 26], [128, 27], [156, 32], [58, 42], [86, 41], [116, 42], [143, 42]]) flower(g, x, y, 3, '#fbe9d0');
    g.restore();
    wash(g, '#a84a58', oval(100, 32, 5, 4), { line: 1.2 });
    pencil(g, 'M94 33Q80 36 70 34M106 33Q120 36 130 34M100 37Q99 44 101 49', 1.3, '#8c3a48');
    pencil(g, 'M22 52Q100 66 178 52', 1.2, '#f6d6c0', 0.8);
    for (let x = 26; x < 178; x += 8) pencil(g, `M${x} ${60 + Math.sin((x / 200) * 3.1) * 5}l4 1`, 1, '#fbe3cf', 0.8);
    for (const x of [14, 186]) { wash(g, '#ecc270', oval(x, 66, 5), { line: 1.2 }); pencil(g, `M${x - 4} 70l-2 7M${x} 71v7M${x + 4} 70l2 7`, 1.7, '#c9963f'); }
  }],

  heater: [150, 140, (g) => {
    wash(g, '#4a4149', path('M24 126L18 138H32L36 126ZM114 126L118 138H132L126 126Z'), { line: 1.6 });
    // kettle
    pencil(g, 'M54 20Q75 -8 96 20', 3.2, '#6d5546');
    wash(g, '#7ea6a0', path('M50 42Q48 18 75 17Q102 18 100 42Z'), { line: 1.8 });
    wash(g, '#7ea6a0', path('M98 34L116 20L119 25L101 42Z'), { line: 1.4 });
    wash(g, '#5f8780', oval(75, 17, 9, 3), { line: 1.2 }); wash(g, '#e0b45c', oval(75, 12, 3.5), { line: 1 });
    pencil(g, 'M57 35Q58 25 66 23', 2.4, '#e3f1ea', 0.9);
    // stove
    wash(g, '#5d525b', box(12, 42, 126, 12, 4), { line: 2 });
    wash(g, '#6e6069', path('M18 54H132L136 126H14Z'), { line: 2.2, shade: 0.4 });
    wash(g, '#33272b', box(34, 62, 82, 46, 14), { line: 2.4 });
    g.save(); g.clip(box(36, 64, 78, 42, 12));
    const fire = g.createRadialGradient(75, 104, 4, 75, 98, 46);
    fire.addColorStop(0, '#fff0a8'); fire.addColorStop(0.35, '#ffb14e'); fire.addColorStop(0.7, '#e8622f'); fire.addColorStop(1, '#5a2420');
    g.fillStyle = fire; g.fillRect(30, 60, 92, 52);
    wash(g, '#ffd873', path('M52 108Q46 92 58 80Q58 92 66 88Q64 76 76 68Q76 82 86 84Q88 92 92 86Q104 98 96 108Z'), { line: 0, edge: 0 });
    wash(g, '#7a4a30', path('M44 106L104 98L106 104L46 110Z'), { line: 1.2 }); wash(g, '#8a5636', path('M48 99L102 105L100 110L46 105Z'), { line: 1.2 });
    g.restore();
    pencil(g, 'M52 63V107M67 62V108M83 62V108M98 63V107', 2.6, '#2b2126');
    pencil(g, box(34, 62, 82, 46, 14), 2.4);
    for (const x of [28, 122]) wash(g, '#e0b45c', oval(x, 84, 4), { line: 1.1 });
    pencil(g, 'M30 116H120M22 60h12M116 60h12', 1.4, '#a3939b');
    for (const x of [44, 60, 75, 90, 106]) wash(g, '#e0b45c', oval(x, 117, 2.2), { line: 0.7 });
  }],

  shelf: [250, 320, (g) => {
    wash(g, '#8d5d3b', box(16, 16, 218, 300, 4), { line: 2.4 });
    wash(g, '#5e3e2a', box(30, 26, 190, 280, 2), { line: 1.6 });
    for (let x = 52; x < 220; x += 28) pencil(g, `M${x} 28Q${x + 3} 160 ${x} 304`, 1, '#3f281b', 0.6);
    // top shelf: books, a sleeping china cat, a trailing plant
    [[36, 15, 62, '#5f8c86'], [52, 19, 74, '#d59a4c'], [72, 13, 58, '#a94f5b'], [86, 17, 68, '#e4d4ab'], [104, 12, 63, '#6c7ca6']].forEach(([x, w, h, c]) => book(g, x, 110, w, h, c));
    book(g, 119, 110, 14, 64, '#86a06a', 0.2);
    wash(g, '#dfe7df', path('M170 110L166 86H202L198 110Z'), { line: 1.4 }); pencil(g, 'M168 94h32', 2, '#6c93a8');
    pencil(g, 'M184 86Q160 60 156 78Q150 96 158 118M184 86Q206 62 212 84Q216 104 208 126M184 86Q184 62 176 52M184 86Q194 66 198 54', 1.6, '#55773f');
    for (const [x, y, a] of [[157, 78, 1], [152, 92, 0.4], [157, 108, -0.4], [160, 120, 0.3], [211, 84, 2], [214, 100, -0.6], [208, 118, 0.6], [207, 130, -0.4], [176, 52, 0.9], [170, 64, -0.5], [199, 54, -0.9], [203, 68, 0.6], [184, 66, 1.5]]) wash(g, rnd() < 0.5 ? '#7fa65c' : '#94b86e', oval(x, y, 7.5, 4.6, a), { line: 1 });
    // middle: yarn basket, jars, teapot
    wash(g, '#d2806f', oval(56, 180, 14), { line: 1.4 }); wash(g, '#6f9f98', oval(80, 178, 15), { line: 1.4 }); wash(g, '#e3b65f', oval(68, 168, 12), { line: 1.4 });
    pencil(g, 'M46 174Q58 172 66 186M48 184Q58 178 62 170M70 170Q82 176 90 188M68 180Q80 174 92 176M60 162Q70 164 78 174M60 172Q68 164 76 162', 1.1, '#fff3da', 0.8);
    wash(g, '#c79a63', path('M38 182H98L92 210H44Z'), { line: 1.6 });
    for (let y = 187; y < 208; y += 6) for (let x = 42; x < 94; x += 9) pencil(g, `M${x + (y % 4)} ${y}q3 -3 6 0`, 1.1, '#7d5630');
    for (const [x, c] of [[112, '#b5743f'], [136, '#e6c887']]) { wash(g, '#dbe8e2', box(x, 176, 20, 34, 4), { line: 1.3 }); wash(g, c, box(x + 2, 186, 16, 22, 3), { line: 0.6 }); wash(g, '#a94f5b', box(x - 1, 170, 22, 8, 2), { line: 1.2 }); wash(g, '#f6ecd3', box(x + 4, 191, 12, 9, 1), { line: 0.6 }); }
    wash(g, '#e9dcc4', path('M166 192Q166 172 187 172Q208 172 208 192Q206 210 187 210Q168 210 166 192Z'), { line: 1.5 });
    pencil(g, 'M207 184Q220 184 216 196Q212 204 205 202', 3, '#cbb893'); wash(g, '#e9dcc4', path('M168 190L156 178L152 182L166 202Z'), { line: 1.3 }); wash(g, '#a94f5b', oval(187, 169, 5, 3.5), { line: 1 });
    flower(g, 187, 192, 5, '#d98c94');
    // boards, drawer and top
    for (const y of [110, 210]) wash(g, '#b17c4f', box(24, y, 202, 13, 2), { line: 1.8 });
    wash(g, '#a06c43', box(36, 232, 178, 66, 4), { line: 1.8, shade: 0.2 }); pencil(g, box(44, 240, 162, 50, 3), 1.2, '#6b452a');
    pencil(g, 'M52 256Q90 250 130 257T200 253M52 276Q100 270 150 278T200 274', 0.9, '#6b452a', 0.6);
    for (const x of [84, 166]) wash(g, '#e0b45c', oval(x, 265, 5.5), { line: 1.3 });
    wash(g, '#8d5d3b', path('M18 308H42L36 319H20ZM208 308H232L230 319H214Z'), { line: 1.6 });
    wash(g, '#bd875a', box(5, 5, 240, 17, 5), { line: 2.2 }); pencil(g, 'M14 12Q80 9 130 13T236 12', 0.9, '#7d5630', 0.7);
    pencil(g, 'M212 306Q214 280 211 262M216 300Q218 284 215 270', 1, '#f0d2a8', 0.6);
  }],

  box: [190, 120, (g) => {
    wash(g, '#b98751', path('M20 27L5 10L46 4L62 27ZM170 27L185 10L144 4L128 27Z'), { line: 1.8 });
    pencil(g, 'M14 13L40 9M176 13L150 9', 1, '#8a5c30');
    const face = box(15, 26, 160, 91, 2);
    wash(g, '#d3a468', face, { line: 2.2, shade: 0.4 });
    for (let x = 22; x < 172; x += 7) pencil(g, `M${x} 28V115`, 0.6, '#a9783f', 0.35);
    wash(g, '#e9d2a2', box(84, 26, 24, 90), { line: 1, edge: 0.1 }); pencil(g, 'M84 26l3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4', 1, '#b48a50');
    pencil(g, 'M128 98V74m-8 9l8-10 8 10M152 98V74m-8 9l8-10 8 10M118 104h44', 2.4, '#8b4f34');
    pencil(g, 'M32 66Q46 52 62 66Q46 80 32 66ZM62 66l10-8v16zM40 64h.5', 2.2, '#8b4f34'); pencil(g, 'M34 90h34M34 97h24', 1.8, '#8b4f34', 0.6);
    pencil(g, 'M20 44l10 14M25 42l10 14M30 41l9 13', 1.2, '#8a5c30', 0.8);
    wash(g, '#c08d55', path('M150 117L175 100V117Z'), { line: 1 });
  }],

  bun: [96, 62, (g) => {
    wash(g, '#dfe6e2', oval(48, 52, 44, 8), { line: 1.6 }); wash(g, '#f3f5ee', oval(48, 50, 33, 5), { line: 0.8 }); pencil(g, 'M12 52Q48 63 84 52', 1.4, '#7f9fb4', 0.8);
    wash(g, '#d2893f', path('M10 34Q12 9 42 9Q64 9 71 25L89 11Q94 28 90 49L72 40Q62 53 40 53Q12 53 10 34Z'), { line: 2, shade: 0.3 });
    pencil(g, 'M17 28Q22 14 40 14Q54 14 60 21', 3.5, '#f3c684', 0.8);
    for (const [x, y] of [[38, 22], [48, 21], [57, 26], [36, 32], [46, 31], [55, 35], [38, 42], [48, 41]]) pencil(g, `M${x} ${y}q8 4 0 9`, 1.4, '#8f4f1e');
    pencil(g, 'M31 14Q37 32 30 50', 1.8, '#8f4f1e'); wash(g, '#fff6e0', oval(22, 29, 5), { line: 1.3 }); wash(g, '#3a241a', oval(22, 30, 2.2), { line: 0 });
    pencil(g, 'M11 38Q17 41 21 38M76 24l10-6M77 31l11-1M76 37l10 5', 1.4, '#8f4f1e'); wash(g, '#e59a78', oval(25, 41, 4, 2.4), { line: 0, edge: 0 });
  }],

  teacup: [76, 62, (g) => {
    wash(g, '#9fc3c2', oval(36, 55, 32, 5.5), { line: 1.6 }); pencil(g, 'M56 19Q74 18 71 31Q68 42 52 42', 5.5, '#5c8b8c'); pencil(g, 'M56 19Q74 18 71 31Q68 42 52 42', 2.6, '#a9d2cf', 1);
    wash(g, '#8cbcbb', path('M7 14Q9 54 35 54Q61 54 63 14Z'), { line: 2, shade: 0.3 });
    wash(g, '#e2f0ea', oval(35, 14, 28, 6), { line: 1.6 }); wash(g, '#9c5f33', oval(35, 15, 22, 3.8), { line: 0.9 });
    flower(g, 32, 34, 4.5, '#fbe6d4', '#e0a040'); pencil(g, 'M22 40Q26 42 28 38M42 30Q48 30 49 36', 1.4, '#4f7d5b');
    wash(g, '#7fa65c', oval(20, 41, 4, 2, 0.5), { line: 0.7 }); wash(g, '#7fa65c', oval(50, 38, 4, 2, 1.2), { line: 0.7 }); pencil(g, 'M13 22Q14 32 18 38', 2.4, '#e8f6f1', 0.8);
  }],

  bell: [80, 84, (g) => {
    wash(g, '#87583a', box(5, 70, 70, 12, 4), { line: 1.8 }); pencil(g, 'M10 76Q40 73 70 77', 0.9, '#573520');
    wash(g, '#dda93a', path('M10 64Q12 26 40 24Q68 26 70 64Z'), { line: 2.1, shade: 0.35 }); wash(g, '#c08a28', box(5, 61, 70, 10, 4), { line: 1.6 });
    wash(g, '#a87722', box(35, 10, 10, 15, 2), { line: 1.4 }); wash(g, '#e6b94e', oval(40, 9, 7, 6), { line: 1.6 });
    pencil(g, 'M18 56Q21 36 34 31', 4.5, '#fff3bd', 0.85); pencil(g, 'M30 45q5-6 10 0t10 0M22 54H58', 1.3, '#8a5f18');
    wash(g, '#a94f5b', path('M46 21L62 14L60 24ZM46 21L58 32L50 32Z'), { line: 1.2 });
  }],

  vacuum: [150, 54, (g) => {
    for (const x of [34, 116]) wash(g, '#33363a', oval(x, 45, 8), { line: 1.5 });
    wash(g, '#64757c', path('M5 33Q5 14 75 11Q145 14 145 33Q145 46 134 46H16Q5 46 5 33Z'), { line: 2.2, shade: 0.35 });
    wash(g, '#93a7ab', oval(75, 18, 62, 8), { line: 1.4 }); wash(g, '#5b6a71', oval(75, 17, 18, 4), { line: 1.2 }); wash(g, '#8fce9a', oval(75, 17, 4, 1.8), { line: 0.7 });
    pencil(g, 'M10 38H140', 1.4, '#33363a'); wash(g, '#28292d', path('M92 24Q114 20 136 26Q138 38 126 38H100Q90 36 92 24Z'), { line: 1.6 });
    for (const x of [106, 124]) { wash(g, '#ff7260', oval(x, 30, 4.6), { line: 0.8 }); wash(g, '#ffe0c8', oval(x + 1.4, 28.6, 1.4), { line: 0, edge: 0 }); }
    pencil(g, 'M100 23l9 3M131 23l-9 3', 1.8, '#c9d4d4'); pencil(g, 'M12 46l-5 6M18 46l-3 7M24 46l-1 7M138 46l5 6M132 46l3 7', 1.6, '#c79a63');
    wash(g, '#f3dc84', path('M30 23L56 21L58 36L32 38Z'), { line: 1.1 }); pencil(g, 'M35 28l17-1M35 32l12-1', 1.1, '#6d5546');
  }],

  plant: [160, 220, (g) => {
    const leaf = (d, vein, c) => { wash(g, c, d, { line: 1.7 }); pencil(g, vein, 1.2, '#3f6236', 0.8); };
    leaf('M80 160Q22 138 6 78Q60 86 80 160Z', 'M78 156Q48 112 14 84M56 122l-20-2M44 108l-4-16', '#5c8a4c'); leaf('M80 160Q138 138 154 78Q100 86 80 160Z', 'M82 156Q112 112 146 84M104 122l20-2M116 108l4-16', '#527f48');
    leaf('M80 162Q30 94 46 28Q94 78 80 162Z', 'M80 158Q74 96 50 38M71 108l-18-8M65 86l-10-14', '#80aa5e'); leaf('M80 162Q72 82 118 34Q132 104 80 162Z', 'M82 158Q92 100 114 44M93 108l20-8M100 84l12-14', '#74a056');
    pencil(g, 'M80 60Q84 110 80 158', 4, '#4f7d44');
    for (let i = 0; i < 7; i++) { const a = i * 0.9 - 1.57; wash(g, i % 2 ? '#c493cf' : '#b47fc4', oval(80 + Math.cos(a) * 16, 42 + Math.sin(a) * 16, 13, 8.5, a), { line: 1.4 }); }
    wash(g, '#ecc04f', oval(80, 42, 9), { line: 1.4 }); for (const [x, y] of [[77, 39], [83, 40], [80, 45], [76, 44], [84, 45]]) pencil(g, `M${x} ${y}h.6`, 1.8, '#94601f');
    pencil(g, 'M112 24q6-5 0-10t2-9M124 34q6-5 0-10t2-9M42 22q-6-5 0-10t-2-8', 1.7, '#8fa04e', 0.8);
    wash(g, '#b9633f', path('M38 160H122L112 217H48Z'), { line: 2, shade: 0.35 }); wash(g, '#cf7d54', box(31, 148, 98, 17, 5), { line: 2 });
    wash(g, '#5b3f2e', oval(80, 150, 42, 4), { line: 1 }); pencil(g, 'M43 180l8 8 8-8 8 8 8-8 8 8 8-8 8 8 8-8 8 7', 2.4, '#f2d6b0', 0.9); pencil(g, 'M48 202H112', 1.6, '#f2d6b0', 0.8);
  }],

  lamp: [120, 270, (g) => {
    wash(g, '#a67c30', oval(60, 260, 36, 8), { line: 1.8 }); wash(g, '#c79a42', path('M46 256Q50 244 57 240H63Q70 244 74 256Z'), { line: 1.6 });
    wash(g, '#cda34a', box(56, 88, 8, 154, 2), { line: 1.6 }); wash(g, '#ddb75e', oval(60, 168, 8, 6), { line: 1.4 }); wash(g, '#ddb75e', oval(60, 104, 7, 4), { line: 1.2 });
    const shade = path('M34 6Q60 1 86 6Q96 40 114 82Q60 92 6 82Q24 40 34 6Z');
    wash(g, '#efc98c', shade, { line: 2.1, shade: 0.2 });
    pencil(g, 'M48 5Q44 44 32 86M60 4V88M72 5Q76 44 88 86', 1.1, '#a8743c', 0.7);
    for (const [x, y] of [[40, 44], [66, 36], [52, 66], [82, 60], [24, 72], [98, 74]]) flower(g, x, y, 3, '#d98a72');
    pencil(g, 'M7 82Q60 92 113 82', 3, '#a94f5b'); for (let x = 9; x < 113; x += 6) pencil(g, `M${x} ${84 + Math.sin((x / 120) * 3.14) * 4}l${rnd(-1, 1)} 9`, 1.4, '#c98a4c');
    pencil(g, 'M92 92V120', 1.3); wash(g, '#e0b45c', oval(92, 124, 4.5), { line: 1.2 });
  }],
};
let n = 0;
for (const o of Object.values(OBJECTS)) { const paint = o[2]; const s = ++n * 911; o[2] = (g) => { setSeed(s); paint(g); }; }
