// The Director: reads the whole story for genre & tone, then decides — per scene — the score, intensity,
// ambience, practical lighting, sound cues, grade and camera feel. Also casts voices.

import { SCENE_PACK } from './packs.js';
const PACK_AMB = Object.fromEntries(SCENE_PACK.map((s) => ['sc-' + s.id, s.amb]));

// ---------- genre lexicons (weight per hit) ----------
const LEX = {
  horror: /\b(blood\w*|scream\w*|screech\w*|shadow\w*|abyss|corpse|ghost\w*|devil|demon\w*|hell|nightmare\w*|terror|terrif\w*|horror|creak\w*|spindly|teeth|skull|grave\w*|rot\w*|mold\w*|hungry|chok\w*|hideous\w*|sinister|haunt\w*|hush|dread\w*|eerie|creep\w*|wrong|faceless|seeping|bones|underworld|hades|lifeless|dead|death|die[sd]?|vomit|stapled|twist\w*|monster\w*|evil|cursed?|possess\w*|whisper\w*|flicker\w*|empty|emptiness|nothing|darkness|black)\b/gi,
  thriller: /\b(gun\w*|police|detective|murder\w*|chase[sd]?|knife|kill\w*|escape\w*|heist|agent|betray\w*|hostage|bomb|threat\w*|stalk\w*|suspect\w*|alibi|crime|victim|fugitive|pursu\w*)\b/gi,
  tragedy: /\b(tears?|cr(?:y|ied|ies)|weep\w*|grief|griev\w*|loss|lost|funeral|memor(?:y|ies)|regret\w*|hospital|suicide|bankrupt\w*|divorce\w*|alone|lonely|heartache|angst|sorrow\w*|mourn\w*|goodbye|farewell|broken|limp|swollen)\b/gi,
  romance: /\b(love[sd]?|loving|kiss\w*|heart\w*|wedding|date|blush\w*|embrace\w*|darling|sweetheart|romanc\w*|beloved|hand in hand|valentine)\b/gi,
  comedy: /\b(silly|joke\w*|funny|prank\w*|oops|banana|clumsy|hilarious|tickl\w*|goofy|ridiculous|snort\w*|burp\w*)\b/gi,
  adventure: /\b(journey|quest|map|treasure|explor\w*|expedition|voyage|island|jungle|summit|discover\w*|adventure\w*|compass|ancient)\b/gi,
  fantasy: /\b(dragon\w*|wizard\w*|magic\w*|spell\w*|kingdom|castle|fairy|fairies|elf|elves|sword\w*|enchant\w*|potion\w*|prophecy|knight\w*|sorcer\w*|unicorn\w*|witch\w*)\b/gi,
  scifi: /\b(robot\w*|space\w*|planet\w*|laser\w*|alien\w*|spaceship|starship|futur\w*|galax\w*|cyber\w*|android\w*|hologram\w*|orbit\w*|warp|ai)\b/gi,
  kids: /\b(bunny|bunnies|puppy|puppies|kitten\w*|teddy|once upon a time|best friends?|rainbow\w*|candy|cupcake\w*|playground|giggl\w*|lollipop|toys?|princess|birthday)\b/gi,
  action: /\b(fight\w*|punch\w*|explo\w*|battle\w*|crash\w*|attack\w*|smash\w*|charge[sd]?|blast\w*|duel\w*|strik\w*|war|army)\b/gi,
  noir: /\b(cigarette|smoke|rain-soaked|dame|whiskey|private eye|precinct|neon sign|fedora|trench ?coat)\b/gi,
};
const W8 = { horror: 1, thriller: 1.2, tragedy: 1.1, romance: 1.2, comedy: 1.4, adventure: 1.1, fantasy: 1.2, scifi: 1.2, kids: 1.3, action: 1, noir: 1.6 };

export const GENRES = [
  { id: 'auto', name: 'Auto-detect' }, { id: 'horror', name: 'Horror' }, { id: 'thriller', name: 'Thriller' }, { id: 'tragedy', name: 'Drama' },
  { id: 'romance', name: 'Romance' }, { id: 'comedy', name: 'Comedy' }, { id: 'adventure', name: 'Adventure' }, { id: 'fantasy', name: 'Fantasy' },
  { id: 'scifi', name: 'Sci-fi' }, { id: 'kids', name: 'Kids / bedtime' }, { id: 'action', name: 'Action' }, { id: 'noir', name: 'Noir' },
];

// ---------- musical world: the setting decides the band, the scene decides the mood ----------
const FLAVOR_LEX = [
  ['christmas', /\b(christmas|santa|reindeer|sleigh|snowman|elves|xmas|presents under|north pole|mistletoe|jingle)\b/gi, 1.6],
  ['spooky', /\b(halloween|pumpkin|witch\w*|zombie\w*|vampire\w*|mummy|mummies|skeleton\w*|werewol\w*|haunted|spooky|trick or treat|cauldron|bats?)\b/gi, 1.2],
  ['pirate', /\b(pirate\w*|ship|sail\w*|ocean|sea|island|captain|treasure|parrot|plank|harbou?r|waves?|mermaid\w*|anchor)\b/gi, 1],
  ['western', /\b(cowboy\w*|sheriff|saloon|desert|ranch|horse\w*|outlaw\w*|wild west|canyon|cactus|lasso|frontier)\b/gi, 1.2],
  ['eastern', /\b(samurai|ninja\w*|dojo|japan\w*|kimono|shogun|katana|temple|bamboo|cherry blossom|sensei|monk)\b/gi, 1.3],
  ['medieval', /\b(knight\w*|castle|king|queen|princess|prince|kingdom|tavern|dragon\w*|sword\w*|quest|wizard\w*|village|throne|squire)\b/gi, 0.9],
  ['fairytale', /\b(fairy|fairies|unicorn\w*|magic\w*|enchant\w*|wish\w*|sparkl\w*|once upon a time|spell|wand|pixie)\b/gi, 1.1],
  ['space', /\b(space\w*|planet\w*|alien\w*|rocket\w*|astronaut\w*|galax\w*|star\s?ship|orbit\w*|moon base|robot\w*|laser\w*)\b/gi, 1.1],
  ['sports', /\b(game|match|race|score\w*|goal|team|coach|stadium|championship|ball|trophy|tournament|win(?:ning|s)?|finish line)\b/gi, 0.9],
  ['city', /\b(city|office|cafe|coffee|apartment|subway|street|traffic|phone|laptop|boss|meeting|downtown|work)\b/gi, 0.7],
  ['kids', /\b(puppy|kitten|teddy|toys?|birthday|cupcake|playground|school|homework|best friend|bunny|balloon|lollipop|crayon)\b/gi, 1],
  ['desert', /\b(desert|dunes?|oasis|camels?|sultan|bazaar|genie|lamp|caravan|pyramid\w*|pharaoh|sands?)\b/gi, 1.2],
  ['celtic', /\b(highlands?|clan|moors?|bagpipes?|druid\w*|leprechaun\w*|ireland|scotland|glen|loch)\b/gi, 1.4],
  ['spy', /\b(spy|spies|agent\w*|mission|secret|heist|vault|steal\w*|thief|thieves|undercover|briefcase|laser grid)\b/gi, 1],
  ['cyber', /\b(cyber\w*|hacker\w*|neon|android\w*|hologram\w*|implant\w*|megacity|virtual|matrix)\b/gi, 1.2],
  ['nature', /\b(forest|woods|river|lake|mountain\w*|meadow|garden|farm|flowers?|birds?|sunrise|camping|trail)\b/gi, 0.7],
];
// theme per scene mood for each musical world
const FLAVOR_SCORE = {
  christmas: { calm: 'christmas', normal: 'christmas', happy: 'christmas', tense: 'mystery', action: 'chase', sad: 'heartfelt' },
  spooky: { calm: 'spooky', normal: 'spooky', happy: 'spooky', tense: 'suspense', action: 'chase', sad: 'musicbox' },
  pirate: { calm: 'seafaring', normal: 'seafaring', happy: 'seafaring', tense: 'suspense', action: 'swashbuckle', sad: 'melancholy' },
  western: { calm: 'western', normal: 'western', happy: 'western', tense: 'standoff', action: 'action', sad: 'melancholy' },
  eastern: { calm: 'eastern', normal: 'eastern', happy: 'eastern', tense: 'suspense', action: 'taiko', sad: 'melancholy' },
  medieval: { calm: 'medieval', normal: 'medieval', happy: 'medieval', tense: 'mystery', action: 'battle', sad: 'tragic' },
  fairytale: { calm: 'magicforest', normal: 'fairytale', happy: 'whimsy', tense: 'mystery', action: 'heroic', sad: 'heartfelt' },
  space: { calm: 'cosmic', normal: 'cosmic', happy: 'synthwave', tense: 'suspense', action: 'synthwave', sad: 'melancholy' },
  sports: { calm: 'inspire', normal: 'hype', happy: 'hype', tense: 'suspense', action: 'hype', sad: 'heartfelt' },
  city: { calm: 'lofi', normal: 'lofi', happy: 'happy', tense: 'suspense', action: 'action', sad: 'melancholy' },
  kids: { calm: 'storytime', normal: 'bouncy', happy: 'bouncy', tense: 'sneaky', action: 'chase', sad: 'tender' },
  desert: { calm: 'arabian', normal: 'arabian', happy: 'arabian', tense: 'suspense', action: 'battle', sad: 'melancholy' },
  celtic: { calm: 'celtic', normal: 'celtic', happy: 'celtic', tense: 'mystery', action: 'heroic', sad: 'heartfelt' },
  spy: { calm: 'spy', normal: 'spy', happy: 'heist', tense: 'spy', action: 'action', sad: 'nocturne' },
  cyber: { calm: 'cyber', normal: 'cyber', happy: 'synthwave', tense: 'cyber', action: 'hype', sad: 'dreamy' },
  nature: { calm: 'sunrise', normal: 'inspire', happy: 'adventure', tense: 'mystery', action: 'adventure', sad: 'cinepiano' },
};
function detectFlavor(text) {
  const words = Math.max(1, (text.match(/\b\w+\b/g) || []).length);
  let best = null, bs = 0.9;
  for (const [id, re, w] of FLAVOR_LEX) { const s = ((text.match(re) || []).length / words) * 100 * w; if (s > bs) { best = id; bs = s; } }
  return best;
}

export function analyzeStory(text, override) {
  const words = Math.max(1, (text.match(/\b\w+\b/g) || []).length);
  const score = {};
  for (const [g, re] of Object.entries(LEX)) score[g] = ((text.match(re) || []).length / words) * 100 * W8[g];
  // a lot of giggling in a dark story is creepy, not cute
  if (score.horror > 2.2) { score.kids *= 0.25; score.comedy *= 0.2; score.romance *= 0.4; }
  const ranked = Object.entries(score).sort((a, b) => b[1] - a[1]);
  let genre = ranked[0][1] > 0.6 ? ranked[0][0] : 'adventure';
  if (override && override !== 'auto') genre = override;
  const secondary = ranked.find(([g]) => g !== genre)?.[0] || null;
  const firstPerson = ((text.match(/\b(I|me|my|myself)\b/g) || []).length / words) > 0.025;
  const darkness = Math.min(1, (score.horror * 0.18 + score.thriller * 0.12 + score.tragedy * 0.1));
  const P = GENRE_PRESET[genre] || GENRE_PRESET.adventure;
  const flavor = darkness > 0.5 && genre !== 'kids' ? null : detectFlavor(text);
  return { genre, secondary, score, firstPerson, darkness, flavor, ...P };
}

// What each genre implies for the film as a whole
const GENRE_PRESET = {
  horror: { look: 'cinematic', filter: 'horror', captionStyle: 'cinema', bubbleStyle: 'whisper', time: 'night', palette: 'cold', camera: 'handheld', pace: 1.04, transition: 'fade', narratorVoice: 'narrator-dark' },
  thriller: { look: 'cinematic', filter: 'cinematic', captionStyle: 'cinema', bubbleStyle: 'glass', time: 'night', palette: 'teal', camera: 'handheld', pace: 1, transition: 'cut', narratorVoice: 'narrator-male' },
  tragedy: { look: 'soft3d', filter: 'vintage', captionStyle: 'cinema', bubbleStyle: 'glass', time: null, palette: 'muted', camera: 'dolly', pace: 1.06, transition: 'dissolve', narratorVoice: 'narrator-soft' },
  romance: { look: 'soft3d', filter: 'golden', captionStyle: 'elegant', bubbleStyle: 'soft', time: 'sunset', palette: 'warm', camera: 'dolly', pace: 1.02, transition: 'dissolve', narratorVoice: 'narrator-soft' },
  comedy: { look: 'cartoon', filter: 'none', captionStyle: 'pop', bubbleStyle: 'round', time: 'day', palette: 'bright', camera: 'snappy', pace: 0.86, transition: 'iris', narratorVoice: 'narrator-bright' },
  adventure: { look: 'anime', filter: 'none', captionStyle: 'subtitle', bubbleStyle: 'round', time: null, palette: 'vivid', camera: 'sweeping', pace: 0.94, transition: 'wipe', narratorVoice: 'narrator' },
  fantasy: { look: 'anime', filter: 'none', captionStyle: 'storybook', bubbleStyle: 'soft', time: null, palette: 'vivid', camera: 'sweeping', pace: 0.96, transition: 'dissolve', narratorVoice: 'narrator' },
  scifi: { look: 'neon', filter: 'cool', captionStyle: 'terminal', bubbleStyle: 'neon', time: 'night', palette: 'cyber', camera: 'sweeping', pace: 1, transition: 'glitch', narratorVoice: 'narrator-male' },
  kids: { look: 'cartoon', filter: 'none', captionStyle: 'storybook', bubbleStyle: 'round', time: 'day', palette: 'bright', camera: 'gentle', pace: 0.95, transition: 'iris', narratorVoice: 'narrator-bright' },
  action: { look: 'anime', filter: 'cinematic', captionStyle: 'bold', bubbleStyle: 'shout', time: null, palette: 'vivid', camera: 'snappy', pace: 0.84, transition: 'whip', narratorVoice: 'narrator-epic' },
  noir: { look: 'noir', filter: 'none', captionStyle: 'typewriter', bubbleStyle: 'noir', time: 'night', palette: 'mono', camera: 'dolly', pace: 1.02, transition: 'blinds', narratorVoice: 'narrator-dark' },
};

// ---------- per-scene direction ----------
const INTENSE = /\b(scream\w*|screech\w*|explod\w*|shatter\w*|blood\w*|suddenly|lunged?|crash\w*|broke|snap|fell|fall\w*|lurched|run|ran|chase\w*|attack\w*|kill\w*|died|dead|horn|choke[ds]?|buckled|alarm|stab\w*|shot|bang|boom)\b/gi;
const CALM = /\b(quiet\w*|soft\w*|gentl\w*|calm\w*|still|slowly|peace\w*|warm\w*|smil\w*|rest\w*|sleep\w*|breath\w*)\b/gi;
const SAD = /\b(tears?|cr(?:y|ied|ies)|weep\w*|grief|lost|loss|alone|lonely|mother|wife|daughter|remember\w*|memor\w*|limp|lifeless|dead mother|goodbye)\b/gi;
const HAPPY = /\b(laugh\w*|cheer\w*|danc\w*|celebrat\w*|joy\w*|happy|fun|party|hooray|delight\w*)\b/gi;

export const SCORE_FOR = {
  horror: (x) => (x.memory ? 'musicbox' : x.intensity > 0.72 ? 'terror' : x.intensity > 0.42 ? 'suspense' : 'dread'),
  thriller: (x) => (x.intensity > 0.65 ? 'action' : x.intensity > 0.35 ? 'suspense' : x.sad > 0.35 ? 'nocturne' : 'spy'),
  tragedy: (x) => (x.intensity > 0.6 ? 'tragic' : x.sad > 0.3 ? 'cinepiano' : x.calm > 0.3 ? 'nocturne' : 'tender'),
  romance: (x) => (x.sad > 0.4 ? 'cinepiano' : x.calm > 0.4 ? 'nocturne' : 'romance'),
  comedy: (x) => (x.intensity > 0.6 ? 'chase' : 'playful'),
  adventure: (x) => (x.intensity > 0.78 ? 'battle' : x.intensity > 0.6 ? 'epic' : x.sad > 0.35 ? 'cinepiano' : x.happy > 0.3 ? 'triumph' : x.calm > 0.35 ? 'sunrise' : 'adventure'),
  fantasy: (x) => (x.intensity > 0.75 ? 'battle' : x.intensity > 0.6 ? 'epic' : x.sad > 0.35 ? 'heartfelt' : x.calm > 0.35 ? 'magicforest' : 'wonder'),
  scifi: (x) => (x.intensity > 0.6 ? 'cyber' : x.sad > 0.35 ? 'dreamy' : x.intensity > 0.4 ? 'synthwave' : 'cosmic'),
  kids: (x) => (x.sad > 0.4 ? 'tender' : x.calm > 0.4 ? 'lullaby' : x.intensity > 0.55 ? 'bouncy' : x.happy > 0.3 ? 'whimsy' : 'storytime'),
  action: (x) => (x.intensity > 0.45 ? 'action' : 'epic'),
  noir: (x) => (x.intensity > 0.6 ? 'suspense' : 'noir'),
};

const AMBIENCE_BY_LOC = {
  bathroom: 'roomtone', hallway: 'oldhouse', subway: 'subway', traincar: 'traincar', void: 'void', alley: 'citynight', hospital: 'hospital',
  forest: 'forest', darkforest: 'nightwoods', sunlit_forest: 'forest', misty_forest_bridge: 'nightwoods', meadow: 'meadow', wildflower_meadow: 'meadow', park: 'meadow',
  beach: 'waves', tropical_beach: 'waves', ocean: 'waves', underwater: 'underwater', underwater_ruins: 'underwater', city: 'city', sunset_city: 'city', neon_cyberpunk_city: 'citynight', futuristic_city: 'citynight',
  cave: 'cave', crystal_cave: 'cave', space: 'space', spiral_galaxy: 'space', space_station: 'spacestation', alien_planet: 'wind', snow: 'wind', snowy_cabin: 'fireplace', aurora_cabin: 'wind',
  desert: 'wind', desert_canyon: 'wind', grand_canyon: 'wind', mountains: 'wind', alpine_mountains: 'wind', volcanic_landscape: 'lava', moonlit_swamp: 'swamp',
  castle: 'castle', throne: 'castle', gothic_cathedral: 'cathedral', hilltop_fortress: 'wind', classroom: 'roomtone', office: 'office', lab: 'hospital', kitchen: 'roomtone', bedroom: 'roomtone', livingroom: 'roomtone',
  jungle_ruins: 'jungle', jungle_waterfall: 'waterfall', mountain_lake: 'lake', zen_garden: 'garden', cherry_blossom_pagoda: 'garden', farm: 'meadow', village: 'meadow', stage: 'roomtone',
};

// Sound cues found in narration (fired when that line is spoken)
const SFX_CUES = [
  [/\b(shatter\w*|lights exploded|glass broke|smash\w* (?:glass|window|mirror))\b/i, 'shatter'],
  [/\b(creak\w*|hinges?)\b/i, 'creak'],
  [/\bdoor (?:opened|swung open|creaked open|opens)\b/i, 'creak'],
  [/\b(slam\w*)\b/i, 'slam'],
  [/\b(clock|tick\w*)\b/i, 'tick'],
  [/\b(heart (?:pounded|raced|hammered)|heartbeat|pulse)\b/i, 'heartbeat'],
  [/\b(whisper\w*|hush)\b/i, 'whisper'],
  [/\b(scream\w*|screech\w*|shriek\w*|wail\w*)\b/i, 'scream'],
  [/\b(snap|crack\w*|broke (?:onto|on|in)|bones?)\b/i, 'snap'],
  [/\b(horn)\b/i, 'trainhorn'],
  [/\b(train (?:came|arriv\w*|approach\w*|roar\w*)|lights tearing through the tunnel|triangle of lights)\b/i, 'trainrush'],
  [/\b(fell|crash\w* into|collapsed|thud)\b/i, 'thud'],
  [/\b(flicker\w*|buzz\w*|hiss)\b/i, 'buzz'],
  [/\b(knock\w*)\b/i, 'knock'],
  [/\b(footsteps?|stepped|steps)\b/i, 'step'],
  [/\b(gunshot|shot|fired)\b/i, 'gunshot'],
  [/\b(thunder\w*)\b/i, 'thunder'],
  [/\b(giggl\w*|laugh\w*)\b/i, 'giggle'],
  [/\b(alarm|siren)\b/i, 'alarm'],
  [/\b(choke[sd]?|gasp\w*)\b/i, 'gasp'],
  [/\b(drip\w*|seep\w*)\b/i, 'drip'],
  [/\b(echo\w*)\b/i, 'echo'],
  [/^\s*(\d+)\s*(?:\.\.\.|…)/, 'count'],
];

export function directScene(scene, story, i, n) {
  const txt = (scene.text || []).join(' ');
  const words = Math.max(8, (txt.match(/\b\w+\b/g) || []).length);
  const k = (re) => Math.min(1, ((txt.match(re) || []).length / words) * 14);
  const arc = n > 2 ? i / (n - 1) : 0.5; // rising action toward the 80% mark
  const arcBoost = Math.max(0, 1 - Math.abs(arc - 0.82) * 2.6) * 0.25;
  const motions = (scene.beats || []).map((b) => b.motion).join(' ');
  const actionBoost = /\b(punch|kick|slash|run|fall|roar|shout)\b/.test(motions) ? 0.15 : 0;
  let intensity = Math.min(1, 0.18 + k(INTENSE) * 0.9 + arcBoost + actionBoost + (scene.cue === 'sudden' ? 0.2 : 0));
  const x = { intensity, sad: k(SAD), calm: k(CALM), happy: k(HAPPY), memory: !!scene.flashback };
  let music = (SCORE_FOR[story.genre] || SCORE_FOR.adventure)(x);
  // a recognisable musical world (pirates, the wild west, Christmas, space…) scores the film in its own colours
  const F = story.flavor && FLAVOR_SCORE[story.flavor];
  if (F && !x.memory && !['horror', 'thriller', 'noir'].includes(story.genre)) {
    const mood = x.intensity > 0.72 ? 'action' : x.intensity > 0.5 ? 'tense' : x.sad > 0.35 ? 'sad' : x.happy > 0.3 ? 'happy' : x.calm > 0.35 ? 'calm' : 'normal';
    music = F[mood] || music;
  }
  if (i === n - 1 && x.intensity < 0.6 && x.sad < 0.4 && !['horror', 'thriller', 'noir', 'tragedy'].includes(story.genre)) music = F ? F.happy : x.intensity > 0.4 ? 'victory' : 'hope';
  // lighting
  let light = null;
  if (/\b(lights? (?:exploded|went out|died|shattered)|darkness swallowed|plunged into darkness|pitch[- ]black|black abyss)\b/i.test(txt)) light = 'blackout';
  else if (/\b(flicker\w*|buzz\w*|strobe)\b/i.test(txt)) light = 'flicker';
  else if (story.darkness > 0.45) light = 'dark';
  if (/\b(train|headlights?|triangle of lights)\b/i.test(txt) && /\b(lights?|horn|tearing|approach\w*|came|arriv\w*)\b/i.test(txt)) scene.trainCue = true;
  // grade
  let filter = scene.flashback ? (story.genre === 'horror' ? 'vintage' : 'flashback') : story.filter || 'none';
  if (story.genre === 'horror' && x.intensity > 0.7) filter = 'horror';
  return { music, intensity: Math.round(intensity * 100) / 100, light, filter, ambience: null, camera: story.camera };
}

export function ambienceFor(preset, bg = {}) {
  if (bg.weather === 'rain' || bg.weather === 'storm') return 'rain';
  if (bg.weather === 'blizzard' || bg.weather === 'wind') return 'wind';
  const a = AMBIENCE_BY_LOC[preset] || PACK_AMB[preset] || 'roomtone';
  if (a === 'forest' && bg.time === 'night') return 'nightwoods';
  if (a === 'meadow' && bg.time === 'night') return 'crickets';
  return a;
}

// [{ name, at }] where `at` is how far through the line (0..1) the sound lands
export function sfxCues(line) {
  const out = [];
  const L = String(line);
  for (const [re, s] of SFX_CUES) { const m = L.match(re); if (m && !out.some((o) => o.name === s)) out.push({ name: s, at: Math.min(0.95, (m.index || 0) / Math.max(1, L.length)) }); }
  return out.slice(0, 3);
}

// Narration timing — kept in one place so captions, timeline and speech agree.
export const NARRATION_WPS = 2.8;
export function speechDur(text, rate = 1) {
  const w = (String(text).match(/[\w']+/g) || []).length;
  const pauses = (String(text).match(/[,;:—–-]|\.\.\.|…/g) || []).length * 0.14;
  return Math.max(1, w / (NARRATION_WPS * rate) + pauses + 0.22);
}

// ---------- voice casting ----------
export const VOICE_PRESETS = [
  { id: 'auto', name: 'Auto' },
  { id: 'narrator', name: 'Narrator — warm storyteller', pitch: 0.95, rate: 0.95, gender: 'm' },
  { id: 'narrator-dark', name: 'Narrator — low & ominous', pitch: 0.72, rate: 0.84, gender: 'm' },
  { id: 'narrator-soft', name: 'Narrator — soft & intimate', pitch: 1.02, rate: 0.9, gender: 'f' },
  { id: 'narrator-bright', name: 'Narrator — bright storybook', pitch: 1.12, rate: 1, gender: 'f' },
  { id: 'man', name: 'Man — natural', pitch: 0.92, rate: 1, gender: 'm' },
  { id: 'deep', name: 'Man — deep', pitch: 0.62, rate: 0.9, gender: 'm' },
  { id: 'woman', name: 'Woman — natural', pitch: 1.12, rate: 1, gender: 'f' },
  { id: 'warm-woman', name: 'Woman — warm', pitch: 1.0, rate: 0.94, gender: 'f' },
  { id: 'child', name: 'Child', pitch: 1.6, rate: 1.06, gender: 'f' },
  { id: 'boy', name: 'Young boy', pitch: 1.45, rate: 1.06, gender: 'm' },
  { id: 'old', name: 'Elderly', pitch: 0.7, rate: 0.82, gender: 'm' },
  { id: 'old-woman', name: 'Elderly woman', pitch: 0.95, rate: 0.82, gender: 'f' },
  { id: 'eerie', name: 'Eerie girl (slow, high)', pitch: 1.7, rate: 0.82, gender: 'f' },
  { id: 'demon', name: 'Demon / shadow', pitch: 0.1, rate: 0.72, gender: 'm' },
  { id: 'robot', name: 'Robot', pitch: 0.5, rate: 1.05, gender: 'm' },
  { id: 'villain', name: 'Villain — slow & smooth', pitch: 0.6, rate: 0.86, gender: 'm' },
  { id: 'hero', name: 'Hero — bold', pitch: 0.9, rate: 1.04, gender: 'm' },
  { id: 'fast', name: 'Fast talker', pitch: 1.05, rate: 1.3, gender: 'm' },
  { id: 'narrator-warm', name: 'Narrator — warm & friendly', pitch: 1.05, rate: 1, gender: 'f' },
  { id: 'narrator-epic', name: 'Narrator — epic trailer', pitch: 0.7, rate: 0.92, gender: 'm' },
  { id: 'narrator-kids', name: 'Narrator — kids TV', pitch: 1.2, rate: 1.04, gender: 'f' },
  { id: 'man-deep', name: 'Man — deep (alt)', pitch: 0.72, rate: 0.98, gender: 'm' },
  { id: 'dad', name: 'Dad', pitch: 0.9, rate: 1, gender: 'm' }, { id: 'mom', name: 'Mom', pitch: 1.1, rate: 1, gender: 'f' },
  { id: 'girl', name: 'Young girl', pitch: 1.6, rate: 1.06, gender: 'f' }, { id: 'baby', name: 'Toddler', pitch: 1.8, rate: 1.05, gender: 'f' },
  { id: 'teen-m', name: 'Teen boy', pitch: 1.12, rate: 1.06, gender: 'm' }, { id: 'teen-f', name: 'Teen girl', pitch: 1.3, rate: 1.06, gender: 'f' },
  { id: 'hero-f', name: 'Heroine — bold', pitch: 1.05, rate: 1.03, gender: 'f' }, { id: 'witch', name: 'Witch', pitch: 1.2, rate: 0.9, gender: 'f' },
  { id: 'pirate', name: 'Pirate', pitch: 0.75, rate: 1.02, gender: 'm' }, { id: 'king', name: 'King', pitch: 0.72, rate: 0.92, gender: 'm' },
  { id: 'queen', name: 'Queen', pitch: 1.0, rate: 0.94, gender: 'f' }, { id: 'princess', name: 'Princess', pitch: 1.3, rate: 1.02, gender: 'f' },
  { id: 'alien', name: 'Alien', pitch: 1.6, rate: 1.1, gender: 'm' }, { id: 'zombie', name: 'Zombie', pitch: 0.3, rate: 0.7, gender: 'm' },
  { id: 'skeleton', name: 'Skeleton', pitch: 1.2, rate: 1.05, gender: 'm' }, { id: 'beast', name: 'Beast', pitch: 0.2, rate: 0.85, gender: 'm' },
  { id: 'monster', name: 'Monster', pitch: 0.25, rate: 0.8, gender: 'm' }, { id: 'dragon', name: 'Dragon', pitch: 0.2, rate: 0.85, gender: 'm' },
  { id: 'dragon-small', name: 'Little dragon', pitch: 1.4, rate: 1.05, gender: 'm' }, { id: 'fairy', name: 'Fairy', pitch: 1.9, rate: 1.1, gender: 'f' },
  { id: 'ogre', name: 'Ogre', pitch: 0.35, rate: 0.9, gender: 'm' }, { id: 'santa', name: 'Santa', pitch: 0.7, rate: 0.92, gender: 'm' },
  { id: 'noir', name: 'Noir detective', pitch: 0.7, rate: 0.95, gender: 'm' },
];
export const VOICE_BY_ID = Object.fromEntries(VOICE_PRESETS.map((v) => [v.id, v]));

export function presetForCast(c) {
  const d = c.data || {}; const id = c.charId || '';
  if (d.voice && d.voice.preset && d.voice.preset !== 'auto') return d.voice.preset;
  if (d.silhouette || /shadow|demon|devil/.test(id)) return 'demon';
  if (id === 'pale') return 'eerie';
  if (/robot|mech/.test(id)) return 'robot';
  if (/dragon/.test(id)) return 'deep';
  if (/grandpa|drifter|wizard/.test(id)) return 'old';
  if (/grandma|witch/.test(id)) return 'old-woman';
  if (/^(girl|babygirl|tomboy|fairy)$/.test(id)) return 'child';
  if (/^(boy|babyboy|soccer)$/.test(id)) return 'boy';
  if (/king|knight|viking|superhero|samurai/.test(id)) return 'hero';
  if (c.key === 'narrator' || id === 'narrator') return 'narrator';
  return d.gender === 'f' ? 'woman' : 'man';
}
