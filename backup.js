'use strict';
/**
 * Sauvegarde sur GitHub (même principe que les comptes du quiz) : Render gratuit efface le disque à chaque redémarrage.
 *  - au démarrage : les fichiers du dossier « plateforme/ » du dépôt de données sont recopiés sur le disque ;
 *  - ensuite : toute modification est envoyée au dépôt (au plus une fois par minute et par fichier).
 * Variables : GITHUB_TOKEN (droit « Contents : Read and write »), DATA_REPO (pseudo/nom-du-depot, dépôt PRIVÉ).
 * Sans ces variables, rien n'est envoyé : le site fonctionne comme avant.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TOKEN = (process.env.GITHUB_TOKEN || '').trim();
const REPO = (process.env.DATA_REPO || '').trim().replace(/^https?:\/\/github\.com\//, '').replace(/(\.git)?\/*$/, '');
const API = process.env.GITHUB_API || 'https://api.github.com';
const DIR = process.env.DATA_DIR || __dirname;
const FOLDER = 'plateforme';
const EVERY = +process.env.BACKUP_EVERY_MS || 60000;
const TRACKED = /^(tournoi_[A-Za-z0-9]+\.json|panneau_state\.json|panneau_keys\.json|quiz_soiree\.json|soiree_(?:state|history|photos)(?:_[a-f0-9]{6})?\.json|panneau_state_[a-f0-9]{6}\.json|organisateurs\.json|vapid\.json|loto_[A-Za-z0-9_-]+\.json)$/;
const enabled = !!(TOKEN && REPO);

const known = new Map();   // nom -> { sha (GitHub), hash (contenu envoyé) }
let busy = false, lastError = '';

const gh = (p, opt = {}, accept = 'application/vnd.github+json') =>
  fetch(`${API}/repos/${REPO}/contents/${p}`, { ...opt, headers: { Authorization: `Bearer ${TOKEN}`, Accept: accept, 'User-Agent': 'tournoi-plateforme', ...(opt.headers || {}) } });
const hash = (buf) => crypto.createHash('sha1').update(buf).digest('hex');

async function restore() {
  if (!enabled) { console.log('Sauvegarde GitHub : désactivée (GITHUB_TOKEN / DATA_REPO absents)'); return; }
  try {
    fs.mkdirSync(DIR, { recursive: true });
    const r = await gh(FOLDER);
    if (r.status === 404) { console.log('Sauvegarde GitHub : dossier vide, rien à restaurer'); return; }
    if (!r.ok) throw new Error('GitHub ' + r.status);
    let n = 0;
    for (const f of await r.json()) {
      if (f.type !== 'file' || !TRACKED.test(f.name)) continue;
      const raw = await gh(`${FOLDER}/${f.name}`, {}, 'application/vnd.github.raw+json');
      if (!raw.ok) continue;
      const buf = Buffer.from(await raw.arrayBuffer());
      const file = path.join(DIR, f.name);
      if (!fs.existsSync(file)) { fs.writeFileSync(file, buf); n++; }
      known.set(f.name, { sha: f.sha, hash: hash(fs.readFileSync(file)) });
    }
    console.log(`Sauvegarde GitHub : ${n} fichier(s) restauré(s)`);
  } catch (e) { lastError = e.message; console.warn('Sauvegarde GitHub : restauration impossible (' + e.message + ')'); }
}

async function put(name, buf, retry) {
  const prev = known.get(name);
  const body = { message: 'sauvegarde ' + name, content: buf.toString('base64'), ...(prev && prev.sha ? { sha: prev.sha } : {}) };
  const r = await gh(`${FOLDER}/${name}`, { method: 'PUT', body: JSON.stringify(body) });
  if ((r.status === 409 || r.status === 422) && !retry) { // sha périmé : on le relit
    const cur = await gh(`${FOLDER}/${name}`);
    known.set(name, { sha: cur.ok ? (await cur.json()).sha : undefined, hash: prev ? prev.hash : '' });
    return put(name, buf, true);
  }
  if (!r.ok) throw new Error('GitHub ' + r.status);
  known.set(name, { sha: (await r.json()).content.sha, hash: hash(buf) });
}

async function flush() {
  if (!enabled || busy) return;
  busy = true;
  try {
    const local = fs.readdirSync(DIR).filter((f) => TRACKED.test(f));
    for (const name of local) {
      const buf = fs.readFileSync(path.join(DIR, name));
      const k = known.get(name);
      if (k && k.hash === hash(buf)) continue;
      await put(name, buf);
    }
    for (const [name, k] of [...known]) { // fichier supprimé en local (tournoi effacé) → supprimé aussi dans le dépôt
      if (local.includes(name) || !k.sha) continue;
      const r = await gh(`${FOLDER}/${name}`, { method: 'DELETE', body: JSON.stringify({ message: 'suppression ' + name, sha: k.sha }) });
      if (r.ok || r.status === 404 || r.status === 422) known.delete(name);
    }
    lastError = '';
  } catch (e) { lastError = e.message; console.warn('Sauvegarde GitHub : échec (' + e.message + '), nouvel essai plus tard'); }
  finally { busy = false; }
}

function watch() {
  if (!enabled) return;
  setInterval(flush, EVERY).unref();
  setTimeout(flush, 5000).unref();
}
const status = () => ({ enabled, repo: enabled ? REPO : '', files: known.size, error: lastError });

module.exports = { enabled, restore, watch, flush, status };
