/* Animo — animation « sur mesure » : l'animateur crée lui-même un jeu où les invités répondent
   (texte, choix, photo) et ça s'affiche en direct sur l'écran (post-its, liste, histoire, diaporama, barres). */
const L = require('./lib');
const DESS = require('./dessin');
const { now, pname, pav, fx, makeFree, setPhase, allPlayers } = L;
const R = {};
const rid = () => Math.random().toString(36).slice(2, 8);
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v, d, a, b) => Math.max(a, Math.min(b, +v || d));
const LAYOUTS = { notes: '🗒 Post-its', list: '📋 Liste', story: '📖 Histoire', slide: '🎞 Diaporama', cloud: '☁️ Nuage de mots', bars: '📊 Barres' };
const stripA = (x) => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
/* nuage de mots : une réponse courte compte pour elle-même, une phrase est coupée en mots (sans petits mots) */
const STOP = new Set('le la les un une des de du et ou a au aux en dans sur pour par que qui quoi est sont etre ce cet cette ces se sa son ses mon ma mes ton ta tes notre votre leur leurs nous vous ils elle elles il je tu on y ne pas plus mais donc car avec sans sous tres tout tous toute the and of to in is'.split(' '));
function cloudOf(items) { const m = new Map(); items.forEach((i) => { const t = String(i.text || '').trim(); if (!t) return; const parts = stripA(t).split(' ').length <= 2 ? [t] : t.split(/\s+/).filter((w) => stripA(w).length > 2 && !STOP.has(stripA(w))); parts.forEach((w) => { const k = stripA(w); if (!k) return; const e = m.get(k) || { w: w.replace(/^[^\wÀ-ÿ]+|[^\wÀ-ÿ]+$/g, '') || w, n: 0 }; e.n++; m.set(k, e); }); }); return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 60); }
const kindOf = (st) => { const c = qsOf(st)[qiOf(st)]; if (c && c.o.length && st.cfg.kind !== 'photo') return 'choice'; return ['text', 'choice', 'photo'].includes(st.cfg.kind) && !(st.cfg.kind === 'choice' && c) ? st.cfg.kind : (st.cfg.kind === 'choice' && !c ? 'choice' : 'text'); };
const layoutOf = (st) => { const k = kindOf(st); let l = st.cfg.layout; if (!LAYOUTS[l]) l = k === 'choice' ? 'bars' : 'notes'; if (k !== 'choice' && l === 'bars') l = 'notes'; if (k === 'choice') l = 'bars'; if (k === 'photo' && (l === 'story' || l === 'list' || l === 'cloud')) l = 'notes'; return l; };
const qsOf = (st) => (Array.isArray(st.cfg.questions) ? st.cfg.questions : String(st.cfg.questions || '').split('\n')).map((l) => String(l).split(/[|;]/).map((x) => clean(x, 160))).filter((a) => a[0]).slice(0, 100).map((a) => ({ q: a[0], o: a.slice(1).filter(Boolean).slice(0, 10) }));
const qiOf = (st) => { const n = qsOf(st).length; return n ? Math.max(0, Math.min(n - 1, st.qi || 0)) : 0; };
const curQ = (st) => qsOf(st)[qiOf(st)] || null;
const promptOf = (st) => { const c = curQ(st), n = qsOf(st).length; return c ? (n > 1 ? (qiOf(st) + 1) + '/' + n + ' — ' : '') + c.q : st.cfg.prompt || ''; };
const optsOf = (st) => { const c = curQ(st); if (c && c.o.length) return c.o; return (Array.isArray(st.cfg.options) ? st.cfg.options : String(st.cfg.options || '').split('\n')).map((x) => clean(x, 60)).filter(Boolean).slice(0, 10); };
const maxOf = (st) => (kindOf(st) === 'choice' ? 1 : num(st.cfg.max, 3, 1, 50));
const who = (ev, st, pid) => (st.cfg.anon ? '' : pav(ev, pid) + ' ' + (st.cfg.label ? String(st.cfg.label).replace(/\{nom\}/gi, pname(ev, pid)) : pname(ev, pid)));
const labelFor = (ev, st, pid) => (st.cfg.label ? String(st.cfg.label).replace(/\{nom\}/gi, pname(ev, pid)) : pname(ev, pid)) + ' : …';

function make() {
  const h = {
    manche(ev, st) { st.items = []; st.i = 0; const n = qsOf(st).length; if (n > 1) st.qi = Math.min(n - 1, (st.qi || 0) + 1); },
    init(ev, st) { st.items = []; st.cfg.prompt = st.cfg.prompt || ''; st.i = 0; st.nextAt = now() + num(st.cfg.secs, 6, 3, 60) * 1000; if (st.cfg.layout === 'slide' || st.cfg.layout == null) st._slide = 1; },
    tick(ev, st, t) { if (layoutOf(st) === 'slide' && t >= st.nextAt) { st.i++; st.nextAt = t + num(st.cfg.secs, 6, 3, 60) * 1000; return st.items.some((i) => i.state === 'ok'); } return false; },
    controls: (ev, st) => {
      const c = [], nq = qsOf(st).length;
      if (nq > 1) c.push({ a: 'qn', d: -1, l: '◀ Question précédente' }, { a: 'qn', d: 1, l: '▶ Question suivante (' + (qiOf(st) + 1) + '/' + nq + ')' });
      if (kindOf(st) !== 'choice') c.push({ a: 'max', d: -1, l: '➖ Moins (' + maxOf(st) + ' max / invité)' }, { a: 'max', d: 1, l: '➕ Plus' });
      if (kindOf(st) !== 'choice') Object.keys(LAYOUTS).filter((k) => k !== 'bars').forEach((k) => { if (k !== layoutOf(st) && !(kindOf(st) === 'photo' && (k === 'story' || k === 'list' || k === 'cloud'))) c.push({ a: 'layout', d: k, l: LAYOUTS[k] }); });
      st.items.filter((i) => i.state === 'pending').slice(0, 6).forEach((i) => c.push({ a: 'ok', d: i.id, l: '✅ ' + pname(ev, i.pid) + (i.text ? ' : ' + i.text.slice(0, 26) : ' (photo)') }));
      if (st.items.some((i) => i.state === 'pending')) c.push({ a: 'okall', l: '✅ Tout valider' });
      if (st.items.length) c.push({ a: 'clear', l: '🧹 Effacer tout' });
      return c;
    },
    host(ev, st, a, d) {
      if (a === 'qn') { const n = qsOf(st).length; if (n) { st.qi = Math.max(0, Math.min(n - 1, qiOf(st) + (+d || 0))); st.i = 0; } }
      else if (a === 'max') st.cfg.max = num((+st.cfg.max || 3) + (+d || 0), 3, 1, 50);
      else if (a === 'layout' && LAYOUTS[d]) { st.cfg.layout = d; st.i = 0; }
      else if (a === 'ok') { const x = st.items.find((i) => i.id === d); if (x) x.state = 'ok'; }
      else if (a === 'okall') st.items.forEach((i) => { i.state = 'ok'; });
      else if (a === 'hide') st.items = st.items.filter((i) => i.id !== d);
      else if (a === 'clear') { st.items = []; st.i = 0; }
    },
    play(ev, st, role, pid) {
      const k = kindOf(st), lay = layoutOf(st), qi = qiOf(st), its = st.items.filter((i) => (i.qi || 0) === qi), shown = its.filter((i) => i.state === 'ok'), mine = its.filter((i) => i.pid === pid), max = maxOf(st);
      const bl = [{ t: 'big', text: st.emoji || '💬' }, { t: 'title', text: st.name || 'Animation', sub: promptOf(st) }];
      if (role === 'player') {
        if (k === 'text') { if (mine.length < max) bl.push({ t: 'input', send: 'cx', ph: labelFor(ev, st, pid), btn: 'Envoyer', multi: true, keep: 'cx' }); else bl.push({ t: 'note', text: 'Tu as envoyé tes ' + max + ' réponse(s) 👏' }); }
        else if (k === 'photo') { if (mine.length < max) bl.push({ t: 'cam', send: 'cx', kind: 'defi' }); else bl.push({ t: 'note', text: 'Tu as envoyé tes ' + max + ' photo(s) 👏' }); }
        else { const o = optsOf(st), me = mine[0]; bl.push({ t: 'btns', send: 'cx', sel: me ? me.pick : null, items: o.map((x, i) => ({ id: i, label: x })) }); }
        if (st.cfg.mod) mine.filter((i) => i.state === 'pending').forEach(() => bl.push({ t: 'note', text: '⏳ En attente de validation par l\'animateur' }));
      } else if (st.cfg.mod) { const p = st.items.filter((i) => i.state === 'pending').length; if (p) bl.push({ t: 'pill', text: '⏳ ' + p + ' à valider (boutons de contrôle)' }); }
      const cnt = k === 'choice' ? its.length + ' vote(s)' : shown.length + (k === 'photo' ? ' photo(s)' : ' réponse(s)');
      bl.push({ t: 'pill', text: cnt + (role === 'player' ? '' : ' · ' + allPlayers(ev).length + ' joueur(s)') });
      if (k === 'choice') { const o = optsOf(st), c = o.map((_, i) => its.filter((x) => x.pick === i).length); bl.push({ t: 'bars', title: '', rows: o.map((x, i) => ({ label: x, val: c[i], max: Math.max(1, ...c) })) }); return bl; }
      const fresh = now() - 6000, mk = (i) => ({ text: i.text, img: i.img || '', who: who(ev, st, i.pid), fresh: i.t > fresh });
      if (lay === 'cloud') bl.push({ t: 'cloud', items: cloudOf(shown) }, shown.length ? { t: 'note', text: 'Plus un mot revient, plus il est gros' } : { t: 'note', text: 'Aucun mot pour le moment' });
      else if (lay === 'notes') bl.push({ t: 'notes', items: shown.slice(-(role === 'player' ? 8 : 12)).reverse().map(mk) });
      else if (lay === 'list') bl.push({ t: 'list', title: '', items: shown.slice(-(role === 'player' ? 10 : 16)).reverse().map((i) => (who(ev, st, i.pid) ? who(ev, st, i.pid) + ' — ' : '') + i.text) });
      else if (lay === 'story') bl.push({ t: 'q', text: shown.length ? shown.map((i) => i.text).join(' ') : '…' }, shown.length ? { t: 'note', text: 'Dernier ajout : ' + (who(ev, st, shown[shown.length - 1].pid) || '—') } : { t: 'note', text: 'Personne n\'a encore écrit' });
      else if (lay === 'slide') { if (!shown.length) bl.push({ t: 'note', text: 'Rien à afficher pour le moment' }); else { const x = shown[st.i % shown.length]; bl.push({ t: 'notes', items: [Object.assign(mk(x), { fresh: true })], key: 'sl' + st.i }, { t: 'pill', text: (st.i % shown.length + 1) + ' / ' + shown.length }); } }
      return bl;
    },
    act(ev, st, pid, a, d) {
      if (a !== 'cx' && a !== 'pf') return; const p = ev.players[pid]; if (!p || p.kicked) return; if (now() - (p._lastPf || 0) < 1200) return;
      const k = kindOf(st), qi = qiOf(st), mine = st.items.filter((i) => i.pid === pid && (i.qi || 0) === qi);
      if (k === 'choice') { const i = +(d.id != null ? d.id : d.pk); if (!(i >= 0 && i < optsOf(st).length)) return; p._lastPf = now(); const me = mine[0]; if (me) me.pick = i; else st.items.push({ id: rid(), pid, qi, pick: i, text: '', t: now(), state: 'ok' }); fx(ev, 'ding'); return; }
      if (mine.length >= maxOf(st)) return; p._lastPf = now();
      if (k === 'photo') { const id = String(d.media || '').replace(/[^a-z0-9]/gi, ''); if (!id) return; st.items.push({ id: rid(), pid, qi, text: '', img: '/m/' + id, t: now(), state: st.cfg.mod ? 'pending' : 'ok' }); DESS.add(ev, id, pid, 'photo', st.cfg.prompt || st.cfg.q || ''); fx(ev, 'ding'); return; }
      const text = clean(d.text || d.n, num(st.cfg.chars, 160, 10, 400)); if (text.length < 1 || (k === 'text' && text.length < 2)) return;
      st.items.push({ id: rid(), pid, qi, text, t: now(), state: st.cfg.mod ? 'pending' : 'ok' }); if (st.items.length > 400) st.items.shift(); fx(ev, 'ding');
    },
    info: (ev, st) => ({ n: (st.items || []).length, who: [] })
  };
  return makeFree(Object.assign({}, h, { init(ev, st, item) { st.cfg = Object.assign({}, st.cfg); h.init(ev, st, item); setPhase(st, 'play'); st.startedAt = now(); st.total = 0; st.endsAt = 0; L.mancheInit(ev, st); } }));
}
['custom', 'predfree', 'story', 'wordwall', 'openq', 'photochal'].forEach((k) => { R['anim:' + k] = make(); });
/* Questions du public (type Slido) : chacun pose une question, les autres votent 👍, l'animateur valide, met à l'écran et marque « répondu ». */
function makeQna() {
  const vis = (st) => st.items.filter((i) => i.state === 'ok' || i.state === 'done' || i.state === 'live');
  const sorted = (st) => vis(st).slice().sort((a, b) => (b.state === 'live') - (a.state === 'live') || (a.state === 'done') - (b.state === 'done') || b.up.length - a.up.length || a.t - b.t);
  const h = {
    init(ev, st) { st.items = []; st.cfg.prompt = st.cfg.prompt || 'Pose ta question !'; },
    controls: (ev, st) => {
      const c = [];
      st.items.filter((i) => i.state === 'pending').slice(0, 6).forEach((i) => c.push({ a: 'ok', d: i.id, l: '✅ ' + pname(ev, i.pid) + ' : ' + i.text.slice(0, 30) }));
      if (st.items.some((i) => i.state === 'pending')) c.push({ a: 'okall', l: '✅ Tout valider' });
      sorted(st).filter((i) => i.state !== 'done').slice(0, 5).forEach((i) => c.push({ a: 'live', d: i.id, l: (i.state === 'live' ? '📺 À l\'écran : ' : '📺 Mettre à l\'écran : ') + i.text.slice(0, 28) + ' (' + i.up.length + '👍)' }));
      if (st.items.some((i) => i.state === 'live')) c.push({ a: 'done', l: '✔ Répondu (passer à la suivante)' });
      if (st.items.length) c.push({ a: 'clear', l: '🧹 Tout effacer' });
      return c;
    },
    host(ev, st, a, d) {
      if (a === 'ok') { const x = st.items.find((i) => i.id === d); if (x && x.state === 'pending') x.state = 'ok'; }
      else if (a === 'okall') st.items.forEach((i) => { if (i.state === 'pending') i.state = 'ok'; });
      else if (a === 'live') { st.items.forEach((i) => { if (i.state === 'live') i.state = 'ok'; }); const x = st.items.find((i) => i.id === d); if (x && x.state !== 'pending') x.state = 'live'; }
      else if (a === 'done') st.items.forEach((i) => { if (i.state === 'live') i.state = 'done'; });
      else if (a === 'hide') st.items = st.items.filter((i) => i.id !== d);
      else if (a === 'clear') st.items = [];
    },
    play(ev, st, role, pid) {
      const bl = [{ t: 'big', text: st.emoji || '🙋' }, { t: 'title', text: st.name || 'Questions du public', sub: st.cfg.prompt }], mine = st.items.filter((i) => i.pid === pid), max = num(st.cfg.max, 3, 1, 20), live = st.items.find((i) => i.state === 'live'), list = sorted(st);
      if (role === 'player') {
        if (mine.length < max) bl.push({ t: 'input', send: 'qa', ph: 'Ta question…', btn: 'Envoyer', multi: true, keep: 'qa' }); else bl.push({ t: 'note', text: 'Tu as posé tes ' + max + ' question(s) 👏' });
        if (st.cfg.mod) mine.filter((i) => i.state === 'pending').forEach(() => bl.push({ t: 'note', text: '⏳ Question en attente de validation' }));
      } else if (st.cfg.mod) { const p = st.items.filter((i) => i.state === 'pending').length; if (p) bl.push({ t: 'pill', text: '⏳ ' + p + ' à valider (boutons de contrôle)' }); }
      if (live) bl.push({ t: 'q', text: live.text }, { t: 'note', text: '— ' + (st.cfg.anon ? 'un invité' : pname(ev, live.pid)) + ' · ' + live.up.length + ' 👍' });
      const rest = list.filter((i) => i !== live);
      if (role === 'player') { if (rest.length) bl.push({ t: 'btns', send: 'up', items: rest.slice(0, 12).map((i) => ({ id: i.id, label: (i.pid === pid ? '✍️ ' : i.up.includes(pid) ? '👍 ' : '👆 ') + i.up.length + ' — ' + i.text + (i.state === 'done' ? ' ✔' : '') })) }); }
      else if (rest.length) bl.push({ t: 'list', title: 'Questions les plus votées', items: rest.slice(0, 8).map((i) => i.up.length + ' 👍 — ' + i.text + (i.state === 'done' ? ' ✔' : '')) });
      bl.push({ t: 'pill', text: vis(st).length + ' question(s)' + (role === 'player' ? '' : ' · ' + allPlayers(ev).length + ' joueur(s)') });
      return bl;
    },
    act(ev, st, pid, a, d) {
      const p = ev.players[pid]; if (!p || p.kicked) return;
      if (a === 'up') { const x = st.items.find((i) => i.id === String((d && (d.id != null ? d.id : d.pk)) || '') && i.state !== 'pending'); if (!x || x.pid === pid) return; const k = x.up.indexOf(pid); if (k >= 0) x.up.splice(k, 1); else x.up.push(pid); return; }
      if (a !== 'qa') return; if (now() - (p._lastPf || 0) < 1200) return;
      if (st.items.filter((i) => i.pid === pid).length >= num(st.cfg.max, 3, 1, 20)) return;
      const text = clean(d.text || d.n, num(st.cfg.chars, 200, 10, 400)); if (text.length < 3) return; p._lastPf = now();
      st.items.push({ id: rid(), pid, text, t: now(), up: [], state: st.cfg.mod ? 'pending' : 'ok' }); if (st.items.length > 300) st.items.shift(); fx(ev, 'ding');
    },
    info: (ev, st) => ({ n: (st.items || []).length, who: [] })
  };
  return makeFree(Object.assign({}, h, { init(ev, st, item) { st.cfg = Object.assign({}, st.cfg); h.init(ev, st, item); setPhase(st, 'play'); st.startedAt = now(); st.total = 0; st.endsAt = 0; L.mancheInit(ev, st); } }));
}
R['anim:qna'] = makeQna();
R['anim:wordcloud'] = make();


/* Chasse photo avec votes : 1) chacun envoie sa photo (thème au choix) 2) vote anonyme sur les photos numérotées 3) podium + points */
R['anim:photovote'] = (() => {
  const items = (st) => st.items || (st.items = []);
  const ranking = (st) => { const c = {}; Object.values(st.votes || {}).forEach((n) => { c[n] = (c[n] || 0) + 1; }); return items(st).map((i) => ({ i, v: c[i.n] || 0 })).sort((a, b) => b.v - a.v || a.i.t - b.i.t); };
  const h = {
    init(ev, st) { st.items = []; st.votes = {}; st.stage = 'send'; st.paid = false; },
    controls: (ev, st) => st.stage === 'send' ? [{ a: 'vote', l: '🗳 Ouvrir le vote (' + items(st).length + ' photo' + (items(st).length > 1 ? 's' : '') + ')' }] : st.stage === 'vote' ? [{ a: 'res', l: '🏁 Voir les résultats' }, { a: 'back', l: '◀ Retour aux envois' }] : [{ a: 'vote', l: '🔁 Rouvrir le vote' }],
    host(ev, st, a) {
      if (a === 'vote') { if (items(st).length < 2) return; st.stage = 'vote'; fx(ev, 'ding'); }
      else if (a === 'back') st.stage = 'send';
      else if (a === 'res') { st.stage = 'res'; fx(ev, 'tada'); if (!st.paid) { st.paid = true; const pts = +st.cfg.pts || 30; ranking(st).slice(0, 3).forEach((r, k) => { if (r.v > 0) L.award(ev, st, r.i.pid, Math.round(pts / (k + 1)), 'Chasse photo'); }); } }
    },
    play(ev, st, role, pid) {
      const its = items(st), n = its.length, bl = [{ t: 'big', text: st.emoji || '📸' }, { t: 'title', text: st.name || 'Chasse photo', sub: st.cfg.prompt || '' }];
      const mine = its.find((i) => i.pid === pid);
      if (st.stage === 'send') {
        if (role === 'player') bl.push(mine ? { t: 'note', text: 'Ta photo est envoyée ✔ — le vote s\'ouvrira bientôt' } : { t: 'cam', send: 'pvs', kind: 'defi' });
        bl.push({ t: 'pill', text: '📸 ' + n + ' photo' + (n > 1 ? 's' : '') + ' reçue' + (n > 1 ? 's' : '') });
      } else if (st.stage === 'vote') {
        const my = st.votes[pid], votes = Object.keys(st.votes).length;
        bl.push({ t: 'notes', items: its.slice(0, 16).map((i) => ({ text: '', img: i.img, who: '#' + (i.n + 1), fresh: false })) });
        if (role === 'player') bl.push(mine && n < 2 ? { t: 'note', text: 'Pas assez de photos' } : { t: 'btns', send: 'pvv', sel: my != null ? my : null, items: its.filter((i) => i.pid !== pid).map((i) => ({ id: i.n, label: 'Voter #' + (i.n + 1) })) }, { t: 'note', text: mine ? 'Tu ne peux pas voter pour ta propre photo (#' + (mine.n + 1) + ')' : 'Un seul vote : tu peux le changer' });
        bl.push({ t: 'pill', text: '🗳 ' + votes + ' vote' + (votes > 1 ? 's' : '') });
      } else {
        const r = ranking(st).slice(0, 3), med = ['🥇', '🥈', '🥉'];
        bl.push({ t: 'notes', items: r.map((x, k) => ({ text: med[k] + ' ' + x.v + ' vote' + (x.v > 1 ? 's' : ''), img: x.i.img, who: pav(ev, x.i.pid) + ' ' + pname(ev, x.i.pid), fresh: k === 0 })) });
      }
      return bl;
    },
    act(ev, st, pid, a, d) {
      const p = ev.players[pid]; if (!p || p.kicked) return;
      if (a === 'pvs' && st.stage === 'send') { const id = String(d.media || '').replace(/[^a-z0-9]/gi, ''); if (!id || items(st).some((i) => i.pid === pid)) return; items(st).push({ id: rid(), pid, n: items(st).length, img: '/m/' + id, t: now() }); DESS.add(ev, id, pid, 'photo', st.cfg.prompt || st.cfg.q || ''); fx(ev, 'ding'); }
      else if (a === 'pvv' && st.stage === 'vote') { const n = +(d.id != null ? d.id : d.pk), it = items(st).find((i) => i.n === n); if (!it || it.pid === pid) return; st.votes[pid] = n; }
    },
    info: (ev, st) => ({ n: (st.items || []).length, who: [] })
  };
  return makeFree(Object.assign({}, h, { init(ev, st, item) { h.init(ev, st, item); setPhase(st, 'play'); st.startedAt = now(); st.total = 0; st.endsAt = 0; } }));
})();
module.exports = { R };
