/* Tests : banque « je coche ce qui sera joué » (questions décochées ignorées, 400 questions, repli si tout décoché). */
const assert = require('assert'), L = require('./lib');
const os = require('os'), fs = require('fs'), pth = require('path');
process.env.DATA_DIR = fs.mkdtempSync(pth.join(os.tmpdir(), 'bank-'));
const S = require('./server');
const rs = Array.from({ length: 400 }, (_, i) => ({ q: 'Question ' + i, opts: ['a', 'b', 'c', 'd'], correct: 0 }));
assert(L.activeRounds(rs).length === 400, 'tout joué par défaut');
rs.forEach((r, i) => { if (i % 40 !== 0) r.off = true; });
assert(L.activeRounds(rs).length === 10, '10 cochées sur 400 → 10 jouées');
assert(L.activeRounds(rs).every((r) => !r.off), 'aucune décochée jouée');
const all = rs.map((r) => Object.assign({}, r, { off: true }));
assert(L.activeRounds(all).length === 400, 'tout décoché = repli sur tout (jamais de jeu vide)');
const ev = S.newEvent({ login: 't', role: 'host' }, {}); const it = S.mkItem('game', 'quiz'); it.rounds = rs; ev.program = [it];
S.startCur(ev, it);
const st = ev.live.cur.st; const n = (st.rounds || st.rs || st.qs || []).length;
assert(n === 10, 'le moteur reçoit seulement les 10 cochées (reçu ' + n + ')');
console.log('test_bank OK'); process.exit(0);
