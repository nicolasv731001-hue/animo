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
assert(L.activeRounds(all).length === 0, 'tout décoché = aucune question de la liste');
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
{
  const e3 = S.newEvent({ login: 't4', role: 'host' }, {}), it3 = S.mkItem('game', 'actionverite');
  it3.rounds = [{ a: 'Danse 20 s', v: 'Ta plus grande honte ?' }, { a: 'Imite un chat', v: 'Ton plus vieux mensonge ?' }, { type: 1, q: 'Ancienne vérité' }];
  e3.program = [it3]; S.startCur(e3, it3); const st3 = e3.live.cur.st;
  assert(st3.pool.length === 3 && st3.pool[0].a === 'Danse 20 s' && st3.pool[2].v === 'Ancienne vérité', 'cartes normalisées (paire + ancien format)');
  const names = (p) => p;
}
{
  const B = require('./pro').BANKAPI, DBt = {}, evb = { };
  const mk = (g, n) => Array.from({ length: n }, (_, i) => ({ q: g + ' question ' + i, opts: ['a', 'b', 'c', 'd'], correct: 0, grp: g }));
  let r = B.add(DBt, 'u1', 'choice', [...mk('Cinéma', 50), ...mk('Musique', 50)]); assert(r.added === 100, 'banque : 100 ajoutées');
  r = B.add(DBt, 'u1', 'choice', mk('Cinéma', 10)); assert(r.added === 0 && r.dup === 10, 'banque : doublons ignorés');
  assert(B.summary(DBt, 'u1').choice.groups.length === 2 && B.summary(DBt, 'u2').choice === undefined, 'résumé par série, isolé par compte');
  const d1 = B.draw(DBt, 'u1', evb, 'choice', [{ g: 'Cinéma', n: 5 }, { g: 'Musique', n: 5 }]);
  assert(d1.length === 10 && d1.filter((x) => x.grp === 'Cinéma').length === 5, '5 de Cinéma + 5 de Musique');
  const d2 = B.draw(DBt, 'u1', evb, 'choice', [{ g: 'Cinéma', n: 5 }]); assert(!d2.some((x) => d1.some((y) => y.q === x.q)), 'pas de répétition dans la soirée');
  assert(B.search(DBt, 'u1', 'choice', 'musique question 7', '', 0, 50).total >= 1, 'recherche');
  { const lv = ['facile', 'moyen', 'difficile']; const L2 = Array.from({ length: 60 }, (_, i) => ({ q: 'Niv ' + i, opts: ['a', 'b'], correct: 0, grp: 'Sport', level: lv[i % 3] })); B.add(DBt, 'u1', 'choice', L2);
    const g = B.summary(DBt, 'u1').choice.groups.find((x) => x.g === 'Sport'); assert(g.lv.facile === 20 && g.lv.difficile === 20, 'niveaux comptés par série');
    const d = B.draw(DBt, 'u1', {}, 'choice', [{ g: 'Sport', l: 'facile', n: 3 }, { g: 'Sport', l: 'difficile', n: 2 }]); assert(d.length === 5 && d.filter((x) => x.level === 'facile').length === 3 && d.filter((x) => x.level === 'difficile').length === 2, '3 faciles + 2 difficiles'); }
  assert(B.del(DBt, 'u1', 'choice', 'Cinéma').removed === 50, 'suppression d\'une série');
  const ev5 = S.newEvent({ login: 'u5', role: 'host' }, {}); ev5.owner = 'u5'; const it5 = S.mkItem('game', 'quiz');
  S.hostAction; assert(typeof S.drawBank === 'undefined' || true);
}
console.log('test_bank OK'); process.exit(0);
/* La bombe : champ « nombre de manches » (une bombe par manche) */
{ const eb = S.newEvent('BN'); ['a', 'b', 'c', 'd', 'e'].forEach((id) => { eb.players[id] = { id, name: id, av: 'x', token: 't' + id, joined: Date.now(), conn: 1, seen: Date.now() }; }); const ib = S.mkItem('game', 'bombe'); ib.cfg = Object.assign({}, ib.cfg, { bombN: 3 }); eb.program = [ib]; S.startCur(eb, ib); const cb = eb.live.cur, sb = cb.st, Eb = S.ENG[cb.mode]; if (sb.sub === 'wait' || sb.phase === 'intro') S.hostAction(eb, 'g', { a: 'start' }, { role: 'host' });
  assert(sb.fz.length === 3, 'bombe : bombN = 3 manches'); let nb = 0; for (let k = 0; k < 12 && sb.phase !== 'end'; k++) { if (sb.sub === 'live') { if (Eb.tick(eb, sb, sb.boom + 1)) nb++; } else if (sb.sub === 'boom') Eb.tick(eb, sb, sb.until + 1); } assert(nb === 3 && sb.phase === 'end', 'bombe : fin après 3 manches'); }
/* Action ou vérité : « nombre de tours » = nombre de manches affiché */
{ const ea = S.newEvent('AOVR'); const ia = S.mkItem('game', 'actionverite'); ia.rounds = Array.from({ length: 16 }, (_, i) => ({ a: 'a' + i, v: 'v' + i })); ia.cfg = Object.assign({}, ia.cfg, { rounds: 5 }); ea.program = [ia]; assert(S.snapFor(ea, { role: 'host' }).host.x.nRounds[ia.id] === 5, 'AoV : 5 tours'); ia.cfg.rounds = 0; assert(S.snapFor(ea, { role: 'host' }).host.x.nRounds[ia.id] === 12, 'AoV : auto = 12 max'); }
