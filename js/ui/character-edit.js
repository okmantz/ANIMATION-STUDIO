// Character Studio: build or customize a character, including rig proportions and voice.
import { App, go } from '../app.js';
import { Library, Projects } from '../store.js';
import { CHARACTERS, SKINS, HAIR_COLORS, CLOTH_COLORS, newCharacterTemplate } from '../characters.js';
import { HAIR, HATS, ITEMS, EXPRESSIONS, EXPR_EMOJI, DEFAULT_RIG, REST, TOPS, BOTTOMS, SHOES, BACKS, ACCESSORIES } from '../rig.js';
import { MOTIONS } from '../motions.js';
import { Voice } from '../audio.js';
import { VOICE_PRESETS, VOICE_BY_ID } from '../director.js';
import { icon, toast, seg, swatches, slider, bindControls, promptBox } from './kit.js';
import { esc, clone, fileToDataURL, debounce } from '../util.js';
import { drawCharStage, saveWithThumb } from './common.js';
import { drawHandles, pickJoint, dragJoint } from './poser.js';

const cap = (s) => (s[0].toUpperCase() + s.slice(1)).replace(/([a-z])([A-Z])/g, '$1 $2');
const chips = (act, list, cur) => `<div class="chips wrap">${list.map((h) => `<button class="chip sm ${cur === h ? 'on' : ''}" data-a="${act}" data-v="${h}">${cap(h)}</button>`).join('')}</div>`;
const PREVIEW_MOTIONS = ['idle', 'walk', 'run', 'wave', 'talk', 'dance', 'jump', 'punch', 'cheer', 'sneak', 'cast', 'slash'];

export default async function (view, [id], q) {
  // Resolve what we're editing
  let ch, libItem = null, mode = 'new', project = null, castMember = null;
  if (id === 'cast' && q.p) {
    project = await Projects.get(q.p); castMember = project?.cast.find((c) => c.id === q.c);
    if (!castMember) { go('/characters'); return; }
    ch = clone(castMember.data); ch.name = castMember.name; mode = 'cast';
  } else if (id === 'new') ch = newCharacterTemplate();
  else {
    libItem = App.chars.find((c) => c.id === id);
    if (libItem) { ch = { ...newCharacterTemplate(), ...clone(libItem.data), name: libItem.name }; mode = 'lib'; }
    else { const p = CHARACTERS.find((c) => c.id === id); if (!p) { go('/characters'); return; } ch = { ...newCharacterTemplate(), ...clone(p), name: p.name }; mode = 'preset'; }
  }
  ch.rig = { ...DEFAULT_RIG, ...(ch.rig || {}) }; ch.voice = { pitch: 1, rate: 1, ...(ch.voice || {}) };
  ch.hat = ch.hat || { style: 'none', color: '#c0392b' }; ch.cape = ch.cape || { on: false, color: '#b3263a' };
  ch.hair = ch.hair || { style: 'short', color: '#3a2a1e' }; ch.eyes = ch.eyes || { style: 'round', color: '#3b2a1e' };
  ch.top = ch.top || { style: 'tshirt', color: '#4f7cff' }; ch.bottom = ch.bottom || { style: 'pants', color: '#2f3446' };
  let tab = 'body', motion = 'idle', expr = 'happy', facing = 1, dirty = false, showRig = false;
  const testPose = { ...REST };

  const backHref = mode === 'cast' ? `#/p/${project.id}/edit?s=${q.s || 0}` : '#/characters';
  view.innerHTML = `<div class="page studio">
    <header class="page-head"><div class="grow"><a class="crumb" href="${backHref}">${icon('left', 16)}${mode === 'cast' ? 'Back to editor' : 'Characters'}</a>
      <h1 contenteditable="true" spellcheck="false" data-name>${esc(ch.name)}</h1>
      <p class="muted">${mode === 'cast' ? `Customizing for “${esc(project.title)}”` : mode === 'preset' ? 'Customizing a copy of a preset' : mode === 'lib' ? 'Your character' : 'New character'}</p></div>
      <div class="head-actions">${mode === 'cast' ? `<button class="btn ghost" data-savelib>${icon('save', 18)}<span class="hide-sm">Also save to library</span></button>` : ''}
      <button class="btn primary" data-save>${icon('check', 18)}${mode === 'cast' ? 'Apply' : 'Save'}</button></div></header>
    <div class="studio-grid">
      <div class="studio-preview card">
        <div class="sp-stage"><canvas></canvas></div>
        <div class="chips scroll" data-motions>${PREVIEW_MOTIONS.map((m) => `<button class="chip sm ${m === motion ? 'on' : ''}" data-m="${m}">${MOTIONS.find((x) => x.id === m)?.icon || ''} ${cap(m)}</button>`).join('')}</div>
        <div class="emoji-row center" data-exprs>${EXPRESSIONS.map((x) => `<button class="${x === expr ? 'on' : ''}" data-e="${x}" title="${x}">${EXPR_EMOJI[x]}</button>`).join('')}</div>
        <div class="row center gap"><button class="btn ghost sm" data-flip>${icon('flip', 15)}Flip</button><button class="btn ghost sm" data-random>${icon('sparkles', 15)}Surprise me</button><button class="btn ghost sm" data-say>${icon('mic', 15)}Hear voice</button></div>
      </div>
      <div class="studio-panel card">
        <div class="tabs scroll" data-tabs>${[['body', 'Body'], ['face', 'Face'], ['hair', 'Hair & hat'], ['outfit', 'Outfit'], ['extras', 'Extras'], ['rig', 'Rig'], ['avatar', 'Custom art'], ['voice', 'Voice']].map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div>
        <div class="panel-body" data-panel></div>
      </div>
    </div></div>`;
  const $ = (s) => view.querySelector(s);
  const cv = $('canvas'); const stage = $('.sp-stage');
  let geo = null; let raf; const t0 = performance.now(); let dragging = null;
  const fit = () => { const r = stage.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); };
  const loop = (now) => {
    const t = (now - t0) / 1000;
    const usePose = showRig && tab === 'rig';
    const g = drawCharStage(cv, ch, usePose ? 'idle' : motion, t, expr, { fill: 0.82, facing, pose: usePose ? testPose : null, dx: motion === 'walk' || motion === 'run' ? 0 : 0 });
    geo = { ...g, facing };
    if (usePose) drawHandles(cv.getContext('2d'), ch, testPose, geo, dragging, Math.min(2, devicePixelRatio || 1));
    raf = requestAnimationFrame(loop);
  };
  addEventListener('resize', fit); fit(); raf = requestAnimationFrame(loop);

  // pose dragging on rig tab
  const px = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * cv.width, ((e.clientY - r.top) / r.height) * cv.height]; };
  let dstart = null;
  cv.addEventListener('pointerdown', (e) => { if (!(showRig && tab === 'rig') || !geo) return; const [x, y] = px(e); const j = pickJoint(ch, testPose, geo, x, y, 26 * Math.min(2, devicePixelRatio || 1)); if (!j) return; dragging = j; const L = [(x - geo.ox) / (geo.s * facing), (y - geo.gy) / geo.s]; dstart = { x: L[0], y: L[1], hipX: testPose.hipX, hipY: testPose.hipY }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (!dragging) return; const [x, y] = px(e); dragJoint(ch, testPose, dragging, x, y, geo, dstart); });
  const up = () => (dragging = null); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  const changed = () => { dirty = true; };
  const panels = {
    body: () => `
      <div class="field"><span>Species</span><div class="tile-grid">${[['human', '🧑', 'Human'], ['robot', '🤖', 'Robot'], ['dragon', '🐉', 'Dragon'], ['cat', '🐱', 'Cat'], ['ghost', '👻', 'Ghost'], ['alien', '👽', 'Alien']].map(([v, e, l]) => `<button class="${(ch.species || 'human') === v ? 'on' : ''}" data-a="species" data-v="${v}"><span>${e}</span>${l}</button>`).join('')}</div></div>
      <div class="field"><span>${ch.species === 'robot' ? 'Metal colour' : ch.species === 'dragon' || ch.species === 'cat' ? 'Body colour' : 'Skin tone'}</span>${swatches('skin', SKINS.concat(['#b8c4d6', '#2f9e5a', '#f5a524', '#eef2ff']), ch.skin)}</div>
      ${ch.species === 'dragon' ? `<div class="field"><span>Belly</span>${swatches('belly', ['#f6e3a1', '#ffd1a1', '#e0f2fe', '#fde68a', '#fecaca'], ch.belly || '#f6e3a1')}</div>` : ''}
      <div class="field"><span>Body presets</span><div class="chips wrap">${[['Child', { height: 0.8, build: 0.9, head: 1.15, arm: 0.9, leg: 0.85, torso: 0.85, shoulders: 0.9 }], ['Teen', { height: 0.92, build: 0.92, head: 1.05, arm: 0.97, leg: 0.97, torso: 0.93, shoulders: 0.95 }], ['Adult', DEFAULT_RIG], ['Strong', { height: 1.05, build: 1.3, head: 0.95, arm: 1.05, leg: 1, torso: 1.05, shoulders: 1.25 }], ['Tall & slim', { height: 1.12, build: 0.82, head: 0.95, arm: 1.08, leg: 1.15, torso: 1.05, shoulders: 0.92 }], ['Chibi', { height: 0.7, build: 1, head: 1.45, arm: 0.75, leg: 0.7, torso: 0.75, shoulders: 0.9 }]].map(([l, r], i) => `<button class="chip sm" data-a="bodypreset" data-v="${i}">${l}</button>`).join('')}</div></div>
      ${slider('rig.height', 'Height', ch.rig.height, 0.6, 1.4, 0.01)}${slider('rig.build', 'Build', ch.rig.build, 0.7, 1.5, 0.01)}
      <div class="field"><span>Gender (for voice & story matching)</span>${seg('gender', [['f', 'Female'], ['m', 'Male'], ['n', 'Neutral']], ch.gender || 'n')}</div>`,
    face: () => `
      <p class="muted small">Eye shape follows the movie's art style (big glossy anime eyes, round cartoon eyes, ink-dot storybook eyes…).</p>
      <div class="field"><span>Eye colour</span>${swatches('eyes.color', ['#3b2a1e', '#2f7bd1', '#3b7a3a', '#6b21a8', '#0ea5e9', '#16a34a', '#a16207', '#111111'], ch.eyes.color || '#3b2a1e')}</div>
      <div class="field"><span>Eyebrows</span>${seg('brows', [['', 'Normal'], ['thick', 'Thick']], ch.brows || '')}</div>
      <div class="field"><span>Head shape</span>${seg('headShape', [['', 'Round'], ['wide', 'Wide'], ['long', 'Long']], ch.headShape || '')}</div>
      <div class="field"><span>Facial hair</span>${chips('beard', ['none', 'stubble', 'mustache', 'goatee', 'beard', 'full', 'wizard'], ch.beard || 'none')}</div>
      <div class="field"><span>Glasses</span>${seg('glasses', [['none', 'None'], ['round', 'Round'], ['square', 'Square'], ['shades', 'Shades']], ch.glasses || 'none')}
      <label class="toggle"><input type="checkbox" data-f="freckles" ${ch.freckles ? 'checked' : ''}/><span></span>Freckles</label>
      <label class="toggle"><input type="checkbox" data-f="blush" ${ch.blush ? 'checked' : ''}/><span></span>Rosy cheeks</label></div>
      <label class="toggle"><input type="checkbox" data-f="blush" ${ch.blush ? 'checked' : ''}/><span></span>Rosy cheeks</label>
      <div class="field"><span>Photo face</span><p class="muted small">Use a photo as this character's face (cropped to a circle). Great for putting yourself or friends in a story.</p>
        <div class="row gap"><label class="btn soft sm">${icon('image', 15)}${ch.headImage ? 'Change photo' : 'Upload photo'}<input type="file" accept="image/*" hidden data-photo/></label>${ch.headImage ? `<button class="btn ghost sm" data-a="nophoto">${icon('x', 15)}Remove</button>` : ''}</div></div>`,
    hair: () => `
      <div class="field"><span>Hairstyle</span><div class="chips wrap">${HAIR.map((h) => `<button class="chip sm ${ch.hair.style === h ? 'on' : ''}" data-a="hair" data-v="${h}">${cap(h)}</button>`).join('')}</div></div>
      <div class="field"><span>Hair colour</span>${swatches('hair.color', HAIR_COLORS, ch.hair.color)}</div>
      <div class="field"><span>Hat</span><div class="chips wrap">${HATS.map((h) => `<button class="chip sm ${(ch.hat.style || 'none') === h ? 'on' : ''}" data-a="hat" data-v="${h}">${cap(h)}</button>`).join('')}</div></div>
      <div class="field"><span>Hat colour</span>${swatches('hat.color', CLOTH_COLORS, ch.hat.color || '#c0392b')}</div>`,
    outfit: () => `
      <div class="field"><span>Top</span><div class="chips wrap">${TOPS.map((h) => `<button class="chip sm ${ch.top.style === h ? 'on' : ''}" data-a="top" data-v="${h}">${cap(h)}</button>`).join('')}</div></div>
      <div class="field"><span>Top colour</span>${swatches('top.color', CLOTH_COLORS, ch.top.color)}</div>
      <div class="field"><span>Accent colour</span>${swatches('top.color2', CLOTH_COLORS, ch.top.color2 || '#ffffff')}</div>
      <div class="field"><span>Pattern</span>${seg('top.pattern', [['', 'Plain'], ['stripes', 'Stripes'], ['star', 'Star']], ch.top.pattern || '')}</div>
      <div class="field"><span>Bottoms</span>${chips('bottom', BOTTOMS, ch.bottom.style)}</div>
      <div class="field"><span>Bottoms colour</span>${swatches('bottom.color', CLOTH_COLORS, ch.bottom.color || '#2f3446')}</div>
      <div class="field"><span>Shoes</span>${swatches('shoes', ['#2a2a33', '#3a2a1e', '#7a5230', '#ffffff', '#e5484d', '#ec4899', '#0ea5e9', '#facc15'], ch.shoes || '#2a2a33')}${chips('shoeStyle', SHOES, ch.shoeStyle || 'shoe')}</div>`,
    extras: () => `
      <div class="field"><span>Holding</span><div class="chips wrap">${ITEMS.map((h) => `<button class="chip sm ${(ch.item || 'none') === h ? 'on' : ''}" data-a="item" data-v="${h}">${cap(h)}</button>`).join('')}</div></div>
      <div class="field"><span>On their back</span>${chips('back', BACKS, ch.back || 'none')}</div>
      <div class="field"><span>Accessories (tap to toggle)</span><div class="chips wrap">${ACCESSORIES.map((h) => `<button class="chip sm ${(ch.acc || []).includes(h) ? 'on' : ''}" data-a="acc" data-v="${h}">${cap(h)}</button>`).join('')}</div></div>
      <label class="toggle"><input type="checkbox" data-f="cape.on" ${ch.cape.on ? 'checked' : ''}/><span></span>Cape</label>
      ${ch.cape.on ? `<div class="field">${swatches('cape.color', CLOTH_COLORS, ch.cape.color)}</div>` : ''}
      <label class="toggle"><input type="checkbox" data-f="wings" ${ch.wings ? 'checked' : ''}/><span></span>Wings (lets them fly)</label>
      ${ch.wings ? `<div class="field">${seg('wingStyle', [['', 'Feathered'], ['fairy', 'Fairy'], ['bat', 'Bat']], ch.wingStyle || '')}${swatches('wingColor', ['#ffffff', '#d9f7ff', '#1f2230', '#facc15', '#ec4899', '#8b5cf6'], ch.wingColor || '#ffffff')}</div>` : ''}
      <label class="toggle"><input type="checkbox" data-f="tail" ${ch.tail ? 'checked' : ''}/><span></span>Tail</label>
      <label class="toggle"><input type="checkbox" data-f="antenna" ${ch.antenna ? 'checked' : ''}/><span></span>Antenna</label>
      <label class="field"><span>Story keywords</span><input class="input" data-f="keywords" value="${esc((ch.keywords || []).join(', '))}" placeholder="e.g. hero, my sister"/><small class="muted">When a story mentions these words, this character is cast automatically.</small></label>`,
    rig: () => `
      <p class="muted small">Adjust the skeleton's proportions. Every motion adapts automatically.</p>
      ${[['head', 'Head size', 0.6, 1.6], ['torso', 'Torso length', 0.6, 1.5], ['shoulders', 'Shoulder width', 0.6, 1.6], ['arm', 'Arm length', 0.6, 1.5], ['leg', 'Leg length', 0.5, 1.5], ['build', 'Limb thickness', 0.7, 1.5], ['height', 'Overall height', 0.6, 1.4]].map(([k, l, a, b]) => slider('rig.' + k, l, ch.rig[k], a, b, 0.01)).join('')}
      <button class="btn ghost sm" data-a="rigreset">${icon('refresh', 14)}Reset proportions</button>
      <div class="field"><span>Pose tester</span><label class="toggle"><input type="checkbox" data-f="__rig" ${showRig ? 'checked' : ''}/><span></span>Show skeleton & drag joints on the preview</label>
      ${showRig ? `<div class="row gap wrap"><button class="btn ghost sm" data-a="poserest">${icon('refresh', 14)}Reset pose</button><a class="btn soft sm" href="#/motions/new">${icon('move', 14)}Make a custom motion</a></div>` : ''}</div>`,
    avatar: () => {
      const sp = ch.sprite || {};
      const slots = [['idle', 'Main pose (required)'], ['talk', 'Talking'], ['walk', 'Walking'], ['run', 'Running'], ['sit', 'Sitting'], ['kneel', 'Kneeling'], ['fall', 'Falling'], ['point', 'Pointing'], ['attack', 'Attacking'], ['scared', 'Scared'], ['sad', 'Sad'], ['angry', 'Angry'], ['happy', 'Happy']];
      return `<p class="muted small">Upload your own full-body character art (PNG with a transparent background, feet at the bottom, facing right). It replaces the drawn character in every scene and is animated with breathing, bobbing and lean. Add extra poses and they're used automatically when the character walks, talks or reacts.</p>
      <div class="sprite-grid">${slots.map(([k, l]) => `<label class="sprite-slot ${sp[k] ? 'has' : ''}">${sp[k] ? `<img src="${sp[k]}" alt=""/>` : icon('upload', 20)}<span>${l}</span><input type="file" accept="image/png,image/webp,image/*" hidden data-sprite="${k}"/>${sp[k] ? `<button class="icon-btn sm" data-a="rmsprite" data-v="${k}" aria-label="Remove">${icon('x', 12)}</button>` : ''}</label>`).join('')}</div>
      ${sp.idle ? `${slider('sprite.scale', 'Size in scene', sp.scale || 1, 0.5, 1.8, 0.01)}${slider('sprite.offsetX', 'Horizontal nudge', sp.offsetX || 0, -0.3, 0.3, 0.01)}
      <label class="toggle"><input type="checkbox" data-f="sprite.facesLeft" ${sp.facesLeft ? 'checked' : ''}/><span></span>My art faces left</label>
      <button class="btn ghost sm danger" data-a="clearsprites">${icon('trash', 14)}Remove custom art</button>` : ''}
      <div class="field"><span>Shadow being</span><label class="toggle"><input type="checkbox" data-f="silhouette" ${ch.silhouette ? 'checked' : ''}/><span></span>Render as a living shadow (black, smoky edges, glowing eyes)</label></div>`;
    },
    voice: () => {
      const voices = 'speechSynthesis' in window ? speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang)) : [];
      const pr = ch.voice.preset || 'auto';
      return `<p class="muted small">This voice reads the character's dialogue in the preview.</p>
      <label class="field"><span>Voice type</span><select class="input" data-f="voice.preset">${VOICE_PRESETS.map((v) => `<option value="${v.id}" ${pr === v.id ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
      ${slider('voice.pitch', 'Pitch', ch.voice.pitch, 0.1, 2, 0.05)}${slider('voice.rate', 'Speed', ch.voice.rate, 0.5, 1.6, 0.05)}
      <label class="field"><span>Browser voice</span><select class="input" data-f="voice.name"><option value="">Automatic</option>${voices.map((v) => `<option ${ch.voice.name === v.name ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
      <button class="btn soft" data-a="test">${icon('mic', 16)}Test voice</button>`;
    },
  };
  const renderPanel = () => { $('[data-panel]').innerHTML = panels[tab](); };
  $('[data-tabs]').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; tab = b.dataset.t; view.querySelectorAll('[data-t]').forEach((x) => x.classList.toggle('on', x === b)); renderPanel(); };
  $('[data-motions]').onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; motion = b.dataset.m; view.querySelectorAll('[data-m]').forEach((x) => x.classList.toggle('on', x === b)); };
  $('[data-exprs]').onclick = (e) => { const b = e.target.closest('[data-e]'); if (!b) return; expr = b.dataset.e; view.querySelectorAll('[data-e]').forEach((x) => x.classList.toggle('on', x === b)); };
  $('[data-flip]').onclick = () => (facing *= -1);
  $('[data-say]').onclick = () => Voice.speak(`Hi! I'm ${ch.name}.`, { ...ch.voice, voiceName: ch.voice.name, key: 'test:' + ch.name, gender: (VOICE_BY_ID[ch.voice.preset] || {}).gender });
  $('[data-random]').onclick = () => {
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    if (ch.species === 'human' || !ch.species) { ch.skin = pick(SKINS.slice(0, 8)); ch.hair.style = pick(HAIR); ch.hair.color = pick(HAIR_COLORS); }
    ch.top.style = pick(['tshirt', 'longsleeve', 'hoodie', 'sweater', 'cardigan', 'plaid', 'jacket', 'leather', 'blazer', 'vest', 'jersey', 'overalls']); ch.shoeStyle = pick(['sneaker', 'shoe', 'boot']); ch.top.color = pick(CLOTH_COLORS); ch.top.color2 = pick(CLOTH_COLORS); ch.bottom.style = pick(['pants', 'jeans', 'cargo', 'shorts', 'skirt', 'pleated', 'leggings']); ch.bottom.color = pick(CLOTH_COLORS);
    ch.hat.style = Math.random() < 0.6 ? 'none' : pick(HATS); ch.hat.color = pick(CLOTH_COLORS); ch.glasses = Math.random() < 0.8 ? 'none' : pick(['round', 'square', 'shades']);
    changed(); renderPanel();
  };
  const nameEl = $('[data-name]'); nameEl.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); nameEl.blur(); } }; nameEl.oninput = () => { ch.name = nameEl.textContent.trim(); changed(); };

  const panel = $('[data-panel]');
  bindControls(panel, (key, v) => {
    if (key === '__rig') { showRig = v; renderPanel(); return; }
    if (key === 'keywords') { ch.keywords = v.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean); changed(); return; }
    if (key === 'voice.preset') { const P = VOICE_BY_ID[v] || {}; ch.voice = { ...ch.voice, preset: v }; if (P.pitch != null) { ch.voice.pitch = P.pitch; ch.voice.rate = P.rate; } changed(); renderPanel(); return; }
    if (key.startsWith('sprite.')) { ch.sprite = ch.sprite || {}; ch.sprite[key.slice(7)] = v; changed(); return; }
    if (key === 'cape.on' || key === 'wings') { if (key === 'wings') ch.wings = v; else ch.cape.on = v; changed(); renderPanel(); return; }
    const parts = key.split('.');
    if (parts.length === 2) { ch[parts[0]] = ch[parts[0]] || {}; ch[parts[0]][parts[1]] = v; } else ch[key] = v;
    changed();
  });
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return; const v = b.dataset.v;
    switch (b.dataset.a) {
      case 'species': ch.species = v; if (v === 'robot') ch.skin = '#b8c4d6'; if (v === 'dragon') { ch.skin = '#2f9e5a'; ch.belly = ch.belly || '#f6e3a1'; } if (v === 'cat') ch.skin = '#f5a524'; if (v === 'ghost') ch.skin = '#eef2ff'; if (v === 'alien') ch.skin = '#8fd16a'; renderPanel(); break;
      case 'bodypreset': { const presets = [{ height: 0.8, build: 0.9, head: 1.15, arm: 0.9, leg: 0.85, torso: 0.85, shoulders: 0.9 }, { height: 0.92, build: 0.92, head: 1.05, arm: 0.97, leg: 0.97, torso: 0.93, shoulders: 0.95 }, DEFAULT_RIG, { height: 1.05, build: 1.3, head: 0.95, arm: 1.05, leg: 1, torso: 1.05, shoulders: 1.25 }, { height: 1.12, build: 0.82, head: 0.95, arm: 1.08, leg: 1.15, torso: 1.05, shoulders: 0.92 }, { height: 0.7, build: 1, head: 1.45, arm: 0.75, leg: 0.7, torso: 0.75, shoulders: 0.9 }]; ch.rig = { ...presets[+v] }; renderPanel(); break; }
      case 'hair': ch.hair.style = v; break;
      case 'hat': ch.hat.style = v; break;
      case 'top': ch.top.style = v; if (['dress', 'robe', 'spacesuit', 'onesie', 'hero'].includes(v)) ch.bottom.style = 'none'; else if (ch.bottom.style === 'none') ch.bottom.style = 'pants'; break;
      case 'item': ch.item = v; break;
      case 'bottom': ch.bottom.style = v; break;
      case 'shoeStyle': ch.shoeStyle = v; break;
      case 'back': ch.back = v; break;
      case 'beard': ch.beard = v === 'none' ? null : v; break;
      case 'acc': { ch.acc = ch.acc || []; const i = ch.acc.indexOf(v); if (i >= 0) ch.acc.splice(i, 1); else ch.acc.push(v); b.classList.toggle('on', i < 0); changed(); return; }
      case 'nophoto': delete ch.headImage; renderPanel(); break;
      case 'rmsprite': e.preventDefault(); if (ch.sprite) delete ch.sprite[v]; if (ch.sprite && !ch.sprite.idle) delete ch.sprite; renderPanel(); break;
      case 'clearsprites': delete ch.sprite; renderPanel(); break;
      case 'rigreset': ch.rig = { ...DEFAULT_RIG }; renderPanel(); break;
      case 'poserest': Object.assign(testPose, REST); break;
      case 'test': Voice.reset(); Voice.speak(`Hello, my name is ${ch.name}. Nice to meet you!`, { ...ch.voice, voiceName: ch.voice.name, key: 'test:' + ch.name, gender: (VOICE_BY_ID[ch.voice.preset] || {}).gender }); return;
      default: return;
    }
    if (b.closest('.chips,.tile-grid')) b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    changed();
  });
  panel.addEventListener('change', async (e) => {
    if (e.target.matches('[data-sprite]')) {
      const f = e.target.files[0]; if (!f) return; const k = e.target.dataset.sprite;
      ch.sprite = ch.sprite || {}; ch.sprite[k] = await fileToDataURL(f, 1400, 'image/png');
      changed(); renderPanel(); toast(k === 'idle' ? 'Custom art added — it now plays in every scene' : 'Pose added', 'ok'); return;
    }
    if (!e.target.matches('[data-photo]')) return; const f = e.target.files[0]; if (!f) return;
    ch.headImage = await fileToDataURL(f, 320); changed(); renderPanel(); toast('Photo face added', 'ok');
  });
  if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => tab === 'voice' && renderPanel();
  renderPanel();

  const doSave = async () => {
    ch.name = (ch.name || '').trim() || 'Unnamed';
    const data = clone(ch); delete data.preset; data.custom = true;
    if (mode === 'cast') {
      castMember.data = data; castMember.name = ch.name; await saveWithThumb(project); dirty = false;
      toast('Character updated', 'ok'); location.hash = backHref.slice(1); return;
    }
    const item = await Library.save('character', { id: mode === 'lib' ? libItem.id : undefined, name: ch.name, data });
    await App.loadLibrary(); dirty = false; toast('Saved to your characters', 'ok');
    if (mode !== 'lib') go('/characters/' + item.id);
  };
  $('[data-save]').onclick = doSave;
  const sl = $('[data-savelib]'); if (sl) sl.onclick = async () => { const data = clone(ch); delete data.preset; await Library.save('character', { name: ch.name, data }); await App.loadLibrary(); toast(`${ch.name} saved to your library`, 'ok'); };
  const onUnload = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
  addEventListener('beforeunload', onUnload);
  return () => { cancelAnimationFrame(raf); removeEventListener('resize', fit); removeEventListener('beforeunload', onUnload); if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = null; if (dirty) toast('Unsaved character changes were discarded'); };
}
