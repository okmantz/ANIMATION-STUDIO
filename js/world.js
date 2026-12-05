// Procedural environments, props, visual effects and weather.
import { SCENE_PACK, PROP_PACK } from './packs.js';
import { seeded, mix, shade, rgba, rr, getImage, clamp } from './util.js';
import { SET_LOCATIONS, drawSet } from './sets.js';
import { styleFor, drawFlame, heart, star } from './rig.js';

export const GROUND = 0.84; // ground line as fraction of height

const SKY = {
  day: ['#6fb7ee', '#cfeaf9'], sunset: ['#40306b', '#f08a5d', '#ffd08a'], night: ['#070b24', '#1c2752'], dawn: ['#8fa8e8', '#ffd6c0'],
};
export function tod(c, time) {
  if (time === 'night') return shade(mix(c, '#22305e', 0.55), -0.25);
  if (time === 'sunset') return shade(mix(c, '#ff8a5c', 0.18), -0.08);
  if (time === 'dawn') return mix(c, '#ffd6d0', 0.12);
  return c;
}

export const LOCATIONS = [
  { id: 'forest', name: 'Forest', emoji: '🌲', kw: ['forest', 'woods', 'woodland', 'trees', 'grove'], far: 'hills', farColor: '#6aa07a', mid: 'pines', midColor: '#2f6b46', ground: '#4f8a3f', gtype: 'grass' },
  { id: 'darkforest', name: 'Dark Forest', emoji: '🌑', kw: ['dark forest', 'haunted forest', 'spooky woods', 'enchanted forest', 'jungle'], far: 'pines', farColor: '#28463a', mid: 'pines', midColor: '#173326', ground: '#2c4a2a', gtype: 'grass', time: 'night', weather: 'fog' },
  { id: 'meadow', name: 'Meadow', emoji: '🌼', kw: ['meadow', 'field', 'countryside', 'hill', 'hills', 'valley', 'grassland', 'outside', 'outdoors'], far: 'hills', farColor: '#8cc084', mid: 'trees', midColor: '#4e9a52', ground: '#6db35a', gtype: 'flowers' },
  { id: 'castle', name: 'Castle', emoji: '🏰', kw: ['castle', 'palace', 'kingdom', 'fortress', 'throne', 'courtyard'], far: 'hills', farColor: '#8fb58c', mid: 'castle', midColor: '#9aa3b5', ground: '#8f8a7e', gtype: 'stone' },
  { id: 'village', name: 'Village', emoji: '🏡', kw: ['village', 'town', 'cottage', 'hamlet', 'house', 'home', 'street'], far: 'hills', farColor: '#9cc28f', mid: 'houses', midColor: '#d9a86c', ground: '#b9a27a', gtype: 'path' },
  { id: 'city', name: 'City', emoji: '🏙️', kw: ['city', 'downtown', 'skyscraper', 'metropolis', 'road', 'sidewalk', 'new york', 'urban'], far: 'skyline', farColor: '#8ea4c2', mid: 'buildings', midColor: '#55637e', ground: '#5b5f6a', gtype: 'road' },
  { id: 'beach', name: 'Beach', emoji: '🏖️', kw: ['beach', 'shore', 'coast', 'island', 'sand', 'seaside', 'tropical'], far: 'sea', farColor: '#2f8fd1', mid: 'palms', midColor: '#2f8f4e', ground: '#ecd59a', gtype: 'sand' },
  { id: 'ocean', name: 'Ocean / Ship', emoji: '🚢', kw: ['ocean', 'sea', 'ship', 'boat', 'deck', 'sailing', 'waves'], far: 'sea', farColor: '#1f6fb5', mid: 'none', ground: '#8a5a33', gtype: 'deck' },
  { id: 'mountains', name: 'Mountains', emoji: '🏔️', kw: ['mountain', 'mountains', 'cliff', 'peak', 'summit', 'canyon'], far: 'mountains', farColor: '#7f8fb0', mid: 'pines', midColor: '#3f6b55', ground: '#7d8a6a', gtype: 'rock' },
  { id: 'desert', name: 'Desert', emoji: '🏜️', kw: ['desert', 'dunes', 'sahara', 'oasis', 'pyramid', 'egypt'], far: 'dunes', farColor: '#e3b46d', mid: 'cactus', midColor: '#4f8a4f', ground: '#e8c27f', gtype: 'sand' },
  { id: 'snow', name: 'Snowy Land', emoji: '❄️', kw: ['snow', 'winter', 'arctic', 'frozen', 'ice', 'north pole', 'tundra'], far: 'mountains', farColor: '#b8c8e0', mid: 'pines', midColor: '#3f6b6b', ground: '#eef4fb', gtype: 'snow', weather: 'snow' },
  { id: 'park', name: 'Park', emoji: '🌳', kw: ['park', 'garden', 'playground', 'backyard', 'yard', 'picnic'], far: 'skyline', farColor: '#a9bbd4', mid: 'trees', midColor: '#3f8f4a', ground: '#6ab34f', gtype: 'grass' },
  { id: 'farm', name: 'Farm', emoji: '🚜', kw: ['farm', 'barn', 'ranch', 'orchard', 'stable'], far: 'hills', farColor: '#a7c98a', mid: 'barn', midColor: '#b33a2c', ground: '#8fb35a', gtype: 'grass' },
  { id: 'cave', name: 'Cave', emoji: '🕳️', kw: ['cave', 'cavern', 'dungeon', 'mine shaft', 'lair', 'underground cave'], special: 'cave', ground: '#4a4250', gtype: 'rock' },
  { id: 'space', name: 'Outer Space', emoji: '🪐', kw: ['space', 'planet', 'moon', 'galaxy', 'spaceship', 'mars', 'stars', 'orbit', 'rocket'], special: 'space', ground: '#7d7a8c', gtype: 'moon' },
  { id: 'underwater', name: 'Underwater', emoji: '🐠', kw: ['underwater', 'reef', 'seabed', 'sea floor', 'coral', 'mermaid'], special: 'underwater', ground: '#d8c79a', gtype: 'sand' },
  { id: 'bedroom', name: 'Bedroom', emoji: '🛏️', kw: ['bedroom', 'bed', 'room', 'nursery'], indoor: true, wall: '#c9d8f0', floor: '#b5875a', furniture: 'bedroom' },
  { id: 'livingroom', name: 'Living Room', emoji: '🛋️', kw: ['living room', 'lounge', 'couch', 'sofa', 'apartment', 'inside'], indoor: true, wall: '#f0e2c9', floor: '#9b6e48', furniture: 'living' },
  { id: 'kitchen', name: 'Kitchen', emoji: '🍳', kw: ['kitchen', 'restaurant', 'bakery', 'cafe', 'diner'], indoor: true, wall: '#e9f1ea', floor: '#d7d2c8', furniture: 'kitchen', tiles: true },
  { id: 'classroom', name: 'Classroom', emoji: '🏫', kw: ['classroom', 'school', 'class', 'lesson', 'lecture', 'library'], indoor: true, wall: '#f3e6c4', floor: '#a97b52', furniture: 'classroom' },
  { id: 'office', name: 'Office', emoji: '💼', kw: ['office', 'meeting', 'workplace', 'desk', 'company', 'boardroom', 'startup'], indoor: true, wall: '#dfe6ef', floor: '#7d8796', furniture: 'office' },
  { id: 'lab', name: 'Laboratory', emoji: '🧪', kw: ['lab', 'laboratory', 'hospital', 'clinic'], indoor: true, wall: '#e3f2f5', floor: '#c7d1d6', furniture: 'lab', tiles: true },
  { id: 'throne', name: 'Throne Room', emoji: '👑', kw: ['throne room', 'great hall', 'ballroom'], indoor: true, wall: '#8c6f5a', floor: '#6b4c3a', furniture: 'throne' },
  { id: 'stage', name: 'Stage', emoji: '🎭', kw: ['stage', 'theater', 'theatre', 'concert', 'show', 'circus'], special: 'stage', ground: '#6b4428', gtype: 'deck' },
  { id: 'studio', name: 'Explainer Studio', emoji: '🎓', kw: ['explainer', 'presentation', 'tutorial'], special: 'studio', ground: '#e9ecf3', gtype: 'plain' },
  { id: 'whiteboard', name: 'Whiteboard', emoji: '📝', kw: ['whiteboard', 'diagram'], special: 'whiteboard', ground: '#ffffff', gtype: 'plain' },
];

// Painted landscapes (assets/landscapes). ground = floor colour characters stand on; tint = ambient light on actors;
// amb = animated ambience layered on top of the painting; cat = library category.
const PL = (n, id, name, kw, o) => ({ id, name, painted: `assets/landscapes/${n}_${o.file || id}.jpg`, kw, cat: 'Painted', emoji: o.emoji || '🖼️', ...o });
export const PAINTED = [
  PL('01', 'sunset_city', 'Sunset City', ['sunset city', 'city at sunset', 'skyline', 'evening city', 'river city'], { emoji: '🌇', ground: '#4d2f48', gtype: 'road', time: 'sunset', tint: '#ff8a6a', amb: 'glow', group: 'City' }),
  PL('02', 'cherry_blossom_pagoda', 'Cherry Blossom Pagoda', ['japan', 'pagoda', 'cherry blossom', 'sakura', 'temple', 'shrine', 'kyoto', 'mount fuji'], { emoji: '🌸', ground: '#3d4a3a', gtype: 'stone', tint: '#ffc6dc', amb: 'petals', group: 'Fantasy' }),
  PL('03', 'alpine_mountains', 'Alpine Mountains', ['alps', 'alpine', 'mountain', 'mountains', 'peak', 'summit', 'hiking', 'trail'], { emoji: '🏔️', ground: '#3f5a45', gtype: 'grass', tint: '#cfe4ff', amb: 'clouds', group: 'Nature' }),
  PL('04', 'waterfall_castle', 'Sky Waterfall Castle', ['sky castle', 'castle in the sky', 'waterfall castle', 'kingdom', 'fairy tale castle'], { emoji: '🏰', ground: '#6f8cb4', gtype: 'cloud', tint: '#dfeaff', amb: 'clouds', group: 'Fantasy' }),
  PL('05', 'neon_cyberpunk_city', 'Neon Cyberpunk City', ['cyberpunk', 'neon', 'neon city', 'tokyo', 'night city', 'future street', 'arcade'], { emoji: '🌃', ground: '#2a2866', gtype: 'wet', time: 'night', tint: '#c06bff', amb: 'neonrain', group: 'City' }),
  PL('06', 'crystal_cave', 'Crystal Cave', ['crystal cave', 'crystal', 'crystals', 'cave', 'cavern', 'gem', 'mine', 'underground lake'], { emoji: '💎', ground: '#13284a', gtype: 'rock', time: 'night', tint: '#6fb8ff', amb: 'sparkle', group: 'Fantasy' }),
  PL('07', 'desert_canyon', 'Desert Canyon', ['desert', 'canyon', 'cactus', 'wild west', 'western', 'mesa', 'dunes', 'arizona'], { emoji: '🏜️', ground: '#c08654', gtype: 'sand', tint: '#ffc98a', amb: 'dust', group: 'Nature' }),
  PL('08', 'underwater_ruins', 'Underwater Ruins', ['underwater', 'atlantis', 'ocean floor', 'sunken', 'reef', 'mermaid', 'sea floor', 'deep sea'], { emoji: '🐠', ground: '#174a6a', gtype: 'sand', tint: '#5fd0ff', amb: 'bubbles', group: 'Fantasy' }),
  PL('09', 'spiral_galaxy', 'Spiral Galaxy', ['galaxy', 'deep space', 'nebula', 'cosmos', 'universe', 'stars'], { emoji: '🌌', ground: '#1b2252', gtype: 'glass', time: 'night', tint: '#b59cff', amb: 'twinkle', group: 'Space' }),
  PL('10', 'alien_planet', 'Alien Planet', ['alien planet', 'planet', 'mars', 'another world', 'exoplanet', 'red planet'], { emoji: '🪐', ground: '#5a2a40', gtype: 'rock', time: 'sunset', tint: '#ff8a7a', amb: 'dust', group: 'Space' }),
  PL('11', 'sunlit_forest', 'Sunlit Forest', ['forest', 'woods', 'woodland', 'trees', 'grove', 'stream', 'creek'], { emoji: '🌳', ground: '#3f4f34', gtype: 'grass', tint: '#e6ffb0', amb: 'rays', group: 'Nature' }),
  PL('12', 'snowy_cabin', 'Snowy Cabin', ['snowy cabin', 'cabin', 'winter', 'snow', 'christmas', 'log cabin', 'chalet'], { emoji: '🏡', ground: '#8a8ac0', gtype: 'snow', time: 'night', tint: '#ffd9a8', amb: 'snow', group: 'Nature' }),
  PL('13', 'misty_forest_bridge', 'Misty Forest Bridge', ['misty forest', 'enchanted forest', 'dark forest', 'old bridge', 'fairy forest', 'mysterious woods'], { emoji: '🌲', ground: '#21363a', gtype: 'grass', time: 'night', tint: '#9fe3d0', amb: 'fireflies', group: 'Nature' }),
  PL('14', 'tropical_beach', 'Tropical Beach', ['beach', 'tropical', 'island', 'shore', 'palm', 'sunset beach', 'ocean', 'seaside', 'coast'], { emoji: '🏝️', ground: '#a87a6a', gtype: 'sand', time: 'sunset', tint: '#ffb08a', amb: 'glow', group: 'Nature' }),
  PL('15', 'ancient_colosseum', 'Ancient Colosseum', ['colosseum', 'rome', 'roman', 'arena', 'gladiator', 'ancient'], { emoji: '🏛️', ground: '#6b4734', gtype: 'stone', time: 'sunset', tint: '#ffc48a', amb: 'dust', group: 'City' }),
  PL('16', 'mountain_lake', 'Mountain Lake', ['lake', 'mountain lake', 'valley', 'calm lake', 'reflection', 'camping'], { emoji: '🏞️', ground: '#3f6a4a', gtype: 'grass', tint: '#dff0ff', amb: 'clouds', group: 'Nature' }),
  PL('17', 'futuristic_city', 'Futuristic City', ['futuristic city', 'future', 'sci-fi city', 'metropolis', 'hologram', 'ufo'], { emoji: '🏙️', ground: '#2c2a66', gtype: 'wet', time: 'night', tint: '#8a9cff', amb: 'twinkle', group: 'City' }),
  PL('18', 'jungle_ruins', 'Jungle Ruins', ['jungle', 'ruins', 'temple ruins', 'lost city', 'rainforest', 'adventure', 'expedition'], { emoji: '🗿', ground: '#3d4630', gtype: 'grass', tint: '#d8f0a8', amb: 'rays', group: 'Fantasy' }),
  PL('19', 'aurora_cabin', 'Aurora Night', ['aurora', 'northern lights', 'arctic', 'north pole', 'frozen', 'polar'], { emoji: '🌠', ground: '#4f5c96', gtype: 'snow', time: 'night', tint: '#8affd0', amb: 'snow', group: 'Nature' }),
  PL('20', 'floating_islands', 'Floating Islands', ['floating islands', 'sky islands', 'heaven', 'dream world', 'skyland'], { emoji: '☁️', ground: '#8da3cd', gtype: 'cloud', tint: '#eaf2ff', amb: 'clouds', group: 'Fantasy' }),
  PL('21', 'hilltop_fortress', 'Hilltop Fortress', ['fortress', 'ruined castle', 'stronghold', 'citadel', 'battle', 'siege', 'medieval'], { emoji: '🏯', ground: '#3a3a34', gtype: 'grass', time: 'sunset', tint: '#ffc9a8', amb: 'none', group: 'Fantasy' }),
  PL('22', 'wildflower_meadow', 'Wildflower Meadow', ['meadow', 'field', 'flowers', 'countryside', 'grassland', 'spring', 'picnic', 'outside', 'outdoors'], { emoji: '🌼', ground: '#4f6a28', gtype: 'flowers', tint: '#fff6c8', amb: 'leaves', group: 'Nature' }),
  PL('23', 'moonlit_swamp', 'Moonlit Swamp', ['swamp', 'bayou', 'marsh', 'haunted', 'spooky', 'graveyard', 'halloween', 'witch'], { emoji: '🌕', ground: '#16242c', gtype: 'grass', time: 'night', tint: '#9fb8ff', amb: 'fog', group: 'Fantasy' }),
  PL('24', 'volcanic_landscape', 'Volcano', ['volcano', 'lava', 'eruption', 'magma', 'inferno', 'hell', 'dragon lair'], { emoji: '🌋', ground: '#2a1a22', gtype: 'rock', time: 'night', tint: '#ff7a3a', amb: 'embers', group: 'Nature' }),
  PL('25', 'zen_garden', 'Zen Garden', ['zen', 'torii', 'garden', 'pond', 'tea house', 'koi', 'autumn', 'peaceful'], { emoji: '⛩️', ground: '#5b5552', gtype: 'stone', time: 'sunset', tint: '#ffd0b0', amb: 'leaves', group: 'Fantasy' }),
  PL('26', 'space_station', 'Space Station', ['space station', 'spaceship', 'starship', 'orbit', 'cockpit', 'bridge of the ship', 'earth from space'], { emoji: '🛰️', ground: '#2e3454', gtype: 'metal', time: 'night', tint: '#9fc8ff', amb: 'twinkle', group: 'Space', indoorLook: true }),
  PL('27', 'gothic_cathedral', 'Gothic Cathedral', ['cathedral', 'church', 'chapel', 'great hall', 'abbey', 'wedding'], { emoji: '⛪', ground: '#5a4232', gtype: 'stone', tint: '#ffd9a0', amb: 'rays', group: 'City', indoorLook: true }),
  PL('28', 'grand_canyon', 'Grand Canyon', ['grand canyon', 'cliff', 'gorge', 'overlook', 'ravine'], { emoji: '🏜️', ground: '#8a5650', gtype: 'rock', tint: '#ffd0c0', amb: 'clouds', group: 'Nature' }),
  PL('29', 'jungle_waterfall', 'Jungle Waterfall', ['waterfall', 'jungle waterfall', 'lagoon', 'paradise', 'tropical forest'], { emoji: '💦', ground: '#255f58', gtype: 'grass', tint: '#c8ffe8', amb: 'mist', group: 'Nature' }),
  PL('30', 'cloud_castle', 'Cloud Kingdom', ['cloud kingdom', 'heavenly', 'clouds', 'sky palace', 'angel', 'paradise above'], { emoji: '🏰', ground: '#aab4e6', gtype: 'cloud', tint: '#f4f6ff', amb: 'clouds', group: 'Fantasy' }),
];
// Painted scene pack (assets/scenes): the studio-standard backdrops, cast by the story reader ahead of procedural sets.
export const SCENES = SCENE_PACK.map((s) => ({ id: 'sc-' + s.id, name: s.name, painted: `assets/scenes/${s.id}.jpg`, kw: s.kw, cat: 'Painted', pack: true, emoji: s.emoji, ground: s.ground, gtype: s.gtype, time: s.time === 'day' ? undefined : s.time, tint: s.tint || undefined, amb: 'none', ambience: s.amb, group: s.group, indoorLook: s.group === 'Indoor' || s.group === 'Home' }));
PAINTED.push(...SCENES);
LOCATIONS.push(...SET_LOCATIONS, ...PAINTED);
export const LOC_BY_ID = Object.fromEntries(LOCATIONS.map((l) => [l.id, l]));
export const TIMES = ['day', 'sunset', 'night', 'dawn'];
export const WEATHER = ['none', 'rain', 'storm', 'snow', 'blizzard', 'fog', 'mist', 'wind', 'leaves', 'petals', 'fireflies', 'stars', 'aurora', 'embers', 'bubbles', 'sparkle', 'rays', 'dust', 'neonrain'];

export function camApply(ctx, cam, W, H, f = 1) {
  const z = 1 + (cam.zoom - 1) * f;
  const cx = W / 2 + (cam.x - W / 2) * f, cy = H / 2 + (cam.y - H / 2) * f;
  ctx.translate(W / 2, H / 2); if (cam.roll) ctx.rotate(cam.roll); ctx.scale(z, z); ctx.translate(-cx, -cy);
}

// ---------------- background ----------------
export function drawBackground(ctx, scene, W, H, cam, t, style) {
  const bg = scene.bg || {};
  const L = { ...(LOC_BY_ID[bg.preset] || LOC_BY_ID.meadow), ...(bg.custom || {}) };
  const time = bg.time || L.time || 'day';
  const S = styleFor(style);
  const gy = H * GROUND;
  if (bg.image) {
    const img = getImage(bg.image);
    ctx.save(); camApply(ctx, cam, W, H, 0.6);
    if (img) { const s = Math.max((W * 1.3) / img.width, (H * 1.3) / img.height); ctx.drawImage(img, W / 2 - (img.width * s) / 2, H / 2 - (img.height * s) / 2, img.width * s, img.height * s); }
    else { ctx.fillStyle = '#334'; ctx.fillRect(-W, -H, W * 3, H * 3); }
    ctx.restore();
    return;
  }
  if (L.painted) return drawPainted(ctx, L, W, H, cam, t, style, S);
  if (L.special && drawSet(ctx, L, W, H, cam, t, time, S, scene)) return;
  if (L.special) return drawSpecial(ctx, L, W, H, cam, t, time, S);
  if (L.indoor) return drawInterior(ctx, L, W, H, cam, t, time, S);

  // sky
  const sky = SKY[time] || SKY.day;
  const g = ctx.createLinearGradient(0, 0, 0, gy);
  sky.forEach((c, i) => g.addColorStop(i / (sky.length - 1), c));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save(); camApply(ctx, cam, W, H, 0.05);
  if (time === 'night') { drawStars(ctx, W, H * 0.6, t, 90); drawMoon(ctx, W * 0.78, H * 0.17, 42); }
  else if (time === 'sunset') drawSun(ctx, W * 0.7, gy * 0.72, 70, '#ffd27a', 0.6);
  else if (time === 'dawn') drawSun(ctx, W * 0.25, gy * 0.75, 55, '#fff1c4', 0.5);
  else drawSun(ctx, W * 0.82, H * 0.15, 48, '#fff6c8', 0.45);
  ctx.restore();
  ctx.save(); camApply(ctx, cam, W, H, 0.1); drawClouds(ctx, W, H, t, time); ctx.restore();
  // far
  ctx.save(); camApply(ctx, cam, W, H, 0.25);
  drawLayer(ctx, L.far, tod(L.farColor || '#7a9', time), W, H, gy - H * 0.04, t, 1, time, S);
  ctx.restore();
  // mid
  ctx.save(); camApply(ctx, cam, W, H, 0.55);
  drawLayer(ctx, L.mid, tod(L.midColor || '#486', time), W, H, gy + 4, t, 2, time, S);
  ctx.restore();
  // ground
  ctx.save(); camApply(ctx, cam, W, H, 1);
  drawGround(ctx, L, W, H, gy, time, t);
  ctx.restore();
}

// ---- painted backdrops: per-style processed copy (cached), parallax, depth-of-field on close-ups, floor band, ambience
const _paintCache = new Map();
function paintedFor(src, style, S, blur) {
  const key = src + '|' + style + '|' + blur;
  if (_paintCache.has(key)) return _paintCache.get(key);
  const img = getImage(src); if (!img || !img.width) return null;
  if (typeof document === 'undefined') return img;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  const f = [S.bgFilter || '', S.bgBlur ? `blur(${S.bgBlur}px)` : '', blur ? `blur(${blur}px)` : ''].filter(Boolean).join(' ');
  g.filter = f || 'none'; g.drawImage(img, 0, 0); g.filter = 'none';
  if (S.paint === 'marker') { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, c.width, c.height); }
  if (S.paint === 'watercolor') { g.globalCompositeOperation = 'soft-light'; g.fillStyle = '#f3e3c0'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }
  if (S.shade === 'flat' && !blur) { g.fillStyle = 'rgba(240,240,248,.12)'; g.fillRect(0, 0, c.width, c.height); }
  if (_paintCache.size > 40) _paintCache.delete(_paintCache.keys().next().value);
  _paintCache.set(key, c); return c;
}
function drawPainted(ctx, L, W, H, cam, t, style, S) {
  const zoom = cam?.zoom || 1;
  const blur = zoom > 1.25 && S.dof ? Math.round(Math.min(6, (zoom - 1) * 4 * S.dof)) : 0;
  const img = paintedFor(L.painted, style, S, blur) || (getImage(L.painted) && null);
  ctx.save(); camApply(ctx, cam, W, H, 0.35);
  if (img) {
    const s = Math.max((W * 1.42) / img.width, (H * 1.42) / img.height); // generous bleed so zoom-outs and pans never reveal an edge
    const dw = img.width * s, dh = img.height * s;
    ctx.drawImage(img, W / 2 - dw / 2 + Math.sin(t * 0.05) * W * 0.008, H * 0.46 - dh * 0.5, dw, dh);
  } else { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, shade(L.ground, 0.25)); g.addColorStop(1, L.ground); ctx.fillStyle = g; ctx.fillRect(-W, -H, W * 3, H * 3); }
  ctx.restore();
  // floor band the cast stands on
  ctx.save(); camApply(ctx, cam, W, H, 1);
  const gy = H * GROUND, gc = L.ground || '#445';
  const fg = ctx.createLinearGradient(0, gy - H * 0.07, 0, H * 1.2);
  fg.addColorStop(0, rgba(gc, 0)); fg.addColorStop(0.28, rgba(gc, 0.55)); fg.addColorStop(0.55, rgba(shade(gc, -0.15), 0.88)); fg.addColorStop(1, rgba(shade(gc, -0.35), 0.96));
  ctx.fillStyle = fg; ctx.fillRect(-W * 2, gy - H * 0.07, W * 5, H * 1.4);
  floorTexture(ctx, L.gtype, gc, W, H, gy, t);
  ctx.restore();
  if (L.amb && L.amb !== 'none') { ctx.save(); camApply(ctx, cam, W, H, 0.6); drawWeather(ctx, L.amb, W, H, t, true); ctx.restore(); }
}
function floorTexture(ctx, type, gc, W, H, gy, t) {
  const R = seeded(type || 'x');
  ctx.save(); ctx.globalAlpha = 0.5;
  switch (type) {
    case 'grass': case 'flowers':
      ctx.strokeStyle = rgba(shade(gc, 0.25), 0.7); ctx.lineWidth = 2;
      for (let i = 0; i < 160; i++) { const x = R() * W * 3 - W, y = gy + R() * H * 0.2; const h = 6 + R() * 10; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 2, y - h * 0.6, x + 3 + Math.sin(t * 1.5 + i) * 2, y - h); ctx.stroke(); }
      if (type === 'flowers') for (let i = 0; i < 50; i++) { ctx.fillStyle = ['#ffd54a', '#ff8fb3', '#ffffff', '#b48bff'][i % 4]; ctx.beginPath(); ctx.arc(R() * W * 3 - W, gy + R() * H * 0.18, 3, 0, 7); ctx.fill(); }
      break;
    case 'stone': case 'metal':
      ctx.strokeStyle = rgba('#000000', 0.25); ctx.lineWidth = 1.5;
      for (let i = -12; i < 24; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 70, gy); ctx.lineTo(W / 2 + i * 150, H * 1.2); ctx.stroke(); }
      for (let y = gy + 18, k = 1; y < H * 1.2; y += 14 * k, k *= 1.4) { ctx.beginPath(); ctx.moveTo(-W, y); ctx.lineTo(W * 2, y); ctx.stroke(); }
      break;
    case 'wet': case 'glass': {
      const g = ctx.createLinearGradient(0, gy, 0, H); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(-W, gy, W * 3, H);
      ctx.fillStyle = 'rgba(255,120,255,.25)'; for (let i = 0; i < 14; i++) ctx.fillRect(R() * W * 3 - W, gy + R() * H * 0.15, 40 + R() * 80, 2);
      break;
    }
    case 'sand': case 'snow': case 'rock':
      ctx.fillStyle = rgba(type === 'snow' ? '#ffffff' : shade(gc, 0.3), 0.45);
      for (let i = 0; i < 120; i++) { ctx.beginPath(); ctx.ellipse(R() * W * 3 - W, gy + R() * H * 0.2, 2 + R() * 5, 1 + R() * 2, 0, 0, 7); ctx.fill(); }
      break;
    case 'cloud':
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      for (let i = 0; i < 18; i++) { const x = ((R() * W * 3 + t * 6) % (W * 3)) - W; ctx.beginPath(); ctx.ellipse(x, gy + 10 + R() * H * 0.12, 60 + R() * 90, 18 + R() * 16, 0, 0, 7); ctx.fill(); }
      break;
  }
  ctx.restore();
}

function drawSun(ctx, x, y, r, c, glow) {
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 3.2);
  g.addColorStop(0, rgba(c, glow)); g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
}
function drawMoon(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, r, x, y, r * 3); g.addColorStop(0, 'rgba(220,230,255,.25)'); g.addColorStop(1, 'rgba(220,230,255,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
  ctx.fillStyle = '#f3f1e4'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.08)'; for (const [a, b, c] of [[-10, -8, 9], [12, 10, 6], [4, -18, 4]]) { ctx.beginPath(); ctx.arc(x + a, y + b, c, 0, 7); ctx.fill(); }
}
function drawStars(ctx, W, h, t, n) {
  const R = seeded(42);
  for (let i = 0; i < n; i++) {
    const x = R() * W * 1.4 - W * 0.2, y = R() * h, s = R() * 1.8 + 0.4;
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * (0.5 + R()) + i));
    ctx.fillStyle = '#fff'; ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1;
}
function drawClouds(ctx, W, H, t, time) {
  const R = seeded(7);
  const c = time === 'night' ? 'rgba(160,170,210,.18)' : time === 'sunset' ? 'rgba(255,200,180,.75)' : 'rgba(255,255,255,.88)';
  for (let i = 0; i < 6; i++) {
    const w = 120 + R() * 140; const x = ((R() * W * 1.6 + t * (6 + R() * 8)) % (W * 1.8)) - W * 0.4; const y = 40 + R() * H * 0.28;
    ctx.fillStyle = c; ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, w * 0.16, 0, 0, 7); ctx.ellipse(x - w * 0.2, y - w * 0.08, w * 0.22, w * 0.16, 0, 0, 7); ctx.ellipse(x + w * 0.12, y - w * 0.12, w * 0.26, w * 0.2, 0, 0, 7);
    ctx.fill();
  }
}

function hillPath(ctx, W, base, amp, seed, freq = 1) {
  const R = seeded(seed); const ph = [R() * 6, R() * 6, R() * 6];
  ctx.beginPath(); ctx.moveTo(-W, base + 400);
  for (let x = -W; x <= W * 2; x += 20) {
    const y = base - amp * (0.55 * Math.sin(x * 0.004 * freq + ph[0]) + 0.3 * Math.sin(x * 0.011 * freq + ph[1]) + 0.15 * Math.sin(x * 0.023 * freq + ph[2]));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W * 2, base + 400); ctx.closePath();
}

function drawLayer(ctx, type, color, W, H, base, t, depth, time, S) {
  const R = seeded(type + depth);
  switch (type) {
    case 'hills':
      hillPath(ctx, W, base - 40, 60, depth * 3); ctx.fillStyle = shade(color, 0.12); ctx.fill();
      hillPath(ctx, W, base, 45, depth * 5 + 1, 1.3); ctx.fillStyle = color; ctx.fill(); break;
    case 'mountains': {
      ctx.fillStyle = shade(color, 0.1);
      for (let k = 0; k < 2; k++) {
        ctx.beginPath(); ctx.moveTo(-W, base + 300); let x = -W;
        const peaks = [];
        while (x < W * 2) { const w = 160 + R() * 220, h = 180 + R() * 220 - k * 60; peaks.push([x + w / 2, base - h, w]); ctx.lineTo(x + w / 2, base - h); x += w; ctx.lineTo(x, base - 20 - R() * 40); }
        ctx.lineTo(W * 2, base + 300); ctx.closePath(); ctx.fillStyle = k ? color : shade(color, 0.18); ctx.fill();
        ctx.fillStyle = time === 'night' ? '#c7cfe6' : '#ffffff';
        for (const [px, py, w] of peaks) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - w * 0.14, py + 50); ctx.lineTo(px - w * 0.04, py + 38); ctx.lineTo(px + 4, py + 54); ctx.lineTo(px + w * 0.14, py + 48); ctx.closePath(); ctx.fill(); }
      }
      break; }
    case 'pines':
      hillPath(ctx, W, base + 10, 20, depth); ctx.fillStyle = shade(color, -0.15); ctx.fill();
      for (let x = -W * 0.6; x < W * 1.6; x += 38 + R() * 40) { const h = (depth === 1 ? 120 : 190) + R() * 110; pine(ctx, x, base + 14, h, R() > 0.5 ? color : shade(color, 0.08), depth === 2 ? S : null); }
      break;
    case 'trees':
      for (let x = -W * 0.6; x < W * 1.6; x += 120 + R() * 160) roundTree(ctx, x, base + 8, 0.9 + R() * 0.7, color, S);
      break;
    case 'skyline':
      for (let x = -W * 0.6; x < W * 1.6;) {
        const w = 50 + R() * 80, h = 120 + R() * 260; ctx.fillStyle = R() > 0.5 ? color : shade(color, -0.1); ctx.fillRect(x, base - h, w, h + 200);
        if (time === 'night' || time === 'sunset') { ctx.fillStyle = 'rgba(255,220,130,.75)'; for (let wy = base - h + 12; wy < base - 10; wy += 18) for (let wx = x + 8; wx < x + w - 8; wx += 14) if (R() > 0.55) ctx.fillRect(wx, wy, 6, 9); }
        x += w + 4;
      }
      break;
    case 'buildings':
      for (let x = -W * 0.6; x < W * 1.6;) {
        const w = 110 + R() * 90, h = 160 + R() * 170; const c = [color, shade(color, 0.15), mix(color, '#b46a5a', 0.4), mix(color, '#d9c2a0', 0.4)][Math.floor(R() * 4)];
        rr(ctx, x, base - h, w, h + 50, 4); ctx.fillStyle = c; ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.6; ctx.stroke(); }
        const lit = time === 'night';
        for (let wy = base - h + 18; wy < base - 50; wy += 34) for (let wx = x + 14; wx < x + w - 24; wx += 28) { ctx.fillStyle = lit ? (R() > 0.4 ? '#ffd98a' : '#2a3350') : rgba('#d8ecff', 0.85); ctx.fillRect(wx, wy, 16, 20); }
        ctx.fillStyle = shade(c, -0.3); ctx.fillRect(x + w / 2 - 14, base - 46, 28, 46);
        x += w + 18;
      }
      break;
    case 'houses':
      for (let x = -W * 0.5; x < W * 1.6; x += 200 + R() * 120) house(ctx, x, base, 0.9 + R() * 0.5, [color, '#e9d8b4', '#c7dbe9', '#f0c3b0'][Math.floor(R() * 4)], time, S);
      break;
    case 'barn':
      for (let x = -W * 0.5; x < W * 1.6; x += 260 + R() * 200) roundTree(ctx, x, base, 1 + R() * 0.4, '#4e9a52', S);
      barn(ctx, W * 0.62, base, 1.25, color, S);
      break;
    case 'castle': castle(ctx, W * 0.6, base, 1, color, time, S, t); break;
    case 'sea': {
      const sy = base - 60;
      const g = ctx.createLinearGradient(0, sy, 0, base + 100); g.addColorStop(0, shade(color, 0.15)); g.addColorStop(1, shade(color, -0.2));
      ctx.fillStyle = g; ctx.fillRect(-W, sy, W * 3, 400);
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2;
      for (let i = 0; i < 18; i++) { const y = sy + 10 + (i % 6) * 14; const x = ((i * 173 + t * 20 * (1 + (i % 3))) % (W * 2)) - W * 0.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 15, y - 5, x + 30, y); ctx.stroke(); }
      break; }
    case 'dunes':
      hillPath(ctx, W, base - 30, 50, 9, 0.8); ctx.fillStyle = shade(color, 0.1); ctx.fill();
      hillPath(ctx, W, base, 30, 11, 1.1); ctx.fillStyle = color; ctx.fill();
      ctx.fillStyle = shade(color, -0.15); ctx.beginPath(); ctx.moveTo(W * 0.7, base - 10); ctx.lineTo(W * 0.8, base - 150); ctx.lineTo(W * 0.9, base - 10); ctx.fill();
      ctx.fillStyle = shade(color, 0.08); ctx.beginPath(); ctx.moveTo(W * 0.8, base - 150); ctx.lineTo(W * 0.9, base - 10); ctx.lineTo(W * 0.83, base - 10); ctx.fill();
      break;
    case 'cactus':
      for (let x = -W * 0.4; x < W * 1.6; x += 260 + R() * 260) cactus(ctx, x, base, 0.7 + R() * 0.5, color, S);
      break;
    case 'palms':
      for (const x of [W * 0.08, W * 0.9, W * 1.3, -W * 0.3]) palm(ctx, x, base + 4, 1.1, color, S, t);
      break;
  }
}

function drawGround(ctx, L, W, H, gy, time, t) {
  const c = tod(L.ground || '#5a8', time);
  const g = ctx.createLinearGradient(0, gy - 20, 0, H);
  g.addColorStop(0, shade(c, 0.06)); g.addColorStop(1, shade(c, -0.18));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-W, gy - 6);
  for (let x = -W; x <= W * 2; x += 40) ctx.lineTo(x, gy - 6 + Math.sin(x * 0.02) * 3);
  ctx.lineTo(W * 2, H * 2); ctx.lineTo(-W, H * 2); ctx.closePath(); ctx.fill();
  const R = seeded(L.id + 'g');
  switch (L.gtype) {
    case 'grass': case 'flowers':
      ctx.strokeStyle = shade(c, -0.2); ctx.lineWidth = 2;
      for (let i = 0; i < 90; i++) { const x = R() * W * 2.4 - W * 0.7, y = gy + R() * (H - gy); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y - 9); ctx.moveTo(x, y); ctx.lineTo(x + 4, y - 8); ctx.stroke(); }
      if (L.gtype === 'flowers') for (let i = 0; i < 50; i++) { const x = R() * W * 2.4 - W * 0.7, y = gy + 8 + R() * (H - gy); ctx.fillStyle = ['#fff', '#ffd54a', '#ff7bb0', '#b48bff'][i % 4]; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill(); }
      break;
    case 'path':
      ctx.fillStyle = shade(c, 0.12); ctx.beginPath(); ctx.ellipse(W / 2, gy + (H - gy) * 0.45, W * 0.9, (H - gy) * 0.25, 0, 0, 7); ctx.fill();
      ctx.fillStyle = shade(c, -0.1); for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.ellipse(R() * W * 2 - W * 0.5, gy + R() * (H - gy), 6 + R() * 6, 3, 0, 0, 7); ctx.fill(); }
      break;
    case 'road':
      ctx.fillStyle = shade(c, 0.25); ctx.fillRect(-W, gy - 6, W * 3, 16);
      ctx.fillStyle = '#f5d76e'; for (let x = -W; x < W * 2; x += 90) ctx.fillRect(x, gy + (H - gy) * 0.55, 50, 6);
      break;
    case 'stone':
      ctx.strokeStyle = shade(c, -0.18); ctx.lineWidth = 2;
      for (let y = gy + 14; y < H + 20; y += 26) for (let x = -W + ((y / 26) % 2) * 30; x < W * 2; x += 60) { ctx.strokeRect(x, y, 60, 26); }
      break;
    case 'sand': case 'snow': case 'moon':
      ctx.fillStyle = L.gtype === 'snow' ? 'rgba(180,200,230,.35)' : shade(c, -0.1);
      for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.ellipse(R() * W * 2.4 - W * 0.7, gy + R() * (H - gy), 10 + R() * 14, 2.5, 0, 0, 7); ctx.fill(); }
      break;
    case 'rock':
      for (let i = 0; i < 14; i++) { ctx.fillStyle = shade(c, -0.1 - R() * 0.15); ctx.beginPath(); ctx.ellipse(R() * W * 2.4 - W * 0.7, gy + 10 + R() * (H - gy), 14 + R() * 20, 6 + R() * 6, 0, 0, 7); ctx.fill(); }
      break;
    case 'deck':
      ctx.strokeStyle = shade(c, -0.25); ctx.lineWidth = 2;
      for (let y = gy + 4; y < H + 40; y += 22) { ctx.beginPath(); ctx.moveTo(-W, y); ctx.lineTo(W * 2, y); ctx.stroke(); }
      break;
  }
}

function pine(ctx, x, base, h, c, S) {
  ctx.fillStyle = shade(c, -0.35); ctx.fillRect(x - h * 0.03, base - h * 0.2, h * 0.06, h * 0.22);
  for (let i = 0; i < 3; i++) {
    const w = h * (0.32 - i * 0.07), y = base - h * (0.15 + i * 0.27);
    ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x, y - h * 0.4); ctx.lineTo(x + w, y); ctx.closePath();
    ctx.fillStyle = shade(c, i * 0.05); ctx.fill(); if (S && S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.6; ctx.stroke(); }
  }
}
function roundTree(ctx, x, base, s, c, S) {
  ctx.fillStyle = '#6b4a2f'; rr(ctx, x - 9 * s, base - 90 * s, 18 * s, 92 * s, 5); ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.6; ctx.stroke(); }
  for (const [dx, dy, r, k] of [[-30, -110, 42, -0.05], [30, -115, 44, 0], [0, -150, 52, 0.08]]) { ctx.beginPath(); ctx.arc(x + dx * s, base + dy * s, r * s, 0, 7); ctx.fillStyle = shade(c, k); ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.6; ctx.stroke(); } }
}
function house(ctx, x, base, s, c, time, S) {
  const w = 130 * s, h = 95 * s;
  ctx.fillStyle = c; ctx.fillRect(x, base - h, w, h + 10); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.6; ctx.strokeRect(x, base - h, w, h + 10); }
  ctx.beginPath(); ctx.moveTo(x - 12 * s, base - h); ctx.lineTo(x + w / 2, base - h - 70 * s); ctx.lineTo(x + w + 12 * s, base - h); ctx.closePath(); ctx.fillStyle = '#a5483a'; ctx.fill(); if (S.lw) ctx.stroke();
  ctx.fillStyle = time === 'night' ? '#ffd98a' : '#cfe8ff'; ctx.fillRect(x + 16 * s, base - h + 22 * s, 30 * s, 26 * s); ctx.fillRect(x + w - 46 * s, base - h + 22 * s, 30 * s, 26 * s);
  ctx.fillStyle = '#6b4a2f'; ctx.fillRect(x + w / 2 - 13 * s, base - 50 * s, 26 * s, 50 * s);
}
function barn(ctx, x, base, s, c, S) {
  const w = 220 * s, h = 150 * s;
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, base - h); ctx.lineTo(x + w * 0.2, base - h - 60 * s); ctx.lineTo(x + w * 0.8, base - h - 60 * s); ctx.lineTo(x + w, base - h); ctx.lineTo(x + w, base); ctx.closePath(); ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.6; ctx.stroke(); }
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.strokeRect(x + w * 0.32, base - 100 * s, w * 0.36, 100 * s);
  ctx.beginPath(); ctx.moveTo(x + w * 0.32, base - 100 * s); ctx.lineTo(x + w * 0.68, base); ctx.moveTo(x + w * 0.68, base - 100 * s); ctx.lineTo(x + w * 0.32, base); ctx.stroke();
}
function castle(ctx, x, base, s, c, time, S, t) {
  const stroke = () => { if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.6; ctx.stroke(); } };
  const tower = (tx, w, h) => {
    ctx.beginPath(); ctx.rect(tx - w / 2, base - h, w, h + 30); ctx.fillStyle = shade(c, 0.05); ctx.fill(); stroke();
    ctx.beginPath(); ctx.moveTo(tx - w / 2 - 8, base - h); ctx.lineTo(tx, base - h - w * 1.1); ctx.lineTo(tx + w / 2 + 8, base - h); ctx.closePath(); ctx.fillStyle = '#4d5fb3'; ctx.fill(); stroke();
    ctx.strokeStyle = '#555'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tx, base - h - w * 1.1); ctx.lineTo(tx, base - h - w * 1.1 - 30); ctx.stroke();
    ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.moveTo(tx, base - h - w * 1.1 - 30); ctx.lineTo(tx + 24 + Math.sin(t * 4) * 3, base - h - w * 1.1 - 23); ctx.lineTo(tx, base - h - w * 1.1 - 16); ctx.fill();
    ctx.fillStyle = time === 'night' ? '#ffd98a' : '#2b2f3c'; rr(ctx, tx - 7, base - h + 30, 14, 26, 7); ctx.fill();
  };
  const w = 380 * s;
  ctx.beginPath(); ctx.rect(x - w / 2, base - 200 * s, w, 230 * s); ctx.fillStyle = c; ctx.fill(); stroke();
  ctx.fillStyle = c; for (let i = 0; i < 9; i++) { ctx.fillRect(x - w / 2 + i * (w / 8.5), base - 222 * s, 24 * s, 24 * s); }
  ctx.fillStyle = '#3b2a1e'; ctx.beginPath(); ctx.moveTo(x - 45 * s, base + 10); ctx.lineTo(x - 45 * s, base - 70 * s); ctx.arc(x, base - 70 * s, 45 * s, Math.PI, 0); ctx.lineTo(x + 45 * s, base + 10); ctx.fill();
  tower(x - w / 2, 80 * s, 300 * s); tower(x + w / 2, 80 * s, 300 * s); tower(x, 70 * s, 380 * s);
}
function cactus(ctx, x, base, s, c, S) {
  ctx.fillStyle = c; const st = () => { ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.6; ctx.stroke(); } };
  rr(ctx, x - 14 * s, base - 130 * s, 28 * s, 135 * s, 14 * s); st();
  rr(ctx, x - 46 * s, base - 95 * s, 20 * s, 50 * s, 10 * s); st(); rr(ctx, x - 46 * s, base - 55 * s, 40 * s, 16 * s, 8 * s); st();
  rr(ctx, x + 26 * s, base - 110 * s, 20 * s, 50 * s, 10 * s); st(); rr(ctx, x + 6 * s, base - 70 * s, 40 * s, 16 * s, 8 * s); st();
}
function palm(ctx, x, base, s, c, S, t) {
  ctx.strokeStyle = '#8a6a43'; ctx.lineWidth = 16 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, base); ctx.quadraticCurveTo(x + 30 * s, base - 150 * s, x + 10 * s, base - 280 * s); ctx.stroke();
  const top = [x + 10 * s, base - 280 * s]; const sw = Math.sin(t * 1.5) * 0.05;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI + (i / 5) * Math.PI + sw;
    ctx.beginPath(); ctx.moveTo(top[0], top[1]);
    ctx.quadraticCurveTo(top[0] + Math.cos(a) * 80 * s, top[1] + Math.sin(a) * 50 * s - 30 * s, top[0] + Math.cos(a) * 140 * s, top[1] + Math.sin(a) * 50 * s + 40 * s);
    ctx.quadraticCurveTo(top[0] + Math.cos(a) * 70 * s, top[1] + Math.sin(a) * 40 * s, top[0], top[1]);
    ctx.fillStyle = shade(c, (i % 2) * 0.08); ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.5; ctx.stroke(); }
  }
}

// ---------------- interiors ----------------
function drawInterior(ctx, L, W, H, cam, t, time, S) {
  const gy = H * GROUND;
  const fy = gy - 40;
  ctx.save(); camApply(ctx, cam, W, H, 0.85);
  const wall = time === 'night' ? shade(L.wall, -0.35) : L.wall;
  ctx.fillStyle = wall; ctx.fillRect(-W, -H, W * 3, fy + H);
  // wallpaper stripes
  ctx.fillStyle = rgba('#ffffff', 0.12); for (let x = -W; x < W * 2; x += 60) ctx.fillRect(x, -H, 24, fy + H);
  ctx.fillStyle = shade(wall, -0.12); ctx.fillRect(-W, fy - 70, W * 3, 70);
  ctx.fillStyle = shade(wall, -0.2); ctx.fillRect(-W, fy - 74, W * 3, 6);
  // window
  if (L.furniture !== 'throne') {
    const wx = W * 0.18, wy = H * 0.18, ww = 220, wh = 190;
    const sky = SKY[time] || SKY.day; const g = ctx.createLinearGradient(0, wy, 0, wy + wh); sky.forEach((c, i) => g.addColorStop(i / (sky.length - 1), c));
    ctx.fillStyle = g; ctx.fillRect(wx, wy, ww, wh);
    if (time === 'night') { ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip(); drawStars(ctx, W, H * 0.5, t, 60); drawMoon(ctx, wx + ww * 0.7, wy + 50, 20); ctx.restore(); }
    else { ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip(); ctx.fillStyle = '#7fb069'; ctx.beginPath(); ctx.ellipse(wx + ww / 2, wy + wh + 30, ww * 0.8, 70, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.ellipse(wx + 60 + (t * 8) % ww, wy + 50, 40, 12, 0, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12; ctx.strokeRect(wx, wy, ww, wh); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2); ctx.stroke();
    ctx.fillStyle = '#d65f5f'; ctx.fillRect(wx - 40, wy - 20, 40, wh + 50); ctx.fillRect(wx + ww, wy - 20, 40, wh + 50);
  }
  furniture(ctx, L.furniture, W, H, fy, time, S, t);
  ctx.restore();
  ctx.save(); camApply(ctx, cam, W, H, 1);
  const f = time === 'night' ? shade(L.floor, -0.35) : L.floor;
  const g = ctx.createLinearGradient(0, fy, 0, H); g.addColorStop(0, shade(f, 0.05)); g.addColorStop(1, shade(f, -0.2));
  ctx.fillStyle = g; ctx.fillRect(-W, fy, W * 3, H * 2);
  ctx.strokeStyle = shade(f, -0.22); ctx.lineWidth = 2;
  if (L.tiles) { for (let y = fy; y < H + 40; y += 40) { ctx.beginPath(); ctx.moveTo(-W, y); ctx.lineTo(W * 2, y); ctx.stroke(); } for (let x = -W; x < W * 2; x += 60) { ctx.beginPath(); ctx.moveTo(x, fy); ctx.lineTo(x + (x - W / 2) * 0.3, H + 40); ctx.stroke(); } }
  else for (let y = fy + 18; y < H + 40; y += 24) { ctx.beginPath(); ctx.moveTo(-W, y); ctx.lineTo(W * 2, y); ctx.stroke(); }
  if (time === 'night') { const lg = ctx.createRadialGradient(W * 0.8, fy - 80, 10, W * 0.8, fy - 80, 420); lg.addColorStop(0, 'rgba(255,210,130,.35)'); lg.addColorStop(1, 'rgba(255,210,130,0)'); ctx.fillStyle = lg; ctx.fillRect(-W, -H, W * 3, H * 3); }
  ctx.restore();
}

function furniture(ctx, kind, W, H, fy, time, S, t) {
  const st = () => { if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.7; ctx.stroke(); } };
  const box = (x, y, w, h, c, r = 6) => { rr(ctx, x, y, w, h, r); ctx.fillStyle = c; ctx.fill(); st(); };
  switch (kind) {
    case 'bedroom':
      box(W * 0.55, fy - 110, 330, 60, '#7a5230'); box(W * 0.55 - 10, fy - 190, 26, 190, '#6b4426'); box(W * 0.55 + 320, fy - 140, 22, 140, '#6b4426');
      box(W * 0.55 + 10, fy - 130, 300, 34, '#f4f4f8', 14); box(W * 0.55 + 16, fy - 150, 80, 30, '#ffffff', 12); box(W * 0.55 + 100, fy - 132, 210, 40, '#6d8ee6', 12);
      box(W * 0.45, fy - 90, 70, 90, '#a97b52'); box(W * 0.45 + 22, fy - 150, 26, 60, '#ffd98a', 10);
      if (time === 'night') { const g = ctx.createRadialGradient(W * 0.45 + 35, fy - 130, 5, W * 0.45 + 35, fy - 130, 160); g.addColorStop(0, 'rgba(255,220,140,.5)'); g.addColorStop(1, 'rgba(255,220,140,0)'); ctx.fillStyle = g; ctx.fillRect(W * 0.2, fy - 300, 400, 400); }
      box(W * 0.07, fy - 320, 70, 90, '#ffffff', 4); box(W * 0.07 + 6, fy - 314, 58, 78, '#ffb3c7', 2);
      break;
    case 'living':
      box(W * 0.5, fy - 120, 340, 90, '#5b6fd6', 22); box(W * 0.5 - 10, fy - 70, 360, 70, '#4b5fc6', 18); box(W * 0.5 + 20, fy - 150, 300, 60, '#6d80e6', 20);
      box(W * 0.85, fy - 200, 120, 80, '#1f2230', 6); box(W * 0.85 + 8, fy - 192, 104, 64, time === 'night' ? '#4fa3ff' : '#2a3350', 4); box(W * 0.85 + 50, fy - 120, 20, 120, '#7a5230', 2);
      roundTree(ctx, W * 0.42, fy, 0.45, '#3f8f4a', S); box(W * 0.42 - 26, fy - 50, 52, 50, '#c77b4f', 8);
      break;
    case 'kitchen':
      box(W * 0.45, fy - 120, W * 0.5, 120, '#ffffff', 4); box(W * 0.45, fy - 130, W * 0.5, 16, '#7d8796', 3);
      for (let i = 0; i < 4; i++) box(W * 0.47 + i * (W * 0.12), fy - 100, W * 0.1, 80, '#e6ecf3', 4);
      box(W * 0.45, fy - 360, W * 0.5, 120, '#ffffff', 4);
      box(W * 0.62, fy - 160, 70, 30, '#2a2a33', 4); drawFlame(ctx, W * 0.62 + 35, fy - 160, 10, t);
      break;
    case 'classroom':
      box(W * 0.4, H * 0.12, W * 0.42, 220, '#2f5d4a', 6); box(W * 0.4 - 10, H * 0.12 - 10, W * 0.42 + 20, 240, 'rgba(0,0,0,0)', 8);
      ctx.strokeStyle = '#e9f5ec'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W * 0.44, H * 0.2); ctx.lineTo(W * 0.56, H * 0.2); ctx.moveTo(W * 0.44, H * 0.26); ctx.lineTo(W * 0.62, H * 0.26); ctx.stroke();
      ctx.font = '600 34px system-ui'; ctx.fillStyle = '#e9f5ec'; ctx.fillText('A + B = C', W * 0.6, H * 0.33);
      box(W * 0.1, fy - 80, 120, 80, '#a97b52'); box(W * 0.85, fy - 80, 120, 80, '#a97b52');
      break;
    case 'office':
      box(W * 0.5, fy - 100, 280, 18, '#e8e2d6'); box(W * 0.5 + 10, fy - 82, 16, 82, '#7d8796'); box(W * 0.5 + 254, fy - 82, 16, 82, '#7d8796');
      box(W * 0.5 + 90, fy - 190, 120, 80, '#1f2230', 6); box(W * 0.5 + 98, fy - 182, 104, 62, '#4fa3ff', 3); box(W * 0.5 + 140, fy - 110, 20, 12, '#1f2230', 2);
      box(W * 0.85, fy - 260, 120, 160, '#ffffff', 4); ctx.fillStyle = '#4f7cff'; for (let i = 0; i < 4; i++) ctx.fillRect(W * 0.85 + 18 + i * 24, fy - 130 - i * 25, 16, 20 + i * 25);
      roundTree(ctx, W * 0.42, fy, 0.4, '#3f8f4a', S); box(W * 0.42 - 22, fy - 44, 44, 44, '#f4f4f4', 8);
      break;
    case 'lab':
      box(W * 0.45, fy - 110, W * 0.45, 110, '#d9e4ea', 4); box(W * 0.45, fy - 120, W * 0.45, 14, '#7d8796', 3);
      for (let i = 0; i < 5; i++) { const x = W * 0.48 + i * 70; ctx.fillStyle = ['#4fd1c5', '#f687b3', '#9f7aea', '#68d391', '#f6ad55'][i]; ctx.beginPath(); ctx.moveTo(x, fy - 160); ctx.lineTo(x + 30, fy - 160); ctx.lineTo(x + 40, fy - 120); ctx.lineTo(x - 10, fy - 120); ctx.fill(); st(); box(x + 6, fy - 190, 18, 32, 'rgba(255,255,255,.7)', 3); }
      break;
    case 'throne':
      for (const x of [W * 0.15, W * 0.85]) { box(x - 30, -H, 60, H + fy, shade('#8c6f5a', 0.15), 4); }
      box(W * 0.5 - 220, fy - 330, 440, 330, '#b91c1c', 2); box(W * 0.5 - 60, fy - 230, 120, 230, '#d4af37', 20); box(W * 0.5 - 44, fy - 200, 88, 120, '#7f1d1d', 14);
      for (const x of [W * 0.3, W * 0.7]) { box(x - 4, fy - 200, 8, 60, '#6b4426', 2); drawFlame(ctx, x, fy - 200, 14, t); }
      break;
  }
}

// ---------------- special environments ----------------
function drawSpecial(ctx, L, W, H, cam, t, time, S) {
  const gy = H * GROUND;
  switch (L.special) {
    case 'space': {
      ctx.fillStyle = '#05061a'; ctx.fillRect(0, 0, W, H);
      const neb = ctx.createRadialGradient(W * 0.3, H * 0.3, 10, W * 0.3, H * 0.3, W * 0.6); neb.addColorStop(0, 'rgba(140,80,255,.35)'); neb.addColorStop(1, 'rgba(140,80,255,0)'); ctx.fillStyle = neb; ctx.fillRect(0, 0, W, H);
      ctx.save(); camApply(ctx, cam, W, H, 0.05); drawStars(ctx, W, H, t, 220); ctx.restore();
      ctx.save(); camApply(ctx, cam, W, H, 0.2);
      ctx.fillStyle = '#e0864f'; ctx.beginPath(); ctx.arc(W * 0.78, H * 0.28, 90, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,180,.7)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(W * 0.78, H * 0.28, 150, 26, -0.3, 0, 7); ctx.stroke();
      ctx.fillStyle = '#7fb3ff'; ctx.beginPath(); ctx.arc(W * 0.15, H * 0.2, 30, 0, 7); ctx.fill();
      ctx.restore();
      ctx.save(); camApply(ctx, cam, W, H, 1);
      hillPath(ctx, W, gy, 14, 3); ctx.fillStyle = '#8b889a'; ctx.fill();
      const R = seeded(5); ctx.fillStyle = '#6f6c80'; for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.ellipse(R() * W * 2 - W * 0.5, gy + 20 + R() * (H - gy), 20 + R() * 30, 6 + R() * 6, 0, 0, 7); ctx.fill(); }
      ctx.restore(); return; }
    case 'underwater': {
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2bb3d9'); g.addColorStop(1, '#0b3d6b'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = '#fff';
      for (let i = 0; i < 6; i++) { const x = (i * W) / 5 + Math.sin(t + i) * 30; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 60, 0); ctx.lineTo(x + 200, H); ctx.lineTo(x + 120, H); ctx.fill(); }
      ctx.restore();
      ctx.save(); camApply(ctx, cam, W, H, 0.5);
      const R = seeded(9);
      for (let i = 0; i < 14; i++) { const x = R() * W * 1.6 - W * 0.3; const h = 60 + R() * 150; ctx.strokeStyle = ['#2f9e6b', '#55c27a', '#1f7a5a'][i % 3]; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, gy + 10); ctx.quadraticCurveTo(x + Math.sin(t * 2 + i) * 25, gy - h / 2, x + Math.sin(t * 1.5 + i) * 15, gy - h); ctx.stroke(); }
      for (let i = 0; i < 6; i++) { const fx = ((R() * W * 1.4 + t * (30 + R() * 40)) % (W * 1.6)) - W * 0.3; const fyy = 120 + R() * H * 0.45; ctx.fillStyle = ['#ffb74a', '#ff6f91', '#8affc1'][i % 3]; ctx.beginPath(); ctx.ellipse(fx, fyy, 18, 10, 0, 0, 7); ctx.moveTo(fx - 14, fyy); ctx.lineTo(fx - 28, fyy - 10); ctx.lineTo(fx - 28, fyy + 10); ctx.fill(); }
      ctx.restore();
      ctx.save(); camApply(ctx, cam, W, H, 1); drawGround(ctx, L, W, H, gy, 'day', t); ctx.restore();
      drawBubbles(ctx, W, H, t, 25); return; }
    case 'cave': {
      ctx.fillStyle = '#1b1722'; ctx.fillRect(0, 0, W, H);
      ctx.save(); camApply(ctx, cam, W, H, 0.4);
      const R = seeded(13); ctx.fillStyle = '#2c2634';
      for (let x = -W * 0.5; x < W * 1.5; x += 50 + R() * 50) { const h = 60 + R() * 140; ctx.beginPath(); ctx.moveTo(x, -10); ctx.lineTo(x + 20 + R() * 20, h); ctx.lineTo(x + 50, -10); ctx.fill(); }
      hillPath(ctx, W, gy - 120, 80, 4); ctx.fillStyle = '#2a2431'; ctx.fill();
      for (let i = 0; i < 6; i++) { const x = R() * W * 1.4 - W * 0.2, y = gy - 60 - R() * 200; ctx.fillStyle = ['#7fe3ff', '#c08bff', '#8affc1'][i % 3]; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 2 + i); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 8, y - 26); ctx.lineTo(x + 16, y); ctx.lineTo(x + 8, y + 8); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.restore();
      ctx.save(); camApply(ctx, cam, W, H, 1); drawGround(ctx, L, W, H, gy, 'day', t); ctx.restore();
      return; }
    case 'stage': {
      ctx.fillStyle = '#16101c'; ctx.fillRect(0, 0, W, H);
      ctx.save(); camApply(ctx, cam, W, H, 0.9);
      const c = '#8f1d2c';
      for (let i = 0; i < 2; i++) { const x = i ? W * 0.86 : -W * 0.1; ctx.fillStyle = c; ctx.fillRect(x, -50, W * 0.24, gy + 60); ctx.fillStyle = 'rgba(0,0,0,.2)'; for (let k = 0; k < 6; k++) ctx.fillRect(x + k * (W * 0.04), -50, 8, gy + 60); }
      ctx.fillStyle = c; ctx.fillRect(-W * 0.2, -40, W * 1.4, 90); ctx.fillStyle = '#d4af37'; ctx.fillRect(-W * 0.2, 46, W * 1.4, 8);
      const sp = ctx.createRadialGradient(W / 2, gy - 40, 20, W / 2, gy - 40, 360); sp.addColorStop(0, 'rgba(255,245,210,.45)'); sp.addColorStop(1, 'rgba(255,245,210,0)'); ctx.fillStyle = sp; ctx.fillRect(0, 0, W, H);
      ctx.restore();
      ctx.save(); camApply(ctx, cam, W, H, 1); drawGround(ctx, L, W, H, gy, 'day', t); ctx.restore();
      return; }
    case 'studio': {
      const g = ctx.createRadialGradient(W / 2, H * 0.4, 50, W / 2, H * 0.4, W * 0.8); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#dfe4ef');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.save(); camApply(ctx, cam, W, H, 0.4); ctx.fillStyle = 'rgba(79,124,255,.08)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(W * (0.1 + i * 0.17), H * (0.25 + (i % 2) * 0.2), 60 + i * 10, 0, 7); ctx.fill(); } ctx.restore();
      ctx.save(); camApply(ctx, cam, W, H, 1); ctx.fillStyle = '#e4e8f1'; ctx.fillRect(-W, gy - 4, W * 3, H); ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.fillRect(-W, gy - 4, W * 3, 4); ctx.restore();
      return; }
    case 'whiteboard': {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(0,0,0,.05)'; ctx.lineWidth = 1; for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.save(); camApply(ctx, cam, W, H, 1); ctx.strokeStyle = '#16161c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-W, gy); ctx.lineTo(W * 2, gy); ctx.stroke(); ctx.restore();
      return; }
  }
}
function drawBubbles(ctx, W, H, t, n) {
  const R = seeded(77); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < n; i++) { const x = R() * W + Math.sin(t * 2 + i) * 8; const y = H - ((R() * H + t * (40 + R() * 40)) % (H + 40)); ctx.beginPath(); ctx.arc(x, y, 3 + R() * 6, 0, 7); ctx.stroke(); }
}

// ---------------- props ----------------
export const PROPS = {
  tree: { name: 'Tree', emoji: '🌳', draw: (ctx, S) => roundTree(ctx, 0, 0, 1.1, '#3f8f4a', S) },
  pine: { name: 'Pine', emoji: '🌲', draw: (ctx, S) => pine(ctx, 0, 0, 280, '#2f6b46', S) },
  bush: { name: 'Bush', emoji: '🌿', draw: (ctx, S) => { for (const [x, y, r] of [[-30, -25, 32], [20, -28, 36], [0, -45, 34]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#3f8f4a'; ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.7; ctx.stroke(); } } } },
  rock: { name: 'Rock', emoji: '🪨', draw: (ctx, S) => { ctx.beginPath(); ctx.moveTo(-60, 0); ctx.quadraticCurveTo(-55, -60, -5, -70); ctx.quadraticCurveTo(55, -62, 62, 0); ctx.closePath(); ctx.fillStyle = '#8a8f9c'; ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw; ctx.stroke(); } } },
  house: { name: 'House', emoji: '🏠', draw: (ctx, S, t, time) => house(ctx, -90, 0, 1.4, '#e9d8b4', time, S) },
  castle: { name: 'Castle', emoji: '🏰', draw: (ctx, S, t, time) => castle(ctx, 0, 0, 0.7, '#9aa3b5', time, S, t) },
  chest: { name: 'Treasure', emoji: '💰', draw: (ctx, S, t) => { rr(ctx, -40, -50, 80, 50, 6); ctx.fillStyle = '#8a5a2b'; ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw; ctx.stroke(); } ctx.fillStyle = '#d4af37'; ctx.fillRect(-42, -34, 84, 6); ctx.fillRect(-6, -40, 12, 16); ctx.fillStyle = rgba('#ffe27a', 0.3 + 0.2 * Math.sin(t * 3)); ctx.beginPath(); ctx.arc(0, -40, 60, 0, 7); ctx.fill(); } },
  table: { name: 'Table', emoji: '🪵', draw: (ctx, S) => { const b = (x, y, w, h) => { rr(ctx, x, y, w, h, 4); ctx.fillStyle = '#9b6e48'; ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.8; ctx.stroke(); } }; b(-90, -80, 180, 14); b(-80, -66, 12, 66); b(68, -66, 12, 66); } },
  chair: { name: 'Chair', emoji: '🪑', draw: (ctx, S) => { const b = (x, y, w, h) => { rr(ctx, x, y, w, h, 3); ctx.fillStyle = '#7a5230'; ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.8; ctx.stroke(); } }; b(-30, -130, 10, 130); b(-30, -56, 60, 10); b(22, -46, 8, 46); } },
  bed: { name: 'Bed', emoji: '🛏️', draw: (ctx, S) => { const b = (x, y, w, h, c, r = 6) => { rr(ctx, x, y, w, h, r); ctx.fillStyle = c; ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.8; ctx.stroke(); } }; b(-150, -60, 300, 40, '#7a5230'); b(-160, -120, 22, 120, '#6b4426'); b(-140, -80, 280, 26, '#fff', 12); b(-40, -84, 180, 32, '#6d8ee6', 12); b(-134, -98, 70, 24, '#fff', 10); } },
  lamp: { name: 'Street lamp', emoji: '💡', draw: (ctx, S, t, time) => { ctx.fillStyle = '#2a2d36'; ctx.fillRect(-5, -260, 10, 260); rr(ctx, -18, -290, 36, 34, 6); ctx.fill(); ctx.fillStyle = time === 'night' ? '#ffe7a0' : '#f4f1e0'; ctx.fillRect(-12, -284, 24, 22); if (time === 'night') { const g = ctx.createRadialGradient(0, -270, 5, 0, -270, 200); g.addColorStop(0, 'rgba(255,230,150,.45)'); g.addColorStop(1, 'rgba(255,230,150,0)'); ctx.fillStyle = g; ctx.fillRect(-200, -470, 400, 470); } } },
  campfire: { name: 'Campfire', emoji: '🔥', draw: (ctx, S, t) => { ctx.fillStyle = '#6b4426'; ctx.save(); ctx.rotate(0.3); rr(ctx, -40, -10, 80, 14, 6); ctx.fill(); ctx.restore(); ctx.save(); ctx.rotate(-0.3); rr(ctx, -40, -10, 80, 14, 6); ctx.fill(); ctx.restore(); drawFlame(ctx, 0, -8, 34, t); const g = ctx.createRadialGradient(0, -30, 5, 0, -30, 220); g.addColorStop(0, 'rgba(255,170,80,.35)'); g.addColorStop(1, 'rgba(255,170,80,0)'); ctx.fillStyle = g; ctx.fillRect(-220, -250, 440, 300); } },
  sign: { name: 'Signpost', emoji: '🪧', draw: (ctx, S) => { ctx.fillStyle = '#7a5230'; ctx.fillRect(-5, -120, 10, 120); rr(ctx, -55, -130, 110, 40, 4); ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw; ctx.stroke(); } } },
  fence: { name: 'Fence', emoji: '🚧', draw: (ctx, S) => { ctx.fillStyle = '#e8dcc4'; for (let i = -3; i <= 3; i++) { rr(ctx, i * 40 - 7, -80, 14, 80, 4); ctx.fill(); } ctx.fillRect(-130, -62, 260, 10); ctx.fillRect(-130, -30, 260, 10); } },
  car: { name: 'Car', emoji: '🚗', draw: (ctx, S) => { const st = () => { if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw; ctx.stroke(); } }; rr(ctx, -120, -70, 240, 50, 16); ctx.fillStyle = '#e5484d'; ctx.fill(); st(); ctx.beginPath(); ctx.moveTo(-70, -70); ctx.lineTo(-40, -115); ctx.lineTo(50, -115); ctx.lineTo(85, -70); ctx.closePath(); ctx.fillStyle = '#e5484d'; ctx.fill(); st(); ctx.fillStyle = '#bfe3ff'; ctx.beginPath(); ctx.moveTo(-55, -74); ctx.lineTo(-34, -106); ctx.lineTo(4, -106); ctx.lineTo(4, -74); ctx.fill(); ctx.beginPath(); ctx.moveTo(12, -74); ctx.lineTo(12, -106); ctx.lineTo(44, -106); ctx.lineTo(70, -74); ctx.fill(); for (const x of [-70, 70]) { ctx.beginPath(); ctx.arc(x, -20, 22, 0, 7); ctx.fillStyle = '#222'; ctx.fill(); ctx.beginPath(); ctx.arc(x, -20, 9, 0, 7); ctx.fillStyle = '#bbb'; ctx.fill(); } } },
  bench: { name: 'Bench', emoji: '🪑', draw: (ctx, S) => { ctx.fillStyle = '#9b6e48'; for (const y of [-70, -54]) { rr(ctx, -90, y - 40, 180, 10, 3); ctx.fill(); } rr(ctx, -95, -50, 190, 12, 3); ctx.fill(); ctx.fillStyle = '#333'; ctx.fillRect(-80, -40, 8, 40); ctx.fillRect(72, -40, 8, 40); } },
  crate: { name: 'Crate', emoji: '📦', draw: (ctx, S) => { rr(ctx, -45, -90, 90, 90, 4); ctx.fillStyle = '#c08a4f'; ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw; ctx.stroke(); } ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-40, -85); ctx.lineTo(40, -5); ctx.stroke(); } },
  flowers: { name: 'Flowers', emoji: '🌷', draw: (ctx) => { for (let i = -3; i <= 3; i++) { ctx.strokeStyle = '#2f8f46'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(i * 18, 0); ctx.lineTo(i * 18 + 3, -40 - (i % 2) * 12); ctx.stroke(); ctx.fillStyle = ['#ff6fa3', '#ffd54a', '#b48bff', '#ff8a5c'][(i + 4) % 4]; ctx.beginPath(); ctx.arc(i * 18 + 3, -44 - (i % 2) * 12, 9, 0, 7); ctx.fill(); } } },
  rocket: { name: 'Rocket', emoji: '🚀', draw: (ctx, S, t) => { const st = () => { if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw; ctx.stroke(); } }; ctx.beginPath(); ctx.moveTo(0, -300); ctx.quadraticCurveTo(55, -230, 45, -40); ctx.lineTo(-45, -40); ctx.quadraticCurveTo(-55, -230, 0, -300); ctx.fillStyle = '#f1f1f4'; ctx.fill(); st(); ctx.beginPath(); ctx.arc(0, -190, 22, 0, 7); ctx.fillStyle = '#4fa3ff'; ctx.fill(); st(); for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k * 45, -110); ctx.lineTo(k * 85, -10); ctx.lineTo(k * 42, -40); ctx.fillStyle = '#e5484d'; ctx.fill(); st(); } } },
  portal: { name: 'Magic portal', emoji: '🌀', draw: (ctx, S, t) => { for (let i = 0; i < 5; i++) { ctx.strokeStyle = ['#8b5cf6', '#ec4899', '#38bdf8', '#a78bfa', '#f0abfc'][i]; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(0, -110, 70 - i * 12, 110 - i * 18, 0, t * (1 + i * 0.3), t * (1 + i * 0.3) + 5); ctx.stroke(); } } },
  sofa: { name: 'Sofa', emoji: '🛋️', draw: (ctx, S) => { const b = (x, y, w, h, c, r) => { rr(ctx, x, y, w, h, r); ctx.fillStyle = c; ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.8; ctx.stroke(); } }; b(-130, -130, 260, 70, '#6d80e6', 20); b(-150, -80, 300, 80, '#5b6fd6', 18); b(-160, -100, 40, 100, '#4b5fc6', 14); b(120, -100, 40, 100, '#4b5fc6', 14); } },
  desk: { name: 'Desk + PC', emoji: '🖥️', draw: (ctx, S) => { const b = (x, y, w, h, c, r = 4) => { rr(ctx, x, y, w, h, r); ctx.fillStyle = c; ctx.fill(); if (S.lw) { ctx.strokeStyle = S.ol; ctx.lineWidth = S.lw * 0.8; ctx.stroke(); } }; b(-120, -90, 240, 14, '#e8e2d6'); b(-110, -76, 12, 76, '#7d8796'); b(98, -76, 12, 76, '#7d8796'); b(-50, -170, 100, 70, '#1f2230', 6); b(-43, -163, 86, 56, '#4fa3ff', 3); } },
};

// ---- shaded prop primitives (style aware): outline under-stroke + fill + soft directional shading
function pf(ctx, S, build, color, o = {}) {
  const c = S.paint === 'marker' ? mix(color, '#ffffff', 0.7) : color;
  ctx.save(); ctx.beginPath(); build(ctx);
  if (S.lw && !o.noLine) { ctx.lineJoin = 'round'; ctx.strokeStyle = S.glow ? mix(c, '#ffffff', 0.4) : S.ol; ctx.lineWidth = S.lw * 1.6 * (o.lw || 1); if (S.glow) { ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 10; } ctx.stroke(); ctx.shadowBlur = 0; }
  ctx.fillStyle = c; ctx.fill();
  if (S.shade !== 'flat' && !o.noShade) {
    ctx.clip(); const b = o.box || [-100, -200, 200, 200];
    const g = ctx.createLinearGradient(b[0] + b[2], b[1], b[0], b[1] + b[3]);
    const hard = S.shade === 'cel' || S.shade === 'ink';
    const dk = S.shade === 'ink' ? 'rgba(10,10,30,.45)' : 'rgba(30,20,70,.32)';
    g.addColorStop(0, 'rgba(255,255,240,.18)'); g.addColorStop(hard ? 0.5 : 0.3, 'rgba(255,255,240,0)'); g.addColorStop(hard ? 0.52 : 0.6, 'rgba(30,20,70,0)'); g.addColorStop(hard ? 0.54 : 1, dk); g.addColorStop(1, dk);
    ctx.fillStyle = g; ctx.fillRect(b[0] - 50, b[1] - 50, b[2] + 100, b[3] + 100);
  }
  ctx.restore();
}
const Pc = (x, y, r) => (c) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); };
const Pe = (x, y, rx, ry) => (c) => { c.moveTo(x + rx, y); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); };
const Pp = (pts) => (c) => { c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const q = pts[i]; if (q.length === 4) c.quadraticCurveTo(q[0], q[1], q[2], q[3]); else c.lineTo(q[0], q[1]); } c.closePath(); };
const Pr = (x, y, w, h, r = 0) => (c) => { r = Math.min(r, w / 2, h / 2); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const Pu = (...bs) => (c) => bs.forEach((b) => b(c));
function canopy(ctx, S, blobs, col, box) { pf(ctx, S, Pu(...blobs.map(([x, y, r]) => Pc(x, y, r))), col, { box }); }
function trunk(ctx, S, h, w, col = '#6b4426') { pf(ctx, S, Pp([[-w, 0], [-w * 0.6, -h], [w * 0.6, -h], [w, 0], [w * 1.6, 4], [-w * 1.6, 4]]), col, { box: [-w, -h, w * 2, h] }); }

const NEW_PROPS = {
  oak: { name: 'Oak tree', emoji: '🌳', cat: 'Trees', draw: (ctx, S, t) => { trunk(ctx, S, 170, 18); ctx.save(); ctx.rotate(Math.sin(t * 0.8) * 0.01); canopy(ctx, S, [[-70, -190, 62], [0, -235, 78], [70, -190, 62], [-35, -150, 55], [40, -150, 58]], '#4f9a45', [-130, -310, 260, 220]); ctx.restore(); } },
  cherry: { name: 'Cherry blossom', emoji: '🌸', cat: 'Trees', draw: (ctx, S, t) => { trunk(ctx, S, 150, 14, '#5a3a32'); ctx.save(); ctx.rotate(Math.sin(t * 0.8) * 0.012); canopy(ctx, S, [[-80, -175, 55], [-20, -215, 70], [60, -200, 64], [100, -160, 45], [-50, -140, 48], [20, -150, 55]], '#ffb7d0', [-150, -290, 300, 200]); ctx.restore(); for (let i = 0; i < 6; i++) { const k = (t * 0.3 + i / 6) % 1; ctx.fillStyle = '#ffc6dc'; ctx.beginPath(); ctx.ellipse(-90 + i * 35 + Math.sin(t + i) * 15, -140 + k * 150, 4, 2.5, t + i, 0, 7); ctx.fill(); } } },
  deadtree: { name: 'Dead tree', emoji: '🪵', cat: 'Trees', draw: (ctx, S) => { pf(ctx, S, Pp([[-16, 0], [-10, -120], [-60, -190], [-52, -196], [-4, -140], [-2, -230], [8, -230], [10, -150], [55, -210], [62, -204], [16, -120], [18, 0]]), '#4a3a34', { box: [-60, -230, 120, 230] }); } },
  palmtree: { name: 'Palm tree', emoji: '🌴', cat: 'Trees', draw: (ctx, S, t) => { pf(ctx, S, Pp([[-10, 0], [-2, -120, 20, -240], [32, -238], [12, -120, 12, 0]]), '#8a6a42', { box: [-10, -240, 40, 240] }); for (let i = 0; i < 6; i++) { const a = -Math.PI + (i / 5) * Math.PI + Math.sin(t + i) * 0.05; ctx.save(); ctx.translate(26, -240); ctx.rotate(a); pf(ctx, S, Pp([[0, -6], [70, -22, 120, 18], [60, 6, 0, 6]]), '#3f9a50', { box: [0, -30, 120, 50] }); ctx.restore(); } } },
  boulder: { name: 'Boulder', emoji: '🪨', cat: 'Rocks', draw: (ctx, S) => { pf(ctx, S, Pp([[-80, 0], [-90, -50, -45, -90], [10, -110, 60, -75], [95, -40, 85, 0]]), '#8d8f9c', { box: [-90, -110, 180, 110] }); pf(ctx, S, Pp([[50, 0], [60, -30, 95, -28], [120, -20, 118, 0]]), '#7a7c88', { box: [50, -30, 70, 30] }); } },
  stones: { name: 'Stones', emoji: '🪨', cat: 'Rocks', draw: (ctx, S) => { for (const [x, w, h, c] of [[-50, 26, 18, '#9a9ca8'], [-10, 34, 24, '#8a8c98'], [36, 20, 14, '#a3a5b1']]) pf(ctx, S, Pe(x, -h * 0.6, w, h), c, { box: [x - w, -h * 1.6, w * 2, h * 2] }); } },
  grass: { name: 'Tall grass', emoji: '🌾', cat: 'Plants', draw: (ctx, S, t) => { ctx.strokeStyle = '#4f9a3f'; ctx.lineWidth = 4; ctx.lineCap = 'round'; for (let i = -8; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(i * 9, 0); ctx.quadraticCurveTo(i * 9 + 4, -30, i * 9 + 10 + Math.sin(t * 2 + i) * 6, -55 - (i % 3) * 12); ctx.stroke(); } } },
  mushrooms: { name: 'Mushrooms', emoji: '🍄', cat: 'Plants', draw: (ctx, S) => { for (const [x, s] of [[-30, 1], [10, 1.4], [42, 0.8]]) { pf(ctx, S, Pr(x - 6 * s, -36 * s, 12 * s, 36 * s, 4), '#f4ead6', { box: [x - 8, -40 * s, 16, 40 * s] }); pf(ctx, S, Pp([[x - 28 * s, -30 * s], [x, -66 * s, x + 28 * s, -30 * s]]), '#e5484d', { box: [x - 28 * s, -60 * s, 56 * s, 32 * s] }); for (const d of [-10, 8]) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + d * s, -42 * s, 4 * s, 0, 7); ctx.fill(); } } } },
  pond: { name: 'Pond', emoji: '💧', cat: 'Water', draw: (ctx, S, t) => { pf(ctx, S, Pe(0, -8, 170, 32), '#4a8fc8', { box: [-170, -40, 340, 64] }); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { const k = (t * 0.4 + i / 4) % 1; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(-30 + i * 20, -8, 20 + k * 70, 4 + k * 12, 0, 0, 7); ctx.stroke(); } ctx.globalAlpha = 1; } },
  river: { name: 'River', emoji: '🏞️', cat: 'Water', draw: (ctx, S, t) => { pf(ctx, S, Pp([[-400, 10], [-200, -30, 0, -10], [200, 10, 400, -20], [400, 24], [0, 30, -400, 24]]), '#3f86c4', { box: [-400, -30, 800, 60] }); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; for (let i = 0; i < 10; i++) { const x = ((t * 60 + i * 90) % 800) - 400; ctx.beginPath(); ctx.moveTo(x, 4); ctx.lineTo(x + 30, 2); ctx.stroke(); } } },
  waterfall: { name: 'Waterfall', emoji: '🌊', cat: 'Water', draw: (ctx, S, t) => { pf(ctx, S, Pp([[-120, 0], [-130, -260], [-60, -300], [-50, 0]]), '#6b6f7c', { box: [-130, -300, 80, 300] }); pf(ctx, S, Pp([[50, 0], [60, -300], [130, -270], [130, 0]]), '#6b6f7c', { box: [50, -300, 80, 300] }); pf(ctx, S, Pr(-55, -290, 110, 290), '#7cc6ff', { box: [-55, -290, 110, 290] }); ctx.save(); ctx.beginPath(); ctx.rect(-55, -290, 110, 290); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; for (let i = 0; i < 9; i++) { const y = ((t * 260 + i * 40) % 330) - 300; ctx.beginPath(); ctx.moveTo(-45 + i * 11, y); ctx.lineTo(-45 + i * 11, y + 40); ctx.stroke(); } ctx.restore(); for (let i = 0; i < 6; i++) { ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(-50 + i * 20, -4 + Math.sin(t * 6 + i) * 4, 16, 0, 7); ctx.fill(); } } },
  mountain: { name: 'Mountain', emoji: '⛰️', cat: 'Terrain', draw: (ctx, S) => { pf(ctx, S, Pp([[-320, 0], [-40, -360], [0, -380], [340, 0]]), '#7a86a8', { box: [-320, -380, 660, 380] }); pf(ctx, S, Pp([[-80, -310], [-40, -360], [0, -380], [60, -300], [20, -290], [0, -310], [-30, -285]]), '#f4f7fc', { box: [-80, -380, 140, 100] }); } },
  hill: { name: 'Hill', emoji: '🟢', cat: 'Terrain', draw: (ctx, S) => pf(ctx, S, Pp([[-300, 0], [-150, -170, 0, -175], [150, -170, 300, 0]]), '#6aa857', { box: [-300, -175, 600, 175] }) },
  cliff: { name: 'Cliff', emoji: '🧗', cat: 'Terrain', draw: (ctx, S) => { pf(ctx, S, Pp([[-200, 0], [-210, -260], [-60, -280], [40, -270], [60, -150], [30, -80], [60, 0]]), '#8a7a6a', { box: [-210, -280, 270, 280] }); pf(ctx, S, Pp([[-215, -255], [-60, -290], [45, -268], [40, -255], [-60, -270], [-210, -245]]), '#5f9a4a', { box: [-215, -290, 260, 50] }); } },
  tower: { name: 'Tower', emoji: '🗼', cat: 'Structures', draw: (ctx, S, t, time) => { pf(ctx, S, Pr(-45, -320, 90, 320, 2), '#a7aab8', { box: [-45, -320, 90, 320] }); pf(ctx, S, Pp([[-60, -320], [0, -420], [60, -320]]), '#5b6fd6', { box: [-60, -420, 120, 100] }); ctx.fillStyle = time === 'night' ? '#ffd27a' : '#2a2d3a'; for (const y of [-260, -180]) { ctx.beginPath(); ctx.arc(0, y, 12, Math.PI, 0); ctx.lineTo(12, y + 26); ctx.lineTo(-12, y + 26); ctx.fill(); } } },
  ruins: { name: 'Ruins', emoji: '🏛️', cat: 'Structures', draw: (ctx, S) => { for (const [x, h] of [[-120, 200], [-40, 140], [40, 220], [120, 90]]) pf(ctx, S, Pr(x - 18, -h, 36, h, 3), '#b8ad98', { box: [x - 18, -h, 36, h] }); pf(ctx, S, Pr(-140, -230, 210, 26, 3), '#a89d88', { box: [-140, -230, 210, 26] }); pf(ctx, S, Pe(80, -10, 40, 14), '#9a8f7a'); } },
  bridge: { name: 'Bridge', emoji: '🌉', cat: 'Structures', draw: (ctx, S) => { pf(ctx, S, Pp([[-220, 0], [-220, -40], [0, -110, 220, -40], [220, 0], [160, 0], [0, -60, -160, 0]]), '#b0473a', { box: [-220, -110, 440, 110] }); ctx.strokeStyle = S.lw ? S.ol : '#5a2a22'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-220, -80); ctx.quadraticCurveTo(0, -150, 220, -80); ctx.stroke(); for (let i = -4; i <= 4; i++) { const x = i * 48, y = -80 + (-(1 - (i / 4.6) ** 2)) * 36; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 34); ctx.stroke(); } } },
  barn: { name: 'Barn', emoji: '🛖', cat: 'Structures', draw: (ctx, S) => { pf(ctx, S, Pp([[-130, 0], [-130, -150], [-80, -230], [80, -230], [130, -150], [130, 0]]), '#b33a2c', { box: [-130, -230, 260, 230] }); pf(ctx, S, Pr(-45, -120, 90, 120), '#7a2a20', { box: [-45, -120, 90, 120] }); ctx.strokeStyle = '#f4efe6'; ctx.lineWidth = 6; ctx.strokeRect(-45, -120, 90, 120); ctx.beginPath(); ctx.moveTo(-45, -120); ctx.lineTo(45, 0); ctx.moveTo(45, -120); ctx.lineTo(-45, 0); ctx.stroke(); } },
  lighthouse: { name: 'Lighthouse', emoji: '🗼', cat: 'Structures', draw: (ctx, S, t, time) => { pf(ctx, S, Pp([[-50, 0], [-32, -300], [32, -300], [50, 0]]), '#f4f1ea', { box: [-50, -300, 100, 300], detail: 1 }); ctx.fillStyle = '#e5484d'; for (const y of [-80, -200]) ctx.fillRect(-46 + (y === -200 ? 8 : 0), y - 30, 92 - (y === -200 ? 16 : 0), 40); pf(ctx, S, Pr(-30, -350, 60, 50, 4), '#2a3a5a'); pf(ctx, S, Pp([[-40, -350], [0, -390], [40, -350]]), '#e5484d'); if (time === 'night' || time === 'sunset') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const a = Math.sin(t * 1.4); ctx.fillStyle = 'rgba(255,240,170,.25)'; ctx.beginPath(); ctx.moveTo(0, -325); ctx.lineTo(600 * a, -400); ctx.lineTo(600 * a, -250); ctx.fill(); ctx.restore(); } } },
  windmill: { name: 'Windmill', emoji: '🌬️', cat: 'Structures', draw: (ctx, S, t) => { pf(ctx, S, Pp([[-60, 0], [-38, -240], [38, -240], [60, 0]]), '#e9dcc0', { box: [-60, -240, 120, 240] }); pf(ctx, S, Pp([[-48, -240], [0, -290], [48, -240]]), '#8a4a32'); ctx.save(); ctx.translate(0, -230); ctx.rotate(t * 0.8); for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); pf(ctx, S, Pr(-10, -170, 26, 150, 3), '#f4f1ea', { box: [-10, -170, 26, 150] }); } ctx.restore(); pf(ctx, S, Pc(0, -230, 12), '#5a3a22'); } },
  torii: { name: 'Torii gate', emoji: '⛩️', cat: 'Structures', draw: (ctx, S) => { for (const x of [-90, 90]) pf(ctx, S, Pr(x - 12, -230, 24, 230), '#d0402e', { box: [x - 12, -230, 24, 230] }); pf(ctx, S, Pr(-120, -205, 240, 18), '#d0402e'); pf(ctx, S, Pp([[-150, -235], [-120, -260], [120, -260], [150, -235], [140, -228], [-140, -228]]), '#1f1b20'); } },
  fence: { name: 'Fence', emoji: '🚧', cat: 'Structures', draw: (ctx, S) => { for (let i = -3; i <= 3; i++) pf(ctx, S, Pp([[i * 40 - 8, 0], [i * 40 - 8, -76], [i * 40, -88], [i * 40 + 8, -76], [i * 40 + 8, 0]]), '#e8dcc4', { box: [i * 40 - 8, -88, 16, 88] }); pf(ctx, S, Pr(-135, -62, 270, 10), '#d9ccb2'); pf(ctx, S, Pr(-135, -30, 270, 10), '#d9ccb2'); } },
  stairs: { name: 'Stairs', emoji: '🪜', cat: 'Structures', draw: (ctx, S) => { for (let i = 0; i < 6; i++) pf(ctx, S, Pr(-100 + i * 30, -(i + 1) * 26, 200 - i * 30, 26), '#a89d88', { box: [-100, -160, 200, 160] }); } },
  platform: { name: 'Platform', emoji: '⬛', cat: 'Structures', draw: (ctx, S) => { pf(ctx, S, Pr(-160, -90, 320, 24, 4), '#8a6a4a'); for (const x of [-140, 120]) pf(ctx, S, Pr(x, -66, 20, 66), '#6b4c32'); } },
  well: { name: 'Well', emoji: '🪣', cat: 'Structures', draw: (ctx, S) => { pf(ctx, S, Pr(-60, -70, 120, 70, 6), '#9a9ca8'); for (const x of [-55, 45]) pf(ctx, S, Pr(x, -170, 10, 100), '#6b4426'); pf(ctx, S, Pp([[-80, -165], [0, -215], [80, -165]]), '#b0473a'); } },
  tent: { name: 'Tent', emoji: '⛺', cat: 'Structures', draw: (ctx, S) => { pf(ctx, S, Pp([[-130, 0], [0, -150], [130, 0]]), '#f5a524', { box: [-130, -150, 260, 150] }); pf(ctx, S, Pp([[-30, 0], [0, -110], [30, 0]]), '#7a4a12'); } },
  lantern: { name: 'Paper lantern', emoji: '🏮', cat: 'Decor', draw: (ctx, S, t) => { ctx.strokeStyle = '#333'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -260); ctx.lineTo(0, -190); ctx.stroke(); ctx.save(); ctx.translate(0, -160); ctx.rotate(Math.sin(t * 1.5) * 0.05); ctx.shadowColor = '#ffb04a'; ctx.shadowBlur = 25; pf(ctx, S, Pe(0, 0, 26, 32), '#ff6a3c', { noShade: true }); ctx.restore(); ctx.fillStyle = '#2a2a33'; ctx.fillRect(-5, -2, 10, 2); } },
  streetlamp: { name: 'Lamp post', emoji: '💡', cat: 'Decor', draw: (ctx, S, t, time) => PROPS.lamp.draw(ctx, S, t, time) },
  sign: { name: 'Signpost', emoji: '🪧', cat: 'Decor', draw: (ctx, S) => { pf(ctx, S, Pr(-6, -130, 12, 130), '#7a5230'); pf(ctx, S, Pp([[-60, -135], [50, -135], [70, -115], [50, -95], [-60, -95]]), '#a8743f'); pf(ctx, S, Pp([[60, -85], [-50, -85], [-70, -66], [-50, -48], [60, -48]]), '#9a6a38'); } },
  cloud: { name: 'Cloud', emoji: '☁️', cat: 'Sky', draw: (ctx, S, t) => { ctx.translate(Math.sin(t * 0.3) * 20, -420); canopy(ctx, S, [[-70, 0, 40], [-20, -22, 55], [40, -10, 45], [80, 8, 30], [0, 12, 40]], '#ffffff', [-110, -80, 220, 110]); } },
  moon: { name: 'Moon', emoji: '🌙', cat: 'Sky', draw: (ctx, S) => { ctx.translate(0, -520); const g = ctx.createRadialGradient(0, 0, 40, 0, 0, 160); g.addColorStop(0, 'rgba(230,235,255,.35)'); g.addColorStop(1, 'rgba(230,235,255,0)'); ctx.fillStyle = g; ctx.fillRect(-160, -160, 320, 320); pf(ctx, S, Pc(0, 0, 55), '#f3f1e4', { box: [-55, -55, 110, 110] }); } },
  sun: { name: 'Sun', emoji: '☀️', cat: 'Sky', draw: (ctx, S, t) => { ctx.translate(0, -540); ctx.save(); ctx.rotate(t * 0.1); ctx.fillStyle = 'rgba(255,230,140,.35)'; for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(-10, -80); ctx.lineTo(0, -150); ctx.lineTo(10, -80); ctx.fill(); } ctx.restore(); pf(ctx, S, Pc(0, 0, 65), '#ffd54a', { box: [-65, -65, 130, 130] }); } },
  rainbow: { name: 'Rainbow', emoji: '🌈', cat: 'Sky', draw: (ctx) => { ['#ff5b5b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#9775fa'].forEach((c, i) => { ctx.strokeStyle = c; ctx.globalAlpha = 0.75; ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(0, 0, 380 - i * 16, Math.PI, 0); ctx.stroke(); }); ctx.globalAlpha = 1; } },
  island: { name: 'Floating island', emoji: '🏝️', cat: 'Special', draw: (ctx, S, t) => { ctx.translate(0, -260 + Math.sin(t) * 10); pf(ctx, S, Pp([[-140, 0], [-60, 120, 0, 170], [60, 120, 140, 0]]), '#7a5a42', { box: [-140, 0, 280, 170] }); pf(ctx, S, Pe(0, 0, 145, 22), '#5faa4a', { box: [-145, -22, 290, 44] }); canopy(ctx, S, [[-50, -60, 38], [-20, -84, 44], [20, -66, 36]], '#3f8f4a', [-90, -130, 150, 110]); } },
  crystal: { name: 'Crystals', emoji: '💎', cat: 'Special', draw: (ctx, S, t) => { ctx.save(); ctx.shadowColor = '#7cf3ff'; ctx.shadowBlur = 20 + Math.sin(t * 2) * 8; for (const [x, h, a, c] of [[-30, 120, -0.25, '#7cc6ff'], [0, 170, 0, '#a78bfa'], [34, 100, 0.3, '#7cf3ff']]) { ctx.save(); ctx.translate(x, 0); ctx.rotate(a); pf(ctx, S, Pp([[-18, 0], [-20, -h * 0.75], [0, -h], [20, -h * 0.75], [18, 0]]), c, { box: [-20, -h, 40, h] }); ctx.restore(); } ctx.restore(); } },
  gate: { name: 'Stone archway', emoji: '🚪', cat: 'Special', draw: (ctx, S) => pf(ctx, S, (c) => { c.moveTo(-110, 0); c.lineTo(-110, -180); c.arc(0, -180, 110, Math.PI, 0); c.lineTo(110, 0); c.lineTo(70, 0); c.lineTo(70, -180); c.arc(0, -180, 70, 0, Math.PI, true); c.lineTo(-70, 0); c.closePath(); }, '#a8a090', { box: [-110, -290, 220, 290] }) },
  treasure: { name: 'Treasure chest', emoji: '💰', cat: 'Decor', draw: (ctx, S, t) => PROPS.chest.draw(ctx, S, t) },
  barrel: { name: 'Barrel', emoji: '🛢️', cat: 'Decor', draw: (ctx, S) => { pf(ctx, S, Pp([[-34, 0], [-42, -50, -34, -100], [34, -100], [42, -50, 34, 0]]), '#9a6a3a', { box: [-42, -100, 84, 100] }); ctx.fillStyle = '#4a4a55'; ctx.fillRect(-40, -78, 80, 6); ctx.fillRect(-40, -26, 80, 6); } },
  bookshelf: { name: 'Bookshelf', emoji: '📚', cat: 'Furniture', draw: (ctx, S) => { pf(ctx, S, Pr(-80, -220, 160, 220, 3), '#7a5230'); const cs = ['#e5484d', '#2563eb', '#16a34a', '#f5a524', '#8b5cf6']; for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { ctx.fillStyle = cs[(r + i) % 5]; ctx.fillRect(-70 + i * 20, -210 + r * 54, 16, 44); } } },
  plant: { name: 'Potted plant', emoji: '🪴', cat: 'Furniture', draw: (ctx, S) => { pf(ctx, S, Pp([[-30, 0], [-36, -50], [36, -50], [30, 0]]), '#c0602f'); canopy(ctx, S, [[-20, -80, 26], [16, -90, 30], [0, -116, 26]], '#3f9a50', [-50, -150, 100, 110]); } },
};
for (const k in NEW_PROPS) if (!PROPS[k] || k === 'fence' || k === 'sign' || k === 'barn') PROPS[k] = NEW_PROPS[k];
const CATS = { tree: 'Trees', pine: 'Trees', bush: 'Plants', flowers: 'Plants', rock: 'Rocks', house: 'Structures', castle: 'Structures', chest: 'Decor', table: 'Furniture', chair: 'Furniture', bed: 'Furniture', lamp: 'Decor', campfire: 'Decor', car: 'Vehicles', bench: 'Decor', crate: 'Decor', rocket: 'Vehicles', portal: 'Special', sofa: 'Furniture', desk: 'Furniture' };
for (const k in CATS) if (PROPS[k]) PROPS[k].cat = CATS[k];
// painted props (assets/props) — drawn bottom-centre on the ground line, sized in world units
for (const pr of PROP_PACK) {
  const src = `assets/props/${pr.id}.webp`; const sky = pr.cat === 'Sky';
  PROPS['img-' + pr.id] = { name: pr.name, emoji: '🖼️', cat: pr.cat, image: src, draw: (ctx) => {
    const im = getImage(src); const h = pr.h * 1.15, w = h * pr.ar;
    if (im) ctx.drawImage(im, -w / 2, sky ? -h - 420 : -h, w, h);
  } };
}
export const PROP_CATS = ['Trees', 'Plants', 'Rocks', 'Water', 'Terrain', 'Structures', 'Decor', 'Furniture', 'Vehicles', 'Sky', 'Special'];

export function drawProp(ctx, p, W, H, t, time, style) {
  const def = PROPS[p.type]; if (!def) return;
  const S = styleFor(style);
  ctx.save(); ctx.translate(p.x * W, (p.y ?? GROUND) * H); ctx.scale((p.flip ? -1 : 1) * (p.s || 1), p.s || 1);
  def.draw(ctx, S, t, time); ctx.restore();
}

// ---------------- effects ----------------
export const EFFECTS = {
  sparkle: { name: 'Magic sparkles', emoji: '✨', dur: 1.6 },
  fire: { name: 'Fire', emoji: '🔥', dur: 3 },
  fireball: { name: 'Fire breath', emoji: '☄️', dur: 1.6 },
  smoke: { name: 'Smoke puff', emoji: '💨', dur: 1.5 },
  explosion: { name: 'Explosion', emoji: '💥', dur: 1.2 },
  lightning: { name: 'Lightning', emoji: '⚡', dur: 0.8 },
  hearts: { name: 'Hearts', emoji: '💕', dur: 2 },
  confetti: { name: 'Confetti', emoji: '🎉', dur: 3 },
  zzz: { name: 'Zzz', emoji: '💤', dur: 3 },
  exclaim: { name: 'Surprise !', emoji: '❗', dur: 1 },
  question: { name: 'Question ?', emoji: '❓', dur: 1.5 },
  notes: { name: 'Music notes', emoji: '🎵', dur: 2.5 },
  dizzy: { name: 'Dizzy stars', emoji: '💫', dur: 2 },
  anger: { name: 'Anger mark', emoji: '💢', dur: 1.5 },
  speed: { name: 'Speed lines', emoji: '💨', dur: 1 },
  shockwave: { name: 'Shockwave', emoji: '🌊', dur: 0.8 },
  glow: { name: 'Glow aura', emoji: '🌟', dur: 2.5 },
  rainbow: { name: 'Rainbow', emoji: '🌈', dur: 3 },
  impact: { name: 'Impact burst', emoji: '💥', dur: 0.5, cat: 'Action' },
  slashfx: { name: 'Sword slash arc', emoji: '⚔️', dur: 0.45, cat: 'Action' },
  focuslines: { name: 'Focus speed lines', emoji: '🎯', dur: 1.2, cat: 'Action' },
  flash: { name: 'Screen flash', emoji: '⚪', dur: 0.4, cat: 'Action', screen: true },
  dust: { name: 'Dust cloud', emoji: '🌫️', dur: 1.2, cat: 'Action' },
  splash: { name: 'Water splash', emoji: '💦', dur: 1, cat: 'Nature' },
  meteor: { name: 'Meteor strike', emoji: '☄️', dur: 1.4, cat: 'Action' },
  beam: { name: 'Energy beam', emoji: '🔆', dur: 1.2, cat: 'Magic' },
  magiccircle: { name: 'Magic circle', emoji: '🔯', dur: 2.2, cat: 'Magic' },
  heal: { name: 'Healing light', emoji: '💚', dur: 2, cat: 'Magic' },
  teleport: { name: 'Teleport', emoji: '🌀', dur: 1.1, cat: 'Magic' },
  vortex: { name: 'Portal vortex', emoji: '🌌', dur: 2.5, cat: 'Magic' },
  fireworks: { name: 'Fireworks', emoji: '🎆', dur: 3, cat: 'Fun' },
  sweat: { name: 'Sweat drops', emoji: '💦', dur: 1.2, cat: 'Emotion' },
  lightbulb: { name: 'Idea bulb', emoji: '💡', dur: 1.6, cat: 'Emotion' },
  gloom: { name: 'Gloom cloud', emoji: '🌧️', dur: 2.5, cat: 'Emotion' },
  lensflare: { name: 'Lens flare', emoji: '🌟', dur: 2, cat: 'Light', screen: true },
};

// p: 0..1 progress, lt: seconds into effect, (x,y) world position
export function drawEffect(ctx, type, p, lt, x, y, s = 1, dir = 1) {
  const R = seeded(type.length * 31 + 7);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const fadeOut = p > 0.8 ? (1 - p) / 0.2 : 1;
  switch (type) {
    case 'sparkle':
      for (let i = 0; i < 16; i++) { const a = R() * 7, sp = 40 + R() * 90; const k = (p * 1.3 + R() * 0.3) % 1; ctx.globalAlpha = (1 - k) * fadeOut; ctx.fillStyle = ['#ffe27a', '#b9a6ff', '#7fe3ff', '#ffffff'][i % 4]; star(ctx, Math.cos(a) * sp * k, Math.sin(a) * sp * k - 20 * k, 6 + R() * 6); ctx.fill(); }
      break;
    case 'fire':
      ctx.globalAlpha = Math.min(1, p * 5) * fadeOut; for (let i = -2; i <= 2; i++) drawFlame(ctx, i * 18, 0, 28 + Math.abs(2 - Math.abs(i)) * 10, lt + i);
      break;
    case 'fireball': {
      const len = 260 * Math.min(1, p * 2.5);
      for (let i = 0; i < 26; i++) { const k = i / 26; const px = dir * len * k; const py = Math.sin(lt * 20 + i) * 6 * k; ctx.globalAlpha = fadeOut * (0.9 - k * 0.4); ctx.fillStyle = ['#fff0a8', '#ffa21f', '#ff5a1f'][i % 3]; ctx.beginPath(); ctx.arc(px, py, 10 + k * 34, 0, 7); ctx.fill(); }
      break; }
    case 'smoke':
      for (let i = 0; i < 9; i++) { const a = R() * 7; const k = p; ctx.globalAlpha = (1 - k) * 0.7; ctx.fillStyle = '#d9dbe2'; ctx.beginPath(); ctx.arc(Math.cos(a) * 60 * k, Math.sin(a) * 40 * k - 50 * k, 20 + 30 * k, 0, 7); ctx.fill(); }
      break;
    case 'explosion': {
      const r = 30 + 170 * ease(p);
      ctx.globalAlpha = 1 - p;
      const g = ctx.createRadialGradient(0, 0, 5, 0, 0, r); g.addColorStop(0, '#fffbe0'); g.addColorStop(0.4, '#ffb030'); g.addColorStop(0.75, '#ff4d1f'); g.addColorStop(1, 'rgba(80,30,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 7 + R(); ctx.fillStyle = '#5a4a40'; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1, 6, 0, 7); ctx.fill(); }
      break; }
    case 'lightning': {
      if ((lt * 12) % 2 > 1.2) break;
      ctx.strokeStyle = '#fffbd1'; ctx.shadowColor = '#bfe3ff'; ctx.shadowBlur = 20; ctx.lineWidth = 6;
      ctx.beginPath(); let px = 0, py = -700; ctx.moveTo(px, py); while (py < 0) { px += (R() - 0.5) * 80; py += 50 + R() * 60; ctx.lineTo(px, Math.min(0, py)); } ctx.stroke();
      break; }
    case 'hearts':
      for (let i = 0; i < 7; i++) { const k = (p + i / 7) % 1; ctx.globalAlpha = (1 - k) * fadeOut; ctx.fillStyle = i % 2 ? '#ff4f7b' : '#ff8fb0'; heart(ctx, Math.sin(k * 6 + i) * 30 + (i - 3) * 12, -k * 140, 10 + (i % 3) * 3); ctx.fill(); }
      break;
    case 'confetti':
      for (let i = 0; i < 60; i++) { const sx = (R() - 0.5) * 900, k = (p * 1.2 + R() * 0.4) % 1.2; ctx.save(); ctx.translate(sx + Math.sin(lt * 3 + i) * 20, -600 + k * 800); ctx.rotate(lt * 5 + i); ctx.fillStyle = ['#ff4f7b', '#ffd54a', '#4fa3ff', '#4ade80', '#a78bfa'][i % 5]; ctx.globalAlpha = fadeOut; ctx.fillRect(-5, -3, 10, 6); ctx.restore(); }
      break;
    case 'zzz':
      ctx.fillStyle = '#e9eefc'; ctx.strokeStyle = '#3a4060'; ctx.lineWidth = 3; ctx.font = '800 34px system-ui';
      for (let i = 0; i < 3; i++) { const k = ((lt * 0.5 + i / 3) % 1); ctx.globalAlpha = 1 - k; ctx.font = `800 ${22 + i * 8}px system-ui`; ctx.strokeText('Z', 20 + k * 50, -k * 90); ctx.fillText('Z', 20 + k * 50, -k * 90); }
      break;
    case 'exclaim': case 'question': case 'anger': {
      const pop = Math.min(1, p * 6); ctx.scale(pop, pop); ctx.globalAlpha = fadeOut;
      ctx.font = '900 64px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = '#1d1b26';
      const ch = type === 'exclaim' ? '!' : type === 'question' ? '?' : '#';
      ctx.fillStyle = type === 'anger' ? '#ff3b3b' : '#ffd54a'; ctx.strokeText(ch, 0, Math.sin(lt * 10) * 3); ctx.fillText(ch, 0, Math.sin(lt * 10) * 3);
      break; }
    case 'notes':
      ctx.font = '800 32px system-ui'; for (let i = 0; i < 4; i++) { const k = (lt * 0.4 + i / 4) % 1; ctx.globalAlpha = (1 - k) * fadeOut; ctx.fillStyle = ['#8b5cf6', '#ec4899', '#0ea5e9', '#f59e0b'][i]; ctx.fillText(i % 2 ? '♪' : '♫', Math.sin(k * 6 + i) * 30 + 20, -k * 120); }
      break;
    case 'dizzy':
      for (let i = 0; i < 4; i++) { const a = lt * 5 + (i / 4) * Math.PI * 2; ctx.fillStyle = '#ffd54a'; star(ctx, Math.cos(a) * 40, Math.sin(a) * 12, 9); ctx.globalAlpha = fadeOut; ctx.fill(); }
      break;
    case 'speed':
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) { const y = -200 + i * 26, l = 60 + R() * 80; const x0 = -dir * (60 + ((lt * 600 + R() * 200) % 200)); ctx.globalAlpha = fadeOut * 0.8; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 - dir * l, y); ctx.stroke(); }
      break;
    case 'shockwave':
      ctx.strokeStyle = rgba('#ffffff', 1 - p); ctx.lineWidth = 10 * (1 - p) + 2; ctx.beginPath(); ctx.ellipse(0, 0, 40 + 300 * p, 12 + 70 * p, 0, 0, 7); ctx.stroke();
      break;
    case 'glow': {
      const g = ctx.createRadialGradient(0, -100, 10, 0, -100, 180); g.addColorStop(0, rgba('#fff3a8', 0.55 * fadeOut * Math.min(1, p * 4))); g.addColorStop(1, 'rgba(255,240,160,0)');
      ctx.fillStyle = g; ctx.fillRect(-200, -300, 400, 400); break; }
    case 'rainbow':
      ctx.globalAlpha = Math.min(1, p * 3) * fadeOut * 0.75;
      ['#ff4f4f', '#ffa53a', '#ffe14a', '#4ade80', '#38bdf8', '#8b5cf6'].forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(0, 0, 420 - i * 16, Math.PI, 0); ctx.stroke(); });
      break;
    case 'impact': {
      const k = ease(p);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,240,200,${(1 - p) * 0.9})`; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = (i % 2 ? 30 : 90) * (0.4 + k); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = `rgba(255,255,255,${1 - p})`; ctx.lineWidth = 6 * (1 - p); ctx.beginPath(); ctx.arc(0, 0, 40 + k * 90, 0, 7); ctx.stroke();
      break;
    }
    case 'slashfx': {
      const k = ease(Math.min(1, p * 1.6));
      ctx.scale(dir, 1); ctx.globalAlpha = 1 - p;
      ctx.beginPath(); ctx.arc(-10, -10, 90, -1.9, -1.9 + 2.6 * k); ctx.arc(-10, -10, 70, -1.9 + 2.6 * k, -1.9, true); ctx.closePath();
      const g = ctx.createLinearGradient(-90, -90, 90, 60); g.addColorStop(0, 'rgba(160,220,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.95)'); ctx.fillStyle = g; ctx.fill();
      break;
    }
    case 'focuslines':
      ctx.globalAlpha = fadeOut * 0.8; ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 46; i++) { const a = R() * 7 + Math.floor(lt * 12) * 0.37, r0 = 160 + R() * 80; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a + 0.012) * 900, Math.sin(a + 0.012) * 900); ctx.lineTo(Math.cos(a - 0.012) * 900, Math.sin(a - 0.012) * 900); ctx.fill(); }
      break;
    case 'flash': ctx.restore(); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(255,255,255,${(1 - p) * 0.9})`; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); break;
    case 'dust':
      for (let i = 0; i < 12; i++) { const a = Math.PI + R() * Math.PI, sp = 30 + R() * 80; ctx.globalAlpha = (1 - p) * 0.7; ctx.fillStyle = '#d8ccb8'; ctx.beginPath(); ctx.arc(Math.cos(a) * sp * ease(p) * 1.3, Math.sin(a) * sp * ease(p) * 0.4, 14 + p * 30 * R(), 0, 7); ctx.fill(); }
      break;
    case 'splash':
      for (let i = 0; i < 18; i++) { const a = -Math.PI * (0.15 + R() * 0.7), v = 120 + R() * 160; const x = Math.cos(a) * v * p, y = Math.sin(a) * v * p + 300 * p * p; ctx.globalAlpha = 1 - p; ctx.fillStyle = i % 2 ? '#9fd8ff' : '#e8f7ff'; ctx.beginPath(); ctx.arc(x, y, 5 + R() * 5, 0, 7); ctx.fill(); }
      break;
    case 'meteor': {
      const k = Math.min(1, p * 1.5);
      if (k < 1) { const x = 600 * (1 - k), y = -700 * (1 - k); ctx.save(); ctx.translate(x, y); ctx.rotate(-0.86); const g = ctx.createLinearGradient(0, 0, 400, 0); g.addColorStop(0, 'rgba(255,220,140,1)'); g.addColorStop(1, 'rgba(255,90,40,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(400, 0); ctx.lineTo(0, 18); ctx.fill(); ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill(); ctx.restore(); }
      else { const q = (p - 0.66) / 0.34; ctx.globalAlpha = 1 - q; const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 260 * ease(q)); g.addColorStop(0, '#fff3c0'); g.addColorStop(0.4, 'rgba(255,140,50,.9)'); g.addColorStop(1, 'rgba(120,40,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 260 * ease(q) + 10, 0, 7); ctx.fill(); }
      break;
    }
    case 'beam': {
      ctx.scale(dir, 1); const w = 30 * (1 - Math.abs(p - 0.5) * 1.6) + 4; const L = 1400 * Math.min(1, p * 4);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, -w, 0, w); g.addColorStop(0, 'rgba(80,200,255,0)'); g.addColorStop(0.5, 'rgba(220,250,255,1)'); g.addColorStop(1, 'rgba(80,200,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, -w * 1.5, L, w * 3); ctx.fillStyle = 'rgba(200,240,255,.8)'; ctx.beginPath(); ctx.arc(0, 0, w * 1.6, 0, 7); ctx.fill();
      break;
    }
    case 'magiccircle': {
      ctx.scale(1, 0.32); ctx.globalAlpha = Math.min(1, p * 4) * fadeOut; ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#9fe8ff'; ctx.shadowColor = '#7cf3ff'; ctx.shadowBlur = 16; ctx.lineWidth = 4;
      ctx.rotate(lt * 0.8); for (const r of [130, 105]) { ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); }
      star(ctx, 0, 0, 100); ctx.stroke(); ctx.rotate(-lt * 1.6); ctx.lineWidth = 2; for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.strokeRect(112, -5, 10, 10); }
      break;
    }
    case 'heal':
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 18; i++) { const x = (R() - 0.5) * 120, k = (p * 1.4 + R()) % 1; ctx.globalAlpha = (1 - k) * fadeOut; ctx.fillStyle = '#8affb0'; ctx.save(); ctx.translate(x, -k * 180); ctx.fillRect(-2, -7, 4, 14); ctx.fillRect(-7, -2, 14, 4); ctx.restore(); }
      { const g = ctx.createRadialGradient(0, -80, 10, 0, -80, 150); g.addColorStop(0, `rgba(140,255,180,${0.35 * fadeOut})`); g.addColorStop(1, 'rgba(140,255,180,0)'); ctx.fillStyle = g; ctx.globalAlpha = 1; ctx.fillRect(-150, -230, 300, 300); }
      break;
    case 'teleport':
      ctx.globalCompositeOperation = 'lighter';
      { const w = 70 * Math.sin(p * Math.PI); const g = ctx.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, 'rgba(160,120,255,0)'); g.addColorStop(0.5, 'rgba(230,220,255,.9)'); g.addColorStop(1, 'rgba(160,120,255,0)'); ctx.fillStyle = g; ctx.fillRect(-w, -900, w * 2, 900); }
      for (let i = 0; i < 20; i++) { ctx.globalAlpha = 1 - p; ctx.fillStyle = '#d9ccff'; ctx.fillRect((R() - 0.5) * 120, -R() * 260 - p * 120, 3, 10); }
      break;
    case 'vortex':
      ctx.globalAlpha = Math.min(1, p * 3) * fadeOut;
      for (let i = 0; i < 6; i++) { ctx.strokeStyle = ['#8b5cf6', '#ec4899', '#38bdf8', '#a78bfa', '#f0abfc', '#22d3ee'][i]; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(0, -130, 90 - i * 13, 130 - i * 19, 0, lt * (2 + i * 0.4), lt * (2 + i * 0.4) + 4.6); ctx.stroke(); }
      { const g = ctx.createRadialGradient(0, -130, 5, 0, -130, 120); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(140,90,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -130, 80, 120, 0, 0, 7); ctx.fill(); }
      break;
    case 'fireworks':
      ctx.globalCompositeOperation = 'lighter';
      for (let b = 0; b < 4; b++) { const t0 = b * 0.2, q = (p - t0) / 0.55; if (q < 0 || q > 1) continue; const cx = (b - 1.5) * 170, cy = -420 - (b % 2) * 90; const col = ['#ff5b8a', '#ffd54a', '#7cf3ff', '#a78bfa'][b]; for (let i = 0; i < 26; i++) { const a = (i / 26) * 7, r = 130 * ease(q); ctx.globalAlpha = 1 - q; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r + q * q * 40, 3.2, 0, 7); ctx.fill(); } }
      break;
    case 'sweat':
      for (let i = 0; i < 3; i++) { const k = (p * 2 + i * 0.3) % 1; ctx.globalAlpha = 1 - k; ctx.fillStyle = '#9fd8ff'; ctx.save(); ctx.translate(40 + i * 14, -40 + k * 40 - i * 10); ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(8, 2, 0, 6); ctx.quadraticCurveTo(-8, 2, 0, -10); ctx.fill(); ctx.restore(); }
      break;
    case 'lightbulb': {
      const k = Math.min(1, p * 5); ctx.translate(0, -60 - k * 20); ctx.scale(k, k);
      ctx.shadowColor = '#ffe873'; ctx.shadowBlur = 30; ctx.fillStyle = '#ffe873'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#9aa6b8'; ctx.fillRect(-9, 18, 18, 12);
      ctx.strokeStyle = '#ffe873'; ctx.lineWidth = 4; for (let i = 0; i < 8; i++) { const a = i * 0.785; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 32, Math.sin(a) * 32); ctx.lineTo(Math.cos(a) * 44, Math.sin(a) * 44); ctx.stroke(); }
      break;
    }
    case 'gloom':
      ctx.globalAlpha = Math.min(1, p * 4) * fadeOut; ctx.translate(0, -150);
      ctx.fillStyle = '#5b6070'; for (const [x, y, r] of [[-30, 0, 28], [0, -14, 34], [30, 0, 26]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
      ctx.strokeStyle = '#8fb8ff'; ctx.lineWidth = 2; for (let i = 0; i < 6; i++) { const y = ((lt * 140 + i * 25) % 90) + 20; ctx.beginPath(); ctx.moveTo(-36 + i * 14, y); ctx.lineTo(-40 + i * 14, y + 10); ctx.stroke(); }
      break;
    case 'lensflare': ctx.restore(); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; { const W = ctx.canvas.width, H = ctx.canvas.height, sx = W * (0.75 - p * 0.1), sy = H * 0.18; const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, W * 0.25); g.addColorStop(0, `rgba(255,250,220,${0.8 * fadeOut})`); g.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); [0.3, 0.55, 0.8, 1.1].forEach((k, i) => { const x = sx + (W / 2 - sx) * k * 2, y = sy + (H / 2 - sy) * k * 2; ctx.fillStyle = `rgba(${['160,200,255', '255,180,120', '200,255,200', '255,160,220'][i]},${0.18 * fadeOut})`; ctx.beginPath(); ctx.arc(x, y, 20 + i * 18, 0, 7); ctx.fill(); }); } break;
  }
  ctx.restore();
}
function ease(p) { return 1 - Math.pow(1 - p, 3); }

// ---------------- weather (screen space) ----------------
export function drawWeather(ctx, w, W, H, t, amb = false) {
  if (!w || w === 'none') return;
  const R = seeded(w);
  ctx.save();
  switch (w) {
    case 'rain': case 'storm':
      ctx.fillStyle = 'rgba(30,40,70,.18)'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(200,220,255,.55)'; ctx.lineWidth = 2;
      for (let i = 0; i < 140; i++) { const x = (R() * W * 1.2 + t * 60) % (W * 1.2) - W * 0.1; const y = (R() * H + t * (900 + R() * 300)) % (H + 40) - 20; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 22); ctx.stroke(); }
      if (w === 'storm') { const f = (t % 5.3); if (f < 0.12 || (f > 0.2 && f < 0.28)) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(0, 0, W, H); } }
      break;
    case 'snow': case 'blizzard':
      if (w === 'blizzard') { ctx.fillStyle = 'rgba(220,230,250,.22)'; ctx.fillRect(-W, -H, W * 3, H * 3); }
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      for (let i = 0; i < (w === 'blizzard' ? 260 : amb ? 70 : 110); i++) { const s = 1.5 + R() * 3.5; const x = (R() * W + Math.sin(t + i) * 20 + t * (w === 'blizzard' ? 420 : 15)) % W; const y = (R() * H + t * (40 + s * 20)) % (H + 10); ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill(); }
      break;
    case 'fog':
      for (let i = 0; i < 5; i++) { const y = H * (0.5 + i * 0.1); const x = ((t * (10 + i * 6)) % W); const g = ctx.createLinearGradient(0, y - 80, 0, y + 80); g.addColorStop(0, 'rgba(210,220,235,0)'); g.addColorStop(0.5, 'rgba(210,220,235,.22)'); g.addColorStop(1, 'rgba(210,220,235,0)'); ctx.fillStyle = g; ctx.fillRect(x - W, y - 80, W * 2, 160); }
      break;
    case 'leaves': case 'petals':
      for (let i = 0; i < 26; i++) { const x = (R() * W * 1.3 + t * 40) % (W * 1.3) - W * 0.15; const y = (R() * H + t * (50 + R() * 40)) % (H + 20); ctx.save(); ctx.translate(x + Math.sin(t * 2 + i) * 25, y); ctx.rotate(t * 2 + i); ctx.fillStyle = w === 'petals' ? ['#ffc0d9', '#ff9ec4'][i % 2] : ['#e0892f', '#c9542a', '#e8b33a'][i % 3]; ctx.beginPath(); ctx.ellipse(0, 0, 8, 4, 0, 0, 7); ctx.fill(); ctx.restore(); }
      break;
    case 'fireflies':
      for (let i = 0; i < 30; i++) { const x = R() * W + Math.sin(t * 0.7 + i) * 40; const y = H * 0.4 + R() * H * 0.5 + Math.cos(t * 0.9 + i) * 30; const a = 0.3 + 0.7 * Math.abs(Math.sin(t * 2 + i)); const g = ctx.createRadialGradient(x, y, 0, x, y, 12); g.addColorStop(0, rgba('#fff7a0', a)); g.addColorStop(1, 'rgba(255,247,160,0)'); ctx.fillStyle = g; ctx.fillRect(x - 12, y - 12, 24, 24); }
      break;
    case 'stars': case 'twinkle':
      if (w === 'stars') { drawStars(ctx, W, H * 0.5, t, 80); break; }
      for (let i = 0; i < 40; i++) { const x = R() * W, y = R() * H * 0.6, a = Math.max(0, Math.sin(t * (1 + R() * 2) + i * 3)); if (a < 0.6) continue; ctx.globalAlpha = (a - 0.6) * 2.5; ctx.fillStyle = '#ffffff'; star(ctx, x, y, 2 + R() * 4); ctx.fill(); }
      break;
    case 'mist': case 'clouds':
      for (let i = 0; i < 6; i++) { const y = w === 'mist' ? H * (0.45 + i * 0.08) : H * (0.08 + i * 0.07); const x = ((t * (8 + i * 5) + R() * W) % (W * 1.6)) - W * 0.3; const g = ctx.createRadialGradient(x, y, 10, x, y, W * 0.28); g.addColorStop(0, `rgba(255,255,255,${w === 'mist' ? 0.22 : 0.14})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(x - W * 0.3, y - W * 0.3, W * 0.6, W * 0.6); }
      break;
    case 'wind':
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let i = 0; i < 14; i++) { const y = R() * H * 0.8; const x = ((t * 700 + R() * W * 2) % (W * 2)) - W * 0.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 60, y - 10, x + 120, y + 10, x + 200, y - 4 + Math.sin(t * 3 + i) * 6); ctx.stroke(); }
      for (let i = 0; i < 16; i++) { const x = ((t * 500 + R() * W * 2) % (W * 1.6)) - W * 0.3; const y = H * 0.3 + R() * H * 0.6 + Math.sin(t * 4 + i) * 20; ctx.save(); ctx.translate(x, y); ctx.rotate(t * 6 + i); ctx.fillStyle = ['#7fae4f', '#e0892f'][i % 2]; ctx.beginPath(); ctx.ellipse(0, 0, 7, 3, 0, 0, 7); ctx.fill(); ctx.restore(); }
      break;
    case 'aurora':
      ctx.globalCompositeOperation = 'lighter';
      for (let b = 0; b < 3; b++) { ctx.beginPath(); const base = H * (0.12 + b * 0.07); ctx.moveTo(0, base); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, base + Math.sin(x * 0.008 + t * 0.6 + b) * 30 + Math.sin(x * 0.02 - t + b * 2) * 10); ctx.lineTo(W, base + 160); ctx.lineTo(0, base + 160); ctx.closePath(); const g = ctx.createLinearGradient(0, base, 0, base + 160); g.addColorStop(0, `rgba(${b === 1 ? '160,90,255' : '60,255,170'},.28)`); g.addColorStop(1, 'rgba(60,255,170,0)'); ctx.fillStyle = g; ctx.fill(); }
      break;
    case 'embers':
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 60; i++) { const x = (R() * W + Math.sin(t + i) * 30) % W; const y = H - ((R() * H + t * (40 + R() * 60)) % (H * 1.1)); const a = 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i)); ctx.fillStyle = `rgba(255,${120 + (i % 5) * 20},40,${a})`; ctx.beginPath(); ctx.arc(x, y, 1.5 + R() * 2.5, 0, 7); ctx.fill(); }
      break;
    case 'bubbles':
      drawBubbles(ctx, W, H, t, 40);
      ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const x = W * (0.15 + i * 0.18) + Math.sin(t * 0.4 + i) * 30; const g = ctx.createLinearGradient(x, 0, x + 120, H); g.addColorStop(0, 'rgba(180,240,255,.16)'); g.addColorStop(1, 'rgba(180,240,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 50, 0); ctx.lineTo(x + 220, H); ctx.lineTo(x + 100, H); ctx.fill(); }
      break;
    case 'rays':
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) { const x = W * (0.1 + i * 0.16); const a = 0.08 + 0.06 * Math.sin(t * 0.8 + i * 1.7); const g = ctx.createLinearGradient(x, 0, x - 200, H); g.addColorStop(0, `rgba(255,240,190,${a})`); g.addColorStop(1, 'rgba(255,240,190,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, -10); ctx.lineTo(x + 70, -10); ctx.lineTo(x - 150, H); ctx.lineTo(x - 320, H); ctx.fill(); }
      for (let i = 0; i < 26; i++) { const x = (R() * W + Math.sin(t * 0.5 + i) * 30) % W, y = (R() * H + Math.cos(t * 0.4 + i) * 20); ctx.fillStyle = `rgba(255,250,210,${0.3 + 0.4 * Math.abs(Math.sin(t + i))})`; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill(); }
      break;
    case 'sparkle':
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 34; i++) { const x = R() * W, y = H * 0.25 + R() * H * 0.7; const a = Math.max(0, Math.sin(t * (1.5 + R() * 2) + i * 2.1)); ctx.globalAlpha = a; ctx.fillStyle = ['#9fe8ff', '#e0b8ff', '#ffffff'][i % 3]; star(ctx, x, y, 2 + a * 4); ctx.fill(); }
      break;
    case 'dust':
      for (let i = 0; i < 40; i++) { const x = ((R() * W * 1.4 + t * (20 + R() * 40)) % (W * 1.4)) - W * 0.2, y = H * 0.35 + R() * H * 0.6 + Math.sin(t + i) * 10; ctx.fillStyle = `rgba(255,230,190,${0.15 + 0.25 * R()})`; ctx.beginPath(); ctx.arc(x, y, 1 + R() * 2.5, 0, 7); ctx.fill(); }
      break;
    case 'glow': {
      const g = ctx.createRadialGradient(W * 0.6, H * 0.55, 10, W * 0.6, H * 0.55, W * 0.7); const a = 0.1 + 0.04 * Math.sin(t * 0.7);
      g.addColorStop(0, `rgba(255,190,120,${a})`); g.addColorStop(1, 'rgba(255,190,120,0)'); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      break;
    }
    case 'neonrain':
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 120; i++) { const x = (R() * W * 1.2 + t * 40) % (W * 1.2) - W * 0.1; const y = (R() * H + t * (800 + R() * 300)) % (H + 40) - 20; ctx.strokeStyle = ['rgba(255,90,220,.5)', 'rgba(90,220,255,.5)', 'rgba(220,220,255,.4)'][i % 3]; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 20); ctx.stroke(); }
      break;
  }
  ctx.restore();
}
export { clamp };
const FXCAT = { sparkle: 'Magic', fire: 'Action', fireball: 'Action', smoke: 'Action', explosion: 'Action', lightning: 'Magic', hearts: 'Emotion', confetti: 'Fun', zzz: 'Emotion', exclaim: 'Emotion', question: 'Emotion', notes: 'Fun', dizzy: 'Emotion', anger: 'Emotion', speed: 'Action', shockwave: 'Action', glow: 'Magic', rainbow: 'Fun' };
for (const k in EFFECTS) EFFECTS[k].cat = EFFECTS[k].cat || FXCAT[k] || 'Fun';
export const FX_CATS = ['Action', 'Magic', 'Emotion', 'Nature', 'Light', 'Fun'];
