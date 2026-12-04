// Motion presets: keyframed poses on a normalised 0..1 timeline.
import { REST, BONES } from './rig.js';
import { ease, lerp } from './util.js';

const K = (t, pose) => ({ t, ...pose });
const ARMS_REST = { uaR: 6, faR: 8, uaL: -6, faL: 8 };

export const MOTIONS = [
  { id: 'idle', name: 'Idle', icon: '🧍', cat: 'Basics', loop: true, cycle: 3, dur: 3, keys: [K(0, { ...ARMS_REST }), K(0.5, { uaR: 9, faR: 13, uaL: -9, faL: 13, hipY: 1.5, head: 2 }), K(1, { ...ARMS_REST })] },
  { id: 'walk', name: 'Walk', icon: '🚶', cat: 'Basics', loop: true, cycle: 1, dur: 3, travel: true, sfx: 'step', keys: [
    K(0, { thR: 24, shR: -4, thL: -20, shL: -14, uaR: -20, faR: 14, uaL: 20, faL: 14, hipY: 7, lean: 4 }),
    K(0.25, { thR: 4, shR: -4, thL: 6, shL: -50, uaR: 0, faR: 10, uaL: 0, faL: 10, hipY: 1, lean: 4 }),
    K(0.5, { thR: -20, shR: -14, thL: 24, shL: -4, uaR: 20, faR: 14, uaL: -20, faL: 14, hipY: 7, lean: 4 }),
    K(0.75, { thR: 6, shR: -50, thL: 4, shL: -4, uaR: 0, faR: 10, uaL: 0, faL: 10, hipY: 1, lean: 4 }),
    K(1, { thR: 24, shR: -4, thL: -20, shL: -14, uaR: -20, faR: 14, uaL: 20, faL: 14, hipY: 7, lean: 4 })] },
  { id: 'run', name: 'Run', icon: '🏃', cat: 'Basics', loop: true, cycle: 0.6, dur: 2, travel: true, keys: [
    K(0, { thR: 42, shR: -22, thL: -34, shL: -55, uaR: -48, faR: 75, uaL: 48, faL: 70, hipY: 6, lean: 15 }),
    K(0.25, { thR: 5, shR: -10, thL: 10, shL: -110, uaR: 0, faR: 75, uaL: 0, faL: 75, hipY: -8, lean: 15 }),
    K(0.5, { thR: -34, shR: -55, thL: 42, shL: -22, uaR: 48, faR: 70, uaL: -48, faL: 75, hipY: 6, lean: 15 }),
    K(0.75, { thR: 10, shR: -110, thL: 5, shL: -10, uaR: 0, faR: 75, uaL: 0, faL: 75, hipY: -8, lean: 15 }),
    K(1, { thR: 42, shR: -22, thL: -34, shL: -55, uaR: -48, faR: 75, uaL: 48, faL: 70, hipY: 6, lean: 15 })] },
  { id: 'sneak', name: 'Sneak', icon: '🥷', cat: 'Basics', loop: true, cycle: 1.4, dur: 3, travel: true, keys: [
    K(0, { thR: 35, shR: -40, thL: -10, shL: -50, uaR: 70, faR: 70, uaL: 50, faL: 80, hipY: 18, lean: 22, head: -10 }),
    K(0.5, { thR: -10, shR: -50, thL: 35, shL: -40, uaR: 60, faR: 80, uaL: 60, faL: 70, hipY: 16, lean: 22, head: -10 }),
    K(1, { thR: 35, shR: -40, thL: -10, shL: -50, uaR: 70, faR: 70, uaL: 50, faL: 80, hipY: 18, lean: 22, head: -10 })] },
  { id: 'jump', name: 'Jump', icon: '🦘', cat: 'Basics', dur: 1.1, sfx: 'boing', keys: [
    K(0, { ...ARMS_REST }),
    K(0.18, { thR: 45, shR: -85, thL: 40, shL: -85, hipY: 28, uaR: -35, uaL: -40, lean: 18 }),
    K(0.38, { thR: -4, shR: 0, thL: -8, shL: 0, hipY: -70, uaR: 165, faR: 5, uaL: 160, faL: 5, lean: -2 }),
    K(0.55, { thR: 55, shR: -95, thL: 48, shL: -95, hipY: -115, uaR: 140, faR: 20, uaL: 135, faL: 20 }),
    K(0.8, { thR: 40, shR: -80, thL: 35, shL: -80, hipY: 24, uaR: 30, faR: 30, uaL: 25, faL: 30, lean: 15 }),
    K(1, { ...ARMS_REST })] },
  { id: 'sit', name: 'Sit', icon: '🪑', cat: 'Basics', dur: 0.9, hold: true, keys: [
    K(0, { ...ARMS_REST }),
    K(1, { thR: 88, shR: -88, thL: 84, shL: -86, hipY: 44, lean: -4, uaR: 40, faR: 40, uaL: 30, faL: 45 })] },
  { id: 'kneel', name: 'Kneel', icon: '🧎', cat: 'Basics', dur: 0.9, hold: true, keys: [
    K(0, { ...ARMS_REST }),
    K(1, { thR: 80, shR: -85, thL: -5, shL: -88, hipY: 40, lean: 5, uaR: 30, faR: 30, uaL: 0, faL: 10, head: 10 })] },
  { id: 'lie', name: 'Lie down', icon: '🛌', cat: 'Basics', dur: 1.2, hold: true, keys: [K(0, {}), K(0.5, { thR: 30, shR: -40, hipY: 20, lean: 10 }), K(1, { rot: -88, hipY: 8, uaR: 20, uaL: -10 })] },
  { id: 'turn', name: 'Turn around', icon: '🔄', cat: 'Basics', dur: 0.6, hold: true, turn: true, keys: [K(0, { ...ARMS_REST }), K(0.5, { hipY: 3, uaR: 15, uaL: -15 }), K(1, { ...ARMS_REST })] },
  { id: 'enter', name: 'Enter', icon: '➡️', cat: 'Basics', loop: true, cycle: 1, dur: 2.5, travel: true, alias: 'walk' },
  { id: 'fly', name: 'Fly', icon: '🕊️', cat: 'Basics', loop: true, cycle: 1.2, dur: 3, travel: true, sfx: 'whoosh', keys: [
    K(0, { hipY: -130, lean: 55, thR: -25, shR: -20, thL: -35, shL: -15, uaR: 150, faR: 0, uaL: 140, faL: 5, wing: -30, head: -40 }),
    K(0.5, { hipY: -145, lean: 55, thR: -35, shR: -25, thL: -28, shL: -20, uaR: 155, faR: 0, uaL: 145, faL: 5, wing: 35, head: -40 }),
    K(1, { hipY: -130, lean: 55, thR: -25, shR: -20, thL: -35, shL: -15, uaR: 150, faR: 0, uaL: 140, faL: 5, wing: -30, head: -40 })] },
  { id: 'hover', name: 'Hover', icon: '🪽', cat: 'Basics', loop: true, cycle: 1, dur: 3, keys: [
    K(0, { hipY: -80, thR: 10, shR: -20, thL: -5, shL: -25, uaR: 30, uaL: -20, wing: -25 }),
    K(0.5, { hipY: -92, thR: 12, shR: -25, thL: -3, shL: -30, uaR: 35, uaL: -15, wing: 35 }),
    K(1, { hipY: -80, thR: 10, shR: -20, thL: -5, shL: -25, uaR: 30, uaL: -20, wing: -25 })] },

  { id: 'talk', name: 'Talk', icon: '💬', cat: 'Expressive', loop: true, cycle: 2, dur: 2.5, talking: true, keys: [
    K(0, { uaR: 22, faR: 70, uaL: -4, faL: 12, head: 3 }), K(0.3, { uaR: 38, faR: 50, uaL: -4, faL: 12, head: -2 }),
    K(0.6, { uaR: 18, faR: 85, uaL: -6, faL: 15, head: 4 }), K(1, { uaR: 22, faR: 70, uaL: -4, faL: 12, head: 3 })] },
  { id: 'shout', name: 'Shout', icon: '📢', cat: 'Expressive', loop: true, cycle: 1, dur: 2, talking: true, expr: 'determined', keys: [
    K(0, { lean: 10, uaR: 60, faR: 60, uaL: -20, faL: 20, head: -8 }), K(0.5, { lean: 14, uaR: 80, faR: 40, uaL: -25, faL: 25, head: -12 }), K(1, { lean: 10, uaR: 60, faR: 60, uaL: -20, faL: 20, head: -8 })] },
  { id: 'wave', name: 'Wave', icon: '👋', cat: 'Expressive', loop: true, cycle: 0.9, dur: 2, expr: 'happy', keys: [
    K(0, { uaR: 145, faR: 15, head: -4 }), K(0.5, { uaR: 150, faR: 55, head: -6 }), K(1, { uaR: 145, faR: 15, head: -4 })] },
  { id: 'point', name: 'Point', icon: '👉', cat: 'Expressive', dur: 0.5, hold: true, keys: [K(0, { ...ARMS_REST }), K(1, { uaR: 92, faR: 2, head: -4, lean: 3 })] },
  { id: 'think', name: 'Think', icon: '🤔', cat: 'Expressive', loop: true, cycle: 3, dur: 3, expr: 'thinking', keys: [
    K(0, { uaR: 25, faR: 140, uaL: 25, faL: 85, head: -12 }), K(0.5, { uaR: 25, faR: 138, uaL: 25, faL: 85, head: -16, hipY: 1 }), K(1, { uaR: 25, faR: 140, uaL: 25, faL: 85, head: -12 })] },
  { id: 'nod', name: 'Nod', icon: '🙂', cat: 'Expressive', loop: true, cycle: 0.7, dur: 1.5, keys: [K(0, { head: 0 }), K(0.5, { head: 18, neck: 6 }), K(1, { head: 0 })] },
  { id: 'shrug', name: 'Shrug', icon: '🤷', cat: 'Expressive', dur: 1.2, keys: [K(0, { ...ARMS_REST }), K(0.35, { uaR: -20, faR: 110, uaL: 20, faL: 110, head: 12, hipY: -3 }), K(0.7, { uaR: -20, faR: 110, uaL: 20, faL: 110, head: 12, hipY: -3 }), K(1, { ...ARMS_REST })] },
  { id: 'bow', name: 'Bow', icon: '🙇', cat: 'Expressive', dur: 1.6, keys: [K(0, { ...ARMS_REST }), K(0.4, { lean: 55, uaR: -8, uaL: -8, head: 5 }), K(0.6, { lean: 55, uaR: -8, uaL: -8, head: 5 }), K(1, { ...ARMS_REST })] },
  { id: 'clap', name: 'Clap', icon: '👏', cat: 'Expressive', loop: true, cycle: 0.45, dur: 2, expr: 'happy', sfx: 'clap', keys: [
    K(0, { uaR: 55, faR: 55, uaL: 40, faL: 75 }), K(0.5, { uaR: 45, faR: 85, uaL: 30, faL: 95 }), K(1, { uaR: 55, faR: 55, uaL: 40, faL: 75 })] },
  { id: 'cheer', name: 'Cheer', icon: '🙌', cat: 'Expressive', loop: true, cycle: 0.8, dur: 2, expr: 'happy', sfx: 'cheer', keys: [
    K(0, { uaR: 165, faR: 10, uaL: 155, faL: 10, hipY: 0 }), K(0.5, { uaR: 175, faR: 20, uaL: 165, faL: 20, hipY: -14, thR: 6, thL: -6 }), K(1, { uaR: 165, faR: 10, uaL: 155, faL: 10, hipY: 0 })] },
  { id: 'laugh', name: 'Laugh', icon: '😂', cat: 'Expressive', loop: true, cycle: 0.5, dur: 2, expr: 'happy', talking: true, keys: [
    K(0, { lean: -8, head: -14, uaR: 30, faR: 95, uaL: 20, faL: 100 }), K(0.5, { lean: -3, head: -8, uaR: 32, faR: 92, uaL: 22, faL: 98, hipY: 2 }), K(1, { lean: -8, head: -14, uaR: 30, faR: 95, uaL: 20, faL: 100 })] },
  { id: 'cry', name: 'Cry', icon: '😭', cat: 'Expressive', loop: true, cycle: 1, dur: 2.5, expr: 'crying', keys: [
    K(0, { head: 20, lean: 8, uaR: 120, faR: 120, uaL: 110, faL: 125 }), K(0.5, { head: 22, lean: 10, uaR: 122, faR: 118, uaL: 112, faL: 122, hipY: 2 }), K(1, { head: 20, lean: 8, uaR: 120, faR: 120, uaL: 110, faL: 125 })] },
  { id: 'scared', name: 'Tremble', icon: '😨', cat: 'Expressive', loop: true, cycle: 0.16, dur: 2, expr: 'scared', keys: [
    K(0, { lean: -12, uaR: 100, faR: 85, uaL: 95, faL: 90, hipY: 6, thR: 10, shR: -15, hipX: -1 }), K(0.5, { lean: -11, uaR: 101, faR: 84, uaL: 96, faL: 89, hipY: 6, thR: 10, shR: -15, hipX: 1 }), K(1, { lean: -12, uaR: 100, faR: 85, uaL: 95, faL: 90, hipY: 6, thR: 10, shR: -15, hipX: -1 })] },
  { id: 'surprised', name: 'Gasp', icon: '😮', cat: 'Expressive', dur: 0.7, hold: true, expr: 'surprised', keys: [K(0, { ...ARMS_REST }), K(0.3, { lean: -10, hipY: -6, uaR: 50, faR: 60, uaL: 40, faL: 70 }), K(1, { lean: -6, uaR: 40, faR: 50, uaL: 30, faL: 60 })] },
  { id: 'hug', name: 'Hug', icon: '🤗', cat: 'Expressive', dur: 0.8, hold: true, expr: 'happy', keys: [K(0, { ...ARMS_REST }), K(1, { uaR: 80, faR: 40, uaL: 85, faL: 40, lean: 6 })] },
  { id: 'dance', name: 'Dance', icon: '💃', cat: 'Expressive', loop: true, cycle: 1.2, dur: 3, expr: 'happy', keys: [
    K(0, { lean: -8, uaR: 150, faR: 30, uaL: 20, faL: 60, thR: 30, shR: -60, hipY: 6, head: -6 }),
    K(0.25, { lean: 0, uaR: 100, faR: 60, uaL: 100, faL: 60, hipY: -4 }),
    K(0.5, { lean: 8, uaR: 20, faR: 60, uaL: 150, faL: 30, thL: 30, shL: -60, hipY: 6, head: 6 }),
    K(0.75, { lean: 0, uaR: 100, faR: 60, uaL: 100, faL: 60, hipY: -4 }),
    K(1, { lean: -8, uaR: 150, faR: 30, uaL: 20, faL: 60, thR: 30, shR: -60, hipY: 6, head: -6 })] },
  { id: 'sleep', name: 'Sleep', icon: '😴', cat: 'Expressive', dur: 1.5, hold: true, expr: 'sleepy', keys: [K(0, {}), K(0.5, { thR: 30, shR: -40, hipY: 20, lean: 10, head: 15 }), K(1, { rot: -88, hipY: 8, uaR: 30, faR: 60, uaL: -10, head: 10 })] },

  { id: 'punch', name: 'Punch', icon: '👊', cat: 'Action', dur: 0.8, sfx: 'hit', expr: 'determined', keys: [
    K(0, { uaR: 40, faR: 100, uaL: 50, faL: 110, thR: 18, shR: -10, thL: -14, shL: -6, hipY: 4 }),
    K(0.3, { uaR: 30, faR: 110, uaL: 55, faL: 110, lean: -6, thR: 18, shR: -10, thL: -14, hipY: 4 }),
    K(0.45, { uaR: 92, faR: 0, uaL: 30, faL: 110, lean: 16, thR: 26, shR: -12, thL: -18, hipY: 6 }),
    K(0.7, { uaR: 40, faR: 100, uaL: 50, faL: 110, thR: 18, shR: -10, thL: -14, hipY: 4 }),
    K(1, { uaR: 40, faR: 100, uaL: 50, faL: 110, thR: 18, shR: -10, thL: -14, shL: -6, hipY: 4 })] },
  { id: 'kick', name: 'Kick', icon: '🦵', cat: 'Action', dur: 0.9, sfx: 'hit', expr: 'determined', keys: [
    K(0, { uaR: 40, faR: 90, uaL: 40, faL: 90 }), K(0.3, { thR: 60, shR: -100, lean: -10, uaR: 40, faR: 90, uaL: 50, faL: 90 }),
    K(0.5, { thR: 92, shR: -2, lean: -22, uaR: -30, faR: 40, uaL: 70, faL: 40 }), K(0.8, { thR: 30, shR: -40, uaR: 40, faR: 90, uaL: 40, faL: 90 }), K(1, { uaR: 40, faR: 90, uaL: 40, faL: 90 })] },
  { id: 'draw', name: 'Draw sword', icon: '🗡️', cat: 'Action', dur: 1.2, hold: true, draws: true, sfx: 'sword', expr: 'determined', keys: [
    K(0, { ...ARMS_REST }), K(0.35, { uaR: -25, faR: 70, lean: 4 }), K(0.6, { uaR: 165, faR: 10, lean: -4 }),
    K(1, { uaR: 55, faR: 45, uaL: 30, faL: 70, thR: 22, shR: -14, thL: -16, shL: -8, lean: 6, hipY: 5 })] },
  { id: 'slash', name: 'Sword slash', icon: '⚔️', cat: 'Action', dur: 0.8, armed: true, sfx: 'swish', expr: 'angry', keys: [
    K(0, { uaR: 55, faR: 45, thR: 22, shR: -14, thL: -16, hipY: 5 }), K(0.35, { uaR: 170, faR: 15, lean: -8, thR: 22, shR: -14, thL: -16, hipY: 5 }),
    K(0.55, { uaR: 60, faR: 0, lean: 22, thR: 32, shR: -16, thL: -20, hipY: 8 }), K(1, { uaR: 55, faR: 45, thR: 22, shR: -14, thL: -16, hipY: 5 })] },
  { id: 'block', name: 'Block', icon: '🛡️', cat: 'Action', dur: 0.6, hold: true, keys: [K(0, { ...ARMS_REST }), K(1, { uaR: 80, faR: 80, uaL: 70, faL: 90, lean: -6, thR: 15, thL: -15, hipY: 5 })] },
  { id: 'roar', name: 'Roar', icon: '🦖', cat: 'Action', dur: 2, sfx: 'roar', expr: 'angry', keys: [
    K(0, { ...ARMS_REST }), K(0.2, { lean: -16, head: -28, uaR: 120, faR: 40, uaL: 115, faL: 40, mouth: 0.6, hipY: -4 }),
    K(0.45, { lean: 16, head: 8, uaR: 70, faR: 50, uaL: 65, faL: 55, mouth: 1, hipX: 2 }), K(0.55, { lean: 18, head: 8, uaR: 72, faR: 50, uaL: 66, faL: 55, mouth: 1, hipX: -2 }),
    K(0.8, { lean: 16, head: 6, uaR: 70, faR: 50, uaL: 65, faL: 55, mouth: 0.9 }), K(1, { ...ARMS_REST, mouth: 0 })] },
  { id: 'cast', name: 'Cast spell', icon: '✨', cat: 'Action', dur: 1.6, sfx: 'magic', fx: 'sparkle', expr: 'determined', keys: [
    K(0, { ...ARMS_REST }), K(0.3, { uaR: 160, faR: 20, uaL: 150, faL: 20, lean: -6 }), K(0.6, { uaR: 95, faR: 0, uaL: 88, faL: 5, lean: 10 }), K(0.85, { uaR: 95, faR: 0, uaL: 88, faL: 5, lean: 10 }), K(1, { ...ARMS_REST })] },
  { id: 'fall', name: 'Fall down', icon: '🤕', cat: 'Action', dur: 1.2, hold: true, sfx: 'thud', expr: 'surprised', keys: [
    K(0, { ...ARMS_REST }), K(0.3, { uaR: 150, faR: 30, uaL: 140, faL: 30, rot: -18, thR: 30 }), K(1, { rot: -90, uaR: 160, uaL: 150, thR: 20, shR: -30, hipY: 6 })] },
  { id: 'pickup', name: 'Pick up', icon: '🤲', cat: 'Action', dur: 1.4, keys: [K(0, { ...ARMS_REST }), K(0.45, { lean: 65, uaR: 0, faR: 10, uaL: 5, faL: 10, thR: 20, shR: -30, hipY: 6 }), K(0.6, { lean: 65, uaR: 0, faR: 10, uaL: 5, faL: 10, thR: 20, shR: -30, hipY: 6 }), K(1, { uaR: 60, faR: 70, uaL: 55, faL: 75 })] },
  { id: 'push', name: 'Push', icon: '🫸', cat: 'Action', loop: true, cycle: 1.2, dur: 2, keys: [K(0, { lean: 25, uaR: 85, faR: 10, uaL: 80, faL: 15, thR: 30, shR: -20, thL: -30, shL: -10, hipY: 8 }), K(0.5, { lean: 30, uaR: 82, faR: 20, uaL: 78, faL: 25, thR: 34, shR: -24, thL: -34, shL: -12, hipY: 10 }), K(1, { lean: 25, uaR: 85, faR: 10, uaL: 80, faL: 15, thR: 30, shR: -20, thL: -30, shL: -10, hipY: 8 })] },
  { id: 'climb', name: 'Climb', icon: '🧗', cat: 'Action', loop: true, cycle: 1, dur: 2, keys: [K(0, { uaR: 170, faR: 10, uaL: 120, faL: 40, thR: 70, shR: -90, thL: 10, hipY: -20 }), K(0.5, { uaR: 120, faR: 40, uaL: 170, faL: 10, thL: 70, shL: -90, thR: 10, hipY: -40 }), K(1, { uaR: 170, faR: 10, uaL: 120, faL: 40, thR: 70, shR: -90, thL: 10, hipY: -20 })] },
  { id: 'swim', name: 'Swim', icon: '🏊', cat: 'Action', loop: true, cycle: 1.2, dur: 3, travel: true, keys: [K(0, { rot: 0, lean: 80, hipY: -60, uaR: 180, faR: 0, uaL: 60, faL: 0, thR: -10, thL: -30 }), K(0.5, { lean: 80, hipY: -62, uaR: 60, faR: 0, uaL: 180, faL: 0, thR: -30, thL: -10 }), K(1, { lean: 80, hipY: -60, uaR: 180, faR: 0, uaL: 60, faL: 0, thR: -10, thL: -30 })] },
];

const byId = new Map();
export function registerMotions(list) { for (const m of list) byId.set(m.id, m); }
registerMotions(MOTIONS);
export function getMotion(id, custom) {
  if (custom) { const c = custom.find((m) => m.id === id); if (c) return c; }
  const m = byId.get(id) || byId.get('idle');
  return m.alias ? { ...byId.get(m.alias), ...m, keys: byId.get(m.alias).keys } : m;
}

const full = (k) => { const o = { ...REST, mouth: 0 }; for (const b in k) if (b !== 't') o[b] = k[b]; return o; };

export function poseAt(motion, lt) {
  const keys = motion.keys || [];
  if (!keys.length) return { ...REST };
  let p;
  if (motion.loop) p = ((lt / (motion.cycle || motion.dur || 1)) % 1 + 1) % 1;
  else if (motion.hold) p = Math.min(1, Math.max(0, lt / (motion.dur || 1)));
  else p = ((lt / (motion.dur || 1)) % 1 + 1) % 1;
  return samplePose(keys, p);
}
export function samplePose(keys, p) {
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].t < p) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  if (a === b || b.t <= a.t) return full(p >= b.t ? b : a);
  const k = ease.inOut(Math.min(1, Math.max(0, (p - a.t) / (b.t - a.t))));
  return blendPose(full(a), full(b), k);
}
export function blendPose(A, B, k) {
  const o = {};
  const keys = new Set([...Object.keys(A), ...Object.keys(B)]);
  for (const b of keys) { const x = A[b] ?? REST[b] ?? 0, y = B[b] ?? REST[b] ?? 0; o[b] = typeof x === 'number' && typeof y === 'number' ? lerp(x, y, k) : (k < 0.5 ? x : y); }
  return o;
}
export { BONES };
