/* Animo — portefeuille de jetons : QR unique par invité, la buvette décompte. */
const L = require('./lib');
const { now, allPlayers } = L;
const AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', rs = (n) => Array.from({ length: n }, () => AL[Math.floor(Math.random() * AL.length)]).join('');
const cfg = (ev) => { const w = ev.wallet || (ev.wallet = { on: true, start: 0, barTopup: true, log: [], staff: [], req: [] }); if (!w.req) w.req = []; if (!w.staff) { w.staff = []; if (w.key) w.staff.push({ id: rs(3), name: 'Buvette', key: w.key, topup: w.barTopup !== false, on: true }); } return w; };
const auth = (ev, key) => { const w = cfg(ev); return w.on && key ? w.staff.find((s) => s.on !== false && s.key === key) || null : null; };
function ensure(ev, p) {
  const w = cfg(ev); if (!p.wid) { let id; do { id = rs(8); } while (allPlayers(ev).some((x) => x.wid === id)); p.wid = id; }
  if (p.jt == null) { if (w.manual) { p.jt = 0; p.wOpen = false; } else { p.wOpen = true; p.jt = w.start || 0; if (p.jt) w.log.push({ t: now(), pid: p.id, d: p.jt, why: 'Jetons offerts à l\'arrivée' }); } } else if (p.wOpen == null) p.wOpen = true; return p;
}
const isOpen = (ev, p) => !cfg(ev).manual || p.wOpen !== false;
const CLOSED = 'Portefeuille non créé : il doit être créé par l\'animateur ou par une personne de la buvette autorisée';
function openW(ev, p, by, staff) { ensure(ev, p); if (p.wOpen !== false) return { ok: true, bal: p.jt, msg: 'Portefeuille déjà créé' }; const w = cfg(ev); p.wOpen = true; const g = w.start || 0; if (g) { p.jt += g; } addLog(ev, p, g, 'Portefeuille créé' + (g ? ' · jetons offerts' : ''), by || '', '', staff || ''); return { ok: true, bal: p.jt, msg: 'Portefeuille créé' + (g ? ' (+' + g + ' jeton(s))' : '') }; }
function addLog(ev, p, d, why, by, item, staff) { const w = cfg(ev); const id = rs(4); w.log.push({ id, t: now(), pid: p.id, d, why, by: by || '', item: item || '', staff: staff || '' }); if (w.log.length > 4000) w.log.shift(); return id; }
function credit(ev, p, n, why, by) { ensure(ev, p); if (!isOpen(ev, p)) return { err: CLOSED }; n = Math.round(+n || 0); if (!n) return { err: 'Nombre de jetons invalide' }; if (p.jt + n < 0) return { err: 'Solde insuffisant (' + p.jt + ')' }; p.jt += n; addLog(ev, p, n, why || (n > 0 ? 'Crédit' : 'Retrait'), by); return { ok: true, bal: p.jt }; }
const info = (p) => ({ id: p.id, walkin: !!p.walkin, open: p.wOpen !== false, pid: p.id, name: p.name, av: p.av, n: p.n, bal: p.jt || 0, wid: p.wid, minor: !!p.minor, ageU: !!p.ageU });
function newPerson(ev, name, minor, by, staff, bal) {
  const nm = String(name || '').replace(/[<>]/g, '').trim().slice(0, 24); if (nm.length < 2) return { err: 'Indique un prénom (2 lettres minimum)' };
  if (allPlayers(ev).some((x) => x.name.toLowerCase() === nm.toLowerCase())) return { err: 'Le nom « ' + nm + ' » existe déjà : choisis-en un autre (ex. avec une initiale)' };
  if (allPlayers(ev).length >= 400) return { err: 'Soirée complète' };
  const AV = require('./catalog').AVATARS; let id; do { id = rs(3).toLowerCase(); } while (ev.players[id]);
  const p = { id, token: rs(10), name: nm, av: AV[Math.floor(Math.random() * AV.length)], team: null, score: 0, n: ev.nextTicket++, conn: 0, seen: now(), photo: null, joined: now(), sex: '', minor: !!minor, band: '', walkin: true };
  ev.players[id] = p; ensure(ev, p); const r = openW(ev, p, by, staff); const b = Math.max(0, Math.min(1000, Math.round(+bal || 0))); if (b) { p.jt += b; addLog(ev, p, b, 'Solde de départ', by || '', '', staff || ''); }
  return { ok: true, person: info(p), msg: nm + ' · portefeuille créé (n°' + p.n + ')' + (b ? ' · solde ' + p.jt + ' jeton(s)' : '') };
}
function find(ev, q) {
  q = String(q || '').trim(); if (!q) return []; const ps = allPlayers(ev).filter((p) => !p.kicked); ps.forEach((p) => ensure(ev, p));
  const code = q.replace(/^W:/i, '').toUpperCase(); let m = ps.filter((p) => p.wid === code); if (m.length) return m.map(info);
  if (/^\d{1,4}$/.test(q)) { m = ps.filter((p) => String(p.n) === q); if (m.length) return m.map(info); }
  const lq = q.toLowerCase(); return ps.filter((p) => p.name.toLowerCase().includes(lq)).slice(0, 6).map(info);
}
const hm = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? +m[1] * 60 + +m[2] : 0; };
/* happy hour : réduction automatique entre deux heures (heure locale de l'animateur, décalage fourni par son navigateur) */
function happyPct(ev) { const h = ev.settings && ev.settings.happy; if (!h || !h.on) return 0; const t = new Date(Date.now() - (+h.tz || 0) * 60000), m = t.getUTCHours() * 60 + t.getUTCMinutes(), f = hm(h.from), to = hm(h.to); const inside = f <= to ? (m >= f && m < to) : (m >= f || m < to); return inside ? Math.max(0, Math.min(90, +h.pct || 0)) : 0; }
const baseJt = (it) => Math.max(0, Math.round(it.jt == null ? 1 : +it.jt));
const itemJt = (it, ev) => { const base = baseJt(it), hp = ev ? happyPct(ev) : 0; if (!hp || it.noHappy) return base; if (it.hjt != null && it.hjt !== '') return Math.max(0, Math.round(+it.hjt)); return base ? Math.max(1, Math.round(base * (100 - hp) / 100)) : 0; };
/* ----- page buvette (clé secrète) ----- */
function reverse(ev, txId, by, onlyPid) {
  const w = cfg(ev), x = w.log.find((y) => y.id === txId && !y.undone && !y.cancel && y.staff); if (!x || (onlyPid && x.pid !== onlyPid)) return { err: 'Opération introuvable ou déjà annulée' };
  const p = ev.players[x.pid]; if (!p) return { err: 'Invité inconnu' }; ensure(ev, p); if (p.jt - x.d < 0) return { err: 'Solde insuffisant pour annuler cette opération (l\'invité a déjà dépensé ces jetons)' };
  p.jt -= x.d; x.undone = true; addLog(ev, p, -x.d, 'Annulation : ' + x.why, by, '', '').toString(); w.log[w.log.length - 1].cancel = true;
  if (ev.bar) { const k = ev.bar.sales.findIndex((s) => s.tx === x.id); if (k >= 0) { const sl = ev.bar.sales[k], it = ev.bar.items.find((y) => y.id === sl.item); if (it && it.stock != null) it.stock += sl.qty; ev.bar.sales.splice(k, 1); } } return { ok: true, bal: p.jt, msg: 'Annulé : ' + x.why };
}
function decide(ev, id, ok, by) {
  const w = cfg(ev), r = w.req.find((y) => y.id === id); if (!r || r.state !== 'pending') return { err: 'Demande introuvable ou déjà traitée' };
  if (ok) { const x = reverse(ev, r.tx, by); if (x.err) return x; } r.state = ok ? 'ok' : 'no'; r.by2 = by; r.at = now(); return { ok: true, msg: ok ? 'Annulation validée' : 'Demande refusée' };
}
function reqView(ev, r) { const x = cfg(ev).log.find((y) => y.id === r.tx) || {}; return { id: r.id, t: r.t, by: r.by, name: (ev.players[r.pid] || {}).name || '?', op: x.why || '', d: x.d || 0, why: r.why, state: r.state, by2: r.by2 || '' }; }
function stockAlerts(ev) { return ((ev.bar && ev.bar.items) || []).filter((x) => x.stock != null && x.stock <= (x.low || 10)).map((x) => ({ id: x.id, name: x.name, emoji: x.emoji || '', stock: x.stock })); }
function roster(ev) { return allPlayers(ev).filter((p) => !p.kicked).slice(0, 800).map((p) => { ensure(ev, p); return info(p); }); }
function sync(ev, sf, ops) {
  const w = cfg(ev), seen = w.seen || (w.seen = {}), out = []; w.conflicts = w.conflicts || [];
  (Array.isArray(ops) ? ops : []).slice(0, 300).forEach((o) => { const cid = String(o.cid || ''); if (!cid) return; if (seen[cid]) { out.push({ cid, ok: true, dup: true }); return; }
    const r = barAct(ev, sf.key, o.a, o.d); seen[cid] = r.err ? 1 : { ok: true, bal: r.bal, msg: r.msg || '' }; out.push({ cid, ok: !r.err, err: r.err || '', msg: r.msg || '' });
    if (r.err) { w.conflicts.push({ t: now(), by: sf.name, at: o.at || 0, name: ((ev.players[(o.d || {}).pid] || {}).name) || '?', op: o.a + ' ' + JSON.stringify({ id: (o.d || {}).id, qty: (o.d || {}).qty, n: (o.d || {}).n }), err: r.err }); if (w.conflicts.length > 200) w.conflicts.shift(); } });
  const ks = Object.keys(seen); if (ks.length > 3000) ks.slice(0, ks.length - 3000).forEach((k) => delete seen[k]);
  return { ok: true, results: out };
}
function barSnap(ev, key) {
  const w = cfg(ev), sf = auth(ev, key); if (!sf) return null; const b = ev.bar || { items: [] };
  return { kids: !!ev.settings.kids, me: sf.name, create: sf.create === undefined ? !!sf.topup : !!sf.create, manager: !!sf.manager, pending: sf.manager ? w.req.filter((r) => r.state === 'pending').map((r) => reqView(ev, r)) : [], mine: w.req.filter((r) => r.by === sf.name).slice(-5).reverse().map((r) => reqView(ev, r)), ev: { name: ev.name, theme: ev.theme, brand: ev.brand || null }, closed: !!b.closed, cats: (b.cats || []).map((c) => ({ id: c.id, name: c.name, emoji: c.emoji || '', parent: c.parent || '' })), items: (b.items || []).map((x) => ({ id: x.id, cat: x.cat || '', name: x.name, noMinor: !!x.noMinor, emoji: x.emoji || '🍹', jt: itemJt(x, ev), base: baseJt(x), stock: x.stock == null ? null : x.stock, low: x.low || 10 })), happy: happyPct(ev), orders: ordersFor(ev), alerts: stockAlerts(ev), roster: roster(ev), topup: !!sf.topup,
    recent: w.log.filter((x) => x.staff).slice(-12).reverse().map((x) => ({ t: x.t, name: (ev.players[x.pid] || {}).name || '?', d: x.d, why: x.why })) };
}

/* ---------- commandes depuis le téléphone ---------- */
const ords = (ev) => ev.orders || (ev.orders = []);
const ACTIVE = ['new', 'prep', 'ready'];
function ordersFor(ev) { return ords(ev).filter((o) => ACTIVE.includes(o.state)).map((o) => ({ id: o.id, name: o.name, n: o.n, lines: o.lines, total: o.total, state: o.state, t: o.t })); }
function orderAdd(ev, p, d) {
  const w = cfg(ev); if (!w.on) return { err: 'Portefeuille désactivé' }; ensure(ev, p); if (!isOpen(ev, p)) return { err: CLOSED }; if (ev.bar && ev.bar.closed) return { err: '🔒 Le bar est fermé' };
  const mine = ords(ev).filter((o) => o.pid === p.id && ACTIVE.includes(o.state)); if (mine.length >= 3) return { err: '3 commandes en cours maximum' };
  const b = ev.bar || { items: [] }, lines = []; let total = 0;
  (Array.isArray(d.items) ? d.items : []).slice(0, 10).forEach((x) => { const it = b.items.find((y) => y.id === x.id), qty = Math.max(1, Math.min(10, Math.round(+x.qty || 1))); if (!it) return; if (it.noMinor && (p.minor || p.ageU || ev.settings.kids)) return; if (it.stock != null && it.stock < qty) return; const jt = itemJt(it, ev); lines.push({ id: it.id, name: it.name, emoji: it.emoji || '🍹', qty, jt }); total += jt * qty; });
  if (!lines.length) return { err: 'Aucun article disponible dans ta commande' };
  const reserved = mine.reduce((a, o) => a + o.total, 0); if ((p.jt || 0) - reserved < total) return { err: 'Solde insuffisant : ' + (p.jt || 0) + ' jeton(s)' + (reserved ? ' (dont ' + reserved + ' déjà réservés)' : '') + ', il en faut ' + total };
  ords(ev).push({ id: rs(3), pid: p.id, name: p.name, n: p.n, lines, total, state: 'new', t: now() }); if (ords(ev).length > 400) ords(ev).shift(); return { ok: true, msg: 'Commande envoyée au bar 🍹' };
}
function orderCancel(ev, p, d) { const o = ords(ev).find((x) => x.id === d.id && x.pid === p.id); if (!o || o.state !== 'new') return { err: 'Commande déjà prise en charge' }; o.state = 'cancel'; return { ok: true }; }
function orderState(ev, sf, d) {
  const o = ords(ev).find((x) => x.id === d.id); if (!o) return { err: 'Commande introuvable' }; const st = String(d.state || '');
  if (!['prep', 'ready', 'served', 'cancel'].includes(st)) return { err: 'État inconnu' };
  if (st === 'served') {
    const p = ev.players[o.pid]; if (!p) return { err: 'Invité introuvable' }; const b = ev.bar || { items: [] }; let cost = 0;
    for (const l of o.lines) { const it = b.items.find((y) => y.id === l.id); if (!it) return { err: 'Article supprimé : ' + l.name }; if (it.stock != null && it.stock < l.qty) return { err: 'Stock insuffisant : ' + l.name }; cost += itemJt(it, ev) * l.qty; }
    if ((p.jt || 0) < cost) return { err: 'Solde insuffisant : ' + (p.jt || 0) + ' jeton(s), il en faut ' + cost };
    for (const l of o.lines) { const r = barAct(ev, sf.key, 'sell', { pid: o.pid, id: l.id, qty: l.qty }); if (r.err) return r; }
  }
  o.state = st; o.by = sf.name; o.at = now(); return { ok: true };
}
/* une vente ou une recharge porte un numéro unique (cid) : reçue deux fois, elle n'est comptée qu'une fois */
function barDo(ev, key, a, d) {
  const cid = d && String(d.cid || '').slice(0, 60); if (!cid || !auth(ev, key) || !['sell', 'topup'].includes(a)) return barAct(ev, key, a, d);
  const w = cfg(ev), seen = w.seen || (w.seen = {}); if (seen[cid] && seen[cid].ok) return Object.assign({}, seen[cid], { bal: (ev.players[d.pid] || {}).jt || 0, dup: true });
  const r = barAct(ev, key, a, d); if (r.ok) { seen[cid] = { ok: true, bal: r.bal, msg: r.msg || '' }; const ks = Object.keys(seen); if (ks.length > 3000) delete seen[ks[0]]; } return r;
}
function barAct(ev, key, a, d) {
  const w = cfg(ev), sf = auth(ev, key); if (!sf) return { err: 'Accès invalide ou désactivé' }; d = d || {};
  if (a === 'find') return { ok: true, matches: find(ev, d.q) };
  if (a === 'ordState') return orderState(ev, sf, d);
  if (a === 'sync') return sync(ev, sf, d.ops);
  if (a === 'reqOk' || a === 'reqNo') { if (!sf.manager) return { err: 'Réservé aux responsables' }; return decide(ev, d.id, a === 'reqOk', sf.name); }
  if (a === 'person') { if (!(sf.create === undefined ? sf.topup : sf.create)) return { err: 'Création de portefeuille non autorisée pour ton accès' }; return newPerson(ev, d.name, d.minor, 'buvette', sf.name, sf.topup ? d.bal : 0); }
  const p = ev.players[d.pid]; if (!p || p.kicked) return { err: 'Invité inconnu' }; ensure(ev, p);
  if (a === 'open') { if (!(sf.create === undefined ? sf.topup : sf.create)) return { err: 'Création de portefeuille non autorisée pour ton accès' }; const r = openW(ev, p, 'buvette', sf.name); return r; }
  if ((a === 'sell' || a === 'topup') && !isOpen(ev, p)) return { err: CLOSED, closed: true };
  if ((a === 'sell' || a === 'topup') && ev.bar && ev.bar.closed) return { err: '🔒 Le bar est fermé' };
  if (a === 'sell') {
    const b = ev.bar || (ev.bar = { items: [], sales: [], vouchers: [] }), it = b.items.find((x) => x.id === d.id); if (!it) return { err: 'Article inconnu' };
    if (it.noMinor && (p.minor || ev.settings.kids)) return { err: '🔞 Interdit aux mineurs : ' + it.name };
    if (it.noMinor && p.ageU) { if (d.adult !== true) return { err: 'Âge inconnu : vérifie que cette personne est majeure avant de servir ' + it.name + '.', askAge: true }; p.ageU = false; }
    const qty = Math.max(1, Math.min(20, Math.round(+d.qty || 1))), cost = itemJt(it, ev) * qty; if (it.stock != null && it.stock < qty) return { err: it.stock <= 0 ? '❌ ' + it.name + ' : épuisé' : 'Plus que ' + it.stock + ' ' + it.name, stock: it.stock }; if (p.jt < cost) return { err: 'Solde insuffisant : ' + p.jt + ' jeton(s), il en faut ' + cost, bal: p.jt };
    if (it.stock != null) it.stock -= qty; p.jt -= cost; const tx = addLog(ev, p, -cost, qty + ' × ' + it.name, 'buvette', it.id, sf.name); b.sales.push({ id: rs(3), tx, t: now(), item: it.id, name: it.name, price: it.price, qty, pay: 'jetons', pid: p.id, jt: cost, by: sf.name }); if (b.sales.length > 5000) b.sales.shift();
    return { ok: true, bal: p.jt, msg: qty + ' × ' + it.name + ' (−' + cost + ')' };
  }
  if (a === 'topup') { if (!sf.topup) return { err: 'Recharge non autorisée pour ton accès' }; const r = credit(ev, p, Math.abs(+d.n || 0), 'Recharge à la buvette', 'buvette'); if (!r.err) w.log[w.log.length - 1].staff = sf.name; return r.err ? r : { ok: true, bal: r.bal, msg: '+' + Math.abs(+d.n) + ' jeton(s)' }; }
  if (a === 'ops') return { ok: true, ops: w.log.filter((x) => x.pid === p.id && x.staff && !x.undone && !x.cancel).slice(-6).reverse().map((x) => ({ id: x.id, t: x.t, d: x.d, why: x.why, pending: w.req.some((r) => r.tx === x.id && r.state === 'pending') })) };
  if (a === 'undo') { if (!sf.manager) return { err: 'Seul un responsable peut annuler directement : fais une demande d\'annulation.' }; return reverse(ev, d.tx, sf.name, p.id); }
  if (a === 'reqUndo') { const x = w.log.find((y) => y.id === d.tx && y.pid === p.id && y.staff && !y.undone && !y.cancel); if (!x) return { err: 'Opération introuvable' }; if (w.req.some((r) => r.tx === x.id && r.state === 'pending')) return { err: 'Une demande est déjà en attente pour cette opération' }; w.req.push({ id: rs(4), t: now(), tx: x.id, pid: p.id, by: sf.name, why: String(d.why || '').slice(0, 80), state: 'pending' }); if (w.req.length > 300) w.req.shift(); return { ok: true, msg: 'Demande envoyée au responsable' }; }
  return { err: 'Action inconnue' };
}
/* ----- animateur ----- */
function host(ev, a, d) {
  const w = cfg(ev); d = d || {};
  if (a === 'wallet.set') { if ('on' in d) w.on = !!d.on; if ('start' in d) w.start = Math.max(0, Math.min(1000, Math.round(+d.start || 0))); if ('barTopup' in d) w.barTopup = !!d.barTopup; if ('manual' in d) { w.manual = !!d.manual; allPlayers(ev).forEach((p) => { if (p.jt != null && p.wOpen == null) p.wOpen = true; }); } return { ok: true }; }
  if (a === 'wallet.delPerson') { const p = ev.players[d.pid]; if (!p) return { err: 'Personne inconnue' }; delete ev.players[p.id]; w.log = w.log.filter((x) => x.pid !== p.id); w.req = w.req.filter((r) => r.pid !== p.id); if (ev.bar && ev.bar.sales) ev.bar.sales = ev.bar.sales.filter((x) => x.pid !== p.id); return { ok: true, msg: p.name + ' supprimé(e)' }; }
  if (a === 'wallet.reset') { const bal = !!d.balances; w.log = []; w.req = []; w.conflicts = []; w.seen = {}; if (ev.bar) { ev.bar.sales = []; } allPlayers(ev).forEach((p) => { p.jtBase = 0; p.jtTop = 0; if (bal) p.jt = 0; }); return { ok: true, msg: bal ? 'Buvette remise à zéro (soldes inclus)' : 'Ventes et historique remis à zéro (soldes conservés)' }; }
  if (a === 'wallet.person') return newPerson(ev, d.name, d.minor, 'animateur', '', d.bal);
  if (a === 'wallet.open') { const p = ev.players[d.pid]; if (!p) return { err: 'Invité inconnu' }; return openW(ev, p, 'animateur'); }
  if (a === 'wallet.openAll') { let n = 0; allPlayers(ev).filter((p) => !p.kicked).forEach((p) => { ensure(ev, p); if (p.wOpen === false) { openW(ev, p, 'animateur'); n++; } }); return { ok: true, n }; }
  if (a === 'wallet.staffAdd') { const name = String(d.name || '').trim().slice(0, 30); if (!name) return { err: 'Donne un nom à cet accès (ex : Marie – bar 1)' }; if (w.staff.length >= 20) return { err: '20 accès maximum' }; w.staff.push({ id: rs(3), name, key: rs(14), topup: d.topup !== false, create: d.create !== undefined ? !!d.create : d.topup !== false, manager: !!d.manager, on: true }); return { ok: true }; }
  if (a === 'wallet.staffDel') { w.staff = w.staff.filter((s) => s.id !== d.id); return { ok: true }; }
  if (a === 'wallet.staffKey') { const s = w.staff.find((x) => x.id === d.id); if (!s) return { err: 'Inconnu' }; s.key = rs(14); return { ok: true }; }
  if (a === 'wallet.staffSet') { const s = w.staff.find((x) => x.id === d.id); if (!s) return { err: 'Inconnu' }; if ('topup' in d) s.topup = !!d.topup; if ('create' in d) s.create = !!d.create; if ('manager' in d) s.manager = !!d.manager; if ('on' in d) s.on = !!d.on; if (d.name) s.name = String(d.name).slice(0, 30); return { ok: true }; }
  if (a === 'wallet.credit') { const p = ev.players[d.pid]; if (!p) return { err: 'Invité inconnu' }; ensure(ev, p); if (p.wOpen === false && cfg(ev).manual) openW(ev, p, 'animateur'); return credit(ev, p, d.n, d.why || 'Crédit par l\'animateur', 'animateur'); }
  if (a === 'wallet.reqOk' || a === 'wallet.reqNo') return decide(ev, d.id, a === 'wallet.reqOk', 'animateur');
  if (a === 'wallet.settle' || a === 'wallet.settleAll') { const how = d.how === 'donate' ? 'donate' : 'refund'; const list = a === 'wallet.settle' ? [ev.players[d.pid]].filter(Boolean) : allPlayers(ev).filter((p) => p.jt > 0); let n = 0, tot = 0; list.forEach((p) => { ensure(ev, p); if (p.jt <= 0) return; const j = p.jt; p.jt = 0; addLog(ev, p, -j, how === 'donate' ? 'Don des jetons restants' : 'Jetons remboursés', 'animateur'); w.log[w.log.length - 1].cancel = true; (w.settled || (w.settled = {}))[p.id] = { how, n: j, t: now() }; n++; tot += j; }); return { ok: true, n, tot }; }
  if (a === 'wallet.clearConflicts') { w.conflicts = []; return { ok: true }; }
  if (a === 'wallet.creditAll') { const n = Math.round(+d.n || 0); if (!n) return { err: 'Nombre invalide' }; allPlayers(ev).filter((p) => !p.kicked).forEach((p) => { ensure(ev, p); if (isOpen(ev, p) && p.jt + n >= 0) { p.jt += n; addLog(ev, p, n, d.why || 'Crédit pour tous', 'animateur'); } }); return { ok: true }; }
  return { err: 'Action inconnue' };
}
function closing(ev) {
  const w = cfg(ev), by = {}, ensureS = (n) => by[n] || (by[n] = { name: n, sales: 0, qty: 0, jt: 0, topups: 0, topupJt: 0, undone: 0 });
  w.staff.forEach((s) => ensureS(s.name)); const undone = new Set(w.log.filter((x) => x.undone).map((x) => x.id));
  w.log.forEach((x) => { if (!x.staff || x.cancel) return; const s = ensureS(x.staff); if (undone.has(x.id)) { s.undone++; return; } if (x.item && x.d < 0) { s.sales++; s.jt += -x.d; } else if (x.d > 0) { s.topups++; s.topupJt += x.d; } });
  const items = {}; ((ev.bar && ev.bar.sales) || []).filter((x) => x.pay === 'jetons').forEach((x) => { const k = x.name; items[k] = items[k] || { name: k, qty: 0, jt: 0 }; items[k].qty += x.qty; items[k].jt += x.jt || 0; }); Object.values(by).forEach((s) => { s.qty = ((ev.bar && ev.bar.sales) || []).filter((x) => x.by === s.name && x.pay === 'jetons').reduce((a, x) => a + x.qty, 0); });
  const left = allPlayers(ev).filter((p) => (p.jt || 0) > 0).map((p) => ({ id: p.id, name: p.name, n: p.n, bal: p.jt })).sort((a, b) => b.bal - a.bal), done = w.settled || {};
  return { staff: Object.values(by), items: Object.values(items), stock: ((ev.bar && ev.bar.items) || []).filter((x) => x.stock != null).map((x) => ({ name: x.name, stock: x.stock })), left, settled: Object.keys(done).length, settledJt: Object.values(done).reduce((a, x) => a + x.n, 0), donated: Object.values(done).filter((x) => x.how === 'donate').reduce((a, x) => a + x.n, 0), refunded: Object.values(done).filter((x) => x.how === 'refund').reduce((a, x) => a + x.n, 0) };
}
function hostData(ev) {
  const w = cfg(ev), ps = allPlayers(ev).filter((p) => !p.kicked); ps.forEach((p) => ensure(ev, p));
  const spent = w.log.filter((x) => x.item && x.d < 0 && !x.undone).reduce((a, x) => a - x.d, 0), given = w.log.filter((x) => x.d > 0).reduce((a, x) => a + x.d, 0);
  const sales = (ev.bar && ev.bar.sales) || []; return { on: w.on, start: w.start, manual: !!w.manual, staff: w.staff.map((s) => ({ id: s.id, name: s.name, key: s.key, topup: !!s.topup, create: s.create === undefined ? !!s.topup : !!s.create, manager: !!s.manager, on: s.on !== false, n: sales.filter((x) => x.by === s.name && x.pay === 'jetons').reduce((a, x) => a + x.qty, 0), jt: sales.filter((x) => x.by === s.name && x.pay === 'jetons').reduce((a, x) => a + x.jt, 0) })), closing: closing(ev), conflicts: (w.conflicts || []).slice(-20).reverse(), alerts: stockAlerts(ev), reqs: w.req.filter((r) => r.state === 'pending').map((r) => reqView(ev, r)), spent, given, left: ps.reduce((a, p) => a + (p.jt || 0), 0), players: ps.map(info), log: w.log.slice(-40).reverse().map((x) => ({ t: x.t, name: (ev.players[x.pid] || {}).name || '?', d: x.d, why: x.why })) };
}
function playerView(ev, p) {
  const w = cfg(ev); if (!w.on) return null; ensure(ev, p); const bi = (ev.bar && ev.bar.items) || []; return { open: isOpen(ev, p), bal: p.jt || 0, wid: p.wid, happy: happyPct(ev), barClosed: !!(ev.bar && ev.bar.closed), menu: bi.filter((x) => !(x.noMinor && (p.minor || p.ageU))).map((x) => ({ id: x.id, name: x.name, emoji: x.emoji || '🍹', jt: itemJt(x, ev), base: baseJt(x), out: x.stock != null && x.stock <= 0, left: x.stock != null && x.stock <= (x.low || 10) ? x.stock : null })), orders: ords(ev).filter((o) => o.pid === p.id).slice(-4).reverse().map((o) => ({ id: o.id, lines: o.lines, total: o.total, state: o.state })), hist: w.log.filter((x) => x.pid === p.id).slice(-8).reverse().map((x) => ({ t: x.t, d: x.d, why: x.why })) };
}
module.exports = { open: openW, ensure, credit, find, barSnap, barAct: barDo, host, hostData, playerView, cfg, orderAdd, orderCancel, happyPct, itemJt, baseJt };
