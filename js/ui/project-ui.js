// Shared project dialogs: export, settings, preview player.
import { App } from '../app.js';
import { icon, modal, toast, seg, el } from './kit.js';
import { exportVideo, exportGif, snapshot, pickVideoMime, Player } from '../player.js';
import { STYLES, totalDuration, worldSize, sceneStart, sceneDuration } from '../engine.js';
import { MOODS } from '../audio.js';
import { download, esc, fmtTime, clone } from '../util.js';
import { sceneThumb } from './common.js';
import { mediaPanel } from './media-ui.js';
import { audio } from '../player.js';
import { openCinema } from './cinema-player.js';

const safe = (s) => (s || 'animation').replace(/[^\w\- ]+/g, '').trim() || 'animation';

export function openExport(project, currentTime = 0) {
  const mime = pickVideoMime();
  const ext = mime && mime.includes('mp4') ? 'MP4' : 'WebM';
  const dur = totalDuration(project);
  const m = modal({
    title: 'Export & share', wide: true,
    body: `<div class="export-grid">
      <button class="export-opt" data-x="video" ${mime ? '' : 'disabled'}>${icon('film', 26)}<b>Video (${ext})</b><small>${mime ? `Score, ambience & effects · ${fmtTime(dur).replace(/\.\d$/, '')} long` : 'Not supported in this browser'}</small></button>
      <button class="export-opt" data-x="gif">${icon('image', 26)}<b>Animated GIF</b><small>Silent loop, great for chats & socials</small></button>
      <button class="export-opt" data-x="png">${icon('camera', 26)}<b>Still frame (PNG)</b><small>Full-HD image of the current frame</small></button>
      <button class="export-opt" data-x="board">${icon('grid', 26)}<b>Storyboard PDF</b><small>Printable scene sheet with notes</small></button>
      <button class="export-opt" data-x="json">${icon('save', 26)}<b>Project file</b><small>Re-import later or share with a friend</small></button>
      <button class="export-opt" data-x="share" ${navigator.share ? '' : 'hidden'}>${icon('share', 26)}<b>Share…</b><small>Share a GIF using your device's share sheet</small></button>
    </div>
    <div class="export-settings" data-vset>
      <div class="field"><span>Video quality</span>${seg('res', [['720', '720p'], ['1080', '1080p HD']], '720')}</div>
      <label class="toggle"><input type="checkbox" data-snd checked/><span></span>Include music & sound</label>
      <label class="toggle"><input type="checkbox" data-vox ${project.voices !== false && project.hdVoices !== false ? 'checked' : ''}/><span></span>Include voice-over (studio voices)</label>
    </div>
    <div class="export-progress" hidden><div class="bar"><i></i></div><p data-msg>Rendering…</p><button class="btn ghost sm" data-cancel>Cancel</button></div>
    <p class="muted small">Video renders in real time (about ${Math.ceil(dur)} seconds). Keep this tab open while it records.</p>`,
  });
  let res = '720'; let ctl = null;
  m.body.querySelector('[data-seg="res"]').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; res = b.dataset.v; m.body.querySelectorAll('[data-seg="res"] button').forEach((x) => x.classList.toggle('on', x === b)); };
  const prog = m.body.querySelector('.export-progress'); const bar = prog.querySelector('i'); const msg = prog.querySelector('[data-msg]');
  const setP = (p, t) => { bar.style.width = Math.round(p * 100) + '%'; if (t) msg.textContent = t; };
  m.body.querySelector('[data-cancel]').onclick = () => ctl && ctl.abort();
  m.body.onclick = async (e) => {
    const b = e.target.closest('[data-x]'); if (!b || b.disabled) return;
    const x = b.dataset.x;
    if (x === 'json') { const { thumb, ...rest } = project; download(safe(project.title) + '.json', new Blob([JSON.stringify(rest)], { type: 'application/json' })); toast('Project file downloaded', 'ok'); return; }
    if (x === 'png') { const blob = await snapshot(project, currentTime, { custom: App.motions }); download(safe(project.title) + '.png', blob); toast('Frame saved', 'ok'); return; }
    if (x === 'board') { m.close(); printBoard(project); return; }
    ctl = new AbortController(); prog.hidden = false; m.body.querySelectorAll('.export-opt').forEach((o) => (o.disabled = true));
    try {
      if (x === 'video') {
        setP(0, 'Recording video…');
        const blob = await exportVideo(project, { height: +res, sound: m.body.querySelector('[data-snd]').checked, voices: m.body.querySelector('[data-vox]').checked, custom: App.motions, signal: ctl.signal, onProgress: (p, ph) => setP(p, ph === 'voices' ? `Voicing the story… ${Math.round(p * 100)}%` : `Recording video… ${Math.round(p * 100)}%`) });
        download(safe(project.title) + (blob.type.includes('mp4') ? '.mp4' : '.webm'), blob); toast('Video exported!', 'ok');
      } else {
        setP(0, 'Rendering GIF…');
        const blob = await exportGif(project, { width: project.aspect === '9:16' ? 300 : 480, custom: App.motions, signal: ctl.signal, onProgress: (p) => setP(p, `Rendering GIF… ${Math.round(p * 100)}%`) });
        if (x === 'share') { const f = new File([blob], safe(project.title) + '.gif', { type: 'image/gif' }); try { await navigator.share({ files: [f], title: project.title }); } catch (err) { download(f.name, blob); } }
        else { download(safe(project.title) + '.gif', blob); toast('GIF exported!', 'ok'); }
      }
      m.close();
    } catch (err) { if (err.message !== 'cancelled') toast(err.message, 'err'); prog.hidden = true; m.body.querySelectorAll('.export-opt').forEach((o) => (o.disabled = false)); }
  };
}

function printBoard(project) {
  const win = window.open('', '_blank'); if (!win) { toast('Allow pop-ups to print the storyboard.', 'err'); return; }
  const { W, H } = worldSize(project.aspect);
  const cells = project.scenes.map((s, i) => {
    const c = document.createElement('canvas'); c.width = 480; c.height = Math.round((480 * H) / W); sceneThumb(c, project, i);
    const beats = (s.clips || []).map((cl) => { const a = s.actors.find((x) => x.id === cl.actorId); const cm = a && project.cast.find((x) => x.id === a.castId); return `${esc(cm?.name || '?')}: ${esc(cl.motion)}${cl.say ? ' — “' + esc(cl.say) + '”' : ''}`; }).join('<br/>');
    return `<div class="cell"><img src="${c.toDataURL('image/jpeg', 0.85)}"/><h4>${i + 1}. ${esc(s.titleCard ? s.titleCard.text : s.title)}</h4><p>${esc(s.caption || '')}</p><small>${beats}</small></div>`;
  }).join('');
  win.document.write(`<!doctype html><title>${esc(project.title)} — Storyboard</title><style>body{font-family:system-ui,sans-serif;margin:24px;color:#111}h1{margin:0 0 16px}.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:18px}.cell{break-inside:avoid;border:1px solid #ddd;border-radius:10px;padding:10px}.cell img{width:100%;border-radius:6px}h4{margin:8px 0 4px}p{margin:0 0 6px;font-size:13px;color:#444}small{color:#666;font-size:11px;line-height:1.5}</style><h1>${esc(project.title)}</h1><div class="grid">${cells}</div><script>setTimeout(()=>print(),400)<\/script>`);
  win.document.close();
}

export function openSettings(project, onChange) {
  const m = modal({
    title: 'Project settings', wide: true,
    body: `<div class="settings-tabs">${seg('stab', [['look', 'Look'], ['sound', 'Sound & voice'], ['captions', 'Captions'], ['story', 'Story']], 'look')}</div>
      <div data-pane="look">
        <label class="field"><span>Title</span><input class="input" data-k="title" value="${esc(project.title)}"/></label>
        <div class="field"><span>Visual style</span><div class="style-pills">${STYLES.map((s) => `<button class="pill ${s.id === project.style ? 'on' : ''}" data-style="${s.id}">${s.name}</button>`).join('')}</div></div>
        <div class="field"><span>Format</span>${seg('aspect', [['16:9', 'Landscape'], ['9:16', 'Vertical'], ['1:1', 'Square'], ['4:5', 'Portrait']], project.aspect)}</div>
      </div>
      <div data-pane="sound" hidden></div>
      <div data-pane="captions" hidden></div>
      <div data-pane="story" hidden><label class="field"><span>Story text</span><textarea class="input" rows="10" data-k="story">${esc(project.story || '')}</textarea></label><p class="muted small">To rebuild scenes from edited text, use “Regenerate” on the storyboard.</p></div>`,
    actions: [{ label: 'Done', kind: 'primary' }],
  });
  const panel = mediaPanel(project, () => onChange(), { project, cast: project.cast, genre: false, autoTheme: project.scenes.find((s) => s.music && s.music !== 'none')?.music, autoNarrator: project.storyMeta?.narratorVoice, onMix: (x) => audio.setVolumes(x.music, x.sfx, x.amb) });
  // split the shared panel: sound+voice sections in one tab, captions in another
  const secs = panel.querySelectorAll('.mp-sec');
  const sound = m.body.querySelector('[data-pane="sound"]'); const caps = m.body.querySelector('[data-pane="captions"]');
  sound.appendChild(panel); caps.appendChild(secs[2]);
  m.body.querySelector('[data-seg="stab"]').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; m.body.querySelectorAll('[data-seg="stab"] button').forEach((x) => x.classList.toggle('on', x === b)); m.body.querySelectorAll('[data-pane]').forEach((p) => (p.hidden = p.dataset.pane !== b.dataset.v)); if (b.dataset.v === 'captions') panel.redraw(); };
  // captions pane events go to the panel's handlers by re-dispatching
  caps.addEventListener('click', (e) => { const tile = e.target.closest('[data-tiles] .tile'); if (tile) { const k = tile.parentElement.dataset.tiles; project[k] = tile.dataset.v; tile.parentElement.querySelectorAll('.tile').forEach((x) => x.classList.toggle('on', x === tile)); onChange(); } });
  caps.addEventListener('change', (e) => { const b = e.target.dataset.b; if (b) { project[b] = e.target.checked; onChange(); } });
  m.body.querySelector('[data-pane="look"]').addEventListener('input', (e) => { const k = e.target.dataset.k; if (k) { project[k] = e.target.value; onChange('soft'); } });
  m.body.querySelector('[data-pane="story"]').addEventListener('input', (e) => { const k = e.target.dataset.k; if (k) { project[k] = e.target.value; onChange('soft'); } });
  m.body.querySelector('[data-pane="look"]').addEventListener('click', (e) => {
    const s = e.target.closest('[data-style]'); if (s) { project.style = s.dataset.style; m.body.querySelectorAll('[data-style]').forEach((x) => x.classList.toggle('on', x === s)); onChange(); panel.redraw(); }
    const a = e.target.closest('[data-seg="aspect"] button'); if (a) { project.aspect = a.dataset.v; m.body.querySelectorAll('[data-seg="aspect"] button').forEach((x) => x.classList.toggle('on', x === a)); onChange(); }
  });
}

// Theatre preview: full-viewport player with a real scrubber, scene markers and true fullscreen
export function openPreview(project, start = 0, o = {}) { return openCinema(project, start, o); }
export { MOODS };
