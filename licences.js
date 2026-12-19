'use strict';
/**
 * Formules et licences. Gratuit : FREE_PLAYERS téléphones connectés en même temps (30 par défaut).
 * Au-delà : un code de licence (créé par l'administrateur du site, vendu hors du logiciel) donne une capacité et une durée à un organisateur.
 * Aucun paiement n'est géré ici : le code est livré après un paiement fait ailleurs (lien de paiement, virement, facture).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const FILE = path.join(process.env.DATA_DIR || __dirname, 'licences.json');
let list = [];
try { const j = JSON.parse(fs.readFileSync(FILE, 'utf8')); if (Array.isArray(j)) list = j.filter((l) => l && /^ANIMO-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(l.code)); } catch (e) { /* aucune licence */ }
const save = () => { try { fs.writeFileSync(FILE + '.tmp', JSON.stringify(list)); fs.renameSync(FILE + '.tmp', FILE); } catch (e) { /* disque indisponible */ } };
const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const part = () => Array.from(crypto.randomBytes(4), (b) => A[b % A.length]).join('');
const FREE = Math.max(5, parseInt(process.env.FREE_PLAYERS, 10) || 30);
const KINDS = { soiree: 'Forfait soirée', annuel: 'Abonnement annuel' };

function create(o) {
  const kind = KINDS[o && o.kind] ? o.kind : 'soiree', players = Math.max(31, Math.min(5000, parseInt(o && o.players, 10) || 150));
  const days = Math.max(1, Math.min(730, parseInt(o && o.days, 10) || (kind === 'annuel' ? 365 : 7))), n = Math.max(1, Math.min(50, parseInt(o && o.count, 10) || 1)), out = [];
  if (list.length > 5000) throw new Error('trop de licences enregistrées');
  for (let i = 0; i < n; i++) { let code; do { code = 'ANIMO-' + part() + '-' + part(); } while (list.some((l) => l.code === code)); const l = { code, kind, players, days, created: Date.now(), usedBy: '', usedAt: 0, note: String((o && o.note) || '').slice(0, 60) }; list.push(l); out.push({ ...l }); }
  save(); return out;
}
/** Active un code pour un organisateur : usage unique. Renvoie la formule obtenue. */
function redeem(code, oid) {
  const c = String(code || '').trim().toUpperCase(), l = list.find((x) => x.code === c);
  if (!l) throw new Error('Code inconnu : vérifiez la saisie.');
  if (l.usedBy) throw new Error('Ce code a déjà été utilisé.');
  l.usedBy = oid || '-'; l.usedAt = Date.now(); save();
  return { kind: l.kind, max: l.players, until: Date.now() + l.days * 86400e3, code: l.code };
}
const all = () => list.map((l) => ({ ...l }));
/** Formule en vigueur : { kind, name, max (0 = sans limite), until }. */
function effective(plan, oid) {
  if (oid === '' || oid == null) return { kind: 'admin', name: 'Administrateur du site', max: 0, until: 0 };
  if (plan && plan.until > Date.now()) return { kind: plan.kind, name: KINDS[plan.kind] || 'Licence', max: plan.max, until: plan.until };
  return { kind: 'gratuit', name: 'Gratuit', max: FREE, until: 0 };
}
module.exports = { create, redeem, all, effective, FREE, KINDS };
