/* Animo — module Sport : tournois (tour.js), tableaux de marque (un par terrain), sondages en direct, classements libres. */
const T = require('./tour');
const L = require('./lib');
const C = require('./catalog');
const { now, fx, setPhase, makeFree } = L;

const rid = () => Math.random().toString(36).slice(2, 7);
const clean = (s, n) => String(s == null ? '' : s).replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, n || 30);
const num = (x, d, lo, hi) => { const n = parseFloat(x); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const mediaId = (x) => (/^[a-z0-9]{3,20}$/i.test(String(x || '')) ? String(x) : '');
const SPORT = Object.fromEntries(C.SPORTS.map((s) => [s.id, s]));
const sportOf = (id) => SPORT[id] || SPORT.libre;
const logoUrl = (id) => (id ? '/m/' + id : '');

// ================================================================ Tournoi
function tourCreate(ev, d) {
  const sp = sportOf(d.sport);
  const teams = (Array.isArray(d.teams) ? d.teams : String(d.teams || '').split('\n')).map((x) => clean(x)).filter(Boolean);
  const pts = Array.isArray(d.pts) && d.pts.length === 3 ? d.pts.map((x) => parseInt(x, 10) || 0) : sp.pts;
  try {
    const t = T.create({
      format: d.format, teams, pts, groupsN: num(d.groupsN, 2, 2, 8), groupMode: ['random', 'manual', 'seed'].includes(d.groupMode) ? d.groupMode : 'seed', groupsMap: d.groupsMap && typeof d.groupsMap === 'object' ? d.groupsMap : null, bestN: num(d.bestN, 0, 0, 8), koMode: d.koMode, pairs: Array.isArray(d.pairs) ? d.pairs.slice(0, 16) : null, adv: num(d.adv, 2, 1, 8), third: !!d.third, ar: !!d.ar,
      rounds: num(d.rounds, 3, 1, 12), fields: num(d.fields, 1, 1, 8), fieldNames: Array.isArray(d.fieldNames) ? d.fieldNames.map((x) => clean(x, 20)) : [],
      tiebreak: ['diff', 'gf'], drawMode: d.drawMode, noDrawLeague: d.noDraw != null ? !!d.noDraw : !sp.draw,
      sched: { start: /^\d{1,2}:\d{2}$/.test(d.start) ? d.start : '20:00', dur: num(d.dur, sp.mode === 'time' ? sp.dur * sp.periods + 5 : 15, 1, 240), gap: num(d.gap, 3, 0, 60), breaks: [] }
    });
    t.name = clean(d.name, 50) || 'Tournoi'; t.view = 'auto'; t.created = now(); t.sport = sp.id; t.logos = {};
    T.schedule(t); ev.tour = t;
    ((ev.access || {}).regs || []).forEach((r) => { if (r.status === 'ok' && r.logo && t.teams.includes(r.name)) t.logos[r.name] = r.logo; });
    // un tableau de marque par terrain, relié au tournoi
    ev.boards = (ev.boards || []).filter((b) => b.field == null);
    for (let f = 0; f < t.fields; f++) ev.boards.push(mkBoard(ev, { sport: sp.id, name: T.fieldName(t, f), field: f }));
    return { ok: true };
  } catch (e) { return { err: e.message || 'Création impossible' }; }
}
function tourScore(ev, d) {
  const t = ev.tour; if (!t) return { err: 'Pas de tournoi' };
  const m = t.matches.find((x) => x.id === d.id); if (!m || !m.h || !m.a) return { err: 'Match indisponible' };
  const r = T.record(t, m.id, { sh: d.sh, sa: d.sa, tab: d.tab, done: d.done !== false, live: !!d.live });
  if (r.draw) return { err: 'Égalité interdite en phase finale : indique les tirs au but.' };
  if (d.done !== false) { fx(ev, 'tada'); if (t.cur === m.id) t.cur = null; (ev.boards || []).forEach((b) => { if (b.matchId === m.id) { b.over = true; b.clock.run = false; } }); }
  return { ok: true };
}
function tourHost(ev, a, d) {
  if (a === 'tour.create') return tourCreate(ev, d);
  if (a === 'tour.reset') { ev.tour = null; ev.sstats = null; if (ev.access) ev.access.props = {}; ev.boards = (ev.boards || []).filter((b) => b.field == null); return { ok: true }; }
  const t = ev.tour; if (!t) return { err: 'Crée d\'abord un tournoi' };
  if (a === 'tour.score') return tourScore(ev, d);
  if (a === 'tour.live') { const m = t.matches.find((x) => x.id === d.id); if (!m || !m.h || !m.a || m.done) return { err: 'Match indisponible' }; m.live = true; t.cur = m.id; return { ok: true }; }
  if (a === 'tour.view') { t.view = ['auto', 'standings', 'bracket', 'matches', 'results', 'podium', 'rules', 'stats'].includes(d.v) ? d.v : 'auto'; return { ok: true }; }
  if (a === 'tour.advance') { T.advance(t); T.schedule(t); return { ok: true }; }
  if (a === 'tour.sched') {
    const hm = (x) => /^\d{1,2}:\d{2}$/.test(String(x)); const sc = t.sched || (t.sched = {});
    if (hm(d.start)) sc.start = d.start; if (d.dur != null) sc.dur = Math.max(1, Math.min(240, +d.dur || 15)); if (d.gap != null) sc.gap = Math.max(0, Math.min(60, +d.gap || 0));
    if (Array.isArray(d.breaks)) sc.breaks = d.breaks.filter((b) => hm(b.at) && +b.min > 0).slice(0, 8).map((b) => ({ at: b.at, min: Math.min(240, +b.min) }));
    return { ok: true };
  }
  if (a === 'tour.rebase') { // recale tout le planning pour que le prochain match non joué démarre à l'heure donnée (minutes depuis minuit, heure de l'animateur)
    const nm = Math.round(+d.nowMin); if (!(nm >= 0 && nm < 1440)) return { err: 'Heure invalide' };
    const todo = t.matches.filter((m) => !m.done && !m.bye && !m.skip && m.slot != null); if (!todo.length) return { err: 'Plus de match à jouer' };
    const slot = Math.min(...todo.map((m) => m.slot)), planned = T.slotTimes(t, slot + 1)[slot], shift = nm - planned;
    const pm = (x) => { const r = /^(\d{1,2}):(\d{2})$/.exec(String(x)); return r ? +r[1] * 60 + +r[2] : 0; }, f = (x) => T.fmtMin(x);
    t.sched.start = f(pm(t.sched.start) + shift); (t.sched.breaks || []).forEach((b) => { b.at = f(pm(b.at) + shift); });
    return { ok: true, shift };
  }
  if (a === 'tour.logo') { const team = t.teams.find((x) => x === d.team); if (!team) return { err: 'Équipe inconnue' }; if (d.img) t.logos[team] = mediaId(d.img); else delete t.logos[team]; return { ok: true }; }
  return { err: 'Action inconnue' };
}
// statistiques persistantes (buteurs, cartons) alimentées depuis les tableaux de marque
function sstat(ev) { return ev.sstats || (ev.sstats = { goals: {}, cards: {} }); }
function statGoal(ev, b, side, who, n) { if (!who) return; const team = side === 'a' ? b.away : b.home, k = team + '||' + who; sstat(ev).goals[k] = Math.max(0, (sstat(ev).goals[k] || 0) + n); }
function statCard(ev, b, side, kind) { const team = side === 'a' ? b.away : b.home, c = sstat(ev).cards[team] || (sstat(ev).cards[team] = { y: 0, r: 0 }); if (kind === 'yellow') c.y++; else if (kind === 'red') c.r++; }
function statsBlocks(ev, t) {
  const st = sstat(ev), g = Object.entries(st.goals).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 10).map((x, i) => { const [team, who] = x[0].split('||'); return [i + 1, who, team, x[1]]; });
  const teams = (t && t.teams) || Object.keys(st.cards), fp = teams.map((tm) => { const c = st.cards[tm] || { y: 0, r: 0 }; return [tm, c.y, c.r, c.y + 3 * c.r]; }).sort((a, b) => a[3] - b[3] || a[0].localeCompare(b[0])).map((x, i) => [i + 1, x[0], '🟨 ' + x[1], '🟥 ' + x[2]]);
  const out = []; if (g.length) out.push({ t: 'table', title: '⚽ Meilleurs buteurs', cols: ['#', 'Joueur', 'Équipe', 'Buts'], hl: [0, 1, 2].filter((i) => i < g.length), logos: [], rows: g });
  if (fp.length && Object.keys(st.cards).length) out.push({ t: 'table', title: '🤝 Fair-play (moins de cartons = mieux)', cols: ['#', 'Équipe', 'Jaunes', 'Rouges'], hl: [0], logos: fp.map((r) => logoUrl(logoOfTeam(ev, r[1]))), rows: fp });
  const gf = {}, ga = {}, pl = {}; ((t && t.matches) || []).forEach((m) => { if (!m.done || m.bye || !m.h || !m.a) return; [[m.h, m.sh, m.sa], [m.a, m.sa, m.sh]].forEach(([tm, f, a]) => { gf[tm] = (gf[tm] || 0) + f; ga[tm] = (ga[tm] || 0) + a; pl[tm] = (pl[tm] || 0) + 1; }); });
  const tms = Object.keys(pl); if (tms.length) {
    const att = tms.map((x) => [x, gf[x], pl[x]]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, 5).map((x, i) => [i + 1, x[0], x[1], x[2]]), def = tms.map((x) => [x, ga[x], pl[x]]).sort((a, b) => a[1] - b[1] || b[2] - a[2]).slice(0, 5).map((x, i) => [i + 1, x[0], x[1], x[2]]);
    out.push({ t: 'table', title: '🔥 Meilleure attaque', cols: ['#', 'Équipe', 'Buts pour', 'Matchs'], hl: [0], logos: att.map((r) => logoUrl(logoOfTeam(ev, r[1]))), rows: att });
    out.push({ t: 'table', title: '🛡 Meilleure défense', cols: ['#', 'Équipe', 'Buts contre', 'Matchs'], hl: [0], logos: def.map((r) => logoUrl(logoOfTeam(ev, r[1]))), rows: def }); }
  return out;
}
const logoOfTeam = (ev, name) => (ev.tour && ev.tour.logos && ev.tour.logos[name]) || '';
const msObj = (ev, m) => ({ id: m.id, h: m.h || '…', a: m.a || '…', sh: m.sh, sa: m.sa, tab: m.tab, done: !!m.done, live: !!m.live, name: m.name || '', w: T.winnerSide(m), lh: logoUrl(logoOfTeam(ev, m.h)), la: logoUrl(logoOfTeam(ev, m.a)) });
function withTime(ev, t, m) { let tm = ''; try { tm = T.timeOf(t, m) || ''; } catch (e) { /* */ } const o = msObj(ev, m); o.time = tm; o.field = (t.fields > 1 && m.field != null) ? T.fieldName(t, m.field) : ''; return o; }
function standingsBlocks(ev, t) {
  const bl = [], cols = ['#', 'Équipe', 'J', 'V', 'N', 'D', '+/-', 'Pts'];
  const tbl = (title, rows, q) => ({ t: 'table', title, cols, hl: rows.map((r, i) => (i < q ? i : -1)).filter((i) => i >= 0), logos: rows.map((r) => logoUrl(logoOfTeam(ev, r.team))), rows: rows.map((r, i) => [i + 1, r.team, r.j, r.v, r.n, r.d, (r.diff > 0 ? '+' : '') + r.diff, r.pts]) });
  if (t.format === 'groups') Object.keys(t.groups || {}).forEach((g) => bl.push(tbl('Poule ' + g, T.standings(t, { grp: g }), t.adv)));
  else if (t.format === 'league' || t.format === 'swiss') bl.push(tbl('Classement', T.standings(t), 0));
  return bl;
}
function bracketBlocks(ev, t) {
  if (t.format === 'league' || t.format === 'swiss') return [];
  const b = T.bracket(t), bl = [];
  b.rows.forEach((r) => { if (r.cols.length) bl.push({ t: 'bracket', title: r.label, cols: r.cols.map((c) => ({ title: c.title, matches: c.matches.map((m) => msObj(ev, m)) })) }); });
  if (b.finals && b.finals.length) bl.push({ t: 'matches', title: b.kind === 'double' ? 'Grande finale' : 'Petite finale', items: b.finals.map((m) => msObj(ev, m)) });
  return bl;
}
function podiumBlocks(ev, t) {
  const p = T.podium(t); if (!p.complete) return [];
  const medal = ['🥇', '🥈', '🥉'];
  return [{ t: 'big', text: '🏆' }, { t: 'title', text: 'Vainqueur : ' + (p.places[0] || {}).team }, { t: 'list', title: 'Podium', items: p.places.map((x) => medal[x.rank - 1] + ' ' + x.team) }];
}
const rulesBlocks = (t) => { const sp = sportOf(t.sport); return [{ t: 'list', title: sp.emoji + ' Règles — ' + sp.name, items: sp.rules.concat(['Barème : victoire ' + t.pts[0] + ' pt, nul ' + t.pts[1] + ', défaite ' + t.pts[2] + '.']) }]; };
function tourView(ev, role) {
  const t = ev.tour; if (!t) return [{ t: 'wait', text: 'Aucun tournoi pour le moment' }];
  const q = T.queue(t), live = q.filter((m) => m.live), nextM = q.filter((m) => !m.live && m.h && m.a).slice(0, role === 'player' ? 4 : 6);
  const results = T.recent(t, role === 'player' ? 6 : 8), podium = podiumBlocks(ev, t), sp = sportOf(t.sport);
  const head = { t: 'head', name: t.name, emoji: sp.emoji, sub: T.FORMATS[t.format] };
  const mat = () => [].concat(live.length ? [{ t: 'matches', title: '🔴 En direct', items: live.map((m) => withTime(ev, t, m)) }] : [], nextM.length ? [{ t: 'matches', title: 'Prochains matchs', items: nextM.map((m) => withTime(ev, t, m)) }] : []);
  const res = () => (results.length ? [{ t: 'matches', title: 'Derniers résultats', items: results.map((m) => msObj(ev, m)) }] : []);
  if (role === 'player') return [head].concat(podium, mat(), standingsBlocks(ev, t), bracketBlocks(ev, t), res(), statsBlocks(ev, t), rulesBlocks(t));
  const views = { standings: () => standingsBlocks(ev, t), bracket: () => bracketBlocks(ev, t), matches: mat, results: res, rules: () => rulesBlocks(t), stats: () => statsBlocks(ev, t) };
  let v = t.view || 'auto'; if (v === 'podium' && !podium.length) v = 'auto';
  if (v === 'auto') {
    if (podium.length) v = 'podium';
    else { const av = ['matches', 'standings', 'bracket', 'results', 'stats'].filter((k) => views[k]().length); v = av.length ? av[Math.floor(now() / 10000) % av.length] : 'matches'; }
  }
  const body = v === 'podium' ? podium : views[v]();
  return [head].concat(body.length ? body : [{ t: 'wait', text: 'Rien à afficher pour l\'instant' }]);
}

// ================================================================ Tableaux de marque
function mkBoard(ev, o) {
  const sp = sportOf(o.sport);
  return { id: rid(), name: clean(o.name, 24) || 'Terrain', field: o.field == null ? null : o.field, sport: sp.id, home: 'Domicile', away: 'Visiteurs', hc: '#3b82f6', ac: '#ef4444', hl: '', al: '', sh: 0, sa: 0, wh: 0, wa: 0, sets: [], fh: 0, fa: 0,
    period: 1, periods: sp.periods, target: sp.target || 0, setTo: sp.setTo || 0, finalTo: sp.finalTo || 0, bestOf: sp.bestOf || 1, excl: [], over: false, matchId: null, log: [],
    clock: { ms: 0, run: false, t0: 0, dur: Math.round(sp.dur * 60000), dir: sp.dir } };
}
const elapsed = (b) => b.clock.ms + (b.clock.run ? now() - b.clock.t0 : 0);
const shown = (b) => { const e = elapsed(b), c = b.clock; return c.dir === 'down' ? Math.max(0, c.dur - e) : e + (b.period - 1) * c.dur; };
const logEv = (b, side, txt) => { b.log.push({ id: rid(), side, txt, clk: sportOf(b.sport).mode === 'time' ? fmt(shown(b)) : '' }); if (b.log.length > 40) b.log.shift(); };
const fmt = (ms) => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const getBoard = (ev, id) => (ev.boards || []).find((b) => b.id === id) || (ev.boards || [])[0];
function setTarget(b) { return (b.bestOf > 1 && b.wh + b.wa >= b.bestOf - 1 ? b.finalTo : b.setTo) || b.setTo; }
function checkSets(ev, b, sp) {
  const tgt = setTarget(b), hi = Math.max(b.sh, b.sa), lo = Math.min(b.sh, b.sa);
  const win = hi >= tgt && (!sp.win2 || hi - lo >= 2 || (sp.cap && hi >= sp.cap));
  if (!win) return;
  b.sets.push([b.sh, b.sa]); if (b.sh > b.sa) b.wh++; else b.wa++; logEv(b, b.sh > b.sa ? 'h' : 'a', 'Set ' + b.sets.length + ' : ' + b.sh + '-' + b.sa); b.sh = b.sa = 0; fx(ev, 'ding');
  const need = Math.ceil(b.bestOf / 2); if (b.wh >= need || b.wa >= need) { b.over = true; fx(ev, 'tada'); }
}
function boardHost(ev, a, d) {
  const k = a.slice(6);
  if (k === 'add') { ev.boards = ev.boards || []; if (ev.boards.length >= 12) return { err: 'Maximum 12 tableaux' }; ev.boards.push(mkBoard(ev, { sport: d.sport, name: d.name || 'Terrain ' + (ev.boards.length + 1) })); return { ok: true }; }
  if (k === 'show') { ev.boardView = d.v === 'all' || !d.v ? 'all' : d.v; return { ok: true }; }
  const b = getBoard(ev, d.bid); if (!b) return { err: 'Tableau introuvable' };
  const sp = sportOf(b.sport);
  if (k === 'remove') { ev.boards = ev.boards.filter((x) => x.id !== b.id); return { ok: true }; }
  if (k === 'setup') {
    const s2 = sportOf(d.sport || b.sport); const keepLogos = [b.hl, b.al];
    if (d.sport && d.sport !== b.sport) { const nb = mkBoard(ev, { sport: s2.id, name: b.name, field: b.field }); Object.assign(b, nb, { id: b.id }); }
    if (d.name != null) b.name = clean(d.name, 24) || b.name;
    b.home = clean(d.home, 24) || b.home; b.away = clean(d.away, 24) || b.away;
    b.hc = /^#[0-9a-f]{6}$/i.test(d.hc) ? d.hc : b.hc; b.ac = /^#[0-9a-f]{6}$/i.test(d.ac) ? d.ac : b.ac;
    if (d.periods != null) b.periods = num(d.periods, b.periods, 1, 12);
    if (d.dur != null) b.clock.dur = Math.round(num(d.dur, b.clock.dur / 60000, 0.1, 240) * 60000);
    if (d.dir) b.clock.dir = d.dir === 'up' ? 'up' : 'down';
    if (d.target != null) b.target = num(d.target, b.target, 0, 9999);
    if (d.bestOf != null) b.bestOf = num(d.bestOf, b.bestOf, 1, 9); if (d.setTo != null) b.setTo = num(d.setTo, b.setTo, 1, 99); if (d.finalTo != null) b.finalTo = num(d.finalTo, b.finalTo, 1, 99);
    if (d.hl !== undefined) b.hl = mediaId(d.hl); else b.hl = keepLogos[0]; if (d.al !== undefined) b.al = mediaId(d.al); else b.al = keepLogos[1];
    if (d.reset !== false) { b.sh = b.sa = b.wh = b.wa = b.fh = b.fa = 0; b.sets = []; b.period = 1; b.excl = []; b.clock.run = false; b.clock.ms = 0; b.matchId = null; b.over = false; b.log = []; }
    return { ok: true };
  }
  if (k === 'logo') { if (d.side === 'a') b.al = mediaId(d.img); else b.hl = mediaId(d.img); return { ok: true }; }
  if (k === 'score') {
    const inc = Math.max(-20, Math.min(20, Math.round(+d.d || 0))), side = d.side === 'a' ? 'sa' : 'sh', who = clean(d.who, 20);
    if (b.over && inc > 0) return { err: 'Match terminé' };
    b[side] = Math.max(0, b[side] + inc);
    if (sp.molkky && b[side] > b.target) b[side] = 25;
    if (who) statGoal(ev, b, d.side, who, inc);
    if (inc > 0) { logEv(b, d.side === 'a' ? 'a' : 'h', '+' + inc + ' ' + (sp.unit === 'But' ? '⚽ But' : sp.unit) + (who ? ' — ' + who : '')); fx(ev, 'airhorn'); }
    if (sp.mode === 'sets') checkSets(ev, b, sp);
    else if (sp.mode === 'race' && b.target > 0 && b[side] >= b.target) { b.over = true; b.clock.run = false; fx(ev, 'tada'); }
    return { ok: true };
  }
  if (k === 'foul') { const s = d.side === 'a' ? 'fa' : 'fh'; b[s] = Math.max(0, b[s] + (+d.d > 0 ? 1 : -1)); if (+d.d > 0) logEv(b, d.side === 'a' ? 'a' : 'h', 'Faute' + (clean(d.who, 20) ? ' — ' + clean(d.who, 20) : '')); return { ok: true }; }
  if (k === 'card') { statCard(ev, b, d.side, d.kind); const kind = { yellow: '🟨 Carton jaune', red: '🟥 Carton rouge', green: '🟩 Carton vert', blue: '🟦 Carton bleu' }[d.kind]; if (!kind) return { err: 'Carton inconnu' }; logEv(b, d.side === 'a' ? 'a' : 'h', kind + (clean(d.who, 20) ? ' — ' + clean(d.who, 20) : '')); return { ok: true }; }
  if (k === 'period') { b.period = Math.max(1, Math.min(b.periods + 4, b.period + (+d.d > 0 ? 1 : -1))); return { ok: true }; }
  if (k === 'clock') {
    const c = b.clock;
    if (d.op === 'start' && !c.run && !b.over) { c.run = true; c.t0 = now(); fx(ev, 'whoosh'); }
    else if (d.op === 'stop' && c.run) { c.ms += now() - c.t0; c.run = false; }
    else if (d.op === 'reset') { c.run = false; c.ms = 0; }
    else if (d.op === 'adj') { const e = Math.max(0, elapsed(b) + Math.round(+d.ms || 0)); c.ms = c.run ? e - (now() - c.t0) : e; if (c.run) c.t0 = now() - (e - c.ms); }
    else if (d.op === 'next') { c.run = false; c.ms = 0; b.period = Math.min(b.periods + 4, b.period + 1); }
    return { ok: true };
  }
  if (k === 'excl') { const name = clean(d.name, 20) || 'Joueur'; const secs = Math.round(num(d.secs, (sp.excl && sp.excl.secs) || 120, 5, 1800)); b.excl.push({ id: rid(), side: d.side === 'a' ? 'a' : 'h', name, until: elapsed(b) + secs * 1000 }); logEv(b, d.side === 'a' ? 'a' : 'h', '⛔ ' + ((sp.excl && sp.excl.label) || 'Exclusion') + ' — ' + name); return { ok: true }; }
  if (k === 'exclDel') { b.excl = b.excl.filter((x) => x.id !== d.id); return { ok: true }; }
  if (k === 'swap') { [b.home, b.away] = [b.away, b.home]; [b.hc, b.ac] = [b.ac, b.hc]; [b.hl, b.al] = [b.al, b.hl]; [b.sh, b.sa] = [b.sa, b.sh]; [b.wh, b.wa] = [b.wa, b.wh]; [b.fh, b.fa] = [b.fa, b.fh]; b.sets = b.sets.map((s) => [s[1], s[0]]); b.excl.forEach((x) => { x.side = x.side === 'h' ? 'a' : 'h'; }); return { ok: true }; }
  if (k === 'load') {
    const t = ev.tour, m = t && t.matches.find((x) => x.id === d.id); if (!m || !m.h || !m.a || m.done) return { err: 'Match indisponible' };
    const keep = { periods: b.periods, dur: b.clock.dur, dir: b.clock.dir };
    const nb = mkBoard(ev, { sport: t.sport, name: b.name, field: b.field }); Object.assign(b, nb, { id: b.id, home: m.h, away: m.a, hl: logoOfTeam(ev, m.h), al: logoOfTeam(ev, m.a), matchId: m.id, title: m.name || '' });
    (ev.boards || []).forEach((x) => { if (x.matchId === m.id && x.id !== b.id) x.matchId = null; });
    m.live = true; t.cur = m.id; fx(ev, 'ding'); return { ok: true };
  }
  if (k === 'next') {
    const t = ev.tour; if (!t) return { err: 'Pas de tournoi' }; const used = new Set((ev.boards || []).map((x) => x.matchId).filter(Boolean));
    const q = T.queue(t).filter((m) => m.h && m.a && !m.done && !used.has(m.id)), m = q.find((x) => x.field === b.field) || q[0]; if (!m) return { err: 'Plus de match à jouer' };
    return boardHost(ev, 'board.load', { bid: b.id, id: m.id });
  }
  if (k === 'finish') { b.over = true; b.clock.run = false; fx(ev, 'tada'); if (b.matchId && ev.tour) return tourScore(ev, { id: b.matchId, sh: sp.mode === 'sets' ? b.wh : b.sh, sa: sp.mode === 'sets' ? b.wa : b.sa, tab: d.tab }); return { ok: true }; }
  if (k === 'toTour') { if (!ev.tour || !b.matchId) return { err: 'Aucun match du tournoi n\'est chargé' }; return tourScore(ev, { id: b.matchId, sh: sp.mode === 'sets' ? b.wh : b.sh, sa: sp.mode === 'sets' ? b.wa : b.sa, tab: d.tab }); }
  return { err: 'Action inconnue' };
}
function boardsTick(ev) {
  let ch = false;
  (ev.boards || []).forEach((b) => {
    const sp = sportOf(b.sport);
    if (sp.mode === 'time' && b.clock.run && b.clock.dir === 'down' && b.clock.dur > 0 && elapsed(b) >= b.clock.dur) { b.clock.run = false; b.clock.ms = b.clock.dur; fx(ev, 'buzzer'); ch = true; }
    const n = b.excl.length; b.excl = b.excl.filter((x) => x.until > elapsed(b)); if (b.excl.length !== n) ch = true;
  });
  return ch;
}
function boardData(ev, b) {
  const sp = sportOf(b.sport), side = (s) => b.excl.filter((x) => x.side === s).map((x) => ({ id: x.id, name: x.name, until: x.until }));
  return { t: 'scoreboard', id: b.id, field: b.name, title: b.title || '', sport: { id: sp.id, name: sp.name, emoji: sp.emoji, mode: sp.mode, unit: sp.unit, foul: sp.foul, cum: b.clock.dir === 'up' }, over: !!b.over, target: b.target,
    home: { name: b.home, color: b.hc, logo: logoUrl(b.hl), score: b.sh, sets: b.wh, fouls: b.fh, excl: side('h') }, away: { name: b.away, color: b.ac, logo: logoUrl(b.al), score: b.sa, sets: b.wa, fouls: b.fa, excl: side('a') },
    setsHist: b.sets, period: b.period, periods: b.periods, clock: { ms: b.clock.ms, run: b.clock.run, t0: b.clock.t0, dur: b.clock.dur, dir: b.clock.dir, off: b.clock.dir === 'up' ? (b.period - 1) * b.clock.dur : 0 },
    log: b.log.slice(-4).reverse() };
}
function boardView(ev, role) {
  const bs = ev.boards || []; if (!bs.length) return [{ t: 'wait', text: 'Tableau de marque non configuré' }];
  const sel = role === 'player' || !ev.boardView || ev.boardView === 'all' ? bs : bs.filter((b) => b.id === ev.boardView);
  const list = sel.length ? sel : bs; const out = [];
  list.forEach((b) => { out.push(boardData(ev, b)); });
  return out;
}

// ================================================================ Sondages en direct
function pollHost(ev, a, d) {
  if (a === 'poll.create') {
    const opts = (Array.isArray(d.opts) ? d.opts : String(d.opts || '').split('\n')).map((x) => clean(x, 60)).filter(Boolean).slice(0, 8);
    if (!clean(d.q, 140) || opts.length < 2) return { err: 'Question + 2 choix minimum' };
    ev.poll = { id: rid(), q: clean(d.q, 140), opts, votes: {}, state: 'open', show: !!d.live, endsAt: d.secs > 0 ? now() + Math.min(600, +d.secs) * 1000 : 0, total: d.secs > 0 ? Math.min(600, +d.secs) : 0 }; fx(ev, 'ding'); return { ok: true };
  }
  if (!ev.poll) return { err: 'Aucun sondage' };
  if (a === 'poll.close') { ev.poll.state = 'closed'; ev.poll.show = true; ev.poll.endsAt = 0; fx(ev, 'tada'); return { ok: true }; }
  if (a === 'poll.show') { ev.poll.show = d.on !== false; return { ok: true }; }
  if (a === 'poll.reopen') { ev.poll.state = 'open'; return { ok: true }; }
  if (a === 'poll.clear') { ev.poll = null; return { ok: true }; }
  return { err: 'Action inconnue' };
}
function pollVote(ev, p, d) { const o = ev.poll; if (o && o.state === 'open' && o.opts[+d.i] != null) o.votes[p.id] = +d.i; }
function pollBlocks(ev, role, pid) {
  const o = ev.poll; if (!o) return null;
  const counts = o.opts.map(() => 0); Object.values(o.votes).forEach((i) => { counts[i]++; }); const tot = Object.keys(o.votes).length, vis = o.show || o.state === 'closed' || role === 'host';
  const mine = o.votes[pid], best = Math.max(...counts);
  const items = o.opts.map((label, k) => { const it = { k, label, letter: L.LET[k] }; if (vis) { it.count = counts[k]; it.pct = tot ? Math.round(100 * counts[k] / tot) : 0; if (o.state === 'closed' && counts[k] === best && best > 0) it.state = 'top'; } return it; });
  const bl = [{ t: 'head', name: 'Sondage en direct', emoji: '📊', sub: o.state === 'open' ? 'En cours' : 'Terminé' }, { t: 'q', text: o.q }];
  if (o.state === 'open' && o.endsAt) bl.push({ t: 'timer', endsAt: o.endsAt, total: o.total });
  bl.push({ t: 'options', items, pick: role === 'player' && o.state === 'open' && mine == null, sel: mine == null ? null : mine, send: 'poll.vote', bars: vis });
  bl.push({ t: 'pill', text: tot + ' vote' + (tot > 1 ? 's' : '') + (role === 'player' && mine != null && o.state === 'open' ? ' · merci !' : '') });
  return bl;
}

// ================================================================ Classements libres
function rankHost(ev, a, d) {
  ev.rankings = ev.rankings || [];
  if (a === 'rank.create') {
    if (ev.rankings.length >= 30) return { err: 'Maximum 30 classements' };
    const r = { id: rid(), title: clean(d.title, 60) || 'Classement', unit: clean(d.unit, 12), order: d.order === 'asc' ? 'asc' : 'desc', rows: [] };
    if (d.from === 'players') L.allPlayers(ev).forEach((p) => r.rows.push({ k: p.id, name: p.name, av: p.av, val: 0 }));
    else if (d.from === 'scores') L.allPlayers(ev).forEach((p) => r.rows.push({ k: p.id, name: p.name, av: p.av, val: p.score || 0 }));
    String(d.names || '').split('\n').map((x) => clean(x, 30)).filter(Boolean).forEach((n) => r.rows.push({ k: 'n' + rid(), name: n, av: '', val: 0 }));
    ev.rankings.push(r); return { ok: true, id: r.id };
  }
  const r = ev.rankings.find((x) => x.id === d.id); if (!r) return { err: 'Classement introuvable' };
  if (a === 'rank.del') { ev.rankings = ev.rankings.filter((x) => x !== r); if (ev.showRank === r.id) ev.showRank = null; return { ok: true }; }
  if (a === 'rank.show') { ev.showRank = d.on === false ? null : r.id; return { ok: true }; }
  if (a === 'rank.add') { const pl = d.pid && ev.players[d.pid]; const name = pl ? pl.name : clean(d.name, 30); if (!name) return { err: 'Nom requis' }; if (r.rows.length >= 100) return { err: 'Trop de lignes' }; r.rows.push({ k: pl ? pl.id : 'n' + rid(), name, av: pl ? pl.av : '', val: 0 }); return { ok: true }; }
  const row = r.rows.find((x) => x.k === d.k);
  if (a === 'rank.set') { if (!row) return { err: 'Ligne inconnue' }; row.val = num(d.val, 0, -1e9, 1e9); return { ok: true }; }
  if (a === 'rank.inc') { if (!row) return { err: 'Ligne inconnue' }; row.val = Math.round((row.val + num(d.d, 0, -1e6, 1e6)) * 100) / 100; return { ok: true }; }
  if (a === 'rank.rowDel') { r.rows = r.rows.filter((x) => x !== row); return { ok: true }; }
  if (a === 'rank.sync') { L.allPlayers(ev).forEach((p) => { const w = r.rows.find((x) => x.k === p.id); if (w) w.val = p.score || 0; else r.rows.push({ k: p.id, name: p.name, av: p.av, val: p.score || 0 }); }); return { ok: true }; }
  if (a === 'rank.update') { if (d.title != null) r.title = clean(d.title, 60) || r.title; if (d.unit != null) r.unit = clean(d.unit, 12); if (d.order) r.order = d.order === 'asc' ? 'asc' : 'desc'; return { ok: true }; }
  return { err: 'Action inconnue' };
}
function rankBlocks(r, limit) {
  const rows = r.rows.slice().sort((a, b) => (r.order === 'asc' ? a.val - b.val : b.val - a.val) || a.name.localeCompare(b.name)); let prev = null, rk = 0;
  const out = rows.slice(0, limit || 50).map((x, i) => { if (x.val !== prev) { rk = i + 1; prev = x.val; } return { id: x.k, rank: rk, name: x.name, av: x.av, val: x.val + (r.unit ? ' ' + r.unit : '') }; });
  return { t: 'rank', title: '🏅 ' + r.title, rows: out };
}

// ================================================================ Raccordement serveur
function host(ev, a, d) { d = d || {}; return a.startsWith('tour.') ? tourHost(ev, a, d) : a.startsWith('board.') ? boardHost(ev, a, d) : a.startsWith('poll.') ? pollHost(ev, a, d) : rankHost(ev, a, d); }
let lastRot = 0;
function tick(ev, cur) {
  let ch = boardsTick(ev);
  if (cur && cur.mode === 'anim:tournament' && ev.tour && (ev.tour.view || 'auto') === 'auto') { const r = Math.floor(now() / 10000); if (r !== lastRot) { lastRot = r; ch = true; } }
  if (ev.poll && ev.poll.state === 'open' && ev.poll.endsAt && now() >= ev.poll.endsAt) { ev.poll.state = 'closed'; ev.poll.show = true; ev.poll.endsAt = 0; fx(ev, 'tada'); ch = true; }
  return ch;
}
function anim(h) { return makeFree(Object.assign({}, h, { init(ev, st) { st.cfg = Object.assign({}, st.cfg); setPhase(st, 'play'); st.startedAt = now(); } })); }
const R = { 'anim:tournament': anim({ play: (ev, st, role) => tourView(ev, role) }), 'anim:scoreboard': anim({ play: (ev, st, role) => boardView(ev, role) }) };
R['anim:tournament'].view = ((orig) => (ev, st, role, pid) => { const bl = orig(ev, st, role, pid); if (st.phase === 'play' && bl[0] && bl[0].t === 'head' && bl[1] && bl[1].t === 'head') bl.shift(); return bl; })(R['anim:tournament'].view);

function extra(ev, role, pid) {
  const x = {};
  const po = pollBlocks(ev, role, pid); if (po) x.poll = po;
  if (role === 'player') {
    x.tour = ev.tour ? tourView(ev, 'player') : null; x.boards = (ev.boards || []).length ? boardView(ev, 'player') : null;
    x.ranks = (ev.rankings || []).filter((r) => r.rows.length).map((r) => rankBlocks(r, 15));
  } else if (ev.showRank) { const r = (ev.rankings || []).find((y) => y.id === ev.showRank); if (r) x.rank = [rankBlocks(r, 12)]; }
  return x;
}
function hostData(ev) {
  const t = ev.tour;
  return {
    tour: t ? { name: t.name, format: t.format, sport: t.sport, view: t.view || 'auto', cur: t.cur, teams: t.teams, logos: t.logos || {}, fields: t.fields, sched: t.sched, matches: t.matches.filter((m) => !m.bye && !m.skip).map((m) => Object.assign(withTime(ev, t, m), { nd: !!m.nd, stage: m.stage, field: m.field, fieldName: T.fieldName(t, m.field || 0), grp: m.grp })), podium: T.podium(t) } : null,
    boards: (ev.boards || []).map((b) => Object.assign(boardData(ev, b), { matchId: b.matchId, hc: b.hc, ac: b.ac, hl: b.hl, al: b.al, periods: b.periods, setTo: b.setTo, finalTo: b.finalTo, bestOf: b.bestOf, logAll: b.log.slice(-15).reverse(), exclAll: b.excl.map((x) => ({ id: x.id, side: x.side, name: x.name, left: x.until - elapsed(b), until: x.until })) })),
    boardView: ev.boardView || 'all',
    poll: ev.poll ? Object.assign({}, pollBlocks(ev, 'host', null) && { blocks: pollBlocks(ev, 'host', null) }, { state: ev.poll.state, show: ev.poll.show, q: ev.poll.q }) : null,
    rankings: (ev.rankings || []).map((r) => ({ id: r.id, title: r.title, unit: r.unit, order: r.order, rows: r.rows, shown: ev.showRank === r.id })),
    sports: C.SPORTS.map((s) => ({ id: s.id, name: s.name, emoji: s.emoji, mode: s.mode }))
  };
}
function tourCsv(ev) {
  const t = ev.tour; if (!t) return '';
  const q = (s) => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"', rows = [['Match', 'Phase', 'Terrain', 'Heure', 'Équipe 1', 'Score 1', 'Score 2', 'Équipe 2', 'Terminé']];
  t.matches.filter((m) => !m.bye && !m.skip).forEach((m) => { const w = withTime(ev, t, m); rows.push([m.id, m.name, w.field, w.time, m.h || '', m.sh, m.sa, m.a || '', m.done ? 'oui' : 'non']); });
  const st = T.standings(t); if (st.length) { rows.push([], ['Classement']); rows.push(['#', 'Équipe', 'J', 'V', 'N', 'D', 'BP', 'BC', 'Pts']); st.forEach((r, i) => rows.push([i + 1, r.team, r.j, r.v, r.n, r.d, r.bp, r.bc, r.pts])); }
  return '﻿' + rows.map((r) => r.map(q).join(';')).join('\n');
}
module.exports = { statsBlocks, sstat, R, host, tick, pollVote, extra, hostData, tourView, boardView, tourCsv, FORMATS: T.FORMATS };
