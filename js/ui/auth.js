import { Auth } from '../store.js';
import { App, go, afterLogin, logo } from '../app.js';
import { icon, toast, busy } from './kit.js';
import { buildProject } from './common.js';
import { Player } from '../player.js';
import { TEMPLATES } from '../templates.js';

export default async function (view, params, q = {}) {
  view.innerHTML = `
  <div class="auth">
    <section class="auth-hero">
      <div class="auth-brand">${logo(34)}<span>Storyframe</span></div>
      <h1>Paste a story.<br/><em>Get an animated film.</em></h1>
      <p class="lead">A complete 2D animation studio in your browser. Characters, sets, camera moves, music and dialogue — generated from plain words, then fully editable.</p>
      <div class="hero-stage"><canvas id="demo"></canvas><div class="hero-badge">${icon('sparkles', 16)} Generated from 4 sentences</div></div>
      <ul class="hero-points">
        <li>${icon('wand', 18)} Story → storyboard → animation, automatically</li>
        <li>${icon('bone', 18)} Rigged characters you can pose & customise</li>
        <li>${icon('download', 18)} Export MP4, GIF & stills — free, no watermark</li>
      </ul>
    </section>
    <section class="auth-panel">
      <div class="auth-card">
        <div class="tabs" role="tablist"><button class="on" data-tab="in">Sign in</button><button data-tab="up">Create account</button></div>
        <form data-form="in">
          <label class="field"><span>Email</span><input class="input" name="email" type="email" autocomplete="email" required placeholder="you@example.com"/></label>
          <label class="field"><span>Password</span><input class="input" name="pw" type="password" autocomplete="current-password" required placeholder="••••••••"/></label>
          <button class="btn primary block lg" type="submit">${icon('logout', 18)}Sign in</button>
        </form>
        <form data-form="up" hidden>
          <label class="field"><span>Your name</span><input class="input" name="name" autocomplete="name" required placeholder="Alex"/></label>
          <label class="field"><span>Email</span><input class="input" name="email" type="email" autocomplete="email" required placeholder="you@example.com"/></label>
          <label class="field"><span>Password</span><input class="input" name="pw" type="password" autocomplete="new-password" required minlength="6" placeholder="At least 6 characters"/></label>
          <button class="btn primary block lg" type="submit">${icon('sparkles', 18)}Create my studio</button>
        </form>
        <div class="or"><span>or</span></div>
        <button class="btn soft block" data-guest>${icon('play', 16)}Try it as a guest</button>
        <p class="fine">${icon('lock', 14)} Your account and projects are stored privately on this device. Use <b>Backup</b> in Account to move them to another device.</p>
      </div>
    </section>
  </div>`;
  const tabs = view.querySelectorAll('[data-tab]');
  tabs.forEach((b) => (b.onclick = () => { tabs.forEach((x) => x.classList.toggle('on', x === b)); view.querySelectorAll('[data-form]').forEach((f) => (f.hidden = f.dataset.form !== b.dataset.tab)); }));
  if (q.signup) tabs[1].click();
  view.querySelector('[data-form="in"]').onsubmit = async (e) => {
    e.preventDefault(); const f = e.target; const b = f.querySelector('button');
    busy(b, true, 'Signing in…');
    try { App.user = await Auth.signIn(f.email.value, f.pw.value); await afterLogin(); toast(`Welcome back, ${App.user.name}!`, 'ok'); go('/'); }
    catch (err) { toast(err.message, 'err'); busy(b, false); }
  };
  view.querySelector('[data-form="up"]').onsubmit = async (e) => {
    e.preventDefault(); const f = e.target; const b = f.querySelector('button');
    busy(b, true, 'Creating…');
    try { App.user = await Auth.signUp(f.name.value, f.email.value, f.pw.value); await afterLogin(); toast(`Welcome, ${App.user.name}! Your studio is ready.`, 'ok'); go('/'); }
    catch (err) { toast(err.message, 'err'); busy(b, false); }
  };
  view.querySelector('[data-guest]').onclick = async () => { App.user = Auth.guest(); await afterLogin(); go('/'); };

  // live demo
  const cv = view.querySelector('#demo');
  const { project } = buildProject(TEMPLATES[0].text.split('\n\n').slice(0, 2).join('\n\n'), { titleCard: false });
  const player = new Player(cv, { sound: false, loop: true });
  const fit = () => { const r = cv.parentElement.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round((r.width * 9) / 16 * dpr); cv.style.height = (r.width * 9) / 16 + 'px'; player.draw(); };
  player.setProject(project, []); fit(); player.play();
  addEventListener('resize', fit);
  return () => { player.destroy(); removeEventListener('resize', fit); };
}
