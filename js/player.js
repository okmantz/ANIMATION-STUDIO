// Real-time player: drives rendering, sound effects, music and voices; also handles exports.
import { renderFrame, totalDuration, locate, sceneDuration, worldSize, sceneStart, castMember, preloadProject } from './engine.js';
import { getMotion } from './motions.js';
import { AudioEngine, Voice } from './audio.js';
import { GifWriter } from './gif.js';

export const audio = new AudioEngine();
const FX_SFX = { explosion: 'boom', lightning: 'thunder', fireball: 'roar', sparkle: 'magic', confetti: 'pop', exclaim: 'pop', smoke: 'whoosh', shockwave: 'boom', fire: 'fire', speed: 'whoosh' };

export class Player {
  constructor(canvas, o = {}) {
    this.canvas = canvas; this.o = o; this.t = 0; this.playing = false; this.project = null; this.raf = 0;
    this.sound = o.sound !== false; this.voices = !!o.voices; this.loopScene = null; this.selected = null;
  }
  setProject(p, custom) { this.project = p; this.custom = custom || []; this.t = Math.min(this.t, this.duration()); this.draw(); preloadProject(p).then(() => { if (this.project === p && !this.playing) this.draw(); }); }
  duration() { if (!this.project) return 0; if (this.loopScene != null) return sceneDuration(this.project.scenes[this.loopScene]); return totalDuration(this.project); }
  draw() {
    if (!this.project) return;
    const o = { customMotions: this.custom, selected: this.selected, captions: this.o.captions };
    if (this.loopScene != null) { o.sceneIndex = this.loopScene; o.transitions = false; }
    const info = renderFrame(this.canvas, this.project, this.t, o);
    this.lastInfo = info;
    this.o.onFrame && this.o.onFrame(this.t, info);
  }
  play() {
    if (this.playing || !this.project) return;
    if (this.t >= this.duration() - 0.02) this.t = 0;
    this.playing = true; this.last = performance.now();
    if (this.sound) { audio.ensure(); this.updateMusic(true); }
    const loop = (now) => {
      if (!this.playing) return;
      const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
      const prev = this.t; this.t += dt;
      const dur = this.duration();
      if (this.t >= dur) {
        if (this.o.loop) { this.t = 0; } else { this.t = dur; this.draw(); this.pause(); this.o.onEnd && this.o.onEnd(); return; }
      }
      this.events(prev, this.t);
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
    this.o.onState && this.o.onState(true);
  }
  pause() { this.playing = false; cancelAnimationFrame(this.raf); audio.stopMusic(0.3); Voice.stop(); this.o.onState && this.o.onState(false); }
  toggle() { this.playing ? this.pause() : this.play(); }
  seek(t) { this.t = Math.max(0, Math.min(this.duration(), t)); Voice.stop(); this.draw(); if (this.playing) this.updateMusic(); }
  updateMusic(force) {
    if (!this.sound || !this.project) return;
    const idx = this.loopScene != null ? this.loopScene : locate(this.project, this.t).index;
    const sc = this.project.scenes[idx];
    const mood = this.project.music === false ? 'none' : sc.music || 'none';
    if (force || audio.mood !== mood) audio.playMood(mood);
  }
  events(a, b) {
    if (!this.project) return;
    const p = this.project;
    const la = this.loopScene != null ? { index: this.loopScene, t: a } : locate(p, a);
    const lb = this.loopScene != null ? { index: this.loopScene, t: b } : locate(p, b);
    if (la.index !== lb.index) this.updateMusic();
    const sc = p.scenes[lb.index]; const ta = la.index === lb.index ? la.t : -0.001, tb = lb.t;
    if (!this.sound && !this.voices) return;
    for (const c of sc.clips || []) {
      if (c.start > ta && c.start <= tb) {
        const m = getMotion(c.motion, this.custom);
        if (this.sound && m.sfx && m.sfx !== 'step') audio.sfx(m.sfx);
        if (this.voices && c.say) {
          const actor = sc.actors.find((x) => x.id === c.actorId); const cm = actor && castMember(p, actor.castId);
          Voice.speak(c.say, { ...(cm?.data?.voice || {}), name: cm?.name });
        }
      }
    }
    if (this.sound) for (const f of sc.fx || []) if (f.start > ta && f.start <= tb && FX_SFX[f.type]) audio.sfx(FX_SFX[f.type]);
    if (this.voices && sc.caption && this.project.narrate && 0.3 > ta && 0.3 <= tb) Voice.speak(sc.caption, { pitch: 1, rate: 1, name: 'narrator' });
  }
  destroy() { this.pause(); }
}

// ---------- exports ----------
export function pickVideoMime() {
  const cands = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  if (typeof MediaRecorder === 'undefined') return null;
  return cands.find((m) => MediaRecorder.isTypeSupported(m)) || null;
}

export async function exportVideo(project, { height = 720, fps = 30, sound = true, custom = [], onProgress, signal } = {}) {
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
    rec.onstop = () => { audio.stopMusic(0.1); resolve(new Blob(chunks, { type: mime.split(';')[0] })); };
    const dur = totalDuration(project);
    const p = new Player(c, { sound, voices: false, captions: project.captions !== false });
    p.setProject(project, custom);
    p.t = 0; p.draw();
    rec.start(250);
    const t0 = performance.now(); let prev = 0; let mood = null;
    const iv = setInterval(() => {
      if (signal && signal.aborted) { clearInterval(iv); rec.stop(); reject(new Error('cancelled')); return; }
      const t = Math.min(dur, (performance.now() - t0) / 1000);
      if (sound) { const idx = locate(project, t).index; const m = project.music === false ? 'none' : project.scenes[idx].music || 'none'; if (m !== mood) { mood = m; audio.playMood(m); } p.events(prev, t); }
      p.t = t; p.draw(); prev = t;
      onProgress && onProgress(t / dur);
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
