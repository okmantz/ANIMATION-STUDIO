// Local-first persistence (IndexedDB) and device-local accounts.
import { uid } from './util.js';

const DB_NAME = 'animation-studio', VER = 1;
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('users')) d.createObjectStore('users', { keyPath: 'id' }).createIndex('email', 'email', { unique: true });
      if (!d.objectStoreNames.contains('projects')) d.createObjectStore('projects', { keyPath: 'id' }).createIndex('owner', 'owner');
      if (!d.objectStoreNames.contains('library')) d.createObjectStore('library', { keyPath: 'id' }).createIndex('owner', 'owner');
    };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode); const s = t.objectStore(store);
    let out; const r = fn(s); if (r && 'onsuccess' in r) r.onsuccess = () => (out = r.result);
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  });
}
const all = (store, owner) => tx(store, 'readonly', (s) => s.index('owner').getAll(owner));

// ---------- auth ----------
const SESSION = 'as.session';
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function hashPw(pw, salt) {
  if (crypto?.subtle) {
    const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 120000, hash: 'SHA-256' }, key, 256));
  }
  let h = 5381; for (const c of salt + pw) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return 'weak' + h;
}
export const GUEST = { id: 'guest', name: 'Guest', email: '', guest: true, color: '#8b7cff' };

export const Auth = {
  user: null,
  async init() {
    const id = localStorage.getItem(SESSION);
    if (id && id !== 'guest') { const u = await tx('users', 'readonly', (s) => s.get(id)); if (u) { this.user = strip(u); return this.user; } }
    if (id === 'guest') { this.user = GUEST; return GUEST; }
    return null;
  },
  async signUp(name, email, password) {
    email = email.trim().toLowerCase();
    if (!name.trim()) throw new Error('Please enter your name.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Please enter a valid email.');
    if (password.length < 6) throw new Error('Password must be at least 6 characters.');
    const exists = await tx('users', 'readonly', (s) => s.index('email').get(email));
    if (exists) throw new Error('An account with this email already exists on this device. Try signing in.');
    const salt = uid('salt');
    const colors = ['#ff7a59', '#8b7cff', '#22c4a1', '#ffb020', '#ff5c8a', '#3ea6ff'];
    const u = { id: uid('user'), name: name.trim(), email, salt, hash: await hashPw(password, salt), color: colors[Math.floor(Math.random() * colors.length)], createdAt: Date.now(), prefs: {} };
    await tx('users', 'readwrite', (s) => s.put(u));
    // adopt guest work
    await adoptGuest(u.id);
    localStorage.setItem(SESSION, u.id); this.user = strip(u); return this.user;
  },
  async signIn(email, password) {
    email = email.trim().toLowerCase();
    const u = await tx('users', 'readonly', (s) => s.index('email').get(email));
    if (!u || (await hashPw(password, u.salt)) !== u.hash) throw new Error('Email or password is incorrect.');
    localStorage.setItem(SESSION, u.id); this.user = strip(u); return this.user;
  },
  guest() { localStorage.setItem(SESSION, 'guest'); this.user = GUEST; return GUEST; },
  signOut() { localStorage.removeItem(SESSION); this.user = null; },
  async update(patch) {
    if (!this.user || this.user.guest) { Object.assign(GUEST, patch); return GUEST; }
    const u = await tx('users', 'readonly', (s) => s.get(this.user.id));
    Object.assign(u, patch); await tx('users', 'readwrite', (s) => s.put(u)); this.user = strip(u); return this.user;
  },
  async changePassword(oldPw, newPw) {
    const u = await tx('users', 'readonly', (s) => s.get(this.user.id));
    if ((await hashPw(oldPw, u.salt)) !== u.hash) throw new Error('Current password is incorrect.');
    if (newPw.length < 6) throw new Error('New password must be at least 6 characters.');
    u.salt = uid('salt'); u.hash = await hashPw(newPw, u.salt); await tx('users', 'readwrite', (s) => s.put(u));
  },
  async deleteAccount() {
    const id = this.user.id;
    for (const p of await all('projects', id)) await tx('projects', 'readwrite', (s) => s.delete(p.id));
    for (const p of await all('library', id)) await tx('library', 'readwrite', (s) => s.delete(p.id));
    if (id !== 'guest') await tx('users', 'readwrite', (s) => s.delete(id));
    this.signOut();
  },
  async accounts() { return (await tx('users', 'readonly', (s) => s.getAll())).map(strip); },
};
function strip(u) { const { hash, salt, ...rest } = u; return rest; }
async function adoptGuest(newId) {
  for (const p of await all('projects', 'guest')) { p.owner = newId; await tx('projects', 'readwrite', (s) => s.put(p)); }
  for (const p of await all('library', 'guest')) { p.owner = newId; await tx('library', 'readwrite', (s) => s.put(p)); }
}
const owner = () => (Auth.user ? Auth.user.id : 'guest');

// ---------- projects ----------
export const Projects = {
  async list() { return (await all('projects', owner())).sort((a, b) => b.updatedAt - a.updatedAt); },
  get: (id) => tx('projects', 'readonly', (s) => s.get(id)),
  async save(p) { p.owner = p.owner || owner(); p.updatedAt = Date.now(); p.createdAt = p.createdAt || Date.now(); await tx('projects', 'readwrite', (s) => s.put(p)); return p; },
  remove: (id) => tx('projects', 'readwrite', (s) => s.delete(id)),
};

// ---------- library: custom characters / motions / locations ----------
export const Library = {
  async list(kind) { return (await all('library', owner())).filter((x) => x.kind === kind).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)); },
  get: (id) => tx('library', 'readonly', (s) => s.get(id)),
  async save(kind, item) { item.kind = kind; item.owner = item.owner || owner(); item.id = item.id || uid(kind); item.updatedAt = Date.now(); await tx('library', 'readwrite', (s) => s.put(item)); return item; },
  remove: (id) => tx('library', 'readwrite', (s) => s.delete(id)),
};

// ---------- backup ----------
export async function exportBackup() {
  const data = { app: 'animation-studio', version: 1, exportedAt: Date.now(), user: Auth.user ? { name: Auth.user.name, email: Auth.user.email } : null, projects: await all('projects', owner()), library: await all('library', owner()) };
  return new Blob([JSON.stringify(data)], { type: 'application/json' });
}
export async function importBackup(file) {
  const data = JSON.parse(await file.text());
  if (data.app !== 'animation-studio') throw new Error('This file is not an Animation Studio backup.');
  let n = 0;
  for (const p of data.projects || []) { p.owner = owner(); await tx('projects', 'readwrite', (s) => s.put(p)); n++; }
  for (const p of data.library || []) { p.owner = owner(); await tx('library', 'readwrite', (s) => s.put(p)); n++; }
  return n;
}
export async function importProjectFile(file) {
  const p = JSON.parse(await file.text());
  if (!p.scenes || !p.cast) throw new Error('This is not a project file.');
  p.id = uid('proj'); p.owner = owner(); p.title = (p.title || 'Imported') + ''; return Projects.save(p);
}
