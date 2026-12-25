/* Two slits: the wave equation solved on a grid for each slit separately, and photons landing one at a time by the resulting odds. */
"use strict";
{
const NX = 448, NY = 720, SX = 2.8, SZ = SX * NY / NX, WALL = 1.5, DW = 1440, DH = 480;
/* rg: slit A now and before; ba: slit B now and before */
const STEP = `uniform sampler2D a;uniform float uT,uL,uGap,uWid,uA,uB;
void main(){ivec2 i=ivec2(gl_FragCoord.xy),m=ivec2(${NX - 1},${NY - 1});vec4 c=texelFetch(a,i,0);
#define G(x,y) texelFetch(a,clamp(i+ivec2(x,y),ivec2(0),m),0)
  vec4 e=G(1,0),w=G(-1,0),n=G(0,1),s=G(0,-1),d=G(1,1)+G(-1,1)+G(1,-1)+G(-1,-1);
  vec4 lap=(4.*(e+w+n+s)+d-20.*c)/6.;const float C=.25;
  vec2 nx=2.*c.xz-c.yw+C*vec2(lap.x,lap.z);
  /* soft edges soak waves up so nothing reflects */
  float y=float(i.y),x=float(i.x);float q=max(max(28.-y,y-${NY - 29}.),x-${NX - 29}.)/28.;float k=q>0.?q*q*.16:0.;nx=mix(nx,c.xz,k)*(1.-k*.35);
  if(i.x==0){float ph=uT*TAU*.5/uL;float r=smoothstep(0.,60.,uT);float h=uWid*.5,mid=${NY / 2}.;nx.x=uA*r*sin(ph)*smoothstep(h+1.,h-1.,abs(y-mid+uGap*.5));nx.y=uB*r*sin(ph)*smoothstep(h+1.,h-1.,abs(y-mid-uGap*.5));}
  o=vec4(nx.x,c.x,nx.y,c.z);}`;
const AVG = `uniform sampler2D a,b;uniform float k,uCo;void main(){vec4 f=texture(a,uv);float I=uCo>.5?(f.x+f.z)*(f.x+f.z):f.x*f.x+f.z*f.z;o=vec4(mix(texture(b,uv).r,I,k),0,0,1);}`;
const DVS = `in vec3 d;out float vB;uniform float uS;void main(){gl_Position=vec4(d.xy,0,1);gl_PointSize=uS*(.8+.5*d.z);vB=1.;}`;
const DFS = `in float vB;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;o=vec4(exp(-dot(q,q)*4.5));}`;
const FS = `uniform vec3 uEye;uniform mat3 uCam;uniform float uF,uGapW,uWidW,uLW,uPh,uCo,uA,uB,uGain;uniform vec3 uCol;uniform sampler2D uW,uI,uDots;uniform vec4 uFl[8];
const float SX=${SX.toFixed(3)},SZ=${(SZ / 2).toFixed(4)},WH=${WALL.toFixed(2)};
float amp(vec2 p){if(p.x>SX||abs(p.y)>SZ)return 0.;vec4 f=texture(uW,vec2(p.x/SX,p.y/(2.*SZ)+.5));return uCo>.5?f.x+f.z:sqrt(f.x*f.x+f.z*f.z)*.9;}
float inc(vec2 p){float x=p.x;return sin(x/uLW*TAU+uPh);}
bool box(vec3 o,vec3 d,vec3 a,vec3 b,out float t,out vec3 n){vec3 i=1./d,t0=(a-o)*i,t1=(b-o)*i,mn=min(t0,t1),mx=max(t0,t1);float A=max(mn.x,max(mn.y,mn.z)),B=min(mx.x,min(mx.y,mx.z));t=A;n=-sign(d)*step(mn.yzx,mn)*step(mn.zxy,mn);return A<B&&A>0.;}
/* light thrown on a surface by the bright strip where waves meet the screen */
vec3 screen(vec3 p){vec2 q=vec2(p.z/(2.*SZ)+.5,p.y/WH);vec3 c=vec3(.020,.021,.024)*(.9+.2*noise2(p.zy*240.));float D=texture(uDots,q).r;return c+uCol*D*uGain;}
void main(){vec2 px=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y;vec3 d=normalize(uCam*vec3(px,-uF)),e=uEye;vec3 L=vec3(.0035,.0038,.005)*(1.+px.y);float best=1e9;vec3 key=normalize(vec3(-.35,.85,.45));
  /* the screen */
  float t=(SX-e.x)/d.x;if(t>0.&&d.x>0.){vec3 p=e+d*t;if(p.y>0.&&p.y<WH&&abs(p.z)<SZ){best=t;L=screen(p);}}
  /* plate with two slits, built from three blocks */
  float g=uGapW*.5,h=uWidW*.5;float zz[4];zz[0]=-SZ;vec3 n;
  vec2 B[3];B[0]=vec2(-SZ,-g-h);B[1]=vec2(-g+h,g-h);B[2]=vec2(g+h,SZ);
  for(int i=0;i<3;i++){float T;if(box(e,d,vec3(-.028,0,B[i].x),vec3(0,.62,B[i].y),T,n)&&T<best){best=T;vec3 p=e+d*T;float br=.5+.5*noise2(vec2(p.z*4.,p.y*420.));vec3 m=vec3(.115,.118,.125)*(.7+.6*br);vec3 r=reflect(d,n);float sp=pow(max(dot(r,key),0.),18.);L=m*(max(dot(n,key),0.)*.8+.12)+vec3(.8,.85,.95)*sp*.35;
      if(n.x<-.5)L+=uCol*.16*exp(-p.y*3.2);else if(n.x>.5)L+=uCol*.05*exp(-p.y*5.);if(abs(n.z)>.5)L+=uCol*.9*exp(-p.y*1.6);}}
  /* the wave, drawn as a rippling sheet */
  if(d.y<0.){t=-e.y/d.y;vec3 p=e+d*t;const float A=.030;
    for(int i=0;i<3;i++){float hh=p.x>0.?amp(p.xz)*A*1.6:inc(p.xz)*A*.55;t=(hh-e.y)/d.y;p=e+d*t;}
    bool in_=p.x>0.&&p.x<SX&&abs(p.z)<SZ,pre=p.x<=0.&&p.x>-2.4&&abs(p.z)<SZ;
    if(t<best&&(in_||pre)){vec2 E=vec2(.007,0);float f,fx,fz,I;if(in_){f=amp(p.xz);fx=amp(p.xz+E)-f;fz=amp(p.xz+E.yx)-f;I=texture(uI,vec2(p.x/SX,p.z/(2.*SZ)+.5)).r;}else{f=inc(p.xz)*.35;fx=inc(p.xz+E)*.35-f;fz=0.;I=.055;}
      vec3 nn=normalize(vec3(-fx/E.x*A*1.6,1.,-fz/E.x*A*1.6));vec3 r=reflect(d,nn);float F=.03+.97*pow(1.-max(dot(-d,nn),0.),5.);
      float cr=max(f,0.);float b=sqrt(max(I,0.));vec3 c=uCol*(cr*cr*2.4+I*1.25+cr*b*.8);c+=mix(uCol,vec3(1),.55)*pow(max(dot(r,key),0.),60.)*(.08+1.6*b);
      vec3 rf=vec3(.004);/* reflections of screen and plate */if(r.x>0.){float q=(SX-p.x)/r.x;vec3 s=p+r*q;if(s.y>0.&&s.y<WH&&abs(s.z)<SZ)rf=screen(s);}
      float ed=smoothstep(0.,.10,SZ-abs(p.z));if(pre)ed*=smoothstep(-2.4,-1.6,p.x);best=t;L=vec3(.0035,.004,.0055)+(c*ed+rf*F);}
    else if(t<best){best=t;vec3 q=e+d*(-e.y/d.y);L=vec3(.010,.0095,.010)*exp(-dot(q.xz,q.xz)*.03)*(.8+.4*noise2(q.xz*60.));}}
  /* a spark where a photon has just landed */
  for(int i=0;i<8;i++){vec4 f=uFl[i];if(f.w<=0.)continue;vec3 c=vec3(SX-.004,f.y,f.x);float tc=dot(c-e,d);if(tc<0.||tc>best+.06)continue;float q=length(e+d*tc-c);L+=mix(uCol,vec3(1),.35)*f.w*(2.6*exp(-q*q*9000.)+.05*exp(-q*22.));}
  o=vec4(gamutFit(L),1);}`;
/* expected brightness along the screen: each point of each slit sends out a circular wave */
function pattern(P, n = NY) {
  const L = lam(P.l), k = 2 * Math.PI / L, D = NX, w = W, out = new Float64Array(n), A = P.mode === 1 ? [1, 0] : [1, 1];
  for (let y = 0; y < n; y++) { const s = [[0, 0], [0, 0]]; [-1, 1].forEach((q, j) => { if (!A[j]) return; for (let i = 0; i < 16; i++) { const y0 = NY / 2 + q * P.gap / 2 + ((i + .5) / 16 - .5) * w, dy = (y + .5) / n * NY - y0, r = Math.hypot(D, dy), a = D / r / Math.sqrt(r); s[j][0] += a * Math.cos(k * r); s[j][1] += a * Math.sin(k * r); } }); out[y] = P.mode === 2 ? s[0][0] ** 2 + s[0][1] ** 2 + s[1][0] ** 2 + s[1][1] ** 2 : (s[0][0] + s[1][0]) ** 2 + (s[0][1] + s[1][1]) ** 2; }
  return out;
}
const W = 11, lam = l => l / 550 * 15.5; /* wavelength in grid cells */
let P_, A, B, IA, IB, dots, S, vao, buf, pat, cdf;
CH.push({
  id: 'photon', nav: 'Photon', tone: '#0c0f12', accent: '#a6f5c0', scale: .85,
  where: 'A dark laboratory', title: 'It travels as a wave and lands as a dot',
  next: 'Arrive at the eye',
  lead: ['So what is this thing we have been following? Shine it at two narrow slits. Past them, ripples from both spread and cross. Where crest meets crest there is light. Where crest meets trough there is none.',
    'Now turn it down until only one photon is in the room at a time. Each lands whole, in one spot, apparently at random. Keep watching. The spots build stripes, as if each photon had gone through both slits.'],
  params: [{ k: 'rate', label: 'Photons', min: 1, max: 6000, v: 70, log: true, fmt: v => v < 1.6 ? '1 a second' : Math.round(v).toLocaleString('en-US') + ' a second' }, { k: 'l', label: 'Wavelength', min: 430, max: 680, v: 530, spec: true, fmt: v => Math.round(v) + ' nm' }, { k: 'gap', label: 'Distance between slits', min: 34, max: 210, v: 96, fmt: v => (v / lam(APP.cur && APP.cur.P.l || 530)).toFixed(1) + ' wavelengths' }],
  state: { mode: 0 },
  picksLabel: 'Slits', picks: [{ label: 'Both slits open', set: { mode: 0 } }, { label: 'One slit', set: { mode: 1 } }, { label: 'Watch which slit', set: { mode: 2 } }, { label: 'Clear the screen', run() { APP.cur.wipe(); } }],
  hint: 'Drag to look around, scroll to zoom',
  fig: { h: 150, alt: 'Count of photons landed at each place on the screen, with the predicted curve', draw(x, w, h, acc) {
    const b = h - 20, n = 90, c = new Float64Array(n); let m = 0; for (let i = 0; i < NY; i++) c[Math.floor(i / NY * n)] += S.hist[i]; let pm = 0; const pb = new Float64Array(n); for (let i = 0; i < NY; i++) pb[Math.floor(i / NY * n)] += pat[i]; const ps = pb.reduce((a, v) => a + v, 0); for (const v of pb) pm = Math.max(pm, v / ps); const top = Math.max(pm * Math.max(S.n, 1), Math.max(...c), 1);
    x.fillStyle = PH.css(PH.fit(PH.xyz2rgb(PH.cie(APP.cur.P.l)))); for (let i = 0; i < n; i++) { const v = c[i] / top * (b - 6); x.fillRect(i / n * w, b - v, w / n - .8, v); }
    x.strokeStyle = '#ffffffb0'; x.lineWidth = 1.5; x.beginPath(); for (let i = 0; i < n; i++) x[i ? 'lineTo' : 'moveTo']((i + .5) / n * w, b - pb[i] / ps * Math.max(S.n, 1) / top * (b - 6)); x.stroke(); x.fillText('bars: photons counted', 0, h - 4); x.textAlign = 'right'; x.fillText('line: wave prediction', w, h - 4); x.textAlign = 'left';
  } },
  read() { const P = this.P, sp = lam(P.l) * NX / P.gap; return [['Photons landed', S.n.toLocaleString('en-US')], ['Energy of each one', (PH.h * PH.c / (P.l * 1e-9) / PH.eV).toFixed(2) + ' eV'], ['Stripe spacing', P.mode ? 'no stripes' : (sp / lam(P.l)).toFixed(1) + ' wavelengths'], ['Can you predict the next dot?', 'only the odds']]; },
  quest: { ask: 'With both slits open, turn the light down below 20 photons a second and clear the screen. Wait for 150 to land. Are the stripes still there?', win: 'They are, though the photons went through one by one with no other to meet. Now try “Watch which slit”. Finding out which way each one went wipes the stripes away.', test() { const P = APP.cur.P; return P.mode === 0 && S.slow >= 150; } },
  law: { eq: '<i>P</i> = |ψ<sub>1</sub> + ψ<sub>2</sub>|²', say: 'Add the waves from each path first, then square to get the odds of landing. If anything in the world records which slit was used, the rule becomes |ψ₁|² + |ψ₂|², and the stripes vanish. Nobody has found a deeper reason than that.' },
  deep: ['The ripples come from solving the wave equation on a grid of 322,560 cells, four steps a frame, for each slit on its own. The page then adds the two waves, or adds only their strengths when the slits are being watched.',
    'Each dot is a random draw using the odds from the wave. That is all the theory gives you: exact odds, never certainty. The figure shows the count settling onto the curve.',
    'Experiments like this have been done with single photons, single electrons, and molecules of hundreds of atoms.',
    'The cheats: the wave you see is drawn enormously larger and slower than light. And no one can film a photon on the way, so nothing is drawn between slits and screen except the wave that sets the odds. Watching the slits is shown in its simplest, perfect form.'],
  tour: { each: 8.5, lines: ['But what is it, this thing we have followed?', 'Through two slits, it spreads and crosses itself like a wave.', 'Yet it always lands whole, in a single place.', 'One at a time, dot by dot, the wave appears.'],
    run(t, dt, set) { const c = APP.cur.cam; c.t.yaw = -.95 + .5 * t; c.t.dist = 5.2 - 1.2 * t; if (t <= .5 && APP.cur.P.rate !== 25) set('rate', 25); if (APP.cur.P.mode) set('mode', 0); if (t > .5) set('rate', 25 * Math.pow(160, (t - .5) * 2)); } },
  init() {
    P_ = { s: E.prog(STEP), v: E.prog(AVG), f: E.prog(FS), d: E.prog(DFS, DVS) };
    const mk = () => E.target(NX, NY, { fmt: 'rgba16f' }); A = E.target(NX, NY, { fmt: 'rgba32f', nearest: true }); B = E.target(NX, NY, { fmt: 'rgba32f', nearest: true }); IA = mk(); IB = mk(); dots = E.target(DW, DH); this.show = mk(); this.cp = E.prog(`uniform sampler2D a;void main(){o=texture(a,uv);}`);
    const gl = E.gl; vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, 3 * 4 * 512, gl.DYNAMIC_DRAW); E.finish(P_.d); const l = gl.getAttribLocation(P_.d.p, 'd'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0);
    this.cam = new Orbit({ yaw: -.78, pitch: .50, dist: 4.7, min: 1.6, max: 8, pmin: .06, pmax: 1.5, at: [1.15, .22, 0] }); S = { t: 0, n: 0, slow: 0, acc: 0, hist: new Uint32Array(NY), fl: [...Array(8)].map(() => [0, 0, 0, 0]), fi: 0 }; this.S = S;
    this.odds(); for (let i = 0; i < 260; i++) this.sim(4); this.land(420);
  },
  odds() { pat = pattern(this.P); cdf = new Float64Array(NY + 1); for (let i = 0; i < NY; i++) cdf[i + 1] = cdf[i] + pat[i]; },
  wipe() { S.n = S.slow = 0; S.hist.fill(0); const gl = E.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, dots.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
  changed(k) { if (!P_) return; if (k !== 'rate') { this.odds(); this.wipe(); } if (k === 'rate' && this.P.rate > 20) S.slow = 0; if (k === 'gap' || k === 'mode') S.fade = 1; },
  sim(n) { const P = this.P; for (let i = 0; i < n; i++) { S.t++; E.draw(P_.s, B, { a: A, uT: S.t, uL: lam(P.l), uGap: P.gap, uWid: W, uA: 1, uB: P.mode === 1 ? 0 : 1 }); const q = A; A = B; B = q; } E.draw(P_.v, IB, { a: A, b: IA, k: .035, uCo: P.mode === 2 ? 0 : 1 }); const q = IA; IA = IB; IB = q; },
  land(n) { const gl = E.gl, tot = cdf[NY]; while (n > 0) { const m = Math.min(512, n), d = new Float32Array(m * 3); for (let i = 0; i < m; i++) { const u = Math.random() * tot; let a = 0, b = NY; while (b - a > 1) { const c = (a + b) >> 1; cdf[c] <= u ? a = c : b = c; } const y = a + (u - cdf[a]) / (cdf[a + 1] - cdf[a]); S.hist[a]++; S.n++; if (this.P.rate <= 20) S.slow++; const z = y / NY * 2 - 1; let v; do v = .42 + .30 * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random()) * .9; while (v < .03 || v > .97); d.set([z, v * 2 - 1, Math.random()], i * 3); if (n < 40) { S.fl[S.fi++ % 8] = [z * SZ / 2, v * WALL, 0, 1]; } }
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); gl.bindFramebuffer(gl.FRAMEBUFFER, dots.fb); gl.viewport(0, 0, DW, DH); gl.useProgram(P_.d.p); gl.bindVertexArray(vao); E.setU(P_.d, { uS: 6.5 }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, m); gl.disable(gl.BLEND); n -= m; } },
  tick(dt) { S.acc += dt * this.P.rate; const n = Math.floor(S.acc); S.acc -= n; for (const f of S.fl) f[3] *= Math.exp(-dt * 7); if (n) this.land(n); this.sim(4); E.draw(this.cp, this.show, { a: A }); },
  opt: () => ({ taa: .45, exposure: 1.5, bloom: .10, vignette: .3, punch: .6 }),
  frame(t) { const c = this.cam, P = this.P, cell = SX / NX, rgb = PH.fit(PH.xyz2rgb(PH.cie(P.l))), m = Math.max(...rgb); E.draw(P_.f, t, { uEye: c.eye, uCam: c.mat, uF: 1.35, uW: this.show, uI: IA, uDots: dots, uGapW: P.gap * cell, uWidW: W * cell, uLW: -lam(P.l) * cell, uPh: S.t * Math.PI / lam(P.l), uCo: P.mode === 2 ? 0 : 1, uCol: rgb.map(v => v / m), uGain: 1.15 / (1 + S.n / 2600), uFl: new Float32Array(S.fl.flat()) }); }
});
window.WAVES = { pattern, get IA() { return IA; }, NX, NY };
}
