/* Outils communs aux moteurs de jeu (serveur). */
const C = require('./catalog');
const now = () => Date.now();
const rnd = (n) => Math.floor(Math.random() * n);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[rnd(a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function norm(s) {
  s = String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  return s.replace(/^(le|la|les|l|un|une|des|du|de la|d|the|a) /, '').trim();
}
function lev(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[n];
}
function same(a, b) {
  const x = norm(a), y = norm(b); if (!x || !y) return false; if (x === y) return true;
  const sx = x.replace(/ /g, ''), sy = y.replace(/ /g, ''); if (sx === sy) return true;
  if (/^-?\d+([.,]\d+)?$/.test(sx) && /^-?\d+([.,]\d+)?$/.test(sy)) return parseFloat(sx.replace(',', '.')) === parseFloat(sy.replace(',', '.'));
  if (sy.length >= 6 && lev(sx, sy) <= 1) return true;
  return false;
}

/* public du jeu en cours de calcul (voir mineurs.js) : '' = tout le monde, 'adult' = 18 ans et plus, 'minor' = moins de 18 ans */
/* only : liste des joueurs choisis par l'animateur pour ce jeu (null = tout le monde) */
const ctx = { aud: '', only: null };
const young = (p) => !p.bot && !p.walkin && (!!p.minor || p.ageU !== false);
const allPlayers = (ev) => Object.values(ev.players).filter((p) => !p.kicked && (!ctx.only || ctx.only.includes(p.id)) && (!ctx.aud || (ctx.aud === 'adult' ? !young(p) : !!p.minor)));
const isOnline = (p) => p.conn > 0 || now() - (p.seen || 0) < 25000;
const online = (ev) => allPlayers(ev).filter(isOnline);
const pname = (ev, id) => (ev.players[id] ? ev.players[id].name : '?');
const pav = (ev, id) => (ev.players[id] ? ev.players[id].av : '');
const teamCount = (ev) => (ev.settings && ev.settings.teams) || 0;

function fx(ev, name) { if (ctx.aud === 'minor') return; /* pas de son sur l'écran pour les petits jeux à côté */ ev.live.fx = { seq: ((ev.live.fx && ev.live.fx.seq) || 0) + 1, name }; }
function setPhase(st, p) { st.phase = p; st.phaseAt = now(); }

function award(ev, st, pid, pts, why) {
  const p = ev.players[pid]; if (!p || !pts) return;
  if (st && st.rd && st.rd.practice) return; /* manche d'exemple : ne compte pas */
  p.score = (p.score || 0) + pts;
  if (st) { st.gain = st.gain || {}; st.gain[pid] = (st.gain[pid] || 0) + pts; if (st.rg) st.rg[pid] = (st.rg[pid] || 0) + pts; }
  ev.log.push({ t: now(), pid, name: p.name, pts, why: why || '', g: ev.live && ev.live.cur ? ev.live.cur.title : '' }); if (ev.log.length > 3000) ev.log.shift();
}
function awardTeam(ev, st, team, pts, why) {
  if (team == null || !pts) return;
  if (st && st.rd && st.rd.practice) return;
  ev.teamPts[team] = (ev.teamPts[team] || 0) + pts;
  if (st) { st.tgain = st.tgain || {}; st.tgain[team] = (st.tgain[team] || 0) + pts; }
  ev.log.push({ t: now(), pid: null, name: 'Équipe ' + (C.TEAMS[team] ? C.TEAMS[team].n : team), pts, why: why || '' });
}
// Attribue à l'équipe quand le jeu est « par équipes », sinon à l'individu.
function awardAuto(ev, st, pid, pts, why) {
  const p = ev.players[pid]; if (!p) return;
  if (st && st.cfg && st.cfg.teams && teamCount(ev) > 0 && p.team != null) awardTeam(ev, st, p.team, pts, why); else award(ev, st, pid, pts, why);
}
function teamTotals(ev) {
  const n = teamCount(ev), out = [];
  for (let i = 0; i < n; i++) {
    const m = allPlayers(ev).filter((p) => p.team === i), avg = m.length ? m.reduce((s, p) => s + (p.score || 0), 0) / m.length : 0;
    out.push({ team: i, name: (((ev.teamCustom || {})[i] || {}).n) || C.TEAMS[i].n, emoji: C.TEAMS[i].e, color: C.TEAMS[i].c, size: m.length, val: Math.round(avg + (ev.teamPts[i] || 0)) });
  }
  return out.sort((a, b) => b.val - a.val);
}
function ranking(ev) {
  return allPlayers(ev).sort((a, b) => (b.score || 0) - (a.score || 0) || a.name.localeCompare(b.name));
}
function lbBlocks(ev, st, title, pid, limit) {
  const all = ranking(ev), lim = limit || 10, rows = all.slice(0, lim).map((p, i) => ({ id: p.id, rank: i + 1, name: p.name, av: p.av, val: p.score || 0, gain: (st && st.gain && st.gain[p.id]) || 0 }));
  if (pid && !rows.find((r) => r.id === pid)) { const i = all.findIndex((p) => p.id === pid); if (i >= 0) rows.push({ id: pid, rank: i + 1, name: all[i].name, av: all[i].av, val: all[i].score || 0, gain: (st && st.gain && st.gain[pid]) || 0 }); }
  const bl = [{ t: 'rank', title: title || 'Classement', rows }];
  if (teamCount(ev) > 0) bl.push({ t: 'teams', rows: teamTotals(ev).map((r) => Object.assign({ gain: (st && st.tgain && st.tgain[r.team]) || 0 }, r)) });
  return bl;
}

const LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function optionItems(opts, extra) { return opts.map((label, i) => Object.assign({ k: i, label: String(label), letter: LET[i] }, extra && extra(i))); }

// ------------------------------------------------------------------
// Moteur « manches » : intro → (manche: jeu → révélation) × N → fin
// ------------------------------------------------------------------

/* ---- Explication avant le jeu + manche d'exemple (réglables partout) ---- */
function explainCfg(ev, st) {
  const g = (ev.settings && ev.settings.explain) || {}, c = (st && st.cfg) || {}, has = (v) => v !== undefined && v !== null && v !== '';
  const secs = has(c.introSecs) ? +c.introSecs : has(g.secs) ? +g.secs : 20;
  const auto = has(c.introAuto) ? !!c.introAuto : g.auto !== false;
  const pr = has(c.practice) ? +c.practice : +g.practice || 0;
  return { secs: Math.max(0, Math.min(300, secs || 0)), auto, practice: Math.max(0, Math.min(3, Math.round(pr || 0))) };
}
const introLen = (ev, st) => { const x = explainCfg(ev, st); return (x.secs > 0 ? x.secs : 3.5) * 1000; };
/* faut-il lancer tout seul à la fin de l'explication ? */
const introAuto = (ev, st) => { const x = explainCfg(ev, st); return !!ev.live.auto || (x.secs > 0 && x.auto); };
function introStart(ev, st) { st.introEnds = now() + introLen(ev, st); }
function introBlocks(ev, st) {
  const bl = [], x = explainCfg(ev, st), how = String(st.how || '').split(/\n+/).map((t) => t.trim()).filter(Boolean);
  if (x.secs > 0 && how.length) bl.push({ t: 'howto', title: '📖 Comment on joue', lines: how });
  if (st.nPr) bl.push({ t: 'pill', text: '🧪 On commence par ' + st.nPr + ' manche' + (st.nPr > 1 ? 's' : '') + ' d\'exemple : elle' + (st.nPr > 1 ? 's' : '') + ' ne compte' + (st.nPr > 1 ? 'nt' : '') + ' pas' });
  if (introAuto(ev, st) && st.introEnds) bl.push({ t: 'timer', endsAt: st.introEnds, total: Math.round(introLen(ev, st) / 1000) }, { t: 'note', text: 'La partie démarre automatiquement' });
  else if (x.secs > 0) bl.push({ t: 'note', text: 'L\'animateur lance la partie dans un instant…' });
  return bl;
}
function introHostCtl(ev, st) { const x = explainCfg(ev, st), c = []; if (x.secs > 0 && introAuto(ev, st)) c.push({ a: 'intro+', d: 15, l: '+15 s d\'explication' }); return c; }
function addPractice(ev, st, n) {
  if (!st.rs.length || n < 1) return; const have = new Set(st.rs.map((r) => JSON.stringify(r)));
  let ex = (st.exs || []).map((r) => Object.assign({}, st.fixedR || {}, r)).filter((r) => !have.has(JSON.stringify(r)));
  if (!ex.length) ex = [st.rs[st.rs.length - 1]];
  ex = ex.slice(0, n).map((r) => Object.assign({}, r, { practice: true })); while (ex.length < n) ex.push(ex[0]);
  st.rs = ex.concat(st.rs); st.nPr = (st.nPr || 0) + ex.length;
}
/* aperçu des manches réellement jouées (même logique que filterRounds + nbRounds) : sert à estimer la durée */
function previewRounds(cfg, rs) {
  const c = cfg || {}, th = norm(c.fTheme || ''), lv = c.fLevel || ''; rs = (rs || []).slice();
  if (th || lv) { const f = rs.filter((r) => (!th || norm(r.theme || '') === th) && (!lv || r.level === lv)); if (f.length) rs = f; }
  let nE = Math.max(0, Math.round(+c.nEasy || 0)), nM = Math.max(0, Math.round(+c.nMid || 0)), nH = Math.max(0, Math.round(+c.nHard || 0)); const nT = Math.max(0, Math.round(+c.nTotal || 0));
  if (nE + nM + nH === 0 && nT > 0) { const pe = Math.max(0, +c.pctEasy || 0), pm = Math.max(0, +c.pctMid || 0), ph = Math.max(0, +c.pctHard || 0), sm = pe + pm + ph || 1; nH = Math.round(nT * ph / sm); nE = Math.round(nT * pe / sm); nM = Math.max(0, nT - nE - nH); }
  const tot = nE + nM + nH;
  if (tot > 0) { if (!rs.some((r) => r.level)) rs = rs.slice(0, tot); else { const lvl = (r) => r.level === 'facile' ? 'facile' : r.level === 'difficile' ? 'difficile' : 'moyen', pk = (k, n) => rs.filter((r) => lvl(r) === k).slice(0, n); let out = pk('facile', nE).concat(pk('moyen', nM), pk('difficile', nH)); if (out.length < tot) out = out.concat(rs.filter((r) => !out.includes(r)).slice(0, tot - out.length)); rs = out; } }
  const nb = Math.min(200, Math.round(+c.nbRounds || 0)); if (nb > 0 && rs.length) { const out = []; while (out.length < nb) out.push(rs[out.length % rs.length]); rs = out; }
  return rs;
}
function roundTime(st) { const tl = String(st.cfg.times || '').split(/[^0-9.]+/).map(Number).filter((v) => v > 0), ri = Math.max(0, (st.r || 0) - (st.nPr || 0)); return tl.length ? tl[Math.min(ri, tl.length - 1)] : 0; }
function makeRounds(h) {
  function startRound(ev, st) {
    st.r++;
    if (st.r >= st.rs.length) { return finish(ev, st); }
    st.rd = st.rs[st.r]; st.ans = {}; st.fb = {}; st.res = null; st.sub = null; st.rg = {};
    const tl = String(st.cfg.times || '').split(/[^0-9.]+/).map(Number).filter((v) => v > 0), ri = Math.max(0, st.r - (st.nPr || 0)), tt = tl.length && st.r >= (st.nPr || 0) ? tl[Math.min(ri, tl.length - 1)] : 0;
    const t = st.cfg.timeForce > 0 ? +st.cfg.timeForce : tt > 0 ? tt : st.rd.time != null ? +st.rd.time : (st.cfg.time != null ? +st.cfg.time : 20);
    st.startedAt = now(); st.total = t; st.endsAt = t > 0 ? now() + t * 1000 : 0;
    setPhase(st, 'play');
    if (h.start) h.start(ev, st, st.rd);
  }
  /* série de questions : toutes les N manches, pause « point sur le score » */
  const LV = { facile: 1, moyen: 2, difficile: 3 };
function filterRounds(st, ev) {
  let c = st.cfg || {}; const th = norm(c.fTheme || ''), lv = c.fLevel || ''; let rs = st.rs;
  if (th || lv) { const f = rs.filter((r) => (!th || norm(r.theme || '') === th) && (!lv || r.level === lv)); if (f.length) rs = f; }
  let nE = Math.max(0, Math.round(+c.nEasy || 0)), nM = Math.max(0, Math.round(+c.nMid || 0)), nH = Math.max(0, Math.round(+c.nHard || 0)); const nT = Math.max(0, Math.round(+c.nTotal || 0));
  if (nE + nM + nH === 0 && nT > 0) { const pe = Math.max(0, +c.pctEasy || 0), pm = Math.max(0, +c.pctMid || 0), ph = Math.max(0, +c.pctHard || 0), sm = pe + pm + ph || 1; nH = Math.round(nT * ph / sm); nE = Math.round(nT * pe / sm); nM = Math.max(0, nT - nE - nH); }
  const tot = nE + nM + nH;
  if (tot > 0) {
    const used = ev ? (ev.usedQ || (ev.usedQ = {})) : {}, key = (r) => norm(String(r.q || r.word || r.prompt || '')), lvl = (r) => r.level === 'facile' ? 'facile' : r.level === 'difficile' ? 'difficile' : 'moyen';
    const fresh = (list) => shuffle(list.filter((r) => !used[key(r)])).concat(shuffle(list.filter((r) => used[key(r)])));
    let out;
    if (!rs.some((r) => r.level)) out = fresh(rs).slice(0, tot);
    else { const pickN = (k, n) => fresh(rs.filter((r) => lvl(r) === k)).slice(0, n); out = pickN('facile', nE).concat(pickN('moyen', nM), pickN('difficile', nH)); if (out.length < tot) out = out.concat(fresh(rs.filter((r) => !out.includes(r))).slice(0, tot - out.length)); if (!c.order || c.order === 'level') c = Object.assign({}, c, { order: 'level' }); }
    out.forEach((r) => { const k = key(r); if (k) used[k] = 1; }); rs = out;
  }
  if (c.order === 'level') rs = rs.map((r, i) => [r, i]).sort((a, b) => (LV[a[0].level] || 2) - (LV[b[0].level] || 2) || a[1] - b[1]).map((x) => x[0]); else if (c.order === 'mix') rs = shuffle(rs.slice());
  st.rs = rs;
}
const needBreak = (st) => { const n = Math.round(+st.cfg.series || 0), pc = st.nPr || 0; return n > 0 && st.r >= pc && (st.r + 1 - pc) % n === 0 && st.r + 1 < st.rs.length; };
  function nextStep(ev, st) { if (st.phase === 'reveal' && st.rd && st.rd.practice && st.r + 1 >= (st.nPr || 0)) { st.endsAt = 0; setPhase(st, 'real'); fx(ev, 'ding'); return; } if (st.phase === 'reveal' && needBreak(st)) { st.endsAt = 0; setPhase(st, 'break'); fx(ev, 'ding'); } else startRound(ev, st); }
  function reveal(ev, st) {
    if (st.phase !== 'play') return;
    st.res = (h.reveal ? h.reveal(ev, st, st.rd) : {}) || {};
    st.endsAt = 0; setPhase(st, 'reveal'); fx(ev, 'ding');
  }
  function finish(ev, st) { setPhase(st, 'end'); st.endsAt = 0; fx(ev, 'tada'); if (h.finish) h.finish(ev, st); }

  return {
    init(ev, item) {
      const game = item.game || {};
      const cfg = Object.assign({ time: 20 }, game.cfg || {}, item.cfg || {});
      const fixed = game.fixed || {};
      const st = { phase: 'intro', phaseAt: now(), r: -1, rs: (item.rounds || []).map((r) => Object.assign({}, fixed, r)), cfg, ans: {}, fb: {}, res: null, gain: {}, tgain: {}, name: item.title || game.name, emoji: cfg.emoji || game.emoji, key: game.key, desc: game.desc, startedAt: 0, endsAt: 0, total: 0, rd: null, how: game.gh || (game.mode ? game.how : '') || '', exs: (game.sample || []).slice(0, 8), fixedR: fixed };
      filterRounds(st, ev); st.repOk = require('./buzz').canBuzz(game);
      if (h.init) h.init(ev, st, item);
      if (h.build && (h.always || !st.rs.length || (st.key === 'blindtest' && cfg.src === 'vdj'))) /* musique du DJ : c'est le morceau joué qui fait la question, avec ou sans buzzer */ st.rs = (h.build(ev, st) || st.rs).map((r) => Object.assign({}, fixed, r)); filterRounds(st, ev);
      { const nb = Math.min(200, Math.round(+st.cfg.nbRounds || 0)); if (nb > 0 && st.rs.length) { if (nb <= st.rs.length) st.rs = st.rs.slice(0, nb); else { let out = st.rs.slice(); while (out.length < nb) out = out.concat(shuffle(st.rs.slice())); st.rs = out.slice(0, nb); } } }
      { const pr = explainCfg(ev, st).practice; if (pr > 0) addPractice(ev, st, pr); }
      introStart(ev, st);
      return st;
    },
    view(ev, st, role, pid) {
      const hd = { t: 'head', name: st.name, emoji: st.emoji, sub: st.phase === 'play' || st.phase === 'reveal' ? (st.rd && st.rd.practice ? '🧪 Exemple' : (st.r + 1 - (st.nPr || 0)) + ' / ' + (st.rs.length - (st.nPr || 0))) : '' };
      if (!st.rs.length) return [hd, { t: 'wait', text: h.empty || 'Rien à jouer : ajoute des manches dans la préparation.' }];
      if (st.phase === 'intro') return [hd, { t: 'big', text: st.emoji }, { t: 'title', text: st.name }, { t: 'text', text: st.desc || '' }, { t: 'note', text: (st.rs.length - (st.nPr || 0)) + ' manche' + (st.rs.length - (st.nPr || 0) > 1 ? 's' : '') }].concat(introBlocks(ev, st), h.intro ? h.intro(ev, st, role, pid) : []);
      if (st.phase === 'real') return [hd, { t: 'big', text: '🎬' }, { t: 'title', text: 'Maintenant, on joue pour de vrai !' }, { t: 'note', text: 'À partir de maintenant, les points comptent' }];
      if (st.phase === 'end') return [hd].concat(lbBlocks(ev, st, 'Résultats', pid));
      if (st.phase === 'break') { const n = Math.round(+st.cfg.series || 0), k = Math.floor((st.r + 1) / (n || 1)); return [hd, { t: 'title', text: '📊 Point sur le score — série ' + k + ' terminée' }, { t: 'note', text: (st.r + 1) + ' question' + (st.r ? 's' : '') + ' jouée' + (st.r ? 's' : '') + ', il en reste ' + (st.rs.length - st.r - 1) }].concat(lbBlocks(ev, st, 'Classement provisoire', pid, 10)); }
      const bl = st.phase === 'play' ? h.play(ev, st, st.rd, role, pid) : (h.show || h.play)(ev, st, st.rd, role, pid);
      if (st.rd && st.rd.practice) bl.unshift({ t: 'pill', text: '🧪 EXEMPLE — pour comprendre, ça ne compte pas' });
      return [hd].concat(st.phase === 'play' && st.endsAt && !(h.noTimer && h.noTimer(st)) ? [{ t: 'timer', endsAt: st.endsAt, total: st.total }] : [], bl);
    },
    controls(ev, st) {
      const last = st.r + 1 >= st.rs.length, c = [];
      if (!st.rs.length) return [{ a: 'close', l: 'Quitter ce jeu' }];
      if (st.phase === 'intro') { introHostCtl(ev, st).forEach((x) => c.push(x)); if (st.repOk) c.push({ a: 'rep', l: st.cfg.rep === 'buzz' ? 'Passer en réponses sur téléphone' : 'Jouer au buzzer' }); if (!st.nPr && st.rs.length) c.push({ a: 'practice', l: '🧪 Faire un exemple d\'abord' }); c.push({ a: 'start', l: st.nPr ? '▶ Lancer l\'exemple' : '▶ Lancer la manche 1', primary: 1 }); }
      else if (st.phase === 'real') c.push({ a: 'next', l: '▶ Lancer pour de vrai', primary: 1 });
      else if (st.phase === 'play') { (h.controls ? h.controls(ev, st) : []).forEach((x) => c.push(x)); { const rl = h.revealLabel ? h.revealLabel(st) : '✅ Révéler maintenant'; if (rl) c.push({ a: 'reveal', l: rl, primary: h.revealLabel ? 1 : !h.controls || h.softCtl }); } if (st.endsAt) c.push({ a: 'time', d: 10, l: '+10 s' }); }
      else if (st.phase === 'reveal') { (h.rcontrols ? h.rcontrols(ev, st) : []).forEach((x) => c.push(x)); c.push({ a: 'next', l: last ? '🏁 Voir le classement' : needBreak(st) ? '📊 Point sur le score' : 'Manche suivante ▶', primary: 1 }); }
      else if (st.phase === 'break') c.push({ a: 'next', l: '▶ Enchaîner sur les questions suivantes', primary: 1 });
      else c.push({ a: 'close', l: '⏹ Terminer le jeu', primary: 1 });
      return c;
    },
    host(ev, st, a, d) {
      if (a === 'start' && st.phase === 'intro') startRound(ev, st);
      else if (a === 'intro+' && st.phase === 'intro') { st.introEnds = Math.max(st.introEnds || now(), now()) + 1000 * (+d || 15); }
      else if (a === 'practice' && st.phase === 'intro') { if (!st.nPr) addPractice(ev, st, 1); startRound(ev, st); }
      else if (a === 'reveal') reveal(ev, st);
      else if (a === 'next') { if (st.phase === 'reveal') nextStep(ev, st); else if (st.phase === 'break' || st.phase === 'real') startRound(ev, st); else if (st.phase === 'play') reveal(ev, st); }
      else if (a === 'time' && st.phase === 'play' && st.endsAt) { st.endsAt += 1000 * (+d || 10); st.total += +d || 10; }
      else if (a === 'skip' && st.phase !== 'end') { setPhase(st, 'reveal'); startRound(ev, st); }
      else if (h.host) h.host(ev, st, a, d);
    },
    act(ev, st, pid, a, d) {
      if (st.phase !== 'play') return;
      if (h.act) h.act(ev, st, pid, a, d || {});
    },
    tick(ev, st, t) {
      let ch = false;
      if (h.anyTick && h.anyTick(ev, st, t)) ch = true;
      if (st.phase === 'play') {
        if (h.tick && h.tick(ev, st, t)) ch = true;
        if (st.phase === 'play' && st.endsAt && t >= st.endsAt && !(h.hold && h.hold(ev, st))) { reveal(ev, st); ch = true; }
        else if (st.phase === 'play' && h.early && t - st.startedAt > 1500) { const on = online(ev); if (on.length > 0 && on.every((p) => st.ans[p.id] && (!h.isDone || h.isDone(st, st.ans[p.id])))) { reveal(ev, st); ch = true; } /* isDone : une réponse commencée n'est pas une réponse finie */ }
      }
      if (st.phase === 'intro' && introAuto(ev, st) && t >= (st.introEnds || (st.phaseAt || t) + 3500)) { startRound(ev, st); ch = true; }
      else if (st.phase === 'real' && t - st.phaseAt > 4000 && (ev.live.auto || explainCfg(ev, st).auto)) { startRound(ev, st); ch = true; }
      if (ev.live.auto) {
        const age = t - (st.phaseAt || t);
        if (st.phase === 'reveal' && age > ((st.cfg.pause || 6) * 1000)) { nextStep(ev, st); ch = true; }
        else if (st.phase === 'break' && (+st.cfg.breakSecs || 12) > 0 && age > ((+st.cfg.breakSecs || 12) * 1000)) { startRound(ev, st); ch = true; }
        else if (st.phase === 'end' && age > 12000) { ev.live.closeReq = true; ch = true; }
      }
      return ch;
    },
    info(ev, st) { const ids = Object.keys(st.ans || {}).filter((id) => !h.isDone || h.isDone(st, st.ans[id])); return { n: ids.length, who: ids.map((id) => pname(ev, id)) }; },
    _startRound: startRound, _reveal: reveal, _finish: finish
  };
}

// ------------------------------------------------------------------
// Moteur « libre » : intro → jeu → fin (pas de manches)
// ------------------------------------------------------------------
const mListOf = (st) => String(st.cfg.times || '').split(/[^0-9.]+/).map(Number).filter((v) => v > 0);
/* anims à manches : démarre la manche 1 (temps = times[0], sinon rien de changé) */
function mancheInit(ev, st) { st.gi = 0; st.gN = Math.max(1, Math.min(50, Math.round(+st.cfg.nbRounds) || 1)); const L = mListOf(st), t = st.cfg.timeForce > 0 ? +st.cfg.timeForce : L.length ? L[0] : 0; if (t > 0) { st.total = t; st.endsAt = now() + t * 1000; } }
function makeFree(h) {
  const mList = (st) => String(st.cfg.times || '').split(/[^0-9.]+/).map(Number).filter((v) => v > 0);
  function mTime(st) { const L = mList(st); return st.cfg.timeForce > 0 ? +st.cfg.timeForce : L.length ? L[Math.min(st.gi || 0, L.length - 1)] : h.duration ? h.duration(st) : +st.cfg.time || 0; }
  function begin(ev, st) {
    st.startedAt = now(); st.gi = 0; st.gN = h.ownRounds && h.ownRounds(st) ? 1 : Math.max(1, Math.min(50, Math.round(+st.cfg.nbRounds) || 1));
    const t = mTime(st);
    st.total = t; st.endsAt = t > 0 ? now() + t * 1000 : 0; setPhase(st, 'play');
    if (h.start) h.start(ev, st);
  }
  function finish(ev, st, force) {
    if (st.phase === 'end') return;
    if (!force && (st.gi || 0) + 1 < (st.gN || 1)) { if (h.finish) h.finish(ev, st); st.gi = (st.gi || 0) + 1; const t = mTime(st); st.total = t; st.endsAt = t > 0 ? now() + t * 1000 : 0; st.startedAt = now(); fx(ev, 'ding'); if (h.manche) h.manche(ev, st); else if (h.start) h.start(ev, st); return; }
    if (h.finish) h.finish(ev, st); st.endsAt = 0; setPhase(st, 'end'); fx(ev, 'tada');
  }
  return {
    init(ev, item) {
      const game = item.game || {};
      const cfg = Object.assign({}, game.cfg || {}, item.cfg || {});
      const st = { phase: 'intro', phaseAt: now(), cfg, rs: (item.rounds || []).map((r) => Object.assign({}, game.fixed || {}, r)), gain: {}, tgain: {}, fb: {}, name: item.title || game.name, emoji: cfg.emoji || game.emoji, key: game.key, desc: game.desc, how: game.gh || (game.mode ? game.how : '') || '', startedAt: 0, endsAt: 0, total: 0 };
      if (h.init) h.init(ev, st, item);
      introStart(ev, st);
      return st;
    },
    view(ev, st, role, pid) {
      const hd = { t: 'head', name: st.name, emoji: st.emoji, sub: ((h.sub ? h.sub(ev, st) : '') + (st.gN > 1 ? (h.sub && h.sub(ev, st) ? ' · ' : '') + 'Manche ' + ((st.gi || 0) + 1) + ' / ' + st.gN : '')) };
      if (st.phase === 'intro' && h.introFirst && role === 'player') return [hd].concat(h.intro(ev, st, role, pid), introBlocks(ev, st)); /* le joueur a déjà quelque chose à faire : en haut */
      if (st.phase === 'intro') return [hd, { t: 'big', text: st.emoji }, { t: 'title', text: st.name }, { t: 'text', text: st.desc || '' }].concat(introBlocks(ev, st), h.intro ? h.intro(ev, st, role, pid) : []);
      if (st.phase === 'end') return [hd].concat(h.end ? h.end(ev, st, role, pid) : []).concat(lbBlocks(ev, st, 'Résultats', pid));
      return [hd].concat(st.endsAt ? [{ t: 'timer', endsAt: st.endsAt, total: st.total, big: !!h.bigTimer }] : [], h.play(ev, st, role, pid));
    },
    controls(ev, st) {
      if (st.phase === 'intro') return introHostCtl(ev, st).concat(h.introControls ? h.introControls(ev, st) : [], [{ a: 'start', l: '▶ Lancer', primary: 1 }]);
      if (st.phase === 'play') return (h.controls ? h.controls(ev, st) : []).concat((st.gN || 1) > 1 && (st.gi || 0) + 1 < st.gN ? [{ a: 'next', l: '⏭ Manche suivante' }] : [], [{ a: 'finish', l: '🏁 Terminer' }]);
      return [{ a: 'close', l: '⏹ Terminer le jeu', primary: 1 }];
    },
    host(ev, st, a, d) {
      if (a === 'start' && st.phase === 'intro') begin(ev, st);
      else if (a === 'intro+' && st.phase === 'intro') { st.introEnds = Math.max(st.introEnds || now(), now()) + 1000 * (+d || 15); }
      else if (a === 'finish') finish(ev, st, true);
      else if (a === 'next' && st.phase === 'play' && (st.gi || 0) + 1 < (st.gN || 1)) finish(ev, st);
      else if (a === 'time' && st.phase === 'play' && st.endsAt) { st.endsAt += 1000 * (+d || 10); st.total += +d || 10; }
      else if (h.host) h.host(ev, st, a, d || {});
    },
    act(ev, st, pid, a, d) { if (st.phase === 'play' && h.act) h.act(ev, st, pid, a, d || {}); else if (st.phase === 'intro' && h.actIntro) h.actIntro(ev, st, pid, a, d || {}); },
    tick(ev, st, t) {
      let ch = false;
      if (st.phase === 'play') {
        if (h.tick && h.tick(ev, st, t)) ch = true;
        if (st.phase === 'play' && st.endsAt && t >= st.endsAt) { finish(ev, st); ch = true; }
      }
      if (st.phase === 'intro' && introAuto(ev, st) && t >= (st.introEnds || st.phaseAt + 3500)) { begin(ev, st); ch = true; }
      if (ev.live.auto) {
        const age = t - st.phaseAt;
        if (st.phase === 'end' && age > 12000) { ev.live.closeReq = true; ch = true; }
      }
      return ch;
    },
    info(ev, st) { return h.info ? h.info(ev, st) : { n: 0, who: [] }; },
    _finish: finish, _begin: begin
  };
}

/* Manches « cochées » : celles marquées off:true sont ignorées (tout décoché = aucune question de la liste : banque ou exemples du jeu). */
const activeRounds = (rs) => (Array.isArray(rs) ? rs : []).filter((r) => !(r && r.off));
module.exports = { ctx, young, activeRounds, mancheInit, roundTime, previewRounds, C, now, rnd, shuffle, pick, clamp, norm, same, lev, allPlayers, online, isOnline, pname, pav, teamCount, fx, setPhase, award, awardTeam, awardAuto, teamTotals, ranking, lbBlocks, optionItems, makeRounds, makeFree, LET };
