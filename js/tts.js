// HD voices: neural text-to-speech rendered to real audio inside the browser, so voice-over is
// heard in the preview AND recorded into exported videos. Each character gets a distinct voice,
// lines carry emotion (pace, pitch, loudness, whisper/shout treatment) and scenes are re-timed to
// the real length of every spoken line, so nothing is cut off and nothing drags.
import { VOICE_BY_ID } from './director.js';
import { tightenScene } from './pacing.js';

// ---------------------------------------------------------------- voice catalogue
// v = Kokoro voice, speed = speaking pace, rate = pitch (applied as playback rate, compensated so pace is kept),
// fx = post-processing character, gain = loudness trim
export const HD_PRESETS = {
  // the narrator carries the film, so it always gets one of the best-rated Kokoro voices
  narrator: { v: 'af_heart', speed: 1.04, rate: 1, label: 'Narrator — warm storyteller' },
  'narrator-male': { v: 'am_michael', speed: 1.04, rate: 1, label: 'Narrator — natural male' },
  'narrator-british': { v: 'bm_george', speed: 1.02, rate: 1, label: 'Narrator — British storyteller' },
  'narrator-warm': { v: 'af_heart', speed: 1.02, rate: 1, label: 'Narrator — warm & friendly' },
  'narrator-dark': { v: 'am_fenrir', speed: 0.97, rate: 0.96, fx: 'dark', label: 'Narrator — low & ominous' },
  'narrator-soft': { v: 'af_heart', speed: 0.98, rate: 0.99, label: 'Narrator — soft & intimate' },
  'narrator-bright': { v: 'af_bella', speed: 1.06, rate: 1.01, label: 'Narrator — bright storybook' },
  'narrator-epic': { v: 'am_fenrir', speed: 1.0, rate: 0.97, fx: 'hall', label: 'Narrator — epic trailer' },
  'narrator-kids': { v: 'af_bella', speed: 1.06, rate: 1.03, label: 'Narrator — kids TV' },
  'narrator-emma': { v: 'bf_emma', speed: 1.02, rate: 1, label: 'Narrator — British, gentle' },
  man: { v: 'am_michael', speed: 1.05, rate: 1, label: 'Man — natural' },
  'man-deep': { v: 'am_fenrir', speed: 1.02, rate: 0.96, label: 'Man — deep' },
  dad: { v: 'am_michael', speed: 1.04, rate: 0.99, label: 'Dad' },
  woman: { v: 'af_nicole', speed: 1.05, rate: 1, label: 'Woman — natural' },
  'warm-woman': { v: 'af_sarah', speed: 1.03, rate: 1, label: 'Woman — warm' },
  mom: { v: 'af_sarah', speed: 1.04, rate: 1.01, label: 'Mom' },
  boy: { v: 'am_puck', speed: 1.08, rate: 1.08, label: 'Young boy' },
  girl: { v: 'af_kore', speed: 1.08, rate: 1.08, label: 'Young girl' },
  baby: { v: 'af_bella', speed: 1.08, rate: 1.13, label: 'Toddler' },
  'teen-m': { v: 'am_puck', speed: 1.08, rate: 1.03, label: 'Teen boy' },
  'teen-f': { v: 'af_kore', speed: 1.08, rate: 1.03, label: 'Teen girl' },
  hero: { v: 'am_fenrir', speed: 1.05, rate: 0.99, label: 'Hero — bold' },
  'hero-f': { v: 'af_aoede', speed: 1.05, rate: 1, label: 'Heroine — bold' },
  old: { v: 'bm_george', speed: 0.93, rate: 0.96, label: 'Elderly man' },
  'old-woman': { v: 'bf_emma', speed: 0.93, rate: 0.97, label: 'Elderly woman' },
  witch: { v: 'bf_isabella', speed: 0.98, rate: 1.04, fx: 'eerie', label: 'Witch' },
  deep: { v: 'am_fenrir', speed: 0.98, rate: 0.92, label: 'Deep & quiet' },
  pirate: { v: 'bm_fable', speed: 1.05, rate: 0.95, label: 'Pirate' },
  king: { v: 'bm_george', speed: 0.98, rate: 0.94, fx: 'hall', label: 'King' },
  queen: { v: 'bf_emma', speed: 0.98, rate: 0.99, fx: 'hall', label: 'Queen' },
  princess: { v: 'af_bella', speed: 1.05, rate: 1.03, label: 'Princess' },
  alien: { v: 'am_puck', speed: 1.06, rate: 1.1, fx: 'alien', label: 'Alien' },
  robot: { v: 'am_michael', speed: 1.0, rate: 0.97, fx: 'robot', label: 'Robot' },
  zombie: { v: 'am_fenrir', speed: 0.86, rate: 0.86, fx: 'dark', label: 'Zombie' },
  skeleton: { v: 'bm_fable', speed: 1.05, rate: 1.06, fx: 'radio', label: 'Skeleton' },
  beast: { v: 'am_fenrir', speed: 0.94, rate: 0.86, fx: 'dark', label: 'Beast' },
  villain: { v: 'bm_george', speed: 0.94, rate: 0.93, label: 'Villain — slow & smooth' },
  monster: { v: 'am_fenrir', speed: 0.92, rate: 0.86, fx: 'dark', label: 'Monster' },
  dragon: { v: 'am_fenrir', speed: 0.94, rate: 0.86, fx: 'dragon', label: 'Dragon' },
  'dragon-small': { v: 'am_puck', speed: 1.06, rate: 1.06, label: 'Little dragon' },
  fairy: { v: 'af_bella', speed: 1.08, rate: 1.12, fx: 'sparkle', label: 'Fairy' },
  ogre: { v: 'am_fenrir', speed: 0.94, rate: 0.88, label: 'Ogre' },
  santa: { v: 'am_michael', speed: 0.98, rate: 0.95, label: 'Santa' },
  noir: { v: 'am_fenrir', speed: 0.98, rate: 0.97, fx: 'radio', label: 'Noir detective' },
  eerie: { v: 'af_kore', speed: 0.92, rate: 1.06, fx: 'eerie', label: 'Eerie girl' },
  demon: { v: 'am_fenrir', speed: 0.86, rate: 0.8, fx: 'demon', label: 'Demon / shadow' },
  'old-man': { v: 'bm_george', speed: 0.93, rate: 0.96, label: 'Elderly man' },
  fast: { v: 'am_puck', speed: 1.22, rate: 1.02, label: 'Fast talker' },
  'warm': { v: 'af_sarah', speed: 1.03, rate: 1, label: 'Warm' },
  wise: { v: 'bm_fable', speed: 0.96, rate: 0.97, label: 'Wise mentor' },
  cheeky: { v: 'am_puck', speed: 1.1, rate: 1.04, label: 'Cheeky sidekick' },
  confident: { v: 'af_nicole', speed: 1.06, rate: 0.99, label: 'Confident woman' },
  gentle: { v: 'af_heart', speed: 1.0, rate: 1.02, label: 'Gentle woman' },
};

// older preset ids from the speech-synthesis era map onto HD presets
const ALIAS = { 'narrator-soft': 'narrator-soft', child: 'girl', 'old-woman': 'old-woman', 'warm-woman': 'warm-woman', old: 'old' };
export const HD_PRESET_LIST = Object.entries(HD_PRESETS).map(([id, p]) => ({ id, name: p.label }));
const POOLS = { // best-rated voices first, so swaps never fall to a weak voice while a strong one is free
  m: ['am_michael', 'am_fenrir', 'am_puck', 'bm_george', 'bm_fable', 'am_liam', 'am_eric', 'bm_lewis', 'am_onyx', 'bm_daniel', 'am_echo', 'am_adam'],
  f: ['af_heart', 'af_bella', 'af_nicole', 'bf_emma', 'af_sarah', 'af_aoede', 'af_kore', 'bf_isabella', 'af_nova', 'af_alloy', 'af_sky', 'bf_alice', 'af_river', 'bf_lily', 'af_jessica'],
};
const GENDER_OF = (v) => (/^[ab]f_/.test(v) ? 'f' : 'm');

export function hdPreset(id) { return HD_PRESETS[id] || HD_PRESETS[ALIAS[id]] || null; }

// ---------------------------------------------------------------- engine (worker)
export const HD = {
  state: 'idle', progress: 0, error: '', worker: null, seq: 0, pending: new Map(), mem: new Map(), listeners: new Set(),
  supported() { return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined'; },
  emit() { for (const f of this.listeners) try { f(this); } catch (e) {} },
  on(f) { this.listeners.add(f); return () => this.listeners.delete(f); },
  device() { try { return localStorage.getItem('as.hdDevice') || 'wasm'; } catch (e) { return 'wasm'; } },
  async ensure() {
    if (this.state === 'ready') return true;
    if (!this.supported()) throw new Error('HD voices need a modern browser (Chrome, Edge, Safari 16.4+ or Firefox).');
    if (!this.worker) {
      this.worker = new Worker(new URL('./tts-worker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e) => this.onMsg(e.data);
      this.worker.onerror = (e) => { this.state = 'error'; this.error = e.message || 'Voice engine failed to start'; this.emit(); for (const p of this.pending.values()) p.rej(new Error(this.error)); this.pending.clear(); };
    }
    if (this.state !== 'loading') { this.state = 'loading'; this.emit(); }
    if (!this._ready) this._ready = new Promise((res, rej) => { this._res = res; this._rej = rej; this.worker.postMessage({ type: 'load', device: this.device() }); });
    return this._ready;
  },
  onMsg(m) {
    if (m.type === 'progress') { this.progress = m.total ? m.loaded / m.total : 0; this.emit(); return; }
    if (m.type === 'ready') { try { localStorage.setItem('as.hdUsed', '1'); } catch (e) {} this.state = 'ready'; this.progress = 1; this.emit(); this._res && this._res(true); return; }
    const p = this.pending.get(m.id);
    if (m.type === 'error') {
      if (p) { this.pending.delete(m.id); p.rej(new Error(m.message)); }
      else { this.state = 'error'; this.error = m.message; this.emit(); this._rej && this._rej(new Error(m.message)); this._ready = null; }
      return;
    }
    if (m.type === 'audio' && p) { this.pending.delete(m.id); p.res({ audio: m.audio, sr: m.sr }); }
  },
  raw(text, voice, speed) {
    const id = ++this.seq;
    return new Promise((res, rej) => { this.pending.set(id, { res, rej }); this.worker.postMessage({ type: 'gen', id, text, voice, speed, device: this.device() }); });
  },
  // Synthesize a line (cached in memory and in Cache Storage so re-renders and reloads are instant)
  async synth(text, voice, speed) {
    const key = cacheKey(text, voice, speed);
    if (this.mem.has(key)) return this.mem.get(key);
    let out = await fromCache(key);
    if (!out) {
      await this.ensure();
      const parts = splitLong(text);
      const chunks = [];
      let sr = 24000;
      for (const p of parts) { const r = await this.raw(p, voice, speed); sr = r.sr; chunks.push(trim(r.audio, sr)); chunks.push(new Float32Array(Math.round(sr * 0.1))); }
      chunks.pop();
      const len = chunks.reduce((a, c) => a + c.length, 0); const audio = new Float32Array(len); let o = 0; for (const c of chunks) { audio.set(c, o); o += c.length; }
      out = { audio, sr };
      toCache(key, out);
    }
    out.env = out.env || envelope(out.audio, out.sr);
    if (this.mem.size > 600) this.mem.delete(this.mem.keys().next().value);
    this.mem.set(key, out);
    return out;
  },
  peek(text, voice, speed) { return this.mem.get(cacheKey(text, voice, speed)) || null; },
  // pull previously rendered lines from Cache Storage into memory without starting the model
  async warm(text, voice, speed) {
    const key = cacheKey(text, voice, speed); if (this.mem.has(key)) return true;
    const out = await fromCache(key); if (!out) return false;
    out.env = out.env || envelope(out.audio, out.sr); this.mem.set(key, out); return true;
  },
};

function cacheKey(text, voice, speed) { return voice + '|' + (Math.round((speed || 1) * 100) / 100) + '|' + text; }
function splitLong(text) {
  if (text.length < 240) return [text];
  const s = text.match(/[^.!?…]+[.!?…]+["')\]]*\s*|[^.!?…]+$/g) || [text];
  const out = []; let cur = '';
  for (const x of s) { if ((cur + x).length > 220 && cur) { out.push(cur.trim()); cur = x; } else cur += x; }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
// remove leading/trailing silence so lines butt up naturally
function trim(a, sr) {
  const th = 0.012; let s = 0, e = a.length - 1;
  while (s < a.length && Math.abs(a[s]) < th) s++;
  while (e > s && Math.abs(a[e]) < th) e--;
  s = Math.max(0, s - Math.round(sr * 0.03)); e = Math.min(a.length, e + Math.round(sr * 0.09));
  return a.slice(s, e);
}
// loudness envelope at 30 fps for lip-sync
function envelope(a, sr) {
  const step = Math.round(sr / 30); const n = Math.ceil(a.length / step); const env = new Float32Array(n); let mx = 0.0001;
  for (let i = 0; i < n; i++) { let s = 0; const e = Math.min(a.length, (i + 1) * step); for (let j = i * step; j < e; j++) s += a[j] * a[j]; env[i] = Math.sqrt(s / Math.max(1, e - i * step)); mx = Math.max(mx, env[i]); }
  for (let i = 0; i < n; i++) env[i] = Math.min(1, env[i] / (mx * 0.7));
  return env;
}
const CACHE = 'storyframe-voices-v1';
async function fromCache(key) {
  try {
    if (!('caches' in self)) return null;
    const c = await caches.open(CACHE); const r = await c.match('https://voice.local/' + encodeURIComponent(key).slice(0, 1800));
    if (!r) return null;
    const sr = +r.headers.get('x-sr') || 24000; const buf = await r.arrayBuffer();
    return { audio: new Float32Array(buf), sr };
  } catch (e) { return null; }
}
async function toCache(key, out) {
  try {
    if (!('caches' in self)) return;
    const c = await caches.open(CACHE);
    await c.put('https://voice.local/' + encodeURIComponent(key).slice(0, 1800), new Response(out.audio.buffer.slice(0), { headers: { 'x-sr': String(out.sr), 'content-type': 'application/octet-stream' } }));
  } catch (e) {}
}

// ---------------------------------------------------------------- casting & delivery
function presetIdForCast(cm, presetForCast) {
  const d = (cm && cm.data) || {};
  if (d.voice && d.voice.hd) return d.voice.hd;
  const p = presetForCast(cm || {});
  return hdPreset(p) ? p : d.gender === 'f' ? 'woman' : 'man';
}
// Give every cast member a distinct voice (same preset base voice gets swapped for a close alternative)
export function castVoices(project, presetForCast) {
  const out = new Map(); const used = new Map();
  const narr = narratorPresetId(project); const nv = hdPreset(narr)?.v; if (nv) used.set(nv, 'narrator');
  for (const cm of project.cast || []) {
    const pid = presetIdForCast(cm, presetForCast); const P = { ...(hdPreset(pid) || HD_PRESETS.man) };
    const d = cm.data || {};
    if (d.voice && d.voice.hdVoice) P.v = d.voice.hdVoice;
    else if (used.has(P.v) && !P.fx) {
      const g = GENDER_OF(P.v); const pool = POOLS[g];
      const alt = pool.find((v) => !used.has(v)); if (alt) P.v = alt;
    }
    used.set(P.v, cm.id);
    if (d.voice && d.voice.hdSpeed) P.speed = d.voice.hdSpeed;
    if (d.voice && d.voice.hdPitch) P.rate = d.voice.hdPitch;
    out.set(cm.id, { ...P, preset: pid });
  }
  return out;
}
export function narratorPresetId(project) {
  const id = project.narratorVoice || (project.storyMeta && project.storyMeta.narratorVoice) || 'narrator';
  if (hdPreset(id)) return id;
  if (/dark/.test(id)) return 'narrator-dark';
  if (/soft/.test(id)) return 'narrator-soft';
  if (/bright/.test(id)) return 'narrator-bright';
  return 'narrator';
}
// Emotion → delivery. Kokoro reads punctuation for intonation; we add pace, pitch and loudness on top.
export function delivery(base, text, o = {}) {
  const d = { ...base, gain: base.gain || 1, fx: base.fx || null };
  const expr = o.expr || ''; const tone = o.tone || '';
  const excl = /!\s*["']?\s*$/.test(text) || /!{2,}/.test(text);
  if (tone === 'shout' || /[A-Z]{4,}/.test(text) && excl) { d.speed *= 1.06; d.rate *= 1.03; d.gain *= 1.22; d.fx = d.fx || 'shout'; }
  else if (tone === 'whisper') { d.speed *= 0.92; d.gain *= 0.75; d.fx = 'whisper'; }
  else if (excl) { d.speed *= 1.04; d.rate *= 1.015; d.gain *= 1.08; }
  if (/sad|crying|cry/.test(expr)) { d.speed *= 0.9; d.rate *= 0.98; d.gain *= 0.9; }
  if (/scared|afraid|fear/.test(expr)) { d.speed *= 1.08; d.rate *= 1.03; d.fx = d.fx || 'tremble'; }
  if (/angry/.test(expr)) { d.speed *= 1.03; d.gain *= 1.1; }
  if (/happy|excited|love/.test(expr)) { d.speed *= 1.03; d.rate *= 1.015; }
  if (/sleepy|tired/.test(expr)) { d.speed *= 0.85; d.gain *= 0.85; }
  if (o.pace) d.speed *= o.pace;
  d.speed = Math.max(0.6, Math.min(1.6, d.speed));
  // the line is generated at speed/rate then played back at rate, so pitch moves but pace stays as chosen
  d.genSpeed = Math.max(0.5, Math.min(2, d.speed / (d.rate || 1)));
  return d;
}
export function speakable(text) {
  let s = String(text || '').replace(/[*_#~`]/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
  s = s.replace(/^["']+|["']+$/g, '');
  s = s.replace(/\b(Mr|Mrs|Ms|Dr|St|Prof|Capt|Sgt|Lt|Mt|Jr|Sr)\./g, (m, a) => ({ Mr: 'Mister', Mrs: 'Missus', Ms: 'Miz', Dr: 'Doctor', St: 'Saint', Prof: 'Professor', Capt: 'Captain', Sgt: 'Sergeant', Lt: 'Lieutenant', Mt: 'Mount', Jr: 'Junior', Sr: 'Senior' })[a]);
  s = s.replace(/\s*&\s*/g, ' and ').replace(/\s*—\s*/g, ', ').replace(/\s+/g, ' ').trim();
  if (s && !/[.!?…]["')\]]*$/.test(s)) s += '.';
  return s;
}

// Every spoken line in a project, with the voice that should read it
const ATTRIB = /^(?:(?:the|a|an|his|her|their|my)\s+)?[\w'-]+(?:\s+[\w'-]+)?\s+(?:said|asked|replied|called|shouted|whispered|yelled|answered|cried|added|exclaimed|muttered|laughed|screamed|snapped|sighed)(?:\s+\w+ly)?\s*[.!?]$/i;
export function projectLines(project, presetForCast) {
  const cv = castVoices(project, presetForCast);
  const nBase = { ...HD_PRESETS[narratorPresetId(project)] };
  const pace = project.voiceSpeed || 1;
  const lines = [];
  (project.scenes || []).forEach((sc, si) => {
    if (project.narrate !== false) for (const n of sc.narration || []) {
      const text = speakable(n.text); if (!text) continue;
      // "she said." on its own after a voiced line is redundant once the character speaks for themselves
      if (project.dialogueVoices !== false && ATTRIB.test(text) && (sc.clips || []).some((c) => c.say)) continue;
      lines.push({ si, kind: 'narr', ref: n, text, d: delivery(nBase, text, { pace, tone: /whisper/.test(n.tone || '') ? 'whisper' : '' }) });
    }
    if (project.dialogueVoices !== false) for (const c of sc.clips || []) {
      if (!c.say) continue;
      const actor = (sc.actors || []).find((a) => a.id === c.actorId); const cm = actor && (project.cast || []).find((x) => x.id === actor.castId);
      const base = (cm && cv.get(cm.id)) || HD_PRESETS.man;
      const text = speakable(c.say); if (!text) continue;
      lines.push({ si, kind: 'say', ref: c, actorId: c.actorId, text, d: delivery(base, text, { pace, expr: c.expr, tone: c.tone || (c.motion === 'shout' ? 'shout' : '') }) });
    }
  });
  return lines;
}
export function lineAudio(line) { return HD.peek(line.text, line.d.v, line.d.genSpeed); }
export function lineSeconds(line) { const a = lineAudio(line); return a ? a.audio.length / a.sr / (line.d.rate || 1) : null; }

// Render every line (progress 0..1). Returns the list with audio attached.
export async function renderProjectVoices(project, presetForCast, onProgress, signal) {
  const lines = projectLines(project, presetForCast);
  await HD.ensure();
  let i = 0;
  for (const L of lines) {
    if (signal && signal.aborted) throw new Error('cancelled');
    await HD.synth(L.text, L.d.v, L.d.genSpeed);
    i++; onProgress && onProgress(i / lines.length, L);
  }
  return lines;
}
export function voicesReady(project, presetForCast) {
  if (HD.state !== 'ready' && !HD.mem.size) return false;
  const lines = projectLines(project, presetForCast);
  return lines.length > 0 && lines.every((l) => lineAudio(l));
}

// ---------------------------------------------------------------- timing: fit scenes to the real voice lengths
function shiftItems(scene, at, d) {
  const startKeys = [['clips', 'start', 'dur'], ['fx', 'start', 'dur'], ['cams', 'start', 'dur'], ['narration', 'start', 'dur'], ['sfx', 't'], ['lights', 't'], ['events', 't']];
  for (const [k, sk, dk] of startKeys) for (const it of scene[k] || []) {
    const s = it[sk] || 0;
    if (d >= 0) {
      if (s >= at - 1e-4) it[sk] = r2(s + d);
      else if (dk && s + (it[dk] || 0) > at + 1e-4) it[dk] = r2(it[dk] + d);
    } else {
      const cut = -d;
      if (s >= at + cut) it[sk] = r2(s - cut);
      else if (s >= at) { const lost = s - at; it[sk] = r2(at); if (dk) it[dk] = r2(Math.max(0.3, (it[dk] || 0) - (cut - lost))); }
      else if (dk && s + (it[dk] || 0) > at) it[dk] = r2(Math.max(0.3, it[dk] - Math.min(cut, s + it[dk] - at)));
    }
  }
  scene.dur = r2(Math.max(1, (scene.dur || 5) + d));
}
const r2 = (x) => Math.round(x * 100) / 100;
export function fitScenesToVoices(project, lines, { pad = 0.12, trimSlack = true } = {}) {
  const byScene = new Map();
  for (const L of lines) { const s = lineSeconds(L); if (s == null) continue; if (!byScene.has(L.si)) byScene.set(L.si, []); byScene.get(L.si).push({ L, s }); }
  let changed = 0;
  for (const [si, arr] of byScene) {
    const sc = project.scenes[si]; if (!sc) continue;
    arr.sort((a, b) => b.L.ref.start - a.L.ref.start); // latest first: edits never move earlier lines
    for (const { L, s } of arr) {
      const ref = L.ref; const win = ref.dur || 1; const need = s + pad;
      if (need > win + 0.05) { shiftItems(sc, ref.start + win, need - win); ref.dur = r2(need); changed++; }
      else if (trimSlack && win - need > 0.3) { const cut = Math.min(win - need - 0.08, win * 0.6); if (cut > 0.2) { shiftItems(sc, ref.start + need, -cut); ref.dur = r2(Math.max(need, ref.dur)); changed++; } }
      if (L.kind === 'say') ref.voiced = r2(s);
    }
    // the scene ends shortly after its last line or action
    let end = 1.2;
    for (const c of sc.clips || []) end = Math.max(end, c.start + Math.min(c.dur, c.say ? c.dur : c.dur));
    for (const n of sc.narration || []) end = Math.max(end, n.start + n.dur);
    for (const f of sc.fx || []) end = Math.max(end, Math.min(f.start + f.dur, f.start + 1.2));
    const want = r2(end + 0.35);
    if (Math.abs((sc.dur || 0) - want) > 0.05 && !sc.titleCard) { sc.dur = Math.max(want, 1.6); }
    tightenScene(sc);
  }
  project.voiceFit = Date.now();
  return changed;
}
