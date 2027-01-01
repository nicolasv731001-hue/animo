/* Animo — « Qui joue ? » : tout le monde, des joueurs choisis, ou à choisir au moment du lancement. Même fenêtre pour tous les jeux. */
(function () {
  'use strict';
  const { H, el, btn, modal } = window._H, A = window.A, HS = () => (window._H.SNAP || {}).host || {}, plur = (n) => n + (n > 1 ? ' joueurs' : ' joueur');
  const C = window.CATALOG, defOf = (k, key) => (k === 'anim' ? C.ANIMS : C.GAMES).find((x) => x.key === key) || {}, need = (d) => d.min || ({ imposter: 3, werewolf: 4, duel: 2, chairs: 3 }[d.mode] || 1);
  const alive = (l) => { const ok = new Set((HS().players || []).map((p) => p.id)); return (l || []).filter((id) => ok.has(id)); };
  let LAST = []; /* dernier groupe choisi : se remet en un clic */
  /* o : { title, sel, min, ask (propose « au lancement »), askOn, ok (texte du bouton), help } → cb({ only, ask }) */
  function pick(o, cb) {
    modal(o.title || 'Qui joue ?', (box, close) => {
      let set = new Set(alive(o.sel)), q = '', ver = '';
      const top = el('div', 'whq'), s = el('input'), g = el('div', 'whg'), ft = el('div', 'whf'), teams = C.TEAMS; s.type = 'search'; s.placeholder = 'Chercher un prénom'; s.oninput = () => { q = s.value; draw(); };
      const P = () => (HS().players || []).slice().sort((a, b) => (b.on - a.on) || a.name.localeCompare(b.name, 'fr')), group = (f) => { set = new Set(P().filter((p) => p.on && f(p)).map((p) => p.id)); draw(); };
      const quick = () => { top.textContent = ''; const L = P(), on = L.filter((p) => p.on), add = (t, f, n) => { if (n) top.append(btn(t + ' (' + n + ')', () => group(f), 'ghost sm')); }, kid = (p) => p.minor; const nk = on.filter(kid).length;
        if (nk) { add('Moins de 18 ans', kid, nk); add('Adultes', (p) => !p.minor, on.length - nk); } const nt = new Set(on.map((p) => p.team).filter((t) => t != null)); [...nt].sort().forEach((t) => add((teams[t] || {}).n || (teams[t] || {}).name || 'Équipe ' + (t + 1), (p) => p.team === t, on.filter((p) => p.team === t).length));
        const l = alive(LAST); if (l.length) top.append(btn('Les mêmes que tout à l\'heure (' + l.length + ')', () => { set = new Set(l); draw(); }, 'ghost sm')); if (set.size) top.append(btn('Tout décocher', () => { set.clear(); draw(); }, 'ghost sm')); };
      const draw = () => {
        quick(); const y = g.scrollTop, L = P(), z = q.trim().toLowerCase(); s.hidden = L.length < 13; g.textContent = ''; if (!L.length) g.append(el('p', null, 'Personne n\'est encore inscrit. Tu peux choisir « au lancement » : Animo te demandera qui joue quand tu lanceras le jeu.'));
        L.filter((p) => !z || p.name.toLowerCase().includes(z)).forEach((p) => { const b = el('button', 'whp' + (set.has(p.id) ? ' on' : '') + (p.on ? '' : ' off')); b.type = 'button'; b.setAttribute('aria-pressed', String(set.has(p.id))); b.append(el('i', null, set.has(p.id) ? '✓' : ''), el('span', null, p.av + ' ' + p.name), p.minor ? el('small', null, '-18') : '', p.on ? '' : el('small', null, 'pas en ligne')); b.onclick = () => { if (set.has(p.id)) set.delete(p.id); else set.add(p.id); draw(); }; g.append(b); }); g.scrollTop = y;
        ft.textContent = ''; const n = set.size, min = o.min || 1, done = (r) => { if (r.only.length) LAST = r.only.slice(); close(); cb(r); };
        if (n && n < min) ft.append(el('p', 'small', 'Il faut au moins ' + plur(min) + ' pour ce jeu.')); const go = btn(n ? (o.ok || 'Valider') + ' : ' + plur(n) : 'Touche les joueurs', () => done({ only: [...set], ask: false }), 'ok'); go.disabled = !n || n < min;
        ft.append(go, btn(o.all || 'Tout le monde', () => done({ only: [], ask: false }), 'ghost')); if (o.ask) ft.append(btn('Me demander au lancement', () => done({ only: [], ask: true }), o.askOn ? '' : 'ghost'));
      };
      box.append(el('p', null, o.help || 'Touche ceux qui jouent. Les autres regardent et voient sur leur téléphone qui joue.'), top, s, g, ft); draw();
      const sg = () => (HS().players || []).map((p) => p.id + p.on + p.name + p.minor + p.team).join(), iv = setInterval(() => { if (!box.isConnected) return clearInterval(iv); const v = sg(); if (v !== ver) { if (ver) draw(); ver = v; } }, 700);
    });
  }
  const put = (cfg, r) => { delete cfg.only; delete cfg.ask; if (r.ask) cfg.ask = true; else if (r.only.length) cfg.only = r.only; };
  const label = (cfg) => { const n = alive((cfg || {}).only).length; return cfg && cfg.ask ? 'Qui joue : à choisir au lancement' : n ? 'Qui joue : ' + plur(n) : 'Qui joue : tout le monde'; };
  /* bouton des réglages d'un jeu ; save : enregistre tout de suite (liste du programme) */
  function whoBtn(it, def, save) {
    const cls = () => { const on = it.cfg && (it.cfg.ask || alive(it.cfg.only).length); return on ? 'who on' : 'ghost who'; }, b = btn(label(it.cfg), () => pick({ title: 'Qui joue ?', sel: (it.cfg || {}).only, min: need(def || {}), ask: !(def || {}).mini, askOn: !!(it.cfg || {}).ask }, async (r) => { it.cfg = it.cfg || {}; put(it.cfg, r); if (save) { await save(); return A.toast('Enregistré'); } b.textContent = label(it.cfg); b.className = 'btn ' + cls(); }), cls() + (save ? ' sm' : ''));
    return b;
  }
  async function whoItem(id) {
    const p = await window._H.freshProg(), it = p.find((x) => x.id === id); if (!it) return;
    pick({ title: 'Qui joue ? ' + it.title, sel: (it.cfg || {}).only, min: need(defOf(it.kind, it.key)), ask: true, askOn: !!(it.cfg || {}).ask }, async (r) => { const q = await window._H.freshProg(), x = q.find((y) => y.id === id); if (!x) return; x.cfg = Object.assign({}, x.cfg); put(x.cfg, r); await window._H.saveProg(); window._H.paint(true); A.toast(label(x.cfg)); });
  }
  /* jeu en cours : on change les joueurs, il reprend au début */
  function whoNow() {
    const c = (window._H.SNAP || {}).curInfo; if (!c) return; const w = HS().who, k = C.GAMES.some((g) => g.key === c.key && g.mode === c.mode) || C.GAMES.some((g) => g.key === c.key) ? 'game' : 'anim', started = c.phase !== 'intro';
    pick({ title: 'Qui joue ? ' + c.title, sel: w ? w.ids : [], min: need(defOf(k, c.key)), ok: started ? 'Recommencer avec' : 'Jouer avec', all: started ? 'Recommencer avec tout le monde' : 'Tout le monde', help: started ? 'Le jeu reprend au début avec les joueurs choisis. Les points déjà gagnés restent.' : '' }, async (r) => { const x = await H('who', { only: r.only }).catch(() => null); if (x && x.err) A.toast(x.err); else if (x) A.toast(r.only.length ? plur(r.only.length) + (r.only.length > 1 ? ' jouent' : ' joue') : 'Tout le monde joue'); });
  }
  /* le programme dit « à choisir au lancement » */
  async function whoAsk(id, title) {
    const x = (HS().program || []).find((y) => y.id === id) || {};
    pick({ title: 'Qui joue ? ' + (title || ''), sel: [], min: need(defOf(x.kind, x.key)), ok: 'Lancer avec', all: 'Lancer avec tout le monde' }, async (r) => { const y = await H('launch', { id, asked: true, only: r.only }).catch(() => null); if (y && y.err) A.toast(y.err); });
  }
  /* jeu libre réglé sur « à choisir au lancement » : on demande avant d'envoyer */
  const whoCfg = (it) => new Promise((ok) => { const c = Object.assign({}, it.cfg); if (!c.ask) return ok(c); delete c.ask; pick({ title: 'Qui joue ? ' + it.title, sel: [], min: need(defOf(it.kind, it.key)), ok: 'Lancer avec', all: 'Lancer avec tout le monde' }, (r) => { put(c, r); ok(c); }); });
  Object.assign(window._H, { whoPick: pick, whoBtn, whoItem, whoNow, whoAsk, whoCfg });
})();
