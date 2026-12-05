// Caption (narration) styles and speech-bubble styles. Each is a self-contained renderer so the
// user can mix any caption style with any bubble style, independent of the art style.
import { clamp, ease } from './util.js';

export const CAPTION_STYLES = [
  { id: 'auto', name: 'Auto (match the look)' },
  { id: 'studio', name: 'Studio subtitle', desc: 'Premium film subtitle on a soft scrim' },
  { id: 'cinema', name: 'Cinema subtitle', desc: 'Clean white, soft shadow, lower third' },
  { id: 'card', name: 'Floating card', desc: 'Dark rounded card with an accent edge' },
  { id: 'bar', name: 'Dark bar', desc: 'Rounded translucent bar' },
  { id: 'karaoke', name: 'Word highlight', desc: 'Each word lights up as it is read' },
  { id: 'bold', name: 'Bold social', desc: 'Big punchy words, TikTok/Reels style' },
  { id: 'typewriter', name: 'Typewriter', desc: 'Letters type on with a cursor' },
  { id: 'elegant', name: 'Elegant serif', desc: 'Italic serif with a thin rule' },
  { id: 'book', name: 'Storybook page', desc: 'Parchment card' },
  { id: 'horror', name: 'Horror', desc: 'Bleeding red, uneasy jitter' },
  { id: 'terminal', name: 'Terminal', desc: 'Green monospace readout' },
  { id: 'comic', name: 'Comic narration box', desc: 'Yellow box, top-left' },
  { id: 'neon', name: 'Neon', desc: 'Glowing outline panel' },
  { id: 'handwritten', name: 'Handwritten', desc: 'Marker on paper' },
  { id: 'minimal', name: 'Minimal', desc: 'Small, quiet, no box' },
  { id: 'kinetic', name: 'Kinetic word pop', desc: 'Words punch in one at a time' },
  { id: 'outline', name: 'Bold outline', desc: 'Heavy white text, thick black outline' },
  { id: 'highlight', name: 'Marker highlight', desc: 'A highlighter sweeps under the words' },
  { id: 'lowerthird', name: 'Lower third', desc: 'Broadcast bar with an accent stripe' },
  { id: 'trailer', name: 'Movie trailer', desc: 'Spaced serif capitals, slow fade' },
  { id: 'pop', name: 'Pop sticker', desc: 'Colourful rounded sticker, bouncy' },
  { id: 'glass', name: 'Frosted glass', desc: 'Blurred glass card, soft glow' },
  { id: 'vhs', name: 'VHS / retro', desc: 'Chromatic split, scanline jitter' },
  { id: 'manga', name: 'Manga panel', desc: 'Black-bordered box, top corner' },
  { id: 'off', name: 'No captions' },
];
export const BUBBLE_STYLES = [
  { id: 'auto', name: 'Auto (match the look & tone)' },
  { id: 'premium', name: 'Premium card' },
  { id: 'cinematic', name: 'Cinematic glass' },
  { id: 'minimal', name: 'Minimal' },
  { id: 'round', name: 'Classic round' },
  { id: 'soft', name: 'Soft rounded' },
  { id: 'glass', name: 'Frosted glass' },
  { id: 'comic', name: 'Comic book' },
  { id: 'whisper', name: 'Whisper (dashed)' },
  { id: 'shout', name: 'Shout (spiky)' },
  { id: 'thought', name: 'Thought cloud' },
  { id: 'noir', name: 'Noir box' },
  { id: 'neon', name: 'Neon' },
  { id: 'storybook', name: 'Storybook' },
  { id: 'horror', name: 'Horror (torn)' },
  { id: 'pill', name: 'Chat pill' },
  { id: 'subtitle', name: 'Named subtitle (no bubble)' },
  { id: 'cloud', name: 'Puffy cloud' },
  { id: 'burst', name: 'Action burst' },
  { id: 'box', name: 'Comic box callout' },
  { id: 'scroll', name: 'Parchment scroll' },
  { id: 'chat', name: 'Chat message' },
  { id: 'tag', name: 'Name tag callout' },
  { id: 'banner', name: 'Ribbon banner' },
  { id: 'sticker', name: 'Sticker' },
  { id: 'pixel', name: 'Pixel / 8-bit' },
  { id: 'manga', name: 'Manga' },
  { id: 'radio', name: 'Radio / comms' },
  { id: 'off', name: 'Hide dialogue' },
];
const CAP_FROM_PROFILE = { bar: 'bar', book: 'book', comic: 'comic', noir: 'typewriter', neon: 'neon', flat: 'minimal', marker: 'handwritten', cinema: 'cinema' };
const BUB_FROM_PROFILE = { round: 'round', soft: 'soft', storybook: 'storybook', comic: 'comic', noir: 'noir', neon: 'neon', flat: 'pill', marker: 'round', subtitle: 'subtitle' };
const STORY_CAP = { storybook: 'book', subtitle: 'studio', pop: 'pop', bold: 'kinetic', cinema: 'studio', elegant: 'elegant', terminal: 'terminal', typewriter: 'typewriter' };
export function resolveCaptionStyle(project, S) {
  const c = project.captionStyle; if (c && c !== 'auto') return c;
  const g = project.storyMeta && STORY_CAP[project.storyMeta.captionStyle];
  return g || ({ bar: 'studio', cinema: 'studio', flat: 'studio' })[S.capStyle] || CAP_FROM_PROFILE[S.capStyle] || 'studio';
}
export function resolveBubbleStyle(project, S, clip) {
  const b = project.bubbleStyle; const sm = project.storyMeta && project.storyMeta.bubbleStyle; const base = b && b !== 'auto' ? b : (sm && ['neon', 'noir', 'whisper'].includes(sm) ? sm : sm === 'glass' ? 'cinematic' : ({ round: 'premium', soft: 'premium', marker: 'premium', flat: 'minimal' })[S.bubble] || BUB_FROM_PROFILE[S.bubble] || 'premium');
  if (base === 'off' || base === 'subtitle') return base;
  if (clip) {
    if (clip.thought) return 'thought';
    if (!b || b === 'auto') { if (clip.tone === 'whisper') return 'whisper'; if ((clip.motion === 'shout' || clip.tone === 'shout') && !['premium', 'cinematic', 'minimal'].includes(base)) return base === 'comic' ? 'comic-shout' : 'shout'; }
    else if (clip.motion === 'shout' && base !== 'whisper') return base === 'comic' ? 'comic-shout' : base === 'round' || base === 'soft' ? 'shout' : base;
  }
  return base;
}

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/); const lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
function rr(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

// ------------------------------------------------------------------ captions
// t = time into this caption line, dur = its length. `lb` = letterbox fraction of height.
export function drawCaption(ctx, text, W, H, t, dur, style, S, lb = 0) {
  if (!text || style === 'off') return;
  ctx.save();
  const portrait = H > W; const base = Math.round(H * (portrait ? 0.03 : 0.036));
  const a = clamp(Math.min(t / 0.35, (dur - t) / 0.35), 0, 1);
  let p = clamp(t / Math.max(0.5, dur - 0.4), 0, 1); // reading progress
  ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const maxW = W * (portrait ? 0.86 : 0.74);
  const bottom = H - (lb ? H * lb : 0) - H * (portrait ? 0.14 : 0.06);
  const fontFor = { studio: `600 ${base * 1.02}px "Inter", system-ui, sans-serif`, card: `500 ${base * 0.98}px "Inter", system-ui, sans-serif`, cinema: `500 ${base}px "Inter", system-ui, sans-serif`, bar: `600 ${base}px ${S.capFont}`, karaoke: `800 ${base * 1.1}px "Bricolage Grotesque", "Inter", sans-serif`, bold: `400 ${base * 1.5}px "Anton", "Bebas Neue", Impact, sans-serif`,
    typewriter: `400 ${base}px "Special Elite", "Courier New", monospace`, elegant: `italic 600 ${base * 1.2}px "Cormorant Garamond", "Fraunces", Georgia, serif`, book: `italic 500 ${base * 1.05}px "Fraunces", Georgia, serif`,
    horror: `400 ${base * 1.15}px "Special Elite", "Courier New", monospace`, terminal: `400 ${base * 0.92}px "Space Mono", "Courier New", monospace`, comic: `400 ${base * 1.05}px "Bangers", Impact, sans-serif`,
    neon: `600 ${base}px "Outfit", "Inter", sans-serif`, handwritten: `600 ${base * 1.35}px "Caveat", "Patrick Hand", cursive`, minimal: `500 ${base * 0.8}px "Inter", system-ui, sans-serif`,
    kinetic: `400 ${base * 1.7}px "Anton", "Bebas Neue", Impact, sans-serif`, outline: `900 ${base * 1.15}px "Bricolage Grotesque", "Inter", sans-serif`, highlight: `700 ${base * 1.05}px "Bricolage Grotesque", "Inter", sans-serif`,
    lowerthird: `600 ${base * 0.95}px "Inter", system-ui, sans-serif`, trailer: `500 ${base * 1.1}px "Cormorant Garamond", "Fraunces", Georgia, serif`, pop: `700 ${base * 1.05}px "Fredoka", "Bricolage Grotesque", sans-serif`,
    glass: `600 ${base}px "Outfit", "Inter", sans-serif`, vhs: `400 ${base * 0.95}px "Space Mono", "Courier New", monospace`, manga: `700 ${base * 0.92}px "Bricolage Grotesque", "Inter", sans-serif` };
  ctx.font = fontFor[style] || fontFor.bar;
  let txt = ['comic', 'bold', 'kinetic', 'trailer', 'vhs'].includes(style) ? text.toUpperCase() : text;
  if (style === 'trailer') ctx.letterSpacing = Math.round(base * 0.18) + 'px';
  const lh = style === 'bold' ? 1.12 : 1.38;
  const fs = parseFloat(ctx.font.match(/(\d+(?:\.\d+)?)px/)[1]);
  if (style === 'bold') { // show 3–5 words at a time, synced to reading progress
    const words = txt.split(/\s+/); const per = 4; const chunks = []; for (let i = 0; i < words.length; i += per) chunks.push(words.slice(i, i + per).join(' '));
    const k = Math.min(chunks.length - 1, Math.floor(p * chunks.length)); txt = chunks[k];
    const lines = wrap(ctx, txt, maxW).slice(0, 2); const y0 = portrait ? H * 0.62 : bottom - lines.length * fs * lh;
    const pop = ease.back(clamp((p * chunks.length - k) * 4, 0, 1));
    lines.forEach((l, i) => { const y = y0 + i * fs * lh; ctx.save(); ctx.translate(W / 2, y + fs / 2); ctx.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop); ctx.lineWidth = fs * 0.16; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.strokeText(l, 0, -fs / 2); ctx.fillStyle = i === 0 ? '#ffffff' : '#ffe14a'; ctx.fillText(l, 0, -fs / 2); ctx.restore(); });
    ctx.restore(); return;
  }
  if (style === 'kinetic') { // one punchy word group at a time, the newest word pops and glows in the accent colour
    const words = txt.split(/\s+/); const n = words.length; const k = Math.min(n - 1, Math.floor(p * n * 1.04));
    const per = 3; const g0 = Math.floor(k / per) * per; const grp = words.slice(g0, g0 + per);
    const y = portrait ? H * 0.6 : bottom - fs * 1.4; let tw = 0; const ws = grp.map((w) => { const m = ctx.measureText(w + ' ').width; tw += m; return m; });
    let x = W / 2 - tw / 2; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
    grp.forEach((w, i) => {
      const idx = g0 + i; if (idx > k) return; const age = clamp((p * n * 1.04 - idx) * 3, 0, 1); const s = 0.6 + 0.4 * ease.back(age);
      ctx.save(); ctx.translate(x + ws[i] / 2, y + fs / 2); ctx.scale(s, s); ctx.rotate((1 - age) * (i % 2 ? 0.08 : -0.08));
      ctx.lineWidth = fs * 0.18; ctx.strokeStyle = '#000'; ctx.strokeText(w, -ws[i] / 2, -fs / 2);
      ctx.fillStyle = idx === k ? S.accent || '#ffd84a' : '#fff'; if (idx === k) { ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = fs * 0.4; }
      ctx.fillText(w, -ws[i] / 2, -fs / 2); ctx.restore(); x += ws[i];
    });
    ctx.restore(); return;
  }
  // long narration is split into short pages that follow the voice (never more than 2–3 lines on screen)
  let lines = wrap(ctx, txt, maxW);
  { const per = portrait ? 3 : 2; if (lines.length > per) {
      const pages = []; for (let i = 0; i < lines.length; i += per) pages.push(lines.slice(i, i + per));
      const tot = lines.join(' ').length; let acc = 0, k = pages.length - 1, st = 0, en = 1;
      for (let i = 0; i < pages.length; i++) { const len = pages[i].join(' ').length + 1; if (p * 1.04 < (acc + len) / tot || i === pages.length - 1) { k = i; st = acc / tot; en = Math.min(1, (acc + len) / tot); break; } acc += len; }
      lines = pages[k]; txt = lines.join(' ');
      const lp = clamp((p * 1.04 - st) / Math.max(0.05, en - st), 0, 1); p = lp; // progress inside this page
      const pa = clamp(Math.min(lp * 6 + (k ? 0 : 1), (1 - lp) * 8 + (k === pages.length - 1 ? 1 : 0)), 0, 1); ctx.globalAlpha = a * (0.25 + 0.75 * pa);
    } }
  const widths = lines.map((l) => ctx.measureText(l).width); const mw = Math.max(...widths);
  const bh = lines.length * fs * lh + fs * 0.8;
  const y0 = bottom - bh;
  const totalChars = lines.join(' ').length;
  if (style === 'comic') {
    const bw = mw + fs * 1.6; ctx.fillStyle = '#ffe98a'; ctx.strokeStyle = '#111'; ctx.lineWidth = 4; ctx.fillRect(24, 24 + (lb ? H * lb : 0), bw, bh); ctx.strokeRect(24, 24 + (lb ? H * lb : 0), bw, bh);
    ctx.fillStyle = '#111'; ctx.textAlign = 'left'; lines.forEach((l, i) => ctx.fillText(l, 24 + fs * 0.8, 24 + (lb ? H * lb : 0) + fs * 0.4 + i * fs * lh)); ctx.restore(); return;
  }
  if (style === 'manga') {
    const bw = Math.min(W * 0.42, mw + fs * 1.6); lines = wrap(ctx, txt, bw - fs * 1.6).slice(0, 5); const bh2 = lines.length * fs * lh + fs * 0.9; const x0 = W - bw - 26, yy = 26 + (lb ? H * lb : 0);
    ctx.fillStyle = '#000'; ctx.fillRect(x0 + 6, yy + 6, bw, bh2); ctx.fillStyle = '#fff'; ctx.fillRect(x0, yy, bw, bh2); ctx.strokeStyle = '#000'; ctx.lineWidth = 3.5; ctx.strokeRect(x0, yy, bw, bh2);
    ctx.fillStyle = '#111'; ctx.textAlign = 'left'; lines.forEach((l, i) => ctx.fillText(l, x0 + fs * 0.8, yy + fs * 0.45 + i * fs * lh)); ctx.restore(); return;
  }
  if (style === 'lowerthird') {
    const x0 = portrait ? W * 0.07 : W * 0.06; const slide = ease.out(clamp(t / 0.45, 0, 1)); const bw = Math.min(maxW, mw) + fs * 2;
    ctx.save(); ctx.beginPath(); ctx.rect(x0 - 8, y0 - 6, (bw + 20) * slide, bh + 12); ctx.clip();
    const g = ctx.createLinearGradient(x0, 0, x0 + bw, 0); g.addColorStop(0, 'rgba(10,12,24,.88)'); g.addColorStop(1, 'rgba(10,12,24,.55)'); ctx.fillStyle = g; ctx.fillRect(x0, y0, bw, bh);
    ctx.fillStyle = S.accent || '#ff7a45'; ctx.fillRect(x0, y0, fs * 0.22, bh); ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
    lines.forEach((l, i) => ctx.fillText(l, x0 + fs * 0.9, y0 + fs * 0.4 + i * fs * lh)); ctx.restore(); ctx.restore(); return;
  }
  // backgrounds
  if (style === 'studio') { const sh = Math.min(H * 0.42, bh + H * 0.2); const g = ctx.createLinearGradient(0, H - sh - (lb ? H * lb : 0), 0, H - (lb ? H * lb : 0)); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,.62)'); ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, H - sh - (lb ? H * lb : 0), W, sh); ctx.restore(); ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = fs * 0.3; ctx.shadowOffsetY = 1; }
  if (style === 'card') { const x0 = W / 2 - mw / 2 - fs * 1.1, w0 = mw + fs * 2.2; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = fs * 0.9; ctx.shadowOffsetY = fs * 0.2; ctx.fillStyle = 'rgba(14,15,22,.82)'; ctx.beginPath(); rr(ctx, x0, y0, w0, bh, fs * 0.55); ctx.fill(); ctx.restore(); ctx.fillStyle = S.accent || '#e8b86a'; ctx.beginPath(); rr(ctx, x0, y0 + bh * 0.22, fs * 0.16, bh * 0.56, fs * 0.08); ctx.fill(); }
  if (style === 'pop') { const pal = ['#ff5fa2', '#ffcf3c', '#3cc6ff', '#7cff6b']; ctx.save(); ctx.translate(W / 2, y0 + bh / 2); ctx.rotate(-0.02 + Math.sin(t * 2) * 0.006); const s = ease.back(clamp(t / 0.3, 0, 1)); ctx.scale(s, s); ctx.fillStyle = '#fff'; ctx.beginPath(); rr(ctx, -mw / 2 - fs * 1.2, -bh / 2 - 6, mw + fs * 2.4, bh + 12, fs); ctx.fill(); ctx.fillStyle = pal[Math.floor(lb * 10 + mw) % 4]; ctx.beginPath(); rr(ctx, -mw / 2 - fs, -bh / 2, mw + fs * 2, bh, fs * 0.8); ctx.fill(); ctx.restore(); }
  if (style === 'glass') { ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 24; ctx.beginPath(); rr(ctx, W / 2 - mw / 2 - fs * 1.1, y0, mw + fs * 2.2, bh, fs * 0.8); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore(); }
  if (style === 'highlight') { const sweep = clamp(p * 1.15, 0, 1); lines.forEach((l, i) => { const lw2 = ctx.measureText(l).width; const pre = clamp(sweep * lines.length - i, 0, 1); if (pre <= 0) return; ctx.fillStyle = S.accent ? S.accent + 'cc' : 'rgba(255,214,64,.85)'; ctx.save(); ctx.translate(W / 2 - lw2 / 2 - 6, y0 + fs * 0.62 + i * fs * lh); ctx.rotate(-0.008); ctx.fillRect(0, 0, (lw2 + 12) * pre, fs * 0.62); ctx.restore(); }); ctx.lineJoin = 'round'; }
  if (style === 'outline' || style === 'highlight') { ctx.lineJoin = 'round'; }
  if (style === 'trailer') { ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = fs * 0.6; ctx.globalAlpha = a * clamp(t / 0.9, 0, 1); }
  if (style === 'vhs') { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(W / 2 - mw / 2 - fs, y0, mw + fs * 2, bh); }
  if (style === 'bar') { ctx.fillStyle = 'rgba(8,8,14,.62)'; ctx.beginPath(); rr(ctx, W / 2 - mw / 2 - fs, y0, mw + fs * 2, bh, fs * 0.5); ctx.fill(); }
  if (style === 'book') { ctx.fillStyle = 'rgba(251,243,225,.94)'; ctx.beginPath(); rr(ctx, W / 2 - mw / 2 - fs * 1.2, y0, mw + fs * 2.4, bh, 6); ctx.fill(); ctx.strokeStyle = 'rgba(107,74,50,.6)'; ctx.lineWidth = 2; ctx.stroke(); }
  if (style === 'neon') { ctx.fillStyle = 'rgba(10,6,30,.72)'; ctx.beginPath(); rr(ctx, W / 2 - mw / 2 - fs, y0, mw + fs * 2, bh, fs * 0.5); ctx.fill(); ctx.strokeStyle = '#3cf2ff'; ctx.shadowColor = '#3cf2ff'; ctx.shadowBlur = 12; ctx.lineWidth = 2; ctx.stroke(); ctx.shadowBlur = 0; }
  if (style === 'terminal') { ctx.fillStyle = 'rgba(0,10,4,.78)'; ctx.fillRect(W / 2 - mw / 2 - fs, y0, mw + fs * 2, bh); ctx.strokeStyle = 'rgba(80,255,140,.5)'; ctx.lineWidth = 1.5; ctx.strokeRect(W / 2 - mw / 2 - fs, y0, mw + fs * 2, bh); }
  if (style === 'handwritten') { ctx.save(); ctx.translate(W / 2, y0 + bh / 2); ctx.rotate(-0.012); ctx.fillStyle = 'rgba(255,253,240,.95)'; ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3; ctx.fillRect(-mw / 2 - fs, -bh / 2, mw + fs * 2, bh); ctx.restore(); }
  if (style === 'cinema' || style === 'karaoke' || style === 'minimal') { ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = fs * 0.35; ctx.shadowOffsetY = 1; }
  if (style === 'elegant') { ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = fs * 0.4; const rw = Math.min(mw * 0.4, W * 0.18) * ease.out(clamp(t / 0.9, 0, 1)); ctx.fillStyle = 'rgba(255,240,215,.75)'; ctx.fillRect(W / 2 - rw / 2, y0 - fs * 0.25, rw, 1.5); }
  if (style === 'horror') { ctx.shadowColor = 'rgba(160,0,0,.9)'; ctx.shadowBlur = fs * 0.5; }
  const ink = { studio: '#ffffff', card: '#f3f1ec', cinema: '#f5f3ee', bar: '#ffffff', karaoke: 'rgba(255,255,255,.45)', typewriter: '#efe9dc', elegant: '#fff4e2', book: '#4a3222', horror: '#d8c8c0', terminal: '#5dff95', neon: '#e9fbff', handwritten: '#1d1f2e', minimal: 'rgba(255,255,255,.88)', outline: '#fff', highlight: '#111', trailer: '#f3ead8', pop: '#fff', glass: '#fff', vhs: '#f2f2f2' }[style] || '#fff';
  // typewriter-like styles reveal characters
  const reveal = style === 'typewriter' || style === 'terminal' || style === 'horror' ? Math.ceil(totalChars * clamp(p * 1.25, 0, 1)) : Infinity;
  let used = 0;
  lines.forEach((l, i) => {
    const y = y0 + fs * 0.4 + i * fs * lh;
    let shown = l; if (reveal !== Infinity) { shown = l.slice(0, Math.max(0, reveal - used)); used += l.length + 1; }
    let x = W / 2;
    if (style === 'horror') x += Math.sin(t * 37 + i) * 0.8;
    if (style === 'karaoke') {
      // dim line, then bright words up to the read point
      ctx.fillStyle = ink; ctx.fillText(l, x, y);
      const words = l.split(' '); const lw = ctx.measureText(l).width; let cx = x - lw / 2; ctx.textAlign = 'left';
      const before = lines.slice(0, i).join(' ').length + (i ? 1 : 0);
      let ci = before;
      for (const w of words) { const ww = ctx.measureText(w + ' ').width; const lit = ci / Math.max(1, totalChars) < p * 1.1; if (lit) { ctx.fillStyle = '#ffd86b'; ctx.fillText(w, cx, y); } cx += ww; ci += w.length + 1; }
      ctx.textAlign = 'center'; return;
    }
    if (style === 'outline') { ctx.strokeStyle = '#000'; ctx.lineWidth = fs * 0.2; ctx.strokeText(l, x, y); }
    if (style === 'pop') { ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = fs * 0.1; ctx.lineJoin = 'round'; ctx.strokeText(l, x, y + 2); }
    if (style === 'vhs') { const j = Math.sin(t * 50 + i) > 0.92 ? 3 : 0; ctx.fillStyle = 'rgba(255,0,80,.7)'; ctx.fillText(l, x - 2 + j, y); ctx.fillStyle = 'rgba(0,220,255,.7)'; ctx.fillText(l, x + 2 + j, y); }
    ctx.fillStyle = ink;
    if (reveal !== Infinity && shown.length < l.length) { ctx.textAlign = 'left'; const full = ctx.measureText(l).width; ctx.fillText(shown, x - full / 2, y); if ((t * 2) % 1 < 0.6) ctx.fillRect(x - full / 2 + ctx.measureText(shown).width + 2, y, fs * 0.08 + 2, fs * 0.95); ctx.textAlign = 'center'; }
    else ctx.fillText(shown, x, y);
    if (style === 'horror' && shown) { const d = (t * 13 + i * 5) % 1; ctx.fillStyle = 'rgba(150,0,0,.8)'; const bx = x - ctx.measureText(l).width / 2 + ((i * 97) % Math.max(10, ctx.measureText(l).width)); ctx.fillRect(bx, y + fs * 0.9, 2, fs * 0.6 * d); }
  });
  ctx.restore();
}

// ------------------------------------------------------------------ speech bubbles
// x,y = screen point above the speaker's head. p = clip progress 0..1. o = { name, color, S }
export function drawBubble(ctx, text, x, y, W, H, p, kind, S, o = {}) {
  if (!text || kind === 'off') return;
  ctx.save();
  const portrait = H > W;
  if (kind === 'subtitle') { // speaker-named subtitle under the frame
    const fs = Math.round(H * (portrait ? 0.028 : 0.032)); ctx.font = `600 ${fs}px "Inter", system-ui, sans-serif`;
    const a = clamp(Math.min(p * 8, (1 - p) * 8 + 0.4), 0, 1); ctx.globalAlpha = a;
    const name = o.name ? o.name.replace(/^The /, '').toUpperCase() + '  ' : '';
    const nameW = name ? (ctx.font = `800 ${fs * 0.72}px "Inter", sans-serif`, ctx.measureText(name).width) : 0; ctx.font = `600 ${fs}px "Inter", system-ui, sans-serif`;
    const lines = wrap(ctx, '“' + text + '”', W * 0.7 - nameW).slice(0, 3); const lw = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const yb = H * (portrait ? 0.7 : 0.66) - (lines.length - 1) * fs * 1.3; const x0 = W / 2 - (lw + nameW) / 2;
    ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = fs * 0.4; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    if (name) { ctx.font = `800 ${fs * 0.72}px "Inter", sans-serif`; ctx.fillStyle = o.color || '#ffd86b'; ctx.fillText(name, x0, yb + fs * 0.18); ctx.font = `600 ${fs}px "Inter", system-ui, sans-serif`; }
    ctx.fillStyle = o.tone === 'whisper' ? 'rgba(225,230,245,.82)' : '#fff';
    if (o.tone === 'whisper') ctx.font = `italic 500 ${fs}px "Inter", system-ui, sans-serif`;
    lines.forEach((l, i) => ctx.fillText(l, x0 + nameW, yb + i * fs * 1.3));
    ctx.restore(); return;
  }
  const comic = kind === 'comic' || kind === 'comic-shout';
  const fs = Math.round(H * (portrait ? 0.03 : comic ? 0.036 : 0.033));
  const fonts = { comic: `400 ${fs * 1.1}px "Bangers", Impact, sans-serif`, 'comic-shout': `400 ${fs * 1.25}px "Bangers", Impact, sans-serif`, storybook: `italic 600 ${fs}px "Fraunces", Georgia, serif`, noir: `400 ${fs * 0.95}px "Special Elite", "Courier New", monospace`,
    whisper: `italic 500 ${fs * 0.92}px ${S.font}`, shout: `800 ${fs * 1.08}px ${S.font}`, thought: `italic 600 ${fs}px ${S.font}`, horror: `400 ${fs}px "Special Elite", "Courier New", monospace`, neon: `600 ${fs}px "Outfit", "Inter", sans-serif`, glass: `600 ${fs}px "Inter", system-ui, sans-serif`, premium: `600 ${fs * 0.95}px "Inter", system-ui, sans-serif`, cinematic: `500 ${fs * 0.95}px "Inter", system-ui, sans-serif`, minimal: `500 ${fs * 0.9}px "Inter", system-ui, sans-serif`, pill: `600 ${fs * 0.92}px "Inter", system-ui, sans-serif` };
  Object.assign(fonts, { burst: `400 ${fs * 1.25}px "Bangers", Impact, sans-serif`, box: `400 ${fs * 1.05}px "Bangers", Impact, sans-serif`, scroll: `italic 600 ${fs}px "Fraunces", Georgia, serif`, chat: `500 ${fs * 0.92}px "Inter", system-ui, sans-serif`,
    tag: `700 ${fs * 0.95}px "Bricolage Grotesque", "Inter", sans-serif`, banner: `700 ${fs}px "Fraunces", Georgia, serif`, sticker: `700 ${fs}px "Fredoka", "Bricolage Grotesque", sans-serif`, pixel: `400 ${fs * 0.8}px "Press Start 2P", "Space Mono", monospace`,
    manga: `700 ${fs}px "Bricolage Grotesque", "Inter", sans-serif`, radio: `500 ${fs * 0.9}px "Space Mono", "Courier New", monospace`, cloud: `600 ${fs}px ${S.font}` });
  ctx.font = fonts[kind] || `700 ${fs}px ${S.font}`;
  const txt = comic || kind === 'shout' || kind === 'burst' || kind === 'box' ? text.toUpperCase() : text;
  // long lines become short pages (max 3 lines) that advance with the voice, so text always fits its bubble
  const wrapW = W * (portrait ? 0.6 : 0.3);
  const all = wrap(ctx, txt, wrapW); const PER = 3; const pages = []; for (let i = 0; i < all.length; i += PER) pages.push(all.slice(i, i + PER));
  let lines = pages[0] || [''], lp = p;
  if (pages.length > 1) { const tot = all.join(' ').length; let acc = 0; for (let i = 0; i < pages.length; i++) { const len = pages[i].join(' ').length + 1; if (p * 1.03 < (acc + len) / tot || i === pages.length - 1) { lines = pages[i]; lp = clamp((p * 1.03 - acc / tot) / Math.max(0.05, len / tot), 0, 1); break; } acc += len; } }
  const ptxt = lines.join(' ');
  const shownN = Math.max(1, Math.ceil(ptxt.length * Math.min(1, lp * (pages.length > 1 ? 2.6 : 2.2))));
  let used = 0; const shownLines = lines.map((l) => { const k = clamp(shownN - used, 0, l.length); used += l.length + 1; return l.slice(0, k); });
  const tw = Math.max(...lines.map((l) => ctx.measureText(l).width)), th = lines.length * fs * 1.25;
  // oval shapes must contain the text's corners, not just its middle
  const OVAL = ['round', 'storybook', 'whisper', 'comic', 'comic-shout', 'shout', 'thought', 'cloud', 'horror', 'burst'].includes(kind);
  let bw = tw + fs * 1.5, bh = th + fs * 0.95;
  if (OVAL) { bw = tw * 1.42 + fs * 1.2; bh = th * 1.5 + fs * 1.0; }
  if (kind === 'premium' || kind === 'cinematic' || kind === 'minimal') { bw = tw + fs * 1.8; bh = th + fs * 1.15; }
  const bx = clamp(x - bw / 2, 16, W - bw - 16), by = clamp(y - bh - 28, 16 + H * (S.letterbox || 0), H - bh - 60);
  const pop = ['noir', 'whisper', 'glass', 'horror'].includes(kind) ? ease.out(Math.min(1, p * 5)) : ease.back(Math.min(1, p * 8));
  const fadeOut = clamp((1 - p) * 10, 0, 1);
  ctx.globalAlpha = fadeOut;
  ctx.translate(x, by + bh); ctx.scale(pop, pop); ctx.translate(-x, -(by + bh));
  let fill = '#ffffff', line = '#1d1b26', ink = '#1d1b26', lw = 3.5, dash = null;
  switch (kind) {
    case 'noir': fill = '#0c0c0f'; line = '#e8e8e8'; ink = '#f4f4f4'; lw = 2; break;
    case 'neon': fill = 'rgba(16,8,40,.85)'; line = o.color || '#ff3cac'; ink = '#e9fbff'; lw = 3; break;
    case 'storybook': fill = '#fbf3e1'; line = '#6b4a32'; ink = '#4a3222'; lw = 2.5; break;
    case 'soft': fill = 'rgba(255,255,255,.95)'; line = 'rgba(40,30,60,.5)'; lw = 2; break;
    case 'glass': fill = 'rgba(20,22,34,.55)'; line = 'rgba(255,255,255,.35)'; ink = '#fff'; lw = 1.5; break;
    case 'pill': fill = o.color || '#3d6cff'; line = null; ink = '#fff'; break;
    case 'whisper': fill = 'rgba(255,255,255,.88)'; line = 'rgba(40,40,60,.7)'; ink = '#3b3b4d'; lw = 2; dash = [6, 6]; break;
    case 'horror': fill = '#e9e2d4'; line = '#3a0000'; ink = '#2a0606'; lw = 2.5; break;
    case 'thought': fill = 'rgba(255,255,255,.95)'; line = 'rgba(40,30,60,.7)'; ink = '#2a2638'; lw = 2.5; break;
    case 'comic': case 'comic-shout': lw = 4.5; break;
    case 'shout': lw = 4; break;
    case 'burst': fill = '#ffe14a'; line = '#1a1a1a'; ink = '#1a1a1a'; lw = 4.5; break;
    case 'box': fill = '#fffdf3'; line = '#111'; ink = '#111'; lw = 4; break;
    case 'scroll': fill = '#f3e2bd'; line = '#7a5530'; ink = '#3e2a15'; lw = 2.5; break;
    case 'chat': fill = o.color ? o.color : '#2f7bff'; line = null; ink = '#fff'; break;
    case 'tag': fill = '#14161f'; line = o.color || '#ffd86b'; ink = '#fff'; lw = 2; break;
    case 'banner': fill = o.color || '#c8323a'; line = null; ink = '#fff8ea'; break;
    case 'sticker': fill = '#ffffff'; line = '#ffffff'; ink = '#1b1b2a'; lw = 7; break;
    case 'pixel': fill = '#101020'; line = '#ffffff'; ink = '#ffffff'; lw = 3; break;
    case 'manga': fill = '#ffffff'; line = '#000'; ink = '#000'; lw = 2.5; break;
    case 'radio': fill = 'rgba(8,24,20,.88)'; line = '#5dffb0'; ink = '#cfffe8'; lw = 1.5; break;
    case 'cloud': fill = '#ffffff'; line = 'rgba(60,70,110,.55)'; ink = '#262a3d'; lw = 2.5; break;
    case 'premium': fill = '#fffdf9'; line = null; ink = '#17161d'; break;
    case 'cinematic': fill = 'rgba(14,15,24,.74)'; line = 'rgba(255,255,255,.16)'; ink = '#f6f4ef'; lw = 0.8; break;
    case 'minimal': fill = 'rgba(255,255,255,.9)'; line = null; ink = '#1d1c24'; break;
  }
  if (kind === 'sticker') { ctx.translate(x, by + bh / 2); ctx.rotate(-0.04); ctx.translate(-x, -(by + bh / 2)); }
  const cx = bx + bw / 2, cy = by + bh / 2;
  const tx = OVAL ? clamp(x, cx - bw * 0.22, cx + bw * 0.22) : clamp(x, bx + 26, bx + bw - 26), tipY = Math.min(y + 4, by + bh + 28);
  const tailTop = OVAL ? cy + (bh / 2) * Math.sqrt(Math.max(0, 1 - Math.pow((tx - cx) / (bw / 2), 2))) - fs * 0.35 : by + bh - 4;
  const body = () => {
    ctx.beginPath();
    if (kind === 'shout' || kind === 'comic-shout') { for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, r = i % 2 ? 1 : 1.2; ctx.lineTo(cx + Math.cos(a) * (bw / 2 + 12) * r, cy + Math.sin(a) * (bh / 2 + 12) * r); } ctx.closePath(); }
    else if (kind === 'thought') { const n = 11; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const px = cx + Math.cos(a) * (bw / 2 + 4), py = cy + Math.sin(a) * (bh / 2 + 4); ctx.moveTo(px + fs * 0.75, py); ctx.arc(px, py, fs * 0.75, 0, 7); } ctx.moveTo(cx + bw / 2, cy); ctx.ellipse(cx, cy, bw / 2 + 2, bh / 2 + 2, 0, 0, 7); }
    else if (kind === 'horror') { let i = 0; const pts = 34; for (let k = 0; k <= pts; k++) { const a = (k / pts) * Math.PI * 2; const j = 1 + (Math.sin(k * 7.3) * 0.04 + Math.sin(k * 2.1) * 0.03); ctx.lineTo(cx + Math.cos(a) * (bw / 2 + 8) * j, cy + Math.sin(a) * (bh / 2 + 6) * j); i++; } ctx.closePath(); }
    else if (comic || kind === 'round' || kind === 'storybook' || kind === 'whisper') ctx.ellipse(cx, cy, bw / 2, bh / 2, 0, 0, 7);
    else if (kind === 'premium' || kind === 'cinematic' || kind === 'minimal') { const r = Math.min(fs * 0.9, bh / 2); rr(ctx, bx, by, bw, bh, r); const tl = clamp(x, bx + r + 10, bx + bw - r - 10); const dir = x < cx ? -1 : 1; ctx.moveTo(tl - 11, by + bh - 1); ctx.quadraticCurveTo(tl + dir * 2, by + bh + 8, x, Math.min(tipY, by + bh + 22)); ctx.quadraticCurveTo(tl + dir * 4, by + bh + 4, tl + 11, by + bh - 1); return; }
    else if (kind === 'noir') ctx.rect(bx, by, bw, bh);
    else if (kind === 'burst') { const n = 18; for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + 0.1, r = i % 2 ? 0.92 : 1.32 + ((i * 37) % 7) * 0.03; ctx.lineTo(cx + Math.cos(a) * (bw / 2 + 14) * r, cy + Math.sin(a) * (bh / 2 + 14) * r); } ctx.closePath(); ctx.moveTo(tx - 10, by + bh + 6); ctx.lineTo(x, tipY + 8); ctx.lineTo(tx + 16, by + bh + 2); return; }
    else if (kind === 'cloud') { const n = Math.max(7, Math.round(bw / (fs * 1.1))); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const px = cx + Math.cos(a) * bw / 2, py = cy + Math.sin(a) * bh / 2; ctx.moveTo(px + fs * 0.9, py); ctx.arc(px, py, fs * 0.9, 0, 7); } ctx.moveTo(cx + bw / 2, cy); ctx.ellipse(cx, cy, bw / 2, bh / 2, 0, 0, 7); }
    else if (kind === 'box' || kind === 'manga') { ctx.rect(bx, by, bw, bh); ctx.moveTo(tx - 12, by + bh); ctx.lineTo(x + (kind === 'manga' ? 6 : 0), tipY + (kind === 'manga' ? 10 : 0)); ctx.lineTo(tx + (kind === 'manga' ? 2 : 14), by + bh); return; }
    else if (kind === 'scroll') { const r = fs * 0.5; ctx.rect(bx, by, bw, bh); ctx.moveTo(bx + r, by); ctx.ellipse(bx, by + bh / 2, r, bh / 2 + 4, 0, 0, 7); ctx.moveTo(bx + bw + r, by + bh / 2); ctx.ellipse(bx + bw, by + bh / 2, r, bh / 2 + 4, 0, 0, 7); return; }
    else if (kind === 'banner') { const k = fs * 0.9; ctx.moveTo(bx - k, by); ctx.lineTo(bx + bw + k, by); ctx.lineTo(bx + bw + k * 0.4, by + bh / 2); ctx.lineTo(bx + bw + k, by + bh); ctx.lineTo(bx - k, by + bh); ctx.lineTo(bx - k * 0.4, by + bh / 2); ctx.closePath(); ctx.moveTo(x - 8, by + bh); ctx.lineTo(x, by + bh + 14); ctx.lineTo(x + 8, by + bh); return; }
    else if (kind === 'pixel') { const s = 6; ctx.moveTo(bx + s, by); ctx.lineTo(bx + bw - s, by); ctx.lineTo(bx + bw - s, by + s); ctx.lineTo(bx + bw, by + s); ctx.lineTo(bx + bw, by + bh - s); ctx.lineTo(bx + bw - s, by + bh - s); ctx.lineTo(bx + bw - s, by + bh); ctx.lineTo(tx + s * 2, by + bh); ctx.lineTo(tx, tipY); ctx.lineTo(tx, by + bh); ctx.lineTo(bx + s, by + bh); ctx.lineTo(bx + s, by + bh - s); ctx.lineTo(bx, by + bh - s); ctx.lineTo(bx, by + s); ctx.lineTo(bx + s, by + s); ctx.closePath(); return; }
    else if (kind === 'tag') { rr(ctx, bx, by, bw, bh, 6); ctx.moveTo(x - 7, by + bh); ctx.lineTo(x, tipY); ctx.lineTo(x + 7, by + bh); return; }
    else if (kind === 'chat') { rr(ctx, bx, by, bw, bh, fs * 0.9); const left = x < bx + bw / 2; const ex = left ? bx + fs * 0.7 : bx + bw - fs * 0.7; ctx.moveTo(ex - 10, by + bh - 6); ctx.quadraticCurveTo(ex + (left ? -14 : 14), by + bh + 14, ex + (left ? -20 : 20), by + bh + 10); ctx.quadraticCurveTo(ex + (left ? -4 : 4), by + bh + 6, ex + 10, by + bh - 6); return; }
    else rr(ctx, bx, by, bw, bh, kind === 'pill' ? bh / 2 : kind === 'glass' ? fs * 0.6 : fs * 0.8);
    if (kind !== 'thought' && kind !== 'subtitle') { ctx.moveTo(tx + 13, tailTop); ctx.lineTo(x, Math.max(tipY, by + bh + 10)); ctx.lineTo(tx - 13, tailTop); ctx.closePath(); }
  };
  if (kind === 'neon' || kind === 'radio') { ctx.shadowColor = line; ctx.shadowBlur = 16; }
  if (kind === 'sticker' || kind === 'box' || kind === 'banner' || kind === 'chat' || kind === 'scroll') { ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5; }
  if (kind === 'premium' || kind === 'cinematic') { ctx.shadowColor = 'rgba(0,0,0,.32)'; ctx.shadowBlur = fs * 1.1; ctx.shadowOffsetY = fs * 0.22; }
  if (kind === 'pill' || kind === 'glass' || kind === 'soft') { ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 4; }
  if (line) { ctx.lineJoin = 'round'; ctx.strokeStyle = line; ctx.lineWidth = lw * 2; if (dash) ctx.setLineDash(dash); body(); ctx.stroke(); ctx.setLineDash([]); }
  if (line) { ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }
  ctx.fillStyle = fill; body(); ctx.fill(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  if (kind === 'cinematic') { ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1; body(); ctx.stroke(); }
  if (kind === 'thought') { ctx.fillStyle = fill; ctx.strokeStyle = line; ctx.lineWidth = 2; for (const [k, r] of [[0.35, 0.45], [0.7, 0.28]]) { ctx.beginPath(); ctx.arc(lerp(cx, x, k + 0.15), lerp(by + bh + 10, y, k), fs * r, 0, 7); ctx.fill(); ctx.stroke(); } }
  if (kind === 'horror') { ctx.fillStyle = 'rgba(120,0,0,.55)'; for (let i = 0; i < 3; i++) { const dx = bx + bw * (0.2 + i * 0.3); ctx.fillRect(dx, by + bh - 2, 2.5, 6 + ((i * 7) % 11) * p); } }
  if (kind === 'box') { ctx.strokeStyle = '#111'; ctx.lineWidth = 4; ctx.strokeRect(bx, by, bw, bh); }
  if (kind === 'radio') { ctx.strokeStyle = line; ctx.lineWidth = 1.5; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(bx + bw - fs * 0.6, by + fs * 0.55, fs * (0.15 + i * 0.16), -0.8, 0.8); ctx.stroke(); } }
  if (kind === 'tag' && o.name) { ctx.fillStyle = line; ctx.beginPath(); rr(ctx, bx, by - fs * 0.95, ctx.measureText(o.name.toUpperCase()).width * 0.6 + fs * 1.2, fs * 0.95, 5); ctx.fill(); ctx.font = `800 ${fs * 0.55}px "Inter", sans-serif`; ctx.fillStyle = '#111'; ctx.textAlign = 'left'; ctx.fillText(o.name.replace(/^The /, '').toUpperCase(), bx + fs * 0.6, by - fs * 0.66); ctx.font = fonts[kind]; }
  if (o.name && (kind === 'premium' || kind === 'cinematic')) { const nm = o.name.replace(/^The /, '').toUpperCase(); ctx.font = `700 ${fs * 0.5}px "Inter", sans-serif`; ctx.letterSpacing = Math.round(fs * 0.06) + 'px'; const nw = ctx.measureText(nm).width + fs * 0.9; const ny = by - fs * 0.42; ctx.fillStyle = o.color || (kind === 'premium' ? '#17161d' : '#e8b86a'); ctx.beginPath(); rr(ctx, bx + fs * 0.55, ny, nw, fs * 0.78, fs * 0.39); ctx.fill(); ctx.fillStyle = kind === 'premium' && !o.color ? '#fff' : '#111'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(nm, bx + fs * 1.0, ny + fs * 0.41); ctx.letterSpacing = '0px'; ctx.font = fonts[kind]; }
  if (o.name && (kind === 'pill' || kind === 'glass' || kind === 'neon' || kind === 'chat' || kind === 'radio')) { ctx.font = `800 ${fs * 0.55}px "Inter", sans-serif`; ctx.fillStyle = o.color || '#ffd86b'; ctx.textAlign = 'left'; ctx.fillText(o.name.replace(/^The /, '').toUpperCase(), bx + fs * 0.6, by - fs * 0.62); ctx.font = fonts[kind]; }
  ctx.fillStyle = ink; ctx.textBaseline = 'top'; ctx.textAlign = 'center';
  const ty0 = by + bh / 2 - th / 2 + fs * 0.06; const lx = bx + bw / 2;
  shownLines.forEach((l, i) => { const full = ctx.measureText(lines[i]).width; ctx.textAlign = 'left'; ctx.fillText(l, lx - full / 2, ty0 + i * fs * 1.25); });
  ctx.restore();
}
const lerp = (a, b, k) => a + (b - a) * k;
