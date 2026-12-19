'use strict';
/**
 * Organisateurs : chacun a sa clé, sa soirée, son panneau, ses tournois.
 * L'administrateur du site (PANNEAU_KEY) les crée depuis /organisateurs/<clé>.
 * Données : organisateurs.json (sauvegardé sur GitHub avec le reste).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = process.env.DATA_DIR || __dirname;
const FILE = path.join(DATA_DIR, 'organisateurs.json');
let list = [];
try { const j = JSON.parse(fs.readFileSync(FILE, 'utf8')); if (Array.isArray(j)) list = j.filter((o) => o && /^[a-f0-9]{6}$/.test(o.id) && o.key && o.aide); } catch (e) { /* aucun organisateur */ }

const MAX_ORGS = Math.max(50, parseInt(process.env.MAX_ORGS, 10) || 500);
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const eq = (a, b) => crypto.timingSafeEqual(sha(a || ''), sha(b));
const genKey = () => crypto.randomBytes(12).toString('base64url');
const save = () => { try { fs.writeFileSync(FILE + '.tmp', JSON.stringify(list)); fs.renameSync(FILE + '.tmp', FILE); } catch (e) { /* disque indisponible */ } };

const all = () => list.map((o) => ({ ...o }));
const get = (id) => list.find((o) => o.id === id) || null;
const exists = (id) => !!get(id);
/** Retrouve l'organisateur et le rôle (« full » ou « aide ») d'après une clé. */
function byKey(k) {
  k = String(k || '');
  if (k.length < 8 || k.length > 64) return null;
  let found = null;
  for (const o of list) {            // pas de sortie anticipée : durée constante
    const f = eq(k, o.key), a = eq(k, o.aide);
    if (f && !found) found = { org: o, role: 'full' };
    else if (a && !found) found = { org: o, role: 'aide' };
  }
  return found;
}
function create(name) {
  const n = String(name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
  if (!n) throw new Error('nom requis');
  if (list.length >= MAX_ORGS) throw new Error(MAX_ORGS + ' organisateurs maximum');
  let id; do { id = crypto.randomBytes(3).toString('hex'); } while (exists(id));
  const o = { id, name: n, key: genKey(), aide: genKey(), created: Date.now() };
  list.push(o); save(); return { ...o };
}
function rename(id, name) { const o = get(id); if (!o) throw new Error('introuvable'); const n = String(name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40); if (!n) throw new Error('nom requis'); o.name = n; save(); return { ...o }; }
function renewKeys(id) { const o = get(id); if (!o) throw new Error('introuvable'); o.key = genKey(); o.aide = genKey(); save(); return { ...o }; }
function remove(id) { const i = list.findIndex((o) => o.id === id); if (i < 0) throw new Error('introuvable'); list.splice(i, 1); save(); }

const DOM = /^(?=.{4,100}$)([a-z0-9-]+\.)+[a-z]{2,}$/;
const byDomain = (h) => { h = String(h || '').toLowerCase(); return list.find((o) => o.domain && o.domain === h) || null; };
function setDomain(id, d) {
  const o = get(id); if (!o) throw new Error('introuvable');
  d = String(d || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (d && !DOM.test(d)) throw new Error('adresse invalide (exemple : soiree.monclub.fr)');
  if (d && list.some((x) => x.id !== id && x.domain === d)) throw new Error('adresse déjà utilisée');
  o.domain = d; save(); return { ...o };
}
function setEmail(id, e) { const o = get(id); if (!o) throw new Error('introuvable'); e = String(e || '').trim().slice(0, 80); if (e && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e)) throw new Error('e-mail invalide'); o.email = e; save(); return { ...o }; }

function setPlan(id, plan) { const o = get(id); if (!o) throw new Error('introuvable'); o.plan = plan; save(); return { ...o }; }
module.exports = { setPlan, all, get, exists, byKey, byDomain, setDomain, setEmail, create, rename, renewKeys, remove };
