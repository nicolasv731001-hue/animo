/* Animo — notifications Web Push (VAPID + chiffrement aes128gcm RFC 8291), sans dépendance. */
const crypto = require('crypto');
const b64u = (b) => Buffer.from(b).toString('base64url');
const unb64u = (s) => Buffer.from(String(s), 'base64url');
let DB = null;
function init(db) {
  DB = db;
  if (!DB.vapid) {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const pj = publicKey.export({ format: 'jwk' }), vj = privateKey.export({ format: 'jwk' });
    DB.vapid = { pub: b64u(Buffer.concat([Buffer.from([4]), unb64u(pj.x), unb64u(pj.y)])), priv: vj };
  }
}
const pubKey = () => DB && DB.vapid && DB.vapid.pub;
function jwt(aud) {
  const h = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' })), c = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: process.env.PUSH_CONTACT || 'mailto:contact@animo-soiree.fr' }));
  const key = crypto.createPrivateKey({ key: DB.vapid.priv, format: 'jwk' });
  return h + '.' + c + '.' + b64u(crypto.sign('sha256', Buffer.from(h + '.' + c), { key, dsaEncoding: 'ieee-p1363' }));
}
function encrypt(sub, payload) {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth), ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  const as = ecdh.getPublicKey(), shared = ecdh.computeSecret(ua), salt = crypto.randomBytes(16);
  const prk = Buffer.from(crypto.hkdfSync('sha256', shared, auth, Buffer.concat([Buffer.from('WebPush: info\0'), ua, as]), 32));
  const cek = Buffer.from(crypto.hkdfSync('sha256', prk, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', prk, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const ci = crypto.createCipheriv('aes-128-gcm', cek, nonce), ct = Buffer.concat([ci.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), ci.final(), ci.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([as.length]), as, ct]);
}
async function send(sub, msg) { // → 'ok' | 'gone' | 'err'
  try {
    const u = new URL(sub.endpoint), body = encrypt(sub, JSON.stringify(msg));
    const r = await fetch(sub.endpoint, { method: 'POST', headers: { Authorization: 'vapid t=' + jwt(u.origin) + ', k=' + pubKey(), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '3600', Urgency: 'high' }, body });
    if (r.status === 404 || r.status === 410) return 'gone'; return r.ok ? 'ok' : 'err';
  } catch (e) { return 'err'; }
}
const validSub = (s) => s && typeof s.endpoint === 'string' && /^https:\/\//.test(s.endpoint) && s.keys && typeof s.keys.p256dh === 'string' && typeof s.keys.auth === 'string' && s.endpoint.length < 600;
/* envoie à une liste de joueurs (ceux qui ont une souscription) ; supprime les souscriptions mortes */
async function notify(players, msg) {
  let ok = 0; const list = players.filter((p) => p.push && p.push.length);
  for (const p of list) for (const sub of p.push.slice()) { const r = await send(sub, msg); if (r === 'ok') ok++; else if (r === 'gone') p.push = p.push.filter((x) => x !== sub); }
  return ok;
}
module.exports = { init, pubKey, notify, validSub, encrypt, send };
