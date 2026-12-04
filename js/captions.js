// Caption (narration) styles and speech-bubble styles. Each is a self-contained renderer so the
// user can mix any caption style with any bubble style, independent of the art style.
import { clamp, ease } from './util.js';

export const CAPTION_STYLES = [
  { id: 'auto', name: 'Auto (match the look)' },
  { id: 'cinema', name: 'Cinema subtitle', desc: 'Clean white, soft shadow, lower third' },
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
  { id: 'off', name: 'No captions' },
];
export const BUBBLE_STYLES = [
  { id: 'auto', name: 'Auto (match the look & tone)' },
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
  { id: 'off', name: 'Hide dialogue' },
];
const CAP_FROM_PROFILE = { bar: 'bar', book: 'book', comic: 'comic', noir: 'typewriter', neon: 'neon', flat: 'minimal', marker: 'handwritten', cinema: 'cinema' };
const BUB_FROM_PROFILE = { round: 'round', soft: 'soft', storybook: 'storybook', comic: 'comic', noir: 'noir', neon: 'neon', flat: 'pill', marker: 'round', subtitle: 'subtitle' };
export function resolveCaptionStyle(project, S) { const c = project.captionStyle; return c && c !== 'auto' ? c : CAP_FROM_PROFILE[S.capStyle] || 'bar'; }
export function resolveBubbleStyle(project, S, clip) {
  const b = project.bubbleStyle; const base = b && b !== 'auto' ? b : BUB_FROM_PROFILE[S.bubble] || 'round';
  if (base === 'off' || base === 'subtitle') return base;
  if (clip) {
    if (clip.thought) return 'thought';
    if (!b || b === 'auto') { if (clip.tone === 'whisper') return 'whisper'; if (clip.motion === 'shout' || clip.tone === 'shout') return base === 'comic' ? 'comic-shout' : 'shout'; }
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
  const p = clamp(t / Math.max(0.5, dur - 0.4), 0, 1); // reading progress
  ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const maxW = W * (portrait ? 0.86 : 0.74);
  const bottom = H - (lb ? H * lb : 0) - H * (portrait ? 0.14 : 0.06);
  const fontFor = { cinema: `500 ${base}px "Inter", system-ui, sans-serif`, bar: `600 ${base}px ${S.capFont}`, karaoke: `800 ${base * 1.1}px "Bricolage Grotesque", "Inter", sans-serif`, bold: `400 ${base * 1.5}px "Anton", "Bebas Neue", Impact, sans-serif`,
    typewriter: `400 ${base}px "Special Elite", "Courier New", monospace`, elegant: `italic 600 ${base * 1.2}px "Cormorant Garamond", "Fraunces", Georgia, serif`, book: `italic 500 ${base * 1.05}px "Fraunces", Georgia, serif`,
    horror: `400 ${base * 1.15}px "Special Elite", "Courier New", monospace`, terminal: `400 ${base * 0.92}px "Space Mono", "Courier New", monospace`, comic: `400 ${base * 1.05}px "Bangers", Impact, sans-serif`,
    neon: `600 ${base}px "Outfit", "Inter", sans-serif`, handwritten: `600 ${base * 1.35}px "Caveat", "Patrick Hand", cursive`, minimal: `500 ${base * 0.8}px "Inter", system-ui, sans-serif` };
  ctx.font = fontFor[style] || fontFor.bar;
  let txt = style === 'comic' || style === 'bold' ? text.toUpperCase() : text;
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
  let lines = wrap(ctx, txt, maxW).slice(0, 4);
  const widths = lines.map((l) => ctx.measureText(l).width); const mw = Math.max(...widths);
  const bh = lines.length * fs * lh + fs * 0.8;
  const y0 = bottom - bh;
  const totalChars = lines.join(' ').length;
  if (style === 'comic') {
    const bw = mw + fs * 1.6; ctx.fillStyle = '#ffe98a'; ctx.strokeStyle = '#111'; ctx.lineWidth = 4; ctx.fillRect(24, 24 + (lb ? H * lb : 0), bw, bh); ctx.strokeRect(24, 24 + (lb ? H * lb : 0), bw, bh);
    ctx.fillStyle = '#111'; ctx.textAlign = 'left'; lines.forEach((l, i) => ctx.fillText(l, 24 + fs * 0.8, 24 + (lb ? H * lb : 0) + fs * 0.4 + i * fs * lh)); ctx.restore(); return;
  }
  // backgrounds
  if (style === 'bar') { ctx.fillStyle = 'rgba(8,8,14,.62)'; ctx.beginPath(); rr(ctx, W / 2 - mw / 2 - fs, y0, mw + fs * 2, bh, fs * 0.5); ctx.fill(); }
  if (style === 'book') { ctx.fillStyle = 'rgba(251,243,225,.94)'; ctx.beginPath(); rr(ctx, W / 2 - mw / 2 - fs * 1.2, y0, mw + fs * 2.4, bh, 6); ctx.fill(); ctx.strokeStyle = 'rgba(107,74,50,.6)'; ctx.lineWidth = 2; ctx.stroke(); }
  if (style === 'neon') { ctx.fillStyle = 'rgba(10,6,30,.72)'; ctx.beginPath(); rr(ctx, W / 2 - mw / 2 - fs, y0, mw + fs * 2, bh, fs * 0.5); ctx.fill(); ctx.strokeStyle = '#3cf2ff'; ctx.shadowColor = '#3cf2ff'; ctx.shadowBlur = 12; ctx.lineWidth = 2; ctx.stroke(); ctx.shadowBlur = 0; }
  if (style === 'terminal') { ctx.fillStyle = 'rgba(0,10,4,.78)'; ctx.fillRect(W / 2 - mw / 2 - fs, y0, mw + fs * 2, bh); ctx.strokeStyle = 'rgba(80,255,140,.5)'; ctx.lineWidth = 1.5; ctx.strokeRect(W / 2 - mw / 2 - fs, y0, mw + fs * 2, bh); }
  if (style === 'handwritten') { ctx.save(); ctx.translate(W / 2, y0 + bh / 2); ctx.rotate(-0.012); ctx.fillStyle = 'rgba(255,253,240,.95)'; ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3; ctx.fillRect(-mw / 2 - fs, -bh / 2, mw + fs * 2, bh); ctx.restore(); }
  if (style === 'cinema' || style === 'karaoke' || style === 'minimal') { ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = fs * 0.35; ctx.shadowOffsetY = 1; }
  if (style === 'elegant') { ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = fs * 0.4; const rw = Math.min(mw * 0.4, W * 0.18) * ease.out(clamp(t / 0.9, 0, 1)); ctx.fillStyle = 'rgba(255,240,215,.75)'; ctx.fillRect(W / 2 - rw / 2, y0 - fs * 0.25, rw, 1.5); }
  if (style === 'horror') { ctx.shadowColor = 'rgba(160,0,0,.9)'; ctx.shadowBlur = fs * 0.5; }
  const ink = { cinema: '#f5f3ee', bar: '#ffffff', karaoke: 'rgba(255,255,255,.45)', typewriter: '#efe9dc', elegant: '#fff4e2', book: '#4a3222', horror: '#d8c8c0', terminal: '#5dff95', neon: '#e9fbff', handwritten: '#1d1f2e', minimal: 'rgba(255,255,255,.88)' }[style] || '#fff';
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
    whisper: `italic 500 ${fs * 0.92}px ${S.font}`, shout: `800 ${fs * 1.08}px ${S.font}`, thought: `italic 600 ${fs}px ${S.font}`, horror: `400 ${fs}px "Special Elite", "Courier New", monospace`, neon: `600 ${fs}px "Outfit", "Inter", sans-serif`, glass: `600 ${fs}px "Inter", system-ui, sans-serif`, pill: `600 ${fs * 0.92}px "Inter", system-ui, sans-serif` };
  ctx.font = fonts[kind] || `700 ${fs}px ${S.font}`;
  const txt = comic || kind === 'shout' ? text.toUpperCase() : text;
  const shown = txt.slice(0, Math.max(1, Math.ceil(txt.length * Math.min(1, p * 2.2))));
  const lines = wrap(ctx, txt, W * (portrait ? 0.62 : 0.34)).slice(0, 4);
  const shownLines = wrap(ctx, shown, W * (portrait ? 0.62 : 0.34)).slice(0, 4);
  const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + fs * 1.5;
  const bh = lines.length * fs * 1.25 + fs * 0.95;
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
  }
  const tx = clamp(x, bx + 26, bx + bw - 26), tipY = Math.min(y + 4, by + bh + 28);
  const cx = bx + bw / 2, cy = by + bh / 2;
  const body = () => {
    ctx.beginPath();
    if (kind === 'shout' || kind === 'comic-shout') { for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, r = i % 2 ? 1 : 1.2; ctx.lineTo(cx + Math.cos(a) * (bw / 2 + 12) * r, cy + Math.sin(a) * (bh / 2 + 12) * r); } ctx.closePath(); }
    else if (kind === 'thought') { const n = 11; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const px = cx + Math.cos(a) * (bw / 2 + 4), py = cy + Math.sin(a) * (bh / 2 + 4); ctx.moveTo(px + fs * 0.75, py); ctx.arc(px, py, fs * 0.75, 0, 7); } ctx.moveTo(cx + bw / 2, cy); ctx.ellipse(cx, cy, bw / 2 + 2, bh / 2 + 2, 0, 0, 7); }
    else if (kind === 'horror') { let i = 0; const pts = 34; for (let k = 0; k <= pts; k++) { const a = (k / pts) * Math.PI * 2; const j = 1 + (Math.sin(k * 7.3) * 0.04 + Math.sin(k * 2.1) * 0.03); ctx.lineTo(cx + Math.cos(a) * (bw / 2 + 8) * j, cy + Math.sin(a) * (bh / 2 + 6) * j); i++; } ctx.closePath(); }
    else if (comic || kind === 'round' || kind === 'storybook' || kind === 'whisper') ctx.ellipse(cx, cy, bw / 2 + fs * 0.35, bh / 2 + fs * 0.2, 0, 0, 7);
    else if (kind === 'noir') ctx.rect(bx, by, bw, bh);
    else rr(ctx, bx, by, bw, bh, kind === 'pill' ? bh / 2 : kind === 'glass' ? fs * 0.6 : fs * 0.8);
    if (kind !== 'thought' && kind !== 'subtitle') { ctx.moveTo(tx - 13, by + bh - 4); ctx.lineTo(x, tipY); ctx.lineTo(tx + 13, by + bh - 4); }
  };
  if (kind === 'neon') { ctx.shadowColor = line; ctx.shadowBlur = 16; }
  if (kind === 'pill' || kind === 'glass' || kind === 'soft') { ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 4; }
  if (line) { ctx.lineJoin = 'round'; ctx.strokeStyle = line; ctx.lineWidth = lw * 2; if (dash) ctx.setLineDash(dash); body(); ctx.stroke(); ctx.setLineDash([]); }
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = fill; body(); ctx.fill();
  if (kind === 'thought') { ctx.fillStyle = fill; ctx.strokeStyle = line; ctx.lineWidth = 2; for (const [k, r] of [[0.35, 0.45], [0.7, 0.28]]) { ctx.beginPath(); ctx.arc(lerp(cx, x, k + 0.15), lerp(by + bh + 10, y, k), fs * r, 0, 7); ctx.fill(); ctx.stroke(); } }
  if (kind === 'horror') { ctx.fillStyle = 'rgba(120,0,0,.55)'; for (let i = 0; i < 3; i++) { const dx = bx + bw * (0.2 + i * 0.3); ctx.fillRect(dx, by + bh - 2, 2.5, 6 + ((i * 7) % 11) * p); } }
  if (o.name && (kind === 'pill' || kind === 'glass' || kind === 'neon')) { ctx.font = `800 ${fs * 0.55}px "Inter", sans-serif`; ctx.fillStyle = o.color || '#ffd86b'; ctx.textAlign = 'left'; ctx.fillText(o.name.replace(/^The /, '').toUpperCase(), bx + fs * 0.6, by - fs * 0.62); ctx.font = fonts[kind]; }
  ctx.fillStyle = ink; ctx.textBaseline = 'top'; ctx.textAlign = 'center';
  shownLines.forEach((l, i) => ctx.fillText(l, bx + bw / 2, by + fs * 0.5 + i * fs * 1.25));
  ctx.restore();
}
const lerp = (a, b, k) => a + (b - a) * k;
