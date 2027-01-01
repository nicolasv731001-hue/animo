/* Animo — quel logiciel de DJ utilise l'animateur ? Choix propre à la soirée ; une nouvelle soirée reprend le dernier choisi.
   auto : le morceau en cours arrive tout seul par le relais. cmd : Animo peut aussi le piloter (lecture, pause, Automix) : VirtualDJ seulement. */
'use strict';
const S = {
  vdj: { n: 'VirtualDJ', auto: 1, cmd: 1, q: 'l\'Automix' }, serato: { n: 'Serato DJ', auto: 1, nx: 1 }, rekordbox: { n: 'rekordbox' }, traktor: { n: 'Traktor Pro', auto: 1 }, djay: { n: 'djay Pro', auto: 1 }, djuced: { n: 'DJUCED', auto: 1 }, mixxx: { n: 'Mixxx', auto: 1, nx: 1 }, autre: { n: 'Mon logiciel de DJ' }, main: { n: 'Sans logiciel' }
};
let DB = null; const init = (o) => { DB = o.DB; }, last = () => DB.djLast || (DB.djLast = {}), who = (ev) => '@' + (ev.owner || 'host');
function id(ev) { if (S[ev.dj]) return ev.dj; if (ev.vdjKey) return 'vdj'; const l = last()[who(ev)]; if (S[l]) return l; return Object.values(DB.events || {}).some((e) => e.vdjKey && (e.owner || 'host') === (ev.owner || 'host')) ? 'vdj' : ''; }
const get = (ev) => S[id(ev)] || S.vdj, canCmd = (ev) => !!get(ev).cmd, name = (ev) => get(ev).n;
function set(ev, v) {
  if (!S[v]) return { err: 'Logiciel inconnu' }; const old = id(ev); ev.dj = v; last()[who(ev)] = v; const V = ev.vdj;
  if (old !== v && V) { V.am = null; V.bridgeAt = 0; V.info = ''; V.hand = null; V.q = (V.q || []).filter((c) => c.done); }
  if (old !== v && ev.np) ev.np.nx = null; return { ok: true };
}
const view = (ev) => { const x = get(ev), V = ev.vdj || {}; return { id: id(ev), n: x.n, auto: !!x.auto, cmd: !!x.cmd, nx: !!x.nx, info: V.info || '', hand: V.hand || null }; };
/* ce qu'Animo aurait fait dans VirtualDJ : pour les autres, on le dit à l'animateur */
const LB = { play: 'lance la musique', pause: 'coupe la musique', stop: 'coupe la musique', next: 'passe au morceau suivant' };
function hand(ev, cmd, loud) { const V = ev.vdj || (ev.vdj = { q: [], seq: 0, log: [], bridgeAt: 0 }); if (LB[cmd]) V.hand = { c: LB[cmd], t: Date.now(), loud: !!loud }; }
module.exports = { init, id, get, canCmd, name, set, view, hand };
