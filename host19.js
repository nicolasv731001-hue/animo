/* Animo — « Voir l'écran » : ce que la salle voit, en direct dans la régie (utile quand on tourne le dos à la TV), et ouverture de l'écran projeté en plein écran sur la TV */
(function () {
  'use strict';
  const { el, btn, modal } = window._H, A = window.A, code = () => { const c = window._H.CODE; return String(typeof c === 'function' ? c() : c || ''); }, wide = () => innerWidth > 900;
  let box = null, ifr = null, cur = '', big = false, phone = false, t0 = 0; const on = () => A.store.get('retour') !== '0';
  function build() {
    box = el('div'); box.id = 'retour'; ifr = el('iframe'); ifr.title = 'Écran de la salle, en direct'; ifr.tabIndex = -1; const hit = el('button', 'rvhit'); hit.type = 'button'; hit.title = 'Agrandir ou réduire'; hit.setAttribute('aria-label', 'Agrandir ou réduire l\'écran de la salle'); hit.onclick = () => { if (wide()) { big = !big; place(); } };
    const bar = el('div', 'rvbar'); bar.append(btn('Sur un autre appareil', other, 'ghost sm'), btn('Fermer', () => { if (big) big = false; else if (phone) phone = false; place(); }, 'ok sm')); box.append(ifr, hit, bar); document.body.append(box);
  }
  function place() {
    const ph = document.querySelector('.rvph'), show = code() && (wide() ? on() && (big || (ph && ph.offsetWidth > 40)) : phone); if (!show || document.querySelector('.hlogin')) { if (box) { box.style.display = 'none'; if (Date.now() - t0 > 60000 && cur) { cur = ''; ifr.src = 'about:blank'; } } return; }
    t0 = Date.now(); if (!box) build(); if (cur !== code()) { cur = code(); ifr.src = '/screen.html?e=' + cur + '&preview=1'; } let r;
    if (!wide()) r = { left: 0, top: 0, width: innerWidth }; else if (big) { const w = Math.min(innerWidth * .86, (innerHeight - 90) * 16 / 9); r = { left: (innerWidth - w) / 2, top: (innerHeight - w * 9 / 16 - 50) / 2, width: w }; } else r = ph.getBoundingClientRect();
    const cov = wide() && !big && document.querySelector('.pop1'); box.className = big ? 'rvbig' : wide() ? 'rvdock' : 'rvtel'; box.style.display = ''; box.style.visibility = cov ? 'hidden' : ''; box.style.left = r.left + 'px'; box.style.top = r.top + 'px'; box.style.width = r.width + 'px'; ifr.style.transform = 'scale(' + r.width / 1280 + ')'; ifr.style.height = '720px';
  }
  function other() {
    const u = location.origin + '/screen.html?e=' + code() + '&preview=1'; modal('Retour d\'écran sur un autre appareil', (b, close) => { const q = el('div', 'qr'); q.style.cssText = 'width:15em;max-width:70vw;background:#fff;padding:.6em;border-radius:.6em;margin:.8em auto'; A.qr(q, u); b.append(el('p', null, 'Scanne avec une tablette ou un téléphone, et pose-le devant toi : il montre la même chose que la TV, sans le son.'), q, btn('Ouvrir ici, dans une autre fenêtre', () => { window.open(u, 'animoRetour', 'popup,width=960,height=580'); close(); }, 'ghost')); });
  }
  function retour() { if (wide()) { const v = !on(); A.store.set('retour', v ? '1' : '0'); big = false; A.toast(v ? 'Retour d\'écran affiché à droite. Touche-le pour l\'agrandir.' : 'Retour d\'écran masqué'); window._H.paint(true); } else phone = !phone; place(); }
  setInterval(place, 250); addEventListener('resize', place); addEventListener('scroll', place, true);

  /* écran projeté : directement sur la TV si le navigateur le permet (Chrome, Edge), puis plein écran */
  let W = null; const isFull = () => { try { return !!W.document.fullscreenElement; } catch (e) { return false; } }, live = () => { try { return !!W && !W.closed; } catch (e) { return false; } };
  async function openScreen() {
    const u = '/screen.html?e=' + code(); if (live() && !isFull()) { try { W.postMessage('animo-fs', { targetOrigin: location.origin, delegate: 'fullscreen' }); } catch (e) { /* */ } setTimeout(() => { if (live() && !isFull()) { W.focus(); A.toast('Clique une fois dans la fenêtre de l\'écran : elle passe en plein écran'); } }, 700); return; }
    if (live()) { W.focus(); return; } let s = null; try { if (window.getScreenDetails && screen.isExtended) { const d = await window.getScreenDetails(); s = d.screens.find((x) => x !== d.currentScreen); } } catch (e) { /* refusé : fenêtre normale */ }
    W = window.open(u, 'animoEcran', s ? 'popup,left=' + s.availLeft + ',top=' + s.availTop + ',width=' + s.availWidth + ',height=' + s.availHeight : ''); if (!W) return A.toast('Le navigateur a bloqué la fenêtre : autorise-la, puis réessaie'); A.toast(s ? 'Écran ouvert sur la TV. Touche « Mettre en plein écran » ici.' : 'Glisse la fenêtre sur la TV, puis clique une fois dedans : plein écran');
  }
  setInterval(() => { const b = document.querySelector('.scrb'); if (!b) return; const t = live() && !isFull() ? 'Mettre en plein écran' : 'Écran projeté'; if (b.textContent !== t) b.textContent = t; }, 700);
  Object.assign(window._H, { retour, retourOn: () => on() && wide(), openScreen });
})();
