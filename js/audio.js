// Storyframe audio: a procedural film-score engine, ambience beds, cinematic sound effects
// and a voice-casting layer on top of the browser's speech synthesis. No audio files needed.
import { VOICE_BY_ID } from './director.js';

// ---------------------------------------------------------------- score themes
export const THEMES = [
  { id: 'none', name: 'No music', group: 'Off' },
  { id: 'auto', name: 'Auto — scored to the story', group: 'Smart' },
  { id: 'dread', name: 'Dread — low drones', group: 'Dark' },
  { id: 'suspense', name: 'Suspense — pulse & strings', group: 'Dark' },
  { id: 'terror', name: 'Terror — heartbeat & dissonance', group: 'Dark' },
  { id: 'musicbox', name: 'Haunted music box', group: 'Dark' },
  { id: 'noir', name: 'Noir — smoky piano', group: 'Dark' },
  { id: 'tragic', name: 'Tragic — swelling strings', group: 'Emotional' },
  { id: 'melancholy', name: 'Melancholy piano', group: 'Emotional' },
  { id: 'tender', name: 'Tender — soft keys', group: 'Emotional' },
  { id: 'romance', name: 'Romance — warm strings', group: 'Emotional' },
  { id: 'wonder', name: 'Wonder — shimmering', group: 'Cinematic' },
  { id: 'adventure', name: 'Adventure', group: 'Cinematic' },
  { id: 'epic', name: 'Epic — drums & brass', group: 'Cinematic' },
  { id: 'triumph', name: 'Triumph', group: 'Cinematic' },
  { id: 'action', name: 'Action — driving', group: 'Cinematic' },
  { id: 'chase', name: 'Chase — comedic', group: 'Light' },
  { id: 'playful', name: 'Playful pizzicato', group: 'Light' },
  { id: 'whimsy', name: 'Whimsy — celesta', group: 'Light' },
  { id: 'lullaby', name: 'Lullaby', group: 'Light' },
  { id: 'calm', name: 'Calm', group: 'Light' },
  { id: 'happy', name: 'Happy pop', group: 'Light' },
  { id: 'funky', name: 'Funky', group: 'Light' },
  { id: 'cosmic', name: 'Cosmic — ambient synth', group: 'Electronic' },
  { id: 'synthwave', name: 'Synthwave', group: 'Electronic' },
  { id: 'mystery', name: 'Mystery', group: 'Dark' },
  { id: 'sad', name: 'Sad', group: 'Emotional' },
];
export const MOODS = THEMES.filter((t) => t.id !== 'auto'); // legacy export used by older UI

// Scale degrees in semitones
const SC = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11], phryg: [0, 1, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], whole: [0, 2, 4, 6, 8, 10, 12] };
// Chord progressions as scale-degree roots (0-based); each chord is built in thirds from the scale
const T = {
  dread: { bpm: 54, root: 38, scale: 'phryg', prog: [0, 0, 1, 0], drone: 1, pad: 'dark', cluster: 1, swell: 1, bell: 0.2, sparse: 1 },
  suspense: { bpm: 84, root: 40, scale: 'harm', prog: [0, 5, 0, 4], drone: 0.8, pad: 'dark', pulse: 'ostinato', strings: 'trem', tick: 1, sparse: 1 },
  terror: { bpm: 112, root: 37, scale: 'phryg', prog: [0, 1, 0, 1], drone: 1, pad: 'dark', cluster: 1, heart: 1, strings: 'stab', pulse: 'low', swell: 1 },
  musicbox: { bpm: 70, root: 64, scale: 'minor', prog: [0, 5, 3, 4], box: 1, pad: 'air', detune: 1, drone: 0.4 },
  mystery: { bpm: 68, root: 52, scale: 'dorian', prog: [0, 3, 0, 6], pad: 'dark', arp: 'sine', sparse: 1, bell: 0.5, drone: 0.5 },
  noir: { bpm: 72, root: 50, scale: 'dorian', prog: [0, 3, 6, 4], piano: 'jazz', bass: 'walk', brush: 1, pad: 'warm' },
  tragic: { bpm: 60, root: 45, scale: 'minor', prog: [0, 5, 2, 6], strings: 'swell', piano: 'chords', pad: 'warm', drone: 0.4 },
  melancholy: { bpm: 66, root: 57, scale: 'minor', prog: [0, 5, 3, 4], piano: 'arp', pad: 'air', melody: 'piano' },
  sad: { bpm: 64, root: 57, scale: 'minor', prog: [0, 5, 3, 6], piano: 'arp', pad: 'air' },
  tender: { bpm: 72, root: 60, scale: 'major', prog: [0, 4, 5, 3], piano: 'arp', pad: 'warm', melody: 'flute' },
  romance: { bpm: 76, root: 55, scale: 'major', prog: [0, 5, 3, 4], strings: 'swell', piano: 'arp', pad: 'warm', melody: 'strings' },
  wonder: { bpm: 84, root: 60, scale: 'lydian', prog: [0, 1, 5, 4], arp: 'bell', pad: 'air', strings: 'swell', melody: 'flute' },
  adventure: { bpm: 104, root: 57, scale: 'major', prog: [0, 5, 3, 4], arp: 'triangle', drums: 'light', pad: 'warm', melody: 'brass', bass: 'root' },
  epic: { bpm: 90, root: 50, scale: 'minor', prog: [0, 5, 2, 6], drums: 'taiko', strings: 'ostinato', pad: 'warm', melody: 'brass', bass: 'root', swell: 1 },
  triumph: { bpm: 96, root: 55, scale: 'major', prog: [0, 3, 4, 0], drums: 'big', melody: 'brass', strings: 'swell', pad: 'warm', bass: 'root' },
  action: { bpm: 132, root: 45, scale: 'minor', prog: [0, 5, 6, 4], drums: 'drive', strings: 'ostinato', bass: 'eighths', pulse: 'low', melody: 'brass' },
  chase: { bpm: 150, root: 53, scale: 'major', prog: [0, 3, 4, 0], drums: 'pop', pizz: 1, bass: 'eighths' },
  playful: { bpm: 112, root: 60, scale: 'major', prog: [0, 3, 4, 0], pizz: 1, bass: 'root', melody: 'clarinet' },
  whimsy: { bpm: 100, root: 64, scale: 'lydian', prog: [0, 1, 4, 0], arp: 'bell', pizz: 1, pad: 'air' },
  lullaby: { bpm: 66, root: 65, scale: 'major', prog: [0, 3, 4, 0], box: 1, pad: 'air' },
  calm: { bpm: 72, root: 55, scale: 'major', prog: [0, 3, 5, 4], arp: 'sine', pad: 'air', piano: 'arp' },
  happy: { bpm: 122, root: 60, scale: 'major', prog: [0, 4, 5, 3], arp: 'square', drums: 'pop', bass: 'root', melody: 'clarinet' },
  funky: { bpm: 110, root: 45, scale: 'dorian', prog: [0, 3, 0, 4], drums: 'pop', bass: 'funk', arp: 'square' },
  cosmic: { bpm: 76, root: 48, scale: 'lydian', prog: [0, 1, 4, 5], pad: 'air', arp: 'sine', drone: 0.6, bell: 0.4 },
  synthwave: { bpm: 104, root: 45, scale: 'minor', prog: [0, 5, 2, 6], drums: 'synth', bass: 'eighths', arp: 'saw', pad: 'warm', melody: 'synth' },
};
const LEGACY = { adventure: 'adventure', happy: 'happy', calm: 'calm', epic: 'epic', mystery: 'mystery', sad: 'sad', funky: 'funky' };
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------------------------------------------------------------- ambience beds
// layers: noise beds (type/freq/q/vol, optional slow lfo), hums, and random one-shot events
const AMB = {
  roomtone: { noise: [['lowpass', 220, 0.5, 0.05]], hum: [[60, 0.012]], events: [['drip', 9]] },
  oldhouse: { noise: [['lowpass', 260, 0.6, 0.05]], hum: [[50, 0.008]], events: [['creakSoft', 11], ['tickSoft', 1, 1]] },
  subway: { noise: [['lowpass', 140, 0.7, 0.12, 0.05], ['bandpass', 900, 0.6, 0.012]], hum: [[60, 0.02], [120, 0.008]], events: [['rumble', 16], ['drip', 13], ['buzzSoft', 19]] },
  traincar: { noise: [['lowpass', 180, 0.8, 0.16, 0.2]], events: [['clack', 0.9, 1]] },
  void: { noise: [['lowpass', 90, 0.9, 0.08, 0.03]], hum: [[41, 0.03], [61.5, 0.01]], events: [['whisperSoft', 14]] },
  citynight: { noise: [['lowpass', 380, 0.5, 0.06, 0.05]], events: [['car', 9], ['siren', 40]] },
  city: { noise: [['lowpass', 600, 0.5, 0.07, 0.08]], events: [['car', 5], ['birdSoft', 12]] },
  hospital: { noise: [['lowpass', 300, 0.5, 0.04]], hum: [[120, 0.01]], events: [['beep', 1.1, 1]] },
  forest: { noise: [['bandpass', 1800, 0.4, 0.025, 0.15]], events: [['bird', 3]] },
  nightwoods: { noise: [['lowpass', 500, 0.5, 0.03, 0.1]], events: [['cricket', 1.4], ['owl', 18]] },
  meadow: { noise: [['bandpass', 1400, 0.4, 0.03, 0.2]], events: [['bird', 4]] },
  crickets: { noise: [['lowpass', 400, 0.5, 0.02]], events: [['cricket', 0.9]] },
  waves: { noise: [['lowpass', 700, 0.4, 0.12, 0.09]] },
  underwater: { noise: [['lowpass', 220, 2, 0.1, 0.1]], events: [['bubble', 2]] },
  cave: { noise: [['lowpass', 160, 0.7, 0.06]], events: [['drip', 3.5]] },
  space: { noise: [['lowpass', 120, 0.8, 0.05]], hum: [[55, 0.02], [82.5, 0.012]] },
  spacestation: { noise: [['lowpass', 240, 0.6, 0.06]], hum: [[100, 0.012]], events: [['beep', 6]] },
  wind: { noise: [['bandpass', 500, 0.8, 0.12, 0.15]] },
  fireplace: { noise: [['lowpass', 900, 0.4, 0.05]], events: [['crackle', 0.7]] },
  lava: { noise: [['lowpass', 140, 0.6, 0.14, 0.1]], events: [['bubble', 3]] },
  swamp: { noise: [['lowpass', 400, 0.5, 0.04]], events: [['frog', 3], ['cricket', 2]] },
  castle: { noise: [['lowpass', 220, 0.6, 0.05]], events: [['drip', 8], ['tickSoft', 12]] },
  cathedral: { noise: [['lowpass', 200, 0.6, 0.04]], hum: [[65.4, 0.008]] },
  office: { noise: [['lowpass', 700, 0.5, 0.03]], hum: [[120, 0.006]], events: [['typing', 5]] },
  jungle: { noise: [['bandpass', 2400, 0.4, 0.03, 0.2]], events: [['bird', 1.8], ['cricket', 2.5]] },
  waterfall: { noise: [['lowpass', 2400, 0.3, 0.14]] },
  lake: { noise: [['lowpass', 500, 0.4, 0.05, 0.1]], events: [['bird', 7]] },
  garden: { noise: [['bandpass', 1600, 0.4, 0.02, 0.2]], events: [['bird', 3.5]] },
  rain: { noise: [['highpass', 1200, 0.3, 0.09], ['lowpass', 500, 0.4, 0.06]], events: [['thunderSoft', 25]] },
};
export const AMBIENCES = [{ id: 'auto', name: 'Auto' }, { id: 'none', name: 'None' }, ...Object.keys(AMB).map((id) => ({ id, name: id.replace(/^./, (c) => c.toUpperCase()).replace('nightwoods', 'Night woods').replace('citynight', 'City at night').replace('roomtone', 'Room tone').replace('oldhouse', 'Old house').replace('traincar', 'Train car').replace('spacestation', 'Space station') }))];

export const SFX_LIST = ['hit', 'thud', 'boing', 'roar', 'sword', 'whoosh', 'magic', 'boom', 'thunder', 'clap', 'cheer', 'pop', 'fire', 'click', 'shatter', 'creak', 'slam', 'tick', 'heartbeat', 'whisper', 'scream', 'snap', 'trainhorn', 'trainrush', 'buzz', 'knock', 'step', 'gunshot', 'giggle', 'alarm', 'gasp', 'drip', 'echo', 'count', 'riser', 'stinger', 'hit-dark'];

export class AudioEngine {
  constructor() { this.ctx = null; this.mood = 'none'; this.sched = null; this.musicVol = 0.55; this.sfxVol = 0.85; this.ambVol = 0.7; this.intensity = 0.5; this.amb = null; this.ambId = 'none'; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = 0.01; comp.release.value = 0.25;
    this.master.connect(comp); comp.connect(ctx.destination); this.comp = comp;
    this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.55; this.music.connect(this.master);
    this.fx = ctx.createGain(); this.fx.gain.value = this.sfxVol; this.fx.connect(this.master);
    this.ambBus = ctx.createGain(); this.ambBus.gain.value = this.ambVol; this.ambBus.connect(this.master);
    const len = ctx.sampleRate * 2; this.noise = ctx.createBuffer(1, len, ctx.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // a real convolution reverb (synthesised impulse) for that film-score space
    this.verb = ctx.createConvolver(); this.verb.buffer = this.impulse(3.2, 2.4);
    this.verbIn = ctx.createGain(); this.verbIn.gain.value = 0.55; this.verbIn.connect(this.verb);
    const vOut = ctx.createGain(); vOut.gain.value = 0.9; this.verb.connect(vOut); vOut.connect(this.music);
    this.fxVerb = ctx.createGain(); this.fxVerb.gain.value = 0.35; this.fxVerb.connect(this.verb);
    // ducking bus — music dips under dialogue/narration
    this.duck = ctx.createGain(); this.duck.gain.value = 1; this.duck.connect(this.music); this.duck.connect(this.verbIn);
    return ctx;
  }
  impulse(sec, decay) {
    const ctx = this.ctx; const n = Math.floor(ctx.sampleRate * sec); const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  streamDestination() { const ctx = this.ensure(); if (!ctx) return null; if (!this.dest) { this.dest = ctx.createMediaStreamDestination(); this.comp.connect(this.dest); } return this.dest; }
  setVolumes(m, s, a) { this.musicVol = m; this.sfxVol = s; if (a != null) this.ambVol = a; if (this.music) { this.music.gain.value = m * 0.55; this.fx.gain.value = s; this.ambBus.gain.value = this.ambVol; } }
  setDuck(on) { if (!this.duck) return; const t = this.ctx.currentTime; this.duck.gain.cancelScheduledValues(t); this.duck.gain.setTargetAtTime(on ? 0.45 : 1, t, on ? 0.08 : 0.5); }
  setIntensity(x) {
    this.intensity = Math.max(0, Math.min(1, x ?? 0.5));
    if (this.layers && this.ctx) { const t = this.ctx.currentTime; for (const [k, g] of Object.entries(this.layers)) g.gain.setTargetAtTime(layerLevel(k, this.intensity), t, 1.2); }
  }

  // ---------------------------------------------------------------- music
  playMood(mood, intensity) {
    mood = LEGACY[mood] || mood;
    if (intensity != null) this.setIntensity(intensity);
    if (mood === this.mood && this.sched) return;
    this.stopMusic(1.6);
    this.mood = mood;
    if (!mood || mood === 'none' || !T[mood]) return;
    const ctx = this.ensure(); if (!ctx) return;
    const cfg = T[mood]; const step = 60 / cfg.bpm / 4;
    const bus = ctx.createGain(); bus.gain.setValueAtTime(0, ctx.currentTime); bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.2); bus.connect(this.duck);
    this.bus = bus;
    // intensity-controlled layers
    this.layers = {};
    for (const k of ['base', 'mid', 'top', 'perc']) { const g = ctx.createGain(); g.gain.value = layerLevel(k, this.intensity); g.connect(bus); this.layers[k] = g; }
    const L = this.layers;
    const drones = [];
    if (cfg.drone) drones.push(this.startDrone(cfg, L.base));
    this.drones = drones;
    let next = ctx.currentTime + 0.08, n = 0;
    const sc = SC[cfg.scale]; const seed = Math.floor(Math.random() * 1000);
    const tick = () => { while (next < ctx.currentTime + 0.3) { this.step(cfg, sc, n, next, step, L, seed); next += step; n++; } };
    tick(); this.sched = setInterval(tick, 70);
  }
  stopMusic(fade = 0.6) {
    if (this.sched) clearInterval(this.sched); this.sched = null;
    if (this.bus && this.ctx) { const b = this.bus; const t = this.ctx.currentTime; b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + fade); setTimeout(() => b.disconnect(), fade * 1000 + 300); }
    for (const d of this.drones || []) d.stop(this.ctx.currentTime + fade + 0.1);
    this.drones = []; this.bus = null; this.mood = 'none'; this.layers = null;
  }
  startDrone(cfg, dest) {
    const ctx = this.ctx; const t = ctx.currentTime; const out = ctx.createGain(); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.09 * cfg.drone, t + 3);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320; f.Q.value = 3; f.connect(out); out.connect(dest);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 140; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    const oscs = [0, 0.13, 7.02, -12].map((dt, i) => { const o = ctx.createOscillator(); o.type = i === 3 ? 'sine' : 'sawtooth'; o.frequency.value = mtof(cfg.root - 12 + (i === 2 ? 7 : 0)) * (i === 1 ? 1.004 : 1) * (i === 3 ? 0.5 : 1); const g = ctx.createGain(); g.gain.value = i === 3 ? 0.9 : 0.35; o.connect(g); g.connect(f); o.start(); return o; });
    return { stop: (at) => { out.gain.setTargetAtTime(0, ctx.currentTime, 0.4); [...oscs, lfo].forEach((o) => { try { o.stop(at + 1.5); } catch (e) {} }); } };
  }
  chord(cfg, sc, deg, size = 3) { const out = []; for (let i = 0; i < size; i++) { const d = deg + i * 2; out.push(sc[d % 7] + 12 * Math.floor(d / 7)); } return out; }
  step(cfg, sc, n, t, step, L, seed) {
    const bar = Math.floor(n / 16), s = n % 16; const deg = cfg.prog[bar % cfg.prog.length]; const ch = this.chord(cfg, sc, deg, 4); const R = cfg.root; const I = this.intensity;
    const rnd = (k) => { const x = Math.sin((n + k) * 12.9898 + seed * 78.233) * 43758.5453; return x - Math.floor(x); };
    const tail = this.verbIn;
    // pads
    if (cfg.pad && s === 0 && (!cfg.sparse || bar % 2 === 0)) {
      const len = step * (cfg.sparse ? 32 : 16);
      const type = cfg.pad === 'dark' ? 'sawtooth' : cfg.pad === 'air' ? 'sine' : 'triangle'; const cut = cfg.pad === 'dark' ? 520 : cfg.pad === 'air' ? 2400 : 1400;
      for (const iv of ch.slice(0, 3)) { this.tone(mtof(R + iv), t, len, type, cfg.pad === 'dark' ? 0.035 : 0.028, L.base, len * 0.4, len * 0.5, cut, 6); }
    }
    if (cfg.cluster && s === 0 && bar % 2 === 1) { for (const iv of [0, 1, 6]) this.tone(mtof(R + 12 + iv), t, step * 14, 'sawtooth', 0.016, L.mid, step * 8, step * 6, 900, 9); }
    if (cfg.swell && s === 8 && bar % 4 === 3) this.riser(t, step * 8, L.top, 0.05);
    // strings
    if (cfg.strings === 'swell' && s === 0) for (const iv of ch.slice(0, 3)) this.tone(mtof(R + 12 + iv), t, step * 16, 'sawtooth', 0.022, L.mid, step * 6, step * 6, 1600, 7);
    if (cfg.strings === 'trem' && s % 1 === 0) this.tone(mtof(R + 12 + ch[s % 2 ? 2 : 1] + (bar % 2)), t, step * 0.9, 'sawtooth', 0.012, L.mid, 0.01, step * 0.4, 1400);
    if (cfg.strings === 'stab' && (s === 0 || s === 3 || s === 10)) for (const iv of [0, 1, 6]) this.tone(mtof(R + 24 + iv), t, step * 1.2, 'sawtooth', 0.025, L.top, 0.005, 0.25, 2600);
    if (cfg.strings === 'ostinato') { const iv = [0, 2, 1, 2][Math.floor(s / 2) % 4]; if (s % 2 === 0) this.tone(mtof(R + 12 + ch[iv]), t, step * 1.6, 'sawtooth', 0.02, L.mid, 0.01, 0.12, 2000); }
    // pulse / ticking
    if (cfg.pulse === 'ostinato' && s % 2 === 0) this.tone(mtof(R - 12 + (s % 8 === 6 ? 1 : 0)), t, step, 'triangle', 0.08, L.perc, 0.005, 0.08, 400);
    if (cfg.pulse === 'low' && s % 4 === 0) this.tone(mtof(R - 24), t, step * 2, 'sine', 0.16, L.perc, 0.005, 0.15);
    if (cfg.tick && s % 4 === 0) this.noiseHit(t, L.perc, 0.04, 0.03, 'highpass', 7000);
    if (cfg.heart && (s === 0 || s === 3 || s === 8 || s === 11)) this.heart(t, L.perc, s === 0 || s === 8 ? 0.6 : 0.4);
    // piano
    if (cfg.piano === 'arp' && s % 2 === 0) { const iv = ch[[0, 1, 2, 3, 2, 1, 0, 2][s / 2]]; if (!(s === 14 && rnd(1) < 0.4)) this.piano(mtof(R + 12 + iv), t, step * 6, L.mid, 0.07); }
    if (cfg.piano === 'chords' && (s === 0 || s === 8)) for (const iv of ch.slice(0, 3)) this.piano(mtof(R + 12 + iv), t, step * 8, L.mid, 0.05);
    if (cfg.piano === 'jazz' && (s === 0 || s === 6 || s === 11)) for (const iv of ch) this.piano(mtof(R + 12 + iv + (iv === ch[3] ? 0 : 0)), t + (s === 6 ? step * 0.3 : 0), step * 3, L.mid, 0.035);
    // music box / bells / celesta
    if (cfg.box && s % 2 === 0 && rnd(2) < (s % 4 === 0 ? 0.95 : 0.6)) { const iv = ch[Math.floor(rnd(3) * 4)] + (rnd(4) < 0.3 ? 12 : 0); this.bell(mtof(R + 12 + iv) * (cfg.detune ? 1 + (rnd(5) - 0.5) * 0.012 : 1), t, L.top, 0.05); }
    if (cfg.bell && s === 4 && rnd(6) < cfg.bell) this.bell(mtof(R + 24 + ch[Math.floor(rnd(7) * 3)]), t, L.top, 0.04);
    // arps
    if (cfg.arp && (!cfg.sparse || s % 4 === 0) && s % 2 === 0) {
      const iv = ch[(s / 2) % 4] + (s >= 8 ? 12 : 0);
      if (cfg.arp === 'bell') this.bell(mtof(R + 24 + iv), t, L.top, 0.035);
      else this.tone(mtof(R + 24 + iv), t, step * 1.6, cfg.arp === 'saw' ? 'sawtooth' : cfg.arp, cfg.arp === 'square' ? 0.022 : 0.03, L.top, 0.005, 0.15, cfg.arp === 'saw' ? 2200 : undefined);
    }
    if (cfg.pizz && s % 2 === 0 && rnd(8) < 0.8) this.pluck(mtof(R + 12 + ch[Math.floor(rnd(9) * 4)]), t, L.mid, 0.08);
    // bass
    if (cfg.bass === 'root' && (s === 0 || s === 8)) this.tone(mtof(R - 12 + ch[0]), t, step * 6, 'triangle', 0.13, L.base, 0.01, 0.2, 600);
    if (cfg.bass === 'eighths' && s % 2 === 0) this.tone(mtof(R - 12 + ch[0] + (s === 14 ? 7 : 0)), t, step * 1.4, 'sawtooth', 0.06, L.base, 0.005, 0.08, 500);
    if (cfg.bass === 'walk' && s % 4 === 0) this.tone(mtof(R - 12 + ch[0] + [0, 3, 5, 7][s / 4]), t, step * 3.6, 'sine', 0.14, L.base, 0.01, 0.1);
    if (cfg.bass === 'funk' && [0, 3, 6, 10, 14].includes(s)) this.tone(mtof(R - 12 + ch[0] + (s === 10 ? 12 : 0)), t, step * 1.2, 'square', 0.05, L.base, 0.005, 0.06, 700);
    // melody — motif generated per theme, repeats every 2 bars with variation
    if (cfg.melody && I > 0.25 && [0, 4, 6, 10, 12].includes(s) && rnd(10 + (bar % 2)) < 0.75) {
      const deg2 = deg + [0, 2, 4, 1, 2][[0, 4, 6, 10, 12].indexOf(s)] + (bar % 2) * (s === 12 ? 1 : 0);
      const iv = sc[((deg2 % 7) + 7) % 7] + 12 * Math.floor(deg2 / 7);
      this.lead(cfg.melody, mtof(R + 24 + iv), t, step * (s === 12 ? 4 : 2), L.top);
    }
    // drums
    const d = cfg.drums;
    if (d) {
      if (d === 'taiko') { if (s === 0 || s === 6 || s === 10) this.kick(t, L.perc, 0.7, 70); if (s === 12) this.noiseHit(t, L.perc, 0.2, 0.25, 'bandpass', 300, 1); }
      else {
        if (s === 0 || s === 8 || (d === 'big' && s === 10) || (d === 'drive' && s % 4 === 0)) this.kick(t, L.perc, d === 'big' || d === 'drive' ? 0.5 : 0.35);
        if (s === 4 || s === 12) this.snare(t, L.perc, d === 'big' ? 0.18 : 0.12);
        if (s % 2 === 0 && d !== 'big') this.hat(t, L.perc, d === 'synth' ? 0.035 : 0.04);
      }
    }
    if (cfg.brush && s % 2 === 0) this.noiseHit(t, L.perc, 0.02, 0.12, 'bandpass', 4000, 0.5);
  }
  tone(freq, t, dur, type, vol, dest, a = 0.01, r = 0.2, cutoff, detuneCents) {
    const ctx = this.ctx; const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.value = freq; if (detuneCents) o.detune.value = (Math.random() - 0.5) * detuneCents * 2;
    let node = o;
    if (cutoff || type === 'sawtooth' || type === 'square') { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff || 1800; o.connect(f); node = f; }
    node.connect(g); g.connect(dest);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, t + Math.max(a, dur - r)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + r);
    o.start(t); o.stop(t + dur + r + 0.05);
  }
  piano(f, t, dur, dest, vol) { // two partials + quick decay ≈ soft felt piano
    const ctx = this.ctx; const g = ctx.createGain(); g.connect(dest);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(vol * 0.3, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(900, t + 0.8); lp.connect(g);
    for (const [m, v, ty] of [[1, 1, 'triangle'], [2, 0.25, 'sine'], [3, 0.08, 'sine']]) { const o = ctx.createOscillator(); o.type = ty; o.frequency.value = f * m; const og = ctx.createGain(); og.gain.value = v; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.7); }
  }
  bell(f, t, dest, vol) {
    const ctx = this.ctx; for (const [m, v, d] of [[1, 1, 1.6], [2.76, 0.35, 0.7], [5.4, 0.12, 0.35]]) { const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * m; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + 0.05); }
  }
  pluck(f, t, dest, vol) { this.tone(f, t, 0.05, 'triangle', vol, dest, 0.002, 0.22, 1800); }
  lead(kind, f, t, dur, dest) {
    if (kind === 'piano') return this.piano(f, t, dur, dest, 0.06);
    if (kind === 'flute') return this.vibrato(f, t, dur, 'sine', 0.045, dest, 4000);
    if (kind === 'clarinet') return this.vibrato(f, t, dur, 'square', 0.022, dest, 1600);
    if (kind === 'strings') return this.vibrato(f, t, dur, 'sawtooth', 0.025, dest, 2200);
    if (kind === 'synth') return this.vibrato(f, t, dur, 'sawtooth', 0.03, dest, 2600);
    return this.vibrato(f / 2, t, dur, 'sawtooth', 0.035, dest, 1300); // brass
  }
  vibrato(f, t, dur, type, vol, dest, cut) {
    const ctx = this.ctx; const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; const v = ctx.createOscillator(); v.frequency.value = 5.2; const vg = ctx.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.006, t + dur * 0.6); v.connect(vg); vg.connect(o.frequency);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; const g = ctx.createGain(); o.connect(lp); lp.connect(g); g.connect(dest);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.06); g.gain.setValueAtTime(vol, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
    o.start(t); v.start(t); o.stop(t + dur + 0.35); v.stop(t + dur + 0.35);
  }
  riser(t, dur, dest, vol) { const n = this.noiseHit(t, dest, vol, dur, 'bandpass', 300, 3); n.g.gain.setValueAtTime(0.0001, t); n.g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.95); n.g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05); n.f.frequency.setValueAtTime(300, t); n.f.frequency.exponentialRampToValueAtTime(5000, t + dur); }
  heart(t, dest, vol) { const ctx = this.ctx; const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.16); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160; o.connect(lp); lp.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.25); }
  noiseHit(t, dest, vol, dur, type = 'highpass', freq = 6000, q = 1) {
    const ctx = this.ctx; const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain();
    s.connect(f); f.connect(g); g.connect(dest);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
    return { f, g, s };
  }
  kick(t, dest, vol, low = 40) { const ctx = this.ctx; const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(low, t + 0.25); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.4); }
  snare(t, dest, vol) { this.noiseHit(t, dest, vol, 0.18, 'bandpass', 1800, 0.7); }
  hat(t, dest, vol) { this.noiseHit(t, dest, vol, 0.05, 'highpass', 8000); }

  // ---------------------------------------------------------------- ambience
  playAmbience(id) {
    if (id === this.ambId) return;
    this.stopAmbience(1.5);
    this.ambId = id;
    const cfg = AMB[id]; if (!cfg) return;
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime; const out = ctx.createGain(); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(1, t + 2); out.connect(this.ambBus);
    const nodes = [];
    for (const [type, freq, q, vol, lfo] of cfg.noise || []) {
      const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); nodes.push(s);
      if (lfo) { const l = ctx.createOscillator(); l.frequency.value = 0.08 + Math.random() * 0.1; const lg = ctx.createGain(); lg.gain.value = vol * lfo * 4; l.connect(lg); lg.connect(g.gain); l.start(t); nodes.push(l); }
    }
    for (const [f, vol] of cfg.hum || []) { const o = ctx.createOscillator(); o.frequency.value = f; const g = ctx.createGain(); g.gain.value = vol; o.connect(g); g.connect(out); o.start(t); nodes.push(o); }
    const timers = [];
    for (const [ev, every, regular] of cfg.events || []) {
      const fire = () => { if (this.ambId !== id) return; this.ambEvent(ev, out); timers.push(setTimeout(fire, (regular ? every : every * (0.5 + Math.random())) * 1000)); };
      timers.push(setTimeout(fire, (regular ? every : every * Math.random()) * 1000));
    }
    this.amb = { out, nodes, timers };
  }
  stopAmbience(fade = 0.8) {
    const a = this.amb; this.amb = null; this.ambId = 'none'; if (!a || !this.ctx) return;
    a.timers.forEach(clearTimeout); const t = this.ctx.currentTime; a.out.gain.cancelScheduledValues(t); a.out.gain.setValueAtTime(a.out.gain.value, t); a.out.gain.linearRampToValueAtTime(0, t + fade);
    setTimeout(() => { a.nodes.forEach((n) => { try { n.stop(); } catch (e) {} }); a.out.disconnect(); }, fade * 1000 + 200);
  }
  ambEvent(ev, d) {
    const ctx = this.ctx; const t = ctx.currentTime + 0.02; const r = Math.random();
    switch (ev) {
      case 'drip': this.tone(1400 + r * 900, t, 0.02, 'sine', 0.05, d, 0.002, 0.12); this.tone(700 + r * 300, t + 0.02, 0.02, 'sine', 0.03, this.fxVerb, 0.002, 0.2); break;
      case 'creakSoft': { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90 + r * 40, t); o.frequency.linearRampToValueAtTime(140 + r * 60, t + 0.8); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 8; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); o.connect(f); f.connect(g); g.connect(d); o.start(t); o.stop(t + 1); break; }
      case 'tickSoft': this.noiseHit(t, d, 0.03, 0.02, 'highpass', 5000); break;
      case 'rumble': { const n = this.noiseHit(t, d, 0.0001, 6, 'lowpass', 90, 1); n.g.gain.setValueAtTime(0.0001, t); n.g.gain.exponentialRampToValueAtTime(0.25, t + 2.5); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 6); break; }
      case 'buzzSoft': this.tone(120, t, 0.6, 'sawtooth', 0.012, d, 0.01, 0.1, 2000); break;
      case 'clack': this.noiseHit(t, d, 0.08, 0.06, 'bandpass', 600, 2); this.noiseHit(t + 0.14, d, 0.06, 0.06, 'bandpass', 500, 2); break;
      case 'whisperSoft': { const n = this.noiseHit(t, this.fxVerb, 0.0001, 1.6, 'bandpass', 2600, 4); n.g.gain.setValueAtTime(0.0001, t); n.g.gain.linearRampToValueAtTime(0.04, t + 0.4); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); break; }
      case 'car': { const n = this.noiseHit(t, d, 0.0001, 3, 'lowpass', 400, 1); n.g.gain.exponentialRampToValueAtTime(0.06, t + 1.4); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 3); break; }
      case 'siren': { const o = ctx.createOscillator(); o.frequency.value = 700; const l = ctx.createOscillator(); l.frequency.value = 0.6; const lg = ctx.createGain(); lg.gain.value = 180; l.connect(lg); lg.connect(o.frequency); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.008, t + 2); g.gain.linearRampToValueAtTime(0.0001, t + 6); o.connect(g); g.connect(d); o.start(t); l.start(t); o.stop(t + 6); l.stop(t + 6); break; }
      case 'bird': case 'birdSoft': { const base = 2200 + r * 1800; for (let i = 0; i < 2 + Math.floor(r * 3); i++) { const o = ctx.createOscillator(); const g = ctx.createGain(); const tt = t + i * 0.12; o.frequency.setValueAtTime(base, tt); o.frequency.exponentialRampToValueAtTime(base * 1.4, tt + 0.05); g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(ev === 'bird' ? 0.025 : 0.012, tt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.08); o.connect(g); g.connect(d); o.start(tt); o.stop(tt + 0.1); } break; }
      case 'cricket': for (let i = 0; i < 3; i++) this.tone(4300 + r * 200, t + i * 0.05, 0.025, 'sine', 0.012, d, 0.003, 0.02); break;
      case 'owl': this.vibrato(380, t, 0.35, 'sine', 0.03, d, 800); this.vibrato(340, t + 0.5, 0.6, 'sine', 0.03, d, 800); break;
      case 'bubble': { const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.setValueAtTime(300 + r * 300, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.08); g.gain.setValueAtTime(0.04, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.12); break; }
      case 'beep': this.tone(1000, t, 0.08, 'sine', 0.02, d, 0.003, 0.02); break;
      case 'crackle': for (let i = 0; i < 3; i++) this.noiseHit(t + Math.random() * 0.3, d, 0.05 * Math.random(), 0.02, 'highpass', 3000); break;
      case 'frog': this.tone(180 + r * 60, t, 0.12, 'square', 0.015, d, 0.01, 0.05, 600); break;
      case 'typing': for (let i = 0; i < 6; i++) this.noiseHit(t + i * 0.11 + Math.random() * 0.05, d, 0.03, 0.02, 'bandpass', 3000, 2); break;
      case 'thunderSoft': { const n = this.noiseHit(t, d, 0.0001, 4, 'lowpass', 200, 0.3); n.g.gain.exponentialRampToValueAtTime(0.3, t + 0.4); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 4); break; }
    }
  }

  // ---------------------------------------------------------------- sound effects
  sfx(name, soft) {
    const ctx = this.ensure(); if (!ctx) return; const t = ctx.currentTime + 0.01; const d = soft ? this.ambBus : this.fx; const V = this.fxVerb;
    switch (name) {
      case 'hit': this.kick(t, d, 0.7); this.noiseHit(t, d, 0.4, 0.12, 'bandpass', 1200); break;
      case 'thud': this.kick(t, d, 0.9, 30); this.noiseHit(t, d, 0.2, 0.2, 'lowpass', 300); break;
      case 'boing': { const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(620, t + 0.18); o.frequency.exponentialRampToValueAtTime(260, t + 0.4); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.5); break; }
      case 'roar': {
        const n = this.noiseHit(t, d, 0.7, 1.6, 'lowpass', 500, 4); n.f.frequency.setValueAtTime(300, t); n.f.frequency.linearRampToValueAtTime(900, t + 0.5); n.f.frequency.linearRampToValueAtTime(250, t + 1.6);
        const o = ctx.createOscillator(); const g = ctx.createGain(); const lfo = ctx.createOscillator(); const lg = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 70; lfo.frequency.value = 18; lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600; o.connect(f); f.connect(g); g.connect(d); g.connect(V); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); o.start(t); lfo.start(t); o.stop(t + 1.7); lfo.stop(t + 1.7); break; }
      case 'sword': { this.noiseHit(t, d, 0.25, 0.5, 'highpass', 5000); for (const f of [2400, 3600, 5100]) this.tone(f, t + 0.05, 0.35, 'sine', 0.04, d, 0.005, 0.3); break; }
      case 'swish': case 'whoosh': { const n = this.noiseHit(t, d, 0.35, 0.4, 'bandpass', 600, 2); n.f.frequency.setValueAtTime(400, t); n.f.frequency.exponentialRampToValueAtTime(3000, t + 0.3); break; }
      case 'magic': [0, 4, 7, 12, 16, 19, 24].forEach((iv, i) => this.bell(mtof(76 + iv), t + i * 0.06, d, 0.06)); break;
      case 'boom': { this.kick(t, d, 1, 30); const n = this.noiseHit(t, d, 0.9, 1.4, 'lowpass', 900, 0.5); n.f.frequency.exponentialRampToValueAtTime(120, t + 1.4); break; }
      case 'thunder': { const n = this.noiseHit(t, d, 0.7, 2.6, 'lowpass', 400, 0.3); n.g.gain.setValueAtTime(0.2, t); n.g.gain.linearRampToValueAtTime(0.8, t + 0.1); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6); this.noiseHit(t, V, 0.4, 1, 'lowpass', 300); break; }
      case 'clap': for (let i = 0; i < 3; i++) this.noiseHit(t + i * 0.01, d, 0.3, 0.08, 'bandpass', 1500, 0.8); break;
      case 'cheer': { this.noiseHit(t, d, 0.25, 1.2, 'bandpass', 1200, 0.6); this.tone(mtof(72), t, 0.2, 'square', 0.03, d); this.tone(mtof(79), t + 0.15, 0.3, 'square', 0.03, d); break; }
      case 'pop': this.tone(880, t, 0.06, 'sine', 0.15, d, 0.002, 0.08); this.tone(1320, t + 0.04, 0.05, 'sine', 0.1, d, 0.002, 0.06); break;
      case 'fire': this.noiseHit(t, d, 0.3, 1.5, 'bandpass', 900, 0.5); break;
      case 'click': this.tone(1200, t, 0.02, 'sine', 0.05, d, 0.001, 0.03); break;
      case 'shatter': { this.noiseHit(t, d, 0.6, 0.5, 'highpass', 3000); for (let i = 0; i < 14; i++) { const tt = t + 0.03 + Math.random() * 0.7; this.tone(3000 + Math.random() * 5000, tt, 0.02, 'sine', 0.05 * Math.random() + 0.02, d, 0.001, 0.12); } this.noiseHit(t, V, 0.3, 0.8, 'highpass', 2500); break; }
      case 'creak': { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(160, t + 0.7); o.frequency.linearRampToValueAtTime(110, t + 1.3); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 10; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.18, t + 0.15); g.gain.setValueAtTime(0.18, t + 1.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4); o.connect(f); f.connect(g); g.connect(d); g.connect(V); o.start(t); o.stop(t + 1.5); break; }
      case 'slam': this.kick(t, d, 1, 35); this.noiseHit(t, d, 0.5, 0.3, 'lowpass', 1200); this.noiseHit(t, V, 0.5, 0.6, 'lowpass', 800); break;
      case 'tick': case 'count': for (let i = 0; i < (name === 'count' ? 1 : 3); i++) { this.noiseHit(t + i * 0.5, d, 0.18, 0.03, 'highpass', 4500); this.tone(2200, t + i * 0.5, 0.01, 'sine', 0.06, d, 0.001, 0.03); } break;
      case 'heartbeat': for (let i = 0; i < 3; i++) { this.heart(t + i * 0.8, d, 0.9); this.heart(t + i * 0.8 + 0.26, d, 0.6); } break;
      case 'whisper': { for (let i = 0; i < 4; i++) { const tt = t + i * 0.28 + Math.random() * 0.1; const n = this.noiseHit(tt, V, 0.0001, 0.35, 'bandpass', 2000 + Math.random() * 2500, 5); n.g.gain.setValueAtTime(0.0001, tt); n.g.gain.linearRampToValueAtTime(0.1, tt + 0.08); n.g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.35); } break; }
      case 'scream': { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(600, t); o.frequency.linearRampToValueAtTime(1100, t + 0.3); o.frequency.linearRampToValueAtTime(700, t + 1.2); const l = ctx.createOscillator(); l.frequency.value = 9; const lg = ctx.createGain(); lg.gain.value = 40; l.connect(lg); lg.connect(o.frequency); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 2; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3); o.connect(f); f.connect(g); g.connect(d); g.connect(V); o.start(t); l.start(t); o.stop(t + 1.4); l.stop(t + 1.4); this.noiseHit(t, V, 0.15, 1, 'bandpass', 2500, 2); break; }
      case 'snap': this.noiseHit(t, d, 0.8, 0.05, 'highpass', 2000); this.kick(t, d, 0.6, 80); this.noiseHit(t, V, 0.3, 0.3, 'bandpass', 1500); break;
      case 'trainhorn': { for (const f of [311, 370, 466]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.15); g.gain.setValueAtTime(0.06, t + 1.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2); o.connect(lp); lp.connect(g); g.connect(d); g.connect(V); o.start(t); o.stop(t + 2.3); } break; }
      case 'trainrush': { const n = this.noiseHit(t, d, 0.0001, 4.5, 'lowpass', 300, 0.8); n.g.gain.exponentialRampToValueAtTime(0.9, t + 2.2); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5); n.f.frequency.linearRampToValueAtTime(2200, t + 2.2); n.f.frequency.linearRampToValueAtTime(300, t + 4.5); for (let i = 0; i < 14; i++) this.noiseHit(t + 1.2 + i * 0.16, d, 0.12, 0.05, 'bandpass', 500, 2); break; }
      case 'buzz': { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 120; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); for (let i = 0; i < 6; i++) { g.gain.setValueAtTime(Math.random() < 0.5 ? 0.07 : 0.0001, t + i * 0.07); } g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 300; o.connect(f); f.connect(g); g.connect(d); o.start(t); o.stop(t + 0.65); break; }
      case 'knock': for (let i = 0; i < 3; i++) { this.kick(t + i * 0.22, d, 0.5, 90); this.noiseHit(t + i * 0.22, V, 0.2, 0.15, 'bandpass', 700); } break;
      case 'step': this.noiseHit(t, d, 0.18, 0.07, 'lowpass', 600); this.noiseHit(t + 0.45, d, 0.14, 0.07, 'lowpass', 600); break;
      case 'gunshot': this.noiseHit(t, d, 1, 0.2, 'lowpass', 3000); this.kick(t, d, 1, 40); this.noiseHit(t, V, 0.7, 1.4, 'lowpass', 1500); break;
      case 'giggle': { for (let i = 0; i < 5; i++) { const tt = t + i * 0.13; const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(900 - i * 40, tt); o.frequency.exponentialRampToValueAtTime(700 - i * 40, tt + 0.08); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(0.05, tt + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.1); o.connect(g); g.connect(d); g.connect(V); o.start(tt); o.stop(tt + 0.12); } break; }
      case 'alarm': for (let i = 0; i < 4; i++) this.tone(i % 2 ? 660 : 880, t + i * 0.3, 0.25, 'square', 0.04, d, 0.005, 0.02, 2000); break;
      case 'gasp': { const n = this.noiseHit(t, d, 0.0001, 0.45, 'bandpass', 1600, 1.5); n.g.gain.setValueAtTime(0.0001, t); n.g.gain.linearRampToValueAtTime(0.25, t + 0.12); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45); n.f.frequency.linearRampToValueAtTime(2400, t + 0.3); break; }
      case 'drip': this.tone(1600, t, 0.02, 'sine', 0.12, d, 0.002, 0.15); this.tone(900, t + 0.03, 0.02, 'sine', 0.05, V, 0.002, 0.3); break;
      case 'echo': for (let i = 0; i < 4; i++) this.noiseHit(t + i * 0.32, V, 0.25 * Math.pow(0.55, i), 0.25, 'bandpass', 700, 3); break;
      case 'riser': this.riser(t, 2.5, d, 0.3); break;
      case 'stinger': case 'hit-dark': { this.kick(t, d, 1, 28); for (const iv of [0, 1, 6, 12]) this.tone(mtof(38 + iv), t, 1.4, 'sawtooth', 0.05, d, 0.005, 1.2, 1500); this.noiseHit(t, V, 0.5, 2, 'lowpass', 900); break; }
    }
  }
}
function layerLevel(k, i) {
  if (k === 'base') return 0.85 + i * 0.15;
  if (k === 'mid') return 0.35 + i * 0.75;
  if (k === 'top') return Math.max(0, (i - 0.15) * 1.2);
  return Math.max(0, (i - 0.3) * 1.5); // perc
}
export function resolveTheme(scene, project) {
  if (project && project.music === false) return 'none';
  const pm = project && project.musicTheme; if (pm && pm !== 'auto') return pm;
  return scene.music || 'none';
}

// ---------------------------------------------------------------- voices
// Speech synthesis plays in the preview. Browsers do not let a page record it, so exported video carries music and SFX but not voices.
const FEMALE = /(female|woman|samantha|victoria|karen|moira|tessa|fiona|zira|susan|hazel|serena|allison|ava|kate|veena|catherine|joanna|salli|kimberly|ivy|amy|emma|olivia|aria|jenny|libby|sonia|natasha|clara|nicky|zoe|siri.*female|google uk english female|google us english)/i;
const MALE = /(male|man\b|daniel|alex\b|fred|david|mark|george|arthur|oliver|rishi|tom\b|aaron|gordon|lee\b|matthew|joey|justin|brian|guy|ryan|thomas|william|james|eric|reed|rocko|grandpa|google uk english male)/i;
export const Voice = {
  ok: typeof window !== 'undefined' && 'speechSynthesis' in window,
  list: [], speaking: 0, assigned: new Map(),
  load() {
    if (!this.ok) return [];
    const all = speechSynthesis.getVoices();
    const en = all.filter((x) => /^en/i.test(x.lang));
    // prefer natural / neural / enhanced voices
    const rank = (v) => (/(natural|neural|enhanced|premium|online)/i.test(v.name) ? 0 : /google/i.test(v.name) ? 1 : 2);
    this.list = (en.length ? en : all).slice().sort((a, b) => rank(a) - rank(b));
    return this.list;
  },
  genderOf(v) { if (FEMALE.test(v.name) && !/\bmale\b/i.test(v.name.replace(/female/i, ''))) return 'f'; if (MALE.test(v.name)) return 'm'; return '?'; },
  // Pick a system voice for a cast member: same person always gets the same voice; different people get different voices
  pick(key, gender, explicitName) {
    if (!this.list.length) this.load();
    if (!this.list.length) return null;
    if (explicitName) { const v = this.list.find((x) => x.name === explicitName); if (v) return v; }
    if (this.assigned.has(key)) return this.assigned.get(key);
    const pool = this.list.filter((v) => gender ? this.genderOf(v) === gender : true);
    const usable = pool.length ? pool : this.list;
    const used = new Set(this.assigned.values());
    const v = usable.find((x) => !used.has(x)) || usable[this.assigned.size % usable.length];
    this.assigned.set(key, v); return v;
  },
  reset() { this.assigned.clear(); },
  // v: { preset, pitch, rate, name(system voice), key, gender } → returns a promise that resolves when speech ends
  speak(text, v = {}) {
    if (!this.ok || !text) return Promise.resolve();
    const p = VOICE_BY_ID[v.preset] || {};
    const u = new SpeechSynthesisUtterance(String(text).replace(/[—–]/g, ', ').replace(/\s+/g, ' '));
    const tone = v.tone === 'whisper' ? { pitch: 0.1, rate: -0.12, vol: 0.55 } : v.tone === 'shout' ? { pitch: 0.15, rate: 0.12, vol: 1 } : { pitch: 0, rate: 0, vol: 1 };
    u.pitch = clamp((v.pitch ?? p.pitch ?? 1) + tone.pitch, 0, 2); u.rate = clamp((v.rate ?? p.rate ?? 1) * (v.speed || 1) + tone.rate, 0.5, 2); u.volume = tone.vol;
    const voice = this.pick(v.key || v.name || v.preset || 'x', v.gender || p.gender, v.voiceName);
    if (voice) { u.voice = voice; u.lang = voice.lang; }
    this.speaking++;
    return new Promise((res) => { let fin = false; const done = () => { if (fin) return; fin = true; this.speaking = Math.max(0, this.speaking - 1); res(); }; u.onend = done; u.onerror = done; speechSynthesis.speak(u); setTimeout(done, 30000); });
  },
  busy() { return this.ok && (speechSynthesis.speaking || speechSynthesis.pending); },
  stop() { if (this.ok) speechSynthesis.cancel(); this.speaking = 0; },
};
if (Voice.ok) { Voice.load(); try { speechSynthesis.onvoiceschanged = () => Voice.load(); } catch (e) {} }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
