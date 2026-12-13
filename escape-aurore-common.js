// Partagé par la TV et les téléphones : visionneuse de documents et atelier
const $ = s => document.querySelector(s);
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e[k] = v; else if (k === 'class') e.className = v; else e.setAttribute(k, v);
  }
  e.append(...kids.filter(k => k !== null && k !== false && k !== undefined));
  return e;
}
const btn = (label, fn, cls = '') => el('button', { onclick: fn, class: cls, type: 'button' }, label);
const clock = ms => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [s / 3600, (s / 60) % 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
};

// Gestes : un doigt déplace, deux doigts zooment
function gestures(node, move, zoom) {
  const pts = new Map();
  node.onpointerdown = e => { pts.set(e.pointerId, e); node.setPointerCapture(e.pointerId); };
  node.onpointerup = node.onpointercancel = e => pts.delete(e.pointerId);
  node.onpointermove = e => {
    const old = pts.get(e.pointerId);
    if (!old) return;
    if (pts.size === 1) move(e.clientX - old.clientX, e.clientY - old.clientY, e, old);
    else {
      const other = [...pts.values()].find(p => p.pointerId !== e.pointerId);
      const d = p => Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY);
      zoom(d(e) / (d(old) || 1), (e.clientX + other.clientX) / 2, (e.clientY + other.clientY) / 2);
    }
    pts.set(e.pointerId, e);
  };
}

function closeViewer() { $('#viewer')?.remove(); }

function openViewer(doc, page = 0, onShow) {
  closeViewer();
  let x = 0, y = 0, k = 1, drawing = false;
  const img = el('img', { alt: doc.title, draggable: 'false' });
  const canvas = el('canvas');
  const sheet = el('div', { class: 'sheet' }, img, canvas);
  const stage = el('div', { class: 'stage' }, sheet);
  const count = el('span');
  const apply = () => sheet.style.transform = `translate(${x}px,${y}px) scale(${k})`;
  const fit = () => {
    const W = stage.clientWidth, H = stage.clientHeight;
    k = Math.min(W / img.naturalWidth, H / img.naturalHeight);
    x = (W - img.naturalWidth * k) / 2; y = (H - img.naturalHeight * k) / 2; apply();
  };
  const load = () => {
    img.src = doc.pages[page];
    count.textContent = doc.pages.length > 1 ? `${page + 1} / ${doc.pages.length}` : '';
  };
  img.onload = () => { canvas.width = img.naturalWidth; canvas.height = img.naturalHeight; fit(); };
  const zoomAt = (f, cx, cy) => {
    const r = stage.getBoundingClientRect();
    const nk = Math.min(8, Math.max(0.1, k * f)); f = nk / k;
    x = (cx - r.left) - ((cx - r.left) - x) * f; y = (cy - r.top) - ((cy - r.top) - y) * f; k = nk; apply();
  };
  const zoomMid = f => zoomAt(f, innerWidth / 2, innerHeight / 2);
  gestures(stage, (dx, dy, e, old) => {
    if (!drawing) { x += dx; y += dy; apply(); return; }
    const r = canvas.getBoundingClientRect(), g = canvas.getContext('2d');
    g.strokeStyle = '#c1121f'; g.lineWidth = 3 / k; g.lineCap = 'round';
    g.beginPath(); g.moveTo((old.clientX - r.left) / k, (old.clientY - r.top) / k);
    g.lineTo((e.clientX - r.left) / k, (e.clientY - r.top) / k); g.stroke();
  }, zoomAt);
  stage.onwheel = e => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.15 : 0.87, e.clientX, e.clientY); };
  const go = d => { page = (page + d + doc.pages.length) % doc.pages.length; load(); };
  const pen = btn('✏️ Crayon', () => { drawing = !drawing; pen.classList.toggle('on', drawing); });
  const many = doc.pages.length > 1;
  const view = el('div', { id: 'viewer' },
    el('div', { class: 'bar' }, el('strong', {}, doc.title), count, btn('✕ Fermer', closeViewer)),
    stage,
    el('div', { class: 'bar' },
      many && btn('◀', () => go(-1)), many && btn('▶', () => go(1)),
      btn('－', () => zoomMid(0.77)), btn('＋', () => zoomMid(1.3)), pen,
      btn('Effacer', () => canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)),
      onShow && btn('📺 Sur la TV', () => onShow(page), 'primary')));
  document.body.append(view);
  load();
}

function openAtelier(a) {
  closeViewer();
  const layers = a.layers.map(l => ({ ...l, s: 1, rot: 0, flip: 1, hidden: false }));
  let sel = layers[layers.length - 1], k = 1;
  const board = el('div', { class: 'board' });
  board.style.width = a.w + 'px'; board.style.height = a.h + 'px';
  const stage = el('div', { class: 'stage light' }, board);
  const chips = el('div', { class: 'bar chips' });
  const paint = () => {
    layers.forEach((l, i) => {
      l.node.style.transform = `translate(${l.x}px,${l.y}px) rotate(${l.rot}deg) scale(${l.s * l.flip},${l.s})`;
      l.node.style.display = l.hidden ? 'none' : '';
      l.node.classList.toggle('sel', l === sel);
      chips.children[i].classList.toggle('on', l === sel);
      chips.children[i].classList.toggle('off', l.hidden);
    });
  };
  layers.forEach(l => {
    l.node = el('img', { src: l.src, class: 'layer', draggable: 'false', width: l.w, height: l.h });
    board.append(l.node);
    chips.append(btn(l.label, () => { if (sel === l) l.hidden = !l.hidden; else { sel = l; l.hidden = false; } paint(); }));
  });
  // Toucher un calque le sélectionne ; glisser déplace le calque sélectionné
  stage.addEventListener('pointerdown', e => {
    const hit = layers.find(l => l.node === e.target);
    if (hit) { sel = hit; paint(); }
  });
  gestures(stage, (dx, dy) => { sel.x += dx / k; sel.y += dy / k; paint(); },
    f => { sel.s = Math.min(5, Math.max(0.2, sel.s * f)); paint(); });
  const act = fn => () => { fn(sel); paint(); };
  const view = el('div', { id: 'viewer' },
    el('div', { class: 'bar' }, el('strong', {}, a.title), btn('✕ Fermer', closeViewer)),
    chips, stage,
    el('div', { class: 'bar' },
      btn('－', act(l => l.s *= 0.95)), btn('＋', act(l => l.s *= 1.05)),
      btn('↻ 90°', act(l => l.rot = (l.rot + 90) % 360)), btn('⇋ Miroir', act(l => l.flip *= -1)),
      btn('←', act(l => l.x -= 2)), btn('→', act(l => l.x += 2)), btn('↑', act(l => l.y -= 2)), btn('↓', act(l => l.y += 2))));
  document.body.append(view);
  k = Math.min(stage.clientWidth / a.w, stage.clientHeight / a.h);
  board.style.transform = `translate(${(stage.clientWidth - a.w * k) / 2}px,0) scale(${k})`;
  paint();
}

// Liste des documents, les plus récents d'abord
function dossier(state, onShow) {
  const days = [...new Set(state.docs.map(d => d.day))].reverse();
  return days.map(j => el('section', {},
    el('h3', {}, 'Salle ' + j),
    el('div', { class: 'thumbs' }, ...state.docs.filter(d => d.day === j).map(d => thumb(d, onShow)))));
}
function thumb(d, onShow) {
  return el('button', { class: 'thumb', type: 'button', onclick: () => openViewer(d, 0, onShow && (p => onShow(d.id, p))) },
    el('img', { src: d.thumb, alt: '', loading: 'lazy' }),
    el('span', {}, d.title + (d.pages.length > 1 ? ` (${d.pages.length} p.)` : '')));
}
