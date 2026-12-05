// Storyframe audio: a procedural film-score engine, ambience beds, cinematic sound effects
// and a voice-casting layer on top of the browser's speech synthesis. No audio files needed.
import { VOICE_BY_ID } from './director.js';

// ---------------------------------------------------------------- score themes
export const THEMES = [
  { id: 'none', name: 'No music', group: 'Off' },
  { id: 'auto', name: 'Auto — scored to the story', group: 'Smart' },
  { id: 'dread', name: 'Dread — low drones', group: 'Dark' },
  { id: 'suspense', name: 'Suspense — pulse & strings', group: 'Dark' },
  { id: 'terror', name: 'Terror — heartbeat & dissonance', group: 'Dark' },
  { id: 'musicbox', name: 'Haunted music box', group: 'Dark' },
  { id: 'noir', name: 'Noir — smoky piano', group: 'Dark' },
  { id: 'tragic', name: 'Tragic — swelling strings', group: 'Emotional' },
  { id: 'melancholy', name: 'Melancholy piano', group: 'Emotional' },
  { id: 'tender', name: 'Tender — soft keys', group: 'Emotional' },
  { id: 'romance', name: 'Romance — warm strings', group: 'Emotional' },
  { id: 'wonder', name: 'Wonder — shimmering', group: 'Cinematic' },
  { id: 'adventure', name: 'Adventure', group: 'Cinematic' },
  { id: 'epic', name: 'Epic — drums & brass', group: 'Cinematic' },
  { id: 'triumph', name: 'Triumph', group: 'Cinematic' },
  { id: 'action', name: 'Action — driving', group: 'Cinematic' },
  { id: 'chase', name: 'Chase — comedic', group: 'Light' },
  { id: 'playful', name: 'Playful pizzicato', group: 'Light' },
  { id: 'whimsy', name: 'Whimsy — celesta', group: 'Light' },
  { id: 'lullaby', name: 'Lullaby', group: 'Light' },
  { id: 'calm', name: 'Calm', group: 'Light' },
  { id: 'happy', name: 'Happy pop', group: 'Light' },
  { id: 'funky', name: 'Funky', group: 'Light' },
  { id: 'cosmic', name: 'Cosmic — ambient synth', group: 'Electronic' },
  { id: 'synthwave', name: 'Synthwave', group: 'Electronic' },
  { id: 'mystery', name: 'Mystery', group: 'Dark' },
  { id: 'sad', name: 'Sad', group: 'Emotional' },
  { id: 'heroic', name: 'Heroic — full orchestra', group: 'Cinematic' },
  { id: 'trailer', name: 'Trailer — braams & hits', group: 'Cinematic' },
  { id: 'finale', name: 'Grand finale', group: 'Cinematic' },
  { id: 'inspire', name: 'Inspirational — rising piano', group: 'Cinematic' },
  { id: 'heartfelt', name: 'Heartfelt — strings & piano', group: 'Emotional' },
  { id: 'fairytale', name: 'Fairytale — harp & celesta', group: 'Worlds' },
  { id: 'medieval', name: 'Medieval tavern', group: 'Worlds' },
  { id: 'christmas', name: 'Christmas — sleigh bells', group: 'Worlds' },
  { id: 'spooky', name: 'Spooky — Halloween fun', group: 'Worlds' },
  { id: 'seafaring', name: 'Seafaring shanty', group: 'Worlds' },
  { id: 'swashbuckle', name: 'Swashbuckler — pirate battle', group: 'Worlds' },
  { id: 'western', name: 'Wild West — twang & whistle', group: 'Worlds' },
  { id: 'standoff', name: 'Western standoff', group: 'Worlds' },
  { id: 'eastern', name: 'Eastern — koto & flute', group: 'Worlds' },
  { id: 'taiko', name: 'Taiko battle', group: 'Worlds' },
  { id: 'tropical', name: 'Tropical — steel drums', group: 'Worlds' },
  { id: 'jazz', name: 'Jazz café', group: 'Modern' },
  { id: 'lofi', name: 'Lo-fi chill', group: 'Modern' },
  { id: 'hype', name: 'Hype — electronic', group: 'Modern' },
  { id: 'bouncy', name: 'Bouncy — kids show', group: 'Light' },
  { id: 'sneaky', name: 'Sneaky — tiptoe', group: 'Light' },
  { id: 'cinepiano', name: 'Cinematic piano — modern & emotional', group: 'Emotional' },
  { id: 'hope', name: 'Hope — rising orchestra', group: 'Cinematic' },
  { id: 'sunrise', name: 'Sunrise — open & bright', group: 'Cinematic' },
  { id: 'battle', name: 'Battle — full orchestra & choir', group: 'Cinematic' },
  { id: 'dreamy', name: 'Dreamy — ambient pads', group: 'Electronic' },
  { id: 'magicforest', name: 'Enchanted forest', group: 'Worlds' },
  { id: 'arabian', name: 'Desert nights', group: 'Worlds' },
  { id: 'celtic', name: 'Celtic — fiddle & harp', group: 'Worlds' },
  { id: 'spy', name: 'Spy — cool & stealthy', group: 'Modern' },
  { id: 'heist', name: 'Heist — slick groove', group: 'Modern' },
  { id: 'cyber', name: 'Cyberpunk — dark synth', group: 'Electronic' },
  { id: 'storytime', name: 'Storytime — gentle & warm', group: 'Light' },
  { id: 'victory', name: 'Victory fanfare', group: 'Cinematic' },
  { id: 'nocturne', name: 'Nocturne — night piano', group: 'Emotional' },
];
export const MOODS = THEMES.filter((t) => t.id !== 'auto'); // legacy export used by older UI

// Scale degrees in semitones
const SC = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11], phryg: [0, 1, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], whole: [0, 2, 4, 6, 8, 10, 12], pent: [0, 2, 4, 7, 9, 12, 14] };
// Chord progressions as scale-degree roots (0-based); each chord is built in thirds from the scale
const T = {
  dread: { bpm: 54, root: 38, scale: 'phryg', prog: [0, 0, 1, 0], drone: 1, pad: 'dark', cluster: 1, swell: 1, bell: 0.2, sparse: 1 },
  suspense: { bpm: 84, root: 40, scale: 'harm', prog: [0, 5, 0, 4], drone: 0.8, pad: 'dark', pulse: 'ostinato', strings: 'trem', tick: 1, sparse: 1 },
  terror: { bpm: 112, root: 37, scale: 'phryg', prog: [0, 1, 0, 1], drone: 1, pad: 'dark', cluster: 1, heart: 1, strings: 'stab', pulse: 'low', swell: 1 },
  musicbox: { bpm: 70, root: 64, scale: 'minor', prog: [0, 5, 3, 4], box: 1, pad: 'air', detune: 1, drone: 0.4 },
  mystery: { bpm: 68, root: 52, scale: 'dorian', prog: [0, 3, 0, 6], pad: 'dark', arp: 'sine', sparse: 1, bell: 0.5, drone: 0.5 },
  noir: { bpm: 72, root: 50, scale: 'dorian', prog: [0, 3, 6, 4], piano: 'jazz', bass: 'walk', brush: 1, pad: 'warm' },
  tragic: { bpm: 60, root: 45, scale: 'minor', prog: [0, 5, 2, 6], strings: 'swell', piano: 'chords', pad: 'warm', drone: 0.4 },
  melancholy: { bpm: 66, root: 57, scale: 'minor', prog: [0, 5, 3, 4], piano: 'arp', pad: 'air', melody: 'piano' },
  sad: { bpm: 64, root: 57, scale: 'minor', prog: [0, 5, 3, 6], piano: 'arp', pad: 'air' },
  tender: { bpm: 72, root: 60, scale: 'major', prog: [0, 4, 5, 3], piano: 'arp', pad: 'warm', melody: 'flute' },
  romance: { bpm: 76, root: 55, scale: 'major', prog: [0, 5, 3, 4], strings: 'swell', piano: 'arp', pad: 'warm', melody: 'strings' },
  wonder: { bpm: 84, root: 60, scale: 'lydian', prog: [0, 1, 5, 4], arp: 'bell', pad: 'air', strings: 'swell', melody: 'flute' },
  adventure: { bpm: 104, root: 57, scale: 'major', prog: [0, 5, 3, 4], arp: 'triangle', drums: 'light', pad: 'warm', melody: 'brass', bass: 'root' },
  epic: { bpm: 90, root: 50, scale: 'minor', prog: [0, 5, 2, 6], drums: 'taiko', strings: 'ostinato', pad: 'warm', melody: 'brass', bass: 'root', swell: 1 },
  triumph: { bpm: 96, root: 55, scale: 'major', prog: [0, 3, 4, 0], drums: 'big', melody: 'brass', strings: 'swell', pad: 'warm', bass: 'root' },
  action: { bpm: 132, root: 45, scale: 'minor', prog: [0, 5, 6, 4], drums: 'drive', strings: 'ostinato', bass: 'eighths', pulse: 'low', melody: 'brass' },
  chase: { bpm: 150, root: 53, scale: 'major', prog: [0, 3, 4, 0], drums: 'pop', pizz: 1, bass: 'eighths' },
  playful: { bpm: 112, root: 60, scale: 'major', prog: [0, 3, 4, 0], pizz: 1, bass: 'root', melody: 'clarinet' },
  whimsy: { bpm: 100, root: 64, scale: 'lydian', prog: [0, 1, 4, 0], arp: 'bell', pizz: 1, pad: 'air' },
  lullaby: { bpm: 66, root: 65, scale: 'major', prog: [0, 3, 4, 0], box: 1, pad: 'air' },
  calm: { bpm: 72, root: 55, scale: 'major', prog: [0, 3, 5, 4], arp: 'sine', pad: 'air', piano: 'arp' },
  happy: { bpm: 122, root: 60, scale: 'major', prog: [0, 4, 5, 3], arp: 'square', drums: 'pop', bass: 'root', melody: 'clarinet' },
  funky: { bpm: 110, root: 45, scale: 'dorian', prog: [0, 3, 0, 4], drums: 'pop', bass: 'funk', arp: 'square' },
  cosmic: { bpm: 76, root: 48, scale: 'lydian', prog: [0, 1, 4, 5], pad: 'air', arp: 'sine', drone: 0.6, bell: 0.4 },
  heroic: { bpm: 100, root: 50, scale: 'major', prog: [0, 4, 5, 3], drums: 'march', strings: 'ostinato', pad: 'choir', melody: 'horn', bass: 'root', timp: 1, swell: 1, wide: 1 },
  trailer: { bpm: 80, root: 38, scale: 'minor', prog: [0, 5, 3, 6], braam: 1, drums: 'taiko', strings: 'ostinato', pad: 'choir', pulse: 'low', swell: 1, timp: 1 },
  finale: { bpm: 92, root: 53, scale: 'major', prog: [0, 3, 4, 5, 3, 4, 0, 0], drums: 'big', strings: 'swell', pad: 'choir', melody: 'horn', harp: 1, bass: 'root', timp: 1, glock: 1, wide: 1 },
  inspire: { bpm: 88, root: 55, scale: 'major', prog: [0, 4, 5, 3], piano: 'arp', strings: 'swell', pad: 'warm', drums: 'light', bass: 'root', melody: 'strings', glock: 1 },
  heartfelt: { bpm: 70, root: 57, scale: 'major', prog: [5, 3, 0, 4], piano: 'arp', strings: 'swell', pad: 'air', melody: 'cello' },
  fairytale: { bpm: 92, root: 62, scale: 'lydian', prog: [0, 3, 1, 4], harp: 1, arp: 'bell', pad: 'air', strings: 'swell', melody: 'flute', glock: 1 },
  medieval: { bpm: 112, root: 50, scale: 'dorian', prog: [0, 6, 0, 4], lute: 1, drums: 'frame', melody: 'recorder', bass: 'drone', drone: 0.3 },
  christmas: { bpm: 116, root: 60, scale: 'major', prog: [0, 3, 4, 0, 5, 1, 4, 0], sleigh: 1, glock: 1, pizz: 1, bass: 'walk', melody: 'flute', pad: 'warm', drums: 'light' },
  spooky: { bpm: 104, root: 50, scale: 'harm', prog: [0, 3, 0, 4], pizz: 1, bass: 'tuba', melody: 'theremin', box: 0, drums: 'light', bell: 0.4 },
  seafaring: { bpm: 108, root: 50, scale: 'dorian', prog: [0, 6, 0, 4], accordion: 1, bass: 'oompah', melody: 'fiddle', drums: 'frame', sixeight: 1 },
  swashbuckle: { bpm: 138, root: 50, scale: 'minor', prog: [0, 5, 6, 4], strings: 'ostinato', drums: 'drive', melody: 'horn', bass: 'eighths', timp: 1, pad: 'choir', sixeight: 1 },
  western: { bpm: 96, root: 52, scale: 'minor', prog: [0, 3, 6, 4], twang: 1, bass: 'gallop', drums: 'gallop', melody: 'whistle', pad: 'warm' },
  standoff: { bpm: 60, root: 52, scale: 'phryg', prog: [0, 0, 1, 0], twang: 1, melody: 'whistle', drone: 0.5, bell: 0.3, sparse: 1, tick: 1 },
  eastern: { bpm: 78, root: 57, scale: 'pent', prog: [0, 3, 1, 0], koto: 1, melody: 'shaku', pad: 'air', drone: 0.3, bell: 0.3 },
  taiko: { bpm: 124, root: 45, scale: 'pent', prog: [0, 0, 3, 1], drums: 'taikoBig', koto: 1, melody: 'shaku', strings: 'ostinato', timp: 1 },
  tropical: { bpm: 108, root: 60, scale: 'major', prog: [0, 3, 4, 3], steel: 1, uke: 1, bass: 'reggae', drums: 'shaker', melody: 'marimba' },
  jazz: { bpm: 118, root: 55, scale: 'dorian', prog: [1, 4, 0, 5], piano: 'jazz', bass: 'walk', drums: 'swing', melody: 'sax' },
  lofi: { bpm: 78, root: 53, scale: 'dorian', prog: [0, 3, 6, 2], piano: 'lofi', bass: 'root', drums: 'lofi', pad: 'warm', vinyl: 1 },
  hype: { bpm: 126, root: 45, scale: 'minor', prog: [0, 5, 2, 6], drums: 'edm', bass: 'pump', pad: 'supersaw', arp: 'saw', melody: 'synth', swell: 1 },
  bouncy: { bpm: 128, root: 60, scale: 'major', prog: [0, 3, 4, 0], uke: 1, glock: 1, drums: 'pop', bass: 'root', melody: 'whistle' },
  sneaky: { bpm: 100, root: 48, scale: 'minor', prog: [0, 0, 5, 4], pizz: 1, bass: 'sneak', melody: 'clarinet', sparse: 1 },
  cinepiano: { bpm: 74, root: 57, scale: 'minor', prog: [5, 3, 0, 4], piano: 'arp', strings: 'swell', pad: 'air', melody: 'piano', motif: 'slow', bass: 'root' },
  hope: { bpm: 86, root: 55, scale: 'major', prog: [0, 4, 5, 3, 0, 4, 3, 4], strings: 'ostinato', pad: 'choir', melody: 'horn', bass: 'root', timp: 1, swell: 1, piano: 'arp', wide: 1, motif: 'anthem' },
  sunrise: { bpm: 92, root: 57, scale: 'lydian', prog: [0, 1, 5, 4], piano: 'arp', arp: 'bell', strings: 'swell', pad: 'warm', melody: 'flute', bass: 'root', drums: 'light', motif: 'lyric' },
  battle: { bpm: 140, root: 45, scale: 'harm', prog: [0, 5, 6, 4], drums: 'taikoBig', strings: 'ostinato', pad: 'choir', melody: 'horn', bass: 'eighths', braam: 1, timp: 1, swell: 1, wide: 1, motif: 'anthem' },
  dreamy: { bpm: 70, root: 52, scale: 'lydian', prog: [0, 3, 1, 4], pad: 'air', arp: 'bell', piano: 'lofi', bell: 0.5, drone: 0.3, melody: 'flute', motif: 'slow' },
  magicforest: { bpm: 88, root: 62, scale: 'dorian', prog: [0, 6, 3, 0], harp: 1, pad: 'air', strings: 'swell', melody: 'recorder', glock: 1, bell: 0.4, motif: 'lyric' },
  arabian: { bpm: 96, root: 50, scale: 'harm', prog: [0, 1, 0, 6], koto: 1, drums: 'frame', melody: 'shaku', drone: 0.5, bass: 'drone', motif: 'ornate' },
  celtic: { bpm: 118, root: 50, scale: 'dorian', prog: [0, 6, 3, 4], harp: 1, melody: 'fiddle', drums: 'frame', bass: 'drone', drone: 0.25, sixeight: 1, motif: 'jig' },
  spy: { bpm: 108, root: 52, scale: 'harm', prog: [0, 0, 5, 4], twang: 1, bass: 'sneak', drums: 'swing', melody: 'sax', brush: 1, motif: 'cool' },
  heist: { bpm: 114, root: 50, scale: 'dorian', prog: [0, 3, 0, 4], bass: 'funk', drums: 'lofi', piano: 'jazz', melody: 'synth', pulse: 'ostinato', motif: 'cool' },
  cyber: { bpm: 118, root: 45, scale: 'phryg', prog: [0, 1, 5, 0], drums: 'synth', bass: 'pump', arp: 'saw', pad: 'supersaw', melody: 'synth', pulse: 'low', motif: 'cool' },
  storytime: { bpm: 84, root: 60, scale: 'major', prog: [0, 3, 4, 0, 5, 3, 1, 4], harp: 1, pizz: 1, pad: 'warm', melody: 'clarinet', bass: 'root', glock: 1, motif: 'lyric' },
  victory: { bpm: 104, root: 55, scale: 'major', prog: [0, 3, 4, 0], drums: 'big', melody: 'horn', strings: 'ostinato', pad: 'choir', bass: 'root', timp: 1, glock: 1, wide: 1, motif: 'anthem' },
  nocturne: { bpm: 62, root: 56, scale: 'minor', prog: [0, 3, 5, 4], piano: 'arp', pad: 'air', melody: 'piano', motif: 'slow', strings: 'swell' },
  synthwave: { bpm: 104, root: 45, scale: 'minor', prog: [0, 5, 2, 6], drums: 'synth', bass: 'eighths', arp: 'saw', pad: 'warm', melody: 'synth' },
};
const LEGACY = { adventure: 'adventure', happy: 'happy', calm: 'calm', epic: 'epic', mystery: 'mystery', sad: 'sad', funky: 'funky' };
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------------------------------------------------------------- ambience beds
// layers: noise beds (type/freq/q/vol, optional slow lfo), hums, and random one-shot events
const AMB = {
  roomtone: { noise: [['lowpass', 220, 0.5, 0.05]], hum: [[60, 0.012]], events: [['drip', 9]] },
  oldhouse: { noise: [['lowpass', 260, 0.6, 0.05]], hum: [[50, 0.008]], events: [['creakSoft', 11], ['tickSoft', 1, 1]] },
  subway: { noise: [['lowpass', 140, 0.7, 0.12, 0.05], ['bandpass', 900, 0.6, 0.012]], hum: [[60, 0.02], [120, 0.008]], events: [['rumble', 16], ['drip', 13], ['buzzSoft', 19]] },
  traincar: { noise: [['lowpass', 180, 0.8, 0.16, 0.2]], events: [['clack', 0.9, 1]] },
  void: { noise: [['lowpass', 90, 0.9, 0.08, 0.03]], hum: [[41, 0.03], [61.5, 0.01]], events: [['whisperSoft', 14]] },
  citynight: { noise: [['lowpass', 380, 0.5, 0.06, 0.05]], events: [['car', 9], ['siren', 40]] },
  city: { noise: [['lowpass', 600, 0.5, 0.07, 0.08]], events: [['car', 5], ['birdSoft', 12]] },
  hospital: { noise: [['lowpass', 300, 0.5, 0.04]], hum: [[120, 0.01]], events: [['beep', 1.1, 1]] },
  forest: { noise: [['bandpass', 1800, 0.4, 0.025, 0.15]], events: [['bird', 3]] },
  nightwoods: { noise: [['lowpass', 500, 0.5, 0.03, 0.1]], events: [['cricket', 1.4], ['owl', 18]] },
  meadow: { noise: [['bandpass', 1400, 0.4, 0.03, 0.2]], events: [['bird', 4]] },
  crickets: { noise: [['lowpass', 400, 0.5, 0.02]], events: [['cricket', 0.9]] },
  waves: { noise: [['lowpass', 700, 0.4, 0.12, 0.09]] },
  underwater: { noise: [['lowpass', 220, 2, 0.1, 0.1]], events: [['bubble', 2]] },
  cave: { noise: [['lowpass', 160, 0.7, 0.06]], events: [['drip', 3.5]] },
  space: { noise: [['lowpass', 120, 0.8, 0.05]], hum: [[55, 0.02], [82.5, 0.012]] },
  spacestation: { noise: [['lowpass', 240, 0.6, 0.06]], hum: [[100, 0.012]], events: [['beep', 6]] },
  wind: { noise: [['bandpass', 500, 0.8, 0.12, 0.15]] },
  fireplace: { noise: [['lowpass', 900, 0.4, 0.05]], events: [['crackle', 0.7]] },
  lava: { noise: [['lowpass', 140, 0.6, 0.14, 0.1]], events: [['bubble', 3]] },
  swamp: { noise: [['lowpass', 400, 0.5, 0.04]], events: [['frog', 3], ['cricket', 2]] },
  castle: { noise: [['lowpass', 220, 0.6, 0.05]], events: [['drip', 8], ['tickSoft', 12]] },
  cathedral: { noise: [['lowpass', 200, 0.6, 0.04]], hum: [[65.4, 0.008]] },
  office: { noise: [['lowpass', 700, 0.5, 0.03]], hum: [[120, 0.006]], events: [['typing', 5]] },
  jungle: { noise: [['bandpass', 2400, 0.4, 0.03, 0.2]], events: [['bird', 1.8], ['cricket', 2.5]] },
  waterfall: { noise: [['lowpass', 2400, 0.3, 0.14]] },
  lake: { noise: [['lowpass', 500, 0.4, 0.05, 0.1]], events: [['bird', 7]] },
  garden: { noise: [['bandpass', 1600, 0.4, 0.02, 0.2]], events: [['bird', 3.5]] },
  rain: { noise: [['highpass', 1200, 0.3, 0.09], ['lowpass', 500, 0.4, 0.06]], events: [['thunderSoft', 25]] },
};
export const AMBIENCES = [{ id: 'auto', name: 'Auto' }, { id: 'none', name: 'None' }, ...Object.keys(AMB).map((id) => ({ id, name: id.replace(/^./, (c) => c.toUpperCase()).replace('nightwoods', 'Night woods').replace('citynight', 'City at night').replace('roomtone', 'Room tone').replace('oldhouse', 'Old house').replace('traincar', 'Train car').replace('spacestation', 'Space station') }))];

export const SFX_LIST = ['hit', 'thud', 'boing', 'roar', 'sword', 'whoosh', 'magic', 'boom', 'thunder', 'clap', 'cheer', 'pop', 'fire', 'click', 'shatter', 'creak', 'slam', 'tick', 'heartbeat', 'whisper', 'scream', 'snap', 'trainhorn', 'trainrush', 'buzz', 'knock', 'step', 'gunshot', 'giggle', 'alarm', 'gasp', 'drip', 'echo', 'count', 'riser', 'stinger', 'hit-dark'];

export class AudioEngine {
  constructor() { this.ctx = null; this.mood = 'none'; this.sched = null; this.musicVol = 0.55; this.sfxVol = 0.85; this.ambVol = 0.7; this.intensity = 0.5; this.amb = null; this.ambId = 'none'; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = 0.01; comp.release.value = 0.25;
    this.master.connect(comp); comp.connect(ctx.destination); this.comp = comp;
    this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.55; this.music.connect(this.master);
    this.fx = ctx.createGain(); this.fx.gain.value = this.sfxVol; this.fx.connect(this.master);
    this.ambBus = ctx.createGain(); this.ambBus.gain.value = this.ambVol; this.ambBus.connect(this.master);
    const len = ctx.sampleRate * 2; this.noise = ctx.createBuffer(1, len, ctx.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // a real convolution reverb (synthesised impulse) for that film-score space
    this.verb = ctx.createConvolver(); this.verb.buffer = this.impulse(3.2, 2.4);
    this.verbIn = ctx.createGain(); this.verbIn.gain.value = 0.55; this.verbIn.connect(this.verb);
    const vOut = ctx.createGain(); vOut.gain.value = 0.9; this.verb.connect(vOut); vOut.connect(this.music);
    this.fxVerb = ctx.createGain(); this.fxVerb.gain.value = 0.35; this.fxVerb.connect(this.verb);
    // ducking bus — music dips under dialogue/narration
    this.duck = ctx.createGain(); this.duck.gain.value = 1; this.duck.connect(this.music); this.duck.connect(this.verbIn);
    return ctx;
  }
  impulse(sec, decay) {
    const ctx = this.ctx; const n = Math.floor(ctx.sampleRate * sec); const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  streamDestination() { const ctx = this.ensure(); if (!ctx) return null; if (!this.dest) { this.dest = ctx.createMediaStreamDestination(); this.comp.connect(this.dest); } return this.dest; }
  setVolumes(m, s, a) { this.musicVol = m; this.sfxVol = s; if (a != null) this.ambVol = a; if (this.music) { this.music.gain.value = m * 0.55; this.fx.gain.value = s; this.ambBus.gain.value = this.ambVol; } }
  setDuck(on) { if (!this.duck) return; const t = this.ctx.currentTime; this.duck.gain.cancelScheduledValues(t); this.duck.gain.setTargetAtTime(on ? 0.45 : 1, t, on ? 0.08 : 0.5); }
  setIntensity(x) {
    this.intensity = Math.max(0, Math.min(1, x ?? 0.5));
    if (this.layers && this.ctx) { const t = this.ctx.currentTime; for (const [k, g] of Object.entries(this.layers)) g.gain.setTargetAtTime(layerLevel(k, this.intensity), t, 1.2); }
  }

  // ---------------------------------------------------------------- music
  playMood(mood, intensity) {
    mood = LEGACY[mood] || mood;
    if (intensity != null) this.setIntensity(intensity);
    if (mood === this.mood && this.sched) return;
    this.stopMusic(1.6);
    this.mood = mood; this.motif = null;
    if (!mood || mood === 'none' || !T[mood]) return;
    const ctx = this.ensure(); if (!ctx) return;
    const cfg = T[mood]; const step = 60 / cfg.bpm / 4;
    const bus = ctx.createGain(); bus.gain.setValueAtTime(0, ctx.currentTime); bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.2); bus.connect(this.duck);
    this.bus = bus;
    // intensity-controlled layers
    this.layers = {};
    for (const k of ['base', 'mid', 'top', 'perc']) { const g = ctx.createGain(); g.gain.value = layerLevel(k, this.intensity); g.connect(bus); this.layers[k] = g; }
    const L = this.layers;
    const drones = [];
    if (cfg.drone) drones.push(this.startDrone(cfg, L.base));
    this.drones = drones;
    let next = ctx.currentTime + 0.08, n = 0;
    const sc = SC[cfg.scale]; const seed = Math.floor(Math.random() * 1000);
    const tick = () => { while (next < ctx.currentTime + 0.3) { this.step(cfg, sc, n, next, step, L, seed); next += step; n++; } };
    tick(); this.sched = setInterval(tick, 70);
  }
  stopMusic(fade = 0.6) {
    if (this.sched) clearInterval(this.sched); this.sched = null;
    if (this.bus && this.ctx) { const b = this.bus; const t = this.ctx.currentTime; b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + fade); setTimeout(() => b.disconnect(), fade * 1000 + 300); }
    for (const d of this.drones || []) d.stop(this.ctx.currentTime + fade + 0.1);
    this.drones = []; this.bus = null; this.mood = 'none'; this.layers = null;
  }
  startDrone(cfg, dest) {
    const ctx = this.ctx; const t = ctx.currentTime; const out = ctx.createGain(); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.09 * cfg.drone, t + 3);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320; f.Q.value = 3; f.connect(out); out.connect(dest);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 140; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    const oscs = [0, 0.13, 7.02, -12].map((dt, i) => { const o = ctx.createOscillator(); o.type = i === 3 ? 'sine' : 'sawtooth'; o.frequency.value = mtof(cfg.root - 12 + (i === 2 ? 7 : 0)) * (i === 1 ? 1.004 : 1) * (i === 3 ? 0.5 : 1); const g = ctx.createGain(); g.gain.value = i === 3 ? 0.9 : 0.35; o.connect(g); g.connect(f); o.start(); return o; });
    return { stop: (at) => { out.gain.setTargetAtTime(0, ctx.currentTime, 0.4); [...oscs, lfo].forEach((o) => { try { o.stop(at + 1.5); } catch (e) {} }); } };
  }
  chord(cfg, sc, deg, size = 3) { const out = []; for (let i = 0; i < size; i++) { const d = deg + i * 2; out.push(sc[d % 7] + 12 * Math.floor(d / 7)); } return out; }
  step(cfg, sc, n, t, step, L, seed) {
    const bar = Math.floor(n / 16), s = n % 16; const deg = cfg.prog[bar % cfg.prog.length]; const ch = this.chord(cfg, sc, deg, 4); const R = cfg.root; const I = this.intensity;
    const rnd = (k) => { const x = Math.sin((n + k) * 12.9898 + seed * 78.233) * 43758.5453; return x - Math.floor(x); };
    const tail = this.verbIn;
    const tH = t; t = t + (rnd(40) - 0.5) * 0.01; // human feel (drums below use the grid)
    // pads
    if (cfg.pad && s === 0 && (!cfg.sparse || bar % 2 === 0)) {
      const len = step * (cfg.sparse ? 32 : 16);
      const type = cfg.pad === 'dark' ? 'sawtooth' : cfg.pad === 'air' ? 'sine' : 'triangle'; const cut = cfg.pad === 'dark' ? 520 : cfg.pad === 'air' ? 2400 : 1400;
      for (const iv of ch.slice(0, 3)) { this.tone(mtof(R + iv), t, len, type, cfg.pad === 'dark' ? 0.035 : 0.028, L.base, len * 0.4, len * 0.5, cut, 6); }
    }
    if (cfg.pad === 'choir' && s === 0) for (const [k, iv] of ch.slice(0, 3).entries()) this.choir(mtof(R + 12 + iv), t, step * 16, this.side(L.base, k - 1), 0.022);
    if (cfg.pad === 'supersaw' && s === 0) for (const iv of ch.slice(0, 3)) for (const dt of [-11, 0, 11]) this.tone(mtof(R + 12 + iv), t, step * 15, 'sawtooth', 0.011, this.side(L.base, Math.sign(dt)), step * 2, step * 3, 2400 + I * 2200, 0, dt);
    if (cfg.braam && s === 0 && bar % 2 === 0) this.braam(mtof(R - 12 + ch[0]), t, step * 14, L.mid);
    if (cfg.timp && (s === 12 || s === 14) && bar % 4 === 3) this.kick(t, L.perc, 0.55, 55);
    if (cfg.timp && s === 0 && bar % 4 === 0) { this.kick(t, L.perc, 0.6, 50); this.noiseHit(t, this.verbIn, 0.12, 0.6, 'lowpass', 400); }
    if (cfg.harp && (s % 2 === 0) && (!cfg.sparse || s % 4 === 0)) { const k = s / 2; const iv = ch[k % 4] + 12 * Math.floor(k / 4); this.harp(mtof(R + 12 + iv), t, this.side(L.mid, k % 2 ? 1 : -1), 0.06); }
    if (cfg.glock && (s === 0 || s === 6 || s === 10) && rnd(20) < 0.7) this.bell(mtof(R + 36 + ch[Math.floor(rnd(21) * 3)]), t, this.side(L.top, 1), 0.03);
    if (cfg.sleigh && s % 2 === 0) this.noiseHit(t, this.side(L.perc, 0.6), s % 4 === 0 ? 0.05 : 0.03, 0.09, 'bandpass', 7800, 3);
    if (cfg.lute && s % 2 === 0 && rnd(22) < 0.85) this.harp(mtof(R + 12 + ch[[0, 2, 1, 2, 3, 2, 1, 2][s / 2]]), t, this.side(L.mid, -1), 0.06, 0.6);
    if (cfg.accordion && (s % 4 === 2)) for (const iv of ch.slice(0, 3)) this.reed(mtof(R + 12 + iv), t, step * 1.6, this.side(L.mid, -0.5), 0.016);
    if (cfg.twang && (s === 0 || s === 3 || s === 8 || s === 11) && (!cfg.sparse || s === 0)) this.twang(mtof(R + ch[s === 8 ? 2 : 0]), t, this.side(L.mid, -0.6), 0.09);
    if (cfg.koto && s % 2 === 0 && rnd(23) < 0.7) { const iv = sc[Math.floor(rnd(24) * 5)]; this.harp(mtof(R + 12 + iv + (rnd(25) < 0.3 ? 12 : 0)), t, this.side(L.mid, rnd(26) - 0.5), 0.07, 1.4); }
    if (cfg.steel && [0, 3, 6, 8, 11, 14].includes(s) && rnd(27) < 0.85) this.steel(mtof(R + 12 + ch[Math.floor(rnd(28) * 4)] + 12), t, this.side(L.mid, 0.4), 0.05);
    if (cfg.uke && [0, 3, 6, 8, 10, 12, 14].includes(s)) this.strum(ch.map((iv) => mtof(R + 12 + iv)), t, this.side(L.mid, -0.4), 0.032, s % 4 === 0);
    if (cfg.vinyl && s % 4 === 0 && rnd(29) < 0.5) this.noiseHit(t + rnd(30) * step * 3, L.top, 0.012, 0.01, 'highpass', 4000);
    if (cfg.cluster && s === 0 && bar % 2 === 1) { for (const iv of [0, 1, 6]) this.tone(mtof(R + 12 + iv), t, step * 14, 'sawtooth', 0.016, L.mid, step * 8, step * 6, 900, 9); }
    if (cfg.swell && s === 8 && bar % 4 === 3) this.riser(t, step * 8, L.top, 0.05);
    // strings
    if (cfg.strings === 'swell' && s === 0) for (const [k, iv] of ch.slice(0, 3).entries()) for (const dt of [-7, 6]) this.tone(mtof(R + 12 + iv), t, step * 16, 'sawtooth', 0.014, this.side(L.mid, (k - 1) * 0.6), step * 6, step * 6, 1500 + I * 900, 4, dt);
    if (cfg.strings === 'trem' && s % 1 === 0) this.tone(mtof(R + 12 + ch[s % 2 ? 2 : 1] + (bar % 2)), t, step * 0.9, 'sawtooth', 0.012, L.mid, 0.01, step * 0.4, 1400);
    if (cfg.strings === 'stab' && (s === 0 || s === 3 || s === 10)) for (const iv of [0, 1, 6]) this.tone(mtof(R + 24 + iv), t, step * 1.2, 'sawtooth', 0.025, L.top, 0.005, 0.25, 2600);
    if (cfg.strings === 'ostinato') { const iv = [0, 2, 1, 2][Math.floor(s / 2) % 4]; if (s % 2 === 0) this.tone(mtof(R + 12 + ch[iv]), t, step * 1.6, 'sawtooth', 0.02, L.mid, 0.01, 0.12, 2000); }
    // pulse / ticking
    if (cfg.pulse === 'ostinato' && s % 2 === 0) this.tone(mtof(R - 12 + (s % 8 === 6 ? 1 : 0)), t, step, 'triangle', 0.08, L.perc, 0.005, 0.08, 400);
    if (cfg.pulse === 'low' && s % 4 === 0) this.tone(mtof(R - 24), t, step * 2, 'sine', 0.16, L.perc, 0.005, 0.15);
    if (cfg.tick && s % 4 === 0) this.noiseHit(t, L.perc, 0.04, 0.03, 'highpass', 7000);
    if (cfg.heart && (s === 0 || s === 3 || s === 8 || s === 11)) this.heart(t, L.perc, s === 0 || s === 8 ? 0.6 : 0.4);
    // piano
    if (cfg.piano === 'arp' && s % 2 === 0) { const iv = ch[[0, 1, 2, 3, 2, 1, 0, 2][s / 2]]; if (!(s === 14 && rnd(1) < 0.4)) this.piano(mtof(R + 12 + iv), t, step * 6, L.mid, 0.07); }
    if (cfg.piano === 'chords' && (s === 0 || s === 8)) for (const iv of ch.slice(0, 3)) this.piano(mtof(R + 12 + iv), t, step * 8, L.mid, 0.05);
    if (cfg.piano === 'jazz' && (s === 0 || s === 6 || s === 11)) for (const iv of ch) this.piano(mtof(R + 12 + iv + (iv === ch[3] ? 0 : 0)), t + (s === 6 ? step * 0.3 : 0), step * 3, L.mid, 0.035);
    if (cfg.piano === 'lofi' && (s === 0 || s === 7 || s === 10)) for (const [k, iv] of ch.entries()) this.piano(mtof(R + 12 + iv) * 0.997, t + k * 0.018 + (s === 7 ? step * 0.25 : 0), step * 5, L.mid, 0.032);
    // music box / bells / celesta
    if (cfg.box && s % 2 === 0 && rnd(2) < (s % 4 === 0 ? 0.95 : 0.6)) { const iv = ch[Math.floor(rnd(3) * 4)] + (rnd(4) < 0.3 ? 12 : 0); this.bell(mtof(R + 12 + iv) * (cfg.detune ? 1 + (rnd(5) - 0.5) * 0.012 : 1), t, L.top, 0.05); }
    if (cfg.bell && s === 4 && rnd(6) < cfg.bell) this.bell(mtof(R + 24 + ch[Math.floor(rnd(7) * 3)]), t, L.top, 0.04);
    // arps
    if (cfg.arp && (!cfg.sparse || s % 4 === 0) && s % 2 === 0) {
      const iv = ch[(s / 2) % 4] + (s >= 8 ? 12 : 0);
      if (cfg.arp === 'bell') this.bell(mtof(R + 24 + iv), t, L.top, 0.035);
      else this.tone(mtof(R + 24 + iv), t, step * 1.6, cfg.arp === 'saw' ? 'sawtooth' : cfg.arp, cfg.arp === 'square' ? 0.022 : 0.03, L.top, 0.005, 0.15, cfg.arp === 'saw' ? 2200 : undefined);
    }
    if (cfg.pizz && s % 2 === 0 && rnd(8) < 0.8) this.pluck(mtof(R + 12 + ch[Math.floor(rnd(9) * 4)]), t, L.mid, 0.08);
    // bass
    if (cfg.bass === 'root' && (s === 0 || s === 8)) this.tone(mtof(R - 12 + ch[0]), t, step * 6, 'triangle', 0.13, L.base, 0.01, 0.2, 600);
    if (cfg.bass === 'eighths' && s % 2 === 0) this.tone(mtof(R - 12 + ch[0] + (s === 14 ? 7 : 0)), t, step * 1.4, 'sawtooth', 0.06, L.base, 0.005, 0.08, 500);
    if (cfg.bass === 'walk' && s % 4 === 0) this.tone(mtof(R - 12 + ch[0] + [0, 3, 5, 7][s / 4]), t, step * 3.6, 'sine', 0.14, L.base, 0.01, 0.1);
    if (cfg.bass === 'funk' && [0, 3, 6, 10, 14].includes(s)) this.tone(mtof(R - 12 + ch[0] + (s === 10 ? 12 : 0)), t, step * 1.2, 'square', 0.05, L.base, 0.005, 0.06, 700);
    if (cfg.bass === 'drone' && s === 0) this.tone(mtof(R - 12), t, step * 15, 'sawtooth', 0.03, L.base, 0.3, 0.5, 400);
    if (cfg.bass === 'tuba' && (s === 0 || s === 8)) this.tone(mtof(R - 12 + ch[s === 8 ? 2 : 0]), t, step * 2.4, 'sawtooth', 0.07, L.base, 0.02, 0.12, 380);
    if (cfg.bass === 'oompah' && s % 4 === 0) { this.tone(mtof(R - 12 + ch[s % 8 ? 2 : 0]), t, step * 1.5, 'sawtooth', 0.06, L.base, 0.01, 0.1, 420); }
    if (cfg.bass === 'gallop' && [0, 3, 4, 8, 11, 12].includes(s)) this.tone(mtof(R - 12 + ch[s >= 8 ? 2 : 0]), t, step * 0.9, 'triangle', 0.12, L.base, 0.004, 0.08, 700);
    if (cfg.bass === 'reggae' && (s === 2 || s === 6 || s === 10 || s === 14)) this.tone(mtof(R - 12 + ch[0] + (s === 14 ? 7 : 0)), t, step * 1.6, 'sine', 0.15, L.base, 0.01, 0.1);
    if (cfg.bass === 'pump' && s % 2 === 0) { const v = s % 4 === 0 ? 0.03 : 0.08; this.tone(mtof(R - 12 + ch[0]), t, step * 1.5, 'sawtooth', v, L.base, 0.02, 0.06, 900); }
    if (cfg.bass === 'sneak' && s % 4 === 0) this.pluck(mtof(R - 12 + [0, 3, 5, 6][s / 4] + ch[0]), t, L.base, 0.16);
    // melody — motif generated per theme, repeats every 2 bars with variation
    // melody: a real motif (written once per cue) that repeats, answers itself and resolves every 4 bars
    if (cfg.melody && I > 0.22) {
      const M = this.motif || (this.motif = makeMotif(cfg, seed));
      const phraseBar = bar % 4; const src = phraseBar === 1 || phraseBar === 3 ? M.b : M.a;
      const ev = src[s];
      if (ev && !(cfg.sparse && phraseBar === 2 && s > 8)) {
        let d2 = ev.d + (phraseBar === 2 ? M.lift : 0);
        if (phraseBar === 3 && s >= 12) d2 = 0; // cadence lands on the chord root
        const deg2 = deg + d2; const iv = sc[((deg2 % 7) + 7) % 7] + 12 * Math.floor(deg2 / 7);
        const low = ['cello', 'horn'].includes(cfg.melody) ? 12 : 0;
        const len = phraseBar === 3 && s >= 12 ? step * 6 : step * ev.len;
        this.lead(cfg.melody, mtof(R + 24 + iv - low), t + (cfg.motif === 'cool' && s % 4 === 2 ? step * 0.12 : 0), len * (cfg.sixeight ? 1.15 : 1), this.side(L.top, 0.15), ev.v);
      }
    }
    // drums
    t = tH;
    const d = cfg.drums;
    if (d) {
      if (d === 'taiko') { if (s === 0 || s === 6 || s === 10) this.kick(t, L.perc, 0.7, 70); if (s === 12) this.noiseHit(t, L.perc, 0.2, 0.25, 'bandpass', 300, 1); }
      else if (d === 'taikoBig') { if ([0, 3, 6, 8, 10, 12, 13, 14].includes(s)) { this.kick(t, this.side(L.perc, s % 2 ? 0.5 : -0.5), s % 8 === 0 ? 0.8 : 0.45, 62); this.noiseHit(t, this.verbIn, 0.06, 0.3, 'lowpass', 500); } }
      else if (d === 'march') { if (s === 0 || s === 8) this.kick(t, L.perc, 0.45); if ([4, 12, 14, 15].includes(s)) this.snare(t, L.perc, s > 13 ? 0.08 : 0.14); }
      else if (d === 'frame') { if (s === 0 || s === 6 || s === 10) this.kick(t, L.perc, 0.32, 90); if (s === 4 || s === 12) this.noiseHit(t, L.perc, 0.08, 0.08, 'bandpass', 2400, 1.5); if (s % 2 === 1 && rnd(31) < 0.4) this.noiseHit(t, L.perc, 0.03, 0.04, 'highpass', 6000); }
      else if (d === 'gallop') { if ([0, 3, 4, 8, 11, 12].includes(s)) this.noiseHit(t, this.side(L.perc, 0.3), s % 4 === 0 ? 0.08 : 0.05, 0.05, 'bandpass', 900, 2); if (s === 4 || s === 12) this.snare(t, L.perc, 0.06); }
      else if (d === 'shaker') { this.noiseHit(t, this.side(L.perc, 0.5), s % 2 ? 0.02 : 0.035, 0.05, 'highpass', 7000); if (s === 0 || s === 10) this.kick(t, L.perc, 0.3); if (s === 4 || s === 12) this.noiseHit(t, L.perc, 0.12, 0.1, 'bandpass', 1500); }
      else if (d === 'swing') { if (s === 0 || s === 8) this.kick(t, L.perc, 0.25); if ([0, 4, 7, 8, 12, 15].includes(s)) this.noiseHit(t, this.side(L.perc, 0.5), 0.035, 0.25, 'highpass', 6500); if (s === 4 || s === 12) this.noiseHit(t, L.perc, 0.05, 0.2, 'bandpass', 3000, 0.4); }
      else if (d === 'lofi') { if (s === 0 || s === 7 || s === 10) this.kick(t, L.perc, 0.35); if (s === 4 || s === 12) this.noiseHit(t, L.perc, 0.09, 0.16, 'bandpass', 1300, 0.6); if (s % 2 === 0) this.hat(t + (s % 4 === 2 ? step * 0.18 : 0), L.perc, 0.022); }
      else if (d === 'edm') { if (s % 4 === 0) this.kick(t, L.perc, 0.6, 38); if (s === 4 || s === 12) this.clap(t, L.perc, 0.12); if (s % 4 === 2) this.hat(t, L.perc, 0.05); if (bar % 4 === 3 && s >= 8 && s % 2 === 0) this.snare(t, L.perc, 0.04 + (s - 8) * 0.012); }
      else {
        if (s === 0 || s === 8 || (d === 'big' && s === 10) || (d === 'drive' && s % 4 === 0)) this.kick(t, L.perc, d === 'big' || d === 'drive' ? 0.5 : 0.35);
        if (s === 4 || s === 12) this.snare(t, L.perc, d === 'big' ? 0.18 : 0.12);
        if (s % 2 === 0 && d !== 'big') this.hat(t, L.perc, d === 'synth' ? 0.035 : 0.04);
      }
    }
    if (cfg.brush && s % 2 === 0) this.noiseHit(t, L.perc, 0.02, 0.12, 'bandpass', 4000, 0.5);
  }
  tone(freq, t, dur, type, vol, dest, a = 0.01, r = 0.2, cutoff, detuneCents, fixedDetune) {
    const ctx = this.ctx; const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.value = freq; if (detuneCents) o.detune.value = (Math.random() - 0.5) * detuneCents * 2; if (fixedDetune) o.detune.value += fixedDetune;
    let node = o;
    if (cutoff || type === 'sawtooth' || type === 'square') { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff || 1800; o.connect(f); node = f; }
    node.connect(g); g.connect(dest);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, t + Math.max(a, dur - r)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + r);
    o.start(t); o.stop(t + dur + r + 0.05);
  }
  piano(f, t, dur, dest, vol) { // two partials + quick decay ≈ soft felt piano
    const ctx = this.ctx; const g = ctx.createGain(); g.connect(dest);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(vol * 0.3, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(900, t + 0.8); lp.connect(g);
    for (const [m, v, ty, dt] of [[1, 1, 'triangle', -3], [1, 0.5, 'sine', 4], [2, 0.25, 'sine', 0], [3, 0.08, 'sine', 0], [4.02, 0.035, 'sine', 0]]) { const o = ctx.createOscillator(); o.type = ty; o.frequency.value = f * m; o.detune.value = dt; const og = ctx.createGain(); og.gain.value = v; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.7); }
    g.connect(this.verbIn);
  }
  bell(f, t, dest, vol) {
    const ctx = this.ctx; for (const [m, v, d] of [[1, 1, 1.6], [2.76, 0.35, 0.7], [5.4, 0.12, 0.35]]) { const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * m; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + 0.05); }
  }
  pluck(f, t, dest, vol) { this.tone(f, t, 0.05, 'triangle', vol, dest, 0.002, 0.22, 1800); }
  lead(kind, f, t, dur, dest, vel = 1) {
    if (vel !== 1) { const g = this.ctx.createGain(); g.gain.value = vel; g.connect(dest); dest = g; }
    if (kind === 'piano') return this.piano(f, t, dur, dest, 0.06);
    if (kind === 'flute') return this.vibrato(f, t, dur, 'sine', 0.045, dest, 4000);
    if (kind === 'clarinet') return this.vibrato(f, t, dur, 'square', 0.022, dest, 1600);
    if (kind === 'strings') return this.vibrato(f, t, dur, 'sawtooth', 0.025, dest, 2200);
    if (kind === 'synth') return this.vibrato(f, t, dur, 'sawtooth', 0.03, dest, 2600);
    if (kind === 'horn') { this.vibrato(f, t, dur, 'sawtooth', 0.03, dest, 1500); return this.vibrato(f * 1.003, t, dur, 'sawtooth', 0.02, this.verbIn, 1200); }
    if (kind === 'cello') return this.vibrato(f, t, dur * 1.3, 'sawtooth', 0.03, dest, 1500);
    if (kind === 'recorder' || kind === 'shaku') return this.vibrato(f, t, dur, kind === 'shaku' ? 'sine' : 'triangle', kind === 'shaku' ? 0.05 : 0.04, dest, 3500);
    if (kind === 'fiddle') return this.vibrato(f, t, dur * 0.8, 'sawtooth', 0.026, dest, 3000);
    if (kind === 'whistle') return this.vibrato(f * 2, t, dur, 'sine', 0.035, dest, 6000);
    if (kind === 'theremin') return this.vibrato(f, t, dur * 1.5, 'sine', 0.04, dest, 5000);
    if (kind === 'sax') return this.vibrato(f / 2, t, dur, 'square', 0.024, dest, 1400);
    if (kind === 'marimba') return this.harp(f, t, dest, 0.07, 0.35);
    return this.vibrato(f / 2, t, dur, 'sawtooth', 0.035, dest, 1300); // brass
  }
  vibrato(f, t, dur, type, vol, dest, cut) {
    const ctx = this.ctx; const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; const v = ctx.createOscillator(); v.frequency.value = 5.2; const vg = ctx.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.006, t + dur * 0.6); v.connect(vg); vg.connect(o.frequency);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; const g = ctx.createGain(); o.connect(lp); lp.connect(g); g.connect(dest);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.06); g.gain.setValueAtTime(vol, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
    o.start(t); v.start(t); o.stop(t + dur + 0.35); v.stop(t + dur + 0.35);
  }
  riser(t, dur, dest, vol) { const n = this.noiseHit(t, dest, vol, dur, 'bandpass', 300, 3); n.g.gain.setValueAtTime(0.0001, t); n.g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.95); n.g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05); n.f.frequency.setValueAtTime(300, t); n.f.frequency.exponentialRampToValueAtTime(5000, t + dur); }
  heart(t, dest, vol) { const ctx = this.ctx; const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.16); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160; o.connect(lp); lp.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.25); }
  noiseHit(t, dest, vol, dur, type = 'highpass', freq = 6000, q = 1) {
    const ctx = this.ctx; const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain();
    s.connect(f); f.connect(g); g.connect(dest);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
    return { f, g, s };
  }
  kick(t, dest, vol, low = 40) { const ctx = this.ctx; const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(low, t + 0.25); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.4); }
  snare(t, dest, vol) { this.noiseHit(t, dest, vol, 0.18, 'bandpass', 1800, 0.7); }
  hat(t, dest, vol) { this.noiseHit(t, dest, vol, 0.05, 'highpass', 8000); }
  clap(t, dest, vol) { for (let i = 0; i < 3; i++) this.noiseHit(t + i * 0.012, dest, vol, 0.09, 'bandpass', 1400, 0.9); this.noiseHit(t, this.verbIn, vol * 0.5, 0.3, 'bandpass', 1400, 0.9); }
  // stereo placement: a cached panner per (layer, side) so wide arrangements breathe
  side(dest, p) {
    if (!p || !this.ctx.createStereoPanner) return dest;
    const k = Math.round(Math.max(-1, Math.min(1, p)) * 4) / 4; if (!k) return dest;
    this.pans = this.pans || new Map(); const m = this.pans.get(dest) || new Map(); this.pans.set(dest, m);
    if (!m.has(k)) { const pn = this.ctx.createStereoPanner(); pn.pan.value = k * 0.7; pn.connect(dest); m.set(k, pn); }
    return m.get(k);
  }
  choir(f, t, dur, dest, vol) { // breathy "aah": detuned saws through two vowel formants
    const ctx = this.ctx; const g = ctx.createGain(); g.connect(dest); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6);
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 800; f1.Q.value = 4; const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1150; f2.Q.value = 5;
    const mix = ctx.createGain(); mix.gain.value = 2.2; f1.connect(mix); f2.connect(mix); mix.connect(g); mix.connect(this.verbIn);
    for (const dt of [-9, 0, 8]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; o.connect(f1); o.connect(f2); o.start(t); o.stop(t + dur + 0.7); }
  }
  braam(f, t, dur, dest) { // the trailer horn: brassy saws with a growling filter swell
    const ctx = this.ctx; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(200, t); lp.frequency.exponentialRampToValueAtTime(1400, t + 0.5); lp.frequency.exponentialRampToValueAtTime(300, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.8); lp.connect(g); g.connect(dest); g.connect(this.verbIn);
    for (const [m, dt] of [[1, -7], [1, 6], [2, 0], [0.5, 0]]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * m; o.detune.value = dt; o.connect(lp); o.start(t); o.stop(t + dur + 1); }
  }
  harp(f, t, dest, vol, dec = 1) { // plucked string: bright attack decaying to warm
    const ctx = this.ctx; const g = ctx.createGain(); g.connect(dest); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6 * dec);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(5000, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.6 * dec); lp.connect(g);
    for (const [m, v, ty] of [[1, 1, 'triangle'], [2, 0.3, 'sine'], [3, 0.12, 'sine']]) { const o = ctx.createOscillator(); o.type = ty; o.frequency.value = f * m; const og = ctx.createGain(); og.gain.value = v; o.connect(og); og.connect(lp); o.start(t); o.stop(t + 1.7 * dec); }
  }
  reed(f, t, dur, dest, vol) { // accordion / harmonium
    for (const dt of [-6, 6]) this.tone(f, t, dur, 'square', vol, dest, 0.03, 0.1, 1800, 0, dt);
  }
  twang(f, t, dest, vol) { // reverb-drenched baritone guitar
    const ctx = this.ctx; const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.985, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(600, t + 0.9);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    const trem = ctx.createOscillator(); trem.frequency.value = 6; const tg = ctx.createGain(); tg.gain.value = vol * 0.35; trem.connect(tg); tg.connect(g.gain);
    o.connect(lp); lp.connect(g); g.connect(dest); g.connect(this.verbIn); o.start(t); trem.start(t); o.stop(t + 1.9); trem.stop(t + 1.9);
  }
  steel(f, t, dest, vol) { // steel pan: inharmonic bell with soft attack
    const ctx = this.ctx; for (const [m, v, d] of [[1, 1, 0.9], [2, 0.5, 0.5], [3.01, 0.15, 0.3], [4.2, 0.06, 0.2]]) { const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * m; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + 0.05); }
  }
  strum(freqs, t, dest, vol, down) { (down ? freqs : [...freqs].reverse()).forEach((f, i) => this.harp(f, t + i * 0.012, dest, vol, 0.35)); }
  // --------------------------------------------------------------- voice bus (HD voices are mixed here, so they are recorded into exports)
  voiceBus() {
    const ctx = this.ensure(); if (!ctx) return null;
    if (this.vbus) return this.vbus;
    const inp = ctx.createGain();
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 75;
    const body = ctx.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 220; body.gain.value = 1.5; body.Q.value = 0.8;
    const mud = ctx.createBiquadFilter(); mud.type = 'peaking'; mud.frequency.value = 450; mud.gain.value = -2; mud.Q.value = 1.2;
    const pres = ctx.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 3200; pres.gain.value = 3; pres.Q.value = 0.9;
    const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 9000; air.gain.value = 2.5;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -22; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.12; comp.knee.value = 8;
    const out = ctx.createGain(); out.gain.value = this.voiceVol ?? 1.15;
    inp.connect(hp); hp.connect(body); body.connect(mud); mud.connect(pres); pres.connect(air); air.connect(comp); comp.connect(out); out.connect(this.master);
    // a small "studio room" so voices sit in the same space as the score
    const room = ctx.createConvolver(); room.buffer = this.impulse(0.9, 3.4); const roomSend = ctx.createGain(); roomSend.gain.value = 0.08; comp.connect(roomSend); roomSend.connect(room); room.connect(out);
    const hall = ctx.createConvolver(); hall.buffer = this.impulse(3.6, 2.2); hall.connect(out);
    this.vbus = { inp, out, hall, active: 0 };
    return this.vbus;
  }
  setVoiceVolume(v) { this.voiceVol = v; if (this.vbus) this.vbus.out.gain.value = v; }
  // per-character colour: returns [entry, exit] nodes
  voiceFx(kind, when) {
    const ctx = this.ctx; const vb = this.vbus; const a = ctx.createGain(); let z = a;
    const chain = (n) => { z.connect(n); z = n; return n; };
    const bq = (type, f, g = 0, q = 0.8) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = g; b.Q.value = q; return chain(b); };
    const drive = (k) => { const ws = ctx.createWaveShaper(); const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } ws.curve = c; return chain(ws); };
    const send = (g, node = vb.hall) => { const s = ctx.createGain(); s.gain.value = g; z.connect(s); s.connect(node); };
    const ring = (hz, depth = 1) => { const g = ctx.createGain(); g.gain.value = 1 - depth; const o = ctx.createOscillator(); o.frequency.value = hz; const og = ctx.createGain(); og.gain.value = depth; o.connect(og); og.connect(g.gain); o.start(when); chain(g); return o; };
    const oscs = [];
    switch (kind) {
      case 'whisper': bq('highpass', 700); bq('highshelf', 5000, 5); send(0.25); break;
      case 'shout': drive(1.8); bq('peaking', 2500, 3, 1); send(0.12); break;
      case 'robot': oscs.push(ring(55, 0.55)); bq('bandpass', 1600, 0, 0.6); drive(1.4); break;
      case 'alien': oscs.push(ring(160, 0.45)); bq('highpass', 300); send(0.2); break;
      case 'dark': bq('lowshelf', 180, 4); bq('lowpass', 4200); break;
      case 'dragon': case 'demon': bq('lowshelf', 160, 6); drive(kind === 'demon' ? 2.4 : 1.6); bq('lowpass', 3800); send(0.3); break;
      case 'hall': send(0.35); break;
      case 'eerie': { const d = ctx.createDelay(1); d.delayTime.value = 0.23; const fb = ctx.createGain(); fb.gain.value = 0.38; d.connect(fb); fb.connect(d); const s = ctx.createGain(); s.gain.value = 0.35; z.connect(s); s.connect(d); d.connect(vb.hall); d.connect(vb.inp); send(0.3); break; }
      case 'radio': bq('highpass', 450); bq('lowpass', 3200); drive(2.2); break;
      case 'sparkle': bq('highshelf', 6000, 6); send(0.28); break;
      case 'tremble': { const g = ctx.createGain(); const o = ctx.createOscillator(); o.frequency.value = 6.5; const og = ctx.createGain(); og.gain.value = 0.22; o.connect(og); og.connect(g.gain); o.start(when); oscs.push(o); chain(g); break; }
    }
    return { a, z, oscs };
  }
  // Play a rendered voice line through the voice bus. Returns { duration, stop }.
  playVoice(audio, sr, o = {}) {
    const ctx = this.ensure(); if (!ctx || !audio || !audio.length) return null; const vb = this.voiceBus();
    const key = audio; this.vcache = this.vcache || new WeakMap();
    let buf = this.vcache.get(key);
    if (!buf || buf.sampleRate !== sr) { buf = ctx.createBuffer(1, audio.length, sr); buf.copyToChannel ? buf.copyToChannel(audio, 0) : buf.getChannelData(0).set(audio); this.vcache.set(key, buf); }
    const when = Math.max(ctx.currentTime + 0.005, o.when || 0); const rate = o.rate || 1; const offset = Math.max(0, o.offset || 0);
    const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
    const g = ctx.createGain(); const vol = (o.gain || 1) * (o.volume ?? 1);
    g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + 0.015);
    const fx = this.voiceFx(o.fx, when);
    let pan = null; if (o.pan && ctx.createStereoPanner) { pan = ctx.createStereoPanner(); pan.pan.value = Math.max(-0.6, Math.min(0.6, o.pan)); }
    src.connect(fx.a); fx.z.connect(g); if (pan) { g.connect(pan); pan.connect(vb.inp); } else g.connect(vb.inp);
    const dur = (buf.duration - offset) / rate;
    src.start(when, offset); fx.oscs.forEach((x) => x.stop(when + dur + 0.6));
    // duck the score under the voice
    vb.active++; this.setDuck(true);
    let done = false; const end = () => { if (done) return; done = true; vb.active = Math.max(0, vb.active - 1); if (!vb.active && !this.holdDuck) this.setDuck(false); setTimeout(() => { try { g.disconnect(); } catch (e) {} }, 800); };
    src.onended = end;
    return { duration: dur, startedAt: when, stop: (fade = 0.06) => { try { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + fade); src.stop(t + fade + 0.02); } catch (e) {} end(); } };
  }

  // ---------------------------------------------------------------- ambience
  playAmbience(id) {
    if (id === this.ambId) return;
    this.stopAmbience(1.5);
    this.ambId = id;
    const cfg = AMB[id]; if (!cfg) return;
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime; const out = ctx.createGain(); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(1, t + 2); out.connect(this.ambBus);
    const nodes = [];
    for (const [type, freq, q, vol, lfo] of cfg.noise || []) {
      const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); nodes.push(s);
      if (lfo) { const l = ctx.createOscillator(); l.frequency.value = 0.08 + Math.random() * 0.1; const lg = ctx.createGain(); lg.gain.value = vol * lfo * 4; l.connect(lg); lg.connect(g.gain); l.start(t); nodes.push(l); }
    }
    for (const [f, vol] of cfg.hum || []) { const o = ctx.createOscillator(); o.frequency.value = f; const g = ctx.createGain(); g.gain.value = vol; o.connect(g); g.connect(out); o.start(t); nodes.push(o); }
    const timers = [];
    for (const [ev, every, regular] of cfg.events || []) {
      const fire = () => { if (this.ambId !== id) return; this.ambEvent(ev, out); timers.push(setTimeout(fire, (regular ? every : every * (0.5 + Math.random())) * 1000)); };
      timers.push(setTimeout(fire, (regular ? every : every * Math.random()) * 1000));
    }
    this.amb = { out, nodes, timers };
  }
  stopAmbience(fade = 0.8) {
    const a = this.amb; this.amb = null; this.ambId = 'none'; if (!a || !this.ctx) return;
    a.timers.forEach(clearTimeout); const t = this.ctx.currentTime; a.out.gain.cancelScheduledValues(t); a.out.gain.setValueAtTime(a.out.gain.value, t); a.out.gain.linearRampToValueAtTime(0, t + fade);
    setTimeout(() => { a.nodes.forEach((n) => { try { n.stop(); } catch (e) {} }); a.out.disconnect(); }, fade * 1000 + 200);
  }
  ambEvent(ev, d) {
    const ctx = this.ctx; const t = ctx.currentTime + 0.02; const r = Math.random();
    switch (ev) {
      case 'drip': this.tone(1400 + r * 900, t, 0.02, 'sine', 0.05, d, 0.002, 0.12); this.tone(700 + r * 300, t + 0.02, 0.02, 'sine', 0.03, this.fxVerb, 0.002, 0.2); break;
      case 'creakSoft': { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90 + r * 40, t); o.frequency.linearRampToValueAtTime(140 + r * 60, t + 0.8); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 8; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); o.connect(f); f.connect(g); g.connect(d); o.start(t); o.stop(t + 1); break; }
      case 'tickSoft': this.noiseHit(t, d, 0.03, 0.02, 'highpass', 5000); break;
      case 'rumble': { const n = this.noiseHit(t, d, 0.0001, 6, 'lowpass', 90, 1); n.g.gain.setValueAtTime(0.0001, t); n.g.gain.exponentialRampToValueAtTime(0.25, t + 2.5); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 6); break; }
      case 'buzzSoft': this.tone(120, t, 0.6, 'sawtooth', 0.012, d, 0.01, 0.1, 2000); break;
      case 'clack': this.noiseHit(t, d, 0.08, 0.06, 'bandpass', 600, 2); this.noiseHit(t + 0.14, d, 0.06, 0.06, 'bandpass', 500, 2); break;
      case 'whisperSoft': { const n = this.noiseHit(t, this.fxVerb, 0.0001, 1.6, 'bandpass', 2600, 4); n.g.gain.setValueAtTime(0.0001, t); n.g.gain.linearRampToValueAtTime(0.04, t + 0.4); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); break; }
      case 'car': { const n = this.noiseHit(t, d, 0.0001, 3, 'lowpass', 400, 1); n.g.gain.exponentialRampToValueAtTime(0.06, t + 1.4); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 3); break; }
      case 'siren': { const o = ctx.createOscillator(); o.frequency.value = 700; const l = ctx.createOscillator(); l.frequency.value = 0.6; const lg = ctx.createGain(); lg.gain.value = 180; l.connect(lg); lg.connect(o.frequency); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.008, t + 2); g.gain.linearRampToValueAtTime(0.0001, t + 6); o.connect(g); g.connect(d); o.start(t); l.start(t); o.stop(t + 6); l.stop(t + 6); break; }
      case 'bird': case 'birdSoft': { const base = 2200 + r * 1800; for (let i = 0; i < 2 + Math.floor(r * 3); i++) { const o = ctx.createOscillator(); const g = ctx.createGain(); const tt = t + i * 0.12; o.frequency.setValueAtTime(base, tt); o.frequency.exponentialRampToValueAtTime(base * 1.4, tt + 0.05); g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(ev === 'bird' ? 0.025 : 0.012, tt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.08); o.connect(g); g.connect(d); o.start(tt); o.stop(tt + 0.1); } break; }
      case 'cricket': for (let i = 0; i < 3; i++) this.tone(4300 + r * 200, t + i * 0.05, 0.025, 'sine', 0.012, d, 0.003, 0.02); break;
      case 'owl': this.vibrato(380, t, 0.35, 'sine', 0.03, d, 800); this.vibrato(340, t + 0.5, 0.6, 'sine', 0.03, d, 800); break;
      case 'bubble': { const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.setValueAtTime(300 + r * 300, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.08); g.gain.setValueAtTime(0.04, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.12); break; }
      case 'beep': this.tone(1000, t, 0.08, 'sine', 0.02, d, 0.003, 0.02); break;
      case 'crackle': for (let i = 0; i < 3; i++) this.noiseHit(t + Math.random() * 0.3, d, 0.05 * Math.random(), 0.02, 'highpass', 3000); break;
      case 'frog': this.tone(180 + r * 60, t, 0.12, 'square', 0.015, d, 0.01, 0.05, 600); break;
      case 'typing': for (let i = 0; i < 6; i++) this.noiseHit(t + i * 0.11 + Math.random() * 0.05, d, 0.03, 0.02, 'bandpass', 3000, 2); break;
      case 'thunderSoft': { const n = this.noiseHit(t, d, 0.0001, 4, 'lowpass', 200, 0.3); n.g.gain.exponentialRampToValueAtTime(0.3, t + 0.4); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 4); break; }
    }
  }

  // ---------------------------------------------------------------- sound effects
  sfx(name, soft) {
    const ctx = this.ensure(); if (!ctx) return; const t = ctx.currentTime + 0.01; const d = soft ? this.ambBus : this.fx; const V = this.fxVerb;
    switch (name) {
      case 'hit': this.kick(t, d, 0.7); this.noiseHit(t, d, 0.4, 0.12, 'bandpass', 1200); break;
      case 'thud': this.kick(t, d, 0.9, 30); this.noiseHit(t, d, 0.2, 0.2, 'lowpass', 300); break;
      case 'boing': { const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(620, t + 0.18); o.frequency.exponentialRampToValueAtTime(260, t + 0.4); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.5); break; }
      case 'roar': {
        const n = this.noiseHit(t, d, 0.7, 1.6, 'lowpass', 500, 4); n.f.frequency.setValueAtTime(300, t); n.f.frequency.linearRampToValueAtTime(900, t + 0.5); n.f.frequency.linearRampToValueAtTime(250, t + 1.6);
        const o = ctx.createOscillator(); const g = ctx.createGain(); const lfo = ctx.createOscillator(); const lg = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 70; lfo.frequency.value = 18; lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600; o.connect(f); f.connect(g); g.connect(d); g.connect(V); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); o.start(t); lfo.start(t); o.stop(t + 1.7); lfo.stop(t + 1.7); break; }
      case 'sword': { this.noiseHit(t, d, 0.25, 0.5, 'highpass', 5000); for (const f of [2400, 3600, 5100]) this.tone(f, t + 0.05, 0.35, 'sine', 0.04, d, 0.005, 0.3); break; }
      case 'swish': case 'whoosh': { const n = this.noiseHit(t, d, 0.35, 0.4, 'bandpass', 600, 2); n.f.frequency.setValueAtTime(400, t); n.f.frequency.exponentialRampToValueAtTime(3000, t + 0.3); break; }
      case 'magic': [0, 4, 7, 12, 16, 19, 24].forEach((iv, i) => this.bell(mtof(76 + iv), t + i * 0.06, d, 0.06)); break;
      case 'boom': { this.kick(t, d, 1, 30); const n = this.noiseHit(t, d, 0.9, 1.4, 'lowpass', 900, 0.5); n.f.frequency.exponentialRampToValueAtTime(120, t + 1.4); break; }
      case 'thunder': { const n = this.noiseHit(t, d, 0.7, 2.6, 'lowpass', 400, 0.3); n.g.gain.setValueAtTime(0.2, t); n.g.gain.linearRampToValueAtTime(0.8, t + 0.1); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6); this.noiseHit(t, V, 0.4, 1, 'lowpass', 300); break; }
      case 'clap': for (let i = 0; i < 3; i++) this.noiseHit(t + i * 0.01, d, 0.3, 0.08, 'bandpass', 1500, 0.8); break;
      case 'cheer': { this.noiseHit(t, d, 0.25, 1.2, 'bandpass', 1200, 0.6); this.tone(mtof(72), t, 0.2, 'square', 0.03, d); this.tone(mtof(79), t + 0.15, 0.3, 'square', 0.03, d); break; }
      case 'pop': this.tone(880, t, 0.06, 'sine', 0.15, d, 0.002, 0.08); this.tone(1320, t + 0.04, 0.05, 'sine', 0.1, d, 0.002, 0.06); break;
      case 'fire': this.noiseHit(t, d, 0.3, 1.5, 'bandpass', 900, 0.5); break;
      case 'click': this.tone(1200, t, 0.02, 'sine', 0.05, d, 0.001, 0.03); break;
      case 'shatter': { this.noiseHit(t, d, 0.6, 0.5, 'highpass', 3000); for (let i = 0; i < 14; i++) { const tt = t + 0.03 + Math.random() * 0.7; this.tone(3000 + Math.random() * 5000, tt, 0.02, 'sine', 0.05 * Math.random() + 0.02, d, 0.001, 0.12); } this.noiseHit(t, V, 0.3, 0.8, 'highpass', 2500); break; }
      case 'creak': { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(160, t + 0.7); o.frequency.linearRampToValueAtTime(110, t + 1.3); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 10; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.18, t + 0.15); g.gain.setValueAtTime(0.18, t + 1.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4); o.connect(f); f.connect(g); g.connect(d); g.connect(V); o.start(t); o.stop(t + 1.5); break; }
      case 'slam': this.kick(t, d, 1, 35); this.noiseHit(t, d, 0.5, 0.3, 'lowpass', 1200); this.noiseHit(t, V, 0.5, 0.6, 'lowpass', 800); break;
      case 'tick': case 'count': for (let i = 0; i < (name === 'count' ? 1 : 3); i++) { this.noiseHit(t + i * 0.5, d, 0.18, 0.03, 'highpass', 4500); this.tone(2200, t + i * 0.5, 0.01, 'sine', 0.06, d, 0.001, 0.03); } break;
      case 'heartbeat': for (let i = 0; i < 3; i++) { this.heart(t + i * 0.8, d, 0.9); this.heart(t + i * 0.8 + 0.26, d, 0.6); } break;
      case 'whisper': { for (let i = 0; i < 4; i++) { const tt = t + i * 0.28 + Math.random() * 0.1; const n = this.noiseHit(tt, V, 0.0001, 0.35, 'bandpass', 2000 + Math.random() * 2500, 5); n.g.gain.setValueAtTime(0.0001, tt); n.g.gain.linearRampToValueAtTime(0.1, tt + 0.08); n.g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.35); } break; }
      case 'scream': { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(600, t); o.frequency.linearRampToValueAtTime(1100, t + 0.3); o.frequency.linearRampToValueAtTime(700, t + 1.2); const l = ctx.createOscillator(); l.frequency.value = 9; const lg = ctx.createGain(); lg.gain.value = 40; l.connect(lg); lg.connect(o.frequency); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 2; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3); o.connect(f); f.connect(g); g.connect(d); g.connect(V); o.start(t); l.start(t); o.stop(t + 1.4); l.stop(t + 1.4); this.noiseHit(t, V, 0.15, 1, 'bandpass', 2500, 2); break; }
      case 'snap': this.noiseHit(t, d, 0.8, 0.05, 'highpass', 2000); this.kick(t, d, 0.6, 80); this.noiseHit(t, V, 0.3, 0.3, 'bandpass', 1500); break;
      case 'trainhorn': { for (const f of [311, 370, 466]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.15); g.gain.setValueAtTime(0.06, t + 1.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2); o.connect(lp); lp.connect(g); g.connect(d); g.connect(V); o.start(t); o.stop(t + 2.3); } break; }
      case 'trainrush': { const n = this.noiseHit(t, d, 0.0001, 4.5, 'lowpass', 300, 0.8); n.g.gain.exponentialRampToValueAtTime(0.9, t + 2.2); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5); n.f.frequency.linearRampToValueAtTime(2200, t + 2.2); n.f.frequency.linearRampToValueAtTime(300, t + 4.5); for (let i = 0; i < 14; i++) this.noiseHit(t + 1.2 + i * 0.16, d, 0.12, 0.05, 'bandpass', 500, 2); break; }
      case 'buzz': { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 120; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); for (let i = 0; i < 6; i++) { g.gain.setValueAtTime(Math.random() < 0.5 ? 0.07 : 0.0001, t + i * 0.07); } g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 300; o.connect(f); f.connect(g); g.connect(d); o.start(t); o.stop(t + 0.65); break; }
      case 'knock': for (let i = 0; i < 3; i++) { this.kick(t + i * 0.22, d, 0.5, 90); this.noiseHit(t + i * 0.22, V, 0.2, 0.15, 'bandpass', 700); } break;
      case 'step': this.noiseHit(t, d, 0.18, 0.07, 'lowpass', 600); this.noiseHit(t + 0.45, d, 0.14, 0.07, 'lowpass', 600); break;
      case 'gunshot': this.noiseHit(t, d, 1, 0.2, 'lowpass', 3000); this.kick(t, d, 1, 40); this.noiseHit(t, V, 0.7, 1.4, 'lowpass', 1500); break;
      case 'giggle': { for (let i = 0; i < 5; i++) { const tt = t + i * 0.13; const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(900 - i * 40, tt); o.frequency.exponentialRampToValueAtTime(700 - i * 40, tt + 0.08); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(0.05, tt + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.1); o.connect(g); g.connect(d); g.connect(V); o.start(tt); o.stop(tt + 0.12); } break; }
      case 'alarm': for (let i = 0; i < 4; i++) this.tone(i % 2 ? 660 : 880, t + i * 0.3, 0.25, 'square', 0.04, d, 0.005, 0.02, 2000); break;
      case 'gasp': { const n = this.noiseHit(t, d, 0.0001, 0.45, 'bandpass', 1600, 1.5); n.g.gain.setValueAtTime(0.0001, t); n.g.gain.linearRampToValueAtTime(0.25, t + 0.12); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45); n.f.frequency.linearRampToValueAtTime(2400, t + 0.3); break; }
      case 'drip': this.tone(1600, t, 0.02, 'sine', 0.12, d, 0.002, 0.15); this.tone(900, t + 0.03, 0.02, 'sine', 0.05, V, 0.002, 0.3); break;
      case 'echo': for (let i = 0; i < 4; i++) this.noiseHit(t + i * 0.32, V, 0.25 * Math.pow(0.55, i), 0.25, 'bandpass', 700, 3); break;
      case 'riser': this.riser(t, 2.5, d, 0.3); break;
      case 'stinger': case 'hit-dark': { this.kick(t, d, 1, 28); for (const iv of [0, 1, 6, 12]) this.tone(mtof(38 + iv), t, 1.4, 'sawtooth', 0.05, d, 0.005, 1.2, 1500); this.noiseHit(t, V, 0.5, 2, 'lowpass', 900); break; }
    }
  }
}
// A short melodic idea per cue: rhythm template by character, contour by seeded random walk.
// a = statement (bars 1 & 3), b = answer (bars 2 & 4). Each event: { d: scale-degree offset from the chord root, len: steps, v: velocity }
function makeMotif(cfg, seed) {
  let x = seed * 9301 + 49297; const R = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
  const RH = {
    anthem: [[0, 4], [4, 2], [6, 2], [8, 6], [14, 2]], lyric: [[0, 3], [3, 1], [4, 4], [8, 2], [10, 2], [12, 4]],
    slow: [[0, 6], [6, 2], [8, 8]], jig: [[0, 2], [2, 1], [3, 1], [4, 2], [6, 2], [8, 2], [10, 1], [11, 1], [12, 4]],
    cool: [[0, 2], [3, 1], [6, 2], [10, 3], [14, 2]], ornate: [[0, 3], [3, 1], [4, 1], [5, 1], [6, 4], [12, 4]],
  };
  const fast = cfg.bpm >= 118, slow = cfg.bpm <= 76;
  const rh = RH[cfg.motif] || (slow ? RH.slow : fast ? RH.jig : RH.lyric);
  const line = (start, endTo) => {
    const out = new Array(16).fill(null); let d = start;
    rh.forEach(([st, len], i) => {
      if (i > 0) { const stepD = R() < 0.6 ? (R() < 0.5 ? 1 : -1) : (R() < 0.5 ? 2 : -2); d = Math.max(-2, Math.min(6, d + stepD)); }
      if (i === rh.length - 1 && endTo != null) d = endTo;
      out[st] = { d, len, v: i === 0 ? 1 : 0.8 + R() * 0.2 };
    });
    return out;
  };
  return { a: line(R() < 0.5 ? 2 : 4, 1), b: line(R() < 0.5 ? 4 : 2, 0), lift: R() < 0.5 ? 2 : 1 };
}
function layerLevel(k, i) {
  if (k === 'base') return 0.85 + i * 0.15;
  if (k === 'mid') return 0.35 + i * 0.75;
  if (k === 'top') return Math.max(0, (i - 0.15) * 1.2);
  return Math.max(0, (i - 0.3) * 1.5); // perc
}
export function resolveTheme(scene, project) {
  if (project && project.music === false) return 'none';
  const pm = project && project.musicTheme; if (pm && pm !== 'auto') return pm;
  return scene.music || 'none';
}

// ---------------------------------------------------------------- voices
// Speech synthesis plays in the preview. Browsers do not let a page record it, so exported video carries music and SFX but not voices.
const FEMALE = /(female|woman|samantha|victoria|karen|moira|tessa|fiona|zira|susan|hazel|serena|allison|ava|kate|veena|catherine|joanna|salli|kimberly|ivy|amy|emma|olivia|aria|jenny|libby|sonia|natasha|clara|nicky|zoe|siri.*female|google uk english female|google us english)/i;
const MALE = /(male|man\b|daniel|alex\b|fred|david|mark|george|arthur|oliver|rishi|tom\b|aaron|gordon|lee\b|matthew|joey|justin|brian|guy|ryan|thomas|william|james|eric|reed|rocko|grandpa|google uk english male)/i;
export const Voice = {
  ok: typeof window !== 'undefined' && 'speechSynthesis' in window,
  list: [], speaking: 0, assigned: new Map(),
  load() {
    if (!this.ok) return [];
    const all = speechSynthesis.getVoices();
    const en = all.filter((x) => /^en/i.test(x.lang));
    // prefer natural / neural / enhanced voices
    const rank = (v) => (/(natural|neural|enhanced|premium|online)/i.test(v.name) ? 0 : /google/i.test(v.name) ? 1 : 2);
    this.list = (en.length ? en : all).slice().sort((a, b) => rank(a) - rank(b));
    return this.list;
  },
  genderOf(v) { if (FEMALE.test(v.name) && !/\bmale\b/i.test(v.name.replace(/female/i, ''))) return 'f'; if (MALE.test(v.name)) return 'm'; return '?'; },
  // Pick a system voice for a cast member: same person always gets the same voice; different people get different voices
  pick(key, gender, explicitName) {
    if (!this.list.length) this.load();
    if (!this.list.length) return null;
    if (explicitName) { const v = this.list.find((x) => x.name === explicitName); if (v) return v; }
    if (this.assigned.has(key)) return this.assigned.get(key);
    const pool = this.list.filter((v) => gender ? this.genderOf(v) === gender : true);
    const usable = pool.length ? pool : this.list;
    const used = new Set(this.assigned.values());
    const v = usable.find((x) => !used.has(x)) || usable[this.assigned.size % usable.length];
    this.assigned.set(key, v); return v;
  },
  reset() { this.assigned.clear(); },
  // v: { preset, pitch, rate, name(system voice), key, gender } → returns a promise that resolves when speech ends
  speak(text, v = {}) {
    if (!this.ok || !text) return Promise.resolve();
    const p = VOICE_BY_ID[v.preset] || {};
    const u = new SpeechSynthesisUtterance(String(text).replace(/[—–]/g, ', ').replace(/\s+/g, ' '));
    const tone = v.tone === 'whisper' ? { pitch: 0.1, rate: -0.12, vol: 0.55 } : v.tone === 'shout' ? { pitch: 0.15, rate: 0.12, vol: 1 } : { pitch: 0, rate: 0, vol: 1 };
    u.pitch = clamp((v.pitch ?? p.pitch ?? 1) + tone.pitch, 0, 2); u.rate = clamp((v.rate ?? p.rate ?? 1) * (v.speed || 1) + tone.rate, 0.5, 2); u.volume = tone.vol;
    const voice = this.pick(v.key || v.name || v.preset || 'x', v.gender || p.gender, v.voiceName);
    if (voice) { u.voice = voice; u.lang = voice.lang; }
    this.speaking++;
    return new Promise((res) => { let fin = false; const done = () => { if (fin) return; fin = true; this.speaking = Math.max(0, this.speaking - 1); res(); }; u.onend = done; u.onerror = done; speechSynthesis.speak(u); setTimeout(done, 30000); });
  },
  busy() { return this.ok && (speechSynthesis.speaking || speechSynthesis.pending); },
  stop() { if (this.ok) speechSynthesis.cancel(); this.speaking = 0; },
};
if (Voice.ok) { Voice.load(); try { speechSynthesis.onvoiceschanged = () => Voice.load(); } catch (e) {} }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
