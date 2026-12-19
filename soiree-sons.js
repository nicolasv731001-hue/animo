/* Bibliothèque de jingles — synthétisés dans le navigateur (aucun fichier audio, fonctionne sans internet). */
(function () {
  let ctx = null, vol = 0.8, on = true;
  function ac() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(f, t0, d, type, g) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), a = c.createGain(), t = c.currentTime + t0;
    o.type = type || 'sine'; o.frequency.value = f;
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(Math.max(0.001, (g || 0.3) * vol), t + 0.02); a.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(a); a.connect(c.destination); o.start(t); o.stop(t + d + 0.05);
  }
  const LIB = {
    fanfare() { [[523, 0], [659, .15], [784, .3], [1047, .45]].forEach(([f, t]) => tone(f, t, .4, 'triangle', .35)); tone(1047, .6, .8, 'square', .18); },
    ding() { tone(1318, 0, .6, 'sine', .4); tone(1760, .08, .5, 'sine', .2); },
    tada() { tone(392, 0, .15, 'square', .22); tone(523, .15, .15, 'square', .22); [523, 659, 784, 1047].forEach((f) => tone(f, .32, .9, 'triangle', .25)); },
    gong() { tone(110, 0, 2.2, 'sine', .5); tone(165, 0, 1.8, 'sine', .25); tone(220, 0, 1.2, 'triangle', .15); },
    cloche() { [0, .35].forEach((t) => tone(880, t, .9, 'sine', .35)); tone(1760, 0, .5, 'sine', .15); },
    suspense() { for (let i = 0; i < 13; i++) tone(200 + i * 18, i * .5, .35, 'sawtooth', .1 + i * .008); },
  };
  window.Sons = {
    names: Object.keys(LIB),
    unlock() { return !!ac(); },
    set(o) { if (o) { if (o.vol != null) vol = +o.vol; on = o.on !== false; } },
    play(n) { if (!on || !LIB[n]) return; if (!ac()) return; try { LIB[n](); } catch (e) { /* audio indisponible */ } },
    test(n) { const w = on; on = true; this.play(n); on = w; },
    get ready() { return !!ctx && ctx.state === 'running'; },
  };
})();
