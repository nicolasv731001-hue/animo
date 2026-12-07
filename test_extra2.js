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
console.log('✅ test_extra2 OK'); process.exit(0);
