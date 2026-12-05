// Playback engine: evaluates a project at any time and renders frames to a canvas.
import { drawCharacter, REST, dims } from './rig.js';
import { getMotion, poseAt, blendPose } from './motions.js';
import { drawCaption, drawBubble, resolveCaptionStyle, resolveBubbleStyle } from './captions.js';
import { drawBackground, drawProp, drawEffect, drawWeather, camApply, GROUND, LOC_BY_ID, EFFECTS } from './world.js';
import { lerp, ease, clamp, rr, seeded, rgba, loadImage } from './util.js';

export const ASPECTS = { '16:9': 16 / 9, '9:16': 9 / 16, '1:1': 1, '4:5': 4 / 5 };
import { STYLES as STYLE_LIST, TRANSITIONS as TRANSITION_LIST, TRANSITION_BY_ID, FILTERS as FILTER_LIST, profile, cueTransition } from './styles.js';
export const STYLES = STYLE_LIST;
export const TRANSITIONS = TRANSITION_LIST; // [{ id, name, feel, dur }]
export const FILTERS = FILTER_LIST; // [{ id, name }]
export { TRANSITION_BY_ID, profile };
export const SHOTS = [
  { id: 'wide', name: 'Wide shot', icon: '🎬' }, { id: 'medium', name: 'Medium shot', icon: '🧍' }, { id: 'close', name: 'Close-up', icon: '🙂' },
  { id: 'extreme', name: 'Extreme close-up', icon: '👁️' }, { id: 'zoom-in', name: 'Slow zoom in', icon: '🔍' }, { id: 'zoom-out', name: 'Slow zoom out', icon: '🔭' },
  { id: 'pan-left', name: 'Pan left', icon: '⬅️' }, { id: 'pan-right', name: 'Pan right', icon: '➡️' }, { id: 'follow', name: 'Follow character', icon: '🎥' },
  { id: 'shake', name: 'Camera shake', icon: '💥' }, { id: 'low', name: 'Low dramatic angle', icon: '⤴️' },
  { id: 'establish', name: 'Establishing drift', icon: '🌄' }, { id: 'two-shot', name: 'Two-shot', icon: '👥' }, { id: 'ots', name: 'Over the shoulder', icon: '🗣️' },
  { id: 'dolly-in', name: 'Dolly push-in', icon: '🎯' }, { id: 'crane', name: 'Crane down', icon: '🏗️' }, { id: 'dutch', name: 'Dutch angle', icon: '📐' },
  { id: 'arc', name: 'Arc around', icon: '🌀' }, { id: 'reaction', name: 'Reaction close-up', icon: '😮' },
];
export const TR = 0.6;
const HIT_MOTIONS = { punch: 0.42, kick: 0.45, slash: 0.4, fall: 0.55, block: 0.3, push: 0.5, roar: 0.3, cast: 0.55, land: 0.1 };
const POW = ['POW!', 'BAM!', 'WHAM!', 'KRAK!', 'THWACK!', 'BOOM!', 'ZAP!', 'SMASH!'];
function sceneHits(scene) {
  const out = [];
  for (const c of scene.clips || []) { const k = HIT_MOTIONS[c.motion]; if (k != null) out.push({ t: c.start + c.dur * k, actorId: c.actorId, motion: c.motion, id: c.id || c.start }); }
  return out;
}
// The transition a scene enters with: explicit id, else the style's signature transition.
export function sceneTransition(project, scene) {
  const S = profile(project.style);
  const auto = !scene.transition || scene.transition === 'auto';
  const cued = auto && scene.cue ? cueTransition(scene.cue, project.style) : null;
  if (cued) return { id: cued.id, dur: scene.transDur != null ? scene.transDur : cued.dur };
  let id = auto ? S.transition : scene.transition;
  if (!TRANSITION_BY_ID[id]) id = 'crossfade';
  const def = TRANSITION_BY_ID[id];
  const dur = scene.transDur != null ? scene.transDur : id === S.transition ? S.transDur : def.dur;
  return { id, dur: Math.max(0, dur) };
}
const BLEND = 0.25;

export function worldSize(aspect) { const a = ASPECTS[aspect] || 16 / 9; return { W: Math.round(900 * a), H: 900 }; }

export function sceneDuration(sc) { return Math.max(1, sc.dur || 5); }
export function autoDuration(sc) {
  let end = 2;
  for (const c of sc.clips || []) end = Math.max(end, c.start + c.dur);
  for (const f of sc.fx || []) end = Math.max(end, f.start + f.dur);
  for (const c of sc.cams || []) end = Math.max(end, c.start + c.dur);
  for (const n of sc.narration || []) end = Math.max(end, n.start + n.dur);
  if (sc.titleCard) end = Math.max(end, 3);
  return Math.round((end + 0.45) * 10) / 10;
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
  const hScale = tgt ? (tgt.actor.scale || 1) * (tgt.ch?.rig?.height || 1) * spriteBoost(tgt.ch) : 1;
  const headY = gy - 205 * hScale + (tgt ? Math.min(0, tgt.st.pose.hipY || 0) * hScale : 0);
  const p = c ? clamp((t - c.start) / c.dur, 0, 1) : 0;
  // look-room: the subject sits a little off-centre with space in the direction they face (rule of thirds)
  const face = tgt ? Math.sign(tgt.st.facing) || 1 : 0;
  const room = (z) => face * (W / z) * 0.1;
  const others = tgt ? states.filter((s) => s !== tgt) : [];
  const near = others.length ? others.reduce((a, b) => (Math.abs(b.st.x - tgt.st.x) < Math.abs(a.st.x - tgt.st.x) ? b : a)) : null;
  switch (shot) {
    case 'medium': return { x: ax + room(1.6), y: gy - 150 * hScale, zoom: 1.6 };
    case 'close': return { x: ax + room(2.4), y: headY + 10, zoom: 2.4 };
    case 'extreme': return { x: ax + (tgt ? tgt.st.facing * 10 : 0), y: headY, zoom: 3.6 };
    case 'reaction': return { x: ax + room(2.7) * 0.6, y: headY + 6, zoom: lerp(2.5, 2.8, ease.out(p)) };
    case 'establish': return { x: lerp(W * 0.46, W * 0.54, ease.inOut(p)), y: lerp(H * 0.48, H * 0.52, p), zoom: lerp(1.0, 1.12, ease.inOut(p)) };
    case 'two-shot': {
      if (!near) return { x: ax, y: gy - 150 * hScale, zoom: 1.5 };
      const bx = near.st.x * W; const span = Math.abs(bx - ax) + 260 * hScale; const z = clamp(W / span, 1.05, 1.9);
      return { x: (ax + bx) / 2, y: gy - 140 * hScale, zoom: z * (1 + 0.04 * ease.inOut(p)) };
    }
    case 'ots': {
      if (!near) return { x: ax + room(1.9), y: headY + 40, zoom: 1.9 };
      const bx = near.st.x * W; return { x: lerp(ax, bx, 0.32), y: headY + 46, zoom: 1.85 + 0.06 * ease.inOut(p) };
    }
    case 'dolly-in': return { x: lerp(ax + room(1.3), ax + room(2.2), ease.inOut(p)), y: lerp(gy - 150 * hScale, headY + 20, ease.inOut(p)), zoom: lerp(1.3, 2.2, ease.inOut(p)) };
    case 'crane': return { x: ax, y: lerp(H * 0.3, gy - 150 * hScale, ease.inOut(p)), zoom: lerp(1.15, 1.55, ease.inOut(p)) };
    case 'dutch': return { x: ax + room(1.7), y: gy - 160 * hScale, zoom: 1.7, roll: -0.11 };
    case 'arc': return { x: ax + Math.sin((p - 0.5) * 2.4) * 90, y: gy - 150 * hScale, zoom: 1.55 + Math.cos((p - 0.5) * 2.4) * 0.08, roll: Math.sin((p - 0.5) * 2.4) * 0.025 };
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
  const S = profile(project && project.style);
  const cams = (scene.cams || []).filter((c) => c.shot !== 'shake').sort((a, b) => a.start - b.start);
  let cur = null, prev = null;
  for (const c of cams) { if (c.start <= t) { prev = cur; cur = c; } }
  let f = cur ? framing(cur.shot, scene, t, cur, states, W, H, project) : framing(scene.shot || 'wide', scene, t, null, states, W, H, project);
  const ez = cur ? (cur.ease ?? S.camEase ?? 0.5) : 0.5;
  if (cur && t - cur.start < ez && cur.cut !== true) {
    const pf = prev ? framing(prev.shot, scene, cur.start, prev, states, W, H, project) : framing(scene.shot || 'wide', scene, 0, null, states, W, H, project);
    const k = ease.inOut((t - cur.start) / ez);
    f = { x: lerp(pf.x, f.x, k), y: lerp(pf.y, f.y, k), zoom: lerp(pf.zoom, f.zoom, k), roll: lerp(pf.roll || 0, f.roll || 0, k) };
  }
  // clamp inside world
  const z = Math.max(1, f.zoom);
  f.zoom = z;
  f.x = clamp(f.x, W / (2 * z), W - W / (2 * z));
  f.y = clamp(f.y, H / (2 * z), H - H / (2 * z));
  // shake
  let amp = 0;
  for (const c of scene.cams || []) if (c.shot === 'shake' && t >= c.start && t < c.start + c.dur) amp = Math.max(amp, 16 * (1 - (t - c.start) / c.dur));
  // impact punch-in on hits (snappier styles punch harder)
  for (const h of sceneHits(scene)) { const d = t - h.t; if (d > -0.05 && d < 0.3) { const k = d < 0 ? 1 + d / 0.05 : 1 - d / 0.3; f.zoom += 0.07 * (S.camPunch || 1) * k; amp = Math.max(amp, 7 * (S.camPunch || 1) * k); } }
  if (amp) { f.x += Math.sin(t * 63) * amp; f.y += Math.cos(t * 51) * amp * 0.7; }
  // camera feel: handheld breathing sway, plus a slow "creep" push on held shots for dark stories
  const feel = scene.camFeel || (S.camEase >= 1 ? 'drift' : null);
  if (feel === 'handheld' || feel === 'drift') {
    const k = feel === 'handheld' ? 1 : 0.45; const I = 0.6 + (scene.intensity || 0.3) * 0.8;
    f.x += (Math.sin(t * 0.9) * 5 + Math.sin(t * 2.3 + 1) * 2.2) * k * I; f.y += (Math.cos(t * 0.7) * 3.2 + Math.sin(t * 1.9) * 1.4) * k * I;
    const held = cur ? t - cur.start : t; f.zoom *= 1 + Math.min(0.06, held * 0.006) * k;
  } else if (!S.camStatic) {
    // a camera that never fully stops: slow push on held shots plus a breath of drift keeps the frame alive
    const held = cur ? t - cur.start : t;
    f.zoom *= 1 + Math.min(0.045, held * 0.0085);
    f.x += Math.sin(t * 0.5 + 1.3) * 3.2; f.y += Math.sin(t * 0.37) * 1.8;
  }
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

// Lighting + set events (lights flicker, doors open, clocks melt, trains arrive) resolved at time t
export function sceneStateAt(scene, t) {
  const st = {};
  let light = null; for (const l of scene.lights || []) if (l.t <= t) light = l.mode;
  if (light) st.light = light;
  for (const e of scene.events || []) {
    if (e.t > t) continue;
    if (e.key === 'melt') st.melt = clamp((t - e.t) / 3.5, 0, 1) * (e.val || 1);
    else if (e.key === 'train') st.train = e.val;
    else st[e.key] = e.val;
  }
  return st;
}
function lightOverlay(ctx, W, H, mode, t, S) {
  if (!mode || mode === 'normal') return;
  ctx.save();
  if (mode === 'dark') { const g = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.15, W / 2, H * 0.55, W * 0.75); g.addColorStop(0, 'rgba(0,0,8,0)'); g.addColorStop(1, 'rgba(0,0,8,.55)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (mode === 'flicker') { const f = Math.sin(t * 31) * Math.sin(t * 7.3) > 0.55 ? 0.55 : Math.sin(t * 13) > 0.92 ? 0.35 : 0.05; ctx.fillStyle = `rgba(0,0,6,${f})`; ctx.fillRect(0, 0, W, H); }
  if (mode === 'blackout') { const g = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.05, W / 2, H * 0.5, W * 0.55); g.addColorStop(0, 'rgba(0,0,4,.62)'); g.addColorStop(1, 'rgba(0,0,4,.94)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}

// Renders a scene at local time t into ctx (already scaled to W x H design units)
export function renderScene(ctx, project, scene, t, o = {}) {
  const { W, H } = worldSize(project.aspect);
  const style = project.style || 'cartoon';
  const custom = o.customMotions;
  const S = profile(style);
  // Anime/comic/whiteboard animate characters "on twos" (held drawings) while the camera stays smooth
  const ta = S.fps && !o.smooth ? Math.floor(t * S.fps) / S.fps : t;
  const states = sceneStates(project, scene, ta, custom);
  const cam = evalCamera(scene, t, states, W, H, project);
  const loc = LOC_BY_ID[scene.bg?.preset] || {};
  const time = scene.bg?.time || loc.time || 'day';
  const hits = sceneHits(scene);
  ctx.save();
  const sstate = sceneStateAt(scene, t);
  const sceneNow = Object.keys(sstate).length ? { ...scene, ...sstate } : scene;
  drawBackground(ctx, sceneNow, W, H, cam, t, style);
  ctx.save(); camApply(ctx, cam, W, H, 1);
  const props = scene.props || [];
  for (const p of props.filter((p) => !p.front)) { drawProp(ctx, p, W, H, t, time, style); if (o.selected === p.id) selBox(ctx, p.x * W - 80 * (p.s || 1), (p.y ?? GROUND) * H - 200 * (p.s || 1), 160 * (p.s || 1), 200 * (p.s || 1)); }
  const sorted = [...states].sort((a, b) => (a.actor.layer || 0) - (b.actor.layer || 0));
  const gy = H * GROUND;
  // speed lines behind fast movers (anime / comic / neon)
  if (S.speedLines) for (const s of sorted) { const m = s.st.clip && s.st.clip.motion; if (m === 'run' || m === 'fly' || m === 'dash') speedStreaks(ctx, s.st.x * W, gy - 120, Math.sign(s.st.facing) || 1, t, style); }
  // ground shadows
  for (const s of sorted) {
    const sc = actorScale(project, s);
    const x = s.st.x * W, lift = Math.min(0, s.st.pose.hipY || 0);
    if (s.ch.species === 'ghost' || s.ch.sprite?.meta?.bust) continue;
    const night = time === 'night';
    ctx.fillStyle = rgba('#000000', (night ? 0.28 : 0.2) * clamp(1 + lift / 200, 0.3, 1)); ctx.beginPath(); ctx.ellipse(x + (night ? 0 : 10 * sc), gy + 4, 48 * sc * clamp(1 + lift / 300, 0.5, 1) * (s.ch.species === 'dragon' ? 1.8 : 1), 9 * sc, 0, 0, 7); ctx.fill();
  }
  // characters are drawn on their own layer so scene lighting can tint them like the backdrop
  const tint = loc.tint || (time === 'night' ? '#4a5aa8' : time === 'sunset' ? '#ff9a6a' : time === 'dawn' ? '#ffd0c0' : null);
  const useLayer = (tint || time === 'night') && typeof document !== 'undefined' && !o.noLayer;
  let lctx = ctx, layer = null;
  if (useLayer) {
    layer = buffer('actors' + (o._layerKey || ''), ctx.canvas.width, ctx.canvas.height);
    lctx = layer.getContext('2d'); lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.clearRect(0, 0, layer.width, layer.height); lctx.setTransform(ctx.getTransform());
  }
  for (const s of sorted) {
    const sc = actorScale(project, s);
    const x = s.st.x * W;
    const lift = Math.min(0, s.st.pose.hipY || 0);
    let squash = 1;
    if (S.squash) { // squash & stretch from vertical velocity
      const prev = evalActor(scene, s.actor, Math.max(0, ta - 1 / 24), custom).pose.hipY || 0;
      const v = ((s.st.pose.hipY || 0) - prev) * 24;
      squash = 1 + clamp(-v * 0.00055, -0.14, 0.16) * S.squash;
    }
    lctx.save(); lctx.translate(x, gy + (s.actor.y || 0)); lctx.scale(sc * s.st.facing, sc);
    if (s.ch.species === 'ghost') lctx.translate(0, -30 + Math.sin(t * 2) * 8);
    drawCharacter(lctx, s.ch, s.st.pose, { t: (s.ch.sprite ? t : ta) + (s.actor.x || 0) * 10, expr: s.st.expr, talking: s.st.talking, itemOut: s.st.armed, style, mouth: s.st.mouth, squash, motion: s.st.clip ? s.st.clip.motion : null, bottom: (H - gy - (s.actor.y || 0)) / sc + 4, voiceAmp: o.voiceAmp ? o.voiceAmp(s.actor.id) : null });
    lctx.restore();
    if (S.dust) for (const c of s.st.clip ? [s.st.clip] : []) if ((c.motion === 'run' || c.motion === 'jump') && t - c.start < 0.5) drawEffect(ctx, 'dust', (t - c.start) / 0.5, t - c.start, x - (Math.sign(s.st.facing) || 1) * 30 * sc, gy, sc * 0.8, 1);
  }
  if (layer) {
    lctx.save(); lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.globalCompositeOperation = 'source-atop';
    if (time === 'night') { lctx.fillStyle = 'rgba(20,28,70,.32)'; lctx.fillRect(0, 0, layer.width, layer.height); }
    if (tint) { lctx.fillStyle = rgba(tint, loc.painted ? 0.16 : 0.12); lctx.fillRect(0, 0, layer.width, layer.height); }
    lctx.restore();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer, 0, 0); ctx.restore();
  }
  for (const s of sorted) if (o.selected === s.actor.id) { const sc = actorScale(project, s); const lift = Math.min(0, s.st.pose.hipY || 0); selBox(ctx, s.st.x * W - 70 * sc, gy - 270 * sc + lift * sc, 140 * sc, 280 * sc); }
  for (const p of props.filter((p) => p.front)) drawProp(ctx, p, W, H, t, time, style);
  // world effects
  for (const f of scene.fx || []) {
    if (t < f.start || t > f.start + f.dur) continue;
    let fx = (f.x ?? 0.5) * W, fy = (f.y ?? 0.6) * H, dir = 1;
    if (f.actorId) {
      const s = states.find((s) => s.actor.id === f.actorId);
      if (s) {
        const sc = (s.actor.scale || 1) * (s.ch.rig?.height || 1) * spriteBoost(s.ch); dir = Math.sign(s.st.facing) || 1;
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
  // automatic action flourishes on hits (style dependent)
  for (const h of hits) {
    const d = t - h.t; if (d < 0 || d > 0.6) continue;
    const s = states.find((q) => q.actor.id === h.actorId); if (!s) continue;
    const sc = actorScale(project, s), dir = Math.sign(s.st.facing) || 1;
    const hx = s.st.x * W + dir * 80 * sc, hy = gy - 150 * sc;
    if (h.motion === 'slash') drawEffect(ctx, 'slashfx', d / 0.45, d, s.st.x * W + dir * 30 * sc, gy - 150 * sc, sc * 1.2, dir);
    else if (['punch', 'kick', 'push'].includes(h.motion) && d < 0.4 && style !== 'minimal' && style !== 'storybook') drawEffect(ctx, 'impact', d / 0.4, d, hx, hy, sc * (S.impactFrames ? 1.1 : 0.7), dir);
    if (S.onomatopoeia && d < 0.55 && h.motion !== 'cast') pow(ctx, POW[Math.abs(Math.round(h.t * 7)) % POW.length], hx, hy - 70 * sc, d / 0.55, sc);
  }
  ctx.restore();
  lightOverlay(ctx, W, H, sstate.light, t, S);
  drawWeather(ctx, scene.bg?.weather ?? loc.weather, W, H, t);
  // filters & style grading
  grade(ctx, W, H, scene.filter, style, t, S, hits);
  // speech bubbles (screen space)
  if (o.bubbles !== false) for (const s of states) if (s.st.say) {
    const sc = (s.actor.scale || 1) * (s.ch.rig?.height || 1) * spriteBoost(s.ch);
    const wx = s.st.x * W, wy = gy - 250 * sc + Math.min(0, s.st.pose.hipY || 0) * sc;
    const sx = (wx - cam.x) * cam.zoom + W / 2, sy = (wy - cam.y) * cam.zoom + H / 2;
    const clip = s.st.clip; const p = clip ? (t - clip.start) / clip.dur : 1;
    const kind = resolveBubbleStyle(project, S, clip);
    const cm = castMember(project, s.actor.castId);
    drawBubble(ctx, s.st.say, sx, sy, W, H, p, kind, S, { name: cm && (cm.name || cm.data?.name), color: cm && cm.data?.accent, tone: clip && clip.tone });
  }
  if (scene.titleCard) titleCard(ctx, scene.titleCard, W, H, t, sceneDuration(scene), style, S);
  if (o.captions !== false && project.captions !== false) {
    const cs = resolveCaptionStyle(project, S);
    if (scene.narration && scene.narration.length && project.captionMode !== 'scene') {
      for (const n of scene.narration) if (t >= n.start - 0.1 && t < n.start + n.dur + 0.25) drawCaption(ctx, n.text, W, H, t - n.start + 0.1, n.dur + 0.35, cs, S, S.letterbox);
    } else if (scene.caption) drawCaption(ctx, scene.caption, W, H, t, sceneDuration(scene), cs, S, S.letterbox);
  }
  frameFx(ctx, W, H, t, S, scene);
  ctx.restore();
  return { cam, states, W, H };
}

// the painted cast reads at a cinematic size (bust portraits are framed separately)
const spriteBoost = (ch) => (ch && ch.sprite && !(ch.sprite.meta && ch.sprite.meta.bust) ? 1.16 : 1);
function actorScale(project, s) { return (s.actor.scale || 1) * (s.ch.rig?.height || 1) * spriteBoost(s.ch) * (project.aspect === '9:16' ? 0.9 : 1); }
function speedStreaks(ctx, x, y, dir, t, style) {
  const R = seeded(Math.floor(t * 12));
  ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = style === 'neon' ? '#7af7ff' : style === 'comic' ? '#111' : '#ffffff'; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const yy = y + (R() - 0.5) * 220, len = 80 + R() * 160, x0 = x - dir * (60 + R() * 60); ctx.lineWidth = 1.5 + R() * 3; ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 - dir * len, yy); ctx.stroke(); }
  ctx.restore();
}
function pow(ctx, word, x, y, p, sc) {
  const k = p < 0.2 ? ease.back(p / 0.2) : 1, a = p > 0.75 ? (1 - p) / 0.25 : 1;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.12); ctx.scale(k * sc, k * sc); ctx.globalAlpha = a;
  ctx.beginPath(); for (let i = 0; i < 22; i++) { const ang = (i / 22) * Math.PI * 2, r = i % 2 ? 58 : 92; ctx.lineTo(Math.cos(ang) * r * 1.35, Math.sin(ang) * r * 0.8); } ctx.closePath();
  ctx.fillStyle = '#ffe14a'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#111'; ctx.stroke();
  ctx.font = '900 54px "Bangers", Impact, "Arial Black", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 10; ctx.strokeStyle = '#111'; ctx.strokeText(word, 0, 2); ctx.fillStyle = '#ff3b30'; ctx.fillText(word, 0, 2);
  ctx.restore();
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

// ---------- speech bubbles, captions & title cards (each style has its own lettering) ----------
function bubble(ctx, text, x, y, W, H, p, style, S, shout) {
  S = S || profile(style);
  ctx.save();
  const kind = S.bubble || 'round';
  const fs = Math.round(H * (kind === 'comic' ? 0.036 : 0.034));
  const font = kind === 'comic' ? `400 ${fs * 1.1}px ${S.font}` : kind === 'storybook' ? `italic 600 ${fs}px ${S.font}` : kind === 'noir' ? `600 ${fs * 0.95}px ${S.capFont}` : kind === 'marker' ? `700 ${fs}px ${S.font}` : `700 ${fs}px ${S.font}`;
  ctx.font = font;
  const txt = kind === 'comic' ? text.toUpperCase() : text;
  const shown = txt.slice(0, Math.max(1, Math.ceil(txt.length * Math.min(1, p * 2.2))));
  const lines = wrap(ctx, txt, W * 0.36).slice(0, 4);
  const shownLines = wrap(ctx, shown, W * 0.36).slice(0, 4);
  const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + fs * 1.5;
  const bh = lines.length * fs * 1.25 + fs * 0.95;
  const bx = clamp(x - bw / 2, 16, W - bw - 16), by = clamp(y - bh - 28, 16, H - bh - 60);
  const pop = kind === 'flat' || kind === 'noir' ? ease.out(Math.min(1, p * 6)) : ease.back(Math.min(1, p * 8));
  ctx.translate(x, by + bh); ctx.scale(pop, pop); ctx.translate(-x, -(by + bh));
  let fill = '#ffffff', line = '#1d1b26', ink = '#1d1b26', lw = 3.5;
  if (kind === 'noir') { fill = '#0c0c0f'; line = '#e8e8e8'; ink = '#f4f4f4'; lw = 2; }
  if (kind === 'neon') { fill = 'rgba(16,8,40,.85)'; line = '#ff3cac'; ink = '#e9fbff'; lw = 3; }
  if (kind === 'storybook') { fill = '#fbf3e1'; line = '#6b4a32'; ink = '#4a3222'; lw = 2.5; }
  if (kind === 'flat') { fill = '#ffffff'; line = null; ink = '#2a2a36'; }
  if (kind === 'soft') { fill = 'rgba(255,255,255,.94)'; line = 'rgba(40,30,60,.55)'; lw = 2; }
  if (kind === 'comic') lw = 4.5;
  const tx = clamp(x, bx + 26, bx + bw - 26), tipY = Math.min(y + 4, by + bh + 28);
  const body = () => {
    ctx.beginPath();
    if (shout && kind !== 'noir') { // spiky shout balloon
      const cx = bx + bw / 2, cy = by + bh / 2; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r = i % 2 ? 1 : 1.18; ctx.lineTo(cx + Math.cos(a) * (bw / 2 + 10) * r, cy + Math.sin(a) * (bh / 2 + 10) * r); } ctx.closePath();
    } else if (kind === 'comic' || kind === 'round' || kind === 'storybook') ctx.ellipse(bx + bw / 2, by + bh / 2, bw / 2 + fs * 0.35, bh / 2 + fs * 0.2, 0, 0, 7);
    else if (kind === 'noir') ctx.rect(bx, by, bw, bh);
    else rr(ctx, bx, by, bw, bh, kind === 'flat' ? 10 : fs * 0.8);
    ctx.moveTo(tx - 13, by + bh - 4); ctx.lineTo(x, tipY); ctx.lineTo(tx + 13, by + bh - 4);
  };
  if (kind === 'neon') { ctx.shadowColor = '#ff3cac'; ctx.shadowBlur = 16; }
  if (kind === 'flat') { ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4; }
  if (line) { ctx.lineJoin = 'round'; ctx.strokeStyle = line; ctx.lineWidth = lw * 2; body(); ctx.stroke(); }
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = fill; body(); ctx.fill();
  ctx.fillStyle = ink; ctx.textBaseline = 'top'; ctx.textAlign = 'center';
  shownLines.forEach((l, i) => ctx.fillText(l, bx + bw / 2, by + fs * 0.5 + i * fs * 1.25));
  ctx.restore();
}

function caption(ctx, text, W, H, t, dur, S) {
  S = S || profile('cartoon');
  ctx.save();
  const st = S.capStyle || 'bar';
  const fs = Math.round(H * 0.033);
  ctx.font = st === 'book' ? `italic 500 ${fs * 1.05}px ${S.capFont}` : st === 'comic' ? `400 ${fs * 1.05}px ${S.font}` : st === 'noir' ? `500 ${fs}px ${S.capFont}` : `600 ${fs}px ${S.capFont}`;
  const txt = st === 'comic' ? text.toUpperCase() : text;
  const lines = wrap(ctx, txt, W * 0.8).slice(0, 3);
  const a = clamp(Math.min(t / 0.4, (dur - t) / 0.4), 0, 1);
  const bh = lines.length * fs * 1.35 + fs * 0.8;
  const maxw = Math.max(...lines.map((l) => ctx.measureText(l).width));
  ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  let y0 = H - bh - fs * 0.9 - (S.letterbox ? H * S.letterbox : 0);
  if (st === 'comic') { // yellow narration box top-left
    const bw = maxw + fs * 1.6; ctx.fillStyle = '#ffe98a'; ctx.strokeStyle = '#111'; ctx.lineWidth = 4; ctx.fillRect(24, 24, bw, bh); ctx.strokeRect(24, 24, bw, bh);
    ctx.fillStyle = '#111'; ctx.textAlign = 'left'; lines.forEach((l, i) => ctx.fillText(l, 24 + fs * 0.8, 24 + fs * 0.4 + i * fs * 1.35)); ctx.restore(); return;
  }
  if (st === 'book') { ctx.fillStyle = 'rgba(251,243,225,.92)'; rr(ctx, W / 2 - maxw / 2 - fs * 1.2, y0, maxw + fs * 2.4, bh, 6); ctx.fill(); ctx.strokeStyle = 'rgba(107,74,50,.6)'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#4a3222'; }
  else if (st === 'noir') { ctx.fillStyle = '#e8e8e8'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6; }
  else if (st === 'neon') { ctx.fillStyle = 'rgba(10,6,30,.7)'; rr(ctx, W / 2 - maxw / 2 - fs, y0, maxw + fs * 2, bh, fs * 0.5); ctx.fill(); ctx.strokeStyle = '#3cf2ff'; ctx.shadowColor = '#3cf2ff'; ctx.shadowBlur = 12; ctx.lineWidth = 2; ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = '#e9fbff'; }
  else if (st === 'flat') { ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(ctx, W / 2 - maxw / 2 - fs, y0, maxw + fs * 2, bh, 10); ctx.fill(); ctx.fillStyle = '#2a2a36'; }
  else if (st === 'marker') { ctx.fillStyle = '#16161c'; }
  else { ctx.fillStyle = 'rgba(8,8,14,.62)'; rr(ctx, W / 2 - maxw / 2 - fs, y0, maxw + fs * 2, bh, fs * 0.5); ctx.fill(); ctx.fillStyle = '#fff'; }
  lines.forEach((l, i) => ctx.fillText(l, W / 2, y0 + fs * 0.4 + i * fs * 1.35));
  ctx.restore();
}

function titleCard(ctx, tc, W, H, t, dur, style, S) {
  S = S || profile(style);
  ctx.save();
  const a = clamp(Math.min(t / 0.8, (dur - t) / 0.6), 0, 1);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(6,6,12,${0.25 * a})`); g.addColorStop(0.5, `rgba(6,6,12,${0.55 * a})`); g.addColorStop(1, `rgba(6,6,12,${0.25 * a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const fs = Math.min(W * 0.085, H * 0.11);
  const weight = style === 'storybook' || style === 'noir' ? '700' : style === 'comic' ? '400' : '800';
  ctx.font = `${weight} ${fs}px ${style === 'noir' ? S.capFont : S.font}`;
  const text = style === 'comic' || style === 'noir' ? (tc.text || '').toUpperCase() : tc.text || '';
  const lines = wrap(ctx, text, W * 0.84).slice(0, 3);
  const rise = (1 - ease.out(Math.min(1, t / 1.1))) * 30;
  const y0 = H / 2 - (lines.length - 1) * fs * 0.55 - (tc.sub ? fs * 0.3 : 0) + rise;
  const spacing = Math.min(1, t / 1.4);
  if (style === 'neon') { ctx.shadowColor = '#ff3cac'; ctx.shadowBlur = 30; ctx.fillStyle = '#ffe6fb'; }
  else if (style === 'comic') { ctx.lineWidth = fs * 0.14; ctx.strokeStyle = '#111'; lines.forEach((l, i) => ctx.strokeText(l, W / 2, y0 + i * fs * 1.1)); ctx.fillStyle = '#ffe14a'; }
  else if (style === 'storybook') { ctx.shadowColor = 'rgba(60,30,10,.5)'; ctx.shadowBlur = 16; ctx.fillStyle = '#fff6e2'; }
  else if (style === 'anime') { ctx.shadowColor = 'rgba(255,170,220,.7)'; ctx.shadowBlur = 26; ctx.fillStyle = '#ffffff'; }
  else { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24; ctx.fillStyle = '#ffffff'; }
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(1 - spacing) * fs * 0.12}px`;
  lines.forEach((l, i) => ctx.fillText(l, W / 2, y0 + i * fs * 1.1));
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  if (tc.sub) {
    ctx.shadowBlur = 0; ctx.font = `500 ${fs * 0.32}px ${S.capFont}`; ctx.fillStyle = 'rgba(255,255,255,.88)';
    const yy = y0 + lines.length * fs * 1.1 + fs * 0.05; ctx.fillText(tc.sub, W / 2, yy);
    const lw = Math.min(W * 0.3, ctx.measureText(tc.sub).width) * ease.out(Math.min(1, t / 1.2)); ctx.fillRect(W / 2 - lw / 2, yy + fs * 0.32, lw, 2);
  }
  ctx.restore();
}

// ---------- grading: style look + per-scene filter ----------
function grade(ctx, W, H, filter, style, t, S, hits) {
  S = S || profile(style);
  ctx.save();
  const comp = (op, fill, a = 1) => { ctx.globalCompositeOperation = op; ctx.globalAlpha = a; ctx.fillStyle = fill; ctx.fillRect(0, 0, W, H); };
  if (style === 'noir' || filter === 'night-vision' || filter === 'noir') comp('saturation', '#808080', 1);
  if (style === 'noir') { comp('soft-light', '#000000', 0.35); }
  if (style === 'whiteboard') { comp('saturation', '#808080', 0.92); comp('screen', '#ffffff', 0.12); }
  if (style === 'storybook') { comp('multiply', '#f4e3c3', 0.35); paper(ctx, W, H); }
  if (style === 'anime') { comp('soft-light', '#ffd9f0', 0.22); comp('screen', '#7aa6ff', 0.05); }
  if (style === 'soft3d') { comp('soft-light', '#ffe8cc', 0.25); }
  if (style === 'neon') { comp('multiply', '#3a2a7a', 0.4); comp('screen', '#ff3cac', 0.07); comp('saturation', 'hsl(0,100%,50%)', 0.22); }
  if (style === 'comic') { halftone(ctx, W, H); comp('saturation', 'hsl(0,100%,50%)', 0.15); }
  if (style === 'minimal') { comp('soft-light', '#ffffff', 0.18); }
  switch (filter) {
    case 'flashback': comp('saturation', '#808080', 1); comp('color', '#a7794a', 0.55); break;
    case 'vintage': comp('multiply', '#ffd9a0', 0.3); comp('saturation', '#808080', 0.4); break;
    case 'warm': comp('soft-light', '#ff9a3c', 0.35); break;
    case 'cool': comp('soft-light', '#3c8cff', 0.35); break;
    case 'night-vision': comp('color', '#36ff6a', 0.85); break;
    case 'dream': comp('screen', '#ffb0e0', 0.18); break;
    case 'cinematic': comp('soft-light', '#00a0c0', 0.25); comp('overlay', '#ff9a50', 0.14); break;
    case 'golden': comp('soft-light', '#ffb347', 0.45); comp('screen', '#ffcf7a', 0.08); break;
    case 'horror': comp('saturation', '#808080', 0.7); comp('multiply', '#5a6a5a', 0.45); comp('soft-light', '#8a0000', 0.2); break;
    case 'vhs': comp('screen', '#ff00aa', 0.05); comp('saturation', '#808080', 0.25); break;
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  const strong = filter === 'flashback' || filter === 'dream' || filter === 'vintage' || filter === 'horror' || style === 'noir';
  const vig = strong ? 0.55 : S.vignette ?? 0.22;
  if (vig > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${vig})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (filter === 'dream') { ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(0, 0, W, H); }
  // anime / comic impact frame: a 2-frame inverted flash on hits
  if (S.impactFrames && hits) for (const h of hits) { const d = t - h.t; if (d >= 0 && d < 0.09) { ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; } }
  ctx.restore();
}

// Film-level treatments drawn last: bloom, chromatic shimmer, scanlines, grain, letterbox
function frameFx(ctx, W, H, t, S, scene) {
  const cv = ctx.canvas; if (!cv || typeof document === 'undefined') return;
  const filter = scene.filter;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const cw = cv.width, ch = cv.height;
  if (S.bloom > 0 && cw > 300) {
    const b = buffer('bloom', Math.max(2, Math.round(cw / 6)), Math.max(2, Math.round(ch / 6))); const g = b.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'brightness(1.4) contrast(1.6) blur(3px)'; g.clearRect(0, 0, b.width, b.height); g.drawImage(cv, 0, 0, b.width, b.height); g.filter = 'none';
    ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = S.bloom * 0.55; ctx.imageSmoothingEnabled = true; ctx.drawImage(b, 0, 0, cw, ch);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  const chroma = S.chroma || (filter === 'vhs' ? 1 : 0);
  if (chroma) {
    const b = buffer('chroma', cw, ch); const g = b.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch); g.drawImage(cv, 0, 0);
    const off = Math.max(1, cw / 700) * chroma * (1 + Math.max(0, Math.sin(t * 9)) * 0.6);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.12; ctx.filter = 'hue-rotate(-60deg)'; ctx.drawImage(b, off, 0); ctx.filter = 'hue-rotate(60deg)'; ctx.drawImage(b, -off, 0); ctx.filter = 'none';
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  const scan = S.scan || (filter === 'vhs' ? 0.3 : 0);
  if (scan) { ctx.fillStyle = `rgba(0,0,0,${scan * 0.5})`; const step = Math.max(3, Math.round(ch / 300)); for (let y = (t * 30) % step; y < ch; y += step) ctx.fillRect(0, y, cw, Math.max(1, step / 3)); }
  const grain = S.grain || (filter === 'vintage' || filter === 'flashback' || filter === 'horror' ? 0.22 : 0);
  if (grain) { ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = grain; ctx.fillStyle = grainPattern(ctx, Math.floor(t * 24) % 6); ctx.fillRect(0, 0, cw, ch); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
  const lb = filter === 'letterbox' || filter === 'cinematic' ? Math.max(S.letterbox || 0, 0.1) : S.letterbox || 0;
  if (lb) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cw, ch * lb); ctx.fillRect(0, ch * (1 - lb), cw, ch * lb); }
  ctx.restore();
}
const grainPats = [];
function grainPattern(ctx, i) {
  if (!grainPats[i]) { const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'); const img = g.createImageData(160, 160); const R = seeded(i + 11); for (let k = 0; k < img.data.length; k += 4) { const v = R() * 255; img.data[k] = img.data[k + 1] = img.data[k + 2] = v; img.data[k + 3] = 255; } g.putImageData(img, 0, 0); grainPats[i] = ctx.createPattern(c, 'repeat'); }
  return grainPats[i];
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

// Wait for every painted backdrop / uploaded image the project uses
export function preloadProject(project) {
  const srcs = new Set();
  for (const sc of project.scenes || []) { const L = LOC_BY_ID[sc.bg?.preset]; if (sc.bg?.image) srcs.add(sc.bg.image); else if (L?.painted) srcs.add(L.painted); }
  for (const c of project.cast || []) if (c.data?.headImage) srcs.add(c.data.headImage);
  const S = profile(project.style);
  const fonts = typeof document !== 'undefined' && document.fonts ? [S.font, S.capFont].map((f) => document.fonts.load(`700 40px ${f}`).catch(() => null)) : [];
  return Promise.all([...[...srcs].map(loadImage), ...fonts]);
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
  const tr = sceneTransition(project, scene);
  if (loc.index > 0 && tr.id !== 'cut' && tr.dur > 0 && loc.t < tr.dur && o.transitions !== false) {
    const prev = project.scenes[loc.index - 1];
    const cw = canvas.width, ch = canvas.height;
    const cur = buffer('cur', cw, ch); const cctx = cur.getContext('2d');
    cctx.setTransform(1, 0, 0, 1, 0, 0); cctx.clearRect(0, 0, cw, ch); cctx.drawImage(canvas, 0, 0);
    const b = buffer('prev', cw, ch); const bctx = b.getContext('2d');
    // the outgoing scene keeps playing through the transition (no frozen frames)
    bctx.setTransform(k, 0, 0, k, 0, 0); renderScene(bctx, project, prev, sceneDuration(prev) + loc.t, { ...o, selected: null, _layerKey: 'p' });
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawTransition(ctx, tr.id, loc.t / tr.dur, b, cur, cw, ch, loc.t);
    ctx.restore();
  }
  if (loc.index === 0 && loc.t < 0.5 && o.transitions !== false && !o.noIntroFade) { ctx.fillStyle = `rgba(0,0,0,${1 - loc.t / 0.5})`; ctx.fillRect(0, 0, W, H); }
  return { ...info, index: loc.index, t: loc.t };
}

// p: 0..1. prev = outgoing frame, cur = incoming frame. The canvas already holds `cur`.
export function drawTransition(ctx, id, p, prev, cur, cw, ch, lt = 0) {
  const e = ease.inOut(clamp(p, 0, 1));
  const full = (img, a = 1, x = 0, y = 0) => { ctx.globalAlpha = a; ctx.drawImage(img, x, y); ctx.globalAlpha = 1; };
  const clear = () => ctx.clearRect(0, 0, cw, ch);
  const cover = (c, a) => { ctx.fillStyle = c; ctx.globalAlpha = a; ctx.fillRect(0, 0, cw, ch); ctx.globalAlpha = 1; };
  switch (id) {
    case 'fade': case 'fadewhite': { const c = id === 'fade' ? '#000' : '#fff'; if (p < 0.5) { clear(); full(prev); cover(c, ease.inOut(p * 2)); } else cover(c, ease.inOut((1 - p) * 2)); break; }
    case 'crossfade': full(prev, 1 - e); break;
    case 'dissolve': full(prev, 1 - e); ctx.globalCompositeOperation = 'lighter'; cover('#fff4e0', 0.12 * Math.sin(p * Math.PI)); ctx.globalCompositeOperation = 'source-over'; break;
    case 'flash': if (p < 0.4) { clear(); full(prev); cover('#fff', p / 0.4); } else cover('#fff', 1 - (p - 0.4) / 0.6); break;
    case 'smash': { const sh = (1 - p) * cw * 0.02; clear(); full(cur, 1, Math.sin(lt * 90) * sh, Math.cos(lt * 70) * sh); if (p < 0.3) cover('#fff', 1 - p / 0.3); break; }
    case 'whip': { clear(); ctx.filter = `blur(${Math.round(Math.sin(p * Math.PI) * 18)}px)`; if (p < 0.5) ctx.drawImage(prev, -cw * ease.in(p * 2) * 0.6, 0); else ctx.drawImage(cur, cw * ease.in((1 - p) * 2) * 0.6, 0); ctx.filter = 'none'; break; }
    case 'zoom': { clear(); const s1 = 1 + ease.in(p) * 1.6, s2 = 0.75 + 0.25 * ease.out(p); ctx.save(); ctx.translate(cw / 2, ch / 2); ctx.scale(s2, s2); ctx.drawImage(cur, -cw / 2, -ch / 2); ctx.restore(); ctx.save(); ctx.globalAlpha = 1 - e; ctx.translate(cw / 2, ch / 2); ctx.scale(s1, s1); ctx.filter = `blur(${Math.round(p * 10)}px)`; ctx.drawImage(prev, -cw / 2, -ch / 2); ctx.restore(); ctx.filter = 'none'; break; }
    case 'glitch': {
      const R = seeded(Math.floor(lt * 30) + 3); const src = p < 0.5 ? prev : cur; clear(); ctx.drawImage(src, 0, 0);
      const n = Math.round(14 * Math.sin(p * Math.PI)) + 2;
      for (let i = 0; i < n; i++) { const y = R() * ch, h = 4 + R() * ch * 0.08, dx = (R() - 0.5) * cw * 0.15; ctx.drawImage(R() < 0.5 ? prev : cur, 0, y, cw, h, dx, y, cw, h); }
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.25 * Math.sin(p * Math.PI); ctx.filter = 'hue-rotate(90deg)'; ctx.drawImage(src, cw * 0.01, 0); ctx.filter = 'none'; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      break;
    }
    case 'panel': { clear(); cover('#fdfbf4', 1); const g = cw * 0.015; ctx.drawImage(prev, -cw * e * 1.05, 0); ctx.save(); ctx.translate(cw * (1 - e) * 1.05, 0); ctx.fillStyle = '#111'; ctx.fillRect(-g, -g, cw + g * 2, ch + g * 2); ctx.drawImage(cur, 0, 0); ctx.restore(); break; }
    case 'slide': clear(); ctx.drawImage(prev, -cw * e, 0); ctx.drawImage(cur, cw * (1 - e), 0); break;
    case 'wipe': { const x = cw * e; ctx.save(); ctx.beginPath(); ctx.rect(x, 0, cw - x, ch); ctx.clip(); ctx.drawImage(prev, 0, 0); ctx.restore(); const g = ctx.createLinearGradient(x - cw * 0.05, 0, x + cw * 0.05, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(x - cw * 0.05, 0, cw * 0.1, ch); break; }
    case 'iris': { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, cw, ch); ctx.arc(cw / 2, ch / 2, Math.hypot(cw, ch) * 0.55 * e, 0, 7, true); ctx.clip('evenodd'); ctx.drawImage(prev, 0, 0); ctx.restore(); break; }
    case 'shape': { const s = Math.hypot(cw, ch) * 0.75 * ease.out(p); clear(); ctx.drawImage(prev, 0, 0); ctx.save(); ctx.translate(cw / 2, ch / 2); ctx.rotate(Math.PI / 4 * (1 - e)); ctx.beginPath(); const r = s * 0.2; ctx.roundRect ? ctx.roundRect(-s / 2, -s / 2, s, s, r) : ctx.rect(-s / 2, -s / 2, s, s); ctx.clip(); ctx.rotate(-Math.PI / 4 * (1 - e)); ctx.drawImage(cur, -cw / 2, -ch / 2); ctx.restore(); break; }
    case 'clock': { ctx.save(); ctx.beginPath(); ctx.moveTo(cw / 2, ch / 2); ctx.arc(cw / 2, ch / 2, Math.hypot(cw, ch), -Math.PI / 2 + e * Math.PI * 2, Math.PI * 1.5); ctx.closePath(); ctx.clip(); ctx.drawImage(prev, 0, 0); ctx.restore(); break; }
    case 'blinds': { const n = 10, sh = ch / n; ctx.save(); ctx.beginPath(); for (let i = 0; i < n; i++) ctx.rect(0, i * sh, cw, sh * (1 - e)); ctx.clip(); ctx.drawImage(prev, 0, 0); ctx.restore(); break; }
    case 'pageturn': {
      const x = cw * (1 - e), fold = cw * 0.12 * Math.sin(p * Math.PI);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, x, ch); ctx.clip(); ctx.drawImage(prev, 0, 0); ctx.restore();
      const g = ctx.createLinearGradient(x, 0, x + fold * 1.6, 0); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x, 0, fold * 1.6, ch);
      const pg = ctx.createLinearGradient(x - fold, 0, x, 0); pg.addColorStop(0, '#fbf1dc'); pg.addColorStop(1, '#e7d6b4'); ctx.fillStyle = pg; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - fold, ch * 0.04); ctx.lineTo(x - fold * 0.8, ch); ctx.lineTo(x, ch); ctx.fill();
      break;
    }
    case 'handwipe': {
      const x = cw * (e * 1.15 - 0.075), amp = cw * 0.03;
      ctx.save(); ctx.beginPath(); ctx.moveTo(cw, 0); ctx.lineTo(x, 0); for (let i = 0; i <= 12; i++) ctx.lineTo(x + (i % 2 ? amp : -amp), (ch * i) / 12); ctx.lineTo(cw, ch); ctx.closePath(); ctx.clip(); ctx.drawImage(prev, 0, 0); ctx.restore();
      if (p > 0.02 && p < 0.98) { const y = ch * (0.5 + 0.35 * Math.sin(lt * 18)); ctx.save(); ctx.translate(x, y); ctx.rotate(-0.4); ctx.fillStyle = '#3b6fd6'; ctx.fillRect(-cw * 0.03, -ch * 0.06, cw * 0.06, ch * 0.12); ctx.fillStyle = '#f4f4f6'; ctx.fillRect(-cw * 0.03, ch * 0.04, cw * 0.06, ch * 0.03); ctx.restore(); }
      break;
    }
    case 'ripple': {
      clear(); const amp = cw * 0.03 * Math.sin(p * Math.PI), sh = Math.max(4, Math.round(ch / 90));
      for (const [img, a] of [[prev, 1 - e], [cur, e]]) { ctx.globalAlpha = a; for (let y = 0; y < ch; y += sh) ctx.drawImage(img, 0, y, cw, sh, Math.sin(y * 0.03 + lt * 12) * amp, y, cw, sh); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; cover('#e8d8ff', 0.15 * Math.sin(p * Math.PI)); ctx.globalCompositeOperation = 'source-over';
      break;
    }
    case 'blur': clear(); ctx.filter = `blur(${Math.round((1 - e) * 16)}px)`; full(cur); ctx.filter = `blur(${Math.round(e * 16)}px)`; full(prev, 1 - e); ctx.filter = 'none'; break;
    case 'spin': { clear(); const a = e * Math.PI; ctx.save(); ctx.translate(cw / 2, ch / 2); if (p < 0.5) { ctx.rotate(a); ctx.scale(1 - e, 1 - e); ctx.drawImage(prev, -cw / 2, -ch / 2); } else { ctx.rotate(a - Math.PI); ctx.scale(e, e); ctx.drawImage(cur, -cw / 2, -ch / 2); } ctx.restore(); break; }
    default: full(prev, 1 - e);
  }
  ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.globalCompositeOperation = 'source-over';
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
    const sc = (s.actor.scale || 1) * (s.ch.rig?.height || 1) * spriteBoost(s.ch);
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
