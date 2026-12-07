/* ARENA LIVE — moteur de tournoi (sans dépendance, utilisable dans le navigateur ET dans Node)
 * Formats : championnat, système suisse, poules + phase finale, élimination directe, double élimination.
 * Un tournoi est un simple objet JSON (il voyage dans l'état partagé) :
 *   { id, format, teams[], pts[v,n,d], tiebreak[], third, fields, fieldNames[], sched{start,dur,gap,breaks[]},
 *     rounds, groups{A:[..]}, adv, drawMode, noDrawLeague, matches[], seq, cur, pred{on}, ... }
 * Un match : { id, stage, rnd, name, grp, src:[s1,s2]|null, h, a, sh, sa, tab, done, live, bye, skip, nd, field, slot, cards }
 * Une « source » dit d'où vient une équipe : {t:'team',v} {t:'win',m} {t:'lose',m} {t:'grp',g,pos} {t:'none'}
 */
(function (root) {
  'use strict';
  const T = {};

  T.FORMATS = {
    league: 'Championnat (tous contre tous)',
    swiss: 'Système suisse',
    groups: 'Poules puis phase finale',
    ko: 'Élimination directe',
    double: 'Double élimination',
  };
  T.TIEBREAKS = { diff: 'Différence de buts', gf: 'Buts marqués', h2h: 'Confrontation directe', fair: 'Fair-play (cartons)' };
  T.MAX_TEAMS = 32;

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const pad = (n) => (n < 10 ? '0' : '') + n;
  const key = (a, b) => (a < b ? a + '\u0001' + b : b + '\u0001' + a);
  const pow2 = (n) => { let p = 1; while (p < n) p *= 2; return p; };

  /* ------------------------------------------------------------------ résultats */
  function winnerSide(m) {
    if (!m || !m.done || m.bye || m.skip) return null;
    if (m.sh > m.sa) return 'h';
    if (m.sh < m.sa) return 'a';
    if (m.tab && m.tab[0] !== m.tab[1]) return m.tab[0] > m.tab[1] ? 'h' : 'a';
    return null;
  }
  T.winnerSide = winnerSide;
  T.outcome = (m) => { const w = winnerSide(m); return w || (m && m.done && !m.bye ? 'd' : null); };
  T.needsWinner = (m) => !!(m && m.nd);

  /* ------------------------------------------------------------------ construction */
  function newMatch(t, o) {
    const m = Object.assign({ stage: 'L', rnd: 1, name: '', grp: null, src: null, h: null, a: null, sh: 0, sa: 0, tab: null,
      done: false, live: false, bye: false, skip: false, nd: false, field: null, slot: null, cards: null }, o);
    m.id = 'm' + (++t.seq);
    t.matches.push(m);
    return m;
  }
  const S = (v) => ({ t: 'team', v });
  const NONE = { t: 'none' };
  const win = (m) => ({ t: 'win', m: m.id });
  const lose = (m) => ({ t: 'lose', m: m.id });

  // ordre de têtes de série standard : 1-8, 4-5, 2-7, 3-6…
  function seedOrder(P) { let o = [1]; while (o.length < P) { const n = o.length * 2; o = [].concat.apply([], o.map((s) => [s, n + 1 - s])); } return o; }
  function koName(count) { return count === 1 ? 'Finale' : count === 2 ? 'Demi-finale' : count === 4 ? 'Quart de finale' : count === 8 ? 'Huitième de finale' : count === 16 ? 'Seizième de finale' : 'Tour préliminaire'; }

  // arbre à élimination directe sur une liste de sources déjà classées par tête de série
  function buildBracket(t, seeds, stage, nd) {
    const P = Math.max(2, pow2(seeds.length)), pad_ = seeds.slice(); while (pad_.length < P) pad_.push(NONE);
    const ord = seedOrder(P), rounds = [];
    let cur = [];
    for (let j = 0; j < P / 2; j++) cur.push(newMatch(t, { stage, rnd: 1, src: [pad_[ord[2 * j] - 1], pad_[ord[2 * j + 1] - 1]], nd }));
    rounds.push(cur);
    while (cur.length > 1) {
      const nx = [];
      for (let j = 0; j < cur.length; j += 2) nx.push(newMatch(t, { stage, rnd: rounds.length + 1, src: [win(cur[j]), win(cur[j + 1])], nd }));
      rounds.push(nx); cur = nx;
    }
    return rounds;
  }

  function roundRobin(teams, ar) {
    const arr = teams.slice(); if (arr.length % 2) arr.push(null);
    const n = arr.length, out = [];
    for (let r = 0; r < n - 1; r++) {
      for (let i = 0; i < n / 2; i++) { const a = arr[i], b = arr[n - 1 - i]; if (a && b) out.push({ rnd: r + 1, h: r % 2 ? b : a, a: r % 2 ? a : b }); }
      arr.splice(1, 0, arr.pop());
    }
    if (ar) { const last = n - 1; out.slice().forEach((x) => out.push({ rnd: x.rnd + last, h: x.a, a: x.h })); }
    return out;
  }

  /**
   * Crée un tournoi. o : { format, teams[], pts, tiebreak, third, fields, fieldNames, sched, rounds, ar, groupsN, adv, drawMode, noDrawLeague }
   */
  T.create = function (o) {
    const teams = Array.from(new Set((o.teams || []).map((x) => String(x).trim().slice(0, 30)).filter(Boolean))).slice(0, T.MAX_TEAMS);
    const fmt = T.FORMATS[o.format] ? o.format : 'league';
    const min = fmt === 'double' ? 3 : fmt === 'groups' ? Math.max(4, (o.groupsN || 2) * 2) : 2;
    if (teams.length < min) throw new Error(fmt === 'groups' ? 'Il faut au moins ' + min + ' équipes pour ' + (o.groupsN || 2) + ' poules' : 'Il faut au moins ' + min + ' équipes');
    const t = {
      id: uid(), format: fmt, teams, matches: [], seq: 0, cur: null,
      pts: (o.pts && o.pts.length === 3 ? o.pts : [3, 1, 0]).map((x) => parseInt(x, 10) || 0),
      tiebreak: (o.tiebreak && o.tiebreak.length ? o.tiebreak : ['diff', 'gf']).filter((k) => T.TIEBREAKS[k]),
      third: !!o.third, drawMode: o.drawMode === 'ot' ? 'ot' : 'so', noDrawLeague: !!o.noDrawLeague, ar: !!o.ar,
      fields: Math.max(1, Math.min(8, parseInt(o.fields, 10) || 1)),
      fieldNames: (o.fieldNames || []).slice(0, 8),
      sched: Object.assign({ start: '09:00', dur: 20, gap: 5, breaks: [] }, o.sched || {}),
      pred: { on: false },
    };
    const ndL = t.noDrawLeague;
    if (fmt === 'league') {
      roundRobin(teams, t.ar).forEach((x) => newMatch(t, { stage: 'L', rnd: x.rnd, name: 'Journée ' + x.rnd, h: x.h, a: x.a, nd: ndL }));
    } else if (fmt === 'swiss') {
      const max = Math.max(1, teams.length - 1);
      t.rounds = Math.max(1, Math.min(max, parseInt(o.rounds, 10) || Math.ceil(Math.log2(teams.length))));
      genSwissRound(t, 1);
    } else if (fmt === 'groups') {
      const G = Math.max(2, Math.min(8, parseInt(o.groupsN, 10) || 2));
      t.groups = {}; const names = 'ABCDEFGH'.slice(0, G).split('');
      names.forEach((g) => { t.groups[g] = []; });
      const gm = o.groupsMap && typeof o.groupsMap === 'object' ? o.groupsMap : null;
      if (o.groupMode === 'manual' && gm) {
        teams.forEach((tm) => { const g = String(gm[tm] || '').toUpperCase(); if (!names.includes(g)) throw new Error('Place chaque équipe dans une poule (manque : ' + tm + ')'); t.groups[g].push(tm); });
        names.forEach((g) => { if (t.groups[g].length < 2) throw new Error('La poule ' + g + ' doit avoir au moins 2 équipes'); });
        t.drawMode2 = 'manual';
      } else {
        const order = o.groupMode === 'random' ? teams.slice().sort(() => Math.random() - 0.5) : teams; t.drawMode2 = o.groupMode === 'random' ? 'random' : 'seed';
        order.forEach((tm, i) => { const r = Math.floor(i / G), c = i % G; t.groups[names[r % 2 ? G - 1 - c : c]].push(tm); }); // répartition en serpentin
      }
      const minSize = Math.min.apply(null, names.map((g) => t.groups[g].length));
      t.adv = Math.max(1, Math.min(parseInt(o.adv, 10) || 2, minSize, 4));
      names.forEach((g) => roundRobin(t.groups[g], t.ar).forEach((x) => newMatch(t, { stage: 'G', grp: g, rnd: x.rnd, name: 'Poule ' + g + ' · J' + x.rnd, h: x.h, a: x.a, nd: ndL })));
      t.bestN = Math.max(0, Math.min(8, parseInt(o.bestN, 10) || 0)); t.bestPos = t.adv + 1;
      if (t.bestN && names.some((g) => t.groups[g].length < t.bestPos)) throw new Error('Meilleurs ' + t.bestPos + 'es : chaque poule doit avoir au moins ' + t.bestPos + ' équipes');
      if (t.bestN > names.length) throw new Error('Il n\'y a que ' + names.length + ' équipes classées ' + t.bestPos + 'es');
      t.koMode = ['cross', 'custom'].includes(o.koMode) ? o.koMode : 'auto';
      let rounds;
      if (t.koMode === 'custom') { const ps = (Array.isArray(o.pairs) ? o.pairs : []).map((p) => [parseSlot(p[0], names), parseSlot(p[1], names)]); const seen = new Set(); ps.forEach((p) => p.forEach((s) => { const k = s.t + s.pos + (s.g || '') + (s.rank || ''); if (seen.has(k)) throw new Error('Une même place est utilisée deux fois : ' + slotLabel(s)); seen.add(k); })); rounds = buildPairs(t, ps, 'K'); }
      else if (t.koMode === 'cross' && !t.bestN) rounds = buildPairs(t, crossPairs(names, t.adv), 'K');
      else {
        // têtes de série de la phase finale : 1ers de poule, puis 2es, etc. (en évitant les chocs de la même poule au 1er tour)
        const tiers = [];
        for (let p = 1; p <= t.adv; p++) tiers.push(names.map((g) => ({ t: 'grp', g, pos: p })));
        if (t.bestN) tiers.push(Array.from({ length: t.bestN }, (_, i) => ({ t: 'best', pos: t.bestPos, rank: i + 1 })));
        rounds = buildBracket(t, bestSeeding(tiers), 'K', true);
      }
      rounds[0].forEach((m) => { if (!m.srcL) m.srcL = m.src.map((s) => (s.t === 'grp' || s.t === 'best' ? slotLabel(s) : null)); });
      finishNames(rounds);
      if (t.third && rounds.length >= 2) addThird(t, rounds);
    } else if (fmt === 'ko') {
      const rounds = buildBracket(t, teams.map(S), 'K', true);
      finishNames(rounds);
      if (t.third && rounds.length >= 2) addThird(t, rounds);
    } else if (fmt === 'double') {
      buildDouble(t, teams);
    }
    T.resolve(t); T.schedule(t);
    return t;
  };

  // « 1A » = 1er de la poule A ; « 3#2 » = 2e meilleur des 3es de poule
  function parseSlot(x, names) {
    if (x && typeof x === 'object') x = x.best ? x.pos + '#' + x.rank : x.pos + x.g;
    const s = String(x || '').trim().toUpperCase().replace(/\s+/g, ''); let m;
    if ((m = /^(\d)#(\d+)$/.exec(s))) return { t: 'best', pos: +m[1], rank: +m[2] };
    if ((m = /^(\d)([A-H])$/.exec(s)) && names.includes(m[2])) return { t: 'grp', g: m[2], pos: +m[1] };
    throw new Error('Place de qualifié inconnue : ' + x);
  }
  const slotLabel = (s) => (s.t === 'best' ? 'Meilleur ' + s.pos + 'e n°' + s.rank : s.pos + (s.pos === 1 ? 'er' : 'e') + ' Poule ' + s.g);
  function buildPairs(t, pairs, stage) {
    const P = pairs.length; if (P < 1 || (P & (P - 1))) throw new Error('Le tableau doit avoir 1, 2, 4 ou 8 matchs au 1er tour (' + P + ' indiqué' + (P > 1 ? 's' : '') + ')');
    const rounds = []; let cur = pairs.map((p) => { const m = newMatch(t, { stage, rnd: 1, src: [p[0], p[1]], nd: true }); m.srcL = [slotLabel(p[0]), slotLabel(p[1])]; return m; }); rounds.push(cur);
    while (cur.length > 1) { const nx = []; for (let j = 0; j < cur.length; j += 2) nx.push(newMatch(t, { stage, rnd: rounds.length + 1, src: [win(cur[j]), win(cur[j + 1])], nd: true })); rounds.push(nx); cur = nx; }
    return rounds;
  }
  function crossPairs(names, adv) {
    if (names.length % 2) throw new Error('Tableau croisé : il faut un nombre pair de poules');
    const A = [], B = [];
    for (let i = 0; i < names.length; i += 2) { const X = names[i], Y = names[i + 1];
      for (let p = 1; p <= Math.ceil(adv / 2); p++) { const q = adv + 1 - p; const g = (pos, gg) => ({ t: 'grp', g: gg, pos }); A.push([g(p, X), g(q, Y)]); if (p !== q) B.push([g(p, Y), g(q, X)]); else B.push(null); } }
    return A.concat(B.filter(Boolean));
  }
  function finishNames(rounds) { rounds.forEach((r) => r.forEach((m) => { m.name = koName(r.length); })); }
  function addThird(t, rounds) {
    const sf = rounds[rounds.length - 2];
    newMatch(t, { stage: '3P', rnd: rounds.length, name: 'Match pour la 3e place', src: [lose(sf[0]), lose(sf[1])], nd: true });
  }
  function clashes(seeds, P) {
    const ord = seedOrder(P); let c = 0;
    for (let j = 0; j < P / 2; j++) { const a = seeds[ord[2 * j] - 1], b = seeds[ord[2 * j + 1] - 1]; if (a && b && a.g && a.g === b.g) c++; }
    return c;
  }
  function bestSeeding(tiers) {
    const rot = (arr, k) => arr.slice(k).concat(arr.slice(0, k));
    let seeds = [];
    tiers.forEach((tier, ti) => {
      if (ti === 0) { seeds = seeds.concat(tier); return; }
      const cands = [];
      for (let k = 0; k < tier.length; k++) { cands.push(rot(tier, k)); cands.push(rot(tier.slice().reverse(), k)); }
      let best = null, bc = 1e9;
      cands.forEach((c) => { const all = seeds.concat(c); const cc = clashes(all, pow2(all.length)); if (cc < bc) { bc = cc; best = c; } });
      seeds = seeds.concat(best);
    });
    return seeds;
  }

  function buildDouble(t, teams) {
    const W = buildBracket(t, teams.map(S), 'W', true);
    const k = W.length;
    W.forEach((r, i) => r.forEach((m) => { m.name = i === k - 1 ? 'Finale du tableau principal' : koName(r.length); }));
    const L = []; let prev = [];
    for (let j = 0; j < W[0].length; j += 2) prev.push(newMatch(t, { stage: 'LB', rnd: 1, src: [lose(W[0][j]), lose(W[0][j + 1])], nd: true }));
    L.push(prev);
    for (let m = 1; m <= k - 1; m++) {
      const drop = W[m], cur = [];
      for (let j = 0; j < prev.length; j++) cur.push(newMatch(t, { stage: 'LB', rnd: L.length + 1, src: [win(prev[j]), lose(drop[drop.length - 1 - j])], nd: true }));
      L.push(cur); prev = cur;
      if (m < k - 1) {
        const pr = [];
        for (let j = 0; j < prev.length; j += 2) pr.push(newMatch(t, { stage: 'LB', rnd: L.length + 1, src: [win(prev[j]), win(prev[j + 1])], nd: true }));
        L.push(pr); prev = pr;
      }
    }
    L.forEach((r, i) => r.forEach((m) => { m.name = 'Repêchage ' + (i + 1) + (i === L.length - 1 ? ' (finale)' : ''); }));
    const gf = newMatch(t, { stage: 'GF', rnd: 1, name: 'Grande finale', src: [win(W[k - 1][0]), win(prev[0])], nd: true });
    newMatch(t, { stage: 'GF2', rnd: 1, name: 'Finale décisive', src: [win(gf), win(gf)], nd: true, reset: true });
  }

  /* ------------------------------------------------------------------ suisse */
  function genSwissRound(t, rnd) {
    const teams = t.teams, n = teams.length;
    const met = new Set(), hadBye = new Set();
    t.matches.forEach((m) => { if (m.stage !== 'S') return; if (m.bye) hadBye.add(m.h); else if (m.h && m.a) met.add(key(m.h, m.a)); });
    let list;
    if (rnd === 1) list = teams.slice(); else list = T.standings(t).map((r) => r.team);
    let byeTeam = null;
    if (list.length % 2) {
      for (let i = list.length - 1; i >= 0; i--) if (!hadBye.has(list[i])) { byeTeam = list.splice(i, 1)[0]; break; }
      if (!byeTeam) byeTeam = list.pop();
    }
    let pairs;
    if (rnd === 1) { const half = list.length / 2; pairs = []; for (let i = 0; i < half; i++) pairs.push([list[i], list[i + half]]); }
    else pairs = pairRec(list, met, false) || pairRec(list, met, true);
    pairs.forEach((p, i) => newMatch(t, { stage: 'S', rnd, name: 'Ronde ' + rnd, h: rnd % 2 ? p[0] : p[1], a: rnd % 2 ? p[1] : p[0], nd: t.noDrawLeague }));
    if (byeTeam) newMatch(t, { stage: 'S', rnd, name: 'Ronde ' + rnd, h: byeTeam, a: null, bye: true, done: true });
  }
  function pairRec(list, met, relax) {
    if (!list.length) return [];
    const a = list[0];
    for (let i = 1; i < list.length; i++) {
      const b = list[i];
      if (!relax && met.has(key(a, b))) continue;
      const rest = list.slice(1, i).concat(list.slice(i + 1));
      const sub = pairRec(rest, met, relax);
      if (sub) return [[a, b]].concat(sub);
    }
    return null;
  }
  // génère la ronde suivante quand la précédente est terminée. Renvoie true si une ronde a été créée.
  T.advance = function (t) {
    if (!t || t.format !== 'swiss') return false;
    const gen = Math.max.apply(null, [0].concat(t.matches.map((m) => m.rnd)));
    if (gen >= t.rounds) return false;
    if (!t.matches.filter((m) => m.rnd === gen).every((m) => m.done)) return false;
    genSwissRound(t, gen + 1); T.resolve(t); T.schedule(t);
    return true;
  };

  /* ------------------------------------------------------------------ résolution des équipes (qui joue contre qui) */
  function srcOutcome(t, idx, s) {
    if (s.t === 'team') return { st: 'ok', v: s.v };
    if (s.t === 'none') return { st: 'none' };
    if (s.t === 'grp') {
      const ms = t.matches.filter((x) => x.stage === 'G' && x.grp === s.g);
      if (!ms.length || !ms.every((x) => x.done)) return { st: 'wait' };
      const r = T.standings(t, { grp: s.g })[s.pos - 1];
      return r ? { st: 'ok', v: r.team } : { st: 'none' };
    }
    if (s.t === 'best') {
      const gs = Object.keys(t.groups || {}); if (!gs.every((g) => t.matches.filter((x) => x.stage === 'G' && x.grp === g).every((x) => x.done))) return { st: 'wait' };
      const rows = gs.map((g) => T.standings(t, { grp: g })[s.pos - 1]).filter(Boolean).sort((a, b) => (b.pts - a.pts) || (b.diff - a.diff) || (b.bp - a.bp) || (a.team < b.team ? -1 : 1));
      return rows[s.rank - 1] ? { st: 'ok', v: rows[s.rank - 1].team } : { st: 'none' };
    }
    const m = idx[s.m];
    if (!m || m.skip) return { st: 'none' };
    if (!m.done) return { st: 'wait' };
    if (m.bye) return s.t === 'win' && m.h ? { st: 'ok', v: m.h } : { st: 'none' };
    const w = winnerSide(m);
    if (!w) return { st: 'wait' };
    const wn = w === 'h' ? m.h : m.a, ls = w === 'h' ? m.a : m.h;
    return { st: 'ok', v: s.t === 'win' ? wn : ls };
  }
  function resetResult(m) { m.sh = 0; m.sa = 0; m.tab = null; m.done = false; m.live = false; m.cards = null; }
  // Recalcule les adversaires de tous les matchs d'après les résultats. Renvoie le nombre de matchs joués remis à zéro
  // (cas d'une correction de résultat qui change la suite du tableau).
  T.resolve = function (t) {
    let reset = 0;
    const setTeams = (m, h, a) => {
      if (m.h === h && m.a === a) return false;
      if (m.done && !m.bye) { resetResult(m); reset++; }
      m.h = h; m.a = a; return true;
    };
    for (let pass = 0; pass < 40; pass++) {
      let changed = false;
      const idx = {}; t.matches.forEach((m) => { idx[m.id] = m; });
      for (const m of t.matches) {
        if (!m.src) continue;
        if (m.reset) { // finale décisive : seulement si le vainqueur du repêchage gagne la grande finale
          const gf = t.matches.find((x) => x.stage === 'GF');
          const w = gf && gf.done ? winnerSide(gf) : null;
          if (w === 'h') { if (!m.skip) { if (m.done && !m.bye) { resetResult(m); reset++; } m.skip = true; m.done = true; m.h = gf.h; m.a = gf.a; changed = true; } }
          else if (w === 'a') { if (m.skip) { m.skip = false; m.done = false; changed = true; } if (setTeams(m, gf.h, gf.a)) changed = true; }
          else { if (m.skip) { m.skip = false; m.done = false; changed = true; } if (setTeams(m, null, null)) changed = true; }
          continue;
        }
        const x = srcOutcome(t, idx, m.src[0]), y = srcOutcome(t, idx, m.src[1]);
        let h = null, a = null, bye = false;
        if (x.st === 'wait' || y.st === 'wait') { h = x.st === 'ok' ? x.v : null; a = y.st === 'ok' ? y.v : null; }
        else if (x.st === 'ok' && y.st === 'ok') { h = x.v; a = y.v; }
        else { bye = true; h = x.st === 'ok' ? x.v : y.st === 'ok' ? y.v : null; }
        if (bye) {
          if (!(m.bye && m.done && m.h === h && m.a === null)) {
            if (m.done && !m.bye) { reset++; }
            m.bye = true; m.done = true; m.h = h; m.a = null; m.sh = 0; m.sa = 0; m.tab = null; m.live = false; m.slot = null; m.field = null; changed = true;
          }
        } else {
          if (m.bye) { m.bye = false; m.done = false; changed = true; }
          if (setTeams(m, h, a)) changed = true;
        }
      }
      if (!changed) break;
    }
    return reset;
  };

  /* ------------------------------------------------------------------ saisie d'un résultat */
  // r : { sh, sa, tab:[x,y]|null, done:boolean, cards:{h:{j,r,b},a:{...}}|null }
  T.record = function (t, id, r) {
    const m = t.matches.find((x) => x.id === id); if (!m || m.bye || m.skip) return { reset: 0 };
    m.sh = Math.max(0, parseInt(r.sh, 10) || 0); m.sa = Math.max(0, parseInt(r.sa, 10) || 0);
    m.tab = m.sh === m.sa && r.tab && r.tab.length === 2 && r.tab[0] !== r.tab[1] ? [parseInt(r.tab[0], 10) || 0, parseInt(r.tab[1], 10) || 0] : null;
    if (r.cards !== undefined) m.cards = r.cards;
    m.done = r.done !== false; m.live = r.done === false ? !!r.live : false;
    if (m.done && m.nd && !winnerSide(m)) { m.done = false; return { reset: 0, draw: true }; }
    const reset = T.resolve(t);
    T.advance(t); T.schedule(t);
    return { reset };
  };

  /* ------------------------------------------------------------------ classement */
  const fpOf = (c) => (c ? (c.j || 0) + 3 * (c.r || 0) + 3 * (c.b || 0) : 0);
  T.standings = function (t, opt) {
    if (!t || !t.teams) return [];
    if (t.format === 'ko' || t.format === 'double') return [];
    opt = opt || {};
    const teams = opt.grp ? (t.groups && t.groups[opt.grp]) || [] : t.teams;
    const pts = t.pts || [3, 1, 0], rows = {};
    teams.forEach((n) => { rows[n] = { team: n, j: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0, pts: 0, fp: 0, grp: opt.grp || null }; });
    const ms = t.matches.filter((m) => m.done && !m.skip && (m.stage === 'L' || m.stage === 'S' || (m.stage === 'G' && (!opt.grp || m.grp === opt.grp))));
    ms.forEach((m) => {
      if (m.bye) { const H = rows[m.h]; if (H) { H.j++; H.v++; H.pts += pts[0]; } return; }
      const H = rows[m.h], A = rows[m.a]; if (!H || !A) return;
      H.j++; A.j++; H.bp += m.sh; H.bc += m.sa; A.bp += m.sa; A.bc += m.sh;
      H.fp += fpOf(m.cards && m.cards.h); A.fp += fpOf(m.cards && m.cards.a);
      const w = winnerSide(m);
      if (w === 'h') { H.v++; A.d++; H.pts += pts[0]; A.pts += pts[2]; }
      else if (w === 'a') { A.v++; H.d++; A.pts += pts[0]; H.pts += pts[2]; }
      else { H.n++; A.n++; H.pts += pts[1]; A.pts += pts[1]; }
    });
    const arr = Object.keys(rows).map((k) => rows[k]).sort((a, b) => b.pts - a.pts);
    const tb = (t.tiebreak && t.tiebreak.length ? t.tiebreak : ['diff', 'gf']);
    const out = [];
    for (let i = 0; i < arr.length;) {
      let j = i; while (j < arr.length && arr[j].pts === arr[i].pts) j++;
      let g = arr.slice(i, j); if (g.length > 1) g = breakTies(t, g, tb, ms); out.push.apply(out, g); i = j;
    }
    out.forEach((r) => { r.diff = r.bp - r.bc; });
    return out;
  };
  function breakTies(t, g, tb, ms) {
    const names = new Set(g.map((r) => r.team)), mini = {}, pts = t.pts || [3, 1, 0];
    g.forEach((r) => { mini[r.team] = { p: 0, d: 0, f: 0 }; });
    if (tb.indexOf('h2h') >= 0) ms.forEach((m) => {
      if (m.bye || !names.has(m.h) || !names.has(m.a)) return;
      const H = mini[m.h], A = mini[m.a], w = winnerSide(m);
      H.f += m.sh; A.f += m.sa; H.d += m.sh - m.sa; A.d += m.sa - m.sh;
      if (w === 'h') H.p += pts[0]; else if (w === 'a') A.p += pts[0]; else { H.p += pts[1]; A.p += pts[1]; }
    });
    const k = (r) => [].concat.apply([], tb.map((c) => c === 'diff' ? [r.bp - r.bc] : c === 'gf' ? [r.bp] : c === 'fair' ? [-r.fp] : c === 'h2h' ? [mini[r.team].p, mini[r.team].d, mini[r.team].f] : []));
    return g.sort((x, y) => { const a = k(x), b = k(y); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return b[i] - a[i]; return x.team.localeCompare(y.team); });
  }

  /* ------------------------------------------------------------------ planning (horaires & terrains) */
  const toMin = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : 540; };
  T.fmtMin = (x) => { x = ((Math.round(x) % 1440) + 1440) % 1440; return pad(Math.floor(x / 60)) + ':' + pad(x % 60); };
  T.fieldName = (t, i) => (t.fieldNames && t.fieldNames[i] && String(t.fieldNames[i]).trim()) || (t.fields > 1 || i > 0 ? 'Terrain ' + (i + 1) : 'Terrain');
  // heures de début des créneaux 0..count-1 (les pauses décalent les créneaux suivants)
  T.slotTimes = function (t, count) {
    const s = t.sched || {}, step = Math.max(1, (parseInt(s.dur, 10) || 20) + (parseInt(s.gap, 10) || 0));
    const br = (s.breaks || []).map((b) => ({ at: toMin(b.at), min: parseInt(b.min, 10) || 0, used: false })).sort((a, b) => a.at - b.at);
    let cur = toMin(s.start); const out = [];
    for (let i = 0; i < count; i++) { br.forEach((b) => { if (!b.used && cur >= b.at) { cur += b.min; b.used = true; } }); out.push(cur); cur += step; }
    return out;
  };
  T.timeOf = function (t, m) {
    if (m == null || m.slot == null) return '';
    return T.fmtMin(T.slotTimes(t, m.slot + 1)[m.slot]);
  };
  const STAGE_ORD = { L: 0, G: 0, S: 0, W: 1, K: 1, LB: 2, '3P': 3, GF: 4, GF2: 5 };
  // place chaque match non encore placé sur un créneau et un terrain, sans qu'une équipe joue 2 fois en même temps
  T.schedule = function (t) {
    const F = t.fields || 1, idx = {}; t.matches.forEach((m) => { idx[m.id] = m; });
    const occ = {}; // slot -> {n, teams:Set, fields:Set}
    const take = (m) => { const o = occ[m.slot] || (occ[m.slot] = { teams: new Set(), fields: new Set() }); if (m.h) o.teams.add(m.h); if (m.a) o.teams.add(m.a); o.fields.add(m.field); };
    t.matches.forEach((m) => { if (m.slot != null && !m.bye && !m.skip) take(m); });
    const ready = (m, depth) => {
      depth = depth || 0; if (depth > 12 || !m.src) return 0;
      let r = 0;
      m.src.forEach((s) => {
        if (s.t === 'win' || s.t === 'lose') { const x = idx[s.m]; if (x) r = Math.max(r, x.bye || x.skip ? ready(x, depth + 1) : (x.slot != null ? x.slot + 1 : 0)); }
        else if (s.t === 'best') t.matches.forEach((x) => { if (x.stage === 'G' && x.slot != null) r = Math.max(r, x.slot + 1); });
        else if (s.t === 'grp') t.matches.forEach((x) => { if (x.stage === 'G' && x.grp === s.g && x.slot != null) r = Math.max(r, x.slot + 1); });
      });
      return r;
    };
    const order = t.matches.slice().sort((a, b) => (STAGE_ORD[a.stage] - STAGE_ORD[b.stage]) || (a.rnd - b.rnd) || (parseInt(a.id.slice(1), 10) - parseInt(b.id.slice(1), 10)));
    order.forEach((m) => {
      if (m.bye || m.skip) { m.slot = null; m.field = null; return; }
      if (m.slot != null) return;
      let min = ready(m);
      if (m.stage === 'S' && m.rnd > 1) t.matches.forEach((x) => { if (x.stage === 'S' && x.rnd === m.rnd - 1 && x.slot != null) min = Math.max(min, x.slot + 1); });
      for (let s = min; s < 500; s++) {
        const o = occ[s] || { teams: new Set(), fields: new Set() };
        if (o.fields.size >= F) continue;
        if ((m.h && o.teams.has(m.h)) || (m.a && o.teams.has(m.a))) continue;
        let f = 0; while (o.fields.has(f)) f++;
        m.slot = s; m.field = f; take(m); break;
      }
    });
  };

  /* ------------------------------------------------------------------ vues utiles aux écrans */
  const real = (m) => !m.bye && !m.skip;
  T.queue = function (t) { // matchs restant à jouer, dans l'ordre
    return t.matches.filter((m) => real(m) && !m.done).sort((a, b) => ((a.slot == null ? 1e9 : a.slot) - (b.slot == null ? 1e9 : b.slot)) || ((a.field || 0) - (b.field || 0)));
  };
  T.recent = (t, n) => t.matches.filter((m) => real(m) && m.done).sort((a, b) => ((b.slot == null ? -1 : b.slot) - (a.slot == null ? -1 : a.slot))).slice(0, n || 6);
  // par terrain : match en cours + prochain
  T.fieldsView = function (t) {
    const q = T.queue(t), out = [];
    for (let f = 0; f < (t.fields || 1); f++) {
      const mine = q.filter((m) => m.field === f);
      const liveM = mine.find((m) => m.live || m.id === t.cur) || null;
      const next = mine.filter((m) => m !== liveM && m.h && m.a)[0] || mine.filter((m) => m !== liveM)[0] || null;
      out.push({ f, name: T.fieldName(t, f), live: liveM, next });
    }
    return out;
  };
  T.teamMatches = (t, team) => t.matches.filter((m) => real(m) && (m.h === team || m.a === team));
  T.label = (m) => (m.h || (m.srcL && m.srcL[0]) || '?') + ' – ' + (m.a || (m.srcL && m.srcL[1]) || '?');

  // colonnes d'un tableau (arbre) pour l'affichage
  T.bracket = function (t) {
    const rowsOf = (stage, label) => {
      const ms = t.matches.filter((m) => m.stage === stage && !m.skip), rs = {};
      ms.forEach((m) => { (rs[m.rnd] = rs[m.rnd] || []).push(m); });
      const cols = Object.keys(rs).map(Number).sort((a, b) => a - b).map((r) => ({ title: rs[r][0].name, matches: rs[r].filter((m) => !(m.bye && (!m.h || r > 1 || stage !== 'W' && stage !== 'K'))) }));
      return { label, cols };
    };
    if (t.format === 'double') {
      const w = rowsOf('W', 'Tableau principal'), l = rowsOf('LB', 'Repêchage');
      const fin = t.matches.filter((m) => (m.stage === 'GF' || (m.stage === 'GF2' && !m.skip)));
      return { kind: 'double', rows: [w, l], finals: fin };
    }
    const k = rowsOf('K', t.format === 'groups' ? 'Phase finale' : 'Tableau');
    const third = t.matches.filter((m) => m.stage === '3P');
    return { kind: 'ko', rows: [k], finals: third };
  };

  /* ------------------------------------------------------------------ podium */
  T.podium = function (t) {
    if (!t) return { complete: false, places: [] };
    const places = [];
    if (t.format === 'league' || t.format === 'swiss') {
      const real_ = t.matches.filter(real);
      const all = real_.length && real_.every((m) => m.done) && (t.format !== 'swiss' || Math.max.apply(null, t.matches.map((m) => m.rnd)) >= t.rounds);
      const st = T.standings(t);
      if (all) st.slice(0, 3).forEach((r, i) => places.push({ rank: i + 1, team: r.team }));
      return { complete: !!all, places };
    }
    const fin = t.format === 'double'
      ? (t.matches.find((m) => m.stage === 'GF2' && !m.skip && m.done) || t.matches.find((m) => m.stage === 'GF'))
      : (() => { const ks = t.matches.filter((m) => m.stage === 'K'); const mx = Math.max.apply(null, ks.map((m) => m.rnd)); return ks.find((m) => m.rnd === mx); })();
    let w = fin && fin.done ? winnerSide(fin) : null;
    if (t.format === 'double' && fin && fin.stage === 'GF' && fin.done && w === 'a') w = null; // une finale décisive reste à jouer
    if (!fin || !w) return { complete: false, places };
    places.push({ rank: 1, team: w === 'h' ? fin.h : fin.a }, { rank: 2, team: w === 'h' ? fin.a : fin.h });
    if (t.format === 'double') {
      const lbf = t.matches.filter((m) => m.stage === 'LB').sort((a, b) => b.rnd - a.rnd)[0];
      const lw = lbf && lbf.done ? winnerSide(lbf) : null;
      if (lw) places.push({ rank: 3, team: lw === 'h' ? lbf.a : lbf.h });
    } else {
      const tp = t.matches.find((m) => m.stage === '3P');
      if (tp) { const x = winnerSide(tp); if (x) places.push({ rank: 3, team: x === 'h' ? tp.h : tp.a }); }
      else {
        const ks = t.matches.filter((m) => m.stage === 'K'), mx = Math.max.apply(null, ks.map((m) => m.rnd));
        ks.filter((m) => m.rnd === mx - 1 && m.done && !m.bye).forEach((m) => { const x = winnerSide(m); if (x) places.push({ rank: 3, team: x === 'h' ? m.a : m.h }); });
      }
    }
    return { complete: true, places };
  };

  /* ------------------------------------------------------------------ statistiques */
  T.stats = function (t) {
    const ms = t.matches.filter(real), done = ms.filter((m) => m.done);
    let goals = 0; const gf = {}, ga = {}, wins = {};
    done.forEach((m) => {
      goals += m.sh + m.sa;
      gf[m.h] = (gf[m.h] || 0) + m.sh; gf[m.a] = (gf[m.a] || 0) + m.sa; ga[m.h] = (ga[m.h] || 0) + m.sa; ga[m.a] = (ga[m.a] || 0) + m.sh;
      const w = winnerSide(m); if (w) { const n = w === 'h' ? m.h : m.a; wins[n] = (wins[n] || 0) + 1; }
    });
    const top = (o, dir) => { const k = Object.keys(o).sort((a, b) => dir * (o[b] - o[a]) || a.localeCompare(b))[0]; return k ? { team: k, n: o[k] } : null; };
    return { total: ms.length, played: done.length, goals, avg: done.length ? Math.round(goals * 10 / done.length) / 10 : 0,
      bestAttack: top(gf, 1), bestDefense: top(ga, -1), mostWins: top(wins, 1) };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = T; else root.Tour = T;
})(typeof window !== 'undefined' ? window : globalThis);
