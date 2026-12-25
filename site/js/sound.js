/* Quiet generative sound. Each chapter has its own chord; nothing is recorded. */
"use strict";
window.Sound = (() => {
  let ac, out, nodes = [], on = false, cur = 'core', timer;
  const SC = { /* root Hz, chord ratios, brightness Hz, noise level, noise centre Hz, bell notes */
    core: [55, [1, 1.5, 2], 300, .10, 90, [4, 5, 6, 8]], surface: [65.4, [1, 1.5, 2.25], 480, .10, 260, [4, 6, 9]], 'black-hole': [36.7, [1, 1.498, 2.003, 2.4], 190, .06, 60, [6, 7.2]],
    sky: [98, [1, 1.25, 1.5, 2.25], 700, .06, 700, [4, 5, 6, 7.5, 9]], rain: [87.3, [1, 1.5, 1.875], 800, .16, 3400, [8, 9, 10, 12, 15]], sea: [73.4, [1, 1.5, 2.25], 380, .24, 420, [4, 6, 9]],
    aurora: [61.7, [1, 1.5, 2, 2.25, 3], 420, .05, 900, [6, 8, 9, 12]],
    film: [130.8, [1, 1.25, 1.5, 1.875], 1200, .02, 1800, [8, 10, 12, 15, 18]], glass: [110, [1, 1.5, 2, 2.5], 1500, .012, 3000, [8, 9, 12, 16, 18, 20]], eye: [98, [1, 1.25, 1.5, 2], 600, .015, 300, [4, 5, 6, 8]] };
  function bell(f, v = .05) { const o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner(), t = ac.currentTime; o.frequency.value = f; p.pan.value = Math.random() * 1.4 - .7; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(1e-4, t + 3.6); o.connect(g).connect(p).connect(out); o.start(); o.stop(t + 3.8); }
  function clear() { const t = ac.currentTime; for (const n of nodes) { n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(0, t, .7); n.s.forEach(x => x.stop(t + 4)); } nodes = []; }
  let buf; function noise() { if (!buf) { buf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; return s; }
  function scene(id) {
    cur = id; if (!on) return; clear(); clearTimeout(timer); const [r, ch, br, nl, nf, bs] = SC[id] || SC.core, t = ac.currentTime;
    const g = ac.createGain(), f = ac.createBiquadFilter(), s = []; g.gain.value = 0; g.gain.setTargetAtTime(.11, t, 1.6); f.type = 'lowpass'; f.frequency.value = br; f.Q.value = .4; f.connect(g).connect(out);
    for (const c of ch) for (const d of [-4, 5]) { const o = ac.createOscillator(), a = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = r * c; o.detune.value = d; a.gain.value = .22 / Math.sqrt(c); o.connect(a).connect(f); o.start(); s.push(o); }
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = .07; lg.gain.value = br * .35; l.connect(lg).connect(f.frequency); l.start(); s.push(l);
    const n = noise(), b = ac.createBiquadFilter(), ng = ac.createGain(), l2 = ac.createOscillator(), l2g = ac.createGain(); b.type = 'bandpass'; b.frequency.value = nf; b.Q.value = .5; ng.gain.value = nl * 4; l2.frequency.value = id === 'sea' ? .11 : .05; l2g.gain.value = nl * 2.2; l2.connect(l2g).connect(ng.gain); n.connect(b).connect(ng).connect(g); n.start(); l2.start(); s.push(n, l2);
    nodes.push({ g, s }); const ring = () => { if (!on || cur !== id) return; if (!document.hidden) bell(r * bs[Math.floor(Math.random() * bs.length)], .028); timer = setTimeout(ring, 1800 + Math.random() * 4200); }; timer = setTimeout(ring, 1500);
  }
  return {
    toggle() { on = !on; if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); const d = ac.createDelay(2), fb = ac.createGain(), w = ac.createGain(); d.delayTime.value = .41; fb.gain.value = .46; w.gain.value = .4; out.connect(ac.destination); out.connect(d); d.connect(fb).connect(d); d.connect(w).connect(ac.destination); } ac.resume(); if (on) scene(cur); else { clear(); clearTimeout(timer); } return on; },
    scene, chime() { if (!on) return; [8, 10, 12, 16].forEach((k, i) => setTimeout(() => bell(98 * k, .05), i * 130)); }
  };
})();
