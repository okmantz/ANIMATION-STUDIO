import { App, go, showHelp } from '../app.js';
import { HD, renderProjectVoices, projectLines, fitScenesToVoices } from '../tts.js';
import { presetForCast } from '../director.js';
import { icon, toast, sheet, busy, seg } from './kit.js';
import { esc, debounce, clone } from '../util.js';
import { parseStory, highlights } from '../parser.js';
import { TEMPLATES } from '../templates.js';
import { STYLES, renderFrame, sceneStart, worldSize } from '../engine.js';
import { buildProject, saveWithThumb, charThumb } from './common.js';
import { mediaPanel } from './media-ui.js';
import { GENRES } from '../director.js';

const KIND_LABEL = { char: 'Characters', loc: 'Places', action: 'Actions', emotion: 'Feelings', fx: 'Effects', dialogue: 'Dialogue' };

export default async function (view, params, q) {
  const st = { step: 1, story: sessionStorage.getItem('as.draft') || '', style: q.style || App.user.prefs?.style || 'cartoon', aspect: App.user.prefs?.aspect || '16:9', music: true, captions: true, titleCard: true, cast: [], genre: 'auto', musicTheme: 'auto', captionStyle: 'auto', bubbleStyle: 'auto', voices: true, narrate: true, dialogueVoices: true, narratorVoice: '', styleTouched: !!q.style };
  if (q.t) { const t = TEMPLATES.find((x) => x.id === q.t); if (t) { st.story = t.text; st.style = t.style; } }
  let parsed = null;

  view.innerHTML = `
  <div class="page create">
    <header class="page-head">
      <div><p class="eyebrow">New animation</p><h1 data-h>Tell your story</h1></div>
      <ol class="steps">${['Story', 'Look', 'Cast'].map((s, i) => `<li data-stepdot="${i + 1}"><span>${i + 1}</span>${s}</li>`).join('')}</ol>
    </header>
    <div data-step="1" class="step">
      <div class="create-grid">
        <div class="card pad">
          <div class="row-between"><h3>Your story</h3><button class="btn ghost sm" data-help>${icon('help', 16)}Tips</button></div>
          <textarea class="story-input tall" data-story placeholder="Once upon a time…">${esc(st.story)}</textarea>
          <div class="chips wrap">${TEMPLATES.map((t) => `<button class="chip" data-tpl="${t.id}">${icon('book', 15)}<span>${esc(t.name)}</span></button>`).join('')}</div>
        </div>
        <div class="card pad understand">
          <div class="row-between"><h3>${icon('sparkles', 18)} What the studio understood</h3></div>
          <div class="stats" data-stats></div>
          <div class="legend">${Object.entries(KIND_LABEL).map(([k, l]) => `<span class="hl-${k}">${l}</span>`).join('')}</div>
          <div class="hl-text" data-hl><p class="muted">Start typing and you'll see characters, places and actions light up here.</p></div>
        </div>
      </div>
    </div>
    <div data-step="2" class="step" hidden>
      <div class="card pad">
        <div class="genre-banner" data-genre-banner hidden></div>
        <h3>Visual style</h3><p class="muted small">Every style can be changed later.</p>
        <div class="style-grid" data-styles></div>
      </div>
      <div class="card pad">
        <h3>Format</h3>
        ${seg('aspect', [['16:9', '▭ Landscape 16:9'], ['9:16', '▯ Vertical 9:16'], ['1:1', '◻ Square 1:1'], ['4:5', '▯ Portrait 4:5']], st.aspect)}
        <div class="toggles">
          <label class="toggle"><input type="checkbox" data-opt="titleCard" checked/><span></span>Title & “The End” cards</label>
        </div>
      </div>
      <div class="card pad"><h3>Sound, voice & captions</h3><div data-media></div></div>
    </div>
    <div data-step="3" class="step" hidden>
      <div class="card pad">
        <div class="row-between"><div><h3>Your cast</h3><p class="muted small">We matched each character to a look. Tap to recast or rename.</p></div><button class="btn soft sm" data-addcast>${icon('plus', 16)}Add character</button></div>
        <div class="cast-grid" data-cast></div>
      </div>
    </div>
    <footer class="wizard-bar">
      <button class="btn ghost" data-prev>${icon('left', 18)}Back</button>
      <div class="grow"></div>
      <button class="btn soft hide-sm" data-skip>${icon('zap', 18)}Skip & animate</button>
      <button class="btn primary" data-next>Next${icon('right', 18)}</button>
    </footer>
  </div>`;

  const ta = view.querySelector('[data-story]');
  const update = debounce(() => {
    st.story = ta.value; sessionStorage.setItem('as.draft', st.story);
    if (st.story.trim().length < 8) { parsed = null; view.querySelector('[data-hl]').innerHTML = '<p class="muted">Start typing and you\'ll see characters, places and actions light up here.</p>'; view.querySelector('[data-stats]').innerHTML = ''; return; }
    parsed = parseStory(st.story, { characters: App.allCharacters(), locations: App.locs || [], genre: st.genre !== 'auto' ? st.genre : undefined });
    const { text, spans } = highlights(st.story, parsed);
    let html = '', i = 0;
    for (const s of spans) { html += esc(text.slice(i, s.s)) + `<mark class="hl-${s.kind}">${esc(text.slice(s.s, s.e))}</mark>`; i = s.e; }
    html += esc(text.slice(i));
    view.querySelector('[data-hl]').innerHTML = html.replace(/\n/g, '<br/>');
    const r = parsed.report;
    const gname = (GENRES.find((g) => g.id === r.genre) || {}).name || r.genre;
    view.querySelector('[data-stats]').innerHTML = `<div><b>${r.characters.length}</b><span>characters</span></div><div><b>${r.scenes}</b><span>scenes</span></div><div><b>${r.beats}</b><span>actions</span></div><div><b>${r.dialogue}</b><span>lines</span></div><div class="stat-genre"><b>${esc(gname || '—')}</b><span>${esc((r.locations || []).filter((x) => !String(x).startsWith('u:')).slice(0, 3).join(' · '))}</span></div>`;
    if (!st.styleTouched && parsed.story && parsed.story.look) st.style = parsed.story.look;
  }, 250);
  ta.oninput = update; update();
  view.querySelector('[data-help]').onclick = showHelp;
  view.querySelectorAll('[data-tpl]').forEach((b) => (b.onclick = () => { const t = TEMPLATES.find((x) => x.id === b.dataset.tpl); ta.value = t.text; st.style = t.style; update(); }));
  view.querySelector('[data-seg="aspect"]').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; st.aspect = b.dataset.v; view.querySelectorAll('[data-seg="aspect"] button').forEach((x) => x.classList.toggle('on', x === b)); renderStyles(); };
  view.querySelectorAll('[data-opt]').forEach((c) => (c.onchange = () => (st[c.dataset.opt] = c.checked)));

  function preview() { const { project } = buildProject(st.story, { style: st.style, aspect: st.aspect, titleCard: false, genre: st.genre }); return project; }
  let media = null;
  function renderMedia() {
    const box = view.querySelector('[data-media]'); box.innerHTML = '';
    const det = parsed && parsed.story ? (GENRES.find((g) => g.id === parsed.story.genre) || {}).name : '';
    media = mediaPanel(st, () => { if (st.genre && st.genre !== (box._g || 'auto')) { box._g = st.genre; parsed = parseStory(st.story, { characters: App.allCharacters(), locations: App.locs || [], genre: st.genre !== 'auto' ? st.genre : undefined }); if (!st.styleTouched && parsed.story?.look) st.style = parsed.story.look; renderStyles(); } }, { detected: det, genreLocked: st.genre !== 'auto', autoTheme: parsed?.scenes?.find((s) => s.music && s.music !== 'none')?.music, autoNarrator: parsed?.story?.narratorVoice });
    box.appendChild(media);
  }
  function renderStyles() {
    const box = view.querySelector('[data-styles]'); box.innerHTML = '';
    const proj = preview();
    const gb = view.querySelector('[data-genre-banner]'); const ps = proj.storyMeta || {};
    if (ps.genre) { const gname = (GENRES.find((g) => g.id === ps.genre) || {}).name || ps.genre; gb.hidden = false; gb.innerHTML = `${icon('sparkles', 16)}<span>Reads as <b>${esc(gname)}</b>${ps.firstPerson ? ' · first-person' : ''}. Scored, lit and captioned to match.</span>`; }
    const idx = Math.min(proj.scenes.length - 1, 0);
    STYLES.forEach((s) => {
      const b = document.createElement('button'); b.className = 'style-card' + (s.id === st.style ? ' on' : '');
      b.innerHTML = `<canvas width="320" height="180"></canvas><div><b>${s.name}</b><small>${s.desc}</small>${s.vibe ? `<small class="vibe">${s.vibe}</small>` : ""}</div>`;
      const cv = b.querySelector('canvas'); const { W, H } = worldSize('16:9');
      const p = { ...proj, style: s.id, aspect: '16:9' };
      try { renderFrame(cv, p, sceneStart(p, idx) + Math.min(2.6, p.scenes[idx].dur * 0.5), { customMotions: App.motions, transitions: false, noIntroFade: true }); } catch (e) { console.warn(e); }
      b.onclick = () => { st.style = s.id; st.styleTouched = true; box.querySelectorAll('.style-card').forEach((x) => x.classList.toggle('on', x === b)); media && media.redraw(); };
      if (parsed && parsed.story && parsed.story.look === s.id) b.insertAdjacentHTML('beforeend', '<em class="rec">Recommended</em>');
      box.appendChild(b);
    });
  }
  function renderCast() {
    const box = view.querySelector('[data-cast]'); box.innerHTML = '';
    st.cast.forEach((c, i) => {
      const ch = App.findCharacter(c.charId) || App.allCharacters()[0];
      const d = document.createElement('div'); d.className = 'cast-card';
      d.innerHTML = `<button class="cast-thumb" data-pick aria-label="Change look"></button><input class="input" value="${esc(c.name)}" aria-label="Name"/><div class="cast-actions"><button class="btn ghost sm" data-pick>${icon('refresh', 14)}Recast</button>${c.added ? `<button class="icon-btn sm" data-rm aria-label="Remove">${icon('trash', 16)}</button>` : ''}</div><small class="muted">${esc(ch.name)}${c.role ? ' · “' + esc(c.role) + '”' : ''}</small>`;
      d.querySelector('.cast-thumb').appendChild(charThumb(ch, 120, 140));
      d.querySelector('input').oninput = (e) => (c.name = e.target.value);
      d.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => pickCharacter((id) => { c.charId = id; renderCast(); })));
      d.querySelector('[data-rm]')?.addEventListener('click', () => { st.cast.splice(i, 1); renderCast(); });
      box.appendChild(d);
    });
    if (!st.cast.length) box.innerHTML = '<p class="muted">No characters found. Add one, or name characters in your story (e.g. “a knight named Leo”).</p>';
  }
  view.querySelector('[data-addcast]').onclick = () => pickCharacter((id) => { const ch = App.findCharacter(id); st.cast.push({ charId: id, name: ch.name, added: true }); renderCast(); });

  const show = (n) => {
    st.step = n;
    view.querySelectorAll('[data-step]').forEach((s) => (s.hidden = +s.dataset.step !== n));
    view.querySelectorAll('[data-stepdot]').forEach((s) => { s.classList.toggle('on', +s.dataset.stepdot === n); s.classList.toggle('done', +s.dataset.stepdot < n); });
    view.querySelector('[data-h]').textContent = ['Tell your story', 'Choose the look', 'Meet your cast'][n - 1];
    view.querySelector('[data-prev]').style.visibility = n === 1 ? 'hidden' : 'visible';
    view.querySelector('[data-next]').innerHTML = n === 3 ? `${icon('wand', 18)}Create animation` : `Next${icon('right', 18)}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const ready = () => { if (st.story.trim().split(/\s+/).length < 4) { toast('Add a few sentences to your story first.', 'err'); show(1); ta.focus(); return false; } return true; };
  view.querySelector('[data-prev]').onclick = () => show(Math.max(1, st.step - 1));
  view.querySelector('[data-next]').onclick = async (e) => {
    if (!ready()) return;
    if (st.step === 1) { renderStyles(); renderMedia(); show(2); }
    else if (st.step === 2) { parsed = parseStory(st.story, { characters: App.allCharacters(), locations: App.locs || [], genre: st.genre !== 'auto' ? st.genre : undefined }); st.cast = parsed.cast.map((c) => ({ charId: c.charId, name: c.name, role: c.role })); renderCast(); show(3); }
    else await finish(e.currentTarget);
  };
  view.querySelector('[data-skip]').onclick = (e) => { if (ready()) finish(e.currentTarget); };

  async function finish(btn) {
    busy(btn, true, 'Animating…'); await new Promise((r) => setTimeout(r, 30));
    const { project } = buildProject(st.story, { style: st.style, aspect: st.aspect, music: st.music, captions: st.captions, titleCard: st.titleCard, byline: App.user.guest ? '' : 'by ' + App.user.name, genre: st.genre, musicTheme: st.musicTheme, captionStyle: st.captionStyle, bubbleStyle: st.bubbleStyle, voices: st.voices, narrate: st.narrate, narratorVoice: st.narratorVoice || undefined });
    Object.assign(project, { hdVoices: st.hdVoices !== false, ambience: st.ambience !== false, sceneSfx: st.sceneSfx !== false, dialogueVoices: st.dialogueVoices !== false, voiceSpeed: st.voiceSpeed || 1, mix: st.mix });
    if (st.cast.length) {
      st.cast.forEach((c, i) => {
        const ch = App.findCharacter(c.charId); if (!ch) return;
        if (project.cast[i] && !c.added) { project.cast[i].charId = c.charId; project.cast[i].data = { ...clone(ch), name: c.name }; project.cast[i].name = c.name; }
        else if (c.added) project.cast.push({ id: 'cast_' + Math.random().toString(36).slice(2, 9), name: c.name, charId: c.charId, data: { ...clone(ch), name: c.name } });
      });
    }
    // studio voices: if the voice model is already on this device, voice the story now and fit the timing to it
    // studio voices are on by default: the voice model downloads once (then it is cached offline)
    if (project.hdVoices !== false && project.voices !== false && HD.supported()) {
      const off = HD.on((h) => { if (h.state === 'loading') btn.textContent = `Preparing studio voices… ${Math.round((h.progress || 0) * 100)}%`; });
      try {
        await Promise.race([HD.ensure(), new Promise((_, rej) => setTimeout(() => rej(new Error('voice model is taking too long')), 150000))]);
        await renderProjectVoices(project, presetForCast, (x) => { btn.textContent = `Recording voices… ${Math.round(x * 100)}%`; });
        fitScenesToVoices(project, projectLines(project, presetForCast));
      } catch (e) { console.warn(e); toast('Studio voices will finish preparing when you press play.', 'info'); }
      finally { off(); }
    }
    await saveWithThumb(project);
    sessionStorage.removeItem('as.draft');
    toast('Your animation is ready — review the storyboard!', 'ok');
    go('/p/' + project.id);
  }
  show(1);
}

export function pickCharacter(onPick) {
  const list = App.allCharacters();
  const s = sheet({ title: 'Choose a character', body: `<input class="input search" placeholder="Search characters…" data-q/><div class="pick-grid" data-grid></div><a class="btn soft block" href="#/characters/new">${icon('plus', 16)}Design a new character</a>` });
  const grid = s.body.querySelector('[data-grid]');
  const render = (q = '') => {
    grid.innerHTML = '';
    list.filter((c) => !q || (c.name + ' ' + (c.keywords || []).join(' ')).toLowerCase().includes(q.toLowerCase())).forEach((c) => {
      const b = document.createElement('button'); b.className = 'pick-card';
      b.innerHTML = `<div class="pc-thumb"></div><span>${esc(c.name)}</span>${c.custom ? '<em>Mine</em>' : ''}`;
      b.querySelector('.pc-thumb').appendChild(charThumb(c, 100, 110));
      b.onclick = () => { s.close(); onPick(c.id); };
      grid.appendChild(b);
    });
  };
  s.body.querySelector('[data-q]').oninput = (e) => render(e.target.value);
  render();
}
