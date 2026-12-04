// Cinematic procedural sets for grounded / dark / dramatic stories.
// Each set is lit like a film location: practical lights, falloff, grime and depth.
import { seeded, rgba, shade, rr } from './util.js';

const GROUND = 0.84;
function cam(ctx, c, W, H, f = 1) {
  const z = 1 + ((c?.zoom || 1) - 1) * f;
  const cx = W / 2 + ((c?.x ?? W / 2) - W / 2) * f, cy = H / 2 + ((c?.y ?? H / 2) - H / 2) * f;
  ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-cx, -cy);
}
const lin = (ctx, x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
const rad = (ctx, x, y, r0, r1, stops) => { const g = ctx.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
// light level 0..1 for flickering practicals (deterministic per time)
export function flicker(t, seed = 1, rate = 1) {
  const R = seeded(Math.floor(t * 14 * rate) + seed * 97);
  const r = R();
  return r < 0.08 ? 0.15 : r < 0.14 ? 0.55 : 0.92 + R() * 0.08;
}
const dark = (time) => time === 'night' || time === 'dusk';

export const SET_LOCATIONS = [
  { id: 'bathroom', name: 'Bathroom', emoji: '🚿', special: 'bathroom', ground: '#2b2e30', gtype: 'tile', cat: 'Interiors', group: 'Interiors', time: 'night', tint: '#b8c4a8',
    kw: ['bathroom', 'restroom', 'washroom', 'bathroom sink', 'sink', 'shower', 'bathtub', 'toilet', 'lavatory', 'mirror', 'medicine cabinet'] },
  { id: 'hallway', name: 'Dark Hallway', emoji: '🚪', special: 'hallway', ground: '#2a1f1a', gtype: 'wood', cat: 'Interiors', group: 'Interiors', time: 'night', tint: '#d8b48a',
    kw: ['hallway', 'hall', 'corridor', 'hallways', 'doorway', 'doors', 'staircase', 'stairs', 'landing', 'mansion', 'manor', 'haunted house', 'old house', 'farmhouse', 'attic', 'basement', 'wall clock'] },
  { id: 'subway', name: 'Subway Platform', emoji: '🚇', special: 'subway', ground: '#3a3a3e', gtype: 'concrete', cat: 'City', group: 'City', time: 'night', tint: '#c9e0c0',
    kw: ['subway', 'subway station', 'subway tracks', 'subway platform', 'metro', 'underground station', 'train station', 'platform', 'station', 'railway', 'tracks', 'train tracks', 'train', 'the rail', 'commuter'] },
  { id: 'traincar', name: 'Train Carriage', emoji: '🚃', special: 'traincar', ground: '#4a4a52', gtype: 'concrete', cat: 'City', group: 'City', time: 'night', tint: '#ffe6b8',
    kw: ['train car', 'subway car', 'carriage', 'on the train', 'aboard the train', 'inside the train', 'on the bus', 'bus', 'tram', 'wagon'] },
  { id: 'void', name: 'The Void', emoji: '🕳️', special: 'void', ground: '#050507', gtype: 'mirror', cat: 'Surreal', group: 'Fantasy', time: 'night', tint: '#8a90b0',
    kw: ['abyss', 'void', 'nothingness', 'black abyss', 'emptiness', 'limbo', 'nowhere', 'nightmare', 'oblivion', 'pitch black', 'pitch-black', 'endless dark', 'darkness'] },
  { id: 'alley', name: 'Night Alley', emoji: '🌃', special: 'alley', ground: '#1e2024', gtype: 'wet', cat: 'City', group: 'City', time: 'night', tint: '#ffb070',
    kw: ['alley', 'alleyway', 'back alley', 'dark street', 'empty street', 'side street', 'parking lot', 'parking garage', 'gas station', 'streetlight', 'street lamp', 'gutter'] },
  { id: 'hospital', name: 'Hospital Room', emoji: '🏥', special: 'hospital', ground: '#8f9a9c', gtype: 'tile', cat: 'Interiors', group: 'Interiors', time: 'day', tint: '#dff2ee',
    kw: ['hospital', 'hospital room', 'ward', 'er', 'emergency room', 'icu', 'hospital bed', 'clinic', 'asylum'] },
];

export function drawSet(ctx, L, W, H, c, t, time, S, scene) {
  const fn = SETS[L.special]; if (!fn) return false;
  fn(ctx, W, H, c, t, time, S, scene || {});
  return true;
}

// ---------- BATHROOM: grimy tiles, mirror over the sink, flickering bulb, a black clock ----------
function bathroom(ctx, W, H, c, t, time, S, scene) {
  const gy = H * GROUND, fl = scene.light === 'blackout' ? 0.05 : scene.light === 'flicker' ? flicker(t, 3) : 1;
  ctx.fillStyle = '#0d0f0e'; ctx.fillRect(0, 0, W, H);
  ctx.save(); cam(ctx, c, W, H, 0.85);
  // wall tiles
  ctx.fillStyle = lin(ctx, 0, 0, 0, gy, [[0, '#3c4440'], [1, '#56605a']]); ctx.fillRect(-W, -H, W * 3, gy + H);
  const R = seeded(21);
  for (let y = gy - 20; y > -H; y -= 52) for (let x = -W; x < W * 2; x += 52) {
    ctx.fillStyle = rgba('#d8e0d4', 0.05 + R() * 0.05); ctx.fillRect(x + 2, y + 2, 48, 48);
    if (R() < 0.06) { ctx.fillStyle = rgba('#2a2418', 0.35); ctx.fillRect(x + 4, y + 4, 44, 44); }
  }
  ctx.strokeStyle = 'rgba(20,24,20,.55)'; ctx.lineWidth = 3;
  for (let y = gy - 20; y > -H; y -= 52) { ctx.beginPath(); ctx.moveTo(-W, y); ctx.lineTo(W * 2, y); ctx.stroke(); }
  for (let x = -W; x < W * 2; x += 52) { ctx.beginPath(); ctx.moveTo(x, -H); ctx.lineTo(x, gy); ctx.stroke(); }
  // mold creeping from the corners
  for (let i = 0; i < 26; i++) { const x = R() < 0.5 ? R() * W * 0.25 : W * 0.75 + R() * W * 0.3, y = R() * gy * 0.5; ctx.fillStyle = rgba('#1a2214', 0.18 + R() * 0.2); ctx.beginPath(); ctx.ellipse(x, y, 20 + R() * 60, 12 + R() * 40, R() * 3, 0, 7); ctx.fill(); }
  // mirror
  const mx = W * 0.5, my = H * 0.17, mw = 340, mh = 300;
  ctx.fillStyle = '#16191a'; rr(ctx, mx - mw / 2 - 16, my - 16, mw + 32, mh + 32, 8); ctx.fill();
  ctx.fillStyle = lin(ctx, mx - mw / 2, my, mx + mw / 2, my + mh, [[0, '#2c3434'], [0.5, '#0c0f10'], [1, '#1d2424']]); ctx.fillRect(mx - mw / 2, my, mw, mh);
  // the reflection that isn't quite right
  ctx.save(); ctx.beginPath(); ctx.rect(mx - mw / 2, my, mw, mh); ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,.85)'; ctx.beginPath(); ctx.ellipse(mx, my + mh * 0.48, 52, 64, 0, 0, 7); ctx.fill(); ctx.fillRect(mx - 90, my + mh * 0.66, 180, mh);
  ctx.globalAlpha = 0.12; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(mx - mw / 2, my); ctx.lineTo(mx - mw / 2 + 120, my); ctx.lineTo(mx - mw / 2 + 20, my + mh); ctx.lineTo(mx - mw / 2, my + mh); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(200,210,205,.25)'; ctx.lineWidth = 2; ctx.strokeRect(mx - mw / 2, my, mw, mh);
  // sink & counter
  const sy = gy - 230;
  ctx.fillStyle = '#b9bfb8'; rr(ctx, mx - 230, sy, 460, 34, 6); ctx.fill();
  ctx.fillStyle = '#8f968f'; rr(ctx, mx - 90, sy + 6, 180, 24, 12); ctx.fill();
  ctx.fillStyle = '#6e746e'; ctx.fillRect(mx - 40, sy + 34, 80, 150);
  ctx.fillStyle = '#9aa29a'; rr(ctx, mx - 8, sy - 34, 16, 36, 4); ctx.fill(); rr(ctx, mx - 8, sy - 34, 44, 10, 4); ctx.fill();
  // black mould-covered clock on the sink
  const cx = mx + 150, cy = sy - 26;
  ctx.fillStyle = '#0b0b0c'; rr(ctx, cx - 52, cy - 22, 104, 46, 8); ctx.fill();
  ctx.fillStyle = rgba('#2c3a22', 0.6); ctx.beginPath(); ctx.ellipse(cx - 34, cy + 14, 20, 9, 0.3, 0, 7); ctx.fill();
  ctx.save(); ctx.shadowColor = '#ff2a2a'; ctx.shadowBlur = 10 * fl; ctx.fillStyle = rgba('#ff3b30', 0.5 + 0.5 * fl);
  ctx.font = '700 26px "Orbitron", "Courier New", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(scene.clock || '03:17', cx, cy + 2); ctx.restore();
  // door on the right
  ctx.fillStyle = '#3a2618'; ctx.fillRect(W * 0.86, gy - 420, 190, 420);
  ctx.fillStyle = '#2a1a10'; ctx.fillRect(W * 0.86 + 18, gy - 400, 154, 170); ctx.fillRect(W * 0.86 + 18, gy - 210, 154, 190);
  ctx.fillStyle = '#b08d4a'; ctx.beginPath(); ctx.arc(W * 0.86 + 30, gy - 210, 9, 0, 7); ctx.fill();
  // ceiling bulb
  const bx = W * 0.5, by = 40;
  ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx, -H); ctx.lineTo(bx, by); ctx.stroke();
  if (scene.light !== 'blackout') { ctx.fillStyle = rgba('#fff2c8', 0.4 + 0.6 * fl); ctx.beginPath(); ctx.arc(bx, by + 14, 14, 0, 7); ctx.fill(); }
  else { ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(bx, by + 14, 14, 0, 7); ctx.fill(); }
  ctx.restore();
  // floor
  ctx.save(); cam(ctx, c, W, H, 1);
  ctx.fillStyle = lin(ctx, 0, gy - 30, 0, H, [[0, '#2f3431'], [1, '#121513']]); ctx.fillRect(-W, gy - 30, W * 3, H * 2);
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2;
  for (let y = gy - 10; y < H + 40; y += 34) { ctx.beginPath(); ctx.moveTo(-W, y); ctx.lineTo(W * 2, y); ctx.stroke(); }
  for (let x = -W; x < W * 2; x += 70) { ctx.beginPath(); ctx.moveTo(x, gy - 30); ctx.lineTo(x + (x - W / 2) * 0.4, H + 40); ctx.stroke(); }
  ctx.restore();
  pool(ctx, W, H, c, bx, by + 14, 1, fl * (scene.light === 'blackout' ? 0 : 1), '#fff0c0', 0.82);
}

// ---------- HALLWAY: one-point-perspective corridor, three doors, clocks on the walls ----------
function hallway(ctx, W, H, c, t, time, S, scene) {
  const gy = H * GROUND, fl = scene.light === 'blackout' ? 0.08 : scene.light === 'flicker' ? flicker(t, 5, 0.7) : 1;
  ctx.fillStyle = '#0a0706'; ctx.fillRect(0, 0, W, H);
  ctx.save(); cam(ctx, c, W, H, 0.8);
  const vx = W * 0.5, vy = H * 0.5; // vanishing point
  const ex0 = vx - W * 0.12, ex1 = vx + W * 0.12, ey0 = vy - H * 0.2, ey1 = gy - H * 0.16;
  // side walls
  const wallL = lin(ctx, -W * 0.3, 0, ex0, 0, [[0, '#4a3628'], [1, '#1a120d']]);
  ctx.fillStyle = wallL; ctx.beginPath(); ctx.moveTo(-W * 0.3, -H * 0.4); ctx.lineTo(ex0, ey0); ctx.lineTo(ex0, ey1); ctx.lineTo(-W * 0.3, gy + H * 0.3); ctx.fill();
  const wallR = lin(ctx, W * 1.3, 0, ex1, 0, [[0, '#4a3628'], [1, '#1a120d']]);
  ctx.fillStyle = wallR; ctx.beginPath(); ctx.moveTo(W * 1.3, -H * 0.4); ctx.lineTo(ex1, ey0); ctx.lineTo(ex1, ey1); ctx.lineTo(W * 1.3, gy + H * 0.3); ctx.fill();
  // ceiling
  ctx.fillStyle = lin(ctx, 0, -H * 0.4, 0, ey0, [[0, '#1d1410'], [1, '#0e0907']]); ctx.beginPath(); ctx.moveTo(-W * 0.3, -H * 0.4); ctx.lineTo(W * 1.3, -H * 0.4); ctx.lineTo(ex1, ey0); ctx.lineTo(ex0, ey0); ctx.fill();
  // wallpaper damask stripes in perspective
  ctx.strokeStyle = 'rgba(255,220,170,.05)'; ctx.lineWidth = 2;
  for (let k = 0; k < 14; k++) { const f = k / 14; const xl = -W * 0.3 + (ex0 + W * 0.3) * f; ctx.beginPath(); ctx.moveTo(xl, -H * 0.4 + (ey0 + H * 0.4) * f); ctx.lineTo(xl, gy + H * 0.3 - (gy + H * 0.3 - ey1) * f); ctx.stroke(); const xr = W * 1.3 - (W * 1.3 - ex1) * f; ctx.beginPath(); ctx.moveTo(xr, -H * 0.4 + (ey0 + H * 0.4) * f); ctx.lineTo(xr, gy + H * 0.3 - (gy + H * 0.3 - ey1) * f); ctx.stroke(); }
  // end wall & the far door
  ctx.fillStyle = '#21160f'; ctx.fillRect(ex0, ey0, ex1 - ex0, ey1 - ey0);
  door(ctx, vx, ey1, 110, 230, scene.doorOpen === 'center' ? 1 : 0, '#3d2617', fl);
  // side doors (slanted in perspective)
  sideDoor(ctx, W * 0.14, gy - 10, -1, scene.doorOpen === 'left' ? 1 : 0, fl);
  sideDoor(ctx, W * 0.86, gy - 10, 1, scene.doorOpen === 'right' ? 1 : 0, fl);
  // clocks: three wrong times
  const melt = scene.melt || 0;
  wallClock(ctx, W * 0.27, H * 0.22, 46, '12:43', t, melt, 0);
  wallClock(ctx, W * 0.06, H * 0.3, 40, '6:59', t, melt, 1.3);
  wallClock(ctx, W * 0.73, H * 0.24, 42, '3:17', t, melt, 2.1);
  // sconces
  for (const [x, y] of [[W * 0.2, H * 0.32], [W * 0.8, H * 0.32]]) { ctx.fillStyle = '#6a5233'; rr(ctx, x - 8, y, 16, 30, 4); ctx.fill(); ctx.fillStyle = rgba('#ffd28a', 0.3 + 0.6 * fl); ctx.beginPath(); ctx.ellipse(x, y - 6, 12, 16, 0, 0, 7); ctx.fill(); }
  ctx.restore();
  // floorboards in perspective
  ctx.save(); cam(ctx, c, W, H, 1);
  ctx.fillStyle = lin(ctx, 0, ey1, 0, H, [[0, '#1a110b'], [1, '#3a2717']]); ctx.beginPath(); ctx.moveTo(ex0 - 40, ey1 + 20); ctx.lineTo(ex1 + 40, ey1 + 20); ctx.lineTo(W * 1.6, H * 1.3); ctx.lineTo(-W * 0.6, H * 1.3); ctx.fill();
  ctx.fillRect(-W, gy - 4, W * 3, H);
  ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 2;
  for (let k = -12; k <= 12; k++) { ctx.beginPath(); ctx.moveTo(vx + k * 14, ey1 + 20); ctx.lineTo(vx + k * 150, H * 1.3); ctx.stroke(); }
  // runner rug
  ctx.fillStyle = 'rgba(90,20,20,.55)'; ctx.beginPath(); ctx.moveTo(vx - 30, ey1 + 22); ctx.lineTo(vx + 30, ey1 + 22); ctx.lineTo(vx + 420, H * 1.3); ctx.lineTo(vx - 420, H * 1.3); ctx.fill();
  ctx.restore();
  pool(ctx, W, H, c, W * 0.2, H * 0.3, 0.8, fl, '#ffcf8a', 0.85);
  pool(ctx, W, H, c, W * 0.8, H * 0.3, 0.8, fl * 0.9, '#ffcf8a', 0);
}
function door(ctx, x, base, w, h, open, col, fl) {
  ctx.fillStyle = '#120b07'; ctx.fillRect(x - w / 2 - 8, base - h - 8, w + 16, h + 8);
  if (open > 0) { ctx.fillStyle = '#000'; ctx.fillRect(x - w / 2, base - h, w, h); ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = rad(ctx, x, base - h / 2, 4, h, [[0, '#401010'], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(x - w / 2, base - h, w, h); ctx.restore(); }
  ctx.save(); ctx.translate(x - w / 2, 0); ctx.scale(1 - open * 0.75, 1);
  ctx.fillStyle = col; ctx.fillRect(0, base - h, w, h);
  ctx.fillStyle = shade(col, -0.25); ctx.fillRect(w * 0.12, base - h * 0.92, w * 0.76, h * 0.36); ctx.fillRect(w * 0.12, base - h * 0.48, w * 0.76, h * 0.4);
  ctx.fillStyle = rgba('#c9a45a', 0.5 + 0.5 * fl); ctx.beginPath(); ctx.arc(w * 0.85, base - h * 0.5, Math.max(4, w * 0.05), 0, 7); ctx.fill();
  ctx.restore();
}
function sideDoor(ctx, x, base, side, open, fl) {
  const w = 230, h = 470, sk = 0.28 * side;
  ctx.save(); ctx.translate(x, base); ctx.transform(0.62, sk, 0, 1, 0, 0);
  ctx.fillStyle = '#0d0805'; ctx.fillRect(-w / 2 - 12, -h - 12, w + 24, h + 12);
  if (open) { ctx.fillStyle = '#000'; ctx.fillRect(-w / 2, -h, w, h); }
  ctx.scale(1 - open * 0.8, 1);
  ctx.fillStyle = '#5a3520'; ctx.fillRect(-w / 2, -h, w, h);
  ctx.fillStyle = '#43271a'; ctx.fillRect(-w / 2 + 24, -h + 30, w - 48, h * 0.38); ctx.fillRect(-w / 2 + 24, -h * 0.5, w - 48, h * 0.42);
  ctx.fillStyle = rgba('#d6b061', 0.55 + 0.45 * fl); ctx.beginPath(); ctx.arc(side > 0 ? -w / 2 + 26 : w / 2 - 26, -h * 0.48, 11, 0, 7); ctx.fill();
  ctx.restore();
}
function wallClock(ctx, x, y, r, label, t, melt, ph) {
  ctx.save(); ctx.translate(x, y);
  const st = melt ? 1 + melt * (0.3 + 0.2 * Math.sin(t * 2 + ph)) : 1;
  ctx.scale(1, st);
  ctx.fillStyle = '#0e0c0b'; ctx.beginPath(); ctx.arc(0, 0, r + 8, 0, 7); ctx.fill();
  if (melt) { ctx.beginPath(); ctx.moveTo(-r, 0); ctx.quadraticCurveTo(-r * 0.6, r * (1 + melt * 2), 0, r * (1.1 + melt * 1.6)); ctx.quadraticCurveTo(r * 0.6, r * (1 + melt * 2), r, 0); ctx.fill(); }
  ctx.fillStyle = '#d9cfb8'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 2; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82); ctx.lineTo(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94); ctx.stroke(); }
  const [hh, mm] = label.split(':').map(Number);
  const ma = ((mm / 60) * Math.PI * 2) - Math.PI / 2, ha = (((hh % 12) + mm / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  ctx.lineCap = 'round'; ctx.strokeStyle = '#111'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ha) * r * 0.5, Math.sin(ha) * r * 0.5); ctx.stroke();
  ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ma + (melt ? Math.sin(t * 3) * 0.4 : 0)) * r * 0.78, Math.sin(ma) * r * 0.78); ctx.stroke();
  ctx.restore();
}

// ---------- SUBWAY: tiled wall, tracks pit, platform edge, tunnel mouth ----------
function subway(ctx, W, H, c, t, time, S, scene) {
  const gy = H * GROUND, fl = scene.light === 'flicker' ? flicker(t, 7, 0.5) : 1;
  const pitTop = gy - H * 0.2, pitBot = gy - H * 0.065;
  ctx.fillStyle = '#0b0c0d'; ctx.fillRect(0, 0, W, H);
  ctx.save(); cam(ctx, c, W, H, 0.7);
  // far wall tiles (white subway tile gone yellow-green)
  ctx.fillStyle = lin(ctx, 0, -H * 0.3, 0, pitTop, [[0, '#2a2d2a'], [0.5, '#7d826f'], [1, '#55594c']]); ctx.fillRect(-W, -H * 0.3, W * 3, pitTop + H * 0.3);
  ctx.strokeStyle = 'rgba(30,32,28,.35)'; ctx.lineWidth = 1.5;
  for (let y = pitTop; y > -H * 0.3; y -= 22) { ctx.beginPath(); ctx.moveTo(-W, y); ctx.lineTo(W * 2, y); ctx.stroke(); }
  for (let y = pitTop, r = 0; y > -H * 0.3; y -= 22, r++) for (let x = -W + (r % 2) * 22; x < W * 2; x += 44) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 22); ctx.stroke(); }
  // colour band + station name
  ctx.fillStyle = '#7a1d1d'; ctx.fillRect(-W, H * 0.3, W * 3, 26);
  ctx.font = '700 34px "Inter", "Helvetica", sans-serif'; const sw = Math.max(W * 0.28, ctx.measureText(scene.stationName || 'HOLLOW STREET').width + 48);
  ctx.fillStyle = '#121212'; rr(ctx, W * 0.5 - sw / 2, H * 0.15, sw, 62, 6); ctx.fill();
  ctx.fillStyle = '#f2efe6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(scene.stationName || 'HOLLOW STREET', W * 0.5, H * 0.15 + 31);
  // grime streaks
  const R = seeded(33); for (let i = 0; i < 30; i++) { const x = R() * W * 1.6 - W * 0.3; ctx.fillStyle = rgba('#1d1a12', 0.1 + R() * 0.15); ctx.fillRect(x, H * 0.33, 4 + R() * 10, R() * (pitTop - H * 0.33)); }
  // tunnel mouth on the left
  const tx = -W * 0.02, tw = W * 0.2;
  ctx.fillStyle = '#020202'; ctx.beginPath(); ctx.moveTo(tx, pitBot); ctx.lineTo(tx, H * 0.2); ctx.quadraticCurveTo(tx + tw / 2, H * 0.05, tx + tw, H * 0.2); ctx.lineTo(tx + tw, pitBot); ctx.fill();
  // signal lights in the tunnel
  ctx.fillStyle = rgba('#ff3b30', 0.4 + 0.4 * Math.sin(t * 2)); ctx.beginPath(); ctx.arc(tx + tw * 0.72, H * 0.42, 5, 0, 7); ctx.fill();
  // pillars
  for (const px of (W < H ? [W * 0.04, W * 0.96] : [W * 0.22, W * 0.78, W * 1.02])) { ctx.fillStyle = lin(ctx, px - 30, 0, px + 30, 0, [[0, '#2a2c2b'], [0.5, '#5b5f58'], [1, '#2a2c2b']]); ctx.fillRect(px - 30, -H * 0.3, 60, pitBot + H * 0.3); ctx.fillStyle = '#1a1b1a'; ctx.fillRect(px - 34, pitTop - 10, 68, 12); }
  // track pit
  ctx.fillStyle = lin(ctx, 0, pitTop, 0, pitBot, [[0, '#0a0a0a'], [1, '#1b1a18']]); ctx.fillRect(-W, pitTop, W * 3, pitBot - pitTop);
  ctx.fillStyle = '#3a3026'; for (let x = -W; x < W * 2; x += 46) ctx.fillRect(x, pitBot - 30, 30, 10);
  ctx.fillStyle = '#8c8a86'; ctx.fillRect(-W, pitBot - 40, W * 3, 5); ctx.fillRect(-W, pitBot - 22, W * 3, 6);
  ctx.restore();
  // platform the cast stands on
  ctx.save(); cam(ctx, c, W, H, 1);
  ctx.fillStyle = lin(ctx, 0, pitBot, 0, H, [[0, '#5d5d5a'], [1, '#2a2a29']]); ctx.fillRect(-W, pitBot, W * 3, H * 2);
  ctx.fillStyle = '#e8c43a'; ctx.fillRect(-W, pitBot + 2, W * 3, 16);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; for (let x = -W; x < W * 2; x += 14) ctx.fillRect(x, pitBot + 2, 6, 16);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; const R2 = seeded(8); for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.ellipse(R2() * W * 2 - W * 0.5, pitBot + 40 + R2() * (H - pitBot), 10 + R2() * 30, 3 + R2() * 6, 0, 0, 7); ctx.fill(); }
  ctx.restore();
  // fluorescent strip lights
  for (const lx of [W * 0.15, W * 0.45, W * 0.75]) pool(ctx, W, H, c, lx, 10, 0.9, fl * (lx === W * 0.45 ? flicker(t, 11, 0.3) : 1), '#e6ffe0', 0.7);
  // approaching train headlights
  if (scene.train) trainLights(ctx, W, H, c, t, scene.train, pitBot);
}
function trainLights(ctx, W, H, c, t, tr, pitBot) {
  const start = tr.start ?? 0, dur = tr.dur ?? 4;
  const p = Math.max(0, Math.min(1, (t - start) / dur)); if (p <= 0) return;
  ctx.save(); cam(ctx, c, W, H, 0.7);
  const x = W * 0.08, y = H * 0.43, s = 0.2 + p * 2.6;
  ctx.globalCompositeOperation = 'lighter';
  for (const [dx, dy] of [[-24, 0], [24, 0], [0, -34]]) { ctx.fillStyle = rad(ctx, x + dx * s, y + dy * s, 1, 60 * s, [[0, 'rgba(255,250,220,.95)'], [0.3, 'rgba(255,240,190,.35)'], [1, 'rgba(255,240,190,0)']]); ctx.fillRect(x - 200 * s, y - 200 * s, 400 * s, 400 * s); }
  ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,248,220,${p * p * 0.45})`; ctx.fillRect(0, 0, W, H); ctx.restore();
}

// ---------- TRAIN CARRIAGE ----------
function traincar(ctx, W, H, c, t, time, S, scene) {
  const gy = H * GROUND;
  ctx.fillStyle = '#121216'; ctx.fillRect(0, 0, W, H);
  ctx.save(); cam(ctx, c, W, H, 0.9);
  ctx.fillStyle = lin(ctx, 0, -H * 0.2, 0, gy, [[0, '#cfd2cc'], [1, '#9a9e98']]); ctx.fillRect(-W, -H * 0.2, W * 3, gy + H * 0.2);
  // windows with tunnel streaks
  for (let x = -W * 0.2; x < W * 1.3; x += 380) {
    ctx.fillStyle = '#050608'; rr(ctx, x, H * 0.14, 300, 230, 20); ctx.fill();
    ctx.save(); rr(ctx, x, H * 0.14, 300, 230, 20); ctx.clip();
    for (let k = 0; k < 4; k++) { const lx = x + 300 - ((t * 900 + k * 260 + x) % 1100); ctx.fillStyle = 'rgba(255,220,150,.5)'; ctx.fillRect(lx, H * 0.14 + 60 + k * 30, 140, 3); }
    ctx.restore();
    ctx.strokeStyle = '#7f847e'; ctx.lineWidth = 8; rr(ctx, x, H * 0.14, 300, 230, 20); ctx.stroke();
  }
  ctx.fillStyle = '#b9b9b0'; ctx.fillRect(-W, H * 0.06, W * 3, 10); // grab rail
  for (let x = -W * 0.1; x < W * 1.2; x += 190) { ctx.strokeStyle = '#d8d8d0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, H * 0.07); ctx.lineTo(x, H * 0.12); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x, H * 0.135, 12, 16, 0, 0, 7); ctx.stroke(); }
  // bench seats
  ctx.fillStyle = '#2f4f7a'; rr(ctx, -W * 0.2, gy - 150, W * 1.4, 70, 14); ctx.fill(); ctx.fillStyle = '#25405f'; rr(ctx, -W * 0.2, gy - 260, W * 1.4, 110, 14); ctx.fill();
  ctx.restore();
  ctx.save(); cam(ctx, c, W, H, 1); ctx.fillStyle = lin(ctx, 0, gy - 40, 0, H, [[0, '#55565a'], [1, '#2b2c30']]); ctx.fillRect(-W, gy - 40, W * 3, H * 2); ctx.restore();
  // carriage sway
  const sway = Math.sin(t * 7) * 0.6;
  ctx.fillStyle = `rgba(255,240,210,${0.05 + 0.03 * sway})`; ctx.fillRect(0, 0, W, H);
}

// ---------- THE VOID: black mirror floor, drifting fog, one far light ----------
function voidSet(ctx, W, H, c, t, time, S, scene) {
  const gy = H * GROUND;
  ctx.fillStyle = '#020203'; ctx.fillRect(0, 0, W, H);
  ctx.save(); cam(ctx, c, W, H, 0.3);
  ctx.fillStyle = rad(ctx, W * 0.5, H * 0.46, 4, W * 0.55, [[0, 'rgba(120,130,170,.22)'], [0.25, 'rgba(60,64,90,.1)'], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(-W, -H, W * 3, H * 3);
  ctx.restore();
  // fog banks
  ctx.save(); cam(ctx, c, W, H, 0.6);
  const R = seeded(77);
  for (let i = 0; i < 14; i++) { const x = ((R() * W * 2 + t * (6 + R() * 14)) % (W * 2)) - W * 0.5, y = gy - 120 + R() * 160; ctx.fillStyle = rad(ctx, x, y, 2, 220 + R() * 200, [[0, 'rgba(110,116,150,.1)'], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(x - 440, y - 440, 880, 880); }
  ctx.restore();
  // mirror floor
  ctx.save(); cam(ctx, c, W, H, 1);
  ctx.fillStyle = lin(ctx, 0, gy, 0, H, [[0, 'rgba(40,44,64,.55)'], [0.1, 'rgba(10,10,16,.9)'], [1, '#000']]); ctx.fillRect(-W, gy, W * 3, H * 2);
  ctx.strokeStyle = 'rgba(140,150,200,.18)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-W, gy); ctx.lineTo(W * 2, gy); ctx.stroke();
  ctx.restore();
}

// ---------- NIGHT ALLEY ----------
function alley(ctx, W, H, c, t, time, S, scene) {
  const gy = H * GROUND, fl = scene.light === 'flicker' ? flicker(t, 13, 0.4) : 1;
  ctx.fillStyle = lin(ctx, 0, 0, 0, H, [[0, '#0a0d18'], [1, '#141822']]); ctx.fillRect(0, 0, W, H);
  ctx.save(); cam(ctx, c, W, H, 0.2);
  ctx.fillStyle = 'rgba(160,170,210,.08)'; ctx.fillRect(W * 0.38, -H, W * 0.24, H * 1.6); // sky slit
  ctx.restore();
  ctx.save(); cam(ctx, c, W, H, 0.75);
  for (const [x0, x1, col] of [[-W * 0.4, W * 0.34, '#2a1a16'], [W * 0.66, W * 1.4, '#251816']]) {
    ctx.fillStyle = col; ctx.fillRect(x0, -H, x1 - x0, gy + H);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2;
    for (let y = gy; y > -H; y -= 26) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
    for (let y = gy, r = 0; y > -H; y -= 26, r++) for (let x = x0 + (r % 2) * 30; x < x1; x += 60) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 26); ctx.stroke(); }
  }
  // fire escape
  ctx.strokeStyle = '#0c0c0e'; ctx.lineWidth = 5; for (const y of [H * 0.18, H * 0.42]) { ctx.strokeRect(W * 0.7, y, W * 0.22, 60); for (let x = W * 0.7; x < W * 0.92; x += 22) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 60); ctx.stroke(); } }
  // dumpster
  ctx.fillStyle = '#1f3a2c'; rr(ctx, W * 0.06, gy - 160, 260, 160, 6); ctx.fill(); ctx.fillStyle = '#16291f'; ctx.fillRect(W * 0.06 - 8, gy - 170, 276, 20);
  // lamp
  ctx.fillStyle = '#111'; ctx.fillRect(W * 0.6, gy - 520, 10, 520); ctx.fillRect(W * 0.53, gy - 520, 80, 8);
  ctx.fillStyle = rgba('#ffcf8a', 0.3 + 0.7 * fl); rr(ctx, W * 0.53, gy - 514, 36, 14, 4); ctx.fill();
  ctx.restore();
  ctx.save(); cam(ctx, c, W, H, 1);
  ctx.fillStyle = lin(ctx, 0, gy - 10, 0, H, [[0, '#1d1f24'], [1, '#0c0d10']]); ctx.fillRect(-W, gy - 10, W * 3, H * 2);
  // puddle reflections
  ctx.fillStyle = rgba('#ffcf8a', 0.12 * fl); ctx.beginPath(); ctx.ellipse(W * 0.56, gy + 60, 160, 14, 0, 0, 7); ctx.fill();
  ctx.restore();
  pool(ctx, W, H, c, W * 0.55, H * GROUND - 500, 1.1, fl, '#ffc070', 0.75);
}

// ---------- HOSPITAL ROOM ----------
function hospital(ctx, W, H, c, t, time, S, scene) {
  const gy = H * GROUND, night = dark(time) || scene.light === 'dark';
  ctx.save(); cam(ctx, c, W, H, 0.85);
  ctx.fillStyle = night ? '#4a5a5c' : '#cfe0dc'; ctx.fillRect(-W, -H, W * 3, gy + H);
  ctx.fillStyle = night ? '#3a4a4c' : '#b2c9c3'; ctx.fillRect(-W, gy - 180, W * 3, 180);
  // curtain rail & curtain
  ctx.fillStyle = '#9aa'; ctx.fillRect(-W, H * 0.08, W * 3, 6);
  ctx.fillStyle = night ? '#4f6a7a' : '#7fb0c8'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(W * 0.02 + i * 34, H * 0.5, 22, H * 0.42, 0, 0, 7); ctx.fill(); }
  // monitor
  ctx.fillStyle = '#1a1d20'; rr(ctx, W * 0.78, gy - 470, 190, 130, 10); ctx.fill();
  ctx.strokeStyle = '#4cff9a'; ctx.lineWidth = 3; ctx.beginPath();
  for (let x = 0; x < 170; x += 4) { const ph = (x + t * 120) % 170; const y = ph > 80 && ph < 92 ? -40 * Math.sin((ph - 80) / 12 * Math.PI) : 0; ctx.lineTo(W * 0.78 + 10 + x, gy - 400 + y); } ctx.stroke();
  // bed
  ctx.fillStyle = '#d8dcdc'; rr(ctx, W * 0.4, gy - 140, 420, 40, 8); ctx.fill(); ctx.fillStyle = '#f4f6f6'; rr(ctx, W * 0.4 + 10, gy - 172, 400, 40, 14); ctx.fill(); ctx.fillStyle = '#9aa'; ctx.fillRect(W * 0.4 + 20, gy - 100, 12, 100); ctx.fillRect(W * 0.4 + 390, gy - 100, 12, 100);
  ctx.restore();
  ctx.save(); cam(ctx, c, W, H, 1); ctx.fillStyle = lin(ctx, 0, gy - 30, 0, H, [[0, night ? '#5c6668' : '#a9b4b4'], [1, night ? '#2a3032' : '#7d8888']]); ctx.fillRect(-W, gy - 30, W * 3, H * 2);
  ctx.strokeStyle = 'rgba(0,0,0,.12)'; for (let y = gy; y < H + 40; y += 40) { ctx.beginPath(); ctx.moveTo(-W, y); ctx.lineTo(W * 2, y); ctx.stroke(); } ctx.restore();
}

// Light pool: dark scene + additive cone from a practical light
function pool(ctx, W, H, c, x, y, size, level, col, darkness) {
  ctx.save(); cam(ctx, c, W, H, 0.9);
  if (darkness) { ctx.fillStyle = `rgba(0,0,0,${darkness * (1 - level * 0.55)})`; ctx.globalCompositeOperation = 'multiply'; }
  ctx.restore();
  ctx.save(); cam(ctx, c, W, H, 0.9); ctx.globalCompositeOperation = 'lighter';
  const r = 520 * size;
  ctx.fillStyle = rad(ctx, x, y, 4, r, [[0, rgba(col, 0.22 * level)], [0.4, rgba(col, 0.08 * level)], [1, rgba(col, 0)]]);
  ctx.fillRect(x - r, y - r, r * 2, r * 2.4);
  // cone
  ctx.fillStyle = lin(ctx, 0, y, 0, y + H * 0.9, [[0, rgba(col, 0.1 * level)], [1, rgba(col, 0)]]);
  ctx.beginPath(); ctx.moveTo(x - 30, y); ctx.lineTo(x + 30, y); ctx.lineTo(x + r * 0.8, y + H * 0.9); ctx.lineTo(x - r * 0.8, y + H * 0.9); ctx.fill();
  ctx.restore();
}

const SETS = { bathroom, hallway, subway, traincar, void: voidSet, alley, hospital };
