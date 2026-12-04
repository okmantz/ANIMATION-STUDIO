// Interactive joint-drag posing on top of drawCharStage. Shared by the motion editor and character rig tab.
import { solve, BONE_RANGE } from '../rig.js';
import { clamp, DEG } from '../util.js';

export const HANDLES = [
  ['headC', 'Head'], ['chest', 'Torso'], ['hip', 'Hips'],
  ['elR', 'Front elbow'], ['haR', 'Front hand'], ['elL', 'Back elbow'], ['haL', 'Back hand'],
  ['knR', 'Front knee'], ['anR', 'Front foot'], ['knL', 'Back knee'], ['anL', 'Back foot'],
];
const deg = (r) => r / DEG;
const norm = (a) => { while (a > 180) a -= 360; while (a < -180) a += 360; return a; };
const lim = (b, v) => clamp(Math.round(v), BONE_RANGE[b][0], BONE_RANGE[b][1]);

// Convert canvas pixel to character local space
export function toLocal(geo, px, py) { return [(px - geo.ox) / (geo.s * (geo.facing || 1)), (py - geo.gy) / geo.s]; }
export function toScreen(geo, p) { return [geo.ox + p[0] * geo.s * (geo.facing || 1), geo.gy + p[1] * geo.s]; }

export function jointPositions(ch, pose, geo) {
  const { J } = solve(ch, pose);
  return HANDLES.map(([k, label]) => ({ k, label, p: toScreen(geo, J[k]) }));
}

export function pickJoint(ch, pose, geo, px, py, radius = 22) {
  let best = null, bd = radius;
  for (const j of jointPositions(ch, pose, geo)) { const d = Math.hypot(j.p[0] - px, j.p[1] - py); if (d < bd) { bd = d; best = j.k; } }
  return best;
}

// Mutates pose so that the given joint moves toward local point L
export function dragJoint(ch, pose, joint, px, py, geo, start) {
  let [x, y] = toLocal(geo, px, py);
  const { J, P } = solve(ch, pose);
  if (P.rot) { const c = Math.cos(-P.rot * DEG), s = Math.sin(-P.rot * DEG); [x, y] = [x * c - y * s, x * s + y * c]; }
  const un = (k) => { const [a, b] = J[k]; if (!P.rot) return [a, b]; const c = Math.cos(-P.rot * DEG), s = Math.sin(-P.rot * DEG); return [a * c - b * s, a * s + b * c]; };
  const down = (from) => { const f = un(from); return deg(Math.atan2(x - f[0], y - f[1])); };
  const upA = (from) => { const f = un(from); return deg(Math.atan2(x - f[0], -(y - f[1]))); };
  const L = P.lean;
  switch (joint) {
    case 'elR': pose.uaR = lim('uaR', norm(down('shR') - L)); break;
    case 'haR': pose.faR = lim('faR', norm(down('elR') - L - P.uaR)); break;
    case 'elL': pose.uaL = lim('uaL', norm(down('shL') - L)); break;
    case 'haL': pose.faL = lim('faL', norm(down('elL') - L - P.uaL)); break;
    case 'knR': pose.thR = lim('thR', norm(down('hipR'))); break;
    case 'anR': pose.shR = lim('shR', norm(down('knR') - P.thR)); break;
    case 'knL': pose.thL = lim('thL', norm(down('hipL'))); break;
    case 'anL': pose.shL = lim('shL', norm(down('knL') - P.thL)); break;
    case 'chest': pose.lean = lim('lean', norm(upA('hip'))); break;
    case 'headC': { const n = norm(upA('chest') - L); pose.neck = lim('neck', n * 0.6); pose.head = lim('head', n * 0.4); break; }
    case 'hip': { const s0 = start || { x, y, hipX: P.hipX, hipY: P.hipY }; pose.hipX = lim('hipX', s0.hipX + (x - s0.x)); pose.hipY = lim('hipY', s0.hipY + (y - s0.y)); break; }
  }
  return pose;
}

export function drawHandles(ctx, ch, pose, geo, active, dpr = 1) {
  const js = jointPositions(ch, pose, geo);
  const { J } = solve(ch, pose); const sc = (k) => toScreen(geo, J[k]);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.strokeStyle = 'rgba(255,122,89,.75)'; ctx.lineWidth = 2.5 * dpr; ctx.lineCap = 'round';
  for (const chain of [['hip', 'chest', 'neckTop', 'headC'], ['shR', 'elR', 'haR'], ['shL', 'elL', 'haL'], ['hipR', 'knR', 'anR', 'toR'], ['hipL', 'knL', 'anL', 'toL']]) {
    ctx.beginPath(); chain.forEach((k, i) => { const p = sc(k); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke();
  }
  for (const j of js) {
    const far = /L$/.test(j.k);
    ctx.beginPath(); ctx.arc(j.p[0], j.p[1], (j.k === active ? 10 : 7.5) * dpr, 0, 7);
    ctx.fillStyle = j.k === active ? '#ff4f8b' : far ? '#7aa2ff' : '#ff7a59'; ctx.fill();
    ctx.lineWidth = 2.5 * dpr; ctx.strokeStyle = '#fff'; ctx.stroke();
  }
  ctx.restore();
}
