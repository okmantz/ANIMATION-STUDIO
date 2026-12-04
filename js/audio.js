// Procedural music and sound effects with the Web Audio API (no audio files needed).
export const MOODS = [
  { id: 'none', name: 'No music' }, { id: 'adventure', name: 'Adventure' }, { id: 'happy', name: 'Happy' }, { id: 'calm', name: 'Calm' },
  { id: 'epic', name: 'Epic' }, { id: 'mystery', name: 'Mystery' }, { id: 'sad', name: 'Sad' }, { id: 'funky', name: 'Funky' },
];
const MOOD_CFG = {
  adventure: { bpm: 104, minor: false, root: 57, drums: 'light', lead: 'triangle', arp: true },
  happy: { bpm: 122, minor: false, root: 60, drums: 'pop', lead: 'square', arp: true },
  calm: { bpm: 72, minor: false, root: 55, drums: null, lead: 'sine', arp: true, soft: true },
  epic: { bpm: 92, minor: true, root: 50, drums: 'big', lead: 'sawtooth', arp: false },
  mystery: { bpm: 68, minor: true, root: 52, drums: null, lead: 'sine', arp: true, sparse: true },
  sad: { bpm: 64, minor: true, root: 57, drums: null, lead: 'triangle', arp: true, soft: true },
  funky: { bpm: 110, minor: true, root: 45, drums: 'pop', lead: 'square', arp: false, bassy: true },
};
const PROG = { major: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], minor: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]] };
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class AudioEngine {
  constructor() { this.ctx = null; this.mood = 'none'; this.sched = null; this.musicVol = 0.5; this.sfxVol = 0.8; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(ctx.destination); this.comp = comp;
    this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.5; this.music.connect(this.master);
    this.fx = ctx.createGain(); this.fx.gain.value = this.sfxVol; this.fx.connect(this.master);
    const len = ctx.sampleRate * 2; this.noise = ctx.createBuffer(1, len, ctx.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // reverb-ish delay for pads
    this.delay = ctx.createDelay(); this.delay.delayTime.value = 0.28; const fb = ctx.createGain(); fb.gain.value = 0.28; this.delay.connect(fb); fb.connect(this.delay); this.delay.connect(this.music);
    return ctx;
  }
  streamDestination() { const ctx = this.ensure(); if (!ctx) return null; if (!this.dest) { this.dest = ctx.createMediaStreamDestination(); this.comp.connect(this.dest); } return this.dest; }
  setVolumes(m, s) { this.musicVol = m; this.sfxVol = s; if (this.music) { this.music.gain.value = m * 0.5; this.fx.gain.value = s; } }

  // ---------- music ----------
  playMood(mood) {
    if (mood === this.mood && this.sched) return;
    this.stopMusic(0.6);
    this.mood = mood;
    if (!mood || mood === 'none' || !MOOD_CFG[mood]) return;
    const ctx = this.ensure(); if (!ctx) return;
    const cfg = MOOD_CFG[mood]; const step = 60 / cfg.bpm / 4;
    const bus = ctx.createGain(); bus.gain.setValueAtTime(0, ctx.currentTime); bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2); bus.connect(this.music); bus.connect(this.delay);
    this.bus = bus;
    let next = ctx.currentTime + 0.08, n = 0;
    const prog = cfg.minor ? PROG.minor : PROG.major;
    const tick = () => {
      while (next < ctx.currentTime + 0.25) { this.musicStep(cfg, prog, n, next, step, bus); next += step; n++; }
    };
    tick(); this.sched = setInterval(tick, 60);
  }
  stopMusic(fade = 0.4) {
    if (this.sched) clearInterval(this.sched); this.sched = null;
    if (this.bus && this.ctx) { const b = this.bus; const t = this.ctx.currentTime; b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + fade); setTimeout(() => b.disconnect(), fade * 1000 + 200); }
    this.bus = null; this.mood = 'none';
  }
  musicStep(cfg, prog, n, t, step, bus) {
    const bar = Math.floor(n / 16) % 4, s = n % 16; const chord = prog[bar];
    const root = cfg.root;
    if (s === 0) for (const iv of chord) this.tone(mtof(root + iv + 12), t, step * 15, cfg.soft ? 'sine' : 'triangle', cfg.sparse ? 0.035 : 0.05, bus, 0.4, 0.6);
    if (s === 0 || s === 8 || (cfg.bassy && (s === 6 || s === 10 || s === 14))) this.tone(mtof(root + chord[0] - 12), t, step * (cfg.bassy ? 1.5 : 6), cfg.bassy ? 'square' : 'sine', cfg.bassy ? 0.06 : 0.12, bus, 0.01, 0.2);
    if (cfg.arp && (!cfg.sparse || s % 4 === 0) && s % 2 === 0) { const iv = chord[(s / 2) % 3] + (s >= 8 ? 12 : 0); this.tone(mtof(root + iv + 24), t, step * 1.6, cfg.lead, cfg.soft ? 0.028 : 0.035, bus, 0.005, 0.15); }
    if (!cfg.arp && (s === 0 || s === 6 || s === 12)) { const iv = chord[s === 6 ? 1 : s === 12 ? 2 : 0]; this.tone(mtof(root + iv + 12), t, step * 5, cfg.lead, 0.03, bus, 0.05, 0.3, 900); }
    if (cfg.drums) {
      if (s === 0 || s === 8 || (cfg.drums === 'big' && s === 10)) this.kick(t, bus, cfg.drums === 'big' ? 0.5 : 0.35);
      if (s === 4 || s === 12) this.snare(t, bus, cfg.drums === 'big' ? 0.18 : 0.12);
      if (s % 2 === 0 && cfg.drums !== 'big') this.hat(t, bus, 0.04);
    }
  }
  tone(freq, t, dur, type, vol, dest, a = 0.01, r = 0.2, cutoff) {
    const ctx = this.ctx; const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    let node = o;
    if (cutoff || type === 'sawtooth' || type === 'square') { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff || 1800; o.connect(f); node = f; }
    node.connect(g); g.connect(dest);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, t + Math.max(a, dur - r)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + r);
    o.start(t); o.stop(t + dur + r + 0.05);
  }
  noiseHit(t, dest, vol, dur, type = 'highpass', freq = 6000, q = 1) {
    const ctx = this.ctx; const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain();
    s.connect(f); f.connect(g); g.connect(dest);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
    return { f, g, s };
  }
  kick(t, dest, vol) { const ctx = this.ctx; const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.4); }
  snare(t, dest, vol) { this.noiseHit(t, dest, vol, 0.18, 'bandpass', 1800, 0.7); }
  hat(t, dest, vol) { this.noiseHit(t, dest, vol, 0.05, 'highpass', 8000); }

  // ---------- sound effects ----------
  sfx(name) {
    const ctx = this.ensure(); if (!ctx) return; const t = ctx.currentTime + 0.01; const d = this.fx;
    switch (name) {
      case 'hit': this.kick(t, d, 0.7); this.noiseHit(t, d, 0.4, 0.12, 'bandpass', 1200); break;
      case 'thud': this.kick(t, d, 0.9); break;
      case 'boing': { const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(620, t + 0.18); o.frequency.exponentialRampToValueAtTime(260, t + 0.4); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.5); break; }
      case 'roar': {
        const n = this.noiseHit(t, d, 0.7, 1.6, 'lowpass', 500, 4); n.f.frequency.setValueAtTime(300, t); n.f.frequency.linearRampToValueAtTime(900, t + 0.5); n.f.frequency.linearRampToValueAtTime(250, t + 1.6);
        const o = ctx.createOscillator(); const g = ctx.createGain(); const lfo = ctx.createOscillator(); const lg = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 70; lfo.frequency.value = 18; lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600; o.connect(f); f.connect(g); g.connect(d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); o.start(t); lfo.start(t); o.stop(t + 1.7); lfo.stop(t + 1.7); break; }
      case 'sword': { const n = this.noiseHit(t, d, 0.25, 0.5, 'highpass', 5000); for (const f of [2400, 3600, 5100]) this.tone(f, t + 0.05, 0.35, 'sine', 0.04, d, 0.005, 0.3); break; }
      case 'swish': case 'whoosh': { const n = this.noiseHit(t, d, 0.35, 0.4, 'bandpass', 600, 2); n.f.frequency.setValueAtTime(400, t); n.f.frequency.exponentialRampToValueAtTime(3000, t + 0.3); break; }
      case 'magic': [0, 4, 7, 12, 16, 19, 24].forEach((iv, i) => this.tone(mtof(76 + iv), t + i * 0.06, 0.3, 'sine', 0.06, d, 0.005, 0.35)); break;
      case 'boom': { this.kick(t, d, 1); const n = this.noiseHit(t, d, 0.9, 1.4, 'lowpass', 900, 0.5); n.f.frequency.exponentialRampToValueAtTime(120, t + 1.4); break; }
      case 'thunder': { const n = this.noiseHit(t, d, 0.7, 2.2, 'lowpass', 400, 0.3); n.g.gain.setValueAtTime(0.2, t); n.g.gain.linearRampToValueAtTime(0.8, t + 0.1); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2); break; }
      case 'clap': for (let i = 0; i < 3; i++) this.noiseHit(t + i * 0.01, d, 0.3, 0.08, 'bandpass', 1500, 0.8); break;
      case 'cheer': { const n = this.noiseHit(t, d, 0.25, 1.2, 'bandpass', 1200, 0.6); this.tone(mtof(72), t, 0.2, 'square', 0.03, d); this.tone(mtof(79), t + 0.15, 0.3, 'square', 0.03, d); break; }
      case 'pop': this.tone(880, t, 0.06, 'sine', 0.15, d, 0.002, 0.08); this.tone(1320, t + 0.04, 0.05, 'sine', 0.1, d, 0.002, 0.06); break;
      case 'fire': { const n = this.noiseHit(t, d, 0.3, 1.5, 'bandpass', 900, 0.5); break; }
      case 'click': this.tone(1200, t, 0.02, 'sine', 0.05, d, 0.001, 0.03); break;
    }
  }
}

// ---------- voices (browser speech synthesis, preview only) ----------
export const Voice = {
  ok: typeof window !== 'undefined' && 'speechSynthesis' in window,
  speak(text, v = {}) {
    if (!this.ok || !text) return;
    const u = new SpeechSynthesisUtterance(text);
    u.pitch = Math.max(0, Math.min(2, v.pitch ?? 1)); u.rate = Math.max(0.5, Math.min(2, v.rate ?? 1)); u.volume = 1;
    const voices = speechSynthesis.getVoices().filter((x) => /^en/i.test(x.lang));
    if (voices.length) u.voice = voices[Math.abs(hash(v.name || '')) % Math.min(voices.length, 6)];
    speechSynthesis.speak(u);
  },
  stop() { if (this.ok) speechSynthesis.cancel(); },
};
function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }
