/* Physics of the aurora: how deep electrons go, what glows there, and how hard the solar wind drives it. No DOM, no WebGL. */
"use strict";
const AUR = (() => {
  const P = typeof PH !== 'undefined' ? PH : require('./physics.js');
  /* US Standard Atmosphere 1976: km, kelvin, molecules per cubic centimetre of N2, O2 and atomic O */
  const A = [[86, 186.9, 1.13e14, 3.03e13, 8.6e10], [90, 186.9, 5.55e13, 1.48e13, 2.44e11], [95, 188.4, 2.27e13, 5.83e12, 4.37e11], [100, 195.1, 9.21e12, 2.15e12, 4.30e11], [110, 240, 1.64e12, 2.62e11, 2.30e11], [120, 360, 3.73e11, 4.40e10, 9.28e10], [150, 634.4, 3.12e10, 2.75e9, 1.78e10], [200, 854.6, 2.93e9, 1.92e8, 4.05e9], [250, 941.3, 4.83e8, 2.35e7, 1.40e9], [300, 976, 9.59e7, 3.94e6, 5.44e8], [400, 995.8, 4.67e6, 1.25e5, 9.58e7], [500, 999.2, 2.59e5, 4.61e3, 1.84e7], [600, 999.9, 1.58e4, 1.88e2, 3.71e6]];
  function air(h) {
    let i = 0; while (i < A.length - 2 && h > A[i + 1][0]) i++;
    const a = A[i], b = A[i + 1], t = (h - a[0]) / (b[0] - a[0]), L = k => Math.exp(Math.log(a[k]) * (1 - t) + Math.log(b[k]) * t);
    const T = a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, t)), n2 = L(2), o2 = L(3), o = L(4), u = 1.66054e-24, rho = u * (28.013 * n2 + 31.999 * o2 + 15.999 * o), n = n2 + o2 + o;
    const g = 980.7 * (6371 / (6371 + h)) ** 2; return { T, n2, o2, o, rho, H: 1.380649e-16 * T / (rho / n * g) }; /* H in cm */
  }
  /* Ion pairs per cubic cm per second for electrons of E keV carrying 1 erg/cm2/s, after Fang et al. 2010 */
  const C = [[1.24616, 1.45903, -.242269, .0595459], [2.23976, -4.22918e-7, .0136458, .00253332], [1.41754, .144597, .0170433, 6.39717e-4], [.248775, -.150890, 6.30894e-9, .00123707], [-.465119, -.105081, -.0895701, .0122450], [.386019, .00175430, -7.42960e-4, 4.60881e-4], [-.645454, 8.49555e-4, -.0428581, -.00299302], [.948930, .197385, -.00250660, -.00206938]];
  function ion(E, h, a = air(h)) {
    const l = Math.log(E), c = C.map(p => Math.exp(p[0] + p[1] * l + p[2] * l * l + p[3] * l ** 3)), y = 2 / E * Math.pow(a.rho * a.H / 6e-6, .7);
    const f = c[0] * y ** c[1] * Math.exp(-c[2] * y ** c[3]) + c[4] * y ** c[5] * Math.exp(-c[6] * y ** c[7]);
    return 6.2415e8 / .035 / a.H * f;
  }
  /* What each height gives off, photons per cubic cm per second. Yields per ion pair are round numbers fitted to observed line ratios;
     which excited atoms get to glow before a collision robs them is worked out from lifetimes and densities. */
  function glow(E, h) {
    const a = air(h), q = ion(E, h, a), w = .92 * a.n2 + a.o2 + .56 * a.o, fN = .92 * a.n2 / w, fO = .56 * a.o / w, fO2 = a.o2 / w;
    const pass = 2.8e-11 * a.o / (2.8e-11 * a.o + 4e-12 * a.o2 + .5);            /* N2 hands its energy to an O atom */
    const live1 = 1.26 / (1.35 + 4e-12 * Math.exp(-865 / a.T) * a.o2 + 2e-14 * a.o);  /* green: about 0.7 s */
    const live2 = .0071 / (.0093 + 2e-11 * Math.exp(107.8 / a.T) * a.n2 + 2.9e-11 * Math.exp(67.5 / a.T) * a.o2 + 8e-12 * a.o * .3); /* red: about 110 s */
    return { q, green: q * (.19 * fN * pass + .10 * fO + .04 * fO2) * live1, red: q * (.9 * fO + .25 * fN) * live2, blue: q * .022 * fN, pink: q * .035 * fN };
  }
  /* An auroral beam is not one energy: spread around the peak, with a tail of slow electrons */
  const BEAM = [[.55, .16], [.8, .26], [1.1, .28], [1.5, .18]];
  function beam(E, h) {
    const s = { green: 0, red: 0, blue: 0, pink: 0 }, add = (e, w) => { const g = glow(e, h); for (const k in s) s[k] += g[k] * w; };
    for (const [m, w] of BEAM) add(Math.min(60, Math.max(.1, E * m)), w); add(Math.min(E, .35), .12); return s;
  }
  /* photons to light: XYZ in thousandths of a candela per square metre for 1 photon/cm3/s along 1 km (0.1 rayleigh) */
  const line = l => { const k = .1 * 1e10 / (4 * Math.PI) * P.h * P.c / (l * 1e-9) * 683 * 1e3; return P.cie(l).map(v => v * k); };
  const mixL = a => a.reduce((s, [l, w]) => { const c = line(l); return s.map((v, i) => v + c[i] * w); }, [0, 0, 0]);
  const RGB = { green: P.xyz2rgb(mixL([[557.7, 1]])), red: P.xyz2rgb(mixL([[630, .75], [636.4, .25]])), blue: P.xyz2rgb(mixL([[427.8, 1], [391.4, 3], [470.9, .22]])), pink: P.xyz2rgb(mixL([[595, .14], [625, .2], [655, .33], [680, .33]])) };
  /* whole-column brightness in rayleighs for 1 erg/cm2/s, and where green peaks */
  function column(E) { const s = { green: 0, red: 0, blue: 0, pink: 0 }; let top = 0, at = 0; for (let h = 85; h < 600; h += h < 200 ? 1 : 4) { const g = beam(E, h), d = h < 200 ? 1 : 4; let l = 0; for (const k in s) { s[k] += g[k] * d * .1; l += g[k] * RGB[k][1]; } if (l > top) { top = l; at = h; } } return { ...s, at }; }
  const peak = E => { let m = 0, at = 0; for (let h = 80; h < 500; h += .5) { const q = ion(E, h); if (q > m) { m = q; at = h; } } return at; };
  /* Solar wind: speed km/s, north-south field nT (minus is south), with a steady 2 nT sideways and 5 protons per cm3. Newell et al. 2007, 2008 */
  function drive(v, bz) { const by = 2, B = Math.hypot(by, bz), th = Math.acos(bz / B), d = v ** (4 / 3) * B ** (2 / 3) * Math.sin(th / 2) ** (8 / 3), kp = Math.min(9, .05 + 2.244e-4 * d + 2.844e-6 * Math.sqrt(5) * v * v);
    return { kp, flux: .5 * Math.exp(.52 * kp), lat: 67 - 2 * kp, days: P.AU / (v * 1000) / 86400 }; }
  return { air, ion, glow, beam, column, peak, drive, RGB };
})();
if (typeof module !== 'undefined') module.exports = AUR;
