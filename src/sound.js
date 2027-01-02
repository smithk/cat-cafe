// Small made-up sounds, so there are no recordings in the game.

let audio = null;
let muted = false;
try { muted = localStorage.getItem('cat-cafe:muted') === 'yes'; } catch { /* no storage */ }

export const isMuted = () => muted;
export function setMuted(value) {
  muted = value;
  try { localStorage.setItem('cat-cafe:muted', value ? 'yes' : 'no'); } catch { /* no storage */ }
}

// Safari only allows sound after a touch.
export function wakeSound() {
  audio ??= window.AudioContext ? new AudioContext() : null;
  if (audio && audio.state !== 'running') audio.resume().catch(() => {});
}

function tone({ from, to = from, time, volume = 0.1, type = 'sine', delay = 0 }) {
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + time);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.03, time / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + time);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + time);
}

const SOUNDS = {
  ding: () => { tone({ from: 1400, time: 1.1 }); tone({ from: 2790, time: 0.7, volume: 0.04 }); },
  clink: () => { tone({ from: 2300, to: 1900, time: 0.18, type: 'triangle' }); tone({ from: 2900, to: 2500, time: 0.22, type: 'triangle', delay: 0.09, volume: 0.06 }); },
  whirr: () => tone({ from: 90, to: 170, time: 1.2, type: 'sawtooth', volume: 0.03 }),
  mew: () => { const p = 560 + Math.random() * 200; tone({ from: p, to: p * 1.5, time: 0.16, type: 'triangle', volume: 0.07 }); tone({ from: p * 1.5, to: p * 0.9, time: 0.32, type: 'triangle', delay: 0.13, volume: 0.07 }); },
  click: () => tone({ from: 900, to: 500, time: 0.05, type: 'triangle', volume: 0.06 }),
  hum: () => { for (let i = 0; i < 4; i++) tone({ from: 58, to: 48, time: 0.09, type: 'sawtooth', delay: i * 0.11, volume: 0.03 }); },
  purr: () => { for (let i = 0; i < 9; i++) tone({ from: 62, to: 48, time: 0.09, type: 'sawtooth', delay: i * 0.1, volume: 0.05 }); },
};

export function play(name) {
  if (!muted && audio?.state === 'running') SOUNDS[name]?.();
}
