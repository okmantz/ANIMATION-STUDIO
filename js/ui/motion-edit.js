// Motion Studio: keyframe a custom movement by dragging joints.
import { App, go } from '../app.js';
import { Library } from '../store.js';
import { MOTIONS, getMotion, samplePose } from '../motions.js';
import { BONES, BONE_LABELS, BONE_RANGE, REST, EXPRESSIONS, EXPR_EMOJI } from '../rig.js';
import { icon, toast, slider, bindControls, sheet } from './kit.js';
import { esc, clone, clamp } from '../util.js';
import { drawCharStage } from './common.js';
import { drawHandles, pickJoint, dragJoint } from './poser.js';

const EMOJIS = ['🎞️', '💃', '🕺', '🤸', '🥋', '🏋️', '🧘', '🙌', '👋', '🤾', '⛹️', '🦸', '🧟', '🤖', '🐒', '🎸', '🏌️', '🤺', '🧗', '🛹'];

export default async function (view, [id]) {
  let m, libId = null;
  const mine = App.motions.find((x) => x.id === id);
  if (mine) { m = clone(mine); libId = mine.id; }
  else if (id !== 'new' && MOTIONS.find((x) => x.id === id)) { const b = getMotion(id); m = { ...clone(b), id: undefined, name: b.name + ' (custom)', cat: 'My motions' }; }
  else m = { name: 'My motion', icon: '🎞️', cat: 'My motions', loop: true, cycle: 1.6, dur: 1.6, keys: [{ t: 0, ...REST }, { t: 0.5, ...REST, uaR: -150, faR: 20, uaL: 150, faL: 20, hipY: -6 }, { t: 1, ...REST }] };
  delete m.alias; delete m.custom; m.keys = m.keys.map((k) => ({ ...REST, ...k }));
  let sel = 0, playing = !libId && id !== 'new' ? true : false, t = 0, dirty = false;
  let chId = localStorage.getItem('as.motionActor') || 'boy';
  const ch = () => App.findCharacter(chId) || App.allCharacters()[0];
  let clipboard = null;

  view.innerHTML = `<div class="page studio">
    <header class="page-head"><div class="grow"><a class="crumb" href="#/motions">${icon('left', 16)}Motions</a>
      <h1 contenteditable="true" spellcheck="false" data-name>${esc(m.name)}</h1><p class="muted">Drag the coloured joints to pose. Each keyframe is a pose; the studio animates between them.</p></div>
      <div class="head-actions"><button class="btn primary" data-save>${icon('check', 18)}Save motion</button></div></header>
    <div class="studio-grid">
      <div class="studio-preview card">
        <div class="sp-stage tall"><canvas></canvas><div class="stage-tip" data-hint>Paused on keyframe — drag joints to pose</div></div>
        <div class="ed-transport"><button class="play-btn" data-pp>${icon('play', 22)}</button><span class="time" data-tm></span><div class="grow"></div>
          <button class="btn ghost sm" data-actor>${icon('user', 15)}<span data-aname></span></button></div>
        <div class="key-strip" data-strip><div class="ks-track" data-track></div></div>
        <div class="row gap wrap center"><button class="btn soft sm" data-addkey>${icon('plus', 15)}Add keyframe</button><button class="btn ghost sm" data-copy>${icon('copy', 15)}Copy pose</button><button class="btn ghost sm" data-paste>${icon('download', 15)}Paste pose</button><button class="btn ghost sm" data-mirror>${icon('flip', 15)}Mirror</button><button class="btn ghost sm" data-reset>${icon('refresh', 15)}Reset pose</button><button class="btn ghost sm danger" data-delkey>${icon('trash', 15)}Delete key</button></div>
      </div>
      <div class="studio-panel card"><div class="tabs" data-tabs><button data-t="pose" class="on">Pose</button><button data-t="settings">Settings</button></div><div class="panel-body" data-panel></div></div>
    </div></div>`;
  const $ = (s) => view.querySelector(s);
  const cv = $('canvas'); const stage = $('.sp-stage');
  let tab = 'pose', geo = null, drag = null, dstart = null, raf, last = performance.now();
  const dpr = () => Math.min(2, devicePixelRatio || 1);
  const fit = () => { const r = stage.getBoundingClientRect(); cv.width = Math.round(r.width * dpr()); cv.height = Math.round(r.height * dpr()); };
  const len = () => (m.loop ? m.cycle || m.dur : m.dur) || 1;
  function loop(now) {
    const dt = (now - last) / 1000; last = now;
    if (playing) t = (t + dt) % len();
    const key = m.keys[sel];
    const pose = playing ? samplePose(m.keys, t / len()) : key;
    geo = { ...drawCharStage(cv, ch(), 'idle', now / 1000, m.expr || 'neutral', { pose, fill: 0.7, ground: 0.84 }), facing: 1 };
    if (!playing) drawHandles(cv.getContext('2d'), ch(), key, geo, drag, dpr());
    $('[data-tm]').textContent = playing ? `${t.toFixed(2)}s / ${len().toFixed(1)}s` : `Key ${sel + 1} of ${m.keys.length} · ${(key.t * len()).toFixed(2)}s`;
    const ph = $('[data-ph]'); if (ph) ph.style.left = (playing ? (t / len()) * 100 : key.t * 100) + '%';
    raf = requestAnimationFrame(loop);
  }
  addEventListener('resize', fit); fit(); raf = requestAnimationFrame(loop);

  const setPlaying = (p) => { playing = p; $('[data-pp]').innerHTML = icon(p ? 'pause' : 'play', 22); $('[data-hint]').hidden = p; };
  setPlaying(playing);
  $('[data-pp]').onclick = () => setPlaying(!playing);
  $('[data-aname]').textContent = ch().name;
  $('[data-actor]').onclick = () => {
    const s = sheet({ title: 'Preview with…', body: `<div class="who-grid">${App.allCharacters().slice(0, 40).map((c) => `<button data-v="${c.id}">${esc(c.name)}</button>`).join('')}</div>` });
    s.body.onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; chId = b.dataset.v; localStorage.setItem('as.motionActor', chId); $('[data-aname]').textContent = ch().name; s.close(); };
  };

  // pointer posing
  const px = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * cv.width, ((e.clientY - r.top) / r.height) * cv.height]; };
  cv.addEventListener('pointerdown', (e) => {
    if (playing) { setPlaying(false); return; }
    const [x, y] = px(e); const j = pickJoint(ch(), m.keys[sel], geo, x, y, 28 * dpr()); if (!j) return;
    drag = j; const L = [(x - geo.ox) / geo.s, (y - geo.gy) / geo.s]; dstart = { x: L[0], y: L[1], hipX: m.keys[sel].hipX || 0, hipY: m.keys[sel].hipY || 0 }; cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => { if (!drag) return; const [x, y] = px(e); dragJoint(ch(), m.keys[sel], drag, x, y, geo, dstart); dirty = true; if (tab === 'pose') syncSliders(); });
  const up = () => { drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  // key strip
  function renderStrip() {
    const tr = $('[data-track]');
    tr.innerHTML = m.keys.map((k, i) => `<button class="ks-key ${i === sel ? 'on' : ''}" data-k="${i}" style="left:${k.t * 100}%" title="Keyframe ${i + 1}">${i + 1}</button>`).join('') + '<i class="ks-ph" data-ph></i>';
  }
  let kdrag = null;
  $('[data-track]').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-k]'); const r = $('[data-track]').getBoundingClientRect(); const p = clamp((e.clientX - r.left) / r.width, 0, 1);
    if (b) { sel = +b.dataset.k; setPlaying(false); renderStrip(); renderPanel(); if (sel > 0 && sel < m.keys.length - 1) { kdrag = sel; $('[data-track]').setPointerCapture(e.pointerId); } return; }
    setPlaying(false); t = p * len();
    // select nearest key
    let best = 0; m.keys.forEach((k, i) => { if (Math.abs(k.t - p) < Math.abs(m.keys[best].t - p)) best = i; }); sel = best; renderStrip(); renderPanel();
  });
  $('[data-track]').addEventListener('pointermove', (e) => {
    if (kdrag == null) return; const r = $('[data-track]').getBoundingClientRect(); const p = clamp((e.clientX - r.left) / r.width, 0.01, 0.99);
    const lo = m.keys[kdrag - 1].t + 0.02, hi = m.keys[kdrag + 1].t - 0.02; m.keys[kdrag].t = Math.round(clamp(p, lo, hi) * 100) / 100; dirty = true;
    const el = $(`[data-k="${kdrag}"]`); if (el) el.style.left = m.keys[kdrag].t * 100 + '%';
  });
  $('[data-track]').addEventListener('pointerup', () => (kdrag = null));

  $('[data-addkey]').onclick = () => {
    // add between selected key and next
    const a = m.keys[sel], b = m.keys[sel + 1] || null;
    const tt = playing ? t / len() : b ? (a.t + b.t) / 2 : Math.min(1, a.t + 0.1);
    setPlaying(false);
    if (m.keys.some((k) => Math.abs(k.t - tt) < 0.015)) return toast('A keyframe already exists there');
    const pose = { ...REST, ...samplePose(m.keys, tt), t: Math.round(tt * 100) / 100 }; delete pose.mouth;
    m.keys.push(pose); m.keys.sort((x, y) => x.t - y.t); sel = m.keys.indexOf(pose); dirty = true; renderStrip(); renderPanel(); toast('Keyframe added — now pose it', 'ok');
  };
  $('[data-delkey]').onclick = () => { if (m.keys.length <= 2) return toast('A motion needs at least 2 keyframes'); if (sel === 0 || sel === m.keys.length - 1) { m.keys.splice(sel, 1); if (sel === 0) m.keys[0].t = 0; else m.keys[m.keys.length - 1].t = 1; } else m.keys.splice(sel, 1); sel = Math.max(0, sel - 1); dirty = true; renderStrip(); renderPanel(); };
  $('[data-copy]').onclick = () => { clipboard = { ...m.keys[sel] }; delete clipboard.t; toast('Pose copied'); };
  $('[data-paste]').onclick = () => { if (!clipboard) return toast('Copy a pose first'); Object.assign(m.keys[sel], clipboard); dirty = true; renderPanel(); };
  $('[data-mirror]').onclick = () => { const k = m.keys[sel]; [k.uaR, k.uaL] = [k.uaL, k.uaR]; [k.faR, k.faL] = [k.faL, k.faR]; [k.thR, k.thL] = [k.thL, k.thR]; [k.shR, k.shL] = [k.shL, k.shR]; dirty = true; renderPanel(); };
  $('[data-reset]').onclick = () => { const tt = m.keys[sel].t; m.keys[sel] = { ...REST, t: tt }; dirty = true; renderPanel(); };

  // panel
  const panels = {
    pose: () => `<p class="muted small">Fine-tune keyframe ${sel + 1}. Front limbs are orange, back limbs blue.</p>${BONES.map((b) => slider('b.' + b, BONE_LABELS[b], Math.round(m.keys[sel][b] ?? REST[b]), BONE_RANGE[b][0], BONE_RANGE[b][1], 1)).join('')}`,
    settings: () => `
      <div class="field"><span>Icon</span><div class="emoji-row">${EMOJIS.map((e) => `<button class="${m.icon === e ? 'on' : ''}" data-icon="${e}">${e}</button>`).join('')}</div></div>
      <label class="toggle"><input type="checkbox" data-f="loop" ${m.loop ? 'checked' : ''}/><span></span>Loop (repeats while the clip plays, like walking)</label>
      ${slider('len', m.loop ? 'Cycle length (s)' : 'Duration (s)', len(), 0.3, 6, 0.1)}
      ${!m.loop ? `<label class="toggle"><input type="checkbox" data-f="hold" ${m.hold ? 'checked' : ''}/><span></span>Hold the last pose (e.g. sit, lie down)</label>` : ''}
      <label class="toggle"><input type="checkbox" data-f="travel" ${m.travel ? 'checked' : ''}/><span></span>Moves across the stage by default</label>
      <div class="field"><span>Expression while doing it</span><div class="emoji-row"><button class="${!m.expr ? 'on' : ''}" data-ex="">Auto</button>${EXPRESSIONS.map((x) => `<button class="${m.expr === x ? 'on' : ''}" data-ex="${x}">${EXPR_EMOJI[x]}</button>`).join('')}</div></div>
      <label class="toggle"><input type="checkbox" data-f="talking" ${m.talking ? 'checked' : ''}/><span></span>Mouth moves (talking)</label>
      <div class="field"><span>Start from a preset</span><select class="input" data-f="base"><option value="">Choose a preset to copy its keyframes…</option>${MOTIONS.filter((x) => !x.alias).map((x) => `<option value="${x.id}">${x.icon} ${esc(x.name)}</option>`).join('')}</select></div>`,
  };
  const renderPanel = () => { $('[data-panel]').innerHTML = panels[tab](); };
  const syncSliders = () => { const k = m.keys[sel]; view.querySelectorAll('[data-sl^="b."]').forEach((s) => { const b = s.dataset.sl.slice(2); s.value = Math.round(k[b] ?? REST[b]); s.parentElement.querySelector('output').textContent = s.value; }); };
  $('[data-tabs]').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; tab = b.dataset.t; view.querySelectorAll('[data-t]').forEach((x) => x.classList.toggle('on', x === b)); renderPanel(); };
  bindControls($('[data-panel]'), (key, v) => {
    dirty = true;
    if (key.startsWith('b.')) { setPlaying(false); m.keys[sel][key.slice(2)] = v; return; }
    if (key === 'len') { m.dur = v; m.cycle = v; return; }
    if (key === 'base') { if (!v) return; const b = getMotion(v); m.keys = clone(b.keys).map((k) => ({ ...REST, ...k })); m.loop = !!b.loop; m.hold = !!b.hold; m.cycle = b.cycle || b.dur; m.dur = b.dur; m.travel = !!b.travel; sel = 0; renderStrip(); renderPanel(); toast(`Copied keyframes from ${b.name}`, 'ok'); return; }
    m[key] = v; if (key === 'loop') renderPanel();
  });
  $('[data-panel]').addEventListener('click', (e) => {
    const i = e.target.closest('[data-icon]'); if (i) { m.icon = i.dataset.icon; dirty = true; renderPanel(); }
    const x = e.target.closest('[data-ex]'); if (x) { m.expr = x.dataset.ex || undefined; dirty = true; renderPanel(); }
  });
  const nameEl = $('[data-name]'); nameEl.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); nameEl.blur(); } }; nameEl.oninput = () => { m.name = nameEl.textContent.trim(); dirty = true; };

  $('[data-save]').onclick = async () => {
    m.name = m.name || 'My motion'; m.cat = 'My motions';
    const data = clone(m); delete data.id;
    const item = await Library.save('motion', { id: libId || undefined, name: m.name, data });
    await App.loadLibrary(); dirty = false; toast('Motion saved — find it under “My motions” when adding an action', 'ok', 3500);
    if (!libId) { libId = item.id; history.replaceState(null, '', '#/motions/' + item.id); }
  };
  renderStrip(); renderPanel();
  const onUnload = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
  addEventListener('beforeunload', onUnload);
  return () => { cancelAnimationFrame(raf); removeEventListener('resize', fit); removeEventListener('beforeunload', onUnload); };
}
