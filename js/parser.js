// Rule-based story understanding: turns plain prose into cast, scenes and timed animation beats.
import { CHARACTERS } from './characters.js';
import { LOCATIONS, EFFECTS, LOC_BY_ID } from './world.js';
import { uid, clone, clamp } from './util.js';
import { autoDuration } from './engine.js';
import { tightenScene } from './pacing.js';
import { analyzeStory, directScene, ambienceFor, sfxCues, speechDur } from './director.js';

// ---------- vocabulary ----------
function forms(w) {
  if (w.includes(' ')) { const [h, ...r] = w.split(' '); return forms(h).map((f) => [f, ...r].join(' ')); }
  const out = [w];
  if (/[^aeiou]y$/.test(w)) out.push(w.slice(0, -1) + 'ies', w.slice(0, -1) + 'ied', w + 'ing');
  else if (/e$/.test(w)) out.push(w + 's', w + 'd', w.slice(0, -1) + 'ing');
  else if (/(s|sh|ch|x|z)$/.test(w)) out.push(w + 'es', w + 'ed', w + 'ing');
  else if (/^[^aeiou]*[aeiou][bdgmnprt]$/.test(w) && w.length <= 4) out.push(w + 's', w + w.slice(-1) + 'ed', w + w.slice(-1) + 'ing');
  else out.push(w + 's', w + 'ed', w + 'ing');
  return out;
}
const V = (motion, words, irr = [], extra = {}) => ({ motion, words, irr, ...extra });
const VERBS = [
  V('breath', ['breathe fire', 'spit fire', 'blast fire', 'shoot fire'], ['breathed fire', 'breathes fire', 'breathing fire', 'spat fire']),
  V('draw', [], [], { re: /\b(draw|drew|draws|drawn|drawing|pull(?:s|ed|ing)? out|unsheathe[sd]?|unsheathing|raise[sd]?|raising|grab(?:s|bed|bing)?|lift(?:s|ed|ing)?|ready|readies|readied|brandish(?:es|ed|ing)?)\s+(?:his|her|their|my|a|the|its)\s+(?:mighty\s+|trusty\s+|shining\s+|magic\s+)?(sword|blade|weapon|sabre|saber|katana)\b/i }),
  V('exit', ['run away', 'walk away', 'fly away', 'go away', 'go home', 'leave', 'exit', 'disappear', 'vanish', 'flee', 'escape', 'depart', 'head home', 'storm off', 'walk off', 'run off'], ['ran away', 'flew away', 'went away', 'went home', 'left', 'fled', 'gone', 'stormed off', 'ran off']),
  V('enter', ['come in', 'come out', 'walk in', 'step out', 'show up', 'pop up', 'burst in', 'appear', 'emerge', 'arrive', 'enter', 'join', 'materialize', 'land'], ['came in', 'came out', 'showed up', 'popped up', 'burst', 'bursts', 'rose', 'rises', 'arose', 'emerging', 'came along']),
  V('lie', ['lie down', 'lay down'], ['lying down', 'lies down', 'lays down', 'laid down']),
  V('shout', ['cry out', 'call out', 'shout', 'yell', 'scream', 'exclaim', 'bellow', 'command', 'demand', 'warn', 'shriek'], ['cried out', 'cries out', 'called out']),
  V('turn', ['turn around', 'turn back', 'look back', 'glance back', 'spin around', 'turn', 'spin', 'whirl'], ['spun', 'spun around', 'turned around', 'turns around']),
  V('pickup', ['pick up', 'grab', 'take', 'lift', 'collect', 'gather', 'snatch'], ['took', 'picked up', 'picks up', 'picking up', 'grabbed']),
  V('sleep', ['fall asleep', 'sleep', 'nap', 'doze', 'snooze'], ['slept', 'asleep', 'fell asleep', 'falls asleep', 'dozed off']),
  V('walk', ['walk', 'stroll', 'wander', 'march', 'step', 'head', 'approach', 'travel', 'go', 'come', 'move', 'trudge', 'pace', 'hike', 'proceed', 'return', 'follow', 'journey', 'explore', 'cross', 'venture', 'wade', 'stride', 'limp', 'roam'], ['went', 'goes', 'came', 'comes', 'led', 'stepped', 'stepping', 'strode']),
  V('run', ['run', 'rush', 'dash', 'sprint', 'race', 'hurry', 'chase', 'charge', 'bolt', 'scurry', 'gallop', 'zoom', 'lunge'], ['ran', 'running', 'runs']),
  V('sneak', ['sneak', 'creep', 'tiptoe', 'crawl', 'prowl', 'hide', 'lurk'], ['snuck', 'crept', 'hid', 'hidden', 'hiding']),
  V('jump', ['jump', 'leap', 'hop', 'bounce', 'spring', 'vault', 'dive'], ['leapt', 'sprang', 'hopped', 'hopping', 'dove']),
  V('fly', ['fly', 'soar', 'glide', 'swoop', 'float', 'hover', 'flap'], ['flew', 'flies', 'flying', 'flown']),
  V('sit', ['sit', 'perch', 'settle'], ['sat', 'sitting', 'sits', 'sat down']),
  V('kneel', ['kneel', 'crouch', 'duck', 'buckle', 'sink to', 'drop to'], ['knelt', 'sank']),
  V('wave', ['wave', 'greet', 'salute'], []),
  V('talk', ['say', 'talk', 'speak', 'tell', 'ask', 'reply', 'answer', 'explain', 'whisper', 'chat', 'discuss', 'announce', 'declare', 'mutter', 'respond', 'introduce', 'argue', 'sing', 'read', 'teach', 'present', 'describe', 'joke', 'promise', 'beg', 'plead'], ['said', 'spoke', 'told', 'spoken', 'says', 'sang', 'sung']),
  V('laugh', ['laugh', 'giggle', 'chuckle', 'cackle', 'snicker'], []),
  V('cry', ['cry', 'sob', 'weep', 'tear up', 'whimper'], ['wept']),
  V('cheer', ['cheer', 'celebrate', 'rejoice', 'win', 'triumph'], ['won']),
  V('dance', ['dance', 'boogie', 'twirl', 'party', 'groove'], []),
  V('clap', ['clap', 'applaud'], ['clapped', 'clapping']),
  V('point', ['point', 'gesture', 'indicate', 'reach out', 'reach for', 'reach'], ['reached out']),
  V('think', ['think', 'wonder', 'ponder', 'consider', 'imagine', 'plan', 'decide', 'realize', 'realise', 'figure', 'study', 'learn'], ['thought']),
  V('nod', ['nod'], ['nodded', 'nodding']),
  V('shrug', ['shrug'], ['shrugged', 'shrugging']),
  V('bow', ['bow', 'curtsy'], ['curtsied']),
  V('hug', ['hug', 'embrace', 'cuddle', 'hold'], ['hugged', 'hugging', 'held']),
  V('scared', ['tremble', 'shiver', 'shake', 'cower', 'panic', 'freeze', 'quiver', 'flinch', 'recoil', 'reel', 'choke', 'gasp', 'cringe', 'shudder', 'back away'], ['froze', 'frozen', 'shook', 'backed away']),
  V('look', ['lean in', 'lean forward', 'lean', 'look', 'see', 'notice', 'spot', 'discover', 'hear', 'find', 'stare', 'watch', 'glance', 'observe', 'sense', 'smell', 'peek', 'gaze', 'meet', 'face'], ['saw', 'seen', 'heard', 'found', 'met', 'sees']),
  V('punch', ['punch', 'hit', 'strike', 'attack', 'fight', 'battle', 'smack', 'wrestle', 'tackle', 'box', 'bash'], ['struck', 'fought', 'hits']),
  V('kick', ['kick'], []),
  V('slash', ['slash', 'swing', 'stab', 'slice', 'parry', 'duel', 'fence'], ['swung']),
  V('block', ['block', 'defend', 'shield', 'protect', 'guard', 'dodge'], []),
  V('roar', ['roar', 'growl', 'snarl', 'howl', 'rumble', 'screech', 'hiss', 'bark', 'meow', 'purr'], []),
  V('cast', ['cast', 'conjure', 'enchant', 'summon', 'zap', 'transform', 'heal', 'curse'], ['casts', 'casting']),
  V('fall', ['fall', 'trip', 'stumble', 'collapse', 'faint', 'tumble', 'slip', 'die', 'lurch', 'crash into'], ['fell', 'fallen', 'died', 'dies', 'dying', 'crashed into']),
  V('push', ['push', 'shove', 'pull', 'drag'], []),
  V('climb', ['climb', 'scale', 'clamber'], []),
  V('swim', ['swim'], ['swam', 'swims', 'swimming']),
  V('eat', ['eat', 'drink', 'cook', 'bake', 'taste'], ['ate', 'eaten', 'drank', 'drunk']),
  V('smile', ['smile', 'grin', 'beam'], ['grinned', 'grinning']),
].map((v) => ({ ...v, re: v.re || new RegExp('\\b(' + [...new Set([...v.words.flatMap(forms), ...v.irr])].sort((a, b) => b.length - a.length).map((s) => s.replace(/ /g, '\\s+')).join('|') + ')\\b', 'gi') }));
for (const v of VERBS) if (!v.re.global) v.re = new RegExp(v.re.source, 'gi');

const MOTION_DUR = { walk: 2.4, run: 1.6, sneak: 3, jump: 1.1, fly: 2.5, sit: 1.2, kneel: 1.2, lie: 1.4, sleep: 2.6, turn: 0.7, wave: 1.8, talk: 2, shout: 1.8, laugh: 2, cry: 2.5, cheer: 2, dance: 3, clap: 2, point: 1.5, think: 2.2, nod: 1.2, shrug: 1.2, bow: 1.6, hug: 1.6, scared: 1.8, look: 1.1, surprised: 1, punch: 1.6, kick: 0.9, slash: 1.6, block: 1, roar: 2, cast: 1.6, fall: 1.4, pickup: 1.4, push: 2, climb: 2, swim: 3, draw: 1.3, enter: 2.2, exit: 2.2, breath: 2, eat: 1.6, smile: 1.2, idle: 1.4 };

const EMOTIONS = [
  { re: /\b(afraid|scared|terrified|frightened|fearful|nervous|panicked|horrified|worried|anxious)\b/i, expr: 'scared', motion: 'scared' },
  { re: /\b(happy|joyful|glad|delighted|excited|thrilled|cheerful|pleased|smiling|grinning|overjoyed|proud)\b/i, expr: 'happy' },
  { re: /\b(sad|unhappy|upset|heartbroken|miserable|lonely|gloomy|depressed|sorrowful|tearful)\b/i, expr: 'sad' },
  { re: /\b(angry|furious|mad|enraged|annoyed|grumpy|cross|livid|frustrated)\b/i, expr: 'angry' },
  { re: /\b(surprised|shocked|amazed|astonished|stunned|startled)\b/i, expr: 'surprised', motion: 'surprised' },
  { re: /\b(tired|sleepy|exhausted|drowsy|weary)\b/i, expr: 'sleepy' },
  { re: /\b(slump\w*|sagg?ed|droop\w*|hopeless|empty|numb)\b/i, expr: 'sad' },
  { re: /\b(tears? stream\w*|tears|sobb\w*)\b/i, expr: 'crying' },
  { re: /\b(fearfully|trembl\w*|shaking|shaky)\b/i, expr: 'scared' },
  { re: /\b(smirk\w*|sneer\w*)\b/i, expr: 'smug' },
  { re: /\b(in love|loving|adores?|kiss(?:es|ed)?|love[sd]?)\b/i, expr: 'love', fx: 'hearts' },
  { re: /\b(confused|puzzled|unsure|curious|wondered|wondering)\b/i, expr: 'thinking', fx: 'question' },
  { re: /\b(determined|brave|bold|fearless|confident|ready)\b/i, expr: 'determined' },
  { re: /\b(smug|sly|cunning|sneaky|mischievous)\b/i, expr: 'smug' },
];
const FX_WORDS = [
  { re: /\b(explo(?:de|des|ded|sion|sions)|boom|blast(?:ed)?|kaboom)\b/i, fx: 'explosion', shake: true },
  { re: /\b(lightning|thunder(?:bolt)?)\b/i, fx: 'lightning', shake: true, weather: 'storm' },
  { re: /\b(fire|flames?|burn(?:s|ed|ing)?|blaze|inferno)\b/i, fx: 'fire' },
  { re: /\b(smoke|dust cloud|puff)\b/i, fx: 'smoke' },
  { re: /\b(magic(?:al)?|spell|sparkl\w*|glitter\w*|glow\w*|shimmer\w*|enchant\w*|wish)\b/i, fx: 'sparkle' },
  { re: /\b(music|song|sing(?:s|ing)?|sang|melody|tune)\b/i, fx: 'notes' },
  { re: /\b(confetti|party|celebrat\w*|fireworks|hooray)\b/i, fx: 'confetti' },
  { re: /\b(dizzy|knocked out|seeing stars)\b/i, fx: 'dizzy' },
  { re: /\b(rainbow)\b/i, fx: 'rainbow' },
  { re: /\b(noise|sound|crash|bang|thud|creak)\b/i, fx: 'question' },
  { re: /\b(teleport\w*|vanish\w*|disappear\w*|blinked away)\b/i, fx: 'teleport' },
  { re: /\b(heal(?:s|ed|ing)?|cured?|restored)\b/i, fx: 'heal' },
  { re: /\b(portal|vortex|whirlpool|wormhole)\b/i, fx: 'vortex' },
  { re: /\b(fireworks?)\b/i, fx: 'fireworks' },
  { re: /\b(laser|beam|ray of light|energy blast)\b/i, fx: 'beam' },
  { re: /\b(meteor|comet|shooting star)\b/i, fx: 'meteor', shake: true },
  { re: /\b(summon\w*|magic circle|ritual|incantation)\b/i, fx: 'magiccircle' },
  { re: /\b(idea|realiz\w+|eureka|figured it out)\b/i, fx: 'lightbulb' },
  { re: /\b(nervous\w*|sweat\w*|gulp\w*|awkward\w*)\b/i, fx: 'sweat' },
  { re: /\b(gloom\w*|depress\w*|miserable|heartbroken)\b/i, fx: 'gloom' },
  { re: /\b(splash\w*|dove into|jumped into the (?:water|lake|sea|pool))\b/i, fx: 'splash' },
  { re: /\b(smash\w*|slam\w*|crush\w*|pow|wham)\b/i, fx: 'impact', shake: true },
];
const TIME_WORDS = [
  [/\b(night|midnight|moonlight|moonlit|evening stars|dark night|nighttime|bedtime)\b/i, 'night'],
  [/\b(sunset|dusk|evening|twilight)\b/i, 'sunset'],
  [/\b(dawn|sunrise|morning|daybreak)\b/i, 'dawn'],
  [/\b(noon|afternoon|daytime|sunny|bright day)\b/i, 'day'],
];
const WEATHER_WORDS = [[/\b(blizzard|whiteout)\b/i, 'blizzard'], [/\b(windy|gust\w*|gale|wind howled)\b/i, 'wind'], [/\b(embers|ash fell|ashes)\b/i, 'embers'], [/\b(aurora|northern lights)\b/i, 'aurora'], [/\b(starry|stars twinkl\w*|starlit)\b/i, 'stars'], [/\b(sandstorm|dusty)\b/i, 'dust'], [/\b(neon rain)\b/i, 'neonrain'], [/\b(storm|stormy|thunderstorm)\b/i, 'storm'], [/\b(rain|raining|rainy|drizzle|pouring)\b/i, 'rain'], [/\b(snow|snowing|snowy|snowflakes)\b/i, 'snow'], [/\b(fog|foggy|mist|misty|haze)\b/i, 'fog'], [/\b(autumn|fall leaves|leaves fell)\b/i, 'leaves'], [/\b(fireflies)\b/i, 'fireflies'], [/\b(blossom|petals|spring)\b/i, 'petals']];
const SCENE_BREAK = /\b(later|the next day|next morning|the following|meanwhile|that night|hours later|days later|years later|soon after|afterwards|one day|elsewhere|at last)\b|^(?:back (?:at|in) the|finally,)/i;
const FLASHBACK = /\b(remember(?:s|ed)?|recall(?:s|ed)?|dream(?:s|ed|t)? (?:of|about)|thought back|long ago|in the past|flashback|memory|memories|mind's eye|flashed before my eyes|i saw my (?:daughter|son|mother|father|wife|husband|brother|sister|friend))\b/i;
const NEGATION = /\b(not|never|no longer|n't|didn't|doesn't|don't|wasn't|isn't|couldn't|wouldn't|refused to|failed to|without)\b/i;

const STOP = new Set('Hades Zeus Satan Lucifer God Jesus Christ Heaven Hell Death Fate Nothing Something Hush Snap Any Where Five Six Seven Eight Nine Ten Deep Unlike Because Why Who Stop The A An And But Or So Then When While After Before Suddenly Once One Two Three He She They It We I You His Her Their Its Our My Your This That These Those There Here What Who Why How Where Yes No Oh Ah Wow Hey Hi Hello Goodbye Bye Okay Ok Well Now Soon Later Finally Meanwhile Today Tomorrow Yesterday Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December Chapter Scene End The-End Mr Mrs Ms Dr Sir Lady Lord King Queen Prince Princess Captain Inside Outside Every Each All Some Many Most Just Please Thank Thanks Let Come Go Look Listen Stop Wait Run Help Not Never Always Again Also Still Even Only If Because Since Until Although Though As At In On Of For With From To By Into Onto Upon About Above Below Under Over Behind Through Across Near Far Far-away Far-off Night Day Morning Evening God Ma Pa Mom Dad Mum Grandma Grandpa Nobody Everyone Someone Anyone Something Nothing Everything'.split(' '));
const FEMALE_NAMES = /^(mia|emma|olivia|ava|sophia|isabella|amelia|lily|ella|grace|chloe|zoe|nina|aria|luna|sara|sarah|anna|maria|julia|kate|lucy|alice|rose|ruby|ivy|eva|eve|elena|elsa|hannah|leah|molly|daisy|bella|stella|nora|clara|emily|jessica|jenny|jane|amy|lisa|linda|susan|mary|helen|laura|rachel|rebecca|nicole|ada|hazel|pip|maya|zara|layla|aisha|fatima|priya|mei|yuki|sofia|camila|valentina|gabriela|lucia|carmen|isabel|ana|paula|natalie|victoria|charlotte|abigail|harper|evelyn|scarlett|violet|penelope|aurora|willow|nova|iris|wendy|tina|diana|fiona|gina|holly|joy|kim|lola|mila|nadia|olga|pam|queenie|rita|tara|uma|vera|xena|yara|zelda|elara|ember)$/i;

const SPEECH_TAG = /^\s+(?:I|He|She|They|We|You|It|The\s+\w+|[A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\s+(?:\w+\s+)?(?:said|says|asked|asks|whispered|replied|answered|yelled|shouted|cried|giggled|laughed|muttered|called|screamed|snapped|added|continued|told|hissed|breathed|sobbed|growled)\b/;
function sentenceSplit(text) {
  const out = []; let cur = ''; let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]; cur += c;
    if (c === '"') { inQ = !inQ; if (!inQ && /[.!?]/.test(text[i - 1] || '') && /^\s+["A-Z]/.test(text.slice(i + 1, i + 3)) && !SPEECH_TAG.test(text.slice(i + 1, i + 48))) { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; } }
    if (!inQ && /[.!?]/.test(c) && (i + 1 >= text.length || /\s/.test(text[i + 1]))) {
      while (i + 1 < text.length && /["')\]]/.test(text[i + 1])) { cur += text[++i]; }
      if (cur.trim()) out.push(cur.trim()); cur = '';
    }
  }
  if (cur.trim()) out.push(cur.trim());
  for (let i = out.length - 1; i > 0; i--) if (/[?!]$/.test(out[i - 1]) && !/^"/.test(out[i - 1]) && /^(I|he|she|they|we)\s+(thought|wondered)\b/i.test(out[i])) { out[i - 1] += ' ' + out[i]; out.splice(i, 1); }
  return out;
}

export function normalize(text) {
  return String(text || '').replace(/[“”„«»]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/\r/g, '').replace(/[ \t]+/g, ' ');
}

const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------- main entry ----------
export function parseStory(raw, opts = {}) {
  const library = opts.characters || CHARACTERS;
  let text = normalize(raw).trim();
  let title = opts.title || '';
  const firstLine = text.split('\n')[0].trim();
  if (!title && firstLine && firstLine.length < 70 && !/[.!?"]$/.test(firstLine) && text.includes('\n')) { title = firstLine.replace(/^#+\s*/, ''); text = text.slice(firstLine.length).trim(); }
  // "***", "---", "# Chapter 2" or "Chapter Two" lines are hard scene breaks (chapter cuts)
  text = text.replace(/^\s*(?:\*\s*\*\s*\*|-{3,}|~{3,}|#{1,3}\s.*|chapter\s+[\w-]+.*|part\s+[\w-]+\s*)\s*$/gim, '\n\n\u00a7BREAK\u00a7\n\n');
  const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const plain = text.replace(/"[^"]*"/g, ' ');
  const story = analyzeStory(text, opts.genre);
  // people who only exist in memories ("I tried to remember my mother's face") never walk on screen
  const plainCast = plain.replace(/[^.!?\n]*[.!?\n]?/g, (x) => (FLASHBACK.test(x) ? ' '.repeat(x.length) : x));

  // ---- cast discovery
  const castMap = new Map(); // key -> entry
  const addCast = (key, e) => { if (!castMap.has(key)) castMap.set(key, { key, mentions: 0, firstIdx: 1e9, ...e }); return castMap.get(key); };
  const roleIndex = [];
  for (const ch of library) for (const kw of ch.keywords || []) roleIndex.push({ kw, ch });
  roleIndex.sort((a, b) => b.kw.length - a.kw.length);
  // roles
  const lower = plainCast.toLowerCase();
  const usedRoleSpans = [];
  for (const { kw, ch } of roleIndex) {
    const re = new RegExp('\\b' + reEsc(kw) + '(?:s)?\\b', 'gi'); let m;
    while ((m = re.exec(lower))) {
      if (usedRoleSpans.some(([a, b]) => m.index < b && m.index + m[0].length > a)) continue;
      usedRoleSpans.push([m.index, m.index + m[0].length]);
      const e = addCast('role:' + ch.id, { role: kw, charId: ch.id, gender: ch.gender, name: '' , terms: new Set() });
      e.terms.add(kw); e.mentions++; if (m.index < e.firstIdx) { e.firstIdx = m.index; e.role = kw; }
    }
  }
  // proper names
  const nameCounts = {};
  const nameRe = /\b([A-Z][a-z]{1,14}(?:\s[A-Z][a-z]{1,14})?)\b/g; let m;
  const sentStarts = new Set(); { const ss = /(^|[.!?]\s+|\n\s*)([A-Z])/g; let k; while ((k = ss.exec(plainCast))) sentStarts.add(k.index + k[1].length); }
  while ((m = nameRe.exec(plainCast))) {
    const words = m[1].split(' ');
    const nm = words.filter((w) => !STOP.has(w)).join(' ');
    if (!nm || STOP.has(words[0]) && words.length === 1) continue;
    const isLoc = LOCATIONS.some((l) => l.kw.some((k) => k.toLowerCase() === nm.toLowerCase()));
    if (isLoc) continue;
    if (roleIndex.some((r) => r.kw === nm.toLowerCase())) continue;
    const atStart = sentStarts.has(m.index);
    nameCounts[nm] = nameCounts[nm] || { n: 0, mid: 0, idx: m.index };
    nameCounts[nm].n++; if (!atStart) nameCounts[nm].mid++;
  }
  // "named X", "called X", "X the dragon", "the knight, X"
  const links = [];
  const linkRes = [
    /\b(?:[Aa]|[Aa]n|[Tt]he|[Hh]is|[Hh]er|[Tt]heir|[Mm]y|[Oo]ur)\s+(?:\w+\s+){0,2}?(\w+(?:\s\w+)?)\s+(?:named|called)\s+([A-Z][a-z]+)/g,
    /\b(King|Queen|Princess|Prince|Sir|Lady|Captain|Dr|Doctor|Professor|Detective|Grandma|Grandpa|Granny|Wizard|Witch|Chef|Coach|Officer|Agent|Farmer|Teacher|Nurse|Robot|Dragon|Fairy)\.?\s+([A-Z][a-z]+)/g,
    /\b([A-Z][a-z]+),?\s+the\s+(?:\w+\s+){0,2}?(\w+)\b/g,
    /\b(?:the\s+)?(\w+),\s+([A-Z][a-z]+),/g,
  ];
  for (let i = 0; i < linkRes.length; i++) {
    const re = linkRes[i]; let k;
    while ((k = re.exec(plainCast))) {
      let [role, name] = i === 2 ? [k[2], k[1]] : [k[1], k[2]];
      role = ({ sir: 'knight', lady: 'queen', captain: 'captain', dr: 'doctor', professor: 'professor', coach: 'coach', officer: 'soldier', agent: 'agent', granny: 'grandma', nurse: 'nurse' })[role.toLowerCase()] || role;
      if (STOP.has(name)) continue;
      const r = roleIndex.find((x) => x.kw === role.toLowerCase() || x.kw === role.toLowerCase().replace(/s$/, '') || role.toLowerCase().endsWith(' ' + x.kw));
      if (r) links.push({ name, ch: r.ch });
    }
  }
  for (const [nm, c] of Object.entries(nameCounts)) {
    if (c.mid === 0 && c.n < 2 && !links.some((l) => l.name === nm)) continue; // probably a sentence-start word
    const link = links.find((l) => l.name === nm || l.name === nm.split(' ')[0]);
    if (link) {
      const re = castMap.get('role:' + link.ch.id);
      if (re && !re.name) { re.name = nm; re.mentions += c.n; re.firstIdx = Math.min(re.firstIdx, c.idx); castMap.set('name:' + nm, re); continue; }
      const e = addCast('name:' + nm, { name: nm, charId: link.ch.id, gender: link.ch.gender, terms: new Set() }); e.mentions += c.n; e.firstIdx = Math.min(e.firstIdx, c.idx);
    } else {
      // a name that matches a painted cast member ("Lily", "Merlin", "Santa") casts that exact character
      const first = nm.split(' ')[0].toLowerCase();
      const byName = library.find((x) => x.art && !x.sprite?.meta?.bust && x.name.replace(/\(.*\)/, '').replace(/^(Dr\.|Mr\.|Ms\.|Sir|Queen|King|Captain|Officer|Chef|Farmer|Grandpa|Grandma|Baby|Nurse|Count|Mechanic|Handyman|Firefighter|Chief|Mom|Dad)\s+/, '').trim().split(' ')[0].toLowerCase() === first);
      const g = byName ? byName.gender : FEMALE_NAMES.test(nm.split(' ')[0]) ? 'f' : 'm';
      const e = addCast('name:' + nm, { name: nm, charId: byName ? byName.id : null, gender: g, terms: new Set() }); e.mentions += c.n; e.firstIdx = Math.min(e.firstIdx, c.idx);
    }
  }
  // first person narrator
  if ((plain.match(/\b(I|me|my)\b/g) || []).length >= 2) { const e = addCast('narrator', { name: '', charId: library.some((x) => x.id === 'ethan') ? 'ethan' : library.some((x) => x.id === 'narrator') ? 'narrator' : null, gender: 'm', terms: new Set(), pron: true }); e.mentions += 3; e.firstIdx = Math.min(e.firstIdx, plain.search(/\bI\b/)); }

  // unique cast entries
  let cast = [...new Set(castMap.values())].sort((a, b) => a.firstIdx - b.firstIdx).slice(0, 12);
  if (story.genre === 'horror') for (const c of cast) if (c.charId === 'girl' && !c.name && library.some((x) => x.id === 'pale')) c.charId = 'pale';
  const pool = ['ethan', 'chloe', 'ryan', 'ava', 'marcus', 'grace', 'jack', 'laura', 'mateo', 'mei', 'grant', 'hayes', 'diego', 'johnson', 'leo', 'lily', 'walt', 'rose', 'evans', 'ivy', 'man', 'woman', 'boy', 'girl'];
  const usedIds = new Set(cast.map((c) => c.charId).filter(Boolean));
  for (const c of cast) {
    if (!c.charId) {
      const pick = pool.find((id) => !usedIds.has(id) && (library.find((x) => x.id === id)?.gender || 'n') === c.gender) || pool.find((id) => !usedIds.has(id)) || 'man';
      c.charId = pick; usedIds.add(pick);
    }
    c.id = uid('cast');
    const lib = library.find((x) => x.id === c.charId) || library[0];
    c.displayName = c.name || (c.key === 'narrator' ? 'The Narrator' : c.role ? 'The ' + c.role.replace(/\b\w/g, (x) => x.toUpperCase()) : lib.name);
    c.gender = c.gender || lib.gender;
  }

  // reference matcher for clauses
  const refs = [];
  for (const c of cast) {
    const terms = new Set([...(c.terms || [])]);
    if (c.name) { terms.add(c.name.toLowerCase()); terms.add(c.name.split(' ')[0].toLowerCase()); }
    for (const t of terms) refs.push({ re: new RegExp('\\b' + reEsc(t) + "(?:'s|s)?\\b", 'gi'), cast: c, len: t.length });
  }
  refs.sort((a, b) => b.len - a.len);
  const PRON = /\b(he|she|they|it|i|we|him|her|them|me|us)\b/gi;

  // ---- walk paragraphs / sentences into beats
  const scenes = []; let cur = null;
  let lastByGender = { m: null, f: null, n: null }; let lastSubj = null; let lastGroup = null; let lastSpeaker = null; let prevSpeaker = null;
  let locId = null, time = null, weather = null;
  const customLocs = opts.locations || [];
  const firstLoc = dominantLocation(text, customLocs) || (opts.defaultLocation || (story.genre === 'horror' ? 'void' : 'meadow'));
  const newScene = (why, sent) => {
    const loc = (sent ? detectLocation(sent, true, customLocs) : null) || locId || firstLoc;
    locId = loc;
    cur = { id: uid('scene'), title: '', bg: { preset: loc, time: time || undefined, weather: weather || undefined }, actorsSeen: [], beats: [], text: [], sents: [], words: 0, flashback: false, music: null };
    scenes.push(cur);
  };
  const resolvePron = (p) => {
    p = p.toLowerCase();
    if (p === 'he' || p === 'him') return lastByGender.m || lastSubj;
    if (p === 'she' || p === 'her') return lastByGender.f || lastSubj;
    if (p === 'it') return lastByGender.n || lastSubj;
    if (p === 'i' || p === 'me') return cast.find((c) => c.key === 'narrator') || lastSubj;
    if (p === 'they' || p === 'we' || p === 'them' || p === 'us') return 'ALL';
    return lastSubj;
  };
  const active = new Set();
  const narratorC = cast.find((c) => c.key === 'narrator') || null;
  const ownerOf = (det) => { det = (det || '').toLowerCase(); if (det === 'my') return narratorC || lastSubj; if (det === 'his') return lastByGender.m || lastSubj; if (det === 'her') return lastByGender.f || lastSubj; return lastSubj; };
  const touch = (c) => { if (!c || c === 'ALL') return; lastSubj = c; lastByGender[c.gender || 'n'] = c; if (!cur.actorsSeen.includes(c)) cur.actorsSeen.push(c); };

  let hardBreak = false;
  paragraphs.forEach((para, pi) => {
    if (para === '\u00a7BREAK\u00a7') { hardBreak = true; return; }
    const sents = sentenceSplit(para);
    sents.forEach((sent, si) => {
      const sentLoc = detectLocation(sent.replace(/"[^"]*"/g, ''), true, customLocs);
      const tm = TIME_WORDS.find(([re]) => re.test(sent)); const wt = WEATHER_WORDS.find(([re]) => re.test(sent));
      const isMemory = FLASHBACK.test(sent);
      // only a real jump into the past opens a flashback scene; "Five years ago…" in the opening line is just framing
      const isFlash = isMemory && FLASH_STRONG.test(sent) && !(pi === 0 && si === 0);
      const wc = (sent.match(/[\w']+/g) || []).length;
      const needNew = !cur || (hardBreak && (cur.beats.length >= 1 || cur.words > 0)) || (sentLoc && !sameLoc(sentLoc, locId)) || (si === 0 && pi > 0 && (cur.beats.length >= 5 || cur.words >= 48)) || (SCENE_BREAK.test(sent) && cur.words >= 20) || cur.beats.length >= 10 || cur.words >= 95 || (isFlash !== cur.flashback && cur.words > 0);
      if (tm) time = tm[1];
      if (wt) weather = wt[1];
      if (needNew) { const prevFlash = cur ? cur.flashback : false; if (sentLoc && !sameLoc(sentLoc, locId)) locId = sentLoc; newScene('auto', sentLoc ? '' : sent); cur.cue = sceneCue(sent, hardBreak, isFlash, prevFlash); }
      else { if (tm && !cur.beats.length) cur.bg.time = tm[1]; if (wt) cur.bg.weather = wt[1]; }
      hardBreak = false;
      if (tm) cur.bg.time = tm[1];
      if (wt) cur.bg.weather = wt[1];
      if (/\bdark\b/i.test(sent) && cur.bg.preset === 'forest') cur.bg.preset = 'darkforest';
      cur.flashback = cur.flashback || isFlash;
      if (/\b(?:[0-2]?\d):[0-5]\d\s*(?:am|a\.m\.)\b/i.test(sent) && /\b0?[0-4]:\d\d/i.test(sent) && !cur.bg.time) { cur.bg.time = 'night'; time = time || 'night'; }
      cur.words += wc;
      // inner thoughts:  Where is the train? I thought, …
      let thought = null; let sentBody = sent;
      const tq = sent.match(/^([^"]+?[?!])\s+(I|he|she|they|we)\s+(thought|wondered)\b[,.]?\s*(.*)$/i);
      if (tq) { thought = { q: tq[1].trim(), who: tq[2] }; sentBody = tq[2] + ' ' + tq[3] + (tq[4] ? ', ' + tq[4] : '.'); }
      // dialogue
      const quotes = [...sentBody.matchAll(/"([^"]+)"/g)].map((q) => q[1].trim()).filter(Boolean);
      const narr = sentBody.replace(/"[^"]*"/g, ' ').replace(/\s+/g, ' ').trim();
      const narrClean = cleanNarration(narr);
      if (narr.replace(/[^a-z]/gi, '').length > 3) cur.text.push(narr.replace(/^[,.\s]+/, ''));
      const sentIdx = cur.sents.length;
      cur.sents.push({ text: narrClean, quoteFirst: /^\s*"/.test(sentBody), memory: isMemory, raw: sentBody });
      if (thought) { const who = resolvePron(thought.who); if (who && who !== 'ALL') { touch(who); active.add(who); cur.beats.push({ who, motion: 'think', sayQuote: thought.q, thought: true, expr: 'thinking', sent: sentIdx }); } }
      const suddenly = /\bsuddenly|all of a sudden|out of nowhere|without warning\b/i.test(sent);
      // clauses
      const clauses = narr.split(/\s*(?:;|:|,\s*(?:and|then|but|so|while|as)\s+|\s+and then\s+|,?\s+then\s+|\s+and\s+|\s+but\s+|\s+while\s+|\s+as\s+|,\s+(?=(?:he|she|they|it|i|we)\b))\s*/i).filter((c) => c && c.trim());
      let pending = [];
      let speakerFromSent = null;
      let thingActs = false; // the previous clause's subject was an object/force, so "…and floated down" belongs to it
      for (const clause of clauses) {
        let clauseSkip = false;
        const mentions = [];
        for (const r of refs) { r.re.lastIndex = 0; let k; while ((k = r.re.exec(clause))) { if (!mentions.some((x) => k.index < x.end && k.index + k[0].length > x.idx)) mentions.push({ idx: k.index, end: k.index + k[0].length, cast: r.cast }); } }
        PRON.lastIndex = 0; let k;
        while ((k = PRON.exec(clause))) { const who = resolvePron(k[1]); if (who) mentions.push({ idx: k.index, end: k.index + k[0].length, cast: who, pron: k[1].toLowerCase() }); }
        mentions.sort((a, b) => a.idx - b.idx);
        // verbs
        const verbs = [];
        for (const v of VERBS) { v.re.lastIndex = 0; let q; while ((q = v.re.exec(clause))) { if (clause[q.index + q[0].length] === "'" && /^t\b/i.test(clause.slice(q.index + q[0].length + 1))) continue; if (/\b(my|his|her|their|its|our|your|the|a|an|this|that)\s+$/i.test(clause.slice(Math.max(0, q.index - 7), q.index)) && !/\s/.test(q[0])) continue; if (!verbs.some((x) => q.index < x.end && q.index + q[0].length > x.idx)) verbs.push({ idx: q.index, end: q.index + q[0].length, v, word: q[0] }); } }
        verbs.sort((a, b) => a.idx - b.idx);
        const emo = EMOTIONS.find((e) => e.re.test(clause));
        const fxw = FX_WORDS.filter((f) => f.re.test(clause));
        if (!verbs.length) {
          if (/^\s*(?:the|a|an|every|another|this|that)\s+[a-z]/i.test(clause) && !mentions.some((x) => x.idx < 25)) thingActs = true;
          const subjM = mentions.filter((x) => !['him', 'her', 'them', 'me', 'us'].includes(x.pron));
          if (subjM.length && !emo) { pending.push(...subjM.map((x) => x.cast)); subjM.forEach((x) => touch(x.cast)); continue; }
          let subj = subjM.length ? subjM[0].cast : pending.length ? pending : lastSubj;
          const npE = nounSubject(clause);
          if (!subjM.length && npE) subj = npE.body ? ownerOf(npE.det) : (emo ? null : subj);
          if (isMemory && subj && subj !== narratorC && !Array.isArray(subj)) subj = null;
          if (emo && subj) {
            const neg = NEGATION.test(clause);
            for (const s of asList(subj, cur)) { touch(s); if (!neg) { active.add(s); cur.beats.push({ who: s, motion: emo.motion || 'idle', expr: emo.expr, fx: emo.fx, sudden: suddenly }); } }
          }
          if (fxw.length) cur.beats.push({ who: subj && subj !== 'ALL' && !Array.isArray(subj) ? subj : null, motion: null, fxList: fxw, sudden: suddenly });
          continue;
        }
        verbs.forEach((vb, vi) => {
          const before = mentions.filter((x) => x.idx < vb.idx && (vi === 0 || x.idx > verbs[vi - 1].idx) && !['him', 'her', 'them', 'me', 'us'].includes(x.pron));
          let subj = before.length ? before[before.length - 1].cast : (vi === 0 && pending.length ? null : lastSubj);
          let group = vi === 0 && pending.length ? [...pending, ...(before.length ? [before[before.length - 1].cast] : [])] : null;
          let bodyPart = null;
          if (!before.length && !group) {
            // who is doing it? a thing ("the lights exploded"), a body part ("my legs buckled") or an implied subject ("…and ran")
            const seg = clause.slice(vi === 0 ? 0 : verbs[vi - 1].end, vb.idx);
            const np = nounSubject(seg);
            const implied = /^\s*(?:(?:and|then|but|so|,|suddenly|slowly|finally|quickly|again|still)\s*)*$/i.test(seg);
            if (np && np.body) { subj = ownerOf(np.det); bodyPart = np.head; thingActs = false; }
            else if (np) { clauseSkip = thingActs = true; return; } // an object or force is acting, not a character
            else if (vi === 0 && !implied) { clauseSkip = true; return; }
            else if ((vi === 0 && thingActs) || (vi > 0 && clauseSkip)) return;
          }
          if (before.length) thingActs = false;
          if (!before.length && !group && lastGroup && !bodyPart) group = lastGroup;
          if (isMemory && subj !== narratorC) { if (!subj || subj === 'ALL' || !active.has(subj)) return; }
          if (subj === 'ALL') { group = 'ALL'; subj = null; }
          if (vi === 0) lastGroup = group || null;
          const after = mentions.filter((x) => x.idx > vb.end && (vi === verbs.length - 1 || x.idx < verbs[vi + 1].idx));
          const target = after.length ? after[0].cast : null;
          const pre = clause.slice(Math.max(0, vb.idx - 26), vb.idx);
          const neg = NEGATION.test(pre);
          if (neg) return;
          // hypotheticals and purposes ("as though I was the door", "searching … to tell me") aren't actions on screen
          if (/\b(as though|as if|would|might|wanted to|pretend\w*)\b/i.test(pre) && !['talk', 'shout', 'think'].includes(vb.v.motion)) return;
          if (vi > 0 && /\bto\s*$/i.test(pre)) return;
          let motion = vb.v.motion;
          let fxList = [...fxw];
          if (motion === 'look' && (suddenly || /\b(hear|heard|hears|noise|sound)\b/i.test(vb.word + clause))) motion = 'surprised';
          if (motion === 'breath') { motion = 'roar'; fxList = [{ fx: 'fireball' }]; }
          if (motion === 'smile') motion = 'idle';
          if (motion === 'eat') motion = 'pickup';
          let bodyExpr = null;
          if (bodyPart && !/^(legs?|knees?|body|feet|foot|whole body|limbs)$/.test(bodyPart) && !(/^(hands?|arms?|fingers?)$/.test(bodyPart) && ['point', 'pickup', 'push', 'wave', 'punch'].includes(motion))) { motion = 'idle'; bodyExpr = story.darkness > 0.3 ? 'scared' : 'sad'; }
          if (isMemory && ['walk', 'run', 'fly', 'enter', 'exit', 'sneak', 'swim'].includes(motion)) motion = 'think';
          if (motion === 'talk' || motion === 'shout') speakerFromSent = subj || (group && group !== 'ALL' ? group[0] : null);
          const whoList = group ? asList(group, cur) : [subj].filter(Boolean);
          if (!whoList.length) return;
          whoList.forEach((w, wi) => {
            touch(w); active.add(w);
            const beat = { who: w, motion, target: target && target !== 'ALL' && !isMemory ? target : null, expr: bodyExpr || (emo && !NEGATION.test(clause) ? emo.expr : (motion === 'smile' ? 'happy' : null)), fxList: wi === 0 ? fxList : [], word: vb.word, clause, sudden: suddenly && vi === 0, parallel: wi > 0, dir: /\baway\b/i.test(clause) ? -1 : 0, sayQuote: null };
            if (emo && emo.fx && wi === 0) beat.fxList.push({ fx: emo.fx });
            cur.beats.push(beat);
          });
          if (target && target !== 'ALL' && target !== subj) lastByGender[target.gender || 'n'] = target;
          if (target && target !== 'ALL' && !isMemory) { active.add(target); if (!cur.actorsSeen.includes(target)) cur.actorsSeen.push(target); }
          if (motion === 'enter' && target == null) { /* entrance */ }
        });
        pending = [];
      }
      // attach quotes as dialogue beats
      if (quotes.length) {
        let speaker = speakerFromSent;
        if (!speaker) {
          const mm = [];
          for (const r of refs) { r.re.lastIndex = 0; let k; if ((k = r.re.exec(narr))) mm.push({ idx: k.index, cast: r.cast }); }
          mm.sort((a, b) => a.idx - b.idx);
          if (mm.length) speaker = mm[0].cast;
        }
        if (!speaker && /^\s*you\b/i.test(narr) && narratorC) speaker = narratorC;
        if (!speaker && !narr.replace(/[^a-z]/gi, '') && si > 0 && lastSpeaker) speaker = lastSpeaker; // same paragraph, same voice
        if (!speaker || speaker === 'ALL') {
          const seen = cur.actorsSeen.length ? cur.actorsSeen : cast;
          speaker = seen.find((c) => c !== lastSpeaker) || lastSpeaker || seen[0] || null;
        }
        if (Array.isArray(speaker)) speaker = speaker[0];
        if (speaker) {
          touch(speaker); active.add(speaker);
          // replace a bare talk beat from this sentence with the quote
          const talkBeat = [...cur.beats].reverse().find((b) => b.who === speaker && (b.motion === 'talk' || b.motion === 'shout') && !b.sayQuote);
          const tone = /\b(whisper\w*|breath\w* into|murmur\w*|hiss\w*)\b/i.test(narr) ? 'whisper' : /\b(yell\w*|scream\w*|shout\w*|roar\w*|bellow\w*)\b/i.test(narr) ? 'shout' : /\b(giggl\w*|laugh\w*|chuckl\w*)\b/i.test(narr) ? 'laugh' : null;
          quotes.forEach((q, i) => {
            const shout = tone === 'shout' || (/!\s*$/.test(q) && /\b(stop|back|no|help|run|watch out|look out|get|go|now|never|leave|attack|charge|halt|hey|wait)\b/i.test(q));
            if (i === 0 && talkBeat) { talkBeat.sayQuote = q; talkBeat.tone = tone; if (shout) talkBeat.motion = 'shout'; else talkBeat.motion = 'talk'; }
            else cur.beats.push({ who: speaker, motion: shout ? 'shout' : 'talk', sayQuote: q, tone, expr: /\?\s*$/.test(q) ? 'thinking' : null });
          });
          prevSpeaker = lastSpeaker; lastSpeaker = speaker;
        }
      }
      for (const b of cur.beats) if (b.sent == null) b.sent = sentIdx;
    });
  });

  if (!scenes.length) newScene('empty', text);
  // drop empty scenes (no beats & no text)
  let built = scenes.filter((s) => s.beats.length || s.text.length);
  if (!built.length) built = [scenes[0]];
  // only characters who actually do, say or receive something get a part
  const keep = cast.filter((c) => active.has(c));
  if (!keep.length && cast.length) keep.push(narratorC || cast[0]);
  for (const sc of built) {
    sc.actorsSeen = sc.actorsSeen.filter((c) => keep.includes(c));
    sc.beats = sc.beats.filter((b) => !b.who || keep.includes(b.who));
    sc.beats.forEach((b) => { if (b.target && !keep.includes(b.target)) b.target = null; });
    if (story.firstPerson && narratorC && keep.includes(narratorC) && !sc.actorsSeen.includes(narratorC)) sc.actorsSeen.unshift(narratorC);
  }
  cast = keep.slice(0, 8);
  const carry = { loc: null, pos: new Map() };
  const outScenes = built.map((s, i) => layoutScene(s, cast, i, { ...opts, story, total: built.length, customLocs }, carry));
  // music mood
  // title & end cards
  const finalTitle = title || opts.fallbackTitle || makeTitle(cast, outScenes, text);
  if (opts.titleCard !== false) {
    const first = outScenes[0];
    const brightOpen = ['kids', 'fantasy', 'comedy', 'adventure', 'romance'].includes(story.genre);
    outScenes.unshift({ id: uid('scene'), title: 'Title', dur: brightOpen ? 2.8 : 3.3, bg: { ...first.bg }, actors: [], clips: [], fx: brightOpen ? [{ id: uid('fx'), type: 'sparkle', start: 0.4, dur: 1.8, x: 0.5, y: 0.45, s: 1.4 }] : [], cams: [{ id: uid('cam'), shot: 'zoom-in', start: 0, dur: brightOpen ? 2.8 : 3.3, ease: 0 }], props: first.props ? clone(first.props) : [], transition: 'fade', filter: first.filter || 'none', music: first.music, ambience: first.ambience, lights: first.lights ? [first.lights[0]] : null, intensity: 0.2, caption: '', titleCard: { text: finalTitle, sub: opts.byline || '' } });
    const last = outScenes[outScenes.length - 1];
    outScenes.push({ id: uid('scene'), title: 'The End', dur: 3.0, bg: { ...last.bg }, actors: [], clips: [], fx: [], cams: [{ id: uid('cam'), shot: 'zoom-out', start: 0, dur: 3.0, ease: 0 }], props: last.props ? clone(last.props) : [], transition: brightOpen ? 'crossfade' : 'fade', filter: last.filter || 'none', music: last.music, ambience: last.ambience, lights: last.lights ? [last.lights[last.lights.length - 1]] : null, intensity: 0.15, caption: '', titleCard: { text: 'The End', sub: '' } });
  }
  const outCast = cast.map((c) => {
    const lib = library.find((x) => x.id === c.charId) || library[0];
    const data = clone(lib); data.name = c.displayName; data.preset = false;
    return { id: c.id, name: c.displayName, charId: c.charId, role: c.role || '', data, mentions: c.mentions };
  });
  return {
    title: finalTitle, cast: outCast, scenes: outScenes, story,
    report: {
      characters: outCast.map((c) => ({ name: c.name, role: c.role, charId: c.charId, mentions: c.mentions })),
      locations: [...new Set(outScenes.map((s) => s.bg.preset))],
      beats: built.reduce((a, s) => a + s.beats.length, 0),
      dialogue: built.reduce((a, s) => a + s.beats.filter((b) => b.sayQuote).length, 0),
      scenes: outScenes.length, genre: story.genre, look: story.look, captionStyle: story.captionStyle, bubbleStyle: story.bubbleStyle,
    },
  };
}

function asList(subj, scene) {
  if (subj === 'ALL') return scene.actorsSeen.length ? [...scene.actorsSeen] : [];
  if (Array.isArray(subj)) return subj.flatMap((s) => (s === 'ALL' ? scene.actorsSeen : [s])).filter((v, i, a) => v && a.indexOf(v) === i);
  return subj ? [subj] : [];
}

const PREP = '(?:in|into|at|to|through|across|inside|onto|toward|towards|reached|entered|arrived at|visited|near|around|on|in the middle of|deep in|outside|beside|by|along|under|beneath|off|down|from|within)\\s+(?:a|an|the|their|his|her|my|our|this|that)?\\s*(?:[a-z]+\\s+){0,2}';
// generic words say little about *where* we are
const GENERIC = new Set(['room', 'inside', 'outside', 'outdoors', 'home', 'house', 'hall', 'stars', 'moon', 'field', 'hill', 'hills', 'street', 'road', 'sand', 'ice', 'show', 'class', 'bed', 'desk', 'meeting', 'ship', 'deck', 'waves', 'palm', 'trees', 'garden', 'stage', 'light', 'darkness', 'mirror', 'sink', 'platform', 'station', 'train', 'doors', 'tracks', 'spring', 'autumn', 'ready', 'future', 'ancient', 'adventure', 'battle', 'peaceful', 'reflection', 'stream', 'gem', 'crystal']);
// "the kitchen clock", "a forest green dress": a place word used as a modifier is not a place
const MODIFIED = /^\s+(clock|door|doors|table|window|sink|floor|wall|walls|light|lights|sign|knife|cabinet|counter|chair|tiles?|mirror|key|keys|lamp|towel|radio|phone|bell|green|blue|smell|air|noise|sounds?)\b/i;
function scoreLoc(s, strict, custom) {
  const out = new Map();
  const add = (id, k, w) => out.set(id, (out.get(id) || 0) + w);
  const test = (id, k, painted) => {
    const re = new RegExp((strict ? PREP : '\\b') + reEsc(k) + '\\b', 'g'); let m;
    while ((m = re.exec(s))) {
      const after = s.slice(m.index + m[0].length, m.index + m[0].length + 14);
      let w = (k.includes(' ') ? 2.2 : 1.4) * (GENERIC.has(k) ? 0.45 : 1) + (painted === 2 ? 0.12 : painted ? 0.05 : 0) + k.length * 0.02;
      if (MODIFIED.test(after)) w *= 0.15;
      add(id, k, w);
    }
  };
  for (const l of LOCATIONS) for (const k of l.kw) test(l.id, k, l.pack ? 2 : l.painted);
  for (const c of custom || []) for (const k of c.data?.keywords || []) test('u:' + c.id, k.toLowerCase(), false), out.has('u:' + c.id) && out.set('u:' + c.id, out.get('u:' + c.id) + 1.5);
  return out;
}
export function detectLocation(sent, strict = false, custom = []) {
  const sc = scoreLoc(sent.toLowerCase(), strict, custom);
  let best = null, bs = strict ? 0.55 : 0.9;
  for (const [id, v] of sc) if (v > bs) { best = id; bs = v; }
  return best;
}
// the place the story mostly happens in (used to open the film)
function dominantLocation(text, custom) {
  const firstPara = sentenceSplit(text.replace(/\n/g, ' ')).slice(0, 4).join(' ').toLowerCase();
  const all = scoreLoc(text.toLowerCase(), false, custom), strict = scoreLoc(text.toLowerCase(), true, custom), early = scoreLoc(firstPara, false, custom);
  let best = null, bs = 1.2;
  for (const [id, v] of all) { const sc = v + (strict.get(id) || 0) * 1.5 + (early.get(id) || 0) * 2.5; if (sc > bs) { best = id; bs = sc; } }
  return best;
}
const FLASH_STRONG = /\b(mind's eye|flashback|years ago|long ago|in the past|flashed before my eyes|i saw my (?:daughter|son|mother|father|wife|husband|brother|sister|friend)|thought back)\b/i;
const BODY = /^(legs?|knees?|body|feet|foot|hands?|arms?|fingers?|head|face|eyes?|eyelids?|lips?|lower lip|cheeks?|shoulders?|jaw|mouth|heart|chest|throat|neck|wrists?|teeth|pupils?|limbs|stomach|skin|whole body)$/;
// Subject noun phrase that directly precedes a verb: { det, head, body }
function nounSubject(seg) {
  const m = String(seg).match(/^\s*(?:(?:and|then|but|so|while|as|suddenly|slowly|finally|now)\s*,?\s+)*(?:\w+ly\s+)?(the|a|an|my|his|her|their|its|our|your|every|another|this|that|each|one|some|all)\s+((?:[a-z'-]+\s+){0,4}?)([a-z'-]+)\s*(?:\w+ly\s*)?,?\s*$/i);
  if (!m) return null;
  const head = m[3].toLowerCase(); const det = m[1].toLowerCase();
  const isBody = BODY.test(head) || BODY.test((m[2] + head).trim().toLowerCase());
  return { det, head, body: isBody && /^(my|his|her|their|your|our)$/.test(det) };
}
// Narration line tidy-up: capitalise, drop dangling speech tags left by removing quotes
function cleanNarration(n) {
  let t = String(n).replace(/^[\s,.;:—–-]+/, '').replace(/\s+([,.;:!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  if (!t || t.replace(/[^a-z]/gi, '').length < 3) return '';
  return t[0].toUpperCase() + t.slice(1);
}
const FAMILY = { darkforest: 'forest', park: 'meadow', throne: 'castle', sunlit_forest: 'forest', misty_forest_bridge: 'forest', cherry_blossom_pagoda: 'japan', zen_garden: 'japan' };
const sameLoc = (a, b) => a === b || (FAMILY[a] || a) === (FAMILY[b] || b);

function makeTitle(cast, scenes, text = '') {
  const t = normalize(text);
  const sents = sentenceSplit(t.replace(/\n/g, ' ')).map((x) => x.replace(/["]/g, '').trim());
  const count = {};
  for (const x of sents) { const k = x.toLowerCase().replace(/[^a-z' ]/g, '').trim(); if (k.split(' ').length >= 2 && k.split(' ').length <= 7) count[k] = (count[k] || 0) + 1; }
  const refrain = Object.entries(count).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1])[0];
  const tc = (s) => s.replace(/[.!?,…]+$/, '').replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\b(A|An|The|Of|At|In|On|To|And|Or|But)\b/g, (w, _, i) => (i ? w.toLowerCase() : w));
  if (refrain) return tc(refrain[0]).replace(/\s+(At|To|On|In)\s+(Me|You|Us)$/i, '');
  const quotes = [...t.matchAll(/"([^"]+)"/g)].map((m) => m[1].replace(/[,.!?…]+$/, '').trim()).filter((q) => { const n = q.split(/\s+/).length; return n >= 3 && n <= 6; });
  if (quotes.length) return tc(quotes[quotes.length - 1]);
  const named = cast.filter((c) => c.name).map((c) => c.displayName || c.name);
  if (named.length >= 2) return `${named[0]} & ${named[1]}`;
  if (named.length === 1) return `The Tale of ${named[0]}`;
  const short = sents.find((x) => { const n = x.split(/\s+/).length; return n >= 2 && n <= 5; });
  return short ? tc(short) : 'My Animated Story';
}

const SLOTS = { 1: [0.5], 2: [0.32, 0.68], 3: [0.22, 0.5, 0.78], 4: [0.16, 0.39, 0.61, 0.84], 5: [0.12, 0.31, 0.5, 0.69, 0.88], 6: [0.1, 0.26, 0.42, 0.58, 0.74, 0.9] };

// Resting face that suits the genre (nobody grins through a horror story)
function baseExpr(story, c) {
  const g = story && story.genre;
  if (c && (c.charId === 'pale' || c.charId === 'shadow')) return 'smug';
  if (g === 'horror' || g === 'thriller') return 'scared';
  if (g === 'tragedy' || g === 'noir') return 'sad';
  if (g === 'action' || g === 'adventure') return 'determined';
  if (g === 'comedy' || g === 'kids') return 'happy';
  return 'neutral';
}
function layoutScene(s, cast, index, opts, carry) {
  const seen = s.actorsSeen.filter((c) => c && c !== 'ALL').slice(0, 6);
  const slots = SLOTS[Math.max(1, seen.length)] || SLOTS[6];
  const cont = carry && carry.loc && sameLoc(carry.loc, s.bg.preset);
  const actors = seen.map((c, i) => ({ id: uid('actor'), castId: c.id, x: slots[i], facing: slots[i] <= 0.5 ? 1 : -1, scale: c.charId === 'dragon' ? 1.15 : 1, layer: i, expr: baseExpr(opts.story, c) }));
  if (cont) {
    const taken = [];
    actors.forEach((a) => { const p = carry.pos.get(a.castId); if (p && p.x > 0.02 && p.x < 0.98) { a.x = p.x; a.facing = p.facing; a.kept = true; taken.push(p.x); } });
    actors.filter((a) => !a.kept).forEach((a) => {
      const free = [0.15, 0.32, 0.5, 0.68, 0.85].sort((u, v) => Math.min(...taken.map((t) => Math.abs(t - v)), 9) - Math.min(...taken.map((t) => Math.abs(t - u)), 9));
      a.x = free[0]; taken.push(a.x);
    });
    actors.filter((a) => !a.kept).forEach((a) => { const others = actors.filter((o) => o !== a); if (others.length) { const avg = others.reduce((m, o) => m + o.x, 0) / others.length; a.facing = avg >= a.x ? 1 : -1; } });
    actors.forEach((a) => delete a.kept);
  }
  const actorOf = (c) => actors[seen.indexOf(c)];
  const clips = [], fx = [], cams = [];
  // continuity: someone who fell/sat/knelt at the end of the last shot is still down when we cut back
  if (cont && carry.held) for (const a of actors) { const h = carry.held.get(a.castId); if (h) clips.push({ id: uid('clip'), actorId: a.id, motion: h, start: 0, dur: 0.05, carried: true }); }
  const pos = {}; actors.forEach((a) => (pos[a.id] = a.x));
  const face = {}; actors.forEach((a) => (face[a.id] = a.facing));
  const entered = new Set();
  // entrances: first beat is enter, or first appears after the second beat
  const firstBeatIdx = new Map();
  const firstTargetIdx = new Map();
  s.beats.forEach((b, i) => { if (b.who && b.who !== 'ALL' && !firstBeatIdx.has(b.who)) firstBeatIdx.set(b.who, i); if (b.target && !firstTargetIdx.has(b.target)) firstTargetIdx.set(b.target, i); });
  for (const a of actors) {
    const c = seen[actors.indexOf(a)]; const fi = firstBeatIdx.get(c);
    const fb = fi != null ? s.beats[fi] : null;
    const ti = firstTargetIdx.get(c);
    if (fb && (fb.motion === 'enter' || (fi >= 3 && (ti == null || ti >= fi) && !['look', 'surprised'].includes(fb.motion)))) { a.enter = true; a.startX = a.x; a.x = a.x <= 0.5 ? -0.18 : 1.18; a.facing = a.x < 0 ? 1 : -1; pos[a.id] = a.x; face[a.id] = a.facing; }
  }
  let t = 0.5; let shot = null; let dialogRun = 0; let lastSpeakerActor = null;
  // establishing shot: a new place opens wide and drifts in, a return visit cuts straight to the action
  if (!cont && s.beats.length >= 2) { cams.push({ id: uid('cam'), shot: s.cue === 'sudden' ? 'zoom-in' : 'establish', start: 0, dur: 1.5, ease: 0 }); if (s.cue !== 'sudden') t = 0.55; }
  const lib = opts.characters || CHARACTERS;
  const flies = (c) => { const ch = lib.find((x) => x.id === c.charId); return ch && (ch.species === 'dragon' || ch.wings); };
  const addCam = (shotId, target, dur = 2) => { if (shot === shotId + (target || '')) return; shot = shotId + (target || ''); cams.push({ id: uid('cam'), shot: shotId, target: target || null, start: Math.max(0, t - 0.05), dur }); };
  let prevT = t;
  const story = opts.story || {};
  const rate = (opts.narrationRate || 1.06) / Math.max(0.8, Math.min(1.2, story.pace || 1));
  const lines = s.sents && s.sents.length ? s.sents : [];
  const narration = []; let sentEndMax = t, dialogCursor = t, open = null, actEnd = t;
  const groups = lines.length ? lines.map((_, k) => s.beats.filter((b) => b.sent === k)) : [s.beats];
  if (lines.length) groups[groups.length - 1].push(...s.beats.filter((b) => b.sent == null || b.sent >= lines.length));
  const closeSent = () => {
    if (!open) return;
    const nStart = open.quoteFirst ? Math.max(open.start, dialogCursor) : open.start;
    if (open.dn) narration.push({ text: open.text, start: Math.round(nStart * 100) / 100, dur: Math.round(open.dn * 100) / 100 });
    sentEndMax = Math.max(sentEndMax, nStart + open.dn + 0.18, dialogCursor); actEnd = Math.max(actEnd, t); open = null;
  };
  const openSent = (k) => {
    closeSent();
    const L = lines[k] || {}; const st = Math.max(sentEndMax, actEnd - 0.6); t = st; prevT = st; // actions play under the narration instead of holding it up
    const dn = L.text ? speechDur(L.text, rate) : 0;
    open = { text: L.text || '', dn, quoteFirst: L.quoteFirst, start: st };
    dialogCursor = L.quoteFirst ? st : st + dn;
    // coverage: solo & two-hander scenes get a new angle on every line, like an edited film
    if (k > 0 && actors.length && L.text) {
      const words = L.text.split(/\s+/).length;
      const cyc = story.darkness > 0.35 ? ['medium', 'close', 'two-shot', 'extreme', 'dolly-in', 'low', 'dutch', 'close'] : actors.length > 2 ? ['wide', 'medium', 'two-shot', 'dolly-in', 'close', 'crane', 'arc', 'low'] : actors.length > 1 ? ['two-shot', 'ots', 'medium', 'dolly-in', 'close', 'arc', 'low', 'reaction'] : ['medium', 'dolly-in', 'close', 'arc', 'low', 'wide', 'crane'];
      const first = groups[k].find((b) => b.who); const tg = (first && actorOf(first.who)) || actors[0];
      const shotId = words <= 2 ? 'extreme' : cyc[(index * 3 + k) % cyc.length];
      cams.push({ id: uid('cam'), shot: shotId, target: tg.id, start: Math.max(0, st - 0.05), dur: Math.max(1.6, dn), ease: story.darkness > 0.35 ? 0.9 : 0.6 }); shot = shotId + tg.id;
      // long lines get a second angle half way through so the picture never sits still
      if (dn > 4.2) { const alt = cyc[(index * 3 + k + 3) % cyc.length]; const tg2 = actors[(actors.indexOf(tg) + 1) % actors.length] || tg; cams.push({ id: uid('cam'), shot: alt === shotId ? 'dolly-in' : alt, target: tg2.id, start: Math.round((st + dn * 0.5) * 100) / 100, dur: Math.max(1.6, dn * 0.5), ease: 0.6 }); }
    }
  };
  for (let k = 0; k < groups.length; k++) {
  if (lines.length) openSent(k);
  for (const b of groups[k]) {
    if (!b.who) { // pure effect beat
      for (const f of b.fxList || []) fx.push({ id: uid('fx'), type: f.fx, start: t, dur: fxDur(f.fx), x: 0.5, y: 0.7, s: 1 });
      if ((b.fxList || []).some((f) => f.shake)) cams.push({ id: uid('cam'), shot: 'shake', start: t, dur: 0.8 });
      t += 0.7; continue;
    }
    const a = actorOf(b.who); if (!a) continue;
    let start = b.parallel ? prevT : t;
    if (b.sayQuote) start = Math.max(start, dialogCursor);
    let motion = b.motion || 'idle';
    let dur = MOTION_DUR[motion] || 1.6;
    const clip = { id: uid('clip'), actorId: a.id, motion, start, dur, expr: b.expr || null };
    // entrance handling
    if (a.enter && !entered.has(a.id)) {
      entered.add(a.id);
      const ent = { id: uid('clip'), actorId: a.id, motion: flies(b.who) ? 'fly' : motion === 'run' ? 'run' : 'walk', start, dur: 1.5, toX: a.startX, expr: null };
      clips.push(ent); pos[a.id] = a.startX; face[a.id] = a.startX > a.x ? 1 : -1;
      addCam('wide', null, 2);
      if (motion === 'enter' || motion === 'walk' || motion === 'run' || motion === 'fly') { t = Math.max(t, start + 1.5); prevT = start; dur = 0; }
      else { clip.start = start + 2; }
      if (flies(b.who)) cams.push({ id: uid('cam'), shot: 'shake', start: start + 1.8, dur: 0.6 });
      if (dur === 0) { if (b.sudden) fx.push({ id: uid('fx'), type: 'exclaim', start: start, dur: 1, actorId: (actors.find((x) => x !== a) || a).id }); continue; }
    }
    // movement
    if (motion === 'enter') { motion = 'idle'; clip.motion = 'wave'; clip.dur = dur = 1.2; }
    if (motion === 'walk' || motion === 'run' || motion === 'sneak' || motion === 'fly' || motion === 'swim') {
      let to;
      const tgt = b.target && actorOf(b.target);
      if (tgt && tgt !== a) { const side = pos[tgt.id] > pos[a.id] ? -1 : 1; to = clamp(pos[tgt.id] + side * 0.17, 0.08, 0.92); }
      else { const d = (b.dir || face[a.id] || 1) * (motion === 'run' ? 0.32 : 0.24); to = pos[a.id] + d; if (to < 0.1 || to > 0.9) to = pos[a.id] - d; to = clamp(to, 0.1, 0.9); }
      if (Math.abs(to - pos[a.id]) > 0.03) { clip.toX = Math.round(to * 1000) / 1000; face[a.id] = to > pos[a.id] ? 1 : -1; pos[a.id] = to; }
      if (motion === 'fly') cams.push({ id: uid('cam'), shot: 'follow', target: a.id, start: clip.start, dur });
    } else if (motion === 'exit') {
      const to = pos[a.id] < 0.5 ? -0.22 : 1.22; clip.motion = flies(b.who) ? 'fly' : /run|fled|flee|escape/i.test(b.word || '') ? 'run' : 'walk'; clip.toX = to; dur = clip.dur = 1.75; pos[a.id] = to;
    } else if (b.target) {
      const tg = actorOf(b.target);
      if (tg && tg !== a && tg.enter && !entered.has(tg.id)) {
        // the thing being looked at will arrive on the side the looker faces
        const room = face[a.id] > 0 ? 0.9 - pos[a.id] : pos[a.id] - 0.1;
        const dist = Math.min(0.42, Math.max(0.2, room));
        tg.startX = clamp(pos[a.id] + face[a.id] * dist, 0.1, 0.9); tg.x = face[a.id] > 0 ? 1.18 : -0.18; tg.facing = -face[a.id]; pos[tg.id] = tg.x;
      }
      if (tg && tg !== a) { const want = pos[tg.id] > pos[a.id] ? 1 : -1; if (want !== face[a.id]) { clip.facing = want; face[a.id] = want; } }
      if (['punch', 'kick', 'slash', 'hug', 'push'].includes(motion) && tg && tg !== a && Math.abs(pos[tg.id] - pos[a.id]) > 0.2) {
        // close the distance first
        const side = pos[tg.id] > pos[a.id] ? -1 : 1; const to = clamp(pos[tg.id] + side * 0.13, 0.06, 0.94);
        clips.push({ id: uid('clip'), actorId: a.id, motion: motion === 'hug' ? 'walk' : 'run', start, dur: 1.1, toX: to, expr: b.expr });
        pos[a.id] = to; clip.start = start + 1.1;
      }
      if (['punch', 'kick', 'slash'].includes(motion) && tg && tg !== a) {
        clips.push({ id: uid('clip'), actorId: tg.id, motion: motion === 'slash' ? 'block' : 'scared', start: clip.start + 0.3, dur: Math.max(1, dur - 0.3), expr: 'scared' });
      }
    }
    if (motion === 'talk' || motion === 'shout') {
      const words = (b.sayQuote || '').split(/\s+/).filter(Boolean).length;
      dur = clip.dur = b.sayQuote ? clamp(words / 2.9 + 0.55, 1.3, 7) : 1.25;
      if (b.sayQuote) { clip.say = b.sayQuote; if (b.thought) clip.thought = true; if (b.tone) clip.tone = b.tone; dialogCursor = clip.start + dur + 0.25; }
      dialogRun++;
      if (dialogRun >= 2 || (lastSpeakerActor && lastSpeakerActor !== a)) addCam(actors.length > 1 ? (dialogRun % 3 === 2 ? 'reaction' : 'ots') : 'close', a.id, dur);
      lastSpeakerActor = a;
    } else if (!b.parallel) {
      if (dialogRun >= 2 || ['walk', 'run', 'exit', 'fly', 'enter'].includes(motion)) addCam('wide', null, dur);
      dialogRun = 0;
    }
    if (motion === 'roar') { cams.push({ id: uid('cam'), shot: 'shake', start: clip.start + 0.4, dur: 1.2 }); addCam('close', a.id, dur); }
    if (motion === 'cry' || (motion === 'idle' && b.expr === 'sad')) addCam('close', a.id, dur);
    if (motion === 'look' || motion === 'idle') { clip.motion = 'idle'; }
    if (motion === 'turn') face[a.id] = -face[a.id];
    if (motion === 'surprised' || b.sudden) { fx.push({ id: uid('fx'), type: 'exclaim', start: clip.start, dur: 1, actorId: a.id }); if (b.sudden) cams.push({ id: uid('cam'), shot: 'shake', start: clip.start, dur: 0.4 }); }
    if (motion === 'cast') fx.push({ id: uid('fx'), type: 'sparkle', start: clip.start + 0.6, dur: 1.4, actorId: a.id });
    if (motion === 'sleep') fx.push({ id: uid('fx'), type: 'zzz', start: clip.start + 1, dur: 3, actorId: a.id });
    if (motion === 'fall') fx.push({ id: uid('fx'), type: 'dizzy', start: clip.start + 1, dur: 2, actorId: a.id });
    for (const f of b.fxList || []) {
      fx.push({ id: uid('fx'), type: f.fx, start: clip.start + (f.fx === 'fireball' ? 0.5 : 0.2), dur: fxDur(f.fx), actorId: ['explosion', 'lightning', 'confetti', 'rainbow'].includes(f.fx) ? null : a.id, x: 0.5, y: f.fx === 'rainbow' ? 0.75 : 0.7, s: 1 });
      if (f.shake) cams.push({ id: uid('cam'), shot: 'shake', start: clip.start + 0.2, dur: 0.9 });
    }
    clips.push(clip);
    prevT = clip.start;
    if (!b.parallel) t = clip.start + dur + 0.05;
  }
  }
  closeSent();
  if (carry) {
    carry.loc = s.bg.preset; carry.pos = new Map(actors.map((a) => [a.castId, { x: pos[a.id], facing: face[a.id] }]));
    carry.held = new Map();
    for (const a of actors) { const last = clips.filter((c) => c.actorId === a.id).sort((u, v) => u.start + u.dur - (v.start + v.dur)).pop(); if (last && ['fall', 'sit', 'kneel', 'sleep', 'lie', 'faint'].includes(last.motion)) carry.held.set(a.castId, last.motion); }
  }
  const dir = directScene(s, story, index, opts.total || 1);
  const music = story.genre ? dir.music : moodFor(s);
  const caption = s.text.join(' ').slice(0, 220);
  // set: user location, memory void, genre-appropriate time of day
  let bg = { preset: s.bg.preset || 'meadow', time: s.bg.time || null, weather: s.bg.weather || null };
  let props = defaultProps(s.bg.preset);
  if (String(bg.preset).startsWith('u:')) {
    const L = (opts.customLocs || []).find((l) => 'u:' + l.id === bg.preset);
    if (L) { bg = { ...clone(L.data.bg), time: bg.time || L.data.bg?.time || null, weather: bg.weather || L.data.bg?.weather || null }; props = clone(L.data.props || []).map((p) => ({ ...p, id: uid('prop') })); } else bg.preset = 'meadow';
  }
  if (s.flashback && story.darkness > 0.35 && !s.bg.image) { bg.preset = 'void'; props = []; }
  if (story.genre === 'horror' && ['village', 'meadow', 'park', 'livingroom'].includes(bg.preset)) { bg.preset = 'hallway'; props = []; }
  if (!bg.time && story.time && !LOC_BY_ID[bg.preset]?.painted) bg.time = story.time;
  // events, light changes and sound cues land on the line that mentions them
  const events = [], sfx = [];
  const base = dir.light ? (story.darkness > 0.3 ? 'dark' : null) : null;
  const lights = [{ t: 0, mode: base }];
  for (const n of narration) {
    const tx = n.text.toLowerCase();
    if (/flicker|buzz|strobe/.test(tx)) lights.push({ t: n.start, mode: 'flicker' });
    if (/lights? (?:exploded|went out|died|shattered)|darkness swallowed|plunged into darkness|pitch[- ]black|black abyss|blackness/.test(tx)) lights.push({ t: n.start + n.dur * 0.55, mode: 'blackout' });
    if (/\bdoor\b/.test(tx) && /open/.test(tx)) events.push({ t: n.start + n.dur * 0.6, key: 'doorOpen', val: /left/.test(tx) ? 'left' : /right/.test(tx) ? 'right' : 'center' });
    if (/clock/.test(tx) && /(stretch|melt|morph|fold|moan|scream)/.test(tx)) events.push({ t: n.start, key: 'melt', val: 1 });
    const clk = n.text.match(/\b(\d{1,2}:\d{2})\s*(AM|PM)?/i); if (clk) events.push({ t: n.start, key: 'clock', val: clk[1] });
    if (/(train|triangle of lights|headlights)/.test(tx) && /(light|horn|tearing|approach|came|arriv|roar)/.test(tx) && !/never come/.test(tx)) events.push({ t: n.start, key: 'train', val: { start: n.start, dur: Math.max(3, n.dur + 1.5) } });
    const count = n.text.match(/^\s*((?:\d+\s*(?:\.\.\.|…|\.)\s*)+)$/);
    if (count) { const nums = count[1].match(/\d+/g) || []; nums.forEach((_, i) => sfx.push({ t: Math.round((n.start + (i * n.dur) / nums.length) * 100) / 100, name: 'tick' })); }
    else for (const c of sfxCues(n.text)) sfx.push({ t: Math.round((n.start + c.at * n.dur) * 100) / 100, name: c.name });
    if (/^(snap|crack|bang|boom|crash)[.!]*$/i.test(n.text.trim())) cams.push({ id: uid('cam'), shot: 'shake', start: n.start, dur: 0.5 });
  }
  if (story.genre === 'horror' && narration.length) sfx.push({ t: 0.2, name: 'heartbeat', soft: true });
  const scene = {
    id: s.id, title: sceneTitle(s, index), bg,
    actors: actors.map(({ startX, enter, ...a }) => a), clips, fx, cams, props, ...pickTransition(s, index, opts, music, cont),
    filter: story.genre ? dir.filter : s.flashback ? 'flashback' : 'none', music, intensity: dir.intensity, ambience: ambienceFor(bg.preset, bg),
    lights: lights.some((l) => l.mode) ? lights : null, events: events.length ? events : null, sfx: sfx.length ? sfx : null, narration, camFeel: dir.camera, caption, dur: 0,
  };
  scene.dur = Math.max(autoDuration(scene), Math.round((sentEndMax + 0.5) * 10) / 10);
  tightenScene(scene);
  return scene;
}

// ---- story-aware editing: how should we get INTO this scene?
function sceneCue(sent, hard, isFlash, prevFlash) {
  if (hard) return 'chapter';
  if (isFlash && !prevFlash) return 'flashback-in';
  if (!isFlash && prevFlash) return 'flashback-out';
  if (/\b(suddenly|all of a sudden|out of nowhere|without warning|bang|crash|boom)\b/i.test(sent)) return 'sudden';
  if (/\b(years later|months later|weeks later|days later|the next (?:day|morning|week|year)|next morning|long after|time passed|seasons? passed)\b/i.test(sent)) return 'timeskip';
  if (/\b(hours later|minutes later|moments later|soon after|later that|that night|that evening|afterwards)\b/i.test(sent)) return 'later';
  if (/\b(meanwhile|elsewhere|at the same time)\b|^back (?:at|in) the\b/i.test(sent)) return 'meanwhile';
  if (/\b(dream(?:s|ed|t)?|imagin\w+|vision)\b/i.test(sent)) return 'dream';
  return null;
}
const ACTION_MOTIONS = new Set(['punch', 'kick', 'slash', 'run', 'roar', 'fall', 'block', 'push', 'fly', 'shout', 'cast']);
// Stores the *editorial intent* of the cut; the engine turns it into a style-appropriate transition at render time
function pickTransition(s, index, opts, music, cont) {
  if (index === 0) return { transition: 'auto', cue: 'open' };
  if (s.cue) return { transition: 'auto', cue: s.cue };
  const st = opts.story || {};
  if (['horror', 'thriller', 'tragedy', 'noir', 'romance'].includes(st.genre)) return cont ? { transition: st.genre === 'horror' ? 'dissolve' : 'cut', transDur: st.genre === 'horror' ? 0.6 : undefined } : { transition: st.transition || 'fade', transDur: st.genre === 'horror' ? 1.1 : undefined };
  const action = s.beats.filter((b) => ACTION_MOTIONS.has(b.motion)).length;
  const firstAction = s.beats[0] && ACTION_MOTIONS.has(s.beats[0].motion);
  if (firstAction || (action >= 3 && music === 'epic')) return { transition: 'auto', cue: 'action' };
  if (music === 'mystery') return { transition: 'auto', cue: 'tense' };
  if (music === 'sad' || music === 'calm') return { transition: 'auto', cue: 'calm' };
  if (cont) return { transition: 'auto', cue: 'continuous' };
  return { transition: 'auto' };
}

function fxDur(type) { return EFFECTS[type]?.dur || { explosion: 1.2, lightning: 0.9, fire: 3, fireball: 1.6, smoke: 1.5, sparkle: 1.6, hearts: 2, confetti: 3, notes: 2.5, question: 1.4, exclaim: 1, dizzy: 2, zzz: 3, rainbow: 3 }[type] || 1.5; }

function moodFor(s) {
  const all = s.text.join(' ').toLowerCase() + ' ' + s.beats.map((b) => b.motion).join(' ');
  if (/\b(roar|punch|slash|kick|fight|battle|attack|dragon|explosion|chase|run)\b/.test(all)) return 'epic';
  if (/\b(scared|dark|haunted|ghost|creep|sneak|noise|night|mystery|strange)\b/.test(all)) return 'mystery';
  if (/\b(cry|sad|tears|lonely|goodbye|lost)\b/.test(all)) return 'sad';
  if (/\b(dance|party|cheer|happy|laugh|celebrate|fun|play)\b/.test(all)) return 'happy';
  if (/\b(sleep|bed|calm|quiet|gentle|dream|moon)\b/.test(all)) return 'calm';
  return 'adventure';
}
function sceneTitle(s, i) {
  const first = (s.text[0] || '').replace(/^(suddenly|then|later|meanwhile|finally),?\s*/i, '');
  const t = first.split(/[,.!?;]/)[0].trim();
  return t ? (t.length > 42 ? t.slice(0, 40) + '…' : t) : `Scene ${i + 1}`;
}
function defaultProps(preset) {
  const P = (type, x, s = 1, front = false) => ({ id: uid('prop'), type, x, y: 0.84, s, front, flip: false });
  switch (preset) {
    case 'forest': case 'darkforest': return [P('tree', 0.06, 1.2), P('bush', 0.94, 1.1, true), P('rock', 0.85, 0.7)];
    case 'meadow': return [P('flowers', 0.15, 1), P('flowers', 0.8, 1.2), P('tree', 0.95, 1)];
    case 'park': return [P('bench', 0.82, 1), P('lamp', 0.05, 1), P('bush', 0.25, 0.8)];
    case 'village': return [P('fence', 0.1, 0.9), P('sign', 0.88, 1)];
    case 'city': return [P('lamp', 0.12, 1), P('car', 0.86, 0.8)];
    case 'beach': return [P('rock', 0.9, 0.6)];
    case 'farm': return [P('fence', 0.12, 1), P('crate', 0.9, 0.8)];
    case 'space': return [P('rocket', 0.88, 0.9)];
    case 'cave': return [P('chest', 0.86, 1), P('rock', 0.1, 1)];
    case 'desert': return [P('rock', 0.1, 0.8)];
    case 'snow': return [P('pine', 0.06, 0.8)];
    default: return [];
  }
}

// Highlight spans for the "What the studio understood" panel
export function highlights(raw, parsed) {
  const text = normalize(raw);
  const spans = [];
  const push = (re, kind) => { re.lastIndex = 0; let m; while ((m = re.exec(text))) { if (!m[0]) { re.lastIndex++; continue; } spans.push({ s: m.index, e: m.index + m[0].length, kind }); } };
  push(/"[^"]*"/g, 'dialogue');
  for (const c of parsed.cast) { const terms = [c.name, c.name.split(' ')[0], c.role].filter(Boolean); for (const t of terms) push(new RegExp('\\b' + reEsc(t) + "(?:'s)?\\b", 'gi'), 'char'); }
  for (const l of LOCATIONS) for (const k of l.kw) push(new RegExp('\\b' + reEsc(k) + '\\b', 'gi'), 'loc');
  for (const v of VERBS) push(new RegExp(v.re.source, 'gi'), 'action');
  for (const e of EMOTIONS) push(new RegExp(e.re.source, 'gi'), 'emotion');
  for (const f of FX_WORDS) push(new RegExp(f.re.source, 'gi'), 'fx');
  spans.sort((a, b) => a.s - b.s || (b.e - b.s) - (a.e - a.s));
  const out = []; let end = -1;
  for (const s of spans) { if (s.s >= end) { out.push(s); end = s.e; } else if (s.kind !== 'dialogue' && out.length && out[out.length - 1].kind === 'dialogue') { /* inside dialogue: skip */ } }
  return { text, spans: out };
}
