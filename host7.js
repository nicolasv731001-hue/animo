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
    w.document.write('<!doctype html><meta charset="utf-8"><title>Livre d\'or</title><style>@page{size:A4;margin:16mm}body{font-family:Georgia,serif}h1{text-align:center}.m{border-bottom:1px solid #bbb;padding:6mm 0;break-inside:avoid;font-size:14pt}.n{color:#555;font-size:10pt;margin-top:2mm}</style><h1>📖 Livre d\'or — ' + esc(SNAP().ev.name) + '</h1>' + g.map((x) => '<div class="m">' + (x.img ? '<img src="' + location.origin + '/m/' + x.img + '" style="max-height:90mm;max-width:100%"><br>' : '') + (x.text ? '« ' + esc(x.text) + ' »' : '') + '<div class="n">' + esc((x.av || '') + ' ' + x.name) + ' · ' + new Date(x.t).toLocaleString('fr-FR') + '</div></div>').join('') + '<script>setTimeout(function(){print()},400)<\/script>'); w.document.close();
  }
  function gbBox() {
    const g = X3().gb || [], box = el('div'), cur = HS().lobby === 'gb';
    box.append(tog('gb', 'Livre d\'or ouvert aux invités', true), tog('gbMod', 'Valider les messages avant affichage'), row(btn(cur ? '✔ Livre affiché — revenir' : '📖 Afficher sur l\'écran', () => H('lobby', { mode: cur ? 'join' : 'gb' }), cur ? 'ghost' : 'ok'), btn('📄 Exporter en PDF', gbPdf, 'ghost sm')));
    const sl = X3().gbSlide, secs = el('input'); secs.type = 'number'; secs.min = 3; secs.max = 60; secs.value = (sl && sl.secs) || 8; secs.style.width = '4.5em';
    box.appendChild(row(el('b', null, '🎞 Diaporama du livre d\'or'), el('span', 'small', 'secondes par message :'), secs, btn(sl && sl.on ? '🔁 Relancer' : '▶ Lancer le diaporama', () => { H('gb.slide', { on: true, secs: +secs.value || 8 }); H('lobby', { mode: 'gb' }); }, 'ok'), btn('◀', () => H('gb.nav', { d: -1 }), 'ghost sm'), btn('▶', () => H('gb.nav', { d: 1 }), 'ghost sm'), sl && sl.on ? btn('⏹ Revenir à la liste', () => H('gb.slide', { on: false }), 'ghost sm') : ''));
    box.appendChild(el('div', 'small muted', 'Chaque message affiche l\'auteur (avatar + nom), son texte et sa photo. Seuls les messages validés ET marqués « sur l\'écran » défilent. Un message validé est enregistré dans le dossier du PC même si tu le masques.'));
    g.slice(0, 30).forEach((x) => { const r = el('div', 'card'); r.append(el('div', null, ({ ok: '✅', pending: '⏳', no: '🚫' }[x.state]) + ' ' + (x.av || '') + ' ' + x.name + (x.text ? ' : ' + x.text : '')), (x.img ? (() => { const im = el('img'); im.src = '/m/' + x.img; im.style.cssText = 'max-height:7em;max-width:100%;border-radius:.4em;background:#fff'; return im; })() : null), row(btn('✔ Valider', () => H('gb.ok', { id: x.id }), 'ghost sm'), btn('✖ Refuser', () => H('gb.no', { id: x.id }), 'ghost sm'), x.state === 'ok' ? btn(x.show === false ? '📺 Afficher sur l\'écran' : '🙈 Masquer de l\'écran', () => H('gb.show', { id: x.id, v: x.show === false }), x.show === false ? 'ghost sm' : 'ok sm') : '', btn('🗑', () => H('gb.del', { id: x.id }), 'ghost sm'))); box.appendChild(r); });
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
    const mtm = el('input'); mtm.type = 'number'; mtm.min = 0; mtm.max = 240; mtm.value = (m.mTime != null ? m.mTime : 10); mtm.style.width = '5em'; mtm.onchange = () => H('mission.time', { mTime: +mtm.value || 0 }); box.appendChild(row(el('span', 'small muted', '⏱ Temps par mission (min, 0 = illimité) pour les prochaines distributions :'), mtm));
    const tms = X3().mTimers || []; if (tms.length) { const tb = el('div', 'card'); tb.append(el('b', null, '⏱ Missions en cours')); tms.forEach((t) => { const r2 = el('div', 'small'), sp = el('b'); A.tick(sp, () => { const l = t.end - A.now(); sp.textContent = l > 0 ? A.fmt(l) : '⏰ écoulé'; sp.style.color = l < 30000 ? '#f87171' : ''; }); r2.append(el('span', null, t.av + ' ' + t.name + ' — ' + t.text + (t.state === 'claimed' ? ' (à valider) ' : ' ')), sp); tb.appendChild(r2); }); box.appendChild(tb); }
    (X3().claims || []).forEach((c) => { const r = el('div', 'card'); r.append(el('div', null, '🙋 ' + c.name + ' dit avoir accompli : ' + c.text + ' (+' + c.pts + ')'), row(btn('✔ Valider', () => H('mission.ok', { pid: c.pid })), btn('✖ Refuser', () => H('mission.no', { pid: c.pid }), 'ghost sm'))); box.appendChild(r); });
    return box;
  }
  /* ---------- Tirage au sort ---------- */
  function drawBox() {
    const box = el('div'), cur = HS().lobby === 'draw';
    box.append(tog('resBand', 'Bande « résultats / à suivre » sur l\'écran'), row(btn('🎲 Lancer le tirage au sort animé des poules', async () => { const r = await H('draw.start'); if (r && r.err) A.toast(r.err); }), cur ? btn('Arrêter', () => H('draw.stop'), 'ghost sm') : null), el('div', 'small muted', 'Crée d\'abord un tournoi « Poules puis phase finale » : les équipes apparaissent une à une dans leur poule sur l\'écran.'));
    return box;
  }
  const specials = () => sect('✨ Écran & ambiance', det('📸 Mur de photos', wallBox()), det('📖 Livre d\'or', gbBox()), det('🚩 Noms et cris des équipes', teamBox()), ...((HS().settings || {}).adv || (X3().missions || {}).assigned ? [det('🎯 Missions secrètes', missBox())] : []), det('🎲 Tirage des poules & résultats', drawBox()));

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
      if (lines.length === 1 && /[|;]/.test(lines[0])) { const p = lines[0].split(/[|;]/).map((x) => x.trim()); if (p.length >= 3) { let ans = null; const last = p[p.length - 1]; let opts = p.slice(1); if (/^[1-9]$|^[a-h]$/i.test(last) && opts.length >= 3) { ans = /\d/.test(last) ? +last - 1 : LET.indexOf(last.toLowerCase()); opts = opts.slice(0, -1); } const mk = opts.map(mark); opts = mk.map((x) => x[0]); const mi = mk.findIndex((x) => x[1]); if (mi >= 0) ans = mi; if (ans != null && ans >= 0 && ans < opts.length) out.push({ q: stripNum(p[0]), opts, correct: ans }); } return; }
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
      el('div', 'small muted', 'Formats acceptés : blocs « Question / A) … B) … / Réponse : B », ou une ligne « Question ; a ; b ; c ; d ; 2 », ou bonne réponse marquée d\'une *.'),
      ta, info, row(gs, ttl), el('hr'),
      el('div', 'small muted', 'Animo n\'a pas d\'IA intégrée. Pour générer des questions sur un thème : copie la consigne, colle-la dans Claude (ou un autre assistant), puis colle sa réponse ci-dessus.'),
      row(th, nn, btn('📋 Copier la consigne', async () => { const t = PROMPT(th.value || 'culture générale', nn.value || 10); try { await navigator.clipboard.writeText(t); A.toast('Consigne copiée ✔'); } catch (e) { ta.value = t; } }, 'ghost sm')),
      row(btn('➕ Créer le jeu au programme', async () => { const r = upd(); if (!r.length) { A.toast('Aucune question reconnue'); return; } const def = keys.find((g) => g.key === gs.value) || keys[0]; const it = { id: Math.random().toString(36).slice(2, 6), kind: 'game', key: def.key, title: ttl.value || def.name, cfg: JSON.parse(JSON.stringify(def.cfg || {})), rounds: r, on: true, auto: true, done: false }; EVD().program.push(it); await A.api('/api/event', { e: CODE(), patch: { program: EVD().program } }); A.toast(r.length + ' questions ajoutées au programme ✔'); close(); window._H.paint(true); }), btn('Fermer', () => close(), 'ghost')));
  }
  /* ---------- Pauses automatiques ---------- */
  function pauseBox() {
    const tr = (EVD().tracks || (HS().x && HS().x.tracks) || []), n = input('pn', 'Toutes les N activités', { type: 'number', v: 4 }), mi = input('pm', 'Minutes (ex : 10 ou 10, 5, 15)', { v: '10' }), tx = input('pt2', 'Message', { v: 'Pause — on revient dans quelques minutes !' });
    n.style.width = '6em'; mi.style.width = '11em'; const mu = select('pmu', [['', '🔇 Sans musique']].concat((HS().x ? HS().x.tracks || [] : []).map((t) => [t.src, '🎵 ' + t.name])));
    const go = async (clear) => { const p = EVD().program; let made = 0, games = 0; const durs = String(mi.value).split(/[^0-9.]+/).map(Number).filter((v) => v > 0); if (!durs.length) durs.push(10); for (let i = p.length - 1; i >= 0; i--) if (p[i].autoPause) p.splice(i, 1); p.forEach((x) => { if (x.kind === 'game' || x.kind === 'sport') games++; }); if (!clear) { const N = Math.max(1, +n.value || 4); let c = 0; for (let i = 0; i < p.length; i++) { if (p[i].kind === 'game' || p[i].kind === 'sport') { c++; if (c % N === 0 && p[i + 1]) { p.splice(i + 1, 0, { id: Math.random().toString(36).slice(2, 6), kind: 'anim', key: 'break', title: '☕ Pause', cfg: { minutes: durs[Math.min(made, durs.length - 1)], text: tx.value, music: mu.value }, rounds: [], on: true, auto: true, done: false, autoPause: true }); i++; made++; } } } } await A.api('/api/event', { e: CODE(), patch: { program: p } }); A.toast(clear ? 'Pauses retirées' : made ? '☕ ' + made + ' pause(s) insérée(s) dans le programme ✔' : 'Aucune pause insérée : ton programme compte ' + games + ' jeu(x) et une pause se place après le ' + (Math.max(1, +n.value || 4)) + 'e jeu seulement s\'il en reste un derrière. Mets un nombre plus petit (ex. 2 ou 3).'); window._H.paint(true); };
    return sect('☕ Pauses intelligentes', row(el('span', null, 'Une pause après'), n, el('span', null, 'jeux')), row(mi, el('span', null, 'minutes par pause. Une seule valeur = toutes pareilles ; plusieurs (10, 5, 15) = 1re pause 10 min, 2e 5 min, 3e 15 min (la dernière valeur sert ensuite)')), tx, mu, row(btn('Insérer les pauses', () => go(false)), btn('Retirer les pauses auto', () => go(true), 'ghost sm')), el('div', 'small muted', 'Un décompte s\'affiche sur tous les écrans, avec la musique choisie.'));
  }
  const prog0 = V.prog;
  V.prog = (root) => { prog0(root); if (window._H.ME && window._H.ME.role !== 'host') return; root.appendChild(pauseBox()); };

  /* ---------- Lots (tombola & loto) ---------- */
  /* rang d'un lot : la tombola et le loto ont chacun leur numérotation */
  const lotName = (n, kind) => 'Lot ' + n + (kind === 'loto' ? ' (partie ' + (Math.floor((n - 1) / 3) + 1) + ', ' + ['quine', 'double quine', 'carton plein'][(n - 1) % 3] + ')' : '');
  const lotRank = (P, i) => P.slice(0, i + 1).filter((x) => (x.kind || '') === (P[i].kind || '')).length;
  const plain = (t) => String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  /* import d'un fichier Excel ou CSV : on coche les lignes, la 1re cochée devient le lot 1, etc. */
  function importLots(P, save) {
    window._H.modal('Importer mes lots', (box, close) => {
      const KEY = 'lots:' + window._H.CODE, body = el('div', 'limp'), fi = el('input'); fi.type = 'file'; fi.accept = '.xlsx,.csv,.txt,text/csv'; fi.hidden = true; let L = null, order = [], kind = '', flt = '';
      const load = (rows, name) => {
        const w = Math.min(12, Math.max(...rows.map((x) => x.length))), h = Array.from({ length: w }, (_, i) => plain(rows[0][i])), find = (re) => h.findIndex((x) => re.test(x)), nm = find(/^(nom|nom du lot|lots?|designation|article|libelle|cadeaux?|intitule|produit)\b(?!.*(n°|numero))/), dn = find(/offert|donat|partenaire|sponsor|fournisseur|magasin|commerc|entreprise/), tx = find(/descri|detail|texte|remarque|commentaire|precision/), head = nm >= 0 || dn >= 0 || tx >= 0;
        const data = head ? rows.slice(1) : rows, firstText = Array.from({ length: w }, (_, i) => i).find((i) => data.filter((x) => String(x[i] || '').trim() && !/^[\d\s.,€]+$/.test(String(x[i]))).length > data.length / 2);
        L = { name, w, head, rows: rows.slice(0, 1001).map((x) => Array.from({ length: w }, (_, i) => String(x[i] == null ? '' : x[i]).trim().slice(0, 160))), c: [nm >= 0 ? nm : firstText == null ? 0 : firstText, dn, tx] }; order = []; flt = ''; A.store.set(KEY, JSON.stringify(L)); draw();
      };
      fi.onchange = async () => { const f = fi.files[0]; fi.value = ''; if (!f) return; try { if (/\.xls$/i.test(f.name)) throw new Error('ancien format .xls : dans Excel, fais « Enregistrer sous » et choisis .xlsx'); const rows = await window._H.fileRows(f); if (!rows.length) throw new Error('le fichier est vide'); load(rows, f.name); } catch (e) { A.toast('Fichier illisible : ' + e.message); } };
      const cell = (i, k) => (L.c[k] >= 0 ? L.rows[i][L.c[k]] : '');
      const colSel = (label, k, none) => { const w = el('label', 'lcol'), s = el('select'); if (none) { const o = el('option', null, 'Aucune colonne'); o.value = -1; s.appendChild(o); } for (let i = 0; i < L.w; i++) { const o = el('option', null, L.head && L.rows[0][i] ? L.rows[0][i] : 'Colonne ' + (i < 26 ? String.fromCharCode(65 + i) : i + 1)); o.value = i; s.appendChild(o); } s.value = L.c[k]; s.onchange = () => { L.c[k] = +s.value; A.store.set(KEY, JSON.stringify(L)); draw(); }; w.append(el('span', null, label), s); return w; };
      const draw = () => {
        const old = body.querySelector('.llist'), top = old ? old.scrollTop : 0; body.textContent = '';
        if (!L) { body.append(el('p', null, 'Choisis ton fichier Excel ou CSV, avec un lot par ligne. Tu cocheras ensuite les lots dans l\'ordre : le premier coché devient le lot 1, le deuxième le lot 2.'), btn('Choisir mon fichier', () => fi.click(), 'block')); let sv = null; try { sv = JSON.parse(A.store.get(KEY)); } catch (e) { /* */ } if (sv && sv.rows) body.appendChild(btn('Reprendre ma dernière liste (' + sv.name + ')', () => { L = sv; draw(); }, 'ghost block')); return; }
        const base = P.filter((x) => (x.kind || '') === kind).length, have = new Set(P.map((x) => plain(x.name))), idx = L.rows.map((_, i) => i).filter((i) => (i || !L.head) && cell(i, 0)), shown = idx.filter((i) => !flt || L.rows[i].some((v) => plain(v).includes(plain(flt)))); order = order.filter((i) => idx.includes(i));
        const dest = el('div', 'btnrow'); [['', 'Pour la tombola'], ['loto', 'Pour le loto']].forEach(([v, l]) => { const b = btn(l, () => { kind = v; draw(); }, kind === v ? 'sm' : 'ghost sm'); b.setAttribute('aria-pressed', kind === v); dest.appendChild(b); });
        const cols = el('div', 'lcols'); cols.append(colSel('Nom du lot', 0), colSel('Offert par', 1, 1), colSel('Description', 2, 1)); const hd = el('label', 'lhdr'), hc = el('input'); hc.type = 'checkbox'; hc.checked = L.head; hc.onchange = () => { L.head = hc.checked; draw(); }; hd.append(hc, el('span', null, 'La première ligne contient les titres'));
        const q = el('input'); q.placeholder = 'Chercher un lot'; q.value = flt; q.oninput = () => { flt = q.value; draw(); const n = body.querySelector('.lq'); n.focus(); n.setSelectionRange(flt.length, flt.length); }; q.className = 'lq';
        const list = el('div', 'llist'); shown.forEach((i) => {
          const k = order.indexOf(i), r = el('div', 'lrow' + (k >= 0 ? ' on' : '')), t = el('button', 'lchk'); t.type = 'button'; t.setAttribute('role', 'checkbox'); t.setAttribute('aria-checked', k >= 0); t.onclick = () => { if (k >= 0) order.splice(k, 1); else order.push(i); draw(); };
          t.append(el('i', null, k >= 0 ? '✔' : ''), el('span', null, [el('b', null, cell(i, 0)), el('small', null, [cell(i, 1) ? 'Offert par ' + cell(i, 1) : '', cell(i, 2), have.has(plain(cell(i, 0))) ? 'déjà dans tes lots' : ''].filter(Boolean).join(' · '))])); r.appendChild(t);
          if (k >= 0) { const s = el('select', 'lnum'); s.setAttribute('aria-label', 'Numéro du lot ' + cell(i, 0)); order.forEach((_, n) => { const o = el('option', null, lotName(base + n + 1, kind)); o.value = n; s.appendChild(o); }); s.value = k; s.onchange = () => { order.splice(k, 1); order.splice(+s.value, 0, i); draw(); }; r.appendChild(s); } list.appendChild(r);
        }); if (!shown.length) list.appendChild(el('div', 'muted', 'Aucun lot trouvé. Vérifie la colonne « Nom du lot ».'));
        const tools = el('div', 'btnrow'); tools.append(btn('Tout cocher dans l\'ordre', () => { shown.forEach((i) => { if (!order.includes(i)) order.push(i); }); draw(); }, 'ghost sm'), btn('Tout décocher', () => { order = []; draw(); }, 'ghost sm'), btn('Autre fichier', () => fi.click(), 'ghost sm'));
        const add = async (rep) => { const N = order.map((i) => ({ id: Math.random().toString(36).slice(2, 7), name: cell(i, 0).slice(0, 80), donor: cell(i, 1).slice(0, 60), text: cell(i, 2), img: '', kind })); if (rep) for (let i = P.length - 1; i >= 0; i--) if ((P[i].kind || '') === kind) P.splice(i, 1); if (P.length + N.length > 300) return A.toast('300 lots au maximum'); P.push(...N); await save(); close(); window._H.paint(true); A.toast(N.length + (N.length > 1 ? ' lots ajoutés' : ' lot ajouté')); };
        const n = order.length, ok = btn(n ? 'Ajouter ' + (n > 1 ? 'ces ' + n + ' lots' : 'ce lot') : 'Coche au moins un lot', () => add(false), 'block'); ok.disabled = !n; const ft = el('div', 'lfoot'); ft.appendChild(ok); if (n && base) ft.appendChild(btn('Remplacer mes ' + base + ' lots actuels ' + (kind ? 'du loto' : 'de la tombola'), () => { if (confirm('Remplacer les ' + base + ' lots actuels par ces ' + n + ' ?')) add(true); }, 'ghost block'));
        body.append(dest, cols, hd, el('div', 'small', 'Touche les lots dans l\'ordre. Tu peux changer le numéro à droite.'), q, tools, list, ft); list.scrollTop = top;
      };
      box.append(fi, body); draw();
    });
  }
  function prizesCard() {
    const E = EVD(); E.prizes = E.prizes || []; const P = E.prizes, box = el('div');
    const save = async () => { await A.api('/api/event', { e: CODE(), patch: { prizes: P } }); };
    P.forEach((p, i) => { const r = el('div', 'edit'), nm = input('pzn' + p.id, 'Nom du lot', { v: p.name }), dn = input('pzd' + p.id, 'Offert par (ex : Boulangerie Dupont)', { v: p.donor }), tx = input('pzt' + p.id, 'Petit texte (facultatif)', { v: p.text });
      nm.oninput = () => { p.name = nm.value; }; dn.oninput = () => { p.donor = dn.value; }; tx.oninput = () => { p.text = tx.value; };
      const lg = el('span'), shw = () => { lg.textContent = ''; if (p.img) { const im = el('img'); im.src = '/m/' + p.img; im.style.cssText = 'height:3em;border-radius:.4em;background:#fff'; lg.appendChild(im); } }; shw();
      r.append(row(el('b', null, lotName(lotRank(P, i), p.kind)), nm, (() => { const k = el('select'); [['', '🎟️ Tombola'], ['loto', '🎱 Loto']].forEach(([v, l]) => { const o = el('option', null, l); o.value = v; k.appendChild(o); }); k.value = p.kind || ''; k.onchange = () => { p.kind = k.value; save().then(() => window._H.paint(true)); }; return k; })(), lg, filePick(p.img ? 'Changer la photo' : '📷 Photo', 'image/*', async (f) => { const x = await uploadImg(f, 'prize'); p.img = x.id; shw(); })), row(dn), row(tx),
        row(btn('↑', () => { if (i) { [P[i - 1], P[i]] = [P[i], P[i - 1]]; save().then(() => window._H.paint(true)); } }, 'ghost sm'), btn('↓', () => { if (i < P.length - 1) { [P[i + 1], P[i]] = [P[i], P[i + 1]]; save().then(() => window._H.paint(true)); } }, 'ghost sm'), btn('🗑', () => { P.splice(i, 1); save().then(() => window._H.paint(true)); }, 'danger sm'))); box.appendChild(r); });
    const imp = btn('Importer mes lots (Excel)', () => importLots(P, save)); box.insertBefore(imp, box.firstChild);
    if (!P.length) box.appendChild(el('div', 'muted', 'Aucun lot : la tombola utilise sa liste de texte simple.'));
    box.append(row(btn('➕ Ajouter un lot', () => { P.push({ id: Math.random().toString(36).slice(2, 5), name: 'Nouveau lot', donor: '', text: '', img: '' }); window._H.paint(true); }), btn('💾 Enregistrer les lots', async () => { await save(); A.toast('Lots enregistrés ✔'); }, 'ok')),
      el('div', 'small muted', 'La tombola tire ses lots dans cet ordre ; le loto prend les siens dans l\'ordre (quine, double quine, carton plein, puis partie suivante). Sur l\'écran : la photo, le nom du lot et « Merci à … pour ce lot ».'));
    return sect('🎁 Lots (tombola & loto) — photo + remerciement', box);
  }
  const prog1 = V.prog; V.prog = (root) => { prog1(root); if (window._H.ME && window._H.ME.role !== 'host') return; root.appendChild(prizesCard()); };

  /* ---------- Portefeuille de jetons (buvette) ---------- */
  function printWalletCard(p) {
    const w = window.open('', '_blank'); if (!w) return A.toast('Autorise les fenêtres pour imprimer');
    const esc = (t) => String(t == null ? '' : t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])), ev = (SNAP().ev || {}).name || '';
    w.document.write('<html><head><title>Carte portefeuille</title><style>body{font-family:sans-serif;text-align:center;margin:1em}.c{display:inline-block;border:2px dashed #888;border-radius:1em;padding:1em 1.5em;min-width:16em}h1{margin:.2em 0}svg{width:11em}</style></head><body><div class="c"><div>' + esc(ev) + '</div><h1>' + esc(p.av + ' ' + p.name) + '</h1><div>Ticket n° ' + esc(p.n) + '</div>' + window.QR.svg('W:' + p.wid, { fg: '#000', bg: '#fff', margin: 1 }) + '<div>Code : <b>' + esc(p.wid) + '</b></div><p>Présente ce QR à la buvette pour utiliser tes jetons.</p></div></body></html>'); w.document.close(); setTimeout(() => w.print(), 400);
  }
  function printStaff(list) {
    const w = window.open('', '_blank'); if (!w) return A.toast('Autorise les fenêtres pour imprimer');
    const esc = (t) => String(t == null ? '' : t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])), ev = (SNAP().ev || {}).name || '';
    const cards = list.map((s) => { const url = location.origin + '/bar.html?e=' + CODE() + '&k=' + s.key; return '<div class="c"><div class="e">' + esc(ev) + '</div><h1>' + esc(s.name) + '</h1><div class="r">' + (s.manager ? '👑 Responsable · ' : '') + (s.topup ? '💶 Peut recharger des jetons' : '🍹 Service uniquement') + '</div>' + window.QR.svg(url, { fg: '#000', bg: '#fff', margin: 1 }) + '<p>Scanne ce QR code avec ton téléphone pour ouvrir la buvette.<br><small>Personnel — ne le partage pas.</small></p></div>'; }).join('');
    w.document.write('<html><head><title>Accès buvette</title><style>body{font-family:sans-serif;margin:0}.c{box-sizing:border-box;width:100%;height:48vh;text-align:center;border-bottom:2px dashed #888;padding:.6em;page-break-inside:avoid;display:flex;flex-direction:column;align-items:center;justify-content:center}.e{opacity:.6}h1{margin:.1em 0;font-size:2.2em}.r{margin-bottom:.3em}svg{height:45%;width:auto}p{margin:.3em 0}@media print{.c{height:49vh}}</style></head><body>' + cards + '</body></html>'); w.document.close(); setTimeout(() => w.print(), 400);
  }

  function walletCard() {
    const W = HS().wallet; if (!W) return null; const parts = []; let box = el('div'), ttl = '⚙️ Réglages du portefeuille'; const cut = (n) => { parts.push(sect(ttl, box)); box = el('div'); ttl = n; };
    box.append(check('wl_on', 'Portefeuille de jetons actif', { v: W.on, on: (v) => H('wallet.set', { on: v }) }));
    box.append(check('wl_man', '🆕 Création manuelle : un invité n\'a pas de portefeuille tant que l\'animateur (ou un accès autorisé) ne l\'a pas créé', { v: !!W.manual, on: (v) => H('wallet.set', { manual: v }) }));
    if (W.manual) { const nc = (W.players || []).filter((p) => p.open === false).length; box.append(row(el('span', 'small', nc + ' portefeuille(s) à créer'), nc ? btn('🆕 Créer tous les portefeuilles', async () => { const r = await H('wallet.openAll', {}); if (r && r.n != null) A.toast(r.n + ' portefeuille(s) créé(s)'); }, 'ghost sm') : el('span')));}
    const st = input('wl_st', 'Jetons offerts à l\'arrivée', { type: 'number', min: 0, v: W.start }); st.style.width = '7em';
    box.append(row(el('span', null, 'Jetons offerts à chaque nouvel invité :'), st, btn('OK', () => H('wallet.set', { start: +st.value }), 'ghost sm')));
    const ca = input('wl_all', 'Jetons', { type: 'number', v: 2 }); ca.style.width = '6em'; box.append(row(btn('🎁 Offrir à tout le monde', async () => { const r = await H('wallet.creditAll', { n: +ca.value }); if (r && r.err) A.toast(r.err); else A.toast('Jetons ajoutés à tous'); }, 'ghost'), ca, el('span', null, 'jeton(s)')));
    cut('🧑 Créer une personne');
    const pn = input('wl_pn', 'Prénom de la personne (sans téléphone)'), pb = input('wl_pb', 'Solde (jetons)', { type: 'number', min: 0, v: 0 }), pm = check('wl_pm', 'Mineur(e) (pas d\'alcool)', { v: false });
    box.append(el('h4', null, '🧑 Créer une personne et son portefeuille'), el('div', 'small muted', 'Pour quelqu\'un qui n\'a pas scanné le QR de la soirée (pas de téléphone, ou en entrée) : tu lui crées son portefeuille tout de suite, puis tu imprimes sa carte avec son QR.'), row(pn, pb, btn('➕ Créer la personne', async () => { const r = await H('wallet.person', { name: pn.value, minor: !!D.wl_pm, bal: +pb.value || 0 }); if (r && r.err) A.toast(r.err); else if (r && r.person) { A.toast(r.msg); D.wl_pn = ''; pn.value = ''; pb.value = 0; if (confirm('Imprimer la carte de ' + r.person.name + ' ?')) printWalletCard(r.person); } }, 'ok')), pm);
    cut('👥 Équipe & accès buvette');
    const sn = input('wl_sn', 'Nom de l\'accès (ex : Marie – bar 1)'), stp = check('wl_stp', 'Peut recharger (encaisser) des jetons', { v: true }), smg = check('wl_smg', 'Responsable : valide les demandes d\'annulation', { v: false });
    (W.reqs || []).forEach((r) => { const c = el('div', 'card'); c.style.borderColor = 'var(--ac2)'; c.append(el('div', null, '⚠️ ' + r.by + ' demande d\'annuler « ' + r.op + ' » (' + (r.d > 0 ? '+' : '') + r.d + ') pour ' + r.name + (r.why ? ' — ' + r.why : '')), row(btn('✔ Valider', async () => { const x = await H('wallet.reqOk', { id: r.id }); if (x && x.err) A.toast(x.err); }), btn('✖ Refuser', () => H('wallet.reqNo', { id: r.id }), 'ghost sm'))); box.appendChild(c); });
    box.append(el('h4', null, '👥 Accès buvette (un par personne)'), row(sn, btn('➕ Créer l\'accès', async () => { const r = await H('wallet.staffAdd', { name: sn.value, topup: D.wl_stp !== false, manager: !!D.wl_smg }); if (r && r.err) A.toast(r.err); else { D.wl_sn = ''; } })), stp, smg);
    if (W.staff.length) box.append(row(btn('🖨 Imprimer les QR de tous les accès (un par personne)', () => printStaff(W.staff), 'ghost')));
    W.staff.forEach((s) => { const url = location.origin + '/bar.html?e=' + CODE() + '&k=' + s.key, c = el('div', 'card'), q = el('div'); q.style.cssText = 'width:120px;background:#fff;padding:5px;border-radius:.5em;margin:.3em 0'; A.qr(q, url);
      c.append(el('div', null, (s.on ? '🟢 ' : '⚪ ') + (s.manager ? '👑 ' : '') + s.name + ' — ' + s.n + ' vente(s), ' + s.jt + ' jeton(s)'), q, row(el('code', null, url.replace(location.origin, ''))),
        row(btn('📋 Copier le lien', () => { navigator.clipboard && navigator.clipboard.writeText(url); A.toast('Lien copié'); }, 'ghost sm'), btn('🖨 Imprimer', () => printStaff([s]), 'ghost sm'), btn(s.on ? '⏸ Suspendre' : '▶ Réactiver', () => H('wallet.staffSet', { id: s.id, on: !s.on }), 'ghost sm'), btn(s.topup ? '💶 Recharge : oui' : '💶 Recharge : non', () => H('wallet.staffSet', { id: s.id, topup: !s.topup }), 'ghost sm'), btn(s.create ? '🆕 Création de portefeuille : oui' : '🆕 Création de portefeuille : non', () => H('wallet.staffSet', { id: s.id, create: !s.create }), 'ghost sm'), btn(s.manager ? '👑 Responsable : oui' : '👑 Responsable : non', () => H('wallet.staffSet', { id: s.id, manager: !s.manager }), 'ghost sm'), btn('♻️ Nouveau lien', () => { if (confirm('L\'ancien lien de ' + s.name + ' ne fonctionnera plus.')) H('wallet.staffKey', { id: s.id }); }, 'ghost sm'), btn('🗑', () => { if (confirm('Supprimer l\'accès de ' + s.name + ' ?')) H('wallet.staffDel', { id: s.id }); }, 'danger sm'))); box.appendChild(c); });
    if (!W.staff.length) box.appendChild(el('div', 'muted', 'Aucun accès : crée-en un par personne qui tient la buvette. Chacun reçoit son lien (ou QR) et n\'a accès qu\'à la page buvette.'));
    cut('🧾 Invités & soldes');
    box.append(el('div', 'small muted', '🪙 ' + W.given + ' jeton(s) distribués · ' + W.spent + ' dépensés · ' + W.left + ' restants dans les portefeuilles.'));
    const fl = input('wl_f', 'Chercher un invité…'); box.appendChild(fl); const list = el('div'); list.style.cssText = 'max-height:16em;overflow:auto'; const draw = () => { list.textContent = ''; const f = (fl.value || '').toLowerCase(); W.players.filter((p) => !f || p.name.toLowerCase().includes(f) || String(p.n) === f).slice(0, 40).forEach((p) => list.appendChild(row(el('span', null, p.av + ' ' + p.name + ' (n°' + p.n + ')'), el('b', null, p.open === false ? '🆕 à créer' : '🪙 ' + p.bal), btn('🖨', () => printWalletCard(p), 'ghost sm'), btn('🗑', () => { if (confirm('Supprimer ' + p.name + ' (n°' + p.n + ') et son portefeuille ? Son historique est effacé.')) H('wallet.delPerson', { pid: p.id }); }, 'danger sm'), ...(p.open === false ? [btn('🆕 Créer', () => H('wallet.open', { pid: p.id }), 'ok sm')] : []), btn('+1', () => H('wallet.credit', { pid: p.id, n: 1 }), 'ghost sm'), btn('+5', () => H('wallet.credit', { pid: p.id, n: 5 }), 'ghost sm'), btn('−1', () => H('wallet.credit', { pid: p.id, n: -1 }), 'ghost sm')))); }; fl.addEventListener('input', draw); draw(); box.appendChild(list);
    cut('♻️ Mouvements & remise à zéro');
    box.appendChild(el('h4', null, '♻️ Remettre la buvette à zéro'));
    box.appendChild(row(btn('♻️ Ventes + historique à zéro (garde les soldes)', async () => { if (confirm('Effacer toutes les ventes et tout l\'historique des mouvements ? Les soldes des invités sont conservés.')) { const r = await H('wallet.reset', { balances: false }); if (r && r.msg) A.toast(r.msg); } }, 'ghost sm'), btn('🧨 Tout remettre à zéro (soldes inclus)', async () => { if (confirm('ATTENTION : tous les soldes passent à 0, ventes et historique effacés. Les articles, le stock et les accès buvette sont conservés. Continuer ?') && confirm('Dernière confirmation : tout remettre à zéro ?')) { const r = await H('wallet.reset', { balances: true }); if (r && r.msg) A.toast(r.msg); } }, 'danger sm')));
    box.appendChild(el('div', 'small muted', 'Les articles, les stocks et les accès buvette ne sont pas touchés. Pour effacer un seul invité : le bouton 🗑 sur sa ligne.'));
    if (W.log.length) { box.appendChild(el('div', 'small muted', 'Derniers mouvements :')); W.log.slice(0, 8).forEach((x) => box.appendChild(el('div', 'small', new Date(x.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + ' · ' + x.name + ' · ' + (x.d > 0 ? '+' : '') + x.d + ' · ' + x.why))); }
    cut(null); return parts;
  }
  function closingCard() {
    const W = HS().wallet; if (!W || !W.closing) return null; const C = W.closing, box = el('div');
    (W.alerts || []).forEach((a) => box.appendChild(el('div', 'card', (a.stock <= 0 ? '❌ ' : '⚠️ Il reste ' + a.stock + ' · ') + a.emoji + ' ' + a.name + (a.stock <= 0 ? ' : épuisé' : ''))));
    if ((W.conflicts || []).length) { const c = el('div', 'card'); c.style.borderColor = '#e74c3c'; c.appendChild(el('div', null, '⚠️ Opérations refusées à la synchronisation hors-ligne :')); W.conflicts.forEach((x) => c.appendChild(el('div', 'small', (x.by || '') + ' · ' + (x.msg || x.err || JSON.stringify(x))))); c.appendChild(btn('Effacer la liste', () => H('wallet.clearConflicts'), 'ghost sm')); box.appendChild(c); }
    const tb = el('table'); tb.style.cssText = 'width:100%;border-collapse:collapse'; tb.innerHTML = '<tr><th align=left>Barman</th><th>Articles</th><th>Jetons encaissés</th><th>Recharges</th><th>Jetons rechargés</th><th>Annulées</th></tr>';
    C.staff.forEach((s) => { const r = el('tr'); r.innerHTML = '<td></td><td align=center>' + s.qty + '</td><td align=center>' + s.jt + '</td><td align=center>' + s.topups + '</td><td align=center>' + s.topupJt + '</td><td align=center>' + (s.undone || 0) + '</td>'; r.firstChild.textContent = s.name; tb.appendChild(r); });
    box.appendChild(tb);
    box.appendChild(el('div', 'small muted', '🪙 Non dépensés : ' + C.left.reduce((a, x) => a + x.bal, 0) + ' jeton(s) chez ' + C.left.length + ' invité(s) · remboursés : ' + (C.refunded || 0) + ' · donnés : ' + (C.donated || 0)));
    C.left.forEach((x) => box.appendChild(row(el('span', null, x.name + ' (n°' + x.n + ') : 🪙 ' + x.bal), btn('💶 Remboursé', () => H('wallet.settle', { pid: x.id, how: 'refund' }), 'ghost sm'), btn('🎁 Don', () => H('wallet.settle', { pid: x.id, how: 'donate' }), 'ghost sm'))));
    if (C.left.length) box.appendChild(row(btn('💶 Tout rembourser', () => confirm('Marquer tous les jetons restants comme remboursés ?') && H('wallet.settleAll', { how: 'refund' }), 'ghost'), btn('🎁 Tout donner', () => confirm('Marquer tous les jetons restants comme donnés ?') && H('wallet.settleAll', { how: 'donate' }), 'ghost')));
    box.appendChild(btn('🖨 Clôture de caisse (PDF)', () => {
      const w = window.open('', '_blank'); if (!w) return A.toast('Autorise les fenêtres pop-up');
      const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      w.document.write('<title>Clôture de caisse</title><body style="font-family:sans-serif"><h1>Clôture de caisse — ' + esc((SNAP().ev || {}).name || '') + '</h1><p>' + new Date().toLocaleString('fr-FR') + '</p><h2>Par barman</h2><table border=1 cellpadding=6 style="border-collapse:collapse"><tr><th>Barman</th><th>Articles vendus</th><th>Jetons encaissés</th><th>Recharges</th><th>Jetons rechargés</th></tr>' + C.staff.map((s) => '<tr><td>' + esc(s.name) + '</td><td>' + s.qty + '</td><td>' + s.jt + '</td><td>' + s.topups + '</td><td>' + s.topupJt + '</td></tr>').join('') + '</table><h2>Par article</h2><ul>' + (C.items || []).map((i) => '<li>' + esc(i.name) + ' : ' + i.qty + ' vendu(s)</li>').join('') + '</ul><h2>Stock restant</h2><ul>' + (C.stock || []).map((i) => '<li>' + esc(i.name) + ' : ' + i.stock + '</li>').join('') + '</ul><h2>Jetons non dépensés</h2><table border=1 cellpadding=6 style="border-collapse:collapse"><tr><th>Invité</th><th>Solde</th></tr>' + C.left.map((x) => '<tr><td>' + esc(x.name) + '</td><td>' + x.bal + '</td></tr>').join('') + '</table><p>Remboursés : ' + (C.refunded || 0) + ' · Donnés : ' + (C.donated || 0) + '</p><script>setTimeout(function(){print()},300)<\/script></body>'); w.document.close();
    }, 'ok'));
    return sect('🧾 Clôture de caisse & stock', box);
  }
  const bar1 = V.bar; V.bar = (root) => { const w = walletCard(); if (w) w.forEach((x) => root.appendChild(x)); const c = closingCard(); if (c) root.appendChild(c); bar1(root); };

  /* ---------- Mode entreprise ---------- */
  function brandCard() {
    const E = EVD(), b = (SNAP().ev && SNAP().ev.brand) || {}, box = el('div');
    const col = input('bc', 'Couleur', { type: 'color', v: b.color || '#0b5ed7' }); col.style.width = '4em';
    box.append(check('bon', 'Activer le mode « événement d\'entreprise » (thème sobre, sans décor festif, couleurs de la marque)', { v: !!b.on, on: async (v) => { await A.api('/api/event', { e: CODE(), patch: { brand: Object.assign({}, b, { on: v, color: col.value }) } }); } }),
      row(el('span', null, 'Couleur de marque'), col, btn('Appliquer', async () => { await A.api('/api/event', { e: CODE(), patch: { brand: Object.assign({}, b, { color: col.value, on: true }) } }); A.toast('Marque appliquée'); }, 'sm')),
      row(filePick(b.logo ? 'Changer le logo' : '🖼 Logo de l\'entreprise', 'image/*', async (f) => { const x = await uploadImg(f, 'brand'); await A.api('/api/event', { e: CODE(), patch: { brand: Object.assign({}, b, { logo: x.id, color: col.value, on: true }) } }); A.toast('Logo enregistré'); }), filePick(b.bg ? 'Changer le fond d\'écran' : '🌄 Fond d\'écran', 'image/*', async (f) => { const x = await uploadImg(f, 'brand'); await A.api('/api/event', { e: CODE(), patch: { brand: Object.assign({}, b, { bg: x.id, color: col.value, on: true }) } }); A.toast('Fond d\'écran enregistré'); }), b.bg ? btn('✖ Retirer le fond', async () => { await A.api('/api/event', { e: CODE(), patch: { brand: Object.assign({}, b, { bg: '' }) } }); A.toast('Fond retiré'); }, 'ghost sm') : ''));
    return sect('🏢 Marque : logo, couleurs, fond d\'écran (écran TV et téléphones)', box);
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
