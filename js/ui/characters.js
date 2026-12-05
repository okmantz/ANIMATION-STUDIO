import { App, go } from '../app.js';
import { Library } from '../store.js';
import { CHARACTERS, CHARACTER_GROUPS } from '../characters.js';
import { icon, toast, confirmBox, sheet } from './kit.js';
import { esc, clone, uid } from '../util.js';
import { LiveCanvases, drawCharStage } from './common.js';

export default async function (view) {
  const live = new LiveCanvases();
  let q = ''; let grp = 'all';
  view.innerHTML = `<div class="page">
    <header class="page-head"><div class="grow"><h1>Characters</h1><p class="muted">Your cast. Build a character once and reuse them in any story — just mention their name.</p></div>
    <div class="row gap"><a class="btn soft" href="#/import">${icon('upload', 18)}<span class="hide-sm">Import sheet</span></a><a class="btn primary" href="#/characters/new">${icon('plus', 18)}New character</a></div></header>
    <div class="search-row"><input class="input search" placeholder="Search characters…" data-q/></div>
    <section class="section" data-mine-sec><div class="section-head"><h2>My characters <span class="count" data-mc></span></h2></div><div class="char-grid" data-mine></div></section>
    <div class="group-chips" data-groups></div>
    <div data-pre></div>
    <p class="muted small add-more-hint">${icon('upload', 14)} Have a new character sheet? <a href="#/import">Import a sheet</a> and every character on it is cut out and added to your cast.</p>
  </div>`;
  const card = (ch, mine) => {
    const a = document.createElement('div'); a.className = 'char-card';
    a.innerHTML = `<a class="cc-stage" href="#/characters/${ch.id}"><canvas width="320" height="360"></canvas></a><div class="cc-body"><b>${esc(ch.name)}</b><small>${mine ? 'Custom' : esc((ch.keywords || []).filter((k) => k.toLowerCase() !== ch.name.toLowerCase()).slice(0, 3).join(' · '))}</small></div>${mine ? `<button class="icon-btn sm cc-more" aria-label="More">${icon('more', 16)}</button>` : ''}`;
    const cv = a.querySelector('canvas'); const offset = Math.random() * 10; let hover = false;
    a.onmouseenter = () => (hover = true); a.onmouseleave = () => (hover = false);
    live.add(cv, (t) => drawCharStage(cv, ch, hover ? 'wave' : 'idle', t + offset, hover ? 'happy' : 'neutral', { fill: 0.8 }));
    if (mine) a.querySelector('.cc-more').onclick = () => {
      const s = sheet({ title: ch.name, body: `<div class="menu-list"><a href="#/characters/${ch.id}">${icon('edit', 18)}Edit</a><button data-dup>${icon('copy', 18)}Duplicate</button><button data-del class="danger">${icon('trash', 18)}Delete</button></div>` });
      s.body.querySelector('[data-dup]').onclick = async () => { s.close(); const it = await Library.get(ch.id); await Library.save('character', { name: it.name + ' copy', data: clone(it.data) }); await App.loadLibrary(); render(); toast('Duplicated', 'ok'); };
      s.body.querySelector('[data-del]').onclick = async () => { s.close(); if (await confirmBox('Delete character?', `${ch.name} will be removed from your library. Animations that use them keep their look.`, 'Delete', true)) { await Library.remove(ch.id); await App.loadLibrary(); render(); } };
    };
    return a;
  };
  function render() {
    const f = (c) => !q || (c.name + ' ' + (c.keywords || []).join(' ')).toLowerCase().includes(q);
    const mine = App.chars.map((x) => ({ ...x.data, id: x.id, name: x.name })).filter(f);
    const mbox = view.querySelector('[data-mine]'); mbox.innerHTML = '';
    view.querySelector('[data-mc]').textContent = mine.length || '';
    if (!mine.length && !q) mbox.innerHTML = `<a class="char-card empty-card" href="#/characters/new">${icon('plus', 28)}<b>Create your first character</b><small>Pick a body, face, hair and outfit</small></a>`;
    mine.forEach((c) => mbox.appendChild(card(c, true)));
    const pbox = view.querySelector('[data-pre]'); pbox.innerHTML = '';
    for (const g of CHARACTER_GROUPS) {
      if (grp !== 'all' && grp !== g) continue;
      const list = CHARACTERS.filter((c) => (c.group || 'Classic rigs') === g).filter(f); if (!list.length) continue;
      const sec = document.createElement('section'); sec.className = 'section';
      sec.innerHTML = `<div class="section-head"><h2>${esc(g)} <span class="count">${list.length}</span></h2><span class="muted small">${g === 'Classic rigs' ? 'Fully rigged — tap to customize a copy' : g === 'Portrait Cast' ? 'Close-up portraits for dialogue scenes' : 'Studio-standard painted cast'}</span></div><div class="char-grid"></div>`;
      const grid = sec.querySelector('.char-grid'); list.forEach((ch) => grid.appendChild(card(ch, false)));
      pbox.appendChild(sec);
    }
  }
  const gbox = view.querySelector('[data-groups]');
  gbox.innerHTML = ['all', ...CHARACTER_GROUPS].map((g) => `<button class="chip ${g === grp ? 'on' : ''}" data-g="${esc(g)}">${g === 'all' ? 'All cast' : esc(g)}</button>`).join('');
  gbox.onclick = (e) => { const b = e.target.closest('[data-g]'); if (!b) return; grp = b.dataset.g; gbox.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === b)); render(); };
  view.querySelector('[data-q]').oninput = (e) => { q = e.target.value.trim().toLowerCase(); render(); };
  render();
  return () => live.destroy();
}
