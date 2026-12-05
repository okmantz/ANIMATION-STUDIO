import { App } from '../app.js';
import { Library } from '../store.js';
import { LOCATIONS } from '../world.js';
import { icon, toast, confirmBox, sheet } from './kit.js';
import { esc, clone } from '../util.js';
import { LiveCanvases, locThumb } from './common.js';

export default async function (view) {
  const live = new LiveCanvases();
  view.innerHTML = `<div class="page">
    <header class="page-head"><div class="grow"><h1>Locations</h1><p class="muted">Sets for your scenes. Design your own with props, weather and time of day — or upload a background.</p></div>
    <div class="row gap"><a class="btn soft" href="#/import">${icon('upload', 18)}<span class="hide-sm">Import sheet</span></a><a class="btn primary" href="#/locations/new">${icon('plus', 18)}New location</a></div></header>
    <section class="section"><div class="section-head"><h2>My locations</h2></div><div class="loc-cards" data-mine></div></section>
    <section class="section"><div class="section-head"><h2>Preset locations</h2><span class="muted small">Mention them in a story: “in the forest”, “at the beach”…</span></div><div class="chips wrap" data-groups></div><div class="loc-cards" data-pre></div></section></div>`;
  let group = 'Studio';
  const card = (name, sub, bg, props, href, mine, item) => {
    const a = document.createElement('div'); a.className = 'loc-card';
    a.innerHTML = `<a href="${href}" class="lc-stage"><canvas width="480" height="270"></canvas></a><div class="lc-body"><div><b>${esc(name)}</b><small>${esc(sub)}</small></div>${mine ? `<button class="icon-btn sm" data-more aria-label="More">${icon('more', 16)}</button>` : ''}</div>`;
    const cv = a.querySelector('canvas'); live.add(cv, (t) => locThumb(cv, bg, props, t));
    if (mine) a.querySelector('[data-more]').onclick = () => {
      const s = sheet({ title: name, body: `<div class="menu-list"><a href="${href}">${icon('edit', 18)}Edit</a><button data-dup>${icon('copy', 18)}Duplicate</button><button data-del class="danger">${icon('trash', 18)}Delete</button></div>` });
      s.body.querySelector('[data-dup]').onclick = async () => { s.close(); await Library.save('location', { name: item.name + ' copy', data: clone(item.data) }); await App.loadLibrary(); render(); };
      s.body.querySelector('[data-del]').onclick = async () => { s.close(); if (await confirmBox('Delete location?', 'Scenes already using it keep their look.', 'Delete', true)) { await Library.remove(item.id); await App.loadLibrary(); render(); } };
    };
    return a;
  };
  function render() {
    const m = view.querySelector('[data-mine]'); m.innerHTML = '';
    if (!App.locs.length) m.innerHTML = `<a class="loc-card empty-card" href="#/locations/new">${icon('map', 28)}<b>Design a location</b><small>Start from a preset and add props</small></a>`;
    for (const l of App.locs) m.appendChild(card(l.name, `${(l.data.props || []).length} props`, l.data.bg, l.data.props || [], `#/locations/${l.id}`, true, l));
    const groups = ['Studio', 'Painted', 'City', 'Home', 'Indoor', 'Nature', 'Fantasy', 'Space', 'Illustrated'];
    const gEl = view.querySelector('[data-groups]');
    gEl.innerHTML = groups.map((g) => `<button class="chip ${g === group ? 'on' : ''}" data-g="${g}">${g === 'Studio' ? '⭐ Studio scenes' : g === 'Painted' ? '🎨 All painted' : g === 'Illustrated' ? '✏️ Illustrated sets' : g}</button>`).join('');
    gEl.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { group = b.dataset.g; render(); }));
    const list = LOCATIONS.filter((l) => group === 'Studio' ? l.pack : group === 'Painted' ? l.painted : group === 'Illustrated' ? !l.painted : l.painted && l.group === group);
    const p = view.querySelector('[data-pre]'); p.innerHTML = '';
    for (const l of list) p.appendChild(card(`${l.emoji} ${l.name}`, l.painted ? `Painted · ${l.group}` : l.indoor ? 'Indoor' : 'Outdoor', { preset: l.id }, [], `#/locations/${l.id}`, false));
  }
  render();
  return () => live.destroy();
}
