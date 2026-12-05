// Sheet importer: drop in a character sheet or a landscape sheet and every character / scene on it
// becomes part of your studio. Characters are cut out of their background automatically.
import { App, go } from '../app.js';
import { Library } from '../store.js';
import { icon, toast, busy, seg } from './kit.js';
import { esc } from '../util.js';

const MAX_W = 2400;

export default async function (view) {
  let mode = 'characters'; let img = null; let found = []; let grid = { rows: 5, cols: 8, top: 0, inset: 0.012 };
  view.innerHTML = `<div class="page import-page">
    <header class="page-head"><div class="grow"><p class="eyebrow">Studio</p><h1>Import a sheet</h1><p class="muted">Upload a character sheet or a landscape sheet. Everything on it is cut out, named and added to your studio, and stories cast it automatically by name and keywords.</p></div></header>
    <div class="card import-card">
      <div class="row gap wrap import-top">${seg('mode', [['characters', 'Character sheet'], ['scenes', 'Landscape sheet']], mode)}
        <label class="btn primary">${icon('upload', 18)}Choose image<input type="file" accept="image/*" hidden data-file/></label></div>
      <div class="import-drop" data-drop><div class="muted">${icon('image', 28)}<p>Drop a sheet here, or choose an image.<br/><small>PNG, JPG or WebP · plain, white or checkerboard backgrounds work best</small></p></div></div>
      <div class="import-controls" data-controls hidden></div>
      <div class="import-preview" data-preview hidden><canvas data-cv></canvas></div>
      <div class="import-list" data-list></div>
      <div class="row gap import-save" data-savebar hidden><span class="muted grow" data-count></span><button class="btn primary" data-save>${icon('check', 18)}Add to my studio</button></div>
    </div>
  </div>`;
  const $ = (s) => view.querySelector(s);
  const cv = $('[data-cv]');
  $('[data-seg="mode"]').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.v; view.querySelectorAll('[data-seg="mode"] button').forEach((x) => x.classList.toggle('on', x === b)); if (img) analyse(); };
  const load = async (file) => {
    if (!file) return;
    const url = URL.createObjectURL(file); const im = new Image(); im.src = url; await im.decode();
    const k = Math.min(1, MAX_W / im.naturalWidth); const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); img = c;
    if (mode === 'characters' && c.width / c.height > 1.25 && /landscape|scene|background/i.test(file.name)) { mode = 'scenes'; }
    $('[data-drop]').hidden = true; analyse();
  };
  $('[data-file]').onchange = (e) => load(e.target.files[0]);
  const drop = $('[data-drop]');
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); load(e.dataTransfer.files[0]); };

  function analyse() {
    $('[data-preview]').hidden = false; $('[data-controls]').hidden = false;
    if (mode === 'characters') {
      found = detectCharacters(img);
      // one giant "character" filling the sheet means this is really a landscape grid
      if (found.length <= 1 && (!found[0] || found[0].w * found[0].h > img.width * img.height * 0.45)) { mode = 'scenes'; view.querySelectorAll('[data-seg="mode"] button').forEach((x) => x.classList.toggle('on', x.dataset.v === 'scenes')); toast('Looks like a landscape sheet — slicing it into backgrounds'); return analyse(); }
      renderControlsChars();
    }
    else { grid = guessGrid(img, grid); renderControlsScenes(); found = sliceGrid(img, grid); }
    drawPreview(); renderList();
  }
  function renderControlsChars() {
    $('[data-controls]').innerHTML = `<label class="field"><span>Background tolerance</span><input type="range" min="8" max="90" value="${tol}" data-tol/></label><p class="muted small">Found characters are outlined. Untick any you don't want and give each one a name and a few keywords (e.g. <i>knight, soldier</i>) so stories cast them automatically.</p>`;
    $('[data-tol]').onchange = (e) => { tol = +e.target.value; found = detectCharacters(img); drawPreview(); renderList(); };
  }
  function renderControlsScenes() {
    const c = $('[data-controls]');
    c.innerHTML = `<div class="row gap wrap"><label class="field"><span>Rows</span><input class="input" type="number" min="1" max="12" value="${grid.rows}" data-g="rows"/></label><label class="field"><span>Columns</span><input class="input" type="number" min="1" max="12" value="${grid.cols}" data-g="cols"/></label><label class="field"><span>Skip header (px)</span><input class="input" type="number" min="0" max="${img.height >> 1}" value="${grid.top}" data-g="top"/></label></div><p class="muted small">Each cell becomes a background. Label strips and gutters inside a cell are trimmed automatically.</p>`;
    c.oninput = (e) => { const k = e.target.dataset.g; if (!k) return; grid[k] = Math.max(0, +e.target.value || 0); grid.auto = false; found = sliceGrid(img, grid); drawPreview(); renderList(); };
  }
  function drawPreview() {
    cv.width = img.width; cv.height = img.height; const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0);
    ctx.lineWidth = Math.max(2, img.width / 500);
    found.forEach((f, i) => { ctx.strokeStyle = f.on ? '#ff7a59' : 'rgba(255,255,255,.35)'; ctx.setLineDash(f.on ? [] : [8, 8]); ctx.strokeRect(f.x, f.y, f.w, f.h); ctx.fillStyle = f.on ? '#ff7a59' : '#555'; ctx.fillRect(f.x, f.y, 30 + String(i + 1).length * 12, 30); ctx.fillStyle = '#fff'; ctx.font = '700 22px Inter, sans-serif'; ctx.fillText(i + 1, f.x + 8, f.y + 23); });
    ctx.setLineDash([]);
  }
  function renderList() {
    const L = $('[data-list]'); L.innerHTML = '';
    found.forEach((f, i) => {
      const row = document.createElement('div'); row.className = 'imp-item' + (f.on ? '' : ' off');
      const th = f.canvas; const t = document.createElement('canvas'); const s = Math.min(120 / th.width, 120 / th.height); t.width = Math.max(1, th.width * s); t.height = Math.max(1, th.height * s); t.getContext('2d').drawImage(th, 0, 0, t.width, t.height);
      row.innerHTML = `<label class="imp-check"><input type="checkbox" ${f.on ? 'checked' : ''}/><span>${i + 1}</span></label><div class="imp-thumb ${mode === 'characters' ? 'checker' : ''}"></div><div class="imp-fields"><input class="input" placeholder="Name" value="${esc(f.name)}" data-n/><input class="input" placeholder="Keywords, comma separated" value="${esc(f.kw)}" data-k/>${mode === 'characters' ? `<div class="row gap"><select class="input" data-gn><option value="m" ${f.g === 'm' ? 'selected' : ''}>Male voice</option><option value="f" ${f.g === 'f' ? 'selected' : ''}>Female voice</option><option value="n" ${f.g === 'n' ? 'selected' : ''}>Creature</option></select><select class="input" data-h>${[['0.6', 'Small (child / pet)'], ['0.8', 'Short'], ['1', 'Adult'], ['1.15', 'Tall'], ['1.4', 'Giant']].map(([v, l]) => `<option value="${v}" ${+v === f.h ? 'selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}</div>`;
      row.querySelector('.imp-thumb').appendChild(t);
      row.querySelector('input[type=checkbox]').onchange = (e) => { f.on = e.target.checked; row.classList.toggle('off', !f.on); drawPreview(); count(); };
      row.querySelector('[data-n]').oninput = (e) => (f.name = e.target.value);
      row.querySelector('[data-k]').oninput = (e) => (f.kw = e.target.value);
      const gn = row.querySelector('[data-gn]'); if (gn) gn.onchange = (e) => (f.g = e.target.value);
      const h = row.querySelector('[data-h]'); if (h) h.onchange = (e) => (f.h = +e.target.value);
      L.appendChild(row);
    });
    count();
  }
  const count = () => { const n = found.filter((f) => f.on).length; $('[data-savebar]').hidden = !found.length; $('[data-count]').textContent = `${n} ${mode === 'characters' ? 'character' : 'background'}${n === 1 ? '' : 's'} selected`; };
  $('[data-save]').onclick = async (e) => {
    const list = found.filter((f) => f.on); if (!list.length) return;
    busy(e.currentTarget, true, 'Adding…');
    try {
      let i = 0;
      for (const f of list) {
        i++; const name = f.name.trim() || (mode === 'characters' ? `Character ${i}` : `Scene ${i}`);
        const kw = [name.toLowerCase(), ...f.kw.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)];
        if (mode === 'characters') {
          const url = toURL(f.canvas, 600, 'image/webp', 0.9);
          const meta = { n: f.meta.n, c: f.meta.c, lx: f.meta.lx, fx: f.meta.fx, bust: f.meta.bust, ar: f.canvas.width / f.canvas.height };
          await Library.save('character', { name, data: { name, gender: f.g, keywords: kw, species: f.g === 'n' ? 'animal' : 'human', art: true, group: 'My imports', sprite: { idle: url, meta }, rig: { height: f.h, build: 1, head: 1, arm: 1, leg: 1, torso: 1, shoulders: 1 }, voice: { preset: f.g === 'f' ? 'woman' : f.g === 'n' ? 'monster' : 'man', hd: f.g === 'f' ? 'woman' : f.g === 'n' ? 'beast' : 'man', rate: 1 } } });
        } else {
          const url = toURL(f.canvas, 1600, 'image/jpeg', 0.88);
          await Library.save('location', { name, data: { bg: { preset: 'meadow', time: null, weather: null, image: url }, props: [], keywords: kw } });
        }
      }
      await App.loadLibrary(); toast(`${list.length} added to your studio`, 'ok'); go(mode === 'characters' ? '/characters' : '/locations');
    } catch (err) { toast(err.message || 'Import failed', 'err'); busy(e.currentTarget, false); }
  };
}

let tol = 34;

// ---------------------------------------------------------------- characters: background removal + blob detection
function detectCharacters(src) {
  const first = detectIn(src, false);
  // sheets that sit every character on its own card: the "figures" found are really cards — cut each one again
  const cards = first.filter((f) => f.fill > 0.82);
  if (cards.length >= Math.max(2, first.length * 0.5)) {
    const out = [];
    for (const f of first) {
      if (f.fill <= 0.82) { out.push(f); continue; }
      const card = document.createElement('canvas'); card.width = f.w; card.height = f.h; card.getContext('2d').drawImage(src, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
      const inner = detectIn(card, true)[0]; if (!inner) continue;
      out.push({ ...inner, x: f.x + inner.x, y: f.y + inner.y });
    }
    return out;
  }
  return first;
}
function detectIn(src, single) {
  // work at a reduced resolution for speed, map boxes back to full size
  const k = Math.min(1, 900 / src.width); const w = Math.round(src.width * k), h = Math.round(src.height * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  const bgs = borderColors(d, w, h);
  const isBg = (i) => { const r = d[i], g = d[i + 1], b = d[i + 2]; if (d[i + 3] < 20) return true; for (const q of bgs) if (Math.abs(r - q[0]) + Math.abs(g - q[1]) + Math.abs(b - q[2]) < tol * 3) return true; return false; };
  const mask = floodBackground(w, h, (p) => isBg(p * 4));
  // connected components of foreground
  const lab = new Int32Array(w * h).fill(-1); const comps = [];
  for (let p = 0; p < w * h; p++) {
    if (mask[p] || lab[p] >= 0) continue;
    const id = comps.length; const st = [p]; lab[p] = id; let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0;
    while (st.length) { const q = st.pop(); const qx = q % w, qy = (q / w) | 0; n++; if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = qx + dx, ny = qy + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const np = ny * w + nx; if (!mask[np] && lab[np] < 0) { lab[np] = id; st.push(np); } } }
    comps.push({ x0, y0, x1, y1, n });
  }
  let boxes = comps.filter((b) => b.n > w * h * 0.0006);
  // merge parts of the same figure (e.g. a hat or a sword separated by a gap)
  const gap = w * 0.012; let merged = true;
  while (merged) { merged = false; for (let i = 0; i < boxes.length && !merged; i++) for (let j = i + 1; j < boxes.length && !merged; j++) { const a = boxes[i], b = boxes[j]; if (a.x0 - gap <= b.x1 && b.x0 - gap <= a.x1 && a.y0 - gap <= b.y1 && b.y0 - gap <= a.y1) { boxes[i] = { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), n: a.n + b.n }; boxes.splice(j, 1); merged = true; } } }
  // name labels and stray text are short and wide: drop anything much shorter than the typical figure
  const hs = boxes.map((b) => b.y1 - b.y0).sort((a, b) => a - b); const med = hs[hs.length >> 1] || 1;
  if (single) { // inside one card: keep the figure (biggest blob), drop the caption text under it
    boxes.sort((a, b) => b.n - a.n); const main = boxes[0]; if (!main) return [];
    boxes = [boxes.filter((b) => b === main || (b.y1 - b.y0 > (main.y1 - main.y0) * 0.35 && b.y0 < main.y1)).reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), n: a.n + b.n }))];
  } else
  boxes = boxes.filter((b) => b.y1 - b.y0 > med * 0.45 && (b.y1 - b.y0) / Math.max(1, b.x1 - b.x0) > 0.45);
  boxes.sort((a, b) => (Math.abs(a.y0 - b.y0) > med * 0.5 ? a.y0 - b.y0 : a.x0 - b.x0));
  const fullMask = mask; const tallest = Math.max(...boxes.map((b) => b.y1 - b.y0), 1);
  return boxes.map((b, i) => {
    const pad = 2; const bx = Math.max(0, b.x0 - pad), by = Math.max(0, b.y0 - pad), bw = Math.min(w, b.x1 + pad + 1) - bx, bh = Math.min(h, b.y1 + pad + 1) - by;
    const X = Math.round(bx / k), Y = Math.round(by / k), W = Math.round(bw / k), H = Math.round(bh / k);
    const cut = document.createElement('canvas'); cut.width = W; cut.height = H; const cx = cut.getContext('2d'); cx.drawImage(src, X, Y, W, H, 0, 0, W, H);
    // apply the (upscaled, softened) mask, keeping only this figure's components
    const m = document.createElement('canvas'); m.width = bw; m.height = bh; const mx = m.getContext('2d'); const md = mx.createImageData(bw, bh);
    for (let yy = 0; yy < bh; yy++) for (let xx = 0; xx < bw; xx++) { const p = (by + yy) * w + bx + xx; const keep = !fullMask[p] && lab[p] >= 0 && inBox(comps[lab[p]], b); md.data[(yy * bw + xx) * 4 + 3] = keep ? 255 : 0; }
    mx.putImageData(md, 0, 0);
    cx.globalCompositeOperation = 'destination-in'; cx.imageSmoothingEnabled = true; cx.filter = 'blur(0.6px)'; cx.drawImage(m, 0, 0, W, H); cx.filter = 'none';
    const bust = touchesBottomFlat(fullMask, w, b);
    const ar = W / H;
    return { x: X, y: Y, w: W, h: H, fill: b.n / Math.max(1, (b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1)), canvas: trimAlpha(cut), on: true, name: '', kw: '', g: 'm', h: Math.round(((b.y1 - b.y0) / tallest) * 10) / 10 >= 0.75 ? 1 : 0.7, meta: { n: bust ? 0.36 : 0.25, c: null, lx: null, fx: 0.5, bust, ar } };
  });
}
const inBox = (c, b) => c.x0 >= b.x0 && c.x1 <= b.x1 && c.y0 >= b.y0 && c.y1 <= b.y1;
function touchesBottomFlat(mask, w, b) { // a portrait cut at the waist has a long straight bottom edge
  let run = 0; const y = b.y1; for (let x = b.x0; x <= b.x1; x++) if (!mask[y * w + x]) run++;
  return run > (b.x1 - b.x0) * 0.45;
}
function borderColors(d, w, h) {
  const bins = new Map(); const add = (x, y) => { const i = (y * w + x) * 4; const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4); const v = bins.get(key) || { n: 0, r: 0, g: 0, b: 0 }; v.n++; v.r += d[i]; v.g += d[i + 1]; v.b += d[i + 2]; bins.set(key, v); };
  for (let x = 0; x < w; x += 2) { add(x, 0); add(x, h - 1); add(x, 2); add(x, h - 3); }
  for (let y = 0; y < h; y += 2) { add(0, y); add(w - 1, y); add(2, y); add(w - 3, y); }
  const top = [...bins.values()].sort((a, b) => b.n - a.n); const total = top.reduce((a, v) => a + v.n, 0);
  return top.filter((v, i) => i < 3 && v.n > total * 0.08).map((v) => [v.r / v.n, v.g / v.n, v.b / v.n]);
}
function floodBackground(w, h, isBg) {
  const m = new Uint8Array(w * h); const st = [];
  const push = (p) => { if (!m[p] && isBg(p)) { m[p] = 1; st.push(p); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (st.length) { const p = st.pop(); const x = p % w, y = (p / w) | 0; if (x > 0) push(p - 1); if (x < w - 1) push(p + 1); if (y > 0) push(p - w); if (y < h - 1) push(p + w); }
  // also clear enclosed background pockets (between arms and body) that match the backdrop exactly
  for (let p = 0; p < w * h; p++) if (!m[p] && isBg(p)) { let bgN = 0; const x = p % w, y = (p / w) | 0; for (const q of [p - 1, p + 1, p - w, p + w]) if (q >= 0 && q < w * h && m[q]) bgN++; if (bgN >= 2 && x > 0 && y > 0) m[p] = 1; }
  return m;
}
function trimAlpha(c) {
  const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++) if (d[(y * c.width + xx) * 4 + 3] > 24) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return c; const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); return o;
}

// ---------------------------------------------------------------- landscapes: grid slicing
function guessGrid(src, g) {
  if (g.auto === false) return g;
  // gutters are rows/columns with very low variance; count the gaps between them
  const k = Math.min(1, 800 / src.width); const w = Math.round(src.width * k), h = Math.round(src.height * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data;
  const lineVar = (n, len, at) => { let s = 0, s2 = 0; for (let i = 0; i < len; i++) { const p = at(i) * 4; const l = d[p] * 0.3 + d[p + 1] * 0.59 + d[p + 2] * 0.11; s += l; s2 += l * l; } const m = s / len; return s2 / len - m * m; };
  const runs = (flags) => { let n = 0, inC = false; for (const f of flags) { if (!f && !inC) { n++; inC = true; } else if (f) inC = false; } return n; };
  const cols = []; for (let xx = 0; xx < w; xx++) cols.push(lineVar(xx, h, (i) => i * w + xx) < 60);
  const rows = []; for (let yy = 0; yy < h; yy++) rows.push(lineVar(yy, w, (i) => yy * w + i) < 60);
  const nc = runs(cols), nr = runs(rows);
  return { ...g, rows: nr >= 1 && nr <= 12 ? nr : g.rows, cols: nc >= 1 && nc <= 12 ? nc : g.cols, auto: true };
}
function sliceGrid(src, g) {
  const out = []; const top = g.top || 0; const cw = src.width / g.cols, ch = (src.height - top) / g.rows;
  for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) {
    let x = Math.round(c * cw), y = Math.round(top + r * ch), w = Math.round(cw), h = Math.round(ch);
    const ins = Math.round(Math.min(w, h) * g.inset); x += ins; y += ins; w -= ins * 2; h -= ins * 2;
    const cut = document.createElement('canvas'); cut.width = w; cut.height = h; cut.getContext('2d').drawImage(src, x, y, w, h, 0, 0, w, h);
    const t = trimUniform(cut);
    out.push({ x, y, w, h, canvas: t, on: true, name: '', kw: '' });
  }
  return out;
}
// remove flat gutters and caption strips (a uniform band at the bottom or top of a cell)
function trimUniform(c) {
  const x = c.getContext('2d', { willReadFrequently: true }); const { width: w, height: h } = c; const d = x.getImageData(0, 0, w, h).data;
  const rowFlat = (y) => { let s = 0, s2 = 0; for (let i = 0; i < w; i += 2) { const p = (y * w + i) * 4; const l = d[p] + d[p + 1] + d[p + 2]; s += l; s2 += l * l; } const n = Math.ceil(w / 2); const m = s / n; return s2 / n - m * m < 400; };
  const colFlat = (xx) => { let s = 0, s2 = 0; for (let i = 0; i < h; i += 2) { const p = (i * w + xx) * 4; const l = d[p] + d[p + 1] + d[p + 2]; s += l; s2 += l * l; } const n = Math.ceil(h / 2); const m = s / n; return s2 / n - m * m < 400; };
  let y0 = 0, y1 = h - 1, x0 = 0, x1 = w - 1;
  while (y0 < h * 0.3 && rowFlat(y0)) y0++; while (y1 > h * 0.7 && rowFlat(y1)) y1--;
  while (x0 < w * 0.2 && colFlat(x0)) x0++; while (x1 > w * 0.8 && colFlat(x1)) x1--;
  // a caption strip: text on a flat band. Detect a band of mostly-flat rows near the bottom and cut above it.
  let flatRun = 0; for (let y = y1; y > h * 0.72; y--) { let flat = 0; for (let i = 0; i < w; i += 4) { const p = (y * w + i) * 4, q = (y * w + Math.min(w - 1, i + 4)) * 4; if (Math.abs(d[p] - d[q]) + Math.abs(d[p + 1] - d[q + 1]) + Math.abs(d[p + 2] - d[q + 2]) < 12) flat++; } if (flat > (w / 4) * 0.7) flatRun++; else if (flatRun > h * 0.06) { y1 = y; break; } else flatRun = 0; }
  if (x0 === 0 && y0 === 0 && x1 === w - 1 && y1 === h - 1) return c;
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); return o;
}
function toURL(c, maxSide, type, q) {
  const k = Math.min(1, maxSide / Math.max(c.width, c.height)); if (k >= 1) return c.toDataURL(type, q);
  const o = document.createElement('canvas'); o.width = Math.round(c.width * k); o.height = Math.round(c.height * k); const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return o.toDataURL(type, q);
}
