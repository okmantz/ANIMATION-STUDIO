// Real-time player: drives rendering, sound effects, music and voices; also handles exports.
import { renderFrame, totalDuration, locate, sceneDuration, worldSize, sceneStart, castMember, preloadProject } from './engine.js';
import { getMotion } from './motions.js';
import { AudioEngine, Voice, resolveTheme } from './audio.js';
import { presetForCast, VOICE_BY_ID } from './director.js';
import { GifWriter } from './gif.js';
import { HD, projectLines, lineAudio, renderProjectVoices, fitScenesToVoices } from './tts.js';

export const audio = new AudioEngine();
const FX_SFX = { explosion: 'boom', lightning: 'thunder', fireball: 'roar', sparkle: 'magic', confetti: 'pop', exclaim: 'pop', smoke: 'whoosh', shockwave: 'boom', fire: 'fire', speed: 'whoosh' };

export class Player {
  constructor(canvas, o = {}) {
    this.canvas = canvas; this.o = o; this.t = 0; this.playing = false; this.project = null; this.raf = 0;
    this.sound = o.sound !== false; this.voices = !!o.voices; this.loopScene = null; this.selected = null;
  }
  // ---- HD (neural) voices: every spoken line is a rendered buffer mixed through the audio graph
  hdMap() {
    const p = this.project; if (!p) return new Map();
    const sig = p.updated + '|' + (p.scenes || []).length + '|' + (p.narratorVoice || '') + '|' + (p.voiceSpeed || 1) + '|' + (p.cast || []).map((c) => c.id + (c.data && c.data.voice ? JSON.stringify(c.data.voice) : '')).join(',');
    if (this._hdSig !== sig) { this._hdSig = sig; this._hd = new Map(projectLines(p, presetForCast).map((L) => [L.ref, L])); }
    return this._hd;
  }
  hdOn() { return this.voices && this.project && this.project.hdVoices !== false; }
  playLine(L, offset = 0) {
    const a = lineAudio(L); if (!a) return false;
    const off = offset * (L.d.rate || 1);
    if (off >= a.audio.length / a.sr - 0.05) return true;
    const mx = this.project.mix || {};
    const pan = L.kind === 'say' ? this.actorPan(L.actorId) : 0;
    const h = audio.playVoice(a.audio, a.sr, { rate: L.d.rate, gain: L.d.gain, fx: L.d.fx, offset: off, volume: mx.voice ?? 1, pan });
    if (!h) return false;
    this.active = this.active || []; this.active.push({ h, L, env: a.env, t0: h.startedAt - offset, rate: 1 });
    return true;
  }
  actorPan(id) { const st = this.lastInfo && this.lastInfo.states && this.lastInfo.states.find((s) => s.actor && s.actor.id === id); return st ? (st.st.x - 0.5) * 0.8 : 0; }
  stopLines() { for (const v of this.active || []) v.h.stop(); this.active = []; }
  // mouth movement for whoever is talking (loudness of their line right now)
  voiceAmp(actorId) {
    if (!this.active || !this.active.length || !audio.ctx) return null;
    const now = audio.ctx.currentTime;
    for (const v of this.active) if (v.L.actorId === actorId) {
      const k = Math.floor((now - v.t0) * 30); if (k < 0) return 0; if (k >= v.env.length) continue; return v.env[k];
    }
    return null;
  }
  // when playback starts in the middle of a line, pick it up mid-sentence
  resumeLines() {
    if (!this.hdOn()) return; const m = this.hdMap(); const lc = this.loopScene != null ? { index: this.loopScene, t: this.t } : locate(this.project, this.t);
    const sc = this.project.scenes[lc.index]; if (!sc) return;
    for (const it of [...(sc.narration || []), ...(sc.clips || [])]) { const L = m.get(it); if (L && it.start < lc.t && lc.t < it.start + (it.dur || 1)) this.playLine(L, lc.t - it.start); }
  }
  // Make sure every line has studio-voice audio before playback: cached lines load instantly, new ones are
  // rendered once, and the scene timing is fitted to the real speech. Resolves true when timing changed.
  async prepareVoices(onProgress, signal) {
    const p = this.project; if (!p || p.hdVoices === false || p.voices === false || !HD.supported()) return false;
    const lines = projectLines(p, presetForCast); if (!lines.length) return false;
    let have = 0; for (const L of lines) { if (await HD.warm(L.text, L.d.v, L.d.genSpeed)) have++; }
    if (have < lines.length) {
      onProgress && onProgress(0, 'model');
      const off = HD.on((h) => { if (h.state === 'loading') onProgress && onProgress(h.progress || 0, 'model'); });
      try { await renderProjectVoices(p, presetForCast, (x) => onProgress && onProgress(x, 'voices'), signal); } finally { off(); }
    }
    const before = JSON.stringify((p.scenes || []).map((s) => s.dur));
    fitScenesToVoices(p, projectLines(p, presetForCast));
    this._hdSig = null;
    return before !== JSON.stringify((p.scenes || []).map((s) => s.dur));
  }
  setProject(p, custom) { this.project = p; this.custom = custom || []; this.t = Math.min(this.t, this.duration()); this.draw(); preloadProject(p).then(() => { if (this.project === p && !this.playing) this.draw(); }); }
  duration() { if (!this.project) return 0; if (this.loopScene != null) return sceneDuration(this.project.scenes[this.loopScene]); return totalDuration(this.project); }
  draw() {
    if (!this.project) return;
    const o = { customMotions: this.custom, selected: this.selected, captions: this.o.captions, voiceAmp: this.active && this.active.length ? (id) => this.voiceAmp(id) : null };
    if (this.loopScene != null) { o.sceneIndex = this.loopScene; o.transitions = false; }
    const info = renderFrame(this.canvas, this.project, this.t, o);
    this.lastInfo = info;
    this.o.onFrame && this.o.onFrame(this.t, info);
  }
  play() {
    if (this.playing || !this.project) return;
    if (this.t >= this.duration() - 0.02) this.t = 0;
    this.playing = true; this.last = performance.now();
    if (this.sound) { audio.ensure(); const mx = this.project.mix; if (mx) audio.setVolumes(mx.music ?? 0.55, mx.sfx ?? 0.85, mx.amb ?? 0.7); this.updateMusic(true); }
    if (this.voices) { audio.ensure(); this.resumeLines(); }
    const loop = (now) => {
      if (!this.playing) return;
      const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
      const prev = this.t;
      // hold the picture (briefly) while a voice is still finishing its line, so speech never gets cut off
      const hold = this.voices && this.speechEnd != null && this.t >= this.speechEnd && Voice.speaking > 0 && (this.held = (this.held || 0) + dt) < 2.2;
      if (!hold) { this.t += dt; if (!(Voice.speaking > 0)) { this.speechEnd = null; this.held = 0; } }
      const dur = this.duration();
      if (this.t >= dur) {
        if (this.o.loop) { this.t = 0; } else { this.t = dur; this.draw(); this.pause(); this.o.onEnd && this.o.onEnd(); return; }
      }
      this.events(prev, this.t);
      if (this.active && this.active.length && audio.ctx) { const now = audio.ctx.currentTime; this.active = this.active.filter((v) => now < v.h.startedAt + v.h.duration + 0.1); }
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
    this.o.onState && this.o.onState(true);
  }
  pause() { this.playing = false; cancelAnimationFrame(this.raf); audio.stopMusic(0.3); audio.stopAmbience(0.3); audio.setDuck(false); Voice.stop(); this.stopLines(); this.speechEnd = null; this.o.onState && this.o.onState(false); }
  toggle() { this.playing ? this.pause() : this.play(); }
  seek(t) { this.t = Math.max(0, Math.min(this.duration(), t)); Voice.stop(); this.stopLines(); this.speechEnd = null; this.draw(); if (this.playing) { this.updateMusic(); this.resumeLines(); } }
  updateMusic(force) {
    if (!this.sound || !this.project) return;
    const idx = this.loopScene != null ? this.loopScene : locate(this.project, this.t).index;
    const sc = this.project.scenes[idx];
    const mood = resolveTheme(sc, this.project);
    audio.setIntensity(sc.intensity ?? 0.5);
    if (force || audio.mood !== mood) audio.playMood(mood, sc.intensity);
    const amb = this.project.ambience === false ? 'none' : sc.ambienceOverride && sc.ambienceOverride !== 'auto' ? sc.ambienceOverride : sc.ambience || 'none';
    audio.playAmbience(amb);
  }
  voiceFor(cm) {
    const d = (cm && cm.data) || {}; const v = d.voice || {};
    const preset = presetForCast(cm || {});
    const P = VOICE_BY_ID[preset] || {};
    return { preset, pitch: v.pitch != null && v.preset ? v.pitch : P.pitch, rate: v.rate != null && v.preset ? v.rate : P.rate, voiceName: v.name || v.voiceName, key: 'c:' + (cm && cm.id), gender: P.gender || d.gender };
  }
  narratorVoice() {
    const p = this.project; const id = p.narratorVoice || (p.storyMeta && p.storyMeta.narratorVoice) || 'narrator';
    const P = VOICE_BY_ID[id] || VOICE_BY_ID.narrator;
    return { preset: id, pitch: P.pitch, rate: P.rate, voiceName: p.narratorVoiceName, key: 'narrator', gender: P.gender, speed: p.voiceSpeed || 1 };
  }
  say(text, v, end) {
    audio.setDuck(true);
    this.speechEnd = end;
    Voice.speak(text, v).then(() => { if (!Voice.speaking) audio.setDuck(false); });
  }
  events(a, b) {
    if (!this.project) return;
    const p = this.project;
    const la = this.loopScene != null ? { index: this.loopScene, t: a } : locate(p, a);
    const lb = this.loopScene != null ? { index: this.loopScene, t: b } : locate(p, b);
    if (la.index !== lb.index) this.updateMusic();
    const sc = p.scenes[lb.index]; const ta = la.index === lb.index ? la.t : -0.001, tb = lb.t;
    if (!this.sound && !this.voices) return;
    const narrate = this.voices && p.narrate !== false;
    // narration: one spoken line per narration window (or the whole caption for older projects)
    if (narrate) {
      if (sc.narration && sc.narration.length) { for (const n of sc.narration) if (n.start > ta && n.start <= tb) { const L = this.hdOn() && this.hdMap().get(n); if (!(L && this.playLine(L, tb - n.start)) && !this.noFallback) this.say(n.text, this.narratorVoice(), n.start + n.dur); } }
      else if (sc.caption && 0.3 > ta && 0.3 <= tb) this.say(sc.caption, this.narratorVoice(), null);
    }
    for (const c of sc.clips || []) {
      if (c.start > ta && c.start <= tb) {
        const m = getMotion(c.motion, this.custom);
        if (this.sound && m.sfx && m.sfx !== 'step' && !(sc.sfx && sc.sfx.length && p.storyMeta && ['horror', 'thriller', 'tragedy', 'romance', 'noir'].includes(p.storyMeta.genre))) audio.sfx(m.sfx);
        if (this.voices && c.say && p.dialogueVoices !== false) {
          const L = this.hdOn() && this.hdMap().get(c);
          if (L && this.playLine(L, tb - c.start)) continue;
          if (this.noFallback) continue;
          const actor = sc.actors.find((x) => x.id === c.actorId); const cm = actor && castMember(p, actor.castId);
          this.say(c.say, { ...this.voiceFor(cm), tone: c.tone || (c.motion === 'shout' ? 'shout' : null) }, c.start + c.dur);
        }
      }
    }
    if (this.sound) {
      for (const f of sc.fx || []) if (f.start > ta && f.start <= tb && FX_SFX[f.type]) audio.sfx(FX_SFX[f.type]);
      for (const x of sc.sfx || []) if (x.t > ta && x.t <= tb && p.sceneSfx !== false) audio.sfx(x.name, x.soft);
    }
  }
  destroy() { this.pause(); }
}

// ---------- exports ----------
export function pickVideoMime() {
  const cands = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  if (typeof MediaRecorder === 'undefined') return null;
  return cands.find((m) => MediaRecorder.isTypeSupported(m)) || null;
}

// voices: true → HD neural voices are rendered (once, cached), the timing is fitted to them on a copy of the
// project, and they are mixed into the recorded soundtrack. onProgress(x, phase) reports 'voices' then 'render'.
export async function exportVideo(project, { height = 720, fps = 30, sound = true, voices = true, custom = [], onProgress, signal } = {}) {
  let useVoices = false;
  if (sound && voices && project.hdVoices !== false && HD.supported() && (project.narrate !== false || project.dialogueVoices !== false)) {
    try {
      const lines = await renderProjectVoices(project, presetForCast, (x) => onProgress && onProgress(x, 'voices'), signal);
      if (lines.length) { project = JSON.parse(JSON.stringify(project)); fitScenesToVoices(project, projectLines(project, presetForCast)); useVoices = true; }
    } catch (e) { if (e && e.message === 'cancelled') throw e; console.warn('HD voices unavailable for export:', e); }
  }
  await preloadProject(project);
  return new Promise((resolve, reject) => {
    const mime = pickVideoMime();
    if (!mime) return reject(new Error('Video recording is not supported in this browser. Try Chrome, Edge or Safari 14.1+.'));
    const { W, H } = worldSize(project.aspect);
    const c = document.createElement('canvas'); c.height = height; c.width = Math.round((W / H) * height / 2) * 2;
    const stream = c.captureStream(fps);
    if (sound) { audio.ensure(); const dest = audio.streamDestination(); if (dest) dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr)); }
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: height >= 1080 ? 8e6 : 5e6 });
    const chunks = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => { audio.stopMusic(0.1); audio.stopAmbience(0.1); p.stopLines(); resolve(new Blob(chunks, { type: mime.split(';')[0] })); };
    const dur = totalDuration(project);
    const p = new Player(c, { sound, voices: useVoices, captions: project.captions !== false }); p.noFallback = true;
    p.setProject(project, custom);
    p.t = 0; p.draw();
    rec.start(250);
    const t0 = performance.now(); let prev = 0; let mood = null;
    const iv = setInterval(() => {
      if (signal && signal.aborted) { clearInterval(iv); rec.stop(); reject(new Error('cancelled')); return; }
      const t = Math.min(dur, (performance.now() - t0) / 1000);
      p.t = t; if (sound) { const idx = locate(project, t).index; if (idx !== mood) { mood = idx; p.updateMusic(); } p.events(prev, t); }
      p.t = t; p.draw(); prev = t;
      onProgress && onProgress(t / dur, 'render');
      if (t >= dur) { clearInterval(iv); setTimeout(() => rec.stop(), 300); }
    }, 1000 / fps);
  });
}

export async function exportGif(project, { width = 480, fps = 12, custom = [], onProgress, signal } = {}) {
  await preloadProject(project);
  const { W, H } = worldSize(project.aspect);
  const c = document.createElement('canvas'); c.width = width; c.height = Math.round((H / W) * width);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const dur = totalDuration(project); const n = Math.ceil(dur * fps);
  const gif = new GifWriter(c.width, c.height, Math.round(100 / fps));
  for (let i = 0; i < n; i++) {
    if (signal && signal.aborted) throw new Error('cancelled');
    renderFrame(c, project, i / fps, { customMotions: custom, captions: project.captions !== false });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    gif.addFrame(ctx.getImageData(0, 0, c.width, c.height).data);
    if (i % 3 === 0) { onProgress && onProgress(i / n); await new Promise((r) => setTimeout(r, 0)); }
  }
  return gif.finish();
}

export function snapshot(project, gt, { height = 1080, custom = [] } = {}) {
  const { W, H } = worldSize(project.aspect);
  const c = document.createElement('canvas'); c.height = height; c.width = Math.round((W / H) * height);
  renderFrame(c, project, gt, { customMotions: custom, noIntroFade: true });
  return new Promise((r) => c.toBlob(r, 'image/png'));
}

export function thumbnail(project, gt = null, custom = []) {
  const { W, H } = worldSize(project.aspect);
  const c = document.createElement('canvas'); c.width = 480; c.height = Math.round((H / W) * 480);
  const idx = project.scenes.length > 2 ? 1 : 0;
  const t = gt != null ? gt : sceneStart(project, idx) + Math.min(2.5, sceneDuration(project.scenes[idx] || { dur: 1 }) * 0.6);
  try { renderFrame(c, project, t, { customMotions: custom, noIntroFade: true, transitions: false }); return c.toDataURL('image/jpeg', 0.78); } catch (e) { console.warn(e); return ''; }
}
