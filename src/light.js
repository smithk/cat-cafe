// Light and shadow. The scene is painted in full daylight colours, then multiplied by a
// small, soft picture of how much light reaches each place.

const mix = (a, b, k) => a + (b - a) * k;
const DAY = [255, 251, 242];
const DAY_LIGHTS_OFF = [240, 236, 232];
const NIGHT = [66, 74, 124];
const NIGHT_LIGHTS_ON = [134, 118, 130];
export const PENDANTS = [{ x: 385, y: 34 }, { x: 838, y: 34 }];
const WINDOW = { x: 635, y: 150 };

export class Light {
  constructor() {
    this.map = document.createElement('canvas');
    this.g = this.map.getContext('2d');
    this.night = null; // 0 day, 1 night. Moves slowly, so dusk and dawn can be seen.
    this.lamps = null;
    this.glow = new Map();
  }

  resize(width, height) {
    this.map.width = Math.max(1, Math.ceil(width / 5));
    this.map.height = Math.max(1, Math.ceil(height / 5));
  }

  update(cafe, dt, t) {
    const { night, lights } = cafe.state.room;
    const towards = (now, goal, speed) => (now === null ? goal : now + Math.max(-dt * speed, Math.min(dt * speed, goal - now)));
    this.night = towards(this.night, night ? 1 : 0, 0.5);
    this.lamps = towards(this.lamps, lights ? 1 : 0, 5);
    this.sources = [];
    const add = (x, y, floorY, reach, color, power) => this.sources.push({ x, y, floorY, reach, color, power });
    if (this.lamps > 0) for (const p of PENDANTS) add(p.x, p.y + 75, 690, 680, [255, 208, 142], this.lamps * 0.72);
    for (const o of cafe.state.objects) {
      const def = cafe.def(o);
      const goal = o.glowing ? 1 : 0;
      const on = towards(this.glow.get(o.id) ?? goal, goal, 6);
      this.glow.set(o.id, on);
      const y = o.y - o.z;
      if (on > 0) add(o.x, y - def.height * 0.72, y, 430, [255, 200, 120], on * 0.95);
      else if (def.properties.includes('warm') && !def.actions.includes('glow')) { // embers and flames flicker
        const flicker = 0.62 + Math.sin(t * 9 + o.id) * 0.05 + Math.sin(t * 23) * 0.04;
        add(o.x, y - def.height * 0.4, y + 12, 300, [255, 138, 62], flicker);
      }
    }
    for (const id of this.glow.keys()) if (!cafe.object(id)) this.glow.delete(id);
  }

  // How dark it is at a spot, from 0 to 1. Used for shining eyes.
  darkness(x, y) {
    let light = 0;
    for (const s of this.sources) light += s.power * Math.max(0, 1 - Math.hypot(s.x - x, (s.y - y) * 0.8) / s.reach);
    return Math.max(0, this.night * (1 - light * 1.8));
  }

  // Shadows fall away from the strongest light nearby.
  shadow(x, y) {
    let sx = ((x - WINDOW.x) / 900) * (1 - this.night) * 0.7, sy = 0.25 * (1 - this.night), total = 0.7 * (1 - this.night) + 0.12;
    for (const s of this.sources) {
      const dx = x - s.x, dy = y - s.floorY, d = Math.hypot(dx, dy * 2) + 40;
      const w = s.power * Math.max(0, 1 - d / (s.reach * 1.3)) * mix(0.35, 1.3, this.night);
      sx += (dx / d) * w; sy += (dy / d) * w * 0.6; total += w;
    }
    return { x: Math.max(-1, Math.min(1, sx)), y: Math.max(-0.5, Math.min(0.8, sy)), strength: Math.min(1, total) };
  }

  apply(screen, canvas, view) {
    const { g, map } = this;
    const k = map.width / canvas.width;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    const day = DAY.map((v, i) => mix(DAY_LIGHTS_OFF[i], v, this.lamps));
    g.fillStyle = `rgb(${day.map((v, i) => Math.round(mix(v, mix(NIGHT[i], NIGHT_LIGHTS_ON[i], this.lamps), this.night))).join(',')})`;
    g.fillRect(0, 0, map.width, map.height);
    g.setTransform(view.s * k, 0, 0, view.s * k, view.x * k, view.y * k);
    g.globalCompositeOperation = 'lighter';
    const pool = (x, y, rx, ry, color, power) => {
      if (power <= 0.01) return;
      g.save(); g.translate(x, y); g.scale(rx, ry);
      const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      const c = color.join(',');
      r.addColorStop(0, `rgba(${c},${power})`); r.addColorStop(0.35, `rgba(${c},${power * 0.55})`); r.addColorStop(0.7, `rgba(${c},${power * 0.15})`); r.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore();
    };
    for (const s of this.sources) {
      const power = s.power * this.night;
      pool(s.x, s.y, s.reach, s.reach, s.color, power * 0.85); // the air and wall around it
      pool(s.x, s.floorY + 20, s.reach * 1.15, s.reach * 0.42, s.color, power * 0.8); // the pool on the floor
    }
    pool(WINDOW.x, WINDOW.y, 330, 270, [120, 140, 210], this.night * 0.5);
    this.shaft(g, `rgba(150,172,240,${0.1 * this.night})`);
    g.globalCompositeOperation = 'source-over';

    screen.save();
    screen.setTransform(1, 0, 0, 1, 0, 0);
    screen.imageSmoothingEnabled = true;
    screen.globalCompositeOperation = 'multiply';
    screen.drawImage(map, 0, 0, canvas.width, canvas.height);
    screen.restore();

    // light you can see in the air
    screen.save();
    screen.globalCompositeOperation = 'lighter';
    if (this.night < 1) this.shaft(screen, `rgba(255,226,150,${0.05 * (1 - this.night)})`);
    for (const s of this.sources) {
      const a = s.power * mix(0.1, 0.34, this.night), r = s.reach * 0.42;
      const halo = screen.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
      halo.addColorStop(0, `rgba(${s.color.join(',')},${a})`); halo.addColorStop(0.4, `rgba(${s.color.join(',')},${a * 0.3})`); halo.addColorStop(1, `rgba(${s.color.join(',')},0)`);
      screen.fillStyle = halo; screen.fillRect(s.x - r, s.y - r, r * 2, r * 2);
    }
    screen.restore();
  }

  shaft(g, color) { // sun or moon through the window, falling on the floor
    const fade = g.createLinearGradient(0, 200, 0, 900);
    fade.addColorStop(0, color); fade.addColorStop(0.6, color); fade.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = fade;
    for (const [a, b] of [[486, 628], [642, 784]]) for (const s of [-14, 0, 14, 28]) { // layers make a soft edge
      g.beginPath(); g.moveTo(a + s * 0.4, 262); g.lineTo(b - s * 0.4, 262); g.lineTo(b - 170 - s, 880); g.lineTo(a - 250 + s, 880); g.closePath(); g.fill();
    }
  }
}
