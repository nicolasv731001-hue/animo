/* Animo — régie : Jour J, planning, répétition, notifications, buvette, morceaux, stats, stockage */
(function () {
  'use strict';
  const { H, el, btn, input, select, check, area, field, modal, copy, filePick, D } = window._H;
  const V = window._V, SNAP = () => window._H.SNAP, CODE = () => window._H.CODE, ro = () => window._H.ro(), { sect, row } = window._H;
  const X = () => (SNAP().host.x || {});
  const toMin = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? +m[1] * 60 + +m[2] : null; };
  const fmt = (x) => { x = ((Math.round(x) % 1440) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

  /* ---------- planning ---------- */
  function planCalc() {
    const S = SNAP(), h = S.host, x = X(), st = toMin(x.startAt); if (st == null) return null;
    let acc = st; const items = h.program.filter((p) => p.on).map((p) => { const mins = (x.mins || {})[p.id] || 8, o = { id: p.id, title: p.title, kind: p.kind, key: p.key, done: p.done, cur: p.cur, mins, at: acc }; acc += mins; return o; });
    const cur = items.find((i) => i.cur), nxt = items.find((i) => !i.done && !i.cur), n = nowMin();
    let delay = null, label = '';
    if (cur && S.curInfo && S.curInfo.since) { const sinceLocal = new Date(S.curInfo.since - (window.A.off || 0)); delay = sinceLocal.getHours() * 60 + sinceLocal.getMinutes() - cur.at; label = cur.title; }
    else if (nxt) { delay = n - nxt.at; label = nxt.title; }
    const remaining = items.filter((i) => !i.done && !i.cur).reduce((a, i) => a + i.mins, 0) + (cur ? Math.max(0, cur.at + cur.mins + (delay || 0) - n) : 0);
    return { items, delay, label, end: n + remaining, endPlanned: acc, nxt, cur };
  }
  function planBanner() {
    const p = planCalc(); if (!p) return null; const c = el('div', 'card'); c.style.cssText = 'display:flex;gap:1em;align-items:center;flex-wrap:wrap;margin-bottom:.8em';
    const d = p.delay == null ? 0 : p.delay, txt = d > 1 ? '⏰ Retard : ' + d + ' min' : d < -1 ? '✅ En avance de ' + (-d) + ' min' : '✅ Dans les temps';
    const b = el('b', null, txt); b.style.fontSize = '1.4em'; c.append(b, el('span', 'small muted', 'Fin prévue ' + fmt(p.endPlanned) + ' · fin estimée ' + fmt(p.end) + (p.nxt ? ' · prochain : ' + p.nxt.title + ' à ' + fmt(p.nxt.at) : '')));
    if (!ro()) c.appendChild(btn('⏱ Recaler le planning sur maintenant', () => H('plan.rebase', { nowMin: nowMin() }), 'ghost sm')); return c;
  }
  function planEditor() {
    const p0 = planCalc(); const x = X(), box = el('div'), st = input('pst', '', { type: 'time', v: x.startAt || '' });
    st.onchange = () => H('plan.set', { startAt: st.value });
    box.appendChild(row(field('Heure de début de la soirée (enregistrée dès que tu la changes)', st), btn('💾 Enregistrer', () => H('plan.set', { startAt: st.value })), btn('⏱ Démarrer maintenant', () => { if (confirm('Caler le planning pour que le prochain jeu démarre à ' + fmt(nowMin()) + ' (heure de ton appareil) ?')) H('plan.rebase', { nowMin: nowMin() }); }, 'ghost sm')));
    if (!x.startAt) box.appendChild(el('div', 'small muted', 'Aucune heure de début : renseigne-la pour voir les horaires prévus.'));
    else box.appendChild(el('div', 'small muted', 'Début enregistré : ' + x.startAt + ' · fin prévue ' + (p0 ? fmt(p0.endPlanned) : '')));
    const p = planCalc(); const list = el('div');
    (SNAP().host.program || []).forEach((it) => { const mins = (x.mins || {})[it.id] || 8, pi = p && p.items.find((i) => i.id === it.id); const m = el('input'); m.type = 'number'; m.min = 1; m.max = 180; m.value = mins; m.style.width = '5em'; m.onchange = () => H('plan.mins', { id: it.id, mins: +m.value });
      list.appendChild(row(el('span', null, (pi ? fmt(pi.at) : '--:--') + '  ' + it.title + (it.on ? '' : ' (désactivé)')), m, el('span', 'small muted', 'min'))); });
    box.appendChild(list); return sect('⏰ Planning de la soirée', box, el('div', 'small muted', 'Donne une durée à chaque jeu : l\'heure prévue et le retard s\'affichent en direct et dans l\'onglet Jour J.'));
  }

  /* ---------- stockage ---------- */
  let STO = null; (async () => { try { STO = await A.api('/api/storage'); window._STO = STO; window._H.paint(true); } catch (e) { /* */ } })();
  const stoBanner = () => null; /* état du stockage : petit voyant dans le bandeau du haut (host10) */

  /* ---------- Direct : bandeaux + morceaux ---------- */
  const live0 = V.live;
  V.live = (root) => {
    live0(root); const pb = planBanner(), sb = stoBanner(); const fr = root.firstChild;
    [sb, pb].forEach((n) => { if (n) root.insertBefore(n, fr); });
    const tr = (X().tracks || []); if (tr.length) { const b = el('div', 'btnrow'); tr.forEach((t) => b.appendChild(btn('▶ ' + t.name, () => H('bcast', { kind: 'sound', src: t.src, to: 'screen' }), 'ghost sm'))); root.appendChild(sect('🎶 Mes morceaux (diffusés sur l\'écran)', b)); }
    const pu = el('div'), tt = input('pt', 'Titre (ex : Le quiz commence !)'), tb = input('pb', 'Message de la notification'), to = select('pto', [['offline', 'Téléphones fermés / hors appli'], ['all', 'Tous les inscrits aux notifications']], { v: 'offline' });
    pu.append(el('div', 'small muted', (X().pushSubs || 0) + ' invité(s) ont activé les notifications.'), tt, tb, row(to, btn('🔔 Envoyer', async () => { const r = await H('push.send', { title: tt.value, body: tb.value, to: to.value }); A.toast(r.n + ' notification(s) envoyée(s)'); D.pb = ''; })));
    root.appendChild(sect('🔔 Notification (même téléphone fermé)', pu));
  };
  const prog0 = V.prog;
  V.prog = (root) => {
    prog0(root); if (ro()) return;
    const tl = el('div'), tr = X().tracks || [];
    tr.forEach((t) => { const a = el('audio'); a.controls = true; a.src = t.src; a.style.height = '2.2em'; const nm = el('input'); nm.value = t.name; nm.onchange = () => H('trk.rename', { id: t.id, name: nm.value }); nm.style.flex = 1; tl.appendChild(row(nm, a, btn('📺', () => H('bcast', { kind: 'sound', src: t.src, to: 'screen' }), 'ghost sm'), btn('🗑', () => H('trk.del', { id: t.id }), 'ghost sm'))); });
    const f = el('input'); f.type = 'file'; f.accept = 'audio/*'; f.multiple = true; f.hidden = true; const up = btn('➕ Ajouter des morceaux', () => f.click());
    f.onchange = async () => { for (const file of f.files) { try { up.textContent = '…' + file.name; const r = await A.upload(file, { kind: 'host', e: CODE() }); await H('trk.add', { src: r.src, name: file.name }); } catch (e) { A.toast(e.message); } } up.textContent = '➕ Ajouter des morceaux'; };
    root.appendChild(sect('🎵 Bibliothèque de morceaux (' + tr.length + ')', tl, row(up, f), el('div', 'small muted', 'Sélectionnables dans les jeux musicaux (champ audio) et diffusables sur l\'écran depuis l\'onglet Direct.')));
    root.appendChild(planEditor());
  };

  /* ---------- Réglages : répétition, notifications, stockage ---------- */
  const setup0 = V.setup;
  V.setup = (root) => {
    setup0(root); const x = X(), st = SNAP().host.settings;
    const sb = stoBanner(); if (sb) root.insertBefore(sb, root.firstChild);
    const rb = el('div'); rb.append(el('div', 'small muted', 'Ajoute de faux joueurs, lance n\'importe quel jeu depuis l\'onglet Direct : ils répondent tout seuls. Ouvre l\'écran projeté et ton téléphone pour vérifier le rendu. Les points des faux joueurs sont effacés en fin de répétition.'),
      row(btn('+10 faux joueurs', () => H('bots.add', { n: 10 })), btn('+50', () => H('bots.add', { n: 50 }), 'ghost'), btn('+150', () => H('bots.add', { n: 150 }), 'ghost')), el('div', 'big', '🤖 ' + (x.bots || 0) + ' faux joueur(s)'),
      row(btn('Retirer les faux joueurs', () => H('bots.clear'), 'ghost sm'), btn('🧹 Fin de répétition (remet tout à zéro)', () => { if (confirm('Supprimer les faux joueurs, remettre les scores à 0 et tous les jeux « à faire » ?')) H('rehearsal.end'); }, 'danger sm')));
    root.appendChild(sect('🧪 Mode répétition', rb));
    const nb = el('div'); nb.append(check('pa', 'Prévenir automatiquement quand un jeu démarre (aux téléphones fermés)', { v: st.pushAuto !== false, on: (v) => H('settings', { patch: { pushAuto: v } }) }), el('div', 'small muted', (x.pushSubs || 0) + ' invité(s) ont activé les notifications. Sur iPhone, ils doivent d\'abord ajouter la page à l\'écran d\'accueil. Envoi manuel : onglet Direct.'));
    root.appendChild(sect('🔔 Notifications push', nb));
    if (STO) root.appendChild(sect('💾 Stockage', el('div', null, 'Dossier : ' + STO.dataDir + ' · disque permanent : ' + (STO.mounted ? 'oui ✅' : 'non') + ' · sauvegarde GitHub : ' + (STO.gh ? 'oui ✅' : 'non')), el('div', 'small muted', STO.mediaCount + ' média(s), ' + Math.round(STO.mediaBytes / 1024) + ' Ko, ' + STO.mediaSaved + ' sauvegardé(s) sur GitHub.')));
    if (!ro()) root.appendChild(sect('📱 Télécommande', el('div', 'small muted', 'Ouvre cette adresse sur ton téléphone (connecte-toi avec ton compte) pour piloter en circulant dans la salle :'), row(el('code', null, location.origin + '/host.html?e=' + CODE() + '&tab=jj'), btn('Copier', () => copy(location.origin + '/host.html?e=' + CODE() + '&tab=jj'), 'ghost sm'))));
  };

  /* ---------- Jour J ---------- */
  V.jj = (root) => {
    const S = SNAP(), h = S.host, cur = S.curInfo, box = el('div'); box.style.cssText = 'max-width:46em;margin:0 auto;display:grid;gap:.8em';
    const sb = stoBanner(); if (sb) box.appendChild(sb); const pb = planBanner(); if (pb) box.appendChild(pb);
    const nx = (h.program || []).find((p) => p.on && !p.done && !p.cur);
    const big = (label, fn, cls) => { const b = btn(label, fn, cls || 'ok'); b.style.cssText = 'font-size:1.6em;padding:1em;width:100%'; return b; };
    const c = el('div', 'card'); c.appendChild(el('div', 'big', cur ? cur.emoji + ' ' + cur.title : 'Aucun jeu en cours')); if (cur) c.appendChild(el('div', 'small muted', 'Phase : ' + cur.phase + (h.info && h.info.n != null ? ' · ' + h.info.n + ' réponse(s)' : '')));
    box.appendChild(c);
    (h.controls || []).forEach((k) => box.appendChild(big(k.l, () => H('g', { a: k.a, d: k.d }), k.primary ? 'ok' : 'ghost')));
    box.appendChild(big(nx ? '⏭ Suivant : ' + nx.title : '⏭ Suivant (fin du programme)', () => H('next'), 'ok'));
    if (cur) box.appendChild(row(btn('⏹ Arrêter ce jeu', () => H('stop'), 'ghost'), btn(h.auto ? '🤖 Auto : ON' : '🤖 Auto : OFF', () => H('auto', { on: !h.auto }), h.auto ? '' : 'ghost')));
    const em = el('div', 'btnrow'); ['🎉', '❤️', '🔥', '👏', '🥳', '😂'].forEach((e) => em.appendChild(btn(e, () => H('emoji', { e, n: 10 }), 'ghost'))); box.appendChild(sect('Emojis', em));
    const msg = input('jjm', 'Message à tout le monde…'); box.appendChild(row(msg, btn('📣 Envoyer', () => { if (msg.value.trim()) { H('bcast', { kind: 'message', text: msg.value, to: 'all', secs: 8, style: 'info' }); D.jjm = ''; msg.value = ''; } })));
    const T = h.ticker || {}; box.appendChild(row(btn(T.on ? '⏹ Couper le bandeau' : '▶ Lancer le bandeau', () => H('ticker', { on: !T.on, text: T.text || 'Bienvenue !' }), 'ghost'), btn('🏆 Classement', () => H('lobby', { mode: 'ranking' }), 'ghost'), btn('👥 Salle', () => H('lobby', { mode: 'join' }), 'ghost')));
    box.appendChild(el('div', 'small muted', '⌨️ Raccourcis : Espace = action principale · N = suivant · S = arrêter · E = emojis 🎉 · R = classement · A = auto'));
    root.appendChild(box);
  };
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target; if (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || document.querySelector('.modal') || !SNAP()) return;
    const h = SNAP().host; if (!h) return; const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); const c = (h.controls || []).find((x) => x.primary); if (c) H('g', { a: c.a, d: c.d }); else H('next'); }
    else if (k === 'n') H('next'); else if (k === 's') H('stop'); else if (k === 'e') H('emoji', { e: '🎉', n: 12 }); else if (k === 'r') H('lobby', { mode: 'ranking' }); else if (k === 'a') H('auto', { on: !h.auto });
  });

  /* ---------- Buvette ---------- */
  V.bar = (root) => {
    const b = X().bar || { items: [], sales: [], vouchers: [] }, tot = (s) => s.filter((x) => x.pay === 'cash').reduce((a, x) => a + x.qty * x.price, 0);
    const grid = el('div'); grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(10em,1fr));gap:.6em';
    b.items.forEach((it) => { const n = b.sales.filter((s) => s.item === it.id).reduce((a, s) => a + s.qty, 0), c = el('div', 'card'); c.append(el('div', 'big', (it.emoji || '🍹') + ' ' + it.name + (it.noMinor ? ' 🔞' : '')), el('div', 'muted', it.price.toFixed(2) + ' · 🪙 ' + (it.jt == null ? 1 : it.jt) + ' jeton(s) · vendus : ' + n + (it.stock != null ? ' · 📦 stock : ' + it.stock + (it.stock <= 0 ? ' (ÉPUISÉ)' : it.stock <= (it.low == null ? 10 : it.low) ? ' ⚠️' : '') : '')), row(btn('+1', () => H('bar.sell', { id: it.id, qty: 1 }), 'ok'), btn('Bon', () => H('bar.sell', { id: it.id, qty: 1, pay: 'bon' }), 'ghost sm'), btn('✏️', () => { const nm = prompt('Nom', it.name); if (nm == null) return; const pr = prompt('Prix', it.price); const jt = prompt('Prix en jetons', it.jt == null ? 1 : it.jt); const sk = prompt('Stock (vide = illimité)', it.stock == null ? '' : it.stock); if (sk == null) return; const nmr = confirm('🔞 « ' + it.name + ' » : interdit aux mineurs ?\nOK = oui, interdit aux mineurs · Annuler = ouvert à tous'); H('bar.item', { id: it.id, name: nm, price: pr, jt, emoji: it.emoji, stock: sk, noMinor: nmr }); }, 'ghost sm'), btn('📦 +stock', () => { const n = prompt('Ajouter combien en stock ?', '12'); if (n) H('bar.restock', { id: it.id, n: +n }); }, 'ghost sm'), btn('🗑', () => { if (confirm('Supprimer ' + it.name + ' ?')) H('bar.itemDel', { id: it.id }); }, 'ghost sm'))); grid.appendChild(c); });
    if (!b.items.length) grid.appendChild(el('div', 'muted', 'Ajoute tes articles (boissons, snacks…).'));
    root.appendChild(sect('🍹 Caisse — total encaissé : ' + tot(b.sales).toFixed(2) + ' · ' + b.sales.reduce((a, s) => a + s.qty, 0) + ' vente(s)', grid, row(btn('↩ Annuler la dernière vente', () => H('bar.undo'), 'ghost sm'), btn('📥 Ventes (CSV)', () => { const q = (s) => '"' + String(s).replace(/"/g, '""') + '"', csv = '﻿Heure;Article;Qté;Prix;Paiement\n' + b.sales.map((s) => [new Date(s.t).toLocaleTimeString('fr-FR'), s.name, s.qty, s.price, s.pay].map(q).join(';')).join('\n'), a = el('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'buvette-' + CODE() + '.csv'; a.click(); }, 'ghost sm'))));
    const nm = input('bn', 'Article (ex : Bière)'), pr = input('bp', 'Prix', { type: 'number', min: 0, step: 0.5 }), jt = input('bj', 'Jetons', { type: 'number', min: 0, v: 1 }), em = input('be', 'Emoji', { v: '🍺' }), sk = input('bk', 'Stock (vide = illimité)', { type: 'number', min: 0 }), nm18 = check('bn18', '🔞 Interdit aux mineurs', { v: false }); em.style.width = '5em';
    root.appendChild(sect('➕ Nouvel article', row(em, nm, pr, jt, sk, btn('Ajouter', async () => { await H('bar.item', { name: nm.value, price: pr.value, jt: jt.value, emoji: em.value, stock: sk.value, noMinor: !!D.bn18 }); D.bn = D.bp = D.bk = ''; }))), nm18);
    const vl = input('vl', 'Libellé (ex : 1 boisson offerte)', { v: 'Une boisson offerte' }), vn = input('vn', 'Nombre', { type: 'number', min: 1, max: 200, v: 10 }), rd = input('vr', 'Code du bon à valider'), vs = el('div');
    const free = b.vouchers.filter((v) => !v.used);
    vs.append(row(vl, vn, btn('Créer des bons', async () => { const r = await H('bar.vouchers', { label: vl.value, n: +vn.value }); A.toast(r.made.length + ' bons créés'); })), row(rd, btn('✔ Valider le bon', async () => { try { const r = await H('bar.redeem', { code: rd.value }); A.toast('✔ ' + r.label); D.vr = ''; rd.value = ''; } catch (e) { /* toast déjà affiché */ } }, 'ok')),
      el('div', 'small muted', free.length + ' bon(s) disponible(s) · ' + (b.vouchers.length - free.length) + ' utilisé(s)'), btn('🖨 Imprimer les bons disponibles (avec QR)', () => printVouchers(free), 'ghost sm'));
    root.appendChild(sect('🎟 Bons', vs));
  };
  function printVouchers(list) {
    if (!list.length) { A.toast('Aucun bon disponible'); return; } const w = window.open('', '_blank'); const cells = list.map((v) => { const d = el('div'); A.qr(d, v.code); return '<div class="b"><div class="q">' + d.innerHTML + '</div><b>' + v.label.replace(/</g, '') + '</b><br><code>' + v.code + '</code></div>'; }).join('');
    w.document.write('<!doctype html><meta charset="utf-8"><title>Bons</title><style>body{font-family:sans-serif}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.b{border:1px dashed #000;padding:8px;text-align:center;page-break-inside:avoid}.q{width:90px;margin:auto}.q svg,.q canvas,.q img{width:90px;height:90px}</style><div class="g">' + cells + '</div><script>setTimeout(function(){print()},400)<\/script>'); w.document.close();
  }

  /* ---------- Résultats : stats de soirée ---------- */
  const res0 = V.res;
  V.res = (root) => {
    res0(root); const s = X().stats; if (!s) return; const t = el('div');
    t.append(el('div', 'big', '👥 ' + s.players + ' joueurs · 🎮 ' + s.games + ' jeux joués · participation moyenne ' + s.avgPart + '%'), el('div', 'small muted', (s.best ? 'Jeu le plus suivi : ' + s.best + ' · ' : '') + (s.longest ? 'plus long : ' + s.longest + ' · ' : '') + s.reacts + ' réactions · ' + s.photos + ' photos' + (s.bar ? ' · buvette ' + s.bar.sales + ' ventes (' + s.bar.total.toFixed(2) + ')' : '')));
    s.rows.forEach((r) => { const bar = el('div'); bar.style.cssText = 'height:.5em;border-radius:1em;background:linear-gradient(90deg,var(--ac) ' + r.part + '%,var(--line) ' + r.part + '%)'; t.appendChild(el('div', null, [el('div', 'row sb', [el('span', null, r.emoji + ' ' + r.title), el('span', 'small muted', r.part + '% (' + r.actors + '/' + r.online + ') · ' + Math.round(r.secs / 60) + ' min')]), bar])); });
    const bd = X().badges || {}, pl = SNAP().host.players, bl = el('div'); pl.forEach((p) => { if (bd[p.id]) bl.appendChild(el('div', null, p.av + ' ' + p.name + ' : ' + bd[p.id].join(' · '))); });
    root.appendChild(sect('📈 Statistiques de la soirée', t)); if (bl.childNodes.length) root.appendChild(sect('🏅 Badges', bl));
  };

  // envoie le fuseau horaire du navigateur de l'animateur (alertes de match à l'heure locale)
  setTimeout(() => { try { H('tz.set', { off: new Date().getTimezoneOffset() }); } catch (e) { /* */ } }, 1500);
})();
