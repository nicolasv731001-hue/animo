// Comptes et quiz stockés dans un dépôt GitHub privé (un fichier par compte)
const crypto = require('crypto');
const { ADMIN_CODE, GITHUB_API = 'https://api.github.com' } = process.env;
// tolère les espaces et une adresse complète collée par erreur
const GITHUB_TOKEN = (process.env.GITHUB_TOKEN || '').trim();
const DATA_REPO = (process.env.DATA_REPO || '').trim().replace(/^https?:\/\/github\.com\//, '').replace(/(\.git)?\/*$/, '');
const CAUSES = {
  401: 'GITHUB_TOKEN refusé (mal copié ou expiré)',
  403: 'le token n’a pas la permission « Contents : Read and write »',
  404: 'dépôt introuvable : vérifie DATA_REPO (pseudo/quiz-data) et que le token a accès à ce dépôt'
};
const tries = new Map();

async function gh(path, options = {}, accept = 'application/vnd.github+json') {
  return fetch(`${GITHUB_API}/repos/${DATA_REPO}/contents/${path}`, { ...options,
    headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: accept, 'User-Agent': 'quiz-buzzer' } });
}
async function read(path) {
  const r = await gh(path);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('GitHub ' + r.status);
  const f = await r.json();
  let text = Buffer.from(f.content || '', 'base64').toString();
  if (!text) { // fichiers de plus de 1 Mo
    const raw = await gh(path, {}, 'application/vnd.github.raw+json');
    if (!raw.ok) throw new Error('GitHub ' + raw.status);
    text = await raw.text();
  }
  return { sha: f.sha, data: JSON.parse(text) };
}
const hash = (pass, salt) => crypto.scryptSync(pass, salt, 32).toString('hex');

// Jeton de connexion signé : évite de garder le mot de passe dans le navigateur
const sign = text => crypto.createHmac('sha256', 'session:' + GITHUB_TOKEN).update(text).digest('hex');
// ver change à chaque nouveau mot de passe : les anciennes connexions sont coupées
const issue = (user, ver = 0) => { const body = `${user}.${Date.now() + 30 * 86400000}.${ver}`; return `${body}.${sign(body)}`; };
function owner(token) {
  const [user, exp, ver, mac] = String(token || '').split('.');
  const good = Buffer.from(sign(`${user}.${exp}.${ver}`)), got = Buffer.from(String(mac || ''));
  return good.length === got.length && crypto.timingSafeEqual(good, got) && Date.now() < Number(exp) ? { user, ver: Number(ver) } : null;
}
async function write(user, data, sha) {
  const r = await gh(`users/${user}.json`, { method: 'PUT', body: JSON.stringify({ message: 'Sauvegarde quiz',
    content: Buffer.from(JSON.stringify(data)).toString('base64'), sha }) });
  if (!r.ok) throw new Error('GitHub ' + r.status);
}

const clean = code => String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
// Nouveau mot de passe + nouveau code de secours (seules les empreintes sont enregistrées)
function secure(data, pass) {
  const salt = crypto.randomBytes(16).toString('hex'), code = crypto.randomBytes(8).toString('hex').toUpperCase();
  Object.assign(data, { salt, hash: hash(pass, salt), recovery: hash(code, salt), ver: (data.ver || 0) + 1 });
  return code.match(/.{4}/g).join('-');
}
const badPass = pass => pass.length < 8 || pass.length > 100;
function blocked(key) { const t = tries.get(key); return t && t.n >= 5 && Date.now() < t.until; }
function failed(key) { const t = tries.get(key); tries.set(key, { n: t && Date.now() < t.until ? t.n + 1 : 1, until: Date.now() + 600000 }); }
const WAIT = 'Trop d’essais, réessaie dans 10 minutes';

module.exports = async function cloud(b) {
  if (b.op === 'status') return { ready: !!(GITHUB_TOKEN && DATA_REPO) };
  if (b.op === 'health') {
    if (!(GITHUB_TOKEN && DATA_REPO)) return { ready: false };
    try {
      const r = await fetch(`${GITHUB_API}/repos/${DATA_REPO}`, { headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'quiz-buzzer' } });
      return { ready: true, ok: r.ok, cause: r.ok ? '' : CAUSES[r.status] || 'GitHub répond ' + r.status };
    } catch { return { ready: true, ok: false, cause: 'GitHub injoignable depuis le serveur' }; }
  }
  if (!GITHUB_TOKEN || !DATA_REPO) return { error: 'Sauvegarde en ligne non configurée sur le serveur' };
  try {
    if (b.op === 'load' || b.op === 'save') {
      const who = owner(b.token), user = who && who.user, file = who && await read(`users/${user}.json`);
      if (!file || (file.data.ver || 0) !== who.ver) return { error: 'Reconnecte-toi', expired: true };
      if (b.op === 'load') return { quizzes: file.data.quizzes, updated: file.data.updated };
      if (!b.quizzes || typeof b.quizzes !== 'object') return { error: 'Quiz manquants' };
      const data = { ...file.data, quizzes: b.quizzes, updated: Date.now() };
      await write(user, data, file.sha);
      return { updated: data.updated };
    }
    if (b.op === 'password') {
      const who = owner(b.token), file = who && await read(`users/${who.user}.json`);
      if (!file || (file.data.ver || 0) !== who.ver) return { error: 'Reconnecte-toi', expired: true };
      if (blocked(who.user)) return { error: WAIT };
      if (hash(String(b.old || ''), file.data.salt) !== file.data.hash) { failed(who.user); return { error: 'Ancien mot de passe incorrect' }; }
      if (badPass(String(b.pass || ''))) return { error: 'Mot de passe : 8 caractères minimum' };
      const data = { ...file.data }, code = secure(data, String(b.pass));
      await write(who.user, data, file.sha);
      return { code, token: issue(who.user, data.ver) };
    }
    // Compte admin : identifié par ADMIN_CODE, vérifié à chaque action
    if (String(b.op).startsWith('admin')) {
      if (!ADMIN_CODE || ADMIN_CODE.length < 12) return { error: 'ADMIN_CODE absent ou trop court (12 caractères minimum) sur Render' };
      if (blocked(':admin')) return { error: WAIT };
      const digest = x => crypto.createHash('sha256').update(String(x || '')).digest();
      if (!crypto.timingSafeEqual(digest(b.admin), digest(ADMIN_CODE))) { failed(':admin'); return { error: 'Code admin incorrect' }; }
      tries.delete(':admin');
      if (b.op === 'admin-list') {
        const r = await gh('users');
        if (r.status === 404) {
          const repo = await gh('');
          if (!repo.ok && repo.status !== 404) throw new Error('GitHub ' + repo.status);
          return { users: [] };
        }
        if (!r.ok) throw new Error('GitHub ' + r.status);
        return { users: (await r.json()).filter(f => f.name.endsWith('.json')).map(f => f.name.slice(0, -5)) };
      }
      const name = String(b.user || '').trim().toLowerCase();
      if (!/^[a-z0-9_-]{3,20}$/.test(name)) return { error: 'Identifiant invalide' };
      const file = await read(`users/${name}.json`);
      if (!file) return { error: 'Ce compte n’existe pas' };
      if (b.op === 'admin-delete') {
        const r = await gh(`users/${name}.json`, { method: 'DELETE', body: JSON.stringify({ message: 'Suppression compte', sha: file.sha }) });
        if (!r.ok) throw new Error('GitHub ' + r.status);
        return { ok: true };
      }
      if (b.op !== 'admin-reset') return { error: 'Action inconnue' };
      if (badPass(String(b.pass || ''))) return { error: 'Mot de passe : 8 caractères minimum' };
      const data = { ...file.data };
      secure(data, String(b.pass)); await write(name, data, file.sha); tries.delete(name);
      return { ok: true };
    }
    const user = String(b.user || '').trim().toLowerCase(), pass = String(b.pass || '');
    if (!/^[a-z0-9_-]{3,20}$/.test(user)) return { error: 'Identifiant : 3 à 20 lettres ou chiffres, sans accent' };
    if (pass.length < 8 || pass.length > 100) return { error: 'Mot de passe : 8 caractères minimum' };
    if (blocked(user)) return { error: WAIT };
    const file = await read(`users/${user}.json`);
    if (b.op === 'register') {
      if (file) return { error: 'Cet identifiant existe déjà' };
      const data = { quizzes: b.quizzes || {}, updated: Date.now() }, code = secure(data, pass);
      await write(user, data);
      return { user, code, token: issue(user, data.ver), quizzes: data.quizzes, updated: data.updated };
    }
    if (b.op === 'reset') {
      if (!file || !file.data.recovery || hash(clean(b.code), file.data.salt) !== file.data.recovery) {
        failed(user); return { error: 'Identifiant ou code de secours incorrect' };
      }
      const data = { ...file.data }, code = secure(data, pass);
      await write(user, data, file.sha); tries.delete(user);
      return { user, code, token: issue(user, data.ver), quizzes: data.quizzes, updated: data.updated };
    }
    if (b.op !== 'login') return { error: 'Action inconnue' };
    if (!file || hash(pass, file.data.salt) !== file.data.hash) { failed(user); return { error: 'Identifiant ou mot de passe incorrect' }; }
    return { user, token: issue(user, file.data.ver || 0), quizzes: file.data.quizzes, updated: file.data.updated };
  } catch (e) {
    console.error(e.message);
    const status = (/GitHub (\d+)/.exec(e.message) || [])[1];
    return { error: 'Sauvegarde en ligne indisponible : ' + (CAUSES[status] || e.message) };
  }
};
