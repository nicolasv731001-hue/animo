/* Animo — régie animateur / co-animateur */
(function () {
  'use strict';
  const C = window.CATALOG, $ = A.$, el = A.el, app = $('#app');
  const GAMES = C.GAMES, ANIMS = C.ANIMS, byKey = (k, kind) => (kind === 'anim' ? ANIMS : GAMES).find((x) => x.key === k);
  let ME = null, CODE = A.q('e'), EVD = null, SNAP = null, TAB = A.q('tab') || A.store.get('htab') || 'th', stopStream = null, BODY = null, CURG = A.store.get('hgrp') || '';
  const D = {}; // brouillons de formulaires (survivent aux rafraîchissements)

  /* ---------- petits constructeurs de formulaire ---------- */
  const btn = (label, fn, cls) => { if (typeof label === 'string' && /\p{L}{2}/u.test(label)) label = label.replace(/^[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}➕✔✖↺\s]+/u, '') || label; /* un seul code visuel : le texte ; l'icône reste quand elle est seule */ const b = el('button', 'btn ' + (cls || ''), label); b.type = 'button'; b.onclick = async () => { b.disabled = true; try { await fn(b); } catch (e) { A.toast(e.message); } b.disabled = false; }; return b; };
  const field = (label, node) => { const w = el('div'); w.append(el('label', 'f', label), node); return w; };
  function input(key, ph, o) { o = o || {}; const i = el('input'); i.type = o.type || 'text'; i.placeholder = ph || ''; if (o.min != null) i.min = o.min; if (o.max != null) i.max = o.max; if (o.step) i.step = o.step; if (D[key] != null) i.value = D[key]; else if (o.v != null) { i.value = o.v; D[key] = o.v; } i.oninput = () => { D[key] = i.value; o.on && o.on(i.value); }; return i; }
  function select(key, opts, o) { o = o || {}; const s = el('select'); opts.forEach(([v, l]) => { const x = el('option', null, l); x.value = v; s.appendChild(x); }); if (D[key] == null) D[key] = o.v != null ? o.v : opts[0][0]; s.value = D[key]; s.onchange = () => { D[key] = s.value; o.on && o.on(s.value); }; return s; }
  function check(key, label, o) { o = o || {}; const w = el('label', 'row'), c = el('input'); c.type = 'checkbox'; c.style.width = 'auto'; if (D[key] == null) D[key] = !!o.v; c.checked = !!D[key]; c.onchange = () => { D[key] = c.checked; o.on && o.on(c.checked); }; w.append(c, el('span', null, label)); return w; }
  function area(key, ph, rows) { const t = el('textarea'); t.placeholder = ph || ''; t.rows = rows || 4; if (D[key] != null) t.value = D[key]; t.oninput = () => { D[key] = t.value; }; return t; }
  const H = async (a, d) => { try { const r = await A.api('/api/host', { e: CODE, a, d: d || {} }); if (r && r.ask && window._H.whoAsk) { window._H.whoAsk(r.ask, r.title, r.warn); return { ok: true, ask: r.ask }; } return r; } catch (e) { A.toast(e.message); throw e; } };
  const modal = (title, build) => { const m = el('div', 'modal'), box = el('div', 'box'); m.appendChild(box); const h = el('div', 'row sb'); h.append(el('h2', null, title), btn('✕', () => m.remove(), 'ghost sm')); box.append(h); build(box, () => m.remove()); m.onclick = (e) => { if (e.target === m) m.remove(); }; document.body.appendChild(m); return m; };
  const copy = (txt) => { try { navigator.clipboard.writeText(txt); A.toast('Copié !'); } catch (e) { prompt('Copie ce lien :', txt); } };
  const uploadImg = async (file, kind) => { const bl = await A.resize(file, 900); return A.upload(bl, { kind: kind || 'host', e: CODE }); };
  function filePick(label, accept, onFile, cls) { const f = el('input'); f.type = 'file'; f.accept = accept; f.hidden = true; const b = btn(label, async (bb) => { f.click(); }, cls || 'ghost sm'); f.onchange = async () => { if (!f.files[0]) return; b.textContent = '…'; try { await onFile(f.files[0]); } catch (e) { A.toast(e.message); } b.textContent = label; f.value = ''; }; const w = el('span'); w.append(b, f); if (/^image/.test(accept) && matchMedia('(pointer:coarse)').matches) { /* sur téléphone : aussi l'appareil photo */ const p = btn('📷 Prendre', () => { f.setAttribute('capture', 'environment'); f.click(); setTimeout(() => f.removeAttribute('capture'), 500); }, 'ghost sm'); p.title = 'Prendre une photo'; w.append(p); } return w; }

  /* ---------- connexion ---------- */
  async function showInvite() {
    app.textContent = ''; A.theme('kermesse'); const c = el('div', 'card login'), nm = input('ivn', 'Ton prénom');
    c.append(el('h1', 'center', '🤝 Invitation co-animateur'), el('p', 'muted center', 'Tu as été invité(e) à aider à animer cette soirée.'), nm, btn('Rejoindre', async () => { try { const r = await A.api('/api/invite/accept', { token: A.q('invite'), name: nm.value }); A.store.set('tok', r.token); location.href = '/host.html' + (A.q('e') ? '?e=' + A.q('e') : ''); } catch (e) { /* toast */ } }));
    app.appendChild(c);
  }
  async function showLogin() {
    if (A.q('invite')) return showInvite();
    app.textContent = ''; A.theme('kermesse'); let st = {}; try { st = await A.api('/api/setup'); } catch (e) { /* */ }
    const c = el('div', 'card login'); c.append(el('h1', 'center', '🎤 Espace animateur'));
    const l = input('lg', 'Identifiant'), k = input('cd', 'Code', { type: 'password' }), key = st.needsSetup && st.needsKey ? input('sk', 'Clé d\'installation', { type: 'password' }) : null;
    c.append(el('p', 'center muted', st.needsSetup ? 'Première utilisation : crée ton compte animateur.' : 'Connecte-toi avec ton identifiant et ton code.'), field('Identifiant', l), field('Code', k)); if (key) c.append(field('Clé d\'installation (SETUP_KEY)', key));
    const err = el('div', 'fb ko hidden'); c.append(err);
    const go = btn(st.needsSetup ? 'Créer mon compte' : 'Connexion', async () => {
      err.classList.add('hidden');
      try { if (st.needsSetup) await A.api('/api/setup', { login: l.value, code: k.value, key: key && key.value }); const r = await A.api('/api/login', { login: l.value, code: k.value }); A.store.set('tok', r.token); ME = r; D.cd = ''; boot(); }
      catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
    }, 'block'); c.append(go); k.onkeydown = (e) => { if (e.key === 'Enter') go.click(); };
    c.append(el('a', null, '← Accueil')); c.lastChild.href = '/'; c.lastChild.style.cssText = 'display:block;text-align:center;margin-top:1em'; app.appendChild(c);
  }
  async function boot() {
    try { ME = await A.api('/api/me'); } catch (e) { return showLogin(); }
    CODE ? openEvent(CODE) : showEvents();
  }
  const bar = (title, right) => { const b = el('div', 'card hbar'); b.append(el('h1', null, title), el('span', 'grow'), right || '', el('span', 'chip', (ME.role === 'host' ? '🎤 ' : '🤝 ') + ME.login), btn('Déconnexion', async () => { try { await A.api('/api/logout', {}); } catch (e) { /* */ } A.store.set('tok', null); location.href = '/host.html'; }, 'ghost sm')); return b; };

  /* ---------- liste des soirées ---------- */
  async function showEvents() {
    if (stopStream) { stopStream(); stopStream = null; } app.textContent = ''; A.theme('kermesse'); document.body.classList.add('homeh'); const list = await A.api('/api/events');
    app.appendChild(bar('Mes soirées', ME.role === 'host' ? el('span', 'row', [btn('📊 Historique', history, 'ghost sm'), btn('🆘 Aide', help, 'ghost sm'), ME.main ? btn('👥 Comptes', accounts, 'ghost sm') : '']) : el('span', 'row', [btn('🆘 Aide', help, 'ghost sm')])));
    if (ME.role === 'host') { const n = el('div', 'card newev'), nm = input('nn', 'Nom de la soirée (ex : Anniversaire de Vio)');
      let tpls = []; try { tpls = await A.api('/api/templates'); } catch (e) { /* */ }
      const tp = select('ntp', [['', 'Soirée vide']].concat(tpls.map((t) => [t.id, t.name + ' (' + t.n + ' jeux · ~' + t.mins + ' min)'])), { v: '' }), dt = input('ndt', 'Date prévue', { type: 'date' });
      /* le style suit l'occasion (modèle ou nom de la soirée) tant que l'animateur n'a pas choisi lui-même */
      let mine = !!D.nst; const chosen = el('b'), say = () => { chosen.textContent = (C.THEMES.find((t) => t.id === pick.val()) || {}).name; };
      const pick = A.stylePicker(D.nst || 'kermesse', (id) => { mine = true; D.nst = id; say(); }); say();
      const GUESS = [[/enfant|kids|\b([3-9]|1[0-2]) ans/i, 'kids'], [/anniv|\bans\b/i, 'anniv'], [/mariage|noces|\bpacs\b/i, 'mariage'], [/baby|bébé|naissance|bapt[eê]me/i, 'bebe'], [/retraite|départ|pot de/i, 'depart'], [/no[eë]l/i, 'noel'], [/réveillon|nouvel an|jour de l.an|31 d/i, 'nouvelan'], [/valentin/i, 'valentin'], [/hallow/i, 'halloween'], [/pâques|paques/i, 'paques'], [/carnaval/i, 'carnaval'], [/14 juillet|bal pop/i, 'tricolore'], [/karaok/i, 'karaoke'], [/loto|bingo/i, 'loto'], [/casino|poker/i, 'casino'], [/foot|match|tournoi|sport|judo/i, 'foot'], [/bière|biere|oktober/i, 'oktober'], [/entreprise|séminaire|seminaire|team/i, 'entreprise'], [/disco/i, 'disco'], [/80/, 'annees80'], [/plage|été|camping/i, 'plage']];
      const guess = () => { if (mine) return; const t = tpls.find((x) => x.id === tp.value), k = (GUESS.find(([re]) => re.test(nm.value)) || [])[1]; pick.set(k || (t && t.theme) || 'kermesse'); say(); };
      nm.addEventListener('input', guess); tp.addEventListener('change', guess); guess();
      const f = el('div', 'nform'); f.append(field('Nom', nm), field('Programme de départ', tp), field('Date', dt)); const st = el('div', 'stcat'); st.append('Style de la soirée : ', chosen);
      n.append(el('h3', null, 'Nouvelle soirée'), f, st, pick, el('p', 'small muted', 'Le style habille l\'écran projeté, les téléphones et ta régie. Il se change à tout moment dans Avant › Réglages, même pendant la soirée.'), btn('Créer la soirée', async () => { const r = await A.api('/api/events', { name: nm.value || 'Ma soirée', theme: pick.val(), tpl: tp.value || undefined, date: D.ndt || '' }); D.nst = ''; location.href = '/host.html?e=' + r.code; }, 'big1')); app.appendChild(n); }
    const grp = { live: '🔴 En direct', prep: '📅 À venir (en préparation)', ended: '✅ Terminées' }; const g = el('div'); g.style.cssText = 'display:grid;gap:.7em;margin-top:.8em;grid-template-columns:repeat(auto-fill,minmax(18em,1fr))';
    if (list.length > 1) { const sm = el('div', 'card small muted'); sm.textContent = '📊 ' + list.length + ' soirée(s) · ' + list.filter((e) => e.status === 'live').length + ' en direct · ' + list.filter((e) => e.status === 'prep').length + ' à venir · ' + list.filter((e) => e.status === 'ended').length + ' terminée(s) · ' + list.reduce((a, e) => a + e.players, 0) + ' invités au total · ' + list.reduce((a, e) => a + (e.drinks || 0), 0) + ' boissons servies'; app.appendChild(sm); }
    list.sort((a, b) => ['live', 'prep', 'ended'].indexOf(a.status) - ['live', 'prep', 'ended'].indexOf(b.status) || (a.status === 'prep' ? ((a.date || 'z') < (b.date || 'z') ? -1 : 1) : b.created - a.created));
    let lastSt = ''; list.forEach((e) => { if (e.status !== lastSt) { lastSt = e.status; const h = el('h3', null, grp[e.status] || e.status); h.style.gridColumn = '1/-1'; g.appendChild(h); } const th = C.THEMES.find((t) => t.id === e.theme) || C.THEMES[0], c = el('div', 'card evc'); A.applyStyle(th, c.appendChild(el('div', 'evb'))); c.style.setProperty('--ec', th.g); c.append(el('div', 'evs', th.name || ''), el('h3', null, e.name), el('div', 'muted small', (e.date ? '📅 ' + new Date(e.date).toLocaleDateString('fr-FR') + ' · ' : '') + 'Code ' + e.code + ' · ' + ({ prep: 'en préparation', live: 'en direct', ended: 'terminée' }[e.status] || e.status) + ' · ' + e.players + ' joueurs · ' + e.items + ' jeux'));
      const r = el('div', 'row'); r.style.marginTop = '.6em'; r.append(btn('Ouvrir', () => { location.href = '/host.html?e=' + e.code; }));
      if (ME.role === 'host') { r.append(btn('Dupliquer', async () => { const x = await A.api('/api/events', { name: e.name + ' (copie)', copyFrom: e.code }); location.href = '/host.html?e=' + x.code; }, 'ghost sm'), btn('🗑', async () => { if (confirm('Supprimer définitivement « ' + e.name + ' » ?')) { await A.api('/api/event/delete', { e: e.code }); showEvents(); } }, 'danger sm')); }
      c.append(r); g.appendChild(c); });
    if (!list.length) g.appendChild(el('div', 'muted', 'Aucune soirée pour le moment.')); app.appendChild(g);
  }

  async function ratingsBox(r) {
    const d = await A.api('/api/ratings?e=' + r.code);
    modal('⭐ Avis — ' + r.name, (box) => {
      box.append(el('p', null, 'Note moyenne : ' + String(d.avg).replace('.', ',') + ' / 5 sur ' + d.n + ' avis'));
      d.dist.forEach((n, i) => { const w = d.n ? Math.round(n / d.n * 100) : 0, row2 = el('div', 'row'); row2.append(el('span', null, (i + 1) + ' ★'), (() => { const b = el('div'); b.style.cssText = 'flex:1;height:.6em;border-radius:1em;background:linear-gradient(90deg,#facc15 ' + w + '%,var(--line) ' + w + '%)'; return b; })(), el('span', 'small muted', String(n))); box.appendChild(row2); });
      if (d.comments.length) box.appendChild(el('h3', null, 'Commentaires')); d.comments.forEach((c) => box.appendChild(el('div', 'gbi', '« ' + c.c + ' » — ' + c.s + ' ★')));
    });
  }
  async function help() {
    const sup = ME.support || '';
    modal('🆘 Aide et contact', (box, close) => {
      box.append(el('h3', null, 'Un souci pendant une soirée ?'), el('ul', 'small', [
        el('li', null, 'Un téléphone ne se connecte plus : il suffit de rescanner le QR code, le joueur retrouve son score.'),
        el('li', null, 'L\'écran géant est figé : recharge la page (F5), la soirée continue.'),
        el('li', null, 'Un invité indésirable : carte « Joueurs » → exclure (puis 🗑 pour l\'effacer de la liste).'),
        el('li', null, 'Avant une grosse soirée : fais une répétition avec des joueurs fictifs (onglet Avant).')]));
      const cat = select('hc', [['panne', '🔴 Panne / bug'], ['question', '❓ Question'], ['idee', '💡 Idée / amélioration'], ['facturation', '🧾 Facturation']]), msg = el('textarea'); msg.rows = 4; msg.placeholder = 'Décris ce qui se passe (que faisais-tu ? que voyais-tu ?)';
      box.append(el('h3', null, 'Écrire au support'), field('Sujet', cat), msg, btn('📨 Envoyer', async () => { try { const e = (location.search.match(/e=([A-Z0-9]+)/) || [])[1] || ''; await A.api('/api/support', { msg: msg.value, cat: cat.value, e }); A.toast('Message envoyé, merci !'); close(); } catch (x) { A.toast(x.message || 'Erreur'); } }));
      if (sup) box.append(el('p', 'small muted', 'Tu peux aussi écrire à : ' + sup));
      if (ME.main) box.append(el('hr'), btn('📥 Demandes reçues', () => { close(); inbox(); }, 'ghost'));
    });
  }
  async function inbox() {
    const d = await A.api('/api/support');
    modal('📥 Demandes reçues (' + d.list.filter((x) => x.status !== 'done').length + ' à traiter)', (box, close) => {
      if (!d.list.length) box.append(el('p', 'muted', 'Aucune demande.'));
      d.list.forEach((x) => { const c = el('div', 'gbi'); c.append(el('div', 'small muted', new Date(x.t).toLocaleString('fr-FR') + ' · ' + x.login + (x.e ? ' · soirée ' + x.e : '') + ' · ' + x.cat + (x.status === 'done' ? ' · ✅ traité' : '')), el('div', null, x.msg), el('div', 'small muted', x.ua + ' · serveur ' + x.up + ' s · ' + x.rss + ' Mo'), btn(x.status === 'done' ? '↩ Rouvrir' : '✅ Marquer traité', async () => { await A.api('/api/support/resolve', { id: x.id }); close(); inbox(); }, 'ghost sm')); box.appendChild(c); });
    });
  }
  async function history() {
    const rows = await A.api('/api/history');
    modal('📊 Historique des soirées', (box) => {
      if (!rows.length) { box.append(el('p', 'muted', 'Aucune soirée terminée ou jouée pour le moment.')); return; }
      const mx = (k) => Math.max(1, ...rows.map((r) => r[k] || 0)), bar = (v, m, c) => { const d = el('div'); d.style.cssText = 'height:.55em;border-radius:1em;background:linear-gradient(90deg,' + c + ' ' + Math.round(v / m * 100) + '%,var(--line) ' + Math.round(v / m * 100) + '%)'; return d; };
      const tb = el('table'); tb.style.cssText = 'width:100%;border-collapse:collapse'; tb.appendChild(el('tr', null, ['Soirée', 'Date', 'Joueurs', 'Jeux', 'Participation', 'Meilleur score', 'Durée', 'Avis'].map((x) => { const t = el('th', null, x); t.style.textAlign = 'left'; t.style.fontSize = '.8em'; return t; })));
      rows.forEach((r) => { const tr = el('tr'); const c = (kids) => { const td = el('td'); td.style.padding = '.35em .4em'; td.append(...[].concat(kids)); return td; };
        const a = el('a', null, r.name); a.href = '/host.html?e=' + r.code; tr.append(c(a), c(new Date(r.created).toLocaleDateString('fr-FR')), c([r.players + '', bar(r.players, mx('players'), 'var(--ac)')]), c(r.games + ''), c([r.avgPart + '%', bar(r.avgPart, 100, '#22c55e')]), c(r.top ? r.top + ' (' + r.topScore + ')' : '—'), c(r.mins ? r.mins + ' min' : '—'), c(r.rateN ? (() => { const b2 = btn('⭐ ' + String(r.rate).replace('.', ',') + ' (' + r.rateN + ')', () => ratingsBox(r), 'ghost sm'); return b2; })() : '—')); tb.appendChild(tr); });
      box.append(tb, el('p', 'small muted', 'Participation = part des joueurs connectés qui ont joué, en moyenne sur les jeux.'));
    });
  }
  async function accounts() {
    const a = await A.api('/api/accounts');
    modal('👥 Comptes', (box, close) => {
      box.append(el('h3', null, 'Co-animateur'), el('p', 'muted small', 'Peut lancer les jeux, attribuer des points, envoyer messages/sons/images, gérer tournois et tableaux de marque. Ne peut pas modifier le programme, les réglages, les codes ni supprimer.'));
      const l = input('cl', 'Identifiant co-animateur', { v: a.cohost || '' }), c = input('cc', 'Nouveau code (6 caractères min.)', { type: 'password' });
      box.append(field('Identifiant', l), field('Code', c), btn('Enregistrer le co-animateur', async () => { await A.api('/api/accounts', { cohostLogin: l.value, cohostCode: c.value }); A.toast('Co-animateur enregistré'); close(); }));
      if (a.cohost) box.append(btn('Supprimer le co-animateur', async () => { await A.api('/api/accounts', { removeCohost: true }); close(); }, 'danger sm'));
      box.append(el('hr'), el('h3', null, 'Équipe d\'animation'), el('p', 'muted small', 'Crée un accès pour un collègue : « Animateur » = tous les droits sauf la gestion des accès (il peut préparer la soirée à l\'avance) ; « Co-animateur » = droits limités.'));
      (a.team || []).forEach((t) => box.append(el('div', 'row', [el('span', 'grow', '👤 ' + t.login + ' — ' + (t.role === 'host' ? (t.solo ? 'Animateur indépendant (ne voit que ses soirées)' : 'Animateur') : 'Co-animateur')), btn('Supprimer', async () => { if (confirm('Supprimer l\'accès de ' + t.login + ' ?')) { await A.api('/api/accounts', { delTeam: t.id }); close(); accounts(); } }, 'danger sm')])));
      const tl = input('tl', 'Identifiant du collègue'), tc = input('tc', 'Code (6 caractères min.)', { type: 'password' }), tr = select('tr', [['host', 'Animateur (prépare + anime, voit toutes les soirées)'], ['solo', 'Animateur indépendant (ne voit que ses propres soirées)'], ['cohost', 'Co-animateur (limité)']]);
      box.append(field('Identifiant', tl), field('Code', tc), field('Rôle', tr), btn('➕ Créer l\'accès', async () => { try { await A.api('/api/accounts', { addTeam: { login: tl.value, code: tc.value, role: tr.value } }); A.toast('Accès créé'); D.tl = D.tc = ''; close(); accounts(); } catch (e) { A.toast(e.message || 'Erreur'); } }));
      if (!a.env) { const n = input('nc', 'Nouveau code animateur', { type: 'password' }); box.append(el('hr'), field('Changer mon code', n), btn('Changer', async () => { await A.api('/api/accounts', { newCode: n.value }); A.toast('Code modifié'); close(); }, 'ghost')); }
    });
  }

  /* ---------- une soirée ---------- */
  const GROUPS = [
    { id: 'avant', l: '📋 Avant', subs: [{ t: 'th', c: 'guide', l: '🧭 Préparer', host: 1 }, { t: 'th', c: 'prog', l: '📋 Programme', host: 1 }, { t: 'th', c: 'eq', l: '👥 Équipes & public', host: 1 }, { t: 'th', c: 'reg', l: '⚙️ Réglages', host: 1 }, { t: 'th', c: 'sec', l: '🛟 Sécurité & checklists', host: 1 }] },
    { id: 'pendant', l: '🔴 Pendant', subs: [{ t: 'th', c: 'now', l: '🏠 Soirée' }, { t: 'th', c: 'jeux', l: '🎯 Jeux' }, { t: 'th', c: 'mus', l: '🎵 Musique' }, { t: 'th', c: 'ecr', l: '📸 Écran & photos' }, { t: 'th', c: 'com', l: '📣 Envois' }, { t: 'th', c: 'eq', l: '👥 Équipes & public' }] },
    { id: 'res', l: '📊 Après', subs: [{ t: 'res', l: '📊 Résultats' }] },
    { id: 'bar', l: '🍹 Buvette', subs: [{ t: 'bar', c: 'caisse', l: '🧾 Caisse' }, { t: 'bar', c: 'carte', l: '🍹 Carte' }, { t: 'bar', c: 'clients', l: '🧑 Clients' }, { t: 'bar', c: 'equipe', l: '👥 Personnel' }, { t: 'bar', c: 'jetons', l: '🪙 Jetons' }, { t: 'bar', c: 'cloture', l: '📊 Clôture' }] },
    { id: 'sport', l: '🏆 Sport', subs: [{ t: 'sport', c: 'tour', l: '🏆 Tournoi' }, { t: 'sport', c: 'boards', l: '📟 Tableaux de marque' }, { t: 'sport', c: 'poll', l: '📊 Sondages' }, { t: 'sport', c: 'rank', l: '🏅 Classements' }, { t: 'sport', c: 'acces', l: '🔑 Inscriptions' }] }];
  window._CAT = A.store.get('hcat') || '';
  { const OLD = { live: 'now', jj: 'now', prog: 'prog', setup: window._CAT && ['reg', 'eq', 'tools', 'sec', 'jeux', 'pub', 'mus', 'rep', 'med'].includes(window._CAT) ? ({ reg: 'reg', eq: 'eq', tools: 'reg', sec: 'sec', jeux: 'jeux', pub: 'eq', mus: 'mus', rep: 'eq', med: 'ecr' })[window._CAT] : 'reg' }; if (OLD[TAB]) { window._CAT = TAB === 'live' && A.store.get('hcat') === 'send' ? 'com' : OLD[TAB]; TAB = 'th'; } else if (TAB === 'th' && !window._CAT) window._CAT = 'now'; }
  const subsOf = (g) => g.subs.filter((x) => !(x.host && ME.role !== 'host'));
  const curGroup = () => GROUPS.find((g) => g.id === CURG && subsOf(g).some((x) => x.t === TAB && (x.c || '') === (window._CAT || ''))) || GROUPS.find((g) => subsOf(g).some((x) => x.t === TAB && (x.c || '') === (window._CAT || ''))) || GROUPS.find((g) => subsOf(g).some((x) => x.t === TAB)) || GROUPS[0];
  const goSub = (x, gid) => { if (gid) { CURG = gid; A.store.set('hgrp', gid); } TAB = x.t; window._CAT = x.c || ''; A.store.set('htab', TAB); A.store.set('hcat', window._CAT); drawFrame(); paint(true); };
  async function openEvent(code) {
    CODE = code; app.textContent = '';
    try { EVD = await A.api('/api/event?e=' + code); } catch (e) { A.toast(e.message); location.href = '/host.html'; return; }
    A.theme(EVD.theme); ME.role = EVD.role;
    if (EVD.status === 'prep' && ME.role === 'host' && !A.q('tab')) { let seen = ''; try { seen = sessionStorage.getItem('prep_' + code); sessionStorage.setItem('prep_' + code, '1'); } catch (e) { /* */ } if (!seen) { CURG = 'avant'; TAB = 'th'; window._CAT = 'guide'; } }
    stopStream = A.connect({ e: code, role: 'host', onSnap(s) { SNAP = s; if (s.ev.theme !== EVD.theme) { EVD.theme = s.ev.theme; } A.themeEv(s.ev); paint(); }, onFatal() { A.store.set('tok', null); location.reload(); } });
    drawFrame();
  }
  function drawFrame() {
    app.textContent = ''; { const m = GROUPS.flatMap((x) => x.subs).filter((x) => x.t === TAB); if (m.length && !m.some((x) => (x.c || '') === (window._CAT || ''))) window._CAT = m[0].c || ''; }
    const right = el('div', 'row'); right.append(btn('← Soirées', () => { location.href = '/host.html'; }, 'ghost sm'), btn('📺 Écran', () => window._H.openScreen(), 'ghost sm'));
    app.appendChild(bar('🎉 ' + EVD.name, right));
    const tabs = el('div', 'tabsh card'); tabs.style.marginBottom = '.8em'; const cg = curGroup();
    GROUPS.forEach((g) => { const ss = subsOf(g); if (!ss.length) return; const b = el('button', g === cg ? 'on' : '', g.l); b.onclick = () => { const last = A.store.get('hsub_' + g.id); goSub((g.id !== 'avant' && ss.find((x) => (x.t + (x.c || '')) === last)) || ss[0], g.id); }; tabs.appendChild(b); });
    app.appendChild(tabs); const sub0 = subsOf(cg);
    if (sub0.length > 1) { const st = el('div', 'tabsh subtabs'); sub0.forEach((x) => { const b = el('button', x.t === TAB && (x.c || '') === (window._CAT || '') ? 'on' : '', x.l); b.onclick = () => { A.store.set('hsub_' + cg.id, x.t + (x.c || '')); goSub(x, cg.id); }; st.appendChild(b); }); app.appendChild(st); }
    BODY = el('div', 'hbody tiles'); app.appendChild(BODY); document.body.classList.add('hostpage');
  }
  let lastKey = '';
  function paint(force) {
    if (!BODY || !SNAP) return; const act = document.activeElement;
    const key = TAB + '|' + ((TAB === 'live' || TAB === 'jj' || TAB === 'th') ? JSON.stringify([SNAP.host, SNAP.curInfo, SNAP.view, SNAP.ev.ticker]) : TAB === 'sport' ? JSON.stringify([SNAP.host.sport, SNAP.host.auto, SNAP.host.acc]) : TAB === 'res' ? JSON.stringify([SNAP.host.x5, SNAP.host.players, SNAP.host.x && SNAP.host.x.stats]) : TAB === 'bar' ? JSON.stringify([SNAP.host.x && SNAP.host.x.bar, SNAP.host.wallet, SNAP.host.x4]) : EVD && JSON.stringify([SNAP.host.x6, SNAP.host.players, SNAP.host.x4, SNAP.host.x5, SNAP.host.settings, SNAP.host.status, SNAP.ev.theme, SNAP.host.x && [SNAP.host.x.bots, SNAP.host.x.startAt, SNAP.host.x.tracks, SNAP.host.x.pushSubs, SNAP.host.x.mins]]));
    if (!force && (key === lastKey || window._holdPaint)) return;
    if (!force && act && BODY.contains(act) && /INPUT|TEXTAREA|SELECT/.test(act.tagName) && act.type !== 'checkbox' && act.type !== 'file') { if (!paint._w) { paint._w = 1; act.addEventListener('blur', () => { paint._w = 0; setTimeout(() => paint(), 150); }, { once: true }); } return; }
    const sameTab = paint._tab === TAB, sy = sameTab ? (window.scrollY || document.documentElement.scrollTop || 0) : 0; paint._tab = TAB;
    lastKey = key; BODY.textContent = ''; BODY.classList.add('livemode');
    window._V[TAB](BODY); fitSoon(true);
    if (sameTab && sy) { const back = () => window.scrollTo(0, sy); back(); requestAnimationFrame(back); setTimeout(back, 80); setTimeout(back, 250); }
  }
  /* ---------- Ajustement automatique : tuiles en colonnes + zoom, sans défilement ---------- */
  let fitT = 0, lastFit = null; const fitSoon = (force) => { clearTimeout(fitT); fitT = setTimeout(() => fitHost(force !== false), 60); };
  const MINZ = 0.58;
  function fitHost(force) {
    const B = BODY; if (!B || !B.isConnected) return;
    B.style.columnCount = ''; B.style.zoom = ''; B.style.width = ''; return; /* plus de zoom automatique : mise en page fixe, l'écran défile */
    const top = B.getBoundingClientRect().top, availH = Math.max(150, innerHeight - top - 6), availW = B.parentElement.clientWidth - 2, sz = innerWidth + 'x' + innerHeight;
    if (!force && lastFit && lastFit.sz === sz) { const bottom = B.getBoundingClientRect().bottom, used = bottom - top; if (bottom <= innerHeight + 2 && !(lastFit.z < 1 && used < availH * 0.8)) return; }
    const cands = [];
    for (let n = 1; n <= 6; n++) {
      let z = 1; B.style.columnCount = n;
      for (let k = 0; k < 3; k++) { B.style.zoom = z; B.style.width = (availW / z) + 'px'; const hh = B.scrollHeight; z = Math.max(MINZ, Math.min(1, availH / Math.max(hh, 1))); }
      B.style.zoom = z; B.style.width = (availW / z) + 'px'; const colW = (availW / z) / n, over = B.scrollHeight * z > availH + 2;
      if (colW < 250) continue; cands.push({ n, z, over });
    }
    if (!cands.length) cands.push({ n: 1, z: 1, over: false });
    const fit = cands.filter((c) => !c.over); let best = (fit.length ? fit : cands).reduce((a, c) => (c.z > a.z + 0.001 ? c : a));
    if (!force && lastFit && lastFit.sz === sz) { const prev = cands.find((c) => c.n === lastFit.n); if (prev && !prev.over === !best.over && prev.z >= best.z - 0.05) best = prev; }
    B.style.columnCount = best.n; B.style.zoom = best.z; B.style.width = (availW / best.z) + 'px'; lastFit = { n: best.n, z: best.z, sz };
  }
  addEventListener('resize', () => fitSoon(true)); setInterval(() => fitSoon(false), 2500);

  const ro = () => ME.role !== 'host';
  window._H = { go: (gid, c) => { const g = GROUPS.find((x) => x.id === gid), s = g && subsOf(g).find((x) => !c || x.c === c); if (s) goSub(s, gid); }, refreshNav: () => { try { drawFrame(); paint(true); } catch (e) { /* */ } }, H, el, btn, input, select, check, area, field, modal, copy, uploadImg, filePick, D, get SNAP() { return SNAP; }, get EVD() { return EVD; }, get CODE() { return CODE; }, get ME() { return ME; }, paint: (f) => { lastKey = ''; paint(f); }, ro, byKey };
  window._V = {};
  boot();
})();
