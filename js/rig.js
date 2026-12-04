// Skeletal 2D character rig: solving joints from a pose and drawing a styled character.
// Local space: character faces +x, up is -y, feet rest on y = 0. Facing left is done with ctx.scale(-1,1).
import { DEG, shade, mix, rr, getImage, rgba } from './util.js';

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

export function dims(ch) {
  const r = { ...DEFAULT_RIG, ...(ch.rig || {}) };
  const sp = ch.species || 'human';
  const big = sp === 'dragon' ? 1.25 : 1;
  return {
    th: 46 * r.leg, sh: 44 * r.leg, foot: 17, to: 70 * r.torso * big, nk: sp === 'dragon' ? 18 : 9,
    hr: 30 * r.head * (sp === 'dragon' ? 1.05 : 1), ua: 38 * r.arm, fa: 34 * r.arm,
    armW: 12 * r.build * (sp === 'dragon' ? 1.5 : 1), legW: 15 * r.build * (sp === 'dragon' ? 1.55 : 1),
    sw: 22 * r.build * r.shoulders * (sp === 'dragon' ? 1.35 : 1), hw: 19 * r.build * (sp === 'dragon' ? 1.4 : 1),
  };
}

const up = (a) => [Math.sin(a * DEG), -Math.cos(a * DEG)];
const dn = (a) => [Math.sin(a * DEG), Math.cos(a * DEG)];
const fw = (a) => [Math.cos(a * DEG), -Math.sin(a * DEG)];
const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];

export function solve(ch, pose) {
  const d = dims(ch);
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

// ---------- drawing primitives ----------
function strokePath(ctx, pts, w, color, S) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (S.lw > 0) { ctx.strokeStyle = S.ol; ctx.lineWidth = w + S.lw * 2; ctx.stroke(); }
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
}
function fillOut(ctx, color, S) {
  ctx.fillStyle = color; ctx.fill();
  if (S.lw > 0) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw; ctx.stroke(); }
}
function circle(ctx, x, y, r, color, S) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); fillOut(ctx, color, S); }
function ellipse(ctx, x, y, rx, ry, rot, color, S) { ctx.beginPath(); ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, Math.PI * 2); fillOut(ctx, color, S); }
function along(pts, frac) {
  let total = 0; const seg = [];
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); total += l; }
  let want = total * frac; const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (want <= seg[i - 1]) { const k = seg[i - 1] ? want / seg[i - 1] : 0; out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]); return out; }
    want -= seg[i - 1]; out.push(pts[i]);
  }
  return out;
}

export function styleFor(style) {
  switch (style) {
    case 'minimal': return { lw: 0, ol: '#000', flat: true };
    case 'comic': return { lw: 4.2, ol: '#0b0b10' };
    case 'storybook': return { lw: 2.4, ol: '#4a3426' };
    case 'whiteboard': return { lw: 3.2, ol: '#16161c' };
    case 'neon': return { lw: 2.6, ol: '#0b0716' };
    case 'anime': return { lw: 2.2, ol: '#2a2233' };
    default: return { lw: 3, ol: '#1d1b26' };
  }
}

// ---------- main draw ----------
// opts: { t, expr, talking, itemOut, style, alpha, mouth }
export function drawCharacter(ctx, ch, pose, opts = {}) {
  const S = { ...styleFor(opts.style), ...(opts.S || {}) };
  const { J, d, P, hAng, bodyAng } = solve(ch, pose);
  const t = opts.t || 0;
  const sp = ch.species || 'human';
  const skin = ch.skin || '#f2c6a0';
  const farSkin = shade(skin, -0.12);
  const top = ch.top || { style: 'tshirt', color: '#4f7cff' };
  const bot = ch.bottom || { style: 'pants', color: '#2f3446' };
  const shoe = ch.shoes || '#2a2a33';
  const metal = sp === 'robot';
  const fullSuit = top.style === 'spacesuit' || top.style === 'armor';
  const limbColor = (far) => (far ? farSkin : skin);
  const sleeveLen = { tank: 0, tshirt: 0.32, dress: 0.2, longsleeve: 0.9, hoodie: 0.92, robe: 0.95, armor: 0.95, suit: 0.9, coat: 0.92, spacesuit: 0.97 }[top.style] ?? 0.32;
  const topCol = top.color || '#4f7cff';
  ctx.save();
  if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
  if (sp === 'ghost') ctx.globalAlpha *= 0.88;

  // --- cape (behind everything)
  if (ch.cape && ch.cape.on) {
    const sway = Math.sin(t * 2.2) * 6 + (P.lean > 10 ? -12 : 0);
    const a = J.shL, b = J.shR; const len = d.to + d.th * 1.2;
    ctx.beginPath();
    ctx.moveTo(a[0] - 6, a[1] - 2); ctx.lineTo(b[0] + 6, b[1] - 2);
    ctx.quadraticCurveTo(b[0] - 4, b[1] + len * 0.6, b[0] - 14 + sway, b[1] + len);
    ctx.lineTo(a[0] - 36 + sway * 1.4, a[1] + len - 4);
    ctx.quadraticCurveTo(a[0] - 18, a[1] + len * 0.5, a[0] - 6, a[1] - 2);
    fillOut(ctx, ch.cape.color || '#b3263a', S);
  }
  // --- wings & tail (behind)
  if (ch.wings || sp === 'dragon') drawWings(ctx, ch, J, d, P, t, S, sp);
  if (ch.tail || sp === 'dragon' || sp === 'cat') drawTail(ctx, ch, J, d, P, t, S, sp, skin);
  // --- back hair
  if (!ch.headImage) withHead(ctx, J, hAng, () => drawHairBack(ctx, ch, d.hr, S));

  // --- far arm & far leg
  drawArm(ctx, ch, J.shL, J.elL, J.haL, d, S, limbColor(true), true, sleeveLen, topCol, metal, fullSuit, sp);
  if (sp !== 'ghost') drawLeg(ctx, ch, J.hipL, J.knL, J.anL, J.toL, d, S, true, bot, shoe, skin, metal, fullSuit, topCol, sp);
  if (sp !== 'ghost') drawLeg(ctx, ch, J.hipR, J.knR, J.anR, J.toR, d, S, false, bot, shoe, skin, metal, fullSuit, topCol, sp);

  // --- torso
  ctx.save(); ctx.translate(J.hip[0], J.hip[1]); ctx.rotate(bodyAng * DEG);
  drawTorso(ctx, ch, d, S, top, bot, skin, sp, metal, t, P);
  if (ch.item === 'sword' && !opts.itemOut) drawSheath(ctx, d, S);
  ctx.restore();

  // --- neck + head
  if (sp !== 'ghost') strokePath(ctx, [J.chest, J.neckTop], (sp === 'dragon' ? 22 : 11) * (ch.rig?.build || 1) ** 0.5, metal ? shade(skin, -0.2) : skin, S);
  withHead(ctx, J, hAng, () => drawHead(ctx, ch, d.hr, S, opts, t, sp, skin));

  // --- near arm + item
  const holds = ch.item && ch.item !== 'none' && (ch.item !== 'sword' || opts.itemOut);
  drawArm(ctx, ch, J.shR, J.elR, J.haR, d, S, limbColor(false), false, sleeveLen, topCol, metal, fullSuit, sp, holds ? { item: ch.item, ang: bodyAng + P.uaR + P.faR, t } : null);
  ctx.restore();
  return J;
}

function withHead(ctx, J, ang, fn) {
  ctx.save(); ctx.translate(J.headC[0], J.headC[1]); ctx.rotate(ang * DEG); fn(); ctx.restore();
}

function drawArm(ctx, ch, s, e, h, d, S, skinC, far, sleeveLen, topCol, metal, fullSuit, sp, hold) {
  const pts = [s, e, h];
  const w = d.armW;
  if (sp === 'ghost') { strokePath(ctx, along(pts, 0.55), w * 1.2, far ? shade(ch.skin || '#eef', -0.08) : ch.skin || '#eef', S); return; }
  if (metal) {
    strokePath(ctx, pts, w * 0.75, far ? shade(skinC, -0.05) : skinC, S);
    circle(ctx, e[0], e[1], w * 0.62, shade(ch.top?.color || '#8aa', far ? -0.2 : 0), S);
  } else {
    strokePath(ctx, pts, w, skinC, S);
  }
  if (sleeveLen > 0 && !metal) {
    const sc = far ? shade(topCol, -0.15) : topCol;
    const wide = ch.top?.style === 'robe' ? 1.45 : 1.08;
    strokePath(ctx, along(pts, sleeveLen), w * wide, sc, S);
  }
  if (hold) drawItem(ctx, hold.item, h, hold.ang, S, hold.t);
  const handC = metal ? shade(skinC, -0.1) : fullSuit && ch.top?.style === 'armor' ? '#9aa3b2' : fullSuit ? '#f4f4f6' : skinC;
  if (sp === 'dragon') {
    circle(ctx, h[0], h[1], w * 0.62, skinC, S);
    ctx.fillStyle = '#f5f0e0';
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(h[0] + i * 4, h[1] + w * 0.4); ctx.lineTo(h[0] + i * 4 + 2, h[1] + w * 0.95); ctx.lineTo(h[0] + i * 4 + 4, h[1] + w * 0.4); ctx.fill(); }
  } else circle(ctx, h[0], h[1], w * 0.6, handC, S);
}

function drawLeg(ctx, ch, hp, k, a, toe, d, S, far, bot, shoe, skin, metal, fullSuit, topCol, sp) {
  const pts = [hp, k, a];
  const w = d.legW;
  const dk = (c) => (far ? shade(c, -0.14) : c);
  if (metal) {
    strokePath(ctx, pts, w * 0.8, dk(skin), S);
    circle(ctx, k[0], k[1], w * 0.6, dk(shade(ch.top?.color || '#8aa', -0.1)), S);
  } else if (fullSuit) {
    strokePath(ctx, pts, w, dk(ch.top.style === 'armor' ? '#9aa3b2' : '#f1f1f4'), S);
  } else if (sp === 'dragon' || sp === 'cat' || bot.style === 'none' || bot.style === 'skirt') {
    strokePath(ctx, pts, w, dk(skin), S);
  } else if (bot.style === 'shorts') {
    strokePath(ctx, pts, w, dk(skin), S);
    strokePath(ctx, along(pts, 0.42), w * 1.12, dk(bot.color), S);
  } else {
    strokePath(ctx, pts, w * 1.04, dk(bot.color), S);
  }
  // foot
  const fc = sp === 'dragon' || sp === 'cat' ? dk(skin) : dk(fullSuit ? (ch.top.style === 'armor' ? '#7c8596' : '#d9dbe2') : shoe);
  strokePath(ctx, [[a[0] - (toe[0] - a[0]) * 0.25, a[1] - (toe[1] - a[1]) * 0.25 + 2], toe], w * 0.92, fc, S);
}

function drawTorso(ctx, ch, d, S, top, bot, skin, sp, metal, t, P) {
  const to = d.to, sw = d.sw, hw = d.hw;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(-hw, -2);
    ctx.lineTo(-sw, -to + 12); ctx.quadraticCurveTo(-sw, -to, -sw + 12, -to);
    ctx.lineTo(sw - 12, -to); ctx.quadraticCurveTo(sw, -to, sw, -to + 12);
    ctx.lineTo(hw, -2); ctx.quadraticCurveTo(hw, 9, hw - 10, 9); ctx.lineTo(-hw + 10, 9); ctx.quadraticCurveTo(-hw, 9, -hw, -2);
    ctx.closePath();
  };
  if (sp === 'ghost') {
    const r = 36 * (ch.rig?.build || 1);
    ctx.beginPath(); ctx.moveTo(-r, -to + 8); ctx.quadraticCurveTo(-r - 4, 0, -r - 2, 30);
    for (let i = 0; i <= 6; i++) { const x = -r - 2 + (i * (2 * r + 4)) / 6; ctx.quadraticCurveTo(x - 6, 30 + 10 * Math.sin(t * 5 + i), x, 30 + (i % 2 ? 0 : 12)); }
    ctx.quadraticCurveTo(r + 4, 0, r, -to + 8); ctx.quadraticCurveTo(0, -to - 20, -r, -to + 8);
    fillOut(ctx, skin, S); return;
  }
  if (sp === 'dragon') {
    shape(); fillOut(ctx, skin, S);
    ctx.save(); shape(); ctx.clip();
    ctx.fillStyle = ch.belly || mix(skin, '#ffe9a8', 0.6);
    ctx.beginPath(); ctx.ellipse(sw * 0.35, -to * 0.45, sw * 0.55, to * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba('#000000', 0.15); ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(sw * -0.1, -to * i / 5); ctx.lineTo(sw * 0.85, -to * i / 5); ctx.stroke(); }
    ctx.restore();
    // spikes on back
    ctx.fillStyle = shade(skin, -0.3);
    for (let i = 0; i < 4; i++) { const y = -to + 10 + i * (to / 4); ctx.beginPath(); ctx.moveTo(-sw + 2, y); ctx.lineTo(-sw - 12, y + 6); ctx.lineTo(-sw + 2, y + 14); ctx.fill(); }
    return;
  }
  if (metal) {
    shape(); const g = ctx.createLinearGradient(-sw, 0, sw, 0); g.addColorStop(0, shade(skin, -0.15)); g.addColorStop(0.6, shade(skin, 0.15)); g.addColorStop(1, shade(skin, -0.1));
    ctx.fillStyle = g; ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw; ctx.stroke(); }
    rr(ctx, -sw * 0.55, -to * 0.78, sw * 1.2, to * 0.42, 6); fillOut(ctx, ch.top?.color || '#3aa6ff', S);
    ctx.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 4 + i); ctx.beginPath(); ctx.arc(-sw * 0.3 + i * 10, -to * 0.57, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1; return;
  }
  // clothes
  const tc = top.color || '#4f7cff', tc2 = top.color2 || shade(tc, -0.25);
  shape(); fillOut(ctx, tc, S);
  ctx.save(); shape(); ctx.clip();
  // pants band
  if (!['robe', 'dress', 'spacesuit', 'armor', 'coat'].includes(top.style) && bot.style !== 'none') {
    ctx.fillStyle = bot.color || '#333'; ctx.fillRect(-sw - 5, -12, sw * 2 + 10, 30);
    ctx.fillStyle = rgba('#000000', 0.25); ctx.fillRect(-sw - 5, -13, sw * 2 + 10, 3);
  }
  // shading
  ctx.fillStyle = rgba('#000000', 0.1); ctx.fillRect(-sw - 4, -to, sw * 0.5, to + 12);
  switch (top.style) {
    case 'suit':
      ctx.fillStyle = '#f4f4f4'; ctx.beginPath(); ctx.moveTo(sw * 0.05 - 8, -to); ctx.lineTo(sw * 0.05 + 12, -to); ctx.lineTo(sw * 0.05 + 2, -to * 0.45); ctx.fill();
      ctx.fillStyle = tc2; ctx.beginPath(); ctx.moveTo(sw * 0.05 - 1, -to + 6); ctx.lineTo(sw * 0.05 + 5, -to + 6); ctx.lineTo(sw * 0.05 + 6, -to * 0.5); ctx.lineTo(sw * 0.05 + 2, -to * 0.42); ctx.lineTo(sw * 0.05 - 2, -to * 0.5); ctx.fill();
      break;
    case 'hoodie':
      ctx.fillStyle = tc2; rr(ctx, -sw * 0.2, -to * 0.42, sw * 1.05, to * 0.25, 6); ctx.fill();
      ctx.strokeStyle = '#eee'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sw * 0.15, -to + 4); ctx.lineTo(sw * 0.12, -to * 0.65); ctx.moveTo(sw * 0.4, -to + 4); ctx.lineTo(sw * 0.42, -to * 0.65); ctx.stroke();
      break;
    case 'armor': {
      const g = ctx.createLinearGradient(-sw, 0, sw, 0); g.addColorStop(0, '#6f7889'); g.addColorStop(0.55, '#d7dde6'); g.addColorStop(1, '#8891a2');
      ctx.fillStyle = g; ctx.fillRect(-sw - 4, -to - 2, sw * 2 + 8, to + 14);
      ctx.strokeStyle = rgba('#000000', 0.3); ctx.lineWidth = 2;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-sw, -to + i * to / 4); ctx.quadraticCurveTo(0, -to + i * to / 4 + 5, sw, -to + i * to / 4); ctx.stroke(); }
      ctx.fillStyle = tc; ctx.fillRect(-4, -to * 0.9, 9, to * 0.7);
      break; }
    case 'robe': case 'coat':
      ctx.fillStyle = tc2; ctx.fillRect(-sw - 4, -to * 0.32, sw * 2 + 8, 8);
      if (top.style === 'coat') { ctx.fillStyle = rgba('#000000', 0.25); ctx.fillRect(sw * 0.15, -to, 2, to + 10); }
      break;
    case 'spacesuit':
      ctx.fillStyle = '#f1f1f4'; ctx.fillRect(-sw - 4, -to - 2, sw * 2 + 8, to + 14);
      ctx.fillStyle = tc; rr(ctx, -sw * 0.1, -to * 0.75, sw * 0.9, to * 0.28, 4); ctx.fill();
      ctx.fillStyle = '#e44'; ctx.beginPath(); ctx.arc(sw * 0.1, -to * 0.62, 3, 0, 7); ctx.fill();
      break;
    case 'dress':
      ctx.fillStyle = tc2; ctx.fillRect(-sw - 4, -to * 0.36, sw * 2 + 8, 6);
      break;
    case 'tank': case 'tshirt': case 'longsleeve': default:
      ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(sw * 0.12, -to, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
      if (top.pattern === 'stripes') { ctx.fillStyle = tc2; for (let y = -to + 10; y < -12; y += 12) ctx.fillRect(-sw - 4, y, sw * 2 + 8, 5); }
      if (top.pattern === 'star') { ctx.fillStyle = tc2; star(ctx, sw * 0.2, -to * 0.55, 9); ctx.fill(); }
  }
  ctx.restore();
  if (top.style === 'armor' && S.lw) { shape(); ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw; ctx.stroke(); }
  // skirts / robes / dresses drape over hips
  const skirt = top.style === 'dress' ? { c: tc, len: d.th * 0.95, flare: 1.7 } : top.style === 'robe' ? { c: tc, len: d.th + d.sh * 0.8, flare: 1.35 } : top.style === 'coat' ? { c: tc, len: d.th * 0.75, flare: 1.25 } : bot.style === 'skirt' ? { c: bot.color, len: d.th * 0.75, flare: 1.55 } : null;
  if (skirt) {
    const sway = Math.sin(t * 3) * 2 + (P.thR - P.thL) * 0.12;
    ctx.beginPath(); ctx.moveTo(-hw - 1, -10); ctx.lineTo(hw + 1, -10);
    ctx.lineTo(hw * skirt.flare + sway, skirt.len); ctx.quadraticCurveTo(0, skirt.len + 8, -hw * skirt.flare + sway, skirt.len); ctx.closePath();
    fillOut(ctx, skirt.c, S);
  }
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rad = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
  ctx.closePath();
}

function drawSheath(ctx, d, S) {
  ctx.save(); ctx.translate(-d.hw + 2, -6); ctx.rotate(-0.5);
  rr(ctx, -4, -6, 8, 58, 3); fillOut(ctx, '#5a3b22', S);
  rr(ctx, -9, -12, 18, 6, 2); fillOut(ctx, '#c9a227', S);
  rr(ctx, -3, -26, 6, 15, 2); fillOut(ctx, '#3b2a1a', S);
  ctx.restore();
}

export const ITEMS = ['none', 'sword', 'wand', 'staff', 'shield', 'book', 'torch', 'flower', 'phone', 'microphone', 'umbrella', 'balloon'];
function drawItem(ctx, item, h, ang, S, t) {
  ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate((90 - ang) * DEG); // item's local "up" is perpendicular to the forearm
  switch (item) {
    case 'sword':
      rr(ctx, -3, -8, 6, 16, 2); fillOut(ctx, '#4a3320', S);
      rr(ctx, -12, -11, 24, 5, 2); fillOut(ctx, '#d4af37', S);
      ctx.beginPath(); ctx.moveTo(-5, -11); ctx.lineTo(-5, -80); ctx.lineTo(0, -92); ctx.lineTo(5, -80); ctx.lineTo(5, -11); ctx.closePath();
      { const g = ctx.createLinearGradient(-5, 0, 5, 0); g.addColorStop(0, '#b9c3cf'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#9aa5b3'); ctx.fillStyle = g; ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.8; ctx.stroke(); } }
      break;
    case 'wand':
      rr(ctx, -2.5, -46, 5, 54, 2); fillOut(ctx, '#3b2a1a', S);
      ctx.fillStyle = '#ffe27a'; star(ctx, 0, -50, 9 + Math.sin(t * 8) * 1.5); ctx.fill();
      break;
    case 'staff':
      rr(ctx, -3.5, -90, 7, 150, 3); fillOut(ctx, '#7a5530', S);
      circle(ctx, 0, -96, 10, '#7fd8ff', S);
      ctx.fillStyle = rgba('#bff0ff', 0.4 + 0.3 * Math.sin(t * 5)); ctx.beginPath(); ctx.arc(0, -96, 18, 0, 7); ctx.fill();
      break;
    case 'shield':
      ctx.beginPath(); ctx.moveTo(-24, -30); ctx.lineTo(24, -30); ctx.lineTo(22, 6); ctx.quadraticCurveTo(0, 34, -22, 6); ctx.closePath();
      fillOut(ctx, '#2f5bd3', S);
      ctx.fillStyle = '#ffd54a'; ctx.beginPath(); ctx.moveTo(-3, -24); ctx.lineTo(3, -24); ctx.lineTo(3, 14); ctx.lineTo(-3, 14); ctx.fill(); ctx.fillRect(-16, -12, 32, 6);
      break;
    case 'book':
      rr(ctx, -16, -24, 32, 24, 3); fillOut(ctx, '#a8322d', S); ctx.fillStyle = '#f5ecd6'; ctx.fillRect(-13, -21, 26, 3);
      break;
    case 'torch':
      rr(ctx, -3.5, -44, 7, 52, 2); fillOut(ctx, '#6b4423', S);
      drawFlame(ctx, 0, -46, 14, t);
      break;
    case 'flower':
      ctx.strokeStyle = '#2f8f46'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, -34); ctx.stroke();
      ctx.fillStyle = '#ff6fa3'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 1.256) * 7, -38 + Math.sin(i * 1.256) * 7, 5.5, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#ffd54a'; ctx.beginPath(); ctx.arc(0, -38, 4, 0, 7); ctx.fill();
      break;
    case 'phone':
      rr(ctx, -8, -24, 16, 28, 3); fillOut(ctx, '#222', S); ctx.fillStyle = '#69c1ff'; ctx.fillRect(-6, -21, 12, 21);
      break;
    case 'microphone':
      rr(ctx, -3, -26, 6, 32, 2); fillOut(ctx, '#333', S); circle(ctx, 0, -30, 7, '#888', S);
      break;
    case 'umbrella':
      rr(ctx, -2, -90, 4, 94, 2); fillOut(ctx, '#333', S);
      ctx.beginPath(); ctx.moveTo(-46, -84); ctx.quadraticCurveTo(0, -140, 46, -84); ctx.closePath(); fillOut(ctx, '#e8434f', S);
      break;
    case 'balloon':
      ctx.strokeStyle = '#555'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(8, -50, 0, -100); ctx.stroke();
      ellipse(ctx, Math.sin(t * 2) * 3, -118, 18, 22, 0, '#ff5a6b', S);
      break;
  }
  ctx.restore();
}

export function drawFlame(ctx, x, y, s, t) {
  for (let i = 0; i < 3; i++) {
    const k = 1 - i * 0.28; const wob = Math.sin(t * 14 + i * 2) * s * 0.12;
    ctx.fillStyle = ['#ff5a1f', '#ffa21f', '#fff0a8'][i];
    ctx.beginPath(); ctx.moveTo(x - s * 0.55 * k, y);
    ctx.quadraticCurveTo(x - s * 0.6 * k, y - s * 0.9 * k, x + wob, y - s * 1.8 * k);
    ctx.quadraticCurveTo(x + s * 0.6 * k, y - s * 0.9 * k, x + s * 0.55 * k, y);
    ctx.quadraticCurveTo(x, y + s * 0.4 * k, x - s * 0.55 * k, y); ctx.fill();
  }
}

function drawWings(ctx, ch, J, d, P, t, S, sp) {
  const flap = P.wing != null ? P.wing : Math.sin(t * 2.4) * 8;
  const base = [J.shoulder[0] - 10, J.shoulder[1] + 4];
  const c = ch.wingColor || (sp === 'dragon' ? shade(ch.skin || '#3f9e5a', -0.2) : '#ffffff');
  for (const k of [1, 0]) {
    ctx.save(); ctx.translate(base[0] - k * 10, base[1]); ctx.rotate((-25 - flap - k * 12) * DEG);
    const s = sp === 'dragon' ? 1.6 : 1;
    ctx.beginPath();
    if (sp === 'dragon' || ch.wingStyle === 'bat') {
      ctx.moveTo(0, 0); ctx.lineTo(-20 * s, -70 * s); ctx.lineTo(-90 * s, -40 * s);
      ctx.quadraticCurveTo(-70 * s, -20 * s, -78 * s, 0); ctx.quadraticCurveTo(-55 * s, -2 * s, -55 * s, 18 * s); ctx.quadraticCurveTo(-30 * s, 8 * s, 0, 14);
    } else {
      ctx.moveTo(0, 0); ctx.quadraticCurveTo(-30, -80, -95, -60); ctx.quadraticCurveTo(-70, -30, -85, -10); ctx.quadraticCurveTo(-55, 0, -60, 20); ctx.quadraticCurveTo(-30, 18, 0, 14);
    }
    ctx.closePath(); fillOut(ctx, k ? shade(c, -0.12) : c, S);
    ctx.restore();
  }
}

function drawTail(ctx, ch, J, d, P, t, S, sp, skin) {
  const sw = Math.sin(t * 2.6) * 10;
  const h = [J.hip[0] - d.hw * 0.7, J.hip[1] + 2];
  if (sp === 'dragon') {
    ctx.beginPath(); ctx.moveTo(h[0], h[1] - 14);
    ctx.quadraticCurveTo(h[0] - 70, h[1] + 10 + sw, h[0] - 120, h[1] + 70 - sw);
    ctx.lineTo(h[0] - 150, h[1] + 60 - sw); ctx.lineTo(h[0] - 128, h[1] + 84 - sw);
    ctx.quadraticCurveTo(h[0] - 60, h[1] + 50 + sw, h[0] + 4, h[1] + 12); ctx.closePath();
    fillOut(ctx, skin, S);
  } else {
    ctx.save(); strokePath(ctx, [h, [h[0] - 26, h[1] + 4 + sw * 0.4], [h[0] - 40, h[1] - 26 + sw], [h[0] - 34, h[1] - 50 + sw]], 9, ch.tailColor || skin, S); ctx.restore();
  }
}

// ---------------- head ----------------
export const HAIR = ['short', 'long', 'ponytail', 'bun', 'spiky', 'curly', 'afro', 'bob', 'mohawk', 'pigtails', 'bald'];
export const HATS = ['none', 'crown', 'wizard', 'witch', 'cap', 'tophat', 'helmet', 'beanie', 'pirate', 'chef', 'cowboy', 'astronaut', 'headband', 'bow'];
export const EXPRESSIONS = ['neutral', 'happy', 'sad', 'angry', 'surprised', 'scared', 'love', 'sleepy', 'wink', 'crying', 'thinking', 'smug', 'determined'];
export const EXPR_EMOJI = { neutral: '😐', happy: '😄', sad: '😢', angry: '😠', surprised: '😮', scared: '😨', love: '😍', sleepy: '😴', wink: '😉', crying: '😭', thinking: '🤔', smug: '😏', determined: '😤' };

function drawHairBack(ctx, ch, r, S) {
  const h = ch.hair || {}; const c = h.color || '#3a2a1e';
  if (ch.species && ch.species !== 'human' && ch.species !== 'cat') return;
  switch (h.style) {
    case 'long': rr(ctx, -r * 1.08, -r * 0.6, r * 1.9, r * 2.4, r * 0.7); fillOut(ctx, c, S); break;
    case 'bob': rr(ctx, -r * 1.1, -r * 0.7, r * 2.0, r * 1.65, r * 0.6); fillOut(ctx, c, S); break;
    case 'afro': circle(ctx, -r * 0.08, -r * 0.2, r * 1.42, c, S); break;
    case 'ponytail': ellipse(ctx, -r * 1.15, r * 0.25, r * 0.38, r * 0.9, 0.35, c, S); break;
    case 'pigtails': ellipse(ctx, -r * 0.95, r * 0.55, r * 0.32, r * 0.75, 0.2, c, S); ellipse(ctx, r * 0.75, r * 0.55, r * 0.3, r * 0.7, -0.2, shade(c, -0.12), S); break;
  }
}

function drawHead(ctx, ch, r, S, opts, t, sp, skin) {
  const expr = opts.expr || 'neutral';
  const img = ch.headImage ? getImage(ch.headImage) : null;
  if (sp === 'robot') return drawRobotHead(ctx, ch, r, S, opts, t, expr);
  if (sp === 'dragon') return drawDragonHead(ctx, ch, r, S, opts, t, expr, skin);
  // ears
  if (sp === 'cat') {
    for (const x of [-0.55, 0.45]) { ctx.beginPath(); ctx.moveTo(r * (x - 0.3), -r * 0.6); ctx.lineTo(r * (x + 0.05), -r * 1.35); ctx.lineTo(r * (x + 0.38), -r * 0.62); ctx.closePath(); fillOut(ctx, x < 0 ? shade(skin, -0.12) : skin, S); }
  } else if (!img) ellipse(ctx, -r * 0.22, r * 0.08, r * 0.2, r * 0.26, 0, shade(skin, -0.06), S);
  if (ch.antenna) { strokePath(ctx, [[0, -r * 0.9], [r * 0.1, -r * 1.5]], 3, '#555', S); circle(ctx, r * 0.1, -r * 1.55, 5, '#ff4fa3', S); }
  // head shape
  if (sp === 'ghost') { circle(ctx, 0, 0, r * 1.05, skin, S); }
  else { ctx.beginPath(); ctx.ellipse(0, 0, r * (ch.headShape === 'wide' ? 1.08 : 0.98), r * (ch.headShape === 'long' ? 1.1 : 1), 0, 0, Math.PI * 2); fillOut(ctx, skin, S); }
  if (img) {
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2); ctx.clip();
    const s = (r * 2) / Math.min(img.width, img.height);
    ctx.scale(-1, 1); // keep photo upright & un-mirrored in default facing
    ctx.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s);
    ctx.restore();
    if (S.lw) { ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, 7); ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw; ctx.stroke(); }
  } else {
    drawFace(ctx, ch, r, S, opts, t, expr, sp);
    drawHairFront(ctx, ch, r, S, sp);
    if (ch.beard && ch.beard !== 'none') drawBeard(ctx, ch, r, S);
    if (ch.glasses && ch.glasses !== 'none') drawGlasses(ctx, ch, r, S);
  }
  if (ch.hat && ch.hat.style && ch.hat.style !== 'none') drawHat(ctx, ch.hat, r, S, t);
}

function eyeSet(r) { return [[r * 0.08, -r * 0.02], [r * 0.58, -r * 0.02]]; }

function drawFace(ctx, ch, r, S, opts, t, expr, sp) {
  const eyes = ch.eyes || {}; const eStyle = eyes.style || 'round'; const eCol = eyes.color || '#3b2a1e';
  const blink = (t % 3.9) < 0.12 && !['happy', 'sleepy', 'love'].includes(expr);
  const ol = S.lw ? S.ol : '#1a1a22';
  const E = eyeSet(r);
  const browCol = shade(ch.hair?.color || '#3a2a1e', -0.2);
  const look = expr === 'thinking' ? [-r * 0.02, -r * 0.08] : [r * 0.04, 0];
  // eyes
  E.forEach(([x, y], i) => {
    const near = i === 1; const sz = near ? 1 : 0.9;
    ctx.save(); ctx.translate(x, y);
    if (blink || expr === 'sleepy') { ctx.strokeStyle = ol; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-r * 0.12, 0); ctx.quadraticCurveTo(0, r * 0.07, r * 0.12, 0); ctx.stroke(); }
    else if (expr === 'happy' || (expr === 'wink' && near)) { ctx.strokeStyle = ol; ctx.lineWidth = 2.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-r * 0.12, r * 0.04); ctx.quadraticCurveTo(0, -r * 0.12, r * 0.12, r * 0.04); ctx.stroke(); }
    else if (expr === 'love') { ctx.fillStyle = '#ff3f6c'; heart(ctx, 0, 0, r * 0.15); ctx.fill(); }
    else {
      const big = expr === 'surprised' || expr === 'scared' ? 1.25 : 1;
      const pupil = expr === 'scared' ? 0.45 : expr === 'surprised' ? 0.6 : 1;
      if (eStyle === 'dot') { ctx.fillStyle = ol; ctx.beginPath(); ctx.ellipse(look[0], look[1], r * 0.075 * big, r * 0.1 * big, 0, 0, 7); ctx.fill(); }
      else {
        const ry = (eStyle === 'anime' ? r * 0.2 : eStyle === 'oval' ? r * 0.16 : r * 0.13) * big * sz;
        const rx = (eStyle === 'anime' ? r * 0.14 : r * 0.11) * big * sz;
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = ol; ctx.lineWidth = 1.6; ctx.stroke();
        const pr = Math.min(rx, ry) * 0.72 * pupil;
        ctx.fillStyle = eStyle === 'anime' ? eCol : ol;
        ctx.beginPath(); ctx.ellipse(look[0] + rx * 0.2, look[1] + ry * 0.08, pr * (eStyle === 'anime' ? 1.1 : 0.85), pr * (eStyle === 'anime' ? 1.35 : 1), 0, 0, 7); ctx.fill();
        if (eStyle === 'anime') { ctx.fillStyle = ol; ctx.beginPath(); ctx.arc(look[0] + rx * 0.2, look[1] + ry * 0.1, pr * 0.5, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(look[0] + rx * 0.35, look[1] - ry * 0.3, pr * 0.32, 0, 7); ctx.fill();
        if (expr === 'angry' || expr === 'smug' || expr === 'determined') { ctx.fillStyle = ch.skin || '#f2c6a0'; ctx.fillRect(-rx - 2, -ry - 2, rx * 2 + 4, ry * (expr === 'smug' ? 0.95 : 0.7)); }
      }
    }
    ctx.restore();
  });
  // brows
  const by = -r * 0.27;
  const browTilt = { angry: [0.12, -0.12], sad: [-0.1, 0.1], crying: [-0.1, 0.1], scared: [-0.12, 0.12], surprised: [0, 0], thinking: [0, -0.1], determined: [0.08, -0.08] }[expr] || [0, 0];
  const lift = expr === 'surprised' || expr === 'scared' ? -r * 0.08 : 0;
  if (sp !== 'ghost') {
    ctx.strokeStyle = browCol; ctx.lineWidth = ch.brows === 'thick' ? 4.5 : 2.8; ctx.lineCap = 'round';
    E.forEach(([x], i) => {
      const tilt = i === 0 ? -browTilt[0] : browTilt[1];
      ctx.beginPath(); ctx.moveTo(x - r * 0.13, by + lift + (i === 0 ? r * tilt : -r * tilt)); ctx.lineTo(x + r * 0.13, by + lift + (i === 0 ? -r * tilt : r * tilt)); ctx.stroke();
    });
  }
  // blush
  if (ch.blush || expr === 'love') { ctx.fillStyle = rgba('#ff6f8f', 0.35); for (const [x] of E) { ctx.beginPath(); ctx.ellipse(x, r * 0.25, r * 0.12, r * 0.07, 0, 0, 7); ctx.fill(); } }
  // nose
  if (sp === 'cat') { ctx.fillStyle = '#ff8fa8'; ctx.beginPath(); ctx.moveTo(r * 0.38, r * 0.14); ctx.lineTo(r * 0.5, r * 0.14); ctx.lineTo(r * 0.44, r * 0.22); ctx.fill(); ctx.strokeStyle = rgba('#222222', 0.6); ctx.lineWidth = 1.2; for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(r * 0.6, r * 0.2); ctx.lineTo(r * 1.0, r * 0.2 + k * r * 0.1); ctx.stroke(); } }
  else if (sp !== 'ghost') { ctx.strokeStyle = rgba('#5a3a2a', 0.55); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(r * 0.43, r * 0.04); ctx.quadraticCurveTo(r * 0.56, r * 0.2, r * 0.42, r * 0.22); ctx.stroke(); }
  // mouth
  const mx = r * 0.36, my = r * 0.45;
  ctx.strokeStyle = ol; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  if (opts.mouth > 0.2) {
    ctx.fillStyle = '#5a1620'; ctx.beginPath(); ctx.ellipse(mx, my, r * 0.22, r * 0.22 * opts.mouth, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(mx - r * 0.14, my - r * 0.2 * opts.mouth, r * 0.28, r * 0.06);
  } else if (opts.talking) {
    const o = Math.abs(Math.sin(t * 13)) * 0.8 + 0.2 * Math.abs(Math.sin(t * 7));
    ctx.fillStyle = '#6b1d27'; ctx.beginPath(); ctx.ellipse(mx, my, r * 0.15, r * (0.03 + 0.13 * o), 0, 0, 7); ctx.fill(); ctx.stroke();
  } else {
    switch (expr) {
      case 'happy': case 'love': case 'wink':
        ctx.fillStyle = '#7a2230'; ctx.beginPath(); ctx.moveTo(mx - r * 0.2, my - r * 0.06); ctx.quadraticCurveTo(mx, my + r * 0.3, mx + r * 0.2, my - r * 0.06); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
      case 'sad': case 'crying':
        ctx.beginPath(); ctx.moveTo(mx - r * 0.15, my + r * 0.07); ctx.quadraticCurveTo(mx, my - r * 0.1, mx + r * 0.15, my + r * 0.07); ctx.stroke(); break;
      case 'angry':
        ctx.fillStyle = '#fff'; rr(ctx, mx - r * 0.16, my - r * 0.04, r * 0.32, r * 0.11, 3); ctx.fill(); ctx.stroke(); break;
      case 'surprised':
        ctx.fillStyle = '#5a1620'; ctx.beginPath(); ctx.ellipse(mx, my, r * 0.09, r * 0.12, 0, 0, 7); ctx.fill(); ctx.stroke(); break;
      case 'scared':
        ctx.beginPath(); ctx.moveTo(mx - r * 0.16, my); for (let i = 1; i <= 4; i++) ctx.lineTo(mx - r * 0.16 + i * r * 0.08, my + (i % 2 ? -r * 0.04 : r * 0.04)); ctx.stroke(); break;
      case 'sleepy':
        ctx.beginPath(); ctx.ellipse(mx, my, r * 0.05, r * 0.06, 0, 0, 7); ctx.stroke(); break;
      case 'thinking': case 'determined':
        ctx.beginPath(); ctx.moveTo(mx - r * 0.1, my + r * 0.02); ctx.lineTo(mx + r * 0.12, my - r * 0.01); ctx.stroke(); break;
      case 'smug':
        ctx.beginPath(); ctx.moveTo(mx - r * 0.12, my + r * 0.02); ctx.quadraticCurveTo(mx + r * 0.05, my + r * 0.06, mx + r * 0.17, my - r * 0.08); ctx.stroke(); break;
      default:
        ctx.beginPath(); ctx.moveTo(mx - r * 0.12, my); ctx.quadraticCurveTo(mx, my + r * 0.09, mx + r * 0.12, my); ctx.stroke();
    }
  }
  if (expr === 'crying') {
    ctx.fillStyle = rgba('#6fc3ff', 0.85);
    for (const [x, y] of E) { const k = (t * 1.6) % 1; ctx.beginPath(); ctx.ellipse(x, y + r * 0.15 + k * r * 0.6, r * 0.04, r * 0.08, 0, 0, 7); ctx.fill(); }
  }
  if (expr === 'scared') { ctx.fillStyle = rgba('#8fd0ff', 0.9); ctx.beginPath(); ctx.ellipse(-r * 0.62, -r * 0.35, r * 0.06, r * 0.1, 0, 0, 7); ctx.fill(); }
}

function heart(ctx, x, y, s) {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.6, y - s * 1.3, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.6, y - s * 1.3, x + s * 1.6, y - s * 0.2, x, y + s * 0.9); ctx.closePath();
}
export { heart, star };

function drawHairFront(ctx, ch, r, S, sp) {
  if (sp === 'ghost') return;
  const h = ch.hair || {}; const c = h.color || '#3a2a1e';
  if (!h.style || h.style === 'bald') return;
  const cap = (fr = 0.15) => {
    ctx.beginPath(); ctx.moveTo(-r * 1.02, r * 0.1);
    ctx.quadraticCurveTo(-r * 1.15, -r * 1.15, r * 0.15, -r * 1.06);
    ctx.quadraticCurveTo(r * 1.05, -r * 0.95, r * 1.0, -r * fr);
    ctx.quadraticCurveTo(r * 0.55, -r * 0.62, r * 0.1, -r * 0.5);
    ctx.quadraticCurveTo(-r * 0.2, -r * 0.5, -r * 0.5, -r * 0.05);
    ctx.quadraticCurveTo(-r * 0.7, r * 0.1, -r * 1.02, r * 0.1); ctx.closePath(); fillOut(ctx, c, S);
  };
  switch (h.style) {
    case 'spiky':
      ctx.beginPath(); ctx.moveTo(-r * 1.0, r * 0.05);
      const pts = [[-1.25, -0.5], [-0.75, -0.75], [-0.95, -1.25], [-0.3, -1.0], [-0.2, -1.55], [0.25, -1.05], [0.6, -1.4], [0.7, -0.8], [1.25, -0.75], [0.95, -0.3]];
      for (const [x, y] of pts) ctx.lineTo(r * x, r * y);
      ctx.quadraticCurveTo(r * 0.4, -r * 0.55, -r * 0.4, -r * 0.1); ctx.closePath(); fillOut(ctx, c, S); break;
    case 'curly':
      for (let i = 0; i < 9; i++) { const a = Math.PI * (1.0 + i / 8); circle(ctx, Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.82 - r * 0.08, r * 0.3, i % 2 ? c : shade(c, 0.08), S); }
      break;
    case 'afro':
      for (let i = 0; i < 7; i++) { const a = Math.PI * (1.05 + i / 7.5); circle(ctx, Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85 - r * 0.15, r * 0.36, c, S); }
      break;
    case 'mohawk':
      ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.75);
      for (let i = 0; i <= 5; i++) ctx.lineTo(-r * 0.6 + i * r * 0.24, -r * (i % 2 ? 1.25 : 1.55));
      ctx.lineTo(r * 0.6, -r * 0.8); ctx.quadraticCurveTo(0, -r * 0.95, -r * 0.6, -r * 0.75); ctx.closePath(); fillOut(ctx, c, S); break;
    case 'bun': cap(0.2); circle(ctx, -r * 0.2, -r * 1.2, r * 0.38, c, S); break;
    case 'long': case 'bob': cap(0.05); break;
    default: cap(0.2);
  }
}

function drawBeard(ctx, ch, r, S) {
  const c = ch.hair?.color || '#3a2a1e';
  if (ch.beard === 'mustache') { ctx.beginPath(); ctx.ellipse(r * 0.28, r * 0.34, r * 0.18, r * 0.07, -0.1, 0, 7); ctx.ellipse(r * 0.48, r * 0.33, r * 0.16, r * 0.07, 0.1, 0, 7); fillOut(ctx, c, S); return; }
  const long = ch.beard === 'wizard';
  ctx.beginPath(); ctx.moveTo(-r * 0.45, r * 0.05);
  ctx.quadraticCurveTo(-r * 0.4, r * (long ? 1.9 : 1.15), r * 0.25, r * (long ? 2.1 : 1.15));
  ctx.quadraticCurveTo(r * 0.95, r * (long ? 1.2 : 0.95), r * 0.9, r * 0.2);
  ctx.quadraticCurveTo(r * 0.4, r * 0.62, r * 0.36, r * 0.3); ctx.quadraticCurveTo(r * 0.1, r * 0.55, -r * 0.45, r * 0.05);
  fillOut(ctx, long ? '#e8e8ee' : c, S);
}
function drawGlasses(ctx, ch, r, S) {
  const E = eyeSet(r); ctx.lineWidth = 2.4; ctx.strokeStyle = '#1b1b22';
  for (const [x, y] of E) {
    ctx.beginPath();
    if (ch.glasses === 'shades') { rr(ctx, x - r * 0.2, y - r * 0.12, r * 0.4, r * 0.24, 5); ctx.fillStyle = '#111'; ctx.fill(); }
    else { ctx.arc(x, y, r * 0.19, 0, 7); ctx.fillStyle = rgba('#bfe6ff', 0.25); ctx.fill(); }
    ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(E[0][0] + r * 0.19, E[0][1]); ctx.lineTo(E[1][0] - r * 0.19, E[1][1]); ctx.moveTo(E[0][0] - r * 0.19, E[0][1]); ctx.lineTo(-r * 0.6, -r * 0.05); ctx.stroke();
}

function drawHat(ctx, hat, r, S, t) {
  const c = hat.color || '#c0392b';
  switch (hat.style) {
    case 'crown': ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.8); ctx.lineTo(-r * 0.65, -r * 1.35); ctx.lineTo(-r * 0.3, -r * 1.1); ctx.lineTo(0, -r * 1.5); ctx.lineTo(r * 0.3, -r * 1.1); ctx.lineTo(r * 0.65, -r * 1.35); ctx.lineTo(r * 0.6, -r * 0.8); ctx.closePath(); fillOut(ctx, '#f4c430', S); ctx.fillStyle = '#e0245e'; ctx.beginPath(); ctx.arc(0, -r * 0.98, r * 0.09, 0, 7); ctx.fill(); break;
    case 'wizard': case 'witch':
      ellipse(ctx, 0, -r * 0.75, r * 1.45, r * 0.24, 0, shade(c, -0.1), S);
      ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.8); ctx.quadraticCurveTo(-r * 0.2, -r * 1.8, -r * 0.6 + (hat.style === 'witch' ? -r * 0.5 : 0), -r * 2.5); ctx.quadraticCurveTo(r * 0.3, -r * 1.6, r * 0.8, -r * 0.8); ctx.closePath(); fillOut(ctx, c, S);
      if (hat.style === 'wizard') { ctx.fillStyle = '#ffe27a'; star(ctx, -r * 0.05, -r * 1.35, r * 0.18); ctx.fill(); } else { ctx.fillStyle = '#7a3cff'; ctx.fillRect(-r * 0.75, -r * 1.02, r * 1.5, r * 0.16); }
      break;
    case 'cap': ctx.beginPath(); ctx.arc(0, -r * 0.35, r * 1.0, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); fillOut(ctx, c, S); ellipse(ctx, r * 0.95, -r * 0.4, r * 0.65, r * 0.13, 0.05, shade(c, -0.15), S); break;
    case 'tophat': ellipse(ctx, 0, -r * 0.78, r * 1.25, r * 0.2, 0, '#1c1c22', S); rr(ctx, -r * 0.7, -r * 2.0, r * 1.4, r * 1.25, 4); fillOut(ctx, '#1c1c22', S); ctx.fillStyle = c; ctx.fillRect(-r * 0.7, -r * 1.05, r * 1.4, r * 0.18); break;
    case 'helmet':
      ctx.beginPath(); ctx.arc(0, -r * 0.05, r * 1.1, Math.PI * 0.9, Math.PI * 2.1); ctx.lineTo(r * 1.05, r * 0.55); ctx.lineTo(-r * 1.05, r * 0.55); ctx.closePath();
      { const g = ctx.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, '#727b8c'); g.addColorStop(0.6, '#e1e6ee'); g.addColorStop(1, '#8b93a3'); ctx.fillStyle = g; ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw; ctx.stroke(); } }
      ctx.fillStyle = '#1a1a20'; rr(ctx, r * 0.0, -r * 0.12, r * 1.0, r * 0.14, 3); ctx.fill();
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-r * 0.1, -r * 1.1); ctx.quadraticCurveTo(-r * 1.1, -r * 1.7 + Math.sin(t * 3) * 3, -r * 1.3, -r * 0.6); ctx.quadraticCurveTo(-r * 0.8, -r * 1.1, -r * 0.1, -r * 1.1); ctx.fill();
      break;
    case 'beanie': ctx.beginPath(); ctx.arc(0, -r * 0.3, r * 1.03, Math.PI, 0); ctx.closePath(); fillOut(ctx, c, S); rr(ctx, -r * 1.06, -r * 0.45, r * 2.12, r * 0.3, 6); fillOut(ctx, shade(c, -0.15), S); circle(ctx, 0, -r * 1.38, r * 0.2, '#fff', S); break;
    case 'pirate': ctx.beginPath(); ctx.moveTo(-r * 1.4, -r * 0.6); ctx.quadraticCurveTo(0, -r * 2.0, r * 1.4, -r * 0.6); ctx.quadraticCurveTo(0, -r * 0.95, -r * 1.4, -r * 0.6); fillOut(ctx, '#1d1d24', S); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -r * 1.05, r * 0.13, 0, 7); ctx.fill(); break;
    case 'chef': rr(ctx, -r * 0.75, -r * 1.3, r * 1.5, r * 0.6, 6); fillOut(ctx, '#fff', S); for (const x of [-0.5, 0, 0.5]) circle(ctx, r * x, -r * 1.45, r * 0.42, '#fff', S); break;
    case 'cowboy': ellipse(ctx, 0, -r * 0.72, r * 1.7, r * 0.28, 0, shade(c, -0.1), S); ctx.beginPath(); ctx.moveTo(-r * 0.75, -r * 0.75); ctx.quadraticCurveTo(-r * 0.8, -r * 1.65, -r * 0.2, -r * 1.45); ctx.quadraticCurveTo(0, -r * 1.3, r * 0.2, -r * 1.45); ctx.quadraticCurveTo(r * 0.8, -r * 1.65, r * 0.75, -r * 0.75); ctx.closePath(); fillOut(ctx, c, S); break;
    case 'astronaut': ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, 7); ctx.fillStyle = rgba('#cfeaff', 0.22); ctx.fill(); ctx.strokeStyle = '#e9eef5'; ctx.lineWidth = 6; ctx.stroke(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw; ctx.beginPath(); ctx.arc(0, 0, r * 1.45 + 3, 0, 7); ctx.stroke(); } ctx.fillStyle = rgba('#ffffff', 0.5); ctx.beginPath(); ctx.ellipse(r * 0.6, -r * 0.7, r * 0.25, r * 0.12, 0.6, 0, 7); ctx.fill(); break;
    case 'headband': ctx.fillStyle = c; rr(ctx, -r * 1.0, -r * 0.62, r * 2.0, r * 0.22, 4); ctx.fill(); ctx.beginPath(); ctx.moveTo(-r * 0.95, -r * 0.55); ctx.lineTo(-r * 1.5, -r * 0.3 + Math.sin(t * 6) * 4); ctx.lineTo(-r * 1.4, -r * 0.6); ctx.fill(); break;
    case 'bow': ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.95); ctx.lineTo(-r * 0.75, -r * 1.25); ctx.lineTo(-r * 0.7, -r * 0.65); ctx.closePath(); ctx.moveTo(-r * 0.2, -r * 0.95); ctx.lineTo(r * 0.35, -r * 1.3); ctx.lineTo(r * 0.3, -r * 0.7); ctx.closePath(); fillOut(ctx, c, S); circle(ctx, -r * 0.2, -r * 0.95, r * 0.12, shade(c, -0.2), S); break;
  }
}

function drawRobotHead(ctx, ch, r, S, opts, t, expr) {
  const c = ch.skin || '#b8c4d6';
  strokePath(ctx, [[0, -r * 0.9], [0, -r * 1.35]], 3, '#555', S); circle(ctx, 0, -r * 1.42, 5, (Math.sin(t * 5) > 0 ? '#ff4f4f' : '#ffb3b3'), S);
  rr(ctx, -r * 0.95, -r * 0.9, r * 1.9, r * 1.7, r * 0.35);
  const g = ctx.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, shade(c, -0.15)); g.addColorStop(0.6, shade(c, 0.18)); g.addColorStop(1, shade(c, -0.1));
  ctx.fillStyle = g; ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw; ctx.stroke(); }
  rr(ctx, -r * 0.55, -r * 0.55, r * 1.35, r * 0.95, r * 0.2); ctx.fillStyle = '#121826'; ctx.fill();
  const glow = ch.top?.color || '#39d0ff';
  ctx.fillStyle = glow; ctx.shadowColor = glow; ctx.shadowBlur = 8;
  const blink = (t % 4) < 0.1;
  for (const x of [-0.15, 0.45]) {
    if (blink || expr === 'sleepy') ctx.fillRect(r * x - r * 0.12, -r * 0.18, r * 0.24, r * 0.05);
    else if (expr === 'happy' || expr === 'love') { ctx.beginPath(); ctx.arc(r * x, -r * 0.1, r * 0.12, Math.PI, 0); ctx.lineWidth = 4; ctx.strokeStyle = glow; ctx.stroke(); }
    else if (expr === 'angry') { ctx.beginPath(); ctx.moveTo(r * x - r * 0.13, -r * 0.3); ctx.lineTo(r * x + r * 0.13, -r * 0.18); ctx.lineTo(r * x + r * 0.13, -r * 0.05); ctx.lineTo(r * x - r * 0.13, -r * 0.05); ctx.fill(); }
    else { const s = expr === 'surprised' || expr === 'scared' ? 1.3 : 1; rr(ctx, r * x - r * 0.1 * s, -r * 0.3 * s, r * 0.2 * s, r * 0.28 * s, 4); ctx.fill(); }
  }
  const talk = opts.talking ? Math.abs(Math.sin(t * 13)) : 0.1;
  for (let i = 0; i < 5; i++) { const hh = r * (0.05 + talk * 0.18 * (1 - Math.abs(i - 2) / 3)); ctx.fillRect(r * -0.2 + i * r * 0.15, r * 0.2 - hh / 2, r * 0.09, hh); }
  ctx.shadowBlur = 0;
}

function drawDragonHead(ctx, ch, r, S, opts, t, expr, skin) {
  const dark = shade(skin, -0.25);
  // horns
  for (const [x, k] of [[-0.45, 1], [0.0, 0]]) { ctx.beginPath(); ctx.moveTo(r * x, -r * 0.7); ctx.quadraticCurveTo(r * (x - 0.4), -r * 1.3, r * (x - 0.75), -r * 1.45); ctx.quadraticCurveTo(r * (x - 0.15), -r * 1.1, r * (x + 0.25), -r * 0.75); ctx.closePath(); fillOut(ctx, k ? '#e9dcc0' : '#f5ead2', S); }
  circle(ctx, 0, 0, r, skin, S);
  // snout + jaw
  const open = Math.max(opts.mouth || 0, opts.talking ? Math.abs(Math.sin(t * 10)) * 0.5 : 0);
  ctx.save(); ctx.translate(r * 0.55, r * 0.35); ctx.rotate(open * 0.45);
  rr(ctx, -r * 0.3, -r * 0.05, r * 1.15, r * 0.4, r * 0.18); fillOut(ctx, shade(skin, -0.08), S);
  ctx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(r * (0.1 + i * 0.18), -r * 0.04); ctx.lineTo(r * (0.18 + i * 0.18), -r * 0.2); ctx.lineTo(r * (0.26 + i * 0.18), -r * 0.04); ctx.fill(); }
  ctx.restore();
  if (open > 0.2) { ctx.fillStyle = '#5a1020'; ctx.beginPath(); ctx.ellipse(r * 0.85, r * 0.32, r * 0.45, r * 0.18 * open + 2, 0.2, 0, 7); ctx.fill(); }
  rr(ctx, r * 0.2, -r * 0.35, r * 1.35, r * 0.62, r * 0.3); fillOut(ctx, skin, S);
  ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(r * 1.3, -r * 0.18, r * 0.07, r * 0.04, 0, 0, 7); ctx.fill();
  // eye
  ctx.fillStyle = '#ffe14a'; ctx.beginPath(); ctx.ellipse(r * 0.25, -r * 0.3, r * 0.2, r * (expr === 'sleepy' ? 0.03 : 0.16), 0, 0, 7); ctx.fill();
  if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = 2; ctx.stroke(); }
  if (expr !== 'sleepy') { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(r * 0.3, -r * 0.3, r * 0.045, r * 0.14, 0, 0, 7); ctx.fill(); }
  ctx.strokeStyle = S.lw ? S.ol : '#222'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const ang = expr === 'angry' || expr === 'determined' ? 0.25 : expr === 'sad' || expr === 'scared' ? -0.25 : 0;
  ctx.beginPath(); ctx.moveTo(r * 0.0, -r * 0.55 - ang * r); ctx.lineTo(r * 0.5, -r * 0.5 + ang * r); ctx.stroke();
}

// Thumbnail helper
export function renderCharacterThumb(canvas, ch, pose = REST, expr = 'happy', style = 'cartoon') {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  const d = dims(ch);
  const tall = d.th + d.sh + d.to + d.nk + d.hr * 2.2 + 10;
  const s = Math.min((H * 0.86) / tall, W / 170) * (ch.species === 'dragon' ? 0.85 : 1);
  ctx.save(); ctx.translate(W / 2 + (ch.species === 'dragon' ? W * 0.08 : 0), H * 0.95); ctx.scale(s, s);
  drawCharacter(ctx, ch, pose, { t: 1, expr, style });
  ctx.restore();
}
