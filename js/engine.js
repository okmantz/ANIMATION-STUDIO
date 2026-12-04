// Playback engine: evaluates a project at any time and renders frames to a canvas.
import { drawCharacter, REST, dims } from './rig.js';
import { getMotion, poseAt, blendPose } from './motions.js';
import { drawBackground, drawProp, drawEffect, drawWeather, camApply, GROUND, LOC_BY_ID, EFFECTS } from './world.js';
import { lerp, ease, clamp, rr, seeded, rgba } from './util.js';

export const ASPECTS = { '16:9': 16 / 9, '9:16': 9 / 16, '1:1': 1, '4:5': 4 / 5 };
export const STYLES = [
  { id: 'cartoon', name: 'Cartoon', desc: 'Bold, bright & bouncy' },
  { id: 'storybook', name: 'Storybook', desc: 'Warm, papery picture-book' },
  { id: 'anime', name: 'Anime', desc: 'Soft lines, cinematic glow' },
  { id: 'comic', name: 'Comic Book', desc: 'Inked lines & halftone' },
  { id: 'minimal', name: 'Minimal', desc: 'Flat shapes, no outlines' },
  { id: 'noir', name: 'Noir', desc: 'Black & white drama' },
  { id: 'neon', name: 'Neon Night', desc: 'Moody glow & vibrance' },
  { id: 'whiteboard', name: 'Whiteboard', desc: 'Explainer line-art' },
];
export const TRANSITIONS = ['cut', 'fade', 'crossfade', 'wipe', 'iris', 'slide'];
export const FILTERS = ['none', 'flashback', 'dream', 'vintage', 'night-vision', 'warm', 'cool'];
export const SHOTS = [
  { id: 'wide', name: 'Wide shot', icon: '🎬' }, { id: 'medium', name: 'Medium shot', icon: '🧍' }, { id: 'close', name: 'Close-up', icon: '🙂' },
  { id: 'extreme', name: 'Extreme close-up', icon: '👁️' }, { id: 'zoom-in', name: 'Slow zoom in', icon: '🔍' }, { id: 'zoom-out', name: 'Slow zoom out', icon: '🔭' },
  { id: 'pan-left', name: 'Pan left', icon: '⬅️' }, { id: 'pan-right', name: 'Pan right', icon: '➡️' }, { id: 'follow', name: 'Follow character', icon: '🎥' },
  { id: 'shake', name: 'Camera shake', icon: '💥' }, { id: 'low', name: 'Low dramatic angle', icon: '⤴️' },
];
export const TR = 0.6;
const BLEND = 0.25;

export function worldSize(aspect) { const a = ASPECTS[aspect] || 16 / 9; return { W: Math.round(900 * a), H: 900 }; }

export function sceneDuration(sc) { return Math.max(1, sc.dur || 5); }
export function autoDuration(sc) {
  let end = 2;
  for (const c of sc.clips || []) end = Math.max(end, c.start + c.dur);
  for (const f of sc.fx || []) end = Math.max(end, f.start + f.dur);
  for (const c of sc.cams || []) end = Math.max(end, c.start + c.dur);
  if (sc.titleCard) end = Math.max(end, 3);
  return Math.round((end + 0.8) * 10) / 10;
}
export function totalDuration(project) { return project.scenes.reduce((a, s) => a + sceneDuration(s), 0); }
export function locate(project, gt) {
  let acc = 0;
  for (let i = 0; i < project.scenes.length; i++) {
    const d = sceneDuration(project.scenes[i]);
    if (gt < acc + d || i === project.scenes.length - 1) return { index: i, t: clamp(gt - acc, 0, d), start: acc };
    acc += d;
  }
  return { index: 0, t: 0, start: 0 };
}
export function sceneStart(project, index) { let a = 0; for (let i = 0; i < index; i++) a += sceneDuration(project.scenes[i]); return a; }

export function castMember(project, castId) { return project.cast.find((c) => c.id === castId); }

// ---------- actor evaluation ----------
function actorClips(scene, actorId) { return (scene.clips || []).filter((c) => c.actorId === actorId).sort((a, b) => a.start - b.start); }

function rawPose(clips, t, custom) {
  let cur = null, last = null;
  for (const c of clips) { if (t >= c.start && t < c.start + c.dur) cur = c; if (c.start + c.dur <= t) last = c; }
  if (cur) { const m = getMotion(cur.motion, custom); return { pose: poseAt(m, (t - cur.start) * (cur.speed || 1)), clip: cur, m }; }
  if (last) { const m = getMotion(last.motion, custom); if (m.hold) return { pose: poseAt(m, 999), clip: null, m, held: last }; }
  return { pose: poseAt(getMotion('idle'), t), clip: null, m: null };
}

export function evalActor(scene, actor, t, custom) {
  const clips = actorClips(scene, actor.id);
  // position & facing
  let x = actor.x ?? 0.5, facing = actor.facing || 1, fscale = null;
  for (const c of clips) {
    const end = c.start + c.dur;
    if (c.facing && t >= c.start) facing = c.facing;
    if (c.toX != null && t >= c.start) {
      const from = x;
      if (Math.abs(c.toX - from) > 0.001 && !c.facing) facing = c.toX > from ? 1 : -1;
      if (t >= end) x = c.toX; else x = lerp(from, c.toX, smoothWalk((t - c.start) / c.dur));
    }
    const m = getMotion(c.motion, custom);
    if (m.turn && t >= c.start) {
      const p = clamp((t - c.start) / Math.min(c.dur, m.dur || 0.6), 0, 1);
      if (p >= 1) facing = -facing; else fscale = facing * Math.cos(p * Math.PI);
    }
  }
  // pose with blending at boundaries
  const r = rawPose(clips, t, custom);
  let pose = r.pose;
  let b = -1;
  for (const c of clips) { for (const e of [c.start, c.start + c.dur]) if (e <= t && e > b && e > 0) b = e; }
  if (b > 0 && t - b < BLEND) pose = blendPose(rawPose(clips, b - 0.001, custom).pose, pose, ease.inOut((t - b) / BLEND));
  const cur = r.clip; const m = r.m;
  let armed = false;
  for (const c of clips) { const mm = getMotion(c.motion, custom); if ((mm.draws && t >= c.start + c.dur * 0.5) || (mm.armed && t >= c.start)) armed = true; }
  const expr = (cur && cur.expr) || (m && m.expr && (cur || r.held) ? m.expr : null) || (r.held && r.held.expr) || actor.expr || 'neutral';
  const talking = cur ? !!(cur.say || m.talking) : false;
  return { x, facing: fscale != null ? fscale : facing, pose, expr, talking, armed, say: cur && cur.say ? cur.say : '', clip: cur, mouth: pose.mouth || 0 };
}
function smoothWalk(p) { // gentle ease at both ends but mostly constant speed
  const a = 0.12; if (p < a) return (p * p) / (2 * a * (1 - a)); if (p > 1 - a) return 1 - ((1 - p) * (1 - p)) / (2 * a * (1 - a)); return (p - a / 2) / (1 - a);
}

// ---------- camera ----------
function framing(shot, scene, t, c, states, W, H, project) {
  const gy = H * GROUND;
  const tgt = c && c.target ? states.find((s) => s.actor.id === c.target) : states[0];
  const ax = tgt ? tgt.st.x * W : W / 2;
  const hScale = tgt ? (tgt.actor.scale || 1) * (tgt.ch?.rig?.height || 1) : 1;
  const headY = gy - 205 * hScale + (tgt ? Math.min(0, tgt.st.pose.hipY || 0) * hScale : 0);
  const p = c ? clamp((t - c.start) / c.dur, 0, 1) : 0;
  switch (shot) {
    case 'medium': return { x: ax, y: gy - 150 * hScale, zoom: 1.6 };
    case 'close': return { x: ax, y: headY + 10, zoom: 2.4 };
    case 'extreme': return { x: ax + (tgt ? tgt.st.facing * 10 : 0), y: headY, zoom: 3.6 };
    case 'zoom-in': return { x: lerp(W / 2, ax, ease.inOut(p)), y: lerp(H / 2, gy - 150 * hScale, ease.inOut(p)), zoom: lerp(1, 1.7, ease.inOut(p)) };
    case 'zoom-out': return { x: lerp(ax, W / 2, ease.inOut(p)), y: lerp(gy - 150 * hScale, H / 2, ease.inOut(p)), zoom: lerp(1.8, 1, ease.inOut(p)) };
    case 'pan-left': return { x: lerp(W * 0.68, W * 0.32, ease.inOut(p)), y: H * 0.55, zoom: 1.35 };
    case 'pan-right': return { x: lerp(W * 0.32, W * 0.68, ease.inOut(p)), y: H * 0.55, zoom: 1.35 };
    case 'follow': return { x: ax, y: gy - 160 * hScale, zoom: 1.5 };
    case 'low': return { x: ax, y: gy - 60, zoom: 1.5 };
    default: return { x: W / 2, y: H / 2, zoom: 1 };
  }
}
export function evalCamera(scene, t, states, W, H, project) {
  const cams = (scene.cams || []).filter((c) => c.shot !== 'shake').sort((a, b) => a.start - b.start);
  let cur = null, prev = null;
  for (const c of cams) { if (c.start <= t) { prev = cur; cur = c; } }
  let f = cur ? framing(cur.shot, scene, t, cur, states, W, H, project) : framing(scene.shot || 'wide', scene, t, null, states, W, H, project);
  if (cur && t - cur.start < (cur.ease ?? 0.5) && cur.cut !== true) {
    const pf = prev ? framing(prev.shot, scene, cur.start, prev, states, W, H, project) : framing(scene.shot || 'wide', scene, 0, null, states, W, H, project);
    const k = ease.inOut((t - cur.start) / (cur.ease ?? 0.5));
    f = { x: lerp(pf.x, f.x, k), y: lerp(pf.y, f.y, k), zoom: lerp(pf.zoom, f.zoom, k) };
  }
  // clamp inside world
  const z = Math.max(1, f.zoom);
  f.zoom = z;
  f.x = clamp(f.x, W / (2 * z), W - W / (2 * z));
  f.y = clamp(f.y, H / (2 * z), H - H / (2 * z));
  // shake
  let amp = 0;
  for (const c of scene.cams || []) if (c.shot === 'shake' && t >= c.start && t < c.start + c.dur) amp = Math.max(amp, 16 * (1 - (t - c.start) / c.dur));
  if (amp) { f.x += Math.sin(t * 63) * amp; f.y += Math.cos(t * 51) * amp * 0.7; }
  return f;
}

// ---------- rendering ----------
const buffers = {};
function buffer(key, w, h) {
  let b = buffers[key];
  if (!b) { b = buffers[key] = document.createElement('canvas'); }
  if (b.width !== w || b.height !== h) { b.width = w; b.height = h; }
  return b;
}

export function getChar(project, actor) {
  const cm = castMember(project, actor.castId);
  return cm ? cm.data : null;
}

export function sceneStates(project, scene, t, custom) {
  return (scene.actors || []).map((a) => ({ actor: a, ch: getChar(project, a), st: evalActor(scene, a, t, custom) })).filter((s) => s.ch);
}

// Renders a scene at local time t into ctx (already scaled to W x H design units)
export function renderScene(ctx, project, scene, t, o = {}) {
  const { W, H } = worldSize(project.aspect);
  const style = project.style || 'cartoon';
  const custom = o.customMotions;
  const states = sceneStates(project, scene, t, custom);
  const cam = evalCamera(scene, t, states, W, H, project);
  const loc = LOC_BY_ID[scene.bg?.preset] || {};
  const time = scene.bg?.time || loc.time || 'day';
  ctx.save();
  drawBackground(ctx, scene, W, H, cam, t, style);
  ctx.save(); camApply(ctx, cam, W, H, 1);
  const props = scene.props || [];
  for (const p of props.filter((p) => !p.front)) { drawProp(ctx, p, W, H, t, time, style); if (o.selected === p.id) selBox(ctx, p.x * W - 80 * (p.s || 1), (p.y ?? GROUND) * H - 200 * (p.s || 1), 160 * (p.s || 1), 200 * (p.s || 1)); }
  const sorted = [...states].sort((a, b) => (a.actor.layer || 0) - (b.actor.layer || 0));
  const gy = H * GROUND;
  for (const s of sorted) {
    const sc = (s.actor.scale || 1) * (s.ch.rig?.height || 1) * (project.aspect === '9:16' ? 0.9 : 1);
    const x = s.st.x * W;
    const lift = Math.min(0, s.st.pose.hipY || 0);
    if (s.ch.species !== 'ghost') {
      ctx.fillStyle = rgba('#000000', 0.18 * clamp(1 + lift / 200, 0.3, 1)); ctx.beginPath(); ctx.ellipse(x, gy + 4, 46 * sc * clamp(1 + lift / 300, 0.5, 1) * (s.ch.species === 'dragon' ? 1.8 : 1), 9 * sc, 0, 0, 7); ctx.fill();
    }
    ctx.save(); ctx.translate(x, gy + (s.actor.y || 0)); ctx.scale(sc * s.st.facing, sc);
    if (s.ch.species === 'ghost') ctx.translate(0, -30 + Math.sin(t * 2) * 8);
    drawCharacter(ctx, s.ch, s.st.pose, { t: t + (s.actor.x || 0) * 10, expr: s.st.expr, talking: s.st.talking, itemOut: s.st.armed, style, mouth: s.st.mouth });
    ctx.restore();
    if (o.selected === s.actor.id) selBox(ctx, x - 70 * sc, gy - 270 * sc + lift * sc, 140 * sc, 280 * sc);
  }
  for (const p of props.filter((p) => p.front)) drawProp(ctx, p, W, H, t, time, style);
  // world effects
  for (const f of scene.fx || []) {
    if (t < f.start || t > f.start + f.dur) continue;
    let fx = (f.x ?? 0.5) * W, fy = (f.y ?? 0.6) * H, dir = 1;
    if (f.actorId) {
      const s = states.find((s) => s.actor.id === f.actorId);
      if (s) {
        const sc = (s.actor.scale || 1) * (s.ch.rig?.height || 1); dir = Math.sign(s.st.facing) || 1;
        const lift = (s.st.pose.hipY || 0) * sc;
        fx = s.st.x * W; fy = gy - 210 * sc + lift;
        if (f.type === 'fireball') { fx += dir * 70 * sc; fy += 30 * sc; }
        if (['fire', 'smoke', 'explosion', 'shockwave', 'lightning', 'glow'].includes(f.type)) fy = gy + (f.type === 'smoke' ? -40 : 0);
        if (f.type === 'sparkle') { fx += dir * 70 * sc; fy += 70 * sc; }
        if (['exclaim', 'question', 'anger', 'dizzy', 'zzz', 'notes', 'hearts'].includes(f.type)) fy -= 50 * sc;
      }
    }
    drawEffect(ctx, f.type, (t - f.start) / f.dur, t - f.start, fx, fy, f.s || 1, dir);
    if (o.selected === f.id) selBox(ctx, fx - 60, fy - 60, 120, 120);
  }
  ctx.restore();
  drawWeather(ctx, scene.bg?.weather ?? loc.weather, W, H, t);
  // filters & style grading
  grade(ctx, W, H, scene.filter, style, t);
  // speech bubbles (screen space)
  if (o.bubbles !== false) for (const s of states) if (s.st.say) {
    const sc = (s.actor.scale || 1) * (s.ch.rig?.height || 1);
    const wx = s.st.x * W, wy = gy - 250 * sc + Math.min(0, s.st.pose.hipY || 0) * sc;
    const sx = (wx - cam.x) * cam.zoom + W / 2, sy = (wy - cam.y) * cam.zoom + H / 2;
    const clip = s.st.clip; const p = clip ? (t - clip.start) / clip.dur : 1;
    bubble(ctx, s.st.say, sx, sy, W, H, p, style);
  }
  if (scene.titleCard) titleCard(ctx, scene.titleCard, W, H, t, sceneDuration(scene), style);
  if (o.captions !== false && project.captions !== false && scene.caption) caption(ctx, scene.caption, W, H, t, sceneDuration(scene));
  ctx.restore();
  return { cam, states, W, H };
}

function selBox(ctx, x, y, w, h) {
  ctx.save(); ctx.setLineDash([10, 8]); ctx.lineWidth = 3; ctx.strokeStyle = '#ff7a59';
  rr(ctx, x, y, w, h, 14); ctx.stroke(); ctx.restore();
}

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/); const lines = []; let line = '';
  for (const w of words) { const test = line ? line + ' ' + w : w; if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test; }
  if (line) lines.push(line); return lines;
}

function bubble(ctx, text, x, y, W, H, p, style) {
  ctx.save();
  const fs = Math.round(H * 0.034);
  ctx.font = `700 ${fs}px "Bricolage Grotesque", "Inter", system-ui, sans-serif`;
  const shown = text.slice(0, Math.max(1, Math.ceil(text.length * Math.min(1, p * 2.2))));
  const lines = wrap(ctx, text, W * 0.36).slice(0, 4);
  const shownLines = wrap(ctx, shown, W * 0.36).slice(0, 4);
  const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + fs * 1.4;
  const bh = lines.length * fs * 1.25 + fs * 0.9;
  let bx = clamp(x - bw / 2, 16, W - bw - 16), by = clamp(y - bh - 24, 16, H - bh - 60);
  const pop = ease.back(Math.min(1, p * 8));
  ctx.translate(x, by + bh); ctx.scale(pop, pop); ctx.translate(-x, -(by + bh));
  const dark = style === 'noir' || style === 'neon';
  ctx.fillStyle = dark ? '#101018' : '#ffffff'; ctx.strokeStyle = dark ? '#ffffff' : '#1d1b26'; ctx.lineWidth = 3.5;
  rr(ctx, bx, by, bw, bh, fs * 0.8); ctx.fill(); ctx.stroke();
  const tx = clamp(x, bx + 24, bx + bw - 24);
  ctx.beginPath(); ctx.moveTo(tx - 12, by + bh - 2); ctx.lineTo(x, Math.min(y + 4, by + bh + 26)); ctx.lineTo(tx + 12, by + bh - 2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(tx - 12, by + bh); ctx.lineTo(x, Math.min(y + 4, by + bh + 26)); ctx.lineTo(tx + 12, by + bh); ctx.stroke();
  ctx.fillStyle = dark ? '#f4f4f8' : '#1d1b26'; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  shownLines.forEach((l, i) => ctx.fillText(l, bx + fs * 0.7, by + fs * 0.45 + i * fs * 1.25));
  ctx.restore();
}

function caption(ctx, text, W, H, t, dur) {
  ctx.save();
  const fs = Math.round(H * 0.033);
  ctx.font = `600 ${fs}px "Inter", system-ui, sans-serif`;
  const lines = wrap(ctx, text, W * 0.8).slice(0, 3);
  const a = clamp(Math.min(t / 0.4, (dur - t) / 0.4), 0, 1);
  const bh = lines.length * fs * 1.35 + fs * 0.8;
  const maxw = Math.max(...lines.map((l) => ctx.measureText(l).width));
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(8,8,14,.62)'; rr(ctx, W / 2 - maxw / 2 - fs, H - bh - fs * 0.9, maxw + fs * 2, bh, fs * 0.5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, W / 2, H - bh - fs * 0.9 + fs * 0.4 + i * fs * 1.35));
  ctx.restore();
}

function titleCard(ctx, tc, W, H, t, dur, style) {
  ctx.save();
  const a = clamp(Math.min(t / 0.8, (dur - t) / 0.6), 0, 1);
  ctx.fillStyle = `rgba(6,6,12,${0.45 * a})`; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const fs = Math.min(W * 0.085, H * 0.11);
  ctx.font = `800 ${fs}px "Bricolage Grotesque", system-ui, sans-serif`;
  const lines = wrap(ctx, tc.text || '', W * 0.84).slice(0, 3);
  const y0 = H / 2 - (lines.length - 1) * fs * 0.55 - (tc.sub ? fs * 0.3 : 0) + (1 - ease.out(Math.min(1, t / 1))) * 30;
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24; ctx.fillStyle = '#ffffff';
  lines.forEach((l, i) => ctx.fillText(l, W / 2, y0 + i * fs * 1.1));
  if (tc.sub) { ctx.shadowBlur = 0; ctx.font = `500 ${fs * 0.32}px "Inter", system-ui, sans-serif`; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText(tc.sub, W / 2, y0 + lines.length * fs * 1.1 + fs * 0.05); }
  ctx.restore();
}

function grade(ctx, W, H, filter, style, t) {
  ctx.save();
  const comp = (op, fill, a = 1) => { ctx.globalCompositeOperation = op; ctx.globalAlpha = a; ctx.fillStyle = fill; ctx.fillRect(0, 0, W, H); };
  if (style === 'noir' || filter === 'night-vision') comp('saturation', '#808080', 1);
  if (style === 'noir') { comp('soft-light', '#000000', 0.35); }
  if (style === 'whiteboard') { comp('saturation', '#808080', 0.92); comp('screen', '#ffffff', 0.12); }
  if (style === 'storybook') { comp('multiply', '#f4e3c3', 0.35); paper(ctx, W, H); }
  if (style === 'anime') { comp('soft-light', '#ffd9f0', 0.28); comp('screen', '#7aa6ff', 0.05); }
  if (style === 'neon') { comp('multiply', '#3a2a7a', 0.45); comp('screen', '#ff3cac', 0.08); comp('saturation', 'hsl(0,100%,50%)', 0.25); }
  if (style === 'comic') { halftone(ctx, W, H); comp('saturation', 'hsl(0,100%,50%)', 0.15); }
  if (filter === 'flashback') { comp('saturation', '#808080', 1); comp('color', '#a7794a', 0.55); }
  if (filter === 'vintage') { comp('multiply', '#ffd9a0', 0.3); comp('saturation', '#808080', 0.4); }
  if (filter === 'warm') comp('soft-light', '#ff9a3c', 0.35);
  if (filter === 'cool') comp('soft-light', '#3c8cff', 0.35);
  if (filter === 'night-vision') comp('color', '#36ff6a', 0.85);
  if (filter === 'dream') { comp('screen', '#ffb0e0', 0.18); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  // vignette
  const strong = filter === 'flashback' || filter === 'dream' || filter === 'vintage' || style === 'noir';
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${strong ? 0.55 : 0.22})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (filter === 'dream') { ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}
let paperPat = null, halfPat = null;
function paper(ctx, W, H) {
  if (!paperPat) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const R = seeded(3); for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(90,60,30,${R() * 0.06})`; x.fillRect(R() * 128, R() * 128, 1.5, 1.5); } paperPat = ctx.createPattern(c, 'repeat'); }
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 1; ctx.fillStyle = paperPat; ctx.fillRect(0, 0, W, H);
}
function halftone(ctx, W, H) {
  if (!halfPat) { const c = document.createElement('canvas'); c.width = c.height = 10; const x = c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,.09)'; x.beginPath(); x.arc(5, 5, 2, 0, 7); x.fill(); halfPat = ctx.createPattern(c, 'repeat'); }
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 1; ctx.fillStyle = halfPat; ctx.fillRect(0, 0, W, H);
}

// Render the whole movie at global time gt into a canvas (any pixel size).
export function renderFrame(canvas, project, gt, o = {}) {
  const ctx = canvas.getContext('2d');
  const { W, H } = worldSize(project.aspect);
  const k = canvas.width / W;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  if (!project.scenes.length) { ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H); return null; }
  const loc = o.sceneIndex != null ? { index: o.sceneIndex, t: gt } : locate(project, gt);
  const scene = project.scenes[loc.index];
  const info = renderScene(ctx, project, scene, loc.t, o);
  const tr = scene.transition || 'fade';
  if (loc.index > 0 && loc.t < TR && tr !== 'cut' && o.transitions !== false) {
    const p = ease.inOut(loc.t / TR);
    if (tr === 'fade') { ctx.fillStyle = `rgba(0,0,0,${1 - p})`; ctx.fillRect(0, 0, W, H); }
    else {
      const prev = project.scenes[loc.index - 1];
      const b = buffer('prev', canvas.width, canvas.height); const bctx = b.getContext('2d');
      bctx.setTransform(k, 0, 0, k, 0, 0); renderScene(bctx, project, prev, sceneDuration(prev) - 0.001, { ...o, selected: null });
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      const cw = canvas.width, ch = canvas.height;
      if (tr === 'crossfade') { ctx.globalAlpha = 1 - p; ctx.drawImage(b, 0, 0); }
      else if (tr === 'wipe') { ctx.beginPath(); ctx.rect(cw * p, 0, cw * (1 - p), ch); ctx.clip(); ctx.drawImage(b, 0, 0); }
      else if (tr === 'slide') { ctx.drawImage(b, -cw * p, 0); }
      else if (tr === 'iris') { ctx.beginPath(); ctx.rect(0, 0, cw, ch); ctx.arc(cw / 2, ch / 2, Math.hypot(cw, ch) * 0.55 * p, 0, 7, true); ctx.clip('evenodd'); ctx.drawImage(b, 0, 0); }
      ctx.restore();
    }
  }
  if (loc.index === 0 && loc.t < 0.4 && o.transitions !== false && !o.noIntroFade) { ctx.fillStyle = `rgba(0,0,0,${1 - loc.t / 0.4})`; ctx.fillRect(0, 0, W, H); }
  return { ...info, index: loc.index, t: loc.t };
}

// Convert a point in design space to world space for the given camera
export function screenToWorld(cam, W, H, sx, sy) { return { x: (sx - W / 2) / cam.zoom + cam.x, y: (sy - H / 2) / cam.zoom + cam.y }; }

export function hitTest(project, scene, t, sx, sy, custom) {
  const { W, H } = worldSize(project.aspect);
  const states = sceneStates(project, scene, t, custom);
  const cam = evalCamera(scene, t, states, W, H, project);
  const w = screenToWorld(cam, W, H, sx, sy);
  const gy = H * GROUND;
  const hits = [];
  for (const s of states) {
    const sc = (s.actor.scale || 1) * (s.ch.rig?.height || 1);
    const x = s.st.x * W; const lift = Math.min(0, s.st.pose.hipY || 0) * sc;
    if (Math.abs(w.x - x) < 65 * sc && w.y < gy + 10 && w.y > gy - 270 * sc + lift) hits.push({ kind: 'actor', id: s.actor.id, layer: 10 + (s.actor.layer || 0) });
  }
  for (const p of scene.props || []) {
    const s = p.s || 1; const px = p.x * W, py = (p.y ?? GROUND) * H;
    if (Math.abs(w.x - px) < 90 * s && w.y < py + 10 && w.y > py - 220 * s) hits.push({ kind: 'prop', id: p.id, layer: p.front ? 20 : 0 });
  }
  hits.sort((a, b) => b.layer - a.layer);
  return { hit: hits[0] || null, world: w, cam, W, H };
}

export { EFFECTS, dims, REST };
