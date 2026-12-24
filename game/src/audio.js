// audio.js — every sound in Lanternfall Isle is synthesized with WebAudio:
// sword whooshes, bow twangs, shrine chimes, gull cries, rain hiss and a
// soft harp-ish ambient loop. No audio files, no network.

let ctx = null;
let master = null;
let rainGain = null;
let muted = false;
let ambientTimer = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  // Rain: looped filtered noise, gain driven by weather.
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass'; filt.frequency.value = 900;
  rainGain = ctx.createGain(); rainGain.gain.value = 0;
  src.connect(filt).connect(rainGain).connect(master);
  src.start();
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}
export function isMuted() { return muted; }
export function setRain(amount) {
  if (rainGain) rainGain.gain.setTargetAtTime(amount * 0.12, ctx.currentTime, 0.4);
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur, vol, freqFrom, freqTo, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, (ctx.sampleRate * dur) | 0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
  f.frequency.setValueAtTime(freqFrom, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(40, freqTo), t + dur);
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

export const sfx = {
  swing() { noise(0.16, 0.16, 2400, 500); },
  bow() { tone(320, 0.14, 'triangle', 0.16, 90); noise(0.08, 0.06, 3000, 1200); },
  hit() { noise(0.1, 0.2, 900, 300); tone(160, 0.1, 'square', 0.07, 80); },
  hurt() { tone(220, 0.18, 'sawtooth', 0.12, 110); },
  chop() { noise(0.09, 0.22, 700, 220); },
  mine() { tone(1400, 0.08, 'square', 0.06, 900); noise(0.06, 0.1, 2600, 1800); },
  pickup() { tone(880, 0.12, 'sine', 0.14); tone(1318, 0.16, 'sine', 0.12, null, 0.07); },
  ember() { tone(1568, 0.2, 'sine', 0.1); tone(2093, 0.26, 'sine', 0.08, null, 0.08); },
  eat() { tone(520, 0.1, 'triangle', 0.14, 380); tone(620, 0.12, 'triangle', 0.12, 460, 0.1); },
  craft() { tone(660, 0.1, 'triangle', 0.14); tone(880, 0.1, 'triangle', 0.14, null, 0.09); tone(1100, 0.18, 'triangle', 0.14, null, 0.18); },
  shrine() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 1.1, 'sine', 0.16, null, i * 0.13));
    tone(262, 1.6, 'triangle', 0.12);
  },
  quest() { [784, 988, 1175].forEach((f, i) => tone(f, 0.35, 'triangle', 0.14, null, i * 0.11)); },
  splash() { noise(0.3, 0.14, 1200, 400); },
  sail() { noise(0.5, 0.07, 600, 1400); },
  death() { tone(392, 0.5, 'triangle', 0.16, 196); tone(262, 0.8, 'triangle', 0.14, 131, 0.35); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.6, 'triangle', 0.15, null, i * 0.16)); },
  talk() { tone(740, 0.07, 'sine', 0.07, 880); },
  spit() { noise(0.14, 0.1, 1600, 700); },
  brute() { tone(90, 0.3, 'sawtooth', 0.14, 55); },
};

// Gentle pentatonic plucks, a few notes at a time; call every frame with dt.
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
export function ambient(dt, night) {
  if (!ctx || muted) return;
  ambientTimer -= dt;
  if (ambientTimer > 0) return;
  ambientTimer = 1.6 + Math.random() * 2.6;
  const base = SCALE[(Math.random() * SCALE.length) | 0];
  tone(base, 1.4, 'triangle', night ? 0.035 : 0.05);
  if (Math.random() < 0.45) tone(base * 1.5, 1.2, 'sine', 0.03, null, 0.28);
  if (!night && Math.random() < 0.16) { // distant gull
    tone(1500, 0.22, 'sine', 0.025, 1100);
    tone(1400, 0.2, 'sine', 0.02, 1000, 0.26);
  }
}
