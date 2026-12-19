/* Animo — interface animateur 11 : copie des envois des invités sur le PC, alertes GitHub, médiathèque du PC pour l'écran */
(function () {
  'use strict';
  const { H, el, btn, check, sect, row } = window._H;
  const chk = (label, val, on) => { const k = 'c11_' + label; window._H.D[k] = !!val; return check(k, label, { on }); };
  const V = window._V, SNAP = () => window._H.SNAP, CODE = () => window._H.CODE;
  const HS = () => (SNAP() || {}).host || {}, X6 = () => HS().x6 || {}, ST = () => HS().settings || {};
  const isHost = () => !(window._H.ME && window._H.ME.role !== 'host');
  const safe = (t) => String(t || '').normalize('NFKD').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'x';
  const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a' };
  const P = { dir: null, state: 'none', done: 0, pend: 0, last: '', busy: false, lastTxt: '', err: '', cat: {} };
  /* un dossier par type d'envoi (facultatif) : sinon tout va dans le dossier général, rangé par type */
  const CATS = [['photos', '📸 Photos (mur, photomaton, défis photo, avatars…)'], ['gb', '📖 Livre d\'or'], ['draw', '🎨 Dessins (« Dessine et devine »…)'], ['host', '🖼 Images ajoutées par l\'animateur (dossier du diaporama…)'], ['other', '💌 Autres envois']];
  const catOf = (k) => { k = String(k || ''); return /^gb/.test(k) ? 'gb' : /draw|dess|sketch/.test(k) ? 'draw' : /^host/.test(k) ? 'host' : /wall|photo|mur|booth|chal|selfie|avatar|baby|bebe|enfan/.test(k) || !k ? 'photos' : 'other'; };

  /* ----- copie des envois sur le PC ----- */
  async function init() {
    if (!window.PCFS || !PCFS.supported()) { P.state = 'unsupported'; return; }
    const h = await PCFS.saved('copy'); if (h) { P.dir = h; P.state = (await PCFS.queryOnly(h, true)) ? 'ok' : 'perm'; }
    for (const [c] of CATS) { const d = await PCFS.saved('copy:' + c); if (d) P.cat[c] = { dir: d, state: (await PCFS.queryOnly(d, true)) ? 'ok' : 'perm', done: 0 }; }
  }
  async function chooseCat(c) { try { const d = await PCFS.pick('copy:' + c, true); P.cat[c] = { dir: d, state: 'ok', done: 0 }; P.err = ''; sync(); } catch (e) { if (e && e.name !== 'AbortError') { P.err = 'Impossible d\'ouvrir le sélecteur de dossier : ' + (e.message || e); A.toast(P.err); } } window._H.paint(true); chip(); }
  async function reauthCat(c) { const x = P.cat[c]; if (x && await PCFS.perm(x.dir, true)) { x.state = 'ok'; sync(); } window._H.paint(true); chip(); }
  async function forgetCat(c) { await PCFS.forget('copy:' + c); delete P.cat[c]; window._H.paint(true); chip(); }
  async function choose() { try { P.dir = await PCFS.pick('copy', true); P.state = 'ok'; P.err = ''; sync(); } catch (e) { if (e && e.name !== 'AbortError') { P.err = 'Impossible d\'ouvrir le sélecteur de dossier : ' + (e.message || e); A.toast(P.err); } } window._H.paint(true); chip(); }
  async function reauth() { if (P.dir && await PCFS.perm(P.dir, true)) { P.state = 'ok'; sync(); } window._H.paint(true); chip(); }
  async function sync() {
    const anyCat = Object.values(P.cat).some((x) => x.state === 'ok'); if (P.busy || !CODE() || !((P.state === 'ok' && P.dir) || anyCat)) return; P.busy = true;
    try {
      const r = await A.api('/api/pcsync?e=' + CODE()), name = safe((window._H.EVD && window._H.EVD.name) || CODE()) + '-' + CODE(), ok = [];
      P.pend = r.pend || 0;
      for (const m of r.media) {
        const ext = EXT[m.mime] || 'bin', cx = P.cat[catOf(m.k)], own = cx && cx.state === 'ok', dir = own ? cx.dir : (P.state === 'ok' ? P.dir : null);
        if (!dir) continue; const path = own ? name + '/' + safe(m.by) + '_' + m.id + '.' + ext : name + '/' + safe(m.k) + '/' + safe(m.by) + '_' + m.id + '.' + ext;
        try { if (!(await PCFS.exists(dir, path))) { const f = await fetch('/m/' + m.id); if (!f.ok) continue; await PCFS.write(dir, path, await f.blob()); } ok.push(m.id); if (own) cx.done++; } catch (e) { P.err = 'Écriture impossible : ' + (e.message || e); if (own) cx.state = 'perm'; else P.state = 'perm'; break; }
      }
      if (ok.length) { await A.api('/api/pcsync/ack?e=' + CODE(), { ids: ok }); P.done += ok.length; P.last = new Date().toLocaleTimeString('fr-FR'); P.pend = Math.max(0, P.pend - ok.length); }
      const txt = JSON.stringify(r.texts); if (txt !== P.lastTxt && P.state === 'ok') { await PCFS.write(P.dir, name + '/textes-invites.json', new Blob([txt], { type: 'application/json' })); P.lastTxt = txt; }
    } catch (e) { P.err = e.message || String(e); } finally { P.busy = false; chip(); }
  }

  /* ----- alertes GitHub 75 / 80 / 85 / 90 / 95 % ----- */
  let sto = null;
  async function checkSto() {
    try { sto = await A.api('/api/storage'); } catch (e) { return; }
    if (!sto.gh) return; const th = [75, 80, 85, 90, 95], k = 'animo.ghal.' + CODE(); let last = 0; try { last = +localStorage.getItem(k) || 0; } catch (e) { /* */ }
    const hit = th.filter((t) => sto.ghPct >= t).pop();
    if (hit && hit > last) { try { localStorage.setItem(k, hit); } catch (e) { /* */ } A.toast('⚠️ GitHub plein à ' + sto.ghPct + ' % (' + sto.ghUsedMb + ' / ' + sto.ghLimMb + ' Mo). Fais une sauvegarde sur ton PC : onglet Avant › Sécurité & checklists › 💻 Copie sur mon PC.'); if (hit >= 90 && window.alert) setTimeout(() => alert('⚠️ GitHub est plein à ' + sto.ghPct + ' %.\nChoisis un dossier sur ton PC pour copier les photos (Avant › Sécurité & checklists › Copie sur mon PC).'), 100); }
    chip();
  }

  /* ----- voyant dans le bandeau ----- */
  function chip() {
    const b = document.querySelector('.hostpage .host>.hbar'); if (!b || !isHost()) return; let c = b.querySelector('.pcchip');
    if (!c) { c = el('span', 'chip pcchip'); c.style.cssText = 'font-size:.75em;cursor:pointer'; c.onclick = () => { if (P.state === 'perm') reauth(); else if (P.state === 'none') choose(); else sync(); }; b.insertBefore(c, b.querySelector('.stochip') || b.querySelector('.chip') || null); }
    const pct = sto && sto.gh ? ' · GitHub ' + sto.ghPct + ' %' : '';
    const t = P.state === 'unsupported' ? '💻 PC : navigateur non compatible (utilise Chrome ou Edge)' : P.state === 'none' ? '💻 Choisir le dossier PC' : P.state === 'perm' ? '💻 Réactiver le dossier PC' : '💻 PC ✓' + (P.pend ? ' (' + P.pend + ' en attente)' : '');
    c.textContent = t + pct; c.style.background = P.state === 'perm' || (sto && sto.ghPct >= 90) ? 'rgba(239,68,68,.4)' : (sto && sto.ghPct >= 75 ? 'rgba(245,158,11,.4)' : ''); c.title = P.err || (P.last ? 'Dernière copie à ' + P.last + ' · ' + P.done + ' fichier(s) copié(s)' : 'Les envois des invités sont copiés dans le dossier choisi');
  }

  function copyCard() {
    const box = el('div'); box.appendChild(el('div', 'small muted', "Choisis un dossier de ton PC (Chrome / Edge) : toutes les photos envoyées par les invités (photomaton, mur, livre d'or, avatars, photos bébé/enfance…) y sont copiées automatiquement, avec un fichier « textes-invites.json » (livre d'or, demandes, classement). Si la page était fermée, tout est récupéré à la reconnexion. Le dossier est mémorisé : il suffit de le ré-autoriser la prochaine fois."));
    const st = P.state === 'ok' ? '✅ Dossier actif — ' + P.done + ' fichier(s) copié(s) depuis l\'ouverture' + (P.last ? ' (dernier : ' + P.last + ')' : '') + (P.pend ? ' · ' + P.pend + ' en attente' : '') : P.state === 'perm' ? '⚠️ Dossier mémorisé : clique « Réactiver » pour l\'autoriser' : P.state === 'unsupported' ? '❌ Ce navigateur ne sait pas écrire dans un dossier : utilise Chrome ou Edge sur ton PC' : 'Aucun dossier choisi';
    box.appendChild(el('div', 'small', st)); if (P.err) box.appendChild(el('div', 'small', '⚠️ ' + P.err));
    box.appendChild(row(btn(P.dir ? '📁 Changer de dossier' : '📁 Choisir le dossier', choose), P.state === 'perm' ? btn('🔓 Réactiver', reauth, 'ok') : '', btn('⟳ Copier maintenant', sync, 'ghost')));
    { const cb = el('div', 'card'); cb.append(el('b', null, '🗂 Un dossier différent pour chaque type (facultatif)'), el('div', 'small muted', 'Choisis où ranger chaque type d\'envoi : par exemple les photos dans un dossier, le livre d\'or dans un autre, les dessins dans un troisième. Un type sans dossier va dans le dossier général ci-dessus (rangé par type). Navigateur Chrome ou Edge ; il faudra parfois ré-autoriser un dossier après un redémarrage.'));
      CATS.forEach(([c, l]) => { const x = P.cat[c]; cb.appendChild(row(el('span', null, l + ' : ' + (!x ? 'dossier général' : x.state === 'ok' ? '✅ dossier choisi (' + (x.dir.name || '') + ', ' + x.done + ' copié(s))' : '⚠️ à ré-autoriser')), btn(x ? '📁 Changer' : '📁 Choisir un dossier', () => chooseCat(c), 'ghost sm'), x && x.state === 'perm' ? btn('🔓 Réactiver', () => reauthCat(c), 'ok sm') : '', x ? btn('✖ Retirer', () => forgetCat(c), 'ghost sm') : '')); });
      box.appendChild(cb); }
    box.appendChild(chk('Ne plus mettre les nouvelles photos sur GitHub (copie sur le PC uniquement)', !!ST().pcOnly, (v) => H('settings', { patch: { pcOnly: v } })));
    box.appendChild(el('div', 'small muted', "Avec cette option, une photo copiée sur le PC est supprimée de GitHub pour libérer la place. Elle reste visible sur l'écran tant que le serveur tourne ; après un redémarrage de Render, seules les copies de ton PC la contiennent."));
    box.appendChild(el('div', 'small', sto && sto.gh ? '📊 GitHub : ' + sto.ghPct + ' % utilisé (' + sto.ghUsedMb + ' / ' + sto.ghLimMb + ' Mo). Alertes à 75, 80, 85, 90 et 95 %.' : '📊 GitHub non configuré (pas de quota à surveiller).'));
    return sect('💻 Copie sur mon PC (photos et envois des invités)', box);
  }

  /* ----- médiathèque du PC pour l'écran projeté ----- */
  async function libScan(toast) {
    if (P.state !== 'ok' || !P.dir || !CODE() || P.scanning) return; P.scanning = true;
    try { const Lf = await PCFS.list(P.dir, 3), out = []; Lf.forEach((f) => { const k = PCFS.kind(f.n); if (k) out.push({ n: f.n, k }); }); const sig = JSON.stringify(out); if (toast || sig !== P.libSig) { P.libSig = sig; await A.api('/api/pclib', { e: CODE(), files: out }); if (toast) { A.toast(out.length + ' fichier(s) du dossier prêts à être diffusés'); window._H.paint(true); } } } catch (e) { /* */ }
    P.scanning = false;
  }
  setInterval(() => libScan(false), 20000); setTimeout(() => libScan(false), 4000);
  function libCard() {
    const box = el('div'), L = HS().pcl, files = (L && L.files) || [], pcm = (SNAP().ev || {}).pcm;
    box.appendChild(el('div', 'small muted', "C'est le même dossier que « Copie sur mon PC » (Avant › Sécurité & checklists) : tout ce que les invités envoient (photos, musiques…) est enregistré automatiquement dedans, et tout ce qu'il contient (tes propres musiques, photos, vidéos aussi) peut être diffusé sur l'écran. Les fichiers ne repassent jamais par le serveur pour la diffusion. Garde la page Écran ouverte dans le même navigateur (un autre onglet du PC du vidéoprojecteur)."));
    box.appendChild(row(P.state === 'unsupported' ? el('div', 'muted', 'Ce navigateur ne permet pas de choisir un dossier : utilise Chrome ou Edge sur le PC.') : btn(P.dir ? '📁 Changer de dossier' : '📁 Choisir le dossier du PC', choose), P.state === 'perm' ? btn('🔓 Réactiver', reauth, 'ok') : '', P.dir ? btn('🔄 Relire le dossier', () => libScan(true), 'ghost sm') : ''));
    if (!files.length) { box.appendChild(el('div', 'muted', P.dir ? 'Aucun fichier (photo, musique, vidéo) dans le dossier pour le moment.' : 'Aucun dossier choisi pour le moment.')); return sect('🗂 Médiathèque du PC (écran projeté)', box); }
    box.appendChild(el('div', 'small', files.length + ' fichier(s)' + (L.at ? ' — mis à jour à ' + new Date(L.at).toLocaleTimeString('fr-FR') : '') + (pcm && pcm.n ? ' · en cours : ' + pcm.n : '')));
    const sec = el('input'); sec.type = 'number'; sec.min = 2; sec.max = 300; sec.value = 8; sec.style.width = '4.5em';
    box.appendChild(row(btn('🔀 Musique aléatoire', () => H('pcm.shuffle', { k: 'audio' })), btn('🖼 Diaporama photos', () => H('pcm.shuffle', { k: 'image', sec: +sec.value || 8 }), 'ghost'), el('span', 'small', 'image :'), sec, el('span', 'small', 's'), btn('⏹ Arrêter', () => H('pcm.stop'), 'warn')));
    const flt = el('input'); flt.placeholder = '🔎 Filtrer…'; box.appendChild(flt); const list = el('div'); list.style.cssText = 'max-height:16em;overflow:auto;margin:.4em 0'; box.appendChild(list);
    const draw = () => { list.textContent = ''; files.filter((f) => f.n.toLowerCase().includes(flt.value.toLowerCase())).slice(0, 120).forEach((f) => { const b = btn((f.k === 'audio' ? '🎵 ' : f.k === 'video' ? '🎬 ' : '🖼 ') + f.n, () => H('pcm.play', { n: f.n, k: f.k, sec: +sec.value || 8 }), 'ghost sm'); b.style.cssText = 'display:block;width:100%;text-align:left;margin:.1em 0'; list.appendChild(b); }); };
    flt.oninput = draw; draw();
    return sect('🗂 Médiathèque du PC (écran projeté)', box);
  }

  (window._cards = window._cards || []).push(copyCard, libCard);
  const pauseTelCard = () => { const box = el('div'); box.appendChild(el('div', 'small muted', 'Scanne le QR code avec ton téléphone : une page affiche le décompte de chaque pause en grand (vert, orange à 1 minute, rouge à la fin), garde l\'écran allumé et prévient par bips, voix et vibrations à 1 min, 30 s, 15 s, 5 s et à la fin. Tu peux même activer une notification pour être prévenu téléphone verrouillé. Une seule fois pour toute la soirée.')); box.appendChild(row(btn('📱 Afficher le QR code', () => window._pauseQR(), 'ok'))); return sect('📱 Alertes de pause sur mon téléphone', box); };
  (window._cards = window._cards || []).push(pauseTelCard);
  /* le filtre de catégorie (host10) classe ces cartes dans « Outils & sécurité » : on garde les titres reconnus */

  /* ================= Lot 1 : pratique ================= */
  /* --- voyant santé --- */
  const HL = { lag: 0, clients: 0, ok: true, batt: null, at: 0 };
  async function pollHealth() { try { const t0 = Date.now(), r = await fetch('/api/health', { cache: 'no-store' }); const j = await r.json(); HL.ok = r.ok; HL.lag = Date.now() - t0; HL.srvLag = j.lagMs; HL.clients = j.clients; HL.rss = j.rssMB; } catch (e) { HL.ok = false; } HL.at = Date.now(); healthChip(); }
  if (navigator.getBattery) navigator.getBattery().then((b) => { const u = () => { HL.batt = { lvl: Math.round(b.level * 100), chg: b.charging }; }; u(); b.onlevelchange = u; b.onchargingchange = u; }).catch(() => {});
  function healthList() {
    const L = [], live = (HS().status === 'live'), on = HS().online || 0;
    L.push(!navigator.onLine || !HL.ok ? ['ko', '🌐 Réseau', 'Le serveur ne répond pas. Vérifie le Wi-Fi.'] : HL.lag > 1500 ? ['warn', '🌐 Réseau', 'Lent (' + HL.lag + ' ms)'] : ['ok', '🌐 Réseau', 'OK (' + HL.lag + ' ms)']);
    L.push(on === 0 && live ? ['warn', '📱 Téléphones', 'Aucun téléphone connecté'] : ['ok', '📱 Téléphones', on + ' connecté(s) · ' + (HS().players || []).length + ' inscrit(s)']);
    if (sto && sto.gh) L.push(sto.ghPct >= 90 ? ['ko', '☁️ GitHub', sto.ghPct + ' % plein : sauvegarde sur PC !'] : sto.ghPct >= 75 ? ['warn', '☁️ GitHub', sto.ghPct + ' % utilisé'] : ['ok', '☁️ GitHub', sto.ghPct + ' % utilisé']);
    else if (sto && sto.warn) L.push(['warn', '☁️ Stockage', 'Non permanent (voir Outils)']);
    L.push(P.state === 'perm' ? ['ko', '💻 Copie PC', 'Dossier à réactiver (clique sur la pastille PC)'] : P.state === 'none' ? ['warn', '💻 Copie PC', 'Aucun dossier choisi'] : P.state === 'unsupported' ? ['warn', '💻 Copie PC', 'Navigateur non compatible'] : P.pend > 15 ? ['warn', '💻 Copie PC', P.pend + ' fichier(s) en attente'] : ['ok', '💻 Copie PC', 'OK']);
    if (HL.batt) L.push(!HL.batt.chg && HL.batt.lvl < 20 ? ['ko', '🔋 Batterie du PC', HL.batt.lvl + ' % : branche le chargeur !'] : !HL.batt.chg && HL.batt.lvl < 40 ? ['warn', '🔋 Batterie du PC', HL.batt.lvl + ' %'] : ['ok', '🔋 Batterie du PC', HL.batt.lvl + ' %' + (HL.batt.chg ? ' (en charge)' : '')]);
    if (HL.srvLag > 400) L.push(['warn', '🖥 Serveur', 'Chargé (retard ' + HL.srvLag + ' ms)']);
    return L;
  }
  function healthChip() {
    const b = document.querySelector('.hostpage .host>.hbar'); if (!b || !isHost()) return; let c = b.querySelector('.hlchip');
    if (!c) { c = el('span', 'chip hlchip'); c.style.cssText = 'font-size:.8em;cursor:pointer;font-weight:700'; c.onclick = () => { const L = healthList(), bx = el('div'); L.forEach(([s, t, m]) => bx.appendChild(el('div', null, (s === 'ok' ? '🟢 ' : s === 'warn' ? '🟠 ' : '🔴 ') + t + ' — ' + m))); window._H.modal('Santé de la soirée', (box, close) => { box.appendChild(bx); box.appendChild(btn('Fermer', close, 'ghost')); }); }; b.insertBefore(c, b.querySelector('.pcchip') || b.querySelector('.stochip') || b.querySelector('.chip') || null); }
    const L = healthList(), worst = L.some((x) => x[0] === 'ko') ? 'ko' : L.some((x) => x[0] === 'warn') ? 'warn' : 'ok';
    c.textContent = (worst === 'ok' ? '🟢 Tout va bien' : worst === 'warn' ? '🟠 À surveiller' : '🔴 Problème'); c.style.background = worst === 'ko' ? 'rgba(239,68,68,.45)' : worst === 'warn' ? 'rgba(245,158,11,.4)' : 'rgba(34,197,94,.3)'; c.title = L.filter((x) => x[0] !== 'ok').map((x) => x[1] + ' : ' + x[2]).join('\n') || 'Cliquer pour le détail';
  }
  /* --- annuler --- */
  async function reloadProg() { try { const e = await A.api('/api/event?e=' + window._H.CODE); if (window._H.EVD && e && e.program) window._H.EVD.program = e.program; window._H.paint(true); window._H.refreshNav && window._H.refreshNav(); } catch (x) { /* */ } }
  window._H.reloadProg = reloadProg;
  async function undo() { try { const r = await H('undo'); if (r && r.err) A.toast(r.err); else { A.toast('↩ ' + ((r && r.msg) || 'Annulé')); await reloadProg(); } } catch (e) { A.toast(e.message || 'Annulation impossible'); } }
  function undoBtn() { const b = document.querySelector('.hostpage .host>.hbar'); if (!b || !isHost() || b.querySelector('.undobtn')) return; const u = btn('↩ Annuler', undo, 'ghost sm'); u.classList.add('undobtn'); u.title = "Annule la dernière action de l'animateur (Ctrl+Z)"; b.insertBefore(u, b.querySelector('.hlchip') || b.querySelector('.chip') || null); }
  /* --- raccourcis clavier --- */
  const typing = (t) => t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable);
  document.addEventListener('keydown', (e) => {
    if (!isHost() || typing(e.target) || e.metaKey || e.altKey || document.querySelector('.modal')) return;
    if ((e.ctrlKey && e.key.toLowerCase() === 'z')) { e.preventDefault(); undo(); return; }
    if (e.ctrlKey) return;
    if (e.code === 'Space') { e.preventDefault(); const c = (HS().controls || []).find((x) => x.primary) || (HS().controls || [])[0]; if (c) H('g', { a: c.a, d: c.d }); else H('next'); A.toast('⏭ ' + (c ? c.l : 'Jeu suivant')); }
    else if (e.key.toLowerCase() === 'p') { H('launchAdhoc', { kind: 'anim', key: 'break' }); A.toast('☕ Pause lancée'); }
    else if (e.key.toLowerCase() === 'n') { H('next'); A.toast('⏭ Jeu suivant'); }
    else if (e.key.toLowerCase() === 's') { if (confirm('Arrêter le jeu en cours ?')) H('stop'); }
    else if (e.key === '?') { A.toast('⌨ Espace = suivant · N = jeu suivant · P = pause · S = stop · Ctrl+Z = annuler'); }
  });
  /* --- messages rapides --- */
  const MSGK = 'animo.quickmsg';
  const MSG0 = ['🍹 Le bar ferme dans 15 minutes !', '📸 Photo de groupe : tout le monde devant l\'écran !', '🎤 Karaoké dans 5 minutes', '🍕 Le buffet est ouvert', '🔔 Le jeu reprend dans 2 minutes', '🚗 Pensez à ne pas conduire si vous avez bu', '💃 Tout le monde sur la piste !'];
  const loadMsgs = () => { try { const a = JSON.parse(localStorage.getItem(MSGK)); return Array.isArray(a) && a.length ? a : MSG0.slice(); } catch (e) { return MSG0.slice(); } };
  function quickMsgCard() {
    const box = el('div'), L = loadMsgs(); box.appendChild(el('div', 'small muted', 'Un clic = message affiché sur l\'écran et les téléphones (8 s).'));
    L.forEach((m, i) => { const r = el('div', 'row'); r.style.cssText = 'gap:.3em;align-items:center'; const b = btn(m, () => { H('bcast', { kind: 'message', text: m, style: 'info', to: 'all', secs: 8 }); A.toast('Message envoyé'); }, 'ghost sm'); b.style.cssText = 'flex:1;text-align:left'; r.appendChild(b); r.appendChild(btn('✕', () => { L.splice(i, 1); try { localStorage.setItem(MSGK, JSON.stringify(L)); } catch (e) { /* */ } window._H.paint(true); }, 'ghost sm')); box.appendChild(r); });
    const inp = el('input'); inp.placeholder = 'Ajouter un message rapide…'; inp.onkeydown = (e) => { if (e.key === 'Enter' && inp.value.trim()) { L.push(inp.value.trim()); try { localStorage.setItem(MSGK, JSON.stringify(L)); } catch (er) { /* */ } window._H.paint(true); } }; box.appendChild(inp);
    return sect('⚡ Messages rapides', box);
  }
  (window._liveCards = window._liveCards || []).push(quickMsgCard);
  /* --- checklist --- */
  const CKK = (id) => 'animo.ck.' + id + '.' + CODE();
  /* trois listes à cocher : préparer / juste avant d'ouvrir / fin de soirée (mémorisées par soirée, sur cet appareil) */
  function mkCheck(id, title, intro, items) {
    return function () {
      let done = {}; try { done = JSON.parse(localStorage.getItem(CKK(id))) || {}; } catch (e) { /* */ }
      const box = el('div'); let n = 0; const list = el('div');
      items.forEach(([k, l, auto, hint]) => {
        const a = auto && auto(), on = a || done[k]; if (on) n++;
        const lb = el('label'); lb.style.cssText = 'display:flex;gap:.5em;align-items:flex-start;padding:.2em 0'; const cb = el('input'); cb.type = 'checkbox'; cb.style.cssText = 'width:auto;margin-top:.25em'; cb.checked = !!on; cb.disabled = !!a;
        cb.onchange = () => { done[k] = cb.checked; try { localStorage.setItem(CKK(id), JSON.stringify(done)); } catch (e) { /* */ } window._H.paint(true); };
        const tx = el('span', null, l + (a ? '  ✔ (automatique)' : '')); if (hint) { const h = el('div', 'small muted', hint); tx.appendChild(h); }
        lb.append(cb, tx); list.appendChild(lb);
      });
      const pct = Math.round(n / items.length * 100), head = el('div', 'small', (n === items.length ? '🎉 Tout est prêt : ' : '') + n + ' / ' + items.length + ' points validés (' + pct + ' %)'); head.style.fontWeight = '700';
      const bar = el('div'); bar.style.cssText = 'height:6px;border-radius:4px;background:rgba(255,255,255,.12);margin:.3em 0 .5em;overflow:hidden'; const fill = el('div'); fill.style.cssText = 'height:100%;width:' + pct + '%;background:' + (n === items.length ? '#22c55e' : '#facc15'); bar.appendChild(fill);
      box.append(el('div', 'small muted', intro), head, bar, list);
      box.appendChild(btn('↺ Tout décocher', () => { if (!confirm('Décocher toute cette liste ?')) return; try { localStorage.removeItem(CKK(id)); } catch (e) { /* */ } window._H.paint(true); }, 'ghost sm'));
      return sect(title, box);
    };
  }
  const vdjOn = () => !!(((HS().x || {}).vdj || {}).bridge), nBar = () => !!(((HS().x || {}).bar || {}).items || []).length || !!(HS().wallet && HS().wallet.on);
  const checkPrep = mkCheck('prep', '✅ 1 · Préparer la soirée (les jours avant)', 'À faire tranquillement avant le jour J.', [
    ['prog', '📋 Programme construit (jeux, pauses, animations)', () => (HS().program || []).length > 0],
    ['mt', '⏱ Manches et temps réglés pour chaque jeu', null, 'Avant › Programme › ✏️ de chaque jeu.'],
    ['teams', '👥 Équipes réglées (nombre, noms, couleurs)', null, 'Avant › Équipes & public.'],
    ['bar', '🍹 Buvette configurée (articles, prix)', nBar],
    ['bar2', '🧾 Accès des barmans créés et distribués (QR)', null, 'Buvette › Personnel.'],
    ['acc', '🔑 Accès Co-animateur et équipe créés', null, 'Bouton « Comptes ».'],
    ['music', '🎵 Playlist préparée dans VirtualDJ', null, 'Les morceaux restent dans VirtualDJ : Animo envoie seulement lecture / pause / stop.'],
    ['vdj', '🎧 VirtualDJ connecté à Animo', vdjOn, 'Pendant › Soirée › Musique en cours › « 🎧 Connecter VirtualDJ ».'],
    ['pc', '💻 Dossiers du PC choisis pour la copie (photos, dessins, livre d\'or)', () => P.state === 'ok', 'Avant › Sécurité & checklists › « 💻 Copie sur mon PC ».'],
    ['sl', '🖼 Diaporama des pauses réglé (photos, durée)', null, 'Programme › Pause après › diaporama.'],
    ['spons', '🤝 Sponsors et logos ajoutés (si tu en as)'],
    ['qr', '🖨 QR codes imprimés (entrée, tables)'],
    ['rep', '🧪 Mode répétition lancé une fois en entier', null, 'Avant › Sécurité & checklists › Mode répétition. Puis « Fin de répétition » pour tout remettre à zéro.'],
    ['bk', '💾 Une sauvegarde a été faite', () => (X6().bk || []).length > 0]]);
  const checkJ = mkCheck('jour', '✅ 2 · Juste avant d\'ouvrir (jour J)', 'À cocher sur place, 1 heure avant les invités.', [
    ['batt', '🔋 PC branché au secteur', () => !!(HL.batt && HL.batt.chg)],
    ['screen', '📺 Écran projeté branché, page /screen.html ouverte en plein écran (F11)', null, 'Clique sur le bandeau « Clique pour activer le son », sinon le navigateur bloque les sons.'],
    ['sound', '🔊 Son testé dans la salle (Buzzer, Ding)', null, 'Pendant › Envois › Envoyer un son. Vérifie que la sortie Windows est la bonne (Hercules → sono).'],
    ['vdj', '🎧 VirtualDJ connecté (voyant vert)', vdjOn, 'Sinon : « 🎧 Connecter VirtualDJ » puis double-clique le fichier .bat.'],
    ['deck', '💿 Un morceau est chargé sur la platine et ▶ Lecture testé'],
    ['mic', '🎤 Micro, piles, câbles vérifiés'],
    ['wifi', '📶 Wi-Fi testé (un téléphone en 4G + un en Wi-Fi)'],
    ['qr2', '🖨 QR code affiché à l\'entrée et sur l\'écran'],
    ['ph', '📱 Téléphone animateur chargé, notifications activées, QR du décompte de pause scanné'],
    ['bar3', '🧾 Buvette prête : fond de caisse, barmans connectés'],
    ['mode', '🤖 Mode Automatique ou Manuel choisi'],
    ['bk', '💾 Sauvegarde faite avant d\'ouvrir', () => (X6().bk || []).length > 0],
    ['wait', '👥 Salle d\'attente ouverte : les premiers joueurs se connectent']]);
  const checkFin = mkCheck('fin', '✅ 3 · Fin de soirée', 'À faire quand le dernier jeu est terminé.', [
    ['podium', '🏆 Classement final / podium montré à l\'écran'],
    ['lots', '🎁 Lots et tombola remis'],
    ['thanks', '🙏 Remerciements et sponsors affichés'],
    ['recap', '📊 Récap ouvert aux invités', null, 'Après › Résultats : « Ouvrir le récap ».'],
    ['souv', '🎞️ Liens souvenir (photos + vidéo) partagés', null, 'Avant › Réglages › Liens & QR code.'],
    ['clot', '🧾 Clôture de caisse imprimée (PDF) et caisse comptée', null, 'Buvette › Clôture.'],
    ['pcphoto', '💻 Photos, dessins et livre d\'or bien copiés sur le PC', () => P.state === 'ok', 'Vérifie les dossiers choisis.'],
    ['bk2', '💾 Sauvegarde finale faite'],
    ['relay', '🎧 Relais VirtualDJ arrêté (fenêtre noire fermée)'],
    ['mat', '🔌 Matériel rangé : écran, micro, platine, câbles']]);
  (window._cards = window._cards || []).push(checkPrep, checkJ, checkFin);
  setInterval(() => { pollHealth(); undoBtn(); healthChip(); }, 5000); setTimeout(() => { pollHealth(); undoBtn(); }, 1500);

  /* --- apparence : clair / sombre, gros boutons tablette --- */
  const ap = (n) => { try { return localStorage.getItem('animo.' + n) === '1'; } catch (e) { return false; } };
  const applyAp = () => { document.documentElement.classList.toggle('hlight', ap('hlight')); document.documentElement.classList.toggle('htablet', ap('htablet')); };
  applyAp();
  function apBtns() { const b = document.querySelector('.hostpage .host>.hbar'); if (!b || b.querySelector('.apbtn')) return; const mk = (id, lab, tip) => { const x = btn(lab, () => { try { localStorage.setItem('animo.' + id, ap(id) ? '0' : '1'); } catch (e) { /* */ } applyAp(); }, 'ghost sm'); x.classList.add('apbtn'); x.title = tip; return x; }; const a = mk('hlight', '☀/🌙', 'Mode clair / sombre'), t = mk('htablet', '📱', 'Gros boutons (tablette)'); const ref = b.querySelector('.undobtn') || b.querySelector('.chip'); b.insertBefore(a, ref || null); b.insertBefore(t, ref || null); }
  setInterval(apBtns, 3000); setTimeout(apBtns, 1600);

  /* ================= Lot 3 : buvette ================= */
  function happyCard() {
    const box = el('div'), h = ST().happy || {}, W = HS().wallet; box.appendChild(el('div', 'small muted', "Réduction automatique des jetons entre deux heures (arrondie à l'entier, 1 jeton minimum). Tu peux fixer un prix précis ou exclure un article ci-dessous."));
    const fr = el('input'), to = el('input'), pc = el('input'); fr.type = to.type = 'time'; fr.value = h.from || '18:00'; to.value = h.to || '19:30'; pc.type = 'number'; pc.min = 0; pc.max = 90; pc.value = h.pct == null ? 30 : h.pct; pc.style.width = '5em';
    const save = (on) => act('happy.set', { on, from: fr.value, to: to.value, pct: +pc.value, tz: new Date().getTimezoneOffset() });
    box.appendChild(row(chk('Happy hour activée', !!h.on, (v) => save(v)), el('span', 'small', 'de'), fr, el('span', 'small', 'à'), to, el('span', 'small', '−'), pc, el('span', 'small', '%'), btn('💾 Enregistrer', () => save(!!h.on), 'ghost sm')));
    const bi = ((HS().x || {}).bar || {}).items || [];
    if (bi.length) { box.appendChild(el('div', 'small', 'Prix happy hour par article (laisser vide = réduction %) :')); bi.forEach((it) => { const inp = el('input'); inp.type = 'number'; inp.min = 0; inp.placeholder = '🪙'; inp.style.width = '4.5em'; inp.value = it.hjt == null ? '' : it.hjt; box.appendChild(row(el('span', null, (it.emoji || '🍹') + ' ' + it.name + ' (' + (it.jt == null ? 1 : it.jt) + ' 🪙)'), inp, chk('Exclu', !!it.noHappy, (v) => act('happy.item', { id: it.id, hjt: inp.value, noHappy: v })), btn('OK', () => act('happy.item', { id: it.id, hjt: inp.value, noHappy: !!it.noHappy }), 'ghost sm'))); }); }
    box.appendChild(chk('📺 Afficher le menu de la buvette (avec les stocks) sur l\'écran projeté', !!ST().barBoard, (v) => act('happy.board', { on: v })));
    return sect('🎉 Happy hour & menu à l\'écran', box);
  }
  (window._barCards = window._barCards || []).push(happyCard);
  /* ----- 📱 Liens & QR codes : toutes les pages à ouvrir sur un autre appareil ----- */
  const ORG = () => location.origin;
  function qrModal(title, url, desc) {
    window._H.modal(title, (b) => {
      const q = el('div'); q.style.cssText = 'width:min(300px,80vw);background:#fff;padding:10px;border-radius:.6em;margin:.4em auto'; A.qr(q, url);
      b.append(q, el('div', 'center small muted', desc || 'Scanne avec l\'appareil photo du téléphone ou de la tablette.'), el('code', 'center', url.replace(ORG(), '')), row(btn('📋 Copier le lien', () => window._H.copy(url), 'ghost sm'), btn('↗ Ouvrir', () => window.open(url, '_blank'), 'ghost sm')));
    });
  }
  function linksModal() {
    const c = CODE(), E = '?e=' + c, L = [
      ['👥 Invités', '/play.html' + E, 'Le QR des invités : ils rejoignent la soirée.'],
      ['📺 Écran projeté', '/screen.html' + E, 'À ouvrir sur le PC / la TV branchée au projecteur.'],
      ['🎛 Télécommande tablette', '/remote.html' + E, 'Gros boutons : suivant, arrêter, emojis, message (connecte-toi d\'abord).'],
      ['📱 Pilotage complet sur téléphone', '/host.html' + E + '&tab=jj', 'L\'espace animateur pour circuler dans la salle (connecte-toi avec ton compte).'],
      ['🏆 Page publique (tournoi)', '/t.html' + E, 'Classements, matchs et résultats en lecture seule, sans connexion.'],
      ['🎟 Billetterie / rejoindre avec un ticket', '/ticket.html' + E, 'Pour récupérer son billet ou se réinscrire.'],
      ['📝 Inscriptions des équipes', '/reg.html' + E, 'Les équipes s\'inscrivent elles-mêmes.'],
      ['📸 Récap de la soirée', '/recap.html' + E, 'Classement, photos, livre d\'or et chiffres.'],
      ['🎞️ Souvenir + vidéo (général)', '/souvenir.html' + E, 'Podium, photos et vidéo-souvenir de la soirée (après la fin). Chaque invité a aussi son lien personnel dans son téléphone.']];
    window._H.modal('📱 Liens & QR codes', (b) => {
      b.append(el('div', 'small muted', 'Scanne le QR code avec l\'autre appareil : plus besoin de recopier une adresse. Les accès personnels (buvette, arbitres, co-animateurs) ont leur QR dans leur section.'));
      const g = el('div'); g.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:.7em;margin-top:.6em';
      L.forEach(([t, p, d]) => { const url = ORG() + p, card = el('div', 'card'), q = el('div'); q.style.cssText = 'width:150px;background:#fff;padding:6px;border-radius:.5em;margin:.3em auto;cursor:zoom-in'; A.qr(q, url); q.onclick = () => qrModal(t, url, d);
        card.append(el('b', null, t), q, el('div', 'small muted', d), row(btn('📋', () => window._H.copy(url), 'ghost sm'), btn('🔍 Agrandir', () => qrModal(t, url, d), 'ghost sm'))); g.appendChild(card); });
      b.appendChild(g);
    });
  }
  function qrHeaderBtn() { const b = document.querySelector('.hostpage .host>.hbar'); if (!b || !isHost() || b.querySelector('.qrbtn')) return; const u = btn('📱 QR', linksModal, 'ghost sm'); u.classList.add('qrbtn'); u.title = 'Liens et QR codes de toutes les pages (écran, télécommande, invités…)'; b.insertBefore(u, b.querySelector('.undobtn') || b.querySelector('.hlchip') || b.querySelector('.chip') || null); }
  // petit bouton « QR » à côté de chaque adresse affichée dans l'espace animateur
  function inlineQr() {
    document.querySelectorAll('.hostpage code').forEach((cd) => {
      if (cd.dataset.qrd) return; const t = (cd.textContent || '').trim(); if (!/^(https?:\/\/[^\s]+|\/[\w\-]+\.html\?[^\s]+)$/.test(t)) return;
      cd.dataset.qrd = 1; const url = t.startsWith('/') ? ORG() + t : t; const x = btn('📱 QR', () => qrModal('QR code', url), 'ghost sm'); x.style.marginLeft = '.4em'; cd.after(x);
    });
  }
  setInterval(() => { qrHeaderBtn(); inlineQr(); }, 1500);
  /* ----- 📥 Envois des invités : tout ce que les invités envoient passe par la même chaîne ----- */
  const ENV = { f: 'all' };
  function envCard() {
    const X3 = (HS().x3) || {}, list = X3.env || [], SR = X3.envSrcs || {}, sl = X3.gbSlide, box = el('div');
    box.appendChild(el('div', 'small muted', "Tout ce que les invités envoient (livre d'or, photos du mur et du photomaton, dessins et photos de jeux, dédicaces) suit le même chemin : tu le **valides ou le refuses** (il est alors enregistré dans le dossier du PC), puis tu décides de l'**afficher sur l'écran ou non**, et tu peux lancer un **diaporama** où l'on voit qui a envoyé quoi.".replace(/\*\*/g, '')));
    const chips = el('div', 'btnrow'); [['all', 'Tout']].concat(Object.keys(SR).map((k) => [k, SR[k]])).forEach(([k, l]) => chips.appendChild(btn(l + ' (' + (k === 'all' ? list.length : list.filter((i) => i.s === k).length) + ')', () => { ENV.f = k; window._H.paint(true); }, ENV.f === k ? 'ok sm' : 'ghost sm')));
    box.appendChild(chips);
    const secs = el('input'); secs.type = 'number'; secs.min = 3; secs.max = 60; secs.value = (sl && sl.secs) || 8; secs.style.width = '4.5em';
    box.appendChild(row(el('b', null, '🎞 Diaporama :'), el('span', 'small', ENV.f === 'all' ? 'tout ce qui est validé et affiché' : SR[ENV.f]), secs, el('span', 'small', 's'), btn(sl && sl.on ? '🔁 Relancer' : '▶ Lancer', () => { H('gb.slide', { on: true, secs: +secs.value || 8, src: ENV.f }); H('lobby', { mode: 'gb' }); }, 'ok'), btn('◀', () => H('gb.nav', { d: -1 }), 'ghost sm'), btn('▶', () => H('gb.nav', { d: 1 }), 'ghost sm'), sl && sl.on ? btn('⏹ Arrêter', () => { H('gb.slide', { on: false }); H('lobby', { mode: 'join' }); }, 'ghost sm') : ''));
    const items = list.filter((i) => ENV.f === 'all' || i.s === ENV.f).slice(0, 60); if (!items.length) box.appendChild(el('div', 'muted', 'Rien reçu pour le moment.'));
    const acts = { gb: ['gb.ok', 'gb.no'], wall: ['wall.ok', 'wall.no'], ded: ['ded.ok', 'ded.no'], gal: ['env.ok', 'env.no'] };
    items.forEach((x) => { const c = el('div', 'card'); c.style.margin = '.3em 0';
      c.append(el('div', 'small', ({ ok: '✅', pending: '⏳', no: '🚫' }[x.state] || '') + ' ' + (SR[x.s] || '') + ' — ' + (x.av || '') + ' ' + x.name + (x.text ? ' : ' + x.text : '')));
      if (x.img) { const im = el('img'); im.src = '/m/' + x.img; im.style.cssText = 'max-height:6em;max-width:100%;border-radius:.4em;background:#fff'; c.appendChild(im); }
      const a = acts[x.s]; const b = [];
      if (x.state !== 'ok') b.push(btn('✔ Valider', () => H(a[0], { id: x.id, s: x.s }), 'ok sm'));
      if (x.state !== 'no') b.push(btn('✖ Refuser', () => H(a[1], { id: x.id, s: x.s }), 'ghost sm'));
      if (x.state === 'ok') b.push(btn(x.show ? '🙈 Masquer de l\'écran' : '📺 Afficher sur l\'écran', () => H('env.show', { s: x.s, id: x.id, v: !x.show }), x.show ? 'ok sm' : 'ghost sm'));
      c.appendChild(row(...b)); box.appendChild(c); });
    return sect('📥 Envois des invités', box);
  }
  (window._cards = window._cards || []).push(envCard);

  /* ----- 👁 Aperçu en direct : l'écran géant + l'écran d'un téléphone (panneau flottant, sans clignotement) ----- */
  const PV = { box: null, ph: null, ifr: null, last: '', code: '', auto: true, sel: [], sig: '' };
  const pvOpen = () => { try { return A.store.get('hpv') !== '0'; } catch (e) { return false; } };
  function pvBuild() {
    if (PV.box) return; const b = el('div'); b.id = 'pvbox';
    b.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:120;background:#0b0f2aee;border:2px solid var(--line,#667);border-radius:1em;padding:.4em;box-shadow:0 8px 30px #0008;backdrop-filter:blur(8px);max-width:96vw';
    const head = el('div', 'row sb'); head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:.5em;margin-bottom:.3em;font-weight:800;font-size:.85em;cursor:move';
    const x = btn('✕', () => { A.store.set('hpv', '0'); b.style.display = 'none'; }, 'ghost sm'), big = btn('⛶', () => { b.classList.toggle('pvbig'); pvSize(); }, 'ghost sm'); big.title = 'Agrandir / réduire';
    const pick = btn('📱 Choisir les téléphones', pvPick, 'ghost sm'); head.append(el('span', null, '👁 Aperçu en direct'), el('span', null, [pick, big, x]));
    const body = el('div'); body.style.cssText = 'display:flex;gap:.5em;align-items:flex-start';
    const sc = el('div'); sc.style.cssText = 'position:relative;overflow:hidden;border-radius:.5em;background:#000'; sc.id = 'pvsc';
    const ifr = document.createElement('iframe'); ifr.style.cssText = 'width:1280px;height:720px;border:0;transform-origin:0 0;pointer-events:none;position:absolute;left:0;top:0'; ifr.setAttribute('tabindex', '-1'); sc.appendChild(ifr);
    const lab1 = el('div', 'small muted center', '📺 Écran géant'); const c1 = el('div'); c1.append(sc, lab1);
    const phw = el('div'); phw.style.cssText = 'position:relative;overflow:hidden;border:3px solid #999;border-radius:1.2em;background:var(--bg,#1b2150)'; phw.id = 'pvph';
    const ph = el('div', 'blocks'); ph.style.cssText = 'width:340px;transform-origin:0 0;position:absolute;left:0;top:0;padding:.6em;pointer-events:none'; phw.appendChild(ph);
    const lab2 = el('div', 'small muted center', '📱 Téléphone des invités'); const c2 = el('div'); c2.append(phw, lab2);
    const real = el('div'); real.style.cssText = 'display:flex;gap:.4em;align-items:flex-start'; PV.real = real; PV.c2 = c2;
    body.append(c1, c2, real); b.append(head, body); document.body.appendChild(b); Object.assign(PV, { box: b, ph, ifr, sc, phw });
    let dx = 0, dy = 0, drag = false; head.onpointerdown = (e) => { if (e.target.closest('button')) return; drag = true; const r = b.getBoundingClientRect(); dx = e.clientX - r.left; dy = e.clientY - r.top; head.setPointerCapture(e.pointerId); }; head.onpointermove = (e) => { if (!drag) return; b.style.left = Math.max(0, e.clientX - dx) + 'px'; b.style.top = Math.max(0, e.clientY - dy) + 'px'; b.style.right = 'auto'; b.style.bottom = 'auto'; }; head.onpointerup = () => { drag = false; };
    pvSize();
  }
  function pvSize() {
    const big = PV.box.classList.contains('pvbig'), w = Math.min(big ? 760 : 400, window.innerWidth - 220), h = Math.round(w * 9 / 16), ph = Math.min(h + 60, 420), pw = Math.round(ph * 0.5);
    PV.sc.style.width = w + 'px'; PV.sc.style.height = h + 'px'; PV.ifr.style.transform = 'scale(' + (w / 1280) + ')';
    PV.phw.style.width = pw + 'px'; PV.phw.style.height = ph + 'px'; PV.ph.style.transform = 'scale(' + (pw / 340) + ')';
    const n = Math.max(1, (PV.pids || []).length), rw = Math.max(110, Math.round((big ? 330 : 190) / (n > 2 ? 1.5 : 1))), rh = Math.round(rw * 2);
    PV.real.querySelectorAll('.pvph').forEach((d) => { d.style.width = rw + 'px'; d.style.height = rh + 'px'; const f = d.querySelector('iframe'); f.style.transform = 'scale(' + (rw / 380) + ')'; });
  }
  function pvPick() {
    window._H.modal('📱 Téléphones à afficher dans l\'aperçu', (b, close) => {
      const auto = check('pvauto', 'Automatique : montrer les téléphones des joueurs en action (duel, dessinateur, joueur dont c\'est le tour)', { v: PV.auto, on: (v) => { PV.auto = v; } }); auto.querySelector('input').checked = PV.auto; b.appendChild(auto);
      b.appendChild(el('div', 'small muted', 'Ou choisis jusqu\'à 4 invités (ça remplace l\'automatique) :')); const sel = new Set(PV.sel), list = el('div'); list.style.cssText = 'max-height:50vh;overflow:auto';
      (HS().players || []).forEach((p) => { const r = check('pvp' + p.id, (p.av || '') + ' ' + p.name + (p.on ? '' : ' (hors ligne)'), { v: sel.has(p.id), on: (v) => { if (v) { if (sel.size >= 4) { A.toast('4 téléphones maximum'); return; } sel.add(p.id); } else sel.delete(p.id); } }); r.querySelector('input').checked = sel.has(p.id); list.appendChild(r); }); b.appendChild(list);
      b.appendChild(row(btn('✔ Appliquer', () => { PV.sel = [...sel]; PV.sig = ''; close(); pvTick(); }, 'ok'), btn('Aucun (téléphone type)', () => { PV.sel = []; PV.auto = false; PV.sig = ''; close(); pvTick(); }, 'ghost sm')));
    });
  }
  function pvTick() {
    if (!pvOpen() || !CODE() || !document.querySelector('.hostpage .host')) { if (PV.box) PV.box.style.display = 'none'; return; }
    pvBuild(); PV.box.style.display = '';
    if (PV.code !== CODE()) { PV.code = CODE(); PV.ifr.src = '/screen.html?e=' + CODE() + '&preview=1'; }
    const pl = HS().players || [], want = (PV.sel.length ? PV.sel : (PV.auto ? (HS().focus || []) : [])).filter((id) => pl.some((p) => p.id === id)).slice(0, 4), sg = want.join(',') + '|' + CODE();
    if (sg !== PV.sig) { PV.sig = sg; PV.pids = want; PV.real.textContent = ''; want.forEach((id) => { const p = pl.find((x) => x.id === id), d = el('div'); d.className = 'pvph'; d.style.cssText = 'position:relative;overflow:hidden;border:3px solid #999;border-radius:1.1em;background:#000'; const f = document.createElement('iframe'); f.style.cssText = 'width:380px;height:760px;border:0;transform-origin:0 0;pointer-events:none;position:absolute;left:0;top:0'; f.setAttribute('tabindex', '-1'); f.src = '/play.html?e=' + CODE() + '&pv=' + encodeURIComponent(id) + '&pt=' + encodeURIComponent(p.tk || ''); const lab = el('div', 'small center'); lab.style.cssText = 'position:absolute;left:0;right:0;bottom:0;background:#000b;color:#fff;font-weight:800;padding:.1em;z-index:2'; lab.textContent = (p.av || '') + ' ' + p.name; d.append(f, lab); PV.real.appendChild(d); }); PV.c2.style.display = want.length ? 'none' : ''; pvSize(); }
    const v = (HS().pview) || [], k = JSON.stringify(v);
    if (k !== PV.last) { PV.last = k; PV.ph.textContent = ''; try { A.render(PV.ph, v.length ? v : [{ t: 'wait', text: '…' }], { role: 'player', send() {} }); } catch (e) { PV.ph.textContent = '…'; } }
  }
  function pvBtn() { const b = document.querySelector('.hostpage .host>.hbar'); if (!b || b.querySelector('.pvbtn')) return; const u = btn('👁 Aperçu', () => { A.store.set('hpv', pvOpen() ? '0' : '1'); pvTick(); if (PV.box && !pvOpen()) PV.box.style.display = 'none'; }, 'ghost sm'); u.classList.add('pvbtn'); u.title = 'Voir en direct ce que voient le public sur l\'écran géant et sur leur téléphone'; b.insertBefore(u, b.querySelector('.qrbtn') || b.querySelector('.undobtn') || null); }
  function modeBtns() { const b = document.querySelector('.hostpage .host>.hbar'); if (!b || !isHost()) return; const S0 = window._H.SNAP, au = !!(S0 && S0.host && S0.host.auto);
    let a = b.querySelector('.autobtn'); if (!a) { a = btn('', () => window._H.H('auto', { on: !(window._H.SNAP && window._H.SNAP.host && window._H.SNAP.host.auto) }), 'ghost sm'); a.classList.add('autobtn'); b.insertBefore(a, b.querySelector('.pvbtn') || b.querySelector('.undobtn') || null); }
    const at = au ? '🤖 Auto : OUI' : '✋ Auto : NON'; if (a.textContent !== at) { a.textContent = at; a.className = 'btn sm autobtn ' + (au ? 'ok' : 'ghost'); a.title = au ? 'Soirée automatique : les jeux s\'enchaînent seuls. Clique pour repasser en manuel.' : 'Mode manuel : tu lances chaque jeu. Clique pour passer en automatique.'; }
    let k = b.querySelector('.tilesbtn'); if (!k) { k = btn('', () => window._H.toggleTiles && window._H.toggleTiles(), 'ghost sm'); k.classList.add('tilesbtn'); b.insertBefore(k, b.querySelector('.autobtn').nextSibling); }
    const open = window._H.tilesOpen && window._H.tilesOpen(), kt = open ? '🔒 Verrouiller les tuiles' : '🔓 Tuiles'; if (k.textContent !== kt) { k.textContent = kt; k.className = 'btn sm tilesbtn ' + (open ? 'ok' : 'ghost'); k.title = 'Déverrouiller pour déplacer / redimensionner les tuiles de cet onglet'; } }

  /* ----- prévision de la soirée (onglet Programme) ----- */
  function forecastCard() {
    const f = HS().forecast; if (!f) return null; const box = el('div'), col = f.score >= 80 ? '#22c55e' : f.score >= 62 ? '#eab308' : '#f97316';
    const top = el('div'); top.style.cssText = 'display:flex;align-items:center;gap:1em;flex-wrap:wrap';
    const big = el('div', null, f.score + ' %'); big.style.cssText = 'font-size:2.4em;font-weight:900;color:' + col; const tx = el('div'); tx.append(el('div', null, f.label), el('div', 'small muted', f.ambiance.label + ' prévue · ' + f.total + ' min de programme')); top.append(big, tx); box.appendChild(top);
    const bar = el('div'); bar.style.cssText = 'height:10px;border-radius:6px;background:rgba(255,255,255,.12);margin:.6em 0;overflow:hidden'; const fill = el('div'); fill.style.cssText = 'height:100%;width:' + f.score + '%;background:' + col; bar.appendChild(fill); box.appendChild(bar);
    const cv = el('div'); cv.style.cssText = 'display:flex;align-items:flex-end;gap:3px;height:70px;margin:.5em 0'; f.curve.forEach((c) => { const b = el('div'); b.title = c.emoji + ' ' + c.title + ' · énergie ~' + c.en + ' · ' + c.mins + ' min'; b.style.cssText = 'flex:1;min-width:6px;border-radius:4px 4px 0 0;height:' + Math.max(8, c.en * 0.7) + 'px;background:' + (c.en >= 68 ? '#f97316' : c.en >= 50 ? '#eab308' : '#60a5fa'); cv.appendChild(b); }); box.append(el('div', 'small muted', 'Ambiance prévue au fil de la soirée (bleu = calme, orange = chaud) :'), cv);
    { const lg = el('div', 'small muted', '🟦 bleu = calme (énergie < 50) · 🟨 jaune = moyen (50 à 67) · 🟧 orange = chaud (68 et plus). Survole une barre pour voir le jeu.'); box.appendChild(lg); }
    f.good.forEach((g) => box.appendChild(el('div', 'small', '✅ ' + g))); f.tips.forEach((g) => box.appendChild(el('div', 'small', g)));
    if ((f.adj || []).length) { const ad = el('div', 'card'); ad.append(el('b', null, '🛠 Ajustements proposés'), el('div', 'small muted', 'Un clic applique le changement à ton programme (tu peux annuler avec « Annuler » en haut).')); f.adj.forEach((a) => ad.appendChild(row(el('span', 'small', a.text), btn('✔ Appliquer', async () => { const r = await window._H.H('adjust', { key: a.key }); if (r && r.err) A.toast(r.err); else { A.toast('Appliqué ✔ — ajouté à ton programme'); await reloadProg(); } }, 'ok sm')))); if (f.adj.length > 1) ad.appendChild(row(btn('✔ Tout appliquer (' + f.adj.length + ')', async () => { await window._H.H('adjust', { all: true }); A.toast('Tout appliqué ✔'); await reloadProg(); }, 'ok'))); box.appendChild(ad); }
    box.appendChild(el('div', 'small muted', 'Estimation automatique d\'après l\'ordre, la variété, les pauses, la durée et le nombre de joueurs. Ce n\'est pas une garantie : à toi de juger.'));
    return sect('🔮 Prévision de la soirée', box);
  }
  window._H.forecastCard = forecastCard;
  const prog9 = V.prog; V.prog = (root) => { prog9(root); if (!isHost()) return; const c = forecastCard(); if (c) root.insertBefore(c, root.firstChild); };
  setInterval(() => { pvBtn(); pvTick(); modeBtns(); }, 1000);
  init().then(() => { chip(); setInterval(() => { if (CODE()) sync(); }, 8000); setInterval(checkSto, 120000); checkSto(); setInterval(chip, 1500); });
})();

/* ⏳ pendant une pause : le temps qui reste, bien visible sur le téléphone de l'animateur (quel que soit l'onglet) + alertes 1 min / 30 s / 15 s / 5 s / fin */
(function () {
  const A = window.A, fmt = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); let bar = null, lbl = null, vdjL = null, btnN = null, qrB = null, lock = null, sent = {}, lastKey = '', baseTitle = document.title, ac = null;
  const beep = (f, d) => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.value = 0.25; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d); } catch (e) { /* */ } };
  const say = (t) => { try { const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* */ } };
  const wake = async () => { try { if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) { /* */ } };
  document.addEventListener('visibilitychange', () => { if (bar && document.visibilityState === 'visible') wake(); });
  window._pauseQR = () => { const x = ((window._H.SNAP || {}).host || {}).x || {}, url = location.origin + '/pause.html?e=' + (typeof window._H.CODE === 'function' ? window._H.CODE() : window._H.CODE) + '&k=' + (x.pkey || ''); const ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(2,6,23,.94);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:1em'; const q = document.createElement('div'); q.style.cssText = 'width:min(320px,80vw);background:#fff;padding:12px;border-radius:.6em'; A.qr(q, url); const t = document.createElement('div'); t.style.cssText = 'font-size:1.15em;margin:.8em;max-width:26em'; t.textContent = '📱 Scanne ce QR code avec ton téléphone : le décompte de chaque pause s\'y affichera en grand, avec bips, voix et vibrations (1 min, 30 s, 15 s, 5 s, fin). Une seule fois pour toute la soirée.'; const l = document.createElement('div'); l.style.cssText = 'font-size:.7em;opacity:.7;word-break:break-all;max-width:26em'; l.textContent = url; const c = document.createElement('button'); c.textContent = 'Fermer'; c.style.cssText = 'margin-top:1em;padding:.6em 1.6em;border-radius:2em;border:0;font-weight:800;font-size:1.1em'; c.onclick = () => ov.remove(); ov.append(q, t, l, c); document.body.appendChild(ov); };
  window._enableHostPush = async () => { const vap = ((window._H.SNAP || {}).ev || {}).vapid; if (!(vap && 'serviceWorker' in navigator && 'PushManager' in window)) return A.toast("Notifications non disponibles sur cet appareil (sur iPhone, ajoute d'abord le site à l'écran d'accueil)"); const perm = await Notification.requestPermission(); if (perm !== 'granted') return A.toast('Notifications refusées'); const reg = await navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready), key = Uint8Array.from(atob(vap.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)); const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })); await A.api('/api/hostpush', { e: (typeof window._H.CODE === 'function' ? window._H.CODE() : window._H.CODE), sub: sub.toJSON() }); A.toast('Alertes activées sur ce téléphone ✔'); };
  setInterval(() => {
    let b = null, np = 1; try { const S = window._H.SNAP.host; b = (S.x || {}).brk; np = (S.x6 || {}).hostPush; } catch (e) { b = null; }
    if (!b) { if (bar) { bar.remove(); bar = null; if (lock) { try { lock.release(); } catch (e) { /* */ } lock = null; } } if (lastKey) { document.title = baseTitle; lastKey = ''; sent = {}; } return; }
    if (!bar) { bar = document.createElement('div'); bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:9999;text-align:center;padding:.45em .6em;font-weight:900;font-size:1.15em;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.5)'; lbl = document.createElement('div'); btnN = document.createElement('button'); qrB = document.createElement('button'); qrB.textContent = '📱 QR : voir le décompte sur mon téléphone'; qrB.style.cssText = 'font-size:.7em;margin:.3em .4em 0;padding:.3em .8em;border-radius:1em;border:0;font-weight:700'; qrB.onclick = () => window._pauseQR(); btnN.style.cssText = 'font-size:.7em;margin-top:.3em;padding:.3em .8em;border-radius:1em;border:0;font-weight:700'; btnN.onclick = () => { beep(660, 0.15); window._enableHostPush(); }; vdjL = document.createElement('div'); vdjL.style.cssText = 'font-size:.7em;font-weight:600;margin-top:.2em'; bar.append(lbl, vdjL, btnN, qrB); document.body.appendChild(bar); wake(); }
    if (lastKey && lastKey !== b.endsAt) sent = {}; const left = Math.max(0, Math.ceil((b.endsAt - A.now()) / 1000)); lastKey = b.endsAt;
    lbl.textContent = '☕ ' + b.title + ' — il reste ' + fmt(left) + (left <= 0 ? ' · c\'est l\'heure de reprendre !' : left <= 60 ? ' · on reprend bientôt' : '');
    { const v = ((window._H.SNAP.host || {}).x || {}).vdj; if (v && (v.pending || (v.log || []).length) ) { vdjL.style.display = ''; vdjL.textContent = v.bridge ? '🎧 VirtualDJ : relais connecté 🟢' + (v.pending ? ' · ' + v.pending + ' ordre(s) en cours' : '') : '🎧 VirtualDJ : relais NON connecté 🔴' + (v.pending ? ' · ' + v.pending + ' ordre(s) en attente (lance vdj-bridge.js sur le PC de VirtualDJ)' : ''); } else vdjL.style.display = 'none'; }
    btnN.textContent = '🔔 Activer l\'alerte même téléphone verrouillé'; btnN.style.display = np ? 'none' : '';
    bar.style.background = left <= 0 ? '#dc2626' : left <= 60 ? '#ea580c' : '#0f766e'; document.title = '☕ ' + fmt(left) + ' · ' + baseTitle.replace(/^☕ [0-9:]+ · /, '');
    [[60, 'Plus qu\'une minute de pause', [300, 150, 300]], [30, 'Trente secondes', [300, 150, 300]], [15, 'Quinze secondes', [300, 150, 300]], [5, 'Cinq secondes', [200, 100, 200]], [0, 'La pause est terminée', [600, 200, 600, 200, 600]]].forEach(([th, txt, vib]) => { if (left <= th && !sent[th]) { sent[th] = 1; if (left >= th - 4) { try { navigator.vibrate && navigator.vibrate(vib); } catch (e) { /* */ } beep(th ? 880 : 520, th ? 0.25 : 0.8); if (th !== 5) say(txt); A.toast('☕ ' + txt + ' !'); } } });
  }, 500);
})();
