/* Glass: every photon has one wavelength and refracts by the measured index for that wavelength. Unit = 3 cm. */
"use strict";
{
const MAXP = 80;
const SHARED = `
uniform vec4 uPl[${MAXP}];uniform int uN;uniform float uBall,uTop;uniform vec4 uBc;uniform vec3 uB1,uB2;uniform float uDisp;
float ior(float l){float x=l*l*1e-6;return sqrt(1.+uB1.x*x/(x-uB2.x)+uB1.y*x/(x-uB2.y)+uB1.z*x/(x-uB2.z));}
/* nearest entry or exit of a convex solid. inside: exit */
bool solid(vec3 o,vec3 d,bool ins,out float t,out vec3 n){
  if(uBall>.5){vec3 q=o-uBc.xyz;float b=dot(q,d),h=b*b-dot(q,q)+uBc.w*uBc.w;if(h<0.)return false;h=sqrt(h);t=ins?-b+h:-b-h;if(t<1e-4)return false;n=normalize(q+d*t);return true;}
  float a=-1e9,b=1e9;vec3 na=vec3(0),nb=vec3(0);for(int i=0;i<uN;i++){float k=dot(uPl[i].xyz,d),s=uPl[i].w-dot(uPl[i].xyz,o);if(abs(k)<1e-7){if(s<0.)return false;continue;}float r=s/k;if(k<0.){if(r>a){a=r;na=uPl[i].xyz;}}else if(r<b){b=r;nb=uPl[i].xyz;}}
  if(ins){t=b;n=nb;return b>1e-6;}t=a;n=na;return a<b&&a>1e-4;}
float fres(float ci,float n){float s2=(1.-ci*ci)/(n*n);if(s2>=1.)return 1.;float ct=sqrt(1.-s2);float a=(ci-n*ct)/(ci+n*ct),b=(n*ci-ct)/(n*ci+ct);return .5*(a*a+b*b);}
/* one interaction; xi picks reflection or refraction with Fresnel odds */
void bounce(inout vec3 o,inout vec3 d,inout bool ins,float t,vec3 n,float ni,float xi){o+=d*t;vec3 m=ins?-n:n;float ci=min(-dot(d,m),1.);float e=ins?1./ni:ni;float F=fres(ci,e);if(xi<F)d=reflect(d,m);else{d=normalize(refract(d,m,1./e));ins=!ins;}o+=d*2e-5;}
/* white-balanced colour of a single wavelength; uniform over 400..690 averages to white */
vec3 specRGB(float l){vec3 c=xyz2rgb(cie(l))*planck(l,5772.);return c*vec3(${(() => { const s = [0, 0, 0]; let n = 0; for (let l = 400; l <= 690; l += 1) { const c = PH.xyz2rgb(PH.cie(l)), p = PH.planck(l, 5772) / PH.planck(560, 5772); for (let j = 0; j < 3; j++) s[j] += c[j] * p; n++; } return s.map(v => (n / v).toFixed(5)).join(','); })()});}
`;
const EMIT = `uniform vec3 uSun,uSx,uSy,uSc;uniform vec2 uSl;uniform float uSeed;
void emit(int id,out vec3 o,out vec3 d,out float l){pcgState=uint(id)*7919u+uint(uSeed)*104729u+17u;rnd();rnd();vec2 h=vec2(rnd(),rnd())*2.-1.;l=400.+290.*rnd();
  /* the Sun is half a degree across, so shadows and spectra have soft edges */
  float a=rnd()*TAU,r=sqrt(rnd())*.0042;d=normalize(-uSun+(uSx*cos(a)+uSy*sin(a))*r);o=uSc+uSx*h.x*uSl.x+uSy*h.y*uSl.y;}
`;
/* light side: scatter photons onto the paper */
const PV = SHARED + EMIT + `uniform float uExt;out vec3 vC;
void main(){vec3 o,d;float l;emit(gl_VertexID,o,d,l);float ni=ior(l);bool ins=false;vC=vec3(0);gl_PointSize=1.;gl_Position=vec4(9,9,9,1);bool hitG=false;
  for(int i=0;i<14;i++){float t;vec3 n;bool h=solid(o,d,ins,t,n);float tt=d.y<0.?-o.y/d.y:1e9;if(!ins&&tt<(h?t:1e8)){vec3 p=o+d*tt;gl_Position=vec4(p.xz/uExt,0,1);vC=specRGB(l);return;}if(!h)return;hitG=true;bounce(o,d,ins,t,n,ni,rnd());}}`;
const PF = `in vec3 vC;out vec4 o;uniform float uE;void main(){o=vec4(vC*uE,1);}`;
/* the beam itself, faintly visible as if in dusty air */
const LV = SHARED + EMIT + `uniform vec3 uEye;uniform mat3 uCam;uniform float uF;out vec4 vC;
void main(){int s=gl_VertexID/2%5,e=gl_VertexID%2,id=gl_VertexID/10;vec3 o,d;float l;emit(id,o,d,l);float ni=ior(l);bool ins=false;vec3 a=o,b=o;bool ok=true,inn=false;
  for(int i=0;i<=s;i++){float t;vec3 n;a=o;inn=ins;bool h=solid(o,d,ins,t,n);float tt=d.y<0.?-o.y/d.y:1e9;if(!ins&&tt<(h?t:1e8)){b=o+d*tt;if(i<s)ok=false;break;}if(!h){b=o+d*9.;if(i<s)ok=false;break;}b=o+d*t;bounce(o,d,ins,t,n,ni,rnd());}
  vec3 p=e==0?a:b;vec3 q=(p-uEye)*uCam;gl_Position=vec4(q.x*uF*2.*uRes.y/uRes.x,q.y*uF*2.,0,-q.z);if(!ok||-q.z<.02)gl_Position=vec4(9,9,9,1);
  vec3 dir=normalize(b-a),v=normalize(p-uEye);float sn=max(length(cross(dir,v)),.15);vC=vec4(specRGB(l)*(inn?1.6:1.)/sn/max(-q.z,.3),1);}`;
const LF = `in vec4 vC;out vec4 o;uniform float uE;void main(){o=vec4(vC.rgb*uE,1);}`;
/* camera side */
const FS = SHARED + `
uniform vec3 uEye;uniform mat3 uCam;uniform float uF,uExt,uKey;uniform sampler2D uTab;uniform vec3 uTint;
vec3 paper(vec3 p){vec2 q=rot(-.12)*(p.xz-vec2(1.0,.1));vec2 b=abs(q)-vec2(4.3,2.75);float s=max(b.x,b.y);float f=fbm2(p.xz*38.,3);
  vec3 desk=mix(vec3(.030,.020,.014),vec3(.075,.045,.026),smoothstep(.3,.75,fbm2(vec2(p.x*.9,p.z*13.)+.7*fbm2(p.xz*.8,3),5)));return mix(vec3(.80,.785,.75)*(.955+.09*f),desk,smoothstep(-.004,.004,s))*(s>0.?mix(.35,1.,smoothstep(0.,.10,s)):1.);}
/* a dark room with a tall window and a soft lamp */
vec3 room(vec3 d){vec3 L=vec3(.010,.012,.016)*(1.+.8*d.y);
  vec3 w=normalize(vec3(-.55,.52,.72));vec3 wx=normalize(cross(vec3(0,1,0),w)),wy=cross(w,wx);float c=dot(d,w);if(c>0.){vec2 q=vec2(dot(d,wx),dot(d,wy))/c;vec2 b=abs(q)-vec2(.30,.44);float m=smoothstep(.02,-.02,max(b.x,b.y));m*=smoothstep(.012,.024,abs(q.x))*smoothstep(.012,.024,abs(abs(q.y)-.15));L+=vec3(1.5,1.9,2.5)*m*(.8+.5*q.y);}
  vec3 k=normalize(vec3(.72,.55,-.55));L+=vec3(1.3,.95,.62)*smoothstep(.955,.985,dot(d,k))*1.5;L+=vec3(.10,.11,.14)*smoothstep(.0,.9,d.y);return L;}
float ao(vec3 p){vec3 c=uBc.xyz;float r=uBc.w;vec3 v=c-p;float l=length(v);return 1.-.75*pow(min(r/l,1.),2.)*max(v.y/l,0.);}
vec3 table(vec3 p){vec3 a=paper(p);vec3 c=texture(uTab,p.xz/uExt*.5+.5).rgb;float edge=smoothstep(1.,.9,max(abs(p.x),abs(p.z))/uExt);float fall=exp(-dot(p.xz,p.xz)*.035);
  return a*(vec3(.030,.036,.047)*uKey*ao(p)*fall+c*edge);}
void main(){seed(gl_FragCoord.xy,uFrame);vec3 A=vec3(0);const int SP=3;
  for(int s=0;s<SP;s++){vec2 q=(gl_FragCoord.xy+vec2(rnd(),rnd())-1.*.5-.5*uRes)/uRes.y;vec3 d=normalize(uCam*vec3(q,-uF)),o=uEye;
    /* a little depth of field */
    float fd=length(uEye-uBc.xyz);vec3 fp=o+d*fd;float an=rnd()*TAU,rr=sqrt(rnd())*.012;o+=uCam*vec3(cos(an)*rr,sin(an)*rr,0);d=normalize(fp-o);
    float l=400.+290.*fract((float(s)+rnd())/float(SP)+uFrame*.618034);float ni=ior(l);vec3 w=vec3(1);bool ins=false,g=false;vec3 L=vec3(0);
    for(int i=0;i<18;i++){float t;vec3 n;bool h=solid(o,d,ins,t,n);float tt=d.y<0.?-o.y/d.y:1e9;
      if(!ins&&tt<(h?t:1e8)){L=table(o+d*tt)*exp(-max(0.,tt-6.)*.12);break;}
      if(!h){L=room(d);break;}
      if(ins)w*=exp(-uTint*t);g=true;bounce(o,d,ins,t,n,ni,rnd());}
    A+=g?L*w*specRGB(l):L*w;}
  o=vec4(max(A/float(SP),vec3(-4)),1);}`;
/* Sellmeier terms: crown glass BK7, dense flint SF11, diamond, water (three-term fit of the Daimon data) */
const MAT = {
  bk7: { n: 'crown glass', b: [1.03961212, .231792344, 1.01046945], c: [.00600069867, .0200179144, 103.560653], f: PH.nBK7, t: [.012, .004, .010] },
  sf11: { n: 'dense flint glass', b: [1.73759695, .313747346, 1.89878101], c: [.013188707, .0623068142, 155.23629], f: PH.nSF11, t: [.006, .008, .030] },
  dia: { n: 'diamond', b: [4.3356, .3306, 0], c: [.1060 ** 2, .1750 ** 2, 1], f: PH.nDiamond, t: [.004, .004, .005] }
};
const S = 1.7;
function prism(i) { /* i: angle of incidence in degrees. Beam runs along +x at z = 0 */
  const a = Math.PI + i * PH.rad, n1 = [Math.cos(a), 0, Math.sin(a)], r = S / (2 * Math.sqrt(3)), hit = [-.35, 0, .0], tg = [n1[2], 0, -n1[0]], c = V.add(V.sub(hit, V.mul(n1, r)), V.mul(tg, .22));
  const P = [0, 1, 2].map(k => { const q = a + k * 2 * Math.PI / 3, n = [Math.cos(q), 0, Math.sin(q)]; return [...n, V.dot(n, c) + r]; }); P.push([0, 1, 0, 1.25], [0, -1, 0, 0]); return { P, c: [c[0], .62, c[2]], r: .85, top: 1.25 };
}
function diamond(rot) { const P = [], D = PH.rad, g = .02, add = (th, ph, d) => P.push([Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph), d]);
  P.push([0, 1, 0, .322]); for (let k = 0; k < 8; k++) { add(34.5 * D, k * 45 * D, Math.sin(34.5 * D) + Math.cos(34.5 * D) * g); add(22 * D, (22.5 + 45 * k) * D, Math.sin(22 * D) * .606 + Math.cos(22 * D) * .322); add(Math.PI - 40.75 * D, k * 45 * D, Math.sin(40.75 * D) + Math.cos(40.75 * D) * g); }
  for (let k = 0; k < 16; k++) { const f = (11.25 + 22.5 * k) * D; add(40.5 * D, f, Math.sin(40.5 * D) * 1.0 + Math.cos(40.5 * D) * g); add(Math.PI - 42.1 * D, f, Math.sin(42.1 * D) * 1.0 + Math.cos(42.1 * D) * g); add(Math.PI / 2, f, 1); }
  /* lay it down on one pavilion facet, then turn it */
  const t = -40.75 * D, ct = Math.cos(t), st = Math.sin(t), cr = Math.cos(rot * D), sr = Math.sin(rot * D), sc = 1.05, low = (Math.sin(40.75 * D) + Math.cos(40.75 * D) * g) * sc;
  const Q = P.map(([x, y, z, d]) => { const X = x * ct - y * st, Y = x * st + y * ct; const X2 = X * cr - z * sr, Z2 = X * sr + z * cr; const n = [X2, Y, Z2]; return [...n, d * sc + n[1] * low]; }); return { P: Q, c: [0, low, 0], r: 1.05, top: 2 };
}
let pr, pt, ln, tab, acc, tmp, vao, n = 0, cp, geo;
CH.push({
  id: 'glass', nav: 'Glass', tone: '#16130f', accent: '#ffe08a', scale: .8, fixed: false,
  where: 'A desk by a window', title: 'White is every colour at once',
  next: 'Ask what light really is',
  lead: ['Light slows down inside glass, and violet slows a little more than red. Meet the surface at an angle, and that small difference in speed becomes a difference in direction.',
    'Newton did this in 1666 with a hole in his shutter. People said the glass was staining the light. He passed one colour through a second prism, it stayed the same, and that settled it.'],
  params: [{ k: 'i', label: 'Turn the glass', min: 34, max: 84, v: 73, fmt: v => APP.cur && APP.cur.P.shape ? Math.round((v - 34) * 7.2) + '°' : v.toFixed(1) + '° to the beam' }, { k: 'el', label: 'Height of the Sun', min: 3, max: 60, v: 13, fmt: v => v.toFixed(0) + '°' }],
  state: { shape: 0, mat: 1 },
  picksLabel: 'Object',
  picks: [{ label: 'Flint prism', set: { shape: 0, mat: 1, el: 13 } }, { label: 'Crown prism', set: { shape: 0, mat: 0, el: 13 } }, { label: 'Diamond', set: { shape: 1, mat: 2, el: 38 } }, { label: 'Crystal ball', set: { shape: 2, mat: 0, el: 34 } }],
  hint: 'Drag to look around. Pause, and the picture sharpens',
  fig: { h: 180, alt: 'How far the prism turns each colour, against the angle of the beam', draw(x, w, h, acc) {
    const m = [MAT.bk7, MAT.sf11, MAT.dia][APP.cur.P.mat], P = APP.cur.P, b = h - 20; if (P.shape) { const y0 = m.f(700), y1 = m.f(400), Y = v => b - 8 - (v - y0) / (y1 - y0) * (b - 30); x.lineWidth = 3; for (let l = 400; l < 700; l += 4) { x.strokeStyle = PH.css(PH.fit(PH.xyz2rgb(PH.cie(Math.max(415, Math.min(680, l)))))); x.beginPath(); x.moveTo((l - 400) / 300 * w, Y(m.f(l))); x.lineTo((l - 396) / 300 * w + .5, Y(m.f(l + 4))); x.stroke(); } x.fillText('index ' + y1.toFixed(3), 8, 14); x.textAlign = 'right'; x.fillText(y0.toFixed(3), w, b - 16); x.textAlign = 'left'; x.fillText('400 nm', 0, h - 4); x.textAlign = 'right'; x.fillText('700 nm', w, h - 4); x.textAlign = 'left'; return; }
    const A = 60 * PH.rad, X = v => (v - 34) / 50 * w, lo = PH.prismDev(m.f(700), A, Math.asin(Math.min(1, m.f(700) * .5))) / PH.rad - 2, Y = v => b - (v - lo) / 22 * (b - 8);
    for (let l = 410; l <= 690; l += 14) { x.strokeStyle = PH.css(PH.fit(PH.xyz2rgb(PH.cie(l)))); x.lineWidth = 1.6; x.beginPath(); let s = 0; for (let i = 34; i <= 84; i += .5) { const d = PH.prismDev(m.f(l), A, i * PH.rad) / PH.rad; if (!isFinite(d)) continue; x[s++ ? 'lineTo' : 'moveTo'](X(i), Y(d)); } x.stroke(); }
    x.strokeStyle = '#fff'; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(X(P.i), 0); x.lineTo(X(P.i), b); x.stroke(); x.setLineDash([]); x.fillStyle = '#b9afa3'; x.fillText('beam angle', 0, h - 4); x.textAlign = 'right'; x.fillText('turned further ↑', w, h - 4); x.textAlign = 'left';
  } },
  read() { const m = [MAT.bk7, MAT.sf11, MAT.dia][this.P.mat], A = 60 * PH.rad; const d = l => { const v = PH.prismDev(m.f(l), A, this.P.i * PH.rad) / PH.rad; return isFinite(v) ? v : null; }; const g = d(550), r = d(680), v = d(420);
    return [['Green light is turned by', this.P.shape ? 'many ways' : g === null ? 'trapped inside' : g.toFixed(1) + '°'], ['Red to violet spread', this.P.shape ? 'many ways' : r === null || v === null ? 'part trapped' : (v - r).toFixed(1) + '°'], ['Speed of red inside', Math.round(299792 / m.f(680) / 100) / 10 + ',000 km/s'], ['Speed of violet inside', Math.round(299792 / m.f(420) / 100) / 10 + ',000 km/s']].map(([a, b]) => [a, String(b).replace(/(\d+)\.(\d),000/, (_, p, q) => p + ',' + q + '00')]); },
  quest: { ask: 'With the flint prism, find the angle at which green light is turned least. Use the figure, then look at the path inside the glass.', win: 'At the least turn the light crosses the prism evenly, entering and leaving at matching angles. That one angle is how opticians measure an index to five decimal places.', test() { const P = APP.cur.P, i = Math.asin(PH.nSF11(550) / 2) / PH.rad; return !P.shape && P.mat === 1 && Math.abs(P.i - i) < .8; } },
  law: { eq: '<i>n</i>(λ) = <i>c</i> / <i>v</i>(λ)', say: 'The index is how many times slower light travels in the glass than in empty space, and it depends on the wavelength. Diamond’s index is 2.42, so light inside it meets most facets too steeply to leave. It bounces around, splits, and comes out as fire.' },
  deep: ['About two hundred thousand photons are fired from the Sun in every frame. Each has its own wavelength and bends by the measured index for that wavelength, given by the Sellmeier formula glassmakers publish. Where they land on the paper is the picture you see on the paper.',
    'At each surface a photon either reflects or passes, by chance, with the odds given by Fresnel’s equations. Your view is traced the same way in reverse. The image starts grainy and settles as chance averages out.',
    'The diamond is a round brilliant with 57 facets in the usual proportions, resting on its side.',
    'The cheats: the beam in the air is drawn as though the room were dusty, and is not bent again where you see it through the glass. The room is only a window, a lamp and a desk.'],
  tour: { each: 8.5, lines: ['Light slows down in glass, and violet slows the most.', 'So a prism fans white light into everything it was made of.', 'A diamond does the same, many times over.', 'White was never a colour. It was all of them.'],
    run(t, dt, set) { const c = APP.cur.cam, P = APP.cur.P; if (t < .5) { if (P.shape) { set('shape', 0); set('mat', 1); set('el', 13); } if (!this.a || APP.frames % 90 === 0) { this.a = 1; set('i', 74 - 24 * t); } } else if (!P.shape) { set('shape', 1); set('mat', 2); set('el', 38); } c.t.yaw += dt * .025; } },
  init() {
    pr = E.prog(FS); pt = E.prog(PF, PV); ln = E.prog(LF, LV); cp = E.prog(`uniform sampler2D a,b;uniform float k;void main(){o=mix(texture(b,uv),texture(a,uv),k);}`);
    tmp = E.target(1024, 1024); acc = E.target(1024, 1024); tab = E.target(1024, 1024); vao = E.gl.createVertexArray();
    this.cam = new Orbit({ yaw: .30, pitch: .66, dist: 5.6, min: 2.2, max: 11, pmin: .04, pmax: 1.5, at: [.55, .35, 0] }); this.geo();
  },
  geo() { const P = this.P; geo = P.shape === 0 ? prism(P.i) : P.shape === 1 ? diamond((P.i - 34) * 7.2) : { P: [[0, 1, 0, 1]], c: [0, 1, 0], r: 1, top: 2 }; const f = new Float32Array(MAXP * 4); geo.P.forEach((p, i) => f.set(p, i * 4)); geo.f = f; n = 0;
    const el = P.el * PH.rad, s = P.shape === 0 ? [-Math.cos(el), Math.sin(el), 0] : V.norm([-Math.cos(el) * .8, Math.sin(el), -Math.cos(el) * .6]); geo.s = s; geo.sx = V.norm(V.cross([0, 1, 0], s)); geo.sy = V.cross(s, geo.sx); if (this.cam) this.cam.at = P.shape ? [.35, .55, .1] : [1.15, .25, .75]; },
  changed() { if (geo) this.geo(); },
  opt: () => ({ still: true, maxAcc: 420, exposure: 3.4, bloom: .07, vignette: .3, punch: .6 }),
  frame(t) {
    const gl = E.gl, P = this.P, m = [MAT.bk7, MAT.sf11, MAT.dia][P.mat], c = this.cam, slit = P.shape === 0; if (E.accum === 0 && n > 3) n = Math.min(n, 400);
    const ext = 5, G = { uPl: geo.f, uN: geo.P.length, uBall: P.shape === 2 ? 1 : 0, uBc: [...geo.c, geo.r], uB1: m.b, uB2: m.c, uTint: m.t };
    /* slit beam for the prism, broad sunlight for the others */
    const sl = slit ? [.075, .50] : [2.3, 2.3], tgt = slit ? [-.35, .56, 0] : [0, .7, 0], sc = V.add(tgt, V.mul(geo.s, slit ? 3.4 : 7)), M = 200000, L = { ...G, uSun: geo.s, uSx: geo.sx, uSy: geo.sy, uSc: sc, uSl: sl, uSeed: E.frameId % 60000 };
    const pass = (pg, tg, u, f) => { E.finish(pg); gl.bindFramebuffer(gl.FRAMEBUFFER, tg.fb); gl.viewport(0, 0, tg.w, tg.h); gl.useProgram(pg.p); gl.bindVertexArray(vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); E.setU(pg, { uRes: [tg.w, tg.h], uTime: 0, ...L, ...u }); f(); gl.disable(gl.BLEND); };
    /* irradiance per texel = power / texel area */
    const texel = (2 * ext / 1024) ** 2, area = 4 * sl[0] * sl[1], sun = slit ? 9 : 1.15;
    gl.bindFramebuffer(gl.FRAMEBUFFER, tmp.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const reps = n < 3 ? 3 : 1; for (let r = 0; r < reps; r++) pass(pt, tmp, { uExt: ext, uE: sun * area / M / texel / reps / Math.PI, uSeed: (E.frameId * 3 + r) % 60000 }, () => gl.drawArrays(gl.POINTS, 0, M));
    E.draw(cp, tab, { a: tmp, b: acc, k: 1 / (n + 1) }); const q = tab; tab = acc; acc = q; n++;
    const nar = V.clamp((1.5 - (t.w || 3) / (t.h || 2)) / .5, 0, 1); c.at[0] = .55 - .62 * nar; /* keep the glass in view on narrow screens */
    const U = { uEye: c.eye, uCam: c.mat, uF: 1.45 - .22 * nar };
    E.draw(pr, t, { ...G, ...U, uExt: ext, uTab: acc, uKey: slit ? .42 : 1.1 });
    if (slit) { const K = 5000; pass(ln, t, { ...U, uE: .020 * (t.h / 700) * 5000 / K / 4 }, () => gl.drawArrays(gl.LINES, 0, K * 10)); }
  }
});
}
