/* Animo — « Fond d'écran » : images affichées sur l'écran de la salle quand il n'y a pas de jeu */
(function () {
  'use strict';
  const { H, el, btn, check, sect, modal } = window._H, A = window.A, F = () => (((window._H.SNAP || {}).host || {}).fond) || { list: [], secs: 12, qr: 'br' }, inGame = () => (window._H.SNAP || {}).curInfo;
  const act = async (a, d) => { try { const r = await H(a, d); if (r && r.err) A.toast(r.err); return r; } catch (e) { A.toast(e.message || 'Impossible'); return { err: 1 }; } };
  const pick = (label, vals, cur, on) => { const s = el('select'); s.setAttribute('aria-label', label); vals.forEach(([v, t]) => { const o = el('option', null, t); o.value = v; o.selected = String(v) === String(cur); s.append(o); }); s.onchange = () => on(s.value); return s; };
  function fonds() {
    modal('Fond d\'écran', (box) => {
      const top = el('div', 'fdtop'), g = el('div', 'fdg'), set = el('div', 'fdset'), f = el('input'); f.type = 'file'; f.accept = 'image/*'; f.multiple = true; f.hidden = true; let busy = '', sig = '';
      f.onchange = async () => { const T = [...f.files]; f.value = ''; let ko = 0; for (let i = 0; i < T.length; i++) { busy = 'Envoi ' + (i + 1) + ' / ' + T.length; draw(); try { const r = await A.upload(await A.resize(T[i], 1920, 0.9), { kind: 'fond', e: window._H.CODE }), o = await act('fond.add', { id: r.id, name: T[i].name.replace(/\.[^.]+$/, '') }); if (o && o.err) break; } catch (e) { ko++; } } busy = ''; draw(); if (ko) A.toast(ko > 1 ? ko + ' images illisibles (JPG, PNG ou WebP)' : 'Image illisible (JPG, PNG ou WebP)'); };
      const draw = () => {
        const v = F(), n = v.list.filter((x) => x.on).length, add = btn(busy || 'Ajouter des images', () => f.click(), n ? 'ghost' : 'ok'); add.disabled = !!busy;
        top.textContent = ''; const go = v.want || v.on ? btn('Retirer le fond', () => act('fond.show', { on: false }), 'warn') : btn('Afficher maintenant', async () => { const r = await act('fond.show', { on: true }); if (!r.err) A.toast(inGame() ? 'Le fond s\'affichera dès la fin du jeu en cours' : 'Le fond est à l\'écran'); }, 'ok'); go.disabled = !n && !v.want;
        top.append(el('b', null, v.on ? 'À l\'écran en ce moment' : v.want ? 'S\'affichera après le jeu en cours' : n ? n + (n > 1 ? ' images cochées, elles défilent' : ' image cochée') : 'Aucune image choisie'), go, add);
        const y = g.scrollTop; g.textContent = ''; if (!v.list.length) g.append(el('p', 'fdv', 'Ajoute tes images : ton logo, une photo des mariés, une affiche… Le mieux est une image large, comme ton écran. Tu les retrouveras à chaque soirée.'));
        v.list.forEach((x, i) => { const c = el('div', 'fdi' + (x.on ? ' on' : '')), l = el('label'), cb = el('input'), im = el('img'); cb.type = 'checkbox'; cb.checked = x.on; cb.onchange = () => act('fond.sel', { id: x.id, on: cb.checked }); im.src = '/m/' + x.id; im.alt = x.name || 'Fond ' + (i + 1); im.loading = 'lazy'; l.append(cb, im, el('span', null, x.name || 'Fond ' + (i + 1)));
          const b = el('div', 'fdb'), mv = (d, t, a) => { const k = btn(t, () => act('fond.move', { id: x.id, d }), 'ghost sm'); k.title = a; k.setAttribute('aria-label', a); k.disabled = d < 0 ? !i : i === v.list.length - 1; return k; };
          b.append(mv(-1, '‹', 'Passer avant'), mv(1, '›', 'Passer après'), btn('Supprimer', () => { if (confirm('Supprimer cette image de tes fonds d\'écran, pour toutes tes soirées ?')) act('fond.del', { id: x.id }); }, 'danger sm')); c.append(l, b); g.append(c); }); g.scrollTop = y;
        set.textContent = ''; const fl = (t, s) => { const w = el('label', 'fdl'); w.append(el('span', null, t), s); return w; };
        set.append(check('fdauto', 'Afficher tout seul quand il n\'y a pas de jeu', { v: v.auto, on: (o) => act('fond.set', { auto: o }) }),
          fl('Changer d\'image toutes les', pick('Durée par image', [[6, '6 secondes'], [12, '12 secondes'], [20, '20 secondes'], [30, '30 secondes'], [60, '1 minute'], [180, '3 minutes']], v.secs, (s) => act('fond.set', { secs: +s }))),
          fl('Petit QR code', pick('Place du QR code', [['br', 'en bas à droite'], ['tr', 'en haut à droite'], ['tl', 'en haut à gauche'], ['no', 'masqué']], v.qr, (s) => act('fond.set', { qr: s }))),
          el('p', 'small', 'Après un jeu, le classement reste 15 secondes, puis le fond revient. Le morceau en cours reste affiché en bas à gauche.'));
      };
      box.append(top, f, g, set); draw(); const iv = setInterval(() => { if (!box.isConnected) return clearInterval(iv); const s = JSON.stringify([F(), !!inGame()]); if (s !== sig && !busy && !box.contains(document.activeElement && document.activeElement.tagName === 'SELECT' ? document.activeElement : null)) { sig = s; draw(); } }, 250);
    });
  }
  window._H.fonds = fonds;
  const V = window._H.V || window._V; if (V && V.setup) { const s0 = V.setup; V.setup = (root) => { s0(root); root.appendChild(sect('Fond d\'écran', el('p', null, 'Tes images sur l\'écran de la salle quand il n\'y a pas de jeu, avec le petit QR code et le morceau en cours.'), btn('Choisir mes images', fonds, 'ok'))); }; }
})();
