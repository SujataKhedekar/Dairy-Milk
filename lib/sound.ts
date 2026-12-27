/**
 * Every sound here is synthesised in the browser from oscillators and noise —
 * nothing is sampled, licensed or downloaded. Sound is off until the visitor
 * turns it on, and the whole page works in silence.
 */
let ctx: AudioContext | null = null;

function audio() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function noiseBuffer(c: AudioContext, seconds: number) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  return buf;
}

function env(c: AudioContext, gain: GainNode, peak: number, attack: number, decay: number) {
  const t = c.currentTime;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

export type SoundName = "snap" | "rustle" | "splash" | "click" | "close" | "pour";

export function play(name: SoundName, on: boolean) {
  if (!on) return;
  const c = audio();
  if (!c) return;
  const out = c.createGain();
  out.connect(c.destination);

  if (name === "snap") {
    // A short bright crack plus a woody body — chocolate breaking.
    const n = c.createBufferSource();
    n.buffer = noiseBuffer(c, 0.09);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2600;
    bp.Q.value = 1.1;
    const g = c.createGain();
    env(c, g, 0.5, 0.002, 0.07);
    n.connect(bp).connect(g).connect(out);
    n.start();
    const o = c.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(420, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(120, c.currentTime + 0.08);
    const g2 = c.createGain();
    env(c, g2, 0.22, 0.003, 0.08);
    o.connect(g2).connect(out);
    o.start();
    o.stop(c.currentTime + 0.14);
  } else if (name === "rustle") {
    const n = c.createBufferSource();
    n.buffer = noiseBuffer(c, 0.5);
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 2200;
    const g = c.createGain();
    env(c, g, 0.12, 0.08, 0.42);
    n.connect(hp).connect(g).connect(out);
    n.start();
  } else if (name === "splash" || name === "pour") {
    const n = c.createBufferSource();
    n.buffer = noiseBuffer(c, name === "pour" ? 1.1 : 0.42);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(900, c.currentTime);
    lp.frequency.exponentialRampToValueAtTime(260, c.currentTime + 0.5);
    const g = c.createGain();
    env(c, g, name === "pour" ? 0.1 : 0.22, 0.03, name === "pour" ? 1.0 : 0.38);
    n.connect(lp).connect(g).connect(out);
    n.start();
  } else if (name === "click") {
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(880, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(1500, c.currentTime + 0.05);
    const g = c.createGain();
    env(c, g, 0.12, 0.004, 0.06);
    o.connect(g).connect(out);
    o.start();
    o.stop(c.currentTime + 0.1);
  } else if (name === "close") {
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(220, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(70, c.currentTime + 0.25);
    const g = c.createGain();
    env(c, g, 0.3, 0.01, 0.3);
    o.connect(g).connect(out);
    o.start();
    o.stop(c.currentTime + 0.4);
    const n = c.createBufferSource();
    n.buffer = noiseBuffer(c, 0.2);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1400;
    const g2 = c.createGain();
    env(c, g2, 0.16, 0.005, 0.18);
    n.connect(lp).connect(g2).connect(out);
    n.start();
  }
}
