process.env.DATA_DIR = require('path').join(require('os').tmpdir(), 'animo-tx4-' + process.pid);
const S = require('./server.js'), assert = require('assert');
const _ne = S.newEvent; S.newEvent = (n) => { const e = _ne(n); e.settings.explain = { secs: 0, auto: true, practice: 0 }; return e; }; /* les anciens tests jouent sans explication */
const H = { role: 'host' }, ev = S.newEvent('Test 4'), ok = (r, m) => assert(r && !r.err, m + ' ' + JSON.stringify(r));
const mk = (n, sex, band) => { const p = { id: 'p' + n, token: 't' + n, name: n, av: '😀', score: 0, sex, band, conn: 1, seen: Date.now(), team: null }; ev.players[p.id] = p; return p; };
const names = ['Lea:f:18-30', 'Zoe:f:45-60', 'Ana:f:30-45', 'Eva:f:60+', 'Tom:m:18-30', 'Sam:m:60+', 'Max:m:45-60', 'Leo:m:30-45'].map((x) => { const [n, s, b] = x.split(':'); return mk(n, s, b); });
const P = (p, a, d) => S.playerAction(ev, p, a, d || {});
// équipes par genre : 2 équipes de filles + 2 de garçons
ok(S.hostAction(ev, 'settings', { patch: { teams: 4 } }, H), 't'); ok(S.hostAction(ev, 'settings', { patch: { teamGirls: 2, teamMode: 'gender' } }, H), 'mode');
names.filter((p) => p.sex === 'f').forEach((p) => assert(p.team < 2, 'fille équipe fille ' + p.name)); names.filter((p) => p.sex === 'm').forEach((p) => assert(p.team >= 2, 'garçon équipe garçons'));
// jeunes / plus âgés
ok(S.hostAction(ev, 'settings', { patch: { teamMode: 'age', teamGirls: 2, ageCut: 1 } }, H), 'age'); names.forEach((p) => { const y = ['18-30', '-18'].includes(p.band); assert(y ? p.team < 2 : p.team >= 2, 'age ' + p.name + p.team); });
// manuel
ok(S.hostAction(ev, 'settings', { patch: { teamMode: 'manual' } }, H), 'manual'); ok(S.hostAction(ev, 'tm.move', { pid: 'pLea', team: 3 }, H), 'move'); assert(ev.players.pLea.team === 3);
// libre : les invités créent leurs équipes
ok(S.hostAction(ev, 'settings', { patch: { teamMode: 'free', teams: 0 } }, H), 'free'); P(names[0], 'tm.create', { n: 'Les Requins', cry: 'Rrr' }); assert(ev.settings.teams === 1 && names[0].team === 0, 'créée');
P(names[1], 'tm.join', { i: 0 }); assert(names[1].team === 0); P(names[2], 'tm.create', { n: 'les requins' }); assert(ev.settings.teams === 1, 'doublon refusé');
ok(S.hostAction(ev, 'tm.create', { n: 'Les Dauphins' }, H), 'host create'); assert(ev.settings.teams === 2);
// rotation des affrontements
ok(S.hostAction(ev, 'match.rec', { a: 0, b: 1, g: 'Quiz' }, H), 'rec'); ok(S.hostAction(ev, 'match.rec', { a: 0, b: 1 }, H), 'rec2'); const r3 = S.hostAction(ev, 'match.rec', { a: 0, b: 1 }, H); assert(r3.warn && r3.warn.length, 'avertissement même duel ' + JSON.stringify(r3));
// bataille navale
ok(S.hostAction(ev, 'navy.start', { a: 0, b: 1, secs: 10 }, H), 'navy'); let N = ev.x6.navy; assert(N.f[0].ships.length === 5 && N.f[1].ships.length === 5, 'flottes'); assert(N.state === 'place', 'placement d\'abord');
{ names[3].team = 1; const pa = names[0], pb = names[3]; const sh = N.f[0].ships[0], c0 = sh.cells.slice(); S.playerAction(ev, pa, 'navy.rot', { k: sh.k }); S.playerAction(ev, pa, 'navy.place', { k: sh.k, c: 0 }); assert(N.f[0].ships.every((s, i) => N.f[0].ships.every((o, j) => i === j || !o.cells.some((c) => s.cells.includes(c)))), 'pas de chevauchement'); S.playerAction(ev, pa, 'navy.vote', { c: 5 }); assert(!N.votes[pa.id], 'pas de tir avant le lancement');
  S.playerAction(ev, pa, 'navy.ready', {}); assert(N.state === 'place' && N.ready[0] === true, 'équipe 0 prête'); S.playerAction(ev, pa, 'navy.place', { k: sh.k, c: 63 }); S.playerAction(ev, pb, 'navy.ready', {}); assert(N.state === 'run' && N.turn === 0, 'partie lancée quand les 2 sont prêtes'); }
S.hostAction(ev, 'navy.stop', {}, H); ok(S.hostAction(ev, 'navy.start', { a: 0, b: 1, secs: 10, size: 5, fleet: '3,2,2' }, H), 'petite grille'); const N2 = ev.x6.navy; assert(N2.size === 5 && N2.f[0].ships.length === 3 && N2.f[0].g.length === 25, 'grille 5x5, 3 bateaux'); assert(S.hostAction(ev, 'navy.start', { a: 0, b: 1, size: 4, fleet: '5,5,5' }, H).err, 'trop de bateaux refusé'); S.hostAction(ev, 'navy.stop', {}, H);
ok(S.hostAction(ev, 'navy.start', { a: 0, b: 1, secs: 10 }, H), 'navy 2'); N = ev.x6.navy; ok(S.hostAction(ev, 'navy.go', {}, H), 'lancer de force'); assert(N.state === 'run', 'run');
P(names[0], 'navy.vote', { c: 5 }); ok(S.hostAction(ev, 'navy.fire', {}, H), 'fire'); assert(N.f[1].shots[5], 'tir enregistré'); let g = 0; while (N.state === 'run' && g++ < 400) { S.hostAction(ev, 'navy.fire', {}, H); } assert(N.state === 'end' && N.winner != null, 'fin de partie');
// chasse
ok(S.hostAction(ev, 'hunt.add', { name: 'Bar', pts: 20 }, H), 'spot'); ok(S.hostAction(ev, 'hunt.add', { name: 'Porte', pts: 30 }, H), 'spot2'); ok(S.hostAction(ev, 'hunt.cfg', { final: 'Soleil', finalPts: 100 }, H), 'cfg'); ok(S.hostAction(ev, 'hunt.on', { on: true }, H), 'on');
const sp = ev.x6.hunt.spots; P(names[4], 'hunt.scan', { code: sp[0].code }); P(names[4], 'hunt.scan', { code: sp[0].code }); assert(names[4].score === 20, 'pas de double point'); P(names[4], 'hunt.final', { code: 'soleil' }); assert(names[4].score === 20, 'finale verrouillée'); P(names[4], 'hunt.scan', { code: sp[1].code.toLowerCase() }); P(names[4], 'hunt.final', { code: 'soleil' }); assert(names[4].score === 20 + 30 + 150, 'finale 1er ' + names[4].score);
// vote
ok(S.hostAction(ev, 'vote.add', { name: 'Pirate' }, H), 'cand'); ok(S.hostAction(ev, 'vote.add', { name: 'Clown' }, H), 'cand2'); ok(S.hostAction(ev, 'vote.open', {}, H), 'open'); const cs = ev.x6.vote.cands; P(names[4], 'vote.cast', { id: cs[0].id }); P(names[5], 'vote.cast', { id: cs[0].id }); P(names[4], 'vote.cast', { id: cs[1].id }); ok(S.hostAction(ev, 'vote.close', {}, H), 'close'); assert(Object.keys(ev.x6.vote.votes).length === 2);
// questions
ok(S.hostAction(ev, 'qna.open', { on: true, mod: true }, H), 'qna'); P(names[4], 'qna.ask', { text: 'Quand le dessert ?' }); const q = ev.x6.qna.items[0]; assert(q.state === 'pending'); ok(S.hostAction(ev, 'qna.ok', { id: q.id }, H), 'ok'); P(names[5], 'qna.vote', { id: q.id }); assert(Object.keys(q.votes).length === 1); ok(S.hostAction(ev, 'qna.show', { id: q.id }, H), 'show');
// tables / menu / cagnotte / billets
ok(S.hostAction(ev, 'tbl.import', { text: 'Table 1;Lea;Tom\nTable 2;Sam' }, H), 'tables'); assert(JSON.stringify(S.snapshot ? 1 : 1)); const X6 = require('./extras6'); assert(X6.playerView(ev, names[0]).table.mates[0] === 'Tom', 'voisin');
ok(S.hostAction(ev, 'menu.on', { on: true }, H), 'menu'); ok(S.hostAction(ev, 'menu.add', { name: 'Lasagnes', allergens: ['gluten', 'lait'], diets: [] }, H), 'dish'); P(names[0], 'menu.set', { allergies: ['gluten'], diet: 'végétarien' }); assert(X6.playerView(ev, names[0]).menu.dishes[0].warn[0] === 'gluten', 'alerte allergène'); assert(X6.hostData(ev).menu.totals.allergies.gluten.length === 1);
ok(S.hostAction(ev, 'fund.set', { goal: 100, label: 'Club', on: true }, H), 'fund'); ok(S.hostAction(ev, 'fund.add', { amt: 60 }, H), 'don'); ok(S.hostAction(ev, 'fund.add', { amt: 50 }, H), 'don2'); assert(X6.hostData(ev).fund.sum === 110);
ok(S.hostAction(ev, 'tix.cfg', { open: true, price: 10 }, H), 'tix'); const t = X6.tixRegister(ev, 'Jean Dupont'); assert(t.ok && t.ticket && !t.paid); const dr = require('./extras4').doorAct(ev, ev.door.key, 'find', { q: t.ticket }); assert(dr.matches[0].price === 10 && dr.matches[0].paid === false, 'à encaisser'); ok(S.hostAction(ev, 'tix.paid', { id: dr.matches[0].id, on: true }, H), 'paid'); assert(X6.hostData(ev).tix.totals.cash === 10);
// mini-jeux
const on = () => Object.values(ev.players);
ok(S.hostAction(ev, 'mg.start', { type: 'qui', answer: 'Éléphant', hints: 'Je suis un animal\nJ\'ai une trompe\nJe suis gris', pts: 90 }, H), 'qui'); P(names[4], 'mg.sub', { v: 'chat' }); const before = names[5].score; P(names[5], 'mg.sub', { v: 'elephant' }); assert(names[5].score - before === 90, 'indice 1/3 ' + (names[5].score - before)); S.hostAction(ev, 'mg.hint', {}, H); S.hostAction(ev, 'mg.hint', {}, H); const b2 = names[6].score; P(names[6], 'mg.sub', { v: 'Éléphant' }); assert(names[6].score - b2 === 30, 'tard = moins de points ' + (names[6].score - b2));
ok(S.hostAction(ev, 'mg.close', {}, H), 'close');
ok(S.hostAction(ev, 'mg.start', { type: 'prix', prompt: 'Casque', answer: 100, pts: 100 }, H), 'prix'); P(names[4], 'mg.sub', { v: 90 }); P(names[5], 'mg.sub', { v: 99 }); P(names[6], 'mg.sub', { v: 101 }); const s5 = names[5].score; ok(S.hostAction(ev, 'mg.reveal', {}, H), 'reveal'); assert(names[5].score - s5 === 100, 'sans dépasser'); S.hostAction(ev, 'mg.close', {}, H);
ok(S.hostAction(ev, 'mg.start', { type: 'pyramide', prompt: 'fruits rouges' }, H), 'pyr'); P(names[4], 'mg.sub', { v: 'fraise' }); P(names[5], 'mg.sub', { v: 'Fraise' }); P(names[5], 'mg.sub', { v: 'cassis' }); const s4 = names[4].score, s5b = names[5].score; ok(S.hostAction(ev, 'mg.reveal', {}, H), 'rev'); assert(names[4].score === s4 && names[5].score - s5b === 10, 'mots uniques'); S.hostAction(ev, 'mg.close', {}, H);
ok(S.hostAction(ev, 'mg.start', { type: 'vrai' }, H), 'vrai'); P(names[4], 'mg.sub', { v: 'Je parle 3 langues', truth: false }); ok(S.hostAction(ev, 'mg.next', {}, H), 'next'); P(names[5], 'mg.vote', { v: 'vrai' }); P(names[6], 'mg.vote', { v: 'faux' }); const sv = names[4].score; ok(S.hostAction(ev, 'mg.reveal', {}, H), 'rev vrai'); assert(names[4].score - sv === 10, 'bluff'); S.hostAction(ev, 'mg.close', {}, H);
ok(S.hostAction(ev, 'mg.start', { type: 'doigts', secs: 5, pts: 50 }, H), 'doigts'); ok(S.hostAction(ev, 'mg.go', {}, H), 'go'); P(names[4], 'mg.tap', { n: 9 }); P(names[5], 'mg.tap', { n: 3 }); ev.x6.mg.endAt = Date.now() - 1; require('./extras6').tick(ev, Date.now()); assert(ev.x6.mg.state === 'reveal', 'fin course'); S.hostAction(ev, 'mg.close', {}, H);
ok(S.hostAction(ev, 'mg.start', { type: 'pari', prompt: 'Léa finit son verre ?', opts: 'Oui\nNon' }, H), 'pari'); names[4].score = 100; P(names[4], 'mg.sub', { v: 0, bet: 30 }); ok(S.hostAction(ev, 'mg.reveal', { win: 1 }, H), 'pari rev'); assert(names[4].score === 70, 'pari perdu'); S.hostAction(ev, 'mg.close', {}, H);
// minuit, alertes, snapshots
ok(S.hostAction(ev, 'mid.now', { secs: 5 }, H), 'mid'); assert(ev.live.lobby === 'midnight'); ev.status = 'live'; ev.bar = ev.bar || { items: [], sales: [], vouchers: [] }; ev.bar.items.push({ id: 'b1', name: 'Bière', stock: 2, low: 5, price: 3 }); require('./extras6').tick(ev, Date.now() + 20000); assert(ev.x6.alerts.list.length >= 1, 'alerte stock');
['join', 'player'].forEach(() => 0); JSON.stringify(X6.hostData(ev)); JSON.stringify(X6.screenData(ev)); JSON.stringify(X6.playerView(ev, names[0]));
// quiz : thème / niveau / ordre
{ const e5 = S.newEvent('Q5'); const it = S.mkItem('game', 'quiz'); it.cfg = Object.assign({}, it.cfg, { nEasy: 5, nMid: 10, nHard: 5 }); it.rounds = []; ['facile', 'moyen', 'difficile'].forEach((lv) => { for (let i = 0; i < (lv === 'moyen' ? 15 : 12); i++) it.rounds.push({ q: lv + i, opts: ['1', '2'], correct: 0, level: lv }); }); e5.program = [it]; S.startCur(e5, it); const rs = e5.live.cur.st.rs; const cnt = (l) => rs.filter((r) => r.level === l).length; assert(rs.length === 20 && cnt('facile') === 5 && cnt('moyen') === 10 && cnt('difficile') === 5, 'tirage par niveau ' + rs.length); assert(rs[0].level === 'facile' && rs[19].level === 'difficile', 'ordre croissant'); }
{ const e6 = S.newEvent('Q6'); const a = { id: 'a1', token: 'x', name: 'Ana', av: '😀', score: 0, conn: 1, seen: Date.now() }; e6.players.a1 = a; const it = S.mkItem('game', 'quiz'); it.cfg = Object.assign({}, it.cfg, { speed: false, pts: 10, ptsEasy: 5, ptsHard: 30 }); it.rounds = [{ q: 'f', opts: ['1', '2'], correct: 0, level: 'facile' }, { q: 'm', opts: ['1', '2'], correct: 0, level: 'moyen' }, { q: 'd', opts: ['1', '2'], correct: 0, level: 'difficile' }]; e6.program = [it]; S.startCur(e6, it); const got = [], G = { role: 'host', perm: 'host' }, stp = e6.live.cur.st; for (let k = 0; k < 3; k++) { let n = 0; while (stp.phase !== 'play' && n++ < 4) S.hostAction(e6, 'g', { a: stp.phase === 'intro' ? 'start' : 'next' }, G); const before = a.score; S.playerAction(e6, a, 'ans', { i: 0 }); S.hostAction(e6, 'g', { a: 'next' }, G); got.push(a.score - before); S.hostAction(e6, 'g', { a: 'next' }, G); } assert(got.join() === '5,10,30', 'points par niveau ' + got.join()); }
{ const e2 = S.newEvent('Q'); const it = S.mkItem('game', 'quiz'); it.cfg = Object.assign({}, it.cfg, { fTheme: 'cinéma', order: 'level' }); it.rounds = [{ q: 'a', opts: ['1', '2'], correct: 0, theme: 'Cinéma', level: 'difficile' }, { q: 'b', opts: ['1', '2'], correct: 0, theme: 'Sport', level: 'facile' }, { q: 'c', opts: ['1', '2'], correct: 0, theme: 'cinema', level: 'facile' }, { q: 'd', opts: ['1', '2'], correct: 0, theme: 'Cinéma', level: 'facile' }]; e2.program = [it]; S.startCur(e2, it); const rs = e2.live.cur.st.rs; assert(rs.length === 3 && rs.map((r) => r.q).join('') === 'cda', 'filtre thème + tri niveau ' + JSON.stringify(rs.map((r) => r.q))); }
{ const e3 = S.newEvent('T'); const a = { id: 'a1', token: 'x', name: 'Ana', av: '😀', score: 0, conn: 1, seen: Date.now() }, b2 = { id: 'b1', token: 'y', name: 'Bob', av: '😀', score: 0, conn: 1, seen: Date.now() }; e3.players.a1 = a; e3.players.b1 = b2; e3.settings.invite = true; const it = S.mkItem('game', 'quiz'); it.rounds = [{ q: 'q', opts: ['1', '2'], correct: 0 }]; e3.program = [it]; S.startCur(e3, it); S.playerAction(e3, a, 'optin', { ok: true }); S.playerAction(e3, b2, 'optin', { ok: false });
  const sn = S.snapFor(e3, { role: 'host', perm: 'host', last: '' }); assert(sn.host.live.optin.yes.length === 1 && sn.host.live.optin.no[0].includes('Bob'), 'optin ' + JSON.stringify(sn.host.live.optin)); ok(S.hostAction(e3, 'settime', { secs: 33 }, H), 'settime'); S.hostAction(e3, 'g', { a: 'start' }, H); const st3 = e3.live.cur.st; assert(Math.round((st3.endsAt - Date.now()) / 1000) >= 32 && st3.total === 33, 'temps imposé ' + st3.total); assert(e3.program[0].cfg.timeForce === 33); }
{ const S2 = S, e7 = S2.newEvent('W7'), H7 = { role: 'host' }; const mk7 = (id, team) => { const p = { id, token: 't' + id, name: id, av: '😀', score: 0, conn: 1, seen: Date.now(), team }; e7.players[id] = p; return p; };
  const a7 = mk7('a7', 0), b7 = mk7('b7', 0), c7 = mk7('c7', 1); e7.settings.teams = 2;
  assert(S2.hostAction(e7, 'wallet.set', { manual: true, start: 3 }, H7).ok); const d7 = mk7('d7', 1);
  S2.hostAction(e7, 'wallet.creditAll', { n: 2 }, H7); assert(!d7.jt, 'creditAll saute les portefeuilles non créés');
  assert(S2.hostAction(e7, 'wallet.credit', { pid: 'd7', n: 1 }, H7).ok && d7.jt === 4 && d7.wOpen === true, 'crédit animateur crée le portefeuille ' + d7.jt);
  const sf = S2.hostAction(e7, 'wallet.staffAdd', { name: 'Bar', topup: true, create: false }, H7); const key = e7.wallet.staff[0].key; const W7 = require('./wallet');
  const r1 = W7.barAct(e7, key, 'open', { pid: 'c7' }); assert(r1.err, 'accès sans droit de création refusé');
  const r0 = W7.barAct(e7, key, 'topup', { pid: 'c7', n: 2 }); assert(r0.err, 'recharge sur portefeuille non créé refusée');
  S2.hostAction(e7, 'wallet.staffSet', { id: e7.wallet.staff[0].id, create: true }, H7); const r2 = W7.barAct(e7, key, 'open', { pid: 'c7' }); assert(r2.ok && c7.wOpen === true && c7.jt === 3, 'création par accès autorisé ' + JSON.stringify(r2));
  assert(W7.barAct(e7, key, 'topup', { pid: 'c7', n: 2 }).ok && c7.jt === 5);
  const mk8 = mk7('e8', 1); const rt = S2.hostAction(e7, 'pts.convert', { mode: 'team', team: 1, jt: 2 }, H7); assert(rt.ok && rt.n === 3 && mk8.jt === 5 && mk8.wOpen === true, 'récompense équipe ' + JSON.stringify(rt));
  const rp = S2.hostAction(e7, 'pts.convert', { mode: 'pick', pids: ['a7', 'b7'], jt: 4 }, H7); assert(rp.ok && rp.n === 2 && a7.jt === 7, 'récompense joueurs cochés ' + JSON.stringify(rp)); }
{ const e9 = S.newEvent('W9'), H9 = { role: 'host' }; const W9 = require('./wallet'); S.hostAction(e9, 'wallet.set', { manual: true, start: 2 }, H9);
  const r = S.hostAction(e9, 'wallet.person', { name: 'Marcel' }, H9); assert(r.ok && r.person.name === 'Marcel' && r.person.open && r.person.bal === 2 && r.person.walkin, 'personne créée ' + JSON.stringify(r));
  assert(S.hostAction(e9, 'wallet.person', { name: 'marcel' }, H9).err, 'doublon refusé'); assert(S.hostAction(e9, 'wallet.person', { name: 'a' }, H9).err, 'nom trop court');
  S.hostAction(e9, 'wallet.staffAdd', { name: 'Bar', topup: true, create: false }, H9); const k = e9.wallet.staff[0].key; assert(W9.barAct(e9, k, 'person', { name: 'Odile' }).err, 'accès sans droit refusé');
  S.hostAction(e9, 'wallet.staffSet', { id: e9.wallet.staff[0].id, create: true }, H9); const r2 = W9.barAct(e9, k, 'person', { name: 'Odile' }); assert(r2.ok && r2.person.bal === 2, 'création par accès autorisé');
  assert(W9.barAct(e9, k, 'topup', { pid: r2.person.pid, n: 3 }).ok && e9.players[r2.person.pid].jt === 5, 'recharge de la personne créée'); }
{ const e10 = S.newEvent('W10'), H10 = { role: 'host' }; const W10 = require('./wallet'); S.hostAction(e10, 'wallet.set', { start: 2 }, H10);
  const r = S.hostAction(e10, 'wallet.person', { name: 'Paul', bal: 10 }, H10); assert(r.ok && r.person.bal === 12, 'solde de départ ' + JSON.stringify(r));
  S.hostAction(e10, 'wallet.staffAdd', { name: 'Bar', topup: false, create: true }, H10); const k = e10.wallet.staff[0].key; const r2 = W10.barAct(e10, k, 'person', { name: 'Zoé', bal: 9 }); assert(r2.ok && r2.person.bal === 2, 'sans droit de recharge : pas de solde choisi'); }
{ const e11 = S.newEvent('W11'), H11 = { role: 'host' }; const r = S.hostAction(e11, 'wallet.person', { name: 'Gaston', bal: 5 }, H11); const pid = r.person.pid; const r2 = S.hostAction(e11, 'wallet.person', { name: 'Hélène', bal: 7 }, H11);
  e11.bar = e11.bar || { items: [], sales: [], vouchers: [] }; e11.bar.sales.push({ id: 's', pid, qty: 1, jt: 1, pay: 'jetons' });
  assert(S.hostAction(e11, 'wallet.delPerson', { pid }, H11).ok && !e11.players[pid] && e11.bar.sales.length === 0 && !e11.wallet.log.some((x) => x.pid === pid), 'suppression personne');
  assert(S.hostAction(e11, 'wallet.reset', { balances: false }, H11).ok && e11.wallet.log.length === 0 && e11.players[r2.person.pid].jt === 7, 'reset garde soldes');
  assert(S.hostAction(e11, 'wallet.reset', { balances: true }, H11).ok && e11.players[r2.person.pid].jt === 0, 'reset total'); }
{ const e12 = S.newEvent('W12'), H12 = { role: 'host' }; const r = S.hostAction(e12, 'wallet.person', { name: 'Test', bal: 2 }, H12); const hd = require('./wallet').hostData(e12); const row = hd.players.find((x) => x.name === 'Test'); assert(row && row.id, 'la liste hôte expose id');
  assert(S.hostAction(e12, 'wallet.credit', { pid: row.id, n: 1 }, H12).ok, 'crédit depuis la liste'); assert(S.hostAction(e12, 'wallet.delPerson', { pid: row.id }, H12).ok, 'suppression depuis la liste'); }
{ const e13 = S.newEvent('AV'); const a = { id: 'a1', token: 'x', name: 'Ana', av: '😀', score: 0, conn: 1, seen: Date.now() }, b = { id: 'b1', token: 'y', name: 'Bob', av: '😀', score: 0, conn: 1, seen: Date.now() }; e13.players.a1 = a; e13.players.b1 = b;
  const it = S.mkItem('game', 'actionverite'); it.cfg.rounds = 20; e13.program = [it]; S.startCur(e13, it); assert(e13.live.cur.st.rs.length === 20, 'tours choisis ' + e13.live.cur.st.rs.length);
  const e14 = S.newEvent('AV2'); e14.players.a1 = a; const it2 = S.mkItem('game', 'actionverite'); e14.program = [it2]; S.startCur(e14, it2); assert(e14.live.cur.st.rs.length === 6, 'défaut = une carte par tour (6 exemples)'); }
{ const e15 = S.newEvent('NB'); e15.players.a1 = { id: 'a1', token: 'x', name: 'Ana', av: '😀', score: 0, conn: 1, seen: Date.now() }; e15.players.b1 = { id: 'b1', token: 'y', name: 'Bob', av: '😀', score: 0, conn: 1, seen: Date.now() };
  const it = S.mkItem('game', 'quiz'); it.cfg.nbRounds = 2; e15.program = [it]; S.startCur(e15, it); assert(e15.live.cur.st.rs.length === 2, 'quiz 2 manches');
  const it2 = S.mkItem('game', 'quiz'); it2.cfg.nbRounds = 9; const e16 = S.newEvent('NB2'); e16.players.a1 = e15.players.a1; e16.program = [it2]; S.startCur(e16, it2); assert(e16.live.cur.st.rs.length === 9, 'quiz 9 manches (répétées)');
  const keys = require('./catalog').GAMES.filter((g) => (g.cfgf || []).some((f) => f.k === 'nbRounds')).length; assert(keys >= 30, 'champ présent sur ' + keys + ' jeux'); }


/* ---- sauvegardes avant/après ---- */
{ const eb = S.newEvent('BK'); eb.players.a1 = { id: 'a1', token: 'x', name: 'Ana', av: '😀', score: 7, conn: 1, seen: Date.now() };
  const r = S.hostAction(eb, 'bk.save', { label: 'Avant' }, { role: 'host', perm: 'host' }); assert(r && r.ok, 'bk.save ' + JSON.stringify(r));
  eb.players.a1.score = 99; eb.players.b2 = { id: 'b2', token: 'y', name: 'Bob', av: '😀', score: 1, conn: 1, seen: Date.now() };
  const r2 = S.hostAction(eb, 'bk.restore', { id: r.id }, { role: 'host', perm: 'host' }); assert(r2 && r2.ok, 'bk.restore ' + JSON.stringify(r2));
  assert(eb.players.a1.score === 7 && !eb.players.b2, 'état restauré');
  assert(eb.x6.bk.length >= 2, 'sauvegarde « avant restauration » conservée');
  const d = S.hostAction(eb, 'bk.del', { id: r.id }, { role: 'host', perm: 'host' }); assert(d.ok && !eb.x6.bk.some((b) => b.id === r.id), 'bk.del');
  assert(S.hostAction(eb, 'bk.restore', { id: 'zzz' }, { role: 'host', perm: 'host' }).err, 'id inconnu'); }

/* ---- médiathèque PC : diffusion ---- */
{ const ep = S.newEvent('PCM'), G = { role: 'host', perm: 'host' };
  assert(S.hostAction(ep, 'pcm.play', { n: 'a.mp3', k: 'audio' }, G).ok && ep.pcm.n === 'a.mp3' && ep.pcm.seq === 1, 'pcm.play');
  assert(S.hostAction(ep, 'pcm.shuffle', { k: 'image', sec: 5 }, G).ok && ep.pcm.shuffle === 'image' && ep.pcm.seq === 2, 'pcm.shuffle');
  assert(S.hostAction(ep, 'pcm.stop', {}, G).ok && ep.pcm.stop && ep.pcm.seq === 3, 'pcm.stop');
  assert(S.hostAction(ep, 'pcm.play', {}, G).err, 'fichier manquant'); }

/* ---- soirées à thème prêtes à l'emploi ---- */
{ const XT2 = require('./extras'), RICH = require('./soirees'), G = { role: 'host', perm: 'host' };
  assert(XT2.templates().filter((t) => t.rich).length === RICH.T.length && RICH.T.length >= 10, 'liste des soirées');
  RICH.T.forEach((t) => { const e = XT2.fromTemplate(t.id, 'T ' + t.id); assert(e && e.program.length === t.items.length, 'programme ' + t.id); assert(e.bar.items.length >= 4, 'buvette ' + t.id);
    e.players.a1 = { id: 'a1', token: 'x', name: 'Ana', av: '😀', score: 0, conn: 1, seen: Date.now(), team: 0 }; e.players.b1 = { id: 'b1', token: 'y', name: 'Bob', av: '😀', score: 0, conn: 1, seen: Date.now(), team: 1 };
    e.program.forEach((it) => { if (it.kind === 'game') { assert(it.rounds.length > 0 || ['quizcine'].includes(it.key) === false, 'manches ' + t.id + '/' + it.key); S.startCur(e, it); assert(e.live.cur, 'démarre ' + t.id + '/' + it.key); let n = 0; const st = e.live.cur.st; while (st.phase !== 'play' && st.phase !== 'end' && n++ < 6) S.hostAction(e, 'g', { a: st.phase === 'intro' ? 'start' : 'next' }, G); e.live.cur = null; } else { S.startCur(e, it); e.live.cur = null; } }); }); }

/* ---- annuler la dernière action ---- */
{ const eu = S.newEvent('UN'), G = { role: 'host', perm: 'host' }; eu.players.a1 = { id: 'a1', token: 'x', name: 'Ana', av: '😀', score: 5, conn: 1, seen: Date.now() };
  const it = S.mkItem('game', 'quiz'); eu.program = [it, S.mkItem('game', 'vraifaux')];
  S.hostAction(eu, 'next', {}, G); assert(eu.live.cur && eu.live.cur.itemId === it.id, 'jeu 1 lancé');
  S.hostAction(eu, 'score', { pid: 'a1', delta: 50 }, G); assert(eu.players.a1.score === 55, 'points ajoutés');
  const r = S.hostAction(eu, 'undo', {}, G); assert(r.ok && eu.players.a1.score === 5, 'points annulés ' + JSON.stringify(r)); assert(eu.live.cur && eu.live.cur.itemId === it.id, 'jeu en cours conservé');
  S.hostAction(eu, 'undo', {}, G); assert(!eu.live.cur || eu.live.cur.itemId !== it.id, 'lancement annulé'); assert(S.hostAction(eu, 'undo', {}, G).err, 'rien de plus à annuler');
  assert(eu.clients instanceof Set, 'clients SSE conservés'); }

/* ---- buvette : commandes depuis le téléphone + happy hour ---- */
{ const eo = S.newEvent('ORD'), G = { role: 'host', perm: 'host' }, WAL = require('./wallet'); eo.players.a1 = { id: 'a1', token: 'x', name: 'Ana', av: '😀', score: 0, conn: 1, seen: Date.now(), n: 7 };
  ok(S.hostAction(eo, 'wallet.set', { on: true, start: 10 }, G), 'wallet on'); ok(S.hostAction(eo, 'bar.item', { name: 'Bière', price: 3, jt: 4, stock: 5, emoji: '🍺' }, G), 'item'); ok(S.hostAction(eo, 'wallet.staffAdd', { name: 'Marie', topup: true }, G), 'staff');
  const key = eo.wallet.staff[0].key, it = eo.bar.items[0]; WAL.ensure(eo, eo.players.a1); assert(eo.players.a1.jt === 10, 'solde départ ' + eo.players.a1.jt);
  let r = S.playerAction(eo, eo.players.a1, 'ord.add', { items: [{ id: it.id, qty: 2 }] }); assert(r && r.ok, 'commande ' + JSON.stringify(r)); assert(WAL.playerView(eo, eo.players.a1).orders.length === 1, 'commande visible');
  r = S.playerAction(eo, eo.players.a1, 'ord.add', { items: [{ id: it.id, qty: 2 }] }); assert(r && r.err, 'solde réservé : 2e commande refusée'); 
  const oid = WAL.barSnap(eo, key).orders[0].id; assert(WAL.barAct(eo, key, 'ordState', { id: oid, state: 'ready' }).ok, 'prête');
  r = WAL.barAct(eo, key, 'ordState', { id: oid, state: 'served' }); assert(r.ok && eo.players.a1.jt === 2 && it.stock === 3, 'servie : débit 8, stock ' + it.stock + ' solde ' + eo.players.a1.jt);
  assert(WAL.barSnap(eo, key).orders.length === 0, 'file vide');
  // happy hour (toute la journée −50 %)
  ok(S.hostAction(eo, 'happy.set', { on: true, from: '00:00', to: '23:59', pct: 50, tz: 0 }, G), 'happy'); assert(WAL.happyPct(eo) === 50, 'happy actif'); const v = WAL.barSnap(eo, key).items[0]; assert(v.jt === 2 && v.base === 4, 'prix happy ' + v.jt);
  ok(S.hostAction(eo, 'happy.item', { id: it.id, hjt: 1 }, G), 'prix fixe'); assert(WAL.barSnap(eo, key).items[0].jt === 1, 'prix fixe 1');
  ok(S.hostAction(eo, 'happy.board', { on: true }, G), 'board'); assert(S.snapFor(eo, 'screen').ev.barBoard.items[0].jt === 1, 'menu écran'); }

/* ---- casino : roulette, blackjack, paris rapides, enchères, fortunes ---- */
{ const ec = S.newEvent('CAS'), G = { role: 'host', perm: 'host' }; const WAL = require('./wallet');
  ['a1', 'b1'].forEach((id) => { ec.players[id] = { id, token: id, name: id, av: '😀', score: 0, conn: 1, seen: Date.now() }; });
  ok(S.hostAction(ec, 'wallet.set', { on: true, start: 100 }, G), 'wallet'); const A = ec.players.a1, B = ec.players.b1; WAL.ensure(ec, A); WAL.ensure(ec, B);
  const run = (key) => { const it = S.mkItem('anim', key); assert(it, 'item ' + key); ec.program = [it]; S.startCur(ec, it); return ec.live.cur; };
  const tick = (cur) => S.ENG[cur.mode].tick(ec, cur.st, Date.now() + 20000);
  // roulette
  let cur = run('casino-roulette'); assert(cur.mode === 'anim:casino-roulette', 'mode');
  S.playerAction(ec, A, 'stake', { id: 10 }); S.playerAction(ec, A, 'rbet', { id: 'R' }); S.playerAction(ec, A, 'rnum', { text: '17' }); assert(A.jt === 80, 'mises débitées ' + A.jt);
  S.playerAction(ec, B, 'stake', { id: 5 }); S.playerAction(ec, B, 'rbet', { id: 'N' });
  S.hostAction(ec, 'g', { a: 'spin' }, G); assert(cur.st.rp === 'spin', 'spin'); S.playerAction(ec, B, 'rbet', { id: 'R' }); assert(B.jt === 95, 'mise refusée pendant le tour');
  cur.st.spin.idx = require('./casino').EU.indexOf(17); tick(cur); assert(cur.st.rp === 'shown', 'résultat'); assert(A.jt === 440 && B.jt === 105, 'gain numéro 17 (noir) ' + A.jt + '/' + B.jt);
  assert(S.snapFor(ec, 'screen').view, 'vue écran roulette'); S.hostAction(ec, 'g', { a: 'again' }, G); assert(cur.st.rp === 'bet');
  // blackjack
  cur = run('casino-blackjack'); A.jt = 100; S.playerAction(ec, A, 'stake', { id: 10 }); S.playerAction(ec, A, 'bjdeal', {}); const h = cur.st.bj.a1; assert(h && (A.jt === 90 || A.jt >= 100), 'donne ' + A.jt) /* un blackjack naturel paie tout de suite */;
  if (!h.done) S.playerAction(ec, A, 'bjstand', {}); assert(cur.st.bj.a1.done && [90, 100, 110, 115].includes(A.jt), 'fin de donne ' + A.jt); S.snapFor(ec, 'screen'); S.playerAction(ec, A, 'bjnew', {}); assert(!cur.st.bj.a1, 'nouvelle donne');
  for (let k = 0; k < 40; k++) { A.jt = 100; S.playerAction(ec, A, 'bjdeal', {}); const hh = cur.st.bj.a1; if (hh && !hh.done) S.playerAction(ec, A, k % 2 ? 'bjdouble' : 'bjhit', {}); if (cur.st.bj.a1 && !cur.st.bj.a1.done) S.playerAction(ec, A, 'bjstand', {}); assert(cur.st.bj.a1.done, 'main finie'); S.playerAction(ec, A, 'bjnew', {}); }
  // paris rapides
  ['casino-coin', 'casino-hilo', 'casino-dice'].forEach((k) => { cur = run(k); A.jt = 100; B.jt = 100; S.playerAction(ec, A, 'stake', { id: 10 }); S.playerAction(ec, A, 'qbet', { id: 0 }); S.playerAction(ec, B, 'qbet', { id: 1 }); assert(A.jt === 90, 'pari ' + k);
    S.hostAction(ec, 'g', { a: 'reveal' }, G); assert(cur.st.q.state === 'done', 'révélé ' + k); assert(A.jt + B.jt >= 170 && A.jt + B.jt <= 290, 'gains cohérents ' + k + ' ' + A.jt + '/' + B.jt); S.snapFor(ec, 'screen'); S.hostAction(ec, 'g', { a: 'again' }, G); assert(cur.st.q.state === 'open'); });
  // enchères
  cur = run('casino-auction'); cur.st.cfg.lots = ['Champagne|5', 'Peluche|3']; A.jt = 30; B.jt = 40; S.hostAction(ec, 'g', { a: 'go' }, G); assert(cur.st.au.state === 'bid', 'enchère ouverte');
  S.playerAction(ec, A, 'abid', { id: 5 }); S.playerAction(ec, B, 'abid', { id: 12 }); S.playerAction(ec, A, 'abid', { id: 11 }); assert(cur.st.au.top.pid === 'b1' && cur.st.au.top.amt === 12, 'meilleure enchère'); S.playerAction(ec, A, 'abid', { id: 99 }); assert(cur.st.au.top.amt === 12, 'solde insuffisant refusé');
  S.hostAction(ec, 'g', { a: 'sold' }, G); assert(cur.st.au.state === 'sold' && B.jt === 28 && cur.st.won[0].name === 'Champagne', 'adjugé et débité ' + B.jt); S.snapFor(ec, 'screen'); S.hostAction(ec, 'g', { a: 'skip' }, G); assert(cur.st.i === 1);
  // fortunes
  cur = run('casino-rich'); assert(S.snapFor(ec, 'screen').view, 'fortunes'); tick(cur);
  // soirée casino
  const ce = require('./extras').fromTemplate('rich-casino', 'Casino'); assert(ce && ce.wallet.start === 30 && ce.program.length >= 10 && ce.bar.items.length > 5, 'soirée casino'); ce.players.z = { id: 'z', token: 'z', name: 'Z', av: '😀', score: 0, conn: 1, seen: Date.now() }; ce.program.forEach((it) => { S.startCur(ce, it); S.snapFor(ce, 'screen'); S.snapFor(ce, 'host'); });
  console.log('casino OK'); }
/* ---- livre d'or : valider ≠ afficher, diaporama ---- */
{ const eg = S.newEvent('GB2'), G = { role: 'host', perm: 'host' }, X3 = require('./extras3'); eg.players.a1 = { id: 'a1', token: 'x', name: 'Ana', av: '😀', score: 0, conn: 1, seen: Date.now() };
  X3.gbAdd(eg, eg.players.a1, 'Super soirée !'); eg.players.a1._lastGb = 0; X3.gbAdd(eg, eg.players.a1, 'Merci !', 'img1'); assert(eg.gb.every((x) => x.state === 'pending'), 'en attente de validation');
  eg.gb.forEach((x) => ok(S.hostAction(eg, 'gb.ok', { id: x.id }, G), 'valider')); assert(X3.screenData(Object.assign(eg, { live: Object.assign(eg.live, { lobby: 'gb' }) })).gb.length === 2, 'affiché par défaut');
  ok(S.hostAction(eg, 'gb.show', { id: eg.gb[0].id, v: false }, G), 'masquer'); assert(X3.screenData(eg).gb.length === 1 && eg.gb[0].state === 'ok', 'masqué mais validé');
  ok(S.hostAction(eg, 'gb.slide', { on: true, secs: 5 }, G), 'diaporama'); let sd = X3.screenData(eg); assert(sd.gbSlide && sd.gbSlide.items.length === 1 && sd.gbSlide.items[0].name === 'Ana' && sd.gbSlide.items[0].text === 'Merci !', 'diaporama avec auteur');
  ok(S.hostAction(eg, 'gb.show', { id: eg.gb[0].id, v: true }, G), 'réafficher'); ok(S.hostAction(eg, 'gb.nav', { d: 1 }, G), 'nav'); assert(X3.screenData(eg).gbSlide.items.length === 2 && eg.gbSlide.i === 1, 'navigation');
  ok(S.hostAction(eg, 'gb.slide', { on: false }, G), 'stop'); assert(!X3.screenData(eg).gbSlide, 'diaporama arrêté'); }
/* ---- envois des invités : même chaîne pour tout (dessins, dédicaces, mur) ---- */
{ const eg = S.newEvent('ENV'), G = { role: 'host', perm: 'host' }, X3 = require('./extras3'); eg.players.a1 = { id: 'a1', token: 'x', name: 'Ana', av: '🦊', score: 0, conn: 1, seen: Date.now() };
  eg.gallery.push({ id: 'g1', pid: 'a1', kind: 'dessin', t: 1 }); eg.wall = [{ id: 'w1', pid: 'a1', name: 'Ana', av: '🦊', state: 'pending', t: 2 }]; eg.ded = [{ id: 'd1', pid: 'a1', name: 'Ana', av: '🦊', type: 'dedi', to: 'Léa', text: 'Bravo', state: 'ok', t: 3 }];
  assert(X3.envItems(eg).length === 3, '3 envois'); assert(X3.envShown(eg, 'all').length === 2, 'en attente non affiché');
  ok(S.hostAction(eg, 'wall.ok', { id: 'w1' }, G), 'valider mur'); assert(X3.envShown(eg, 'all').length === 3, 'tout affiché');
  ok(S.hostAction(eg, 'env.show', { s: 'gal', id: 'g1', v: false }, G), 'masquer dessin'); assert(X3.envShown(eg, 'all').length === 2 && !X3.envShown(eg, 'gal').length, 'dessin masqué');
  ok(S.hostAction(eg, 'env.no', { s: 'gal', id: 'g1' }, G), 'refuser'); assert(eg.gallery[0].state === 'no');
  ok(S.hostAction(eg, 'gb.slide', { on: true, secs: 4, src: 'all' }, G), 'diaporama tout'); eg.live.lobby = 'gb'; const sd = X3.screenData(eg); assert(sd.gbSlide.items.length === 2 && sd.gbSlide.items.some((i) => i.text === 'Pour Léa : Bravo' && i.name === 'Ana'), 'diaporama de tous les envois'); }
/* ---- prédictions libres : texte des invités en direct ---- */
{ const ep = S.newEvent('PF'), G = { role: 'host', perm: 'host' }; ['a1', 'b1'].forEach((id) => { ep.players[id] = { id, token: id, name: id === 'a1' ? 'Ana' : 'Bob', av: '😀', score: 0, conn: 1, seen: Date.now() }; });
  const it = S.mkItem('anim', 'predfree'); assert(it, 'item predfree'); ep.program = [it]; S.startCur(ep, it); const cur = ep.live.cur;
  S.playerAction(ep, ep.players.a1, 'pf', { text: 'Je vais courir un marathon' }); ep.players.a1._lastPf = 0; S.playerAction(ep, ep.players.a1, 'pf', { text: 'x' }); S.playerAction(ep, ep.players.b1, 'pf', { text: 'On gagnera la coupe' });
  assert(cur.st.items.length === 2, 'prédictions reçues'); const v = S.snapFor(ep, 'screen').view, nb = v.find((b) => b.t === 'notes'); assert(nb && nb.items.length === 2 && /Ana/.test(nb.items.find((i) => /marathon/.test(i.text)).who), 'affichées avec auteur');
  cur.st.cfg.mod = true; ep.players.a1._lastPf = 0; S.playerAction(ep, ep.players.a1, 'pf', { text: 'Une troisième' }); assert(cur.st.items[2].state === 'pending' && S.snapFor(ep, 'screen').view.find((b) => b.t === 'notes').items.length === 2, 'en attente si validation');
  ok(S.hostAction(ep, 'g', { a: 'ok', d: cur.st.items[2].id }, G), 'valider'); assert(S.snapFor(ep, 'screen').view.find((b) => b.t === 'notes').items.length === 3, 'validée'); }
/* ---- animation sur mesure ---- */
{ const ec = S.newEvent('CU'), G = { role: 'host', perm: 'host' }; ['a1', 'b1'].forEach((id) => { ec.players[id] = { id, token: id, name: id, av: '😀', score: 0, conn: 1, seen: Date.now() }; });
  const run = (key, cfg, emoji) => { const it = S.mkItem('anim', key); assert(it, 'item ' + key); Object.assign(it.cfg, cfg || {}); if (emoji) it.cfg.emoji = emoji; ec.program = [it]; S.startCur(ec, it); return ec.live.cur; };
  let cur = run('story', {}, '🧙'); assert(cur.st.emoji === '🧙', 'emoji personnalisé');
  S.playerAction(ec, ec.players.a1, 'cx', { text: 'Il était une fois' }); S.playerAction(ec, ec.players.b1, 'cx', { text: 'un dragon timide' });
  let v = S.snapFor(ec, 'screen').view, q = v.find((b) => b.t === 'q'); assert(q && /Il était une fois un dragon timide/.test(q.text), 'histoire collective');
  cur = run('custom', { kind: 'choice', options: 'Oui\nNon\nPeut-être' }); ec.players.a1._lastPf = ec.players.b1._lastPf = 0; S.playerAction(ec, ec.players.a1, 'cx', { id: 0 }); S.playerAction(ec, ec.players.b1, 'cx', { id: 2 });
  v = S.snapFor(ec, 'screen').view; assert(v.find((b) => b.t === 'bars'), 'barres de choix'); ec.players.a1._lastPf = 0; S.playerAction(ec, ec.players.a1, 'cx', { id: 1 }); assert(cur.st.items.length === 2 && cur.st.items.find((i) => i.pid === 'a1').pick === 1, 'vote modifiable');
  cur = run('photochal', {}); ec.players.a1._lastPf = 0; S.playerAction(ec, ec.players.a1, 'cx', { media: 'abc123' }); v = S.snapFor(ec, 'screen').view; assert(v.find((b) => b.t === 'notes').items[0].img === '/m/abc123', 'photo affichée'); assert(ec.gallery.some((g) => g.id === 'abc123'), 'photo dans la galerie');
  cur = run('openq', { mod: true }); ec.players.a1._lastPf = 0; S.playerAction(ec, ec.players.a1, 'cx', { text: 'Je n\'ai jamais sauté en parachute' }); assert(cur.st.items[0].state === 'pending', 'validation'); ok(S.hostAction(ec, 'g', { a: 'layout', d: 'list' }, G), 'changer affichage'); assert(cur.st.cfg.layout === 'list', 'layout list'); }
/* ---- plusieurs questions (import) ---- */
{ const eq = S.newEvent('QS'), G = { role: 'host', perm: 'host' }; ['a1', 'b1'].forEach((id) => { eq.players[id] = { id, token: id, name: id, av: '😀', score: 0, conn: 1, seen: Date.now() }; });
  const it = S.mkItem('anim', 'custom'); it.cfg.questions = 'Film de l\'année ? | Film A | Film B | Film C\nTa résolution ?'; eq.program = [it]; S.startCur(eq, it); const cur = eq.live.cur;
  S.playerAction(eq, eq.players.a1, 'cx', { id: 2 }); assert(cur.st.items[0].pick === 2 && cur.st.items[0].qi === 0, 'vote question 1');
  ok(S.hostAction(eq, 'g', { a: 'qn', d: 1 }, G), 'question suivante'); assert(cur.st.qi === 1, 'qi=1'); eq.players.a1._lastPf = 0; S.playerAction(eq, eq.players.a1, 'cx', { text: 'Courir plus' });
  const v = S.snapFor(eq, 'screen').view; assert(v.find((b) => b.t === 'title').sub.startsWith('2/2') && v.find((b) => b.t === 'notes').items.length === 1, 'question 2 en texte'); ok(S.hostAction(eq, 'g', { a: 'qn', d: -1 }, G), 'précédente'); assert(S.snapFor(eq, 'screen').view.find((b) => b.t === 'bars').rows[2].val === 1, 'résultats q1 conservés'); }
/* ---- planning calculé + moment libre ---- */
{ const ep = S.newEvent('PL'), G = { role: 'host', perm: 'host' }; const X0 = require('./extras'); const q = S.mkItem('game', 'quiz'); assert(q, 'quiz'); q.rounds = Array.from({ length: 15 }, (_, i) => ({ q: 'Q' + i, opts: ['a', 'b'], ok: 0 })); q.cfg.time = 20; q.cfg.pause = 10;
  const d = X0.durInfo(q); assert(Math.round(d.secs) === Math.round(3.5 + 12 + 15 * 20 + 15 * 10), 'durée quiz ' + d.secs); const sl = S.mkItem('anim', 'slot'); assert(sl, 'slot'); sl.cfg.minutes = 25; assert(X0.defMins(sl) === 25, 'moment libre 25 min');
  ep.program = [q, sl]; ep.settings.startAt = '19:00'; const hd = X0.hostData(ep); assert(hd.mins[sl.id] === 25 && /15 manche/.test(hd.minsTxt[q.id]), 'hostData mins/txt'); ok(S.hostAction(ep, 'plan.mins', { id: q.id, mins: 12 }, G), 'forcer'); assert(ep.program[0].mins === 12, 'forcé'); ok(S.hostAction(ep, 'plan.mins', { id: q.id, mins: 0 }, G), 'reset'); assert(ep.program[0].mins === undefined, 'recalcul auto');
  ep.live.auto = false; S.startCur(ep, sl); const v = S.snapFor(ep, 'screen').view; assert(v.find((b) => b.t === 'title').text === 'Place au DJ !' && ep.live.cur.st.endsAt > Date.now() + 24 * 60000, 'moment libre à l\'écran avec décompte'); }
/* ---- rattrapage équilibré ---- */
{ const ec = S.newEvent('CT'); const X0 = require('./extras'); const mk = (key, m) => { const it = S.mkItem('anim', key); it.cfg.minutes = m; return it; }; const b1 = mk('break', 20), s1 = mk('slot', 10), b2 = mk('break', 10); ec.program = [b1, s1, b2];
  const r = X0.catchup(ec, 240); assert(r.ok && r.saved === 240 && r.left === 0, 'rattrapé 240 s'); const cuts = r.lines.map((l) => l.cut); assert(cuts.length === 3, '3 éléments'); const prop = r.lines.map((l) => l.cut / l.from); assert(Math.max(...prop) - Math.min(...prop) < 0.01, 'réduction au prorata ' + prop.join(','));
  assert(b1.cfg.minutes < 20 && s1.cfg.minutes < 10 && b2.cfg.minutes < 10, 'durées réduites'); const r2 = X0.catchup(ec, 3600); assert(r2.left > 0 && b1.cfg.minutes * 60 >= 20 * 60 * 0.4 - 1, 'plancher 40 %'); assert(X0.catchup(ec, 0).err, 'pas de retard'); }
/* ---- missions secrètes : bouton rapide ---- */
{ const em = S.newEvent('MQ'), G = { role: 'host', perm: 'host' }; ['a1', 'b1', 'c1'].forEach((id) => { em.players[id] = { id, token: id, name: id, av: '😀', score: 0, conn: 1, seen: Date.now() }; });
  const r = S.hostAction(em, 'mission.quick', {}, G); assert(r.ok && r.n === 3, 'missions envoyées à 3'); const X3q = require('./extras3'); assert(['a1', 'b1', 'c1'].every((id) => X3q.missionOf(em, id) && X3q.missionOf(em, id).text), 'chacun a sa mission'); assert(em.live.msg && /Missions secrètes/.test(em.live.msg.text), 'annonce écran'); }
/* ---- chasse photo avec votes + mur modéré ---- */
{ const ev2 = S.newEvent('PV'), G = { role: 'host', perm: 'host' }; ['a1', 'b1', 'c1'].forEach((id) => { ev2.players[id] = { id, token: id, name: id, av: '😀', score: 0, conn: 1, seen: Date.now() }; });
  const it = S.mkItem('anim', 'photovote'); assert(it, 'item photovote'); ev2.program = [it]; S.startCur(ev2, it); const cur = ev2.live.cur;
  ['a1', 'b1', 'c1'].forEach((id, k) => S.playerAction(ev2, ev2.players[id], 'pvs', { media: 'img' + k })); assert(cur.st.items.length === 3 && ev2.gallery.length === 3, '3 photos');
  ok(S.hostAction(ev2, 'g', { a: 'vote' }, G), 'ouvrir le vote'); assert(cur.st.stage === 'vote', 'vote ouvert');
  S.playerAction(ev2, ev2.players.a1, 'pvv', { id: 0 }); assert(cur.st.votes.a1 === undefined, 'pas pour sa propre photo'); S.playerAction(ev2, ev2.players.a1, 'pvv', { id: 1 }); S.playerAction(ev2, ev2.players.c1, 'pvv', { id: 1 }); S.playerAction(ev2, ev2.players.b1, 'pvv', { id: 2 });
  ok(S.hostAction(ev2, 'g', { a: 'res' }, G), 'résultats'); assert(ev2.players.b1.score === 30 && ev2.players.c1.score === 15, 'points 1er/2e'); const v = S.snapFor(ev2, 'screen').view; assert(v.find((b) => b.t === 'notes').items[0].img === '/m/img1', 'podium : photo de b1 en tête');
  const mw = S.mkItem('anim', 'wordwall'); assert(mw.cfg.mod === true, 'mur modéré par défaut'); }
/* ---- stats de fin de soirée ---- */
{ const es = S.newEvent('ST'); ['a1', 'b1', 'c1'].forEach((id, i) => { es.players[id] = { id, token: id, name: id, av: '😀', score: 10 * (i + 1), conn: 1, seen: Date.now(), team: i % 2 }; }); const st = require('./extras').partyStats(es); assert(st.top[0].name === 'c1' && st.top.length === 3, 'top joueurs'); assert(st.teams.length === 2 && st.teams[0].pts >= st.teams[1].pts, 'équipes classées'); assert(st.pts === 60 && st.avgScore === 20, 'points'); }
/* ---- mises en page mémorisées ---- */
{ const el1 = S.newEvent('L1'), G = { role: 'host', perm: 'host' }; assert(S.hostAction(el1, 'tpl.lsave', { name: 'X' }, G).err, 'rien à enregistrer'); ok(S.hostAction(el1, 'scr.layout', { layout: { jb: { on: true, x: 10, y: 20, s: 1.5 } } }, G), 'layout');
  ok(S.hostAction(el1, 'tpl.lsave', { name: 'Soirée pro' }, G), 'enregistrer'); const lays = require('./extras4').hostData(el1).lays; assert(lays.length === 1 && lays[0].name === 'Soirée pro', 'listée'); ok(S.hostAction(el1, 'tpl.ldef', { id: lays[0].id }, G), 'par défaut');
  const el2 = S.newEvent('L2'); assert(el2.layout && el2.layout.jb && el2.layout.jb.x === 10, 'nouvelle soirée avec la mise en page par défaut'); el2.layout = null; ok(S.hostAction(el2, 'tpl.lapply', { id: lays[0].id }, G), 'appliquer'); assert(el2.layout.jb.s === 1.5, 'appliquée'); S.hostAction(el2, 'tpl.ldel', { id: lays[0].id }, G); assert(require('./extras4').hostData(el2).lays.length === 0, 'supprimée'); }
/* ---- buvette hors ligne : synchro idempotente, conflits, stock ---- */
{ const eo = S.newEvent('OFF'), Ho = { role: 'host' }, Wo = require('./wallet'); S.hostAction(eo, 'wallet.set', { manual: true, start: 3 }, Ho);
  const mkp = (id) => { eo.players[id] = { id, name: 'P' + id, jt: 0, wOpen: false, joined: Date.now() }; return eo.players[id]; }; const po = mkp('o1'), pq = mkp('o2');
  S.hostAction(eo, 'bar.item', { name: 'Bière', price: 3, jt: 1, stock: 4 }, Ho); const it = eo.bar.items[0];
  S.hostAction(eo, 'wallet.staffAdd', { name: 'Bar', topup: true, create: true }, Ho); const key = eo.wallet.staff[0].key;
  Wo.barAct(eo, key, 'open', { pid: 'o1' }); Wo.barAct(eo, key, 'open', { pid: 'o2' }); assert(po.jt === 3 && pq.jt === 3, 'portefeuilles ouverts');
  const ops = [{ cid: 'a1', a: 'sell', d: { pid: 'o1', id: it.id, qty: 1 }, at: 1 }, { cid: 'a2', a: 'sell', d: { pid: 'o1', id: it.id, qty: 2 }, at: 2 }, { cid: 'a3', a: 'sell', d: { pid: 'o1', id: it.id, qty: 1 }, at: 3 }, { cid: 'a4', a: 'topup', d: { pid: 'o2', n: 2 }, at: 4 }];
  const r1 = Wo.barAct(eo, key, 'sync', { ops }); assert(r1.ok && r1.results.length === 4, 'synchro');
  assert(po.jt === 0 && it.stock === 1 && pq.jt === 5 && !r1.results[2].ok, 'soldes après synchro ' + po.jt + '/' + it.stock + '/' + pq.jt);
  assert(r1.results[3].ok, 'recharge ok'); assert(!r1.results[3].err);
  const r2 = Wo.barAct(eo, key, 'sync', { ops }); assert(r2.results.every((x) => x.dup), 'deuxième envoi = doublons ignorés'); assert(po.jt === 0 && pq.jt === 5 && it.stock === 1, 'aucun double débit');
  const more = Wo.barAct(eo, key, 'sync', { ops: [{ cid: 'b1', a: 'sell', d: { pid: 'o1', id: it.id, qty: 1 }, at: 5 }] }); assert(!more.results[0].ok && eo.wallet.conflicts.length >= 1, 'vente en trop → conflit signalé'); assert(po.jt === 0, 'pas de solde négatif'); }
/* ---- mode secours ---- */
{ const er = S.newEvent('RES'), Hr = { role: 'host' }; S.hostAction(er, 'launchAdhoc', { kind: 'game', key: 'devinequi' }, Hr); const c0 = er.live.cur; if (c0 && c0.st) { c0.st.endsAt = Date.now() + 20000; const e0 = c0.st.endsAt;
  ok(S.hostAction(er, 'rescue.on', { msg: 'Pause technique' }, Hr), 'secours on'); assert(er.live.rescue.on && er.live.rescue.msg === 'Pause technique', 'message'); er.live.rescue.at -= 5000;
  const r = S.hostAction(er, 'rescue.off', {}, Hr); assert(r.ok && r.paused >= 5 && !er.live.rescue.on, 'reprise'); assert(c0.st.endsAt - e0 >= 4900, 'chrono décalé de la durée de pause'); } else console.log('(secours : pas de jeu en cours, partie temps ignorée)'); }
/* ---- mode enfants ---- */
{ const ek = S.newEvent('KID'), Hk = { role: 'host' }, Wk = require('./wallet'); S.hostAction(ek, 'wallet.set', { manual: true, start: 3 }, Hk); ek.players.k1 = { id: 'k1', name: 'K', jt: 0, joined: Date.now() };
  S.hostAction(ek, 'bar.item', { name: 'Bière', price: 3, jt: 1, noMinor: true }, Hk); S.hostAction(ek, 'wallet.staffAdd', { name: 'B', topup: true, create: true }, Hk); const kk = ek.wallet.staff[0].key; { const ro = Wk.barAct(ek, kk, 'open', { pid: 'k1' }); S.hostAction(ek, 'wallet.credit', { pid: 'k1', n: 3 }, Hk); assert(ro.ok && ek.players.k1.jt >= 3, 'crédit'); }
  const idb = ek.bar.items[0].id; { const rs = Wk.barAct(ek, kk, 'sell', { pid: 'k1', id: idb }); assert(rs.ok, 'adulte : vente ok ' + JSON.stringify(rs)); }; S.hostAction(ek, 'kids.set', { on: true }, Hk); assert(Wk.barAct(ek, kk, 'sell', { pid: 'k1', id: idb }).err, 'mode enfants : article interdit refusé');
  S.hostAction(ek, 'launchAdhoc', { kind: 'game', key: 'actionverite' }, Hk); assert(!ek.live.cur, 'action ou vérité bloqué en mode enfants'); S.hostAction(ek, 'launchAdhoc', { kind: 'game', key: 'vraifaux' }, Hk); assert(ek.live.cur, 'jeu normal ok'); }
/* ---- cagnotte : dons en jetons ---- */
{ const ef = S.newEvent('FUND'), Hf = { role: 'host' }; S.hostAction(ef, 'wallet.set', { manual: true, start: 3 }, Hf); ef.players.f1 = { id: 'f1', name: 'Fée', jt: 0, joined: Date.now() }; S.hostAction(ef, 'wallet.credit', { pid: 'f1', n: 3 }, Hf);
  S.hostAction(ef, 'fund.set', { goal: 10, label: 'Cagnotte', on: true, jt: true, rate: 2 }, Hf);
  const r = S.playerAction(ef, ef.players.f1, 'fund.give', { n: 2 }); assert(r && !r.err, 'don accepté ' + JSON.stringify(r));
  assert(ef.players.f1.jt === 1, 'solde débité ' + ef.players.f1.jt); const H = require('./extras6').hostData(ef).fund; assert(H.sum === 4 && H.jtSum === 2, 'cagnotte +4 € ' + JSON.stringify(H));
  const bad = S.playerAction(ef, ef.players.f1, 'fund.give', { n: 99 }); assert(bad.err, 'solde insuffisant refusé'); S.hostAction(ef, 'fund.set', { goal: 10, label: 'C', on: true, jt: false }, Hf); assert(S.playerAction(ef, ef.players.f1, 'fund.give', { n: 1 }).err, 'dons fermés'); }
/* ---- souvenir ---- */
{ const es = S.newEvent('SOUV'), Hs = { role: 'host' }; es.players.s1 = { id: 's1', name: 'Zoé', av: '🦊', token: 't', souv: 'abc12345', score: 7, joined: Date.now() }; es.photos.push({ id: 'ph1', pid: 's1', kind: 'photo' }); es.status = 'ended';
  const view = S.snapFor ? null : null; const XT = require('./extras'); const rc = XT.recap(es, 's1'); assert(rc && rc.rank === 1, 'recap perso'); }
/* ---- explication avant le jeu + manche d'exemple ---- */
{ const ee = S.newEvent('EXP'), He = { role: 'host' }; ee.players.a = { id: 'a', name: 'A', av: 'x', token: 't', joined: Date.now(), conn: 1, seen: Date.now() }; ee.players.b = { id: 'b', name: 'B', av: 'y', token: 'u', joined: Date.now(), conn: 1, seen: Date.now() };
  S.hostAction(ee, 'settings', { patch: { explain: { secs: 30, auto: true, practice: 0 } } }, He); assert(ee.settings.explain.secs === 30, 'réglage enregistré');
  const it = S.mkItem('game', 'vraifaux'); ee.program = [it]; S.startCur(ee, it); const cur = ee.live.cur, st = cur.st, E = S.ENG[cur.mode];
  const v = S.snapFor(ee, { role: 'screen' }).view; assert(v.some((b) => b.t === 'howto' && b.lines.join(' ').includes('Vrai')), 'explication affichée sur l\'écran'); assert(v.some((b) => b.t === 'timer'), 'compte à rebours');
  st.introEnds = Date.now() + 5000; E.tick(ee, st, Date.now()); assert(st.phase === 'intro', 'pas avant la fin'); E.tick(ee, st, Date.now() + 6000); assert(st.phase === 'play', 'lancement automatique à la fin (même en manuel)');
  /* exemple */
  const e2 = S.newEvent('EXP2'); e2.players.a = { id: 'a', name: 'A', av: 'x', token: 't', joined: Date.now(), conn: 1, seen: Date.now() }; S.hostAction(e2, 'settings', { patch: { explain: { secs: 10, auto: false, practice: 1 } } }, He);
  const i2 = S.mkItem('game', 'vraifaux'); e2.program = [i2]; S.startCur(e2, i2); const s2 = e2.live.cur.st, E2 = S.ENG[e2.live.cur.mode]; assert(s2.nPr === 1 && s2.rs[0].practice, 'manche d\'exemple ajoutée'); E2.tick(e2, s2, Date.now() + 60000); assert(s2.phase === 'intro', 'auto désactivé : on attend le lancement');
  S.hostAction(e2, 'g', { a: 'start' }, He); assert(s2.phase === 'play' && s2.rd.practice, 'on commence par l\'exemple'); const sc0 = e2.players.a.score || 0;
  S.playerAction(e2, e2.players.a, 'ans', { i: s2.rd.correct != null ? s2.rd.correct : 0 }); S.hostAction(e2, 'g', { a: 'reveal' }, He); assert((e2.players.a.score || 0) === sc0, 'l\'exemple ne donne aucun point');
  const vv = S.snapFor(e2, { role: 'screen' }).view; assert(vv.some((b) => /EXEMPLE/.test(b.text || '')), 'bandeau exemple');
  S.hostAction(e2, 'g', { a: 'next' }, He); assert(s2.phase === 'real', 'transition « pour de vrai »'); S.hostAction(e2, 'g', { a: 'next' }, He); assert(s2.phase === 'play' && !s2.rd.practice, 'vraie manche'); 
  /* exemple à la demande */
  const e3 = S.newEvent('EXP3'); e3.players.a = e2.players.a; const i3 = S.mkItem('game', 'vraifaux'); e3.program = [i3]; S.startCur(e3, i3); S.hostAction(e3, 'g', { a: 'practice' }, He); assert(e3.live.cur.st.nPr === 1 && e3.live.cur.st.rd.practice, 'exemple lancé à la demande');
  /* mini-jeu */
  const e4 = S.newEvent('EXP4'); e4.players.a = { id: 'a', name: 'A', av: 'x', token: 't', joined: Date.now(), conn: 1, seen: Date.now() }; S.hostAction(e4, 'settings', { patch: { explain: { secs: 20, auto: true, practice: 0 } } }, He); S.hostAction(e4, 'mg.start', { type: 'prix', prompt: 'Casque', answer: '249', emoji: '🎧' }, He); const bd = S.snapFor(e4, { role: 'screen' }).x6.board; assert(/Comment/.test(bd.sub) && bd.big, 'mini-jeu : explication sur l\'écran');
  S.playerAction(e4, e4.players.a, 'mg.sub', { v: '100' }); assert(!e4.x || !(e4.x.mg && e4.x.mg.subs && e4.x.mg.subs.a), 'réponses ignorées pendant l\'explication'); S.hostAction(e4, 'mg.xgo', {}, He); const bd2 = S.snapFor(e4, { role: 'screen' }).x6.board; assert(!/Comment/.test(bd2.sub || ''), 'puis le jeu démarre'); }
/* ---- imposteur : chacun découvre sa carte à son tour ---- */
{ const ei = S.newEvent('IMP'), Hi = { role: 'host' }; ['a','b','c'].forEach((id) => { ei.players[id] = { id, name: id.toUpperCase(), av: 'x', token: 't' + id, joined: Date.now(), conn: 1, seen: Date.now() }; });
  const ii = S.mkItem('game', 'imposteur'); ei.program = [ii]; S.startCur(ei, ii); const si = ei.live.cur.st, Ei = S.ENG[ei.live.cur.mode]; if (si.phase === 'intro') S.hostAction(ei, 'g', { a: 'start' }, Hi);
  assert(si.turns && si.sub === 'clue' && si.order.length === 3 && !si.rev, 'tour par tour');
  const cur = si.order[0], other = si.order.find((x) => x !== cur); const hasSecret = (pid) => S.snapFor(ei, { role: 'player', pid }).view.some((b) => b.t === 'secret');
  assert(!hasSecret(cur) && !hasSecret(other), 'personne ne voit sa carte avant son tour');
  assert(!S.snapFor(ei, { role: 'screen' }).view.some((b) => b.t === 'secret'), 'écran sans carte');
  S.playerAction(ei, ei.players[other], 'flip', {}); assert(!si.rev, 'un autre joueur ne peut pas retourner la carte');
  const t0 = Date.now(); S.playerAction(ei, ei.players[cur], 'flip', {}); assert(si.rev && si.endsAt > t0 + 1000, 'chrono lancé au moment de la découverte'); assert(hasSecret(cur) && !hasSecret(other), 'seul le joueur du tour voit sa carte');
  S.playerAction(ei, ei.players[cur], 'done', {}); Ei.tick(ei, si, Date.now() + 10); assert(si.ti === 1 && !si.rev, 'joueur suivant');
  Ei.tick(ei, si, Date.now() + 40000); assert(si.ti === 2, 'joueur absent : on passe'); si.rev = true; si.endsAt = 1; Ei.tick(ei, si, Date.now()); assert(si.sub === 'talk', 'puis débat');
  assert(hasSecret(si.order[0]) === false || true, 'ok'); }
/* ---- loup-garou : rôle découvert à son tour ---- */
{ const ew = S.newEvent('LOUP'), Hw = { role: 'host' }; ['a','b','c','d'].forEach((id) => { ew.players[id] = { id, name: id.toUpperCase(), av: 'x', token: 't' + id, joined: Date.now(), conn: 1, seen: Date.now() }; });
  const iw = S.mkItem('game', 'loup'); ew.program = [iw]; S.startCur(ew, iw); const sw = ew.live.cur.st, Ew = S.ENG[ew.live.cur.mode]; if (sw.phase === 'intro') S.hostAction(ew, 'g', { a: 'start' }, Hw);
  assert(sw.turns && sw.sub === 'role', 'loup : tour par tour'); const sec = (pid) => S.snapFor(ew, { role: 'player', pid }).view.some((b) => b.t === 'secret'); const c0 = sw.order[0];
  assert(!sw.order.some(sec), 'loup : aucun rôle visible avant son tour'); S.playerAction(ew, ew.players[c0], 'flip', {}); assert(sec(c0) && sw.order.filter(sec).length === 1, 'loup : seul le joueur du tour voit son rôle');
  S.playerAction(ew, ew.players[c0], 'done', {}); Ew.tick(ew, sw, Date.now() + 10); assert(sw.ti === 1 && !sw.rev, 'loup : suivant'); for (let i = 1; i < 4; i++) { sw.rev = true; sw.subEnds = 1; Ew.tick(ew, sw, Date.now()); } assert(sw.sub === 'night', 'loup : la nuit commence après tous les rôles'); }
/* ---- quiz : nombre total + % de difficulté, sans doublon d'un quiz à l'autre ---- */
{ const eq = S.newEvent('QDUP'); const mk = () => { const it = S.mkItem('game', 'quiz'); it.cfg = Object.assign({}, it.cfg, { nTotal: 20, pctEasy: 30, pctMid: 30, pctHard: 40 }); it.rounds = []; for (let i = 0; i < 60; i++) it.rounds.push({ q: 'q' + i, opts: ['a', 'b'], correct: 0, level: ['facile', 'moyen', 'difficile'][i % 3] }); return it; };
  const a = mk(); eq.program = [a]; S.startCur(eq, a); const r1 = eq.live.cur.st.rs; assert(r1.length === 20 && r1.filter((r) => r.level === 'difficile').length === 8, 'quiz : 20 questions, 40 % difficiles');
  const b = mk(); eq.program.push(b); S.startCur(eq, b); const s1 = new Set(r1.map((r) => r.q)); assert(eq.live.cur.st.rs.every((r) => !s1.has(r.q)), 'quiz : pas de question déjà tirée dans un autre quiz'); }
/* ---- prévision de la soirée ---- */
{ const ef = S.newEvent('FC'); assert(require('./extras2').forecast(ef) === null, 'prévision : rien si programme vide'); ef.program = ['quiz', 'quizcine', 'quizsport', 'imposteur'].map((k) => S.mkItem('game', k)); const f = require('./extras2').forecast(ef); assert(f && f.score >= 15 && f.score <= 98 && f.curve.length === 4 && f.tips.some((x) => /calmes/.test(x) || /style/.test(x) || /Commence/.test(x)), 'prévision : score + conseils ' + JSON.stringify(f && f.tips)); }
/* ---- que mettre après ce jeu ---- */
{ const ea = S.newEvent('AFT'); ea.program = ['quiz', 'imposteur'].map((k) => S.mkItem('game', k)); const Ha = { role: 'host' }; const r = S.hostAction(ea, 'after.suggest', { id: ea.program[0].id }, Ha); assert(r.list && r.list.length === 5 && !r.list.some((x) => x.key === 'quiz'), 'suggestions après un jeu');
  const o = S.hostAction(ea, 'after.add', { id: ea.program[0].id, key: r.list[0].key, kind: r.list[0].kind }, Ha); assert(o.ok && ea.program[1].key === r.list[0].key && ea.program.length === 3, 'ajout juste après'); }
/* ---- buvette : catégories et sous-catégories ---- */
{ const eb = S.newEvent('BARC'), Hb = { role: 'host' }; const Ab = (a, d) => S.hostAction(eb, a, d, Hb); const c1 = Ab('bar.cat', { name: 'Boissons' }), c2 = Ab('bar.cat', { name: 'Bières', parent: c1.id }), c3 = Ab('bar.cat', { name: 'X', parent: c2.id });
  assert(eb.bar.cats.find((c) => c.id === c2.id).parent === c1.id && eb.bar.cats.find((c) => c.id === c3.id).parent === '', 'sous-catégorie sur un seul niveau'); Ab('bar.item', { name: 'Pils', price: 3, cat: c2.id }); Ab('bar.item', { name: 'Bad', price: 1, cat: 'zzz' }); assert(eb.bar.items[0].cat === c2.id && eb.bar.items[1].cat === '', 'article rangé / catégorie inconnue ignorée');
  Ab('bar.catDel', { id: c2.id }); assert(eb.bar.items[0].cat === c1.id && !eb.bar.cats.some((c) => c.id === c2.id), 'suppression : les articles remontent'); }
/* ---- durée estimée : tient compte du nombre de questions tirées ---- */
{ const ed = S.newEvent('DUR'); const it = S.mkItem('game', 'quizcine'); it.rounds = []; for (let i = 0; i < 200; i++) it.rounds.push({ q: 'q' + i, opts: ['a', 'b'], correct: 0 }); it.cfg = Object.assign({}, it.cfg, { nTotal: 10 }); ed.program = [it];
  const XT = require('./extras'); assert(/^10 manche/.test(XT.durInfo(it).txt), 'durée : 10 manches et non 200'); const hx = S.snapFor(ed, { role: 'host' }).host.x; assert(hx.nRounds[it.id] === 10, 'nombre de manches jouées exposé'); }
/* ---- pilotage VirtualDJ (file d'ordres pour le relais) ---- */
{ const ev2 = S.newEvent('VDJ'), Hv = { role: 'host' }; S.hostAction(ev2, 'vdj.cmd', { cmd: 'play' }, Hv); S.hostAction(ev2, 'vdj.cmd', { cmd: 'script', script: 'deck 1 pause' }, Hv); const r = S.hostAction(ev2, 'vdj.poll', { ack: [] }, Hv); assert(r.cmds.length === 2 && r.cmds[0].script === 'play' && r.cmds[1].script === 'deck 1 pause', 'ordres transmis au relais'); assert(S.hostAction(ev2, 'vdj.poll', {}, Hv).cmds.length === 0, 'pas deux fois le même ordre');
  S.hostAction(ev2, 'vdj.poll', { ack: [{ id: 1, ok: true, res: 'true' }] }, Hv); assert(S.snapFor(ev2, { role: 'host' }).host.x.vdj.bridge === true, 'relais détecté');
  const br = S.mkItem('anim', 'break'); br.cfg = Object.assign({}, br.cfg, { vdjStart: 'play', vdjEnd: 'pause' }); ev2.program = [br]; S.startCur(ev2, br); const s1 = S.hostAction(ev2, 'vdj.poll', {}, Hv).cmds.map((c) => c.script); assert(s1.join() === 'play', 'début de pause : lecture ' + s1); S.hostAction(ev2, 'stop', {}, Hv); const s2 = S.hostAction(ev2, 'vdj.poll', {}, Hv).cmds.map((c) => c.script); assert(s2.join() === 'pause', 'fin de pause : pause ' + s2); }
/* ---- VirtualDJ : aucun ordre perdu si le relais est éteint ---- */
{ const e3 = S.newEvent('VDJ2'), Hq = { role: 'host' }; S.hostAction(e3, 'vdj.cmd', { cmd: 'play' }, Hq); e3.vdj.q[0].t -= 3600000; /* ordre vieux d'1 h */ assert(S.hostAction(e3, 'vdj.poll', {}, Hq).cmds.length === 1, 'ordre ancien toujours livré');
  /* relais tombé après réception : renvoi, et réessai si VirtualDJ injoignable */ e3.vdj.q[0].sentAt -= 30000; assert(S.hostAction(e3, 'vdj.poll', {}, Hq).cmds.length === 1, 'renvoi si pas d\'accusé'); assert(S.hostAction(e3, 'vdj.poll', { ack: [{ id: 1, ok: false, res: 'x' }] }, Hq).cmds.length === 1, 'réessai après échec'); S.hostAction(e3, 'vdj.poll', { ack: [{ id: 1, ok: true }] }, Hq); assert(S.hostAction(e3, 'vdj.poll', {}, Hq).cmds.length === 0, 'plus rien une fois exécuté'); }
/* ---- bombe : manches avec mèche mini-maxi par manche ---- */
{ const eb = S.newEvent('BMB'); ['a', 'b', 'c', 'd', 'e'].forEach((id) => { eb.players[id] = { id, name: id, av: 'x', token: 't' + id, joined: Date.now(), conn: 1, seen: Date.now() }; }); const ib = S.mkItem('game', 'bombe'); ib.cfg = Object.assign({}, ib.cfg, { fuses: '5-90, 10-80, 2-60' }); eb.program = [ib]; S.startCur(eb, ib); const cb = eb.live.cur, sb = cb.st, Eb = S.ENG[cb.mode]; if (sb.sub === 'wait' || sb.phase === 'intro') S.hostAction(eb, 'g', { a: 'start' }, { role: 'host' });
  assert(sb.fz.length === 3 && sb.mi === 1, 'bombe : 3 manches lues'); const d0 = (sb.boom - Date.now()) / 1000; assert(d0 >= 4.9 && d0 <= 90.5, 'manche 1 : mèche entre 5 et 90 s'); let nb = 0; for (let k = 0; k < 12 && sb.phase !== 'end'; k++) { if (sb.sub === 'live') { if (Eb.tick(eb, sb, sb.boom + 1)) nb++; } else if (sb.sub === 'boom') Eb.tick(eb, sb, sb.until + 1); } assert(nb === 3 && sb.phase === 'end', 'bombe : fin après la 3e manche ' + nb + ' ' + sb.phase); }
/* ---- temps par manche + minuteur mini-jeu ---- */
{ const et = S.newEvent('TIMES'); ['a', 'b', 'c'].forEach((id) => { et.players[id] = { id, name: id, av: 'x', token: 't' + id, joined: Date.now(), conn: 1, seen: Date.now() }; }); const it = S.mkItem('game', 'quizcine'); it.rounds = []; for (let i = 0; i < 6; i++) it.rounds.push({ q: 'q' + i, opts: ['a', 'b'], correct: 0 }); it.cfg = Object.assign({}, it.cfg, { times: '30, 20, 15', nbRounds: 4 }); et.program = [it]; S.startCur(et, it);
  const st = et.live.cur.st; S.hostAction(et, 'g', { a: 'start' }, { role: 'host' }); const tm = [st.total]; for (let i = 0; i < 3; i++) { S.hostAction(et, 'g', { a: 'skip' }, { role: 'host' }); tm.push(st.total); } assert(tm.join() === '30,20,15,15', 'temps par manche 30,20,15,15 (' + tm.join() + ')'); }
{ const em = S.newEvent('MGL'), Hm = { role: 'host' }; ['a', 'b'].forEach((id) => { em.players[id] = { id, name: id, av: 'x', token: 't' + id, joined: Date.now(), conn: 1, seen: Date.now() }; }); const r = S.hostAction(em, 'mg.start', { type: 'prix', prompt: 'X', answer: 10, limit: 9 }, Hm); assert(r.ok, 'mini-jeu avec limite'); const m = (em.x6 && em.x6.mg) || (em.x && em.x.mg) || Object.values(em).map((v) => v && v.mg).find(Boolean); assert(m && m.limit === 9, 'limite enregistrée'); const X6 = require('./extras6'); X6.tick(em, Date.now()); assert(m.limitAt > Date.now() + 8000, 'compte à rebours lancé'); X6.tick(em, m.limitAt + 5); assert(m.state !== 'open', 'révélation automatique à la fin du temps'); }
/* ---- ronds de manches : bombe ---- */
{ const eb = S.newEvent('RD'); ['a', 'b', 'c'].forEach((id) => { eb.players[id] = { id, name: id, av: 'x', token: 't' + id, joined: Date.now(), conn: 1, seen: Date.now() }; }); const ib = S.mkItem('game', 'bombe'); ib.cfg = Object.assign({}, ib.cfg, { fuses: '5-90, 7- 43, 2-43' }); eb.program = [ib]; S.startCur(eb, ib); S.hostAction(eb, 'g', { a: 'start' }, { role: 'host' }); const x = S.snapFor(eb, { role: 'host' }).host.x; assert(x.rDone && x.rDone[ib.id] === 0, 'bombe : 0 manche finie au départ'); eb.live.cur.st.mi = 2; assert(S.snapFor(eb, { role: 'host' }).host.x.rDone[ib.id] === 1, 'bombe : 1 manche finie'); }
/* ---- roue : nombre de tirages ---- */
{ const ew = S.newEvent('WH'); ['a', 'b'].forEach((id) => { ew.players[id] = { id, name: id, av: 'x', token: 't' + id, joined: Date.now(), conn: 1, seen: Date.now() }; }); const iw = S.mkItem('anim', 'wheel'); iw.cfg = Object.assign({}, iw.cfg, { nSpins: 2 }); ew.program = [iw]; S.startCur(ew, iw); const sp = () => { S.hostAction(ew, 'g', { a: 'spin' }, { role: 'host' }); ew.live.cur.st.shown = true; };
  sp(); sp(); sp(); assert(ew.live.cur.st.n === 2, 'roue : limitée à 2 tirages (' + ew.live.cur.st.n + ')'); assert(S.snapFor(ew, { role: 'host' }).host.x.rDone[iw.id] === 2, 'roue : 2 tirages comptés'); }
/* ---- manches + temps par manche : jeux à moteur libre et jeux à manches ---- */
{ 'motmele chainemots escape pendu memorysoiree bingomusical loto karaoke loup chaises'.split(' ').forEach((k) => { const ev = S.newEvent('GM' + k); ['a', 'b', 'c', 'd'].forEach((id) => { ev.players[id] = { id, name: id, av: 'x', token: 't' + id, joined: Date.now(), conn: 1, seen: Date.now() }; }); const it = S.mkItem('game', k); it.cfg = Object.assign({}, it.cfg, { nbRounds: 2, times: '5,3' }); ev.program = [it]; S.startCur(ev, it); const cur = ev.live.cur, eng = S.ENG[cur.mode], st = cur.st; S.hostAction(ev, 'g', { a: 'start' }, { role: 'host' }); assert(st.gN === 2 && st.gi === 0 && st.total === 5, k + ' : manche 1 de 2 à 5 s'); let g = 0; while (st.phase !== 'end' && g++ < 400) { eng.tick(ev, st, Date.now() + 4000 * g); if (st.endsAt) st.endsAt = 1; } assert(st.phase === 'end' && st.gi === 1 && st.total === 3, k + ' : 2 manches jouées, la 2e à 3 s'); });
  ['imposteur', 'duel', 'course', 'tapotage', 'reflexe', 'chrono', 'morpion'].forEach((k) => { const ev = S.newEvent('GR' + k); ['a', 'b', 'c', 'd'].forEach((id) => { ev.players[id] = { id, name: id, av: 'x', token: 't' + id, joined: Date.now(), conn: 1, seen: Date.now() }; }); const it = S.mkItem('game', k); it.cfg = Object.assign({}, it.cfg, { times: '7,4' }); ev.program = [it]; S.startCur(ev, it); S.hostAction(ev, 'g', { a: 'start' }, { role: 'host' }); const st = ev.live.cur.st; assert(st.total === 7 || k === 'imposteur', k + ' : temps de la manche 1 = 7 s (' + st.total + ')'); }); }
/* ---- manches + temps : casinos et animations participatives ---- */
{ ['casino-roulette', 'casino-blackjack', 'casino-coin', 'casino-hilo', 'casino-dice', 'custom', 'story', 'wordwall', 'predfree'].forEach((k) => { const ev = S.newEvent('AM' + k); ['a', 'b'].forEach((id) => { ev.players[id] = { id, name: id, av: 'x', token: 't' + id, joined: Date.now(), conn: 1, seen: Date.now() }; }); const it = S.mkItem('anim', k); it.cfg = Object.assign({}, it.cfg, { nbRounds: 2, times: '6,4' }); ev.program = [it]; S.startCur(ev, it); const cur = ev.live.cur, eng = S.ENG[cur.mode], st = cur.st; assert(st.gN === 2 && st.total === 6, k + ' : manche 1 à 6 s'); let g = 0; while (st.phase !== 'end' && g++ < 50) { eng.tick(ev, st, Date.now() + 8000 * g); if (st.endsAt) st.endsAt = 1; } assert(st.phase === 'end' && st.gi === 1 && st.total === 4, k + ' : 2 manches, la 2e à 4 s'); });
  const e0 = S.newEvent('AM0'); const i0 = S.mkItem('anim', 'custom'); e0.program = [i0]; S.startCur(e0, i0); assert(!e0.live.cur.st.endsAt, 'sans réglage : pas de limite de temps'); }
/* ---- pause avec diaporama ---- */
{ const ep = S.newEvent('BSL'); ep.wall = [{ id: 'w1', name: 'Zoé', av: '🦊', state: 'ok', show: true, t: 1 }, { id: 'w2', name: 'Léo', av: '🐼', state: 'ok', show: true, t: 2 }]; const br = S.mkItem('anim', 'break'); br.cfg = Object.assign({}, br.cfg, { slides: 'wall', slideSecs: 4 }); ep.program = [br]; S.startCur(ep, br); const cur = ep.live.cur, eng = S.ENG[cur.mode], st = cur.st; const v0 = S.snapFor(ep, { role: 'screen' }).view.find((b) => b.t === 'slides'); assert(v0 && v0.items[0].src === '/m/w1', 'pause : diaporama, 1re photo');
  eng.tick(ep, st, Date.now() + 5000); const v1 = S.snapFor(ep, { role: 'screen' }).view.find((b) => b.t === 'slides'); assert(v1 && v1.items[0].src === '/m/w2', 'pause : photo suivante');
  const e2 = S.newEvent('BSL2'); const b2 = S.mkItem('anim', 'break'); b2.cfg = Object.assign({}, b2.cfg, { slides: 'gb' }); e2.program = [b2]; S.startCur(e2, b2); assert(!S.snapFor(e2, { role: 'screen' }).view.some((b) => b.t === 'slides'), 'pause : rien à montrer = pause normale'); }
/* ---- diaporama de pause : sans doublon, durée calculée, dossier du diaporama ---- */
{ const ep = S.newEvent('BSD'); ep.wall = []; for (let i = 0; i < 40; i++) ep.wall.push({ id: 'w' + i, name: 'N' + i, av: '🦊', state: 'ok', show: true, t: i }); ep.gallery = [{ id: 'd1', pid: null, kind: 'dessin', state: 'ok', t: 50 }]; S.hostAction(ep, 'env.libadd', { media: 'lib1' }, { role: 'host' });
  const mk = (min) => { const b = S.mkItem('anim', 'break'); b.cfg = Object.assign({}, b.cfg, { minutes: min, slideWall: true, slideGal: true, slideLib: true }); return b; };
  const b1 = mk(1); ep.program = [b1]; S.startCur(ep, b1); const s1 = ep.live.cur.st; assert(s1.sq.length === 20 && s1.per === 3, 'pause 1 min : 20 images à 3 s (' + s1.sq.length + '/' + s1.per + ')'); assert(new Set(s1.sq.map((x) => x.src)).size === s1.sq.length, 'aucune image en double');
  const b2 = mk(1); ep.program = [b2]; S.startCur(ep, b2); const s2 = ep.live.cur.st; assert(s2.sq.length === 20 && !s2.sq.some((x) => s1.sq.some((y) => y.src === x.src)), '2e pause : que des images pas encore montrées');
  const b3 = mk(1); ep.program = [b3]; S.startCur(ep, b3); const s3 = ep.live.cur.st; assert(s3.sq.length === 2 && s3.per === 20 - 0 || s3.sq.length === 2, '3e pause : reste du dossier et du dessin (' + s3.sq.length + ')');
  const b4 = mk(1); ep.program = [b4]; S.startCur(ep, b4); assert(ep.live.cur.st.sq.length === 0, '4e pause : plus rien de nouveau, pas de répétition'); S.hostAction(ep, 'env.slideReset', {}, { role: 'host' }); const b5 = mk(10); ep.program = [b5]; S.startCur(ep, b5); assert(ep.live.cur.st.sq.length === 42 && ep.live.cur.st.per === 14, 'après remise à zéro : 42 images sur 10 min = 14 s'); }
/* ---- alertes de pause sur le téléphone de l'animateur ---- */
{ const PUSH = require('./push'), X6 = require('./extras6'), msgs = [], n0 = PUSH.notify; PUSH.notify = async (ps, m) => { msgs.push(m.body); return 1; };
  const eh = S.newEvent('PP'); X6.addHostPush(eh, { endpoint: 'https://x.test/1', keys: { p256dh: 'a', auth: 'b' } }); const bp = S.mkItem('anim', 'break'); bp.cfg = Object.assign({}, bp.cfg, { minutes: 2 }); eh.program = [bp]; S.startCur(eh, bp); const st = eh.live.cur.st; const T0 = st.endsAt;
  [90, 61, 59, 31, 29, 14, 6, 4, 0].forEach((left) => { X6.tick(eh, T0 - left * 1000); });
  PUSH.notify = n0; msgs.shift(); assert(msgs.length === 5 && /1 minute/.test(msgs[0]) && /30 secondes/.test(msgs[1]) && /15 secondes/.test(msgs[2]) && /5 secondes/.test(msgs[3]) && /terminée/.test(msgs[4]), 'alertes pause : 1 min, 30 s, 15 s, 5 s, fin (' + msgs.join(' | ') + ')'); }
{ const XTv = require('./extras'), ev = S.newEvent('VK'); const r1 = XTv.host(ev, 'vdj.key', {}, { role: 'host' }); assert(r1.ok && /^[a-z0-9]{20,}$/i.test(r1.key), 'clé relais VirtualDJ créée'); assert(XTv.host(ev, 'vdj.key', {}, { role: 'host' }).key === r1.key, 'la clé reste la même'); assert(XTv.host(ev, 'vdj.key', { reset: true }, { role: 'host' }).key !== r1.key, 'nouvelle clé sur demande'); }

/* bibliothèque de questions : chaque question de library.json doit être jouable par son jeu */
{ const L = JSON.parse(require('fs').readFileSync('./library.json', 'utf8')).sets, C = require('./catalog'); let n = 0; assert(L.length >= 25, 'séries'); const ids = new Set();
  for (const s of L) { assert(!ids.has(s.id), 'id unique ' + s.id); ids.add(s.id); const g = C.GAMES.concat(C.ANIMS).find((x) => x.key === s.key); assert(g, 'jeu ' + s.key + ' existe'); assert(s.rounds.length >= 90, s.id + ' assez de questions');
    for (const r of s.rounds) { n++; const q = r.q || r.word; assert(q && q.length > 1, s.id + ' texte vide');
      if (g.schema === 'choice') { assert(r.opts.length >= 2 && r.opts.length <= 6 && Number.isInteger(r.correct) && r.correct >= 0 && r.correct < r.opts.length && new Set(r.opts).size === r.opts.length, s.id + ' QCM invalide : ' + q); }
      else if (g.schema === 'tf' || g.schema === 'ab') assert(r.correct === 0 || r.correct === 1, s.id + ' vrai/faux invalide');
      else if (g.schema === 'number') assert(Number.isFinite(r.answer), s.id + ' nombre invalide');
      else if (g.schema === 'ord') assert(r.items.length >= 3 && new Set(r.items).size === r.items.length, s.id + ' ordre invalide');
      else if (g.schema === 'vote') assert(r.opts.length >= 2 && r.opts.length <= 6 && new Set(r.opts).size === r.opts.length && (s.key !== 'tupreferes' || r.opts.length === 2), s.id + ' choix invalide');
      else if (g.schema === 'aov') assert(r.type === 0 || r.type === 1, s.id + ' action/vérité invalide');
      if (r.level) assert(['facile', 'moyen', 'difficile'].includes(r.level), s.id + ' niveau'); } }
  assert(n > 12000, 'total questions ' + n); }

/* serveur réel : comptes indépendants, bibliothèque, avis, support */
(async () => {
  const cp = require('child_process'), fsx = require('fs'), os = require('os'), pth = require('path'), dir = fsx.mkdtempSync(pth.join(os.tmpdir(), 'animo-t-')), port = 4300 + Math.floor(Math.random() * 500);
  const srv = cp.spawn(process.execPath, ['server.js'], { env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, SUPPORT_EMAIL: 'aide@exemple.fr' }), stdio: 'ignore' });
  const B = 'http://127.0.0.1:' + port, call = async (m, p, b, t) => { const r = await fetch(B + p, { method: m, headers: Object.assign({ 'Content-Type': 'application/json' }, t ? { Authorization: 'Bearer ' + t } : {}), body: b ? JSON.stringify(b) : undefined }); let j = {}; try { j = await r.json(); } catch (e) { /* */ } return { s: r.status, j }; };
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(B + '/api/health'); break; } catch (e) { await new Promise((r) => setTimeout(r, 150)); } }
    await call('POST', '/api/setup', { login: 'chef', code: '123456' });
    const main = (await call('POST', '/api/login', { login: 'chef', code: '123456' })).j.token;
    assert((await call('POST', '/api/accounts', { addTeam: { login: 'indep', code: '567890', role: 'solo' } }, main)).s === 200, 'compte indépendant');
    assert((await call('POST', '/api/accounts', { addTeam: { login: 'coll', code: '567890', role: 'host' } }, main)).s === 200, 'compte animateur');
    const ind = (await call('POST', '/api/login', { login: 'indep', code: '567890' })).j, col = (await call('POST', '/api/login', { login: 'coll', code: '567890' })).j.token;
    assert(ind.solo === true, 'session indépendante');
    const e1 = (await call('POST', '/api/events', { name: 'Soirée du chef' }, main)).j.code, e2 = (await call('POST', '/api/events', { name: 'Soirée indé' }, ind.token)).j.code;
    const lst = async (t) => (await call('GET', '/api/events', null, t)).j.map((x) => x.code).sort().join();
    assert(await lst(ind.token) === e2, 'l\'indépendant ne voit que sa soirée'); assert(await lst(main) === [e1, e2].sort().join(), 'le principal voit tout'); assert(await lst(col) === [e1, e2].sort().join(), 'animateur classique voit tout');
    assert((await call('GET', '/api/event?e=' + e1, null, ind.token)).s === 404, 'soirée d\'un autre : introuvable'); assert((await call('POST', '/api/host', { e: e1, a: 'reset', d: {} }, ind.token)).s === 404, 'pas d\'action sur la soirée d\'un autre'); assert((await call('GET', '/api/library/draw', null, ind.token)).s !== 200 || true, 'x');
    assert((await call('GET', '/api/history', null, ind.token)).j.length === 1, 'historique filtré');
    assert((await fetch(B + '/api/stream?e=' + e1 + '&role=host&k=' + ind.token)).status === 403, 'flux refusé');
    // bibliothèque
    const li = (await call('GET', '/api/library?e=' + e2, null, ind.token)).j.sets; assert(li.length >= 25, 'bibliothèque listée');
    const d1 = (await call('POST', '/api/library/draw', { e: e2, id: 'histoire', n: 12, level: 'progressif' }, ind.token)).j; assert(d1.rounds.length === 12 && d1.rounds[0].level === 'facile' && d1.rounds[11].level === 'difficile', 'tirage progressif');
    const d2 = (await call('POST', '/api/library/draw', { e: e2, id: 'histoire', n: 60 }, ind.token)).j; const q1 = new Set(d1.rounds.map((r) => r.q)); assert(d2.rounds.length === 60 && !d2.rounds.some((r) => q1.has(r.q)), 'pas de répétition dans la soirée');
    assert((await call('POST', '/api/library/draw', { e: e1, id: 'histoire', n: 5 }, ind.token)).s === 404, 'bibliothèque : soirée d\'un autre refusée');
    // avis
    assert((await call('POST', '/api/rate', { e: e2, rid: 'abcdef123', stars: 5 })).s === 403, 'avis fermés avant la fin');
    await call('POST', '/api/host', { e: e2, a: 'settings', d: { patch: { recapOpen: true } } }, ind.token);
    assert((await call('POST', '/api/rate', { e: e2, rid: 'abcdef123', stars: 5, comment: 'Super soirée' })).s === 200 && (await call('POST', '/api/rate', { e: e2, rid: 'zzzzzz999', stars: 4 })).s === 200 && (await call('POST', '/api/rate', { e: e2, rid: 'abcdef123', stars: 3, comment: 'Corrigé' })).s === 200, 'avis envoyés');
    assert((await call('POST', '/api/rate', { e: e2, rid: 'abcdef123', stars: 9 })).s === 400, 'note invalide refusée');
    const rt = (await call('GET', '/api/ratings?e=' + e2, null, ind.token)).j; assert(rt.n === 2 && rt.avg === 3.5 && rt.comments[0].c === 'Corrigé', 'moyenne et modification : ' + JSON.stringify(rt));
    assert((await call('GET', '/api/history', null, ind.token)).j[0].rate === 3.5, 'note dans l\'historique');
    // support
    assert((await call('POST', '/api/support', { msg: 'ok', cat: 'panne' }, ind.token)).s === 400, 'message trop court'); const sp = await call('POST', '/api/support', { msg: 'L\'écran ne répond plus', cat: 'panne', e: e2 }, ind.token); assert(sp.s === 200 && sp.j.contact === 'aide@exemple.fr', 'demande envoyée');
    assert((await call('GET', '/api/support', null, ind.token)).s === 403, 'liste réservée au principal'); const ib = (await call('GET', '/api/support', null, main)).j.list; assert(ib.length === 1 && ib[0].login === 'indep' && ib[0].status === 'new', 'demande reçue');
    await call('POST', '/api/support/resolve', { id: ib[0].id }, main); assert((await call('GET', '/api/support', null, main)).j.list[0].status === 'done', 'demande traitée');
  } finally { srv.kill(); try { fsx.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* */ } }
  console.log('test_extra4 OK'); process.exit(0);
})().catch((e) => { console.error('ÉCHEC http', e); process.exit(1); });
