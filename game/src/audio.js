// Tiny WebAudio synth: no audio files, every sound is an oscillator blip made on the spot.
let ctx = null;
function ac() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } } return ctx; }
export function blip(freq, dur, type, vol) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type || 'square'; o.frequency.value = freq;
  g.gain.setValueAtTime(vol || 0.05, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + (dur || 0.08));
  o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + (dur || 0.08));
}
export const sfx = {
  move: () => blip(330, 0.06, 'square', 0.04),
  hit: () => { blip(160, 0.1, 'sawtooth', 0.07); },
  miss: () => blip(520, 0.07, 'sine', 0.05),
  heal: () => { blip(660, 0.09, 'sine', 0.05); setTimeout(() => blip(880, 0.1, 'sine', 0.05), 70); },
  win: () => { [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, 0.14, 'square', 0.05), i * 110)); },
  lose: () => { [392, 330, 262].forEach((f, i) => setTimeout(() => blip(f, 0.16, 'square', 0.05), i * 120)); },
};
