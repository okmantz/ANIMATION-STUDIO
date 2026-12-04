// UI kit: icons, toasts, modals, sheets and small control builders.
import { esc } from '../util.js';

const P = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.8 3 2.6 3.5 5.2"/>',
  map: '<path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  move: '<circle cx="12" cy="5" r="2"/><path d="M12 7v6l-4 7M12 13l4 7M7 10h10"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  play: '<path d="M7 4.5v15l13-7.5z" fill="currentColor"/>',
  pause: '<rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor"/>',
  back: '<path d="M19 20 9 12l10-8zM5 4v16"/>',
  fwd: '<path d="m5 4 10 8-10 8zM19 4v16"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  upload: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M16 8V5.5A2.5 2.5 0 0 0 13.5 3h-8A2.5 2.5 0 0 0 3 5.5v8A2.5 2.5 0 0 0 5.5 16H8"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', up: '<path d="m18 15-6-6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>', check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  sparkles: '<path d="M12 3l1.8 4.6L18.5 9.5l-4.7 1.9L12 16l-1.8-4.6L5.5 9.5l4.7-1.9z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  wand: '<path d="m15 4 1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/><path d="M3 21 14 10"/><path d="m19 12 .6 1.4L21 14l-1.4.6L19 16l-.6-1.4L17 14l1.4-.6z"/>',
  camera: '<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8L9 4h6l1.7 2h1.8A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.8"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  volume: '<path d="M4 9.5v5h4l5 4.5V5L8 9.5z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19.5 5.5a9 9 0 0 1 0 13"/>',
  mute: '<path d="M4 9.5v5h4l5 4.5V5L8 9.5z"/><path d="m17 9 5 6M22 9l-5 6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  more: '<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
  zin: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M11 8v6M8 11h6"/>', zout: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M8 11h6"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>', smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5v.01M15 9.5v.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', save: '<path d="M5 3h11l4 4v14H4V4a1 1 0 0 1 1-1z"/><path d="M8 3v5h7M8 21v-7h8v7"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
  book: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20"/>',
  palette: '<path d="M12 3a9 9 0 0 0 0 18c1 0 1.5-.7 1.5-1.5 0-.4-.2-.8-.4-1.1-.3-.3-.4-.6-.4-1 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1.3" fill="currentColor"/><circle cx="10" cy="7" r="1.3" fill="currentColor"/><circle cx="15" cy="7.5" r="1.3" fill="currentColor"/>',
  bone: '<path d="M17 3a3 3 0 0 1 2.6 4.5A3 3 0 1 1 16 11.5L11.5 16a3 3 0 1 1-4 3.6A3 3 0 1 1 7.5 12.5L12 8a3 3 0 0 1 5-5z"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.1 8.1 20 20M8.1 15.9 20 4"/>', refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  flip: '<path d="M12 3v18M8 7 3 12l5 5zM16 7l5 5-5 5z"/>', loop: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  story: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/>',
};
export function icon(name, size = 20, cls = '') {
  return `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

export function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

let toastWrap;
export function toast(msg, kind = 'info', ms = 2600) {
  if (!toastWrap) { toastWrap = el('<div class="toasts" role="status" aria-live="polite"></div>'); document.body.appendChild(toastWrap); }
  const t = el(`<div class="toast ${kind}">${kind === 'ok' ? icon('check', 18) : kind === 'err' ? icon('x', 18) : icon('sparkles', 18)}<span>${esc(msg)}</span></div>`);
  toastWrap.appendChild(t); requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, ms);
}

// modal({ title, body: html|Node, actions:[{label, kind, onClick, close:true}], wide, onClose })
export function modal(o) {
  const root = el(`<div class="modal-back"><div class="modal ${o.wide ? 'wide' : ''} ${o.cls || ''}" role="dialog" aria-modal="true">
    ${o.title ? `<div class="modal-head"><h3>${esc(o.title)}</h3><button class="icon-btn" data-x aria-label="Close">${icon('x')}</button></div>` : ''}
    <div class="modal-body"></div>
    ${o.actions && o.actions.length ? '<div class="modal-foot"></div>' : ''}
  </div></div>`);
  const body = root.querySelector('.modal-body');
  if (typeof o.body === 'string') body.innerHTML = o.body; else if (o.body) body.appendChild(o.body);
  const close = (v) => { root.classList.remove('in'); setTimeout(() => root.remove(), 220); document.removeEventListener('keydown', onKey); o.onClose && o.onClose(v); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  root.addEventListener('pointerdown', (e) => { if (e.target === root && !o.sticky) close(); });
  root.querySelector('[data-x]')?.addEventListener('click', () => close());
  const foot = root.querySelector('.modal-foot');
  (o.actions || []).forEach((a) => {
    const b = el(`<button class="btn ${a.kind || 'soft'}">${a.icon ? icon(a.icon, 18) : ''}${esc(a.label)}</button>`);
    b.onclick = async () => { const r = a.onClick ? await a.onClick(root, b) : undefined; if (a.close !== false && r !== false) close(a.value ?? r); };
    foot.appendChild(b);
  });
  document.body.appendChild(root); requestAnimationFrame(() => root.classList.add('in'));
  return { root, body, close };
}
export function confirmBox(title, text, okLabel = 'Confirm', danger = false) {
  return new Promise((res) => { modal({ title, body: `<p class="muted">${esc(text)}</p>`, actions: [{ label: 'Cancel', value: false }, { label: okLabel, kind: danger ? 'danger' : 'primary', value: true }], onClose: (v) => res(!!v) }); });
}
export function promptBox(title, value = '', label = '') {
  return new Promise((res) => {
    let val = null;
    const m = modal({ title, body: `<label class="field"><span>${esc(label)}</span><input class="input" value="${esc(value)}" /></label>`, actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: (r) => { val = r.querySelector('input').value; } }], onClose: () => res(val) });
    const i = m.root.querySelector('input'); setTimeout(() => { i.focus(); i.select(); }, 50);
    i.onkeydown = (e) => { if (e.key === 'Enter') { val = i.value; m.close(); } };
  });
}

// Bottom sheet on phones, centred panel on desktop
export function sheet(o) {
  const root = el(`<div class="sheet-back"><div class="sheet" role="dialog"><div class="sheet-grab"></div>
    <div class="sheet-head"><h3>${esc(o.title || '')}</h3><button class="icon-btn" data-x aria-label="Close">${icon('x')}</button></div><div class="sheet-body"></div></div></div>`);
  const body = root.querySelector('.sheet-body');
  if (typeof o.body === 'string') body.innerHTML = o.body; else if (o.body) body.appendChild(o.body);
  const close = () => { root.classList.remove('in'); setTimeout(() => root.remove(), 250); o.onClose && o.onClose(); };
  root.addEventListener('pointerdown', (e) => { if (e.target === root) close(); });
  root.querySelector('[data-x]').onclick = close;
  document.body.appendChild(root); requestAnimationFrame(() => root.classList.add('in'));
  return { root, body, close };
}

export function seg(name, options, value) {
  return `<div class="seg" data-seg="${name}">${options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<button type="button" class="${String(v) === String(value) ? 'on' : ''}" data-v="${esc(v)}">${l}</button>`; }).join('')}</div>`;
}
export function swatches(name, colors, value, allowCustom = true) {
  return `<div class="swatches" data-sw="${name}">${colors.map((c) => `<button type="button" class="sw ${c.toLowerCase() === String(value).toLowerCase() ? 'on' : ''}" style="--c:${c}" data-v="${c}" aria-label="${c}"></button>`).join('')}${allowCustom ? `<label class="sw custom" title="Custom colour"><input type="color" value="${/^#[0-9a-f]{6}$/i.test(value) ? value : '#888888'}" data-swc="${name}"/>${icon('palette', 16)}</label>` : ''}</div>`;
}
export function slider(name, label, value, min, max, step = 1, fmt = (v) => v) {
  return `<label class="slider-row"><span class="lbl">${label}</span><input type="range" data-sl="${name}" min="${min}" max="${max}" step="${step}" value="${value}"/><output>${fmt(value)}</output></label>`;
}
export function bindControls(root, onChange) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-seg] button'); if (b) { const s = b.parentElement; s.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); onChange(s.dataset.seg, b.dataset.v); return; }
    const w = e.target.closest('[data-sw] .sw[data-v]'); if (w) { const s = w.parentElement; s.querySelectorAll('.sw').forEach((x) => x.classList.toggle('on', x === w)); onChange(s.dataset.sw, w.dataset.v); }
  });
  root.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.sl) { const o = t.parentElement.querySelector('output'); if (o) o.textContent = t.dataset.fmt === 'pct' ? Math.round(t.value * 100) + '%' : t.value; onChange(t.dataset.sl, parseFloat(t.value)); }
    else if (t.dataset.swc) { const s = t.closest('[data-sw]'); s.querySelectorAll('.sw').forEach((x) => x.classList.remove('on')); t.parentElement.classList.add('on'); onChange(t.dataset.swc, t.value); }
    else if (t.dataset.f) onChange(t.dataset.f, t.type === 'checkbox' ? t.checked : t.type === 'number' ? parseFloat(t.value) : t.value);
  });
  root.addEventListener('change', (e) => { const t = e.target; if (t.tagName === 'SELECT' && t.dataset.f) onChange(t.dataset.f, t.value); });
}

export function setupCanvas(canvas, w, h) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  return dpr;
}
export function busy(btn, on, label) {
  if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spinner"></span>${label || ''}`; }
  else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
}
