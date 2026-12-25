/* Inside the Sun: a random walk from the core. Lengths in solar radii. */
"use strict";
{
const N = 256, HL = 4096;
const BACK = `
uniform vec3 uEye;uniform mat3 uCam;uniform float uF,uGlow;
vec2 hit(vec3 e,vec3 d,float R){float b=dot(e,d),c=dot(e,e)-R*R,h=b*b-c;if(h<0.)return vec2(-1);h=sqrt(h);return vec2(-b-h,-b+h);}
float ridg(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*(1.-abs(2.*noise3(p)-1.));p=M3*p*2.1;a*=.5;}return s;}
void main(){vec2 q=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y;vec3 d=normalize(uCam*vec3(q,-uF));vec3 L=vec3(0);
  vec2 h=hit(uEye,d,1.);float j=hash12(gl_FragCoord.xy+fract(uFrame*.618)*50.);
  if(h.y>0.){
    /* far inner wall: the churning outer layer seen from inside */
    vec3 p=uEye+d*h.y;float mu=dot(p,d);vec3 w=p+.2*(vec3(noise3(p*4.),noise3(p*4.+7.),noise3(p*4.+13.))-.5);
    float c=ridg(w*7.+vec3(0,uTime*.02,0),5);float g=ridg(w*34.,4);
    vec3 wall=mix(vec3(.09,.006,.001),vec3(1.25,.24,.025),pow(c,3.2)*1.3+.25*pow(g,4.));
    L+=wall*.17*(.35+.65*mu);
    /* glass-like rim of the near side */
    float mn=h.x>0.?-dot(uEye+d*h.x,d):1.;L+=vec3(1.,.36,.10)*pow(1.-mn,4.)*.50;
    /* interior glow: density falls about tenfold every quarter radius, temperature from 15.7 to 2 million K */
    float t0=max(h.x,0.),dt=(h.y-t0)/40.;vec3 G=vec3(0);
    for(int i=0;i<40;i++){vec3 x=uEye+d*(t0+(float(i)+j)*dt);float r=length(x);
      float core=exp(-r*r*46.);float rad=exp(-r*4.6)*.30;
      float tu=.55+.9*fbm3(x*7.+vec3(0,uTime*.05,0),3);
      vec3 col=mix(vec3(1.,.20,.018),vec3(1.,.74,.40),exp(-r*r*11.));
      G+=col*(core*4.6+rad*1.25*tu)*dt;
      /* the convective layer, drawn as faint rising plumes */
      float cz=smoothstep(.69,.75,r)*(1.-smoothstep(.95,1.,r));if(cz>0.)G+=vec3(1.,.17,.015)*cz*.16*pow(ridg(x/r*6.+vec3(0,0,r*1.5-uTime*.02),3),4.)*dt;}
    L+=G*uGlow;
  }
  o=vec4(L,1);}`;
/* particle walk: xyz position, w = steps since birth */
const STEP = `
uniform sampler2D st;uniform float uL,uSeed,uBurst;
vec3 dir(vec2 h){float z=h.x*2.-1.,a=h.y*TAU,s=sqrt(1.-z*z);return vec3(s*cos(a),s*sin(a),z);}
void main(){vec4 s=texelFetch(st,ivec2(gl_FragCoord.xy),0);seed(gl_FragCoord.xy,uSeed);rnd();
  if(uBurst>.5){o=vec4(dir(vec2(rnd(),rnd()))*.01,0);return;}
  float r=length(s.xyz);
  if(r>1.){s.xyz+=s.xyz/r*.035;s.w=s.w<0.?s.w:-s.w-1.;if(r>3.2)s=vec4(dir(vec2(rnd(),rnd()))*.05*rnd(),0);}
  else{float l=-log(max(rnd(),1e-6))*uL;s.xyz+=dir(vec2(rnd(),rnd()))*l;s.w+=1.;}
  o=s;}`;
const PVS = `uniform sampler2D st,sp;uniform vec3 uEye;uniform mat3 uCam;uniform float uF,uMix,uPx;out vec4 vC;
void main(){ivec2 id=ivec2(gl_VertexID%${N},gl_VertexID/${N});vec4 a=texelFetch(sp,id,0),b=texelFetch(st,id,0);
  vec3 p=mix(a.xyz,b.xyz,uMix);if(length(a.xyz-b.xyz)>.9)p=b.xyz;vec3 q=(p-uEye)*uCam;float z=-q.z;float r=length(p);
  gl_Position=vec4(q.x*uF*2.*uRes.y/uRes.x,q.y*uF*2.,z*.0,z);if(z<.02)gl_Position=vec4(9,9,9,1);
  float s=uPx/max(z,.05);gl_PointSize=clamp(s,1.6,14.);
  float free=step(1.,r);
  vec3 c=mix(vec3(.62,.74,1.),vec3(1.,.44,.12),smoothstep(.12,1.,r));c=mix(c,vec3(1.,.93,.82),free);
  vC=vec4(c*(free>.5?.65:.30)*min(1.,s*s/2.6),1)*(1.-smoothstep(1.4,3.1,r));}`;
const PFS = `in vec4 vC;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float a=exp(-dot(q,q)*3.2);o=vec4(vC.rgb*a,1);}`;
/* the traced photon: ribbons facing the camera */
const LVS = `uniform sampler2D ln;uniform vec3 uEye;uniform mat3 uCam;uniform float uF,uCount,uW;out vec4 vC;
vec3 P(int i){return texelFetch(ln,ivec2(i%64,i/64),0).xyz;}
void main(){int s=gl_InstanceID;vec3 a=P(s),b=P(s+1);int k=gl_VertexID;float e=float(k&1),sd=float(k>>1)*2.-1.;
  vec3 qa=(a-uEye)*uCam,qb=(b-uEye)*uCam;vec2 pa=qa.xy/max(-qa.z,.02),pb=qb.xy/max(-qb.z,.02);vec2 d=pb-pa;d=length(d)>1e-6?normalize(d):vec2(1,0);
  vec3 q=e<.5?qa:qb;float z=max(-q.z,.02);vec2 p=q.xy/z;float w=max(uW/z,1.3/uRes.y/uF);p+=vec2(-d.y,d.x)*w*sd+d*(e*2.-1.)*w*.4;
  gl_Position=vec4(p.x*uF*2.*uRes.y/uRes.x,p.y*uF*2.,0,1);if(-qa.z<.03||-qb.z<.03)gl_Position=vec4(9,9,9,1);
  float age=(uCount-float(s))/uCount;float r=length(e<.5?a:b);
  vec3 c=mix(vec3(.55,.75,1.),vec3(1.,.62,.22),smoothstep(.1,.95,r));if(r>1.02)c=vec3(1.,.95,.86);
  vC=vec4(c*(.8+3.2*pow(1.-age,6.))*1.7,sd);}`;
const LFS = `in vec4 vC;out vec4 o;void main(){float a=exp(-vC.w*vC.w*2.6);o=vec4(vC.rgb*a,1);}`;
let bk, stp, pp, lp, A, B, line, lineD, vao, S;
const rn = () => { const z = Math.random() * 2 - 1, a = Math.random() * 6.28318, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), s * Math.sin(a), z]; };
CH.push({
  id: 'core', fit: 1.2, nav: 'Core', tone: '#170a05', accent: '#ffb469', scale: .8,
  where: 'The centre of the Sun, 15.7 million kelvin', title: 'The long way to your eye',
  next: 'Follow it to the surface',
  lead: ['Some of the light reaching you today began here, before anyone had built a city. It was made when hydrogen nuclei fused, and it set out for the surface at the fastest speed there is.',
    'It got almost nowhere. The gas is so crowded that light is knocked in a new direction about every tenth of a centimetre. The bright thread is one path. Watch how lost it gets.'],
  params: [{ k: 'l', label: 'Distance between knocks', min: .012, max: .3, v: .05, log: true, fmt: v => (v * 100).toFixed(1) + '% of the radius' }, { k: 's', label: 'Speed of time', min: 2, max: 90, v: 16, log: true, fmt: v => Math.round(v) + ' knocks a second' }],
  picks: [{ label: 'Send a new photon', run() { S.fresh = true; } }, { label: 'Release a burst', run() { S.burst = true; S.fresh = true; } }],
  read() { const l = this.P.l; return [['This photon’s knocks so far', S.n.toLocaleString('en-US')], ['Distance from the centre', S.out ? 'escaped' : Math.round(S.r * 100) + '%'], ['Average knocks to escape, seen', S.esc.length ? Math.round(S.esc.reduce((a, b) => a + b, 0) / S.esc.length).toLocaleString('en-US') : 'waiting'], ['Predicted by the law', Math.round((1 + .71 * l * 2 + 0) * 1 / (2 * l * l)).toLocaleString('en-US')]]; },
  quest: { ask: 'Halve the distance between knocks and see how many more it takes to escape. Before you look at the prediction, guess: twice as many, or something else?', win: 'Four times as many. In a random walk, distance grows only with the square root of the steps. With the Sun’s real spacing, escape takes many thousands of years.', test() { return APP.cur.P.l <= .0255; } },
  law: { eq: '⟨<i>N</i>⟩ ≈ <i>R</i>² / 2ℓ²', say: 'The average number of steps ℓ for a random walk to wander a distance R from where it began. Straight out would take only R/ℓ. The Sun’s light needs 2.3 seconds in a straight line, and roughly ten thousand to a hundred and seventy thousand years this way.' },
  deep: ['The thread and all 65,536 sparks take real random walks. Every step has a random direction and a random length drawn from the exponential law that governs collisions. The averages in the panel are measured from 400 such walks, not looked up. The prediction includes a small correction for the last step, which overshoots the edge.',
    'The spacing here is hugely exaggerated. A true path would have about ten to the twenty-four knots. Estimates of the escape time differ because they depend on how the gas is modelled at each depth. A detailed 1992 calculation gave 170,000 years.',
    'The cheats: no single photon survives the trip. At each knock light may be absorbed and given out again, turning one gamma ray into thousands of gentler photons, so it is the energy that wanders out. In the outer 29% heat is really carried by boiling gas. And the near side of the Sun is drawn as clear as glass so you can see in.'],
  tour: { each: 8, lines: ['Light begins here, in the core of the Sun.', 'It moves at the speed of light, and gets almost nowhere.', 'Every tenth of a centimetre it is knocked in a new direction.', 'Straight out would take two seconds. This way takes tens of thousands of years.'],
    run(t, dt, set) { const c = APP.cur.cam; c.t.yaw += dt * .06; c.t.dist = .75 + 2.5 * t; c.t.pitch = .1 + .25 * t; } },
  init() {
    bk = E.prog(BACK); stp = E.prog(STEP); pp = E.prog(PFS, PVS); lp = E.prog(LFS, LVS);
    A = E.target(N, N, { fmt: 'rgba32f', nearest: true }); B = E.target(N, N, { fmt: 'rgba32f', nearest: true });
    lineD = new Float32Array(HL * 4); line = E.dataTex(64, HL / 64, lineD); vao = E.gl.createVertexArray();
    this.cam = new Orbit({ yaw: .4, pitch: .22, dist: 2.75, min: .5, max: 6 });
    S = { n: 0, r: 0, esc: [], out: 0, acc: 0, seed: 1, len: 1, pos: [0, 0, 0], l: this.P.l }; this.S = S;
    E.draw(stp, A, { st: B, uL: .05, uSeed: 1, uBurst: 1 }); E.draw(stp, B, { st: A, uL: .05, uSeed: 1, uBurst: 1 });
    /* start mid-story: a photon that has already been wandering, sparks already spread */
    for (let i = 0; i < 90; i++) this.walk(); for (let i = 0; i < 160; i++) this.sparks();
  },
  changed(k) { if (k === 'l' && S) { S.esc = []; S.fresh = true; } },
  sparks() { E.draw(stp, B, { st: A, uL: this.P.l, uSeed: ++S.seed % 9973, uBurst: S.burst ? 1 : 0 }); S.burst = false; const t = A; A = B; B = t; },
  walk() {
    if (S.fresh || S.len >= HL - 2 || S.out > 26) { if (S.len >= HL - 2 && !S.fresh) { lineD.copyWithin(0, 1024 * 4); S.len -= 1024; } else { S.len = 1; S.n = 0; S.pos = [0, 0, 0]; S.out = 0; lineD.fill(0); } S.fresh = false; }
    if (S.out) { S.out++; S.pos = V.add(S.pos, V.mul(S.d, .08)); }
    else { S.d = rn(); S.pos = V.add(S.pos, V.mul(S.d, -Math.log(1 - Math.random()) * this.P.l)); S.n++; if (V.len(S.pos) > 1) { S.out = 1; this.sample(); } }
    S.r = V.len(S.pos); lineD.set([...S.pos, 0], S.len * 4); S.len++; S.up = true;
  },
  /* measure the average with many quick walks, so the readout settles */
  sample() { S.esc.push(S.n); },
  tick(dt) {
    S.acc += dt * this.P.s; let k = Math.min(6, Math.floor(S.acc)); S.acc -= Math.floor(S.acc);
    for (; k > 0; k--) { this.walk(); this.sparks(); }
    const need = 400 - S.esc.length; if (need > 0) { const l = this.P.l; let budget = 60000; while (budget > 0 && S.esc.length < 400) { let x = 0, y = 0, z = 0, n = 0; do { const c = Math.random() * 2 - 1, a = Math.random() * 6.28318, s = Math.sqrt(1 - c * c), q = -Math.log(1 - Math.random()) * l; x += s * Math.cos(a) * q; y += s * Math.sin(a) * q; z += c * q; n++; } while (x * x + y * y + z * z < 1); budget -= n; S.esc.push(n); } }
    if (S.up) { line.upd(lineD); S.up = false; }
  },
  opt: () => ({ taa: .5, exposure: 1.6, bloom: .13, vignette: .25, punch: .7 }),
  frame(t) {
    const c = this.cam, gl = E.gl, U = { uEye: c.eye, uCam: c.mat, uF: 1.35 };
    E.draw(bk, t, { ...U, uGlow: 1.15 });
    const geo = (P, u, f) => { E.finish(P); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(P.p); gl.bindVertexArray(vao); E.setU(P, { uRes: [t.w, t.h], uTime: E.clock.t, ...U, ...u }); f(); gl.disable(gl.BLEND); };
    geo(pp, { st: A, sp: B, uMix: V.clamp(S.acc, 0, 1), uPx: t.h * .0062 }, () => gl.drawArrays(gl.POINTS, 0, N * N));
    geo(lp, { ln: line, uCount: S.len, uW: .0036 }, () => gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.max(1, S.len - 1)));
  }
});
}
