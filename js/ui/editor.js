// The animation editor: stage, scenes, timeline and inspector.
import { App, go } from '../app.js';
import { Projects } from '../store.js';
import { icon, toast, sheet, modal, confirmBox, promptBox, seg, slider, bindControls, el } from './kit.js';
import { esc, fmtTime, clone, uid, debounce, clamp } from '../util.js';
import { Player, audio } from '../player.js';
import { worldSize, sceneDuration, autoDuration, hitTest, SHOTS, TRANSITIONS, FILTERS, evalActor, castMember, sceneTransition } from '../engine.js';
import { MOTIONS, getMotion } from '../motions.js';
import { LOC_BY_ID, TIMES, WEATHER, EFFECTS, PROPS, GROUND, PROP_CATS, FX_CATS } from '../world.js';
import { EXPRESSIONS, EXPR_EMOJI } from '../rig.js';
import { THEMES, AMBIENCES } from '../audio.js';
import { sceneThumb, saveWithThumb, blankScene, charThumb } from './common.js';
import { openExport, openSettings, openPreview } from './project-ui.js';
import { pickLocation, fromText } from './board.js';
import { pickCharacter } from './create.js';

const ROW_H = 46;

export default async function (view, [id], q) {
  const project = await Projects.get(id);
  if (!project) { view.innerHTML = `<div class="empty"><h2>Animation not found</h2><a class="btn primary" href="#/">Go home</a></div>`; return; }
  let si = clamp(parseInt(q.s || '0', 10) || 0, 0, project.scenes.length - 1);
  let sel = null; // {kind, id}
  let pps = innerWidth < 760 ? 54 : 80;
  const undo = [], redo = []; let snap = JSON.stringify(project); let lastKey = null, lastAt = 0;
  const scene = () => project.scenes[si];
  const mobile = () => innerWidth < 900;

  view.innerHTML = `
  <div class="editor">
    <header class="ed-top">
      <a class="icon-btn" href="#/p/${project.id}" title="Back to storyboard" aria-label="Back">${icon('left')}</a>
      <div class="ed-title"><b data-title>${esc(project.title)}</b><small data-saved>All changes saved</small></div>
      <div class="ed-tools">
        <button class="icon-btn" data-undo title="Undo (Ctrl+Z)">${icon('undo')}</button>
        <button class="icon-btn" data-redo title="Redo (Ctrl+Shift+Z)">${icon('redo')}</button>
        <span class="sep hide-sm"></span>
        <button class="icon-btn hide-sm" data-settings title="Project settings">${icon('settings')}</button>
        <button class="btn soft sm" data-preview>${icon('play', 16)}<span class="hide-sm">Preview all</span></button>
        <button class="btn primary sm" data-export>${icon('download', 16)}<span class="hide-sm">Export</span></button>
      </div>
    </header>
    <div class="ed-main">
      <aside class="ed-scenes" data-scenes></aside>
      <section class="ed-center">
        <div class="ed-stage" data-stage><canvas></canvas><div class="stage-tip" data-tip></div></div>
        <div class="ed-transport">
          <button class="icon-btn" data-prevsc title="Previous scene">${icon('back', 18)}</button>
          <button class="play-btn" data-pp aria-label="Play">${icon('play', 22)}</button>
          <button class="icon-btn" data-nextsc title="Next scene">${icon('fwd', 18)}</button>
          <span class="time"><b data-tm>0:00.0</b> / <span data-dur></span></span>
          <div class="grow"></div>
          <button class="icon-btn" data-snd title="Sound">${icon('volume', 18)}</button>
          <button class="icon-btn hide-sm" data-zout title="Zoom timeline out">${icon('zout', 18)}</button>
          <button class="icon-btn hide-sm" data-zin title="Zoom timeline in">${icon('zin', 18)}</button>
          <button class="icon-btn show-sm" data-insp title="Scene settings">${icon('sliders', 18)}</button>
        </div>
        <div class="ed-add">
          <button data-add="action">${icon('move', 17)}<span>Action</span></button>
          <button data-add="say">${icon('text', 17)}<span>Dialogue</span></button>
          <button data-add="actor">${icon('users', 17)}<span>Character</span></button>
          <button data-add="fx">${icon('zap', 17)}<span>Effect</span></button>
          <button data-add="cam">${icon('camera', 17)}<span>Camera</span></button>
          <button data-add="prop">${icon('layers', 17)}<span>Prop</span></button>
          <button data-add="scene">${icon('plus', 17)}<span>Scene</span></button>
        </div>
        <div class="tl" data-tl>
          <div class="tl-labels" data-labels></div>
          <div class="tl-scroll" data-tlscroll><div class="tl-inner" data-tlinner></div></div>
        </div>
      </section>
      <aside class="ed-inspector" data-inspector><div class="insp-grab" data-grab></div><div class="insp-body" data-ibody></div></aside>
    </div>
  </div>`;
  const $ = (s) => view.querySelector(s);
  const cv = $('canvas'); const stageEl = $('[data-stage]');
  const { W, H } = worldSize(project.aspect);
  const player = new Player(cv, {
    sound: false, voices: project.voices !== false,
    onFrame: (t) => { $('[data-tm]').textContent = fmtTime(t); positionPlayhead(); },
    onState: (p) => { $('[data-pp]').innerHTML = icon(p ? 'pause' : 'play', 22); },
  });
  player.loopScene = si; player.o.loop = true;
  let soundOn = true;

  // ---------- saving / history ----------
  const saved = $('[data-saved]');
  const persist = debounce(async () => { await saveWithThumb(project); saved.textContent = 'All changes saved'; saved.classList.remove('dirty'); }, 700);
  function commit(key = null, opts = {}) {
    const now = Date.now();
    if (!(key && key === lastKey && now - lastAt < 900)) { undo.push(snap); if (undo.length > 80) undo.shift(); redo.length = 0; }
    lastKey = key; lastAt = now;
    if (scene().autoDur !== false && !opts.keepDur) scene().dur = autoDuration(scene());
    snap = JSON.stringify(project);
    saved.textContent = 'Saving…'; saved.classList.add('dirty'); persist();
    if (!opts.quiet) render(opts);
  }
  function restore(s) {
    const data = JSON.parse(s); for (const k of Object.keys(project)) delete project[k]; Object.assign(project, data);
    si = clamp(si, 0, project.scenes.length - 1); sel = null; snap = s; player.setProject(project, App.motions); player.loopScene = si; render(); persist();
  }
  $('[data-undo]').onclick = () => { if (!undo.length) return toast('Nothing to undo'); redo.push(snap); restore(undo.pop()); };
  $('[data-redo]').onclick = () => { if (!redo.length) return toast('Nothing to redo'); undo.push(snap); restore(redo.pop()); };

  // ---------- layout ----------
  const fit = () => {
    const r = stageEl.getBoundingClientRect();
    const maxH = mobile() ? innerHeight * 0.36 : Math.max(200, innerHeight - 540);
    const w = Math.min(r.width, (maxH * W) / H);
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(((w * H) / W) * dpr); cv.style.width = w + 'px'; cv.style.height = (w * H) / W + 'px';
    player.draw();
  };
  addEventListener('resize', fit);

  function render(o = {}) {
    player.loopScene = si; player.selected = sel && ['actor', 'prop', 'fx'].includes(sel.kind) ? sel.id : null;
    player.setProject(project, App.motions);
    $('[data-dur]').textContent = fmtTime(sceneDuration(scene()));
    $('[data-title]').textContent = project.title;
    if (!o.noScenes) renderScenes();
    renderTimeline();
    if (!o.noInspector) renderInspector();
    tip();
  }
  function tip() {
    const s = scene(); const t = $('[data-tip]');
    t.textContent = !s.actors.length ? 'Tip: add a character, then give them actions.' : sel?.kind === 'actor' ? 'Drag the character to place them. Use + Action to make them move.' : sel?.kind === 'prop' ? 'Drag the prop to move it.' : '';
    t.hidden = !t.textContent;
  }

  // ---------- scenes list ----------
  function renderScenes() {
    const box = $('[data-scenes]'); box.innerHTML = '';
    project.scenes.forEach((s, i) => {
      const b = document.createElement('button'); b.className = 'ed-scene' + (i === si ? ' on' : '');
      b.innerHTML = `<canvas width="192" height="${Math.round((192 * H) / W)}"></canvas><span class="n">${i + 1}</span><span class="d">${sceneDuration(s).toFixed(1)}s</span><span class="t">${esc(s.titleCard ? s.titleCard.text : s.title)}</span>`;
      sceneThumb(b.querySelector('canvas'), project, i);
      b.onclick = () => { if (i === si) { sel = null; renderInspector(); openInspector(); return; } switchScene(i); };
      box.appendChild(b);
    });
    const add = document.createElement('button'); add.className = 'ed-scene add'; add.innerHTML = `${icon('plus', 22)}<span>Add scene</span>`; add.onclick = () => addScene(); box.appendChild(add);
    box.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function switchScene(i) { player.pause(); si = i; sel = null; player.t = 0; render(); }
  $('[data-prevsc]').onclick = () => si > 0 && switchScene(si - 1);
  $('[data-nextsc]').onclick = () => si < project.scenes.length - 1 && switchScene(si + 1);

  // ---------- timeline ----------
  function rows() {
    const s = scene(); const r = [{ kind: 'cam', id: 'cam', label: 'Camera', icon: 'camera' }];
    for (const a of s.actors) { const cm = castMember(project, a.castId); r.push({ kind: 'actor', id: a.id, label: cm?.name || '?', actor: a, cm }); }
    r.push({ kind: 'fx', id: 'fx', label: 'Effects', icon: 'zap' });
    return r;
  }
  function renderTimeline() {
    const s = scene(); const dur = sceneDuration(s); const R = rows();
    const width = Math.max(dur + 2, 8) * pps;
    const labels = $('[data-labels]'); labels.innerHTML = '<div class="tl-rulerlabel"></div>';
    R.forEach((r) => {
      const d = document.createElement('div'); d.className = 'tl-label' + (sel && sel.kind === 'actor' && sel.id === r.id ? ' on' : '');
      if (r.kind === 'actor') { d.innerHTML = `<span class="av"></span><span class="nm">${esc(r.label)}</span>`; if (r.cm) d.querySelector('.av').appendChild(charThumb(r.cm.data, 40, 44, 'neutral')); d.onclick = () => select({ kind: 'actor', id: r.id }); }
      else d.innerHTML = `${icon(r.icon, 16)}<span class="nm">${r.label}</span>`;
      labels.appendChild(d);
    });
    const inner = $('[data-tlinner]'); inner.style.width = width + 'px';
    let html = `<div class="tl-ruler">`;
    const step = pps < 40 ? 2 : 1;
    for (let t = 0; t <= dur + 2; t += step) html += `<span style="left:${t * pps}px">${t}s</span>`;
    html += `<i class="tl-end" style="left:${dur * pps}px"></i></div>`;
    R.forEach((r, ri) => {
      html += `<div class="tl-row" data-row="${r.kind}" data-rid="${r.id}">`;
      if (r.kind === 'cam') for (const c of s.cams || []) { const sh = SHOTS.find((x) => x.id === c.shot); html += clipHTML('cam', c, `${sh?.icon || '🎥'} ${sh?.name || c.shot}`, 'cam'); }
      if (r.kind === 'fx') for (const f of s.fx || []) { const e = EFFECTS[f.type]; html += clipHTML('fx', f, `${e?.emoji || '✨'} ${e?.name || f.type}`, 'fx'); }
      if (r.kind === 'actor') for (const c of (s.clips || []).filter((c) => c.actorId === r.id)) { const m = getMotion(c.motion, App.motions); html += clipHTML('clip', c, `${m.icon || '•'} ${c.say ? '“' + esc(c.say) + '”' : esc(m.name)}${c.toX != null ? ' →' : ''}`, m.cat === 'Action' ? 'act' : m.cat === 'Expressive' ? 'exp' : c.say ? 'say' : 'move'); }
      html += `</div>`;
    });
    html += `<div class="tl-playhead" data-ph><i></i></div>`;
    inner.innerHTML = html;
    positionPlayhead();
  }
  function clipHTML(kind, c, label, cls) {
    const on = sel && sel.id === c.id ? ' on' : '';
    return `<div class="clip ${cls}${on}" data-ck="${kind}" data-cid="${c.id}" style="left:${c.start * pps}px;width:${Math.max(14, c.dur * pps)}px"><span>${label}</span><i class="h"></i></div>`;
  }
  function positionPlayhead() { const ph = view.querySelector('[data-ph]'); if (ph) ph.style.transform = `translateX(${player.t * pps}px)`; }

  // timeline pointer handling
  const inner = $('[data-tlinner]'); const scroller = $('[data-tlscroll]');
  let drag = null;
  inner.addEventListener('pointerdown', (e) => {
    const clipEl = e.target.closest('.clip');
    const rect = inner.getBoundingClientRect();
    const t = (e.clientX - rect.left) / pps;
    if (clipEl) {
      const item = findItem(clipEl.dataset.ck, clipEl.dataset.cid); if (!item) return;
      select({ kind: clipEl.dataset.ck, id: item.id }, { noTimeline: true });
      view.querySelectorAll('.clip.on').forEach((x) => x.classList.remove('on')); clipEl.classList.add('on');
      drag = { mode: e.target.classList.contains('h') ? 'resize' : 'move', el: clipEl, item, x0: e.clientX, start0: item.start, dur0: item.dur, moved: false };
      clipEl.setPointerCapture(e.pointerId); e.preventDefault();
      return;
    }
    if (e.target.closest('.tl-ruler') || e.target.closest('[data-ph]')) { drag = { mode: 'seek' }; inner.setPointerCapture(e.pointerId); seekTo(t); e.preventDefault(); return; }
    const row = e.target.closest('.tl-row');
    if (row) { seekTo(t); if (row.dataset.row === 'actor') select({ kind: 'actor', id: row.dataset.rid }); else { sel = null; render({ noScenes: true }); } }
  });
  inner.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (drag.mode === 'seek') { const rect = inner.getBoundingClientRect(); seekTo((e.clientX - rect.left) / pps); return; }
    const dt = (e.clientX - drag.x0) / pps; if (Math.abs(e.clientX - drag.x0) > 3) drag.moved = true;
    if (drag.mode === 'move') { drag.item.start = Math.max(0, Math.round((drag.start0 + dt) * 10) / 10); drag.el.style.left = drag.item.start * pps + 'px'; }
    else { drag.item.dur = Math.max(0.3, Math.round((drag.dur0 + dt) * 10) / 10); drag.el.style.width = drag.item.dur * pps + 'px'; }
    player.draw();
  });
  const endDrag = () => { if (!drag) return; const d = drag; drag = null; if (d.moved) commit('drag-' + d.item.id); else if (d.item) renderInspector(); };
  inner.addEventListener('pointerup', endDrag); inner.addEventListener('pointercancel', endDrag);
  inner.addEventListener('dblclick', (e) => { const row = e.target.closest('.tl-row'); if (!row || e.target.closest('.clip')) return; const rect = inner.getBoundingClientRect(); seekTo((e.clientX - rect.left) / pps); if (row.dataset.row === 'actor') addAction(row.dataset.rid); else if (row.dataset.row === 'cam') addCam(); else addFx(); });
  function seekTo(t) { player.seek(clamp(t, 0, sceneDuration(scene()))); }

  function findItem(kind, id) {
    const s = scene();
    if (kind === 'clip') return s.clips.find((c) => c.id === id);
    if (kind === 'fx') return s.fx.find((c) => c.id === id);
    if (kind === 'cam') return s.cams.find((c) => c.id === id);
    if (kind === 'actor') return s.actors.find((c) => c.id === id);
    if (kind === 'prop') return s.props.find((c) => c.id === id);
    return null;
  }
  function select(s, o = {}) {
    sel = s; player.selected = s && ['actor', 'prop', 'fx'].includes(s.kind) ? s.id : null;
    if (s && s.kind === 'clip') { const c = findItem('clip', s.id); if (c && (player.t < c.start || player.t > c.start + c.dur)) player.t = c.start + Math.min(0.5, c.dur / 2); }
    if (s && (s.kind === 'fx' || s.kind === 'cam')) { const c = findItem(s.kind, s.id); if (c && (player.t < c.start || player.t > c.start + c.dur)) player.t = c.start + Math.min(0.5, c.dur / 2); }
    player.draw(); if (!o.noTimeline) renderTimeline(); renderInspector(); tip();
    if (mobile() && s) openInspector();
  }

  // ---------- stage interactions ----------
  let sdrag = null;
  cv.addEventListener('pointerdown', (e) => {
    const r = cv.getBoundingClientRect(); const sx = ((e.clientX - r.left) / r.width) * W, sy = ((e.clientY - r.top) / r.height) * H;
    if (player.playing) { player.pause(); return; }
    const res = hitTest(project, scene(), player.t, sx, sy, App.motions);
    if (!res.hit) { if (sel) { sel = null; render({ noScenes: true }); } return; }
    const item = findItem(res.hit.kind, res.hit.id);
    select({ kind: res.hit.kind, id: res.hit.id });
    // which field to drag: active moving clip's destination, else start x
    let target = item, field = 'x';
    if (res.hit.kind === 'actor') { const c = scene().clips.find((c) => c.actorId === item.id && c.toX != null && player.t >= c.start && player.t <= c.start + c.dur); if (c) { target = c; field = 'toX'; toast('Dragging sets where this move ends', 'info', 1600); } }
    sdrag = { item: target, field, kind: res.hit.kind, prop: item, x0: res.world.x, y0: res.world.y, v0: target[field] ?? 0.5, py0: item.y ?? GROUND, cam: res.cam, moved: false };
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    const r = cv.getBoundingClientRect(); const sx = ((e.clientX - r.left) / r.width) * W, sy = ((e.clientY - r.top) / r.height) * H;
    if (!sdrag) { cv.style.cursor = player.playing ? 'pointer' : hitTest(project, scene(), player.t, sx, sy, App.motions).hit ? 'grab' : 'default'; return; }
    const wx = (sx - W / 2) / sdrag.cam.zoom + sdrag.cam.x, wy = (sy - H / 2) / sdrag.cam.zoom + sdrag.cam.y;
    sdrag.item[sdrag.field] = Math.round(clamp(sdrag.v0 + (wx - sdrag.x0) / W, -0.3, 1.3) * 1000) / 1000;
    if (sdrag.kind === 'prop') sdrag.prop.y = Math.round(clamp(sdrag.py0 + (wy - sdrag.y0) / H, 0.3, 1.05) * 1000) / 1000;
    sdrag.moved = true; player.draw();
  });
  const sEnd = () => { if (sdrag && sdrag.moved) commit('stage-' + sdrag.item.id, { noScenes: true }); sdrag = null; };
  cv.addEventListener('pointerup', sEnd); cv.addEventListener('pointercancel', sEnd);

  // ---------- transport ----------
  $('[data-pp]').onclick = () => { player.sound = soundOn; player.toggle(); };
  $('[data-snd]').onclick = (e) => { soundOn = !soundOn; e.currentTarget.innerHTML = icon(soundOn ? 'volume' : 'mute', 18); if (player.playing) { player.pause(); player.sound = soundOn; player.play(); } };
  $('[data-zin]').onclick = () => { pps = Math.min(240, pps * 1.3); renderTimeline(); };
  $('[data-zout]').onclick = () => { pps = Math.max(20, pps / 1.3); renderTimeline(); };
  $('[data-preview]').onclick = () => { player.pause(); openPreview(project, 0); };
  $('[data-export]').onclick = () => { player.pause(); openExport(project, sceneStartTime() + player.t); };
  $('[data-settings]').onclick = () => openSettings(project, (soft) => commit('settings', soft === 'soft' ? { quiet: true } : {}));
  $('[data-insp]').onclick = () => { sel = null; renderInspector(); openInspector(); };
  function sceneStartTime() { let a = 0; for (let i = 0; i < si; i++) a += sceneDuration(project.scenes[i]); return a; }

  // ---------- inspector ----------
  const insp = $('[data-inspector]');
  function openInspector() { insp.classList.add('open'); }
  $('[data-grab]').onclick = () => insp.classList.toggle('open');
  function renderInspector() {
    const body = $('[data-ibody]');
    const s = scene();
    const item = sel ? findItem(sel.kind, sel.id) : null;
    if (sel && !item) sel = null;
    const k = sel ? sel.kind : 'scene';
    body.innerHTML = ({ scene: sceneInsp, actor: actorInsp, clip: clipInsp, fx: fxInsp, cam: camInsp, prop: propInsp })[k](s, item);
    body.querySelectorAll('[data-thumb]').forEach((d) => { const cm = project.cast.find((c) => c.id === d.dataset.thumb); if (cm) d.appendChild(charThumb(cm.data, 80, 90)); });
  }
  const head = (title, sub, back = true) => `<div class="insp-head">${back ? `<button class="icon-btn sm" data-a="desel" title="Back to scene">${icon('left', 16)}</button>` : ''}<div><h3>${title}</h3>${sub ? `<small>${sub}</small>` : ''}</div><button class="icon-btn sm show-sm" data-a="close" aria-label="Close">${icon('x', 16)}</button></div>`;
  const timing = (it, max) => `${slider('start', 'Starts at', it.start, 0, Math.max(max, it.start + 1), 0.1)}${slider('dur', 'Duration', it.dur, 0.3, 12, 0.1)}`;

  function sceneInsp(s) {
    const loc = LOC_BY_ID[s.bg?.preset];
    return `${head('Scene ' + (si + 1), 'Set, mood & timing', false)}
    <label class="field"><span>Scene name</span><input class="input" data-f="s.title" value="${esc(s.title || '')}"/></label>
    <div class="field"><span>Location</span><button class="loc-pick" data-a="loc"><span>${s.bg?.image ? '🖼️ Custom image' : (loc?.emoji || '📍') + ' ' + (loc?.name || 'Choose')}</span>${icon('right', 16)}</button></div>
    <div class="field"><span>Time of day</span>${seg('time', [['', 'Auto'], ...TIMES.map((t) => [t, t[0].toUpperCase() + t.slice(1)])], s.bg?.time || '')}</div>
    <div class="field"><span>Weather & atmosphere</span><div class="chips wrap">${WEATHER.map((w) => `<button class="chip sm ${(s.bg?.weather || 'none') === w ? 'on' : ''}" data-a="weather" data-v="${w}">${w}</button>`).join('')}</div></div>
    <div class="grid2"><label class="field"><span>Music</span><select class="input" data-f="s.music">${THEMES.filter((m) => m.id !== 'auto').map((m) => `<option value="${m.id}" ${s.music === m.id ? 'selected' : ''}>${m.name}</option>`).join('')}</select></label>
    <label class="field"><span>Transition in</span><select class="input" data-f="s.transition"><option value="auto" ${!s.transition || s.transition === 'auto' ? 'selected' : ''}>Auto (matches story &amp; style)</option>${['snappy', 'smooth', 'stylish'].map((g) => `<optgroup label="${g[0].toUpperCase() + g.slice(1)}">${TRANSITIONS.filter((t) => t.feel === g).map((t) => `<option value="${t.id}" ${s.transition === t.id ? 'selected' : ''}>${t.name}</option>`).join('')}</optgroup>`).join('')}</select></label></div>
    <div class="grid2"><label class="field"><span>Ambience</span><select class="input" data-f="s.ambience">${AMBIENCES.filter((a) => a.id !== 'auto').map((a) => `<option value="${a.id}" ${(s.ambience || 'none') === a.id ? 'selected' : ''}>${a.name}</option>`).join('')}</select></label>
    <label class="field"><span>Lighting</span><select class="input" data-f="s.lightMode">${[['normal', 'Normal'], ['dark', 'Dark & moody'], ['flicker', 'Flickering'], ['blackout', 'Blackout']].map(([v, l]) => `<option value="${v}" ${((s.lights && s.lights[0] && s.lights[0].mode) || 'normal') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    ${slider('intensity', 'Tension (score intensity)', s.intensity ?? 0.5, 0, 1, 0.05)}
    ${slider('tdur', 'Transition length (s)', s.transDur ?? sceneTransition(project, s).dur, 0, 2.5, 0.05)}
    <label class="field"><span>Colour filter</span><select class="input" data-f="s.filter">${FILTERS.map((t) => `<option value="${t.id}" ${(s.filter || 'none') === t.id ? 'selected' : ''}>${t.name}</option>`).join('')}</select></label>
    ${s.narration && s.narration.length ? `<label class="field"><span>Narration (one line per caption, read aloud in order)</span><textarea class="input" rows="${Math.min(8, s.narration.length + 1)}" data-f="s.narration">${esc(s.narration.map((n) => n.text).join('\n'))}</textarea></label>` : `<label class="field"><span>Narration caption</span><textarea class="input" rows="3" data-f="s.caption" placeholder="Shown at the bottom of the screen">${esc(s.caption || '')}</textarea></label>`}
    <label class="field"><span>Title card text</span><input class="input" data-f="s.titleCard" value="${esc(s.titleCard?.text || '')}" placeholder="Big centred text (optional)"/></label>
    <div class="field"><span>Duration</span><label class="toggle"><input type="checkbox" data-f="s.autoDur" ${s.autoDur !== false ? 'checked' : ''}/><span></span>Fit to actions automatically</label>${s.autoDur === false ? slider('sdur', 'Length (s)', sceneDuration(s), 1, 60, 0.5) : ''}</div>
    <div class="field"><span>In this scene</span><div class="mini-list">${s.actors.map((a) => { const cm = castMember(project, a.castId); return `<button data-a="selactor" data-v="${a.id}"><span class="mt" data-thumb="${a.castId}"></span>${esc(cm?.name || '?')}</button>`; }).join('')}${(s.props || []).map((p) => `<button data-a="selprop" data-v="${p.id}"><span class="mt">${PROPS[p.type]?.emoji || '▫️'}</span>${PROPS[p.type]?.name || p.type}</button>`).join('')}<button data-a="addactor" class="ghost">${icon('plus', 14)}Character</button><button data-a="addprop" class="ghost">${icon('plus', 14)}Prop</button></div></div>
    <div class="insp-actions"><button class="btn soft sm" data-a="dupscene">${icon('copy', 15)}Duplicate scene</button><button class="btn ghost sm danger" data-a="delscene">${icon('trash', 15)}Delete scene</button></div>`;
  }
  function actorInsp(s, a) {
    const cm = castMember(project, a.castId);
    const n = s.clips.filter((c) => c.actorId === a.id).length;
    return `${head(esc(cm?.name || 'Character'), `${n} action${n === 1 ? '' : 's'} in this scene`)}
    <div class="actor-card"><div class="ac-thumb" data-thumb="${a.castId}"></div><div class="grow"><label class="field"><span>Name (all scenes)</span><input class="input" data-f="cm.name" value="${esc(cm?.name || '')}"/></label>
    <div class="row gap wrap"><button class="btn soft sm" data-a="recast">${icon('refresh', 14)}Change look</button><button class="btn ghost sm" data-a="customize">${icon('palette', 14)}Customize & rig</button></div></div></div>
    <button class="btn primary block" data-a="addaction">${icon('move', 16)}Add an action</button>
    <button class="btn soft block" data-a="addsay">${icon('text', 16)}Add a line of dialogue</button>
    ${slider('ax', 'Start position', a.x, -0.2, 1.2, 0.01)}
    <div class="field"><span>Facing</span>${seg('facing', [['1', '→ Right'], ['-1', '← Left']], a.facing || 1)}</div>
    ${slider('scale', 'Size', a.scale || 1, 0.4, 2.2, 0.05)}
    <div class="field"><span>Resting expression</span><div class="emoji-row">${EXPRESSIONS.map((x) => `<button class="${(a.expr || 'neutral') === x ? 'on' : ''}" data-a="aexpr" data-v="${x}" title="${x}">${EXPR_EMOJI[x]}</button>`).join('')}</div></div>
    <div class="grid2"><button class="btn ghost sm" data-a="front">${icon('layers', 14)}Bring to front</button><button class="btn ghost sm" data-a="back">${icon('layers', 14)}Send back</button></div>
    <div class="insp-actions"><button class="btn ghost sm danger" data-a="delactor">${icon('trash', 15)}Remove from scene</button></div>`;
  }
  function clipInsp(s, c) {
    const a = s.actors.find((x) => x.id === c.actorId); const cm = a && castMember(project, a.castId); const m = getMotion(c.motion, App.motions);
    return `${head(`${m.icon || ''} ${esc(m.name)}`, esc(cm?.name || ''))}
    <div class="field"><span>Movement</span><button class="loc-pick" data-a="motion"><span>${m.icon || ''} ${esc(m.name)}</span>${icon('right', 16)}</button></div>
    ${timing(c, sceneDuration(s))}
    <div class="field"><span>Travel</span><label class="toggle"><input type="checkbox" data-f="c.travel" ${c.toX != null ? 'checked' : ''}/><span></span>Move across the stage</label>${c.toX != null ? slider('tox', 'Ends at', c.toX, -0.3, 1.3, 0.01) : ''}</div>
    <div class="field"><span>Facing</span>${seg('cfacing', [['', 'Auto'], ['1', '→ Right'], ['-1', '← Left']], c.facing || '')}</div>
    <div class="field"><span>Expression</span><div class="emoji-row"><button class="${!c.expr ? 'on' : ''}" data-a="cexpr" data-v="" title="Default">Auto</button>${EXPRESSIONS.map((x) => `<button class="${c.expr === x ? 'on' : ''}" data-a="cexpr" data-v="${x}" title="${x}">${EXPR_EMOJI[x]}</button>`).join('')}</div></div>
    <label class="field"><span>Dialogue (speech bubble)</span><textarea class="input" rows="2" data-f="c.say" placeholder="What do they say?">${esc(c.say || '')}</textarea></label>
    ${slider('speed', 'Animation speed', c.speed || 1, 0.25, 3, 0.05)}
    <div class="insp-actions"><button class="btn soft sm" data-a="dupitem">${icon('copy', 15)}Duplicate</button><button class="btn ghost sm danger" data-a="delitem">${icon('trash', 15)}Delete</button></div>`;
  }
  function fxInsp(s, f) {
    const e = EFFECTS[f.type];
    return `${head(`${e?.emoji || ''} ${e?.name || f.type}`, 'Visual effect')}
    <div class="field"><span>Effect</span>${catGrid(EFFECTS, FX_CATS, (k, v) => `<button class="${k === f.type ? 'on' : ''}" data-a="fxtype" data-v="${k}"><span>${v.emoji}</span>${v.name}</button>`, '')}</div>
    ${timing(f, sceneDuration(s))}
    <label class="field"><span>Attach to</span><select class="input" data-f="f.actorId"><option value="">Free position</option>${s.actors.map((a) => `<option value="${a.id}" ${f.actorId === a.id ? 'selected' : ''}>${esc(castMember(project, a.castId)?.name || '?')}</option>`).join('')}</select></label>
    ${!f.actorId ? slider('fx', 'Horizontal', f.x ?? 0.5, 0, 1, 0.01) + slider('fy', 'Vertical', f.y ?? 0.6, 0, 1, 0.01) : ''}
    ${slider('fs', 'Size', f.s || 1, 0.3, 3, 0.05)}
    <div class="insp-actions"><button class="btn soft sm" data-a="dupitem">${icon('copy', 15)}Duplicate</button><button class="btn ghost sm danger" data-a="delitem">${icon('trash', 15)}Delete</button></div>`;
  }
  function camInsp(s, c) {
    return `${head('Camera move', 'Shots blend smoothly into each other')}
    <div class="field"><span>Shot</span><div class="tile-grid">${SHOTS.map((x) => `<button class="${x.id === c.shot ? 'on' : ''}" data-a="shot" data-v="${x.id}"><span>${x.icon}</span>${x.name}</button>`).join('')}</div></div>
    <label class="field"><span>Focus on</span><select class="input" data-f="cam.target"><option value="">First character</option>${s.actors.map((a) => `<option value="${a.id}" ${c.target === a.id ? 'selected' : ''}>${esc(castMember(project, a.castId)?.name || '?')}</option>`).join('')}</select></label>
    ${timing(c, sceneDuration(s))}
    ${c.shot !== 'shake' ? slider('ease', 'Blend time', c.ease ?? 0.5, 0, 2, 0.05) : ''}
    <div class="insp-actions"><button class="btn soft sm" data-a="dupitem">${icon('copy', 15)}Duplicate</button><button class="btn ghost sm danger" data-a="delitem">${icon('trash', 15)}Delete</button></div>`;
  }
  function propInsp(s, p) {
    const d = PROPS[p.type];
    return `${head(`${d?.emoji || ''} ${d?.name || p.type}`, 'Prop')}
    <div class="field"><span>Type</span>${catGrid(PROPS, PROP_CATS, (k, v) => `<button class="${k === p.type ? 'on' : ''}" data-a="proptype" data-v="${k}"><span>${v.emoji}</span>${v.name}</button>`, '')}</div>
    ${slider('px', 'Horizontal', p.x, -0.2, 1.2, 0.01)}${slider('py', 'Vertical', p.y ?? GROUND, 0.3, 1.05, 0.01)}${slider('ps', 'Size', p.s || 1, 0.2, 3, 0.05)}
    <div class="toggles"><label class="toggle"><input type="checkbox" data-f="p.flip" ${p.flip ? 'checked' : ''}/><span></span>Mirror</label><label class="toggle"><input type="checkbox" data-f="p.front" ${p.front ? 'checked' : ''}/><span></span>In front of characters</label></div>
    <div class="insp-actions"><button class="btn soft sm" data-a="dupitem">${icon('copy', 15)}Duplicate</button><button class="btn ghost sm danger" data-a="delitem">${icon('trash', 15)}Delete</button></div>`;
  }

  const ibody = $('[data-ibody]');
  bindControls(ibody, (key, v) => {
    const s = scene(); const it = sel ? findItem(sel.kind, sel.id) : null;
    const keep = { noInspector: true, noScenes: true };
    switch (key) {
      case 's.title': s.title = v; commit('stitle', { ...keep, quiet: true }); renderScenesSoon(); return;
      case 's.music': s.music = v; break;
      case 's.transition': s.transition = v; delete s.transDur; break;
      case 'tdur': s.transDur = v; commit('tdur', keep); return;
      case 's.filter': s.filter = v; break;
      case 's.caption': s.caption = v; commit('scap', keep); return;
      case 's.narration': { const lines = String(v).split('\n'); s.narration = s.narration.map((n, i) => ({ ...n, text: lines[i] ?? '' })).filter((n) => n.text.trim()); s.caption = s.narration.map((n) => n.text).join(' '); commit('snarr', keep); return; }
      case 's.ambience': s.ambience = v; break;
      case 's.lightMode': s.lights = v === 'normal' ? null : [{ t: 0, mode: v }]; break;
      case 'intensity': s.intensity = v; commit('sint', keep); return;
      case 's.titleCard': if (v.trim()) s.titleCard = { ...(s.titleCard || {}), text: v }; else delete s.titleCard; commit('stc', keep); return;
      case 's.autoDur': s.autoDur = v; if (!v) s.dur = sceneDuration(s); break;
      case 'sdur': s.dur = v; commit('sdur', { ...keep, keepDur: true }); return;
      case 'time': s.bg = { ...s.bg, time: v || null }; break;
      case 'cm.name': { const a = it; const cm = castMember(project, a.castId); cm.name = v; cm.data.name = v; commit('cmname', { ...keep }); renderTimeline(); return; }
      case 'ax': it.x = v; commit('ax', keep); return;
      case 'facing': it.facing = +v; break;
      case 'scale': it.scale = v; commit('scale', keep); return;
      case 'start': it.start = v; commit('start-' + it.id, keep); return;
      case 'dur': it.dur = v; commit('dur-' + it.id, keep); return;
      case 'c.travel': if (v) { const a = s.actors.find((x) => x.id === it.actorId); const st = evalActor(s, a, it.start, App.motions); it.toX = clamp(st.x + 0.25 * (st.facing > 0 ? 1 : -1), 0.05, 0.95); } else delete it.toX; break;
      case 'tox': it.toX = v; commit('tox', keep); return;
      case 'cfacing': if (v) it.facing = +v; else delete it.facing; break;
      case 'c.say': it.say = v; if (v && !getMotion(it.motion, App.motions).talking && ['idle', 'walk'].includes(it.motion)) it.motion = 'talk'; commit('say-' + it.id, keep); return;
      case 'speed': it.speed = v; commit('speed', keep); return;
      case 'f.actorId': it.actorId = v || null; break;
      case 'fx': it.x = v; commit('fx', keep); return;
      case 'fy': it.y = v; commit('fy', keep); return;
      case 'fs': it.s = v; commit('fs', keep); return;
      case 'cam.target': it.target = v || null; break;
      case 'ease': it.ease = v; commit('ease', keep); return;
      case 'px': it.x = v; commit('px', keep); return;
      case 'py': it.y = v; commit('py', keep); return;
      case 'ps': it.s = v; commit('ps', keep); return;
      case 'p.flip': it.flip = v; break;
      case 'p.front': it.front = v; break;
      default: return;
    }
    commit(key);
  });
  const renderScenesSoon = debounce(renderScenes, 500);

  ibody.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, v = b.dataset.v; const s = scene(); const it = sel ? findItem(sel.kind, sel.id) : null;
    switch (a) {
      case 'desel': sel = null; render({ noScenes: true }); break;
      case 'close': insp.classList.remove('open'); break;
      case 'loc': pickLocation((bg, props) => { s.bg = bg; if (props) s.props = props; commit('loc'); }); break;
      case 'weather': s.bg = { ...s.bg, weather: v === 'none' ? 'none' : v }; commit('weather'); break;
      case 'selactor': select({ kind: 'actor', id: v }); break;
      case 'selprop': select({ kind: 'prop', id: v }); break;
      case 'addactor': addActor(); break;
      case 'addprop': addProp(); break;
      case 'dupscene': { const c = cloneScene(s); project.scenes.splice(si + 1, 0, c); si++; commit('dupscene'); toast('Scene duplicated', 'ok'); break; }
      case 'delscene': if (project.scenes.length < 2) return toast('You need at least one scene.', 'err'); if (await confirmBox('Delete this scene?', 'This can be undone with Undo.', 'Delete', true)) { project.scenes.splice(si, 1); si = Math.max(0, si - 1); sel = null; commit('delscene'); } break;
      case 'recast': pickCharacter((id) => { const ch = App.findCharacter(id); const cm = castMember(project, it.castId); cm.charId = id; cm.data = { ...clone(ch), name: cm.name }; commit('recast'); }); break;
      case 'customize': { const cm = castMember(project, it.castId); await persistNow(); go(`/characters/cast?p=${project.id}&c=${cm.id}&s=${si}`); break; }
      case 'addaction': addAction(it.id); break;
      case 'addsay': addSay(it.id); break;
      case 'aexpr': it.expr = v; commit('aexpr'); break;
      case 'front': it.layer = Math.max(...s.actors.map((x) => x.layer || 0)) + 1; commit('layer'); break;
      case 'back': it.layer = Math.min(...s.actors.map((x) => x.layer || 0)) - 1; commit('layer'); break;
      case 'delactor': s.actors = s.actors.filter((x) => x.id !== it.id); s.clips = s.clips.filter((c) => c.actorId !== it.id); s.fx.forEach((f) => f.actorId === it.id && (f.actorId = null)); sel = null; commit('delactor'); break;
      case 'motion': pickMotion((mid) => { it.motion = mid; const m = getMotion(mid, App.motions); if (m.travel && it.toX == null) { const ac = s.actors.find((x) => x.id === it.actorId); const st = evalActor(s, ac, it.start, App.motions); it.toX = clamp(st.x + 0.25 * Math.sign(st.facing || 1), 0.05, 0.95); } commit('motion'); }); break;
      case 'cexpr': if (v) it.expr = v; else delete it.expr; commit('cexpr'); break;
      case 'fxtype': it.type = v; commit('fxtype'); break;
      case 'shot': it.shot = v; commit('shot'); break;
      case 'proptype': it.type = v; commit('proptype'); break;
      case 'dupitem': { const c = clone(it); c.id = uid(sel.kind); if (sel.kind !== 'prop') c.start = it.start + it.dur; else c.x = clamp(it.x + 0.08, -0.2, 1.2); listFor(sel.kind).push(c); sel = { kind: sel.kind, id: c.id }; commit('dup'); break; }
      case 'delitem': deleteSel(); break;
    }
  });
  function listFor(kind) { const s = scene(); return kind === 'clip' ? s.clips : kind === 'fx' ? s.fx : kind === 'cam' ? s.cams : kind === 'prop' ? s.props : s.actors; }
  function deleteSel() {
    if (!sel) return; const s = scene();
    if (sel.kind === 'actor') { s.actors = s.actors.filter((x) => x.id !== sel.id); s.clips = s.clips.filter((c) => c.actorId !== sel.id); }
    else { const k = { clip: 'clips', fx: 'fx', cam: 'cams', prop: 'props' }[sel.kind]; s[k] = s[k].filter((x) => x.id !== sel.id); }
    sel = null; commit('delete'); toast('Deleted — Undo to restore');
  }
  function cloneScene(s) {
    const c = clone(s); c.id = uid('scene');
    for (const a of c.actors) { const old = a.id; a.id = uid('actor'); c.clips.forEach((cl) => cl.actorId === old && (cl.actorId = a.id)); c.fx.forEach((f) => f.actorId === old && (f.actorId = a.id)); c.cams.forEach((f) => f.target === old && (f.target = a.id)); }
    c.clips.forEach((x) => (x.id = uid('clip'))); c.fx.forEach((x) => (x.id = uid('fx'))); c.cams.forEach((x) => (x.id = uid('cam'))); (c.props || []).forEach((x) => (x.id = uid('prop')));
    return c;
  }
  async function persistNow() { await saveWithThumb(project); }

  // ---------- add flows ----------
  view.querySelector('.ed-add').onclick = (e) => {
    const b = e.target.closest('[data-add]'); if (!b) return; const k = b.dataset.add;
    const actorId = sel?.kind === 'actor' ? sel.id : sel?.kind === 'clip' ? findItem('clip', sel.id)?.actorId : null;
    if (k === 'action') addAction(actorId); if (k === 'say') addSay(actorId); if (k === 'actor') addActor(); if (k === 'fx') addFx(); if (k === 'cam') addCam(); if (k === 'prop') addProp(); if (k === 'scene') addScene();
  };
  function chooseActor(cb, actorId) {
    const s = scene();
    if (actorId) return cb(actorId);
    if (!s.actors.length) { toast('Add a character to this scene first'); return addActor(); }
    if (s.actors.length === 1) return cb(s.actors[0].id);
    const sh = sheet({ title: 'Who?', body: `<div class="who-grid">${s.actors.map((a) => `<button data-v="${a.id}"><span class="wt" data-thumb="${a.castId}"></span>${esc(castMember(project, a.castId)?.name || '?')}</button>`).join('')}</div>` });
    sh.body.querySelectorAll('[data-thumb]').forEach((d) => { const cm = project.cast.find((c) => c.id === d.dataset.thumb); if (cm) d.appendChild(charThumb(cm.data, 90, 100)); });
    sh.body.onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { sh.close(); cb(b.dataset.v); } };
  }
  function freeStart(actorId, want) {
    const clips = scene().clips.filter((c) => c.actorId === actorId);
    let t = want; let changed = true;
    while (changed) { changed = false; for (const c of clips) if (t >= c.start - 0.05 && t < c.start + c.dur) { t = c.start + c.dur; changed = true; } }
    return Math.round(t * 10) / 10;
  }
  function addAction(actorId) {
    chooseActor((aid) => pickMotion((mid) => {
      const s = scene(); const m = getMotion(mid, App.motions); const a = s.actors.find((x) => x.id === aid);
      const start = freeStart(aid, player.t);
      const clip = { id: uid('clip'), actorId: aid, motion: mid, start, dur: m.loop ? Math.max(2, m.dur || 2) : m.dur || 1.5 };
      if (m.travel) { const st = evalActor(s, a, start, App.motions); clip.toX = clamp(st.x + 0.28 * Math.sign(st.facing || 1), 0.06, 0.94); if (Math.abs(clip.toX - st.x) < 0.1) clip.toX = clamp(st.x - 0.28 * Math.sign(st.facing || 1), 0.06, 0.94); }
      s.clips.push(clip); sel = { kind: 'clip', id: clip.id }; player.t = start + 0.01; commit('addaction');
      toast(`${m.name} added at ${start.toFixed(1)}s`, 'ok');
      if (mobile()) openInspector();
    }), actorId);
  }
  async function addSay(actorId) {
    chooseActor(async (aid) => {
      const text = await promptBox('What do they say?', '', 'Dialogue'); if (!text) return;
      const s = scene(); const start = freeStart(aid, player.t); const words = text.split(/\s+/).length;
      const clip = { id: uid('clip'), actorId: aid, motion: /!$/.test(text) ? 'shout' : 'talk', start, dur: Math.round(clamp(words / 2.6 + 0.9, 1.4, 8) * 10) / 10, say: text };
      s.clips.push(clip); sel = { kind: 'clip', id: clip.id }; player.t = start + 0.5; commit('addsay');
    }, actorId);
  }
  function addActor() {
    const s = scene();
    const inScene = new Set(s.actors.map((a) => a.castId));
    const avail = project.cast.filter((c) => !inScene.has(c.id));
    const sh = sheet({ title: 'Add a character', body: `${avail.length ? `<h4 class="sub">From this story</h4><div class="who-grid" data-cast>${avail.map((c) => `<button data-c="${c.id}"><span class="wt" data-thumb="${c.id}"></span>${esc(c.name)}</button>`).join('')}</div>` : ''}<button class="btn primary block" data-new>${icon('plus', 16)}Cast someone new</button>` });
    sh.body.querySelectorAll('[data-thumb]').forEach((d) => { const cm = project.cast.find((c) => c.id === d.dataset.thumb); if (cm) d.appendChild(charThumb(cm.data, 90, 100)); });
    const place = (castId) => {
      const used = s.actors.map((a) => a.x); const slots = [0.5, 0.3, 0.7, 0.15, 0.85, 0.4, 0.6];
      const x = slots.sort((u, v) => Math.min(...used.map((t) => Math.abs(t - v)), 9) - Math.min(...used.map((t) => Math.abs(t - u)), 9))[0];
      const a = { id: uid('actor'), castId, x, facing: x < 0.5 ? 1 : -1, scale: 1, layer: s.actors.length, expr: 'neutral' };
      s.actors.push(a); sel = { kind: 'actor', id: a.id }; commit('addactor'); toast('Character added — now give them an action', 'ok');
    };
    sh.body.onclick = (e) => {
      const c = e.target.closest('[data-c]'); if (c) { sh.close(); place(c.dataset.c); }
      if (e.target.closest('[data-new]')) { sh.close(); pickCharacter((id) => { const ch = App.findCharacter(id); const cm = { id: uid('cast'), name: ch.name, charId: id, data: clone(ch) }; project.cast.push(cm); place(cm.id); }); }
    };
  }
  function addFx() {
    const sh = sheet({ title: 'Add an effect', body: catGrid(EFFECTS, FX_CATS, (k, v) => `<button data-v="${k}"><span>${v.emoji}</span>${v.name}</button>`, 'big') });
    sh.body.onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; sh.close();
      const s = scene(); const aid = sel?.kind === 'actor' ? sel.id : sel?.kind === 'clip' ? findItem('clip', sel.id)?.actorId : null;
      const f = { id: uid('fx'), type: b.dataset.v, start: Math.round(player.t * 10) / 10, dur: EFFECTS[b.dataset.v].dur, actorId: ['explosion', 'lightning', 'confetti', 'rainbow'].includes(b.dataset.v) ? null : aid, x: 0.5, y: b.dataset.v === 'rainbow' ? 0.75 : 0.6, s: 1 };
      s.fx.push(f); sel = { kind: 'fx', id: f.id }; commit('addfx'); };
  }
  function addCam() {
    const sh = sheet({ title: 'Add a camera move', body: `<div class="tile-grid big">${SHOTS.map((x) => `<button data-v="${x.id}"><span>${x.icon}</span>${x.name}</button>`).join('')}</div>` });
    sh.body.onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; sh.close();
      const s = scene(); const target = sel?.kind === 'actor' ? sel.id : sel?.kind === 'clip' ? findItem('clip', sel.id)?.actorId : s.actors[0]?.id || null;
      const c = { id: uid('cam'), shot: b.dataset.v, target, start: Math.round(player.t * 10) / 10, dur: b.dataset.v === 'shake' ? 0.8 : 2.5 };
      s.cams.push(c); sel = { kind: 'cam', id: c.id }; commit('addcam'); };
  }
  function addProp() {
    const sh = sheet({ title: 'Add a prop', body: catGrid(PROPS, PROP_CATS, (k, v) => `<button data-v="${k}"><span>${v.emoji}</span>${v.name}</button>`, 'big') });
    sh.body.onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; sh.close();
      const s = scene(); const p = { id: uid('prop'), type: b.dataset.v, x: 0.5, y: GROUND, s: 1, flip: false, front: false }; (s.props = s.props || []).push(p); sel = { kind: 'prop', id: p.id }; commit('addprop'); toast('Drag the prop on the stage to place it'); };
  }
  function addScene() {
    const m = modal({ title: 'Add a scene', body: `<label class="field"><span>Describe what happens (optional)</span><textarea class="input" rows="4" data-txt placeholder="e.g. In the kitchen, Mia bakes a cake and dances happily."></textarea></label>`,
      actions: [{ label: 'Blank scene', onClick: () => { project.scenes.splice(si + 1, 0, blankScene(project, scene().bg?.preset)); si++; sel = null; commit('addscene'); } },
        { label: 'Generate', kind: 'primary', icon: 'wand', onClick: (root) => { const txt = root.querySelector('[data-txt]').value.trim(); if (txt.length < 5) { toast('Describe the scene first', 'err'); return false; } const sc = fromText(project, txt); project.scenes.splice(si + 1, 0, ...sc); si++; sel = null; commit('genscene'); toast(`Added ${sc.length} scene${sc.length > 1 ? 's' : ''}`, 'ok'); } }] });
    setTimeout(() => m.root.querySelector('textarea')?.focus(), 80);
  }
  function pickMotion(cb) {
    const cats = {};
    for (const m of MOTIONS.filter((m) => !m.alias)) (cats[m.cat] = cats[m.cat] || []).push(m);
    if (App.motions.length) cats['My motions'] = App.motions;
    const sh = sheet({ title: 'Choose a movement', body: Object.entries(cats).map(([c, list]) => `<h4 class="sub">${c}</h4><div class="tile-grid">${list.map((m) => `<button data-v="${m.id}"><span>${m.icon || '🎞️'}</span>${esc(m.name)}</button>`).join('')}</div>`).join('') + `<a class="btn ghost block" href="#/motions/new">${icon('plus', 16)}Create a custom motion</a>` });
    sh.body.onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { sh.close(); cb(b.dataset.v); } };
  }

  // ---------- keyboard ----------
  const onKey = (e) => {
    if (e.target.closest('input,textarea,select,[contenteditable]')) return;
    const mod = e.metaKey || e.ctrlKey;
    if (e.code === 'Space') { e.preventDefault(); player.sound = soundOn; player.toggle(); }
    else if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); (e.shiftKey ? $('[data-redo]') : $('[data-undo]')).click(); }
    else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); $('[data-redo]').click(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); deleteSel(); }
    else if (mod && e.key.toLowerCase() === 'd' && sel && sel.kind !== 'actor') { e.preventDefault(); ibody.querySelector('[data-a="dupitem"]')?.click(); }
    else if (e.key === 'ArrowLeft') player.seek(player.t - (e.shiftKey ? 1 : 0.1));
    else if (e.key === 'ArrowRight') player.seek(player.t + (e.shiftKey ? 1 : 0.1));
    else if (e.key === 'Escape') { sel = null; render({ noScenes: true }); }
  };
  document.addEventListener('keydown', onKey);

  render(); fit(); setTimeout(fit, 50);
  if (!localStorage.getItem('as.edTour')) { localStorage.setItem('as.edTour', '1'); setTimeout(() => toast('Tip: tap a character on stage to select it, then use + Action. Drag clips on the timeline to retime.', 'info', 4500), 600); }
  return () => { player.destroy(); removeEventListener('resize', fit); document.removeEventListener('keydown', onKey); persist(); saveWithThumb(project); };
}

// Tile grid split into labelled categories (Trees, Water, Magic, Action…)
function catGrid(table, cats, btn, cls) {
  const groups = {};
  for (const [k, v] of Object.entries(table)) (groups[v.cat || 'Other'] ||= []).push([k, v]);
  const order = [...cats, ...Object.keys(groups).filter((c) => !cats.includes(c))];
  return order.filter((c) => groups[c]).map((c) => `<div class="cat-label">${c}</div><div class="tile-grid ${cls}">${groups[c].map(([k, v]) => btn(k, v)).join('')}</div>`).join('');
}
