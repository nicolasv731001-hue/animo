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
{
  const ev = S.newEvent({ login: 't2', role: 'host' }, {}); const r = S.hostAction(ev, 'prepSave', { kind: 'anim', key: 'mission', cfg: { list: ['a', 'b'], pts: 5, evil: 1 }, bank: { list: [{ t: 'a', on: true }, { t: 'b', on: false }], hack: [{ t: 'x', on: true }] } }, { role: 'host' });
  assert(r && r.ok && ev.prep.mission.cfg.list.length === 2 && !ev.prep.mission.cfg.evil, 'préparation enregistrée et nettoyée');
  assert(ev.prep.mission.bank.list.length === 2 && !ev.prep.mission.bank.hack, 'banque gardée (clés inconnues refusées)');
  assert(!ev.live.cur, 'enregistrer ne lance rien');
  S.hostAction(ev, 'prepClear', { key: 'mission' }, { role: 'host' }); assert(!ev.prep.mission, 'préparation effacée');
}
{
  const X2 = require('./extras2'), ev2 = S.newEvent({ login: 't3', role: 'host' }, {}); ev2.settings.duration = 120;
  const ks = ['quizsport', 'quiz', 'quizcine', 'quizgeo', 'bombe', 'tapotage', 'quizanimaux', 'quizhistoire', 'quizscience', 'quizgourmand'];
  ev2.program = ks.map((k) => { const i = S.mkItem('game', k); i.mins = 20; return i; });
  const adj = X2.adjustments(ev2, S.mkItem); assert(adj.length >= 2, 'des ajustements sont proposés (reçu ' + adj.length + ')');
  assert(adj.some((a) => a.key === 'pause') && adj.some((a) => a.key === 'long'), 'pauses + programme trop long');
  const n0 = ev2.program.length, r = S.hostAction(ev2, 'adjust', { key: 'pause' }, { role: 'host' }); assert(r.ok && ev2.program.length > n0 && ev2.program.some((x) => x.key === 'break'), 'pause insérée');
  const r2 = S.hostAction(ev2, 'adjust', { all: true }, { role: 'host' }); assert(r2.ok, 'tout appliquer');
  assert(!X2.adjustments(ev2, S.mkItem).some((a) => a.key === 'long'), 'plus trop long après ajustement');
}
console.log('test_bank OK'); process.exit(0);
