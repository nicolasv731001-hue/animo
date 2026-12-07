/* Animo — interface animateur : mur photos, livre d'or, équipes, missions, tirage, quiz collé, pauses auto, outils compacts, mode entreprise */
(function () {
  'use strict';
  const { H, el, btn, input, select, check, filePick, area, D, modal, sect, row, uploadImg } = window._H;
  const V = window._V, SNAP = () => window._H.SNAP, EVD = () => window._H.EVD, CODE = () => window._H.CODE;
  const HS = () => SNAP().host || {}, X3 = () => HS().x3 || {}, ST = () => HS().settings || {};
  const tog = (k, l, def) => check('s_' + k, l, { v: def === undefined ? !!ST()[k] : (ST()[k] === undefined ? def : !!ST()[k]), on: (v) => H('settings', { patch: { [k]: v } }) });
  const det = (title, ...kids) => { const d = el('details'); d.style.cssText = 'margin:.4em 0;border:1px solid var(--line);border-radius:.8em;padding:.3em .7em'; const s = el('summary', null, title); s.style.cssText = 'cursor:pointer;font-weight:700'; d.appendChild(s); kids.forEach((k) => k && d.appendChild(k)); d.open = !!D['det_' + title]; d.ontoggle = () => { D['det_' + title] = d.open; }; return d; };

  /* ---------- Mur de photos ---------- */
  function wallBox() {
    const w = X3().wall || [], box = el('div'), cur = HS().lobby === 'wall';
    box.append(tog('wall', 'Les invités peuvent envoyer des photos', true), tog('wallAuto', 'Publier sans validation (sinon tu valides chaque photo)'),
      row(btn(cur ? '✔ Mur affiché — revenir' : '📸 Afficher le mur sur l\'écran', () => H('lobby', { mode: cur ? 'join' : 'wall' }), cur ? 'ghost' : 'ok'), btn('Tout valider', () => H('wall.okall'), 'ghost sm')));
    const g = el('div'); g.style.cssText = 'display:flex;flex-wrap:wrap;gap:.5em;margin-top:.5em';
    w.slice(0, 24).forEach((x) => { const c = el('div'); c.style.cssText = 'width:7em;text-align:center;font-size:.8em'; const im = el('img'); im.src = '/m/' + x.id; im.style.cssText = 'width:100%;height:6em;object-fit:cover;border-radius:.4em;border:3px solid ' + ({ ok: '#2ecc71', pending: '#f1c40f', no: '#e74c3c' }[x.state]); c.append(im, el('div', null, (x.av || '') + ' ' + x.name), row(btn('✔', () => H('wall.ok', { id: x.id }), 'ghost sm'), btn('✖', () => H('wall.no', { id: x.id }), 'ghost sm'), btn('🗑', () => H('wall.del', { id: x.id }), 'ghost sm'))); g.appendChild(c); });
    box.appendChild(g); return box;
  }
  /* ---------- Livre d'or ---------- */
  function gbPdf() {
    const g = (X3().gb || []).filter((x) => x.state === 'ok').reverse(), w = window.open('', '_blank'); if (!w) { A.toast('Autorise les fenêtres pop-up'); return; }
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    w.document.write('<!doctype html><meta charset="utf-8"><title>Livre d\'or</title><style>@page{size:A4;margin:16mm}body{font-family:Georgia,serif}h1{text-align:center}.m{border-bottom:1px solid #bbb;padding:6mm 0;break-inside:avoid;font-size:14pt}.n{color:#555;font-size:10pt;margin-top:2mm}</style><h1>📖 Livre d\'or — ' + esc(SNAP().ev.name) + '</h1>' + g.map((x) => '<div class="m">« ' + esc(x.text) + ' »<div class="n">' + esc((x.av || '') + ' ' + x.name) + ' · ' + new Date(x.t).toLocaleString('fr-FR') + '</div></div>').join('') + '<script>setTimeout(function(){print()},400)<\/script>'); w.document.close();
  }
  function gbBox() {
    const g = X3().gb || [], box = el('div'), cur = HS().lobby === 'gb';
    box.append(tog('gb', 'Livre d\'or ouvert aux invités', true), tog('gbMod', 'Valider les messages avant affichage'), row(btn(cur ? '✔ Livre affiché — revenir' : '📖 Afficher sur l\'écran', () => H('lobby', { mode: cur ? 'join' : 'gb' }), cur ? 'ghost' : 'ok'), btn('📄 Exporter en PDF', gbPdf, 'ghost sm')));
    g.slice(0, 30).forEach((x) => { const r = el('div', 'card'); r.append(el('div', null, ({ ok: '✅', pending: '⏳', no: '🚫' }[x.state]) + ' ' + (x.av || '') + ' ' + x.name + ' : ' + x.text), row(btn('✔', () => H('gb.ok', { id: x.id }), 'ghost sm'), btn('✖', () => H('gb.no', { id: x.id }), 'ghost sm'), btn('🗑', () => H('gb.del', { id: x.id }), 'ghost sm'))); box.appendChild(r); });
    return box;
  }
  /* ---------- Équipes : noms & cris ---------- */
  function teamBox() {
    const nt = ST().teams || 0, box = el('div'); if (!nt) { box.appendChild(el('div', 'muted', 'Active d\'abord les équipes (onglet Soirée).')); return box; }
    const tc = X3().teamCustom || {}, T = window.CATALOG.TEAMS;
    box.append(tog('teamNaming', 'Les équipes choisissent leur nom et leur cri', true), check('tl', 'Verrouiller les noms', { v: !!X3().teamLock, on: (v) => H('team.lock', { on: v }) }));
    for (let i = 0; i < nt; i++) { const n = input('tn' + i, 'Nom', { v: (tc[i] && tc[i].n) || T[i].n }), c = input('tc' + i, 'Cri', { v: (tc[i] && tc[i].cry) || '' }); box.appendChild(row(el('span', null, T[i].e), n, c, btn('OK', async () => { const r = await H('team.set', { i, n: n.value, cry: c.value }); if (r && r.err) A.toast(r.err); }, 'ghost sm'))); }
    box.appendChild(btn('🎤 Présenter toutes les équipes à l\'écran', () => H('team.present'))); return box;
  }
  /* ---------- Missions ---------- */
  function missBox() {
    const m = X3().missions || { list: [], assigned: 0, done: 0 }, box = el('div'); let list = (m.list || []).map((x) => ({ id: x.id, text: x.text, pts: x.pts }));
    const ta = (D.mt == null && (D.mt = list.map((x) => x.text).join('\n')), area('mt', 'Une mission par ligne', 5)), pts = input('mp', 'Points', { type: 'number', v: (list[0] && list[0].pts) || 20 }); pts.style.width = '6em';
    const lib = (X3().library || []);
    box.append(ta, row(pts, btn('💾 Enregistrer', async () => { const old = {}; list.forEach((x) => { old[x.text] = x.id; }); const nl = ta.value.split('\n').map((t) => t.trim()).filter(Boolean).map((t) => ({ id: old[t], text: t, pts: +pts.value || 20 })); await H('mission.set', { list: nl }); }), btn('📚 Idées', () => { ta.value = (ta.value ? ta.value + '\n' : '') + lib.slice(0, 8).join('\n'); }, 'ghost sm')),
      row(btn('🎯 Distribuer une mission à chaque invité', () => H('mission.assign', {})), btn('♻️ Redistribuer', () => H('mission.assign', { reset: true }), 'ghost sm')), el('div', 'small muted', m.assigned + ' attribuée(s) · ' + m.done + ' réussie(s)'));
    (X3().claims || []).forEach((c) => { const r = el('div', 'card'); r.append(el('div', null, '🙋 ' + c.name + ' dit avoir accompli : ' + c.text + ' (+' + c.pts + ')'), row(btn('✔ Valider', () => H('mission.ok', { pid: c.pid })), btn('✖ Refuser', () => H('mission.no', { pid: c.pid }), 'ghost sm'))); box.appendChild(r); });
    return box;
  }
  /* ---------- Tirage au sort ---------- */
  function drawBox() {
    const box = el('div'), cur = HS().lobby === 'draw';
    box.append(tog('resBand', 'Bande « résultats / à suivre » sur l\'écran'), row(btn('🎲 Lancer le tirage au sort animé des poules', async () => { const r = await H('draw.start'); if (r && r.err) A.toast(r.err); }), cur ? btn('Arrêter', () => H('draw.stop'), 'ghost sm') : null), el('div', 'small muted', 'Crée d\'abord un tournoi « Poules puis phase finale » : les équipes apparaissent une à une dans leur poule sur l\'écran.'));
    return box;
  }
  const specials = () => sect('✨ Écran & ambiance', det('📸 Mur de photos', wallBox()), det('📖 Livre d\'or', gbBox()), det('🚩 Noms et cris des équipes', teamBox()), det('🎯 Missions secrètes', missBox()), det('🎲 Tirage des poules & résultats', drawBox()));

  /* ---------- Direct : outils compacts ---------- */
  const live0 = V.live;
  V.live = (root) => {
    const tmp = el('div'); live0(tmp); tmp.appendChild(specials());
    const kids = Array.from(tmp.children), secs = kids.filter((k) => k.classList.contains('sec') && k.firstChild && k.firstChild.tagName === 'H3');
    const keep = secs.slice(0, 2), tools = secs.slice(2);
    kids.forEach((k) => { if (!tools.includes(k)) root.appendChild(k); });
    if (!tools.length) return;
    const names = tools.map((t) => t.firstChild.textContent); if (!(D.tool >= 0 && D.tool < tools.length)) D.tool = 0;
    const card = el('div', 'card sec'); card.appendChild(el('h3', null, '🧰 Plus d\'outils')); const bar = el('div'); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:.3em;margin-bottom:.5em';
    names.forEach((n, i) => bar.appendChild(btn(n.replace(/\(.*$/, '').slice(0, 26), () => { D.tool = i; window._H.paint(true); }, i === D.tool ? 'sm' : 'ghost sm')));
    const t = tools[D.tool]; t.firstChild.remove(); t.classList.remove('sec'); t.classList.remove('card'); card.append(bar, el('div', 'small muted', names[D.tool]), t); root.appendChild(card);
  };

  /* ---------- Quiz collé / IA ---------- */
  const LET = 'abcdefgh';
  function parseQuiz(txt) {
    const out = [], blocks = txt.replace(/\r/g, '').split(/\n\s*\n+/);
    const stripNum = (s) => s.replace(/^\s*(?:q(?:uestion)?\s*)?\d+\s*[.):\-–]\s*/i, '').replace(/^\s*q\s*[:.]\s*/i, '').trim();
    const mark = (s) => { let ok = false; s = s.trim(); if (/^[*✓✔]/.test(s)) { ok = true; s = s.replace(/^[*✓✔]\s*/, ''); } if (/[*✓✔]$/.test(s)) { ok = true; s = s.replace(/\s*[*✓✔]$/, ''); } return [s, ok]; };
    blocks.forEach((b) => {
      const lines = b.split('\n').map((x) => x.trim()).filter(Boolean); if (!lines.length) return;
      if (lines.length === 1 && lines[0].includes('|')) { const p = lines[0].split('|').map((x) => x.trim()); if (p.length >= 3) { let ans = null; const last = p[p.length - 1]; let opts = p.slice(1); if (/^[1-9]$|^[a-h]$/i.test(last) && opts.length >= 3) { ans = /\d/.test(last) ? +last - 1 : LET.indexOf(last.toLowerCase()); opts = opts.slice(0, -1); } const mk = opts.map(mark); opts = mk.map((x) => x[0]); const mi = mk.findIndex((x) => x[1]); if (mi >= 0) ans = mi; if (ans != null && ans >= 0 && ans < opts.length) out.push({ q: stripNum(p[0]), opts, correct: ans }); } return; }
      const q = stripNum(lines[0]); let opts = [], ans = -1, ansTxt = null;
      lines.slice(1).forEach((l) => { const r = /^(?:bonne\s+)?(?:r[ée]ponse|reponse|solution|correct)\s*[:=\-]\s*(.+)$/i.exec(l); if (r) { ansTxt = r[1].trim(); return; } const m = /^[(\[]?([a-hA-H1-8])[)\].:\-–]\s+(.+)$/.exec(l) || /^[-•·]\s*(.+)$/.exec(l); const raw = m ? m[m.length - 1] : l; const [t, ok] = mark(raw); if (ok) ans = opts.length; opts.push(t); });
      if (ansTxt != null) { const a = ansTxt.replace(/^[(\[]|[)\]]$/g, '').trim(); if (/^[a-h]$/i.test(a)) ans = LET.indexOf(a.toLowerCase()); else if (/^[1-8]$/.test(a)) ans = +a - 1; else { const i = opts.findIndex((o) => o.toLowerCase() === a.toLowerCase()); if (i >= 0) ans = i; } }
      if (q && opts.length >= 2 && ans >= 0 && ans < opts.length) out.push({ q, opts, correct: ans });
    });
    return out;
  }
  const PROMPT = (theme, n) => 'Écris ' + n + ' questions de quiz sur le thème « ' + theme + ' », en français, niveau grand public. Format STRICT, une question par bloc séparé par une ligne vide :\nQuestion ?\nA) réponse\nB) réponse\nC) réponse\nD) réponse\nRéponse : B\nPas de commentaire, pas de numérotation.';
  function quizModal() { modal('🧠 Quiz express', (body, close) => build(body, close)); }
  function build(body, close) {
    const keys = window.CATALOG.GAMES.filter((g) => /^quiz/.test(g.key)), ta = area('qz', 'Colle ici tes questions…', 10), th = input('qth', 'Thème (ex : les années 90)'), nn = input('qn', 'Nb', { type: 'number', v: 10 }); nn.style.width = '5em';
    const gs = select('qg', keys.map((g) => [g.key, g.emoji + ' ' + g.name]), { v: 'quiz' }), info = el('div', 'small muted'), ttl = input('qt', 'Titre au programme', { v: 'Quiz' });
    const upd = () => { const r = parseQuiz(ta.value); info.textContent = r.length ? '✅ ' + r.length + ' question(s) reconnue(s)' : 'Rien de reconnu pour l\'instant'; return r; }; ta.oninput = upd;
    body.append(
      el('div', 'small muted', 'Formats acceptés : blocs « Question / A) … B) … / Réponse : B », ou une ligne « Question | a | b | c | d | 2 », ou bonne réponse marquée d\'une *.'),
      ta, info, row(gs, ttl), el('hr'),
      el('div', 'small muted', 'Animo n\'a pas d\'IA intégrée. Pour générer des questions sur un thème : copie la consigne, colle-la dans Claude (ou un autre assistant), puis colle sa réponse ci-dessus.'),
      row(th, nn, btn('📋 Copier la consigne', async () => { const t = PROMPT(th.value || 'culture générale', nn.value || 10); try { await navigator.clipboard.writeText(t); A.toast('Consigne copiée ✔'); } catch (e) { ta.value = t; } }, 'ghost sm')),
      row(btn('➕ Créer le jeu au programme', async () => { const r = upd(); if (!r.length) { A.toast('Aucune question reconnue'); return; } const def = keys.find((g) => g.key === gs.value) || keys[0]; const it = { id: Math.random().toString(36).slice(2, 6), kind: 'game', key: def.key, title: ttl.value || def.name, cfg: JSON.parse(JSON.stringify(def.cfg || {})), rounds: r, on: true, auto: true, done: false }; EVD().program.push(it); await A.api('/api/event', { e: CODE(), patch: { program: EVD().program } }); A.toast(r.length + ' questions ajoutées au programme ✔'); close(); window._H.paint(true); }), btn('Fermer', () => close(), 'ghost')));
  }
  /* ---------- Pauses automatiques ---------- */
  function pauseBox() {
    const tr = (EVD().tracks || (HS().x && HS().x.tracks) || []), n = input('pn', 'Toutes les N activités', { type: 'number', v: 4 }), mi = input('pm', 'Minutes', { type: 'number', v: 10 }), tx = input('pt2', 'Message', { v: 'Pause — on revient dans quelques minutes !' });
    n.style.width = mi.style.width = '6em'; const mu = select('pmu', [['', '🔇 Sans musique']].concat((HS().x ? HS().x.tracks || [] : []).map((t) => [t.src, '🎵 ' + t.name])));
    const go = async (clear) => { const p = EVD().program; for (let i = p.length - 1; i >= 0; i--) if (p[i].autoPause) p.splice(i, 1); if (!clear) { const N = Math.max(1, +n.value || 4); let c = 0; for (let i = 0; i < p.length; i++) { if (p[i].kind === 'game' || p[i].kind === 'sport') { c++; if (c % N === 0 && p[i + 1]) { p.splice(i + 1, 0, { id: Math.random().toString(36).slice(2, 6), kind: 'anim', key: 'break', title: '☕ Pause', cfg: { minutes: +mi.value || 10, text: tx.value, music: mu.value }, rounds: [], on: true, auto: true, done: false, autoPause: true }); i++; } } } } await A.api('/api/event', { e: CODE(), patch: { program: p } }); A.toast(clear ? 'Pauses retirées' : 'Pauses insérées ✔'); window._H.paint(true); };
    return sect('☕ Pauses intelligentes', row(el('span', null, 'Une pause après'), n, el('span', null, 'jeux')), row(mi, tx), mu, row(btn('Insérer les pauses', () => go(false)), btn('Retirer les pauses auto', () => go(true), 'ghost sm')), el('div', 'small muted', 'Un décompte s\'affiche sur tous les écrans, avec la musique choisie.'));
  }
  const prog0 = V.prog;
  V.prog = (root) => { prog0(root); if (window._H.ME && window._H.ME.role !== 'host') return; root.insertBefore(sect('🧠 Quiz express', row(btn('📥 Coller une liste de questions / générer sur un thème', quizModal)), el('div', 'small muted', 'Plus rapide que le tableur : colle tes questions, Animo les range.')), root.firstChild.nextSibling || null); root.appendChild(pauseBox()); };

  /* ---------- Mode entreprise ---------- */
  function brandCard() {
    const E = EVD(), b = (SNAP().ev && SNAP().ev.brand) || {}, box = el('div');
    const col = input('bc', 'Couleur', { type: 'color', v: b.color || '#0b5ed7' }); col.style.width = '4em';
    box.append(check('bon', 'Activer le mode « événement d\'entreprise » (thème sobre, sans décor festif, couleurs de la marque)', { v: !!b.on, on: async (v) => { await A.api('/api/event', { e: CODE(), patch: { brand: Object.assign({}, b, { on: v, color: col.value }) } }); } }),
      row(el('span', null, 'Couleur de marque'), col, btn('Appliquer', async () => { await A.api('/api/event', { e: CODE(), patch: { brand: Object.assign({}, b, { color: col.value, on: true }) } }); A.toast('Marque appliquée'); }, 'sm')),
      row(filePick(b.logo ? 'Changer le logo' : '🖼 Logo de l\'entreprise', 'image/*', async (f) => { const x = await uploadImg(f, 'brand'); await A.api('/api/event', { e: CODE(), patch: { brand: Object.assign({}, b, { logo: x.id, color: col.value, on: true }) } }); A.toast('Logo enregistré'); })));
    return sect('🏢 Événement d\'entreprise', box);
  }
  const setup0 = V.setup; V.setup = (root) => { setup0(root); root.appendChild(brandCard()); root.appendChild(sect('🎛 Télécommande tablette', el('div', 'small muted', 'Page simplifiée (Suivant, Arrêter, emojis, message), gros boutons. Ouvre-la sur la tablette après t\'être connecté.'), row(el('code', null, location.origin + '/remote.html?e=' + CODE()), btn('Copier', () => { navigator.clipboard && navigator.clipboard.writeText(location.origin + '/remote.html?e=' + CODE()); A.toast('Lien copié'); }, 'ghost sm'))));
    root.appendChild(sect('🌐 Page publique du tournoi', tog('pubTour', 'Activer la page publique (lien à partager aux familles)'), pubLink())); };
  function pubLink() { const u = location.origin + '/t.html?e=' + CODE(), b = el('div'); b.append(input('pu', '', { v: u }), btn('📋 Copier le lien', () => { navigator.clipboard && navigator.clipboard.writeText(u); A.toast('Lien copié'); }, 'ghost sm'), el('div', 'small muted', 'Lecture seule : classements, matchs et résultats, sans connexion.')); return b; }
})();

/* ---------- Tuiles pliables et déplaçables ---------- */
(function () {
  'use strict';
  const V = window._V, LS = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('animo.' + k) || 'null'); localStorage.setItem('animo.' + k, JSON.stringify(v)); } catch (e) { return null; } };
  const tabOf = () => (document.querySelector('.tabsh button.on, .tabsh .on') || {}).textContent || 'x';
  const idOf = (t) => (t.firstChild && t.firstChild.dataset && t.firstChild.dataset.tid) || '';
  function enhance(body, tab) {
    body.querySelectorAll('.livegrid').forEach((g) => { Array.from(g.querySelectorAll(':scope>div>*')).forEach((k) => body.insertBefore(k, g)); g.remove(); });
    const tiles = Array.from(body.children).filter((k) => k.classList.contains('card') && k.firstElementChild && k.firstElementChild.tagName === 'H3');
    if (!tiles.length) return; const fold = LS('fold') || {}, order = (LS('order') || {})[tab] || [];
    tiles.forEach((t) => { const h = t.firstElementChild, id = h.textContent.replace(/[\d()●○]+/g, '').trim().slice(0, 30); h.dataset.tid = id; h.style.cssText += ';cursor:pointer;user-select:none;touch-action:none'; const hd = document.createElement('span'); hd.textContent = '⠿ '; hd.title = 'Glisser pour déplacer'; hd.style.cssText = 'cursor:grab;opacity:.7'; const ch = document.createElement('span'); ch.style.cssText = 'float:right;opacity:.7'; h.prepend(hd); h.appendChild(ch);
      const apply = (f) => { t.classList.toggle('folded', f); ch.textContent = f ? '▸' : '▾'; Array.from(t.children).forEach((c, i) => { if (i) c.style.display = f ? 'none' : ''; }); };
      apply(!!fold[tab + '|' + id]);
      h.addEventListener('click', (e) => { if (t._moved) { t._moved = false; return; } const f = !t.classList.contains('folded'); apply(f); const m = LS('fold') || {}; if (f) m[tab + '|' + id] = 1; else delete m[tab + '|' + id]; LS('fold', m); window.dispatchEvent(new Event('resize')); });
      h.addEventListener('pointerdown', (e) => { if (e.button) return; const sx = e.clientX, sy = e.clientY; let drag = false; const mv = (ev) => { if (!drag && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) { drag = true; t.style.opacity = '.5'; t._moved = true; } if (!drag) return; const o = document.elementFromPoint(ev.clientX, ev.clientY), tg = o && o.closest && o.closest('.hbody>.card'); if (tg && tg !== t && tg.parentNode === body) { const r = tg.getBoundingClientRect(); body.insertBefore(t, ev.clientY < r.top + r.height / 2 ? tg : tg.nextSibling); } };
        const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); t.style.opacity = ''; if (drag) { const ids = Array.from(body.children).filter((k) => k.firstElementChild && k.firstElementChild.dataset && k.firstElementChild.dataset.tid).map((k) => k.firstElementChild.dataset.tid); const o = LS('order') || {}; o[tab] = ids; LS('order', o); window.dispatchEvent(new Event('resize')); setTimeout(() => { t._moved = false; }, 50); } };
        addEventListener('pointermove', mv); addEventListener('pointerup', up); }); });
    if (order.length) { const first = tiles[0]; const sorted = tiles.slice().sort((a, b) => { const ia = order.indexOf(idOf(a)), ib = order.indexOf(idOf(b)); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); }); const anchor = document.createComment(''); body.insertBefore(anchor, first); sorted.forEach((t) => body.insertBefore(t, anchor)); anchor.remove(); }
    const rs = document.createElement('button'); rs.className = 'btn ghost sm'; rs.textContent = '↺ Disposition par défaut'; rs.style.cssText = 'display:block;margin:.3em 0'; rs.onclick = () => { const o = LS('order') || {}; delete o[tab]; LS('order', o); const f = LS('fold') || {}; Object.keys(f).forEach((k) => { if (k.indexOf(tab + '|') === 0) delete f[k]; }); LS('fold', f); window._H.paint(true); }; body.appendChild(rs);
  }
  ['live', 'jj', 'prog', 'setup', 'res', 'sport', 'bar'].forEach((k) => { const f = V[k]; if (!f) return; V[k] = (root) => { f(root); try { enhance(root, k); } catch (e) { console.error(e); } }; });
})();
