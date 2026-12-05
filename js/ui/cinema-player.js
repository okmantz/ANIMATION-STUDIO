// Theatre player: a full-viewport, mobile-first video player for previewing a film.
// • picture fits the screen (contain) in any orientation, with true fullscreen + landscape lock
// • a full-width scrubber with scene markers — tap or drag anywhere to jump
// • tap the picture to show/hide controls, double-tap left/right to skip 5 s
// • studio voices are prepared (and the timing fitted to them) before the film starts
import { App } from '../app.js';
import { icon, toast } from './kit.js';
import { Player } from '../player.js';
import { totalDuration, worldSize, sceneStart, sceneDuration, locate } from '../engine.js';
import { HD } from '../tts.js';
import { Projects } from '../store.js';
import { esc } from '../util.js';

const tfmt = (s) => { s = Math.max(0, s || 0); const m = Math.floor(s / 60); const r = Math.floor(s % 60); return m + ':' + String(r).padStart(2, '0'); };

export function openCinema(project, start = 0, o = {}) {
  const root = document.createElement('div');
  root.className = 'cine';
  root.innerHTML = `
    <div class="cine-stage"><canvas></canvas></div>
    <div class="cine-prep" hidden><div class="cine-prep-card"><div class="cine-spin"></div><b data-prep-t>Preparing studio voices</b><div class="cine-prep-bar"><i data-prep-bar></i></div><small data-prep-s>First time only — voices are saved on this device.</small><button class="cine-link" data-skip>Play without studio voices</button></div></div>
    <button class="cine-big" data-big aria-label="Play">${icon('play', 34)}</button>
    <div class="cine-top"><div class="cine-title"><b>${esc(project.title || 'Untitled film')}</b><span data-scene></span></div><button class="cine-ic" data-close aria-label="Close">${icon('x', 22)}</button></div>
    <div class="cine-ui">
      <div class="cine-scrub" data-scrub role="slider" aria-label="Seek" tabindex="0"><div class="cine-track"><div class="cine-fill" data-fill></div><div class="cine-marks" data-marks></div></div><div class="cine-thumb" data-thumb></div><div class="cine-tip" data-tip>0:00</div></div>
      <div class="cine-row">
        <button class="cine-ic" data-pp aria-label="Play">${icon('play', 24)}</button>
        <button class="cine-ic cine-skip" data-back aria-label="Back 5 seconds">${icon('undo', 20)}<em>5</em></button>
        <button class="cine-ic cine-skip" data-fwd aria-label="Forward 5 seconds">${icon('redo', 20)}<em>5</em></button>
        <span class="cine-time"><b data-cur>0:00</b> / <span data-dur>0:00</span></span>
        <span class="cine-sp"></span>
        <button class="cine-ic" data-snd aria-label="Sound">${icon('volume', 21)}</button>
        <button class="cine-ic" data-vo aria-label="Voice-over">${icon('mic', 21)}</button>
        <button class="cine-ic" data-fs aria-label="Fullscreen">${icon('full', 21)}</button>
      </div>
    </div>`;
  document.body.appendChild(root);
  document.body.classList.add('cine-open');
  requestAnimationFrame(() => root.classList.add('in'));

  const $ = (s) => root.querySelector(s);
  const cv = $('canvas'), stage = $('.cine-stage'), scrub = $('[data-scrub]');
  const { W, H } = worldSize(project.aspect);
  let dur = totalDuration(project);
  let hideTimer = 0, dragging = false, wasPlaying = false, closed = false;

  const player = new Player(cv, {
    sound: true, voices: project.voices !== false,
    onFrame: (t) => { if (!dragging) paintTime(t); },
    onState: (p) => { $('[data-pp]').innerHTML = icon(p ? 'pause' : 'play', 24); root.classList.toggle('playing', p); if (p) armHide(); else showUI(); },
    onEnd: () => showUI(),
  });

  function paintTime(t) {
    const k = dur ? t / dur : 0;
    $('[data-fill]').style.width = (k * 100).toFixed(3) + '%';
    $('[data-thumb]').style.left = (k * 100).toFixed(3) + '%';
    $('[data-cur]').textContent = tfmt(t);
    scrub.setAttribute('aria-valuenow', Math.round(t));
    const L = project.scenes.length ? locate(project, t) : null;
    const sc = L && project.scenes[L.index];
    const lbl = sc ? `Scene ${L.index + 1} of ${project.scenes.length}${sc.title ? ' · ' + sc.title : ''}` : '';
    const el = $('[data-scene]'); if (el.textContent !== lbl) el.textContent = lbl;
  }
  function marks() {
    dur = totalDuration(project);
    $('[data-dur]').textContent = tfmt(dur);
    $('[data-marks]').innerHTML = project.scenes.slice(1).map((_, i) => `<i style="left:${((sceneStart(project, i + 1) / dur) * 100).toFixed(3)}%"></i>`).join('');
  }
  function fit() {
    const r = stage.getBoundingClientRect();
    const k = Math.min(r.width / W, r.height / H);
    const w = Math.max(1, Math.floor(W * k)), h = Math.max(1, Math.floor(H * k));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    player.draw();
  }
  function showUI() { root.classList.add('ui'); clearTimeout(hideTimer); }
  function armHide() { showUI(); clearTimeout(hideTimer); hideTimer = setTimeout(() => { if (player.playing && !dragging) root.classList.remove('ui'); }, 2600); }

  // ---- seeking
  const timeAt = (x) => { const r = scrub.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left) / r.width)) * dur; };
  scrub.addEventListener('pointerdown', (e) => {
    dragging = true; wasPlaying = player.playing; if (wasPlaying) player.pause();
    scrub.setPointerCapture(e.pointerId); root.classList.add('seeking');
    const t = timeAt(e.clientX); player.seek(t); paintTime(t); tip(e.clientX, t);
  });
  scrub.addEventListener('pointermove', (e) => {
    const t = timeAt(e.clientX);
    if (dragging) { player.seek(t); paintTime(t); }
    tip(e.clientX, t);
  });
  const endDrag = () => { if (!dragging) return; dragging = false; root.classList.remove('seeking'); if (wasPlaying) player.play(); armHide(); };
  scrub.addEventListener('pointerup', endDrag); scrub.addEventListener('pointercancel', endDrag);
  scrub.addEventListener('pointerleave', () => { if (!dragging) $('[data-tip]').classList.remove('on'); });
  function tip(x, t) {
    const r = scrub.getBoundingClientRect(); const tp = $('[data-tip]');
    tp.textContent = tfmt(t); tp.classList.add('on');
    tp.style.left = Math.max(22, Math.min(r.width - 22, x - r.left)) + 'px';
  }
  scrub.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { skip(5); e.preventDefault(); } if (e.key === 'ArrowLeft') { skip(-5); e.preventDefault(); } });
  const skip = (d) => { player.seek(Math.max(0, Math.min(dur, player.t + d))); paintTime(player.t); armHide(); flash(d > 0 ? 'fwd' : 'back'); };

  // ---- taps on the picture: single = controls / play-pause, double = skip
  let lastTap = 0, tapTimer = 0;
  stage.addEventListener('click', (e) => {
    const now = Date.now(); const r = stage.getBoundingClientRect(); const side = (e.clientX - r.left) / r.width;
    if (now - lastTap < 280) { clearTimeout(tapTimer); lastTap = 0; if (side < 0.35) skip(-5); else if (side > 0.65) skip(5); else toggleFs(); return; }
    lastTap = now;
    tapTimer = setTimeout(() => {
      if (!root.classList.contains('ui') && player.playing) armHide();
      else player.toggle();
    }, 230);
  });
  function flash(kind) { const f = document.createElement('div'); f.className = 'cine-flash ' + kind; f.innerHTML = `${icon(kind === 'fwd' ? 'redo' : 'undo', 26)}<span>5s</span>`; root.appendChild(f); setTimeout(() => f.remove(), 650); }

  // ---- buttons
  $('[data-big]').onclick = () => player.play();
  $('[data-pp]').onclick = () => player.toggle();
  $('[data-back]').onclick = () => skip(-5);
  $('[data-fwd]').onclick = () => skip(5);
  $('[data-close]').onclick = () => close();
  const snd = $('[data-snd]'); snd.onclick = () => { player.sound = !player.sound; snd.innerHTML = icon(player.sound ? 'volume' : 'mute', 21); if (player.playing) { player.pause(); player.play(); } };
  const vo = $('[data-vo]'); vo.classList.toggle('on', player.voices); vo.onclick = () => { player.voices = !player.voices; vo.classList.toggle('on', player.voices); toast(player.voices ? 'Voice-over on' : 'Voice-over off'); };
  $('[data-fs]').onclick = () => toggleFs();
  async function toggleFs() {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (req) { await req.call(root, { navigationUI: 'hide' }); if (W > H && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); }
      else root.classList.toggle('pseudo-fs'); // iPhone Safari: the overlay already fills the screen
    } catch (e) { root.classList.toggle('pseudo-fs'); }
    setTimeout(fit, 120);
  }
  const onFsChange = () => { root.classList.toggle('fs', !!(document.fullscreenElement || document.webkitFullscreenElement)); setTimeout(fit, 80); };
  document.addEventListener('fullscreenchange', onFsChange); document.addEventListener('webkitfullscreenchange', onFsChange);
  const onKey = (e) => {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    if (e.code === 'Space' || e.key === 'k') { e.preventDefault(); player.toggle(); }
    else if (e.key === 'ArrowRight' || e.key === 'l') skip(5);
    else if (e.key === 'ArrowLeft' || e.key === 'j') skip(-5);
    else if (e.key === 'f') toggleFs();
    else if (e.key === 'm') snd.click();
    else if (e.key === 'Escape' && !document.fullscreenElement) close();
  };
  document.addEventListener('keydown', onKey);
  root.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { if (player.playing) armHide(); else showUI(); } });
  const ro = new ResizeObserver(() => fit()); ro.observe(stage);

  function close() {
    if (closed) return; closed = true;
    player.destroy(); ro.disconnect(); clearTimeout(hideTimer);
    document.removeEventListener('keydown', onKey); document.removeEventListener('fullscreenchange', onFsChange); document.removeEventListener('webkitfullscreenchange', onFsChange);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    try { screen.orientation && screen.orientation.unlock && screen.orientation.unlock(); } catch (e) {}
    root.classList.remove('in'); document.body.classList.remove('cine-open');
    setTimeout(() => root.remove(), 220);
    o.onClose && o.onClose(player.t);
  }

  // ---- start: voices first (cached voices are instant), then play
  player.setProject(project, App.motions); player.t = Math.min(start, totalDuration(project)); marks(); fit(); paintTime(player.t); showUI();
  (async () => {
    const want = project.voices !== false && project.hdVoices !== false && HD.supported();
    if (want) {
      const ctl = new AbortController(); let shown = false;
      const prep = $('.cine-prep');
      const showPrep = setTimeout(() => { shown = true; prep.hidden = false; }, 350);
      $('[data-skip]').onclick = () => ctl.abort();
      try {
        const aborted = new Promise((_, rej) => ctl.signal.addEventListener('abort', () => rej(new Error('cancelled'))));
        const changed = await Promise.race([aborted, player.prepareVoices((x, phase) => {
          $('[data-prep-t]').textContent = phase === 'model' ? 'Downloading studio voices' : 'Recording the voice-over';
          $('[data-prep-s]').textContent = phase === 'model' ? 'One-time download — saved on this device for next time.' : 'Each character gets their own voice.';
          $('[data-prep-bar]').style.width = Math.round((x || 0) * 100) + '%';
        }, ctl.signal)]);
        if (changed) { marks(); player.setProject(project, App.motions); try { await Projects.save(project); } catch (e) {} o.onTimingChange && o.onTimingChange(project); }
      } catch (e) { if (!ctl.signal.aborted) { console.warn(e); toast('Studio voices are unavailable right now — using your device voice.', 'info'); } }
      clearTimeout(showPrep); prep.hidden = true; if (shown) void 0;
    }
    if (!closed) player.play();
  })();
  return { close, player };
}
