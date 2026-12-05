// Sound, voice & caption controls shared by the create wizard and project settings.
import { THEMES, Voice } from '../audio.js';
import { CAPTION_STYLES, BUBBLE_STYLES, drawCaption, drawBubble } from '../captions.js';
import { VOICE_PRESETS, VOICE_BY_ID, presetForCast, GENRES } from '../director.js';
import { profile } from '../styles.js';
import { esc } from '../util.js';
import { icon, toast } from './kit.js';
import { HD, HD_PRESETS, HD_PRESET_LIST, hdPreset, delivery, castVoices, narratorPresetId, renderProjectVoices, projectLines, fitScenesToVoices } from '../tts.js';

const opt = (list, v) => list.map((x) => `<option value="${esc(x.id)}" ${x.id === v ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
const groupedThemes = (v) => { const g = {}; THEMES.forEach((t) => (g[t.group] = g[t.group] || []).push(t)); return Object.entries(g).map(([k, l]) => `<optgroup label="${k}">${opt(l, v)}</optgroup>`).join(''); };
const NARRATORS = HD_PRESET_LIST.filter((v) => v.id.startsWith('narrator'));
const CHAR_VOICES = HD_PRESET_LIST.filter((v) => !v.id.startsWith('narrator') && !['old-man', 'warm'].includes(v.id));
const SAMPLE = { narrator: 'The night was quiet, until it wasn\'t.', cap: 'Nothing stared back at me.', bubble: 'Who... are you?' };

// o: the object to edit (project or wizard state). opts.cast: project cast for per-character voices.
export function mediaPanel(o, onChange, opts = {}) {
  const wrap = document.createElement('div'); wrap.className = 'media-panel';
  const cast = opts.cast || [];
  wrap.innerHTML = `
    ${opts.genre !== false ? `<div class="field"><span>Story genre</span><select class="input" data-f="genre"><option value="auto">Auto-detect${opts.detected ? ' — ' + esc(opts.detected) : ''}</option>${GENRES.filter((g) => g.id !== 'auto').map((g) => `<option value="${g.id}" ${o.genre === g.id && opts.genreLocked ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select><small class="muted">Drives the soundtrack, lighting, camera and caption mood.</small></div>` : ''}
    <section class="mp-sec"><h4>${icon('music', 16)} Soundtrack</h4>
      <div class="mp-row">
        <label class="toggle"><input type="checkbox" data-b="music" ${o.music !== false ? 'checked' : ''}/><span></span>Score</label>
        <label class="toggle"><input type="checkbox" data-b="ambience" ${o.ambience !== false ? 'checked' : ''}/><span></span>Ambience</label>
        <label class="toggle"><input type="checkbox" data-b="sceneSfx" ${o.sceneSfx !== false ? 'checked' : ''}/><span></span>Story sound effects</label>
      </div>
      <label class="field"><span>Score</span><div class="mp-inline"><select class="input" data-f="musicTheme">${groupedThemes(o.musicTheme || 'auto')}</select><button class="btn soft sm" data-try-music>${icon('play', 14)}Listen</button></div><small class="muted">“Auto” scores every scene to the story — dread for horror, swelling strings for tragedy, brass for adventure — and rises with the tension.</small></label>
      <div class="mp-sliders">
        <label>Music <input type="range" min="0" max="1" step="0.05" data-mix="music" value="${o.mix?.music ?? 0.55}"/></label>
        <label>Effects <input type="range" min="0" max="1" step="0.05" data-mix="sfx" value="${o.mix?.sfx ?? 0.85}"/></label>
        <label>Ambience <input type="range" min="0" max="1" step="0.05" data-mix="amb" value="${o.mix?.amb ?? 0.7}"/></label>
      </div>
    </section>
    <section class="mp-sec"><h4>${icon('mic', 16)} Voice-over</h4>
      <div class="mp-row">
        <label class="toggle"><input type="checkbox" data-b="voices" ${o.voices !== false ? 'checked' : ''}/><span></span>Voices on</label>
        <label class="toggle"><input type="checkbox" data-b="narrate" ${o.narrate !== false ? 'checked' : ''}/><span></span>Narrator reads the story</label>
        <label class="toggle"><input type="checkbox" data-b="dialogueVoices" ${o.dialogueVoices !== false ? 'checked' : ''}/><span></span>Characters speak their lines</label>
      </div>
      <label class="field"><span>Narrator</span><div class="mp-inline"><select class="input" data-f="narratorVoice"><option value="">Auto (matches the genre)</option>${opt(NARRATORS, o.narratorVoice)}</select><button class="btn soft sm" data-try="narrator">${icon('play', 14)}Hear</button></div></label>
      <label class="field"><span>Speaking speed</span><input type="range" min="0.75" max="1.3" step="0.05" data-f="voiceSpeed" value="${o.voiceSpeed || 1}"/></label>
      ${cast.length ? `<div class="field"><span>Character voices</span><div class="voice-cast">${cast.map((c) => { const cur = c.data?.voice?.hd || c.data?.voice?.preset || 'auto'; const ap = presetForCast({ ...c, data: { ...c.data, voice: {} } }); const auto = hdPreset(ap)?.label || VOICE_BY_ID[ap]?.name || ''; return `<div class="vc-row"><b>${esc(c.name)}</b><select class="input" data-cv="${c.id}"><option value="auto" ${cur === 'auto' ? 'selected' : ''}>Auto — ${esc(auto)}</option>${opt(CHAR_VOICES, cur)}</select><button class="icon-btn sm" data-try-c="${c.id}" aria-label="Hear ${esc(c.name)}">${icon('play', 14)}</button></div>`; }).join('')}</div></div>` : ''}
      <div class="hd-card">
        <div class="hd-head"><span class="hd-badge">HD</span><div><b>Studio voices</b><small>Natural neural voices, rendered on your device, so they are recorded into exported videos. The first use downloads the voice model once (~90&nbsp;MB).</small></div>
        <label class="toggle"><input type="checkbox" data-b="hdVoices" ${o.hdVoices !== false ? 'checked' : ''}/><span></span></label></div>
        <div class="hd-status" data-hd-status></div>
        ${opts.project ? `<button class="btn primary sm" data-hd-gen>${icon('mic', 14)} Generate voices & sync timing</button>` : ''}
      </div>
      <label class="field"><span>Voice level</span><input type="range" min="0.3" max="1.6" step="0.05" data-mix="voice" value="${o.mix?.voice ?? 1}"/></label>
    </section>
    <section class="mp-sec"><h4>${icon('text', 16)} Captions & speech bubbles</h4>
      <label class="toggle"><input type="checkbox" data-b="captions" ${o.captions !== false ? 'checked' : ''}/><span></span>Show narration captions</label>
      <div class="field"><span>Caption style</span><div class="style-tiles" data-tiles="captionStyle">${CAPTION_STYLES.map((c) => `<button class="tile ${c.id === (o.captionStyle || 'auto') ? 'on' : ''}" data-v="${c.id}"><canvas width="320" height="120"></canvas><span>${esc(c.name)}</span></button>`).join('')}</div></div>
      <div class="field"><span>Speech bubble style</span><div class="style-tiles" data-tiles="bubbleStyle">${BUBBLE_STYLES.map((c) => `<button class="tile ${c.id === (o.bubbleStyle || 'auto') ? 'on' : ''}" data-v="${c.id}"><canvas width="320" height="120"></canvas><span>${esc(c.name)}</span></button>`).join('')}</div></div>
    </section>`;
  const look = () => profile(o.style || 'cinematic');
  const capCanvases = [...wrap.querySelectorAll('[data-tiles="captionStyle"] canvas')], bubCanvases = [...wrap.querySelectorAll('[data-tiles="bubbleStyle"] canvas')];
  const drawTiles = () => {
    capCanvases.forEach((cv) => {
      const id = cv.parentElement.dataset.v; const ctx = cv.getContext('2d'); const W = 800, H = 300; ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
      const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#1d2333'); g.addColorStop(1, '#3a2b3f'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const S = look(); const st = id === 'auto' ? ({ bar: 'bar', book: 'book', comic: 'comic', noir: 'typewriter', neon: 'neon', flat: 'minimal', marker: 'handwritten', cinema: 'cinema' }[S.capStyle] || 'bar') : id;
      try { drawCaption(ctx, id === 'off' ? '' : SAMPLE.cap, W, H * 2.2, 1.3, 2.4, st, S, 0); } catch (e) {}
      if (id === 'off') { ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.font = '600 40px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('—', W / 2, H / 2); }
    });
    bubCanvases.forEach((cv) => {
      const id = cv.parentElement.dataset.v; const ctx = cv.getContext('2d'); const W = 800, H = 300; ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
      ctx.fillStyle = '#2a3142'; ctx.fillRect(0, 0, W, H);
      const S = look(); const kind = id === 'auto' ? ({ round: 'round', soft: 'soft', storybook: 'storybook', comic: 'comic', noir: 'noir', neon: 'neon', flat: 'pill', subtitle: 'subtitle' }[S.bubble] || 'round') : id;
      try { drawBubble(ctx, kind === 'off' ? '' : SAMPLE.bubble, W / 2, H * 1.0, W, H * 1.55, 0.7, kind, S, { name: 'The Girl', color: '#ffb3c7' }); } catch (e) {}
    });
  };
  requestAnimationFrame(drawTiles);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawTiles);
  const fire = () => onChange && onChange();
  wrap.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.b) { o[t.dataset.b] = t.checked; fire(); }
    if (t.dataset.f) { o[t.dataset.f] = t.type === 'range' ? +t.value : t.value; if (t.dataset.f === 'genre') o.genreLocked = t.value !== 'auto'; fire(); }
    if (t.dataset.cv) { const c = cast.find((x) => x.id === t.dataset.cv); if (c) { c.data.voice = { ...(c.data.voice || {}), preset: VOICE_BY_ID[t.value] ? t.value : 'auto', hd: t.value === 'auto' ? undefined : t.value }; delete c.data.voice.hdVoice; delete c.data.voice.pitch; delete c.data.voice.rate; Voice.reset(); fire(); } }
  });
  wrap.addEventListener('input', (e) => { const m = e.target.dataset.mix; if (m) { o.mix = { music: 0.55, sfx: 0.85, amb: 0.7, voice: 1, ...(o.mix || {}), [m]: +e.target.value }; opts.onMix && opts.onMix(o.mix); fire(); } });
  wrap.addEventListener('click', async (e) => {
    const tile = e.target.closest('[data-tiles] .tile'); if (tile) { const k = tile.parentElement.dataset.tiles; o[k] = tile.dataset.v; tile.parentElement.querySelectorAll('.tile').forEach((x) => x.classList.toggle('on', x === tile)); fire(); return; }
    if (e.target.closest('[data-try="narrator"]') && o.hdVoices !== false && HD.supported()) { const P = HD_PRESETS[o.narratorVoice || opts.autoNarrator] || HD_PRESETS[narratorPresetId(o)]; hear(SAMPLE.narrator, P, o.voiceSpeed); return; }
    const tc0 = e.target.closest('[data-try-c]'); if (tc0 && o.hdVoices !== false && HD.supported()) { const c = cast.find((x) => x.id === tc0.dataset.tryC); const proj = opts.project || { cast, narratorVoice: o.narratorVoice }; const P = castVoices(proj, presetForCast).get(c.id) || HD_PRESETS.man; hear(c.data?.sample || `Hi, I'm ${c.name.replace(/^The /, 'the ')}. Nice to meet you!`, P, o.voiceSpeed); return; }
    if (e.target.closest('[data-hd-gen]')) { generate(e.target.closest('[data-hd-gen]')); return; }
    if (e.target.closest('[data-try="narrator"]')) { Voice.stop(); const id = o.narratorVoice || opts.autoNarrator || 'narrator'; const P = VOICE_BY_ID[id]; Voice.speak(SAMPLE.narrator, { preset: id, pitch: P.pitch, rate: P.rate, key: 'narrator', gender: P.gender, speed: o.voiceSpeed || 1 }); }
    const tc = e.target.closest('[data-try-c]'); if (tc) { Voice.stop(); const c = cast.find((x) => x.id === tc.dataset.tryC); const id = presetForCast(c); const P = VOICE_BY_ID[id] || {}; Voice.speak(c.data?.sample || `I'm ${c.name.replace(/^The /, 'the ')}.`, { preset: id, pitch: P.pitch, rate: P.rate, key: 'c:' + c.id, gender: P.gender }); }
    const tm = e.target.closest('[data-try-music]'); if (tm) {
      const { audio } = await import('../player.js');
      if (audio.mood !== 'none' && tm.dataset.on) { audio.stopMusic(0.5); tm.dataset.on = ''; tm.innerHTML = icon('play', 14) + 'Listen'; return; }
      const th = o.musicTheme && o.musicTheme !== 'auto' ? o.musicTheme : opts.autoTheme || 'adventure'; audio.ensure(); audio.playMood(th, 0.7); tm.dataset.on = '1'; tm.innerHTML = icon('pause', 14) + 'Stop';
      setTimeout(() => { if (tm.dataset.on) { audio.stopMusic(1); tm.dataset.on = ''; tm.innerHTML = icon('play', 14) + 'Listen'; } }, 14000);
    }
  });
  // ---- HD voice helpers
  const status = wrap.querySelector('[data-hd-status]');
  const showStatus = () => {
    if (!status) return;
    const s = HD.state; let txt = '';
    if (!HD.supported()) txt = 'This browser can\'t run studio voices; the device voice is used in previews instead.';
    else if (s === 'loading') txt = `Loading voice model… ${Math.round(HD.progress * 100)}%`;
    else if (s === 'ready') txt = opts.project ? (projectLines(opts.project, presetForCast).every((L) => HD.peek(L.text, L.d.v, L.d.genSpeed)) ? '✓ All lines voiced and in sync.' : 'Voice model ready.') : 'Voice model ready.';
    else if (s === 'error') txt = 'Voice model failed to load: ' + HD.error;
    else txt = 'Voices are generated automatically when you export, or press Generate to hear them in the preview now.';
    status.textContent = txt; status.dataset.state = s;
  };
  const off = HD.on(() => { if (!wrap.isConnected) { off(); return; } showStatus(); }); showStatus();
  let hearing = null;
  async function hear(text, P, pace) {
    try {
      hearing && hearing.stop(); Voice.stop();
      if (HD.state !== 'ready') toast('Loading studio voices (first time only)…');
      const d = delivery(P, text, { pace: pace || 1 }); const a = await HD.synth(text, d.v, d.genSpeed);
      const { audio } = await import('../player.js'); hearing = audio.playVoice(a.audio, a.sr, { rate: d.rate, gain: d.gain, fx: d.fx });
    } catch (err) { toast(err.message || 'Voice failed', 'err'); }
  }
  async function generate(btn) {
    const proj = opts.project; if (!proj) return;
    btn.disabled = true; const label = btn.innerHTML;
    try {
      const lines = await renderProjectVoices(proj, presetForCast, (x) => { btn.textContent = `Voicing lines… ${Math.round(x * 100)}%`; });
      const n = fitScenesToVoices(proj, projectLines(proj, presetForCast));
      proj.hdVoices = true; proj.voices = true; fire(); showStatus();
      toast(`${lines.length} lines voiced${n ? ' · timing synced to the voices' : ''}`, 'ok');
    } catch (err) { toast(err.message || 'Voice generation failed', 'err'); }
    btn.disabled = false; btn.innerHTML = label;
  }
  wrap.redraw = drawTiles;
  return wrap;
}
