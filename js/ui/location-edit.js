// Location Studio: base set, time, weather, custom image and draggable props.
import { App, go } from '../app.js';
import { Library } from '../store.js';
import { LOCATIONS, LOC_BY_ID, TIMES, WEATHER, PROPS, GROUND, PROP_CATS } from '../world.js';
import { icon, toast, seg, slider, bindControls, sheet } from './kit.js';
import { esc, clone, uid, clamp, fileToDataURL } from '../util.js';
import { locThumb } from './common.js';

export default async function (view, [id]) {
  let item = App.locs.find((l) => l.id === id);
  let name, data;
  if (item) { name = item.name; data = clone(item.data); }
  else { const base = LOC_BY_ID[id] || LOC_BY_ID.meadow; name = id === 'new' ? 'My location' : base.name + ' (custom)'; data = { bg: { preset: base.id, time: null, weather: null }, props: [] }; }
  data.props = data.props || [];
  let sel = null, dirty = false;
  const W = 1600, H = 900;

  view.innerHTML = `<div class="page studio">
    <header class="page-head"><div class="grow"><a class="crumb" href="#/locations">${icon('left', 16)}Locations</a>
      <h1 contenteditable="true" spellcheck="false" data-name>${esc(name)}</h1><p class="muted">Tap a prop to select it, drag to move. Saved locations appear in the scene location picker.</p></div>
      <div class="head-actions"><button class="btn primary" data-save>${icon('check', 18)}Save location</button></div></header>
    <div class="studio-grid wide-left">
      <div class="studio-preview card"><div class="sp-stage land"><canvas width="1600" height="900"></canvas></div>
        <div class="row gap wrap center"><button class="btn soft sm" data-addprop>${icon('plus', 15)}Add prop</button><span data-selbar class="row gap"></span></div></div>
      <div class="studio-panel card"><div class="panel-body" data-panel></div></div>
    </div></div>`;
  const $ = (s) => view.querySelector(s);
  const cv = $('canvas'); const ctx = cv.getContext('2d');
  let raf; const t0 = performance.now();
  const loop = (now) => {
    const t = (now - t0) / 1000; locThumb(cv, data.bg, data.props, t);
    if (data.bg.image) { const k = cv.width / W; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.setLineDash([12, 10]); ctx.beginPath(); ctx.moveTo(0, GROUND * H * k); ctx.lineTo(cv.width, GROUND * H * k); ctx.stroke(); ctx.setLineDash([]); }
    const p = sel && data.props.find((x) => x.id === sel);
    if (p) { ctx.setTransform(1, 0, 0, 1, 0, 0); const k = cv.width / W; ctx.strokeStyle = '#ff7a59'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); const r = 130 * (p.s || 1) * k; ctx.strokeRect(p.x * W * k - r, (p.y ?? GROUND) * H * k - r * 2, r * 2, r * 2); ctx.setLineDash([]); }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  const world = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    const [x, y] = world(e);
    let best = null, bd = Infinity;
    for (const p of data.props) { const s = p.s || 1; const cx = p.x * W, cy = (p.y ?? GROUND) * H - 110 * s; if (Math.abs(x - cx) < 140 * s && Math.abs(y - cy) < 150 * s) { const d = Math.hypot(x - cx, y - cy); if (d < bd) { bd = d; best = p; } } }
    sel = best ? best.id : null; renderPanel(); renderSel();
    if (best) { drag = { p: best, x0: x, y0: y, px: best.x, py: best.y ?? GROUND }; cv.setPointerCapture(e.pointerId); }
  });
  cv.addEventListener('pointermove', (e) => { if (!drag) return; const [x, y] = world(e); drag.p.x = Math.round(clamp(drag.px + (x - drag.x0) / W, -0.2, 1.2) * 1000) / 1000; drag.p.y = Math.round(clamp(drag.py + (y - drag.y0) / H, 0.3, 1.05) * 1000) / 1000; dirty = true; });
  const up = () => { if (drag) renderPanel(); drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  function renderSel() {
    const p = sel && data.props.find((x) => x.id === sel);
    $('[data-selbar]').innerHTML = p ? `<button class="btn ghost sm" data-flip>${icon('flip', 15)}Mirror</button><button class="btn ghost sm" data-dup>${icon('copy', 15)}Duplicate</button><button class="btn ghost sm danger" data-del>${icon('trash', 15)}Delete</button>` : '';
    if (!p) return;
    $('[data-flip]').onclick = () => { p.flip = !p.flip; dirty = true; };
    $('[data-dup]').onclick = () => { const c = { ...clone(p), id: uid('prop'), x: clamp(p.x + 0.08, -0.2, 1.2) }; data.props.push(c); sel = c.id; dirty = true; renderPanel(); };
    $('[data-del]').onclick = () => { data.props = data.props.filter((x) => x !== p); sel = null; dirty = true; renderPanel(); renderSel(); };
  }
  function renderPanel() {
    const p = sel && data.props.find((x) => x.id === sel);
    const b = data.bg;
    $('[data-panel]').innerHTML = `
      ${p ? `<div class="insp-head"><div><h3>${PROPS[p.type]?.emoji || ''} ${PROPS[p.type]?.name || p.type}</h3><small>Selected prop</small></div></div>
        ${slider('px', 'Horizontal', p.x, -0.2, 1.2, 0.01)}${slider('py', 'Vertical', p.y ?? GROUND, 0.3, 1.05, 0.01)}${slider('ps', 'Size', p.s || 1, 0.2, 3, 0.05)}
        <label class="toggle"><input type="checkbox" data-f="front" ${p.front ? 'checked' : ''}/><span></span>In front of characters</label><hr/>` : ''}
      <div class="field"><span>Base set</span><div class="loc-mini">${LOCATIONS.map((l) => `<button class="${b.preset === l.id && !b.image ? 'on' : ''}" data-preset="${l.id}" title="${l.name}">${l.emoji}<small>${l.name}</small></button>`).join('')}</div></div>
      <div class="field"><span>Custom background image</span><div class="row gap"><label class="btn soft sm">${icon('image', 15)}${b.image ? 'Replace image' : 'Upload image'}<input type="file" accept="image/*" hidden data-img/></label>${b.image ? `<button class="btn ghost sm" data-noimg>${icon('x', 15)}Remove</button>` : ''}</div><small class="muted">Best: 16:9, 2560×1440 or larger, no people in it. Characters stand on the dashed floor line (84% down).</small></div>
      <div class="field"><span>Time of day</span>${seg('time', [['', 'Auto'], ...TIMES.map((t) => [t, t[0].toUpperCase() + t.slice(1)])], b.time || '')}</div>
      <div class="field"><span>Weather</span><div class="chips wrap">${WEATHER.map((w) => `<button class="chip sm ${(b.weather || 'none') === w ? 'on' : ''}" data-weather="${w}">${w}</button>`).join('')}</div></div>
      <label class="field"><span>Story keywords</span><input class="input" data-f="keywords" value="${esc((data.keywords || []).join(', '))}" placeholder="e.g. subway, platform, station, tracks"/><small class="muted">When a story mentions these words, this location is used for the scene automatically.</small></label>`;
    const pp = $('[data-panel]');
    pp.querySelectorAll('[data-preset]').forEach((x) => (x.onclick = () => { b.preset = x.dataset.preset; delete b.image; dirty = true; renderPanel(); }));
    pp.querySelectorAll('[data-weather]').forEach((x) => (x.onclick = () => { b.weather = x.dataset.weather; dirty = true; renderPanel(); }));
    const ni = pp.querySelector('[data-noimg]'); if (ni) ni.onclick = () => { delete b.image; dirty = true; renderPanel(); };
    pp.querySelector('[data-img]').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; b.image = await fileToDataURL(f, 2560); dirty = true; renderPanel(); };
  }
  bindControls($('[data-panel]'), (k, v) => {
    const p = sel && data.props.find((x) => x.id === sel); dirty = true;
    if (k === 'time') data.bg.time = v || null;
    if (k === 'keywords') { data.keywords = String(v).split(',').map((x) => x.trim().toLowerCase()).filter(Boolean); return; }
    if (!p) return;
    if (k === 'px') p.x = v; if (k === 'py') p.y = v; if (k === 'ps') p.s = v; if (k === 'front') p.front = v;
  });
  $('[data-addprop]').onclick = () => {
    const s = sheet({ title: 'Add a prop', body: (() => { const g = {}; for (const [k, v] of Object.entries(PROPS)) (g[v.cat || 'Other'] ||= []).push([k, v]); return [...PROP_CATS, 'Other'].filter((c) => g[c]).map((c) => `<div class="cat-label">${c}</div><div class="tile-grid big">${g[c].map(([k, v]) => `<button data-v="${k}"><span>${v.emoji}</span>${v.name}</button>`).join('')}</div>`).join(''); })() });
    s.body.onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; s.close(); const p = { id: uid('prop'), type: b.dataset.v, x: 0.3 + Math.random() * 0.4, y: GROUND, s: 1, flip: false, front: false }; data.props.push(p); sel = p.id; dirty = true; renderPanel(); renderSel(); };
  };
  const nameEl = $('[data-name]'); nameEl.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); nameEl.blur(); } }; nameEl.oninput = () => { name = nameEl.textContent.trim(); dirty = true; };
  $('[data-save]').onclick = async () => {
    const saved = await Library.save('location', { id: item?.id, name: name || 'My location', data: clone(data) });
    item = saved; await App.loadLibrary(); dirty = false; toast('Location saved', 'ok');
    history.replaceState(null, '', '#/locations/' + saved.id);
  };
  renderPanel(); renderSel();
  const onUnload = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
  addEventListener('beforeunload', onUnload);
  return () => { cancelAnimationFrame(raf); removeEventListener('beforeunload', onUnload); };
}
