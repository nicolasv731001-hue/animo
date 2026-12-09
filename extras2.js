/* Animo — extras 2 : objectifs d'équipe en direct, projection salle (écran d'ambiance), assistant d'énergie de la salle. */
const L = require('./lib');
const C = require('./catalog');
const { now, allPlayers, ranking, teamCount, teamTotals } = L;
let X = {}; const init = (c) => { X = c; };
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n || 60);

/* ---------- Objectifs en direct ---------- */
const totalAll = (ev) => allPlayers(ev).reduce((a, p) => a + (p.score || 0), 0) + Object.values(ev.teamPts || {}).reduce((a, v) => a + v, 0);
const tsum = (ev) => teamTotals(ev).map((t) => Object.assign({}, t, { val: allPlayers(ev).filter((p) => p.team === t.team).reduce((a, p) => a + (p.score || 0), 0) + ((ev.teamPts || {})[t.team] || 0) }));
function progress(ev, g) {
  if (g.scope === 'all') return [{ name: 'La salle', emoji: '🎉', val: Math.max(0, totalAll(ev) - g.base), color: '#ffd23f' }];
  if (g.scope === 'race') return tsum(ev).map((t) => ({ team: t.team, name: t.name, emoji: t.emoji, color: t.color, val: Math.max(0, t.val - (g.bases[t.team] || 0)) })).sort((a, b) => b.val - a.val);
  const i = +g.scope.slice(5), t = tsum(ev).find((x) => x.team === i); return t ? [{ team: i, name: t.name, emoji: t.emoji, color: t.color, val: Math.max(0, t.val - (g.bases[i] || 0)) }] : [];
}
function goalHost(ev, a, d) {
  const gs = ev.goals || (ev.goals = []);
  if (a === 'goal.add') {
    const label = clean(d.label, 80), target = Math.round(+d.target); if (!label || !(target > 0 && target <= 100000)) return { err: 'Intitulé et objectif (nombre de points) requis' };
    let scope = String(d.scope || 'all'); if (scope !== 'all' && scope !== 'race' && !/^team:\d$/.test(scope)) scope = 'all'; if (scope !== 'all' && teamCount(ev) < 2) return { err: 'Active d\'abord les équipes (onglet Soirée)' };
    const until = ['none', 'break', 'time'].includes(d.until) ? d.until : 'none', mins = Math.max(1, Math.min(600, +d.mins || 10));
    gs.forEach((g) => { if (g.state === 'open' && g.label === label) g.state = 'cancelled'; });
    const g = { id: X.rid(3), label, target, scope, until, endsAt: until === 'time' ? now() + mins * 60000 : 0, bonus: Math.max(0, Math.min(1000, +d.bonus || 0)), reward: clean(d.reward, 80), base: totalAll(ev), bases: Object.fromEntries(tsum(ev).map((t) => [t.team, t.val])), state: 'open', t: now() };
    gs.push(g); if (gs.length > 40) gs.shift(); return { ok: true };
  }
  if (a === 'goal.cancel') { const g = gs.find((x) => x.id === d.id); if (g && g.state === 'open') g.state = 'cancelled'; return { ok: true }; }
  if (a === 'goal.del') { ev.goals = gs.filter((x) => x.id !== d.id); return { ok: true }; }
  return { err: 'Action inconnue' };
}
function finish(ev, g, won, winners) {
  g.state = won ? 'won' : 'lost'; g.doneAt = now(); g.winner = winners || null;
  if (won) {
    L.fx(ev, 'tada');
    if (g.bonus > 0) { const ps = allPlayers(ev).filter((p) => g.scope === 'all' || (winners && p.team === winners.team)); ps.forEach((p) => L.award(ev, null, p.id, g.bonus, 'objectif')); }
    ev.live.msg = { id: ++ev.live.seq, text: '🎯 Objectif atteint : ' + g.label + (winners && winners.name ? ' — ' + winners.emoji + ' ' + winners.name : '') + (g.reward ? ' · ' + g.reward : ''), style: 'party', to: 'all', until: now() + 9000 };
  } else ev.live.msg = { id: ++ev.live.seq, text: '⌛ Objectif manqué : ' + g.label, style: 'info', to: 'all', until: now() + 6000 };
}
function goalTick(ev, t) {
  let ch = false; (ev.goals || []).forEach((g) => {
    if (g.state !== 'open') return; const pr = progress(ev, g), top = pr[0];
    if (top && top.val >= g.target) { finish(ev, g, true, g.scope === 'all' ? null : top); ch = true; }
    else if (g.until === 'time' && t >= g.endsAt) { finish(ev, g, false); ch = true; }
  }); return ch;
}
function onBreak(ev) { (ev.goals || []).forEach((g) => { if (g.state === 'open' && g.until === 'break') { const pr = progress(ev, g), top = pr[0]; if (top && top.val >= g.target) finish(ev, g, true, g.scope === 'all' ? null : top); else finish(ev, g, false); } }); }
function goalsView(ev) {
  return (ev.goals || []).filter((g) => g.state === 'open' || ((g.state === 'won' || g.state === 'lost') && now() - (g.doneAt || 0) < 25000)).map((g) => ({ id: g.id, label: g.label, target: g.target, scope: g.scope, state: g.state, until: g.until, endsAt: g.endsAt, reward: g.reward, bonus: g.bonus, rows: progress(ev, g).slice(0, 6), winner: g.winner ? g.winner.name : null }));
}
const goalsAll = (ev) => (ev.goals || []).slice(-15).reverse().map((g) => ({ id: g.id, label: g.label, target: g.target, scope: g.scope, state: g.state, until: g.until, endsAt: g.endsAt, bonus: g.bonus, rows: progress(ev, g).slice(0, 6) }));

/* ---------- Projection salle : diaporama d'ambiance entre les jeux ---------- */
function ambient(ev) {
  const sl = []; const rk = ranking(ev).filter((p) => p.score > 0);
  sl.push({ kind: 'lobby' });
  if (rk.length) sl.push({ kind: 'blocks', blocks: L.lbBlocks(ev, null, '🏆 Classement', null, 10) });
  const nx = ev.program.find((x) => x.on && !x.done); if (nx) { const def = (nx.kind === 'anim' ? C.ANIMS : C.GAMES).find((x) => x.key === nx.key) || {}; sl.push({ kind: 'blocks', blocks: [{ t: 'big', text: def.emoji || '🎮' }, { t: 'note', text: 'Prochain jeu' }, { t: 'title', text: nx.title }, { t: 'text', text: def.desc || '' }] }); }
  (ev.wall || []).filter((w) => w.state === 'ok').slice(-6).forEach((ph) => sl.push({ kind: 'blocks', blocks: [{ t: 'img', src: '/m/' + ph.id }, { t: 'note', text: ph.name || '' }] }));
  (ev.gb || []).filter((g) => g.state === 'ok').slice(-4).forEach((g) => sl.push({ kind: 'blocks', blocks: [{ t: 'big', text: '📖' }, { t: 'q', text: '« ' + g.text + ' »' }, { t: 'note', text: g.av + ' ' + g.name }] }));
  const sp = (ev.sponsors || []).filter((s) => s.img || s.name).slice(0, 4); sp.forEach((s) => sl.push({ kind: 'blocks', blocks: [s.img ? { t: 'img', src: '/m/' + s.img } : { t: 'big', text: '🤝' }, { t: 'title', text: s.name || '' }, { t: 'note', text: s.text || '' }] }));
  return sl;
}

/* ---------- Assistant d'énergie ---------- */
const ACTIVE = new Set(['reflex', 'chairs', 'perform', 'bomb', 'duel', 'draw', 'bid', 'werewolf', 'imposter']);
const CALM = new Set(['choice', 'vote', 'text', 'order', 'number', 'submitvote', 'top5', 'match', 'hangman', 'wordsearch', 'memory', 'petitbac', 'chain']);
function energy(ev) {
  const online = Math.max(1, allPlayers(ev).filter(L.isOnline).length), t = now();
  const h = (ev.hist || []).filter((x) => x.actors != null && x.kind === 'game').slice(-3), part = h.length ? h.reduce((a, x) => a + (x.online ? Math.min(100, x.actors / x.online * 100) : 0), 0) / h.length : 60;
  const rx = (ev._rx || []).filter((x) => t - x < 120000).length, react = Math.min(100, rx / online * 60);
  const last = (ev.hist || []).slice(-1)[0], sinceBreak = (() => { const hs = ev.hist || []; let m = 0; for (let i = hs.length - 1; i >= 0; i--) { if (hs[i].key === 'break') break; m += hs[i].secs / 60; } return Math.round(m); })();
  const score = Math.round(part * 0.65 + react * 0.35 - Math.max(0, sinceBreak - 45) * 0.6);
  return { score: Math.max(0, Math.min(100, score)), part: Math.round(part), react, rx, sinceBreak, online, lastTitle: last ? last.title : '' };
}
function assist(ev) {
  const en = energy(ev), hs = (ev.hist || []).slice(-3), lastCats = hs.map((x) => x.cat).filter(Boolean), lastModes = hs.map((x) => x.mode).filter(Boolean), cur = ev.live.cur;
  const level = en.score < 35 ? 'low' : en.score < 65 ? 'mid' : 'high', label = { low: '😴 Salle calme', mid: '🙂 Ambiance correcte', high: '🔥 Salle chaude' }[level];
  const why = []; why.push('participation récente ' + en.part + '%'); if (en.rx) why.push(en.rx + ' réaction(s) en 2 min'); if (en.sinceBreak > 45) why.push(en.sinceBreak + ' min sans pause');
  const cand = []; const seen = new Set();
  const push = (item, def, fromProg) => { if (!def) return; const k = def.key + (fromProg ? ':p' : ''); if (seen.has(k)) return; seen.add(k); cand.push({ item, def, fromProg }); };
  ev.program.filter((x) => x.on && !x.done && !(cur && cur.itemId === x.id)).forEach((x) => push(x, (x.kind === 'anim' ? C.ANIMS : C.GAMES).find((d) => d.key === x.key), true));
  C.GAMES.filter((g) => !ev.program.some((x) => x.key === g.key && x.on && !x.done)).forEach((g) => push(null, g, false));
  const out = cand.map(({ item, def, fromProg }) => {
    let s = 0; const r = []; const isAnim = !def.mode || C.ANIMS.includes(def), mode = def.mode || '';
    if (def.key === 'break') { if (en.sinceBreak >= 60) { s += 9; r.push('ça fait ' + en.sinceBreak + ' min sans pause'); } else if (level === 'low' && en.sinceBreak >= 40) { s += 5; r.push('la salle fatigue, une pause relance'); } else s -= 4; }
    else if (isAnim) { if (['wheel', 'raffle'].includes(def.key) && level === 'low') { s += 5; r.push('une animation pour relancer l\'attention'); } else if (def.key === 'finale' || def.key === 'survey') s -= 6; else s += 0; }
    else {
      if (level === 'low') { if (ACTIVE.has(mode)) { s += 5; r.push('jeu actif pour réveiller la salle'); } if (def.lvl >= 3) { s -= 3; } }
      if (level === 'high') { if (def.cat === 'musique' || mode === 'bingo' || def.cat === 'duels') { s += 4; r.push('la salle est chaude : on monte en intensité'); } if (CALM.has(mode)) s += 1; }
      if (level === 'mid') { s += 1; }
      if (lastCats.slice(-2).every((c) => c === def.cat) && lastCats.length >= 2) { s -= 4; } else if (lastCats.length && !lastCats.includes(def.cat)) { s += 2; r.push('change de style (' + def.cat + ')'); }
      if (lastModes.slice(-2).includes(mode)) s -= 3;
      if (en.sinceBreak > 60 && ACTIVE.has(mode)) s += 2;
      if (ev.settings.teams > 0 && def.cat === 'duels') { s += 1; }
    }
    if (fromProg) { s += 2.5; if (!r.length) r.push('prévu dans ton programme'); }
    return { key: def.key, kind: isAnim ? 'anim' : 'game', title: def.name, emoji: def.emoji, id: item ? item.id : null, fromProg, score: s, why: r.slice(0, 2).join(' · ') };
  }).sort((a, b) => b.score - a.score).slice(0, 3);
  return { level, label, score: en.score, why: why.join(' · '), suggestions: out };
}
function tick(ev) { return goalTick(ev, now()); }
function onEnd(ev, cur, rec) { const def = (cur.kind === 'anim' ? C.ANIMS : C.GAMES).find((x) => x.key === cur.key) || {}; rec.cat = def.cat || 'anim'; rec.mode = def.mode || ''; rec.key = cur.key; }
function noteReact(ev) { (ev._rx = ev._rx || []).push(now()); if (ev._rx.length > 400) ev._rx.splice(0, ev._rx.length - 400); }
module.exports = { init, goalHost, goalsView, goalsAll, goalTick: tick, onBreak, ambient, assist, onEnd, noteReact };
