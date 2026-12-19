/* Test des modules ajoutés : accès arbitre/capitaine, inscriptions, répétition, planning, modèles, buvette, badges, clôture. */
process.env.DATA_DIR = require('path').join(require('os').tmpdir(), 'animo-tx-' + process.pid);
const S = require('./server.js'), AC = require('./access.js'), XT = require('./extras.js'), assert = require('assert');
const H = { role: 'host' }, ev = S.newEvent('Test extra');
const ok = (r, m) => { assert(r && !r.err, m + ' → ' + JSON.stringify(r)); };
ev.settings.regOpen = true;
let r = AC.regCreate(ev, { name: 'Lions', cap: 'Paul', players: 'A\nB' }); ok(r, 'reg'); assert(AC.regCreate(ev, { name: 'lions', cap: 'X Y' }).err, 'doublon refusé');
ok(AC.host(ev, 'reg.accept', { id: r.id }), 'accept'); assert(AC.regStatus(ev, r.id, r.rk).cap, 'clé capitaine');
ok(S.hostAction(ev, 'tour.create', { name: 'Coupe', sport: 'foot', format: 'league', teams: ['Lions', 'Tigres', 'Aigles', 'Ours'], fields: 2, start: '20:00', dur: 10, gap: 2 }, H), 'tour.create');
const A = ev.access; assert(A.teams.Tigres.cap, 'clés générées'); ok(AC.host(ev, 'ref.add', { name: 'Marc' }), 'ref1'); ok(AC.host(ev, 'ref.add', { name: 'Lise' }), 'ref2'); ok(AC.host(ev, 'ref.auto', {}), 'auto');
const sn = AC.snap(ev, A.teams.Lions.cap); assert(sn.who.role === 'cap' && sn.tour.matches.length === 3, 'snap capitaine ' + (sn.tour && sn.tour.matches.length));
assert(!AC.snap(ev, 'nimporte'), 'clé inconnue refusée');
const mm = sn.tour.matches[0]; ok(AC.act(ev, A.teams.Lions.cap, 'prop', { id: mm.id, sh: 3, sa: 1 }), 'prop');
assert(AC.act(ev, A.teams.Tigres.cap, 'prop', { id: mm.id, sh: 1, sa: 1 }).err || mm.h === 'Tigres' || mm.a === 'Tigres', 'capitaine étranger refusé');
assert(AC.act(ev, A.teams.Lions.coach, 'prop', { id: mm.id, sh: 0, sa: 0 }).err, 'coach ne propose pas');
ok(AC.host(ev, 'prop.accept', { id: mm.id }), 'validation'); assert(ev.tour.matches.find((m) => m.id === mm.id).done, 'match terminé');
const m2 = ev.tour.matches.find((m) => !m.done && A.assign[m.id]), refObj = A.referees.find((r) => r.id === A.assign[m2.id]), refKey = refObj.key, f = m2.field || 0;
const m3 = ev.tour.matches.find((m) => !m.done && m.id !== m2.id && A.assign[m.id] === refObj.id) || m2; ok(AC.act(ev, refKey, 'tour.score', { id: m2.id, sh: 2, sa: 2 }), 'arbitre score');
const other = ev.tour.matches.find((m) => !m.done && A.assign[m.id] && A.assign[m.id] !== refObj.id); if (other) assert(AC.act(ev, refKey, 'tour.score', { id: other.id, sh: 1, sa: 0 }).err, 'match d\'un autre arbitre refusé'); const own = AC.snap(ev, refKey); assert(own.tour.matches.every((m) => A.assign[m.id] === refObj.id), 'ne voit que ses matchs');
const b = ev.boards.find((x) => x.field === (m3.field || 0)); assert(AC.act(ev, refKey, 'board.score', { bid: b.id, side: 'h', d: 1 }).err, 'tableau sans son match refusé'); ok(AC.act(ev, refKey, 'board.load', { bid: b.id, id: m3.id }), 'charge son match'); ok(AC.act(ev, refKey, 'board.score', { bid: b.id, side: 'h', d: 1, who: 'Dupont' }), 'board.score'); assert(S.snapFor(ev, { role: 'host', perm: 'host' }).host.sport.boards.length === 2);
const bo = ev.boards.find((x) => x.field !== f); assert(AC.act(ev, refKey, 'board.score', { bid: bo.id, side: 'h', d: 1 }).err, 'autre tableau refusé');
assert(require('./sport').statsBlocks(ev, ev.tour).length >= 1, 'stats buteurs');
// répétition
ok(S.hostAction(ev, 'bots.add', { n: 20 }, H), 'bots'); assert(Object.values(ev.players).filter((p) => p.bot).length === 20);
ok(S.hostAction(ev, 'rehearsal.end', {}, H), 'fin répétition'); assert(!Object.values(ev.players).some((p) => p.bot));
// planning, modèles, buvette
ok(S.hostAction(ev, 'plan.set', { startAt: '20:30' }, H), 'plan'); ok(S.hostAction(ev, 'plan.rebase', { nowMin: 21 * 60 }, { role: 'cohost' }), 'rebase');
const t = XT.fromTemplate('mariage', 'Noce'); assert(t.program.length >= 8 && t.settings.teams === 2, 'modèle');
ok(S.hostAction(ev, 'bar.item', { name: 'Bière', price: 3 }, H), 'item'); const it = ev.bar.items[0]; ok(S.hostAction(ev, 'bar.sell', { id: it.id, qty: 2 }, { role: 'cohost' }), 'vente');
const v = S.hostAction(ev, 'bar.vouchers', { n: 2, label: 'Boisson' }, H); ok(S.hostAction(ev, 'bar.redeem', { code: v.made[0] }, H), 'bon'); assert(S.hostAction(ev, 'bar.redeem', { code: v.made[0] }, H).err, 'bon déjà utilisé');
// badges / récap / stats
const p = Object.values(ev.players)[0] || (() => { const r = S.hostAction(ev, 'bots.add', { n: 3 }, H); return Object.values(ev.players)[0]; })(); require('./lib').award(ev, null, p.id, 15, 'quiz'); assert(XT.recap(ev, p.id).badges.length >= 1, 'badge');
// clôture : le public est déconnecté
let got = []; const fake = (role) => ({ role, res: { write: (x) => got.push(role + ':' + x.split('\n')[0]), end() { got.push(role + ':end'); } } });
const cs = [fake('player'), fake('screen'), fake('host')]; cs.forEach((c) => ev.clients.add(c));
ok(S.hostAction(ev, 'status', { s: 'ended' }, H), 'clôture'); assert(got.includes('player:event: bye') && got.includes('screen:event: bye') && !got.some((x) => x.startsWith('host:')), 'bye public seulement ' + got);
assert(ev.clients.size === 1, 'seul l\'animateur reste');
{
process.env.DATA_DIR = require('path').join(require('os').tmpdir(), 'animo-tx2-' + process.pid);
const S = require('./server.js'), assert = require('assert'), L = require('./lib'), X2 = require('./extras2');
const H = { role: 'host' }, CH = { role: 'cohost' }, ev = S.newEvent('Test 2'), ok = (r, m) => assert(r && !r.err, m + ' ' + JSON.stringify(r));
ok(S.hostAction(ev, 'settings', { patch: { teams: 2 } }, H), 'teams');
S.hostAction(ev, 'bots.add', { n: 6 }, H); const ps = Object.values(ev.players); assert(ps.length === 6);
// objectifs
assert(S.hostAction(ev, 'goal.add', { label: '', target: 10 }, CH).err, 'refus sans libellé');
ok(S.hostAction(ev, 'goal.add', { label: '100 pts avant la pause', target: 100, scope: 'all', until: 'break', bonus: 5, reward: 'Tournée' }, CH), 'goal cohost');
ok(S.hostAction(ev, 'goal.add', { label: 'Course', target: 30, scope: 'race' }, H), 'course');
ps.forEach((p) => L.award(ev, null, p.id, 10, 'x')); X2.goalTick(ev);
let g = ev.goals.find((x) => x.label === 'Course'); assert(g.state === 'won', 'course gagnée ' + g.state);
const before = ps[0].score; const g1 = ev.goals[0]; assert(g1.state === 'open');
ps.forEach((p) => L.award(ev, null, p.id, 30, 'x')); X2.goalTick(ev); assert(g1.state === 'won', 'cumul atteint');
ok(S.hostAction(ev, 'goal.add', { label: 'Avant pause', target: 9999, scope: 'all', until: 'break' }, H), 'g3');
const it = S.hostAction(ev, 'launchAdhoc', { kind: 'anim', key: 'break' }, H); ok(it, 'pause');
assert(ev.goals.find((x) => x.label === 'Avant pause').state === 'lost', 'manqué à la pause');
assert(X2.goalsView(ev).length >= 1, 'vue objectifs');
// assistant
S.hostAction(ev, 'stop', {}, H); const a = X2.assist(ev); assert(a.suggestions.length >= 1 && a.label, 'assistant'); console.log('assistant:', a.label, a.suggestions.map((s) => s.title).join(' | '));
// ambient
ev.settings.ambient = true; ev.status = 'live'; const sn = S.snapFor ? S.snapFor(ev, { role: 'screen' }) : null; if (sn) assert(sn.ambient && sn.ambient.length >= 1, 'ambient dans snapshot');
assert(X2.ambient(ev).some((x) => x.kind === 'lobby'), 'ambient lobby');
console.log('✅ test_extra2 OK');

}
console.log('✅ test_extra OK'); process.exit(0);
