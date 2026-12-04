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

export function drawSprite(ctx, ch, pose, opts = {}) {
  const src = spriteFor(ch, opts);
  const img = src ? getImage(src) : null;
  const t = opts.t || 0;
  const h = SPRITE_H * (ch.rig?.height || 1) * (ch.sprite?.scale || 1);
  ctx.save();
  if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
  const hipY = pose.hipY || 0, hipX = pose.hipX || 0;
  // procedural life: breathing, walk bob from leg swing, lean & spin from the pose
  const swing = Math.abs((pose.thR || 0) - (pose.thL || 0));
  const bob = -Math.min(14, swing * 0.18);
  const breathe = 1 + Math.sin(t * 2.1) * 0.012;
  const talk = opts.talking ? 1 + Math.abs(Math.sin(t * 14)) * 0.018 : 1;
  ctx.translate(hipX, hipY + bob);
  ctx.rotate(((pose.rot || 0) * 0.9 + (pose.lean || 0) * 0.35) * DEG);
  const kneel = Math.max(0, Math.min(1, (pose.hipY || 0) / 70));
  ctx.scale(1, breathe * talk * (1 - kneel * 0.25));
  if (opts.squash && opts.squash !== 1) ctx.scale(1 / Math.sqrt(opts.squash), opts.squash);
  if (img && img.width) {
    const s = h / img.height; const w = img.width * s;
    const flip = ch.sprite?.facesLeft ? -1 : 1;
    ctx.scale(flip, 1);
    ctx.drawImage(img, -w / 2 + (ch.sprite?.offsetX || 0) * w, -h, w, h);
  } else {
    // placeholder while loading
    ctx.fillStyle = 'rgba(120,120,140,.35)'; ctx.beginPath(); ctx.ellipse(0, -h / 2, 40, h / 2, 0, 0, 7); ctx.fill();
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
