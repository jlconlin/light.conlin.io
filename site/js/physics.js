/* Physical constants and formulas used by the readouts, experiments and tests. No DOM, no WebGL. */
"use strict";
const PH = (() => {
  const h = 6.62607015e-34, c = 299792458, kB = 1.380649e-23, G = 6.6743e-11, Msun = 1.98847e30, Rsun = 6.957e8, AU = 1.495978707e11, eV = 1.602176634e-19, sigma = 5.670374419e-8;
  const rad = Math.PI / 180;
  /* colour */
  const lobe = (x, m, a, b) => { const t = (x - m) * (x < m ? a : b); return Math.exp(-.5 * t * t); };
  const cie = l => [.362 * lobe(l, 442, .0624, .0374) + 1.056 * lobe(l, 599.8, .0264, .0323) - .065 * lobe(l, 501.1, .049, .0382), .821 * lobe(l, 568.8, .0213, .0247) + .286 * lobe(l, 530.9, .0613, .0322), 1.217 * lobe(l, 437, .0845, .0278) + .681 * lobe(l, 459, .0385, .0725)];
  const xyz2rgb = ([x, y, z]) => [3.2406 * x - 1.5372 * y - .4986 * z, -.9689 * x + 1.8758 * y + .0415 * z, .0557 * x - .204 * y + 1.057 * z];
  const fit = r => { const L = Math.max(0, .2126 * r[0] + .7152 * r[1] + .0722 * r[2]), m = Math.min(...r); return m < 0 ? r.map(v => Math.max(0, L + (v - L) * L / (L - m + 1e-12))) : r; };
  const planck = (l, T) => { const L = l * 1e-9; return 2 * h * c * c / L ** 5 / Math.expm1(h * c / (L * kB * T)); };
  const wien = T => 2.897771955e-3 / T * 1e9;
  const blackXYZ = T => { let s = [0, 0, 0]; for (let l = 360; l <= 830; l += 5) { const p = planck(l, T), m = cie(l); for (let i = 0; i < 3; i++) s[i] += p * m[i]; } return s; };
  const blackRGB = T => { const s = blackXYZ(T); return fit(xyz2rgb(s.map(v => v / s[1]))); };
  const css = rgb => { const m = Math.max(...rgb); return '#' + rgb.map(v => { v = Math.max(0, v / m); v = v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055; return Math.round(v * 255).toString(16).padStart(2, '0'); }).join(''); };
  /* refractive indices; l in nm */
  const nWater = l => { const x = (l / 1000) ** 2; return Math.sqrt(1 + 5.684027565e-1 * x / (x - 5.101829712e-3) + 1.726177391e-1 * x / (x - 1.821153936e-2) + 2.086189578e-2 * x / (x - 2.620722293e-2) + 1.130748688e-1 * x / (x - 1.069792721e1)); }; // Daimon & Masumura 2007, 20 C
  const sell = (B, C) => l => { const x = (l / 1000) ** 2; return Math.sqrt(1 + B[0] * x / (x - C[0]) + B[1] * x / (x - C[1]) + B[2] * x / (x - C[2])); };
  const nBK7 = sell([1.03961212, .231792344, 1.01046945], [.00600069867, .0200179144, 103.560653]);
  const nSF11 = sell([1.73759695, .313747346, 1.89878101], [.013188707, .0623068142, 155.23629]);
  const nDiamond = l => { const x = (l / 1000) ** 2; return Math.sqrt(1 + 4.3356 * x / (x - .1060 ** 2) + .3306 * x / (x - .1750 ** 2)); };
  /* rainbow: deviation for k internal reflections at impact parameter b */
  const bowAngle = (n, k) => { const ci = Math.sqrt((n * n - 1) / (k * (k + 2))), i = Math.acos(ci), r = Math.asin(Math.sin(i) / n); const D = 2 * (i - r) + k * (Math.PI - 2 * r); return k === 1 ? (Math.PI - D) / rad : (D - Math.PI) / rad; };
  /* Schwarzschild, units of rs */
  const deflect = b => { /* exact light bending for impact parameter b (in rs), by quadrature */
    const bc = 1.5 * Math.sqrt(3); if (b <= bc) return Infinity; let lo = 1.5, hi = b; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; (m / Math.sqrt(1 - 1 / m) > b) ? hi = m : lo = m; } const r0 = (lo + hi) / 2, n = 4000; let s = 0;
    for (let i = 0; i < n; i++) { const t = (i + .5) / n * Math.PI / 2, u = Math.sin(t); const w = (1 - 1 / r0) - (1 - u / r0) * u * u; s += Math.cos(t) / Math.sqrt(w) * (Math.PI / 2 / n); } return 2 * s - Math.PI; };
  /* Fresnel, unpolarised */
  const fres = (ci, n) => { const s2 = (1 - ci * ci) / (n * n); if (s2 > 1) return 1; const ct = Math.sqrt(1 - s2), a = (ci - n * ct) / (ci + n * ct), b = (n * ci - ct) / (n * ci + ct); return (a * a + b * b) / 2; };
  /* thin film reflectance: exact Airy sum, air | n | air, d in nm */
  const film = (l, d, ci, n) => { const s2 = (1 - ci * ci) / (n * n), ct = Math.sqrt(1 - s2), del = 4 * Math.PI * n * d * ct / l; const R = r => { const q = r * r, f = 4 * q / (1 - q) ** 2, s = Math.sin(del / 2) ** 2; return f * s / (1 + f * s); }; return (R((ci - n * ct) / (ci + n * ct)) + R((n * ci - ct) / (n * ci + ct))) / 2; };
  /* Airy function Ai, by series near zero and asymptotics beyond */
  const airy = x => { if (x > 4.5) { const z = 2 / 3 * x ** 1.5; return Math.exp(-z) / (2 * Math.sqrt(Math.PI) * x ** .25) * (1 - 5 / 72 / z + 385 / 10368 / (z * z)); }
    if (x < -5.5) { const a = -x, z = 2 / 3 * a ** 1.5; return (Math.sin(z + Math.PI / 4) * (1 - 385 / 10368 / (z * z)) - Math.cos(z + Math.PI / 4) * 5 / 72 / z) / (Math.sqrt(Math.PI) * a ** .25); }
    let f = 1, g = x, a = 1, b = x, x3 = x ** 3; for (let k = 1; k < 60; k++) { a *= x3 / ((3 * k - 1) * 3 * k); b *= x3 / (3 * k * (3 * k + 1)); f += a; g += b; if (Math.abs(a) + Math.abs(b) < 1e-16) break; } return .355028053887817 * f - .258819403792807 * g; };
  /* Light scattered by a water drop of radius a (mm), per steradian, against angle from the antisolar point (deg).
     Geometric optics with Fresnel losses; the two bows use Airy's wave theory. Returns Float32Array RGB, white sun = 1. */
  const dropPhase = (a, N = 1024, max = 75, blur = .27) => {
    const out = new Float64Array(N * 3), st = max / N, NI = 1500; let white = [0, 0, 0]; const sm = new Float64Array(N * 3);
    for (let l = 400; l <= 690; l += 10) {
      const n = nWater(l), S = planck(l, 5772) / 1e13, m = xyz2rgb(cie(l)), x = 2 * Math.PI * a * 1e6 / l, bins = [new Float64Array(N), new Float64Array(N), new Float64Array(N)];
      for (let j = 0; j < 3; j++) white[j] += S * m[j];
      const row = new Float64Array(N);
      for (let q = 0; q < NI; q++) { const i = (q + .5) / NI * Math.PI / 2, si = Math.sin(i), r = Math.asin(si / n), R = fres(Math.cos(i), n), w = si * Math.cos(i) * (Math.PI / 2 / NI) * 2 * Math.PI / Math.PI;
        const put = (D, T, b) => { D = Math.abs(((D % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI); const u = (180 - D / rad) / st, k = Math.floor(u); if (k >= 0 && k < N) b[k] += w * T / (2 * Math.PI * Math.max(Math.sin(D), .004) * st * rad); };
        put(Math.PI - 2 * i, R, bins[0]); put(2 * (i - r) + Math.PI - 2 * r, (1 - R) ** 2 * R, bins[1]); put(2 * (i - r) + 2 * (Math.PI - 2 * r), (1 - R) ** 2 * R * R, bins[2]); }
      for (let k = 0; k < N; k++) row[k] += bins[0][k];
      for (const p of [2, 3]) { const k = p - 1, B = bins[k], c = bowAngle(n, k), dirn = k === 1 ? 1 : -1; const hh = (p * p - 1) ** 2 / (p * p) * Math.sqrt((p * p - n * n) / (n * n - 1) ** 3), kap = Math.cbrt(x * x / hh);
        const env = d => { const u = (c - dirn * d) / st, k0 = Math.round(u); let s = 0, w = 0; for (let z = -4; z <= 4; z++) if (k0 + z >= 0 && k0 + z < N) { s += B[k0 + z]; w++; } return w ? s / w * Math.sqrt(d * rad) : 0; };
        const A0 = env(1.2); for (let j = 0; j < N; j++) { const d = dirn * (c - (j + .5) * st); const s = kap * d * rad; if (s < -9) continue; const A = d > 1.2 ? env(d) : A0; const ai = s > 260 ? 1 / (2 * Math.PI * Math.sqrt(s)) / 1 : airy(-s) ** 2; row[j] += A * 2 * Math.PI * Math.sqrt(kap) * ai; } }
      for (let k = 0; k < N; k++) for (let j = 0; j < 3; j++) out[k * 3 + j] += row[k] * S * m[j];
    }
    /* the Sun is a disc half a degree wide, which softens everything */
    const w = Math.max(1, Math.round(blur / st)); for (let k = 0; k < N; k++) for (let j = 0; j < 3; j++) { let s = 0, t = 0; for (let z = -w; z <= w; z++) { const q = V_(k + z, 0, N - 1), g = Math.sqrt(Math.max(.02, 1 - (z / (w + .5)) ** 2)); s += out[q * 3 + j] * g; t += g; } sm[k * 3 + j] = s / t / white[j]; }
    return sm;
  };
  const V_ = (x, a, b) => Math.min(b, Math.max(a, x));
  const prismDev = (n, A, i) => { const r1 = Math.asin(Math.sin(i) / n), r2 = A - r1, s = n * Math.sin(r2); return Math.abs(s) > 1 ? NaN : i + Math.asin(s) - A; };
  const sci = (v, d = 1) => { if (!isFinite(v)) return '∞'; const e = Math.floor(Math.log10(Math.abs(v))); if (e < 5 && e > -3) return v.toLocaleString('en-US', { maximumFractionDigits: e >= 2 ? 0 : d + 1 }); return (v / 10 ** e).toFixed(d) + ' × 10' + String(e).replace(/./g, m => ({ '-': '⁻' }[m] || '⁰¹²³⁴⁵⁶⁷⁸⁹'[m])); };
  return { h, c, kB, G, Msun, Rsun, AU, eV, sigma, rad, cie, xyz2rgb, fit, planck, wien, blackXYZ, blackRGB, css, nWater, nBK7, nSF11, nDiamond, bowAngle, deflect, fres, film, prismDev, airy, dropPhase, sci };
})();
if (typeof module !== 'undefined') module.exports = PH;
