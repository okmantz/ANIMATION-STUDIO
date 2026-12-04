// Skeletal 2D character rig: solving joints from a pose and drawing a fully styled, shaded character.
// Local space: character faces +x, up is -y, feet rest on y = 0. Facing left is done with ctx.scale(-1,1).
// Every shape is drawn as a closed volume with an outline "under-stroke", then shaded according to the
// active style profile (cel / soft / ink / hatch / flat), with rim light, glow and line boil per style.
import { DEG, shade, mix, getImage, rgba } from './util.js';
import { drawSprite, drawSilhouette } from './avatar.js';
import { profile, paintColor, shadowColor, lightColor } from './styles.js';

export const BONES = ['lean', 'neck', 'head', 'uaR', 'faR', 'uaL', 'faL', 'thR', 'shR', 'thL', 'shL', 'hipY', 'hipX', 'rot'];
export const BONE_LABELS = {
  lean: 'Torso lean', neck: 'Neck', head: 'Head tilt', uaR: 'Front upper arm', faR: 'Front forearm',
  uaL: 'Back upper arm', faL: 'Back forearm', thR: 'Front thigh', shR: 'Front shin', thL: 'Back thigh',
  shL: 'Back shin', hipY: 'Body height', hipX: 'Body shift', rot: 'Body rotation',
};
export const BONE_RANGE = {
  lean: [-90, 90], neck: [-45, 45], head: [-45, 45], uaR: [-180, 180], faR: [-10, 160], uaL: [-180, 180], faL: [-10, 160],
  thR: [-90, 120], shR: [-150, 5], thL: [-90, 120], shL: [-150, 5], hipY: [-200, 90], hipX: [-60, 60], rot: [-180, 180],
};
export const REST = { lean: 0, neck: 0, head: 0, uaR: 6, faR: 8, uaL: -6, faL: 8, thR: 2, shR: 0, thL: -2, shL: 0, hipY: 0, hipX: 0, rot: 0 };
export const DEFAULT_RIG = { height: 1, build: 1, head: 1, arm: 1, leg: 1, torso: 1, shoulders: 1 };

// Wardrobe catalogues (shared with the Character Studio)
export const TOPS = ['tshirt', 'longsleeve', 'hoodie', 'sweater', 'cardigan', 'plaid', 'jacket', 'leather', 'blazer', 'suit', 'vest', 'scrubs', 'uniform',
  'firecoat', 'chefcoat', 'labcoat', 'coat', 'jersey', 'overalls', 'kimono', 'tunic', 'fur', 'armor', 'spacesuit', 'hero', 'robe', 'dress', 'tutu', 'onesie', 'tank', 'none'];
export const BOTTOMS = ['pants', 'jeans', 'cargo', 'shorts', 'skirt', 'pleated', 'longskirt', 'leggings', 'hakama', 'none'];
export const SHOES = ['sneaker', 'shoe', 'boot', 'heel', 'flat', 'barefoot'];
export const BACKS = ['none', 'backpack', 'airtank', 'quiver', 'guitar', 'sheath'];
export const ACCESSORIES = ['stethoscope', 'badge', 'scarf', 'necklace', 'tie', 'bowtie', 'belt', 'apron', 'goggles', 'headphones', 'watch', 'satchel'];
export const HAIR = ['short', 'sidepart', 'buzz', 'messy', 'spiky', 'curly', 'afro', 'wavy', 'long', 'bob', 'ponytail', 'bun', 'topknot', 'braid', 'pigtails', 'puffs', 'mohawk', 'bald'];
export const HATS = ['none', 'crown', 'tiara', 'wizard', 'witch', 'cap', 'backcap', 'beanie', 'beret', 'tophat', 'cowboy', 'strawhat', 'pirate', 'chef',
  'hardhat', 'firehelmet', 'policecap', 'nursecap', 'helmet', 'viking', 'kabuto', 'astronaut', 'headband', 'bandana', 'bow', 'hood', 'headphones'];
export const ITEMS = ['none', 'sword', 'katana', 'axe', 'shield', 'wand', 'staff', 'book', 'books', 'torch', 'lantern', 'flower', 'phone', 'microphone', 'umbrella',
  'balloon', 'guitar', 'testtube', 'paintbrush', 'ladle', 'clipboard', 'controller', 'ball', 'cane', 'cup', 'magnifier', 'scroll', 'bottle', 'rattle', 'hose', 'wrench', 'package'];
export const EXPRESSIONS = ['neutral', 'happy', 'sad', 'angry', 'surprised', 'scared', 'love', 'sleepy', 'wink', 'crying', 'thinking', 'smug', 'determined'];
export const EXPR_EMOJI = { neutral: '😐', happy: '😄', sad: '😢', angry: '😠', surprised: '😮', scared: '😨', love: '😍', sleepy: '😴', wink: '😉', crying: '😭', thinking: '🤔', smug: '😏', determined: '😤' };

const TAU = Math.PI * 2;
const isStyleObj = (s) => s && typeof s === 'object';
const styleMul = (S) => (isStyleObj(S) ? S : S ? profile(S) : { head: 1, legs: 1 });

export function dims(ch, style) {
  const r = { ...DEFAULT_RIG, ...(ch.rig || {}) };
  const sp = ch.species || 'human';
  const M = styleMul(style);
  const drag = sp === 'dragon';
  const big = drag ? 1.25 : 1;
  const kidHead = r.head > 1.05 ? 1 + (M.head - 1) * 1.3 : M.head; // style exaggeration matters more on kids
  return {
    th: 46 * r.leg * M.legs, sh: 44 * r.leg * M.legs, foot: 17 * Math.sqrt(r.leg), to: 70 * r.torso * big, nk: drag ? 18 : 9,
    hr: 30 * r.head * (drag ? 1.05 : sp === 'alien' ? 1.18 : 1) * kidHead, ua: 38 * r.arm, fa: 34 * r.arm,
    armW: 12 * r.build * (drag ? 1.5 : 1), legW: 15 * r.build * (drag ? 1.55 : 1),
    sw: 22 * r.build * r.shoulders * (drag ? 1.35 : 1), hw: 19 * r.build * (drag ? 1.4 : 1),
  };
}

const up = (a) => [Math.sin(a * DEG), -Math.cos(a * DEG)];
const dn = (a) => [Math.sin(a * DEG), Math.cos(a * DEG)];
const fw = (a) => [Math.cos(a * DEG), -Math.sin(a * DEG)];
const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];

export function solve(ch, pose, style) {
  const d = dims(ch, style);
  const P = { ...REST, ...pose };
  const legLen = d.th + d.sh;
  const hip = [P.hipX, -legLen - 5 + P.hipY];
  const L = P.lean;
  const chest = add(hip, up(L), d.to);
  const shoulder = add(hip, up(L), d.to - 9);
  const neckTop = add(chest, up(L + P.neck), d.nk);
  const hAng = L + P.neck + P.head;
  const headC = add(neckTop, up(L + P.neck + P.head * 0.5), d.hr * 0.9);
  const shR = add(shoulder, [Math.cos(L * DEG), Math.sin(L * DEG)], 3);
  const shL = add(shoulder, [Math.cos(L * DEG), Math.sin(L * DEG)], -3);
  const elR = add(shR, dn(L + P.uaR), d.ua), haR = add(elR, dn(L + P.uaR + P.faR), d.fa);
  const elL = add(shL, dn(L + P.uaL), d.ua), haL = add(elL, dn(L + P.uaL + P.faL), d.fa);
  const hipR = [hip[0] + 2, hip[1]], hipL = [hip[0] - 2, hip[1]];
  const knR = add(hipR, dn(P.thR), d.th), anR = add(knR, dn(P.thR + P.shR), d.sh), toR = add(anR, fw(P.thR + P.shR), d.foot);
  const knL = add(hipL, dn(P.thL), d.th), anL = add(knL, dn(P.thL + P.shL), d.sh), toL = add(anL, fw(P.thL + P.shL), d.foot);
  const J = { hip, chest, shoulder, neckTop, headC, shR, shL, elR, haR, elL, haL, hipR, hipL, knR, anR, toR, knL, anL, toL };
  if (P.rot) {
    const c = Math.cos(P.rot * DEG), s = Math.sin(P.rot * DEG);
    for (const k in J) { const [x, y] = J[k]; J[k] = [x * c - y * s, x * s + y * c]; }
  }
  return { J, d, P, hAng: hAng + P.rot, bodyAng: L + P.rot };
}

// ====================================================================================
// Drawing core. S = active style profile (set per drawCharacter call).
// ====================================================================================
let S = profile('cartoon');
let LIGHT = [0.3, -0.95]; // screen-space direction the light comes FROM (upper left)
let boilSeed = 0, boilFrame = 0;

const pc = (c) => paintColor(S, c);
const olFor = (c) => (S.glow ? mix(c && c[0] === '#' ? c : '#ff3cac', '#ffffff', 0.4) : S.ol);

// light direction in the current local frame (handles rotation + mirroring)
function localLight(ctx) {
  const m = ctx.getTransform();
  const det = m.a * m.d - m.b * m.c || 1;
  const [x, y] = LIGHT;
  const lx = (m.d * x - m.c * y) / det, ly = (-m.b * x + m.a * y) / det;
  const n = Math.hypot(lx, ly) || 1;
  return [lx / n, ly / n];
}

let _hatch = null, _dots = null;
function hatchPattern(ctx) {
  if (_hatch || typeof document === 'undefined') return _hatch;
  const c = document.createElement('canvas'); c.width = c.height = 10;
  const g = c.getContext('2d'); g.strokeStyle = 'rgba(20,20,28,.55)'; g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(-2, 12); g.lineTo(12, -2); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(8, 12); g.lineTo(12, 8); g.stroke();
  return (_hatch = ctx.createPattern(c, 'repeat'));
}
function dotPattern(ctx) {
  if (_dots || typeof document === 'undefined') return _dots;
  const c = document.createElement('canvas'); c.width = c.height = 7;
  const g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,20,.42)'; g.beginPath(); g.arc(3.5, 3.5, 1.5, 0, TAU); g.fill();
  return (_dots = ctx.createPattern(c, 'repeat'));
}

// region = build MINUS build shifted by (dx,dy). Assumes build is one closed sub-path.
function band(ctx, build, dx, dy, fill, alpha = 1) {
  ctx.save();
  ctx.beginPath(); build(ctx); ctx.clip();
  ctx.beginPath(); ctx.rect(-5000, -5000, 10000, 10000);
  ctx.translate(dx, dy); build(ctx); ctx.translate(-dx, -dy);
  ctx.globalAlpha *= alpha; ctx.fillStyle = fill; ctx.fill('evenodd');
  ctx.restore();
}

// Shade a filled shape. sz ~ its radius in local units.
function shadeIn(ctx, build, col, sz, o = {}) {
  if (S.shade === 'flat' || o.noShade || sz <= 0) return;
  const [lx, ly] = localLight(ctx);
  const k = sz * (o.k || 1);
  const dark = shadowColor(S, col);
  if (o.union) { // gradient fallback for multi-part shapes
    ctx.save(); ctx.beginPath(); build(ctx); ctx.clip();
    const cx = o.cx || 0, cy = o.cy || 0;
    const g = ctx.createLinearGradient(cx + lx * k, cy + ly * k, cx - lx * k, cy - ly * k);
    const hard = S.shade === 'cel' || S.shade === 'ink';
    g.addColorStop(0, rgba(dark, 0)); g.addColorStop(hard ? 0.56 : 0.35, rgba(dark, 0)); g.addColorStop(hard ? 0.58 : 1, rgba(dark, S.shade === 'soft' ? 0.8 : 1)); g.addColorStop(1, rgba(dark, S.shade === 'soft' ? 0.8 : 1));
    ctx.fillStyle = g; ctx.fillRect(cx - k * 3, cy - k * 3, k * 6, k * 6); ctx.restore();
    return;
  }
  switch (S.shade) {
    case 'soft':
      band(ctx, build, lx * k * 0.25, ly * k * 0.25, dark, 0.28);
      band(ctx, build, lx * k * 0.55, ly * k * 0.55, dark, 0.3);
      band(ctx, build, lx * k * 0.9, ly * k * 0.9, dark, 0.25);
      if (S.hiAmt) band(ctx, build, -lx * k * 0.6, -ly * k * 0.6, lightColor(S, col), 0.55);
      break;
    case 'ink':
      band(ctx, build, lx * k * 0.75, ly * k * 0.75, dark, 1);
      if (S.halftone) { const p = dotPattern(ctx); if (p) band(ctx, build, lx * k * 1.05, ly * k * 1.05, p, 1); }
      break;
    case 'hatch': { const p = hatchPattern(ctx); if (p) band(ctx, build, lx * k * 0.7, ly * k * 0.7, p, 1); break; }
    default: // cel
      band(ctx, build, lx * k * 0.55, ly * k * 0.55, dark, 1);
      if (S.hiAmt > 0.15) band(ctx, build, -lx * k * 0.22, -ly * k * 0.22, lightColor(S, col), 0.7);
  }
  if (S.rim && !o.noRim) band(ctx, build, lx * k * 0.12, ly * k * 0.12, S.rimCol, S.rim * 0.75);
}

// Main shape primitive: outline under-stroke + fill + style shading + optional clipped detail.
// o: { sz, noLine, noShade, union, detail(ctx), lw, k, alpha }
function shape(ctx, build, color, o = {}) {
  const col = pc(color);
  ctx.save();
  if (S.boil) {
    const r = Math.sin(++boilSeed * 12.9898 + boilFrame * 78.233) * 43758.5453;
    const j = (r - Math.floor(r) - 0.5) * 1.6 * S.boil; ctx.translate(j, -j * 0.7);
  }
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  ctx.beginPath(); build(ctx);
  if (S.lw > 0 && !o.noLine) {
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = olFor(col); ctx.lineWidth = S.lw * 2 * (o.lw || 1);
    if (S.glow) { ctx.shadowColor = olFor(col); ctx.shadowBlur = 12 * S.glow; ctx.stroke(); ctx.shadowBlur = 0; } else ctx.stroke();
  }
  ctx.fillStyle = col; ctx.fill();
  if (o.detail) { ctx.save(); ctx.beginPath(); build(ctx); ctx.clip(); o.detail(ctx, col); ctx.restore(); }
  shadeIn(ctx, build, col, o.sz ?? 12, o);
  ctx.restore();
}
// Several pieces that read as ONE volume (no inner outlines): all strokes, then all fills, then shading per piece.
function shapes(ctx, builds, color, o = {}) {
  const col = pc(color);
  ctx.save();
  if (S.lw > 0 && !o.noLine) {
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = olFor(col); ctx.lineWidth = S.lw * 2;
    if (S.glow) { ctx.shadowColor = olFor(col); ctx.shadowBlur = 12 * S.glow; }
    for (const b of builds) { ctx.beginPath(); b(ctx); ctx.stroke(); }
    ctx.shadowBlur = 0;
  }
  ctx.fillStyle = col; ctx.beginPath(); for (const b of builds) b(ctx); ctx.fill();
  if (builds.length > 1 && !o.union) { if (S.shade !== 'flat') chainShade(ctx, builds, col, o.sz || (o.szs && o.szs[0]) || 10); }
  else builds.forEach((b, i) => shadeIn(ctx, b, col, (o.szs && o.szs[i]) || o.sz || 10, o));
  ctx.restore();
}
// Shading for a chain of overlapping pieces: union minus (union shifted toward the light). Exact, no joint rings.
function chainShade(ctx, builds, col, sz) {
  const [lx, ly] = localLight(ctx);
  const k = sz * (S.shade === 'soft' ? 0.6 : S.shade === 'ink' ? 0.75 : 0.55);
  const a0 = ctx.globalAlpha;
  ctx.save(); ctx.beginPath(); for (const b of builds) b(ctx); ctx.clip();
  if (S.shade === 'hatch') { const p = hatchPattern(ctx); if (!p) { ctx.restore(); return; } ctx.fillStyle = p; }
  else { ctx.fillStyle = shadowColor(S, col); if (S.shade === 'soft') ctx.globalAlpha *= 0.55; }
  ctx.fillRect(-4000, -4000, 8000, 8000);
  ctx.globalAlpha = a0; ctx.fillStyle = col; ctx.translate(lx * k, ly * k); ctx.beginPath(); for (const b of builds) b(ctx); ctx.fill();
  ctx.restore();
}
// plain detail line (seams, creases) in outline colour
function line(ctx, pts, w = 1, color, close = false) {
  ctx.save(); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i]; if (p.length === 4) ctx.quadraticCurveTo(p[0], p[1], p[2], p[3]); else ctx.lineTo(p[0], p[1]);
  }
  if (close) ctx.closePath();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = color || (S.lw > 0 ? olFor(color) : 'rgba(0,0,0,.35)'); ctx.lineWidth = Math.max(0.8, (S.lw || 1.6) * w * 0.6);
  ctx.stroke(); ctx.restore();
}
function dot(ctx, x, y, r, color) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = color; ctx.fill(); }

// ---------- path builders (never call beginPath) ----------
const C = (x, y, r) => (c) => { c.moveTo(x + r, y); c.arc(x, y, Math.max(0.1, r), 0, TAU); };
const E = (x, y, rx, ry, rot = 0) => (c) => { c.moveTo(x + Math.cos(rot) * Math.abs(rx), y + Math.sin(rot) * Math.abs(rx)); c.ellipse(x, y, Math.max(0.1, Math.abs(rx)), Math.max(0.1, Math.abs(ry)), rot, 0, TAU); };
const RR = (x, y, w, h, r) => (c) => {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
};
const POLY = (pts) => (c) => { c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 4) c.quadraticCurveTo(p[0], p[1], p[2], p[3]); else if (p.length === 6) c.bezierCurveTo(...p); else c.lineTo(p[0], p[1]); } c.closePath(); };
// tapered capsule = convex hull of two circles
function capsule(x1, y1, r1, x2, y2, r2) {
  return (c) => {
    const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy);
    if (d <= Math.abs(r1 - r2) + 0.01) { const [x, y, r] = r1 > r2 ? [x1, y1, r1] : [x2, y2, r2]; c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); return; }
    const th = Math.atan2(dy, dx), ph = Math.acos((r1 - r2) / d);
    c.moveTo(x1 + r1 * Math.cos(th + ph), y1 + r1 * Math.sin(th + ph));
    c.arc(x1, y1, r1, th + ph, th + TAU - ph);
    c.arc(x2, y2, r2, th - ph, th + ph);
    c.closePath();
  };
}
const lerpP = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

export function styleFor(style) { return profile(style); }

// ====================================================================================
// Wardrobe definitions
// sl = sleeve length (0..1 of arm), long = tails below hips (fraction of leg), suit = covers legs too
// ====================================================================================
const TOP = {
  tshirt: { sl: 0.34, collar: 'crew' }, tank: { sl: 0, collar: 'scoop' }, longsleeve: { sl: 0.93, collar: 'crew' },
  hoodie: { sl: 0.96, hood: 1, pocket: 'kanga', strings: 1, cuff: 1 }, sweater: { sl: 0.96, rib: 1, collar: 'crew', cuff: 1 },
  cardigan: { sl: 0.95, open: 1, buttons: 1, rib: 1, cuff: 1 }, plaid: { sl: 0.93, plaid: 1, collar: 'shirt', buttons: 1 },
  jacket: { sl: 0.95, open: 1, zip: 1, collar: 'shirt', cuff: 1 }, leather: { sl: 0.95, open: 1, zip: 1, collar: 'lapel', gloss: 1 },
  blazer: { sl: 0.93, open: 1, collar: 'lapel', buttons: 1 }, suit: { sl: 0.93, open: 1, collar: 'lapel', tie: 1, buttons: 1 },
  vest: { sl: 0.93, hivis: 1, under: '#5b6b7a' }, scrubs: { sl: 0.34, collar: 'v', pocket: 'chest' },
  uniform: { sl: 0.93, collar: 'shirt', buttons: 1, pocket: 'two', badge: 1, belt: 1 }, firecoat: { sl: 0.97, reflect: 1, long: 0.28, collar: 'high', clasp: 1 },
  chefcoat: { sl: 0.93, double: 1, collar: 'mandarin' }, labcoat: { sl: 0.95, open: 1, long: 0.5, collar: 'lapel', pocket: 'chest' },
  coat: { sl: 0.95, open: 1, long: 0.42, collar: 'lapel', buttons: 1, belt: 1 }, jersey: { sl: 0.34, number: 1, collar: 'v', stripe: 1 },
  overalls: { sl: 0.34, bib: 1 }, kimono: { sl: 0.96, wide: 1, collar: 'kimono', obi: 1 }, tunic: { sl: 0.55, long: 0.2, belt: 1, collar: 'v' },
  fur: { sl: 0.6, fur: 1, belt: 1, long: 0.15 }, armor: { sl: 0.97, metal: 1, suit: 1, plates: 1, belt: 1 },
  spacesuit: { sl: 0.98, suit: 1, panel: 1, puffy: 1 }, hero: { sl: 0.98, suit: 1, emblem: 1, belt: 1, gloves: 1 },
  robe: { sl: 0.95, wide: 1, long: 1.02, trim: 1, collar: 'v', belt: 1 }, dress: { sl: 0.2, skirt: 'dress', collar: 'scoop' },
  tutu: { sl: 0, skirt: 'tutu', collar: 'scoop' }, onesie: { sl: 0.95, suit: 1, snaps: 1, collar: 'crew' }, none: { sl: 0 },
};
const BOTTOM = {
  pants: { len: 1 }, jeans: { len: 1, denim: 1 }, cargo: { len: 1, cargo: 1 }, leggings: { len: 1, tight: 1 }, shorts: { len: 0.5 },
  skirt: { skirt: 0.55 }, pleated: { skirt: 0.5, pleats: 1 }, longskirt: { skirt: 1.05 }, hakama: { len: 1, wide: 1, pleats: 1 }, none: {},
};

// ====================================================================================
// Main draw
// opts: { t, expr, talking, itemOut, style, alpha, mouth, S, squash, light, look }
// ====================================================================================
export function drawCharacter(ctx, ch, pose, opts = {}) {
  if (ch && ch.sprite && ch.sprite.idle) return drawSprite(ctx, ch, pose, opts);
  if (ch && ch.silhouette && !opts._noSil) return drawSilhouette(ctx, ch, (g) => drawCharacter(g, ch, pose, { ...opts, _noSil: true }), { ...opts, pose });
  const prevS = S, prevL = LIGHT;
  S = { ...profile(opts.style), ...(opts.S || {}) };
  if (opts.light) LIGHT = opts.light;
  boilSeed = 0; boilFrame = S.boil ? Math.floor((opts.t || 0) * (S.fps || 10)) : 0;
  try { return drawBody(ctx, ch, pose, opts); } finally { S = prevS; LIGHT = prevL; }
}

function drawBody(ctx, ch, pose, opts) {
  const { J, d, P, hAng, bodyAng } = solve(ch, pose, S);
  const t = opts.t || 0;
  const sp = ch.species || 'human';
  const skin = ch.skin || '#f2c6a0';
  const top = { style: 'tshirt', color: '#4f7cff', ...(ch.top || {}) };
  const bot = { style: 'pants', color: '#2f3446', ...(ch.bottom || {}) };
  const T = TOP[top.style] || TOP.tshirt, B = BOTTOM[bot.style] || BOTTOM.pants;
  const ctxo = { ch, d, P, t, sp, skin, top, bot, T, B, opts, J, metal: sp === 'robot' || (sp === 'dragon' && ch.mech) };
  ctx.save();
  if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
  if (sp === 'ghost') ctx.globalAlpha *= 0.9;
  if (opts.squash && opts.squash !== 1) { const q = opts.squash; ctx.scale(1 / Math.sqrt(q), q); }

  // behind-body layers
  if (ch.cape && ch.cape.on) drawCape(ctx, ctxo, false);
  if (ch.wings || sp === 'dragon') drawWings(ctx, ctxo);
  if (ch.tail || sp === 'dragon' || sp === 'cat') drawTail(ctx, ctxo);
  if (!ch.headImage) withHead(ctx, J, hAng, () => drawHairBack(ctx, ch, d.hr, sp));
  withBody(ctx, J, bodyAng, () => drawBackItem(ctx, ctxo));

  // far limbs
  drawArm(ctx, ctxo, J.shL, J.elL, J.haL, true, null);
  if (sp !== 'ghost') { drawLeg(ctx, ctxo, J.hipL, J.knL, J.anL, J.toL, true); drawLeg(ctx, ctxo, J.hipR, J.knR, J.anR, J.toR, false); }

  // torso & clothing
  withBody(ctx, J, bodyAng, () => drawTorso(ctx, ctxo));

  // neck & head
  if (sp !== 'ghost') {
    const nw = (sp === 'dragon' ? 11 : sp === 'robot' ? 4.5 : 5.2) * Math.sqrt(ch.rig?.build || 1);
    const neckCol = ctxo.metal ? shade(skin, -0.25) : sp === 'dragon' ? skin : shade(skin, -0.05);
    shape(ctx, capsule(J.chest[0], J.chest[1] + 4, nw * 1.1, J.neckTop[0], J.neckTop[1], nw), neckCol, { sz: nw, k: 1.4 });
    if (T.hood || top.style === 'hoodie') withBody(ctx, J, bodyAng, () => drawHoodBack(ctx, ctxo));
  }
  withHead(ctx, J, hAng, () => drawHead(ctx, ctxo));
  if (ch.cape && ch.cape.on) drawCape(ctx, ctxo, true);

  // near arm + held item
  const holds = ch.item && ch.item !== 'none' && (!['sword', 'katana'].includes(ch.item) || opts.itemOut || ch.back !== 'sheath');
  drawArm(ctx, ctxo, J.shR, J.elR, J.haR, false, holds ? { item: ch.item, ang: bodyAng + P.uaR + P.faR } : null);
  ctx.restore();
  return J;
}

function withHead(ctx, J, ang, fn) { ctx.save(); ctx.translate(J.headC[0], J.headC[1]); ctx.rotate(ang * DEG); fn(); ctx.restore(); }
function withBody(ctx, J, ang, fn) { ctx.save(); ctx.translate(J.hip[0], J.hip[1]); ctx.rotate(ang * DEG); fn(); ctx.restore(); }
const far = (c, f) => (f && c && c[0] === '#' ? mix(c, '#2a2440', 0.16) : c);

// ---------------------------------------------------------------- arms & hands
function drawArm(ctx, o, s, e, h, isFar, hold) {
  const { ch, d, sp, skin, top, T, metal } = o;
  const w = d.armW;
  const r1 = w * 0.56, r2 = w * 0.44, r3 = w * 0.36;
  const sk = far(metal ? skin : skin, isFar);
  const sleeveCol = sp === 'ghost' ? sk : far(top.style === 'vest' ? T.under : top.color || '#4f7cff', isFar);
  const upper = capsule(s[0], s[1], r1, e[0], e[1], r2), lower = capsule(e[0], e[1], r2, h[0], h[1], r3);
  if (metal) { drawMetalLimb(ctx, s, e, h, w, sk, isFar); }
  else if (sp === 'dragon') { shapes(ctx, [upper, lower], sk, { szs: [r1, r2] }); }
  else {
    const sl = sp === 'ghost' ? 0.95 : T.sl || 0;
    if (sl < 0.95) shapes(ctx, [upper, lower], sk, { szs: [r1, r2] });
    if (sl > 0) {
      const lenU = d.ua, lenF = d.fa, L = (lenU + lenF) * sl;
      const pad = T.puffy ? 3.2 : T.wide ? 2.4 : 1.4;
      const builds = [], szs = [];
      if (L <= lenU) { const p = lerpP(s, e, L / lenU); builds.push(capsule(s[0], s[1], r1 + pad, p[0], p[1], lerpN(r1, r2, L / lenU) + pad)); szs.push(r1); }
      else {
        const k = Math.min(1, (L - lenU) / lenF), p = lerpP(e, h, k);
        builds.push(capsule(s[0], s[1], r1 + pad, e[0], e[1], r2 + pad), capsule(e[0], e[1], r2 + pad, p[0], p[1], lerpN(r2, r3, k) + pad * (T.wide ? 2 : 1)));
        szs.push(r1, r2);
      }
      shapes(ctx, builds, sleeveCol, { szs });
      // cuff / hem detail
      if (T.cuff || T.reflect || T.hero) {
        const k = Math.max(0, L - lenU) / lenF, p = lerpP(e, h, Math.min(1, k)), q = lerpP(e, h, Math.max(0, Math.min(1, k - 0.14)));
        if (L > lenU) {
          const col = T.reflect ? '#e8ff3c' : shade(sleeveCol, -0.12);
          shape(ctx, capsule(q[0], q[1], r3 + pad + 0.4, p[0], p[1], r3 + pad + 0.4), col, { sz: r3, noShade: !!T.reflect });
        }
      }
      if (top.pattern === 'stripes' && L > 0) stripesOn(ctx, builds[0], s, e, top.color2 || '#ffffff');
    }
  }
  drawHand(ctx, o, e, h, w, isFar, hold);
}
const lerpN = (a, b, k) => a + (b - a) * k;
function stripesOn(ctx, build, a, b, col) {
  ctx.save(); ctx.beginPath(); build(ctx); ctx.clip();
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  ctx.translate(a[0], a[1]); ctx.rotate(ang); ctx.fillStyle = pc(col);
  for (let x = 4; x < 60; x += 9) ctx.fillRect(x, -20, 3.5, 40);
  ctx.restore();
}
function drawMetalLimb(ctx, s, e, h, w, col, isFar) {
  const dark = shade(col, -0.35);
  shape(ctx, capsule(s[0], s[1], w * 0.34, e[0], e[1], w * 0.3), dark, { sz: w * 0.3 });
  shape(ctx, capsule(e[0], e[1], w * 0.3, h[0], h[1], w * 0.26), dark, { sz: w * 0.3 });
  const mid1 = lerpP(s, e, 0.5), mid2 = lerpP(e, h, 0.5);
  const a1 = Math.atan2(e[1] - s[1], e[0] - s[0]), a2 = Math.atan2(h[1] - e[1], h[0] - e[0]);
  shape(ctx, E(mid1[0], mid1[1], Math.hypot(e[0] - s[0], e[1] - s[1]) * 0.42, w * 0.55, a1), col, { sz: w * 0.55 });
  shape(ctx, E(mid2[0], mid2[1], Math.hypot(h[0] - e[0], h[1] - e[1]) * 0.42, w * 0.5, a2), col, { sz: w * 0.5 });
  shape(ctx, C(e[0], e[1], w * 0.42), shade(col, -0.15), { sz: w * 0.4 });
  shape(ctx, C(s[0], s[1], w * 0.55), shade(col, -0.08), { sz: w * 0.5 });
}

function drawHand(ctx, o, e, h, w, isFar, hold) {
  const { ch, sp, skin, top, T, metal } = o;
  const ang = Math.atan2(h[1] - e[1], h[0] - e[0]);
  let col = far(skin, isFar);
  if (ch.gloves) col = far(ch.gloves, isFar); else if (T.gloves || top.style === 'spacesuit') col = far(top.style === 'spacesuit' ? '#e9edf3' : top.color2 || shade(top.color, -0.3), isFar);
  else if (top.style === 'armor') col = far('#b8c0cc', isFar);
  ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate(ang);
  if (hold) {
    // item drawn in a frame aligned with forearm; hand drawn over the grip
    ctx.save(); ctx.translate(w * 0.38, 0); drawItem(ctx, hold.item, o.t, o); ctx.restore();
    shape(ctx, E(w * 0.36, 0, w * 0.5, w * 0.48), col, { sz: w * 0.5 });
    line(ctx, [[w * 0.55, -w * 0.3], [w * 0.62, w * 0.05]], 0.6);
  } else if (sp === 'dragon') {
    shape(ctx, E(w * 0.3, 0, w * 0.48, w * 0.42), col, { sz: w * 0.45 });
    for (const a of [-0.5, 0, 0.5]) shape(ctx, POLY([[w * 0.6, a * w * 0.6 - 2], [w * 1.05, a * w * 0.7], [w * 0.6, a * w * 0.6 + 2]]), '#f3ead2', { sz: 2, noShade: true });
  } else if (metal) {
    shape(ctx, RR(-w * 0.1, -w * 0.4, w * 0.8, w * 0.8, w * 0.2), shade(col, -0.1), { sz: w * 0.4 });
    shape(ctx, RR(w * 0.55, -w * 0.35, w * 0.35, w * 0.25, 2), shade(col, -0.3), { sz: 3 });
    shape(ctx, RR(w * 0.55, w * 0.1, w * 0.35, w * 0.25, 2), shade(col, -0.3), { sz: 3 });
  } else {
    // mitten hand + thumb, reads well at small sizes
    shapes(ctx, [E(w * 0.42, 0, w * 0.54, w * 0.44, 0), E(w * 0.3, -w * 0.4, w * 0.24, w * 0.16, -0.6)], col, { szs: [w * 0.5, w * 0.2] });
    if (S.lw > 0 && !S.glow) line(ctx, [[w * 0.62, -w * 0.18], [w * 0.86, -w * 0.1]], 0.45);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- legs & shoes
function drawLeg(ctx, o, hp, k, a, toe, isFar) {
  const { ch, d, sp, skin, top, bot, T, B, metal } = o;
  const w = d.legW;
  const r1 = w * 0.62, r2 = w * 0.46, r3 = w * 0.36;
  const sk = far(skin, isFar);
  if (metal) { drawMetalLimb(ctx, hp, k, a, w * 1.1, sk, isFar); drawShoe(ctx, o, a, toe, isFar); return; }
  const thigh = capsule(hp[0], hp[1], r1, k[0], k[1], r2), shin = capsule(k[0], k[1], r2, a[0], a[1], r3);
  let legCol = sk, len = 0;
  if (T.suit) { legCol = far(top.style === 'armor' ? '#9aa4b2' : top.style === 'spacesuit' ? '#e9edf3' : top.color, isFar); len = 1; }
  else if (B.len) { legCol = far(bot.color, isFar); len = B.len; }
  if (sp === 'dragon') { shapes(ctx, [capsule(hp[0], hp[1], r1 * 1.15, k[0], k[1], r2 * 1.1), shin], sk, { szs: [r1, r2] }); drawShoe(ctx, o, a, toe, isFar); return; }
  if (len >= 1) {
    if (B.wide && !T.suit) {
      const wi = w * 1.15;
      shape(ctx, POLY([[hp[0] - r1, hp[1] - 4], [hp[0] + r1, hp[1] - 4], [a[0] + wi, a[1] + 3], [a[0] - wi * 0.9, a[1] + 3]]), legCol, { sz: wi });
      line(ctx, [[hp[0], hp[1] + 4], [a[0] + 1, a[1]]], 0.5);
    } else {
      const pad = T.puffy ? 3 : B.tight ? 0 : 1.2;
      shapes(ctx, [capsule(hp[0], hp[1], r1 + pad, k[0], k[1], r2 + pad), capsule(k[0], k[1], r2 + pad, a[0], a[1] - 1, r3 + pad + (B.tight ? 0 : 1))], legCol, { szs: [r1, r2] });
      if (B.denim || bot.style === 'jeans') line(ctx, [lerpP(hp, k, 0.15), lerpP(k, a, 0.9)], 0.35, rgba('#ffffff', 0.25));
      if (B.cargo) shape(ctx, RR(lerpP(hp, k, 0.55)[0] - w * 0.4, lerpP(hp, k, 0.55)[1] - w * 0.35, w * 0.8, w * 0.7, 2), shade(legCol, -0.08), { sz: 4 });
      if (top.style === 'armor') { shape(ctx, C(k[0], k[1], r2 + 2.5), '#c9d1dc', { sz: r2 }); }
      if (top.style === 'spacesuit') { line(ctx, [lerpP(k, a, 0.2), lerpP(k, a, 0.25)], 1.4, '#9aa6b8'); }
      if (T.reflect || ch.hivisPants) shape(ctx, capsule(...lerpP(k, a, 0.55), r2 + 1.6, ...lerpP(k, a, 0.7), r3 + 1.6), '#e8ff3c', { sz: 3, noShade: true });
    }
  } else {
    shapes(ctx, [thigh, shin], sk, { szs: [r1, r2] });
    if (ch.socks) { const sc = far(ch.socks, isFar); shape(ctx, capsule(...lerpP(k, a, ch.socksHigh ? 0.05 : 0.45), r2 + 0.8, a[0], a[1], r3 + 0.8), sc, { sz: r3 }); }
    if (len > 0) { const p = lerpP(hp, k, len * 1.6 > 1 ? 1 : len * 1.6); shape(ctx, capsule(hp[0], hp[1], r1 + 2.4, p[0], p[1], r2 + 3), legCol, { sz: r1 }); }
  }
  drawShoe(ctx, o, a, toe, isFar);
}

function drawShoe(ctx, o, a, toe, isFar) {
  const { ch, d, sp, skin, top, metal } = o;
  const ang = Math.atan2(toe[1] - a[1], toe[0] - a[0]);
  const f = d.foot, w = d.legW;
  let style = ch.shoeStyle || (top.style === 'armor' || top.style === 'firecoat' || top.style === 'spacesuit' || top.style === 'hero' ? 'boot' : 'shoe');
  if (sp === 'dragon' || sp === 'cat' || ch.shoes === 'none') style = 'barefoot';
  const col = far(ch.shoes || '#2a2a33', isFar);
  ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(ang);
  const h = w * 0.42;
  if (metal) { shape(ctx, POLY([[-w * 0.45, -h], [f * 0.6, -h], [f + 5, 1], [f + 5, 5.5], [-w * 0.5, 5.5]]), shade(skin, -0.2), { sz: 6 }); ctx.restore(); return; }
  if (style === 'barefoot') {
    const c2 = sp === 'dragon' ? far(skin, isFar) : far(skin, isFar);
    shape(ctx, POLY([[-w * 0.38, -h * 0.8], [f * 0.5, -h * 0.4], [f + 2, -h * 0.2, f + 3, 2.5], [f + 1, 5.5], [-w * 0.42, 5.5], [-w * 0.6, 2, -w * 0.38, -h * 0.8]]), c2, { sz: 5 });
    if (sp === 'dragon') for (const x of [f * 0.7, f + 2]) shape(ctx, POLY([[x, 1], [x + 6, 4], [x, 5.5]]), '#f3ead2', { sz: 2, noShade: true });
    ctx.restore(); return;
  }
  const tall = style === 'boot' ? h * 2.6 : style === 'heel' || style === 'flat' ? h * 0.6 : h;
  const toeY = style === 'heel' ? 3 : 1;
  const path = POLY([[-w * 0.44, -tall], [w * 0.3, -tall], [f * 0.45, -h * 0.75], [f + 3, -h * 0.55, f + 4.5, toeY + 1.5], [f + 4.5, 5.6], [-w * 0.5, 5.6], [-w * 0.62, 1, -w * 0.44, -tall * 0.6]]);
  shape(ctx, path, col, {
    sz: 6, detail: (g, c) => {
      if (style === 'sneaker') { g.fillStyle = pc('#f4f4f6'); g.fillRect(-20, 2.4, 60, 8); g.fillStyle = rgba('#ffffff', 0.9); g.fillRect(f * 0.1, -h * 0.9, 2, h); g.fillRect(f * 0.3, -h * 0.75, 2, h); }
      else if (style === 'boot') { g.fillStyle = shade(c, -0.4); g.fillRect(-20, 3.2, 60, 8); g.fillStyle = shade(c, 0.12); g.fillRect(-20, -tall, 60, 3); }
      else if (style === 'heel') { g.fillStyle = shade(c, -0.35); g.fillRect(-w * 0.5, 0, w * 0.32, 8); }
      else { g.fillStyle = shade(c, -0.35); g.fillRect(-20, 3.8, 60, 8); }
    },
  });
  ctx.restore();
}

// ---------------------------------------------------------------- torso & clothing (body frame: hip at 0, up = -y)
function torsoGeo(o) {
  const { d, ch } = o;
  const to = d.to, sw = d.sw, hw = d.hw;
  const adult = (ch.rig?.height ?? 1) > 0.9;
  const fem = ch.gender === 'f' && adult;
  const wm = fem ? 0.8 : o.sp === 'dragon' ? 1.05 : 0.92;
  const hm = fem ? 1.08 : 1;
  return { to, sw, hw: hw * hm, wm, cx: sw * 0.32, fem };
}
function torsoBuild(g, hem = 13, flare = 0) {
  const { to, sw, hw, wm } = g;
  const bottom = hem >= 12 ? [[hw * 0.6, 13, 0, 13], [-hw * 0.6, 13, -hw * 0.98, -3]] : [[-hw * 0.98 - flare, hem]];
  return POLY([[-sw * 0.6, -to], [0, -to - 2.5, sw * 0.62, -to], [sw * 0.98, -to + 2, sw * 0.98, -to + 11], [sw * 0.98, -to * 0.7, hw * wm, -to * 0.45],
    [hw * wm * 1.02, -to * 0.25, hw * 1.02 + (hem < 12 ? flare : 0), hem < 12 ? hem : -3], ...bottom,
    [-hw * wm * 1.02, -to * 0.25, -hw * wm * 0.95, -to * 0.45], [-sw * 0.92, -to * 0.7, -sw * 0.92, -to + 11], [-sw * 0.92, -to + 2, -sw * 0.6, -to]]);
}

function drawTorso(ctx, o) {
  const { ch, d, sp, skin, top, bot, T, B, t, metal } = o;
  const g = torsoGeo(o); const { to, sw, hw, cx } = g;
  const legLen = d.th + d.sh;
  const tc = top.color || '#4f7cff', tc2 = top.color2 || shade(tc, 0.35);
  if (metal) return drawMetalTorso(ctx, o, g);
  if (sp === 'ghost') return drawGhostBody(ctx, o, g);
  // 1) base body / pelvis
  const baseCol = T.suit ? (top.style === 'armor' ? '#9aa4b2' : top.style === 'spacesuit' ? '#e9edf3' : tc) : (B.len || B.skirt) ? bot.color : skin;
  shape(ctx, torsoBuild(g), sp === 'dragon' ? skin : baseCol, { sz: sw });
  if (sp === 'dragon') {
    shape(ctx, E(sw * 0.35, -to * 0.45, sw * 0.6, to * 0.5), ch.belly || '#f6e3a1', { sz: sw * 0.5, detail: (c) => { for (let y = -to * 0.85; y < 0; y += 9) { c.fillStyle = rgba('#000000', 0.12); c.fillRect(-sw, y, sw * 3, 1.6); } } });
    if (ch.mech) mechPanels(ctx, g);
    return;
  }
  // 2) top garment
  if (top.style !== 'none') {
    const hem = T.suit ? 13 : (top.style === 'tank' || top.style === 'tshirt' || top.style === 'jersey' || top.style === 'scrubs') ? 3 : top.style === 'dress' || top.style === 'tutu' ? -to * 0.32 : 5;
    const body = top.style === 'vest' ? '#e8ff3c' : top.style === 'overalls' ? tc2 : tc;
    if (top.style === 'vest') shape(ctx, torsoBuild(g, hem, 1.5), T.under, { sz: sw }); // long-sleeve tee under hi-vis
    const build = top.style === 'tank' ? tankBuild(g) : torsoBuild(g, hem, T.puffy ? 2.5 : 1.5);
    shape(ctx, build, top.style === 'vest' ? '#ff9f1c' : body, { sz: sw, detail: (c, col) => topDetail(c, o, g, col, hem) });
    if (top.style === 'overalls') drawBib(ctx, o, g);
  }
  // 3) skirts, dresses, coat tails, robes
  if (B.skirt && !T.suit && !(T.long >= 1)) {
    const L = legLen * B.skirt, flare = B.skirt > 0.9 ? hw * 0.6 : hw * 0.45;
    shape(ctx, POLY([[-hw * 1.02, -6], [hw * 1.06, -6], [hw * 1.06 + flare, L - 14], [0, L - 6, -hw * 1.02 - flare, L - 14]]), bot.color, {
      sz: hw, detail: (c, col) => { if (B.pleats || bot.style === 'pleated') for (let x = -hw * 1.6; x < hw * 1.8; x += 7) line(c, [[x * 0.6, -4], [x, L]], 0.5, shade(col, -0.25)); if (bot.pattern === 'plaid') plaid(c, bot.color2 || '#ffffff', hw * 3, L); },
    });
  }
  if (T.skirt === 'dress') {
    const L = legLen * 0.62 - to * 0.3;
    shape(ctx, POLY([[-hw * 0.9, -to * 0.36], [hw * 0.95, -to * 0.36], [hw * 1.7, L], [0, L + 10, -hw * 1.65, L]]), tc, { sz: hw * 1.2, detail: (c, col) => { line(c, [[-hw * 0.9, -to * 0.33], [hw * 0.95, -to * 0.33]], 1.2, shade(col, -0.2)); if (top.pattern) patternFill(c, top.pattern, top.color2 || '#ffffff', hw * 4, L + to); } });
    if (top.color2 && !top.pattern) shape(ctx, RR(-hw * 0.95, -to * 0.42, hw * 1.95, 6, 3), top.color2, { sz: 3 });
  }
  if (T.skirt === 'tutu') {
    for (let i = 0; i < 2; i++) {
      const y = -6 + i * 4, wdt = hw * (2.1 - i * 0.25);
      const pts = [[-wdt, y + 6]]; for (let k = 0; k <= 8; k++) { const x = -wdt + (wdt * 2 * k) / 8; pts.push([x, y + (k % 2 ? 16 : 10)]); }
      pts.push([wdt, y + 6], [wdt * 0.6, y - 6], [-wdt * 0.6, y - 6]);
      shape(ctx, POLY(pts), i ? shade(tc, 0.18) : tc, { sz: 10, alpha: 0.95 });
    }
  }
  if (T.long) {
    const L = Math.min(legLen * T.long, legLen - 4);
    const flare = T.wide ? hw * 0.55 : hw * 0.3;
    const open = T.open && T.long < 1;
    shape(ctx, POLY([[-hw * 1.05, -8], [hw * 1.08, -8], [hw * 1.08 + flare, L], [0, L + 4, -hw * 1.05 - flare, L]]), tc, {
      sz: hw, detail: (c, col) => {
        if (open) { c.fillStyle = rgba('#000000', 0.18); c.beginPath(); c.moveTo(cx, -8); c.lineTo(cx + flare * 0.6, L + 6); c.lineTo(cx + flare * 0.6 + 4, L + 6); c.lineTo(cx + 2, -8); c.fill(); line(c, [[cx, -8], [cx + flare * 0.6, L + 4]], 0.6); }
        if (T.trim) { c.fillStyle = pc(tc2); c.fillRect(-hw * 3, L - 6, hw * 6, 8); }
        if (T.reflect) { c.fillStyle = '#e8ff3c'; c.fillRect(-hw * 3, L * 0.55, hw * 6, 4); c.fillStyle = '#c9cfd6'; c.fillRect(-hw * 3, L * 0.55 + 1.3, hw * 6, 1.4); }
      },
    });
  }
  // 4) accessories on the body
  drawBodyAcc(ctx, o, g);
}

function tankBuild(g) {
  const { to, sw, hw, wm } = g;
  return POLY([[-sw * 0.35, -to + 1], [-sw * 0.2, -to + 6, sw * 0.2, -to + 6], [sw * 0.45, -to + 1], [sw * 0.8, -to + 4], [sw * 0.9, -to * 0.7, hw * wm, -to * 0.45], [hw * wm * 1.02, -to * 0.2, hw * 1.03, 3], [-hw, 3], [-hw * wm, -to * 0.2, -hw * wm * 0.95, -to * 0.45], [-sw * 0.85, -to * 0.7, -sw * 0.7, -to + 4]]);
}

function plaid(c, col, W, H) {
  c.save(); c.globalAlpha *= 0.45; c.fillStyle = pc(col);
  for (let x = -W; x < W; x += 9) c.fillRect(x, -H * 2, 3, H * 4);
  for (let y = -H * 2; y < H * 2; y += 9) c.fillRect(-W, y, W * 2, 3);
  c.globalAlpha *= 0.6; c.fillStyle = rgba('#000000', 0.5);
  for (let x = -W + 5; x < W; x += 18) c.fillRect(x, -H * 2, 1, H * 4);
  c.restore();
}
function patternFill(c, pattern, col, W, H) {
  c.save(); c.fillStyle = pc(col);
  if (pattern === 'stripes') for (let y = -H; y < H; y += 10) c.fillRect(-W, y, W * 2, 4);
  else if (pattern === 'dots' || pattern === 'floral') for (let y = -H; y < H; y += 9) for (let x = -W + ((y / 9) & 1) * 5; x < W; x += 10) { if (pattern === 'floral') { for (let a = 0; a < 5; a++) { c.beginPath(); c.arc(x + Math.cos(a * 1.26) * 2.2, y + Math.sin(a * 1.26) * 2.2, 1.5, 0, TAU); c.fill(); } } else { c.beginPath(); c.arc(x, y, 1.8, 0, TAU); c.fill(); } }
  else if (pattern === 'plaid') plaid(c, col, W, H);
  else if (pattern === 'star') star(c, 8, -H * 0.15, 7);
  c.restore();
}

function topDetail(c, o, g, col, hem) {
  const { top, T, skin, ch } = o; const { to, sw, hw, cx } = g;
  const tc2 = top.color2 || shade(col, 0.35);
  const ink = (w = 0.6, cc) => cc || (S.lw > 0 ? olFor(col) : shade(col, -0.35));
  if (T.plaid || top.pattern === 'plaid') plaid(c, top.color2 || '#1f2230', sw * 3, to);
  else if (top.pattern && top.style !== 'dress') patternFill(c, top.pattern, top.color2 || '#ffffff', sw * 3, to);
  if (T.rib) { c.fillStyle = shade(col, -0.12); c.fillRect(-sw * 2, hem - 6, sw * 4, 6); for (let x = -sw; x < sw * 1.2; x += 3) c.fillRect(x, hem - 6, 1, 6); }
  if (T.fur) { c.fillStyle = rgba('#ffffff', 0.12); for (let i = 0; i < 40; i++) { const x = ((i * 37) % 60) - 30, y = -((i * 53) % Math.floor(to)); c.fillRect(x, y, 1.2, 5); } }
  if (T.gloss) { c.fillStyle = rgba('#ffffff', 0.18); c.fillRect(-sw * 0.2, -to, 4, to); }
  if (T.metal || T.plates) { for (let y = -to * 0.66; y < 0; y += to * 0.22) line(c, [[-sw, y], [sw * 0.4, y + 3, sw, y]], 0.6); shape(c, E(cx, -to * 0.62, sw * 0.55, to * 0.22), shade(col, 0.15), { sz: 8 }); }
  if (T.panel) { shape(c, RR(cx - 9, -to * 0.62, 18, 14, 3), '#cfd6e2', { sz: 5, detail: (cc) => { dot(cc, -5 + cx, -to * 0.62 + 5, 2, '#e5484d'); dot(cc, cx, -to * 0.62 + 5, 2, '#22c55e'); dot(cc, cx + 5, -to * 0.62 + 5, 2, '#3b82f6'); } }); }
  if (T.hivis || top.style === 'vest') { c.fillStyle = '#e8ff3c'; for (const y of [-to * 0.55, -to * 0.3]) { c.fillRect(-sw * 2, y, sw * 4, 5); c.fillStyle = '#c9cfd6'; c.fillRect(-sw * 2, y + 1.8, sw * 4, 1.6); c.fillStyle = '#e8ff3c'; } c.fillRect(cx - 3, -to, 6, to); }
  if (T.reflect) { c.fillStyle = '#e8ff3c'; for (const y of [-to * 0.45, -8]) { c.fillRect(-sw * 2, y, sw * 4, 5); c.fillStyle = '#c9cfd6'; c.fillRect(-sw * 2, y + 1.8, sw * 4, 1.4); c.fillStyle = '#e8ff3c'; } }
  if (T.stripe) { c.fillStyle = pc(tc2); c.fillRect(-sw * 2, -to + 9, sw * 4, 3); }
  if (T.number) { c.save(); c.fillStyle = pc(top.color2 || '#ffffff'); c.font = `900 ${to * 0.34}px "Bricolage Grotesque", Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(top.number ?? 10), cx - 1, -to * 0.45); c.restore(); }
  if (T.emblem) heroEmblem(c, o, cx, -to * 0.62, sw * 0.42);
  if (T.obi) { c.fillStyle = pc(top.color2 || '#7a1f2b'); c.fillRect(-sw * 2, -to * 0.32, sw * 4, to * 0.18); }
  // collars & closures
  const ny = -to;
  if (T.hood) { shape(c, POLY([[cx - sw * 0.75, ny - 1], [cx + 9, ny - 1], [cx + 3, ny + 9], [cx - sw * 0.5, ny + 7]]), shade(col, -0.08), { sz: 4 }); if (T.strings) { line(c, [[cx - 2, ny + 6], [cx - 3, ny + 22]], 0.5, '#f4f4f6'); line(c, [[cx + 4, ny + 6], [cx + 4, ny + 20]], 0.5, '#f4f4f6'); } }
  if (T.pocket === 'kanga') { shape(c, POLY([[cx - sw * 0.6, -to * 0.32], [cx + sw * 0.55, -to * 0.32], [cx + sw * 0.75, -4], [cx - sw * 0.8, -4]]), shade(col, -0.05), { sz: 5 }); }
  const opening = (inner) => { c.fillStyle = pc(inner); c.beginPath(); c.moveTo(cx - 7, ny); c.lineTo(cx + 8, ny); c.lineTo(cx + 2, -to * 0.42); c.closePath(); c.fill(); };
  switch (T.collar) {
    case 'crew': line(c, [[cx - 8, ny + 1], [cx, ny + 6, cx + 8, ny + 1]], 0.7, ink()); break;
    case 'scoop': c.fillStyle = pc(skin); c.beginPath(); c.moveTo(cx - 9, ny); c.quadraticCurveTo(cx, ny + 11, cx + 9, ny); c.fill(); line(c, [[cx - 9, ny], [cx, ny + 11, cx + 9, ny]], 0.7, ink()); break;
    case 'v': c.fillStyle = pc(skin); c.beginPath(); c.moveTo(cx - 7, ny); c.lineTo(cx + 7, ny); c.lineTo(cx, ny + 12); c.fill(); line(c, [[cx - 7, ny], [cx, ny + 12], [cx + 7, ny]], 0.7, ink()); break;
    case 'shirt': shape(c, POLY([[cx - 9, ny - 1], [cx, ny + 8], [cx - 2, ny + 1]]), top.style === 'plaid' ? col : tc2, { sz: 3 }); shape(c, POLY([[cx + 9, ny - 1], [cx, ny + 8], [cx + 2, ny + 1]]), top.style === 'plaid' ? col : tc2, { sz: 3 }); break;
    case 'mandarin': case 'high': shape(c, RR(cx - 9, ny - (T.collar === 'high' ? 4 : 1), 18, T.collar === 'high' ? 9 : 5, 2), shade(col, -0.06), { sz: 3 }); break;
    case 'kimono': c.fillStyle = pc('#f4f1ea'); c.beginPath(); c.moveTo(cx - 8, ny); c.lineTo(cx + 2, -to * 0.35); c.lineTo(cx + 6, -to * 0.35); c.lineTo(cx - 3, ny); c.fill(); line(c, [[cx + 9, ny], [cx - 2, -to * 0.35]], 0.8, ink()); break;
    case 'lapel': {
      const inner = top.style === 'suit' || top.style === 'blazer' ? (top.style === 'suit' ? '#ffffff' : top.color2 || '#f4efe6') : top.style === 'labcoat' ? (o.ch.under || '#7aa0c8') : top.style === 'leather' ? '#2b2b33' : shade(tc2, -0.1);
      opening(inner);
      if (T.tie) { shape(c, POLY([[cx - 1.8, ny + 2], [cx + 2.4, ny + 2], [cx + 3.6, -to * 0.5], [cx + 0.3, -to * 0.43], [cx - 2.8, -to * 0.5]]), top.color2 || '#b91c1c', { sz: 2, noShade: true }); }
      shape(c, POLY([[cx - 8, ny], [cx - 3, ny + 5], [cx - 6, ny + 9], [cx + 1, -to * 0.42], [cx - 3, -to * 0.42], [cx - 11, ny + 4]]), shade(col, -0.12), { sz: 3 });
      line(c, [[cx + 8, ny], [cx + 2, -to * 0.42]], 0.7, ink());
      break;
    }
  }
  if (T.open && T.collar !== 'lapel') { opening(T.zip ? '#2b2b33' : top.style === 'cardigan' ? (top.color2 || '#f4efe6') : '#ffffff'); line(c, [[cx + 1, ny + 2], [cx + 1, hem]], 0.7, ink()); }
  if (T.open && T.collar === 'lapel') line(c, [[cx + 1, -to * 0.42], [cx + 1, hem]], 0.7, ink());
  if (T.zip) line(c, [[cx + 3, ny + 2], [cx + 3, hem]], 0.5, rgba('#d9d9e0', 0.8));
  if (T.buttons) for (let y = -to * 0.36; y < hem - 2; y += 9) dot(c, cx + 2.5, y, 1.4, shade(col, -0.45));
  if (T.double) for (let y = -to * 0.75; y < -6; y += 10) { dot(c, cx - 4, y, 1.5, shade(col, -0.35)); dot(c, cx + 6, y, 1.5, shade(col, -0.35)); }
  if (T.snaps) for (let y = -to * 0.6; y < 6; y += 10) dot(c, cx, y, 1.5, shade(col, 0.4));
  if (T.clasp) for (let y = -to * 0.8; y < -2; y += 11) { c.fillStyle = '#1b1b22'; c.fillRect(cx - 4, y, 8, 2.6); }
  if (T.pocket === 'chest') line(c, [[cx - sw * 0.75, -to * 0.62], [cx - sw * 0.15, -to * 0.62]], 0.7, ink());
  if (T.pocket === 'two') { for (const px of [cx - sw * 0.6, cx + sw * 0.38]) { shape(c, RR(px - 5, -to * 0.68, 10, 9, 2), shade(col, -0.05), { sz: 3 }); } }
  if (T.badge) { c.save(); c.translate(cx - sw * 0.6, -to * 0.72); star(c, 0, 0, 4.5); c.fillStyle = '#f5c542'; c.fill(); c.restore(); }
  if (T.belt) { c.fillStyle = pc(o.top.style === 'hero' ? (top.color2 || '#f5c542') : '#2a2018'); c.fillRect(-sw * 2, -6, sw * 4, 5); c.fillStyle = pc('#d9b45a'); c.fillRect(cx - 3.5, -6.5, 7, 6); }
}

function heroEmblem(c, o, x, y, r) {
  // Original "spark shield" emblem — a rounded shield with a lightning spark (not any existing hero's logo)
  const col2 = o.top.color2 || '#f5c542';
  c.save(); c.translate(x, y);
  c.beginPath(); c.moveTo(-r, -r * 0.7); c.quadraticCurveTo(0, -r * 1.05, r, -r * 0.7); c.quadraticCurveTo(r * 0.95, r * 0.45, 0, r * 1.05); c.quadraticCurveTo(-r * 0.95, r * 0.45, -r, -r * 0.7);
  c.fillStyle = pc(col2); c.fill(); c.lineWidth = Math.max(1, S.lw * 0.7); c.strokeStyle = S.lw ? olFor(col2) : shade(col2, -0.4); c.stroke();
  c.beginPath(); c.moveTo(r * 0.15, -r * 0.65); c.lineTo(-r * 0.35, r * 0.1); c.lineTo(0, r * 0.1); c.lineTo(-r * 0.15, r * 0.75); c.lineTo(r * 0.4, -r * 0.05); c.lineTo(r * 0.05, -r * 0.05); c.closePath();
  c.fillStyle = pc(o.top.color || '#2463eb'); c.fill();
  c.restore();
}

function drawBib(ctx, o, g) {
  const { bot, top } = o; const { to, sw, hw, cx } = g;
  const col = bot.style === 'none' ? '#3d6fb3' : bot.color;
  shape(ctx, POLY([[cx - sw * 0.55, -to * 0.62], [cx + sw * 0.6, -to * 0.62], [cx + sw * 0.66, -4], [hw * 1.05, -2], [hw, 12], [-hw, 12], [-hw * 1.02, -2], [cx - sw * 0.7, -4]]), col, {
    sz: sw, detail: (c, cc) => { line(c, [[cx - sw * 0.35, -to * 0.42], [cx + sw * 0.35, -to * 0.42]], 0.5, shade(cc, -0.3)); dot(c, cx - sw * 0.45, -to * 0.58, 1.8, '#d9b45a'); dot(c, cx + sw * 0.45, -to * 0.58, 1.8, '#d9b45a'); },
  });
  line(ctx, [[cx - sw * 0.45, -to * 0.6], [-sw * 0.4, -to - 1]], 1.6, pc(col));
  line(ctx, [[cx + sw * 0.45, -to * 0.6], [sw * 0.75, -to + 2]], 1.6, pc(col));
}

function drawMetalTorso(ctx, o, g) {
  const { skin, top, ch, t } = o; const { to, sw, hw, cx } = g;
  shape(ctx, capsule(0, -4, hw * 0.7, 0, 8, hw * 0.75), shade(skin, -0.3), { sz: hw });
  shape(ctx, RR(-sw * 1.05, -to - 2, sw * 2.1, to * 0.82, sw * 0.5), skin, {
    sz: sw, detail: (c, col) => {
      c.fillStyle = shade(col, -0.18); c.fillRect(-sw * 2, -to * 0.32, sw * 4, 3);
      const glow = top.color || '#39d0ff';
      c.save(); c.shadowColor = glow; c.shadowBlur = 10; c.fillStyle = pc(glow);
      c.beginPath(); c.arc(cx, -to * 0.62, 6 + Math.sin(t * 4) * 0.8, 0, TAU); c.fill(); c.restore();
      for (const x of [-sw * 0.6, sw * 0.6]) dot(c, x, -to * 0.88, 1.6, shade(col, -0.4));
    },
  });
}
function mechPanels(ctx, g) {
  const { to, sw } = g;
  for (let y = -to * 0.8; y < -4; y += to * 0.2) line(ctx, [[-sw * 0.6, y], [sw * 0.8, y]], 0.5);
  ctx.save(); ctx.shadowColor = '#3cf2ff'; ctx.shadowBlur = 12; dot(ctx, sw * 0.3, -to * 0.55, 5, '#3cf2ff'); ctx.restore();
}
function drawGhostBody(ctx, o, g) {
  const { skin, d, t } = o; const { to, sw, hw } = g;
  const L = d.th + d.sh;
  const pts = [[-sw, -to + 6], [0, -to - 10, sw, -to + 6], [sw * 1.2, 0, hw * 1.3, L * 0.6]];
  for (let i = 0; i <= 6; i++) { const x = hw * 1.3 - (hw * 2.6 * i) / 6; pts.push([x, L * 0.6 + (i % 2 ? 10 : 0) + Math.sin(t * 4 + i) * 3]); }
  pts.push([-sw * 1.2, 0, -sw, -to + 6]);
  shape(ctx, POLY(pts), skin, { sz: sw * 1.2 });
}

function drawBodyAcc(ctx, o, g) {
  const { ch, t } = o; const { to, sw, hw, cx } = g;
  const acc = Array.isArray(ch.acc) ? ch.acc : ch.acc ? [ch.acc] : [];
  if (ch.back === 'backpack' || ch.back === 'airtank' || ch.back === 'quiver' || acc.includes('satchel')) {
    const col = ch.backColor || (ch.back === 'quiver' ? '#6b4226' : '#3a3f4b');
    line(ctx, [[-sw * 0.5, -to + 1], [0, -to * 0.6, sw * 0.5, -to * 0.35]], 2.6, pc(shade(col, -0.1)));
  }
  if (acc.includes('apron')) {
    const col = ch.apronColor || '#f4f1ea';
    shape(ctx, POLY([[cx - sw * 0.5, -to * 0.78], [cx + sw * 0.55, -to * 0.78], [cx + sw * 0.75, -to * 0.32], [hw * 1.2, 30], [-hw * 0.4, 32], [-hw * 0.6, -to * 0.3]]), col, { sz: sw, detail: (c, cc) => { c.fillStyle = shade(cc, -0.1); c.fillRect(cx - 6, -to * 0.35, 12, 10); } });
    line(ctx, [[cx - sw * 0.45, -to * 0.78], [cx - 4, -to + 1]], 0.7);
  }
  if (acc.includes('tie') && !(TOP[o.top.style] || {}).tie) shape(ctx, POLY([[cx - 1.8, -to + 3], [cx + 2.4, -to + 3], [cx + 3.6, -to * 0.45], [cx + 0.3, -to * 0.38], [cx - 2.8, -to * 0.45]]), ch.tieColor || '#b91c1c', { sz: 2, noShade: true });
  if (acc.includes('bowtie')) { const c2 = ch.tieColor || '#e5484d'; shape(ctx, POLY([[cx, -to + 4], [cx - 7, -to], [cx - 7, -to + 8]]), c2, { sz: 2 }); shape(ctx, POLY([[cx, -to + 4], [cx + 7, -to], [cx + 7, -to + 8]]), c2, { sz: 2 }); }
  if (acc.includes('necklace')) { line(ctx, [[cx - 8, -to + 1], [cx, -to + 11, cx + 8, -to + 1]], 0.6, '#f5d27a'); dot(ctx, cx, -to + 11, 2.2, ch.gemColor || '#e5484d'); }
  if (acc.includes('scarf')) {
    const col = ch.scarfColor || '#e5484d';
    shape(ctx, RR(cx - sw * 0.85, -to - 3, sw * 1.7, 9, 4), col, { sz: 4 });
    shape(ctx, POLY([[cx - 6, -to + 3], [cx - 1, -to + 3], [cx + 1 + Math.sin(t * 3) * 1.5, -to * 0.45], [cx - 6 + Math.sin(t * 3) * 1.5, -to * 0.48]]), shade(col, -0.05), { sz: 3 });
  }
  if (acc.includes('stethoscope')) {
    line(ctx, [[-sw * 0.45, -to + 1], [cx - 6, -to * 0.45, cx - 4, -to * 0.28]], 0.9, '#2a2a33');
    line(ctx, [[sw * 0.55, -to + 2], [cx + 5, -to * 0.5, cx + 3, -to * 0.35]], 0.9, '#2a2a33');
    dot(ctx, cx - 4, -to * 0.26, 3.2, '#c9cfd6');
  }
  if (acc.includes('badge') && !(TOP[o.top.style] || {}).badge) { ctx.save(); ctx.translate(cx - sw * 0.55, -to * 0.7); star(ctx, 0, 0, 4.5); ctx.fillStyle = '#f5c542'; ctx.fill(); ctx.restore(); }
  if (acc.includes('belt') && !(TOP[o.top.style] || {}).belt) { shape(ctx, RR(-hw * 1.05, -6, hw * 2.1, 5, 1), '#2a2018', { sz: 2, noShade: true }); shape(ctx, RR(cx - 3.5, -7, 7, 7, 1), '#d9b45a', { sz: 2, noShade: true }); }
  if (acc.includes('watch')) { /* drawn on wrist by hand (implicit) */ }
}

function drawHoodBack(ctx, o) {
  const g = torsoGeo(o); const col = o.top.color;
  shape(ctx, E(-g.sw * 0.3, -g.to - 4, g.sw * 0.75, 10, -0.15), shade(col, -0.06), { sz: 8 });
}

function drawBackItem(ctx, o) {
  const { ch, t } = o; const g = torsoGeo(o); const { to, sw } = g;
  const b = ch.back; if (!b || b === 'none') return;
  if (b === 'backpack') {
    const col = ch.backColor || '#3a3f4b';
    shape(ctx, RR(-sw * 1.55, -to + 4, sw * 0.95, to * 0.68, 7), col, { sz: 10, detail: (c, cc) => { c.fillStyle = shade(cc, -0.15); c.fillRect(-sw * 1.6, -to * 0.45, sw, 10); } });
  } else if (b === 'airtank') {
    for (const dx of [0, 7]) shape(ctx, RR(-sw * 1.45 + dx, -to + 2, 11, to * 0.72, 5), ch.backColor || '#c9cfd6', { sz: 5 });
  } else if (b === 'quiver') {
    ctx.save(); ctx.translate(-sw * 0.9, -to * 0.5); ctx.rotate(-0.45);
    for (let i = 0; i < 3; i++) { line(ctx, [[-3 + i * 3, -to * 0.55], [-3 + i * 3, -to * 0.8]], 0.6, '#7a5230'); shape(ctx, POLY([[-6 + i * 3, -to * 0.8], [-3 + i * 3, -to * 0.92], [0 + i * 3, -to * 0.8]]), '#e5e5ea', { sz: 2 }); }
    shape(ctx, RR(-7, -to * 0.55, 14, to * 0.8, 5), '#6b4226', { sz: 6 }); ctx.restore();
  } else if (b === 'guitar') {
    ctx.save(); ctx.translate(-sw * 0.8, -to * 0.45); ctx.rotate(0.6); drawGuitar(ctx, 0.9); ctx.restore();
  } else if (b === 'sheath') {
    ctx.save(); ctx.translate(-sw * 0.7, -to * 0.55); ctx.rotate(-0.7);
    shape(ctx, RR(-3.5, -2, 7, to * 0.95, 3), '#2a1e16', { sz: 3 });
    shape(ctx, RR(-9, -6, 18, 4, 2), '#c9a24a', { sz: 2 });
    shape(ctx, RR(-2.5, -24, 5, 18, 2), '#3a2a1e', { sz: 2 }); ctx.restore();
  }
}

// ---------------------------------------------------------------- cape, wings, tail
function drawCape(ctx, o, front) {
  const { ch, J, d, P, t } = o;
  const col = ch.cape.color || '#b3263a', lining = ch.cape.color2 || shade(col, -0.3);
  if (front) { // clasp at the collar
    const p = lerpP(J.shR, J.chest, 0.4);
    shape(ctx, C(p[0], p[1] + 3, 3.4), '#f5c542', { sz: 3 });
    return;
  }
  const speed = Math.min(1, Math.abs(P.lean) / 25 + (P.hipY < -30 ? 0.6 : 0));
  const sway = Math.sin(t * 2.4) * (6 + speed * 6);
  const a = J.shL, b = J.shR; const len = d.to + d.th * 1.25;
  const back = -12 - speed * 34;
  const pts = [[a[0] - 5, a[1] - 3], [b[0] + 5, b[1] - 3], [b[0] - 2, b[1] + len * 0.55, b[0] - 8 + sway * 0.6 + back * 0.4, b[1] + len]];
  for (let i = 1; i <= 4; i++) { const k = i / 4; pts.push([b[0] - 8 + back * 0.4 + (a[0] - 30 + back - b[0] + 8 - back * 0.4) * k + sway * (1 + k), b[1] + len + Math.sin(t * 5 + i * 1.7) * 3 * (i % 2 ? 1 : -1) - k * 4]); }
  pts.push([a[0] - 16 + back * 0.6, a[1] + len * 0.5, a[0] - 5, a[1] - 3]);
  shape(ctx, POLY(pts), col, { sz: 18, detail: (c) => { c.fillStyle = rgba('#000000', 0.12); c.beginPath(); c.moveTo(a[0] - 14 + sway * 0.4, a[1] + 6); c.quadraticCurveTo(a[0] - 18 + back * 0.6, a[1] + len * 0.6, a[0] - 22 + back + sway * 1.8, a[1] + len); c.lineTo(a[0] - 26 + back + sway * 1.8, a[1] + len); c.quadraticCurveTo(a[0] - 22 + back * 0.6, a[1] + len * 0.6, a[0] - 16, a[1] + 6); c.fill(); } });
  shape(ctx, POLY([[a[0] - 6, a[1] - 4], [b[0] + 6, b[1] - 4], [b[0] + 2, b[1] + 6], [a[0] - 4, a[1] + 6]]), lining, { sz: 4 });
}

function drawWings(ctx, o) {
  const { ch, J, d, P, t, sp } = o;
  const style = ch.wingStyle || (sp === 'dragon' ? 'bat' : 'feather');
  const col = ch.wingColor || (sp === 'dragon' ? shade(ch.skin || '#2f9e5a', -0.15) : style === 'fairy' ? '#b9f3ff' : '#f4f4f8');
  const flying = P.hipY < -25 || P.wing != null;
  const flap = P.wing != null ? P.wing : Math.sin(t * (flying ? 9 : 2)) * (flying ? 26 : 6);
  const root = lerpP(J.shL, J.chest, 0.3);
  const size = sp === 'dragon' ? d.to * 1.5 : style === 'fairy' ? d.to * 0.85 : d.to * 1.1;
  ctx.save(); ctx.translate(root[0] - 4, root[1] + 4); ctx.rotate((-20 - flap) * DEG);
  if (style === 'bat') {
    const pts = [[0, 0], [-size * 0.25, -size * 0.75], [-size * 0.5, -size * 0.95], [-size * 1.05, -size * 0.7]];
    pts.push([-size * 0.85, -size * 0.45, -size * 0.92, -size * 0.18], [-size * 0.62, -size * 0.25, -size * 0.6, 0.02 * size], [-size * 0.35, -size * 0.12, -size * 0.25, size * 0.15]);
    shape(ctx, POLY(pts), col, { sz: size * 0.4, detail: (c) => { for (const p of [[-size * 1.05, -size * 0.7], [-size * 0.92, -size * 0.18], [-size * 0.6, 0.02 * size]]) line(c, [[0, 0], [-size * 0.5, -size * 0.95], p], 0.6, shade(col, -0.3)); } });
    if (ch.mech) line(ctx, [[0, 0], [-size * 0.5, -size * 0.95], [-size * 1.05, -size * 0.7]], 1.4, '#9aa6b8');
  } else if (style === 'fairy') {
    ctx.save(); ctx.globalAlpha *= 0.72;
    for (const [rx, ry, ang, yy] of [[size * 0.55, size * 0.3, -0.9, -size * 0.25], [size * 0.38, size * 0.22, -0.2, size * 0.05]]) {
      shape(ctx, E(-rx * 0.8, yy, rx, ry, ang), col, { sz: ry, noShade: true, detail: (c) => { const g = c.createRadialGradient(0, 0, 2, 0, 0, rx * 1.8); g.addColorStop(0, rgba('#ffffff', 0.8)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(-size * 2, -size * 2, size * 4, size * 4); line(c, [[0, 0], [-rx * 1.3, yy * 1.4]], 0.4, rgba('#ffffff', 0.9)); } });
    }
    ctx.restore();
  } else { // feathered
    const pts = [[0, 0], [-size * 0.2, -size * 0.7, -size * 0.75, -size * 0.85]];
    for (let i = 0; i < 5; i++) { const a = -size * 0.85 + i * size * 0.2; pts.push([-size * (0.95 - i * 0.12), a + size * 0.08], [-size * (0.8 - i * 0.13), a + size * 0.18]); }
    pts.push([-size * 0.2, size * 0.1]);
    shape(ctx, POLY(pts), col, { sz: size * 0.35, detail: (c) => { for (let i = 1; i < 4; i++) line(c, [[-size * 0.1, -size * 0.1 * i], [-size * (0.9 - i * 0.1), -size * (0.7 - i * 0.14)]], 0.4, shade(col, -0.2)); } });
  }
  ctx.restore();
}

function drawTail(ctx, o) {
  const { ch, J, d, t, sp, skin } = o;
  const col = ch.tailColor || skin;
  const base = [J.hip[0] - d.hw * 0.8, J.hip[1] + 4];
  const n = sp === 'dragon' ? 7 : 6, len = sp === 'dragon' ? d.th * 2.1 : d.th * 1.5;
  const pts = [base];
  for (let i = 1; i <= n; i++) {
    const k = i / n, w = Math.sin(t * 2.2 - k * 2.4) * 0.5 * k;
    const ang = sp === 'dragon' ? Math.PI * (0.92 + 0.1 * k) + w * 0.6 : Math.PI * (0.95 - 0.55 * k) + w;
    const p = pts[i - 1]; pts.push([p[0] + Math.cos(ang) * len / n, p[1] - Math.sin(ang) * len / n * (sp === 'dragon' ? -0.35 : 1)]);
  }
  const r0 = sp === 'dragon' ? d.legW * 0.75 : 5;
  const builds = []; const szs = [];
  for (let i = 0; i < n; i++) { const k0 = i / n, k1 = (i + 1) / n; builds.push(capsule(pts[i][0], pts[i][1], r0 * (1 - k0 * 0.85), pts[i + 1][0], pts[i + 1][1], r0 * (1 - k1 * 0.85))); szs.push(r0 * (1 - k0 * 0.8)); }
  shapes(ctx, builds, col, { szs });
  if (sp === 'dragon') {
    for (let i = 1; i < n; i += 1) { const p = pts[i], q = pts[i + 1]; const a = Math.atan2(q[1] - p[1], q[0] - p[0]); const s = r0 * (1 - i / n) * 0.9 + 3; shape(ctx, POLY([[p[0] + Math.cos(a - 1.6) * s * 0.9, p[1] + Math.sin(a - 1.6) * s * 0.9], [p[0] + Math.cos(a - 1.6) * s * 1.9 + Math.cos(a) * 3, p[1] + Math.sin(a - 1.6) * s * 1.9 + Math.sin(a) * 3], [p[0] + Math.cos(a) * s, p[1] + Math.sin(a) * s]]), ch.mech ? '#9aa6b8' : ch.belly || '#f6c453', { sz: 3 }); }
    const e = pts[n]; shape(ctx, POLY([[e[0] - 7, e[1] - 6], [e[0] - 18, e[1]], [e[0] - 7, e[1] + 6], [e[0] + 2, e[1]]]), ch.mech ? '#3cf2ff' : shade(col, -0.2), { sz: 5 });
  } else if (sp === 'cat') shape(ctx, C(pts[n][0], pts[n][1], 4.2), shade(col, 0.2), { sz: 4 });
}

// ---------------------------------------------------------------- head & face (head frame: centre 0,0; face looks +x)
function headBuild(r, kind) {
  const sharp = kind === 'sharp', round = kind === 'round';
  return (c) => {
    c.moveTo(-r * 0.97, r * 0.1);
    c.bezierCurveTo(-r * 1.02, -r * 0.75, -r * 0.5, -r * 1.02, r * 0.05, -r * 1.0);
    c.bezierCurveTo(r * 0.64, -r * 0.98, r * 1.0, -r * 0.56, r * (round ? 1.0 : 0.98), r * 0.02);
    if (sharp) { c.bezierCurveTo(r * 0.97, r * 0.42, r * 0.78, r * 0.8, r * 0.48, r * 1.03); c.quadraticCurveTo(r * 0.12, r * 1.0, -r * 0.35, r * 0.8); }
    else if (round) { c.bezierCurveTo(r * 1.02, r * 0.7, r * 0.6, r * 1.02, r * 0.12, r * 1.0); c.bezierCurveTo(-r * 0.35, r * 1.0, -r * 0.72, r * 0.76, -r * 0.85, r * 0.5); }
    else { c.bezierCurveTo(r * 0.98, r * 0.6, r * 0.66, r * 0.95, r * 0.22, r * 0.98); c.bezierCurveTo(-r * 0.24, r * 0.98, -r * 0.6, r * 0.78, -r * 0.8, r * 0.55); }
    c.quadraticCurveTo(-r * 0.97, r * 0.38, -r * 0.97, r * 0.1); c.closePath();
  };
}
const faceKind = () => (S.eye === 'anime' || S.eye === 'almond' || S.eye === 'comic' ? 'sharp' : S.eye === 'glossy' || S.eye === 'bead' || S.eye === 'dot' ? 'round' : 'norm');

const EX = {
  neutral: { open: 1, mouth: 'calm' }, happy: { open: 0.92, smile: 1, brow: -0.04, mouth: 'smile' },
  sad: { open: 0.82, brow: 0.02, tilt: -1, mouth: 'frown', look: [0, 0.35] }, angry: { open: 0.85, lid: 0.4, brow: 0.07, tilt: 1.2, mouth: 'grit' },
  surprised: { open: 1.22, pupil: 0.62, brow: -0.15, mouth: 'o' }, scared: { open: 1.18, pupil: 0.55, brow: -0.08, tilt: -1, mouth: 'wobble', sweat: 1 },
  love: { heart: 1, brow: -0.05, mouth: 'smile', blush: 1 }, sleepy: { open: 0.2, brow: 0.03, mouth: 'small', zzz: 1 },
  wink: { wink: 1, mouth: 'smirkopen', brow: -0.03 }, crying: { closed: 1, tilt: -1, mouth: 'wail', tears: 1 },
  thinking: { open: 0.95, look: [0.3, -0.7], brow: -0.06, tilt: 0.3, mouth: 'hmm' }, smug: { open: 0.55, lid: -0.15, mouth: 'smirk', brow: -0.02 },
  determined: { open: 0.85, lid: 0.28, brow: 0.05, tilt: 0.7, mouth: 'firm' },
};

function drawHead(ctx, o) {
  const { ch, d, sp, skin, t, opts } = o;
  const r = d.hr;
  const img = ch.headImage ? getImage(ch.headImage) : null;
  if (sp === 'robot') return drawRobotHead(ctx, o, r);
  if (sp === 'dragon') return drawDragonHead(ctx, o, r);
  const kind = sp === 'alien' ? 'alien' : faceKind();
  // ears
  if (sp === 'cat') for (const x of [-0.55, 0.42]) shape(ctx, POLY([[r * (x - 0.3), -r * 0.6], [r * (x + 0.02), -r * 1.38], [r * (x + 0.38), -r * 0.62]]), x < 0 ? shade(skin, -0.12) : skin, { sz: 6, detail: (c) => { c.fillStyle = pc('#ffb3c7'); c.beginPath(); c.moveTo(r * (x - 0.12), -r * 0.7); c.lineTo(r * (x + 0.02), -r * 1.15); c.lineTo(r * (x + 0.2), -r * 0.7); c.fill(); } });
  else if (!img && sp !== 'alien') {
    if (ch.ears === 'pointy') shape(ctx, POLY([[-r * 0.1, -r * 0.05], [-r * 0.55, -r * 0.55], [-r * 0.3, r * 0.35]]), skin, { sz: 5 });
    else shape(ctx, E(-r * 0.2, r * 0.12, r * 0.17, r * 0.24), skin, { sz: r * 0.18, detail: (c) => line(c, [[-r * 0.16, -r * 0.02], [-r * 0.28, r * 0.12, -r * 0.16, r * 0.26]], 0.5, shade(skin, -0.3)) });
  }
  if (ch.antenna || sp === 'alien') { line(ctx, [[0, -r * 0.92], [r * 0.15, -r * 1.25, r * 0.05, -r * 1.55]], 1.1, shade(skin, -0.2)); ctx.save(); ctx.shadowColor = '#c6ff4f'; ctx.shadowBlur = 10; shape(ctx, C(r * 0.05, -r * 1.58, r * 0.11), sp === 'alien' ? '#c6ff4f' : '#ff4fa3', { sz: 4 }); ctx.restore(); }
  // skull
  if (sp === 'ghost') shape(ctx, C(0, 0, r * 1.05), skin, { sz: r });
  else if (sp === 'alien') shape(ctx, POLY([[-r * 0.95, 0], [-r * 1.05, -r * 1.05, r * 0.1, -r * 1.12], [r * 1.15, -r * 1.05, r * 0.98, r * 0.05], [r * 0.85, r * 0.75, r * 0.3, r * 0.95], [-r * 0.5, r * 0.85, -r * 0.95, 0]]), skin, { sz: r });
  else {
    ctx.save(); if (ch.headShape === 'wide') ctx.scale(1.07, 1); if (ch.headShape === 'long') ctx.scale(1, 1.08);
    shape(ctx, headBuild(r, kind), skin, { sz: r * 0.95, k: 0.6 }); ctx.restore();
  }
  if (img) {
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, TAU); ctx.clip();
    const s = (r * 2) / Math.min(img.width, img.height);
    ctx.scale(-1, 1);
    ctx.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s);
    ctx.restore();
    if (S.lw) { ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, TAU); ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw; ctx.stroke(); }
  } else {
    drawFace(ctx, o, r);
    drawHairFront(ctx, ch, r, sp, t);
    if (ch.beard && ch.beard !== 'none') drawBeard(ctx, ch, r);
    if (ch.glasses && ch.glasses !== 'none') drawGlasses(ctx, ch, r);
  }
  const hat = ch.hat && ch.hat.style;
  if (hat && hat !== 'none') drawHat(ctx, ch.hat, r, t, ch);
  const acc = Array.isArray(ch.acc) ? ch.acc : [];
  if (acc.includes('goggles') && hat !== 'helmet') drawGoggles(ctx, r, ch);
  if (acc.includes('headphones') && hat !== 'headphones') drawHat(ctx, { style: 'headphones', color: ch.phonesColor || '#1f2230' }, r, t, ch);
}

function blinkAmt(t, seed) { const p = (t * 0.27 + seed) % 1; return p < 0.035 ? 0.08 : 1; }

function drawFace(ctx, o, r) {
  const { ch, sp, skin, t, opts } = o;
  const exprName = opts.expr || 'neutral';
  const ex = EX[exprName] || EX.neutral;
  const fam = sp === 'alien' ? 'alien' : sp === 'ghost' ? 'ghost' : S.eye;
  const iris = (ch.eyes && ch.eyes.color) || (fam === 'anime' ? '#5b4bd1' : '#3b2a1e');
  const hairC = (ch.hair && ch.hair.color) || '#3a2a1e';
  const ey = fam === 'anime' ? r * 0.16 : fam === 'glossy' ? r * 0.12 : r * 0.08;
  const blink = opts.noBlink ? 1 : blinkAmt(t, (ch.id || 'x').length * 0.13);
  const eyes = [{ x: r * 0.2, sc: 1, near: true }, { x: r * 0.7, sc: 0.74, near: false }];
  // cheeks / blush
  if (ch.blush || ex.blush || fam === 'bead' || (fam === 'anime' && ch.gender === 'f')) {
    for (const [x, s] of [[r * 0.14, 1], [r * 0.78, 0.6]]) { ctx.save(); ctx.globalAlpha *= ex.blush ? 0.55 : 0.35; ctx.fillStyle = '#ff7a8a'; ctx.beginPath(); ctx.ellipse(x, r * 0.42, r * 0.15 * s, r * 0.08, 0, 0, TAU); ctx.fill(); if (fam === 'anime') { ctx.globalAlpha = 0.6; ctx.strokeStyle = '#ff5b78'; ctx.lineWidth = 1; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(x + i * 4 * s - 2, r * 0.46); ctx.lineTo(x + i * 4 * s + 1, r * 0.38); ctx.stroke(); } } ctx.restore(); }
  }
  if (ch.freckles) for (let i = 0; i < 6; i++) dot(ctx, r * (0.08 + (i % 3) * 0.08), r * (0.32 + (i > 2 ? 0.07 : 0)), 0.9, shade(skin, -0.35));
  // eyes
  for (const e of eyes) {
    let open = (ex.open ?? 1) * blink;
    const closed = ex.closed || (ex.wink && e.near) || blink < 0.2 && fam !== 'glow';
    drawEye(ctx, fam, e.x, ey, r, e.sc, open, ex, iris, e.near, closed, skin);
  }
  // brows
  if (fam !== 'dot' && fam !== 'ghost' && sp !== 'alien') {
    for (const e of eyes) {
      const by = ey - r * (fam === 'anime' ? 0.36 : 0.32) + (ex.brow || 0) * r * 1.4, inner = e.near ? 1 : -1;
      const tilt = (ex.tilt || 0) * 0.32 * inner;
      const w = r * 0.17 * e.sc;
      ctx.save(); ctx.translate(e.x, by); ctx.rotate(tilt);
      ctx.strokeStyle = pc(shade(hairC, -0.15)); ctx.lineCap = 'round';
      ctx.lineWidth = fam === 'comic' || fam === 'almond' ? r * 0.085 : fam === 'anime' ? r * 0.04 : fam === 'line' ? 2 : r * 0.07;
      ctx.beginPath(); ctx.moveTo(-w, 2); ctx.quadraticCurveTo(0, -3, w, 1); ctx.stroke(); ctx.restore();
    }
  }
  // nose
  drawNose(ctx, fam, r, skin);
  // mouth
  const talkM = opts.mouth != null ? opts.mouth : opts.talking ? (Math.sin(t * 15) * 0.5 + 0.5) * (0.6 + 0.4 * Math.sin(t * 4.3)) : 0;
  drawMouth(ctx, fam, r, ex, talkM, skin, t);
  // extras
  if (ex.sweat) { ctx.save(); ctx.translate(-r * 0.15 + 0, -r * 0.45); shape(ctx, POLY([[0, -6], [4, 2, 0, 5], [-4, 2, 0, -6]]), '#9fd8ff', { sz: 3, noShade: true }); ctx.restore(); }
  if (ex.tears) { const k = (t * 1.6) % 1; ctx.save(); ctx.globalAlpha *= 0.85; ctx.fillStyle = '#7cc6ff'; for (const x of [r * 0.18, r * 0.66]) { ctx.fillRect(x - 2.2, ey + 3, 4.4, r * 0.55 + k * r * 0.3); } ctx.restore(); }
  if (ex.zzz) { ctx.save(); ctx.fillStyle = S.lw ? S.ol : '#334'; ctx.font = `800 ${r * 0.35}px sans-serif`; const k = (t * 0.6) % 1; ctx.globalAlpha *= 1 - k; ctx.fillText('z', r * 0.8 + k * 10, -r * 0.9 - k * 20); ctx.restore(); }
  if (exprName === 'angry' && (S.eye === 'anime' || S.eye === 'comic' || S.eye === 'cartoon')) { ctx.save(); ctx.translate(-r * 0.45, -r * 0.65); ctx.strokeStyle = '#e5484d'; ctx.lineWidth = 2.2; for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(2, 2); ctx.quadraticCurveTo(6, 3, 7, 8); ctx.stroke(); } ctx.restore(); }
}

function lidMask(ctx, build, cx, cy, ew, eh, open, slant, skin, near, lineCol) {
  if (open >= 0.98 && !slant) return;
  const top = cy - eh + eh * 2 * (1 - Math.min(1, open));
  const s = (slant || 0) * eh * (near ? 1 : -1);
  ctx.save(); ctx.beginPath(); build(ctx); ctx.clip();
  ctx.fillStyle = pc(skin); ctx.beginPath(); ctx.moveTo(cx - ew * 2, cy - eh * 3); ctx.lineTo(cx + ew * 2, cy - eh * 3); ctx.lineTo(cx + ew * 2, top + s); ctx.lineTo(cx - ew * 2, top - s); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.moveTo(cx - ew * 1.05, top - s * 1.05); ctx.lineTo(cx + ew * 1.05, top + s * 1.05); ctx.strokeStyle = lineCol; ctx.lineWidth = Math.max(1.4, ew * 0.28); ctx.lineCap = 'round'; ctx.stroke(); ctx.restore();
}

function drawEye(ctx, fam, x, y, r, sc, open, ex, iris, near, closed, skin) {
  const ink = S.glow ? '#e8fbff' : S.lw > 0 ? S.ol : '#1d1b26';
  const look = ex.look || [0, 0];
  const pupilK = ex.pupil || 1;
  if (ex.heart && !closed) { ctx.save(); ctx.translate(x, y); ctx.scale(sc, 1); heart(ctx, 0, r * 0.02, r * 0.17); ctx.fillStyle = '#ff3b6b'; ctx.fill(); ctx.restore(); return; }
  if (closed) {
    ctx.save(); ctx.strokeStyle = ink; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.6, r * (fam === 'anime' ? 0.055 : 0.06));
    ctx.beginPath();
    if (ex.closed && ex.tears) { ctx.moveTo(x - r * 0.12 * sc, y - r * 0.05); ctx.lineTo(x, y + r * 0.03); ctx.lineTo(x + r * 0.12 * sc, y - r * 0.05); }
    else if (ex.smile || ex.wink) { ctx.moveTo(x - r * 0.13 * sc, y + r * 0.03); ctx.quadraticCurveTo(x, y - r * 0.12, x + r * 0.13 * sc, y + r * 0.03); }
    else { ctx.moveTo(x - r * 0.13 * sc, y); ctx.quadraticCurveTo(x, y + r * 0.08, x + r * 0.13 * sc, y); }
    ctx.stroke(); ctx.restore(); return;
  }
  const big = Math.max(1, open);
  switch (fam) {
    case 'anime': {
      const ew = r * 0.155 * sc, eh = r * 0.25 * big;
      const b = (c) => { c.moveTo(x - ew, y - eh * 0.55); c.quadraticCurveTo(x, y - eh * 1.05, x + ew, y - eh * 0.6); c.quadraticCurveTo(x + ew * 1.05, y + eh * 0.7, x, y + eh * 0.85); c.quadraticCurveTo(x - ew * 1.05, y + eh * 0.7, x - ew, y - eh * 0.55); c.closePath(); };
      ctx.save(); ctx.beginPath(); b(ctx); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.clip();
      const ix = x + look[0] * ew * 0.4 + ew * 0.08, iy = y + look[1] * eh * 0.25 + eh * 0.1;
      const g = ctx.createLinearGradient(0, iy - eh * 0.8, 0, iy + eh * 0.8); g.addColorStop(0, shade(iris, -0.55)); g.addColorStop(0.55, iris); g.addColorStop(1, shade(iris, 0.45));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(ix, iy, ew * 0.78 * pupilK, eh * 0.78 * pupilK, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(iris, -0.7); ctx.beginPath(); ctx.ellipse(ix, iy, ew * 0.36 * pupilK, eh * 0.4 * pupilK, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.95); ctx.beginPath(); ctx.ellipse(ix - ew * 0.3, iy - eh * 0.32, ew * 0.28, eh * 0.2, -0.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(ix + ew * 0.32, iy + eh * 0.36, ew * 0.12, 0, TAU); ctx.fill();
      ctx.restore();
      lidMask(ctx, b, x, y, ew, eh * 0.85, open, ex.lid, skin, near, ink);
      // thick upper lash with outer flick
      ctx.save(); ctx.strokeStyle = ink; ctx.lineCap = 'round'; ctx.lineWidth = r * 0.06;
      const ly = y - eh * 0.6 + eh * 1.7 * (1 - Math.min(1, open));
      ctx.beginPath(); ctx.moveTo(x - ew * 1.12, ly + eh * 0.06); ctx.quadraticCurveTo(x, ly - eh * 0.46, x + ew * 1.1, ly - eh * 0.02); ctx.lineTo(x + ew * 1.35, ly - eh * 0.16); ctx.stroke();
      ctx.lineWidth = r * 0.02; ctx.beginPath(); ctx.moveTo(x - ew * 0.5, y + eh * 0.82); ctx.lineTo(x + ew * 0.5, y + eh * 0.78); ctx.stroke(); ctx.restore();
      break;
    }
    case 'glossy': {
      const ew = r * 0.165 * sc, eh = r * 0.2 * big;
      const b = E(x, y, ew, eh);
      ctx.save(); ctx.beginPath(); b(ctx); ctx.fillStyle = '#fbfbff'; ctx.fill(); ctx.clip();
      const ix = x + look[0] * ew * 0.35 + ew * 0.12, iy = y + look[1] * eh * 0.3;
      const g = ctx.createRadialGradient(ix - ew * 0.2, iy - eh * 0.2, 1, ix, iy, ew * 0.8); g.addColorStop(0, shade(iris, 0.4)); g.addColorStop(1, shade(iris, -0.35));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ix, iy, ew * 0.72 * pupilK, 0, TAU); ctx.fill();
      ctx.fillStyle = '#0d0a12'; ctx.beginPath(); ctx.arc(ix, iy, ew * 0.36 * pupilK, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ix - ew * 0.28, iy - eh * 0.3, ew * 0.24, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(ix + ew * 0.25, iy + eh * 0.25, ew * 0.1, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba('#5a3a6a', 0.18); ctx.fillRect(x - ew, y - eh, ew * 2, eh * 0.35);
      ctx.restore();
      lidMask(ctx, b, x, y, ew, eh, open, ex.lid, skin, near, shade(skin, -0.35));
      ctx.save(); ctx.strokeStyle = '#2a1e2e'; ctx.lineWidth = r * 0.035; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(x, y, ew, eh, 0, Math.PI * 1.1, Math.PI * 1.95); ctx.stroke(); ctx.restore();
      break;
    }
    case 'bead': { const s = r * 0.075; ctx.fillStyle = '#2a1d16'; ctx.beginPath(); ctx.ellipse(x + look[0] * 2, y + r * 0.04, s * sc, s * 1.25 * Math.min(1, open + 0.1), 0, 0, TAU); ctx.fill(); dot(ctx, x - s * 0.3, y, s * 0.3, '#ffffff'); break; }
    case 'dot': case 'ghost': { const s = r * (fam === 'ghost' ? 0.12 : 0.072); ctx.fillStyle = fam === 'ghost' ? '#1d1b26' : '#1d1b26'; ctx.beginPath(); ctx.ellipse(x + look[0] * 2, y + look[1] * 2, s * sc, s * (fam === 'ghost' ? 1.4 : 1) * Math.min(1.2, open), 0, 0, TAU); ctx.fill(); break; }
    case 'alien': { const ew = r * 0.2 * sc, eh = r * 0.3; ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35); ctx.fillStyle = '#121016'; ctx.beginPath(); ctx.ellipse(0, 0, ew, eh * Math.min(1, open + 0.2), 0, 0, TAU); ctx.fill(); dot(ctx, -ew * 0.35, -eh * 0.4, ew * 0.25, rgba('#ffffff', 0.9)); ctx.restore(); break; }
    case 'glow': {
      const ew = r * 0.15 * sc, eh = r * 0.14 * big * Math.max(0.15, open);
      ctx.save(); ctx.shadowColor = iris === '#3b2a1e' ? '#3cf2ff' : iris; ctx.shadowBlur = 14;
      ctx.fillStyle = iris === '#3b2a1e' ? '#3cf2ff' : iris; ctx.beginPath(); ctx.ellipse(x, y, ew, eh, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(x + look[0] * 2, y, ew * 0.45, eh * 0.5, 0, 0, TAU); ctx.fill(); ctx.restore();
      break;
    }
    case 'line': {
      const s = r * 0.13;
      ctx.save(); ctx.strokeStyle = '#16161c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, s * sc, s * 1.1 * Math.min(1.2, open), 0, 0, TAU); ctx.stroke(); ctx.restore();
      dot(ctx, x + s * 0.2 + look[0] * 2, y + look[1] * 2, s * 0.42 * pupilK, '#16161c'); break;
    }
    default: { // cartoon, comic, almond
      const almond = fam === 'almond', comic = fam === 'comic';
      const ew = r * (almond ? 0.16 : comic ? 0.15 : 0.145) * sc, eh = r * (almond ? 0.1 : comic ? 0.15 : 0.2) * big;
      const b = almond || comic ? (c) => { c.moveTo(x - ew, y); c.quadraticCurveTo(x, y - eh * 1.9, x + ew, y - eh * 0.1); c.quadraticCurveTo(x, y + eh * 1.6, x - ew, y); c.closePath(); } : E(x, y, ew, eh);
      ctx.save(); ctx.beginPath(); b(ctx); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.clip();
      const px = x + ew * 0.22 + look[0] * ew * 0.4, py = y + look[1] * eh * 0.4 + (almond ? 0 : eh * 0.08);
      const pr = (almond ? eh * 0.85 : comic ? ew * 0.42 : ew * 0.62) * pupilK;
      if (!comic) { ctx.fillStyle = almond ? '#2b2622' : shade(iris, -0.25); ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#0d0b10'; ctx.beginPath(); ctx.arc(px, py, comic ? pr : pr * 0.62, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(px - pr * 0.35, py - pr * 0.4, Math.max(1, pr * 0.32), 0, TAU); ctx.fill();
      ctx.restore();
      ctx.save(); ctx.beginPath(); b(ctx); ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1, S.lw * 0.55); ctx.stroke(); ctx.restore();
      lidMask(ctx, b, x, y, ew, eh, open, ex.lid, skin, near, ink);
      if (almond || comic) { ctx.save(); ctx.strokeStyle = ink; ctx.lineWidth = r * (almond ? 0.06 : 0.05); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - ew * 1.05, y + 0.5); ctx.quadraticCurveTo(x, y - eh * 1.95, x + ew * 1.15, y - eh * 0.25); ctx.stroke(); ctx.restore(); }
    }
  }
}

function drawNose(ctx, fam, r, skin) {
  const ink = S.lw > 0 ? (S.glow ? mix(skin, '#ffffff', 0.4) : S.ol) : shade(skin, -0.3);
  ctx.save(); ctx.strokeStyle = ink; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  switch (fam) {
    case 'anime': ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(r * 0.78, r * 0.28); ctx.lineTo(r * 0.82, r * 0.34); ctx.stroke(); break;
    case 'glossy': { const g = ctx.createRadialGradient(r * 0.8, r * 0.26, 1, r * 0.8, r * 0.3, r * 0.14); g.addColorStop(0, shade(skin, 0.12)); g.addColorStop(1, shade(skin, -0.12)); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(r * 0.8, r * 0.3, r * 0.13, r * 0.1, 0, 0, TAU); ctx.fill(); break; }
    case 'bead': dot(ctx, r * 0.78, r * 0.28, r * 0.05, shade(skin, -0.25)); break;
    case 'dot': case 'alien': case 'ghost': break;
    case 'comic': case 'almond': ctx.lineWidth = Math.max(1.4, S.lw * 0.5); ctx.beginPath(); ctx.moveTo(r * 0.82, r * 0.05); ctx.lineTo(r * 0.98, r * 0.3); ctx.lineTo(r * 0.82, r * 0.34); ctx.stroke(); break;
    case 'line': ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(r * 0.84, r * 0.14); ctx.quadraticCurveTo(r * 1.0, r * 0.3, r * 0.8, r * 0.34); ctx.stroke(); break;
    case 'glow': break;
    default: ctx.restore(); shape(ctx, E(r * 0.86, r * 0.27, r * 0.12, r * 0.095), skin, { sz: r * 0.1, lw: 0.6 }); return;
  }
  ctx.restore();
}

function drawMouth(ctx, fam, r, ex, m, skin, t) {
  const mx = fam === 'anime' ? r * 0.55 : r * 0.5, my = fam === 'anime' ? r * 0.62 : r * 0.58;
  const scale = fam === 'anime' ? 0.75 : fam === 'bead' || fam === 'dot' ? 0.7 : fam === 'glossy' ? 1.1 : 1;
  const w = r * 0.22 * scale;
  const ink = S.lw > 0 ? (S.glow ? '#ff9ad5' : S.ol) : shade(skin, -0.45);
  const inner = '#5a1b2a', tongue = '#ff7d8f';
  ctx.save(); ctx.translate(mx, my); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.4, (S.lw || 1.6) * 0.6);
  const openShape = (wd, h, curve = 0.4) => {
    ctx.beginPath(); ctx.moveTo(-wd, -h * 0.15); ctx.quadraticCurveTo(0, -h * 0.15 - curve * h * 0.4, wd, -h * 0.2); ctx.quadraticCurveTo(wd * 0.6, h * 1.05, 0, h); ctx.quadraticCurveTo(-wd * 0.7, h * 1.0, -wd, -h * 0.15); ctx.closePath();
    ctx.fillStyle = inner; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = tongue; ctx.beginPath(); ctx.ellipse(0, h * 0.95, wd * 0.6, h * 0.45, 0, 0, TAU); ctx.fill();
    if (fam !== 'anime' && fam !== 'bead' && h > 4) { ctx.fillStyle = '#ffffff'; ctx.fillRect(-wd, -h, wd * 2, h * 0.45); } ctx.restore();
    ctx.stroke();
  };
  if (m > 0.08 && !['o', 'wail'].includes(ex.mouth)) openShape(w * 0.85, r * 0.08 + m * r * 0.2, 0.2);
  else switch (ex.mouth) {
    case 'smile': case 'smirkopen': openShape(w, r * 0.16, ex.mouth === 'smirkopen' ? 0.8 : 0.5); break;
    case 'frown': ctx.beginPath(); ctx.moveTo(-w * 0.8, r * 0.06); ctx.quadraticCurveTo(0, -r * 0.08, w * 0.7, r * 0.06); ctx.stroke(); break;
    case 'grit': ctx.beginPath(); ctx.moveTo(-w * 0.85, -r * 0.03); ctx.lineTo(w * 0.85, -r * 0.06); ctx.lineTo(w * 0.75, r * 0.1); ctx.lineTo(-w * 0.75, r * 0.1); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-w * 0.8, r * 0.03); ctx.lineTo(w * 0.8, r * 0.02); for (let i = -2; i <= 2; i++) { ctx.moveTo(i * w * 0.3, -r * 0.04); ctx.lineTo(i * w * 0.3, r * 0.1); } ctx.lineWidth *= 0.6; ctx.stroke(); break;
    case 'o': ctx.beginPath(); ctx.ellipse(0, r * 0.04, w * 0.42, r * 0.1 + m * r * 0.05, 0, 0, TAU); ctx.fillStyle = inner; ctx.fill(); ctx.stroke(); break;
    case 'wail': openShape(w * 1.1, r * 0.24 + Math.sin(t * 10) * 1.5, -0.6); break;
    case 'wobble': ctx.beginPath(); ctx.moveTo(-w * 0.8, 0); for (let i = 1; i <= 6; i++) ctx.lineTo(-w * 0.8 + (w * 1.6 * i) / 6, (i % 2 ? -1 : 1) * r * 0.035); ctx.stroke(); break;
    case 'small': ctx.beginPath(); ctx.moveTo(-w * 0.25, 0); ctx.lineTo(w * 0.25, 0); ctx.stroke(); break;
    case 'smirk': ctx.beginPath(); ctx.moveTo(-w * 0.6, r * 0.02); ctx.quadraticCurveTo(w * 0.1, r * 0.06, w * 0.75, -r * 0.08); ctx.stroke(); break;
    case 'hmm': ctx.beginPath(); ctx.moveTo(-w * 0.2, r * 0.03); ctx.lineTo(w * 0.55, -r * 0.01); ctx.stroke(); break;
    case 'firm': ctx.beginPath(); ctx.moveTo(-w * 0.6, 0); ctx.quadraticCurveTo(0, r * 0.025, w * 0.6, -r * 0.01); ctx.stroke(); break;
    default: ctx.beginPath(); ctx.moveTo(-w * 0.6, -r * 0.01); ctx.quadraticCurveTo(0, r * 0.07, w * 0.6, -r * 0.02); ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- hair
const BANGS = new Set(['bob', 'long', 'pigtails', 'wavy', 'braid', 'puffs']);
function fringePts(style, r) {
  if (style === 'spiky' || style === 'mohawk') return [[0.92, -0.28], [1.18, -0.42], [0.82, -0.5], [0.95, -0.82], [0.55, -0.62], [0.42, -0.5], [0.05, -0.32], [0.02, 0.05]];
  if (style === 'messy') return [[0.95, -0.15], [0.8, -0.38], [0.7, -0.12], [0.55, -0.4], [0.38, -0.2], [0.22, -0.42], [0.05, -0.28], [0.02, 0.05]];
  if (style === 'sidepart') return [[0.9, -0.36, 0.6, -0.52], [0.3, -0.42, 0.06, -0.3], [0.02, 0.05]];
  if (style === 'buzz') return [[0.88, -0.5, 0.45, -0.58], [0.15, -0.52, 0.06, -0.3], [0.03, 0.02]];
  if (BANGS.has(style)) return [[0.98, -0.14], [0.84, -0.32], [0.68, -0.14], [0.5, -0.34], [0.33, -0.16], [0.16, -0.34], [0.06, -0.12], [0.02, 0.04]];
  if (style === 'ponytail' || style === 'bun' || style === 'topknot') return [[0.9, -0.3, 0.6, -0.42], [0.3, -0.48, 0.1, -0.3], [0.03, 0.05]];
  return [[0.86, -0.48, 0.48, -0.46], [0.22, -0.5, 0.05, -0.3], [0.02, 0.06]];
}
function hairCap(r, style, puff = 1.06) {
  const fr = fringePts(style, r).map((p) => p.map((v) => v * r));
  return (c) => {
    c.moveTo(-r * 0.62, r * 0.42);
    c.bezierCurveTo(-r * 1.1 * puff, r * 0.1, -r * 1.06 * puff, -r * 0.98 * puff, -r * 0.05, -r * 1.1 * puff);
    c.bezierCurveTo(r * 0.72 * puff, -r * 1.12 * puff, r * 1.12 * puff, -r * 0.6, r * 1.03, -r * 0.12);
    for (const p of fr) { if (p.length === 4) c.quadraticCurveTo(p[0], p[1], p[2], p[3]); else c.lineTo(p[0], p[1]); }
    c.lineTo(-r * 0.12, -r * 0.1); c.lineTo(-r * 0.42, -r * 0.16); c.closePath();
  };
}
function hairShine(ctx, build, r, col) {
  const k = S.hairShine;
  if (!k || k === 'none' || k === 'ink') return;
  ctx.save(); ctx.beginPath(); build(ctx); ctx.clip();
  const hi = lightColor({ ...S, hiAmt: 0.45 }, col);
  if (k === 'ring') {
    ctx.strokeStyle = hi; ctx.lineWidth = r * 0.12; ctx.globalAlpha *= 0.9;
    ctx.beginPath(); ctx.arc(-r * 0.02, r * 0.08, r * 0.86, -2.55, -0.75); ctx.stroke();
    ctx.fillStyle = hi; for (let a = -2.4; a < -0.8; a += 0.32) { const x = Math.cos(a) * r * 0.8, y = r * 0.08 + Math.sin(a) * r * 0.8; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x, y + r * 0.16); ctx.lineTo(x + 3, y); ctx.fill(); }
  } else if (k === 'grad') {
    const g = ctx.createRadialGradient(r * 0.1, -r * 0.85, 1, r * 0.1, -r * 0.85, r * 0.7); g.addColorStop(0, rgba(hi, 0.75)); g.addColorStop(1, rgba(hi, 0)); ctx.fillStyle = g; ctx.fillRect(-r * 2, -r * 2, r * 4, r * 4);
  } else if (k === 'strands') {
    ctx.strokeStyle = shade(col, -0.3); ctx.lineWidth = 0.8; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-r * 0.8 + i * r * 0.3, -r * 1.05); ctx.quadraticCurveTo(-r * 0.6 + i * r * 0.3, -r * 0.6, -r * 0.7 + i * r * 0.32, -r * 0.2); ctx.stroke(); }
  } else { ctx.fillStyle = rgba(hi, 0.55); ctx.beginPath(); ctx.ellipse(r * 0.15, -r * 0.82, r * 0.28, r * 0.09, -0.15, 0, TAU); ctx.fill(); }
  ctx.restore();
}
const curlBuilds = (r, R, n, cy = -0.15) => { const out = []; for (let i = 0; i < n; i++) { const a = Math.PI * (0.92 + (1.2 * i) / (n - 1)); out.push(C(Math.cos(a) * r * R, r * cy + Math.sin(a) * r * R * 0.95, r * (R * 0.42))); } out.push(C(0, r * cy, r * R * 0.85)); return out; };

function drawHairBack(ctx, ch, r, sp) {
  if (sp === 'robot' || sp === 'dragon' || sp === 'ghost' || sp === 'alien' || (sp === 'cat' && !ch.hair)) return;
  const h = ch.hair || {}; const st = h.style || 'short', col = h.color || '#3a2a1e';
  const hatBig = ch.hat && ['astronaut', 'hood'].includes(ch.hat.style);
  if (hatBig) return;
  const back = shade(col, -0.08);
  switch (st) {
    case 'long': case 'wavy': {
      const pts = [[-r * 0.3, -r * 0.92], [-r * 1.28, -r * 0.62, -r * 1.18, r * 0.6]];
      if (st === 'wavy') pts.push([-r * 1.4, r * 1.0, -r * 1.1, r * 1.35], [-r * 1.0, r * 1.7, -r * 0.6, r * 1.75]); else pts.push([-r * 1.15, r * 1.55], [-r * 0.6, r * 1.8]);
      pts.push([-r * 0.1, r * 1.55], [r * 0.35, r * 1.6], [r * 0.6, r * 0.8], [r * 0.7, -r * 0.2]);
      shape(ctx, POLY(pts), back, { sz: r, detail: (c) => { c.strokeStyle = shade(col, -0.3); c.lineWidth = 1; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-r * (0.9 - i * 0.2), r * 0.2); c.quadraticCurveTo(-r * (1.0 - i * 0.2), r * 0.9, -r * (0.8 - i * 0.25), r * 1.5); c.stroke(); } } });
      break;
    }
    case 'bob': shape(ctx, POLY([[-r * 0.3, -r * 0.92], [-r * 1.25, -r * 0.6, -r * 1.18, r * 0.45], [-r * 1.05, r * 0.95], [r * 0.1, r * 0.95], [r * 0.62, r * 0.6], [r * 0.65, -r * 0.3]]), back, { sz: r }); break;
    case 'ponytail': {
      const builds = [capsule(-r * 1.0, -r * 0.42, r * 0.3, -r * 1.45, r * 0.25, r * 0.26), capsule(-r * 1.45, r * 0.25, r * 0.26, -r * 1.3, r * 1.05, r * 0.08)];
      shapes(ctx, builds, back, { szs: [r * 0.3, r * 0.2] }); break;
    }
    case 'braid': { const b = []; for (let i = 0; i < 6; i++) b.push(E(-r * (0.9 + i * 0.06), r * (0.1 + i * 0.3), r * 0.2 * (1 - i * 0.08), r * 0.17)); shapes(ctx, b, back, { sz: r * 0.18 }); break; }
    case 'bun': shape(ctx, C(-r * 0.72, -r * 0.78, r * 0.4), back, { sz: r * 0.4 }); break;
    case 'topknot': shape(ctx, C(-r * 0.1, -r * 1.2, r * 0.3), back, { sz: r * 0.3 }); break;
    case 'pigtails': shapes(ctx, [capsule(r * 0.5, -r * 0.7, r * 0.22, r * 0.95, r * 0.1, r * 0.25), capsule(r * 0.95, r * 0.1, r * 0.25, r * 0.85, r * 0.85, r * 0.1)], back, { sz: r * 0.22 }); break;
    case 'puffs': ctx.save(); ctx.translate(r * 0.5, -r * 1.05); shapes(ctx, curlBuilds(r * 0.4, 0.9, 6, 0), back, { union: true, sz: r * 0.4 }); ctx.restore(); break;
    case 'afro': shapes(ctx, curlBuilds(r, 1.15, 11, -0.2), back, { union: true, sz: r * 1.1 }); break;
    case 'curly': shapes(ctx, curlBuilds(r, 0.98, 9, -0.12), back, { union: true, sz: r }); break;
  }
}

function drawHairFront(ctx, ch, r, sp, t) {
  if (sp === 'ghost' || sp === 'alien' || (sp === 'cat' && !ch.hair)) return;
  const h = ch.hair || {}; const st = h.style || 'short', col = h.color || '#3a2a1e';
  if (st === 'bald') { ctx.save(); ctx.fillStyle = rgba('#ffffff', 0.25); ctx.beginPath(); ctx.ellipse(r * 0.15, -r * 0.7, r * 0.25, r * 0.08, -0.2, 0, TAU); ctx.fill(); ctx.restore(); return; }
  const hat = ch.hat && ch.hat.style;
  if (hat === 'astronaut' || hat === 'hood' || hat === 'helmet' || hat === 'kabuto') return;
  if (st === 'afro' || st === 'curly') {
    const R = st === 'afro' ? 1.12 : 0.98, n = st === 'afro' ? 9 : 8;
    const b = []; for (let i = 0; i < n; i++) { const a = Math.PI * (1.0 + (0.95 * i) / (n - 1)); b.push(C(Math.cos(a) * r * R * 0.9 + r * 0.1, -r * 0.2 + Math.sin(a) * r * R * 0.85, r * R * 0.34)); }
    shapes(ctx, b, col, { union: true, sz: r, cy: -r * 0.6 });
    hairShine(ctx, (c) => b.forEach((x) => x(c)), r, col); return;
  }
  const puff = st === 'buzz' ? 1.0 : st === 'messy' || st === 'spiky' ? 1.1 : 1.06;
  let build = hairCap(r, st, puff);
  if (st === 'spiky') {
    const base = build; build = (c) => { base(c); };
    const sp2 = [[-0.95, -0.55, -1.45, -0.75], [-0.6, -0.95, -0.95, -1.45], [-0.1, -1.08, -0.25, -1.62], [0.35, -1.02, 0.55, -1.5], [0.75, -0.75, 1.15, -0.95]];
    const spikes = sp2.map(([x1, y1, x2, y2]) => POLY([[x1 * r - r * 0.18, y1 * r + r * 0.1], [x2 * r, y2 * r], [x1 * r + r * 0.22, y1 * r + r * 0.06]]));
    shapes(ctx, [...spikes, build], col, { szs: [6, 6, 6, 6, 6, r] });
    hairShine(ctx, build, r, col); return;
  }
  if (st === 'mohawk') { const m = POLY([[-r * 0.9, -r * 0.3], [-r * 0.85, -r * 1.25], [-r * 0.4, -r * 1.55], [r * 0.1, -r * 1.6], [r * 0.55, -r * 1.35], [r * 0.5, -r * 0.8]]); shape(ctx, m, col, { sz: r * 0.4 }); shape(ctx, hairCap(r, 'buzz', 1.0), shade(col, -0.1), { sz: r, alpha: 0.6 }); return; }
  shape(ctx, build, st === 'buzz' ? shade(col, 0.05) : col, { sz: r, k: 0.8, alpha: st === 'buzz' ? 0.92 : 1 });
  hairShine(ctx, build, r, col);
  // near-side front pieces
  if (st === 'pigtails') { shapes(ctx, [C(-r * 0.62, -r * 0.42, r * 0.12), capsule(-r * 0.7, -r * 0.35, r * 0.24, -r * 0.95, r * 0.45, r * 0.27), capsule(-r * 0.95, r * 0.45, r * 0.27, -r * 0.82, r * 1.2, r * 0.1)], col, { szs: [3, r * 0.24, r * 0.2] }); dot(ctx, -r * 0.68, -r * 0.4, r * 0.1, (ch.hat && ch.hat.color) || '#ff6fa5'); }
  if (st === 'puffs') { ctx.save(); ctx.translate(-r * 0.62, -r * 0.95); shapes(ctx, curlBuilds(r * 0.44, 0.9, 6, 0), col, { union: true, sz: r * 0.44 }); ctx.restore(); }
  if (st === 'ponytail' || st === 'bun' || st === 'topknot') { shape(ctx, C(st === 'topknot' ? -r * 0.1 : -r * 0.92, st === 'topknot' ? -r * 1.0 : st === 'bun' ? -r * 0.55 : -r * 0.38, r * 0.09), h.tie || '#e5484d', { sz: 3 }); }
}

function drawBeard(ctx, ch, r) {
  const col = ch.beardColor || (ch.hair && ch.hair.color) || '#3a2a1e';
  const b = ch.beard;
  if (b === 'mustache' || b === 'full' || b === 'wizard' || b === 'beard' || b === 'goatee') shape(ctx, POLY([[r * 0.4, r * 0.46], [r * 0.6, r * 0.36, r * 0.82, r * 0.42], [r * 1.0, r * 0.46, r * 1.0, r * 0.56], [r * 0.82, r * 0.5, r * 0.62, r * 0.52], [r * 0.45, r * 0.58, r * 0.4, r * 0.46]]), col, { sz: 4 });
  if (b === 'beard' || b === 'full') shape(ctx, POLY([[-r * 0.05, r * 0.15], [r * 0.1, r * 0.6, r * 0.45, r * 0.68], [r * 0.6, r * 0.72, r * 0.85, r * 0.58], [r * 0.92, r * 0.85, r * 0.55, r * 1.12], [r * 0.1, r * 1.15, -r * 0.2, r * 0.75], [-r * 0.25, r * 0.4, -r * 0.05, r * 0.15]]), col, { sz: r * 0.4, detail: (c) => { c.fillStyle = rgba('#5a1b2a', 0.9); c.beginPath(); c.ellipse(r * 0.55, r * 0.66, r * 0.12, r * 0.04, 0, 0, TAU); c.fill(); } });
  if (b === 'wizard') shape(ctx, POLY([[-r * 0.05, r * 0.15], [r * 0.1, r * 0.6, r * 0.45, r * 0.66], [r * 0.85, r * 0.58], [r * 1.0, r * 1.2, r * 0.5, r * 2.0], [r * 0.2, r * 1.5, -r * 0.2, r * 0.9], [-r * 0.25, r * 0.4, -r * 0.05, r * 0.15]]), col, { sz: r * 0.5 });
  if (b === 'goatee') shape(ctx, POLY([[r * 0.38, r * 0.72], [r * 0.7, r * 0.72], [r * 0.55, r * 1.05]]), col, { sz: 3 });
  if (b === 'stubble') { ctx.save(); ctx.globalAlpha *= 0.25; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-r * 0.05, r * 0.2); ctx.quadraticCurveTo(r * 0.1, r * 1.0, r * 0.5, r * 0.98); ctx.quadraticCurveTo(r * 0.9, r * 0.9, r * 0.95, r * 0.45); ctx.lineTo(r * 0.3, r * 0.5); ctx.closePath(); ctx.fill(); ctx.restore(); }
}

function drawGlasses(ctx, ch, r) {
  const g = ch.glasses; const ey = S.eye === 'anime' ? r * 0.16 : r * 0.08;
  const frame = ch.glassesColor || (g === 'shades' ? '#111' : '#2a2a33');
  ctx.save(); ctx.lineWidth = Math.max(1.6, r * 0.05); ctx.strokeStyle = pc(frame);
  const lens = (x, w) => { ctx.beginPath(); if (g === 'square') ctx.rect(x - w, ey - r * 0.15, w * 2, r * 0.28); else ctx.ellipse(x, ey, w, r * 0.17, 0, 0, TAU); };
  for (const [x, w] of [[r * 0.2, r * 0.2], [r * 0.7, r * 0.14]]) { lens(x, w); if (g === 'shades') { ctx.fillStyle = '#121218'; ctx.fill(); ctx.fillStyle = rgba('#ffffff', 0.35); ctx.fillRect(x - w * 0.5, ey - r * 0.1, w * 0.3, r * 0.06); } else { ctx.fillStyle = rgba('#d8f0ff', 0.18); ctx.fill(); } ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(r * 0.4, ey); ctx.quadraticCurveTo(r * 0.47, ey - r * 0.06, r * 0.56, ey); ctx.moveTo(r * 0.0, ey - r * 0.02); ctx.lineTo(-r * 0.25, ey - r * 0.08); ctx.stroke();
  ctx.restore();
}
function drawGoggles(ctx, r, ch) {
  ctx.save(); line(ctx, [[-r * 0.95, -r * 0.45], [r * 0.95, -r * 0.5]], 2.2, '#3a3f4b');
  for (const [x, s] of [[r * 0.25, 1], [r * 0.72, 0.7]]) shape(ctx, E(x, -r * 0.48, r * 0.17 * s, r * 0.14), '#9fe3ff', { sz: 4, detail: (c) => { c.fillStyle = rgba('#ffffff', 0.6); c.fillRect(x - r * 0.08, -r * 0.58, r * 0.05, r * 0.08); } });
  ctx.restore();
}

// ---------------------------------------------------------------- hats (head frame)
const dome = (r, k = 1.08, low = -0.25) => (c) => { c.moveTo(-r * k, r * low); c.bezierCurveTo(-r * k, -r * 1.25 * k, r * k, -r * 1.25 * k, r * k, r * low); c.closePath(); };
function drawHat(ctx, hat, r, t, ch) {
  const st = hat.style, col = hat.color || '#c0392b';
  switch (st) {
    case 'crown': shape(ctx, POLY([[-r * 0.62, -r * 0.78], [-r * 0.7, -r * 1.4], [-r * 0.35, -r * 1.08], [0, -r * 1.5], [r * 0.35, -r * 1.1], [r * 0.72, -r * 1.42], [r * 0.66, -r * 0.8]]), '#f5c542', { sz: 8, detail: (c) => { dot(c, 0, -r * 0.98, r * 0.08, '#e5484d'); dot(c, -r * 0.38, -r * 0.92, r * 0.06, '#3b82f6'); dot(c, r * 0.38, -r * 0.94, r * 0.06, '#22c55e'); } }); break;
    case 'tiara': shape(ctx, POLY([[-r * 0.5, -r * 0.88], [-r * 0.2, -r * 1.05], [r * 0.05, -r * 1.32], [r * 0.3, -r * 1.05], [r * 0.6, -r * 0.9], [r * 0.05, -r * 0.98]]), '#dfe6f0', { sz: 4, detail: (c) => dot(c, r * 0.05, -r * 1.1, r * 0.07, '#ff6fd8') }); break;
    case 'wizard': case 'witch': {
      const w = st === 'witch';
      shape(ctx, POLY([[-r * 0.85, -r * 0.62], [-r * 0.2, -r * 1.6, -r * 0.6, -r * 2.25], [r * 0.15, -r * 1.75, r * 0.85, -r * 0.62]]), col, { sz: r * 0.6, detail: (c) => { if (!w) { c.save(); c.translate(r * 0.05, -r * 1.15); star(c, 0, 0, r * 0.14); c.fillStyle = '#facc15'; c.fill(); c.restore(); } else { c.fillStyle = pc('#8b5cf6'); c.fillRect(-r * 2, -r * 0.92, r * 4, r * 0.14); } } });
      shape(ctx, E(0, -r * 0.62, r * (w ? 1.55 : 1.2), r * 0.2, -0.05), shade(col, -0.05), { sz: 5 }); break;
    }
    case 'cap': case 'backcap': {
      const b = st === 'backcap' ? -1 : 1;
      shape(ctx, dome(r, 1.04, -0.45), col, { sz: r * 0.7, detail: (c) => { line(c, [[0, -r * 1.15], [r * 0.05 * b, -r * 0.45]], 0.5, shade(col, -0.3)); } });
      shape(ctx, POLY([[r * 0.6 * b, -r * 0.6], [r * 1.55 * b, -r * 0.42, r * 1.5 * b, -r * 0.28], [r * 0.9 * b, -r * 0.4], [r * 0.4 * b, -r * 0.4]]), shade(col, -0.18), { sz: 4 });
      if (hat.color2) dot(ctx, r * 0.1, -r * 0.72, r * 0.13, hat.color2); break;
    }
    case 'beanie': shape(ctx, dome(r, 1.06, -0.35), col, { sz: r * 0.7, detail: (c) => { c.fillStyle = shade(col, -0.15); c.fillRect(-r * 1.2, -r * 0.62, r * 2.4, r * 0.28); for (let x = -r; x < r; x += 4) c.fillRect(x, -r * 0.62, 1.2, r * 0.28); } }); shape(ctx, C(-r * 0.1, -r * 1.42, r * 0.2), hat.color2 || shade(col, 0.3), { sz: 5 }); break;
    case 'beret': shape(ctx, E(r * 0.05, -r * 0.9, r * 1.05, r * 0.32, -0.25), col, { sz: r * 0.4 }); shape(ctx, RR(-2, -r * 1.32, 4, r * 0.16, 2), shade(col, -0.2), { sz: 2 }); break;
    case 'tophat': shape(ctx, RR(-r * 0.62, -r * 2.0, r * 1.24, r * 1.32, 4), col, { sz: r * 0.6, detail: (c) => { c.fillStyle = pc(hat.color2 || '#b91c1c'); c.fillRect(-r, -r * 0.95, r * 2, r * 0.2); } }); shape(ctx, E(0, -r * 0.68, r * 1.08, r * 0.17), shade(col, -0.05), { sz: 4 }); break;
    case 'cowboy': case 'strawhat': {
      const straw = st === 'strawhat', c0 = straw ? (hat.color || '#e6c372') : col;
      shape(ctx, POLY([[-r * 1.7, -r * 0.62], [-r * 1.0, -r * 0.92, 0, -r * 0.8], [r * 1.0, -r * 0.92, r * 1.7, -r * 0.62], [r * 0.9, -r * 0.48, 0, -r * 0.52], [-r * 0.9, -r * 0.48, -r * 1.7, -r * 0.62]]), shade(c0, -0.05), { sz: 5 });
      shape(ctx, POLY([[-r * 0.7, -r * 0.7], [-r * 0.75, -r * 1.45, -r * 0.2, -r * 1.42], [0, -r * 1.3], [r * 0.2, -r * 1.42, r * 0.75, -r * 1.45], [r * 0.7, -r * 0.7]]), c0, { sz: r * 0.5, detail: (c) => { c.fillStyle = pc(straw ? (hat.color2 || '#c0392b') : shade(c0, -0.3)); c.fillRect(-r, -r * 0.95, r * 2, r * 0.18); if (straw) { c.strokeStyle = rgba('#7a5230', 0.35); c.lineWidth = 0.7; for (let y = -r * 1.4; y < -r * 0.7; y += 4) { c.beginPath(); c.moveTo(-r, y); c.lineTo(r, y); c.stroke(); } } } });
      break;
    }
    case 'pirate': shape(ctx, POLY([[-r * 1.25, -r * 0.6], [-r * 0.7, -r * 1.5, 0, -r * 1.22], [r * 0.7, -r * 1.5, r * 1.3, -r * 0.6], [0, -r * 0.82]]), '#1b1b22', { sz: r * 0.5, detail: (c) => { dot(c, 0, -r * 1.05, r * 0.12, '#f4f4f6'); c.fillStyle = pc('#f5c542'); c.fillRect(-r * 2, -r * 0.78, r * 4, r * 0.06); } }); break;
    case 'chef': shapes(ctx, [RR(-r * 0.7, -r * 1.15, r * 1.4, r * 0.55, 3), C(-r * 0.42, -r * 1.45, r * 0.42), C(r * 0.08, -r * 1.65, r * 0.5), C(r * 0.5, -r * 1.42, r * 0.4)], '#fbfbfd', { union: true, sz: r * 0.6, cy: -r * 1.3 }); break;
    case 'hardhat': shape(ctx, dome(r, 1.08, -0.42), col || '#f5c518', { sz: r * 0.7, detail: (c) => { c.fillStyle = shade(col, 0.2); c.fillRect(-r * 0.12, -r * 1.35, r * 0.24, r * 0.95); } }); shape(ctx, RR(-r * 1.25, -r * 0.55, r * 2.65, r * 0.16, 3), shade(col, -0.1), { sz: 3 }); break;
    case 'firehelmet': shape(ctx, POLY([[-r * 1.7, -r * 0.2], [-r * 1.0, -r * 0.45], [-r * 1.05, -r * 1.3, 0, -r * 1.35], [r * 1.0, -r * 1.3, r * 1.0, -r * 0.5], [r * 1.35, -r * 0.42], [r * 0.95, -r * 0.3], [-r * 0.9, -r * 0.3]]), col || '#c81e1e', { sz: r * 0.6, detail: (c) => line(c, [[-r * 0.6, -r * 1.2], [-r * 0.9, -r * 0.4]], 0.6, shade(col, -0.3)) }); shape(ctx, POLY([[r * 0.25, -r * 1.25], [r * 0.7, -r * 1.2], [r * 0.72, -r * 0.6], [r * 0.48, -r * 0.5], [r * 0.25, -r * 0.62]]), '#f5c542', { sz: 4, detail: (c) => dot(c, r * 0.48, -r * 0.9, r * 0.1, '#c81e1e') }); break;
    case 'policecap': shape(ctx, POLY([[-r * 0.95, -r * 0.62], [-r * 1.1, -r * 1.15, -r * 0.2, -r * 1.3], [r * 0.9, -r * 1.3, r * 1.05, -r * 0.62]]), col || '#1e2a4a', { sz: r * 0.5, detail: (c) => { c.fillStyle = '#111'; c.fillRect(-r * 1.2, -r * 0.78, r * 2.4, r * 0.18); c.save(); c.translate(r * 0.35, -r * 1.0); star(c, 0, 0, r * 0.13); c.fillStyle = '#f5c542'; c.fill(); c.restore(); } }); shape(ctx, POLY([[r * 0.5, -r * 0.62], [r * 1.35, -r * 0.5], [r * 1.0, -r * 0.4], [r * 0.4, -r * 0.45]]), '#111', { sz: 3 }); break;
    case 'nursecap': shape(ctx, POLY([[-r * 0.55, -r * 0.85], [-r * 0.45, -r * 1.25], [r * 0.5, -r * 1.25], [r * 0.6, -r * 0.85]]), '#fbfbfd', { sz: 5, detail: (c) => { c.fillStyle = '#e5484d'; c.fillRect(-2, -r * 1.18, 4, r * 0.26); c.fillRect(-r * 0.13, -r * 1.08, r * 0.26, 4); } }); break;
    case 'helmet': shape(ctx, POLY([[-r * 1.08, r * 0.4], [-r * 1.15, -r * 1.3, r * 1.12, -r * 1.25], [r * 1.12, -r * 0.1], [r * 0.95, r * 0.6], [r * 0.65, r * 0.55], [r * 0.6, -r * 0.05], [r * 0.08, -r * 0.1], [-r * 0.05, r * 0.5]]), col || '#b8c0cc', { sz: r, detail: (c) => { c.fillStyle = rgba('#ffffff', 0.25); c.fillRect(-r * 0.2, -r * 1.2, r * 0.18, r * 1.0); line(c, [[r * 0.4, -r * 0.05], [r * 0.42, r * 0.5]], 1, shade(col, -0.4)); } }); if (hat.plume !== false) shape(ctx, POLY([[-r * 0.2, -r * 1.15], [-r * 0.9, -r * 1.75, -r * 1.4, -r * 1.2], [-r * 0.6, -r * 1.35, -r * 0.1, -r * 1.0]]), hat.color2 || '#c81e1e', { sz: 5 }); break;
    case 'viking': shape(ctx, POLY([[-r * 0.98, -r * 0.42], [-r * 1.4, -r * 1.2, -r * 1.2, -r * 1.7], [-r * 1.0, -r * 1.2, -r * 0.7, -r * 0.9]]), '#f3ead2', { sz: 4 }); shape(ctx, POLY([[r * 0.98, -r * 0.42], [r * 1.4, -r * 1.2, r * 1.15, -r * 1.7], [r * 1.0, -r * 1.2, r * 0.7, -r * 0.9]]), '#e7dcc0', { sz: 4 }); shape(ctx, dome(r, 1.05, -0.4), col || '#9aa4b2', { sz: r * 0.7, detail: (c) => { c.fillStyle = shade(col || '#9aa4b2', -0.25); c.fillRect(-r * 1.2, -r * 0.62, r * 2.4, r * 0.2); c.fillRect(-r * 0.08, -r * 1.3, r * 0.16, r * 0.8); } }); break;
    case 'kabuto': shape(ctx, POLY([[-r * 1.45, r * 0.2], [-r * 1.1, -r * 0.4], [-r * 1.1, -r * 1.35, r * 1.1, -r * 1.3], [r * 1.12, -r * 0.42], [r * 0.6, -r * 0.4], [-r * 0.2, -r * 0.35], [-r * 0.6, r * 0.3]]), col || '#1b1b22', { sz: r, detail: (c) => { c.fillStyle = pc(hat.color2 || '#b91c1c'); for (let y = -r * 0.3; y < r * 0.3; y += r * 0.18) c.fillRect(-r * 1.5, y, r * 1.2, 2); } }); shape(ctx, POLY([[r * 0.1, -r * 1.05], [-r * 0.5, -r * 1.85, -r * 0.35, -r * 2.0], [-r * 0.15, -r * 1.55, r * 0.25, -r * 1.25], [r * 0.65, -r * 1.55, r * 0.95, -r * 1.95], [r * 0.9, -r * 1.65, r * 0.35, -r * 1.05]]), '#f5c542', { sz: 4 }); break;
    case 'astronaut': ctx.save(); ctx.globalAlpha *= 0.32; shape(ctx, C(r * 0.08, -r * 0.08, r * 1.42), '#cfeeff', { sz: r, noShade: true }); ctx.restore(); ctx.save(); ctx.strokeStyle = S.lw ? olFor('#cfeeff') : '#9ab'; ctx.lineWidth = Math.max(2, S.lw); ctx.beginPath(); ctx.arc(r * 0.08, -r * 0.08, r * 1.42, 0, TAU); ctx.stroke(); ctx.fillStyle = rgba('#ffffff', 0.7); ctx.beginPath(); ctx.ellipse(r * 0.55, -r * 0.8, r * 0.3, r * 0.12, -0.6, 0, TAU); ctx.fill(); ctx.restore(); shape(ctx, RR(-r * 1.1, r * 1.05, r * 2.3, r * 0.32, 6), '#e9edf3', { sz: 5 }); break;
    case 'headband': shape(ctx, RR(-r * 1.02, -r * 0.62, r * 2.04, r * 0.2, 3), col, { sz: 3 }); shape(ctx, POLY([[-r * 0.98, -r * 0.55], [-r * 1.5, -r * 0.3 + Math.sin(t * 6) * 3], [-r * 1.45, -r * 0.1 + Math.sin(t * 6 + 1) * 3], [-r * 0.98, -r * 0.42]]), col, { sz: 3 }); break;
    case 'bandana': shape(ctx, POLY([[-r * 1.05, -r * 0.2], [-r * 1.0, -r * 1.25, r * 0.2, -r * 1.12], [r * 1.0, -r * 1.0, r * 1.02, -r * 0.48], [r * 0.4, -r * 0.62], [-r * 0.4, -r * 0.55]]), col, { sz: r * 0.6, detail: (c) => { c.fillStyle = rgba('#ffffff', 0.85); for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-r * 0.6 + i * r * 0.28, -r * 0.85 + (i % 2) * r * 0.2, 1.4, 0, TAU); c.fill(); } } }); shape(ctx, POLY([[-r * 1.0, -r * 0.4], [-r * 1.45, -r * 0.05], [-r * 1.25, r * 0.15], [-r * 0.9, -r * 0.2]]), col, { sz: 3 }); break;
    case 'bow': { const c2 = hat.color || '#ff6fa5'; shape(ctx, POLY([[-r * 0.35, -r * 0.92], [-r * 0.95, -r * 1.35], [-r * 0.85, -r * 0.62]]), c2, { sz: 5 }); shape(ctx, POLY([[-r * 0.35, -r * 0.92], [r * 0.25, -r * 1.42], [r * 0.2, -r * 0.62]]), c2, { sz: 5 }); shape(ctx, C(-r * 0.35, -r * 0.92, r * 0.14), shade(c2, -0.1), { sz: 3 }); break; }
    case 'hood': shape(ctx, (c) => { c.moveTo(r * 0.55, r * 1.0); c.bezierCurveTo(r * 1.3, r * 0.2, r * 1.15, -r * 1.35, -r * 0.05, -r * 1.25); c.bezierCurveTo(-r * 1.35, -r * 1.15, -r * 1.35, r * 0.5, -r * 0.6, r * 1.05); c.lineTo(-r * 0.2, r * 0.8); c.bezierCurveTo(-r * 0.75, r * 0.2, -r * 0.6, -r * 0.88, r * 0.15, -r * 0.88); c.bezierCurveTo(r * 0.75, -r * 0.85, r * 0.95, -r * 0.2, r * 0.6, r * 0.6); c.closePath(); }, col, { sz: r * 0.6 }); break;
    case 'headphones': shape(ctx, (c) => { c.moveTo(-r * 0.4, -r * 0.05); c.bezierCurveTo(-r * 0.6, -r * 1.55, r * 0.6, -r * 1.55, r * 0.55, -r * 0.4); c.lineTo(r * 0.45, -r * 0.4); c.bezierCurveTo(r * 0.45, -r * 1.35, -r * 0.48, -r * 1.35, -r * 0.3, -r * 0.05); c.closePath(); }, col, { sz: 3 }); shape(ctx, RR(-r * 0.42, -r * 0.18, r * 0.36, r * 0.52, r * 0.15), col, { sz: 6, detail: (c) => { c.fillStyle = pc(hat.color2 || '#22c55e'); c.fillRect(-r * 0.4, -r * 0.05, r * 0.32, r * 0.12); } }); break;
  }
}

// ---------------------------------------------------------------- special heads
function drawRobotHead(ctx, o, r) {
  const { ch, skin, t, opts, top } = o; const expr = opts.expr || 'neutral';
  const glow = top.color || '#39d0ff';
  line(ctx, [[-r * 0.1, -r * 0.95], [-r * 0.15, -r * 1.45]], 1.2, '#5b6474'); ctx.save(); ctx.shadowColor = '#ff4fa3'; ctx.shadowBlur = 10; dot(ctx, -r * 0.15, -r * 1.5, r * 0.1, (Math.floor(t * 2) % 2) ? '#ff4fa3' : '#ff9ad5'); ctx.restore();
  shape(ctx, RR(-r * 0.4, -r * 0.3, r * 0.3, r * 0.6, 4), shade(skin, -0.25), { sz: 5 });
  shape(ctx, RR(-r * 0.95, -r * 0.95, r * 1.95, r * 1.8, r * 0.45), skin, { sz: r });
  shape(ctx, RR(-r * 0.25, -r * 0.55, r * 1.12, r * 0.85, r * 0.3), '#141a26', {
    sz: 3, noShade: true, detail: (c) => {
      c.save(); c.shadowColor = glow; c.shadowBlur = 12; c.fillStyle = glow; c.strokeStyle = glow; c.lineWidth = 3; c.lineCap = 'round';
      const blink = blinkAmt(t, 0.3);
      for (const x of [r * 0.12, r * 0.6]) {
        c.beginPath();
        if (expr === 'happy' || expr === 'love') { c.arc(x, -r * 0.08, r * 0.12, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
        else if (expr === 'angry') { c.moveTo(x - r * 0.12, -r * 0.24 + (x < r * 0.3 ? 0 : 4)); c.lineTo(x + r * 0.12, -r * 0.24 + (x < r * 0.3 ? 4 : 0)); c.stroke(); c.fillRect(x - r * 0.1, -r * 0.16, r * 0.2, r * 0.1); }
        else { c.ellipse(x, -r * 0.12, r * 0.1, r * 0.13 * blink * (expr === 'surprised' ? 1.3 : 1), 0, 0, TAU); c.fill(); }
      }
      const m = opts.talking ? Math.abs(Math.sin(t * 15)) : 0.2;
      for (let i = 0; i < 5; i++) c.fillRect(r * 0.1 + i * r * 0.12, r * 0.12 - m * r * 0.08 * (i % 2 ? 1 : 0.5), r * 0.06, r * 0.04 + m * r * 0.16 * (i % 2 ? 1 : 0.5));
      c.restore();
    },
  });
  for (const y of [-r * 0.7, r * 0.6]) dot(ctx, -r * 0.75, y, 1.8, shade(skin, -0.4));
}

function drawDragonHead(ctx, o, r) {
  const { ch, skin, t, opts } = o; const expr = opts.expr || 'neutral';
  const mech = !!ch.mech, horn = mech ? '#9aa6b8' : '#f3ead2';
  const jaw = opts.talking || expr === 'angry' || expr === 'surprised' ? 0.18 + Math.abs(Math.sin(t * 12)) * 0.12 : 0.04;
  shape(ctx, POLY([[-r * 0.4, -r * 0.6], [-r * 1.0, -r * 1.25, -r * 1.45, -r * 1.15], [-r * 0.9, -r * 0.95, -r * 0.6, -r * 0.35]]), horn, { sz: 4 });
  // lower jaw
  ctx.save(); ctx.translate(r * 0.2, r * 0.35); ctx.rotate(jaw);
  shape(ctx, POLY([[-r * 0.5, -r * 0.1], [r * 1.5, -r * 0.05], [r * 1.35, r * 0.28], [-r * 0.3, r * 0.35]]), mech ? shade(skin, -0.15) : ch.belly || shade(skin, 0.15), { sz: 6 });
  ctx.restore();
  const head = POLY([[-r * 0.95, r * 0.25], [-r * 1.05, -r * 0.8, -r * 0.1, -r * 0.92], [r * 0.6, -r * 0.82, r * 0.9, -r * 0.45], [r * 1.85, -r * 0.4, r * 1.85, r * 0.05], [r * 1.85, r * 0.38, r * 1.5, r * 0.4], [r * 0.2, r * 0.42], [-r * 0.6, r * 0.75, -r * 0.95, r * 0.25]]);
  shape(ctx, head, skin, {
    sz: r, detail: (c, col) => {
      if (mech) { line(c, [[r * 0.2, -r * 0.9], [r * 0.4, r * 0.4]], 0.6); line(c, [[r * 1.1, -r * 0.5], [r * 1.2, r * 0.4]], 0.6); }
      else { c.fillStyle = rgba('#000000', 0.12); for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-r * 0.6 + i * r * 0.3, -r * 0.65 + (i % 2) * 4, 3, 0, TAU); c.fill(); } }
      dot(c, r * 1.62, -r * 0.18, r * 0.06, '#1b1512');
    },
  });
  if (!mech) for (let i = 0; i < 3; i++) shape(ctx, POLY([[r * (0.75 + i * 0.3), r * 0.38], [r * (0.85 + i * 0.3), r * 0.55], [r * (0.95 + i * 0.3), r * 0.38]]), '#ffffff', { sz: 2, noShade: true });
  // eye
  const ex = EX[expr] || EX.neutral;
  if (mech) { ctx.save(); ctx.shadowColor = '#3cf2ff'; ctx.shadowBlur = 14; ctx.fillStyle = '#3cf2ff'; ctx.beginPath(); ctx.moveTo(r * 0.25, -r * 0.42); ctx.lineTo(r * 0.75, -r * 0.4 + (ex.tilt > 0 ? 4 : 0)); ctx.lineTo(r * 0.68, -r * 0.24); ctx.lineTo(r * 0.3, -r * 0.28); ctx.fill(); ctx.restore(); }
  else {
    const b = E(r * 0.48, -r * 0.35, r * 0.2, r * 0.17 * Math.min(1.2, (ex.open ?? 1) * blinkAmt(t, 0.7) + 0.05));
    shape(ctx, b, '#fff7c2', { sz: 3, noShade: true, detail: (c) => { c.fillStyle = '#1b1512'; c.beginPath(); c.ellipse(r * 0.55, -r * 0.35, r * 0.05, r * 0.15, 0, 0, TAU); c.fill(); } });
    ctx.save(); ctx.strokeStyle = S.lw ? S.ol : shade(skin, -0.4); ctx.lineWidth = r * 0.09; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(r * 0.22, -r * 0.62 + (ex.tilt > 0 ? -3 : 0)); ctx.lineTo(r * 0.78, -r * 0.55 + (ex.tilt > 0 ? 5 : 0)); ctx.stroke(); ctx.restore();
  }
  shape(ctx, POLY([[-r * 0.1, -r * 0.85], [-r * 0.6, -r * 1.55, -r * 1.05, -r * 1.55], [-r * 0.55, -r * 1.2, -r * 0.4, -r * 0.65]]), horn, { sz: 4 });
}

// ---------------------------------------------------------------- held items (frame: origin in fist, +x along forearm, "forward" = -y)
function drawGuitar(ctx, s = 1) {
  ctx.save(); ctx.scale(s, s);
  shape(ctx, RR(-3, -78, 6, 52, 2), '#3a2a1e', { sz: 3 });
  shape(ctx, RR(-5, -92, 10, 16, 3), '#1b1b22', { sz: 3 });
  shapes(ctx, [E(0, -14, 16, 14), E(0, 6, 20, 17)], '#c81e3a', { szs: [14, 17] });
  dot(ctx, 0, -10, 5, '#1b1b22'); shape(ctx, RR(-8, 10, 16, 4, 1), '#1b1b22', { sz: 2, noShade: true });
  ctx.strokeStyle = rgba('#ffffff', 0.7); ctx.lineWidth = 0.5; for (let i = -1.5; i <= 1.5; i++) { ctx.beginPath(); ctx.moveTo(i * 1.4, -88); ctx.lineTo(i * 1.4, 12); ctx.stroke(); }
  ctx.restore();
}
function drawItem(ctx, item, t, o) {
  const X = (pts) => POLY(pts);
  switch (item) {
    case 'sword': shape(ctx, X([[-3, -12], [3, -12], [3.5, -66], [0, -76], [-3.5, -66]]), '#e6ebf2', { sz: 3, detail: (c) => { c.fillStyle = rgba('#9aa6b8', 0.9); c.fillRect(-0.6, -70, 1.2, 58); } }); shape(ctx, RR(-10, -14, 20, 5, 2), '#c9a24a', { sz: 2 }); shape(ctx, RR(-2.5, -9, 5, 16, 2), '#5a3a22', { sz: 2 }); dot(ctx, 0, 9, 3, '#c9a24a'); break;
    case 'katana': shape(ctx, X([[-1.8, -10], [2.2, -10], [3, -60, -2, -84], [-1, -60, -1.8, -10]]), '#eef2f7', { sz: 2 }); shape(ctx, E(0, -10, 6, 2.5), '#c9a24a', { sz: 2 }); shape(ctx, RR(-2.2, -8, 4.4, 20, 2), '#1b1b22', { sz: 2, detail: (c) => { c.strokeStyle = '#b91c1c'; c.lineWidth = 1; for (let y = -6; y < 12; y += 4) { c.beginPath(); c.moveTo(-3, y); c.lineTo(3, y + 2); c.stroke(); } } }); break;
    case 'axe': shape(ctx, RR(-2.5, -50, 5, 64, 2), '#7a5230', { sz: 3 }); shape(ctx, X([[0, -50], [18, -60, 20, -42], [16, -32, 0, -36]]), '#c9cfd6', { sz: 6 }); break;
    case 'shield': shape(ctx, X([[-18, -18], [0, -24, 18, -18], [18, 8, 0, 24], [-18, 8, -18, -18]]), '#9aa6b8', { sz: 16, detail: (c) => { c.fillStyle = pc(o.top.color || '#c0392b'); c.beginPath(); c.moveTo(-12, -14); c.lineTo(12, -14); c.quadraticCurveTo(12, 6, 0, 17); c.quadraticCurveTo(-12, 6, -12, -14); c.fill(); dot(c, 0, -2, 4, '#f5c542'); } }); break;
    case 'wand': shape(ctx, RR(-1.8, -34, 3.6, 40, 1.5), '#3a2a1e', { sz: 2 }); ctx.save(); ctx.shadowColor = '#fff6a8'; ctx.shadowBlur = 14 + Math.sin(t * 6) * 4; ctx.translate(0, -38); ctx.rotate(t * 2); star(ctx, 0, 0, 6); ctx.fillStyle = '#ffe873'; ctx.fill(); ctx.restore(); break;
    case 'staff': shape(ctx, RR(-2.6, -80, 5.2, 120, 2.5), '#6b4226', { sz: 3 }); shape(ctx, X([[-6, -80], [0, -96], [6, -80], [0, -76]]), '#7a5230', { sz: 3 }); ctx.save(); ctx.shadowColor = '#7cf3ff'; ctx.shadowBlur = 16; shape(ctx, C(0, -90, 6), '#a8f4ff', { sz: 5 }); ctx.restore(); break;
    case 'book': shape(ctx, RR(-12, -10, 22, 28, 2), o.ch.bookColor || '#8b1e3f', { sz: 8, detail: (c) => { c.fillStyle = '#f4ecd8'; c.fillRect(7, -8, 3, 24); c.fillStyle = '#f5c542'; c.fillRect(-8, -2, 12, 2); } }); break;
    case 'books': for (const [y, c0] of [[-14, '#2563eb'], [-6, '#e5484d'], [2, '#16a34a']]) shape(ctx, RR(-16, y, 26, 8, 2), c0, { sz: 4, detail: (c) => { c.fillStyle = '#f4ecd8'; c.fillRect(6, y + 1, 3, 6); } }); break;
    case 'torch': shape(ctx, X([[-3, -26], [3, -26], [2, 12], [-2, 12]]), '#6b4226', { sz: 3 }); drawFlame(ctx, 0, -30, 1, t); break;
    case 'lantern': line(ctx, [[0, 0], [0, -8]], 0.8, '#2a2a33'); ctx.save(); ctx.translate(0, 14); shape(ctx, RR(-8, -6, 16, 4, 2), '#2a2a33', { sz: 2 }); ctx.save(); ctx.shadowColor = '#ffc061'; ctx.shadowBlur = 18; shape(ctx, RR(-7, -2, 14, 18, 3), '#ffe3a0', { sz: 4, noShade: true }); ctx.restore(); shape(ctx, RR(-8, 15, 16, 4, 2), '#2a2a33', { sz: 2 }); ctx.restore(); break;
    case 'flower': line(ctx, [[0, 4], [2, -26]], 0.9, '#2f9e5a'); for (let i = 0; i < 5; i++) shape(ctx, C(2 + Math.cos(i * 1.26) * 5, -30 + Math.sin(i * 1.26) * 5, 4), '#ff6fa5', { sz: 3 }); dot(ctx, 2, -30, 3, '#facc15'); break;
    case 'phone': shape(ctx, RR(-6, -14, 12, 22, 3), '#1b1b22', { sz: 4, detail: (c) => { c.fillStyle = '#7cc6ff'; c.fillRect(-4.5, -12, 9, 17); } }); break;
    case 'microphone': shape(ctx, RR(-2.6, -12, 5.2, 22, 2), '#2a2a33', { sz: 2 }); shape(ctx, C(0, -16, 6), '#9aa6b8', { sz: 5, detail: (c) => { c.strokeStyle = rgba('#000000', 0.3); c.lineWidth = 0.6; for (let x = -6; x < 7; x += 2.5) { c.beginPath(); c.moveTo(x, -22); c.lineTo(x, -10); c.stroke(); } } }); break;
    case 'umbrella': line(ctx, [[0, 6], [0, -60]], 1.2, '#2a2a33'); shape(ctx, X([[-40, -52], [0, -86, 40, -52], [30, -58], [20, -52], [10, -58], [0, -52], [-10, -58], [-20, -52], [-30, -58]]), o.ch.umbrellaColor || '#e5484d', { sz: 16 }); break;
    case 'balloon': line(ctx, [[0, 0], [Math.sin(t * 2) * 4, -50, 0, -80]], 0.4, '#555'); shape(ctx, E(Math.sin(t * 2) * 2, -96, 15, 18), o.ch.balloonColor || '#ff4f6e', { sz: 14 }); break;
    case 'guitar': ctx.save(); ctx.translate(14, -4); ctx.rotate(-1.1); drawGuitar(ctx, 0.85); ctx.restore(); break;
    case 'testtube': shape(ctx, RR(-4, -26, 8, 32, 4), '#e8f6ff', { sz: 3, alpha: 0.85, detail: (c) => { c.save(); c.shadowColor = '#5cff8a'; c.shadowBlur = 8; c.fillStyle = '#5cff8a'; c.fillRect(-4, -12 + Math.sin(t * 3), 8, 20); c.restore(); } }); if (Math.sin(t * 5) > 0) dot(ctx, 1, -30 - (t * 20 % 10), 1.6, '#b7ffcb'); break;
    case 'paintbrush': shape(ctx, RR(-2, -34, 4, 42, 2), '#c9a24a', { sz: 2 }); shape(ctx, X([[-3, -34], [3, -34], [2, -44], [0, -48], [-2, -44]]), o.ch.paintColor || '#3b82f6', { sz: 2 }); break;
    case 'ladle': shape(ctx, RR(-1.8, -40, 3.6, 46, 2), '#c9cfd6', { sz: 2 }); shape(ctx, E(4, -44, 8, 6), '#c9cfd6', { sz: 5 }); break;
    case 'clipboard': shape(ctx, RR(-14, -20, 24, 30, 2), '#a8692f', { sz: 8, detail: (c) => { c.fillStyle = '#fbfbfd'; c.fillRect(-11, -15, 18, 23); c.fillStyle = '#9aa6b8'; for (let y = -11; y < 6; y += 4) c.fillRect(-9, y, 13, 1.2); } }); break;
    case 'controller': shape(ctx, X([[-14, -6], [0, -9, 14, -6], [19, 4, 14, 9], [0, 5, -14, 9], [-19, 4, -14, -6]]), '#2a2a33', { sz: 8, detail: (c) => { dot(c, 8, -2, 2, '#22c55e'); dot(c, 11, 1, 2, '#e5484d'); c.fillStyle = '#9aa6b8'; c.fillRect(-11, -2, 7, 2); c.fillRect(-8.5, -4.5, 2, 7); } }); break;
    case 'ball': shape(ctx, C(0, -4, 12), '#ffffff', { sz: 10, detail: (c) => { c.fillStyle = '#1b1b22'; c.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.257 - 1.57; c.lineTo(Math.cos(a) * 4.5, -4 + Math.sin(a) * 4.5); } c.fill(); for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; dot(c, Math.cos(a) * 11, -4 + Math.sin(a) * 11, 3, '#1b1b22'); } } }); break;
    case 'cane': shape(ctx, RR(-2.2, -2, 4.4, 62, 2), '#6b4226', { sz: 2 }); shape(ctx, (c) => { c.moveTo(-2.2, 0); c.arc(-8, 0, 5.8, 0, Math.PI, true); c.lineTo(-18, 2); c.arc(-8, 0, 10, Math.PI, 0); c.closePath(); }, '#6b4226', { sz: 2 }); break;
    case 'cup': shape(ctx, RR(-7, -16, 14, 18, 3), o.ch.cupColor || '#f4f1ea', { sz: 6 }); line(ctx, [[-7, -12], [-12, -8, -7, -3]], 1, '#9aa6b8'); ctx.save(); ctx.globalAlpha *= 0.4; line(ctx, [[0, -20], [3, -26, 0, -32]], 0.8, '#ffffff'); ctx.restore(); break;
    case 'magnifier': shape(ctx, RR(-2, -6, 4, 18, 2), '#3a2a1e', { sz: 2 }); shape(ctx, C(0, -16, 10), '#c9a24a', { sz: 4, detail: (c) => { c.fillStyle = rgba('#cfeeff', 0.9); c.beginPath(); c.arc(0, -16, 7.5, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.fillRect(-4, -21, 3, 3); } }); break;
    case 'scroll': shape(ctx, RR(-14, -10, 28, 18, 2), '#f2e2b8', { sz: 6, detail: (c) => { c.fillStyle = rgba('#7a5230', 0.5); for (let y = -6; y < 6; y += 4) c.fillRect(-10, y, 20, 1.2); } }); shape(ctx, RR(-16, -12, 4, 22, 2), '#c9a24a', { sz: 2 }); shape(ctx, RR(12, -12, 4, 22, 2), '#c9a24a', { sz: 2 }); break;
    case 'bottle': shape(ctx, RR(-6, -18, 12, 22, 5), '#e8f6ff', { sz: 5, detail: (c) => { c.fillStyle = '#fff7e0'; c.fillRect(-6, -8, 12, 12); } }); shape(ctx, RR(-4, -24, 8, 7, 3), '#7cc6ff', { sz: 2 }); break;
    case 'rattle': shape(ctx, RR(-1.8, -14, 3.6, 18, 2), '#ffd23f', { sz: 2 }); shape(ctx, C(0, -20, 7), '#ff8fb3', { sz: 6 }); break;
    case 'hose': shape(ctx, RR(-3, -26, 6, 30, 2), '#2a2a33', { sz: 3 }); shape(ctx, X([[-4, -26], [4, -26], [2, -36], [-2, -36]]), '#c9a24a', { sz: 2 }); break;
    case 'wrench': shape(ctx, X([[-2.5, 6], [2.5, 6], [2.5, -28], [7, -34], [4, -40], [1, -35], [-1, -35], [-4, -40], [-7, -34], [-2.5, -28]]), '#9aa6b8', { sz: 4 }); break;
    case 'package': shape(ctx, RR(-14, -18, 28, 22, 2), '#c9915a', { sz: 10, detail: (c) => { c.fillStyle = rgba('#7a5230', 0.6); c.fillRect(-2, -18, 4, 22); } }); break;
  }
}

export function drawFlame(ctx, x, y, s, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const f = (w, h, col, ph) => { ctx.beginPath(); ctx.moveTo(-w, 0); ctx.quadraticCurveTo(-w * 1.1, -h * 0.5, Math.sin(t * 9 + ph) * w * 0.4, -h); ctx.quadraticCurveTo(w * 1.1, -h * 0.5, w, 0); ctx.quadraticCurveTo(0, w * 0.8, -w, 0); ctx.fillStyle = col; ctx.fill(); };
  ctx.shadowColor = '#ff9a3c'; ctx.shadowBlur = 16;
  f(8, 24 + Math.sin(t * 13) * 3, '#ff6a1f', 0); ctx.shadowBlur = 0; f(5.5, 17 + Math.sin(t * 11) * 2, '#ffb43a', 1); f(3, 10, '#fff2b0', 2);
  ctx.restore();
}
function heart(ctx, x, y, s) {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.6);
  ctx.bezierCurveTo(x - s * 1.2, y - s * 0.2, x - s * 0.55, y - s * 1.1, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.55, y - s * 1.1, x + s * 1.2, y - s * 0.2, x, y + s * 0.6); ctx.closePath();
}
function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr2 = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
  ctx.closePath();
}
export { heart, star };

export function renderCharacterThumb(canvas, ch, pose = REST, expr = 'happy', style = 'cartoon') {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  const d = dims(ch, style);
  const tall = d.th + d.sh + d.to + d.nk + d.hr * 2.3 + 14 + (ch.hat && ['wizard', 'witch', 'tophat', 'chef', 'crown', 'kabuto'].includes(ch.hat.style) ? d.hr * 0.8 : 0);
  const s = Math.min((H * 0.86) / tall, W / 175) * (ch.species === 'dragon' ? 0.82 : 1);
  ctx.save(); ctx.translate(W / 2 + (ch.species === 'dragon' ? W * 0.08 : 0), H * 0.95); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.ellipse(4, 2, 34, 6, 0, 0, TAU); ctx.fill();
  drawCharacter(ctx, ch, pose, { t: 1, expr, style, noBlink: true });
  ctx.restore();
}
