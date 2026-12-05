// App shell: state, routing and navigation.
import { Auth, Library } from './store.js';
import { CHARACTERS } from './characters.js';
import { icon, el, toast, modal } from './ui/kit.js';
import { esc } from './util.js';

export const App = {
  user: null, chars: [], motions: [], locs: [],
  async loadLibrary() {
    const [c, m, l] = await Promise.all([Library.list('character'), Library.list('motion'), Library.list('location')]);
    this.chars = c; this.motions = m.map((x) => ({ ...x.data, id: x.id, name: x.name, custom: true })); this.locs = l;
  },
  allCharacters() { return [...this.chars.map((x) => ({ ...x.data, id: x.id, name: x.name, custom: true, preset: false })), ...CHARACTERS]; },
  findCharacter(id) { return this.allCharacters().find((c) => c.id === id); },
  get theme() { return localStorage.getItem('as.theme') || 'dark'; },
  set theme(v) { localStorage.setItem('as.theme', v); document.documentElement.dataset.theme = v; },
};
document.documentElement.dataset.theme = App.theme;

const routes = [
  [/^\/login$/, () => import('./ui/auth.js'), { public: true, bare: true }],
  [/^\/?$/, () => import('./ui/home.js')],
  [/^\/create$/, () => import('./ui/create.js')],
  [/^\/p\/([^/]+)$/, () => import('./ui/board.js')],
  [/^\/p\/([^/]+)\/edit$/, () => import('./ui/editor.js'), { full: true }],
  [/^\/characters$/, () => import('./ui/characters.js')],
  [/^\/characters\/([^/]+)$/, () => import('./ui/character-edit.js')],
  [/^\/motions$/, () => import('./ui/motions.js')],
  [/^\/motions\/([^/]+)$/, () => import('./ui/motion-edit.js')],
  [/^\/locations$/, () => import('./ui/locations.js')],
  [/^\/locations\/([^/]+)$/, () => import('./ui/location-edit.js')],
  [/^\/library$/, () => import('./ui/library.js')],
  [/^\/import$/, () => import('./ui/import-sheet.js')],
  [/^\/account$/, () => import('./ui/account.js')],
];

let cleanup = null; let navToken = 0;
export function go(path) { if (location.hash === '#' + path) route(); else location.hash = path; }

async function route() {
  const token = ++navToken;
  const raw = location.hash.slice(1) || '/';
  const [path, qs] = raw.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  let match = null;
  for (const [re, loader, opts] of routes) { const m = path.match(re); if (m) { match = { loader, opts: opts || {}, params: m.slice(1) }; break; } }
  if (!match) { go('/'); return; }
  if (!App.user && !match.opts.public) { go('/login'); return; }
  if (cleanup) { try { cleanup(); } catch (e) { console.warn(e); } cleanup = null; }
  const shell = document.getElementById('shell');
  shell.className = 'shell' + (match.opts.full ? ' full' : '') + (match.opts.bare ? ' bare' : '');
  updateNav(path);
  const view = document.getElementById('view');
  view.innerHTML = '<div class="view-loading"><span class="spinner big"></span></div>';
  try {
    const mod = await match.loader();
    if (token !== navToken) return;
    view.innerHTML = ''; view.scrollTop = 0; window.scrollTo(0, 0);
    const r = await mod.default(view, match.params, query);
    if (token !== navToken) { if (typeof r === 'function') r(); return; }
    cleanup = typeof r === 'function' ? r : null;
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="empty"><h2>Something went wrong</h2><p class="muted">${esc(e.message || e)}</p><a class="btn primary" href="#/">Go home</a></div>`;
  }
}

function navItems() {
  return [
    ['/', 'home', 'Home'], ['/create', 'sparkles', 'New story'], ['/characters', 'users', 'Characters'], ['/locations', 'map', 'Locations'], ['/motions', 'move', 'Motions'], ['/import', 'upload', 'Import sheet'], ['/account', 'settings', 'Account'],
  ];
}
function renderShell() {
  document.getElementById('app').innerHTML = `
  <div id="shell" class="shell">
    <aside class="side">
      <a class="brand" href="#/"><span class="logo">${logo()}</span><span>Storyframe</span></a>
      <a class="btn primary block new-btn" href="#/create">${icon('plus', 18)}New animation</a>
      <nav class="side-nav">${navItems().filter((n) => n[0] !== '/create').map(([h, i, l]) => `<a href="#${h}" data-nav="${h}">${icon(i, 19)}<span>${l}</span></a>`).join('')}</nav>
      <div class="side-foot">
        <button class="side-help" data-help>${icon('help', 18)}<span>Story writing tips</span></button>
        <a class="user-chip" href="#/account" data-userchip></a>
      </div>
    </aside>
    <main id="view" class="view"></main>
    <nav class="tabbar">
      <a href="#/" data-nav="/">${icon('home', 22)}<span>Home</span></a>
      <a href="#/library" data-nav="/library">${icon('grid', 22)}<span>Studio</span></a>
      <a href="#/create" class="tab-cta" data-nav="/create" aria-label="New animation">${icon('plus', 26)}</a>
      <a href="#/characters" data-nav="/characters">${icon('users', 22)}<span>Cast</span></a>
      <a href="#/account" data-nav="/account">${icon('user', 22)}<span>You</span></a>
    </nav>
  </div>`;
  document.querySelector('[data-help]').onclick = () => showHelp();
}
export function refreshUserChip() {
  const c = document.querySelector('[data-userchip]'); if (!c || !App.user) return;
  c.innerHTML = `<span class="avatar" style="--c:${App.user.color || '#8b7cff'}">${esc((App.user.name || '?')[0].toUpperCase())}</span><span class="uc-text"><b>${esc(App.user.name)}</b><small>${App.user.guest ? 'Guest · not signed in' : esc(App.user.email)}</small></span>`;
}
function updateNav(path) {
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const n = a.dataset.nav; const on = n === '/' ? path === '/' || path === '' : path.startsWith(n) || (n === '/library' && /^\/(motions|locations)/.test(path));
    a.classList.toggle('on', on);
  });
}
let logoN = 0;
export function logo(size = 28) {
  const g = 'lg' + (++logoN);
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8a5c"/><stop offset="1" stop-color="#ff4f8b"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#${g})"/><circle cx="12.5" cy="11" r="3.4" fill="#fff"/><path d="M12.5 15v6.5M12.5 17.5l-4 2.6M12.5 17.5l3.8-3.2M12.5 21.5l-3 4.5M12.5 21.5l3.4 4" stroke="#fff" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M20 10.5l2.2 1.3-2.2 1.3z" fill="#fff"/><path d="M19.5 17h5M19.5 20.5h3.5" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".85"/></svg>`;
}

export function showHelp() {
  modal({
    title: 'How to write stories the studio understands', wide: true,
    body: `<div class="help">
      <p class="muted">Write naturally — the studio reads your story sentence by sentence. These habits give the best results:</p>
      <div class="help-grid">
        <div><h4>${icon('users', 18)} Name your characters</h4><p>“A young <b>knight named Leo</b>…”, “<b>Princess Aria</b>”, “<b>Ember the dragon</b>”. Roles like wizard, robot, astronaut, teacher, cat or ghost pick a matching look automatically.</p></div>
        <div><h4>${icon('map', 18)} Say where it happens</h4><p>“…walks <b>through a dark forest</b>”, “Later, <b>at the castle</b>…”. 26 locations including space, underwater, office, classroom, beach and city.</p></div>
        <div><h4>${icon('move', 18)} Use action verbs</h4><p>walk, run, jump, sneak, fly, sit, wave, dance, punch, kick, draw a sword, roar, cast a spell, fall, hug, point, cheer, cry, laugh, sleep, turn around… 40+ actions.</p></div>
        <div><h4>${icon('text', 18)} Put dialogue in quotes</h4><p>“<b>"Stay back!" Leo shouted.</b>” Speech bubbles appear and lines are timed to their length.</p></div>
        <div><h4>${icon('smile', 18)} Add feelings</h4><p>happy, sad, angry, scared, surprised, sleepy, in love, confused. “The dragon was <b>not</b> afraid” is understood too.</p></div>
        <div><h4>${icon('zap', 18)} Trigger effects</h4><p>fire, explosion, lightning, magic, smoke, music, confetti, rainbow, rain, snow, fog, night, sunset… “Suddenly” adds a dramatic shake.</p></div>
      </div>
      <p class="muted small">Tip: one or two actions per sentence works best. You can always fix anything in the storyboard or editor.</p>
    </div>`,
    actions: [{ label: 'Got it', kind: 'primary' }],
  });
}

async function boot() {
  renderShell();
  try { App.user = await Auth.init(); } catch (e) { console.error(e); }
  if (App.user) { await App.loadLibrary(); refreshUserChip(); }
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
}
export async function afterLogin() { await App.loadLibrary(); refreshUserChip(); }
boot();
export { toast };
