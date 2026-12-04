// Mobile "Studio" hub linking to all libraries and tools.
import { App, showHelp } from '../app.js';
import { icon } from './kit.js';
import { CHARACTERS } from '../characters.js';
import { MOTIONS } from '../motions.js';
import { LOCATIONS } from '../world.js';

export default async function (view) {
  const tile = (href, ic, title, sub, cls = '') => `<a class="hub-tile ${cls}" href="${href}"><span class="hub-ic">${icon(ic, 24)}</span><b>${title}</b><small>${sub}</small></a>`;
  view.innerHTML = `<div class="page">
    <header class="page-head"><div class="grow"><h1>Studio</h1><p class="muted">Everything you can build and reuse.</p></div></header>
    <div class="hub-grid">
      ${tile('#/create', 'sparkles', 'New animation', 'Paste a story, get a cartoon', 'hot')}
      ${tile('#/characters', 'users', 'Characters', `${App.chars.length} yours · ${CHARACTERS.length} presets`)}
      ${tile('#/motions', 'move', 'Motions', `${App.motions.length} yours · ${MOTIONS.filter((m) => !m.alias).length} presets`)}
      ${tile('#/locations', 'map', 'Locations', `${App.locs.length} yours · ${LOCATIONS.length} presets`)}
      ${tile('#/characters/new', 'palette', 'Design a character', 'Body, face, outfit, rig')}
      ${tile('#/motions/new', 'bone', 'Animate a motion', 'Drag joints, add keyframes')}
      ${tile('#/locations/new', 'image', 'Build a set', 'Props, weather, your photos')}
      <button class="hub-tile" data-help><span class="hub-ic">${icon('help', 24)}</span><b>Writing tips</b><small>Stories the studio understands</small></button>
    </div></div>`;
  view.querySelector('[data-help]').onclick = showHelp;
}
