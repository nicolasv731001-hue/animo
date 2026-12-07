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
{ const e2 = S.newEvent('Q'); const it = S.mkItem('game', 'quiz'); it.cfg = Object.assign({}, it.cfg, { fTheme: 'cinéma', order: 'level' }); it.rounds = [{ q: 'a', opts: ['1', '2'], correct: 0, theme: 'Cinéma', level: 'difficile' }, { q: 'b', opts: ['1', '2'], correct: 0, theme: 'Sport', level: 'facile' }, { q: 'c', opts: ['1', '2'], correct: 0, theme: 'cinema', level: 'facile' }, { q: 'd', opts: ['1', '2'], correct: 0, theme: 'Cinéma', level: 'facile' }]; e2.program = [it]; S.startCur(e2, it); const rs = e2.live.cur.st.rs; assert(rs.length === 3 && rs.map((r) => r.q).join('') === 'cda', 'filtre thème + tri niveau ' + JSON.stringify(rs.map((r) => r.q))); }
console.log('test_extra4 OK'); process.exit(0);
