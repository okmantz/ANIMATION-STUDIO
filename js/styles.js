// Visual style profiles. Every renderer (characters, sets, effects, camera, transitions, captions)
// reads from here so each style has its own consistent "vibe" — not just a colour filter.
import { mix, shade } from './util.js';

const P = (o) => ({
  lw: 3, ol: '#1b1824', shade: 'cel', shadeAmt: 0.22, shadeTint: '#3b2f6b', hiAmt: 0.16, hiTint: '#fff6e0',
  eye: 'cartoon', hairShine: 'blob', rim: 0, rimCol: '#ffffff', glow: 0, boil: 0,
  fps: 0, squash: 0, overshoot: 0, anticip: 0, speedLines: false, impactFrames: false, onomatopoeia: false, smears: false, dust: false,
  head: 1, legs: 1, paint: null, bgFilter: '', bgBlur: 0, dof: 0.6,
  transition: 'crossfade', transDur: 0.6, cutStyle: 'smooth', camEase: 0.6, camPunch: 1,
  bubble: 'round', font: '"Bricolage Grotesque", "Inter", system-ui, sans-serif', capFont: '"Inter", system-ui, sans-serif', capStyle: 'bar',
  grain: 0, letterbox: 0, vignette: 0.22, bloom: 0, chroma: 0, scan: 0, paper: 0, halftone: 0,
  ...o,
});

export const STYLE_PROFILES = {
  cinematic: P({
    name: 'Cinematic', desc: 'Film lighting, widescreen bars, grain and slow camera', vibe: 'Prestige drama/horror: moody light, shallow focus, quiet captions.',
    lw: 1.6, ol: '#0d0b12', shade: 'cel', shadeAmt: 0.42, shadeTint: '#141a2e', hiAmt: 0.12, hiTint: '#ffe8c8', eye: 'almond', hairShine: 'ring', rim: 0.6, rimCol: '#cfe0ff',
    head: 0.92, legs: 1.12, grain: 0.22, letterbox: 0.085, bloom: 0.18, bgFilter: 'saturate(0.82) contrast(1.1)', dof: 1.2, vignette: 0.5,
    transition: 'fade', transDur: 1.0, camEase: 1.1, camPunch: 0.7, bubble: 'subtitle', capStyle: 'cinema',
    font: '"Cormorant Garamond", "Fraunces", Georgia, serif', capFont: '"Inter", system-ui, sans-serif',
  }),
  cartoon: P({
    name: 'Cartoon', desc: 'Bold lines, bouncy squash & stretch, bright colour', vibe: 'Saturday-morning energy: everything overshoots and bounces.',
    lw: 3.4, ol: '#1b1824', shade: 'cel', shadeAmt: 0.2, eye: 'cartoon', hairShine: 'blob',
    squash: 1, overshoot: 1, anticip: 1, smears: true, dust: true, head: 1.12, legs: 0.94,
    transition: 'iris', transDur: 0.55, camEase: 0.45, camPunch: 1.1, bubble: 'round', bgFilter: 'saturate(1.12)', vignette: 0.18, font: '"Fredoka", "Bricolage Grotesque", system-ui, sans-serif', capFont: '"Fredoka", "Inter", system-ui, sans-serif',
  }),
  anime: P({
    name: 'Anime', desc: 'Crisp cel shading, on-twos timing, speed lines & impact frames', vibe: 'Cinematic and dramatic: holds, snaps, glowing skies.',
    lw: 2.1, ol: '#2a1c2e', shade: 'cel', shadeAmt: 0.26, shadeTint: '#5b3a8a', hiAmt: 0.2, eye: 'anime', hairShine: 'ring', rim: 0.55, rimCol: '#fff3d6',
    fps: 12, speedLines: true, impactFrames: true, head: 0.94, legs: 1.1, bloom: 0.28, bgFilter: 'saturate(1.25) contrast(1.06)', dof: 1,
    transition: 'flash', transDur: 0.35, cutStyle: 'snappy', camEase: 0.22, camPunch: 1.35, bubble: 'soft', vignette: 0.24, letterbox: 0, font: '"M PLUS Rounded 1c", "Bricolage Grotesque", system-ui, sans-serif', capFont: '"M PLUS Rounded 1c", "Inter", system-ui, sans-serif',
  }),
  soft3d: P({
    name: 'Soft 3D', desc: 'Rounded volumes, soft light, depth of field', vibe: 'Feature-film polish: soft shadows, rim light, shallow focus.',
    lw: 0, shade: 'soft', shadeAmt: 0.3, shadeTint: '#40305e', hiAmt: 0.3, eye: 'glossy', hairShine: 'grad', rim: 0.6, rimCol: '#fff1d0',
    squash: 0.45, overshoot: 0.5, anticip: 0.6, head: 1.16, legs: 0.92, bloom: 0.2, dof: 1.4, bgFilter: 'saturate(1.08)',
    transition: 'dissolve', transDur: 0.7, camEase: 0.75, bubble: 'soft', vignette: 0.26, font: '"Nunito", "Bricolage Grotesque", system-ui, sans-serif', capFont: '"Nunito", "Inter", system-ui, sans-serif',
  }),
  storybook: P({
    name: 'Storybook', desc: 'Warm paper, gentle pencil lines, page turns', vibe: 'A bedtime picture-book come to life.',
    lw: 2.2, ol: '#5a3d2b', shade: 'soft', shadeAmt: 0.18, shadeTint: '#8a5a3a', hiAmt: 0.1, eye: 'bead', hairShine: 'strands', paint: 'watercolor',
    squash: 0.25, head: 1.08, bgFilter: 'sepia(0.22) saturate(0.92)', paper: 1, vignette: 0.32,
    transition: 'pageturn', transDur: 1.0, camEase: 0.9, bubble: 'storybook', font: '"Fraunces", Georgia, "Times New Roman", serif', capFont: '"Fraunces", Georgia, "Times New Roman", serif', capStyle: 'book',
  }),
  comic: P({
    name: 'Comic Book', desc: 'Heavy ink, halftone, POW! sound effects', vibe: 'Inked panels, punchy cuts and loud lettering.',
    lw: 4.4, ol: '#08080c', shade: 'ink', shadeAmt: 0.42, shadeTint: '#101030', eye: 'comic', hairShine: 'ink',
    fps: 12, impactFrames: true, onomatopoeia: true, speedLines: true, legs: 1.06, halftone: 1, bgFilter: 'saturate(1.35) contrast(1.15)',
    transition: 'panel', transDur: 0.45, cutStyle: 'snappy', camEase: 0.25, camPunch: 1.25, bubble: 'comic', capStyle: 'comic',
    font: '"Bangers", "Bricolage Grotesque", Impact, system-ui, sans-serif', vignette: 0.12,
  }),
  minimal: P({
    name: 'Minimal', desc: 'Flat geometric shapes, clean motion', vibe: 'Modern motion-graphics: flat, calm and precise.',
    lw: 0, shade: 'flat', shadeAmt: 0.1, eye: 'dot', hairShine: 'none', head: 1.04,
    overshoot: 0.35, bgFilter: 'saturate(0.8) brightness(1.05)', bgBlur: 2, transition: 'shape', transDur: 0.6, camEase: 0.7, bubble: 'flat', capStyle: 'flat', vignette: 0, font: '"Outfit", "Inter", system-ui, sans-serif', capFont: '"Outfit", "Inter", system-ui, sans-serif',
  }),
  noir: P({
    name: 'Noir', desc: 'Black & white, hard shadows, film grain', vibe: 'Rain-soaked detective film: smoke, shadow and grain.',
    lw: 2.8, ol: '#050505', shade: 'ink', shadeAmt: 0.6, shadeTint: '#000000', hiAmt: 0.25, eye: 'almond', hairShine: 'ink', rim: 0.7, rimCol: '#ffffff',
    legs: 1.06, head: 0.96, grain: 0.35, letterbox: 0.1, bgFilter: 'grayscale(1) contrast(1.3) brightness(0.85)', vignette: 0.6,
    transition: 'blinds', transDur: 0.9, camEase: 0.9, bubble: 'noir', capStyle: 'noir', capFont: '"Special Elite", "Courier New", Courier, monospace', font: '"Special Elite", "Courier New", serif',
  }),
  neon: P({
    name: 'Neon Night', desc: 'Glowing outlines, synthwave colour, glitches', vibe: 'Cyberpunk: glow, scanlines and chromatic shimmer.',
    lw: 2.6, ol: '#ff3cac', shade: 'cel', shadeAmt: 0.35, shadeTint: '#1b0d4a', hiAmt: 0.25, hiTint: '#7af7ff', eye: 'glow', hairShine: 'ring', rim: 0.9, rimCol: '#3cf2ff', glow: 1,
    fps: 0, speedLines: true, bloom: 0.45, chroma: 1, scan: 0.25, bgFilter: 'saturate(1.4) hue-rotate(-12deg) brightness(0.85)', dof: 1,
    transition: 'glitch', transDur: 0.45, cutStyle: 'snappy', camEase: 0.35, bubble: 'neon', capStyle: 'neon', vignette: 0.4, font: '"Orbitron", "Bricolage Grotesque", system-ui, sans-serif', capFont: '"Outfit", "Inter", system-ui, sans-serif',
  }),
  whiteboard: P({
    name: 'Whiteboard', desc: 'Hand-drawn marker lines that wiggle', vibe: 'Explainer video: drawn live with a marker.',
    lw: 3, ol: '#16161c', shade: 'hatch', shadeAmt: 0.0, eye: 'line', hairShine: 'none', boil: 1, fps: 10, paint: 'marker',
    bgFilter: 'grayscale(0.85) brightness(1.35) contrast(0.7)', transition: 'handwipe', transDur: 0.8, camEase: 0.6, bubble: 'marker', capStyle: 'marker',
    font: '"Patrick Hand", "Comic Sans MS", "Chalkboard SE", system-ui, sans-serif', capFont: '"Patrick Hand", "Comic Sans MS", system-ui, sans-serif', vignette: 0,
  }),
};

export const STYLES = Object.entries(STYLE_PROFILES).map(([id, p]) => ({ id, name: p.name, desc: p.desc, vibe: p.vibe }));
export function profile(style) { return STYLE_PROFILES[style] || STYLE_PROFILES.cartoon; }

// Colour treatment for fills in a style (whiteboard = mostly paper, minimal = pastel, storybook = soft wash)
export function paintColor(S, c) {
  if (!c || c[0] !== '#') return c;
  if (S.paint === 'marker') return mix(c, '#ffffff', 0.78);
  if (S.paint === 'watercolor') return mix(c, '#f3e6cf', 0.14);
  if (S.shade === 'flat') return mix(c, '#f1f1f6', 0.06);
  return c;
}
export function shadowColor(S, c) {
  if (S.shade === 'ink') return mix(c, S.shadeTint, S.shadeAmt);
  return mix(shade(c, -S.shadeAmt * 0.55), S.shadeTint, S.shadeAmt * 0.55);
}
export function lightColor(S, c) { return mix(c, S.hiTint, S.hiAmt); }

// Transition catalogue (shared by engine + UI). snappy transitions suit action, smooth suit calm moments.
export const TRANSITIONS = [
  { id: 'cut', name: 'Hard cut', feel: 'snappy', dur: 0 },
  { id: 'smash', name: 'Smash cut (flash + shake)', feel: 'snappy', dur: 0.3 },
  { id: 'flash', name: 'White flash', feel: 'snappy', dur: 0.35 },
  { id: 'whip', name: 'Whip pan', feel: 'snappy', dur: 0.4 },
  { id: 'zoom', name: 'Zoom punch', feel: 'snappy', dur: 0.45 },
  { id: 'glitch', name: 'Glitch', feel: 'snappy', dur: 0.45 },
  { id: 'panel', name: 'Comic panel slide', feel: 'snappy', dur: 0.45 },
  { id: 'slide', name: 'Push slide', feel: 'snappy', dur: 0.5 },
  { id: 'fade', name: 'Fade through black', feel: 'smooth', dur: 0.8 },
  { id: 'fadewhite', name: 'Fade through white', feel: 'smooth', dur: 0.8 },
  { id: 'crossfade', name: 'Crossfade', feel: 'smooth', dur: 0.7 },
  { id: 'dissolve', name: 'Film dissolve', feel: 'smooth', dur: 0.8 },
  { id: 'wipe', name: 'Soft wipe', feel: 'smooth', dur: 0.6 },
  { id: 'iris', name: 'Iris circle', feel: 'smooth', dur: 0.6 },
  { id: 'shape', name: 'Shape reveal', feel: 'smooth', dur: 0.6 },
  { id: 'clock', name: 'Clock wipe', feel: 'smooth', dur: 0.7 },
  { id: 'blinds', name: 'Venetian blinds', feel: 'smooth', dur: 0.8 },
  { id: 'pageturn', name: 'Page turn', feel: 'smooth', dur: 1.0 },
  { id: 'handwipe', name: 'Marker erase', feel: 'smooth', dur: 0.8 },
  { id: 'ripple', name: 'Dream ripple', feel: 'smooth', dur: 1.1 },
  { id: 'blur', name: 'Focus pull', feel: 'smooth', dur: 0.8 },
  { id: 'spin', name: 'Spin', feel: 'snappy', dur: 0.5 },
];
export const TRANSITION_BY_ID = Object.fromEntries(TRANSITIONS.map((t) => [t.id, t]));

// Whole-scene looks (colour grade + film treatment)
export const FILTERS = [
  { id: 'none', name: 'None' }, { id: 'cinematic', name: 'Cinematic teal & orange' }, { id: 'golden', name: 'Golden hour' }, { id: 'flashback', name: 'Flashback sepia' },
  { id: 'dream', name: 'Dreamy glow' }, { id: 'vintage', name: 'Vintage film' }, { id: 'noir', name: 'Black & white' }, { id: 'night-vision', name: 'Night vision' },
  { id: 'warm', name: 'Warm' }, { id: 'cool', name: 'Cool' }, { id: 'horror', name: 'Horror' }, { id: 'vhs', name: 'VHS tape' }, { id: 'letterbox', name: 'Widescreen bars' },
];

// Editorial cue (set by the story parser) -> transition for a given art style
const CUE_MAP = {
  open: [{}, 'fade', 0.9],
  chapter: [{ storybook: 'pageturn', comic: 'panel', whiteboard: 'handwipe', anime: 'fadewhite' }, 'fade', 1.3],
  'flashback-in': [{ neon: 'glitch', whiteboard: 'handwipe' }, 'ripple', 1.4],
  'flashback-out': [{ neon: 'glitch' }, 'fadewhite', 1],
  dream: [{}, 'blur', 1.4],
  sudden: [{ anime: 'flash', comic: 'smash', neon: 'glitch', noir: 'cut', storybook: 'crossfade', minimal: 'cut' }, 'smash', 0.3],
  timeskip: [{ storybook: 'pageturn', comic: 'panel', noir: 'fade', whiteboard: 'handwipe', anime: 'fadewhite', minimal: 'fade' }, 'fade', 1.5],
  meanwhile: [{ comic: 'panel', anime: 'whip', neon: 'glitch', whiteboard: 'handwipe', storybook: 'dissolve', noir: 'blinds', minimal: 'slide' }, 'wipe', 0.7],
  later: [{ storybook: 'dissolve', noir: 'dissolve', comic: 'panel', whiteboard: 'handwipe' }, 'crossfade', 0.9],
  action: [{ anime: 'whip', comic: 'smash', neon: 'glitch', noir: 'cut', storybook: 'crossfade', soft3d: 'zoom', minimal: 'slide', whiteboard: 'handwipe' }, 'whip', 0.4],
  tense: [{ neon: 'glitch', noir: 'blinds', comic: 'panel' }, 'fade', 1.1],
  calm: [{ storybook: 'dissolve', whiteboard: 'handwipe', comic: 'panel' }, 'dissolve', 1.3],
  continuous: [{ comic: 'panel', whiteboard: 'cut', noir: 'cut', storybook: 'crossfade' }, 'cut', 0],
};
export function cueTransition(cue, style) {
  const m = CUE_MAP[cue]; if (!m) return null;
  const id = m[0][style] || m[1];
  const d = TRANSITION_BY_ID[id]?.dur ?? 0.6;
  return { id, dur: id === 'cut' ? 0 : id === 'smash' || id === 'flash' ? d : m[2] };
}
