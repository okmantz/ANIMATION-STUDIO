// Pacing pass: removes dead air so a film never stalls.
// Every gap between spoken lines (narration or dialogue) is squeezed down to a short breath,
// unless the gap is carrying real action (a fight, a chase, a fall), which keeps a little more room.
// Everything after a cut point slides earlier together, so lip-sync, camera moves, sounds and
// effects all stay locked to the lines they belong to.

const r2 = (x) => Math.round(x * 100) / 100;
const ACTION = /^(punch|kick|slash|run|fall|roar|cast|fly|jump|attack|push|hug|exit|block|dash|chase|faint|dance|swim)$/;

// Move everything at/after `at` by d seconds (d < 0 pulls earlier). Items spanning the cut shrink.
export function shiftAll(scene, at, d, minDur = 0.8) {
  const keys = [['clips', 'start', 'dur'], ['fx', 'start', 'dur'], ['cams', 'start', 'dur'], ['narration', 'start', 'dur'], ['sfx', 't'], ['lights', 't'], ['events', 't']];
  for (const [k, sk, dk] of keys) for (const it of scene[k] || []) {
    const s = it[sk] || 0;
    if (d >= 0) {
      if (s >= at - 1e-4) it[sk] = r2(s + d);
      else if (dk && s + (it[dk] || 0) > at + 1e-4) it[dk] = r2(it[dk] + d);
      continue;
    }
    const cut = -d;
    if (s >= at + cut - 1e-4) it[sk] = r2(s - cut);
    else if (s >= at) { it[sk] = r2(at); if (dk) it[dk] = r2(Math.max(Math.min(minDur, it[dk]), (it[dk] || 0) - (at + cut - s))); }
    else if (dk && s + (it[dk] || 0) > at) { const inside = Math.min(cut, s + it[dk] - at); it[dk] = r2(Math.max(Math.min(minDur, it[dk]), it[dk] - inside)); }
    if (k === 'events' && it.val && typeof it.val === 'object' && it.val.start != null) it.val.start = it[sk];
  }
}

function speechSpans(sc) {
  const out = [];
  for (const n of sc.narration || []) if (n.dur > 0) out.push([n.start, n.start + n.dur]);
  for (const c of sc.clips || []) if (c.say) out.push([c.start, c.start + (c.voiced ? c.voiced + 0.1 : c.dur)]);
  out.sort((a, b) => a[0] - b[0]);
  const m = [];
  for (const s of out) { const L = m[m.length - 1]; if (L && s[0] <= L[1] + 0.02) L[1] = Math.max(L[1], s[1]); else m.push([...s]); }
  return m;
}
function actionIn(sc, a, b) {
  return (sc.clips || []).some((c) => !c.say && ACTION.test(c.motion || '') && c.start < b - 0.1 && c.start + c.dur > a + 0.1);
}

// o.gap: breath between lines · o.lead: max wait before the first line · o.tail: hold after the last line
export function tightenScene(sc, o = {}) {
  if (!sc || sc.titleCard || sc.lockTiming) return sc;
  const gap = o.gap ?? 0.32, lead = o.lead ?? 0.8, tail = o.tail ?? 0.55;
  let spans = speechSpans(sc);
  if (!spans.length) return sc;
  // walk backwards so earlier cut points never move
  for (let i = spans.length - 1; i > 0; i--) {
    const end = spans[i - 1][1], next = spans[i][0], g = next - end;
    const allow = actionIn(sc, end, next) ? Math.min(g, 1.4) : gap;
    if (g > allow + 0.05) shiftAll(sc, end + allow * 0.5, -(g - allow));
  }
  spans = speechSpans(sc);
  const first = spans[0][0];
  const allowLead = actionIn(sc, 0, first) ? Math.min(first, 1.6) : lead;
  if (first > allowLead + 0.05) shiftAll(sc, Math.min(0.35, allowLead * 0.4), -(first - allowLead));
  spans = speechSpans(sc);
  const lastSpeech = spans[spans.length - 1][1];
  let lastAct = 0;
  for (const c of sc.clips || []) lastAct = Math.max(lastAct, c.start + Math.min(c.dur, 2.2));
  for (const f of sc.fx || []) lastAct = Math.max(lastAct, f.start + Math.min(f.dur, 1.2));
  const want = Math.max(lastSpeech + tail, Math.min(lastAct + 0.25, lastSpeech + 1.6), 1.6);
  sc.dur = r2(want);
  // nothing may outlive the scene
  for (const k of ['clips', 'fx', 'cams', 'narration']) for (const it of sc[k] || []) if (it.start + it.dur > sc.dur + 0.5) it.dur = r2(Math.max(0.3, sc.dur + 0.5 - it.start));
  return sc;
}

export function tightenProject(project, o) { for (const sc of project.scenes || []) tightenScene(sc, o); return project; }
