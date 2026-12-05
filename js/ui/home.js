import { App, go, showHelp } from '../app.js';
import { Projects, importProjectFile } from '../store.js';
import { icon, toast, sheet, confirmBox, promptBox, busy } from './kit.js';
import { esc, timeAgo, uid, clone, download, fmtTime } from '../util.js';
import { TEMPLATES } from '../templates.js';
import { buildProject, saveWithThumb, charThumb } from './common.js';
import { totalDuration } from '../engine.js';
import { CHARACTERS } from '../characters.js';
import { LOCATIONS } from '../world.js';

export default async function (view) {
  const h = new Date().getHours();
  const greet = h < 5 ? 'Working late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const projects = await Projects.list();
  view.innerHTML = `
  <div class="page home">
    <header class="page-head">
      <div><p class="eyebrow">${greet}, ${esc(App.user.name.split(' ')[0])}</p><h1>What story are we animating today?</h1></div>
      <div class="head-actions"><button class="btn ghost" data-help>${icon('help', 18)}<span class="hide-sm">Writing tips</span></button></div>
    </header>
    <section class="composer card glow">
      <textarea class="story-input" placeholder="Paste or write your story here…&#10;&#10;e.g. A young knight named Leo walks through a dark forest. Suddenly, he hears a noise…" rows="6" aria-label="Your story"></textarea>
      <div class="composer-bar">
        <div class="chips" data-templates>${TEMPLATES.map((t) => `<button class="chip" data-tpl="${t.id}">${icon('book', 15)}<span>${esc(t.name)}</span></button>`).join('')}</div>
        <div class="composer-actions">
          <button class="btn soft" data-custom>${icon('sliders', 18)}Customize first</button>
          <button class="btn primary" data-quick>${icon('wand', 18)}Animate it</button>
        </div>
      </div>
    </section>
    <section class="section">
      <div class="section-head"><h2>Your animations <span class="count">${projects.length}</span></h2>
        <label class="btn ghost sm">${icon('upload', 16)}Import<input type="file" accept=".json,application/json" hidden data-import/></label></div>
      ${projects.length ? `<div class="proj-grid">${projects.map(card).join('')}</div>` : `
      <div class="empty-card"><div class="empty-art">${icon('film', 40)}</div><h3>No animations yet</h3><p class="muted">Paste a story above or start from a template — your first film is about 10 seconds away.</p></div>`}
    </section>
    <section class="section">
      <div class="section-head"><h2>Studio</h2></div>
      <div class="studio-cards">
        <a class="studio-card" href="#/characters"><div class="sc-art" data-art="chars"></div><div><h3>Characters</h3><p>${CHARACTERS.length + App.chars.length} ready to cast · build & rig your own</p></div>${icon('right', 20)}</a>
        <a class="studio-card" href="#/locations"><div class="sc-art scene-art" style="background-image:url(assets/scenes/castle.jpg)"></div><div><h3>Locations</h3><p>${LOCATIONS.length} painted & procedural scenes · import your own</p></div>${icon('right', 20)}</a>
        <a class="studio-card" href="#/motions"><div class="sc-art icon-art">${icon('move', 30)}</div><div><h3>Motions</h3><p>40+ moves · pose & keyframe custom ones</p></div>${icon('right', 20)}</a>
      </div>
    </section>
  </div>`;
  // studio art
  const art = view.querySelector('[data-art="chars"]');
  for (const id of ['roland', 'ember', 'bolt']) { const ch = CHARACTERS.find((c) => c.id === id) || CHARACTERS[0]; const w = document.createElement('div'); w.className = 'mini'; w.appendChild(charThumb(ch, 60, 70)); art.appendChild(w); }

  const ta = view.querySelector('.story-input');
  ta.value = sessionStorage.getItem('as.draft') || '';
  ta.oninput = () => sessionStorage.setItem('as.draft', ta.value);
  view.querySelector('[data-help]').onclick = showHelp;
  view.querySelectorAll('[data-tpl]').forEach((b) => (b.onclick = () => { const t = TEMPLATES.find((x) => x.id === b.dataset.tpl); ta.value = t.text; ta.dataset.style = t.style; sessionStorage.setItem('as.draft', t.text); ta.focus(); ta.scrollTop = 0; }));
  view.querySelector('[data-custom]').onclick = () => { sessionStorage.setItem('as.draft', ta.value); go('/create' + (ta.dataset.style ? '?style=' + ta.dataset.style : '')); };
  view.querySelector('[data-quick]').onclick = async (e) => {
    const text = ta.value.trim();
    if (text.split(/\s+/).length < 4) { toast('Write or paste a few sentences first — or pick a template.', 'err'); ta.focus(); return; }
    busy(e.currentTarget, true, 'Animating…');
    await new Promise((r) => setTimeout(r, 30));
    const { project } = buildProject(text, { style: ta.dataset.style || App.user.prefs?.style || 'cartoon', byline: App.user.guest ? '' : 'by ' + App.user.name });
    await saveWithThumb(project);
    sessionStorage.removeItem('as.draft');
    toast(`Created ${project.scenes.length} scenes with ${project.cast.length} characters`, 'ok');
    go('/p/' + project.id);
  };
  view.querySelector('[data-import]').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const p = await importProjectFile(f); toast('Imported “' + p.title + '”', 'ok'); go('/p/' + p.id); } catch (err) { toast(err.message, 'err'); }
  };
  view.querySelectorAll('[data-pmenu]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); menu(projects.find((p) => p.id === b.dataset.pmenu), view); }));
}

function card(p) {
  const d = totalDuration(p);
  return `<a class="proj-card" href="#/p/${p.id}">
    <div class="proj-thumb" style="aspect-ratio:${p.aspect === '9:16' ? '9/16' : p.aspect === '1:1' ? '1/1' : '16/9'}">${p.thumb ? `<img src="${p.thumb}" alt="" loading="lazy"/>` : ''}<span class="dur">${fmtTime(d).replace(/\.\d$/, '')}</span></div>
    <div class="proj-meta"><div><h3>${esc(p.title)}</h3><p>${p.scenes.length} scenes · ${p.cast.length} characters · ${timeAgo(p.updatedAt)}</p></div>
    <button class="icon-btn" data-pmenu="${p.id}" aria-label="More options">${icon('more')}</button></div></a>`;
}

function menu(p, view) {
  const s = sheet({ title: p.title, body: `<div class="menu-list">
    <button data-a="board">${icon('grid')}Open storyboard</button>
    <button data-a="edit">${icon('film')}Open in editor</button>
    <button data-a="rename">${icon('edit')}Rename</button>
    <button data-a="dup">${icon('copy')}Duplicate</button>
    <button data-a="json">${icon('download')}Download project file</button>
    <button data-a="del" class="danger">${icon('trash')}Delete</button></div>` });
  s.body.onclick = async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; s.close();
    if (a === 'board') go('/p/' + p.id);
    if (a === 'edit') go('/p/' + p.id + '/edit');
    if (a === 'rename') { const v = await promptBox('Rename animation', p.title, 'Title'); if (v) { p.title = v; await Projects.save(p); go('/'); } }
    if (a === 'dup') { const c = clone(p); c.id = uid('proj'); c.title = p.title + ' (copy)'; c.createdAt = Date.now(); await Projects.save(c); toast('Duplicated', 'ok'); go('/'); }
    if (a === 'json') { const { thumb, ...rest } = p; download((p.title || 'animation').replace(/[^\w\- ]+/g, '') + '.json', new Blob([JSON.stringify(rest)], { type: 'application/json' })); }
    if (a === 'del') { if (await confirmBox('Delete animation?', `“${p.title}” will be permanently deleted.`, 'Delete', true)) { await Projects.remove(p.id); toast('Deleted'); go('/'); } }
  };
}
