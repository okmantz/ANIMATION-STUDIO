import { App, go } from '../app.js';
import { Library } from '../store.js';
import { CHARACTERS } from '../characters.js';
import { icon, toast, confirmBox, sheet } from './kit.js';
import { esc, clone, uid } from '../util.js';
import { LiveCanvases, drawCharStage } from './common.js';

export default async function (view) {
  const live = new LiveCanvases();
  let q = '';
  view.innerHTML = `<div class="page">
    <header class="page-head"><div class="grow"><h1>Characters</h1><p class="muted">Your cast. Build a character once and reuse them in any story — just mention their name.</p></div>
    <a class="btn primary" href="#/characters/new">${icon('plus', 18)}New character</a></header>
    <div class="search-row"><input class="input search" placeholder="Search characters…" data-q/></div>
    <section class="section" data-mine-sec><div class="section-head"><h2>My characters <span class="count" data-mc></span></h2></div><div class="char-grid" data-mine></div></section>
    <section class="section"><div class="section-head"><h2>Preset cast</h2><span class="muted small">Tap to customize a copy</span></div><div class="char-grid" data-pre></div></section>
  </div>`;
  const card = (ch, mine) => {
    const a = document.createElement('div'); a.className = 'char-card';
    a.innerHTML = `<a class="cc-stage" href="#/characters/${ch.id}"><canvas width="320" height="360"></canvas></a><div class="cc-body"><b>${esc(ch.name)}</b><small>${mine ? 'Custom' : esc((ch.keywords || []).slice(0, 3).join(' · '))}</small></div>${mine ? `<button class="icon-btn sm cc-more" aria-label="More">${icon('more', 16)}</button>` : ''}`;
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
    CHARACTERS.filter(f).forEach((c) => pbox.appendChild(card(c, false)));
  }
  view.querySelector('[data-q]').oninput = (e) => { q = e.target.value.trim().toLowerCase(); render(); };
  render();
  return () => live.destroy();
}
