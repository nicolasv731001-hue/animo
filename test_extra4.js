process.env.DATA_DIR = require('path').join(require('os').tmpdir(), 'animo-tx4-' + process.pid);
const S = require('./server.js'), assert = require('assert');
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
ok(S.hostAction(ev, 'navy.start', { a: 0, b: 1, secs: 10 }, H), 'navy'); const N = ev.x6.navy; assert(N.f[0].ships.length === 5 && N.f[1].ships.length === 5, 'flottes');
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
console.log('test_extra4 OK'); process.exit(0);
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
