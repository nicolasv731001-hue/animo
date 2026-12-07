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
console.log('✅ test_extra3 OK'); process.exit(0);
