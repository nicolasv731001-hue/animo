// Partagé par la TV et les téléphones
const $ = s => document.querySelector(s);
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e[k] = v; else if (k === 'class') e.className = v; else e.setAttribute(k, v);
  }
  e.append(...kids.filter(k => k !== null && k !== false && k !== undefined && k !== 0));
  return e;
}
const btn = (label, fn, cls = '') => el('button', { onclick: fn, class: cls, type: 'button' }, label);
const clock = ms => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 60), s % 60].map(n => String(n).padStart(2, '0')).join(':');
};
function theme(meta) {
  for (const [k, v] of Object.entries(meta.theme)) document.documentElement.style.setProperty('--' + k, v);
  document.body.classList.add('m-' + meta.mode);
  document.title = meta.titre;
  if (meta.fond) document.body.style.background = `linear-gradient(#000b,#000d),url(${meta.fond}) center/cover fixed, ${meta.theme.bg}`;
  if (meta.glitch) document.body.classList.add('glitchy');
}

// Gestes : un doigt déplace, deux doigts zooment
function gestures(node, move, zoom) {
  const pts = new Map();
  node.onpointerdown = e => { pts.set(e.pointerId, e); node.setPointerCapture(e.pointerId); };
  node.onpointerup = node.onpointercancel = e => pts.delete(e.pointerId);
  node.onpointermove = e => {
    const old = pts.get(e.pointerId);
    if (!old) return;
    if (pts.size === 1) move(e.clientX - old.clientX, e.clientY - old.clientY);
    else {
      const other = [...pts.values()].find(p => p.pointerId !== e.pointerId);
      const d = p => Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY);
      zoom(d(e) / (d(old) || 1), (e.clientX + other.clientX) / 2, (e.clientY + other.clientY) / 2);
    }
    pts.set(e.pointerId, e);
  };
}

let viewerStop = null;
function closeViewer() { viewerStop?.(); viewerStop = null; $('#viewer')?.remove(); }

const mailView = m => el('article', { class: 'mail' },
  el('h2', {}, m.subject),
  el('p', { class: 'meta' }, el('b', {}, m.from), ` → ${m.to}`, el('br'), m.date),
  el('div', { class: 'body' }, m.body));

// Visionneuse : photo à zoomer, ou e-mail à lire
function openViewer(doc, onShow) {
  closeViewer();
  let stage, tools = [];
  const special = specialDoc(doc);
  if (special) { ({ stage, tools } = special); viewerStop = special.stop; }
  else if (doc.mail) stage = el('div', { class: 'scroll' }, mailView(doc.mail));
  else {
    let x = 0, y = 0, k = 1;
    const img = el('img', { src: doc.src, alt: doc.title, draggable: 'false' });
    stage = el('div', { class: 'stage' }, img);
    const apply = () => img.style.transform = `translate(${x}px,${y}px) scale(${k})`;
    let fitted = false;
    img.onload = () => {
      if (fitted) return;
      fitted = true;
      const W = stage.clientWidth, H = stage.clientHeight;
      k = Math.min(W / img.naturalWidth, H / img.naturalHeight);
      x = (W - img.naturalWidth * k) / 2; y = (H - img.naturalHeight * k) / 2; apply();
    };
    const zoomAt = (f, cx, cy) => {
      const r = stage.getBoundingClientRect();
      const nk = Math.min(6, Math.max(0.1, k * f)); f = nk / k;
      x = (cx - r.left) - ((cx - r.left) - x) * f; y = (cy - r.top) - ((cy - r.top) - y) * f; k = nk; apply();
    };
    gestures(stage, (dx, dy) => { x += dx; y += dy; apply(); }, zoomAt);
    stage.onwheel = e => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.15 : 0.87, e.clientX, e.clientY); };
    tools = [btn('－ Dézoomer', () => zoomAt(0.77, innerWidth / 2, innerHeight / 2)), btn('＋ Zoomer', () => zoomAt(1.3, innerWidth / 2, innerHeight / 2))];
    if (doc.src2) {
      let night = false;
      const b = btn(doc.labels[1], () => { night = !night; img.src = night ? doc.src2 : doc.src; b.textContent = doc.labels[night ? 0 : 1]; }, 'primary');
      tools.push(b);
    }
  }
  document.body.append(el('div', { id: 'viewer' },
    el('div', { class: 'bar' }, el('strong', {}, doc.title), btn('✕ Fermer', closeViewer)),
    stage,
    el('div', { class: 'bar' }, ...tools, onShow && btn('📺 Sur la TV', () => onShow(doc.id), 'primary'))));
}

function thumb(d, onShow) {
  return el('button', { class: 'thumb', type: 'button', onclick: () => openViewer(d, onShow) },
    d.site || d.flux ? el('div', { class: 'envelope' }, el('b', {}, d.site ? '🌐 ' + d.site.url : '⌨ ' + d.title), el('span', {}, d.site ? d.site.nom : 'Ouvrir')) :
    d.explore ? el('img', { src: d.explore.pieces[d.explore.start].src, alt: '', loading: 'lazy' }) :
    d.mail ? el('div', { class: 'envelope' }, el('b', {}, '✉ ' + d.mail.from.split('<')[0]), el('span', {}, d.mail.subject))
      : el('img', { src: d.src, alt: '', loading: 'lazy' }),
    el('span', {}, d.title));
}

// Le lecteur audio est conservé d'un rafraîchissement à l'autre pour ne pas couper le son
const audioNodes = new Map();
function audio(a) {
  if (!audioNodes.has(a.src)) audioNodes.set(a.src, el('div', { class: 'audio' }, el('b', {}, '🎧 ' + a.title), el('audio', { controls: '', src: a.src, preload: 'auto' })));
  return audioNodes.get(a.src);
}

function dossier(state, onShow) {
  const salles = [...new Set([...state.docs, ...state.audio].map(d => d.salle))].sort((a, b) => b - a);
  return salles.map(n => el('section', {},
    el('h3', {}, `${state.meta.lieu} ${n}`),
    el('div', { class: 'thumbs' }, ...state.docs.filter(d => d.salle === n).map(d => thumb(d, onShow))),
    ...state.audio.filter(a => a.salle === n).map(audio)));
}

// Interactions avancées : glisser-déposer, câbles, boussole, roues à symboles, documents spéciaux
let picks = null;                       // réponse en cours (gardée d'un rafraîchissement à l'autre)
const resetPicks = () => picks = null;
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const face = o => typeof o === 'string' ? o : (o.g ? o.g + ' ' : '') + o.l;

function extraAnswer(input, send, say) {
  const root = el('div', { class: 'extra' });
  const valider = (ready, value, label) => btn(label, () => ready() ? send(value()) : say('Complétez d’abord toute la réponse.'), 'primary');
  const draw = () => {
    if (input.type === 'symboles') {
      picks ??= Array(input.n).fill(0);
      root.replaceChildren(
        el('div', { class: 'wheels' }, ...picks.map((v, i) => {
          const o = input.options[v];
          const turn = d => { picks[i] = (picks[i] + d + input.options.length) % input.options.length; draw(); };
          return el('div', { class: 'wheel sym' }, btn('▲', () => turn(1)),
            el('output', o.c ? { style: `background:${o.c};color:${o.t || '#fff'}` } : {}, el('b', {}, o.g || '●'), el('small', {}, o.l)),
            btn('▼', () => turn(-1)));
        })),
        valider(() => true, () => picks.join(''), input.bouton || '🔓 Valider la combinaison'));
    } else if (input.type === 'placer') {
      picks ??= { slots: Array(input.slots.length).fill(null), sel: null };
      const put = (item, slot) => {
        picks.slots = picks.slots.map(x => x === item ? null : x);
        picks.slots[slot] = item; picks.sel = null; draw();
      };
      const chip = i => {
        const c = el('button', { type: 'button', class: 'chip' + (picks.sel === i ? ' on' : '') }, face(input.items[i]));
        c.onpointerdown = e => {
          e.preventDefault();
          const x = e.clientX, y = e.clientY; let ghost = null;
          const move = m => {
            if (!ghost && Math.hypot(m.clientX - x, m.clientY - y) < 8) return;
            if (!ghost) { ghost = el('div', { class: 'ghost' }, face(input.items[i])); document.body.append(ghost); }
            ghost.style.left = m.clientX + 'px'; ghost.style.top = m.clientY + 'px';
          };
          const up = u => {
            removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
            if (!ghost) { picks.sel = picks.sel === i ? null : i; return draw(); }
            ghost.remove();
            const slot = document.elementFromPoint(u.clientX, u.clientY)?.closest('[data-slot]');
            if (slot && u.type === 'pointerup') put(i, +slot.dataset.slot);
          };
          addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
        };
        return c;
      };
      root.replaceChildren(
        el('div', { class: 'slots' }, ...input.slots.map((label, s) => {
          const it = picks.slots[s];
          const d = el('div', { class: 'slot' + (it === null ? '' : ' full'), 'data-slot': String(s) },
            el('small', {}, label), el('span', {}, it === null ? '—' : face(input.items[it])));
          d.onclick = () => { if (picks.sel !== null) put(picks.sel, s); else if (it !== null) { picks.slots[s] = null; draw(); } };
          return d;
        })),
        el('p', { class: 'aide' }, 'Glissez un élément sur un emplacement (ou touchez l’élément puis l’emplacement).'),
        el('div', { class: 'pool' }, ...input.items.map((_, i) => i).filter(i => !picks.slots.includes(i)).map(chip)),
        valider(() => !picks.slots.includes(null), () => picks.slots.join(''), input.bouton || '✔ Valider'));
    } else if (input.type === 'cables') {
      picks ??= { to: Array(input.gauche.length).fill(null), sel: null };
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const left = input.gauche.map((g, i) => el('button', {
        type: 'button', class: 'port' + (picks.sel === i ? ' on' : ''), style: `border-color:${g.c}`,
        onclick: () => { picks.sel = i; picks.to[i] = null; draw(); }
      }, el('i', { style: `background:${g.c}` }), g.l));
      const right = input.droite.map((label, r) => {
        const from = picks.to.indexOf(r);
        return el('button', {
          type: 'button', class: 'port', style: from < 0 ? '' : `border-color:${input.gauche[from].c}`,
          onclick: () => { if (picks.sel === null) return; picks.to = picks.to.map(x => x === r ? null : x); picks.to[picks.sel] = r; picks.sel = null; draw(); }
        }, label);
      });
      const board = el('div', { class: 'board' }, el('div', {}, ...left), el('div', {}, ...right));
      board.prepend(svg);
      root.replaceChildren(el('p', { class: 'aide' }, 'Touchez un fil à gauche, puis sa borne à droite.'), board,
        valider(() => !picks.to.includes(null), () => picks.to.join(''), input.bouton || '⚡ Brancher'));
      requestAnimationFrame(() => {
        const b = board.getBoundingClientRect();
        picks?.to?.forEach((r, i) => {
          if (r === null) return;
          const a = left[i].getBoundingClientRect(), z = right[r].getBoundingClientRect();
          const p = document.createElementNS(svg.namespaceURI, 'path');
          const x1 = a.right - b.left, y1 = a.top + a.height / 2 - b.top, x2 = z.left - b.left, y2 = z.top + z.height / 2 - b.top;
          p.setAttribute('d', `M${x1} ${y1} C${x1 + 50} ${y1} ${x2 - 50} ${y2} ${x2} ${y2}`);
          p.setAttribute('stroke', input.gauche[i].c);
          svg.append(p);
        });
      });
    } else if (input.type === 'boussole') {
      picks ??= [];
      const last = picks.length ? picks[picks.length - 1] : 0;
      root.replaceChildren(
        el('div', { class: 'compass' },
          el('div', { class: 'needle', style: `transform:rotate(${last * 45}deg)` }),
          ...DIRS.map((d, i) => el('button', {
            type: 'button', class: 'dir', style: `left:${50 + 40 * Math.sin(i * Math.PI / 4)}%;top:${50 - 40 * Math.cos(i * Math.PI / 4)}%`,
            onclick: () => { if (picks.length < input.n) { picks.push(i); draw(); } }
          }, d))),
        el('div', { class: 'seq' }, ...Array.from({ length: input.n }, (_, i) => el('span', {}, i < picks.length ? DIRS[picks[i]] : '?'))),
        el('div', { class: 'row' }, btn('⌫ Effacer', () => { picks.pop(); draw(); }),
          valider(() => picks.length === input.n, () => picks.join(''), '🧭 Suivre ce chemin')));
    }
  };
  draw();
  return root;
}

// Documents spéciaux de la visionneuse. Renvoie { stage, tools, stop }
const rooms = {};
function specialDoc(doc) {
  if (doc.site) {
    const s = doc.site, page = el('div', { class: 'page' });
    const go = id => {
      const p = s.pages.find(x => x.id === id);
      page.replaceChildren(el('h2', {}, p.titre), ...p.blocs.map(b =>
        b.h ? el('h3', {}, b.h) : b.img ? el('img', { src: b.img, alt: '' }) : b.liste ? el('ul', {}, ...b.liste.map(t => el('li', {}, t))) : el('p', {}, b.p)));
    };
    go(s.pages[0].id);
    return {
      tools: [], stop: () => {},
      stage: el('div', { class: 'scroll' }, el('article', { class: 'site' },
        el('div', { class: 'url' }, '🔒 ' + s.url), el('header', {}, el('b', {}, s.nom), el('nav', {}, ...s.pages.map(p => btn(p.menu || p.titre, () => go(p.id))))), page))
    };
  }
  if (doc.explore) {
    const x = doc.explore, stage = el('div', { class: 'scroll explore' });
    let sound = null;
    const go = id => {
      rooms[doc.id] = id;
      const r = x.pieces[id];
      sound?.pause();
      sound = r.son ? el('audio', { src: r.son, loop: '' }) : null;
      sound?.play().catch(() => {});
      stage.replaceChildren(el('h2', {}, r.nom), el('img', { src: r.src, alt: r.nom }),
        el('p', { class: 'letter' }, r.texte),
        el('div', { class: 'portes' }, ...r.portes.map(p => btn('➜ ' + p.label, () => go(p.to)))), ...(sound ? [sound] : []));
      stage.scrollTop = 0;
    };
    setTimeout(() => go(rooms[doc.id] || x.start));
    return { stage, tools: [], stop: () => sound?.pause() };
  }
  if (doc.flux) {
    const f = doc.flux, key = el('b'), text = el('output'), bar = el('i');
    let n = 0, t0 = Date.now();
    const show = () => { key.textContent = f.trames[n].cle; text.textContent = f.trames[n].texte; };
    const timer = setInterval(() => {
      const p = (Date.now() - t0) / (f.periode * 1000);
      if (p >= 1) { n = (n + 1) % f.trames.length; t0 = Date.now(); show(); }
      bar.style.width = Math.min(100, p * 100) + '%';
    }, 200);
    show();
    return {
      tools: [], stop: () => clearInterval(timer),
      stage: el('div', { class: 'scroll flux' }, el('p', {}, f.titre || 'FLUX CHIFFRÉ'), el('p', {}, 'CLÉ ACTIVE : ', key), text, el('div', { class: 'bar2' }, bar))
    };
  }
  return null;
}
