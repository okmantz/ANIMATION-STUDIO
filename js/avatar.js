// Avatar layers that wrap the procedural rig:
//  • sprite avatars  — a full-body PNG (transparent background) you generate yourself, animated procedurally
//  • silhouettes     — shadow beings: the rig rendered as pure darkness with smoky edges and glowing eyes
import { getImage } from './util.js';
import { dims } from './rig.js';

const DEG = Math.PI / 180;
let _tmp = null;
function scratch(w, h) {
  if (typeof document === 'undefined') return null;
  if (!_tmp) _tmp = document.createElement('canvas');
  if (_tmp.width !== w || _tmp.height !== h) { _tmp.width = w; _tmp.height = h; }
  return _tmp;
}

// Which image to show for the current pose. Optional extra images: talk, walk, run, sit, kneel, scared, angry, happy, sad, fall, point, attack.
export function spriteFor(ch, opts = {}) {
  const sp = ch.sprite || {};
  const m = opts.motion || '';
  const pick = (...keys) => { for (const k of keys) if (sp[k]) return sp[k]; return null; };
  let src = null;
  if (opts.talking) src = pick('talk');
  if (!src && /run|chase|sprint/.test(m)) src = pick('run', 'walk');
  if (!src && /walk|sneak|enter|exit/.test(m)) src = pick('walk');
  if (!src && /sit|lie|sleep/.test(m)) src = pick('sit');
  if (!src && /kneel/.test(m)) src = pick('kneel', 'sit');
  if (!src && /fall/.test(m)) src = pick('fall', 'kneel');
  if (!src && /punch|kick|slash|attack|cast|push/.test(m)) src = pick('attack', 'angry');
  if (!src && /point|wave/.test(m)) src = pick('point');
  if (!src && opts.expr) src = pick(opts.expr === 'crying' ? 'sad' : opts.expr);
  return src || sp.idle || null;
}

// Height of a sprite character in rig units (feet at 0, head at about -260 for a 1.0 height adult)
const SPRITE_H = 268;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; }

// Pre-scaled copies so each frame samples a texture close to its on-screen size (sharper, faster)
const _scaled = new Map();
function texture(img, targetH) {
  if (typeof document === 'undefined' || !img.height) return img;
  const bucket = Math.max(64, Math.min(img.height, Math.pow(2, Math.ceil(Math.log2(targetH * 1.15)))));
  if (bucket >= img.height * 0.9) return img;
  const key = img.src + '@' + bucket;
  let c = _scaled.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.height = bucket; c.width = Math.max(1, Math.round(img.width * bucket / img.height));
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
    if (_scaled.size > 160) _scaled.delete(_scaled.keys().next().value);
    _scaled.set(key, c);
  }
  return c;
}

/*
  Cut-out puppet renderer for painted characters.
  The image is split into thin horizontal bands that are offset and scaled independently, which gives
  a smooth spine curve, a head that tilts and nods, breathing, talking and — when the art has separate
  legs — two legs that swing, lift and plant during walks and runs. Everything is driven by the same
  pose data the vector rig uses, so every motion, blend and timing in the studio works unchanged.
*/
export function drawSprite(ctx, ch, pose, opts = {}) {
  const src = spriteFor(ch, opts);
  const img = src ? getImage(src) : null;
  const t = opts.t || 0;
  const M = ch.sprite?.meta || {};
  const bust = !!M.bust;
  const scaleH = (ch.sprite?.scale || 1);
  let h = SPRITE_H * (ch.rig?.height || 1) * scaleH;
  ctx.save();
  if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
  if (!img || !img.width) {
    ctx.fillStyle = 'rgba(120,120,140,.25)'; ctx.beginPath(); ctx.ellipse(0, -h / 2, h * 0.16, h / 2, 0, 0, 7); ctx.fill(); ctx.restore(); return;
  }
  const P = pose || {};
  const ph = hash(ch.id || ch.name || 'x') * 6.283;
  const motion = opts.motion || '';
  const moving = /walk|run|sneak|chase|enter|exit|dash|march|skip/.test(motion);
  // ---- living idle: weight shifts, glances, breathing (never perfectly still)
  const idleK = moving ? 0.35 : 1;
  const sway = Math.sin(t * 0.85 + ph) * idleK;
  const breathe = Math.sin(t * 2.2 + ph);
  const glance = (Math.sin(t * 0.37 + ph * 1.7) + Math.sin(t * 0.91 + ph)) * 0.5;
  // talking: syllable-like jaw/head bounce (voice amplitude when available)
  const talkAmp = opts.talking ? (opts.voiceAmp != null ? opts.voiceAmp : Math.max(0, Math.sin(t * 13.5 + ph) * 0.6 + Math.sin(t * 7.1) * 0.4)) : 0;
  const hipY = P.hipY || 0, hipX = (P.hipX || 0) + sway * 1.6;
  const lean = (P.lean || 0) + sway * 1.2;
  const headTilt = (P.head || 0) + (P.neck || 0) * 0.5 + glance * 3 * idleK + talkAmp * 1.6;
  // crouch (sit / kneel) compresses the legs; jumps lift the whole body
  const crouch = clamp(hipY / 58, 0, 1);
  const lift = Math.min(0, hipY);
  const iw = img.width, ih = img.height;
  const tex = texture(img, h * Math.abs(ctx.getTransform().d || 1));
  const kx = tex.width / iw, ky = tex.height / ih;
  let w = h * iw / ih;
  // stance
  const flip = ch.sprite?.facesLeft ? -1 : 1;
  ctx.translate(hipX * 0.6, lift * 0.9);
  ctx.rotate(((P.rot || 0) * 0.95) * DEG);
  if (opts.squash && opts.squash !== 1) ctx.scale(1 / Math.sqrt(opts.squash), opts.squash);
  ctx.scale(flip, 1);
  if (bust) {
    // portrait characters rise from the bottom of the frame (their cut edge is always below the picture)
    const bottom = opts.bottom != null ? opts.bottom : 150;
    const top = -SPRITE_H * 1.12 * (ch.rig?.height || 1) * scaleH;
    h = bottom - top; w = h * iw / ih;
    const bob = Math.sin(t * 2.2 + ph) * 1.2 + (moving ? Math.abs(Math.sin(t * 8)) * -5 : 0) - talkAmp * 1.5;
    const bend = (lean * 0.5 + sway * 0.8) * DEG;
    const N = 22;
    for (let i = 0; i < N; i++) {
      const v0 = i / N, v1 = (i + 1) / N; const vm = (v0 + v1) / 2;
      const dx = Math.tan(bend) * (1 - vm) * h * 0.5 + (vm < 0.42 ? Math.tan(headTilt * 0.6 * DEG) * (0.42 - vm) * h * 0.6 : 0);
      const sy = top + v0 * h + bob * (1 - vm);
      ctx.drawImage(tex, 0, v0 * ih * ky, tex.width, (v1 - v0) * ih * ky + 1, -w * (M.fx ?? 0.5) + dx, sy, w, (v1 - v0) * h + 0.8);
    }
    ctx.restore(); return;
  }
  const fx = M.fx ?? 0.5;
  const neck = clamp(M.n ?? 0.3, 0.12, 0.5);
  const hasLegs = M.c != null && M.lx != null && !/^(ghost|mermaid)$/.test(ch.species || '');
  const hipV = hasLegs ? clamp(M.c, 0.5, 0.9) : clamp(M.c ?? 0.6, 0.5, 0.8);
  // vertical layout from the feet up
  const legScale = 1 - crouch * 0.42;
  const breath = 1 + breathe * 0.011 * idleK;
  const legH = (1 - hipV) * h * legScale;
  const upH = hipV * h * breath;
  const topY = -(legH + upH);
  // walk bounce: lowest when legs pass, highest at contact spread
  const swing = ((P.thR || 0) - (P.thL || 0));
  const bounce = moving ? -Math.abs(swing) * 0.05 : 0;
  // spine: forward lean bends from the hips, the head adds its own tilt above the neck
  const bend = Math.tan(clamp(lean * 0.75, -40, 40) * DEG);
  const nod = Math.tan(clamp(headTilt, -35, 35) * 0.8 * DEG);
  const twist = moving ? Math.sin(((P.uaR || 0) - (P.uaL || 0)) * 0.02) * 0.03 : 0; // arm swing reads as a shoulder twist
  const NU = 30;
  // ---- upper body (hips → head)
  for (let i = 0; i < NU; i++) {
    const v0 = (i / NU) * hipV, v1 = ((i + 1) / NU) * hipV, vm = (v0 + v1) / 2;
    const above = (hipV - vm) * h; // distance above hips
    let dx = bend * above * (0.55 + 0.45 * (1 - vm / hipV));
    let sx = 1;
    if (vm < neck) { const hd = (neck - vm) * h; dx += nod * hd; sx = 1 + talkAmp * 0.006; }
    if (vm > neck && vm < hipV) sx = 1 + twist * Math.sin((vm - neck) / (hipV - neck) * Math.PI) + breathe * 0.006 * idleK;
    const yy = topY + (v0 / hipV) * upH + bounce * (1 - vm * 0.5) - (vm < neck ? talkAmp * 1.4 : 0);
    const hh = ((v1 - v0) / hipV) * upH + 0.9;
    const ww = w * sx;
    ctx.drawImage(tex, 0, v0 * ih * ky, tex.width, (v1 - v0) * ih * ky + 1, -ww * fx + dx, yy, ww, hh);
  }
  // ---- legs
  const NL = 16;
  const legTop = -legH + bounce * 0.4;
  if (hasLegs && (moving || Math.abs(swing) > 4 || crouch > 0.05)) {
    const lx = clamp(M.lx, 0.3, 0.7);
    // viewer-left half is the character's right leg
    const legs = [
      { s0: 0, s1: lx + 0.004, th: P.thR || 0, sh: P.shR || 0 },
      { s0: lx - 0.004, s1: 1, th: P.thL || 0, sh: P.shL || 0 },
    ];
    // the lifted leg is drawn first so the planted leg overlaps it
    legs.sort((a, b) => (a.sh || 0) - (b.sh || 0));
    for (const L of legs) {
      const ang = Math.tan(clamp(L.th * 0.45, -26, 26) * DEG);
      const raise = clamp(-L.sh / 100, 0, 1) * (moving ? 0.22 : 0.1); // knee bend lifts the foot
      for (let i = 0; i < NL; i++) {
        const u0 = i / NL, u1 = (i + 1) / NL, um = (u0 + u1) / 2;
        const v0 = hipV + u0 * (1 - hipV), v1 = hipV + u1 * (1 - hipV);
        const comp = 1 - raise * sstep(0.35, 1, um);
        const yy = legTop + u0 * legH * (1 - raise * 0.6) ;
        const hh = (u1 - u0) * legH * comp + 0.9;
        const dx = ang * um * legH + bend * 0;
        ctx.drawImage(tex, L.s0 * tex.width, v0 * ih * ky, (L.s1 - L.s0) * tex.width, (v1 - v0) * ih * ky + 1, -w * fx + L.s0 * w + dx, yy, (L.s1 - L.s0) * w, hh);
      }
    }
  } else {
    // dresses, robes, tails: one piece with a soft hem sway
    const hem = moving ? Math.sin(t * 9) * 4 : sway * 1.5;
    for (let i = 0; i < NL; i++) {
      const u0 = i / NL, u1 = (i + 1) / NL, um = (u0 + u1) / 2;
      const v0 = hipV + u0 * (1 - hipV), v1 = hipV + u1 * (1 - hipV);
      const dx = hem * um * um;
      ctx.drawImage(tex, 0, v0 * ih * ky, tex.width, (v1 - v0) * ih * ky + 1, -w * fx + dx, legTop + u0 * legH, w, (u1 - u0) * legH + 0.9);
    }
  }
  ctx.restore();
}

// Run `paint(ctx)` into a scratch layer then turn it into living shadow
export function drawSilhouette(ctx, ch, paint, opts = {}) {
  const cv = ctx.canvas;
  const tmp = cv && scratch(cv.width, cv.height);
  if (!tmp) return paint(ctx);
  const g = tmp.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, tmp.width, tmp.height);
  g.setTransform(ctx.getTransform());
  paint(g);
  const t = opts.t || 0;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop';
  g.fillStyle = ch.silhouetteColor || '#050307'; g.fillRect(0, 0, tmp.width, tmp.height);
  g.restore();
  // eyes: two faint embers where the face would be
  if (ch.silhouetteEyes !== false) {
    g.save(); g.globalCompositeOperation = 'source-over';
    const flick = 0.65 + 0.35 * Math.sin(t * 3.1) * Math.sin(t * 1.7);
    g.shadowColor = ch.eyeGlow || '#ff2a2a'; g.shadowBlur = 14; g.fillStyle = ch.eyeGlow || '#ff3b3b'; g.globalAlpha = flick;
    const d = dims(ch, opts.style); const p = opts.pose || {};
    const hy = -(d.th + d.sh + d.to + d.nk + d.hr) + Math.min(0, p.hipY || 0) + d.hr * 0.08; const ex = d.hr * 0.3;
    for (const x of [-ex, ex]) { g.beginPath(); g.ellipse(x + d.hr * 0.15, hy, d.hr * 0.14, d.hr * 0.075, 0, 0, 7); g.fill(); }
    g.restore();
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  // smoky aura
  ctx.globalAlpha = (ctx.globalAlpha || 1) * 0.55; ctx.filter = 'blur(10px)'; ctx.drawImage(tmp, 0, 0);
  ctx.filter = 'blur(3px)'; ctx.globalAlpha = 0.9; ctx.drawImage(tmp, 0, 0);
  ctx.filter = 'none'; ctx.globalAlpha = 1; ctx.drawImage(tmp, 0, 0);
  ctx.restore();
}
