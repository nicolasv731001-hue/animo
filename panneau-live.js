/* Code partagé : temps serveur, SSE, rendu du tableau, sons, QR code */
(function (global) {
  'use strict';

  const AUDIO_LIB = {
    sifflet_long: 'https://assets.mixkit.co/active_storage/sfx/2569/2569-preview.mp3',
    sifflet_court: 'https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3',
    sifflet_triple: 'https://assets.mixkit.co/active_storage/sfx/2570/2570-preview.mp3',
    buzzer_stade: 'https://assets.mixkit.co/active_storage/sfx/1008/1008-preview.mp3',
    buzzer_court: 'https://assets.mixkit.co/active_storage/sfx/1009/1009-preview.mp3',
    buzzer_hockey: 'https://assets.mixkit.co/active_storage/sfx/1010/1010-preview.mp3',
    air_horn: 'https://assets.mixkit.co/active_storage/sfx/2017/2017-preview.mp3',
    air_horn_triple: 'https://assets.mixkit.co/active_storage/sfx/2018/2018-preview.mp3',
    goal_modern: 'https://assets.mixkit.co/active_storage/sfx/2012/2012-preview.mp3',
    goal_stadium: 'https://assets.mixkit.co/active_storage/sfx/2013/2013-preview.mp3',
    fanfare_succes: 'https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3',
    faute_ding: 'https://assets.mixkit.co/active_storage/sfx/2653/2653-preview.mp3',
    faute_buzz: 'https://assets.mixkit.co/active_storage/sfx/1003/1003-preview.mp3',
    basket_swish: 'https://assets.mixkit.co/active_storage/sfx/2101/2101-preview.mp3',
    impact_sec: 'https://assets.mixkit.co/active_storage/sfx/2610/2610-preview.mp3',
    cloche_boxe: 'https://assets.mixkit.co/active_storage/sfx/1012/1012-preview.mp3',
    alerte_tm: 'https://assets.mixkit.co/active_storage/sfx/1005/1005-preview.mp3',
    whoosh_rapide: 'https://assets.mixkit.co/active_storage/sfx/2590/2590-preview.mp3',
    magic_bling: 'https://assets.mixkit.co/active_storage/sfx/2015/2015-preview.mp3',
    drum_roll: 'https://assets.mixkit.co/active_storage/sfx/2615/2615-preview.mp3',
    applause_short: 'https://assets.mixkit.co/active_storage/sfx/2630/2630-preview.mp3',
    cheer_crowd: 'https://assets.mixkit.co/active_storage/sfx/2635/2635-preview.mp3',
    danger_alarm: 'https://assets.mixkit.co/active_storage/sfx/1001/1001-preview.mp3',
    laser_shot: 'https://assets.mixkit.co/active_storage/sfx/2580/2580-preview.mp3',
    cyber_ding: 'https://assets.mixkit.co/active_storage/sfx/2000/2000-preview.mp3',
    sci_fi_alert: 'https://assets.mixkit.co/active_storage/sfx/1004/1004-preview.mp3',
    metal_hit: 'https://assets.mixkit.co/active_storage/sfx/2612/2612-preview.mp3',
    game_over: 'https://assets.mixkit.co/active_storage/sfx/2010/2010-preview.mp3',
    level_up: 'https://assets.mixkit.co/active_storage/sfx/2011/2011-preview.mp3',
    notification: 'https://assets.mixkit.co/active_storage/sfx/2005/2005-preview.mp3',
  };


  /* ---- bibliothèque de sons synthétisés (aucun fichier à charger, marche partout) ---- */
  const N = { C4:261.63, D4:293.66, E4:329.63, F4:349.23, G4:392, A4:440, B4:493.88, C5:523.25, D5:587.33, E5:659.25, F5:698.46, G5:783.99, A5:880, B5:987.77, C6:1046.5, E6:1318.51, G6:1567.98 };
  const T = (t, d, type, f, g, o) => Object.assign({ t, d, type, f, g }, o || {});
  const NS = (t, d, f, g, o) => Object.assign({ t, d, type: 'noise', f, g }, o || {});
  const WH = (t, d, f) => T(t, d, 'sine', f, 0.35, { trem: 34, vib: [6, 45], sus: 0.85 });
  const melody = (type, notes, start, step, d, g, o) => notes.map((n, i) => T(start + i * step, d, type, N[n], g, o));
  const rep = (n, every, fn) => Array.from({ length: n }, (_, i) => fn(i * every, i));
  const rnd = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
  const horn = (t, d) => [220, 277, 330].map((f) => T(t, d, 'sawtooth', f, 0.16, { sus: 0.9 }));
  const crowd = (t, d, g) => NS(t, d, 900, g, { f1: 1800, q: 0.7, sus: 0.7 });
  const bell = (t, f, d) => [T(t, d, 'sine', f, 0.25, { sus: 0.05 }), T(t, d * 0.8, 'sine', f * 1.5, 0.13, { sus: 0.05 }), T(t, d * 0.55, 'sine', f * 2, 0.09, { sus: 0.05 })];

  const SYNTH = {};
  const def = (key, label, cat, steps) => { SYNTH[key] = { label, cat, steps: [].concat.apply([], steps) }; };

  const C1 = 'Sifflets';
  def('sifflet_arbitre', "Sifflet d'arbitre (long)", C1, [WH(0, 1.0, 2900)]);
  def('sifflet_court_s', 'Sifflet court', C1, [WH(0, 0.28, 2900)]);
  def('sifflet_double', 'Double sifflet', C1, [WH(0, 0.22, 2900), WH(0.32, 0.22, 2900)]);
  def('sifflet_triple_s', 'Triple sifflet', C1, [0, 0.3, 0.6].map((t) => WH(t, 0.22, 2900)));
  def('sifflet_aigu', 'Sifflet aigu', C1, [WH(0, 0.8, 3600)]);
  def('sifflet_grave', 'Sifflet grave', C1, [WH(0, 0.9, 2200)]);
  def('sifflet_trille', 'Sifflet à trille', C1, [T(0, 0.9, 'sine', 2900, 0.35, { trem: 34, vib: [14, 260], sus: 0.85 })]);
  def('sifflet_montant', 'Sifflet montant', C1, [T(0, 0.7, 'sine', 2000, 0.35, { f1: 3400, trem: 34, sus: 0.85 })]);

  const C2 = 'Klaxons & buzzers';
  def('buzzer_salle', 'Buzzer de salle', C2, [T(0, 1.2, 'sawtooth', 120, 0.28, { sus: 0.9 }), T(0, 1.2, 'square', 123, 0.18, { sus: 0.9 })]);
  def('buzzer_court_s', 'Buzzer court', C2, [T(0, 0.4, 'sawtooth', 160, 0.3, { sus: 0.85 })]);
  def('buzzer_basket', 'Buzzer basket', C2, [T(0, 1.0, 'sawtooth', 380, 0.25, { sus: 0.9 }), T(0, 1.0, 'square', 190, 0.2, { sus: 0.9 })]);
  def('klaxon_stade', 'Klaxon de stade', C2, [horn(0, 1.3)]);
  def('klaxon_double', 'Klaxon double', C2, [horn(0, 0.5), horn(0.65, 0.5)]);
  def('klaxon_triple', 'Klaxon triple', C2, [0, 0.45, 0.9].map((t) => horn(t, 0.35)));
  def('corne_brume', 'Corne de brume', C2, [T(0, 2, 'sawtooth', 98, 0.28, { sus: 0.9 }), T(0, 2, 'sawtooth', 147, 0.2, { sus: 0.9 })]);
  def('sirene_montante', 'Sirène montante', C2, [T(0, 1.2, 'sawtooth', 400, 0.2, { f1: 1000, sus: 0.9 })]);
  def('sirene_police', 'Sirène deux tons', C2, [0, 0.45, 0.9, 1.35].map((t, i) => T(t, 0.42, 'square', i % 2 ? 700 : 950, 0.16, { sus: 0.9 })));

  const C3 = 'Buts & célébrations';
  def('but_classique', 'But classique', C3, [melody('square', ['C5', 'E5', 'G5', 'C6'], 0, 0.12, 0.18, 0.18), [T(0.5, 0.9, 'square', N.C6, 0.14, { sus: 0.8 }), crowd(0.3, 1.6, 0.22)]]);
  def('but_stade', 'But en tribune', C3, [horn(0, 0.9), [crowd(0.1, 2.2, 0.3)]]);
  def('but_corne', 'But klaxon + foule', C3, [horn(0, 0.4), horn(0.5, 1.0), [crowd(0.2, 2, 0.25)]]);
  def('but_tada', 'Ta-da !', C3, [[T(0, 0.18, 'triangle', N.C5, 0.25), T(0.18, 0.18, 'triangle', N.G5, 0.25), T(0.36, 1.0, 'triangle', N.C6, 0.28, { sus: 0.5 }), T(0.36, 1.0, 'triangle', N.E6, 0.2, { sus: 0.5 }), T(0.36, 1.0, 'triangle', N.G6, 0.15, { sus: 0.5 })]]);
  def('but_arcade', 'But arcade', C3, [melody('square', ['C5', 'E5', 'G5', 'C6', 'E6', 'G6'], 0, 0.07, 0.1, 0.15)]);
  def('but_sirene', 'But sirène + foule', C3, [[T(0, 0.5, 'sawtooth', 500, 0.18, { f1: 1200 }), T(0.5, 0.5, 'sawtooth', 1200, 0.18, { f1: 500 }), crowd(0.3, 1.8, 0.25)]]);
  def('foule_cheer', 'Foule en délire', C3, [[crowd(0, 2.4, 0.35), NS(0, 2.4, 2500, 0.08, { q: 0.5 })]]);
  def('applaudissements', 'Applaudissements', C3, [rep(42, 0.055, (t, i) => NS(t + rnd(i) * 0.03, 0.05, 1800 + rnd(i + 3) * 2500, 0.12 + rnd(i + 7) * 0.1, { q: 0.8, sus: 0.3 }))]);
  def('charge', 'Charge !', C3, [melody('square', ['G4', 'C5', 'E5', 'G5'], 0, 0.18, 0.16, 0.2), [T(0.72, 0.6, 'square', N.G5, 0.2, { sus: 0.8 })]]);

  const C4 = 'Alertes & sanctions';
  def('carton_ding', 'Ding (sanction)', C4, [[T(0, 0.7, 'sine', 1320, 0.3, { sus: 0.1 }), T(0, 0.7, 'sine', 1980, 0.12, { sus: 0.1 })]]);
  def('carton_buzz', 'Buzz double', C4, [[T(0, 0.22, 'square', 110, 0.25, { sus: 0.9 }), T(0.3, 0.22, 'square', 110, 0.25, { sus: 0.9 })]]);
  def('alerte_triple', 'Triple bip', C4, [[0, 0.18, 0.36].map((t) => T(t, 0.12, 'square', 1000, 0.18, { sus: 0.9 }))]);
  def('alarme', 'Alarme', C4, [[0, 0.25, 0.5, 0.75, 1.0, 1.25].map((t, i) => T(t, 0.22, 'square', i % 2 ? 800 : 1100, 0.15, { sus: 0.9 }))]);
  def('erreur', 'Erreur', C4, [[T(0, 0.5, 'sawtooth', 300, 0.25, { f1: 120, sus: 0.7 })]]);
  def('gong', 'Gong', C4, [[T(0, 2.6, 'sine', 110, 0.35, { sus: 0.05 }), T(0, 2.4, 'sine', 220, 0.2, { sus: 0.05 }), T(0, 2.0, 'sine', 331, 0.14, { sus: 0.05 }), T(0, 1.6, 'sine', 447, 0.1, { sus: 0.05 })]]);
  def('cloche', 'Cloche', C4, [bell(0, 880, 1.8)]);
  def('cloche_boxe', 'Cloche de ring', C4, [bell(0, 1040, 0.5), bell(0.28, 1040, 0.5), bell(0.56, 1040, 0.9)]);
  def('tm_double', 'Double bip (temps mort)', C4, [[T(0, 0.15, 'square', 800, 0.18, { sus: 0.9 }), T(0.25, 0.15, 'square', 800, 0.18, { sus: 0.9 })]]);
  def('notif_douce', 'Notification douce', C4, [[T(0, 0.2, 'sine', 880, 0.25), T(0.15, 0.4, 'sine', 1320, 0.25, { sus: 0.2 })]]);
  def('sonar', 'Sonar', C4, [[T(0, 1.2, 'sine', 1000, 0.3, { sus: 0.02 }), T(0.5, 1.0, 'sine', 1000, 0.12, { sus: 0.02 })]]);

  const C5 = 'Jingles & fanfares';
  def('fanfare_royale', 'Fanfare royale', C5, [melody('sawtooth', ['C5', 'C5', 'C5', 'G5'], 0, 0.2, 0.16, 0.14), [T(0.8, 0.8, 'sawtooth', N.C6, 0.13), T(0.8, 0.8, 'sawtooth', N.E5, 0.1), T(0.8, 0.8, 'sawtooth', N.G5, 0.1)]]);
  def('jingle_victoire', 'Jingle de victoire', C5, [melody('triangle', ['C5', 'E5', 'G5', 'C6', 'G5', 'C6', 'E6'], 0, 0.12, 0.2, 0.25)]);
  def('jingle_defaite', 'Jingle de défaite', C5, [melody('triangle', ['G4', 'E4', 'D4', 'C4'], 0, 0.25, 0.35, 0.28, { sus: 0.5 })]);
  def('suspense', 'Suspense', C5, [[T(0, 2, 'sine', 110, 0.3, { f1: 220, trem: 8, sus: 0.9 })]]);
  def('roulement', 'Roulement de tambour', C5, [rep(36, 0.045, (t) => NS(t, 0.05, 500, 0.18, { ft: 'lowpass', q: 0.5, sus: 0.5 })), [NS(1.65, 1.2, 6000, 0.25, { ft: 'highpass', q: 0.5, sus: 0.05 })]]);
  def('cymbale', 'Cymbale', C5, [[NS(0, 1.5, 6000, 0.25, { ft: 'highpass', q: 0.5, sus: 0.05 })]]);

  const C6 = 'Percussions & effets';
  def('kick', 'Grosse caisse', C6, [[T(0, 0.35, 'sine', 150, 0.6, { f1: 40, sus: 0.1 })]]);
  def('caisse_claire', 'Caisse claire', C6, [[NS(0, 0.2, 1800, 0.35, { ft: 'highpass', sus: 0.1 }), T(0, 0.12, 'triangle', 180, 0.3, { sus: 0.1 })]]);
  def('clap', 'Clap', C6, [[0, 0.02, 0.04].map((t) => NS(t, 0.06, 1500, 0.3, { q: 1, sus: 0.1 })), [NS(0.06, 0.25, 1500, 0.25, { q: 1, sus: 0.1 })]]);
  def('tom', 'Tom', C6, [[T(0, 0.4, 'sine', 200, 0.5, { f1: 90, sus: 0.1 })]]);
  def('bloc_bois', 'Bloc de bois', C6, [[T(0, 0.1, 'sine', 880, 0.35, { sus: 0.05 })]]);
  def('swoosh', 'Swoosh', C6, [[NS(0, 0.5, 300, 0.3, { f1: 3500, q: 1.5, sus: 0.5 })]]);
  def('swoosh_descendant', 'Swoosh descendant', C6, [[NS(0, 0.5, 3500, 0.3, { f1: 300, q: 1.5, sus: 0.5 })]]);
  def('boing', 'Boing', C6, [[T(0, 0.4, 'sine', 200, 0.35, { f1: 700, sus: 0.5 })]]);
  def('bulle', 'Bulle', C6, [[T(0, 0.12, 'sine', 400, 0.3, { f1: 1200, sus: 0.5 })]]);

  const C7 = 'Rétro 8-bit';
  def('coin', 'Pièce', C7, [[T(0, 0.08, 'square', 988, 0.18, { sus: 0.9 }), T(0.08, 0.4, 'square', 1319, 0.18, { sus: 0.5 })]]);
  def('power_up', 'Power-up', C7, [melody('square', ['C5', 'E5', 'G5', 'C6', 'E6', 'G6'], 0, 0.06, 0.09, 0.15)]);
  def('game_over_8bit', 'Game over', C7, [melody('square', ['C5', 'B4', 'A4', 'G4', 'F4', 'E4', 'D4', 'C4'], 0, 0.1, 0.12, 0.16)]);
  def('level_up_8bit', 'Niveau suivant', C7, [melody('square', ['G4', 'B4', 'D5', 'G5'], 0, 0.1, 0.1, 0.16), [T(0.45, 0.5, 'square', N.G5, 0.16, { sus: 0.7 })]]);
  def('laser_s', 'Laser', C7, [[T(0, 0.3, 'square', 1800, 0.15, { f1: 200, sus: 0.9 })]]);
  def('bonus_brillant', 'Bonus brillant', C7, [melody('triangle', ['C6', 'E6', 'G6', 'E6', 'G6'], 0, 0.07, 0.12, 0.2)]);

  let actx = null, noiseBuf = null;
  function ctx() {
    if (!actx) { const C = global.AudioContext || global.webkitAudioContext; if (!C) return null; actx = new C(); }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  function runStep(c, t0, s) {
    const t = t0 + s.t, d = s.d, g = s.g == null ? 0.3 : s.g;
    const out = c.createGain();
    out.connect(c.destination);
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(g, t + Math.min(0.01, d / 4));
    out.gain.setValueAtTime(g, t + Math.max(0.011, d * (s.sus == null ? 0.6 : s.sus)));
    out.gain.exponentialRampToValueAtTime(0.0001, t + d);
    if (s.type === 'noise') {
      if (!noiseBuf) {
        noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = c.createBiquadFilter(); f.type = s.ft || 'bandpass';
      f.frequency.setValueAtTime(s.f, t);
      if (s.f1) f.frequency.exponentialRampToValueAtTime(s.f1, t + d);
      f.Q.value = s.q || 1;
      src.connect(f); f.connect(out);
      src.start(t); src.stop(t + d + 0.05);
    } else {
      const o = c.createOscillator(); o.type = s.type || 'sine';
      o.frequency.setValueAtTime(s.f, t);
      if (s.f1) o.frequency.exponentialRampToValueAtTime(s.f1, t + d);
      let node = o;
      if (s.vib) {
        const l = c.createOscillator(); l.frequency.value = s.vib[0];
        const lg = c.createGain(); lg.gain.value = s.vib[1];
        l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + d + 0.05);
      }
      if (s.trem) {
        const am = c.createGain(); am.gain.value = 0.5;
        const l = c.createOscillator(); l.frequency.value = s.trem;
        const lg = c.createGain(); lg.gain.value = 0.5;
        l.connect(lg); lg.connect(am.gain); l.start(t); l.stop(t + d + 0.05);
        o.connect(am); node = am;
      }
      node.connect(out);
      o.start(t); o.stop(t + d + 0.05);
    }
  }
  function playKey(key) {
    try {
      if (SYNTH[key]) {
        const c = ctx(); if (!c) return;
        const t0 = c.currentTime + 0.02;
        SYNTH[key].steps.forEach((s) => runStep(c, t0, s));
      } else if (AUDIO_LIB[key]) {
        new Audio(AUDIO_LIB[key]).play().catch(() => {});
      }
    } catch (_) { /* son indisponible */ }
  }
  /* liste pour les menus : [{cat, items:[{key,label}]}] */
  function soundCatalog() {
    const groups = {};
    Object.keys(SYNTH).forEach((k) => { (groups[SYNTH[k].cat] = groups[SYNTH[k].cat] || []).push({ key: k, label: SYNTH[k].label }); });
    const list = Object.keys(groups).map((cat) => ({ cat, items: groups[cat] }));
    list.push({ cat: 'Web (Mixkit)', items: Object.keys(AUDIO_LIB).map((k) => ({ key: k, label: k.replace(/_/g, ' ') })) });
    return list;
  }


  /* ---- effets plein écran (confettis, feux d'artifice, emojis…) ---- */
  const FX = (() => {
    const R = (a, b) => a + Math.random() * (b - a);
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const COLORS = ['#ff4d5e', '#ffd23f', '#2ecc71', '#4fd8ff', '#a66bff', '#ff8a2b', '#ff5fd2', '#ffffff'];
    const GOLD = ['#ffd23f', '#ffb703', '#fff1a8', '#ffe066', '#f4a261'];
    const mk = (o) => Object.assign({ kind: 'rect', x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 1, life: 3, age: 0, delay: 0, size: 10, rot: Math.random() * 6.28, vr: 0, color: '#fff', emoji: '', fade: true, wob: 0 }, o);
    const rain = (n, dur, fn) => Array.from({ length: n }, () => { const p = fn(); p.delay = Math.random() * dur; return mk(p); });
    const burst = (x, y, n, fn, delay) => Array.from({ length: n }, () => { const p = fn(); p.x = x; p.y = y; p.delay = delay || 0; return mk(p); });

    const cannons = (W, H) => [[0, 1], [W, -1]].flatMap(([x, dir]) => burst(x, H, 90, () => {
      const th = R(0.95, 1.4), sp = R(650, 1150);
      return { vx: dir * sp * Math.cos(th), vy: -sp * Math.sin(th), g: 900, drag: 0.975, life: R(2.6, 4), size: R(7, 13), color: pick(COLORS), vr: R(-12, 12), wob: 0.6 };
    }));
    const confettiRain = (W) => rain(170, 2.6, () => ({ x: R(0, W), y: R(-40, -10), vx: R(-40, 40), vy: R(160, 330), g: 60, life: 6, size: R(7, 12), color: pick(COLORS), vr: R(-8, 8), wob: 1, fade: false }));
    const fireworks = (W, H, palette, n) => {
      const out = [];
      for (let i = 0; i < (n || 6); i++) {
        const x = R(0.15 * W, 0.85 * W), y = R(0.14 * H, 0.5 * H), col = palette ? null : pick(COLORS);
        out.push(...burst(x, y, 70, () => { const a = R(0, 6.283), sp = R(120, 420); return { kind: 'circle', vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 260, drag: 0.955, life: R(1.1, 1.7), size: R(2.5, 5), color: palette ? pick(palette) : col }; }, i * 0.5 + R(0, 0.2)));
      }
      return out;
    };
    const emojiDown = (list, n, dur, o) => (W) => rain(n, dur, () => Object.assign({ kind: 'emoji', emoji: pick(list), x: R(0, W), y: R(-50, -20), vx: R(-30, 30), vy: R(150, 320), g: 120, life: 7, size: R(30, 58), vr: R(-2, 2), wob: 1, fade: false }, o || {}));
    const emojiUp = (list, n, dur, o) => (W, H) => rain(n, dur, () => Object.assign({ kind: 'emoji', emoji: pick(list), x: R(0, W), y: H + 40, vx: R(-30, 30), vy: -R(160, 360), g: -8, life: 6, size: R(30, 62), vr: R(-1, 1), wob: 1.2, fade: false }, o || {}));
    const fountain = (W, H, rect) => rain(rect ? 150 : 170, 1.6, () => {
      const sp = R(550, 950), a = R(-0.5, 0.5);
      return { kind: rect ? 'rect' : 'circle', x: W / 2, y: H, vx: Math.sin(a) * sp, vy: -Math.cos(a) * sp, g: 950, drag: 0.985, life: R(1.0, 1.9), size: rect ? R(7, 12) : R(2.5, 5), color: rect ? pick(COLORS) : pick(GOLD.concat(['#ff8a2b', '#fff'])), vr: R(-10, 10) };
    });

    const E = {};
    const fx = (key, label, icon, cat, sound, spawn, flash) => { E[key] = { label, icon, cat, sound, spawn, flash }; };
    const A = 'Confettis & fête', B = "Feux d'artifice", C = 'Emojis', D = 'Sport', F = 'Ambiance';

    fx('confettis_canon', 'Canons à confettis', '🎉', A, 'but_tada', (W, H) => cannons(W, H));
    fx('confettis_pluie', 'Pluie de confettis', '🎊', A, 'applaudissements', (W) => confettiRain(W));
    fx('serpentins', 'Serpentins', '🎀', A, 'but_arcade', (W) => rain(70, 2.2, () => ({ kind: 'ribbon', x: R(0, W), y: R(-60, -20), vx: R(-50, 50), vy: R(120, 260), g: 40, life: 8, size: R(8, 14), color: pick(COLORS), vr: R(-6, 6), wob: 1.6, fade: false })));
    fx('fontaine_confettis', 'Fontaine de confettis', '⛲', A, 'swoosh', (W, H) => fountain(W, H, true));
    fx('emoji_fete', 'Fête !', '🥳', A, 'jingle_victoire', emojiDown(['🎉', '🥳', '🎊', '🎈', '🪅'], 60, 2.4));
    fx('pizza', 'Pizza party', '🍕', A, 'bulle', emojiDown(['🍕'], 40, 2.4));
    fx('canards', 'Pluie de canards', '🦆', A, 'boing', emojiDown(['🦆'], 40, 2.4));

    fx('feu_artifice', "Feu d'artifice", '🎆', B, 'cymbale', (W, H) => fireworks(W, H, null, 7));
    fx('feu_or', "Feu d'artifice doré", '✨', B, 'cloche', (W, H) => fireworks(W, H, GOLD, 7));
    fx('etincelles', 'Fontaine d\'étincelles', '🎇', B, 'swoosh', (W, H) => fountain(W, H, false));
    fx('grand_final', 'Grand final', '🏁', B, 'fanfare_royale', (W, H) => cannons(W, H).concat(fireworks(W, H, null, 8), confettiRain(W)));
    fx('victoire', 'Victoire !', '🏆', B, 'jingle_victoire', (W, H) => cannons(W, H).concat(fireworks(W, H, GOLD, 6), emojiDown(['🏆', '🥇', '👑'], 30, 2.5)(W)));

    fx('coeurs', 'Pluie de coeurs', '❤️', C, 'notif_douce', emojiUp(['❤️', '💖', '💛', '💙', '💚'], 60, 2.4));
    fx('ballons', 'Ballons', '🎈', C, 'bulle', emojiUp(['🎈'], 45, 2.4));
    fx('applaudir', 'Applaudissements', '👏', C, 'applaudissements', emojiUp(['👏'], 55, 2.4));
    fx('flammes', 'Flammes', '🔥', C, 'swoosh', emojiUp(['🔥'], 70, 2, { size: 60 }));
    fx('couronnes', 'Couronnes', '👑', C, 'coin', emojiDown(['👑'], 40, 2.4));
    fx('trophees', 'Trophées', '🏆', C, 'fanfare_royale', emojiDown(['🏆', '🥇', '🥈', '🥉'], 45, 2.4));
    fx('pouces', 'Pouces levés', '👍', C, 'notif_douce', emojiUp(['👍'], 45, 2.4));
    fx('etoiles', 'Étoiles', '⭐', C, 'bonus_brillant', (W) => rain(80, 2.4, () => ({ kind: 'star', x: R(0, W), y: R(-40, -10), vx: R(-30, 30), vy: R(140, 300), g: 80, life: 8, size: R(14, 30), color: pick(GOLD), vr: R(-4, 4), wob: 0.8, fade: false })));
    fx('fusees', 'Fusées', '🚀', C, 'sirene_montante', emojiUp(['🚀'], 30, 2, { size: 56 }));
    fx('fous_rires', 'Fous rires', '😂', C, 'boing', emojiDown(['😂', '🤣', '😆', '🤩'], 55, 2.4));

    fx('pluie_sport', 'Pluie de ballons', '⚽', D, 'but_classique', emojiDown(['⚽', '🏀', '🏐', '🏈', '🎾', '🏉', '🏒', '⚾'], 70, 2.6));
    fx('foot', 'Ballons de foot', '⚽', D, 'kick', emojiDown(['⚽'], 45, 2.4));
    fx('basket', 'Ballons de basket', '🏀', D, 'basket_swish', emojiDown(['🏀'], 45, 2.4));
    fx('rugby', 'Ballons de rugby', '🏉', D, 'kick', emojiDown(['🏉'], 45, 2.4));
    fx('volley', 'Ballons de volley', '🏐', D, 'kick', emojiDown(['🏐'], 45, 2.4));
    fx('medailles', 'Médailles', '🥇', D, 'cloche', emojiDown(['🥇', '🥈', '🥉', '🏅'], 45, 2.4));

    fx('neige', 'Neige', '❄️', F, 'suspense', emojiDown(['❄️', '❄️', '❅'], 90, 3, { vy: R(60, 130), size: R(22, 40), vr: R(-1, 1) }));
    fx('bulles', 'Bulles', '🫧', F, 'bulle', (W, H) => rain(60, 2.4, () => ({ kind: 'ring', x: R(0, W), y: H + 30, vx: R(-20, 20), vy: -R(80, 200), g: -5, life: 8, size: R(10, 38), color: '#bfe9ff', wob: 1, fade: false })));
    fx('pluie_or', 'Pluie de pièces', '🪙', F, 'coin', (W) => rain(70, 2.4, () => ({ kind: Math.random() < 0.5 ? 'emoji' : 'circle', emoji: '🪙', x: R(0, W), y: R(-40, -10), vx: R(-20, 20), vy: R(180, 340), g: 200, life: 8, size: R(14, 40), color: pick(GOLD), fade: false })));
    fx('eclairs', 'Éclairs', '⚡', F, 'game_over_8bit', emojiDown(['⚡'], 40, 1.8, { size: 60 }), 1.6);
    fx('flash', 'Flash', '💡', F, 'cymbale', () => [], 2.0);
    fx('pluie', 'Pluie', '🌧️', F, 'swoosh', (W) => rain(160, 3, () => ({ kind: 'circle', x: R(0, W), y: R(-40, -10), vx: -30, vy: R(700, 1000), g: 0, life: 3, size: R(1.5, 3), color: '#9fd3ff', fade: false })));
    fx('fantomes', 'Fantômes', '👻', F, 'sonar', emojiUp(['👻', '🎃'], 35, 2.4));

    let cv = null, c2 = null, parts = [], extras = [], running = false, last = 0;
    const size = () => ({ W: global.innerWidth, H: global.innerHeight });
    function resize() {
      const dpr = Math.min(2, global.devicePixelRatio || 1), s = size();
      cv.width = s.W * dpr; cv.height = s.H * dpr; c2.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function ensure() {
      if (cv) return;
      cv = document.createElement('canvas'); cv.className = 'fx-canvas';
      document.body.appendChild(cv); c2 = cv.getContext('2d');
      resize(); global.addEventListener('resize', resize);
    }
    function star(c, r) {
      c.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      c.closePath(); c.fill();
    }
    function tick(now) {
      const s = size(), dt = Math.min(0.05, (now - last) / 1000); last = now;
      c2.clearRect(0, 0, s.W, s.H);
      parts = parts.filter((p) => {
        if (p.delay > 0) { p.delay -= dt; return true; }
        p.age += dt;
        const k = Math.pow(p.drag, dt * 60);
        p.vx *= k; p.vy = p.vy * k + p.g * dt;
        p.x += p.vx * dt + Math.sin(p.age * 3 + p.rot) * p.wob * 30 * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        if (p.age > p.life || p.y > s.H + 100 || p.x < -200 || p.x > s.W + 200 || (p.vy < 0 && p.y < -160 && p.age > 0.5)) return false;
        const f = p.age / p.life;
        c2.save();
        c2.globalAlpha = p.fade && f > 0.65 ? Math.max(0, 1 - (f - 0.65) / 0.35) : 1;
        c2.translate(p.x, p.y); c2.rotate(p.kind === 'emoji' ? Math.sin(p.age * 2 + p.rot) * 0.4 : p.rot);
        c2.fillStyle = p.color; c2.strokeStyle = p.color;
        if (p.kind === 'rect') { c2.scale(1, Math.cos(p.age * 9 + p.rot)); c2.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6); }
        else if (p.kind === 'ribbon') { c2.scale(1, Math.cos(p.age * 5 + p.rot)); c2.fillRect(-p.size * 0.18, -p.size * 1.6, p.size * 0.36, p.size * 3.2); }
        else if (p.kind === 'circle') { c2.beginPath(); c2.arc(0, 0, p.size, 0, 6.283); c2.fill(); }
        else if (p.kind === 'ring') { c2.lineWidth = 2; c2.beginPath(); c2.arc(0, 0, p.size, 0, 6.283); c2.stroke(); }
        else if (p.kind === 'star') star(c2, p.size);
        else { c2.font = p.size + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(p.emoji, 0, 0); }
        c2.restore();
        return true;
      });
      extras = extras.filter((x) => {   // flash doux (3 pulsations max, pas de stroboscope)
        x.t += dt; if (x.t > x.dur) return false;
        c2.save(); c2.globalAlpha = 0.45 * Math.max(0, Math.sin((x.t / x.dur) * Math.PI * 3)); c2.fillStyle = '#fff'; c2.fillRect(0, 0, s.W, s.H); c2.restore();
        return true;
      });
      if (parts.length || extras.length) global.requestAnimationFrame(tick);
      else { running = false; c2.clearRect(0, 0, s.W, s.H); }
    }
    function play(key) {
      const e = E[key]; if (!e) return;
      ensure();
      const s = size();
      if (parts.length < 1500) parts = parts.concat(e.spawn(s.W, s.H));
      if (e.flash) extras.push({ t: 0, dur: e.flash });
      if (!running) { running = true; last = performance.now(); global.requestAnimationFrame(tick); }
    }
    const catalog = () => {
      const g = {};
      Object.keys(E).forEach((k) => { (g[E[k].cat] = g[E[k].cat] || []).push({ key: k, label: E[k].label, icon: E[k].icon, sound: E[k].sound }); });
      return Object.keys(g).map((cat) => ({ cat, items: g[cat] }));
    };
    return { play, catalog, list: E };
  })();

  /* ---- thèmes ---- */
  const THEMES = [
    { k: 'nuit', n: 'Nuit', c: 'linear-gradient(135deg,#1f2b4a,#05070c)' },
    { k: 'stade', n: 'Pelouse', c: 'linear-gradient(135deg,#17703a,#052212)' },
    { k: 'arena', n: 'Arena', c: 'linear-gradient(135deg,#1747c9,#030821)' },
    { k: 'sunset', n: 'Sunset', c: 'linear-gradient(135deg,#2a0a4d,#e8590c)' },
    { k: 'neon', n: 'Néon', c: 'linear-gradient(135deg,#ff2bd6,#0b0220 55%,#00f0ff)' },
    { k: 'or', n: 'Noir & or', c: 'linear-gradient(135deg,#d4af37,#14110a 60%)' },
    { k: 'feu', n: 'Feu', c: 'linear-gradient(135deg,#ff8a2b,#4a0a06)' },
    { k: 'glace', n: 'Glace', c: 'linear-gradient(135deg,#ffffff,#a9cdf7)' },
    { k: 'jour', n: 'Jour', c: 'linear-gradient(135deg,#ffffff,#d9dde5)' },
    { k: 'rose', n: 'Rose', c: 'linear-gradient(135deg,#ff5fb0,#4a0b30)' },
    { k: 'violet', n: 'Violet', c: 'linear-gradient(135deg,#8b5cf6,#1b0b4a)' },
    { k: 'ocean', n: 'Océan', c: 'linear-gradient(135deg,#19d3d8,#064a5c)' },
    { k: 'bordeaux', n: 'Bordeaux', c: 'linear-gradient(135deg,#b3213f,#2a0612)' },
    { k: 'carbone', n: 'Carbone', c: 'linear-gradient(135deg,#ff8a3d,#16181c 60%)' },
    { k: 'oled', n: 'Noir pur', c: 'linear-gradient(135deg,#3ddc97,#000 55%)' },
    { k: 'citron', n: 'Citron', c: 'linear-gradient(135deg,#d4ff3a,#141a00 60%)' },
    { k: 'menthe', n: 'Menthe', c: 'linear-gradient(135deg,#ffffff,#8fe0bd)' },
    { k: 'lavande', n: 'Lavande', c: 'linear-gradient(135deg,#ffffff,#b9a2f7)' },
    { k: 'sable', n: 'Sable', c: 'linear-gradient(135deg,#fffaf0,#e0c48c)' },
  ];
  const setTheme = (k) => { document.documentElement.dataset.theme = THEMES.some((t) => t.k === k) ? k : 'nuit'; };

  /* ---- temps : on se cale sur l'horloge du serveur ---- */
  let offset = 0;
  const now = () => Date.now() + offset;
  const syncTime = (serverNow) => { if (typeof serverNow === 'number') offset = serverNow - Date.now(); };

  const fmt = (sec) => {
    sec = Math.max(0, Math.ceil(sec));
    return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  };

  /* clock = { running, base (s restantes à t0), elapsed (s de jeu cumulées à t0), t0 (ms serveur) } */
  function clockInfo(s, t) {
    t = t == null ? now() : t;
    const c = s.clock;
    const d = c.running ? Math.max(0, (t - c.t0) / 1000) : 0;
    return { rem: Math.max(0, c.base - d), el: c.elapsed + Math.min(d, c.base) };
  }

  const PERIOD_WORDS = {"handball": "MI-TEMPS", "football": "MI-TEMPS", "futsal": "MI-TEMPS", "foot7": "MI-TEMPS", "basket": "QUART-TEMPS", "basket3x3": "MATCH", "rugby": "MI-TEMPS", "rugby7": "MI-TEMPS", "rugby13": "MI-TEMPS", "foot_us": "QUART-TEMPS", "gaelic": "MI-TEMPS", "hurling": "MI-TEMPS", "aussie": "QUART-TEMPS", "hockey": "PÉRIODE", "hockey_gazon": "QUART-TEMPS", "roller_hockey": "MI-TEMPS", "waterpolo": "QUART-TEMPS", "floorball": "PÉRIODE", "lacrosse": "QUART-TEMPS", "netball": "QUART-TEMPS", "korfball": "MI-TEMPS", "ultimate": "MI-TEMPS", "baseball": "MANCHE", "softball": "MANCHE", "kabaddi": "MI-TEMPS", "volley": "SET", "beachvolley": "SET", "badminton": "SET", "tt": "MANCHE", "tennis": "SET", "padel": "SET", "squash": "MANCHE", "pelote": "PARTIE", "sepak": "SET", "boxe": "ROUND", "judo": "COMBAT", "taekwondo": "ROUND", "escrime": "ROUND", "lutte": "PÉRIODE", "mma": "ROUND", "petanque": "PARTIE", "flechettes": "LEG", "chrono": "PÉRIODE"};
  const periodWord = (sport) => PERIOD_WORDS[sport] || 'PÉRIODE';

  function play(kind, state) {
    const k = state && state.sounds && state.sounds[kind];
    if (k) playKey(k);
  }

  function connect(onState, onStatus, role, onViewers, onCmd) {
    const es = new EventSource('/panneau/api/stream' + (role ? '?role=' + role : ''));
    es.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch (_) { return; }
      syncTime(m.now);
      if (onViewers && typeof m.viewers === 'number') onViewers(m.viewers);
      onState(m.state, m);
    };
    if (onCmd) es.addEventListener('cmd', (e) => { try { onCmd(JSON.parse(e.data)); } catch (_) {} });
    if (onViewers) es.addEventListener('viewers', (e) => onViewers(parseInt(e.data, 10) || 0));
    es.onopen = () => onStatus && onStatus(true);
    es.onerror = () => onStatus && onStatus(false);
    return es;
  }

  function qr(el, url, size) {
    el.textContent = '';
    if (global.QRCode) {
      new global.QRCode(el, { text: url, width: size, height: size, colorDark: '#000000', colorLight: '#ffffff', correctLevel: global.QRCode.CorrectLevel.M });
    } else {
      el.textContent = url;
    }
  }

  /* ---- statistiques calculées depuis l'historique ---- */
  const CARD_KEYS = { C_J: 'j', C_R: 'r', C_B: 'b', C_W: 'w' };
  function stats(S) {
    const per = [], sc = { h: {}, a: {} };
    const cards = { h: { j: 0, r: 0, b: 0, w: 0 }, a: { j: 0, r: 0, b: 0, w: 0 } };
    const fouls = { h: 0, a: 0 };
    ((S && S.log) || []).forEach((e) => {
      if (!e || !cards[e.side]) return;
      const p = Math.max(1, e.p || 1) - 1;
      if (e.rawType === 'SCORE') {
        per[p] = per[p] || { h: 0, a: 0 };
        per[p][e.side] += e.val || 0;
        sc[e.side][e.player] = (sc[e.side][e.player] || 0) + (e.val || 0);
      } else if (CARD_KEYS[e.rawType]) cards[e.side][CARD_KEYS[e.rawType]]++;
    });
    for (let i = 0; i < (S ? S.period : 0); i++) per[i] = per[i] || { h: 0, a: 0 };
    const cur = per[(S ? S.period : 1) - 1] || { h: 0, a: 0 };
    const sets = { h: 0, a: 0 };
    const done = S ? (S.finished ? S.period : S.period - 1) : 0;
    for (let i = 0; i < done; i++) { const q = per[i] || { h: 0, a: 0 }; if (q.h > q.a) sets.h++; else if (q.a > q.h) sets.a++; }
    const list = { h: [], a: [] }, best = { h: null, a: null };
    ['h', 'a'].forEach((s) => {
      list[s] = Object.keys(sc[s]).map((n) => [n, sc[s][n]]).sort((x, y) => y[1] - x[1]);
      if (list[s].length && list[s][0][1] > 0) best[s] = { name: list[s][0][0], pts: list[s][0][1] };
    });
    return { per, cur, sets, scorers: list, best, cards, fouls };
  }
  const shortWord = (w) => ({ 'MI-TEMPS': 'MT', 'QUART-TEMPS': 'QT', SET: 'S', MANCHE: 'M', 'PÉRIODE': 'P', ROUND: 'R', PARTIE: 'P', COMBAT: 'C', LEG: 'L', MATCH: 'M' }[w] || String(w).slice(0, 1));

  const standings = (tour) => (global.Tour ? global.Tour.standings(tour) : []);

  /* résumé de fin de match : image à partager */
  function summaryCanvas(S, votes) {
    const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), st = stats(S);
    const cs = getComputedStyle(document.documentElement);
    const col = (v, d) => (cs.getPropertyValue(v).trim() || d);
    const th = S.teams.h.color || '#007bff', ta = S.teams.a.color || '#dc3545';
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0b1020'); g.addColorStop(1, '#1a1030');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    [[th, 0], [ta, W]].forEach(([k, x]) => { const r = c.createRadialGradient(x, 0, 0, x, 0, 760); r.addColorStop(0, k + '88'); r.addColorStop(1, '#0000'); c.fillStyle = r; c.fillRect(0, 0, W, H); });
    c.textAlign = 'center'; c.fillStyle = '#fff';
    c.font = '800 54px Barlow Condensed, Arial Narrow, sans-serif'; c.fillText('FIN DU MATCH', W / 2, 110);
    c.font = '600 34px Inter, Arial, sans-serif'; c.fillStyle = '#ffffffaa'; c.fillText((S.sportLabel || '').toUpperCase(), W / 2, 160);
    const sh = S.setMode ? st.sets.h : S.score.h, sa = S.setMode ? st.sets.a : S.score.a;
    c.fillStyle = '#fff'; c.font = '700 70px Barlow Condensed, Arial Narrow, sans-serif';
    const nm = (t, mx) => { let s = t.toUpperCase(); while (c.measureText(s).width > mx && s.length > 3) s = s.slice(0, -2); return s; };
    c.textAlign = 'center'; c.fillStyle = th; c.fillText(nm(S.teams.h.name, 420), 270, 330); c.fillStyle = ta; c.fillText(nm(S.teams.a.name, 420), 810, 330);
    c.fillStyle = '#fff'; c.font = '800 300px Barlow Condensed, Arial Narrow, sans-serif';
    c.fillText(String(sh), 270, 600); c.fillText(String(sa), 810, 600);
    c.font = '700 120px Barlow Condensed, Arial Narrow, sans-serif'; c.fillStyle = '#ffffff88'; c.fillText('-', W / 2, 560);
    let y = 690;
    c.font = '600 34px Inter, Arial, sans-serif'; c.fillStyle = '#ffffffcc';
    if (S.so) { c.fillText('Tirs au but : ' + S.so.h.reduce((x, v) => x + v, 0) + ' - ' + S.so.a.reduce((x, v) => x + v, 0), W / 2, y); y += 52; }
    if (S.periodCount > 1 && st.per.length) {
      const w = shortWord(periodWord(S.sport));
      c.fillText(st.per.map((q, i) => w + (i + 1) + ' ' + q.h + '-' + q.a).join('   '), W / 2, y); y += 70;
    }
    c.textAlign = 'left';
    ['h', 'a'].forEach((s, i) => {
      const x = i ? 580 : 70; let yy = y;
      c.fillStyle = i ? ta : th; c.font = '700 36px Inter, Arial, sans-serif'; c.fillText('⚽ Buteurs', x, yy); yy += 52;
      c.fillStyle = '#fff'; c.font = '500 32px Inter, Arial, sans-serif';
      st.scorers[s].slice(0, 7).forEach((r) => { c.fillText(r[0].slice(0, 20) + '  ×' + r[1], x, yy); yy += 46; });
      if (!st.scorers[s].length) { c.fillStyle = '#ffffff66'; c.fillText('—', x, yy); yy += 46; }
      const k = st.cards[s]; const cl = (k.j ? '🟨' + k.j + ' ' : '') + (k.r ? '🟥' + k.r + ' ' : '') + (k.b ? '🟦' + k.b : '');
      if (cl) { c.fillStyle = '#ffffffcc'; c.fillText(cl, x, Math.max(yy, y + 52 + 7 * 46 - 20)); }
    });
    const bs = st.best.h && st.best.a ? (st.best.h.pts >= st.best.a.pts ? st.best.h : st.best.a) : (st.best.h || st.best.a);
    c.textAlign = 'center';
    if (bs) { c.fillStyle = '#ffd23f'; c.font = '800 44px Inter, Arial, sans-serif'; c.fillText('⭐ Meilleur marqueur : ' + bs.name + ' (' + bs.pts + ')', W / 2, 1230); }
    c.fillStyle = '#ffffff77'; c.font = '600 30px Inter, Arial, sans-serif'; c.fillText('Arena Live · ' + new Date().toLocaleDateString('fr-FR'), W / 2, 1300);
    return cv;
  }

  /* ===================== TOURNOI : panneaux partagés (écran de projection + téléphones) ===================== */
  const nameOf = (state) => (state.tour && state.tour.name) || 'Tournoi';
  function liveScore(state, m) { // score affiché d'un match : le panneau principal si c'est le match en cours
    const t = state.tour;
    if (t && t.cur === m.id && state.score && state.teams) {
      const st = state.setMode ? stats(state).sets : state.score, hIsH = state.teams.h.name === m.h;
      return hIsH ? [st.h, st.a] : [st.a, st.h];
    }
    return [m.sh, m.sa];
  }
  const isLiveM = (state, m) => !m.done && (m.live || (state.tour && state.tour.cur === m.id));
  const scoreTxt = (m, sc) => sc[0] + ' – ' + sc[1] + (m.done && m.tab && sc[0] === sc[1] ? ' (' + m.tab[0] + '-' + m.tab[1] + ')' : '');
  function favCls(ctx, name) { return ctx && ctx.follow && ctx.follow === name ? ' fav' : ''; }

  function tpTable(state, ctx) {
    const t = state.tour, w = mk('div', 'tp');
    if (t.format === 'ko' || t.format === 'double') return tpBracket(state, ctx);
    w.appendChild(mk('div', 'ov-title', t.format === 'groups' ? '🏆 LES POULES' : t.format === 'swiss' ? '🏆 CLASSEMENT · SUISSE' : '🏆 CLASSEMENT'));
    const hot = new Set(); t.matches.forEach((m) => { if (isLiveM(state, m)) { hot.add(m.h); hot.add(m.a); } });
    const fair = (t.tiebreak || []).indexOf('fair') >= 0;
    const table = (rows, adv, small) => {
      const tb = mk('table', 'ov-tb' + (small ? ' sm' : ''));
      const head = mk('tr');
      (small ? ['#', 'Équipe', 'J', '+/-', 'Pts'] : ['#', 'Équipe', 'J', 'V', 'N', 'D', '+/-', 'Pts'].concat(fair ? ['FP'] : [])).forEach((h) => head.appendChild(mk('th', '', h)));
      tb.appendChild(head);
      rows.forEach((r, i) => {
        const tr = mk('tr', (hot.has(r.team) ? 'live ' : '') + (adv && i < adv ? 'q ' : '') + favCls(ctx, r.team).trim());
        const d = (r.bp - r.bc > 0 ? '+' : '') + (r.bp - r.bc);
        (small ? [i + 1, r.team, r.j, d, r.pts] : [i + 1, r.team, r.j, r.v, r.n, r.d, d, r.pts].concat(fair ? [r.fp] : [])).forEach((v, k, a) => tr.appendChild(mk('td', k === 1 ? 'tn' : k === (small ? 4 : 7) ? 'tp' : '', v)));
        tb.appendChild(tr);
      });
      return tb;
    };
    if (t.format === 'groups') {
      const g = mk('div', 'tp-groups');
      Object.keys(t.groups).forEach((k) => { const b = mk('div', 'tp-g'); b.appendChild(mk('div', 'tp-gt', 'POULE ' + k)); b.appendChild(table(Tour.standings(t, { grp: k }), t.adv, true)); g.appendChild(b); });
      w.appendChild(g);
      w.appendChild(mk('div', 'ov-line', '✅ Les ' + t.adv + ' premiers de chaque poule se qualifient'));
    } else { const fit = mk('div', 'br-fit'), inn = mk('div', 'br-in'); fit.dataset.max = '1'; inn.appendChild(table(Tour.standings(t), 0, false)); fit.appendChild(inn); w.appendChild(fit); }
    return w;
  }

  function bMatch(state, m, ctx) {
    const t = state.tour, sc = liveScore(state, m), liveM = isLiveM(state, m);
    const box = mk('div', 'bm' + (liveM ? ' cur' : '') + (m.done ? ' done' : '') + (m.bye ? ' bye' : ''));
    const w = Tour.winnerSide(m);
    [['h', m.h], ['a', m.a]].forEach(([s, n], i) => {
      const r = mk('div', 'bm-r' + (w === s ? ' w' : '') + (n ? '' : ' tbd') + favCls(ctx, n));
      r.appendChild(mk('span', 'bm-t', n || (m.bye ? 'exempt' : '…')));
      const val = m.bye ? '' : (m.done || liveM ? String(sc[i]) + (m.done && m.tab && sc[0] === sc[1] ? ' (' + m.tab[i] + ')' : '') : '');
      r.appendChild(mk('b', 'bm-s', val));
      box.appendChild(r);
    });
    if (!m.done && m.slot != null && !liveM) box.appendChild(mk('div', 'bm-time', Tour.timeOf(t, m) + (t.fields > 1 && m.field != null ? ' · ' + Tour.fieldName(t, m.field) : '')));
    return box;
  }
  function tpBracket(state, ctx) {
    const t = state.tour, br = Tour.bracket(t), w = mk('div', 'tp');
    w.appendChild(mk('div', 'ov-title', '🏆 ' + (t.format === 'double' ? 'DOUBLE ÉLIMINATION' : t.format === 'groups' ? 'PHASE FINALE' : 'TABLEAU')));
    const fit = mk('div', 'br-fit'), inn = mk('div', 'br-in');
    br.rows.forEach((row, ri) => {
      const blk = mk('div', 'br-blk');
      if (br.kind === 'double') blk.appendChild(mk('div', 'br-lbl', row.label.toUpperCase()));
      const cols = mk('div', 'br-cols');
      row.cols.forEach((c) => {
        const col = mk('div', 'br-col'); col.appendChild(mk('div', 'br-ct', c.title));
        const ms = mk('div', 'br-ms'); c.matches.forEach((m) => ms.appendChild(bMatch(state, m, ctx))); col.appendChild(ms); cols.appendChild(col);
      });
      if (ri === 0 && br.finals.length) { // finale(s) : petite finale (élimination) ou grande finale (double)
        const col = mk('div', 'br-col'); col.appendChild(mk('div', 'br-ct', br.kind === 'double' ? 'Finale' : '3e place'));
        const ms = mk('div', 'br-ms'); br.finals.forEach((m) => { const b = bMatch(state, m, ctx); if (br.kind === 'double') b.classList.add('gf'); ms.appendChild(b); }); col.appendChild(ms); cols.appendChild(col);
      }
      blk.appendChild(cols); inn.appendChild(blk);
    });
    fit.appendChild(inn); w.appendChild(fit);
    return w;
  }

  function nextLine(state, m, ctx) {
    const t = state.tour, r = mk('div', 'tp-row' + (isLiveM(state, m) ? ' live' : '') + favCls(ctx, m.h) + favCls(ctx, m.a));
    r.appendChild(mk('span', 'tp-time', isLiveM(state, m) ? '🔴' : (Tour.timeOf(t, m) || '·')));
    r.appendChild(mk('span', 'tp-vs', (m.h || '…') + '  vs  ' + (m.a || '…')));
    r.appendChild(mk('span', 'tp-f', t.fields > 1 && m.field != null ? Tour.fieldName(t, m.field) : (m.name || '')));
    return r;
  }
  function tpNext(state, ctx) {
    const t = state.tour, w = mk('div', 'tp');
    w.appendChild(mk('div', 'ov-title', '📅 PROCHAINS MATCHS'));
    if (t.fields > 1) {
      const g = mk('div', 'tp-fields');
      Tour.fieldsView(t).forEach((fv) => {
        const c = mk('div', 'tp-fcard'); c.appendChild(mk('div', 'tp-fn', fv.name));
        if (fv.live) { const sc = liveScore(state, fv.live); c.appendChild(mk('div', 'tp-fl', '🔴 ' + fv.live.h + '  ' + sc[0] + ' – ' + sc[1] + '  ' + fv.live.a)); }
        if (fv.next) c.appendChild(mk('div', 'tp-fx', (fv.live ? 'Ensuite · ' : 'À ') + Tour.timeOf(t, fv.next) + '  ' + (fv.next.h || '…') + ' vs ' + (fv.next.a || '…')));
        if (!fv.live && !fv.next) c.appendChild(mk('div', 'tp-fx', 'Terminé'));
        g.appendChild(c);
      });
      w.appendChild(g);
    }
    const q = Tour.queue(t).slice(0, t.fields > 1 ? 6 : 8);
    const l = mk('div', 'tp-list');
    q.forEach((m) => l.appendChild(nextLine(state, m, ctx)));
    if (!q.length) l.appendChild(mk('div', 'ov-line', 'Plus aucun match à jouer'));
    w.appendChild(l);
    return w;
  }
  function tpRecent(state, ctx) {
    const t = state.tour, w = mk('div', 'tp');
    w.appendChild(mk('div', 'ov-title', '✅ DERNIERS RÉSULTATS'));
    const l = mk('div', 'tp-list');
    Tour.recent(t, 8).forEach((m) => {
      const wn = Tour.winnerSide(m), r = mk('div', 'tp-row' + favCls(ctx, m.h) + favCls(ctx, m.a));
      r.appendChild(mk('span', 'tp-t' + (wn === 'h' ? ' w' : ''), m.h));
      r.appendChild(mk('b', 'tp-sc', scoreTxt(m, [m.sh, m.sa])));
      r.appendChild(mk('span', 'tp-t r' + (wn === 'a' ? ' w' : ''), m.a));
      l.appendChild(r);
    });
    if (!l.children.length) l.appendChild(mk('div', 'ov-line', 'Aucun match terminé pour le moment'));
    w.appendChild(l);
    return w;
  }
  function tpPodium(state) {
    const t = state.tour, w = mk('div', 'tp podium'), pd = Tour.podium(t);
    w.appendChild(mk('div', 'ov-title', '🏆 ' + (pd.complete ? 'LE PODIUM' : 'PODIUM PROVISOIRE')));
    let pl = pd.places;
    if (!pl.length && t.format !== 'ko' && t.format !== 'double') pl = Tour.standings(t).slice(0, 3).map((r, i) => ({ rank: i + 1, team: r.team }));
    if (!pl.length) { w.appendChild(mk('div', 'ov-line', 'Le tournoi est en cours')); return w; }
    if (pd.complete) w.appendChild(mk('div', 'pod-champ', '🏆 ' + pl[0].team));
    const bars = mk('div', 'pod-bars');
    [2, 1, 3].forEach((rk) => {
      const who = pl.filter((p) => p.rank === rk); if (!who.length) return;
      const b = mk('div', 'pod-b r' + rk);
      b.appendChild(mk('div', 'pod-n', who.map((x) => x.team).join(' / ')));
      b.appendChild(mk('div', 'pod-s', rk === 1 ? '🥇' : rk === 2 ? '🥈' : '🥉'));
      bars.appendChild(b);
    });
    w.appendChild(bars);
    return w;
  }
  function tpTeam(state, ctx) {
    const t = state.tour, w = mk('div', 'tp'), team = ctx && ctx.follow;
    w.appendChild(mk('div', 'ov-title', '⭐ ' + (team || 'MON ÉQUIPE')));
    if (!team) { w.appendChild(mk('div', 'ov-line', 'Choisissez l’équipe à suivre :')); const g = mk('div', 'tp-pick'); t.teams.forEach((n) => { const b = mk('button', 'tp-pb', n); b.onclick = () => ctx.setFollow(n); g.appendChild(b); }); w.appendChild(g); return w; }
    const st = Tour.standings(t), pos = st.findIndex((r) => r.team === team);
    if (pos >= 0) { const r = st[pos]; w.appendChild(mk('div', 'ov-line', pos + 1 + 'e · ' + r.pts + ' pts · ' + r.j + ' match' + (r.j > 1 ? 's' : '') + ' · ' + (r.bp - r.bc >= 0 ? '+' : '') + (r.bp - r.bc))); }
    const l = mk('div', 'tp-list');
    Tour.teamMatches(t, team).forEach((m) => {
      const r = mk('div', 'tp-row' + (isLiveM(state, m) ? ' live' : ''));
      const opp = m.h === team ? m.a : m.h, sc = liveScore(state, m), mine = m.h === team ? 0 : 1;
      r.appendChild(mk('span', 'tp-time', m.done ? (sc[mine] > sc[1 - mine] ? '✅' : sc[mine] < sc[1 - mine] ? '❌' : (Tour.winnerSide(m) ? (Tour.winnerSide(m) === (mine ? 'a' : 'h') ? '✅' : '❌') : '➖')) : isLiveM(state, m) ? '🔴' : (Tour.timeOf(t, m) || '·')));
      r.appendChild(mk('span', 'tp-vs', 'vs ' + (opp || '…') + (m.name ? '  ·  ' + m.name : '')));
      r.appendChild(mk('b', 'tp-f', m.done || isLiveM(state, m) ? scoreTxt(m, sc) : (t.fields > 1 && m.field != null ? Tour.fieldName(t, m.field) : '')));
      l.appendChild(r);
    });
    w.appendChild(l);
    const ch = mk('button', 'ov-btn', 'Changer d’équipe'); ch.onclick = () => ctx.setFollow(null); w.appendChild(ch);
    return w;
  }
  function tpPronos(state, ctx) {
    const t = state.tour, w = mk('div', 'tp'), P = ctx.preds || { board: [], counts: {}, players: 0 }, on = t.pred && t.pred.on;
    w.appendChild(mk('div', 'ov-title', '🎯 PRONOSTICS'));
    const playable = !ctx.readonly && on;
    if (playable) {
      const nm = mk('input', 'tp-name'); nm.placeholder = 'Votre pseudo'; nm.maxLength = 16; nm.value = ctx.pname || ''; nm.onchange = () => ctx.setName(nm.value);
      w.appendChild(nm);
    }
    const list = mk('div', 'tp-list');
    Tour.queue(t).filter((m) => m.h && m.a && !isLiveM(state, m)).slice(0, ctx.readonly ? 4 : 8).forEach((m) => {
      const c = P.counts[m.id] || [0, 0, 0], tot = c[0] + c[1] + c[2], pct = (i) => (tot ? Math.round(c[i] * 100 / tot) : 0), mine = (ctx.picks || {})[m.id];
      const row = mk('div', 'pr-m'); row.appendChild(mk('div', 'pr-mt', (Tour.timeOf(t, m) ? Tour.timeOf(t, m) + ' · ' : '') + (t.fields > 1 && m.field != null ? Tour.fieldName(t, m.field) : (m.name || ''))));
      const opts = mk('div', 'pr-opts');
      [['h', m.h, 0], ['d', 'Nul', 1], ['a', m.a, 2]].forEach(([k, label, i]) => {
        if (k === 'd' && m.nd) return;
        const b = mk(playable ? 'button' : 'div', 'pr-o' + (mine === k ? ' mine' : ''));
        b.appendChild(mk('span', 'pr-ol', label)); b.appendChild(mk('b', 'pr-op', tot ? pct(i) + '%' : '–'));
        if (playable) b.onclick = () => ctx.pick(m.id, k);
        opts.appendChild(b);
      });
      row.appendChild(opts); list.appendChild(row);
    });
    if (!list.children.length) list.appendChild(mk('div', 'ov-line', 'Aucun match à pronostiquer pour le moment'));
    w.appendChild(list);
    if (P.board.length) {
      w.appendChild(mk('div', 'ov-sub', '🏅 CLASSEMENT DES PRONOSTIQUEURS · ' + (P.players || P.board.length) + ' joueur' + ((P.players || 2) > 1 ? 's' : '')));
      const bl = mk('div', 'tp-list');
      P.board.slice(0, ctx.readonly ? 5 : 10).forEach((b, i) => { const r = mk('div', 'tp-row' + (ctx.pname && b.n === ctx.pname ? ' live' : '')); r.appendChild(mk('span', 'tp-time', i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1)); r.appendChild(mk('span', 'tp-vs', b.n)); r.appendChild(mk('b', 'tp-f', b.p + ' pts · ' + b.c + '/' + b.t)); bl.appendChild(r); });
      w.appendChild(bl);
    }
    return w;
  }
  const tpBuild = (view, state, ctx) => view === 'table' ? tpTable(state, ctx) : view === 'bracket' ? tpBracket(state, ctx) : view === 'next' ? tpNext(state, ctx)
    : view === 'recent' ? tpRecent(state, ctx) : view === 'podium' ? tpPodium(state, ctx) : view === 'team' ? tpTeam(state, ctx) : view === 'pronos' ? tpPronos(state, ctx) : tpTable(state, ctx);
  function fitAll(root) {
    root.querySelectorAll('.br-fit').forEach((f) => {
      const inn = f.firstElementChild; if (!inn) return;
      inn.style.transform = ''; const sw = inn.scrollWidth, sh = inn.scrollHeight, cw = f.clientWidth, ch = f.clientHeight;
      if (!sw || !sh || !cw || !ch) return;
      const k = Math.min(cw / sw, ch / sh, f.dataset.max ? 1 : 1.6);
      inn.style.transformOrigin = 'top center'; inn.style.transform = 'scale(' + k + ')';
      f.style.height = Math.min(ch, Math.ceil(sh * k)) + 'px';
    });
  }
  // vues tournantes de l'écran géant
  function screenViews(t) {
    const v = [];
    if (t.format === 'ko' || t.format === 'double') v.push('bracket'); else v.push('table');
    if (t.format === 'groups') v.push('bracket');
    v.push('next', 'recent'); if (t.pred && (t.pred.on || t.pred.show)) v.push('pronos');
    return v;
  }
  function screenView(state) {
    const ts = state.tour && state.tour.screen; if (!ts) return null;
    if (ts.mode && ts.mode !== 'auto') return ts.mode;
    const vs = screenViews(state.tour), sec = Math.max(4, ts.sec || 10);
    return vs[Math.floor(Math.max(0, now() - (ts.t0 || 0)) / (sec * 1000)) % vs.length];
  }

  /* carte du tournoi à partager (image) */
  function tourCanvas(state) {
    const t = state.tour, W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), pd = Tour.podium(t), st = Tour.stats(t);
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0b1020'); g.addColorStop(1, '#1a1030'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const r = c.createRadialGradient(W / 2, 0, 0, W / 2, 0, 800); r.addColorStop(0, '#ffd23f55'); r.addColorStop(1, '#0000'); c.fillStyle = r; c.fillRect(0, 0, W, H);
    const fit = (s, mx) => { s = String(s); while (c.measureText(s).width > mx && s.length > 3) s = s.slice(0, -2); return s; };
    c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '800 70px Barlow Condensed, Arial Narrow, sans-serif'; c.fillText(fit(nameOf(state).toUpperCase(), 960), W / 2, 110);
    c.font = '600 32px Inter, Arial, sans-serif'; c.fillStyle = '#ffffffaa'; c.fillText(Tour.FORMATS[t.format] + ' · ' + t.teams.length + ' équipes', W / 2, 160);
    let y = 230;
    if (pd.complete) {
      c.fillStyle = '#ffd23f'; c.font = '800 54px Barlow Condensed, Arial Narrow, sans-serif'; c.fillText('🏆 CHAMPION', W / 2, y); y += 90;
      c.fillStyle = '#fff'; c.font = '800 110px Barlow Condensed, Arial Narrow, sans-serif'; c.fillText(fit(pd.places[0].team.toUpperCase(), 980), W / 2, y); y += 70;
      c.font = '600 40px Inter, Arial, sans-serif'; c.fillStyle = '#ffffffcc';
      pd.places.slice(1).forEach((p) => { c.fillText((p.rank === 2 ? '🥈 ' : '🥉 ') + fit(p.team, 800), W / 2, y); y += 56; });
    } else { c.fillStyle = '#ffd23f'; c.font = '800 54px Barlow Condensed, Arial Narrow, sans-serif'; c.fillText('TOURNOI EN COURS', W / 2, y); y += 70; }
    y += 30;
    const rows = Tour.standings(t);
    c.textAlign = 'left';
    if (rows.length && t.format !== 'groups') {
      c.fillStyle = '#ffffff66'; c.font = '700 26px Inter, Arial, sans-serif'; c.fillText('CLASSEMENT', 70, y); y += 20;
      rows.slice(0, 10).forEach((q, i) => {
        y += 52; c.fillStyle = i < 3 ? '#ffd23f' : '#fff'; c.font = '700 36px Inter, Arial, sans-serif'; c.fillText((i + 1) + '.', 70, y);
        c.font = '600 36px Inter, Arial, sans-serif'; c.fillStyle = '#fff'; c.fillText(fit(q.team, 560), 140, y);
        c.textAlign = 'right'; c.fillStyle = '#ffffffaa'; c.fillText(q.j + ' j', 800, y); c.fillStyle = '#ffd23f'; c.font = '800 38px Inter, Arial, sans-serif'; c.fillText(q.pts + ' pts', 1010, y); c.textAlign = 'left';
      });
      y += 20;
    } else {
      c.fillStyle = '#ffffff66'; c.font = '700 26px Inter, Arial, sans-serif'; c.fillText('DERNIERS RÉSULTATS', 70, y); y += 20;
      Tour.recent(t, 10).forEach((m) => { y += 52; c.fillStyle = '#fff'; c.font = '600 34px Inter, Arial, sans-serif'; c.textAlign = 'left'; c.fillText(fit(m.h + '  ' + m.sh + ' – ' + m.sa + '  ' + m.a, 940), 70, y); });
      y += 20;
    }
    c.textAlign = 'center'; c.fillStyle = '#ffffffcc'; c.font = '600 34px Inter, Arial, sans-serif';
    const lines = [st.played + '/' + st.total + ' matchs · ' + st.goals + ' buts · ' + st.avg + ' par match'];
    if (st.bestAttack) lines.push('⚔️ Meilleure attaque : ' + st.bestAttack.team + ' (' + st.bestAttack.n + ')');
    if (st.bestDefense) lines.push('🛡️ Meilleure défense : ' + st.bestDefense.team + ' (' + st.bestDefense.n + ')');
    lines.forEach((l, i) => c.fillText(fit(l, 980), W / 2, Math.max(y + 60, 1170) + i * 46 - (lines.length > 2 ? 40 : 0)));
    c.fillStyle = '#ffffff77'; c.font = '600 28px Inter, Arial, sans-serif'; c.fillText('Arena Live · ' + new Date().toLocaleDateString('fr-FR'), W / 2, 1315);
    return cv;
  }

  /* ---- tableau d'affichage (spectateurs + écran de projection) ---- */
  const TEAM_HTML = (s) => `<div class="b-team" data-side="${s}"><img class="b-logo" alt=""><div class="b-name"></div><div class="b-poss"></div><div class="b-score">0</div><div class="b-sets"></div><div class="b-so"></div><div class="b-tm"></div><div class="b-fouls"></div><div class="b-stats"></div><div class="b-excl"></div></div>`;
  const TEMPLATE = `
  <div class="board">
    <div class="b-top"><span class="b-sport"></span><span class="b-period"></span><span class="b-status"></span></div>
    <div class="b-clock"><span class="b-ct">--:--</span><span class="b-add"></span><span class="b-viewers"></span></div>
    <div class="b-teams">
      ${TEAM_HTML('h')}
      <div class="b-vs">VS</div>
      ${TEAM_HTML('a')}
    </div>
    <div class="b-pscores"></div>
    <div class="b-spons"></div>
    <div class="b-banner"><div><div class="b-banner-title"></div><div class="b-banner-sub"></div></div></div>
    <div class="b-poll"></div>
    <div class="b-ov"><div class="b-ov-in"></div></div>
    <button class="b-tbtn" type="button">🏅 Tournoi</button>
    <div class="b-sheet"><div class="sh-head"><div class="sh-tabs"></div><button class="sh-x" type="button">✕</button></div><div class="sh-body"></div></div>
  </div>
  <div class="toasts"></div>
  <div class="celebrate"><div class="cel-big"></div><div class="cel-sub"></div></div>`;

  const mk = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text !== undefined) d.textContent = text; return d; };
  const tid = () => { try { let t = localStorage.getItem('arena_tid'); if (!t) { t = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('arena_tid', t); } return t; } catch (_) { return 'x' + Math.random().toString(36).slice(2); } };

  function mountBoard(root, opts) {
    opts = opts || {};
    const kind = opts.kind || 'phone';
    root.innerHTML = TEMPLATE;
    const q = (s) => root.querySelector(s);
    const el = {
      sport: q('.b-sport'), period: q('.b-period'), status: q('.b-status'), clock: q('.b-ct'), clockBox: q('.b-clock'),
      add: q('.b-add'), viewers: q('.b-viewers'), pscores: q('.b-pscores'), spons: q('.b-spons'),
      banner: q('.b-banner'), poll: q('.b-poll'), ov: q('.b-ov'), ovIn: q('.b-ov-in'), tbtn: q('.b-tbtn'), sheet: q('.b-sheet'), shTabs: q('.sh-tabs'), shBody: q('.sh-body'),
      bt: q('.b-banner-title'), bs: q('.b-banner-sub'), toasts: q('.toasts'), cel: q('.celebrate'),
      celBig: q('.cel-big'), celSub: q('.cel-sub'),
    };
    let predsNow = null, sheetOpen = false, sheetTab = 'main', tourSig = '', followName = null, fSnap = null, fNotified = {}, fScore = null, pname = '', picks = {};
    let hiddenPoll = null, S = null, lastEvt, exNodes = [], votesNow = null, viewersN = 0, ovTimed = null, ovPersist = null, sponsIdx = -1, sponsKey = '';
    const prevScore = { h: null, a: null };

    function toast(text, color) {
      const d = document.createElement('div');
      d.className = 'toast';
      d.textContent = text;
      if (color) d.style.borderColor = color;
      el.toasts.appendChild(d);
      setTimeout(() => d.remove(), 3000);
    }

    let celTimer = null;
    function celebrate(big, sub, color, textColor) {
      el.celBig.textContent = big; el.celSub.textContent = sub || '';
      el.celBig.style.color = textColor || ''; el.celSub.style.color = textColor || '';
      const n = String(big).length;
      el.celBig.style.fontSize = n > 16 ? 'clamp(2.2rem, 10vw, 6.5rem)' : n > 9 ? 'clamp(3rem, 14vw, 9rem)' : '';
      el.cel.style.setProperty('--cel', color || 'var(--accent)');
      el.cel.classList.remove('on'); void el.cel.offsetWidth; el.cel.classList.add('on');
      clearTimeout(celTimer); celTimer = setTimeout(() => el.cel.classList.remove('on'), 2700);
    }

    /* ----- panneaux plein cadre : compos, classement, résumé ----- */
    function ovLineup(state) {
      const wrap = mk('div', 'ov-lineup');
      wrap.appendChild(mk('div', 'ov-title', '📋 COMPOSITIONS'));
      const cols = mk('div', 'ov-cols');
      ['h', 'a'].forEach((s) => {
        const t = state.teams[s], col = mk('div', 'ov-col'); col.style.setProperty('--team', t.color);
        col.appendChild(mk('div', 'ov-team', t.name));
        const roster = t.roster && t.roster.length ? t.roster : (t.players || []).map((p) => ({ name: p }));
        const starters = roster.filter((r) => !r.r), subs = roster.filter((r) => r.r);
        const line = (r, small) => {
          const li = mk('div', 'ov-p'); if (r.n) li.appendChild(mk('b', '', r.n));
          li.appendChild(mk('span', '', r.name + (r.c ? ' ©' : '') + (r.g ? ' 🧤' : '')));
          if (r.pos && !(r.g && r.pos === 'Gardien')) li.appendChild(mk('em', 'ov-pos', r.pos));
          return li;
        };
        const ul = mk('div', 'ov-list');
        starters.forEach((r) => ul.appendChild(line(r)));
        col.appendChild(ul);
        if (subs.length) {
          col.appendChild(mk('div', 'ov-sub', 'REMPLAÇANTS'));
          const us = mk('div', 'ov-list small');
          subs.forEach((r) => us.appendChild(line(r)));
          col.appendChild(us);
        }
        if (t.staff && t.staff.length) {
          col.appendChild(mk('div', 'ov-sub', 'STAFF'));
          const sf = mk('div', 'ov-list small');
          t.staff.forEach((q) => { const li = mk('div', 'ov-p'); li.appendChild(mk('em', 'ov-pos', q.role)); li.appendChild(mk('span', '', q.name)); sf.appendChild(li); });
          col.appendChild(sf);
        }
        cols.appendChild(col);
      });
      wrap.appendChild(cols);
      return wrap;
    }
    function ctxFor(readonly) { return { kind, readonly, follow: kind === 'phone' ? followName : null, preds: predsNow, picks, pname, setFollow, pick: doPick, setName }; }
    function ovTable(state) { // classement / tableau demandé par l'animateur (affichage temporaire)
      const t = state.tour; const w = mk('div', 'tp');
      if (!t) return w;
      return tpBuild(t.format === 'ko' || t.format === 'double' ? 'bracket' : 'table', state, ctxFor(true));
    }
    function ovTourScreen(state) {
      const v = screenView(state); tourSig = v + '|' + (state.tour.screen.t0 || 0);
      return tpBuild(v, state, ctxFor(true));
    }
    function ovSummary(state) {
      const st = stats(state), wrap = mk('div', 'ov-sum');
      wrap.appendChild(mk('div', 'ov-title', '🏁 FIN DU MATCH'));
      const sc = mk('div', 'ov-sc');
      const sh = state.setMode ? st.sets.h : state.score.h, sa = state.setMode ? st.sets.a : state.score.a;
      const a = mk('div', 'ov-st'); a.style.color = state.teams.h.color; a.textContent = state.teams.h.name;
      const b = mk('div', 'ov-st'); b.style.color = state.teams.a.color; b.textContent = state.teams.a.name;
      sc.append(a, mk('div', 'ov-big', sh + ' - ' + sa), b);
      wrap.appendChild(sc);
      if (state.so) wrap.appendChild(mk('div', 'ov-line', '🥅 Tirs au but : ' + state.so.h.reduce((x, v) => x + v, 0) + ' - ' + state.so.a.reduce((x, v) => x + v, 0)));
      if (state.periodCount > 1 && st.per.length > 1) { const w = shortWord(periodWord(state.sport)); wrap.appendChild(mk('div', 'ov-line', st.per.map((p, i) => w + (i + 1) + ' ' + p.h + '-' + p.a).join('  ·  '))); }
      const cols = mk('div', 'ov-cols');
      ['h', 'a'].forEach((s) => {
        const col = mk('div', 'ov-col'); col.style.setProperty('--team', state.teams[s].color);
        col.appendChild(mk('div', 'ov-sub', '⚽ BUTEURS'));
        st.scorers[s].slice(0, 6).forEach((r) => col.appendChild(mk('div', 'ov-p2', r[0] + '  ×' + r[1])));
        if (!st.scorers[s].length) col.appendChild(mk('div', 'ov-p2', '—'));
        const k = st.cards[s]; const t = (k.j ? '🟨' + k.j + ' ' : '') + (k.r ? '🟥' + k.r + ' ' : '') + (k.b ? '🟦' + k.b : '');
        if (t) col.appendChild(mk('div', 'ov-p2', t));
        cols.appendChild(col);
      });
      wrap.appendChild(cols);
      if (kind === 'phone') {
        const btn = mk('button', 'ov-btn', '📸 Enregistrer la carte du match');
        btn.onclick = () => {
          const cv = summaryCanvas(state);
          cv.toBlob((bl) => {
            const f = new File([bl], 'resume-match.png', { type: 'image/png' });
            if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: 'Résumé du match' }).catch(() => {});
            else { const a2 = document.createElement('a'); a2.href = URL.createObjectURL(bl); a2.download = 'resume-match.png'; a2.click(); }
          });
        };
        wrap.appendChild(btn);
      }
      return wrap;
    }
    function pollEntries(state) {
      const out = [];
      (state.pollHist || []).forEach((h) => out.push({ id: h.id, q: h.q, opts: h.opts, counts: h.counts || [] }));
      const p = state.poll;
      if (p) {
        const live = votesNow && votesNow.id === p.id ? votesNow.counts : null;
        const i = out.findIndex((e) => e.id === p.id);
        if (i >= 0) { if (live) out[i].counts = live; }
        else out.push({ id: p.id, q: p.q, opts: p.opts, counts: live || [] });
      }
      return out;
    }
    function ovPollRes(state) {
      const v = state.pollView || { ids: [], mode: 'all' };
      const ents = pollEntries(state).filter((e) => v.ids.indexOf(e.id) >= 0);
      const wrap = mk('div', 'ov-pr');
      wrap.appendChild(mk('div', 'ov-title', ents.length > 1 ? '📊 RÉSULTATS DES SONDAGES' : '📊 RÉSULTAT DU SONDAGE'));
      const lim = v.mode === 'winner' ? 1 : v.mode === 'top3' ? 3 : 99;
      const many = ents.length > 1;
      ents.forEach((p) => {
        const counts = p.counts || [];
        const total = counts.reduce((x, n) => x + (n || 0), 0);
        wrap.appendChild(mk('div', 'ov-line', p.q + ' · ' + total + ' vote' + (total > 1 ? 's' : '')));
        const rows = p.opts.map((o, i) => ({ o, n: counts[i] || 0 })).sort((a, b) => b.n - a.n).slice(0, lim);
        const box = mk('div', 'pr-rows');
        rows.forEach((r, i) => {
          const pct = total ? Math.round(r.n * 100 / total) : 0;
          const row = mk('div', 'pr-row' + (i === 0 && r.n > 0 ? ' win' : ''));
          const bar = mk('i', 'pr-bar'); bar.style.width = pct + '%';
          row.append(bar, mk('span', 'pr-t', (i === 0 && r.n > 0 ? '🏆 ' : '') + r.o), mk('b', 'pr-n', pct + '% · ' + r.n));
          box.appendChild(row);
        });
        if (many) box.style.fontSize = '.8em';
        wrap.appendChild(box);
      });
      return wrap;
    }
    function showOv(kindName, state) {
      const node = kindName === 'lineup' ? ovLineup(state) : kindName === 'table' ? ovTable(state) : kindName === 'pollres' ? ovPollRes(state) : kindName === 'tour' ? ovTourScreen(state) : ovSummary(state);
      el.ovIn.textContent = ''; el.ovIn.appendChild(node); el.ov.classList.add('show'); fitAll(el.ovIn);
    }
    function hideOv() { el.ov.classList.remove('show'); }

    /* ----- sondage ----- */
    function renderPoll(state) {
      const p = state.poll;
      if (!p || state.finished || (state.pollView && state.pollView.ids.length) || hiddenPoll === p.id) { el.poll.classList.remove('show'); el.poll.textContent = ''; delete el.poll.dataset.sig; return; }
      const counts = votesNow && votesNow.id === p.id ? votesNow.counts : [];
      const total = counts.reduce((x, v) => x + (v || 0), 0);
      let voted = null; try { voted = localStorage.getItem('arena_vote_' + p.id); } catch (_) {}
      const canVote = kind === 'phone' && p.open && voted === null;
      const sig = JSON.stringify([p, counts, voted]);
      if (el.poll.dataset.sig === sig) return;
      el.poll.dataset.sig = sig;
      el.poll.textContent = '';
      const qrow = mk('div', 'pl-qrow'); qrow.appendChild(mk('div', 'pl-q', '📊 ' + p.q));
      const x = mk('button', 'pl-x', '✕'); x.title = 'Masquer'; x.onclick = () => { hiddenPoll = p.id; renderPoll(S); }; qrow.appendChild(x); el.poll.appendChild(qrow);
      p.opts.forEach((o, i) => {
        const n = counts[i] || 0, pct = total ? Math.round(n * 100 / total) : 0;
        const row = mk(canVote ? 'button' : 'div', 'pl-row' + (voted === String(i) ? ' mine' : ''));
        const bar = mk('i', 'pl-bar'); bar.style.width = (canVote ? 0 : pct) + '%';
        row.append(bar, mk('span', 'pl-t', o));
        if (!canVote) row.appendChild(mk('b', 'pl-n', pct + '%' + (kind === 'ecran' ? ' · ' + n : '')));
        if (canVote) row.onclick = () => {
          try { localStorage.setItem('arena_vote_' + p.id, String(i)); } catch (_) {}
          fetch('/panneau/api/vote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ poll: p.id, opt: i, tid: tid() }) }).catch(() => {});
          delete el.poll.dataset.sig; renderPoll(S);
        };
        el.poll.appendChild(row);
      });
      el.poll.appendChild(mk('div', 'pl-foot', p.open ? (total + ' vote' + (total > 1 ? 's' : '') + (canVote ? ' · touchez pour voter' : '')) : 'Vote terminé · ' + total + ' votes'));
      el.poll.classList.add('show');
    }

    /* ----- suivi d'équipe, pronostics, feuille « Tournoi » (téléphones) ----- */
    const lsGet = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
    const lsSet = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (_) {} };
    function loadTourPrefs(t) {
      pname = lsGet('arena_pname') || '';
      try { const f = JSON.parse(lsGet('arena_follow') || 'null'); followName = f && f.tid === t.id && t.teams.indexOf(f.team) >= 0 ? f.team : null; } catch (_) { followName = null; }
      try { picks = JSON.parse(lsGet('arena_picks_' + t.id) || '{}') || {}; } catch (_) { picks = {}; }
    }
    function setFollow(n) { const t = S && S.tour; if (!t) return; followName = n; lsSet('arena_follow', n ? JSON.stringify({ tid: t.id, team: n }) : null); fSnap = null; fNotified = {}; if (n) toast('⭐ Vous suivez ' + n, '#ffd23f'); drawSheet(true); }
    function setName(v) { pname = String(v || '').trim().slice(0, 16); lsSet('arena_pname', pname); }
    function doPick(mid, k) {
      const t = S && S.tour; if (!t) return;
      picks[mid] = k; lsSet('arena_picks_' + t.id, JSON.stringify(picks));
      fetch('/panneau/api/pred', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mid, pick: k, tid: tid(), name: pname }) }).then((r) => { if (!r.ok) { delete picks[mid]; lsSet('arena_picks_' + t.id, JSON.stringify(picks)); toast('Ce match est fermé aux pronostics', '#ff8a2b'); drawSheet(true); } }).catch(() => {});
      drawSheet(true);
    }
    function drawSheet(force) {
      const t = S && S.tour;
      if (kind !== 'phone' || !t) { el.tbtn.style.display = 'none'; el.sheet.classList.remove('show'); return; }
      el.tbtn.style.display = sheetOpen ? 'none' : 'block';
      el.sheet.classList.toggle('show', sheetOpen);
      if (!sheetOpen) return;
      const typing = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('tp-name');
      if (typing && !force) return;
      const tabs = [['main', t.format === 'ko' || t.format === 'double' ? '🌳 Tableau' : '🏆 Classement']];
      if (t.format === 'groups') tabs.push(['bracket', '🌳 Phase finale']);
      tabs.push(['next', '📅 Matchs'], ['recent', '✅ Résultats']);
      if (t.pred && (t.pred.on || t.pred.show)) tabs.push(['pronos', '🎯 Pronos']);
      tabs.push(['team', '⭐ Mon équipe']);
      if (!tabs.some((x) => x[0] === sheetTab)) sheetTab = 'main';
      const sig = JSON.stringify([sheetTab, followName, predsNow, picks, t.matches.map((m) => [m.id, m.h, m.a, m.sh, m.sa, m.done, m.live, m.slot]), t.cur, t.cur && S.score, t.pred, pname]);
      if (!force && el.sheet.dataset.sig === sig) return;
      el.sheet.dataset.sig = sig;
      el.shTabs.textContent = '';
      tabs.forEach(([k, l]) => { const b = mk('button', 'sh-tab' + (k === sheetTab ? ' on' : ''), l); b.onclick = () => { sheetTab = k; drawSheet(true); }; el.shTabs.appendChild(b); });
      const top = el.shBody.scrollTop;
      el.shBody.textContent = '';
      const view = sheetTab === 'main' ? (t.format === 'ko' || t.format === 'double' ? 'bracket' : 'table') : sheetTab;
      el.shBody.appendChild(tpBuild(view, S, ctxFor(false)));
      const card = mk('button', 'ov-btn sh-card', '📸 Enregistrer la carte du tournoi');
      card.onclick = () => { const cv = tourCanvas(S), a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = 'tournoi.png'; a.click(); };
      el.shBody.appendChild(card);
      fitAll(el.shBody); el.shBody.scrollTop = top;
    }
    el.tbtn.onclick = () => { sheetOpen = true; drawSheet(true); };
    root.querySelector('.sh-x').onclick = () => { sheetOpen = false; drawSheet(true); };

    // alertes « mon équipe » : but, fin de match, match qui approche
    function followCheck(state) {
      const t = state.tour;
      if (kind !== 'phone' || !t) { fSnap = null; return; }
      if (loadedTour !== t.id) { loadedTour = t.id; loadTourPrefs(t); fSnap = null; fNotified = {}; fScore = null; }
      if (!followName) { fSnap = null; return; }
      const buzz = (p) => { if (opts.vibrate && navigator.vibrate) navigator.vibrate(p); };
      const mine = Tour.teamMatches(t, followName), snap = {};
      mine.forEach((m) => { snap[m.id] = [m.done, m.sh, m.sa, isLiveM(state, m)]; });
      if (fSnap) {
        mine.forEach((m) => {
          const o = fSnap[m.id], n = snap[m.id], opp = m.h === followName ? m.a : m.h;
          if (!o) return;
          if (!o[3] && n[3] && !n[0]) { toast('⭐ ' + followName + ' entre en jeu face à ' + (opp || '…') + ' !', '#ffd23f'); buzz([100, 50, 100]); }
          if (!o[0] && n[0]) { const w = Tour.winnerSide(m), me = m.h === followName ? 'h' : 'a'; toast('⭐ ' + (w === me ? 'VICTOIRE' : w ? 'Défaite' : 'Match nul') + ' · ' + m.h + ' ' + m.sh + '–' + m.sa + ' ' + m.a, w === me ? '#2ecc71' : '#ff8a2b'); buzz([200, 80, 200, 80, 200]); }
          else if (o[0] === n[0] && (o[1] !== n[1] || o[2] !== n[2]) && n[3]) toast('⭐ ' + m.h + ' ' + n[1] + '–' + n[2] + ' ' + m.a, '#4fd8ff');
        });
      }
      fSnap = snap;
      // but de mon équipe sur le panneau principal
      const cm = t.cur && mine.find((m) => m.id === t.cur);
      if (cm && state.score) {
        const hIsH = state.teams.h.name === cm.h, my = hIsH ? (cm.h === followName ? 'h' : 'a') : (cm.h === followName ? 'a' : 'h');
        const v = state.setMode ? null : state.score[my];
        if (v !== null) { if (fScore && fScore.id === cm.id && v > fScore.v) { toast('⭐ BUT pour ' + followName + ' !', '#ffd23f'); buzz([300, 100, 300]); } fScore = { id: cm.id, v }; }
      } else fScore = null;
    }
    let loadedTour = null;
    function followTime() {
      const t = S && S.tour; if (kind !== 'phone' || !t || !followName) return;
      const nm = Tour.teamMatches(t, followName).filter((m) => !m.done && m.slot != null && !isLiveM(S, m)).sort((a, b) => a.slot - b.slot)[0];
      if (!nm) return;
      const tm = Tour.timeOf(t, nm).split(':'); if (tm.length < 2) return;
      const d = new Date(now()); d.setHours(parseInt(tm[0], 10), parseInt(tm[1], 10), 0, 0);
      const mins = (d.getTime() - now()) / 60000, opp = nm.h === followName ? nm.a : nm.h, where = t.fields > 1 && nm.field != null ? ' · ' + Tour.fieldName(t, nm.field) : '';
      if (mins <= 10 && mins > 2 && !fNotified[nm.id + 'a']) { fNotified[nm.id + 'a'] = 1; toast('⭐ ' + followName + ' joue dans ' + Math.round(mins) + ' min' + where + ' · vs ' + (opp || '…'), '#ffd23f'); if (opts.vibrate && navigator.vibrate) navigator.vibrate([150, 80, 150]); }
      if (mins <= 2 && mins > -10 && !fNotified[nm.id + 'b']) { fNotified[nm.id + 'b'] = 1; toast('⭐ Le match de ' + followName + ' va commencer' + where, '#ff8a2b'); if (opts.vibrate && navigator.vibrate) navigator.vibrate([250, 100, 250]); }
    }
    let followT = 0;

    function render(state, votes, preds) {
      S = state;
      if (votes !== undefined) votesNow = votes;
      if (preds !== undefined) predsNow = preds;
      if (state) setTheme(state.theme);
      if (!state) {
        el.bt.textContent = 'En attente du match…';
        el.bs.textContent = "Le score s'affichera ici dès que l'animateur lance le match.";
        el.banner.classList.add('show');
        return;
      }
      if (!state.active) {
        el.bt.textContent = 'Panneau éteint';
        el.bs.textContent = "Merci d'avoir suivi le match !";
        el.banner.classList.add('show');
      } else {
        el.banner.classList.remove('show');
      }
      const o = state.opts || {};
      const st = stats(state);

      el.sport.textContent = state.sportLabel || '';
      el.period.textContent = state.otFrom && state.period > state.otFrom ? 'PROLONGATION ' + (state.period - state.otFrom) : (state.periodCount > 1 ? `${periodWord(state.sport)} ${state.period}/${state.periodCount}` : '');
      el.add.textContent = state.addTime > 0 ? '+' + state.addTime + ' min' : '';
      showViewers();

      ['h', 'a'].forEach((side) => {
        const t = state.teams[side];
        const box = q(`.b-team[data-side="${side}"]`);
        const logo = box.querySelector('.b-logo');
        if (t.logo && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/.test(t.logo)) {
          if (logo.getAttribute('src') !== t.logo) logo.src = t.logo;
          logo.style.display = 'block';
        } else { logo.removeAttribute('src'); logo.style.display = 'none'; }
        const name = box.querySelector('.b-name');
        name.textContent = t.name;
        box.style.setProperty('--team', t.color);
        const sc = box.querySelector('.b-score');
        const v = String(state.setMode ? st.cur[side] : state.score[side]);
        if (sc.textContent !== v) {
          sc.textContent = v;
          if (prevScore[side] !== null) { sc.classList.remove('pop'); void sc.offsetWidth; sc.classList.add('pop'); }
        }
        prevScore[side] = v;
        const tmBox = box.querySelector('.b-tm');
        tmBox.textContent = '';
        const total = state.tm ? state.tm.total : 0;
        for (let i = 1; i <= total; i++) {
          const d = document.createElement('div');
          d.className = 'dot' + (i <= state.tm[side] ? ' on' : '');
          tmBox.appendChild(d);
        }
        // possession / service
        const pe = box.querySelector('.b-poss');
        const hasP = o.showPoss !== false && state.possKind && state.poss === side;
        pe.textContent = hasP ? '● ' + state.possKind : ''; pe.style.display = hasP ? '' : 'none';
        // sets gagnés
        const se = box.querySelector('.b-sets');
        se.textContent = state.setMode ? 'SETS ' + st.sets[side] : ''; se.style.display = state.setMode ? '' : 'none';
        // tirs au but
        const so = box.querySelector('.b-so'); so.textContent = '';
        if (state.so) {
          const n = Math.max(state.so.n || 5, state.so.h.length, state.so.a.length);
          for (let i = 0; i < n; i++) { const r = state.so[side][i]; so.appendChild(mk('i', 'so-d ' + (r === 1 ? 'ok' : r === 0 ? 'ko' : ''), r === 1 ? '✓' : r === 0 ? '✕' : '')); }
          so.appendChild(mk('b', 'so-n', '= ' + state.so[side].reduce((x, y) => x + y, 0)));
          so.style.display = '';
        } else so.style.display = 'none';
        // fautes d'équipe
        const fe = box.querySelector('.b-fouls');
        const fl = o.foulLimit || 0, fn = (state.fouls && state.fouls[side]) || 0;
        const showF = o.showFouls !== false && (fl > 0 || fn > 0);
        fe.textContent = showF ? 'FAUTES ' + fn + (fl ? '/' + fl : '') + (fl && fn >= fl ? ' · BONUS' : '') : '';
        fe.classList.toggle('hot', !!(fl && fn >= fl)); fe.style.display = showF ? '' : 'none';
        // stats (meilleur marqueur, cartons)
        const ste = box.querySelector('.b-stats');
        const k = st.cards[side];
        const cards = (k.j ? '🟨' + k.j + ' ' : '') + (k.r ? '🟥' + k.r + ' ' : '') + (k.b ? '🟦' + k.b + ' ' : '') + (k.w ? '⬜' + k.w : '');
        const bst = st.best[side];
        const txt = o.showStats !== false ? ((bst ? '⭐ ' + bst.name + ' (' + bst.pts + ')' : '') + (bst && cards ? '  ' : '') + cards).trim() : '';
        ste.textContent = txt; ste.style.display = txt ? '' : 'none';
      });

      // score par période
      const ps = [];
      if (o.showPeriodScores !== false && state.periodCount > 1) {
        const upto = state.finished ? state.period : state.period - 1;
        const w = shortWord(periodWord(state.sport));
        for (let i = 0; i < upto; i++) ps.push((state.otFrom && i >= state.otFrom ? 'PR' + (i + 1 - state.otFrom) : w + (i + 1)) + ' ' + st.per[i].h + '-' + st.per[i].a);
      }
      el.pscores.textContent = ps.join('   ·   '); el.pscores.style.display = ps.length ? '' : 'none';

      // exclusions sous chaque équipe (le décompte est mis à jour par tick())
      exNodes = [];
      ['h', 'a'].forEach((side) => {
        const box = q(`.b-team[data-side="${side}"] .b-excl`);
        box.textContent = '';
        (state.exclusions || []).filter((ex) => ex.side === side).forEach((ex) => {
          const c = document.createElement('div');
          c.className = 'ex-card';
          const p = document.createElement('div');
          p.className = 'ex-player';
          p.textContent = ex.player;
          const tm = document.createElement('div');
          tm.className = 'ex-time';
          c.append(p, tm);
          box.appendChild(c);
          exNodes.push({ ex, card: c, time: tm });
        });
      });

      // sponsors
      const sp = state.sponsors || {};
      const items = o.showSpons !== false ? [].concat((sp.logos || []).map((l) => ({ l })), (sp.texts || []).map((t) => ({ t }))) : [];
      const key = JSON.stringify([items.length, (sp.texts || []).join('|'), (sp.logos || []).length, (sp.logos || []).map((l) => l.length)]);
      if (key !== sponsKey) { sponsKey = key; sponsIdx = -1; sponsItems = items; }
      el.spons.style.display = items.length ? '' : 'none';

      // panneaux plein cadre
      const ts = state.tour && state.tour.screen, tourOn = !!(ts && ts.on && state.tour && (kind === 'ecran' || ts.phones));
      const want = tourOn ? 'tour' : state.finished ? 'summary' : (state.pollView && state.pollView.ids && state.pollView.ids.length ? 'pollres' : null);
      if (want) { if (ovPersist !== want) { ovPersist = want; ovTimed = null; } showOv(want, state); }
      else if (ovPersist) { ovPersist = null; hideOv(); }
      renderPoll(state);
      if (state.tour && state.tour.id) followCheck(state);
      drawSheet(false);

      // évènement (toast + son éventuel sur l'écran de projection)
      const evId = state.evt ? state.evt.id : null;
      if (lastEvt === undefined) {
        lastEvt = evId;
      } else if (evId !== null && evId !== lastEvt) {
        lastEvt = evId;
        const ev = state.evt;
        if (ev.kind === 'lineup' || ev.kind === 'table') {
          if (!ovPersist) { ovTimed = { until: now() + (ev.ms || 12000) }; showOv(ev.kind, state); }
        } else if (ev.kind === 'ovclose') { ovTimed = null; if (!ovPersist) hideOv(); }
        else {
          if (ev.fx) FX.play(ev.fx);
          if (ev.big) celebrate(ev.big, ev.sub, ev.color, /^#[0-9a-fA-F]{6}$/.test(ev.textColor || '') ? ev.textColor : '');
          else if (ev.text) toast(ev.text, ev.color);
          if (opts.vibrate && ev.kind === 'goal' && navigator.vibrate) navigator.vibrate([120, 60, 120]);
        }
        if (opts.sound && opts.sound()) { if (ev.sound) playKey(ev.sound); else play(ev.kind, state); }
      }
      tick();
    }
    let sponsItems = [];

    function showViewers() {
      const o = (S && S.opts) || {};
      const on = kind === 'ecran' ? o.viewersProj : o.viewersPhone;
      el.viewers.textContent = on && viewersN > 0 ? '👥 ' + viewersN + ' en direct' : '';
      el.viewers.style.display = on && viewersN > 0 ? '' : 'none';
    }

    function tick() {
      if (!S) return;
      const t = now();
      if (S.timeout && S.timeout.active) {
        el.clock.textContent = 'TM ' + fmt((S.timeout.endsAt - t) / 1000);
        el.clockBox.classList.add('tm');
        el.status.textContent = '🛑 TEMPS MORT · ' + S.teams[S.timeout.side].name;
      } else {
        el.clockBox.classList.remove('tm');
        el.clock.textContent = S.periodDur === 0 ? '--:--' : fmt(clockInfo(S, t).rem);
        el.status.textContent = S.so && !S.so.done ? '🥅 TIRS AU BUT' : (S.periodDur === 0 ? '' : (S.clock.running ? (S.inAdd ? '▶ ADDITIONNEL' : '▶ EN COURS') : '⏸ PAUSE'));
      }
      const el_ = clockInfo(S, t).el;
      exNodes.forEach((n) => {
        const left = n.ex.dur - (el_ - n.ex.startElapsed);
        if (left <= 0) { n.card.style.display = 'none'; return; }
        n.card.style.display = '';
        n.card.classList.toggle('urgent', left <= 10);
        n.time.textContent = fmt(left);
      });
      // écran de tournoi : rotation automatique des vues, ajustement du tableau
      if (ovPersist === 'tour' && S.tour && S.tour.screen) { const v = screenView(S) + '|' + (S.tour.screen.t0 || 0); if (v !== tourSig) showOv('tour', S); }
      if (t - followT > 5000) { followT = t; followTime(); }
      // fin d'un panneau temporaire
      if (ovTimed && t >= ovTimed.until) { ovTimed = null; if (!ovPersist) hideOv(); }
      // rotation des sponsors
      if (sponsItems.length) {
        const i = Math.floor(t / 4500) % sponsItems.length;
        if (i !== sponsIdx) {
          sponsIdx = i; const it = sponsItems[i]; el.spons.textContent = '';
          const c = mk('div', 'sp-item');
          if (it.l && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/.test(it.l)) { const im = document.createElement('img'); im.src = it.l; im.alt = ''; c.appendChild(im); }
          else if (it.t) c.textContent = it.t;
          el.spons.appendChild(c);
        }
      }
    }

    return { render, tick, toast, setViewers: (n) => { viewersN = n; showViewers(); } };
  }

  global.Live = { AUDIO_LIB, THEMES, fx: FX, now, syncTime, fmt, clockInfo, periodWord, shortWord, stats, standings, summaryCanvas, tourCanvas, tourPanel: tpBuild, fitAll, play, playKey, soundCatalog, setTheme, connect, qr, mountBoard };
})(window);
