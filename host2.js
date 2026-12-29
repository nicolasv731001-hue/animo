/* Animo — régie : direct, programme, réglages, résultats */
(function () {
  'use strict';
  const { H, el, btn, input, select, check, area, field, modal, copy, uploadImg, filePick, D, modalOpen } = window._H;
  const C = window.CATALOG, V = window._V, G = () => window._H;
  const SNAP = () => window._H.SNAP, EVD = () => window._H.EVD, CODE = () => window._H.CODE, ro = () => window._H.ro();
  const totR = (it) => { const c = it.cfg || {}, f = String(c.fuses || '').split(/[,;\n]+/).filter((x) => /\d\s*(?:-|–|à|a|\/)\s*\d/.test(x)).length; const nr = ((window._H.SNAP.host.x || {}).nRounds || {})[it.id]; return ((it.rounds || []).length || (it.cfg && it.cfg.draw && it.cfg.draw.length)) && nr > 0 ? nr : (it.rounds || []).length || (it.key === 'bombe' && (f || +c.bombN)) || (it.key === 'wheel' && +c.nSpins) || +c.nbRounds || +c.rounds || +c.manches || 0; };
  const lvlTxt = (n) => '●'.repeat(n || 1) + '○'.repeat(4 - (n || 1));
  /* ambiance d'un jeu (même logique que les prévisions d'ambiance) et nombre de fois où il est déjà au programme */
  const ACT = ['rope', 'horses', 'reflex', 'chairs', 'perform', 'bomb', 'duel', 'draw', 'bid', 'werewolf', 'imposter'], CALM = ['choice', 'vote', 'text', 'order', 'number', 'submitvote', 'top5', 'match', 'hangman', 'fortune', 'wordsearch', 'memory', 'petitbac', 'chain'];
  const enOf = (d, kind) => { const m = d.mode || ''; if (kind === 'anim') return 50; if (ACT.includes(m)) return 85; if (d.cat === 'music' || m === 'bingo') return 75; if (CALM.includes(m)) return 42; if (d.cat === 'duels') return 72; return 55; };
  const AMB = (e) => e >= 80 ? ['🔥🔥🔥', 'Très animé', '#ef4444'] : e >= 65 ? ['🔥🔥', 'Animé', '#f59e0b'] : e >= 50 ? ['🔥', 'Ambiance moyenne', '#eab308'] : ['😌', 'Calme', '#38bdf8'];
  const ambTxt = (e) => AMB(e)[1], ambOf = (it) => (it.key === 'break' ? 20 : it.key === 'finale' ? 92 : enOf(defOf(it) || {}, it.kind));
  const chipS = (t) => { const x = el('span', 'bdg', t); return x; };
  const planned = () => { const m = {}; try { (G().SNAP.host.program || []).forEach((it) => { m[it.key] = (m[it.key] || 0) + 1; }); } catch (e) { /* */ } return m; };
  const gBadges = (g, kind, cnt) => { const a = AMB(enOf(g, kind)), n = cnt[g.key] || 0, w = el('div'); w.append(chipS(a[0] + ' ' + a[1], a[2]), n ? chipS('✔ Déjà au programme : ' + n + ' fois', '#22c55e') : ''); if (kind === 'game' && g.lvl) w.append(chipS(g.lvl <= 1 ? 'Règles simples' : g.lvl === 2 ? 'Règles moyennes' : 'Règles à expliquer', '#8b5cf6')); return w; };
  const sect = (title, ...kids) => { const s = el('div', 'card sec'); s.appendChild(el('h3', null, title)); kids.forEach((k) => k && s.appendChild(k)); return s; };
  const row = (...k) => { const r = el('div', 'row'); k.forEach((x) => x && r.appendChild(x)); return r; };
  const defOf = (it) => (it.kind === 'anim' ? C.ANIMS : C.GAMES).find((x) => x.key === it.key);

  /* ---------- sélecteur du catalogue ---------- */
  function pickGame(cb) {
    modal('Choisir un jeu ou une animation', (box, close) => {
      let cat = 'sel'; const adv = !!((SNAP().host || {}).settings || {}).adv, isRare = (g) => /^casino-|^mission$/.test(g.key), q = el('input'); q.placeholder = '🔎 Rechercher…'; const tabs = el('div', 'tabbar'), grid = el('div'); grid.style.cssText = 'display:grid;gap:.5em;grid-template-columns:repeat(auto-fill,minmax(16em,1fr))';
      const all = C.CATS.concat([{ id: 'anim', name: 'Animations', emoji: '🎁' }, { id: 'escape', name: 'Escape games', emoji: '🗝' }], adv ? [{ id: 'rare', name: 'Casino et missions', emoji: '🎰' }] : []), sub = el('div', 'tabbar'), isEsc = (g) => /^escape-/.test(g.key);
      const draw = () => {
        tabs.textContent = ''; sub.textContent = ''; [['sel', 'Les incontournables'], ['all', 'Tous les jeux']].forEach(([id, l]) => { const b = el('button', !q.value && (id === 'sel') === (cat === 'sel') ? 'on' : '', l); b.type = 'button'; b.onclick = () => { cat = id === 'sel' ? 'sel' : C.CATS[0].id; q.value = ''; draw(); }; tabs.appendChild(b); }); if (cat !== 'sel' && !q.value) all.forEach((c) => { const b = el('button', c.id === cat ? 'on' : '', c.name); b.type = 'button'; b.onclick = () => { cat = c.id; draw(); }; sub.appendChild(b); });
        grid.textContent = ''; const s = q.value.trim().toLowerCase();
        const items = s ? C.GAMES.map((g) => ({ g, kind: 'game' })).concat(C.ANIMS.map((g) => ({ g, kind: 'anim' }))).filter((x) => (x.g.name + ' ' + x.g.desc).toLowerCase().includes(s)) : cat === 'sel' ? C.TOP.map((k) => { const g = C.GAMES.find((x) => x.key === k); return g ? { g, kind: 'game' } : { g: C.ANIMS.find((x) => x.key === k), kind: 'anim' }; }) : cat === 'rare' ? C.ANIMS.filter(isRare).map((g) => ({ g, kind: 'anim' })) : cat === 'escape' ? C.ANIMS.filter(isEsc).map((g) => ({ g, kind: 'anim' })) : cat === 'anim' ? C.ANIMS.filter((g) => !isEsc(g) && !isRare(g)).map((g) => ({ g, kind: 'anim' })) : C.GAMES.filter((g) => g.cat === cat).map((g) => ({ g, kind: 'game' }));
        const seen = {}, cnt = planned(); items.forEach(({ g, kind }) => {
          if (kind === 'game' && C.QUIZ.includes(g.key)) { if (seen.quiz) return; seen.quiz = 1; g = C.GAMES.find((x) => x.key === 'quiz'); }
          const fm = kind === 'game' && g.fam && g.fam !== 'quiz' ? C.FAMILIES.find((f) => f.key === g.fam) : null;
          if (fm) { if (seen[fm.key]) return; seen[fm.key] = 1; const b = el('button', 'gcard'); b.type = 'button'; b.append(el('span', 'e', fm.emoji), el('span', null, [el('b', null, fm.name + ' '), (() => { const n = fm.v.reduce((a, x) => a + (cnt[x[0]] || 0), 0), w = el('div'); w.append(chipS(fm.v.length + ' variantes', '#8b5cf6'), n ? chipS('✔ Déjà au programme : ' + n + ' fois', '#22c55e') : ''); return w; })(), el('small', null, fm.v.map((x) => x[1]).join(' · '))])); b.onclick = () => { grid.textContent = ''; tabs.textContent = ''; sub.textContent = ''; q.hidden = true; const bk = btn('← Retour', () => { q.hidden = false; draw(); }, 'ghost sm'); tabs.appendChild(bk); tabs.appendChild(el('span', 'small muted', ' ' + fm.label + ' pour « ' + fm.name + ' » :')); fm.v.forEach(([k, l]) => { const d = C.GAMES.find((y) => y.key === k); if (!d) return; const vb = el('button', 'gcard'); vb.type = 'button'; vb.append(el('span', 'e', d.emoji), el('span', null, [el('b', null, l + ' '), el('span', 'lvl', lvlTxt(d.lvl)), el('small', null, d.desc || '')])); vb.onclick = () => { close(); cb('game', k); }; grid.appendChild(vb); }); }; grid.appendChild(b); return; }
          const b = el('button', 'gcard'); b.type = 'button'; b.append(el('span', 'e', g.emoji), el('span', null, [el('b', null, g.name + ' '), gBadges(g, kind, cnt), el('small', null, g.desc || '')])); b.onclick = () => { close(); cb(kind, g.key); }; grid.appendChild(b); });
      };
      q.oninput = draw; box.append(q, tabs, sub, grid); draw();
    });
  }

  /* ---------- éditeur de champs (manches / réglages) ---------- */

  /* lecture d'un .xlsx (zip + XML) directement dans le navigateur, sans bibliothèque */
  async function readXlsx(file) {
    const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer), td = new TextDecoder(); let e = buf.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('fichier Excel invalide');
    const cnt = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const files = {};
    for (let i = 0; i < cnt; i++) { const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true), name = td.decode(buf.subarray(p + 46, p + 46 + nl)); files[name] = { meth, csz, off }; p += 46 + nl + xl + cl; }
    const get = async (name) => { const f = files[name]; if (!f) return null; const lo = f.off, ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = buf.subarray(ds, ds + f.csz); if (f.meth === 0) return td.decode(raw); const st = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return td.decode(await new Response(st).arrayBuffer()); };
    const dom = (x) => new DOMParser().parseFromString(x, 'application/xml'), ss = [], sx = await get('xl/sharedStrings.xml');
    if (sx) dom(sx).querySelectorAll('si').forEach((si) => ss.push([...si.querySelectorAll('t')].map((t) => t.textContent).join('')));
    const name = Object.keys(files).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()[0]; if (!name) throw new Error('aucune feuille');
    const rows = []; dom(await get(name)).querySelectorAll('row').forEach((r) => { const row = []; r.querySelectorAll('c').forEach((c) => { const ref = c.getAttribute('r') || '', col = ref.replace(/\d+/g, '').split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1, t = c.getAttribute('t'), vEl = c.querySelector('v'); let val = ''; if (t === 'inlineStr') val = [...c.querySelectorAll('t')].map((x) => x.textContent).join(''); else if (vEl) val = t === 's' ? (ss[+vEl.textContent] || '') : vEl.textContent; row[col >= 0 ? col : row.length] = val; }); for (let i = 0; i < row.length; i++) if (row[i] == null) row[i] = ''; rows.push(row); });
    return rows;
  }

  /* ---------- ☑ Banque : beaucoup d'éléments, recherche, on coche ceux qui seront utilisés ---------- */
  const BANK = ['segs', 'prizes', 'list', 'lots', 'words', 'cats'];
  function bankUI(items, onChange, opt) {
    opt = opt || {}; const box = el('div', 'card'); let FLT = '', LIM = 60;
    const matchIdx = () => items.map((x, i) => i).filter((i) => !FLT || items[i].t.toLowerCase().includes(FLT));
    const draw = () => {
      box.textContent = ''; const nOn = items.filter((x) => x.on).length;
      box.appendChild(el('div', null, [el('b', null, '☑ ' + nOn + ' cochée(s) sur ' + items.length), el('span', 'small muted', opt.single ? ' — coche CELUI qui sera envoyé (un seul à la fois)' : ' — seules les cochées sont utilisées' + (opt.fallback ? ' (aucune cochée = ' + opt.fallback + ')' : ''))]));
      const q = el('input'); q.placeholder = '🔎 Chercher dans la liste…'; q.value = FLT; q.oninput = () => { FLT = q.value.toLowerCase(); LIM = 60; draw(); const nq = box.querySelector('input'); if (nq) { nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); } }; box.appendChild(q);
      const m = matchIdx(), set = (idx, v) => { idx.forEach((i) => { items[i].on = v; }); onChange(items); draw(); };
      const nr = el('input'); nr.type = 'number'; nr.min = 1; nr.value = 10; nr.style.cssText = 'width:4.5em';
      box.appendChild(row(...(opt.single ? [] : [btn('☑ Tout cocher', () => set(items.map((x, i) => i), true), 'ghost sm')]), btn('☐ Tout décocher', () => set(items.map((x, i) => i), false), 'ghost sm'),
        ...(FLT && !opt.single ? [btn('☑ Cocher les ' + m.length + ' résultats', () => set(m, true), 'ghost sm'), btn('☐ Décocher les résultats', () => set(m, false), 'ghost sm')] : []),
        el('span', 'small', '🎲'), ...(opt.single ? [] : [nr]), btn((opt.single ? 'en tirer 1 ' : 'au hasard') + (FLT ? ' parmi les résultats' : ''), () => { const n = opt.single ? 1 : Math.max(1, Math.round(+nr.value) || 1), pick = m.slice().sort(() => Math.random() - 0.5).slice(0, n); items.forEach((x) => { x.on = false; }); pick.forEach((i) => { items[i].on = true; }); onChange(items); draw(); }, 'ghost sm'),
        ...(items.some((x) => !x.on) ? [btn('🗑 Supprimer les décochées', () => { if (!confirm('Supprimer définitivement les ' + items.filter((x) => !x.on).length + ' éléments décochés ?')) return; for (let i = items.length - 1; i >= 0; i--) if (!items[i].on) items.splice(i, 1); onChange(items); draw(); }, 'ghost sm')] : [])));
      const list = el('div'); list.style.cssText = 'max-height:22em;overflow:auto;margin:.4em 0';
      m.slice(0, LIM).forEach((i) => { const x = items[i], r = el('div'); r.style.cssText = 'display:flex;gap:.4em;align-items:center;margin:.15em 0'; const cb = el('input'); cb.type = 'checkbox'; cb.checked = !!x.on; cb.style.cssText = 'width:1.3em;height:1.3em;flex:none'; cb.onchange = () => { if (opt.single && cb.checked) items.forEach((y) => { y.on = false; }); x.on = cb.checked; onChange(items); if (opt.single) { draw(); return; } const hd = box.firstChild; hd.firstChild.textContent = '☑ ' + items.filter((y) => y.on).length + ' cochée(s) sur ' + items.length; };
        const t = el('input'); t.value = x.t; t.style.flex = '1'; t.oninput = () => { x.t = t.value; onChange(items); }; r.append(cb, t, btn('🗑', () => { items.splice(i, 1); onChange(items); draw(); }, 'ghost sm')); list.appendChild(r); });
      if (m.length > LIM) list.appendChild(btn('Afficher plus (' + (m.length - LIM) + ' restants)', () => { LIM += 100; draw(); }, 'ghost sm'));
      if (!m.length) list.appendChild(el('div', 'small muted', items.length ? 'Aucun résultat.' : 'La liste est vide : ajoute des éléments ci-dessous.'));
      box.appendChild(list);
      const ad = el('textarea'); ad.rows = 3; ad.placeholder = 'Ajouter : colle ici tes lignes (une par ligne, tu peux en coller des centaines)…';
      const fi = el('input'); fi.type = 'file'; fi.accept = '.csv,.txt,.xlsx,text/csv'; fi.hidden = true; const hd = el('input'); hd.type = 'checkbox';
      fi.onchange = async () => { const fl = fi.files[0]; if (!fl) return; try { const rows = /\.xlsx$/i.test(fl.name) ? await readXlsx(fl) : parseCSV(await fl.text()); const lines = rows.slice(hd.checked ? 1 : 0).map((r) => (Array.isArray(r) ? r.map((c) => String(c == null ? '' : c).trim()).find(Boolean) : String(r)) || '').filter(Boolean); ad.value = lines.join('\n'); A.toast(lines.length + ' ligne(s) lues : vérifie puis clique « Ajouter »'); } catch (e) { A.toast('Lecture impossible : ' + e.message); } fi.value = ''; };
      box.append(ad, row(btn('📥 Importer un fichier Excel / CSV', () => fi.click(), 'ghost sm'), el('label', 'small', [hd, ' 1re ligne = titres (ignorée)']), el('span', 'small muted', '1re colonne = un élément')), fi, row(btn('➕ Ajouter à la liste', () => { const have = new Set(items.map((x) => x.t.toLowerCase())); let n = 0; ad.value.split('\n').map((x) => x.trim()).filter(Boolean).forEach((t) => { if (!have.has(t.toLowerCase())) { items.push({ t, on: !opt.single }); have.add(t.toLowerCase()); n++; } }); ad.value = ''; onChange(items); draw(); A.toast(n + ' élément(s) ajouté(s)'); }, 'ok sm')));
    };
    draw(); return box;
  }
  function bankNode(f, obj) {
    const key = '_bank_' + f.k; if (f.t === 'text') { if (!Array.isArray(obj[key])) obj[key] = obj[f.k] ? [{ t: String(obj[f.k]), on: true }] : []; return bankUI(obj[key], (items) => { const s = items.find((x) => x.on && x.t.trim()); obj[f.k] = s ? s.t.trim() : ''; }, { single: true, fallback: 'texte par défaut du jeu' }); }
    if (!Array.isArray(obj[key])) obj[key] = (Array.isArray(obj[f.k]) ? obj[f.k] : String(obj[f.k] || '').split('\n')).map((t) => String(t).trim()).filter(Boolean).map((t) => ({ t, on: true }));
    return bankUI(obj[key], (items) => { obj[f.k] = items.filter((x) => x.on && x.t.trim()).map((x) => x.t.trim()); }, { fallback: 'réglage par défaut du jeu' });
  }
  function fieldNode(f, obj, redraw, pool) {
    const v = obj[f.k]; let n;
    if (pool && ((f.t === 'list' && BANK.includes(f.k)) || (f.t === 'text' && f.bank))) n = bankNode(f, obj);
    else if (f.t === 'text') { n = el('input'); n.value = v == null ? '' : v; if (f.ph) n.placeholder = f.ph; n.oninput = () => { obj[f.k] = n.value; }; }
    else if (f.t === 'area') { n = el('textarea'); n.rows = 5; n.value = Array.isArray(v) ? v.join('\n') : (v || ''); if (f.ph) n.placeholder = f.ph; n.oninput = () => { obj[f.k] = n.value; }; }
    else if (f.t === 'list') { n = el('textarea'); n.rows = Math.min(8, Math.max(3, (v || []).length + 1)); n.value = (v || []).join('\n'); n.oninput = () => { obj[f.k] = n.value.split('\n').map((x) => x.trim()).filter(Boolean); if (redraw && f.k === 'opts') redraw(); }; if (redraw && f.k === 'opts') n.onchange = redraw; }
    else if (f.t === 'num') { n = el('input'); n.type = 'number'; n.step = 'any'; n.value = v == null ? (f.d != null ? f.d : '') : v; n.oninput = () => { obj[f.k] = n.value === '' ? undefined : +n.value; }; }
    else if (f.t === 'bool') { n = el('input'); n.type = 'checkbox'; n.style.width = 'auto'; n.style.transform = 'scale(1.5)'; n.style.margin = '.4em'; const g = () => (v == null ? !!f.d : !!v); n.checked = f.inv ? !g() : g(); n.onchange = () => { obj[f.k] = f.inv ? !n.checked : n.checked; }; }
    else if (f.t === 'qs') {
      n = el('div'); const ta = el('textarea'); ta.rows = 6; ta.placeholder = 'Une question par ligne. Pour un choix : Question ; Réponse A ; Réponse B ; Réponse C'; ta.value = Array.isArray(v) ? v.join('\n') : (v || ''); ta.oninput = () => { obj[f.k] = ta.value; };
      const rr = el('div', 'btnrow'), put = (rows) => { rows = rows.filter((r) => r.some((c) => String(c).trim())); if (rows.length && /^(questions?|question\s*\/?\s*consigne)$/i.test(String(rows[0][0]).trim())) rows = rows.slice(1); const lines = rows.map((r) => r.map((c) => String(c).replace(/\|/g, '/').trim()).filter((c, i) => i === 0 || c).join(' | ')).filter(Boolean); if (!lines.length) { A.toast('Aucune question trouvée'); return; } ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + lines.join('\n'); obj[f.k] = ta.value; if (redraw) redraw(); A.toast(lines.length + ' question(s) importée(s)'); };
      const fi = el('input'); fi.type = 'file'; fi.accept = '.csv,.txt,.xlsx,text/csv'; fi.hidden = true; fi.onchange = async () => { const fl = fi.files[0]; if (!fl) return; try { put(/\.xlsx$/i.test(fl.name) ? await readXlsx(fl) : parseCSV(await fl.text())); } catch (e) { A.toast('Lecture impossible : ' + e.message); } fi.value = ''; };
      rr.append(btn('📥 Importer un fichier Excel ou CSV', () => fi.click(), 'ghost sm'), btn('📄 Télécharger un modèle', () => { const b = new Blob(['﻿Question;Réponse A;Réponse B;Réponse C;Réponse D\nTon film préféré de l\'année ?;Film 1;Film 2;Film 3;\nTa résolution pour 2027 ?;;;;\n'], { type: 'text/csv' }), a = el('a'); a.href = URL.createObjectURL(b); a.download = 'modele-questions.csv'; a.click(); }, 'ghost sm'), btn('🧹 Vider', () => { ta.value = ''; obj[f.k] = ''; }, 'ghost sm'), fi);
      n.append(ta, rr);
    }
    else if (f.t === 'chips') { n = el('div', 'chips'); n.style.cssText = 'display:flex;flex-wrap:wrap;gap:.5em'; const cur = v == null ? f.v[0] : v; if (v == null) obj[f.k] = cur; f.v.forEach((val, i) => { const b = el('button', 'ghost'); b.type = 'button'; b.style.cssText = 'flex:1 1 9em;text-align:center;padding:.7em .5em;border-radius:.8em;line-height:1.3;' + (val === cur ? 'outline:3px solid #22c55e;background:#14532d' : ''); b.append(el('div', null, f.o[i]), el('small', null, (f.ds || [])[i] || '')); b.onclick = () => { obj[f.k] = val; if (redraw) redraw(); }; n.appendChild(b); }); }
    else if (f.t === 'sel') { n = el('select'); f.o.forEach((l, i) => { const o = el('option', null, l); o.value = i; n.appendChild(o); }); const cur = f.v ? f.v.indexOf(v) : v; n.value = cur >= 0 && cur != null ? cur : 0; if (v == null) obj[f.k] = f.v ? f.v[0] : 0; n.onchange = () => { obj[f.k] = f.v ? f.v[+n.value] : +n.value; if (f.re && redraw) redraw(); }; }
    else if (f.t === 'pick') { n = el('select'); (obj[f.of] || []).forEach((l, i) => { const o = el('option', null, l); o.value = i; n.appendChild(o); }); if (f.opt) { const o = el('option', null, '— au choix de l\'animateur —'); o.value = ''; n.insertBefore(o, n.firstChild); } n.value = v == null ? (f.opt ? '' : 0) : v; if (v == null && !f.opt) obj[f.k] = 0; n.onchange = () => { obj[f.k] = n.value === '' ? undefined : +n.value; }; }
    else if (f.t === 'img' || f.t === 'audio') {
      n = el('div', 'row'); const show = () => { n.textContent = ''; if (obj[f.k]) { if (f.t === 'img') { const i = el('img'); i.src = obj[f.k]; i.style.cssText = 'height:3.5em;border-radius:.5em'; n.appendChild(i); } else { const a = el('audio'); a.controls = true; a.src = obj[f.k]; a.style.height = '2.2em'; n.appendChild(a); } n.appendChild(btn('✕', () => { obj[f.k] = undefined; show(); }, 'ghost sm')); }
        if (f.t === 'audio' && ((SNAP().host.x || {}).tracks || []).length) { const tl = el('select'); tl.appendChild(Object.assign(el('option', null, '📚 Ma bibliothèque…'), { value: '' })); SNAP().host.x.tracks.forEach((t) => tl.appendChild(Object.assign(el('option', null, t.name), { value: t.src }))); tl.onchange = () => { if (tl.value) { obj[f.k] = tl.value; show(); } }; n.appendChild(tl); }
        n.appendChild(filePick(obj[f.k] ? 'Changer' : (f.t === 'img' ? '🖼 Choisir une image' : '🎵 Choisir un fichier audio'), f.t === 'img' ? 'image/*' : 'audio/*', async (file) => { const r = f.t === 'img' ? await uploadImg(file) : await A.upload(file, { kind: 'host', e: CODE() }); obj[f.k] = r.src; show(); })); };
      show();
    } else n = el('input');
    const fl = field(f.l + (f.opt ? ' (facultatif)' : ''), n); if (f.help) { const hp = el('small', null, f.help); hp.style.cssText = 'display:block;opacity:.75;margin:.2em 0 .5em'; fl.appendChild(hp); } if (f.desc && f.v) { const hp = el('small'), up = () => { const i = Math.max(0, f.v.indexOf(obj[f.k])); hp.textContent = f.desc[i] || ''; }; hp.style.cssText = 'display:block;margin:.3em 0 .5em;font-weight:600'; n.addEventListener('change', () => setTimeout(up, 0)); up(); fl.appendChild(hp); } return fl;
  }
  /* ---------- import CSV (tableur) ---------- */
  function parseCSV(txt) {
    const sep = (txt.split('\n')[0].match(/;/g) || []).length >= (txt.split('\n')[0].match(/,/g) || []).length ? ';' : ',', rows = []; let r = [], c = '', q = false;
    txt = txt.replace(/^\uFEFF/, '').replace(/\r/g, '');
    for (let i = 0; i < txt.length; i++) { const ch = txt[i]; if (q) { if (ch === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; } else if (ch === '"') q = true; else if (ch === sep) { r.push(c); c = ''; } else if (ch === '\n') { r.push(c); rows.push(r); r = []; c = ''; } else c += ch; }
    if (c || r.length) { r.push(c); rows.push(r); } return rows.filter((x) => x.some((y) => y.trim()));
  }
  const nrm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  function csvModel(schema, def) {
    const f = schema.filter((x) => x.t !== 'audio'), q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
    const ex = f.map((x) => x.t === 'img' ? 'https://exemple.com/photo.jpg (lien d\'une image, facultatif)' : x.t === 'list' ? 'Choix 1 ; Choix 2 ; Choix 3 ; Choix 4' : x.t === 'pick' ? '1' : x.t === 'num' ? '10' : x.t === 'bool' ? 'oui' : 'Exemple');
    const b = new Blob(['\uFEFF' + f.map((x) => q(x.l)).join(';') + '\n' + ex.map(q).join(';') + '\n'], { type: 'text/csv' }), a = el('a'); a.href = URL.createObjectURL(b); a.download = 'modele-' + def.key + '.csv'; a.click();
  }
  const tagG = (rs, name) => (rs || []).map((r) => Object.assign({}, r, { grp: String(name || 'Sans nom').slice(0, 60) }));
  /* lecture d'un tableau (lignes) → questions du format `schema` ; repère les colonnes par leurs titres, sinon par position */
  function rowsToRounds(schema, rows, fname) {
    const f = schema.filter((x) => x.t !== 'audio'), hd = rows[0].map(nrm), AL = { opts: ['choix', 'reponses', 'options', 'propositions'], img: ['image', 'photo', 'lien', 'lien image', 'url'], q: ['question', 'intitule', 'enonce'], correct: ['bonne reponse', 'reponse', 'solution', 'bonne'], answers: ['reponses acceptees', 'reponse', 'solutions'] };
    const byHeader = f.map((x) => hd.findIndex((h) => h && (h === nrm(x.l) || h === nrm(x.k) || (AL[x.k] || []).includes(h) || (h.length >= 4 && nrm(x.l).startsWith(h)))));
    const serieCol = hd.findIndex((x) => ['serie', 'groupe', 'serie groupe', 'categorie'].includes(x)), hasHeader = byHeader.some((i) => i >= 0), cols = hasHeader ? byHeader : f.map((_, i) => i), data = hasHeader ? rows.slice(1) : rows; const out = []; let noImg = 0;
    data.forEach((row) => {
      const o = {}; f.forEach((x, k) => { const raw = cols[k] >= 0 && cols[k] != null ? String(row[cols[k]] == null ? '' : row[cols[k]]).trim() : ''; if (raw === '') return;
        if (x.t === 'img') { const m = /(https?:\/\/\S+|\/m\/\S+)/.exec(raw); if (m) o[x.k] = m[1]; else noImg++; } else if (x.t === 'list') o[x.k] = raw.split(/\s*[|;\n]\s*/).filter(Boolean); else if (x.t === 'num') { const v = parseFloat(raw.replace(',', '.')); if (!isNaN(v)) o[x.k] = v; } else if (x.t === 'bool') o[x.k] = /^(1|oui|vrai|true|x|yes)$/i.test(raw); else o[x.k] = raw; });
      f.forEach((x) => { if (x.t === 'pick' && o[x.k] != null) { const opts = o[x.of] || []; let i = opts.findIndex((p) => nrm(p) === nrm(o[x.k])); if (i < 0) { const m = /^\d+$/.test(String(o[x.k])) ? +o[x.k] - 1 : 'abcdefgh'.indexOf(String(o[x.k]).toLowerCase()); i = m >= 0 && m < opts.length ? m : 0; } o[x.k] = i; } if (x.t === 'sel' && o[x.k] != null) { const i = x.o.findIndex((l) => nrm(l) === nrm(o[x.k])); o[x.k] = i >= 0 ? (x.v ? x.v[i] : i) : (x.v ? x.v[0] : 0); } });
      if (Object.keys(o).length) { const sv = hasHeader && serieCol >= 0 ? String(row[serieCol] || '').trim() : ''; if (sv) o.grp = sv.slice(0, 60); else if (!o.theme) o.grp = String(fname || '').replace(/\.[^.]+$/, '').slice(0, 60); out.push(o); } });
    return { rounds: out, noImg, matched: byHeader.filter((i) => i >= 0).length, of: f.length };
  }
  async function fileRows(file) { const r = /\.xlsx$/i.test(file.name) ? await readXlsx(file) : parseCSV(await file.text()); return r.filter((x) => x.some((c) => String(c).trim())); }
  function csvImport(schema, it, draw) {
    const inp = el('input'); inp.type = 'file'; inp.accept = '.csv,.txt,.xlsx,text/csv'; inp.onchange = async () => {
      if (!inp.files[0]) return; let rows; try { rows = await fileRows(inp.files[0]); } catch (e) { A.toast('Lecture impossible : ' + e.message); return; } if (!rows.length) { A.toast('Fichier vide'); return; }
      const r = rowsToRounds(schema, rows, inp.files[0].name); r.rounds.forEach((o) => it.rounds.push(o)); if (it.rounds.length > 2000) { A.toast('⚠ Beaucoup de questions : pour plus de 2000, utilise « Ma banque » (📥 Importer mes fichiers).'); }
      draw(); A.toast(r.rounds.length + ' question(s) importée(s)' + (r.noImg ? ' — ' + r.noImg + ' image(s) ignorée(s) : mets un lien http(s) vers l\'image' : ''));
    }; inp.click();
  }
  /* ---------- 🏦 Ma banque : import de fichiers en nombre, reconnaissance automatique du jeu, tirage « X de chaque série » ---------- */
  const SNAMES = () => { const m = {}; C.GAMES.forEach((g) => { if (g.schema && g.schema !== 'none') (m[g.schema] = m[g.schema] || []).push(g.name); }); return m; };
  const schemaLabel = (s) => { const n = SNAMES()[s] || []; return n.slice(0, 3).join(', ') + (n.length > 3 ? '…' : '') || s; };
  function detectSchema(rows) {
    let best = null; Object.keys(C.SCHEMAS).forEach((s) => { const sc = C.SCHEMAS[s].filter((x) => x.t !== 'audio'); if (!sc.length || !(SNAMES()[s] || []).length) return; const r = rowsToRounds(sc, rows.slice(0, 6), 'x'); const ratio = r.matched / r.of; if (r.matched && (!best || ratio > best.ratio || (ratio === best.ratio && r.matched > best.matched))) best = { s, ratio, matched: r.matched }; });
    return best ? best.s : null;
  }
  async function bankSummary() { try { return (await A.api('/api/bank?e=' + CODE())).bank || {}; } catch (e) { return {}; } }
  function importCentre(onDone) {
    modal('📥 Importer mes fichiers dans « Ma banque »', (box, close) => {
      box.appendChild(el('p', 'small muted', 'Choisis un ou plusieurs fichiers Excel / CSV (tu peux en prendre des dizaines d\'un coup). Chaque fichier est reconnu automatiquement (quiz, vrai ou faux, tu préfères…). Une colonne « Série » (sinon « Thème », sinon le nom du fichier) range les questions par série. Il n\'y a pas de limite : ta banque n\'alourdit pas la soirée, tu tires ensuite « X de chaque série » dans le jeu.'));
      const list = el('div'), fi = el('input'); fi.type = 'file'; fi.multiple = true; fi.accept = '.csv,.txt,.xlsx,text/csv'; const ent = [];
      const names = Object.keys(C.SCHEMAS).filter((s) => (SNAMES()[s] || []).length);
      const draw = () => { list.textContent = ''; ent.forEach((e) => { const r = el('div', 'card'); const sel = el('select'); names.forEach((s) => { const o = el('option', null, schemaLabel(s)); o.value = s; if (s === e.schema) o.selected = true; sel.appendChild(o); }); const un = el('option', null, '— ignorer ce fichier —'); un.value = ''; if (!e.schema) un.selected = true; sel.appendChild(un);
        sel.onchange = () => { e.schema = sel.value; if (e.schema) { const r2 = rowsToRounds(C.SCHEMAS[e.schema], e.rows, e.name); e.rounds = r2.rounds; e.noImg = r2.noImg; } draw(); };
        r.append(el('b', null, '📄 ' + e.name), el('div', 'small', e.schema ? e.rounds.length + ' élément(s) lus' + (e.noImg ? ' · ' + e.noImg + ' image(s) sans lien' : '') : 'Format non reconnu : choisis le jeu correspondant'), sel); list.appendChild(r); }); go.disabled = !ent.some((e) => e.schema && e.rounds.length); go.textContent = '🏦 Envoyer dans ma banque (' + ent.reduce((a, e) => a + (e.schema ? e.rounds.length : 0), 0) + ')'; };
      fi.onchange = async () => { for (const f of Array.from(fi.files)) { try { const rows = await fileRows(f); if (!rows.length) continue; const s = detectSchema(rows); const r = s ? rowsToRounds(C.SCHEMAS[s], rows, f.name) : { rounds: [], noImg: 0 }; ent.push({ name: f.name, rows, schema: s || '', rounds: r.rounds, noImg: r.noImg }); } catch (e) { ent.push({ name: f.name, rows: [], schema: '', rounds: [], noImg: 0 }); } } fi.value = ''; draw(); };
      const go = btn('🏦 Envoyer dans ma banque', async () => { go.disabled = true; let add = 0, dup = 0; for (const e of ent) { if (!e.schema || !e.rounds.length) continue; for (let k = 0; k < e.rounds.length; k += 800) { go.textContent = '⏳ ' + e.name + ' …'; try { const r = await A.api('/api/bank/add', { e: CODE(), schema: e.schema, rounds: e.rounds.slice(k, k + 800) }); add += r.added; dup += r.dup; } catch (x) { A.toast(x.message || 'Envoi impossible'); go.disabled = false; return; } } } A.toast('✔ ' + add + ' ajoutée(s) à ta banque' + (dup ? ' · ' + dup + ' doublon(s) ignoré(s)' : '')); close(); if (onDone) onDone(); }, 'ok'); go.disabled = true;
      box.append(btn('📂 Choisir des fichiers…', () => fi.click(), 'ghost'), list, row(go, btn('Fermer', close, 'ghost')));
    });
  }
  function bankManage() {
    modal('🏦 Ma banque', (box, close) => {
      const body = el('div'); box.appendChild(body);
      const show = async () => { body.textContent = '…'; const b = await bankSummary(); body.textContent = ''; const ks = Object.keys(b);
        body.appendChild(row(btn('📥 Importer des fichiers', () => importCentre(show), 'ok')));
        if (!ks.length) { body.appendChild(el('p', 'muted', 'Ta banque est vide. Importe tes fichiers Excel / CSV : ils seront rangés par jeu et par série.')); return; }
        ks.forEach((s) => { body.appendChild(el('h3', null, schemaLabel(s) + ' — ' + b[s].n + ' au total')); b[s].groups.forEach((g) => body.appendChild(row(el('span', 'small', g.g + ' · ' + g.n), btn('🗑', async () => { if (!confirm('Supprimer la série « ' + g.g + ' » (' + g.n + ') de ta banque ?')) return; await A.api('/api/bank/delete', { e: CODE(), schema: s, grp: g.g }); show(); }, 'ghost sm')))); }); };
      show(); box.appendChild(row(btn('Fermer', close, 'ghost')));
    });
  }
  /* ---------- colonne de filtres : niveaux et séries (jeu et banque) ----------
     data : { série: { niveau: { n, on } } } ; F : { g, l } ; on() après un clic */
  const LVF = [['facile', 'Facile'], ['moyen', 'Moyen'], ['difficile', 'Difficile'], ['', 'Sans niveau']], lvName = (l) => (LVF.find((x) => x[0] === l) || ['', ''])[1], TYPO = (s) => String(s || '').replace(/^\(|\)$/g, '');
  const dot = (l) => el('i', 'lvd ' + (l || 'none'));
  function facets(data, F, on, withOn) {
    const w = el('div', 'qps'), gs = Object.keys(data), sum = (g, l, k) => (g == null ? gs : [g]).reduce((a, x) => a + (l == null ? Object.values(data[x] || {}) : [data[x][l]]).reduce((b, c) => b + ((c && c[k]) || 0), 0), 0), lvs = LVF.filter((x) => sum(null, x[0], 'n'));
    const one = (label, active, n, onN, go, d) => { const b = el('button', 'qpb' + (active ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(!!active)); if (d != null) b.append(dot(d)); b.append(el('span', null, label), el('em', null, withOn ? onN + '/' + n : String(n))); b.disabled = !n; b.onclick = go; return b; };
    if (lvs.length > 1) { const x = el('div', 'qpg'); x.append(el('b', null, 'Niveau'), one('Tous les niveaux', F.l == null, sum(F.g, null, 'n'), sum(F.g, null, 'on'), () => { F.l = null; on(); })); lvs.forEach(([l, t]) => x.append(one(t, F.l === l, sum(F.g, l, 'n'), sum(F.g, l, 'on'), () => { F.l = F.l === l ? null : l; on(); }, l))); w.append(x); }
    if (gs.length > 1) { const x = el('div', 'qpg'); x.append(el('b', null, 'Série'), one('Toutes les séries', F.g == null, sum(null, F.l, 'n'), sum(null, F.l, 'on'), () => { F.g = null; on(); })); gs.forEach((g) => x.append(one(TYPO(g), F.g === g, sum(g, F.l, 'n'), sum(g, F.l, 'on'), () => { F.g = F.g === g ? null : g; on(); }))); w.append(x); }
    return w.children.length ? w : null;
  }
  const facName = (F, all) => [F.g != null ? TYPO(F.g) : '', F.l != null ? lvName(F.l).toLowerCase() : ''].filter(Boolean).join(' · ') || all;
  const keepScroll = (root, fn) => { const S = '.qps,.qpg,.qpl', q = Array.from(root.querySelectorAll(S)).map((e) => [e.className, e.scrollTop, e.scrollLeft]); fn(); const n = Array.from(root.querySelectorAll(S)); if (n.length === q.length) n.forEach((e, k) => { e.scrollTop = q[k][1]; e.scrollLeft = q[k][2]; }); };
  /* onglet « Ma banque » : on filtre, on voit les questions, puis on les ajoute au jeu ou on en fait tirer au hasard au lancement */
  function bankPanel(it, def, onPick, onSum) {
    const box = el('div', 'qp'), F = { g: null, l: null }, sel = new Map(); let q = '', off = 0, B = null, seq = 0; it.cfg = it.cfg || {};
    const cur = () => (Array.isArray(it.cfg.draw) ? it.cfg.draw : []).filter((x) => x && x.n > 0), txt = (r) => { const v = r.q || r.word || (r.a && r.b ? r.a + ' / ' + r.b : r.a || r.b) || r.v || r.t || (r.opts || []).join(' / ') || Object.values(r).find((x) => typeof x === 'string') || ''; return String(v).slice(0, 140); };
    const tools = () => row(btn('Importer mes fichiers', () => importCentre(async () => { await load(); if (onSum) onSum(); }), 'ghost sm'), btn('Gérer ma banque', () => bankManage(), 'ghost sm'));
    const load = async () => { B = (await bankSummary())[def.schema] || null; draw(); };
    const list = el('div', 'qpl');
    const fetchL = async () => { const my = ++seq; let r; try { r = await A.api('/api/bank/search?e=' + CODE() + '&schema=' + def.schema + '&q=' + encodeURIComponent(q) + '&grp=' + encodeURIComponent(F.g || '') + '&level=' + encodeURIComponent(F.l || '') + '&off=' + off + '&lim=60'); } catch (e) { return; } if (my !== seq) return; if (!off) list.textContent = ''; else if (list.lastChild) list.lastChild.remove();
      r.items.forEach((x) => { const d = el('label', 'qpr'), cb = el('input'); cb.type = 'checkbox'; cb.checked = sel.has(x.i); cb.onchange = () => { if (cb.checked) sel.set(x.i, x.r); else sel.delete(x.i); foot(); }; d.append(cb, dot(x.r.level), el('span', null, txt(x.r)), el('small', null, TYPO(x.r.grp || x.r.theme || ''))); list.append(d); });
      if (!r.total) list.append(el('div', 'small', 'Aucune question ne correspond.')); if (r.total > off + 60) list.append(btn('Afficher plus (' + (r.total - off - 60) + ' restantes)', () => { off += 60; fetchL(); }, 'ghost sm')); };
    const ft = el('div', 'qpf'), foot = () => { ft.textContent = ''; const n = sel.size; if (n) ft.append(btn('Ajouter ' + (n > 1 ? 'ces ' + n + ' questions' : 'cette question') + ' au jeu', () => { sel.forEach((r) => it.rounds.push(Object.assign({}, r))); sel.clear(); onPick(true); draw(); A.toast(n + ' question(s) ajoutée(s) au jeu'); }, 'ok sm')); };
    const draw = () => {
      box.textContent = ''; if (!B) { box.append(el('p', null, 'Ta banque n\'a pas encore de questions pour ce jeu. Importe un fichier : tu pourras t\'en servir dans toutes tes soirées.'), tools()); return; }
      const D0 = {}; B.groups.forEach((g) => { D0[g.g] = {}; Object.keys(g.lv || {}).forEach((l) => { D0[g.g][l] = { n: g.lv[l] }; }); }); const side = facets(D0, F, () => { off = 0; keepScroll(box, draw); }), main = el('div', 'qpm'), max = Object.keys(D0).filter((g) => F.g == null || g === F.g).reduce((a, g) => a + Object.keys(D0[g]).filter((l) => F.l == null || l === F.l).reduce((b, l) => b + D0[g][l].n, 0), 0);
      const g0 = F.g == null ? '*' : F.g, l0 = F.l || '', mine = cur().find((x) => x.g === g0 && (x.l || '') === l0), ni = el('input'); ni.type = 'number'; ni.min = 0; ni.max = Math.min(200, max); ni.value = mine ? mine.n : 0; ni.setAttribute('aria-label', 'Combien en tirer au hasard');
      ni.onchange = () => { const n = Math.max(0, Math.min(200, max, Math.round(+ni.value) || 0)), d = cur().filter((x) => !(x.g === g0 && (x.l || '') === l0)); if (n) d.push(l0 ? { g: g0, l: l0, n } : { g: g0, n }); it.cfg.draw = d; keepScroll(box, draw); if (onSum) onSum(); };
      const hd = el('div', 'qph'); hd.append(el('b', null, facName(F, 'Toute la banque')), el('span', null, max + ' question' + (max > 1 ? 's' : ''))); const act = el('div', 'qpa'); if (F.l !== '') act.append(el('span', null, 'Au lancement, en tirer'), ni, el('span', null, 'au hasard'));
      const s = el('input'); s.placeholder = 'Chercher dans la banque…'; s.value = q; let tm; s.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { q = s.value; off = 0; fetchL(); }, 250); };
      const chips = el('div', 'qpc'); cur().forEach((x) => { const b = btn(x.n + ' × ' + (x.g === '*' ? 'toute la banque' : TYPO(x.g)) + (x.l ? ' ' + lvName(x.l).toLowerCase() : '') + '  ✕', () => { it.cfg.draw = cur().filter((y) => y.g !== x.g || (y.l || '') !== (x.l || '')); keepScroll(box, draw); if (onSum) onSum(); }, 'ghost sm'); b.title = 'Enlever ce tirage'; chips.append(b); });
      main.append(hd, act); if (chips.children.length) main.append(chips); main.append(s, list, ft, tools()); box.classList.toggle('noside', !side); if (side) box.append(side); box.append(main); off = 0; fetchL(); foot();
    };
    load(); return box;
  }
  /* un seul quiz, avec un choix de thème */
  const quizTheme = (key, on) => { const w = el('div', 'edit'), L = C.FAMILIES.find((f) => f.key === 'quiz').v.filter((x) => C.QUIZ.includes(x[0])), n = el('select'); L.forEach(([v, l]) => { const o = el('option', null, l); o.value = v; n.appendChild(o); }); n.value = key; n.onchange = () => on(n.value); w.append(field('Thème du quiz', n)); return w; };
  /* moins de 18 ans : autorisés ou interdits, et ce qu'ils font pendant ce temps (même bloc partout) */
  const has18 = (def) => !!def && (def.cfgf || []).some((f) => f.k === 'adult');
  function box18(def, cfg) {
    const mf = def.cfgf.find((f) => f.k === 'mineurs'), w = el('div', 'ed18'), draw = () => {
      w.textContent = ''; const t = el('div', 'ed18t'); t.append(el('b', null, 'Moins de 18 ans')); if (cfg.adult) t.append(el('span', 'a18', '18+')); const g = el('div', 'ed18b');
      [['Autorisés', false], ['Interdits', true]].forEach(([l, v]) => { const b = btn(l, () => { cfg.adult = v; draw(); }, !!cfg.adult === v ? 'sm' : 'ghost sm'); b.setAttribute('aria-pressed', String(!!cfg.adult === v)); g.append(b); }); w.append(t, g);
      if (cfg.adult) w.append(fieldNode(mf, cfg, draw, true), el('span', 'small', 'Ils voient quand même l\'écran de la salle.'));
    }; draw(); return w;
  }
  const btn18 = (it) => { const no = !!(it.cfg && it.cfg.adult), b = btn(no ? '18+' : '-18 ans', () => age18(it.id), no ? 'sm b18' : 'ghost sm'); b.title = 'Moins de 18 ans : ' + (no ? 'interdits' : 'autorisés'); b.setAttribute('aria-label', b.title); return b; };
  async function age18(id) {
    if (window._H.ME.role !== 'host') return A.toast('Seul l\'animateur peut modifier le programme'); const p = await freshProg(), it = p.find((x) => x.id === id); if (!it) return; const def = (it.kind === 'anim' ? C.ANIMS : C.GAMES).find((x) => x.key === it.key); if (!has18(def)) return; const cfg = Object.assign({}, it.cfg);
    modal(it.title || def.name, (bx, close) => { bx.append(box18(def, cfg), row(btn('Enregistrer', async () => { const q = await freshProg(), x = q.find((y) => y.id === id); if (x) { x.cfg = Object.assign({}, x.cfg, { adult: !!cfg.adult, mineurs: cfg.mineurs || 'duels' }); await saveProg(); } close(); window._H.paint(true); A.toast(cfg.adult ? 'Interdit aux moins de 18 ans' : 'Ouvert à tous les âges'); }, 'ok'), btn('Annuler', close, 'ghost'))); });
  }
  /* quick : jeu libre, pas encore au programme. Mêmes réglages, puis « Lancer maintenant » ou « Ajouter au programme » ; ✕ garde le brouillon */
  function itemEditor(it, save, quick) {
    const def = defOf(it); if (!def) return; const schema = C.SCHEMAS[def.schema] || [];
    const before = JSON.stringify(it); let saved = false, addQ = null, zeroQ = null;
    const M = modal(((it.cfg && it.cfg.emoji) || def.emoji) + ' ' + def.name, (box0, close) => {
      const box = el('div', 'edmain'), bar = el('div', 'edbar'), wrap = el('div', 'edwrap'); let redrawAll = null;
      { const cur = () => (it.cfg && it.cfg.emoji) || def.emoji;
        const ti = Object.assign(input('t' + it.id, '', { v: it.title }), { oninput() { it.title = this.value; } }); ti.style.cssText = 'flex:1;font-size:1.15em;font-weight:700'; ti.placeholder = 'Nom affiché dans le programme';
        const em = Object.assign(input('em' + it.id, '', { v: (it.cfg && it.cfg.emoji) || '' }), { oninput() { it.cfg = it.cfg || {}; if (this.value.trim()) it.cfg.emoji = this.value.trim().slice(0, 8); else delete it.cfg.emoji; eb.textContent = cur(); } }); em.placeholder = def.emoji + ' (par défaut)'; em.style.maxWidth = '100%';
        const pk = el('div', 'card'); pk.style.display = 'none';
        const top = ['🔮', '🎤', '💬', '🎯', '🎁', '📖', '💡', '🎉', '❓', '🌟', '🧠', '🎬', '🏆', '🍹', '❤️', '😂', '🔥', '👀', '✨', '🎲', '🧙', '🕵️', '📸', '🎭'], cats = [{ id: 'top', name: '⭐ Favoris', e: top }].concat(C.EMOJI_CATS.map((c) => ({ id: c.id, name: c.name, e: c.list || c.e || c.emojis || [] }))), grid = el('div', 'btnrow'), tb = el('div', 'btnrow');
        const pick = (e) => { em.value = e; em.oninput(); }, showCat = (c) => { grid.textContent = ''; grid.style.cssText = 'max-height:11em;overflow:auto'; c.e.forEach((e) => grid.appendChild(btn(e, () => pick(e), 'ghost sm'))); }; cats.forEach((c) => tb.appendChild(btn(c.name, () => showCat(c), 'ghost sm'))); showCat(cats[0]);
        pk.append(el('div', 'small muted', 'Choisis un emoji ci-dessous ou tape le tien :'), em, tb, grid);
        const eb = btn(cur(), () => { pk.style.display = pk.style.display === 'none' ? '' : 'none'; }, 'ghost'); eb.title = 'Changer l\'emoji'; eb.style.cssText = 'font-size:1.8em;padding:.1em .45em;line-height:1.2';
        const hd = el('div', 'row'); hd.style.cssText = 'display:flex;gap:.5em;align-items:center;margin-bottom:.4em'; hd.append(eb, ti); hd.className = 'edhd'; hd.style.cssText = ''; box0.classList.add('edbox'); box0.firstChild.insertBefore(hd, box0.firstChild.lastChild); box.append(pk); }
      const PQ = el('div', 'edp'), PB = el('div', 'edp'), PS = el('div', 'edp'), tabs = el('div', 'edtabs'); tabs.setAttribute('role', 'tablist'); let TAB = ''; const TB = {};
      const show = (k) => { TAB = k; [['q', PQ], ['b', PB], ['s', PS]].forEach(([x, p]) => { p.hidden = x !== k; if (TB[x]) { TB[x].classList.toggle('on', x === k); TB[x].setAttribute('aria-selected', String(x === k)); } }); box.scrollTop = 0; if (k === 'b' && !PB.firstChild) PB.append(bankPanel(it, def, () => { if (redrawAll) redrawAll(); }, () => sumUp())); };
      const addTab = (k, l) => { const b = el('button', 'edt', l); b.type = 'button'; b.setAttribute('role', 'tab'); b.onclick = () => show(k); TB[k] = b; tabs.append(b); };
      const sumB = el('div', 'edsum'), sumUp = () => { const on = it.rounds.filter((x) => !x.off).length, dr = ((it.cfg || {}).draw || []).reduce((a, x) => a + (x.n > 0 ? x.n : 0), 0), nb = Math.round(+((it.cfg || {}).nbRounds) || 0); if (TB.q) TB.q.textContent = (innerWidth > 700 ? 'Questions du jeu (' : 'Questions (') + it.rounds.length + ')'; if (TB.b) TB.b.textContent = 'Ma banque' + (dr ? ' (' + dr + (innerWidth > 700 ? ' à tirer' : '') + ')' : '');
        sumB.textContent = ''; sumB.append(el('b', null, (on + dr) + ' prête' + (on + dr > 1 ? 's' : '')), document.createTextNode(' : ' + on + ' cochée' + (on > 1 ? 's' : '') + (dr ? ' + ' + dr + ' tirée' + (dr > 1 ? 's' : '') + ' de ta banque' : '') + (nb > 1 ? ' · ' + nb + ' manches jouées' + (on + dr && nb > on + dr ? ' (certaines reviendront)' : '') : '') + (!(on + dr) ? '. Le jeu prendra ses exemples.' : ''))); };
      if (schema.length) { addTab('q', 'Questions du jeu'); if (def.schema !== 'none' && def.schema !== 'audio') addTab('b', 'Ma banque'); }
      if (it.kind === 'game' && window.MUSPC && MUSPC.music(it.key)) { const w = el('div', 'edit myq'); w.append(el('b', null, 'Mes musiques'), el('div', 'small', 'Prends les morceaux dans un dossier de ton PC : le titre et l\'artiste sont remplis tout seuls.'), row(btn('Choisir dans un dossier', () => MUSPC.pickTracks(it.key, (rs) => { it.rounds = rs; it.cfg = it.cfg || {}; it.cfg.src = 'pc'; delete it.cfg.nbRounds; close(); if (!quick && window._H.saveProg) saveProg(); itemEditor(it, save, quick); A.toast(rs.length + ' morceaux prêts'); })))); PQ.appendChild(w); }
      if (def.how || def.desc) { const ib = el('details', 'card'); ib.style.cssText = 'margin:.4em 0 .8em;border-left:4px solid #22c55e'; ib.append(el('summary', null, 'ℹ️ Comment ça marche ?'), el('div', 'small', def.how || def.desc)); PS.appendChild(ib); }
      if (it.kind === 'game' && C.QUIZ.includes(it.key)) PQ.appendChild(quizTheme(it.key, (k) => {
        const nd = C.GAMES.find((x) => x.key === k), same = (r) => JSON.stringify((r || []).map((x) => x.q)); const own = it.rounds.length && same(it.rounds) !== same(def.sample);
        if (own && !confirm('Garder les questions déjà présentes ? (Annuler = les remplacer par celles du thème « ' + nd.name + ' »)')) it.rounds = JSON.parse(JSON.stringify(nd.sample || [])); else if (!own) it.rounds = JSON.parse(JSON.stringify(nd.sample || []));
        if (!it.title || it.title === def.name) it.title = nd.name; it.key = k; delete D['t' + it.id]; close(); itemEditor(it, save, quick);
      }));
      const OLDSEL = /^(fTheme|fSource|fLevel|nTotal|pctEasy|pctMid|pctHard|nEasy|nMid|nHard)$/, usedSel = schema.length && ['fTheme', 'fSource', 'fLevel', 'nTotal', 'nEasy', 'nMid', 'nHard'].some((k) => it.cfg && it.cfg[k] && it.cfg[k] !== '0'); /* choix par thème / niveau / nombre : ils se font maintenant dans l'onglet des questions ; on ne les montre ici que s'ils ont déjà été réglés */
      const cf = (def.cfgf || []).filter((f) => f.k !== 'adult' && f.k !== 'mineurs' && !(schema.length && !usedSel && OLDSEL.test(f.k))); /* réglés dans la colonne d'actions */ if (!cf.some((f) => f.k === 'introSecs')) cf.push({ k: 'introSecs', l: '📖 Explication affichée avant le jeu (secondes) — vide = réglage général, 0 = aucune', t: 'num', ph: 'général', adv: true }); if (it.kind === 'game' && def.schema && !cf.some((f) => f.k === 'practice')) cf.push({ k: 'practice', l: '🧪 Manches d\'exemple qui ne comptent pas (0 à 3) — vide = réglage général', t: 'num', ph: 'général', adv: true });
      if (it.kind === 'game' && def.schema && !cf.some((f) => f.k === 'pause')) cf.push({ k: 'pause', l: 'Pause entre deux manches en soirée automatique (secondes)', t: 'num', d: 6, adv: !!def.guest }); if (cf.length) { const c = el('div', 'edset'), body = el('div', 'setg'); c.append(body); const LBL = { nbRounds: ['Combien de manches ?', def.schema === 'none' || !schema.length ? '1 = une seule partie.' : '0 ou 1 = réglage normal du jeu.'], times: ['Temps par manche (secondes)', 'Exemple : 30. Ou un temps par manche : 60, 45, 30. Vide = temps habituel.'] }, FIRST = ['nbRounds', 'manches', 'rounds', 'time', 'times'], FORCE_ADV = ['fTheme', 'fSource', 'pause', 'introSecs', 'practice', 'ptsEasy', 'ptsMid', 'ptsHard', 'nTotal', 'pctEasy', 'pctMid', 'pctHard', 'nEasy', 'nMid', 'nHard', 'order', 'series', 'breakSecs', 'timeForce'];
        cf.forEach((f) => { const l = LBL[f.k]; if (l && !f._o) { f._o = 1; f.l = l[0]; f.help = f.help || l[1]; } });
        const hasT = cf.some((f) => f.k === 'times'), tf = cf.find((f) => f.k === 'times'); if (hasT && cf.some((f) => f.k === 'time') && tf) tf.ph = 'actuel : ' + ((it.cfg && it.cfg.time) || (def.cfg && def.cfg.time) || 'selon le jeu') + ' s';
        const ord0 = hasT ? cf.filter((f) => f.k !== 'time') : cf, ord = def.guest ? cf : ord0.filter((f) => FIRST.includes(f.k)).sort((a, b) => FIRST.indexOf(a.k) - FIRST.indexOf(b.k)).concat(ord0.filter((f) => !FIRST.includes(f.k)));
        const draw = () => { body.textContent = ''; let adv = null, nAdv = 0; ord.forEach((f) => { if (f.when && !f.when(it.cfg)) return; if (f.adv || (!def.guest && FORCE_ADV.includes(f.k))) nAdv++; }); ord.forEach((f) => { if (f.when && !f.when(it.cfg)) return; const nd = fieldNode(f, it.cfg, draw, true); nd.classList.add('fl-' + f.t); if (f.adv || (!def.guest && FORCE_ADV.includes(f.k))) { if (!adv) { adv = el('details'); adv.style.marginTop = '.8em'; adv.appendChild(el('summary', null, '⚙️ Plus d\'options (' + nAdv + ')')); body.appendChild(adv); } adv.appendChild(nd); } else body.appendChild(nd); }); if (adv) { adv.className = 'setadv'; const ig = el('div', 'setg'); Array.from(adv.children).slice(1).forEach((x) => ig.append(x)); adv.append(ig); body.appendChild(adv); } sumUp(); }; draw(); body.addEventListener('input', () => sumUp()); PS.appendChild(c); }
      if (schema.length) {
        const rw = el('div', 'qp'), OPEN = new Set(it.rounds.length <= 3 ? it.rounds.map((_, i) => i) : []), F = { g: null, l: null }; let FLT = '', PG = 60; const gOf = (r) => r.grp || r.theme || '(Mes questions)', vis = (r) => (F.g == null || gOf(r) === F.g) && (F.l == null || (r.level || '') === F.l) && (!FLT || JSON.stringify(r).toLowerCase().indexOf(FLT) >= 0);
        const pv = (r) => { const v = r.a && r.b ? r.a + ' / ' + r.b : r.q || r.word || Object.entries(r || {}).filter(([k]) => !['grp', 'theme', 'level'].includes(k)).map((x) => x[1]).find((x) => typeof x === 'string' && x.trim()); return v ? String(v).trim().replace(/\s+/g, ' ').slice(0, 120) : '(vide : clique pour remplir)'; };
        const same = () => (def.sample || []).length && it.rounds.length === def.sample.length && it.rounds.every((r, i) => pv(r) === pv(def.sample[i]));
        const draw = () => keepScroll(rw, () => {
          if (it.key === 'actionverite') it.rounds = it.rounds.map((r) => (r && (r.a || r.v)) || !r || !r.q ? r : (+r.type === 1 ? { v: r.q, grp: r.grp, off: r.off } : { a: r.q, grp: r.grp, off: r.off }));
          rw.textContent = ''; const D0 = {}; it.rounds.forEach((r) => { const g = gOf(r), l = LVF.some((x) => x[0] === r.level) ? r.level : ''; D0[g] = D0[g] || {}; const c = D0[g][l] = D0[g][l] || { n: 0, on: 0 }; c.n++; if (!r.off) c.on++; });
          if (F.g != null && !D0[F.g]) F.g = null; if (F.l != null && !it.rounds.some((r) => (r.level || '') === F.l)) F.l = null;
          const side = it.rounds.length > 1 ? facets(D0, F, () => { PG = 60; draw(); const l = rw.querySelector('.qpl'); if (l) l.scrollTop = 0; }, true) : null, main = el('div', 'qpm'), idx = it.rounds.map((r, i) => i).filter((i) => vis(it.rounds[i])), filt = F.g != null || F.l != null || !!FLT;
          rw.classList.toggle('noside', !side); if (side) rw.append(side); sumUp();
          if (!it.rounds.length) { main.append(el('p', null, 'Aucune question pour l\'instant. Clique sur « Ajouter une question » pour écrire la première, ou prends-en dans ta banque.')); rw.append(main); return; }
          const cnt = el('span'), upd = () => { const n = idx.filter((i) => !it.rounds[i].off).length; cnt.textContent = idx.length + ' question' + (idx.length > 1 ? 's' : '') + ', ' + n + ' cochée' + (n > 1 ? 's' : ''); sumUp(); }; upd();
          const hd = el('div', 'qph'); hd.append(el('b', null, facName(F, 'Toutes les questions')), cnt); main.append(hd);
          if (same()) { const w = el('div', 'myq'); w.append(el('span', null, 'Ce sont les exemples fournis.'), btn('Tout remplacer par les miens', () => zeroQ(), 'ghost sm')); main.append(w); }
          if (it.rounds.length > 1) {
            const act = el('div', 'qpa'), nr = el('input'); nr.type = 'number'; nr.min = 1; nr.max = Math.max(1, idx.length); nr.value = Math.min(10, idx.length) || 1; nr.setAttribute('aria-label', 'Combien en cocher au hasard');
            const setA = (v) => { idx.forEach((i) => { if (v) delete it.rounds[i].off; else it.rounds[i].off = true; }); draw(); };
            act.append(btn('Cocher tout', () => setA(true), 'ghost sm'), btn('Décocher tout', () => setA(false), 'ghost sm'), el('span', 'qpx')); const rnd = el('span', 'qpn'); act.append(rnd); rnd.append(el('span', null, 'En jouer'), nr, btn('au hasard', () => {
              const n = Math.max(1, Math.min(idx.length, Math.round(+nr.value) || 1)), fresh = filt && it.rounds.length > idx.length && it.rounds.every((r) => !r.off); /* première sélection : on part de zéro, sinon les autres séries resteraient toutes cochées */
              (fresh ? it.rounds : idx.map((i) => it.rounds[i])).forEach((r) => { r.off = true; }); idx.slice().sort(() => Math.random() - 0.5).slice(0, n).forEach((i) => { delete it.rounds[i].off; }); draw(); A.toast(n + ' au hasard' + (filt ? ' dans « ' + facName(F, 'ta recherche') + ' »' : '') + (fresh ? '. Le reste est décoché, choisis-en ailleurs si tu veux.' : '')); }, 'sm')); main.append(act);
            const s = el('input'); s.placeholder = 'Chercher une question…'; s.value = FLT; s.className = 'qpq'; s.oninput = () => { FLT = s.value.toLowerCase(); PG = 60; draw(); const nq = rw.querySelector('.qpq'); if (nq) { nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); } }; main.append(s); }
          const list = el('div', 'qpl'); idx.slice(0, PG).forEach((i, k) => { const r = it.rounds[i], c = el('div', 'rcard' + (r.off ? ' off' : '')), isOpen = OPEN.has(i), h = el('div', 'rh');
            const ttl = el('button', 'qpt'); ttl.type = 'button'; ttl.setAttribute('aria-expanded', String(isOpen)); ttl.append(dot(r.level), el('span', null, (def.schema === 'steps' ? 'Étape ' : '') + (i + 1) + '. ' + pv(r))); if (F.g == null && Object.keys(D0).length > 1) ttl.append(el('small', null, TYPO(gOf(r)))); ttl.title = 'Clique pour modifier'; ttl.onclick = () => { if (isOpen) OPEN.delete(i); else OPEN.add(i); draw(); };
            const cbx = el('input'); cbx.type = 'checkbox'; cbx.checked = !r.off; cbx.title = 'Cochée = jouée'; cbx.setAttribute('aria-label', 'Jouer cette question'); cbx.onchange = () => { if (cbx.checked) delete r.off; else r.off = true; draw(); };
            const up = btn('↑', () => { const j = idx[k - 1], a = it.rounds.splice(i, 1)[0]; it.rounds.splice(j, 0, a); OPEN.clear(); draw(); }, 'ghost sm'), cp = btn('⎘', () => { it.rounds.splice(i + 1, 0, JSON.parse(JSON.stringify(r))); OPEN.clear(); draw(); }, 'ghost sm'), rm = btn('🗑', () => { it.rounds.splice(i, 1); OPEN.clear(); draw(); }, 'danger sm'); up.disabled = !k; up.title = 'Monter'; cp.title = 'Dupliquer'; rm.title = 'Supprimer'; const bs = el('div', 'qpz'); bs.append(up, cp, rm); h.append(cbx, ttl, bs); c.append(h);
            if (isOpen) { const sb = el('div'), redraw = () => { sb.textContent = ''; schema.forEach((f) => sb.appendChild(fieldNode(f, r, redraw))); }; redraw(); c.appendChild(sb); } list.append(c); });
          if (idx.length > PG) list.append(btn('Afficher plus (' + (idx.length - PG) + ' restantes)', () => { PG += 60; draw(); }, 'ghost sm')); if (!idx.length) list.append(el('div', 'small', 'Aucune question ne correspond.')); if (it.rounds.some((r) => r.off)) list.append(btn('Supprimer les ' + it.rounds.filter((r) => r.off).length + ' décochées', () => { if (!confirm('Supprimer définitivement les ' + it.rounds.filter((r) => r.off).length + ' questions décochées ?')) return; it.rounds = it.rounds.filter((r) => !r.off); OPEN.clear(); draw(); }, 'ghost sm')); main.append(list); rw.append(main);
        }); draw(); redrawAll = draw; PQ.appendChild(rw);
        addQ = () => { it.rounds.push({}); OPEN.add(it.rounds.length - 1); FLT = ''; F.g = F.l = null; PG = Math.max(PG, it.rounds.length); show('q'); draw(); const cs = rw.querySelectorAll('.rcard'), c = cs[cs.length - 1]; if (c) { c.scrollIntoView({ block: 'center' }); const f = c.querySelector('input:not([type=checkbox]),textarea'); if (f) f.focus(); } };
        zeroQ = () => { if (it.rounds.length && !confirm('Effacer les ' + it.rounds.length + ' questions prévues et écrire les tiennes ?')) return; it.rounds = []; OPEN.clear(); addQ(); };
        bar.append(btn('➕ Ajouter une question', () => addQ()), ...(['quiz', 'vraifaux', 'avantapres', 'leplusproche', 'ordre', 'quitteoudouble', 'quidenous', 'tupreferes', 'actionverite', 'dessine', 'quiadit'].includes(it.key) ? [btn('📚 Ajouter depuis la bibliothèque', () => libPick(it.key, (r, x) => { it.rounds.push(...tagG(r.rounds, x && x.name)); FLT = ''; draw(); A.toast(r.rounds.length + ' questions ajoutées (pense à Enregistrer)'); })), btn('✨ Générer avec l\'IA', () => aiPick(it.key, (r) => { it.rounds.push(...tagG(r.rounds, '✨ IA')); FLT = ''; draw(); A.toast(r.rounds.length + ' questions ajoutées (pense à Enregistrer)'); })), btn('🌍 Quiz des autres animateurs', () => commPick(it.key, (r, x) => { it.rounds.push(...tagG(r.rounds, (x && (x.title || x.name)) || '🌍 Communauté')); FLT = ''; draw(); A.toast(r.rounds.length + ' questions ajoutées (pense à Enregistrer)'); })), ...(it.rounds.length >= 3 ? [btn('🌍 Partager ce quiz', () => sharePublish(it), 'ghost sm')] : [])] : []), btn('📥 Importer Excel / CSV', () => csvImport(schema, it, draw), 'ghost sm'), btn('⬇ Modèle CSV', () => csvModel(schema, def), 'ghost sm'), btn('🗑 Supprimer toutes les questions', () => { if (it.rounds.length && confirm('Supprimer les ' + it.rounds.length + ' question(s) de « ' + (it.title || def.name) + ' » ? (Tu pourras ensuite en ajouter ou importer de nouvelles. Rien n\'est définitif tant que tu n\'as pas cliqué sur Enregistrer.)')) { it.rounds.length = 0; draw(); A.toast('Questions supprimées (pense à Enregistrer)'); } }, 'danger sm'));
      }
      if (has18(def)) { it.cfg = it.cfg || {}; if (innerWidth > 700) bar.append(box18(def, it.cfg)); else { const l18 = () => 'Moins de 18 ans : ' + (it.cfg.adult ? 'interdits' : 'autorisés'), b18 = btn(l18(), () => modal('Moins de 18 ans', (bx, cl) => { bx.append(box18(def, it.cfg), row(btn('OK', () => { cl(); b18.textContent = l18(); }))); }), 'ghost'); bar.append(b18); } }
      if ((EVD().program || []).some((x) => x.id === it.id)) bar.append(btn('Remplacer par un autre jeu', () => { if (window._H.replaceItem(it.id, it.title)) { saved = true; close(); } }, 'ghost'), btn('Supprimer du programme', async () => { if (await window._H.removeItem(it.id, it.title)) { saved = true; close(); } }, 'ghost'));
      if (quick) {
        const go = btn('Lancer maintenant', async () => { const c = SNAP().curInfo; if ((it.cfg || {}).src === 'pc' && !it.rounds.some((x) => x.file)) return A.toast('Choisis d\'abord tes musiques dans un dossier'); if (c && !confirm('Arrêter « ' + c.title + ' » et lancer « ' + it.title + ' » maintenant ?')) return; go.disabled = true; const x = await H('launchAdhoc', { kind: it.kind, key: it.key, item: { title: it.title, cfg: it.cfg, rounds: it.rounds } }).catch(() => null); go.disabled = false; if (!x || x.err) return; saved = true; quick.done(it); close(); if (it.kind === 'game' && it.key === 'actionverite') await H('g', { a: 'start' }); }, 'ok');
        const pg = btn('Ajouter au programme', () => placeIn(it, () => { saved = true; quick.done(it); close(); })); pg.classList.add('edprog'); bar.append(go, pg); if (quick.extra) bar.append(quick.extra(close)); bar.append(el('span', 'muted small', 'Lancer : tout de suite. Programme : tu choisis quand.')); box0.classList.add('edquick'); if (!schema.length) box0.classList.add('edshort');
      } else bar.append(btn('✔ Enregistrer', async () => { await save(); saved = true; close(); A.toast('Enregistré dans le programme'); }, 'ok'), el('span', 'muted small', 'Sauvegarde dans le programme de la soirée.'));
      if (PS.children.length) addTab('s', 'Réglages'); if (schema.length) tabs.append(sumB); if (schema.length) box.append(PQ, PB); box.append(PS); box0.append(tabs); show(TB.q ? 'q' : 's'); if (Object.keys(TB).length < 2) tabs.hidden = true; sumUp();
      { const mo = btn('Toutes les actions', () => { const o = bar.classList.toggle('open'); mo.textContent = o ? 'Réduire' : 'Toutes les actions'; mo.setAttribute('aria-expanded', String(o)); }, 'ghost'); mo.classList.add('edmore'); mo.setAttribute('aria-expanded', 'false'); bar.append(mo); if (addQ) bar.firstChild.classList.add('edadd'); }
      wrap.append(box, bar); box0.appendChild(wrap);
    });
    /* fermer avec ✕ ou à côté enregistre aussi : on ne perd jamais ce qui a été écrit */
    const rm = M.remove.bind(M); M.remove = () => { rm(); if (quick) { if (!saved && JSON.stringify(it) !== before) { quick.keep(it); A.toast('Tes réglages sont gardés : rouvre ce jeu pour continuer'); } return; } if (!saved && JSON.stringify(it) !== before) { saved = true; save(); A.toast('Modifications enregistrées'); } };
  }

  /* ---------- Programme ---------- */
  const mkProg = (kind, key) => { const mk = (kind === 'anim' ? C.ANIMS : C.GAMES).find((x) => x.key === key); return { id: Math.random().toString(36).slice(2, 6), kind, key, title: mk.name, cfg: JSON.parse(JSON.stringify(mk.cfg || {})), rounds: JSON.parse(JSON.stringify(mk.sample || [])), on: true, auto: true, done: false }; };
  /* recharge le programme du serveur (jeux déjà faits compris) avant de le modifier */
  const freshProg = async () => { try { const e = await A.api('/api/event?e=' + CODE()); if (e && e.program) EVD().program = e.program; } catch (e) { /* on garde la copie locale */ } return EVD().program; };
  /* programmer un jeu réglé : juste après, à la fin ou à la place de son choix */
  async function placeIn(it, done) {
    if (notHost()) return; const p = await freshProg(), ci = p.findIndex((x) => isCur(x.id)), fu = p.findIndex((x) => x.on !== false && !x.done), nx = ci >= 0 ? ci + 1 : fu < 0 ? p.length : fu, cur = SNAP().curInfo;
    const put = async (pos, msg) => { const q = await freshProg(), n = Object.assign(JSON.parse(JSON.stringify(it)), { id: Math.random().toString(36).slice(2, 6), done: false }); q.splice(typeof pos === 'function' ? pos(q) : pos, 0, n); await saveProg(); done(); window._H.paint(true); A.toast('« ' + n.title + ' » ' + msg); };
    if (!p.slice(nx).some((x) => !x.done)) return put((q) => q.length, 'ajouté au programme');
    modal('Quand le jouer ?', (box, close) => {
      const g = el('div', 'gmenu'); g.append(btn(cur ? 'Juste après « ' + cur.title + ' »' : 'En premier', () => { close(); put(nx, 'est le prochain jeu'); }), btn('À la fin du programme', () => { close(); put((q) => q.length, 'ajouté à la fin du programme'); }));
      const s = el('select'); s.append(Object.assign(el('option', null, 'Après un autre jeu…'), { value: '' })); p.forEach((x, i) => { if (!x.done && i >= nx) s.append(Object.assign(el('option', null, 'Après ' + (i + 1) + '. ' + x.title), { value: x.id })); }); s.setAttribute('aria-label', 'Après un autre jeu'); s.onchange = () => { const id = s.value; if (!id) return; const t = p.find((x) => x.id === id).title; close(); put((q) => { const k = q.findIndex((x) => x.id === id); return k < 0 ? q.length : k + 1; }, 'ajouté après « ' + t + ' »'); };
      g.append(s, btn('Annuler', close, 'ghost')); box.append(g);
    });
  }
  /* ajoute un jeu au programme puis ouvre tout de suite son éditeur */
  const addGame = () => { if (window._H.ME.role !== 'host') return A.toast('Seul l\'animateur peut modifier le programme'); pickGame(async (kind, key) => { const p = await freshProg(), it = mkProg(kind, key); p.push(it); await saveProg(); A.toast('« ' + it.title + ' » ajouté à la fin du programme'); itemEditor(it, saveProg); }); };
  const editItem = async (id) => { if (window._H.ME.role !== 'host') return A.toast('Seul l\'animateur peut modifier le programme'); const it = (await freshProg()).find((x) => x.id === id); if (it) itemEditor(it, saveProg); };
  const isCur = (id) => { const c = (window._H.SNAP || {}).curInfo; return !!(c && c.itemId === id); }, notHost = () => window._H.ME.role !== 'host' && (A.toast('Seul l\'animateur peut modifier le programme'), true);
  const removeItem = async (id, title) => { if (notHost()) return; if (isCur(id)) return A.toast('Ce jeu est en cours : arrête-le d\'abord'); if (!confirm('Supprimer « ' + title + ' » du programme ?')) return; const p = await freshProg(), i = p.findIndex((x) => x.id === id); if (i < 0) return; p.splice(i, 1); await saveProg(); A.toast('Jeu supprimé'); return true; };
  /* remplacer : le nouveau jeu prend la place de l'ancien, puis son éditeur s'ouvre */
  const replaceItem = (id, title) => { if (notHost()) return; if (isCur(id)) return A.toast('Ce jeu est en cours : arrête-le d\'abord'); pickGame(async (kind, key) => { const p = await freshProg(), i = p.findIndex((x) => x.id === id); if (i < 0) return; const it = mkProg(kind, key); p[i] = it; await saveProg(); A.toast('« ' + title + ' » remplacé par « ' + it.title + ' »'); itemEditor(it, saveProg); }); return true; };
  const moveItem = async (id, d) => { if (notHost()) return; const p = await freshProg(), i = p.findIndex((x) => x.id === id), j = i + d; if (i < 0 || j < 0 || j >= p.length) return; [p[i], p[j]] = [p[j], p[i]]; await saveProg(); };
  /* le crayon : tout ce qu'on peut faire d'un jeu du programme */
  const skipItem = async (id, title) => { const r = await window._H.H('skip', { id }); if (r && r.err) return; await freshProg(); window._H.paint(true); A.toast(title + ' passé, sans le jouer'); };
  /* recommencer la soirée depuis le début */
  const restart = () => {
    if (notHost()) return; const n = (SNAP().host.players || []).length, cur = SNAP().curInfo, jt = (SNAP().host.players || []).some((p) => p.jt > 0);
    modal('Recommencer la soirée', (box, close) => {
      box.append(el('p', null, 'Tous les jeux du programme redeviennent à faire, et les scores et le classement repartent à zéro.' + (cur ? ' Le jeu en cours s\'arrête.' : '')), el('p', 'small', 'Tes jeux, tes questions, tes lots, tes équipes et tes réglages restent. La buvette, les jetons et la cagnotte ne changent pas.'));
      const lb = el('label', 'check'), md = el('input'); md.type = 'checkbox'; md.id = 'rs_md'; lb.style.cssText = 'display:flex;gap:.6em;align-items:center;margin:.6em 0 .9em'; md.style.flex = 'none'; lb.append(md, document.createTextNode(' Effacer aussi les photos et les messages des invités'));
      const go = async (players) => { const r = await window._H.H('restart', { players, media: md.checked }); if (!r || r.err) return; close(); await freshProg(); window._H.paint(true); A.toast('La soirée recommence. « Annuler » revient en arrière.'); };
      const g = el('div', 'gmenu'); g.append(btn(n ? 'Recommencer avec les mêmes joueurs (' + n + ')' : 'Recommencer', () => go(false)));
      if (n) g.append(btn('Recommencer sans joueurs : ils se réinscrivent', () => { if (!jt || confirm('Des joueurs ont encore des jetons de buvette : ils les perdront.\n\nContinuer ?')) go(true); }, 'ghost'));
      box.append(lb, g);
    });
  };
  const can18 = (id) => ((SNAP().host || {}).program || []).some((x) => x.id === id && !['break', 'slot'].includes(x.key));
  const itemMenu = (id, title) => { if (notHost()) return; modal(title, (box, close) => { const g = el('div', 'gmenu'); g.append(btn('Modifier le jeu et ses questions', () => { close(); editItem(id); }), btn('Remplacer par un autre jeu', () => { close(); replaceItem(id, title); }, 'ghost'), btn('Que mettre après ?', () => { close(); afterBox({ id }); }, 'ghost'), can18(id) ? btn('Moins de 18 ans', () => { close(); age18(id); }, 'ghost') : '', (SNAP().host || {}).status === 'live' ? btn('Passer ce jeu sans le jouer', () => { close(); skipItem(id, title); }, 'ghost') : '', btn('Monter dans la liste', () => moveItem(id, -1), 'ghost'), btn('Descendre dans la liste', () => moveItem(id, 1), 'ghost'), btn('Supprimer du programme', async () => { if (await removeItem(id, title)) close(); }, 'danger')); box.appendChild(g); }); };
  /* choisir un invité : en ligne d'abord, recherche, et une personne sans téléphone si besoin */
  const pickPlayer = (title, o, cb) => modal(title, (box, close) => {
    const h = (window._H.SNAP || {}).host || {}, all = (h.players || []).filter((p) => p.id !== o.not).sort((a, b) => (b.on ? 1 : 0) - (a.on ? 1 : 0) || a.name.localeCompare(b.name, 'fr')), q = el('input'), g = el('div', 'plgrid'), nT = +((h.settings || {}).teams) || 0;
    if (o.top) box.appendChild(o.top); if (o.help) box.appendChild(el('p', 'small', o.help)); q.placeholder = 'Chercher un prénom'; if (all.length > 8) box.appendChild(q);
    const draw = () => { const s = q.value.trim().toLowerCase(), L = all.filter((p) => p.name.toLowerCase().includes(s)); g.textContent = ''; L.slice(0, 60).forEach((p) => { const t = nT && p.team != null && C.TEAMS[p.team] ? C.TEAMS[p.team].n : '', b = el('button', 'plb' + (p.on ? '' : ' off')); b.type = 'button'; b.append(el('span', null, p.av || ''), el('b', null, p.name), el('small', null, [t, p.on ? '' : 'hors ligne'].filter(Boolean).join(' · '))); b.onclick = () => { if (!o.keep) close(); cb({ pid: p.id, name: p.name }); }; g.appendChild(b); }); if (!L.length) g.appendChild(el('div', 'muted', all.length ? 'Aucun invité à ce nom.' : 'Aucun autre invité inscrit pour le moment.')); };
    q.oninput = draw; draw(); box.appendChild(g);
    if (o.free) { const f = el('input'); f.placeholder = 'Ou une personne sans téléphone : son prénom'; f.maxLength = 30; const ok = () => { if (!f.value.trim()) return f.focus(); close(); cb({ name: f.value.trim() }); }; f.onkeydown = (e) => { if (e.key === 'Enter') ok(); }; const w = el('div', 'plfree'); w.append(f, btn('Valider', ok)); box.appendChild(w); }
  });
  /* toutes les commandes de jeu passent ici : celles qui visent quelqu'un ouvrent la liste */
  const ctl = (x) => { if (!x) return; if (x.a === 'song' && window.MUSPC) return MUSPC.editSong(x); if (!x.players) return H('g', { a: x.a, d: x.d }); if (document.querySelector('.plgrid')) return; const t = String(x.l).replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').trim(); pickPlayer(t, { not: x.not, help: x.help, free: true }, (r) => H('g', { a: x.a, d: r })); };
  /* donner des points à la main, dans n'importe quel jeu */
  const givePts = () => { const n = el('input'), top = el('div', 'plpts'); n.type = 'number'; n.value = 10; n.min = -1000; n.max = 1000; const chips = [5, 10, 20, 50].map((v) => btn('+' + v, () => { n.value = v; sel(); }, 'ghost sm')), sel = () => chips.forEach((c, i) => c.classList.toggle('sel', [5, 10, 20, 50][i] === +n.value)); n.oninput = sel; sel(); top.append(el('span', null, 'Points :'), ...chips, n); pickPlayer('Donner des points à', { top, keep: true, help: 'Clique sur chaque gagnant. « Annuler » en haut de la régie corrige une erreur.' }, async (r) => { const v = Math.round(+n.value); if (!v) return A.toast('Indique le nombre de points'); const x = await H('score', { pid: r.pid, delta: v }); if (!x || !x.err) A.toast((v > 0 ? '+' : '') + v + ' pour ' + r.name); }); };
  Object.assign(window._H, { pickPlayer, ctl, givePts, removeItem, replaceItem, moveItem, itemMenu, restart, age18, btn18, can18 }); Object.assign(window._H, { afterBox, ambTxt, ambOf, skipItem, fileRows }); window._H.freshProg = freshProg; window._H.saveProg = saveProg; window._H.addGame = addGame; window._H.editItem = editItem;
  function pauseAfter(it) {
    const old = document.getElementById('afterbox'); if (old) old.remove(); const box = el('div', 'card'); box.id = 'afterbox'; box.style.cssText = 'position:fixed;left:50%;top:12%;transform:translateX(-50%);z-index:9999;max-width:30em;width:92%;max-height:80vh;overflow:auto;box-shadow:0 10px 40px #000a';
    const tracks = (((window._H.SNAP || {}).host || {}).x || {}).tracks || [];
    const mn = input('pa_min', 'Minutes', { type: 'number', min: 1, v: 10 }), mg = check('pa_msg', '💬 Afficher un message sur les écrans', { v: true }), tx = input('pa_txt', 'Message', { v: 'Pause — on revient dans quelques minutes !' }), mu = check('pa_mus', '🎵 Jouer de la musique pendant la pause', { v: false }), ss = input('pa_ss', '🖼 Secondes par image (vide = calculé automatiquement)', { type: 'number', min: 0, max: 60 }), vs = select('pa_vs', [['', '🎧 VirtualDJ au début : ne rien faire'], ['play', '🎧 VirtualDJ au début : ▶ lancer'], ['pause', '🎧 VirtualDJ au début : ⏸ pause'], ['stop', '🎧 VirtualDJ au début : ⏹ stop']]), ve = select('pa_ve', [['', '🎧 VirtualDJ à la fin : ne rien faire'], ['play', '🎧 VirtualDJ à la fin : ▶ lancer'], ['pause', '🎧 VirtualDJ à la fin : ⏸ pause'], ['stop', '🎧 VirtualDJ à la fin : ⏹ stop']]), ms = select('pa_mus_src', tracks.length ? tracks.map((t) => [t.src, '🎵 ' + t.name]) : [['', '(aucun morceau : ajoute-en dans la bibliothèque)']]);
    const vx = (((window._H.SNAP || {}).host || {}).x || {}).vdj || {}, hw = el('details'); hw.append(el('summary', null, '🎧 VirtualDJ : comment ça marche ? ' + (vx.bridge ? '(🟢 relais connecté)' : '(🔴 relais non connecté)')), el('div', 'small', '1) Prépare tes morceaux dans VirtualDJ (playlist ou Automix).'), el('div', 'small', '2) Dans VirtualDJ 2023+ (Pro) : Config › Extensions › Effets › Autres › installe « Network Control », note son port et son mot de passe.'), el('div', 'small', '3) Sur le PC de VirtualDJ, lance : node vdj-bridge.js --url TON-SITE --event CODE --login … --code … --vdj-port 80 --vdj-pass MOTDEPASSE (voir le README).'), el('div', 'small', '4) Ici, choisis « au début : ▶ lancer » pour que la musique démarre quand la pause commence, et « à la fin : ⏸ pause » (ou ⏹ stop) pour l\'arrêter quand la pause se termine. Rien n\'est envoyé si tu laisses « ne rien faire ».'), el('div', 'small muted', 'Tu peux aussi piloter la platine à la main (▶ ⏸ ⏹ ⏭) depuis Direct › Musique en cours.'));
    const slBox = () => { const w = el('div', 'card'), info = ((((window._H.SNAP || {}).host || {}).x3 || {}).slideInfo) || { cnt: {}, seen: 0, lib: 0 }, SRC = [['wall', '📸 Photos du mur & photomaton'], ['gal', '🎨 Dessins & photos des jeux (ex. « Dessine et devine »)'], ['gb', '📖 Livre d\'or'], ['ded', '💌 Dédicaces'], ['msg', '💬 Messages'], ['lib', '📁 Images du dossier du diaporama']];
      w.append(el('b', null, '🖼 Diaporama pendant la pause'), el('div', 'small muted', 'Coche ce qui doit défiler. Rien ne passe deux fois (même d\'une pause à l\'autre) : seules les images pas encore montrées sont prises, et la durée par image est calculée d\'après la durée de la pause et le nombre d\'images. Seul ce qui est validé et « sur l\'écran » défile.'));
      SRC.forEach(([k, l]) => w.appendChild(check('pa_sl_' + k, l + ' — ' + ((info.cnt || {})[k] || 0) + ' nouvelle(s)', { v: false })));
      w.appendChild(ss);
      const up = window._H.filePick('📁 Ajouter des images au dossier du diaporama…', 'image/*', async (f) => { const r = await window._H.uploadImg(f); const id = r.id || String(r.src || '').split('/').pop(); const o = await window._H.H('env.libadd', { media: id }); A.toast(o && o.err ? o.err : 'Image ajoutée au dossier'); }, '');
      w.appendChild(btn('🗂 Choisir les dossiers de sauvegarde (photos, livre d\'or, dessins…)', () => { const go = (re) => { const x = [...document.querySelectorAll('button,a')].find((y) => re.test(y.textContent) && !y.closest('#afterbox')); if (x) x.click(); }; const bx = document.getElementById('afterbox'); if (bx) bx.remove(); go(/Avant/); setTimeout(() => { go(/Sécurité/); setTimeout(() => { const c = [...document.querySelectorAll('h3,h2')].find((y) => /Copie sur mon PC/.test(y.textContent)); if (c) c.scrollIntoView({ block: 'start' }); }, 600); }, 400); }, 'ghost sm'));
      w.append(row(up, btn('↺ Revoir aussi ce qui est déjà passé (' + (info.seen || 0) + ')', async () => { await window._H.H('env.slideReset', {}); A.toast('Compteur remis à zéro'); }, 'ghost sm')), el('div', 'small muted', 'Le dossier contient ' + (info.lib || 0) + ' image(s). Les photos, dessins et messages des invités y arrivent aussi tout seuls (et sont copiés dans le dossier de ton PC si tu l\'as choisi dans « Sauvegarde des envois »).'));
      w.appendChild(btn('📱 QR : voir le décompte de la pause sur mon téléphone', () => window._pauseQR && window._pauseQR(), 'ghost sm'));
      return w; };
    box.append(el('h3', null, '☕ Pause après ' + (it.title || '')), field('Durée de la pause (minutes)', mn), mg, tx, mu, ms, slBox(), hw, vs, ve);
    box.appendChild(row(btn('➕ Insérer la pause', async () => { const p = EVD().program, i = p.findIndex((x) => x.id === it.id); if (i < 0) return; const D2 = window._H.D, music = D2.pa_mus && D2.pa_mus_src ? D2.pa_mus_src : '', noMsg = !D2.pa_msg; p.splice(i + 1, 0, { id: Math.random().toString(36).slice(2, 6), kind: 'anim', key: 'break', title: '☕ Pause', cfg: { minutes: Math.max(0.5, +mn.value || 10), text: noMsg ? '' : tx.value, noMsg, music, vdjStart: D2.pa_vs || '', vdjEnd: D2.pa_ve || '', slideWall: !!D2.pa_sl_wall, slideGal: !!D2.pa_sl_gal, slideGb: !!D2.pa_sl_gb, slideDed: !!D2.pa_sl_ded, slideLib: !!D2.pa_sl_lib, slideSecs: Math.max(0, Math.min(60, +ss.value || 0)) }, rounds: [], on: true, auto: true, done: false }); box.remove(); await saveProg(); A.toast('☕ Pause de ' + (+mn.value || 10) + ' min insérée'); }, 'ok'), btn('Fermer', () => box.remove(), 'ghost')));
    document.body.appendChild(box);
  }
  async function afterBox(it) {
    let r; try { r = await window._H.H('after.suggest', { id: it.id }); } catch (e) { return; } if (!r || r.err) { A.toast((r && r.err) || 'Impossible'); return; }
    modal('Que mettre après ' + r.after.title + ' ?', (box, close) => {
      r.list.forEach((s) => { const c = el('div', 'sugg'); c.append(el('div', 'grow', [el('b', null, s.title), el('div', 'small', ambTxt(s.en) + ' · ' + s.why)]), btn('Ajouter après', async () => { const o = await window._H.H('after.add', { id: it.id, key: s.key, kind: s.kind }); if (o && !o.err) { await freshProg(); close(); window._H.paint(true); A.toast(s.title + ' ajouté'); } }, 'sm')); box.appendChild(c); });
      box.appendChild(btn('Choisir moi-même', () => { close(); addGame(); }, 'ghost block'));
    });
  }
  async function saveProg() { await A.api('/api/event', { e: CODE(), patch: { program: EVD().program } }); window._H.paint(true); }
  async function saveSponsors() { await A.api('/api/event', { e: CODE(), patch: { sponsors: EVD().sponsors } }); A.toast('Sponsors enregistrés'); }
  V.prog = (root) => {
    if (ro()) { root.append(el('div', 'card', 'Seul l\'animateur peut modifier le programme.')); return; }
    const E = EVD(), p = E.program, list = el('div');
    const add = (kind, key) => { p.push(mkProg(kind, key)); saveProg(); };
    p.forEach((it, i) => { const def = defOf(it) || {}; const r = el('div', 'pi' + (it.done ? ' done' : '')); r.append(el('span', null, (it.cfg && it.cfg.emoji) || def.emoji || '❓'), el('span', 't', [it.title, (() => { const c = it.cfg || {}, L = { play: '▶', pause: '⏸', stop: '⏹' }; if (!c.vdjStart && !c.vdjEnd) return ''; const s = el('span', 'small', ' 🎧 ' + (c.vdjStart ? L[c.vdjStart] + ' au début' : '') + (c.vdjStart && c.vdjEnd ? ' · ' : '') + (c.vdjEnd ? L[c.vdjEnd] + ' à la fin' : '')); s.style.cssText = 'color:#67e8f9;margin-left:.4em'; s.title = 'VirtualDJ sera piloté automatiquement (le relais doit tourner sur le PC de VirtualDJ)'; return s; })(), (() => { const tot = totR(it); if (!tot) return ''; if (tot > 20) { const d2 = it.done ? tot : Math.min(tot, ((window._H.SNAP.host.x || {}).rDone || {})[it.id] || 0), s2 = el('span', null, ' ● ' + d2 + '/' + tot); s2.title = tot + ' manche(s) : ' + d2 + ' déjà jouée(s)'; s2.style.cssText = 'color:#facc15;margin-left:.3em'; return s2; } const dn = it.done ? tot : Math.min(tot, ((window._H.SNAP.host.x || {}).rDone || {})[it.id] || 0); const s = el('span', null, ' ' + '●'.repeat(dn) + '○'.repeat(tot - dn)); s.title = tot + ' manche(s) : ● = déjà jouée, ○ = à venir'; s.style.cssText = 'color:#facc15;letter-spacing:1px;margin-left:.3em'; return s; })()]), el('span', 'small muted', !(it.rounds || []).length && totR(it) ? totR(it) + ' manche(s)' : (it.rounds || []).length ? ((() => { const X0 = window._H.SNAP.host.x || {}, nr = (X0.nRounds || {})[it.id], av = (X0.avail || {})[it.id]; if (nr == null || av == null) return it.rounds.length + ' manche(s)'; if (nr > av) return nr + ' manche(s) · ⚠ seulement ' + av + ' question(s) : certaines reviendront (ajoutes-en ou baisse le nombre de manches)'; if (nr < av) return nr + ' manche(s) · ' + av + ' questions en réserve'; return nr + ' manche(s)'; })()) : ''),
      btn('Modifier', () => itemEditor(it, saveProg), 'sm'),
      has18(def) ? btn18(it) : '',
      btn(it.on ? '✔ actif' : '⏸ off', () => { it.on = !it.on; saveProg(); }, 'ghost sm'), btn('↑', () => { if (i) { [p[i - 1], p[i]] = [p[i], p[i - 1]]; saveProg(); } }, 'ghost sm'), btn('↓', () => { if (i < p.length - 1) { [p[i + 1], p[i]] = [p[i], p[i + 1]]; saveProg(); } }, 'ghost sm'), btn('🗑', () => { if (!confirm('Retirer « ' + it.title + ' » du programme ?')) return; p.splice(i, 1); saveProg(); }, 'danger sm'), (() => { const d = el('details', 'pmore'); d.append(el('summary', null, 'Plus'), row(btn('Remplacer', () => window._H.replaceItem(it.id, it.title), 'ghost sm'), btn('Pause après', () => pauseAfter(it), 'ghost sm'), btn('Que mettre après ?', () => afterBox(it), 'ghost sm'), ...(it.kind === 'game' && def.schema ? [(() => { const c = it.cfg || (it.cfg = {}), v = c.practice == null || c.practice === '' ? null : +c.practice; const b = btn(v === null ? '🧪 Exemple : réglage général' : v === 0 ? '🧪 Sans exemple' : '🧪 ' + v + ' exemple' + (v > 1 ? 's' : ''), () => { const nx = v === null ? 1 : v === 1 ? 2 : v === 2 ? 0 : null; if (nx === null) delete c.practice; else c.practice = nx; saveProg(); }, v ? 'sm' : 'ghost sm'); b.title = 'Manche(s) d\'exemple qui ne comptent pas, avant le vrai jeu. Clique pour changer.'; return b; })()] : []))); return d; })()); list.appendChild(r); });
    if (!p.length) list.appendChild(el('div', 'muted', 'Programme vide : ajoute des jeux ci-dessous.'));
    const topA = row(btn('Ajouter un jeu ou mes questions', addGame)); topA.classList.add('padd'); root.appendChild(sect('📋 Programme de la soirée (' + p.length + ')', topA, list, row( btn('🏦 Ma banque (mes fichiers)', () => bankManage(), 'ghost'), btn('📚 Bibliothèque de questions', () => libPick(null, (r, x) => { const kind = window.CATALOG.GAMES.some((g) => g.key === r.key) ? 'game' : 'anim'; add(kind, r.key); const it = p[p.length - 1]; it.rounds = r.rounds; it.title = x.emoji + ' ' + x.name; saveProg(); A.toast(r.rounds.length + ' questions ajoutées au programme'); })), btn('Tout remettre « à faire »', () => { p.forEach((x) => { x.done = false; }); saveProg(); }, 'ghost sm'))));
    // sponsors
    const sp = E.sponsors, sl = el('div');
    sp.forEach((s, i) => { const r = el('div', 'edit'), nm = el('input'), tx = el('input'); nm.placeholder = 'Nom du sponsor'; nm.value = s.name || ''; nm.oninput = () => { s.name = nm.value; }; tx.placeholder = 'Texte défilant (ex : Merci à Pizza Luigi !)'; tx.value = s.text || ''; tx.oninput = () => { s.text = tx.value; };
      const lg = el('span'); const shw = () => { lg.textContent = ''; if (s.img) { const im = el('img'); im.src = '/m/' + s.img; im.style.cssText = 'height:2.6em;background:#fff;border-radius:.4em;padding:.1em'; lg.appendChild(im); } }; shw();
      r.append(row(nm, lg, filePick(s.img ? 'Changer le logo' : '🖼 Logo', 'image/*', async (f) => { const x = await uploadImg(f, 'sponsor'); s.img = x.id; shw(); }), btn('🗑', () => { sp.splice(i, 1); window._H.paint(true); }, 'danger sm')), tx); sl.appendChild(r); });
    root.appendChild(sect('🤝 Sponsors (logos sur l\'écran + texte défilant)', sl, row(btn('➕ Ajouter un sponsor', () => { sp.push({ id: Math.random().toString(36).slice(2, 5), name: '', text: '', img: '' }); window._H.paint(true); }), btn('💾 Enregistrer les sponsors', saveSponsors, 'ok')), (() => { const S0 = (SNAP().host.settings || {}), pt = (p) => H('settings', { patch: p }), md = select('spmode', [['static', 'Logos fixes (ils changent toutes les X secondes)'], ['scroll', 'Bandeau qui défile en continu']], { v: S0.spMode === 'scroll' ? 'scroll' : 'static', on: (v) => pt({ spMode: v }) }), sc = input('spsecs', 'Secondes', { type: 'number', min: 5, max: 300, v: S0.spSecs || 25 }), rt = input('sprot', 'Secondes', { type: 'number', min: 2, max: 60, v: S0.spRot || 6 }); sc.style.width = rt.style.width = '6em'; sc.onchange = () => pt({ spSecs: +sc.value }); rt.onchange = () => pt({ spRot: +rt.value }); return (() => { const b = el('div', 'edit'); b.append(el('h3', null, '⏱ Affichage des sponsors à l\'écran'), md, row(el('span', 'small', 'Défilement : durée d\'un tour complet (s) :'), sc), row(el('span', 'small', 'Logos fixes : changement toutes les (s) :'), rt), el('div', 'small muted', 'Les réglages s\'enregistrent dès que tu les modifies.')); return b; })(); })()));
  };

  /* ---------- Réglages de la soirée ---------- */
  V.setup = (root) => {
    const E = EVD(), S = SNAP().host, st = S.settings;
    const nm = input('evn', 'Nom', { v: E.name }); root.appendChild(sect('Nom', row(nm, btn('Renommer', async () => { await A.api('/api/event', { e: CODE(), patch: { name: nm.value } }); E.name = nm.value; A.toast('Nom modifié'); }))));
    const cs = el('b', null, (A.style(SNAP().ev.theme) || {}).name || '');
    root.appendChild(sect('🎨 Style de la soirée', el('div', 'small muted', 'Change l\'écran projeté, les téléphones et la régie en une seconde, sans toucher au jeu en cours.'), el('p', null, [document.createTextNode('Style actuel : '), cs]), btn('Changer de style', () => modal('Style de la soirée', (box, close) => { box.classList.add('stbox'); box.append(A.stylePicker(SNAP().ev.theme, (id) => { H('theme', { id }); cs.textContent = (A.style(id) || {}).name || ''; }), row(btn('OK', close))); }))));
    const tg = (k, l) => { const w = el('label', 'row'), c = el('input'); c.type = 'checkbox'; c.style.width = 'auto'; c.checked = st[k] !== false && !!st[k] || (k !== 'invite' && st[k] === undefined); c.onchange = () => H('settings', { patch: { [k]: c.checked } }); w.append(c, el('span', null, l)); return w; };
    const tgx = (k, l) => { const w = el('label', 'row'), c = el('input'); c.type = 'checkbox'; c.style.width = 'auto'; c.checked = !!st[k]; c.onchange = () => H('settings', { patch: { [k]: c.checked } }); w.append(c, el('span', null, l)); return w; };
    const tm = select('teams', [0, 2, 3, 4, 5, 6].map((n) => [String(n), n ? n + ' équipes' : 'Pas d\'équipes']), { v: String(st.teams || 0), on: (v) => H('settings', { patch: { teams: +v } }) });
    root.appendChild(sect('⚙️ Réglages', tg('joinOpen', 'Inscriptions ouvertes'), tg('ambient', '📺 Projection salle : classement, objectifs, prochain jeu et photos défilent seuls entre les jeux'), tg('reactions', 'Réactions des invités (👏❤️🔥…)'), tg('messages', 'Messages des invités sur l\'écran'), tg('photos', 'Photos des invités (bébé, enfance…)'), tg('duels', 'Coin des duels'), tg('invite', 'Invitation à chaque jeu (les invités choisissent de jouer)'), tg('fx', 'Sons de l\'écran'), tgx('askAll', 'Demander fille / garçon à l\'inscription (sinon : seulement si les équipes en ont besoin)'), tgx('adv', 'Fonctions avancées : casino, missions secrètes, bataille navale, cagnotte, plan de table, menu et allergies'), field('Équipes', tm)));
    const url = location.origin + '/play.html?e=' + CODE(), scr = location.origin + '/screen.html?e=' + CODE(), q = el('div', 'qr'); q.style.cssText = 'width:12em;background:#fff;padding:.4em;border-radius:.6em'; A.qr(q, url);
    root.appendChild(sect('🔗 Liens & QR code', row(q, el('div', 'grow', [el('div', null, 'Code : '), el('b', null, CODE()), el('div', 'small muted', url), row(btn('🔄 Changer le code et le QR code', async () => { if (!confirm('Changer le numéro de la soirée et le QR code ?\n\n• Les nouveaux arrivants devront utiliser le NOUVEAU QR code (l\'ancien ne marchera plus pour s\'inscrire).\n• Les invités déjà inscrits restent connectés.\n• Les joueurs que tu as exclus ne pourront pas revenir.')) return; const r = await H('code.change', {}); if (r && r.code) { A.toast('Nouveau code : ' + r.code); location.href = '/host.html?e=' + r.code; } }, 'ghost sm'), btn('Copier le lien invités', () => copy(url), 'sm'), btn('Copier le lien écran', () => copy(scr), 'ghost sm'), btn('📺 Ouvrir l\'écran', () => window.open(scr, '_blank'), 'ghost sm'))]))));
    { const end = S.status === 'ended'; root.appendChild(sect('Fin de la soirée', el('p', 'small', end ? 'La soirée est terminée. Tu peux la rouvrir pour continuer, ou tout recommencer.' : 'À la fin, chaque invité reçoit la page souvenir (photos, classement, avis) et l\'écran affiche le classement final.'), row(end ? btn('Rouvrir la soirée', () => H('status', { s: 'live' })) : btn('Terminer la soirée', () => { if (confirm('Terminer la soirée ?\n\nLe jeu en cours s\'arrête et les téléphones passent sur la page souvenir. Tu pourras la rouvrir.')) H('status', { s: 'ended' }); }), btn('Recommencer depuis le début', () => restart(), 'ghost')))); }
  };

  /* ---------- Résultats ---------- */
  async function download(path, name) { const r = await fetch(path, { headers: { Authorization: 'Bearer ' + A.tok() } }); if (!r.ok) { A.toast('Export impossible'); return; } const b = await r.blob(), a = el('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); }
  V.res = (root) => {
    const S = SNAP().host, t = el('div', 'rank');
    S.players.forEach((p, i) => { const d = el('div', 'rr r' + (i + 1)); d.append(el('span', 'n', i + 1), el('span', 'av', p.av), el('span', 'nm', p.name), el('span', 'v', p.score)); t.appendChild(d); });
    if (!S.players.length) t.appendChild(el('div', 'muted', 'Aucun joueur pour le moment.'));
    root.appendChild(sect('🏆 Classement général (' + S.players.length + ' joueurs)', t, S.teamTotals.length ? (() => { const d = el('div', 'teams'); S.teamTotals.forEach((x) => { const c = el('div', 'tm'); c.style.setProperty('--c', x.color); c.append(el('div', null, x.emoji + ' ' + x.name), el('b', null, x.val)); d.appendChild(c); }); return d; })() : null));
    root.appendChild(sect('📤 Exports & finale', row(btn('📄 Rapport de soirée (PDF à envoyer au client)', () => { window.open('/api/report?e=' + CODE() + '&k=' + encodeURIComponent(A.tok()), '_blank'); }, 'ok'), btn('📥 Classement + enquête (CSV)', () => download('/api/export?e=' + CODE(), 'soiree-' + CODE() + '.csv'), ro() ? 'hidden' : ''), btn('📥 Tournoi (CSV)', () => download('/api/export?e=' + CODE() + '&kind=tour', 'tournoi-' + CODE() + '.csv'), 'ghost'), btn('🎬 Lancer la finale (diaporama)', () => H('launchAdhoc', { kind: 'anim', key: 'finale' })), btn('📝 Enquête de satisfaction', () => H('launchAdhoc', { kind: 'anim', key: 'survey' }), 'ghost'))));
  };
  /* liste des escape games : un clic = on lance celui-là tout de suite */
  function pickEscape(cb) {
    modal('🗝 Escape games', (box, close) => {
      box.appendChild(el('p', 'small muted', 'Choisis l\'escape game à lancer. Les invités connectés reçoivent la proposition sur leur téléphone (selon la case cochée dans les réglages du jeu).'));
      const grid = el('div'); grid.style.cssText = 'display:grid;gap:.5em;grid-template-columns:repeat(auto-fill,minmax(16em,1fr))';
      C.ANIMS.filter((g) => /^escape-/.test(g.key)).forEach((g) => { const b = el('button', 'gcard'); b.type = 'button'; b.append(el('span', 'e', g.emoji), el('span', null, [el('b', null, g.name.replace(/^Escape game : /, '')), el('small', null, g.desc || '')])); b.onclick = () => { close(); cb(g.key); }; grid.appendChild(b); });
      box.appendChild(grid);
    });
  }

  /* ---------- 📚 Bibliothèque de questions ---------- */
  const LVL = [['', 'Tous niveaux'], ['facile', 'Facile'], ['moyen', 'Moyen'], ['difficile', 'Difficile'], ['progressif', 'Progressif (facile → difficile)']];
  function libPick(onlyKey, cb) {
    modal('📚 Bibliothèque de questions', (box, close) => {
      const body = el('div'); box.appendChild(body);
      const show = async () => {
        body.textContent = ''; body.appendChild(el('p', 'muted', 'Chargement…'));
        let sets; try { sets = (await A.api('/api/library?e=' + CODE())).sets; } catch (e) { body.textContent = e.message; return; }
        if (onlyKey) sets = sets.filter((x) => x.key === onlyKey);
        body.textContent = '';
        body.appendChild(el('p', 'small muted', 'Plus de ' + sets.reduce((a, x) => a + x.n, 0) + ' questions prêtes à jouer. Choisis une série : elles sont tirées au hasard, et celles déjà utilisées dans cette soirée ne reviennent pas avant la fin de la série.'));
        const sh = el('input'); sh.placeholder = '🔎 Chercher une série…'; sh.oninput = () => { const q = sh.value.toLowerCase(); body.querySelectorAll('.gcard').forEach((b) => { b.style.display = !q || b.dataset.n.includes(q) ? '' : 'none'; }); }; body.appendChild(sh);
        const groups = []; sets.forEach((x) => { if (!groups.includes(x.group)) groups.push(x.group); });
        groups.forEach((gname) => {
          body.appendChild(el('h3', null, gname)); const grid = el('div'); grid.style.cssText = 'display:grid;gap:.5em;grid-template-columns:repeat(auto-fill,minmax(14em,1fr))'; body.appendChild(grid);
          sets.filter((x) => x.group === gname).forEach((x) => { const b = el('button', 'gcard'); b.type = 'button'; b.dataset.n = (x.name + ' ' + x.desc).toLowerCase(); b.append(el('span', 'e', x.emoji), el('span', null, [el('b', null, x.name + (x.adult ? ' 🔞' : '')), el('small', null, x.n + ' questions' + (x.used ? ' · ' + x.used + ' déjà jouées' : ''))])); b.onclick = () => config(x); grid.appendChild(b); });
        });
      };
      const config = (x) => {
        body.textContent = ''; body.append(el('h3', null, x.emoji + ' ' + x.name), el('p', 'small muted', x.desc + ' (' + x.n + ' questions' + (x.used ? ', ' + x.used + ' déjà jouées dans cette soirée' : '') + ')'));
        const mk = (l, opts) => { const s2 = el('select'); opts.forEach(([v, t]) => { const o = el('option', null, t); o.value = v; s2.appendChild(o); }); const w = el('label', 'small', l); w.style.cssText = 'display:block;margin:.4em 0'; w.appendChild(s2); body.appendChild(w); return s2; };
        const nn = mk('Nombre de questions', [5, 8, 10, 15, 20, 30, 50].map((v) => [v, v + ' questions'])); nn.value = 10;
        const lv = Object.keys(x.levels).length ? mk('Difficulté', LVL.filter(([v]) => !v || v === 'progressif' || x.levels[v]).map(([v, t]) => [v, t + (x.levels[v] ? ' (' + x.levels[v] + ')' : '')])) : null;
        const th = x.themes.length ? mk('Thème', [['', 'Tous les thèmes']].concat(x.themes.map((t) => [t.t, t.t + ' (' + t.n + ')']))) : null;
        const pv = el('div', 'small'); pv.style.cssText = 'margin:.6em 0;padding:.5em;border-radius:.5em;background:rgba(255,255,255,.06)';
        const opt = (preview) => ({ e: CODE(), id: x.id, n: preview ? 3 : +nn.value, level: lv ? lv.value : '', theme: th ? th.value : '', preview: !!preview });
        const txt = (r) => r.q || r.word || '';
        const prev = async () => { try { const r = await A.api('/api/library/draw', opt(true)); pv.textContent = ''; r.rounds.forEach((q) => pv.appendChild(el('div', null, '• ' + txt(q) + (q.opts ? '  →  ' + q.opts[q.correct != null ? q.correct : 0] : q.items ? '  (' + q.items.length + ' éléments)' : q.answer != null ? '  →  ' + q.answer + (q.unit ? ' ' + q.unit : '') : '')))); if (!r.rounds.length) pv.textContent = 'Aucune question avec ces réglages.'; } catch (e) { pv.textContent = e.message; } };
        body.appendChild(el('div', 'small muted', 'Exemples (tirés au hasard, pas encore utilisés) :')); body.appendChild(pv); prev();
        body.appendChild(row(btn('🔀 Autres exemples', prev, 'ghost sm'), x.used ? btn('♻️ Tout remettre en jeu', async () => { await A.api('/api/library/reset', { e: CODE(), id: x.id }); A.toast('Série remise à zéro'); x.used = 0; config(x); }, 'ghost sm') : el('span')));
        body.appendChild(row(btn('⬅ Retour', show, 'ghost'), btn(onlyKey ? '➕ Ajouter ces questions' : '➕ Ajouter au programme', async () => {
          if (x.adult && !confirm('Cette série est réservée à une soirée entre adultes. Continuer ?')) return;
          try { const r = await A.api('/api/library/draw', opt(false)); if (!r.rounds.length) { A.toast('Aucune question avec ces réglages'); return; } close(); cb(r, x); } catch (e) { A.toast(e.message); }
        })));
      };
      show();
    });
  }

  /* ---------- ✨ Génération de questions par IA ---------- */
  const SHARE_KEYS = ['quiz', 'vraifaux', 'avantapres', 'leplusproche', 'ordre', 'quitteoudouble', 'quidenous', 'tupreferes', 'actionverite', 'dessine', 'quiadit'];
  const rtxt = (r) => (r.q || r.word || '') + (r.opts ? '  →  ' + r.opts[r.correct != null ? r.correct : 0] : r.items ? '  (' + r.items.length + ' éléments)' : r.answer != null ? '  →  ' + r.answer + (r.unit ? ' ' + r.unit : '') : r.correct != null && !r.opts ? '  →  ' + (r.correct ? 'Faux / Après' : 'Vrai / Avant') : '');
  function aiPick(key, cb) {
    modal('✨ Générer des questions avec l\'IA', (box, close) => {
      const body = el('div'); box.appendChild(body);
      A.api('/api/ai').then((st) => {
        if (!st.on) { body.append(el('p', null, 'L\'IA n\'est pas encore activée sur ce serveur.'), el('p', 'small muted', 'Pour l\'activer : dans Render › Environment, ajoute une clé : ANTHROPIC_API_KEY (Claude), OPENAI_API_KEY (ChatGPT) ou GEMINI_API_KEY (Gemini). Chaque génération coûte quelques centimes.')); return; }
        D.ai_th = D.ai_th || ''; const th = input('ai_th', 'Thème (ex. années 90, mariage de Julie et Marc, culture du groupe, rugby…)'), ex = area('ai_ex', 'Précisions : prénoms, anecdotes, goûts des invités… (facultatif)', 3);
        const mk = (l, opts, v) => { const s2 = el('select'); opts.forEach(([a, b]) => { const o = el('option', null, b); o.value = a; s2.appendChild(o); }); s2.value = v; const w = el('label', 'small', l); w.style.cssText = 'display:block;margin:.4em 0'; w.appendChild(s2); return [w, s2]; };
        const [wn, nn] = mk('Nombre de questions', [5, 10, 15, 20, 30].map((v) => [v, v + ' questions']), 10), [wl, lv] = mk('Difficulté', [['', 'Variée'], ['facile', 'Facile'], ['moyen', 'Moyenne'], ['difficile', 'Difficile']], ''), ad = (D.ai_ad = false, check('ai_ad', 'Soirée entre adultes (humour piquant autorisé)', { v: false }));
        const out = el('div'); out.style.marginTop = '.6em'; let cur = [];
        const draw = () => { out.textContent = ''; if (!cur.length) return; out.appendChild(el('div', 'small muted', 'Relis avant de jouer : l\'IA peut se tromper. Retire (✖) ce qui ne va pas.')); cur.forEach((r, i) => { const d = el('div', 'row'); d.style.cssText = 'align-items:flex-start;gap:.4em;margin:.25em 0'; const b = btn('✖', () => { cur.splice(i, 1); draw(); }, 'ghost sm'); d.append(b, el('span', 'small grow', rtxt(r))); out.appendChild(d); }); out.appendChild(row(btn('➕ Ajouter ' + cur.length + ' question(s)', () => { close(); cb({ rounds: cur }); }, 'ok'))); };
        const go = btn('✨ Générer', async () => { go.disabled = true; go.textContent = '⏳ L\'IA réfléchit…'; try { const r = await A.api('/api/ai/questions', { key, theme: th.value, extra: ex.value, n: +nn.value, level: lv.value, adult: !!D.ai_ad }); cur = r.rounds; draw(); } catch (e) { out.textContent = e.message; } go.disabled = false; go.textContent = '✨ Générer'; });
        body.append(th, ex, wn, wl, ad, row(go), out);
      }).catch((e) => { body.textContent = e.message; });
    });
  }
  /* ---------- 🌍 Quiz partagés entre animateurs ---------- */
  function commPick(key, cb) {
    modal('🌍 Quiz partagés par les animateurs', (box, close) => {
      const body = el('div'); box.appendChild(body); const sh = el('input'); sh.placeholder = '🔎 Chercher (titre, thème, auteur)…'; const list = el('div'); body.append(sh, list);
      const load = async () => {
        list.textContent = 'Chargement…'; let items; try { items = (await A.api('/api/community?key=' + encodeURIComponent(key || '') + '&q=' + encodeURIComponent(sh.value))).items; } catch (e) { list.textContent = e.message; return; }
        list.textContent = ''; if (!items.length) list.appendChild(el('p', 'muted', 'Aucun quiz partagé pour l\'instant. Sois le premier : bouton « 🌍 Partager ce quiz » dans l\'éditeur.'));
        items.forEach((x) => { const d = el('div', 'card'); d.style.margin = '.4em 0'; d.append(el('b', null, x.title + (x.adult ? ' 🔞' : '')), el('div', 'small muted', x.n + ' questions · par ' + x.by + ' · ' + x.dl + ' utilisation(s)' + (x.hidden ? ' · masqué (signalé)' : '')), x.desc ? el('div', 'small', x.desc) : '',
          row(btn('➕ Utiliser', async () => { if (x.adult && !confirm('Quiz réservé à une soirée entre adultes. Continuer ?')) return; try { const r = await A.api('/api/community/get?id=' + x.id); close(); cb(r, x); } catch (e) { A.toast(e.message); } }, 'ok sm'),
            x.mine ? btn('🗑 Retirer', async () => { if (!confirm('Retirer ce quiz de la bibliothèque partagée ?')) return; await A.api('/api/community/delete', { id: x.id }); load(); }, 'ghost sm') : btn('🚩 Signaler', async () => { await A.api('/api/community/flag', { id: x.id }); A.toast('Merci, c\'est signalé'); }, 'ghost sm'))); list.appendChild(d); });
      };
      let tm; sh.oninput = () => { clearTimeout(tm); tm = setTimeout(load, 300); }; load();
    });
  }
  function sharePublish(it) {
    modal('🌍 Partager ce quiz', (box, close) => {
      D.sh_t = it.title || ''; D.sh_d = ''; const ti = input('sh_t', 'Titre du quiz (ex. Culture générale facile)', { v: it.title || '' }), de = input('sh_d', 'Description courte (facultatif)'), ad = (D.sh_a = false, check('sh_a', 'Réservé aux adultes', { v: false }));
      box.append(el('p', 'small muted', it.rounds.length + ' question(s) seront visibles et réutilisables gratuitement par tous les animateurs, avec ton identifiant comme auteur. Ne mets pas d\'informations privées (prénoms d\'invités, etc.).'), ti, de, ad,
        row(btn('🌍 Partager', async () => { try { const r = await A.api('/api/community/publish', { key: it.key, title: ti.value, desc: de.value, adult: !!D.sh_a, rounds: it.rounds }); A.toast('Partagé (' + r.n + ' questions) ✔'); close(); } catch (e) { A.toast(e.message); } }, 'ok')));
    });
  }

  /* ---------- ⚡ Lancement rapide configurable (boutons « Animations rapides » et « Jeu libre ») ---------- */
  const DRAFT = {};
  function quickLaunch(kind, key) {
    const def = (kind === 'anim' ? C.ANIMS : C.GAMES).find((x) => x.key === key); if (!def) return; const dk = CODE() + '/' + kind + '/' + key, prepD = ((EVD() || {}).prep || {})[key]; let it = DRAFT[dk];
    if (!it) { it = mkProg(kind, key); let sv = {}; try { sv = JSON.parse(A.store.get('ql_' + key) || '{}') || {}; } catch (e) { sv = {}; }
      if (prepD) { sv = Object.assign({}, prepD.cfg); Object.keys(prepD.bank || {}).forEach((k) => { sv['_bank_' + k] = prepD.bank[k].map((x) => ({ t: x.t, on: x.on })); }); }
      if (sv.src === 'pc') delete sv.src; Object.assign(it.cfg, sv); }
    itemEditor(it, null, {
      done: (x) => { delete DRAFT[dk]; delete DRAFT[CODE() + '/' + x.kind + '/' + x.key]; const c = Object.assign({}, x.cfg); delete c.draw; try { A.store.set('ql_' + x.key, JSON.stringify(c)); } catch (e) { /* */ } },
      keep: (x) => { DRAFT[CODE() + '/' + x.kind + '/' + x.key] = x; },
      extra: prepD ? (close) => btn('Effacer la préparation enregistrée', async () => { await H('prepClear', { key }); const E = EVD(); if (E && E.prep) delete E.prep[key]; delete DRAFT[dk]; try { A.store.set('ql_' + key, '{}'); } catch (e) { /* */ } A.toast('Préparation effacée'); close(); }, 'ghost sm') : null
    });
  }
  window._H.importCentre = importCentre; window._H.bankManage = bankManage; window._H.libPick = libPick; window._H.aiPick = aiPick; window._H.commPick = commPick;
  window._H.pickEscape = pickEscape; window._H.quickLaunch = quickLaunch; window._H.bankUI = bankUI; window._H.fieldNode = fieldNode;
  window._H.pickGame = pickGame; window._H.sect = sect; window._H.row = row;
})();
