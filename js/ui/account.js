import { App, go, refreshUserChip, afterLogin } from '../app.js';
import { Auth, Projects, exportBackup, importBackup } from '../store.js';
import { STYLES } from '../engine.js';
import { icon, toast, confirmBox, modal, seg, busy } from './kit.js';
import { esc, download, timeAgo } from '../util.js';

export default async function (view) {
  const u = App.user; const prefs = u.prefs || {};
  const projects = await Projects.list();
  const accounts = (await Auth.accounts()).filter((a) => a.id !== u.id);
  view.innerHTML = `<div class="page narrow">
    <header class="page-head"><div class="grow"><h1>${u.guest ? 'You' : 'Account'}</h1></div></header>
    <section class="card acct-card">
      <span class="avatar xl" style="--c:${u.color || '#8b7cff'}">${esc((u.name || '?')[0].toUpperCase())}</span>
      <div class="grow"><h2>${esc(u.name)}</h2><p class="muted">${u.guest ? 'Guest — your work is saved on this device only' : esc(u.email) + ' · joined ' + timeAgo(u.createdAt)}</p>
      <p class="small muted">${projects.length} animation${projects.length === 1 ? '' : 's'} · ${App.chars.length} characters · ${App.motions.length} motions · ${App.locs.length} locations</p></div>
    </section>
    ${u.guest ? `<section class="card callout"><div class="grow"><h3>${icon('lock', 18)} Create a free account</h3><p class="muted">Keep your animations under your own name and password. Everything you've made as a guest moves into your new account.</p></div><a class="btn primary" href="#/login?signup=1">Create account</a></section>` : ''}

    <section class="card"><h3>Preferences</h3>
      <div class="field"><span>Theme</span>${seg('theme', [['dark', `${icon('moon', 15)} Dark`], ['light', `${icon('sun', 15)} Light`]], App.theme)}</div>
      <label class="field"><span>Default visual style</span><select class="input" data-pref="style">${STYLES.map((s) => `<option value="${s.id}" ${(prefs.style || 'cartoon') === s.id ? 'selected' : ''}>${s.name}</option>`).join('')}</select></label>
      <div class="field"><span>Default format</span>${seg('aspect', [['16:9', 'Landscape'], ['9:16', 'Vertical'], ['1:1', 'Square'], ['4:5', 'Portrait']], prefs.aspect || '16:9')}</div>
      ${u.guest ? '' : `<label class="field"><span>Display name</span><input class="input" data-name value="${esc(u.name)}"/></label>`}
    </section>

    ${u.guest ? '' : `<section class="card"><h3>Password</h3><form class="stack" data-pw><input class="input" type="password" name="old" placeholder="Current password" autocomplete="current-password" required/><input class="input" type="password" name="new" placeholder="New password (6+ characters)" autocomplete="new-password" required minlength="6"/><button class="btn soft">Change password</button></form></section>`}

    <section class="card"><h3>Backup & transfer</h3><p class="muted small">Accounts live in this browser. Download a backup to keep your work safe or move it to another device, then restore it there.</p>
      <div class="row gap wrap"><button class="btn soft" data-backup>${icon('download', 16)}Download backup</button><label class="btn ghost">${icon('upload', 16)}Restore backup<input type="file" accept=".json,application/json" hidden data-restore/></label></div></section>

    <section class="card"><h3>Session</h3>
      ${accounts.length ? `<p class="muted small">Other accounts on this device:</p><div class="acct-list">${accounts.map((a) => `<button data-switch="${esc(a.email)}"><span class="avatar" style="--c:${a.color}">${esc(a.name[0].toUpperCase())}</span><span><b>${esc(a.name)}</b><small>${esc(a.email)}</small></span></button>`).join('')}</div>` : ''}
      <div class="row gap wrap"><button class="btn ghost" data-out>${icon('logout', 16)}${u.guest ? 'Leave guest mode' : 'Sign out'}</button><button class="btn ghost danger" data-delete>${icon('trash', 16)}${u.guest ? 'Erase guest data' : 'Delete account'}</button></div></section>
    <p class="muted small center">Storyframe · everything runs in your browser — no uploads, no AI, no tracking.</p>
  </div>`;
  const $ = (s) => view.querySelector(s);
  const savePrefs = async (patch) => { await Auth.update({ prefs: { ...(App.user.prefs || {}), ...patch } }); App.user = Auth.user; toast('Saved', 'ok', 1200); };
  view.querySelector('[data-seg="theme"]').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; App.theme = b.dataset.v; view.querySelectorAll('[data-seg="theme"] button').forEach((x) => x.classList.toggle('on', x === b)); };
  view.querySelector('[data-seg="aspect"]').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; view.querySelectorAll('[data-seg="aspect"] button').forEach((x) => x.classList.toggle('on', x === b)); savePrefs({ aspect: b.dataset.v }); };
  $('[data-pref="style"]').onchange = (e) => savePrefs({ style: e.target.value });
  const nm = $('[data-name]'); if (nm) nm.onchange = async () => { if (!nm.value.trim()) return; await Auth.update({ name: nm.value.trim() }); App.user = Auth.user; refreshUserChip(); toast('Name updated', 'ok'); };
  const pw = $('[data-pw]'); if (pw) pw.onsubmit = async (e) => { e.preventDefault(); try { await Auth.changePassword(pw.old.value, pw.new.value); pw.reset(); toast('Password changed', 'ok'); } catch (err) { toast(err.message, 'err'); } };
  $('[data-backup]').onclick = async () => { download(`storyframe-backup-${new Date().toISOString().slice(0, 10)}.json`, await exportBackup()); toast('Backup downloaded', 'ok'); };
  $('[data-restore]').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { const n = await importBackup(f); await App.loadLibrary(); toast(`Restored ${n} items`, 'ok'); go('/'); } catch (err) { toast(err.message, 'err'); } };
  $('[data-out]').onclick = () => { Auth.signOut(); App.user = null; go('/login'); };
  view.querySelectorAll('[data-switch]').forEach((b) => (b.onclick = () => {
    const m = modal({ title: 'Switch account', body: `<p class="muted">Enter the password for ${esc(b.dataset.switch)}</p><input class="input" type="password" data-p autocomplete="current-password"/>`,
      actions: [{ label: 'Cancel' }, { label: 'Sign in', kind: 'primary', onClick: async (root) => { try { App.user = await Auth.signIn(b.dataset.switch, root.querySelector('[data-p]').value); await afterLogin(); go('/'); } catch (err) { toast(err.message, 'err'); return false; } } }] });
    setTimeout(() => m.root.querySelector('input').focus(), 60);
  }));
  $('[data-delete]').onclick = async () => {
    if (!(await confirmBox(u.guest ? 'Erase all guest data?' : 'Delete your account?', 'All animations, characters, motions and locations will be permanently removed from this device. Consider downloading a backup first.', u.guest ? 'Erase' : 'Delete forever', true))) return;
    await Auth.deleteAccount(); App.user = null; toast('Deleted'); go('/login');
  };
}
