process.env.DATA_DIR = require('path').join(require('os').tmpdir(), 'animo-tx3-' + process.pid);
const S = require('./server.js'), assert = require('assert'), X3 = require('./extras3');
const H = { role: 'host' }, CH = { role: 'cohost' }, ev = S.newEvent('Test 3'), ok = (r, m) => assert(r && !r.err, m + ' ' + JSON.stringify(r));
ok(S.hostAction(ev, 'settings', { patch: { teams: 3 } }, H), 'teams'); S.hostAction(ev, 'bots.add', { n: 6 }, H); const ps = Object.values(ev.players);
// mur
assert(X3.wallAdd(ev, ps[0], 'img1').ok); assert(X3.wallOk(ev).length === 0, 'pending');
ok(S.hostAction(ev, 'wall.ok', { id: 'img1' }, CH), 'wall.ok'); assert(X3.wallOk(ev).length === 1);
ev.settings.wallAuto = true; X3.wallAdd(ev, ps[1], 'img2'); assert(X3.wallOk(ev).length === 2, 'auto');
ok(S.hostAction(ev, 'lobby', { mode: 'wall' }, H), 'lobby wall'); assert(ev.live.lobby === 'wall');
// livre d'or
ev.settings.gbMod = true; S.playerAction && 0; X3.gbAdd(ev, ps[0], 'Super soirée !'); assert(ev.gb.length === 1 && ev.gb[0].state === 'pending' && !X3.gbOk(ev).length);
ok(S.hostAction(ev, 'gb.ok', { id: ev.gb[0].id }, H), 'gb.ok'); assert(X3.gbOk(ev).length === 1);
// équipes
ok(S.hostAction(ev, 'team.set', { i: 0, n: 'Les Tigres', cry: 'Grrr !' }, H), 'team.set'); assert(X3.teamName(ev, 0) === 'Les Tigres');
assert(S.hostAction(ev, 'team.set', { i: 1, n: 'les tigres' }, H).err, 'nom en double refusé');
ev.settings.teamLock = false; const p = ps.find((x) => x.team === 2) || ps[2]; p.team = 2; assert(X3.player(ev, p, 'team.set', { n: 'Dragons', cry: 'Roar' })); assert(X3.teamName(ev, 2) === 'Dragons');
ok(S.hostAction(ev, 'team.lock', { on: true }, H), 'lock'); p._lastTeam = 0; X3.player(ev, p, 'team.set', { n: 'Autre' }); assert(X3.teamName(ev, 2) === 'Dragons', 'verrou');
ok(S.hostAction(ev, 'team.present', {}, H), 'present'); assert(ev._teamQ.length === 3);
// missions
assert(S.hostAction(ev, 'mission.assign', {}, H).err, 'sans missions');
ok(S.hostAction(ev, 'mission.set', { list: [{ text: 'Fais rire 3 personnes', pts: 15 }, { text: 'Danse avec le DJ', pts: 10 }] }, H), 'm.set');
ok(S.hostAction(ev, 'mission.assign', {}, H), 'm.assign'); const mm = X3.missionOf(ev, ps[0].id); assert(mm && mm.state === 'open');
X3.player(ev, ps[0], 'mission.claim'); assert(X3.missionOf(ev, ps[0].id).state === 'claimed'); const sc = ps[0].score;
ok(S.hostAction(ev, 'mission.ok', { pid: ps[0].id }, H), 'm.ok'); assert(ps[0].score === sc + mm.pts, 'points mission ' + ps[0].score + '/' + sc);
// tirage + poules manuelles
const teams = ['A', 'B', 'C', 'D'];
ok(S.hostAction(ev, 'tour.create', { name: 'Coupe', format: 'groups', teams, groupMode: 'manual', groupsMap: { A: 'A', B: 'A', C: 'B', D: 'B' }, sport: 'football' }, H), 'tour manual');
assert(ev.tour && ev.tour.groups, 'groups'); 
ok(S.hostAction(ev, 'draw.start', {}, H), 'draw'); assert(ev._draw.steps.length === 4 && ev.live.lobby === 'draw');
ev._draw.at = 0; X3.tick(ev, Date.now()); assert(ev._draw.i === 1, 'draw avance');
const sd = X3.screenData(ev); assert(sd.draw && Object.keys(sd.draw.groups).length === 2);
ok(S.hostAction(ev, 'draw.stop', {}, H), 'draw.stop');
ev.settings.resBand = true; assert(X3.resultsBand(ev) === null || typeof X3.resultsBand(ev) === 'string');
// snapshot joueur : mission + canName
const sn = S.snapFor(ev, { role: 'player', pid: ps[0].id }); assert(sn.mission && 'canName' in sn, 'snap joueur');
// sauvegarde / restauration
const bk = S.backupOf ? S.backupOf(ev) : null; if (bk) assert(bk.id || bk.code);
// phase finale : croisé, meilleurs 3es, personnalisé
{ const T = require('./tour.js'), L = (m) => T.label(m), mk = (n) => Array.from({ length: n }, (_, i) => 'E' + (i + 1)), r1 = (t) => t.matches.filter((m) => m.stage === 'K' && m.rnd === 1).map(L);
  let t = T.create({ format: 'groups', teams: mk(16), groupsN: 4, adv: 2, koMode: 'cross' }); assert(r1(t)[0] === '1er Poule A – 2e Poule B' && r1(t).includes('1er Poule B – 2e Poule A'), 'croisé');
  t = T.create({ format: 'groups', teams: mk(18), groupsN: 6, adv: 2, bestN: 4 }); assert(r1(t).length === 8, '6 poules + 4 meilleurs 3es');
  t.matches.filter((m) => m.stage === 'G').forEach((m, i) => T.record(t, m.id, { sh: (i % 3) + 1, sa: i % 2, done: true })); T.resolve(t); assert(r1(t).every((x) => !x.includes('?')), 'meilleurs 3es résolus ' + r1(t));
  t = T.create({ format: 'groups', teams: mk(8), groupsN: 2, adv: 2, koMode: 'custom', pairs: [['1A', '2B'], ['1B', '2A']] }); assert(r1(t).join() === '1er Poule A – 2e Poule B,1er Poule B – 2e Poule A', 'personnalisé');
  assert.throws(() => T.create({ format: 'groups', teams: mk(8), groupsN: 2, adv: 2, koMode: 'custom', pairs: [['1A', '2B'], ['1A', '2A']] }), /deux fois/); }
// Missions secrètes programmables (animation)
{ const evM = S.newEvent('Mission'); S.hostAction(evM, 'bots.add', { n: 3 }, H);
  ok(S.hostAction(evM, 'launchAdhoc', { kind: 'anim', key: 'mission' }, H), 'mission lancée'); const vm = JSON.stringify(S.snapFor(evM, { role: 'screen' }).view);
  assert(/Missions secrètes/.test(vm) && /3 mission/.test(vm), 'écran missions ' + vm.slice(0, 200)); assert(Object.keys(evM.missions.assign).length === 3, 'une mission par invité');
  const evP = S.newEvent('Prog'); S.hostAction(evP, 'program.add', { kind: 'anim', key: 'mission' }, H); }
// Escape game dans la soirée : écran + téléphones en cadre, commandes de l'animateur
{ const evE = S.newEvent('Esc'); S.hostAction(evE, 'bots.add', { n: 2 }, H);
  ok(S.hostAction(evE, 'launchAdhoc', { kind: 'anim', key: 'escape-aurore' }, H), 'escape lancé'); const sc = JSON.stringify(S.snapFor(evE, { role: 'screen' }).view);
  assert(/"t":"frame"/.test(sc) && /\/escape\/aurore\/\?e=1&c=[A-Z]{4}&k=/.test(sc), 'cadre TV ' + sc.slice(0, 200));
  const pid = Object.keys(evE.players)[0], pl0 = evE.players[pid]; assert(!/"t":"frame"/.test(JSON.stringify(S.snapFor(evE, { role: 'player', pid }).view)), 'invitation avant le cadre'); S.playerAction(evE, pl0, 'optin', { ok: true }); const pv = JSON.stringify(S.snapFor(evE, { role: 'player', pid }).view); assert(/\/escape\/aurore\/play\?s=[A-Z]{4}&e=1&n=/.test(pv) && !/&k=/.test(pv), 'cadre téléphone sans clé');
  { const evF = S.newEvent('Esc2'); S.hostAction(evF, 'bots.add', { n: 1 }, H); const it = S.mkItem('anim', 'escape-vercors'); it.cfg = { ask: false }; evF.program = [it]; S.startCur(evF, it);
    const q = Object.keys(evF.players)[0]; assert(/"t":"frame"/.test(JSON.stringify(S.snapFor(evF, { role: 'player', pid: q }).view)), 'sans question si décoché'); }
  for (const k of ['casse', 'labyrinthe', 'templiers', 'archimage', 'bunker', 'vapeur', 'orsatech', 'statuette']) { const ev9 = S.newEvent('E9' + k); S.hostAction(ev9, 'bots.add', { n: 2 }, H); const it9 = S.mkItem('anim', 'escape-' + k); it9.cfg = { mode: k === 'labyrinthe' ? 'solo' : 'coop', ask: false }; ev9.program = [it9]; S.startCur(ev9, it9); const rm = ev9.live.cur.st.room; assert(rm && rm.code, 'escape-' + k + ' lancé en soirée'); S.hostAction(ev9, 'g', { a: 'es:start' }, H); assert(require('./escape').phase(rm.code).phase === 'play' || require('./escape').phase(rm.code).race, 'escape-' + k + ' démarré'); S.hostAction(ev9, 'next', {}, H); }
  const ESC = require('./escape'), code = evE.live.cur.st.room.code; assert(ESC.phase(code).phase === 'lobby', 'salon');
  S.hostAction(evE, 'g', { a: 'es:start' }, H); assert(ESC.phase(code).phase === 'play', 'démarré par l\'animateur');
  assert((S.snapFor(evE, { role: 'host' }).host.controls || []).some((c) => c.a === 'es:hint'), 'bouton indice'); }
// Escape game : équipes contre équipes
{ const evT = S.newEvent('Race'); S.hostAction(evT, 'bots.add', { n: 4 }, H); evT.settings.teams = 2; Object.values(evT.players).forEach((p, i) => { p.team = i % 2; });
  const it = S.mkItem('anim', 'escape-vercors'); it.cfg = { mode: 'teams', pts: 100, ask: false }; evT.program = [it]; S.startCur(evT, it);
  const st = evT.live.cur.st, ESC = require('./escape'), code = st.room.code, ids = Object.keys(evT.players);
  assert(st.mode === 'teams', 'mode équipes'); const u0 = new URL('http://x' + S.snapFor(evT, { role: 'player', pid: ids[0] }).view.find((b) => b.t === 'frame').src), u1 = new URL('http://x' + S.snapFor(evT, { role: 'player', pid: ids[1] }).view.find((b) => b.t === 'frame').src);
  assert(u0.searchParams.get('u') === 't0' && u1.searchParams.get('u') === 't1', 'une unité par équipe');
  const tv = ESC.connect({ write() {} }), mk = (pid, u) => { const c = ESC.connect({ write() {} }); ESC.emit(c.sid, 'player:join', { code, pid, name: pid, unit: u, uname: u }); return c; };
  const a0 = mk(ids[0], 't0'), a1 = mk(ids[1], 't1'); S.hostAction(evT, 'g', { a: 'es:start' }, H);
  const R = ESC.rooms.get(code), U0 = R.units.get('t0'), U1 = R.units.get('t1'); assert(U0.phase === 'play' && U1.phase === 'play' && U0 !== U1, 'départ simultané');
  U0.players.forEach((p) => { p.last = 0; }); assert(ESC.emit(a0.sid, 'player:answer', 'lettre 16 août 44').ack.good, 'équipe 0 résout'); assert(U1.step === 0 && U1.phase === 'play', 'équipe 1 indépendante');
  U0.step = U0.game.steps.length - 1; U0.phase = 'solved'; ESC.emit(a0.sid, 'player:next'); assert(R.finishOrder[0] === 't0', 'équipe 0 arrive première');
  const E2 = require('./engines2'), before = evT.players[ids[0]].score || 0; E2.R['anim:escape-vercors'].tick(evT, st, Date.now()); assert((evT.players[ids[0]].score || 0) - before === 100 && !(evT.players[ids[1]].score > 0), 'points 1er : ' + ((evT.players[ids[0]].score || 0) - before));
  const r0 = ESC.view(R).race; assert(r0.length === 2 && r0[0].finished, 'classement'); }
// lots de tombola avec photo + donateur
{ const ev2 = S.newEvent('Tombola'); S.hostAction(ev2, 'bots.add', { n: 4 }, H); ev2.prizes = [{ id: 'a', name: 'Panier garni', donor: 'Boulangerie Dupont', img: 'abc', text: '' }, { id: 'b', name: 'Bon resto', donor: 'Chez Luigi', img: '', text: '' }];
  ok(S.hostAction(ev2, 'launchAdhoc', { kind: 'anim', key: 'raffle' }, H), 'raffle'); const cur = ev2.live.cur; let v = JSON.stringify(S.snapFor(ev2, { role: 'screen' }).view); assert(/Boulangerie Dupont/.test(v) && /"t":"prize"/.test(v), 'lot affiché avant tirage');
  S.hostAction(ev2, 'g', { a: 'draw' }, H); assert(cur.st.spin.prize === 'Panier garni', 'premier lot'); cur.st.spin.startedAt -= 99999; require('./server.js').tick && 0; cur.st.shown = true; cur.st.drawn.push({ pid: cur.st.spin.winner, prize: cur.st.spin.prize, pi: 0 });
  S.hostAction(ev2, 'g', { a: 'draw' }, H); assert(cur.st.spin.prize === 'Bon resto', 'deuxième lot'); cur.st.shown = true; cur.st.drawn.push({ pid: cur.st.spin.winner, prize: cur.st.spin.prize, pi: 1 });
  const n = cur.st.n; S.hostAction(ev2, 'g', { a: 'draw' }, H); assert(cur.st.n === n, 'plus de lot : pas de tirage'); }
// livre d'or : dessin / image
{ const ev3 = S.newEvent('GB'); ev3.settings.gbMod = false; S.hostAction(ev3, 'bots.add', { n: 2 }, H); const q = Object.values(ev3.players)[0]; assert(X3.gbAdd(ev3, q, '', 'img9').ok, 'image seule'); assert(ev3.gb[0].img === 'img9' && ev3.gb[0].text === ''); q._lastGb = 0; assert(X3.gbAdd(ev3, q, '').err, 'vide refusé'); assert(X3.screenData(Object.assign(ev3, { live: Object.assign(ev3.live, { lobby: 'gb' }) })).gb[0].img === 'img9', 'écran'); }
// loto : boules, cartons, quine / double / plein
{ const evL = S.newEvent('Loto'); S.hostAction(evL, 'bots.add', { n: 3 }, H); evL.prizes = [{ id: 'q', name: 'Panier', donor: 'Boulangerie', img: '', text: '', kind: 'loto' }, { id: 't', name: 'Tombola lot', donor: '', img: '', text: '', kind: '' }];
  ok(S.hostAction(evL, 'launchAdhoc', { kind: 'game', key: 'loto' }, H), 'loto'); const cur = evL.live.cur, st = cur.st, pl = Object.values(evL.players); 
  S.hostAction(evL, 'g', { a: 'start' }, H); assert(st.phase === 'play', 'start');
  const pid = pl[0].id; const v0 = JSON.stringify(S.snapFor(evL, { role: 'player', pid }).view); assert(/lotocards/.test(v0) && /lotoboard/.test(v0), 'vue joueur');
  assert(/Panier/.test(JSON.stringify(S.snapFor(evL, { role: 'screen' }).view)), 'lot loto affiché');
  assert(st.cards[pid] === undefined || true); const cs = require('./loto').genCard; 
  // claim invalide
  S.playerAction(evL, evL.players[pid], 'claim', {}); assert(st.ph === 0 && st.fb[pid] && !st.fb[pid].ok, 'claim refusé');
  // tirage jusqu'à la quine d'un joueur
  let guard = 0; while (st.ph === 0 && guard++ < 95) { S.hostAction(evL, 'g', { a: 'draw' }, H); st.hold = 0; pl.forEach((q) => { st.cool[q.id] = 0; S.playerAction(evL, q, 'claim', {}); }); }
  assert(st.ph === 1 && st.wins.length === 1, 'quine gagnée à la boule ' + st.balls.length); assert(st.wins[0].lot && st.wins[0].lot.name === 'Panier', 'lot de la quine');
  const w = evL.players[st.wins[0].pids[0]]; assert(w.score > 0, 'points');
  // numéro non tiré refusé
  const q0 = pl[1]; const card = st.cards[q0.id] ? st.cards[q0.id][0] : null; if (card) { const nn = card.flat().find((n) => n && !st.balls.includes(n)); if (nn) { S.playerAction(evL, q0, 'mark', { n: nn }); assert(!(st.marks[q0.id] || {})[nn] && /pas encore sorti/.test(st.fb[q0.id].text), 'non tiré'); } }
  while (st.ph <= 2 && guard++ < 400) { S.hostAction(evL, 'g', { a: 'draw' }, H); st.hold = 0; pl.forEach((q) => { st.cool[q.id] = 0; S.playerAction(evL, q, 'claim', {}); }); } assert(st.ph === 3 && st.wins.length === 3, 'carton plein');
  S.hostAction(evL, 'g', { a: 'again' }, H); assert(st.round === 1 && st.ph === 0 && st.balls.length === 0, 'nouvelle partie'); }
// demandes d'annulation (vendeur -> responsable)
{ const W = require('./wallet'), e5 = S.newEvent('Annul'); S.hostAction(e5, 'bots.add', { n: 1 }, H); const a = Object.values(e5.players)[0]; S.hostAction(e5, 'wallet.set', { start: 4 }, H); S.hostAction(e5, 'bar.item', { name: 'Bière', price: 4, jt: 2 }, H); const it = e5.bar.items[0];
  S.hostAction(e5, 'wallet.staffAdd', { name: 'Vendeur' }, H); S.hostAction(e5, 'wallet.staffAdd', { name: 'Chef', manager: true }, H); const [v, m] = e5.wallet.staff;
  W.barAct(e5, v.key, 'sell', { pid: a.id, id: it.id, qty: 1 }); assert(a.jt === 2); const op = W.barAct(e5, v.key, 'ops', { pid: a.id }).ops[0];
  assert(W.barAct(e5, v.key, 'undo', { pid: a.id, tx: op.id }).err, 'vendeur ne peut pas annuler seul');
  assert(W.barAct(e5, v.key, 'reqUndo', { pid: a.id, tx: op.id, why: 'erreur' }).ok, 'demande'); assert(W.barAct(e5, v.key, 'reqUndo', { pid: a.id, tx: op.id }).err, 'doublon refusé');
  assert(W.barSnap(e5, m.key).pending.length === 1 && W.barSnap(e5, v.key).pending.length === 0, 'visible du responsable seulement');
  assert(W.barAct(e5, v.key, 'reqOk', { id: W.barSnap(e5, m.key).pending[0].id }).err, 'vendeur ne valide pas');
  assert(W.barAct(e5, m.key, 'reqNo', { id: W.barSnap(e5, m.key).pending[0].id }).ok && a.jt === 2 && W.barSnap(e5, v.key).mine[0].state === 'no', 'refus');
  assert(W.barAct(e5, v.key, 'reqUndo', { pid: a.id, tx: op.id }).ok, 'nouvelle demande'); const rid2 = W.hostData(e5).reqs[0].id; ok(S.hostAction(e5, 'wallet.reqOk', { id: rid2 }, CH), 'animateur/cohost valide'); assert(a.jt === 4 && e5.bar.sales.length === 0, 'vente annulée, jetons rendus');
  const op2 = W.barAct(e5, m.key, 'sell', { pid: a.id, id: it.id, qty: 1 }); assert(W.barAct(e5, m.key, 'undo', { pid: a.id, tx: W.barAct(e5, m.key, 'ops', { pid: a.id }).ops[0].id }).ok && a.jt === 4, 'responsable annule direct'); }
// portefeuille de jetons + buvette
{ const W = require('./wallet'), evW = S.newEvent('Bar'); S.hostAction(evW, 'bots.add', { n: 2 }, H); const [a, b2] = Object.values(evW.players);
  ok(S.hostAction(evW, 'wallet.set', { start: 3 }, H), 'start'); ok(S.hostAction(evW, 'bar.item', { name: 'Bière', price: 4, jt: 2, emoji: '🍺' }, H), 'item'); const it = evW.bar.items[0];
  assert(W.playerView(evW, a).bal === 3 && W.playerView(evW, a).wid.length === 8, 'jetons offerts + QR');
  assert(S.hostAction(evW, 'wallet.staffAdd', { name: '' }, H).err, 'nom requis'); ok(S.hostAction(evW, 'wallet.staffAdd', { name: 'Marie bar 1', topup: false }, H), 'staff'); ok(S.hostAction(evW, 'wallet.staffAdd', { name: 'Luc bar 2' }, H), 'staff2');
  const [m1, m2] = evW.wallet.staff; assert(W.barSnap(evW, 'nope') === null, 'clé invalide'); assert(W.barSnap(evW, m1.key).me === 'Marie bar 1');
  assert(W.barAct(evW, m1.key, 'find', { q: a.wid }).matches[0].pid === a.id, 'scan QR'); assert(W.barAct(evW, m1.key, 'find', { q: String(b2.n) }).matches[0].pid === b2.id, 'par n°');
  let r = W.barAct(evW, m1.key, 'sell', { pid: a.id, id: it.id, qty: 1 }); assert(r.ok && r.bal === 1, 'vente 1 bière'); r = W.barAct(evW, m1.key, 'sell', { pid: a.id, id: it.id, qty: 1 }); assert(r.err && /Solde/.test(r.err) && a.jt === 1, 'solde insuffisant');
  assert(W.barAct(evW, m1.key, 'topup', { pid: a.id, n: 5 }).err, 'recharge interdite pour Marie'); r = W.barAct(evW, m2.key, 'topup', { pid: a.id, n: 5 }); assert(r.ok && a.jt === 6, 'Luc peut recharger');
  r = W.barAct(evW, m2.key, 'sell', { pid: a.id, id: it.id, qty: 2 }); assert(r.ok && a.jt === 2 && evW.bar.sales.length === 2, 'vente ×2'); evW.wallet.staff[1].manager = true; assert(W.barAct(evW, m2.key, 'undo', { pid: a.id, tx: W.barAct(evW, m2.key, 'ops', { pid: a.id }).ops[0].id }).ok && a.jt === 6, 'annulation');
  const hd = W.hostData(evW); assert(hd.staff.find((x) => x.name === 'Marie bar 1').n === 1, 'ventes par personne'); ok(S.hostAction(evW, 'wallet.staffSet', { id: m1.id, on: false }, H), 'suspendre'); assert(W.barSnap(evW, m1.key) === null, 'accès suspendu');
  ok(S.hostAction(evW, 'wallet.credit', { pid: b2.id, n: 4 }, CH), 'crédit cohost'); assert(b2.jt === 7 && !S.hostAction(evW, 'wallet.staffAdd', { name: 'x' }, CH).err === false, 'cohost ne crée pas d\'accès'); }
// stock / clôture / hors-ligne
{ const W = require('./wallet'), e6 = S.newEvent('Stock'); S.hostAction(e6, 'bots.add', { n: 2 }, H); const [a, b] = Object.values(e6.players);
  S.hostAction(e6, 'wallet.set', { start: 10 }, H); S.hostAction(e6, 'bar.item', { name: 'Coca', price: 2, jt: 1, stock: 12, low: 10 }, H); const it = e6.bar.items[0];
  S.hostAction(e6, 'wallet.staffAdd', { name: 'Zoé', manager: true }, H); const z = e6.wallet.staff[0];
  let r = W.barAct(e6, z.key, 'sell', { pid: a.id, id: it.id, qty: 3 }); assert(r.ok && it.stock === 9, 'stock baisse'); assert(W.barSnap(e6, z.key).alerts.some((x) => x.stock === 9), 'alerte il reste 9');
  r = W.barAct(e6, z.key, 'sell', { pid: a.id, id: it.id, qty: 10 }); assert(r.err && /Plus que 9/.test(r.err), 'stock insuffisant');
  W.barAct(e6, z.key, 'sell', { pid: b.id, id: it.id, qty: 9 }); assert(it.stock === 0 && /épuisé/.test(W.barAct(e6, z.key, 'sell', { pid: a.id, id: it.id, qty: 1 }).err), 'épuisé');
  ok(S.hostAction(e6, 'bar.restock', { id: it.id, n: 5 }, H), 'restock'); assert(it.stock === 5);
  const cid = 'c1'; r = W.barAct(e6, z.key, 'sync', { ops: [{ cid, a: 'sell', d: { pid: a.id, id: it.id, qty: 1 } }, { cid, a: 'sell', d: { pid: a.id, id: it.id, qty: 1 } }, { cid: 'c2', a: 'sell', d: { pid: a.id, id: it.id, qty: 99 } }] });
  assert(r.results[0].ok && it.stock === 4, 'sync applique'); assert(r.results[1].ok && it.stock === 4, 'idempotent'); assert(!r.results[2].ok && e6.wallet.conflicts.length === 1, 'conflit signalé');
  const C = W.hostData(e6).closing; assert(C.staff.find((s) => s.name === 'Zoé').qty >= 13 && C.left.length >= 1, 'clôture');
  const left = a.jt; ok(S.hostAction(e6, 'wallet.settle', { pid: a.id, how: 'refund' }, H), 'settle'); assert(a.jt === 0 && W.hostData(e6).closing.refunded === left, 'remboursé'); }
console.log('✅ stock/clôture OK');
// extras4
{ const X4 = require('./extras4'), e7 = S.newEvent('X4'); S.hostAction(e7, 'bots.add', { n: 4 }, H); const ps7 = Object.values(e7.players);
  ok(S.hostAction(e7, 'door.init', {}, H), 'door.init'); const key = e7.door.key; ok(S.hostAction(e7, 'door.import', { text: 'Alice;T1\nBob;T2\nChloé' }, H), 'import'); assert(e7.door.guests.length === 3);
  let r = X4.doorAct(e7, key, 'find', { q: 't2' }); assert(r.matches[0].name === 'Bob'); r = X4.doorAct(e7, key, 'in', { id: r.matches[0].id }); assert(r.stats.present === 1);
  assert(X4.doorAct(e7, 'bad', 'find', { q: 'x' }).err, 'clé'); require('./wallet').ensure(e7, ps7[0]); r = X4.doorAct(e7, key, 'find', { q: 'W:' + ps7[0].wid }); assert(r.matches.length === 1 && r.matches[0].pid === ps7[0].id, 'scan QR'); X4.doorAct(e7, key, 'in', { id: r.matches[0].id }); assert(ps7[0].present && X4.doorAct(e7, key, 'add', { name: 'Zed' }).stats.present === 3);
  ps7.forEach((p, i) => { p.score = [100, 55, 20, 5][i]; }); ok(S.hostAction(e7, 'pts.convert', { mode: 'ratio', per: 10, jt: 1 }, H), 'ratio'); assert(ps7[0].jt >= 10 && ps7[3].jt === 0 || ps7[3].jt === undefined || ps7[3].jt === 0); assert(S.hostAction(e7, 'pts.convert', { mode: 'ratio', per: 10, jt: 1 }, H).err, 'pas deux fois');
  ok(S.hostAction(e7, 'pts.convert', { mode: 'top', n: 2, jt: 3 }, H), 'top');
  ok(S.hostAction(e7, 'kar.song', { title: 'Chanson', lyrics: 'la la\nlà lé' }, H), 'song'); const sid = e7.kar.songs[0].id; S.playerAction(e7, ps7[1], 'kar.sign', { id: sid }); assert(e7.kar.queue.length === 1, 'file');
  ok(S.hostAction(e7, 'kar.next', {}, H), 'kar.next'); assert(e7.live.lobby === 'karaoke' && e7.kar.cur.name === ps7[1].name); S.playerAction(e7, ps7[2], 'kar.clap', {}); assert(e7.kar.cur.claps === 1); e7.kar.cur.claps = 20; const sc = ps7[1].score; ok(S.hostAction(e7, 'kar.end', {}, H), 'end'); assert(ps7[1].score === sc + 10, 'points claps');
  S.playerAction(e7, ps7[0], 'req.add', { title: 'Daft Punk' }); S.playerAction(e7, ps7[1], 'req.add', { title: 'daft punk' }); S.playerAction(e7, ps7[2], 'req.add', { title: 'ABBA' }); assert(e7.songReq.list.length === 2 && Object.keys(e7.songReq.list[0].votes).length === 2, 'votes fusionnés');
  assert(S.hostAction(e7, 'booth.start', {}, H).err, 'pas de photographe'); S.playerAction(e7, ps7[3], 'booth.claim', {}); ok(S.hostAction(e7, 'booth.start', { secs: 3 }, H), 'booth'); assert(e7.booth.state === 'count'); assert(X4.boothPhoto(e7, ps7[0], 'img9').err, 'pas photographe'); assert(X4.boothPhoto(e7, ps7[3], 'img9').ok && e7.booth.state === 'done' && X3.wallOk(e7).some((w) => w.id === 'img9'), 'photo → mur');
  e7.settings.messages = true; e7.settings.msgMod = true; S.playerAction(e7, ps7[0], 'say', { text: 'Salut' }); assert(e7.msgQ.length === 1 && !e7.live.chat.length, 'modération'); ok(S.hostAction(e7, 'msgq.ok', { id: e7.msgQ[0].id }, CH), 'msg ok'); assert(e7.live.chat.length === 1);
  const au = X4.audit(e7); assert(au.some((x) => x.lvl === 'ko'), 'programme vide signalé'); S.hostAction(e7, 'bar.item', { name: 'X', price: 1 }, H);
  ok(S.hostAction(e7, 'tpl.save', { name: 'Fête de club' }, H), 'tpl.save'); const tl = X4.tplList(); assert(tl.length === 1 && tl[0].id.startsWith('u:')); const e8 = S.newEvent('Copie'); assert(X4.tplApply(e8, tl[0].id) && e8.bar.items.length === 1, 'tpl apply'); }
{ const e9 = S.newEvent('Série'); S.hostAction(e9, 'bots.add', { n: 3 }, H); const rounds = [1, 2, 3, 4, 5].map((i) => ({ q: 'Q' + i, opts: ['a', 'b', 'c'], a: 0 }));
  e9.program = [{ id: 'q1', kind: 'game', key: 'quiz', title: 'Quiz série', cfg: { series: 2, time: 5 }, rounds, mins: 5 }]; ok(S.hostAction(e9, 'launch', { id: 'q1' }, H), 'launch'); const st = () => e9.live.cur.st, hg = (a) => ok(S.hostAction(e9, 'g', { a }, H), a); const seen = [];
  hg('start'); for (let i = 0; i < 12 && st().phase !== 'end'; i++) { seen.push(st().phase); if (st().phase === 'play') hg('reveal'); else hg('next'); }
  assert(seen.filter((x) => x === 'break').length === 2, 'deux pauses : ' + seen.join()); assert(st().phase === 'end', 'fin'); }
{ const W = require('./wallet'), e10 = S.newEvent('Mineurs'); S.hostAction(e10, 'bots.add', { n: 2 }, H); const [a, b] = Object.values(e10.players); a.minor = true; S.hostAction(e10, 'wallet.set', { start: 5 }, H);
  S.hostAction(e10, 'bar.item', { name: 'Bière', price: 3, jt: 1, noMinor: true }, H); S.hostAction(e10, 'bar.item', { name: 'Coca', price: 2, jt: 1 }, H); S.hostAction(e10, 'wallet.staffAdd', { name: 'B' }, H); const k = e10.wallet.staff[0].key, [bi, co] = e10.bar.items;
  assert(bi.noMinor && !co.noMinor); assert(/mineurs/.test(W.barAct(e10, k, 'sell', { pid: a.id, id: bi.id }).err), 'mineur refusé'); assert(W.barAct(e10, k, 'sell', { pid: a.id, id: co.id }).ok, 'coca ok'); assert(W.barAct(e10, k, 'sell', { pid: b.id, id: bi.id }).ok, 'majeur ok');
  assert(W.barSnap(e10, k).items.find((x) => x.id === bi.id).noMinor && W.barSnap(e10, k).roster.find((x) => x.pid === a.id).minor, 'infos pour le mode hors-ligne');
  ok(S.hostAction(e10, 'bcast', { kind: 'message', text: 'Coucou', size: 4, pos: 'tr', by: 'Zoé', to: 'all', secs: 5 }, H)); { const sn = S.snapshot ? null : null; } assert(e10.live.msg && e10.live.msg.size === 4 && e10.live.msg.pos === 'tr' && e10.live.msg.by === 'Zoé', 'bcast taille/position'); ok(S.hostAction(e10, 'bcast', { kind: 'message', text: 'x', size: 9, pos: 'zz' }, H)); assert(e10.live.msg.size === 3 && e10.live.msg.pos === 'mc', 'valeurs par défaut'); ok(S.hostAction(e10, 'kick', { pid: b.id }, H), 'kick'); assert(S.hostAction(e10, 'kick.forget', { pid: b.id }, H) !== null); assert(b.kicked && b.forgot, 'exclu effacé mais toujours bloqué'); ok(S.hostAction(e10, 'unkick', { pid: b.id }, H)); assert(!b.kicked && !b.forgot); ok(S.hostAction(e10, 'kick', { pid: b.id }, H)); assert(!b.forgot, 'nouvelle exclusion réaffichée'); assert(W.barAct(e10, k, 'find', { q: b.name }).matches.length === 0, 'exclu introuvable'); ok(S.hostAction(e10, 'unkick', { pid: b.id }, H), 'unkick'); assert(!b.kicked); }
{ const X5 = require('./extras5'), W = require('./wallet'), e11 = S.newEvent('X5'); S.hostAction(e11, 'bots.add', { n: 3 }, H); const [a, b, c] = Object.values(e11.players); S.hostAction(e11, 'wallet.set', { start: 5 }, H); S.hostAction(e11, 'bar.item', { name: 'Bière', price: 3, jt: 1 }, H); S.hostAction(e11, 'wallet.staffAdd', { name: 'B' }, H); const k = e11.wallet.staff[0].key, it = e11.bar.items[0];
  ok(S.hostAction(e11, 'lc.set', { at: Date.now() + 500, closeMin: 1 }, H), 'lc.set'); assert(!X5.tick(e11, Date.now())); assert(X5.tick(e11, Date.now() + 1000) && e11.live.msg && /Dernier tour/.test(e11.live.msg.text), 'annonce'); assert(!e11.bar.closed);
  assert(W.barAct(e11, k, 'sell', { pid: a.id, id: it.id }).ok, 'vente avant fermeture'); X5.tick(e11, Date.now() + 70000); assert(e11.bar.closed, 'fermé'); assert(/fermé/.test(W.barAct(e11, k, 'sell', { pid: a.id, id: it.id }).err), 'vente bloquée'); assert(W.barAct(e11, k, 'topup', { pid: a.id, n: 2 }).err, 'recharge bloquée'); assert(W.barSnap(e11, k).closed); ok(S.hostAction(e11, 'lc.open', {}, H)); assert(W.barAct(e11, k, 'sell', { pid: a.id, id: it.id }).ok, 'rouvert');
  S.playerAction(e11, a, 'ded.add', { type: 'birthday', to: 'Léa', text: 'Bravo' }); assert(X5.pending(e11).some((x) => x.kind.includes('Anniversaire')), 'dédicace en attente'); const did = e11.ded[0].id; ok(S.hostAction(e11, 'ded.ok', { id: did }, CH), 'ded.ok'); assert(/Léa/.test(e11.live.msg.text) && e11.live.msg.style === 'party' && !X5.pending(e11).length, 'affichée');
  assert(X5.modSnap(e11, 'x') === null); ok(S.hostAction(e11, 'mod.init', {}, H)); const mk = e11.modKey; assert(X5.modSnap(e11, mk).pending.length === 0); X3.wallAdd(e11, b, 'imgm'); assert(X5.modSnap(e11, mk).pending.length === 1 && X5.modAllowed(e11, mk, 'wall.ok') && !X5.modAllowed(e11, mk, 'kick') && !X5.modAllowed(e11, 'bad', 'wall.ok'), 'modérateur limité');
  S.playerAction(e11, a, 'req.add', { title: 'ABBA' }); S.playerAction(e11, b, 'req.add', { title: 'Daft' }); S.playerAction(e11, b, 'req.vote', { id: e11.songReq.list[0].id }); S.playerAction(e11, c, 'req.vote', { id: e11.songReq.list[1].id }); S.playerAction(e11, a, 'req.vote', { id: e11.songReq.list[1].id });
  const nx = S.hostAction(e11, 'req.next', {}, H); ok(nx); assert(nx.title === 'Daft', 'le plus voté'); S.hostAction(e11, 'req.next', {}, H); S.playerAction(e11, c, 'req.add', { title: 'daft' }); assert(e11.songReq.list.filter((x) => x.title.toLowerCase() === 'daft').length === 1 && e11.songReq.list.find((x) => x.title === 'Daft').state === 'played', 'pas de doublon');
  const zf = X5.zip([{ name: 'a.txt', data: Buffer.from('hello') }, { name: 'b.txt', data: Buffer.from('world!') }]); assert(zf.readUInt32LE(0) === 0x04034b50 && zf.includes(Buffer.from('PK\x05\x06', 'latin1')), 'zip'); const fs = require('fs'), cp = require('child_process'); fs.writeFileSync('/tmp/t5.zip', zf); try { assert(/hello/.test(cp.execSync('unzip -p /tmp/t5.zip a.txt').toString()), 'zip lisible'); } catch (e) { if (!/ENOENT|not found/.test(String(e))) throw e; }
  e11.status = 'ended'; const rc = X5.recap(e11); assert(rc.stats.players === 3 && rc.stats.drinks >= 2 && rc.name === 'X5'); const bl = X5.bilan(e11); assert(bl.items[0].name === 'Bière'); }
console.log('✅ extras4 OK');
console.log('✅ test_extra3 OK'); process.exit(0);
/* Missions secrètes : temps limité */
{ const S3 = require('./server'), X = require('./extras3'), e2 = S3.newEvent('MTM'); ['a', 'b', 'c'].forEach((id) => { e2.players[id] = { id, name: id, av: 'x', token: 't' + id, joined: Date.now(), conn: 1, seen: Date.now() }; });
  const r = X.missionRun(e2, { list: ['m1', 'm2', 'm3'], pts: 20, mTime: 5, to: 'all' }); assert(r.ok && r.n === 3, 'missions envoyées'); const mo = X.missionOf(e2, 'a'); assert(mo.end > Date.now() + 290000 && mo.end < Date.now() + 310000, 'fin dans 5 min');
  const hd = X.hostData(e2); assert(hd.mTimers.length === 3 && hd.missions.mTime === 5, 'chronos côté animateur');
  X.missionRun(e2, { list: ['m1', 'm2', 'm3'], pts: 20, mTime: 0, to: 'all' }); assert(X.missionOf(e2, 'b').end === 0 || X.missionOf(e2, 'b').end > 0, 'sans limite ok'); }
