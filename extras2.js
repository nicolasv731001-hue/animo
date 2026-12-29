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
  (ev.wall || []).filter((w) => w.state === 'ok' && w.show !== false && !w.later).slice(-6).forEach((ph) => sl.push({ kind: 'blocks', blocks: [{ t: 'img', src: '/m/' + ph.id }, { t: 'note', text: ph.name || '' }] }));
  (ev.gb || []).filter((g) => g.state === 'ok' && g.show !== false && !g.later).slice(-4).forEach((g) => sl.push({ kind: 'blocks', blocks: [{ t: 'big', text: '📖' }, { t: 'q', text: '« ' + g.text + ' »' }, { t: 'note', text: g.av + ' ' + g.name }] }));
  const sp = (ev.sponsors || []).filter((s) => s.img || s.name).slice(0, 4); sp.forEach((s) => sl.push({ kind: 'blocks', blocks: [s.img ? { t: 'img', src: '/m/' + s.img } : { t: 'big', text: '🤝' }, { t: 'title', text: s.name || '' }, { t: 'note', text: s.text || '' }] }));
  return sl;
}

/* ---------- Assistant d'énergie ---------- */
const ACTIVE = new Set(['rope', 'horses', 'reflex', 'chairs', 'perform', 'bomb', 'duel', 'draw', 'bid', 'werewolf', 'imposter']);
const CALM = new Set(['choice', 'vote', 'text', 'order', 'number', 'submitvote', 'top5', 'match', 'hangman', 'fortune', 'wordsearch', 'memory', 'petitbac', 'chain']);
const catName = (id) => ((C.CATS.find((c) => c.id === id) || {}).name || 'animation').toLowerCase();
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
  ev.program.filter((x) => x.on && !x.done && !(cur && (cur.itemId === x.id || cur.key === x.key))).forEach((x) => push(x, (x.kind === 'anim' ? C.ANIMS : C.GAMES).find((d) => d.key === x.key), true));
  const usable = (d) => !(d.schema && d.schema !== 'none' && !(d.sample && d.sample.length)), nOn = allPlayers(ev).filter(L.isOnline).length, played = new Set((ev.hist || []).map((x) => x.key));
  C.GAMES.filter((g) => usable(g) && !played.has(g.key) && !(nOn < 5 && ['werewolf', 'imposter'].includes(g.mode)) && !ev.program.some((x) => x.key === g.key && x.on && !x.done) && !(cur && cur.key === g.key)).forEach((g) => push(null, g, false));
  let out = cand.map(({ item, def, fromProg }) => {
    let s = 0; const r = []; const isAnim = !def.mode || C.ANIMS.includes(def), mode = def.mode || '';
    if (def.key === 'break') { if (en.sinceBreak >= 60) { s += 9; r.push('ça fait ' + en.sinceBreak + ' min sans pause'); } else if (level === 'low' && en.sinceBreak >= 40) { s += 5; r.push('la salle fatigue, une pause relance'); } else s -= 4; }
    else if (isAnim) { if (['wheel', 'raffle'].includes(def.key) && level === 'low') { s += 5; r.push('une animation pour relancer l\'attention'); } else if (def.key === 'finale' || def.key === 'survey') s -= 6; else s += 0; }
    else {
      if (level === 'low') { if (ACTIVE.has(mode)) { s += 5; r.push('jeu actif pour réveiller la salle'); } if (def.lvl >= 3) { s -= 3; } }
      if (level === 'high') { if (def.cat === 'music' || mode === 'bingo' || (def.cat === 'duels' && !CALM.has(mode))) { s += 4; r.push('la salle est chaude : on monte en intensité'); } if (CALM.has(mode)) s += 1; }
      if (level === 'mid') { s += 1; }
      if (lastCats.slice(-2).every((c) => c === def.cat) && lastCats.length >= 2) { s -= 4; } else if (lastCats.length && !lastCats.includes(def.cat)) { s += 2; r.push('change de style : ' + catName(def.cat)); }
      if (lastModes.slice(-2).includes(mode)) s -= 3;
      if (en.sinceBreak > 60 && ACTIVE.has(mode)) s += 2;
      if (ev.settings.teams > 0 && def.cat === 'duels') { s += 1; }
    }
    if (fromProg) { s += 2.5; if (!r.length) r.push('prévu dans ton programme'); }
    return { key: def.key, kind: isAnim ? 'anim' : 'game', title: (item && item.title) || def.name, emoji: def.emoji, id: item ? item.id : null, en: enOfDef(def, isAnim ? 'anim' : 'game'), fromProg, score: s, fam: (def.cat || (isAnim ? 'anim' : '')) + '|' + mode, why: r.slice(0, 2).join(' · ') };
  }).sort((a, b) => b.score - a.score); out = diversify(out, 4);
  return { level, label, score: en.score, why: why.join(' · '), suggestions: out, fresh: !(ev.hist || []).length && !en.rx };
}

/* ---------- Prévision de la soirée (préparation) : ambiance attendue + chances de réussite ---------- */
function forecast(ev) {
  const XT = require('./extras'), prog = (ev.program || []).filter((x) => x.on && !x.done);
  if (!prog.length) return null;
  const nPl = Math.max(allPlayers(ev).length, +(ev.settings && ev.settings.expected) || 0);
  const rows = prog.map((it) => {
    const def = (it.kind === 'anim' ? C.ANIMS : C.GAMES).find((d) => d.key === it.key) || {}, mode = def.mode || '', mins = Math.round(XT.defMins(it) * 10) / 10;
    let en = 55; if (it.key === 'break') en = 20; else if (it.key === 'slot') en = 50; else if (it.key === 'finale') en = 92; else if (['wheel', 'raffle'].includes(it.key)) en = 68; else if (it.kind === 'anim') en = 50;
    else if (ACTIVE.has(mode)) en = 85; else if (def.cat === 'music' || mode === 'bingo') en = 75; else if (CALM.has(mode)) en = 42; else if (def.cat === 'duels') en = 72;
    const empty = it.kind === 'game' && def.schema && def.schema !== 'none' && !(it.rounds && it.rounds.length) && !(def.sample && def.sample.length) && !['quiz'].includes(def.key);
    return { id: it.id, title: it.title || def.name || it.key, emoji: (it.cfg && it.cfg.emoji) || def.emoji || '🎮', en, mins, cat: def.cat || (it.kind === 'anim' ? 'anim' : ''), mode, brk: it.key === 'break', fin: it.key === 'finale', empty, lvl: def.lvl || 1 };
  });
  const tips = [], good = []; let score = 100; const pen = (n, msg) => { score -= n; tips.push(msg); };
  const total = rows.reduce((a, r) => a + r.mins, 0), games = rows.filter((r) => !r.brk && r.mode);
  const avg = Math.round(rows.reduce((a, r) => a + r.en, 0) / rows.length);
  /* départ et fin */
  if (rows[0].en < 55) pen(6, '🚀 Commence plutôt par un jeu qui met l\'ambiance (« ' + rows[0].title + ' » est calme).'); else good.push('Bon démarrage');
  if (rows.length >= 4 && !rows.some((r) => r.fin) && rows[rows.length - 1].en < 70) pen(5, '🏁 Termine sur un temps fort (finale, bingo, jeu actif).'); else if (rows.length >= 4) good.push('Fin de soirée marquante');
  /* rythme : trop de jeux calmes d\'affilée, trop de temps sans pause */
  let calm = 0, maxCalm = 0, since = 0, maxSince = 0; rows.forEach((r) => { calm = r.en < 50 && !r.brk ? calm + 1 : 0; maxCalm = Math.max(maxCalm, calm); since = r.brk ? 0 : since + r.mins; maxSince = Math.max(maxSince, since); });
  if (maxCalm >= 3) pen(9, '😴 ' + maxCalm + ' jeux calmes d\'affilée : intercale un jeu actif.'); else good.push('Rythme équilibré');
  if (maxSince > 75) pen(8, '☕ ' + Math.round(maxSince) + ' min sans pause : ajoute une pause ou un temps libre.'); else if (total > 40) good.push('Pauses bien placées');
  /* variété */
  let rep = 0; for (let i = 2; i < games.length; i++) if (games[i].cat === games[i - 1].cat && games[i].cat === games[i - 2].cat) rep++; const cats = new Set(games.map((r) => r.cat)).size;
  if (rep) pen(Math.min(12, 5 * rep), '🔁 Trop de jeux du même style à la suite : varie les catégories.'); else if (games.length >= 3 && cats >= 3) good.push('Bonne variété (' + cats + ' styles)');
  if (games.length >= 4 && cats < 2) pen(8, '🎨 Un seul style de jeu : ajoute de la variété.');
  /* durée prévue vs créneau */
  const win = +(ev.settings && ev.settings.duration) || 0; if (win) { if (total > win * 1.1) pen(10, '⏱ Programme trop long : ' + Math.round(total) + ' min pour ' + win + ' min prévues.'); else if (total < win * 0.6) pen(5, '⏱ Programme court : ' + Math.round(total) + ' min pour ' + win + ' min prévues, tu peux ajouter un jeu.'); else good.push('Durée adaptée (' + Math.round(total) + ' min)'); } else if (total > 240) pen(5, '⏱ Plus de 4 h de programme : prévois des temps libres.');
  /* contenu manquant */
  const emp = rows.filter((r) => r.empty); if (emp.length) pen(Math.min(15, 6 * emp.length), '✏️ Pas de contenu pour : ' + emp.map((r) => r.title).join(', ') + '.');
  /* effectif */
  if (nPl && nPl < 4 && games.some((r) => ['werewolf', 'imposter'].includes(r.mode))) pen(7, '👥 Loup-garou / imposteur demandent au moins 4-5 joueurs.');
  if (nPl >= 30 && games.some((r) => ['duel', 'chairs'].includes(r.mode))) pen(3, '👥 Avec beaucoup de monde, les duels sont longs : préfère des jeux où tous jouent en même temps.');
  const allPlay = games.filter((r) => !['duel'].includes(r.mode)).length; if (games.length >= 3 && allPlay / games.length > 0.7) good.push('Presque tous les jeux font participer tout le monde');
  /* explications */
  const ex = ev.settings && ev.settings.explain; if (ex && ex.secs === 0 && games.some((r) => r.lvl >= 3)) pen(4, '📖 Des jeux complexes sans explication : garde l\'explication avant le jeu.'); else if (games.some((r) => r.lvl >= 3)) good.push('Explications activées pour les jeux complexes');
  if (rows.length < 3) pen(8, '📋 Programme très court : 3 à 6 éléments donnent une soirée plus riche.');
  score = Math.max(15, Math.min(98, Math.round(score)));
  const label = score >= 80 ? '🟢 Très bonnes chances de réussite' : score >= 62 ? '🟡 Bonne soirée, quelques ajustements possibles' : '🟠 À améliorer';
  const amb = avg >= 68 ? '🔥 Salle chaude' : avg >= 50 ? '🙂 Ambiance correcte' : '😴 Salle plutôt calme';
  return { score, label, ambiance: { label: amb, avg }, total: Math.round(total), tips, good, curve: rows.map((r) => ({ title: r.title, emoji: r.emoji, en: r.en, mins: r.mins })) };
}


/* ---------- Ajustements proposés (applicables en un clic) pour améliorer la prévision ---------- */
function adjustments(ev, mk) {
  const XT = require('./extras'), P0 = ev.program || []; const out = [];
  const rowOf = (it) => { const def = (it.kind === 'anim' ? C.ANIMS : C.GAMES).find((d) => d.key === it.key) || {}; return { it, id: it.id, title: it.title || def.name || it.key, emoji: def.emoji || '🎮', en: enOfDef(def, it.kind), mins: XT.defMins(it), brk: it.key === 'break', fin: it.key === 'finale', fixed: it.key === 'break' || it.key === 'finale' || it.key === 'slot' }; };
  const act = (P) => P.filter((x) => x.on && !x.done).map(rowOf);
  const rows = act(P0); if (rows.length < 3) return out;
  const win = +(ev.settings && ev.settings.duration) || 0, total = rows.reduce((a, r) => a + r.mins, 0);
  const moveBefore = (P, id, beforeId) => { const a = P.slice(), i = a.findIndex((x) => x.id === id); const [m] = a.splice(i, 1); const j = beforeId == null ? a.length : a.findIndex((x) => x.id === beforeId); a.splice(j < 0 ? a.length : j, 0, m); return a; };
  /* 1. pauses */
  { let P = P0.slice(), since = 0, added = [], guard = 0; for (let k = 0; k < P.length && guard < 6; k++) { const it = P[k]; if (!it.on || it.done) continue; const r = rowOf(it); if (r.brk) { since = 0; continue; } if (since + r.mins > 75 && since > 0) { const b = mk && mk('anim', 'break'); if (!b) break; P.splice(k, 0, b); added.push(P[k + 1].title || r.title); since = 0; k++; guard++; } since += r.mins; }
    if (added.length) out.push({ key: 'pause', text: '☕ Ajouter ' + added.length + ' pause(s) avant : ' + added.map((t) => '« ' + t + ' »').join(', '), prog: P }); }
  /* 2. départ */
  if (rows[0].en < 55 && !rows[0].fixed) { const c = rows.slice(1, 7).filter((r) => !r.fixed && r.en >= 70).sort((a, b) => b.en - a.en)[0]; if (c) out.push({ key: 'start', text: '🚀 Commencer par « ' + c.title + ' » (plus d\'ambiance que « ' + rows[0].title + ' »)', prog: moveBefore(P0, c.id, rows[0].id) }); }
  /* 3. fin */
  const last = rows[rows.length - 1]; if (rows.length >= 4 && !rows.some((r) => r.fin) && last.en < 70) { const c = rows.slice(1, -1).filter((r) => !r.fixed && r.en >= 75).sort((a, b) => b.en - a.en)[0]; if (c) out.push({ key: 'end', text: '🏁 Finir sur « ' + c.title + ' » (un temps fort)', prog: moveBefore(P0, c.id, null) }); }
  /* 4. jeux calmes d'affilée */
  { let run = []; for (let i = 0; i <= rows.length; i++) { const r = rows[i]; if (r && r.en < 50 && !r.brk) { run.push(r); continue; } if (run.length >= 3) { const after = rows.slice(i).filter((q) => !q.fixed && q.en >= 70)[0]; if (after) { out.push({ key: 'calm', text: '😴 Intercaler « ' + after.title + ' » après « ' + run[1].title + ' » pour casser les ' + run.length + ' jeux calmes', prog: moveBefore(P0, after.id, run[2].id) }); break; } } run = []; } }
  /* 5. trop long */
  if (win && total > win * 1.1) { const cand = rows.filter((r) => !r.fixed).sort((a, b) => a.en - b.en); let t = total; const off = []; for (const r of cand) { if (t <= win * 1.05) break; off.push(r); t -= r.mins; } if (off.length) out.push({ key: 'long', text: '⏱ Mettre de côté (désactiver) : ' + off.map((r) => '« ' + r.title + ' »').join(', ') + ' → ' + Math.round(t) + ' min pour ' + win + ' prévues', prog: P0.map((x) => off.some((r) => r.id === x.id) ? Object.assign({}, x, { on: false }) : x) }); }
  return out;
}

/* ---------- « Que mettre après ce jeu ? » ---------- */
function enOfDef(def, kind) {
  const mode = def.mode || '';
  if (def.key === 'break') return 20; if (def.key === 'slot') return 50; if (def.key === 'finale') return 92; if (['wheel', 'raffle'].includes(def.key)) return 68; if (kind === 'anim') return 50;
  if (ACTIVE.has(mode)) return 85; if (def.cat === 'music' || mode === 'bingo') return 75; if (CALM.has(mode)) return 42; if (def.cat === 'duels') return 72; return 55;
}
/* Varie les propositions : au plus une par « famille » (même catégorie + même mode, ex. tous les quiz thématiques), puis complète si besoin. */
function diversify(list, n) { const out = [], fams = new Set(); list.forEach((c) => { if (out.length < n && !fams.has(c.fam)) { fams.add(c.fam); out.push(c); } }); list.forEach((c) => { if (out.length < n && !out.includes(c)) out.push(c); }); return out; }
function afterSuggest(ev, id) {
  const XT = require('./extras'), prog = ev.program || [], i = prog.findIndex((x) => x.id === id); if (i < 0) return { err: 'Élément introuvable' };
  const find = (it) => it ? ((it.kind === 'anim' ? C.ANIMS : C.GAMES).find((d) => d.key === it.key) || {}) : null;
  const prev = prog[i], pd = find(prev), nd = find(prog[i + 1]), pe = enOfDef(pd, prev.kind);
  let since = 0; for (let k = i; k >= 0; k--) { if (prog[k].key === 'break') break; since += XT.defMins(prog[k]); }
  const nPl = Math.max(1, allPlayers(ev).length), inProg = new Set(prog.map((x) => x.key));
  const cand = C.GAMES.map((d) => ({ d, kind: 'game' })).concat(C.ANIMS.filter((d) => ['break', 'wheel', 'raffle', 'slot', 'finale'].includes(d.key)).map((d) => ({ d, kind: 'anim' })));
  let out = cand.filter((c) => c.d.key !== prev.key && !(nd && c.d.key === (prog[i + 1] || {}).key)).map(({ d, kind }) => {
    let s = 0; const why = []; const en = enOfDef(d, kind), mode = d.mode || '';
    if (d.key === 'break') { if (since >= 60) { s += 9; why.push(Math.round(since) + ' min sans pause'); } else if (since >= 40) { s += 4; why.push('une pause se rapproche'); } else s -= 6; }
    else if (d.key === 'finale') { s += i >= prog.length - 2 ? 6 : -8; if (i >= prog.length - 2) why.push('pour conclure la soirée'); }
    else {
      if (pe >= 70 && en < 60) { s += 4; why.push('on souffle après un jeu intense'); } else if (pe < 50 && en >= 65) { s += 5; why.push('on relance l\'énergie après un jeu calme'); } else if (Math.abs(pe - en) <= 12) s -= 1;
      if (d.cat && pd.cat && d.cat !== pd.cat) { s += 3; why.push('change de style : ' + catName(d.cat)); } else if (d.cat && d.cat === pd.cat) s -= 4;
      if (mode && mode === pd.mode) s -= 3; if (nd && d.cat && d.cat === nd.cat) s -= 2;
      if (['werewolf', 'imposter'].includes(mode) && nPl < 5) s -= 6;
      if (!inProg.has(d.key)) s += 1.5; else s -= 2;
    }
    return { key: d.key, kind, title: d.name, emoji: d.emoji, en, score: s, fam: (d.cat || kind) + '|' + mode, why: why.slice(0, 2).join(' · ') || 'bon enchaînement' };
  }).sort((a, b) => b.score - a.score); out = diversify(out, 5);
  return { after: { title: prev.title || pd.name, emoji: pd.emoji }, list: out };
}
function tick(ev) { return goalTick(ev, now()); }
function onEnd(ev, cur, rec) { const def = (cur.kind === 'anim' ? C.ANIMS : C.GAMES).find((x) => x.key === cur.key) || {}; rec.cat = def.cat || 'anim'; rec.mode = def.mode || ''; rec.key = cur.key; }
function noteReact(ev) { (ev._rx = ev._rx || []).push(now()); if (ev._rx.length > 400) ev._rx.splice(0, ev._rx.length - 400); }
module.exports = { adjustments, afterSuggest, forecast, init, goalHost, goalsView, goalsAll, goalTick: tick, onBreak, ambient, assist, onEnd, noteReact };
