// Shared helpers for views: thumbnails, live previews, project creation.
import { renderCharacterThumb, drawCharacter, REST, dims } from '../rig.js';
import { renderFrame, worldSize, autoDuration, sceneStart, sceneDuration } from '../engine.js';
import { drawBackground, drawProp, GROUND, LOC_BY_ID } from '../world.js';
import { getMotion, poseAt } from '../motions.js';
import { parseStory } from '../parser.js';
import { App } from '../app.js';
import { uid, clone } from '../util.js';
import { Projects } from '../store.js';
import { thumbnail } from '../player.js';

export function charThumb(ch, w = 160, h = 180, expr = 'happy') {
  const c = document.createElement('canvas'); const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = w * dpr; c.height = h * dpr; c.style.width = '100%'; c.style.height = '100%'; c.className = 'thumb-cv';
  renderCharacterThumb(c, ch, REST, expr);
  // images may load later (head photos)
  if (ch.headImage) setTimeout(() => renderCharacterThumb(c, ch, REST, expr), 300);
  if (ch.sprite) for (const ms of [120, 500, 1500]) setTimeout(() => renderCharacterThumb(c, ch, REST, expr), ms);
  return c;
}

// Animates many small canvases efficiently; only visible ones redraw.
export class LiveCanvases {
  constructor() { this.items = new Set(); this.t0 = performance.now(); this.io = new IntersectionObserver((es) => es.forEach((e) => (e.target._vis = e.isIntersecting))); this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop); }
  add(canvas, draw) { canvas._draw = draw; canvas._vis = false; this.items.add(canvas); this.io.observe(canvas); requestAnimationFrame(() => { try { draw(0); } catch (e) {} }); }
  // only on-screen canvases animate, within a per-frame time budget (round-robin), at up to 30 fps — smooth on phones
  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    if (document.hidden || now - (this.lastF || 0) < 31) return; this.lastF = now;
    const t = (now - this.t0) / 1000; const vis = [];
    for (const c of this.items) { if (!c.isConnected) { this.items.delete(c); continue; } if (c._vis) vis.push(c); }
    if (!vis.length) return;
    const t0 = performance.now(); let k = 0; this.rr = (this.rr || 0) % vis.length;
    while (k < vis.length && performance.now() - t0 < 10) { const c = vis[(this.rr + k) % vis.length]; try { c._draw(t); } catch (e) {} k++; }
    this.rr += k;
  }
  destroy() { cancelAnimationFrame(this.raf); this.io.disconnect(); this.items.clear(); }
}

export function drawCharStage(canvas, ch, motionId, t, expr, opts = {}) {
  const ctx = canvas.getContext('2d'); const W = canvas.width, H = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
  if (opts.bg !== false) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, opts.bg1 || 'rgba(255,255,255,0.0)'); g.addColorStop(1, opts.bg2 || 'rgba(255,255,255,0.0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  const m = typeof motionId === 'object' ? motionId : getMotion(motionId || 'idle', App.motions);
  const pose = opts.pose || poseAt(m, t);
  const d = dims(ch);
  const tall = d.th + d.sh + d.to + d.nk + d.hr * 2.4 + 20;
  const s = Math.min((H * (opts.fill || 0.78)) / tall, W / 220) * (ch.species === 'dragon' ? 0.8 : 1);
  const gy = H * (opts.ground || 0.88);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(W / 2, gy + 2, 50 * s, 9 * s, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(W / 2 + (opts.dx || 0), gy); ctx.scale(s * (opts.facing || 1), s);
  if (ch.species === 'ghost') ctx.translate(0, -30 + Math.sin(t * 2) * 8);
  drawCharacter(ctx, ch, pose, { t, expr: expr || m.expr || 'neutral', talking: !!m.talking, itemOut: m.draws ? t % (m.dur || 1) > (m.dur || 1) * 0.5 || m.hold : m.armed, style: opts.style || 'cartoon', mouth: pose.mouth });
  ctx.restore();
  return { s, gy, ox: W / 2 + (opts.dx || 0) };
}

export function locThumb(canvas, bg, props = [], t = 0, style = 'cartoon') {
  const ctx = canvas.getContext('2d'); const W = 1600, H = 900; const k = canvas.width / W;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const cam = { x: W / 2, y: H / 2, zoom: 1 };
  drawBackground(ctx, { bg }, W, H, cam, t, style);
  const time = bg.time || LOC_BY_ID[bg.preset]?.time || 'day';
  for (const p of props) drawProp(ctx, p, W, H, t, time, style);
}

export function sceneThumb(canvas, project, index, t = null) {
  const sc = project.scenes[index]; if (!sc) return;
  const tt = t != null ? t : Math.min(sceneDuration(sc) * 0.55, 3);
  renderFrame(canvas, project, sceneStart(project, index) + tt, { customMotions: App.motions, transitions: false, noIntroFade: true });
}

export function buildProject(story, o = {}) {
  const parsed = parseStory(story, { characters: App.allCharacters(), title: o.title, byline: o.byline, titleCard: o.titleCard, genre: o.genre && o.genre !== 'auto' ? o.genre : undefined, locations: App.locs || [] });
  const st = parsed.story || {};
  const p = {
    id: uid('proj'), title: parsed.title, story, style: o.style || st.look || 'cartoon', aspect: o.aspect || '16:9',
    music: o.music !== false, musicTheme: o.musicTheme || 'auto', ambience: o.ambience !== false,
    captions: o.captions !== false, captionStyle: o.captionStyle || 'auto', bubbleStyle: o.bubbleStyle || 'auto',
    voices: o.voices !== false, narrate: o.narrate !== false, dialogueVoices: true, narratorVoice: o.narratorVoice || st.narratorVoice || 'narrator',
    genre: st.genre || 'adventure', storyProfile: st,
    cast: parsed.cast, scenes: parsed.scenes, createdAt: Date.now(), updatedAt: Date.now(), version: 2,
  };
  p.storyMeta = st;
  return { project: p, parsed };
}

export async function saveWithThumb(p) {
  p.thumb = thumbnail(p, null, App.motions);
  return Projects.save(p);
}

export function blankScene(project, preset = 'meadow') {
  return { id: uid('scene'), title: 'New scene', dur: 5, bg: { preset, time: null, weather: null }, actors: [], clips: [], fx: [], cams: [], props: [], transition: 'auto', filter: 'none', music: project && project.scenes && project.scenes[0] ? project.scenes[project.scenes.length - 1].music || 'adventure' : 'adventure', ambience: 'auto', caption: '' };
}
export function relayout(scene) { if (scene.autoDur !== false) scene.dur = autoDuration(scene); }
export { clone, uid };
