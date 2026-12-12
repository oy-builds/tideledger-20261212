// audio.js — every sound is synthesized with WebAudio: card snaps, bell
// tolls, splashes and the victory sting. No audio files, works offline.

let ctx = null;
let muted = false;
let ambientNodes = null;

export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted;
  if (muted) stopAmbient();
  return muted;
}

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

// One shaped oscillator blip — the atom every effect is built from.
function tone({ freq = 440, end = null, type = "sine", dur = 0.15, gain = 0.12, delay = 0 }) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// Filtered noise burst — splashes, paper, shattering shell.
function noiseBurst({ dur = 0.18, gain = 0.1, cutoff = 1200, delay = 0 }) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = cutoff;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

// Named effects the engine queues by string (state.events); main.js plays
// them after each action so sound always follows the visible result.
export const sfx = {
  drawCard() { noiseBurst({ dur: 0.09, gain: 0.05, cutoff: 2600 }); },
  playCard() { tone({ freq: 620, end: 940, type: "triangle", dur: 0.1, gain: 0.09 }); noiseBurst({ dur: 0.07, gain: 0.04, cutoff: 3200 }); },
  hitEnemy() { tone({ freq: 180, end: 60, type: "square", dur: 0.16, gain: 0.11 }); noiseBurst({ dur: 0.14, gain: 0.1, cutoff: 900 }); },
  heavyHit() { tone({ freq: 120, end: 40, type: "sawtooth", dur: 0.3, gain: 0.14 }); noiseBurst({ dur: 0.28, gain: 0.13, cutoff: 600 }); },
  blockGain() { tone({ freq: 340, end: 520, type: "triangle", dur: 0.14, gain: 0.09 }); },
  blockShatter() { noiseBurst({ dur: 0.22, gain: 0.12, cutoff: 4200 }); tone({ freq: 1400, end: 700, type: "triangle", dur: 0.12, gain: 0.05 }); },
  poisonTick() { tone({ freq: 500, end: 240, type: "sine", dur: 0.18, gain: 0.07 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone({ freq: f, type: "sine", dur: 0.22, gain: 0.07, delay: i * 0.09 })); },
  coin() { tone({ freq: 1320, type: "square", dur: 0.07, gain: 0.05 }); tone({ freq: 1760, type: "square", dur: 0.12, gain: 0.05, delay: 0.07 }); },
  bell() { tone({ freq: 392, type: "sine", dur: 0.9, gain: 0.12 }); tone({ freq: 587, type: "sine", dur: 0.7, gain: 0.06 }); tone({ freq: 1175, type: "sine", dur: 0.4, gain: 0.03 }); },
  selectCard() { tone({ freq: 880, end: 1175, type: "triangle", dur: 0.08, gain: 0.06 }); },
  selectNode() { tone({ freq: 440, end: 660, type: "triangle", dur: 0.12, gain: 0.08 }); },
  hurt() { tone({ freq: 240, end: 110, type: "sawtooth", dur: 0.2, gain: 0.1 }); },
  victory() { [392, 523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: "triangle", dur: 0.4, gain: 0.1, delay: i * 0.13 })); sfx.bell(); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, type: "triangle", dur: 0.5, gain: 0.1, delay: i * 0.2 })); },
};

// A slow filtered-noise wash so the coast always sounds wet.
export function startAmbient() {
  if (muted || ambientNodes) return;
  const ac = ensureContext();
  if (!ac) return;
  const buffer = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = last * 0.98 + (Math.random() * 2 - 1) * 0.02; // brown-ish wash
    data[i] = last * 3;
  }
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;
  const amp = ac.createGain();
  amp.gain.value = 0.035;
  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain).connect(amp.gain);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start();
  lfo.start();
  ambientNodes = { src, lfo };
}

export function stopAmbient() {
  if (!ambientNodes) return;
  try { ambientNodes.src.stop(); ambientNodes.lfo.stop(); } catch { /* already silent */ }
  ambientNodes = null;
}
