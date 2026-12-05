import { App, go } from '../app.js';
import { Projects } from '../store.js';
import { icon, toast, sheet, confirmBox, modal, busy } from './kit.js';
import { esc, fmtTime, clone, uid, debounce } from '../util.js';
import { Player, audio } from '../player.js';
import { totalDuration, worldSize, sceneStart, sceneDuration, STYLES } from '../engine.js';
import { LOCATIONS, LOC_BY_ID } from '../world.js';
import { getMotion } from '../motions.js';
import { parseStory } from '../parser.js';
import { sceneThumb, saveWithThumb, blankScene, relayout } from './common.js';
import { openExport, openSettings, openPreview } from './project-ui.js';

export default async function (view, [id]) {
  const project = await Projects.get(id);
  if (!project) { view.innerHTML = `<div class="empty"><h2>Animation not found</h2><a class="btn primary" href="#/">Go home</a></div>`; return; }
  const save = debounce(() => saveWithThumb(project), 500);
  const { W, H } = worldSize(project.aspect);

  view.innerHTML = `
  <div class="page board">
    <header class="page-head board-head">
      <div class="grow"><a class="crumb" href="#/">${icon('left', 16)}All animations</a>
        <h1 contenteditable="true" spellcheck="false" data-title>${esc(project.title)}</h1>
        <p class="muted" data-meta></p></div>
      <div class="head-actions">
        <button class="btn ghost" data-settings>${icon('settings', 18)}<span class="hide-sm">Settings</span></button>
        <button class="btn soft" data-export>${icon('download', 18)}<span class="hide-sm">Export</span></button>
        <a class="btn primary" href="#/p/${project.id}/edit">${icon('film', 18)}Open editor</a>
      </div>
    </header>
    <section class="board-player card">
      <div class="bp-stage"><canvas></canvas><button class="bp-big" data-bigplay aria-label="Play">${icon('play', 34)}</button></div>
      <div class="pv-bar"><button class="icon-btn" data-pp>${icon('play')}</button><span class="time" data-tm>0:00.0</span><input type="range" min="0" step="0.01" value="0" data-scrub/><span class="time" data-total></span>
      <button class="icon-btn" data-snd title="Sound">${icon('volume')}</button><button class="icon-btn" data-max title="Theatre mode">${icon('full')}</button></div>
    </section>
    <section class="section">
      <div class="section-head"><h2>Storyboard <span class="count" data-count></span></h2><div class="row gap"><button class="btn ghost sm" data-regen>${icon('refresh', 16)}<span class="hide-sm">Regenerate from story</span></button></div></div>
      <div class="board-grid" data-grid></div>
    </section>
  </div>`;

  const cv = view.querySelector('canvas'); const stage = view.querySelector('.bp-stage');
  const player = new Player(cv, {
    sound: true, voices: project.voices !== false,
    onFrame: (t, info) => { view.querySelector('[data-tm]').textContent = fmtTime(t); view.querySelector('[data-scrub]').value = t; if (info) view.querySelectorAll('.scene-card').forEach((c) => c.classList.toggle('playing', +c.dataset.i === info.index)); },
    onState: (p) => { view.querySelector('[data-pp]').innerHTML = icon(p ? 'pause' : 'play'); view.querySelector('[data-bigplay]').hidden = p; },
  });
  const fit = () => { const r = stage.getBoundingClientRect(); const w = Math.min(r.width, (window.innerHeight * 0.62 * W) / H); const dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(w * dpr); cv.height = Math.round((w * H) / W * dpr); cv.style.width = w + 'px'; cv.style.height = (w * H) / W + 'px'; player.draw(); };
  player.setProject(project, App.motions); player.t = Math.min(1.2, totalDuration(project)); fit();
  addEventListener('resize', fit);
  // playing opens the theatre player: full screen, studio voices prepared, real scrubbing
  const theatre = () => { player.pause(); openPreview(project, player.t >= totalDuration(project) - 0.2 ? 0 : player.t, { onTimingChange: () => refresh(), onClose: (t) => { player.t = t; player.draw(); } }); };
  view.querySelector('[data-pp]').onclick = view.querySelector('[data-bigplay]').onclick = theatre;
  cv.onclick = theatre;
  view.querySelector('[data-scrub]').oninput = (e) => player.seek(+e.target.value);
  const snd = view.querySelector('[data-snd]'); snd.onclick = () => { player.sound = !player.sound; snd.innerHTML = icon(player.sound ? 'volume' : 'mute'); if (player.playing) { player.pause(); player.play(); } };
  view.querySelector('[data-max]').onclick = theatre;
  view.querySelector('[data-export]').onclick = () => { player.pause(); openExport(project, player.t); };
  view.querySelector('[data-settings]').onclick = () => openSettings(project, (soft) => { save(); if (soft !== 'soft') { player.voices = project.voices !== false; if (project.mix) audio.setVolumes(project.mix.music, project.mix.sfx, project.mix.amb); refresh(); } });
  const title = view.querySelector('[data-title]');
  title.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); title.blur(); } };
  title.onblur = () => { project.title = title.textContent.trim() || 'Untitled'; save(); };
  view.querySelector('[data-regen]').onclick = regen;

  function refresh() {
    const d = totalDuration(project);
    view.querySelector('[data-total]').textContent = fmtTime(d);
    view.querySelector('[data-scrub]').max = d;
    view.querySelector('[data-meta]').textContent = `${STYLES.find((s) => s.id === project.style)?.name || 'Cartoon'} · ${project.aspect} · ${fmtTime(d).replace(/\.\d$/, '')} · ${project.cast.map((c) => c.name).join(', ') || 'no cast'}`;
    view.querySelector('[data-count]').textContent = project.scenes.length;
    const { W: w2, H: h2 } = worldSize(project.aspect);
    const grid = view.querySelector('[data-grid]'); grid.innerHTML = '';
    project.scenes.forEach((s, i) => {
      const card = document.createElement('article'); card.className = 'scene-card'; card.dataset.i = i;
      const loc = LOC_BY_ID[s.bg?.preset];
      card.innerHTML = `<div class="sc-thumb" style="aspect-ratio:${w2}/${h2}"><canvas width="${480}" height="${Math.round((480 * h2) / w2)}"></canvas><span class="sc-num">${i + 1}</span><span class="dur">${sceneDuration(s).toFixed(1)}s</span>
        <button class="sc-play" data-play aria-label="Play scene">${icon('play', 22)}</button></div>
        <div class="sc-body"><h3 contenteditable="true" spellcheck="false" data-st>${esc(s.titleCard ? s.titleCard.text : s.title)}</h3>
        <div class="sc-tags"><button class="tag" data-loc>${icon(s.bg?.image ? 'image' : 'map', 14)}<span>${loc ? esc(loc.name) : s.bg?.image ? 'Custom image' : 'Location'}</span></button>${s.filter && s.filter !== 'none' ? `<span class="tag">${esc(s.filter)}</span>` : ''}${s.titleCard ? '<span class="tag">Title card</span>' : ''}</div>
        <ul class="beats">${beats(project, s)}</ul></div>
        <div class="sc-actions"><a class="btn soft sm" href="#/p/${project.id}/edit?s=${i}">${icon('edit', 15)}Edit</a>
        <button class="icon-btn sm" data-left title="Move earlier" ${i === 0 ? 'disabled' : ''}>${icon('left', 16)}</button><button class="icon-btn sm" data-right title="Move later" ${i === project.scenes.length - 1 ? 'disabled' : ''}>${icon('right', 16)}</button>
        <button class="icon-btn sm" data-dup title="Duplicate">${icon('copy', 16)}</button><button class="icon-btn sm" data-del title="Delete">${icon('trash', 16)}</button></div>`;
      sceneThumb(card.querySelector('canvas'), project, i);
      card.querySelector('[data-play]').onclick = () => { player.seek(sceneStart(project, i) + 0.01); player.play(); stage.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
      const st = card.querySelector('[data-st]'); st.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); st.blur(); } };
      st.onblur = () => { const v = st.textContent.trim(); if (s.titleCard) s.titleCard.text = v; else s.title = v; save(); player.draw(); };
      card.querySelector('[data-loc]').onclick = () => pickLocation((bg, props) => { s.bg = bg; if (props) s.props = props; save(); refresh(); player.draw(); });
      card.querySelector('[data-left]').onclick = () => { move(i, -1); };
      card.querySelector('[data-right]').onclick = () => { move(i, 1); };
      card.querySelector('[data-dup]').onclick = () => { const c = clone(s); c.id = uid('scene'); for (const a of c.actors) { const old = a.id; a.id = uid('actor'); c.clips.forEach((cl) => cl.actorId === old && (cl.actorId = a.id)); c.fx.forEach((f) => f.actorId === old && (f.actorId = a.id)); c.cams.forEach((f) => f.target === old && (f.target = a.id)); } project.scenes.splice(i + 1, 0, c); save(); refresh(); player.setProject(project, App.motions); toast('Scene duplicated', 'ok'); };
      card.querySelector('[data-del]').onclick = async () => { if (project.scenes.length < 2) return toast('An animation needs at least one scene.', 'err'); if (await confirmBox('Delete scene?', `Scene ${i + 1} will be removed.`, 'Delete', true)) { project.scenes.splice(i, 1); save(); refresh(); player.setProject(project, App.motions); } };
      grid.appendChild(card);
    });
    const add = document.createElement('button'); add.className = 'scene-card add'; add.innerHTML = `${icon('plus', 30)}<b>Add a scene</b><small>Describe it in words, or start blank</small>`;
    add.onclick = addScene; grid.appendChild(add);
  }
  function move(i, d) { const s = project.scenes.splice(i, 1)[0]; project.scenes.splice(i + d, 0, s); save(); refresh(); player.setProject(project, App.motions); }

  function addScene() {
    const m = modal({
      title: 'Add a scene', body: `<label class="field"><span>Describe what happens</span><textarea class="input" rows="4" data-txt placeholder="e.g. At the beach, Leo and Aria build a sandcastle. Suddenly a wave crashes and they laugh."></textarea></label><p class="muted small">Existing characters are reused when you mention them by name.</p>`,
      actions: [{ label: 'Blank scene', onClick: () => { const s = blankScene(project, project.scenes[project.scenes.length - 1]?.bg?.preset); insert([s]); } }, { label: 'Generate scene', kind: 'primary', icon: 'wand', onClick: (root) => { const txt = root.querySelector('[data-txt]').value.trim(); if (txt.length < 5) { toast('Describe the scene first.', 'err'); return false; } insert(fromText(project, txt)); } }],
    });
    setTimeout(() => m.root.querySelector('textarea').focus(), 80);
  }
  function insert(scenes) {
    const endIdx = project.scenes.length && project.scenes[project.scenes.length - 1].titleCard?.text === 'The End' ? project.scenes.length - 1 : project.scenes.length;
    project.scenes.splice(endIdx, 0, ...scenes); save(); refresh(); player.setProject(project, App.motions); toast(`Added ${scenes.length} scene${scenes.length > 1 ? 's' : ''}`, 'ok');
  }
  async function regen() {
    const m = modal({ title: 'Regenerate from story', wide: true, body: `<p class="muted small">Edit the story and rebuild every scene. Your cast looks are kept. Manual edits to scenes will be replaced.</p><textarea class="input story-input tall" data-txt>${esc(project.story || '')}</textarea>`,
      actions: [{ label: 'Cancel' }, { label: 'Regenerate', kind: 'primary', icon: 'refresh', onClick: (root) => {
        const txt = root.querySelector('[data-txt]').value; const parsed = parseStory(txt, { characters: App.allCharacters(), locations: App.locs || [], genre: project.genreLocked && project.genre !== 'auto' ? project.genre : undefined, byline: App.user.guest ? '' : 'by ' + App.user.name });
        // keep looks for matching names
        parsed.cast.forEach((c) => { const old = project.cast.find((o) => o.name === c.name); if (old) { c.data = clone(old.data); c.charId = old.charId; } });
        project.story = txt; project.cast = parsed.cast; project.scenes = parsed.scenes; project.storyMeta = parsed.story; project.genre = parsed.story?.genre; if (!project.title || project.title === 'Untitled') project.title = parsed.title;
        save(); refresh(); player.setProject(project, App.motions); toast('Rebuilt ' + parsed.scenes.length + ' scenes', 'ok');
      } }] });
  }
  refresh();
  return () => { player.destroy(); removeEventListener('resize', fit); save(); };
}

export function fromText(project, txt) {
  const parsed = parseStory(txt, { characters: App.allCharacters(), titleCard: false, locations: App.locs || [], genre: project.genre });
  const map = {};
  for (const c of parsed.cast) {
    const ex = project.cast.find((o) => o.name.toLowerCase() === c.name.toLowerCase()) || project.cast.find((o) => o.charId === c.charId);
    if (ex) map[c.id] = ex.id; else { project.cast.push(c); map[c.id] = c.id; }
  }
  for (const s of parsed.scenes) for (const a of s.actors) a.castId = map[a.castId] || a.castId;
  return parsed.scenes;
}

export function beats(project, s) {
  const out = [];
  const clips = [...(s.clips || [])].sort((a, b) => a.start - b.start).slice(0, 6);
  for (const c of clips) {
    const a = s.actors.find((x) => x.id === c.actorId); const cm = a && project.cast.find((x) => x.id === a.castId);
    const m = getMotion(c.motion, App.motions);
    out.push(`<li><span class="bi"></span><b>${esc(cm?.name || '?')}</b> ${c.say ? `says <q>${esc(c.say.length > 46 ? c.say.slice(0, 44) + '…' : c.say)}</q>` : esc(m.name.toLowerCase()) + (c.toX != null ? (c.toX < 0 || c.toX > 1 ? ' away' : ' →') : '')}</li>`);
  }
  if ((s.clips || []).length > 6) out.push(`<li class="muted">+ ${s.clips.length - 6} more</li>`);
  if (!out.length && s.titleCard) out.push(`<li class="muted">${esc(s.titleCard.sub || 'Title card')}</li>`);
  if (!out.length) out.push('<li class="muted">No actions yet — add some in the editor</li>');
  return out.join('');
}

export function pickLocation(onPick) {
  const s = sheet({ title: 'Choose a location', body: `${App.locs.length ? `<h4 class="sub">My locations</h4><div class="loc-grid" data-mine></div>` : ''}<h4 class="sub">Painted landscapes</h4><div class="loc-grid" data-painted></div><h4 class="sub">Illustrated sets</h4><div class="loc-grid" data-pre></div>
    <label class="btn soft block">${icon('image', 16)}Use my own background image<input type="file" accept="image/*" hidden data-img/></label>` });
  const tile = (name, emoji, draw, onClick) => { const b = document.createElement('button'); b.className = 'loc-tile'; b.innerHTML = `<canvas width="240" height="135"></canvas><span>${esc(name)}</span>`; draw(b.querySelector('canvas')); b.onclick = () => { s.close(); onClick(); }; return b; };
  import('./common.js').then(({ locThumb }) => {
    const pre = s.body.querySelector('[data-pre]');
    const painted = s.body.querySelector('[data-painted]');
    for (const l of LOCATIONS) {
      if (l.painted) { const b = document.createElement('button'); b.className = 'loc-tile'; b.innerHTML = `<img src="${l.painted}" alt="" loading="lazy" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;display:block"/><span>${esc(l.name)}</span>`; b.onclick = () => { s.close(); onPick({ preset: l.id, time: null, weather: null }); }; painted.appendChild(b); }
      else pre.appendChild(tile(l.name, l.emoji, (c) => locThumb(c, { preset: l.id }, [], 1), () => onPick({ preset: l.id, time: null, weather: null })));
    }
    const mine = s.body.querySelector('[data-mine]');
    if (mine) for (const l of App.locs) mine.appendChild(tile(l.name, '', (c) => locThumb(c, l.data.bg, l.data.props || [], 1), () => onPick(clone(l.data.bg), clone(l.data.props || []).map((p) => ({ ...p, id: uid('prop') })))));
  });
  s.body.querySelector('[data-img]').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const { fileToDataURL } = await import('../util.js');
    const url = await fileToDataURL(f, 1920); s.close(); onPick({ preset: 'meadow', image: url, time: null, weather: null });
  };
}
