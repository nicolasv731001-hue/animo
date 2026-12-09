/* Animo — régie : Jour J, planning, répétition, notifications, buvette, morceaux, stats, stockage */
(function () {
  'use strict';
  const { H, el, btn, input, select, check, area, field, modal, copy, filePick, D } = window._H;
  const V = window._V, SNAP = () => window._H.SNAP, CODE = () => window._H.CODE, ro = () => window._H.ro(), { sect, row } = window._H;
  const X = () => (SNAP().host.x || {});
  const toMin = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? +m[1] * 60 + +m[2] : null; };
  const fmt = (x) => { x = ((Math.round(x) % 1440) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
  const fmtS = (x) => { x = ((Math.round(x * 60) % 86400) + 86400) % 86400; return String(Math.floor(x / 3600)).padStart(2, '0') + ':' + String(Math.floor(x % 3600 / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
  const dS = (m) => { const s = Math.round(m * 60), h = Math.floor(s / 3600), mi = Math.floor(s % 3600 / 60), se = s % 60; return (h ? h + ' h ' : '') + (h || mi ? mi + ' min ' : '') + se + ' s'; };
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };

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
    const d = p.delay == null ? 0 : p.delay, ds = Math.round(d * 60), mmss = (s) => { s = Math.abs(s); return Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s'; };
    const txt = ds > 60 ? '⏰ Retard : ' + mmss(ds) : ds < -60 ? '✅ En avance de ' + mmss(ds) : '✅ Dans les temps';
    const b = el('b', null, txt); b.style.fontSize = '1.4em'; c.append(b, el('span', 'small muted', 'Fin prévue ' + fmtS(p.endPlanned) + ' · fin estimée ' + fmtS(p.end) + (p.nxt ? ' · prochain : ' + p.nxt.title + ' à ' + fmtS(p.nxt.at + Math.max(0, d)) : '')));
    if (!ro() && ds > 60) c.appendChild(btn('⚖️ Rattraper ' + mmss(ds), async () => { const r = await H('plan.catchup', { secs: ds }); if (r && r.lines) A.toast(r.lines.length ? 'Rattrapé ' + mmss(r.saved) + ' réparti sur ' + r.lines.length + ' élément(s)' + (r.left ? ' — il reste ' + mmss(r.left) + ' à rattraper (rien d\'autre à raccourcir)' : '') : 'Rien à raccourcir : aucune pause ni moment libre à venir'); }, ''));
    if (!ro()) c.appendChild(btn('⏱ Recaler le planning sur maintenant', () => H('plan.rebase', { nowMin: nowMin() }), 'ghost sm'));
    // alerte avant un moment libre
    const nx = p.nxt, def = nx && (SNAP().host.program || []).find((q) => q.id === nx.id);
    if (nx && def && def.kind === 'anim' && def.key === 'slot') { const lead = def.alertMin != null ? def.alertMin : 2, left = Math.round((nx.at + Math.max(0, d) - nowMin()) * 60);
      if (lead > 0 && left > 0 && left <= lead * 60) { const al = el('div'); al.style.cssText = 'flex-basis:100%;background:#f59e0b;color:#111;font-weight:700;border-radius:.6em;padding:.5em .8em'; al.textContent = '🔔 ' + def.title + ' dans ' + mmss(left) + ' — préviens la personne !'; c.appendChild(al); if (window._alertKey !== nx.id) { window._alertKey = nx.id; try { A.sound && A.sound('ding'); } catch (e) { /* */ } } } }
    return c;
  }
  /* déroulé imprimable (PDF) : fenêtre à imprimer / enregistrer en PDF */
  function exportPlan() {
    const p = planCalc(), x = X(), prog = SNAP().host.program || [], ev = window._H.EVD || {}, esc = (s) => String(s == null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    if (!p) { A.toast('Renseigne d\'abord l\'heure de début du planning'); return; }
    const rows = p.items.map((i) => { const it = prog.find((q) => q.id === i.id) || {}, kind = it.kind === 'anim' && (it.key === 'slot' || it.key === 'break') ? 'Moment libre' : it.kind === 'anim' ? 'Animation' : 'Jeu', note = ((x.minsTxt || {})[i.id] || ''); return '<tr><td class=h>' + fmtS(i.at) + '</td><td class=h>' + fmtS(i.at + i.mins) + '</td><td>' + dS(i.mins) + '</td><td><b>' + esc((it.emoji || '') + ' ' + i.title) + '</b></td><td>' + kind + '</td><td class=n>' + esc(note) + '</td></tr>'; }).join('');
    const w = window.open('', '_blank'); if (!w) { A.toast('Autorise les fenêtres pop-up pour exporter'); return; }
    w.document.write('<!doctype html><meta charset=utf-8><title>Déroulé - ' + esc(ev.name || 'Soirée') + '</title><style>body{font:14px system-ui,sans-serif;margin:24px;color:#111}h1{margin:0 0 4px}table{border-collapse:collapse;width:100%;margin-top:14px}th,td{border:1px solid #bbb;padding:6px 8px;text-align:left}th{background:#eee}td.h{font-variant-numeric:tabular-nums;white-space:nowrap}td.n{color:#555;font-size:12px}.s{color:#555}@media print{button{display:none}}</style><h1>🎉 ' + esc(ev.name || 'Soirée') + ' — déroulé</h1><div class=s>Début ' + esc(x.startAt) + ':00 · fin prévue ' + fmtS(p.endPlanned) + ' · durée totale ' + dS(p.items.reduce((a, i) => a + i.mins, 0)) + '</div><button onclick="print()" style="margin-top:10px;padding:8px 14px">🖨 Imprimer / Enregistrer en PDF</button><table><tr><th>Début</th><th>Fin</th><th>Durée</th><th>Élément</th><th>Type</th><th>Détail</th></tr>' + rows + '</table><p class=s>Horaires calculés par Animo (durée des questions + pauses). Document généré le ' + new Date().toLocaleString('fr-FR') + '.</p>'); w.document.close();
  }
  const dur2 = (m) => { const s = Math.round(m * 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function planEditor() {
    const p0 = planCalc(); const x = X(), box = el('div'), st = input('pst', '', { type: 'time', v: x.startAt || '' });
    st.onchange = () => H('plan.set', { startAt: st.value });
    box.appendChild(row(field('Heure de début de la soirée (enregistrée dès que tu la changes)', st), btn('💾 Enregistrer', () => H('plan.set', { startAt: st.value })), btn('📄 Exporter le déroulé (PDF)', exportPlan, 'ghost sm'), btn('⏱ Démarrer maintenant', () => { if (confirm('Caler le planning pour que le prochain jeu démarre à ' + fmt(nowMin()) + ' (heure de ton appareil) ?')) H('plan.rebase', { nowMin: nowMin() }); }, 'ghost sm')));
    const totalMin = p0 ? p0.items.reduce((a, i) => a + i.mins, 0) : 0, hm = dS;
    if (!x.startAt) box.appendChild(el('div', 'small muted', 'Renseigne l\'heure de début pour voir les horaires prévus.'));
    else { const sm = el('div', 'card'); sm.style.cssText = 'margin:.5em 0;font-size:1.05em'; sm.innerHTML = ''; sm.append(el('b', null, '🕖 Début ' + x.startAt + ':00  →  🏁 Fin prévue ' + (p0 ? fmtS(p0.endPlanned) : '')), el('span', 'small muted', '   (' + hm(totalMin) + ' au total · le calcul tient compte du temps de chaque question et des pauses)')); box.appendChild(sm); }
    const list = el('div'), prog = SNAP().host.program || [];
    prog.forEach((it) => { const mins = (x.mins || {})[it.id] || 8, pi = p0 && p0.items.find((i) => i.id === it.id), txt = ((x.minsTxt || {})[it.id] || ''); const m = el('input'); m.value = dur2(mins); m.title = 'minutes:secondes (ex. 7:46) ou minutes (ex. 8)'; m.style.width = '6em'; m.onchange = () => { const v = String(m.value).trim().replace(',', '.'); let sc; if (/^\d+:\d{1,2}$/.test(v)) { const [a, b] = v.split(':'); sc = +a * 60 + +b; } else if (/^\d+(\.\d+)?$/.test(v)) sc = Math.round(+v * 60); else { A.toast('Format : 7:46 (min:sec) ou 8 (minutes)'); return; } H('plan.mins', { id: it.id, secs: sc }); };
      const line = row(el('span', null, (pi ? fmtS(pi.at) + ' → ' + fmtS(pi.at + pi.mins) : '--:--') + '  ' + (it.emoji || '') + ' ' + it.title + (it.on ? '' : ' (désactivé)')), m, el('span', 'small muted', 'min:sec'), btn('↺', () => H('plan.mins', { id: it.id, mins: 0 }), 'ghost sm')); line.lastChild.title = 'Recalculer automatiquement'; list.appendChild(line);
      if (txt) { const t = el('div', 'small muted', '   ↳ ' + txt); t.style.marginTop = '-.3em'; list.appendChild(t); } });
    box.appendChild(list);
    // moments libres
    const nm = input('slnm', 'Ex. : Place au DJ !', { v: '' }), mn = input('slmn', 'min', { type: 'number', min: 1, max: 240, v: 20 }), em = select('slem', [['🎧', '🎧 DJ'], ['💃', '💃 Danse'], ['🎤', '🎤 Discours'], ['🍽️', '🍽️ Repas'], ['🍹', '🍹 Bar'], ['📸', '📸 Photos'], ['😴', '😴 Pause'], ['🎉', '🎉 Fête']], { v: '🎧' }); mn.style.width = '5em';
    const add = el('div', 'edit'); add.append(el('h3', null, '➕ Ajouter un moment libre (DJ, danse, discours…)'), row(em, nm, mn, el('span', 'small', 'min'), btn('➕ Ajouter au planning', async () => { const E = window._H.EVD; const name = nm.value.trim() || 'Moment libre'; E.program.push({ id: Math.random().toString(36).slice(2, 6), kind: 'anim', key: 'slot', title: name, cfg: { minutes: +mn.value || 20, text: name, sub: '', emoji: em.value }, rounds: [], on: true, auto: true, done: false }); await A.api('/api/event', { e: window._H.CODE, patch: { program: E.program } }); nm.value = ''; A.toast('Moment libre ajouté'); window._H.paint(true); }, 'ok')), el('div', 'small muted', 'L\'écran affiche ton message avec un décompte ; en soirée automatique, la suite démarre toute seule à la fin du créneau. Tu peux le déplacer dans l\'onglet Programme.'));
    box.appendChild(add);
    return sect('⏰ Planning de la soirée', box, el('div', 'small muted', 'Les durées sont calculées toutes seules (questions × temps + pauses). Tu peux les forcer à la main (format 7:46 = minutes:secondes) ; ↺ remet le calcul automatique. L\'heure prévue et le retard s\'affichent en direct et dans l\'onglet Jour J.'));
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
  function editItem(it) { const D2 = window._H.D; D2.bn = it.name; D2.bp = String(it.price); D2.bj = String(it.jt == null ? 1 : it.jt); D2.be = it.emoji || '🍹'; D2.bk = it.stock == null ? '' : String(it.stock); D2.bn18 = !!it.noMinor; D2.bcat = it.cat || ''; window._barEdit = it.id; if (window._CAT !== 'carte') { window._CAT = 'carte'; try { A.store.set('hcat', 'carte'); } catch (e) { /* */ } window._H.refreshNav(); } else window._H.paint(true); }
  /* impression de la carte (tout ou une sélection) */
  function printMenu(b) {
    const cats = b.cats || [], items = b.items || [], known = new Set(cats.map((c) => c.id)), sel = new Set(items.map((i) => i.id)), O = { eur: true, jt: false, emo: true, cols: 2, title: ((window._H.SNAP.ev || {}).name || 'Carte') };
    const box = el('div', 'card'); box.style.cssText = 'position:fixed;left:50%;top:6%;transform:translateX(-50%);z-index:9999;max-width:34em;width:94%;max-height:86vh;overflow:auto;box-shadow:0 10px 40px #000a;background:#1e2a5a'; box.appendChild(el('h3', null, '🖨 Imprimer la carte'));
    const ti = el('input'); ti.value = O.title; ti.placeholder = 'Titre de la carte'; ti.oninput = () => { O.title = ti.value; }; box.appendChild(ti);
    const opt = (k, l) => { const w = el('label', 'row'), c = el('input'); c.type = 'checkbox'; c.style.width = 'auto'; c.checked = !!O[k]; c.onchange = () => { O[k] = c.checked; }; w.append(c, el('span', null, l)); return w; };
    const ps = el('select'); [['eur', 'Prix en € uniquement'], ['jt', 'Prix en jetons 🪙 uniquement'], ['both', 'Prix en € et en jetons 🪙'], ['none', 'Sans prix']].forEach(([v, l]) => { const o = el('option', null, l); o.value = v; ps.appendChild(o); }); ps.value = 'eur'; ps.onchange = () => { O.eur = ps.value === 'eur' || ps.value === 'both'; O.jt = ps.value === 'jt' || ps.value === 'both'; }; box.append(el('div', 'small muted', 'Prix affichés :'), ps, opt('emo', 'Afficher les emojis'));
    const cs = el('select'); [['1', '1 colonne'], ['2', '2 colonnes'], ['3', '3 colonnes']].forEach(([v, l]) => { const o = el('option', null, l); o.value = v; cs.appendChild(o); }); cs.value = '2'; cs.onchange = () => { O.cols = +cs.value; }; box.appendChild(cs);
    box.appendChild(el('div', 'small muted', 'Coche ce que tu veux imprimer (une catégorie coche tout son contenu) :'));
    const cbs = [], mk = (label, ids, ind, bold) => { const w = el('label', 'row'), c = el('input'); c.type = 'checkbox'; c.style.width = 'auto'; c.checked = ids.every((i) => sel.has(i)); c.onchange = () => { ids.forEach((i) => (c.checked ? sel.add(i) : sel.delete(i))); cbs.forEach((f) => f()); }; cbs.push(() => { c.checked = ids.length > 0 && ids.every((i) => sel.has(i)); }); w.style.marginLeft = ind + 'em'; const sp = el('span', null, label); if (bold) sp.style.fontWeight = '800'; w.append(c, sp); box.appendChild(w); };
    const ids = (f) => items.filter(f).map((i) => i.id), art = (i, ind) => mk((i.emoji || '') + ' ' + i.name + ' — ' + i.price.toFixed(2) + ' € · 🪙' + (i.jt == null ? 1 : i.jt), [i.id], ind);
    const loose = items.filter((i) => !i.cat || !known.has(i.cat)); if (loose.length) { mk('🍽 Sans catégorie', loose.map((i) => i.id), 0, true); loose.forEach((i) => art(i, 1.5)); }
    cats.filter((c) => !c.parent).forEach((c) => { const subs = cats.filter((y) => y.parent === c.id); mk((c.emoji || '') + ' ' + c.name, ids((i) => i.cat === c.id || subs.some((y) => y.id === i.cat)), 0, true); items.filter((i) => i.cat === c.id).forEach((i) => art(i, 1.5)); subs.forEach((y) => { mk('↳ ' + (y.emoji || '') + ' ' + y.name, ids((i) => i.cat === y.id), 1.5, true); items.filter((i) => i.cat === y.id).forEach((i) => art(i, 3)); }); });
    const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const line = (i) => '<div class="it"><span>' + (O.emo && i.emoji ? esc(i.emoji) + ' ' : '') + esc(i.name) + (i.noMinor ? ' 🔞' : '') + '</span><span class="p">' + [O.eur ? i.price.toFixed(2) + ' €' : '', O.jt ? '🪙 ' + (i.jt == null ? 1 : i.jt) + (O.eur ? '' : ' jeton' + ((i.jt == null ? 1 : i.jt) > 1 ? 's' : '')) : ''].filter(Boolean).join(' · ') + '</span></div>';
    const go = () => {
      const blocks = []; const want = (i) => sel.has(i.id), l0 = loose.filter(want); if (l0.length) blocks.push('<section>' + (cats.length ? '<h2>Autres</h2>' : '') + l0.map(line).join('') + '</section>');
      cats.filter((c) => !c.parent).forEach((c) => { const subs = cats.filter((y) => y.parent === c.id), d = items.filter((i) => i.cat === c.id && want(i)), sb = subs.map((y) => [y, items.filter((i) => i.cat === y.id && want(i))]).filter((x) => x[1].length); if (!d.length && !sb.length) return; blocks.push('<section><h2>' + (O.emo && c.emoji ? esc(c.emoji) + ' ' : '') + esc(c.name) + '</h2>' + d.map(line).join('') + sb.map(([y, l]) => '<h3>' + (O.emo && y.emoji ? esc(y.emoji) + ' ' : '') + esc(y.name) + '</h3>' + l.map(line).join('')).join('') + '</section>'); });
      if (!blocks.length) { A.toast('Rien de coché'); return; }
      const w = window.open('', '_blank'); if (!w) { A.toast('Autorise les fenêtres pop-up pour imprimer'); return; }
      w.document.write('<!doctype html><meta charset="utf-8"><title>' + esc(O.title) + '</title><style>body{font-family:Georgia,serif;margin:18mm;color:#111}h1{text-align:center;font-size:30px;margin:0 0 14px;letter-spacing:2px}.c{column-count:' + O.cols + ';column-gap:26px}section{break-inside:avoid;margin-bottom:16px}h2{font-size:20px;border-bottom:2px solid #111;margin:0 0 6px;text-transform:uppercase}h3{font-size:15px;margin:8px 0 2px;font-style:italic}.it{display:flex;justify-content:space-between;gap:10px;padding:2px 0;border-bottom:1px dotted #aaa;font-size:15px}.p{white-space:nowrap;font-weight:bold}</style><h1>' + esc(O.title) + '</h1><div class="c">' + blocks.join('') + '</div><script>setTimeout(function(){print()},400)<\/script>'); w.document.close();
    };
    const r = row(btn('🖨 Imprimer', go, 'ok'), btn('Tout cocher', () => { items.forEach((i) => sel.add(i.id)); cbs.forEach((f) => f()); }, 'ghost sm'), btn('Tout décocher', () => { sel.clear(); cbs.forEach((f) => f()); }, 'ghost sm'), btn('Fermer', () => box.remove(), 'ghost')); box.appendChild(r); document.body.appendChild(box);
  }
  /* sélecteur d'emojis réutilisable (favoris buvette + toutes les catégories) */
  function emojiPanel(inp) {
    const BAR = ['🍹', '🍺', '🍻', '🍷', '🥂', '🍸', '🍾', '🥃', '🧉', '🥤', '☕', '🍵', '💧', '🧃', '🍋', '🥜', '🥨', '🍟', '🍕', '🌭', '🍔', '🥪', '🍿', '🍫', '🍪', '🍰', '🧁', '🍦', '🍇', '🍎', '🧀', '🥖', '🍡', '🎂', '🎁', '🔞'];
    const wrap = el('div'), tg = btn('😀 Choisir un emoji', () => { pn.style.display = pn.style.display === 'none' ? '' : 'none'; }, 'ghost sm'), pn = el('div'); pn.style.display = 'none';
    const cs = [{ name: '🍹 Buvette', e: BAR }].concat(((window.CATALOG || {}).EMOJI_CATS || []).map((c) => ({ name: c.name, e: c.list || c.e || c.emojis || [] }))), tb = el('div', 'btnrow'), grid = el('div', 'btnrow'); grid.style.cssText = 'max-height:7em;overflow:auto';
    const show = (c) => { grid.textContent = ''; c.e.forEach((e) => grid.appendChild(btn(e, () => { inp.value = e; inp.dispatchEvent(new Event('input')); pn.style.display = 'none'; }, 'ghost sm'))); };
    cs.forEach((c) => tb.appendChild(btn(c.name, () => show(c), 'ghost sm'))); show(cs[0]); pn.append(tb, grid); wrap.append(tg, pn); return wrap;
  }
  V.bar = (root) => {
    const b = X().bar || { items: [], sales: [], vouchers: [] }, tot = (s) => s.filter((x) => x.pay === 'cash').reduce((a, x) => a + x.qty * x.price, 0);
    const grid = el('div'), cats = b.cats || [], cardOf = {}, GS = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(10em,1fr));gap:.6em', catOpts = [['', '— Sans catégorie —']].concat(cats.filter((c) => !c.parent).flatMap((c) => [[c.id, (c.emoji || '') + ' ' + c.name]].concat(cats.filter((y) => y.parent === c.id).map((y) => [y.id, '   ↳ ' + (y.emoji || '') + ' ' + y.name]))));
    b.items.forEach((it) => { const n = b.sales.filter((s) => s.item === it.id).reduce((a, s) => a + s.qty, 0), c = el('div', 'card'); c.append(el('div', 'big', (it.emoji || '🍹') + ' ' + it.name + (it.noMinor ? ' 🔞' : '')), el('div', 'muted', it.price.toFixed(2) + ' · 🪙 ' + (it.jt == null ? 1 : it.jt) + ' jeton(s) · vendus : ' + n + (it.stock != null ? ' · 📦 stock : ' + it.stock + (it.stock <= 0 ? ' (ÉPUISÉ)' : it.stock <= (it.low == null ? 10 : it.low) ? ' ⚠️' : '') : '')), row(btn('+1', () => H('bar.sell', { id: it.id, qty: 1 }), 'ok'), btn('Bon', () => H('bar.sell', { id: it.id, qty: 1, pay: 'bon' }), 'ghost sm'), btn('✏️', () => editItem(it), 'ghost sm'), btn('📦 +stock', () => { const n = prompt('Ajouter combien en stock ?', '12'); if (n) H('bar.restock', { id: it.id, n: +n }); }, 'ghost sm'), btn('🗑', () => { if (confirm('Supprimer ' + it.name + ' ?')) H('bar.itemDel', { id: it.id }); }, 'ghost sm'))); if (cats.length) { const mv = select('ic' + it.id, catOpts, { v: it.cat || '', on: (v) => H('bar.itemCat', { id: it.id, cat: v }) }); mv.title = 'Déplacer dans une catégorie'; mv.style.cssText = 'margin-top:.4em;font-size:.85em'; c.appendChild(mv); } cardOf[it.id] = c; });
    const gridOf = (list) => { const g2 = el('div'); g2.style.cssText = GS; list.forEach((it) => g2.appendChild(cardOf[it.id])); return g2; };
    window._barOpen = window._barOpen || {}; const grp = (c, inner, n) => { const d = el('details'); d.open = window._barOpen[c.id] !== false; d.ontoggle = () => { window._barOpen[c.id] = d.open; }; const sm = el('summary', null, (c.emoji || '') + ' ' + c.name + ' (' + n + ')'); sm.style.cssText = 'font-weight:800;font-size:1.1em;margin:.6em 0 .3em;cursor:pointer'; d.append(sm, ...inner); return d; };
    { const known = new Set(cats.map((c) => c.id)), loose = b.items.filter((i) => !i.cat || !known.has(i.cat)); if (loose.length) grid.appendChild(cats.length ? grp({ id: '_none', name: 'Sans catégorie', emoji: '🍽' }, [gridOf(loose)], loose.length) : gridOf(loose));
      cats.filter((c) => !c.parent).forEach((r) => { const subs = cats.filter((y) => y.parent === r.id), direct = b.items.filter((i) => i.cat === r.id), tot = direct.length + subs.reduce((a, y) => a + b.items.filter((i) => i.cat === y.id).length, 0), inner = []; if (direct.length) inner.push(gridOf(direct)); subs.forEach((y) => { const l = b.items.filter((i) => i.cat === y.id); const sd = grp(y, l.length ? [gridOf(l)] : [el('div', 'small muted', 'Vide : ajoute un article ou déplace-en un ici.')], l.length); sd.style.marginLeft = '1em'; inner.push(sd); }); if (!inner.length) inner.push(el('div', 'small muted', 'Vide : ajoute un article ou une sous-catégorie.')); grid.appendChild(grp(r, inner, tot)); }); }
    if (!b.items.length) grid.appendChild(el('div', 'muted', 'Ajoute tes articles (boissons, snacks…).'));
    root.appendChild(sect('🍹 Caisse — total encaissé : ' + tot(b.sales).toFixed(2) + ' · ' + b.sales.reduce((a, s) => a + s.qty, 0) + ' vente(s)', grid, row(btn('↩ Annuler la dernière vente', () => H('bar.undo'), 'ghost sm'), btn('📥 Ventes (CSV)', () => { const q = (s) => '"' + String(s).replace(/"/g, '""') + '"', csv = '﻿Heure;Article;Qté;Prix;Paiement\n' + b.sales.map((s) => [new Date(s.t).toLocaleTimeString('fr-FR'), s.name, s.qty, s.price, s.pay].map(q).join(';')).join('\n'), a = el('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'buvette-' + CODE() + '.csv'; a.click(); }, 'ghost sm'))));
    const nm = input('bn', 'Article (ex : Bière)'), pr = input('bp', 'Prix', { type: 'number', min: 0, step: 0.5 }), jt = input('bj', 'Jetons', { type: 'number', min: 0, v: 1 }), em = input('be', 'Emoji', { v: '🍺' }), sk = input('bk', 'Stock (vide = illimité)', { type: 'number', min: 0 }), nm18 = check('bn18', '🔞 Interdit aux mineurs', { v: false }), bcs = select('bcat', catOpts, { v: '' }); em.style.width = '5em';
    { const cb = el('div'), ce = input('ce', 'Emoji', { v: '🍹' }), cn = input('cn', 'Nom (ex : Boissons, Cocktails, Snacks)'), cp = select('cp', [['', '📁 Catégorie principale']].concat(cats.filter((c) => !c.parent).map((c) => [c.id, '↳ sous-catégorie de ' + (c.emoji || '') + ' ' + c.name])), { v: '' }); ce.style.width = '5em';
      cb.appendChild(row(ce, cn, cp, btn('➕ Créer', async () => { if (!cn.value.trim()) { A.toast('Donne un nom'); return; } await H('bar.cat', { name: cn.value, emoji: ce.value, parent: cp.value }); D.cn = ''; cn.value = ''; })));
      cb.appendChild(emojiPanel(ce));
      const dropOn = (node, catId) => { node.addEventListener('dragover', (e) => { if (window._barDrag) { e.preventDefault(); node.style.outline = '2px dashed #facc15'; } }); node.addEventListener('dragleave', () => { node.style.outline = ''; }); node.addEventListener('drop', (e) => { e.preventDefault(); node.style.outline = ''; const id = window._barDrag; window._barDrag = null; if (id) H('bar.itemCat', { id, cat: catId }); }); return node; };
      const artLine = (it, ind) => { const r = el('div', 'pi'); r.style.marginLeft = ind + 'em'; r.draggable = true; r.style.cursor = 'grab'; r.title = 'Glisse cet article sur une catégorie ou une sous-catégorie'; r.addEventListener('dragstart', (e) => { window._barDrag = it.id; try { e.dataTransfer.setData('text/plain', it.id); e.dataTransfer.effectAllowed = 'move'; } catch (x) { /* */ } r.style.opacity = '.5'; }); r.addEventListener('dragend', () => { window._barDrag = null; r.style.opacity = ''; }); dropOn(r, it.cat || ''); r.append(el('span', null, it.emoji || '🍹'), el('span', 't', it.name + (it.noMinor ? ' 🔞' : '')), el('span', 'small muted', it.price.toFixed(2) + ' · 🪙' + (it.jt == null ? 1 : it.jt) + (it.stock != null ? ' · 📦' + it.stock : '')), btn('✏️', () => editItem(it), 'ghost sm'), btn('🗑', () => { if (confirm('Supprimer ' + it.name + ' ?')) H('bar.itemDel', { id: it.id }); }, 'danger sm')); return r; };
      const line = (c, sub) => { const r = el('div', 'pi'); if (sub) r.style.marginLeft = '1.5em'; dropOn(r, c.id); r.append(el('span', null, c.emoji || '📁'), el('span', 't', (sub ? '↳ ' : '') + c.name), el('span', 'small muted', b.items.filter((i) => i.cat === c.id).length + ' article(s)'), btn('✏️', () => { const n = prompt('Nouveau nom', c.name); if (n) H('bar.cat', { id: c.id, name: n, emoji: c.emoji }); }, 'ghost sm'), btn('🗑', () => { if (confirm('Supprimer « ' + c.name + ' » ? Les articles et sous-catégories remontent d\'un niveau.')) H('bar.catDel', { id: c.id }); }, 'danger sm')); return r; };
      const known = new Set(cats.map((c) => c.id)), loose = b.items.filter((i) => !i.cat || !known.has(i.cat)); if (cats.length) { const nh = el('div', 'pi', '🍽 Sans catégorie' + (loose.length ? '' : ' (dépose ici un article pour le sortir d\'une catégorie)')); nh.style.fontWeight = '800'; dropOn(nh, ''); cb.appendChild(nh); loose.forEach((it) => cb.appendChild(artLine(it, 1))); }
      cats.filter((c) => !c.parent).forEach((c) => { cb.appendChild(line(c, false)); b.items.filter((i) => i.cat === c.id).forEach((it) => cb.appendChild(artLine(it, 1.5))); cats.filter((y) => y.parent === c.id).forEach((y) => { cb.appendChild(line(y, true)); b.items.filter((i) => i.cat === y.id).forEach((it) => cb.appendChild(artLine(it, 3))); }); });
      cb.appendChild(el('div', 'small muted', 'Crée des catégories (ex : Boissons) puis des sous-catégories (ex : Bières, Softs). Glisse un article sur une catégorie ou sous-catégorie pour le ranger (ou utilise le menu de sa carte, ou le choix à la création). Le terminal du responsable de la buvette affiche cette organisation.'));
      root.appendChild(sect('📁 Catégories et sous-catégories', cb)); }
    root.appendChild(sect('🖨 Imprimer la carte', el('div', 'small muted', 'Imprime la carte complète ou seulement certaines catégories / articles (prix en €, en jetons, 1 à 3 colonnes).'), btn('🖨 Imprimer la carte…', () => printMenu(b))));
    { const ed = window._barEdit && b.items.find((x) => x.id === window._barEdit), reset = () => { window._barEdit = null; D.bn = D.bp = D.bk = ''; D.bj = '1'; D.be = '🍺'; D.bn18 = false; D.bcat = ''; };
      const done = async () => { const r = await H('bar.item', { id: ed ? ed.id : undefined, name: nm.value, price: pr.value, jt: jt.value, emoji: em.value, stock: sk.value, noMinor: !!D.bn18, cat: bcs.value }); reset(); window._H.paint(true); return r; };
      const acts = ed ? [btn('💾 Modifier', done, 'ok'), btn('✖ Annuler', () => { reset(); window._H.paint(true); }, 'ghost')] : [btn('Ajouter', done)];
      const sc = sect(ed ? '✏️ Modifier l\'article : ' + ed.name : '➕ Nouvel article', emojiPanel(em), row(em, nm, pr, jt, sk, bcs, ...acts), nm18); sc.id = 'barform'; root.appendChild(sc); if (ed) setTimeout(() => { try { sc.scrollIntoView({ block: 'center' }); nm.focus(); } catch (e) { /* */ } }, 50); }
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
    { const g = el('div', 'small'); g.style.marginTop = '.6em'; g.append(el('div', null, '🕒 Temps de jeu total : ' + Math.floor((s.totalSecs || 0) / 60) + ' min · ⭐ ' + (s.pts || 0) + ' points distribués (moyenne ' + (s.avgScore || 0) + ' par joueur)'), el('div', null, '📥 Envois des invités : ' + ((s.sends || {}).wall || 0) + ' photos du mur · ' + ((s.sends || {}).gb || 0) + ' messages du livre d\'or · ' + ((s.sends || {}).gallery || 0) + ' dessins/photos de jeux')); t.appendChild(g);
      if ((s.top || []).length) t.appendChild(el('div', 'small', '🏆 Top 5 : ' + s.top.map((p, i) => ['🥇', '🥈', '🥉', '4.', '5.'][i] + ' ' + p.av + ' ' + p.name + ' (' + p.score + ')').join(' · ')));
      (s.teams || []).forEach((q) => t.appendChild(el('div', 'small', '👥 ' + q.name + ' : ' + q.pts + ' pts · ' + q.members + ' joueur(s) · moyenne ' + q.avg + ' · participation ' + q.part + '%')));
      t.appendChild(row(btn('⬇ Exporter les statistiques (CSV)', () => { const q = (v) => '"' + String(v).replace(/"/g, '""') + '"', L = [['Jeu', 'Durée (s)', 'Participants', 'En ligne', 'Participation %']].concat(s.rows.map((r) => [r.title, r.secs, r.actors, r.online, r.part])).concat([[], ['Top joueurs', 'Points']], (s.top || []).map((p) => [p.name, p.score]), [[], ['Équipe', 'Points', 'Joueurs', 'Moyenne', 'Participation %']], (s.teams || []).map((q) => [q.name, q.pts, q.members, q.avg, q.part])); const b = new Blob(['\uFEFF' + L.map((r) => r.map(q).join(';')).join('\n')], { type: 'text/csv' }), a = el('a'); a.href = URL.createObjectURL(b); a.download = 'statistiques-soiree.csv'; a.click(); }, 'ghost sm'))); }
    const bd = X().badges || {}, pl = SNAP().host.players, bl = el('div'); pl.forEach((p) => { if (bd[p.id]) bl.appendChild(el('div', null, p.av + ' ' + p.name + ' : ' + bd[p.id].join(' · '))); });
    root.appendChild(sect('📈 Statistiques de la soirée', t)); if (bl.childNodes.length) root.appendChild(sect('🏅 Badges', bl));
  };

  // envoie le fuseau horaire du navigateur de l'animateur (alertes de match à l'heure locale)
  setTimeout(() => { try { H('tz.set', { off: new Date().getTimezoneOffset() }); } catch (e) { /* */ } }, 1500);
})();
