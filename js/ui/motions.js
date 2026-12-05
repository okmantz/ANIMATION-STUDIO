import { App, go } from '../app.js';
import { Library } from '../store.js';
import { MOTIONS } from '../motions.js';
import { CHARACTERS } from '../characters.js';
import { icon, toast, confirmBox, sheet } from './kit.js';
import { esc, clone } from '../util.js';
import { LiveCanvases, drawCharStage } from './common.js';

export default async function (view) {
  const live = new LiveCanvases();
  const actor = () => App.allCharacters().find((c) => c.id === (localStorage.getItem('as.motionActor') || 'boy')) || CHARACTERS[5];
  view.innerHTML = `<div class="page">
    <header class="page-head"><div class="grow"><h1>Motions</h1><p class="muted">Every movement your characters can do. Create your own by posing a character frame by frame.</p></div>
    <a class="btn primary" href="#/motions/new">${icon('plus', 18)}New motion</a></header>
    <section class="section"><div class="section-head"><h2>My motions</h2></div><div class="motion-grid" data-mine></div></section>
    <div data-cats></div></div>`;
  const card = (m, mine) => {
    const a = document.createElement('div'); a.className = 'motion-card';
    a.innerHTML = `<a class="mc-stage" href="#/motions/${m.id}"><canvas width="240" height="240"></canvas></a><div class="mc-body"><span class="mc-ic">${icon('move', 16)}</span><b>${esc(m.name)}</b>${mine ? `<button class="icon-btn sm" data-more aria-label="More">${icon('more', 16)}</button>` : ''}</div>`;
    const cv = a.querySelector('canvas'); const ch = actor(); const off = Math.random() * 3;
    live.add(cv, (t) => drawCharStage(cv, ch, m, t + off, m.expr, { fill: 0.72, ground: 0.86 }));
    if (mine) a.querySelector('[data-more]').onclick = () => {
      const s = sheet({ title: m.name, body: `<div class="menu-list"><a href="#/motions/${m.id}">${icon('edit', 18)}Edit</a><button data-dup>${icon('copy', 18)}Duplicate</button><button data-del class="danger">${icon('trash', 18)}Delete</button></div>` });
      s.body.querySelector('[data-dup]').onclick = async () => { s.close(); const it = await Library.get(m.id); await Library.save('motion', { name: it.name + ' copy', data: clone(it.data) }); await App.loadLibrary(); render(); };
      s.body.querySelector('[data-del]').onclick = async () => { s.close(); if (await confirmBox('Delete motion?', 'Clips using it will fall back to Idle.', 'Delete', true)) { await Library.remove(m.id); await App.loadLibrary(); render(); } };
    };
    return a;
  };
  function render() {
    const mine = view.querySelector('[data-mine]'); mine.innerHTML = '';
    if (!App.motions.length) mine.innerHTML = `<a class="motion-card empty-card" href="#/motions/new">${icon('move', 28)}<b>Create a motion</b><small>Drag joints to pose, add keyframes, done</small></a>`;
    App.motions.forEach((m) => mine.appendChild(card(m, true)));
    const cats = {}; for (const m of MOTIONS.filter((m) => !m.alias)) (cats[m.cat] = cats[m.cat] || []).push(m);
    const box = view.querySelector('[data-cats]'); box.innerHTML = '';
    for (const [c, list] of Object.entries(cats)) {
      const sec = document.createElement('section'); sec.className = 'section'; sec.innerHTML = `<div class="section-head"><h2>${c}</h2><span class="muted small">Tap to customize a copy</span></div><div class="motion-grid"></div>`;
      list.forEach((m) => sec.lastElementChild.appendChild(card(m, false))); box.appendChild(sec);
    }
  }
  render();
  return () => live.destroy();
}
