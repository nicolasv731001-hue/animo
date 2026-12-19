/* Régie : tout tient sur un seul écran, sans barre de défilement. Les cartes se rangent en colonnes et la taille s'adapte à l'écran. */
(function () {
  const MIN = 0.6, MAX = 1.35;
  const css = document.createElement('style');
  css.textContent = `
    html, body { height: 100%; overflow: hidden; }
    body { padding: 8px 10px; }
    .wrap { max-width: none !important; height: calc(100vh - 16px); display: flex !important; flex-direction: column; gap: 6px !important; }
    .wrap > h1 { font-size: 1.05rem; flex: none; }
    #bar { position: static !important; backdrop-filter: none; padding: 4px 0 !important; flex: none; }
    #bar button { padding: 9px 14px !important; }
    nav#tabs { flex: none; flex-wrap: nowrap !important; } nav#tabs button { min-width: 0 !important; padding: 8px 6px !important; }
    #sec { flex: none; }
    #stage { flex: 1; min-height: 0; position: relative; overflow-x: hidden; overflow-y: auto; scrollbar-width: none; }
    #stage::-webkit-scrollbar, .nosb::-webkit-scrollbar { display: none; }
    #fit { position: absolute; left: 0; top: 0; transform-origin: 0 0; column-width: 360px; column-gap: 10px; }
    #fit > .card { break-inside: avoid; margin: 0 0 10px; display: none; }
    body[data-t=direct] #fit > .card[data-tab=direct], body[data-t=jeux] #fit > .card[data-tab=jeux], body[data-t=prog] #fit > .card[data-tab=prog], body[data-t=look] #fit > .card[data-tab=look], body[data-t=outils] #fit > .card[data-tab=outils] { display: block; }
    #fit > .card.off { display: none !important; }
    .nosb { scrollbar-width: none; overflow-y: auto; }
    #pl { max-height: 38vh; } #qz_list { max-height: 34vh; } #jnl { max-height: 22vh !important; }
    #cs iframe { height: 62vh !important; min-height: 320px !important; }`;
  document.head.appendChild(css);
  const wrap = document.querySelector('.wrap'), stage = document.createElement('div'), fit = document.createElement('div');
  stage.id = 'stage'; fit.id = 'fit'; stage.appendChild(fit); wrap.appendChild(stage);
  [...wrap.querySelectorAll(':scope > .card')].forEach((c) => fit.appendChild(c));
  const nav = document.getElementById('tabs'), look = nav.querySelector('[data-t=look]');
  look.insertAdjacentHTML('beforebegin', '<button data-t="jeux" onclick="tab(\'jeux\')">🎯 Jeux</button>'); look.textContent = '🎨 Habillage et sponsors';
  ['qz', 'lt', 'tb', 'sc', 'tn'].forEach((id) => { const c = document.getElementById(id); if (c) c.dataset.tab = 'jeux'; });
  const spn = [...fit.querySelectorAll('.card')].find((c) => (c.querySelector('h2') || {}).textContent === 'Sponsors'); if (spn) spn.dataset.tab = 'look';
  try { if (localStorage.getItem('soiree_tab') === 'jeux' || document.body.dataset.t === 'jeux') window.tab('jeux'); } catch (e) { /* */ }
  ['pl', 'qz_list', 'jnl'].forEach((id) => { const e = document.getElementById(id); if (e) e.classList.add('nosb'); });
  let last = '', busy = false;
  function layout() {
    if (busy) return; busy = true;
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) { busy = false; return; }
    const at = (s) => { fit.style.width = Math.floor(W / s) + 'px'; fit.style.transform = 'scale(' + s + ')'; return fit.offsetHeight * s; };
    let lo = MIN, hi = MAX, s = MIN;
    if (at(MAX) <= H) s = MAX; else if (at(MIN) > H) s = MIN; else { for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (at(m) <= H) { lo = m; } else hi = m; } s = lo; }
    s = Math.round(s * 100) / 100; const h = at(s);
    stage.style.overflowY = h > H + 4 ? 'auto' : 'hidden'; fit.style.position = h > H + 4 ? 'relative' : 'absolute';
    last = W + 'x' + H + ':' + s; if (typeof mo !== 'undefined') mo.takeRecords(); busy = false;
  }
  let raf = 0; const refit = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(layout); };
  new ResizeObserver(refit).observe(fit); new ResizeObserver(refit).observe(stage); window.addEventListener('resize', refit);
  const _tab = window.tab; if (_tab) window.tab = function (t) { _tab(t); refit(); };
  const mo = new MutationObserver(refit); mo.observe(fit, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
  refit(); setTimeout(refit, 600);
})();
