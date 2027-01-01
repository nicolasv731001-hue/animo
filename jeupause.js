/* Animo — mettre n'importe quel jeu en pause : chrono gelé, réponses bloquées, musique du jeu coupée ; à la reprise, toutes les heures gardées par le jeu sont décalées de la durée de la pause. */
'use strict';
const BUZZ = require('./buzz'), now = () => Date.now();
const isT = (n) => typeof n === 'number' && n > 1.6e12 && n < 2.2e12;
function shift(o, d, seen) { if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o); for (const k of Object.keys(o)) { const v = o[k]; if (isT(v)) o[k] = v + d; else if (v && typeof v === 'object') shift(v, d, seen); } }
const can = (ev) => !!(ev.live.cur && ev.live.cur.key !== 'break');
function hold(ev) { const c = ev.live.cur; if (!can(ev) || c.hold) return false; c.hold = now(); const m = c.st && c.st.mus; c.holdMus = m && m.on ? { left: m.until ? Math.max(1, Math.round((m.until - now()) / 1000)) : 0 } : null; if (c.holdMus) BUZZ.mus(ev, c.st, false); return true; }
function resume(ev) {
  const c = ev.live.cur; if (!c || !c.hold) return false; const d = now() - c.hold, seen = new Set(); shift(c.st, d, seen); if (c.alt) shift(c.alt, d, seen); Object.values(ev.duels || {}).forEach((x) => { if (x && x.main) shift(x, d, seen); }); if (c.lastAuto) c.lastAuto += d; c.held = (c.held || 0) + d; c.hold = 0;
  if (c.holdMus) BUZZ.mus(ev, c.st, true, c.holdMus.left); c.holdMus = null; return true;
}
const on = (ev) => !!(ev.live.cur && ev.live.cur.hold);
const view = (ev, role) => [{ t: 'big', text: '⏸️' }, { t: 'title', text: 'Jeu en pause' }, { t: 'note', text: ev.live.cur.title + (role === 'player' ? ' : on reprend dans un instant, garde ton téléphone.' : ' : on reprend dans un instant') }];
/* boutons ajoutés aux commandes de tous les jeux : régie, télécommande, téléphone de l'animateur */
const controls = (ev, L) => (on(ev) ? [{ a: 'zz.resume', l: '▶ Reprendre le jeu', primary: true }] : can(ev) ? L.concat({ a: 'zz.hold', l: '⏸ Mettre en pause' }) : L);
module.exports = { hold, resume, on, can, view, controls };
