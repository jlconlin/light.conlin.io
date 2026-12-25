/* The Sun's surface. Units: solar radii. */
"use strict";
{
const FS = `
uniform vec3 uEye;uniform mat3 uCam;uniform float uF,uT,uMode,uAct;uniform vec4 uSpA[7],uSpB[7],uLpC[6],uLpA[6];
vec2 hit(vec3 e,vec3 d,float R){float b=dot(e,d),c=dot(e,e)-R*R,h=b*b-c;if(h<0.)return vec2(-1);h=sqrt(h);return vec2(-b-h,-b+h);}
/* cell pattern: bright rising centres, dark sinking lanes */
vec2 cells(vec3 p,float t){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z);vec3 h=hash33(i+g);
    vec3 r=g+.5+.38*sin(t*(.6+h.x)+TAU*h)-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}
  return sqrt(vec2(a,b));}
/* magnetic field: a few bipolar active regions near +-20 degrees, plus fine network */
float spots(vec3 p,out float pen,out float pl){
  float u=0.;pen=0.;pl=0.;vec3 w=p;bool near=false;
  for(int i=0;i<7;i++)if(dot(p-uSpA[i].xyz,p-uSpA[i].xyz)<uSpA[i].w*uSpA[i].w*280.)near=true;
  if(!near)return 0.;
  w=p+.030*(vec3(fbm3(p*30.,3),fbm3(p*30.+9.,3),fbm3(p*30.+21.,3))-.44);
  for(int i=0;i<7;i++){vec3 c=uSpA[i].xyz,c2=uSpB[i].xyz;float s=uSpA[i].w;
    float d1=length(w-c)/s,d2=length(w-c2)/(s*.66);float d=min(d1,d2);
    u=max(u,1.-smoothstep(.42,.56,d));pen=max(pen,1.-smoothstep(.92,1.12,d));
    float e=length(w-mix(c,c2,.5))/(s*4.6);pl=max(pl,exp(-e*e));}
  return u;}
float ridg(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*(1.-abs(2.*noise3(p)-1.));p=M3*p*2.1;a*=.5;}return s;}
/* a magnetic-looking warp gives fibrils that wind around active regions */
vec3 flow(vec3 p){vec3 q=vec3(noise3(p*3.1),noise3(p*3.1+7.),noise3(p*3.1+13.))-.5;return p+q*.34;}
vec3 surf(vec3 p,float mu,float px){
  float pen,pl;float um=spots(p,pen,pl);
  float t=uTime*.22;
  /* detail fades out before it can alias */
  float k1=smoothstep(.030,.008,px),k2=smoothstep(.0075,.0018,px);
  vec2 c1=cells(p*26.+3.,t*.4);float super=smoothstep(.02,.34,c1.y-c1.x);
  vec2 c2=k2>0.?cells(p*150.,t):vec2(.4,.8);float gr=k2>0.?mix(.5,smoothstep(.0,.42,c2.y-c2.x)*(1.1-.5*c2.x),k2):.5;
  if(uMode<.5){ /* white light: temperature sets everything */
    float T=uT*(1.+.15*(gr-.62)*k2+.012*(super-.5));
    vec3 fdir=p*vec3(90.);float fil=noise3(flow(p)*110.);
    T=mix(T,uT*(.86+.06*fil),pen);T=mix(T,uT*.66,um);
    T*=1.+.012*pl*(1.-mu);
    /* limb darkening: we see cooler, higher layers at the edge (Eddington) */
    T*=pow((2.+3.*mu)/5.,.25);
    vec4 b=bbRaw(T),b0=bbRaw(uT);return b.rgb*exp(b.a-b0.a)*1.05;
  }
  float n1=ridg(flow(p)*9.,6),n2=ridg(flow(p*1.7+3.)*mix(26.,34.,pl),5),n3=fbm3(p*5.+t*.1,5);
  if(uMode<1.5){ /* hydrogen alpha, 656.28 nm */
    float fib=n2*.55+n1*.45;float f=smoothstep(.42,.86,fib);
    float fila=smoothstep(.735,.80,ridg(flow(p*1.1+20.)*2.3,3))*smoothstep(.45,.6,noise3(p*2.6+4.));
    float I=.22+.62*f*f+.14*(super-.5)+.12*(n3-.5);
    I+=pl*(1.5*pow(n1,3.)+.35);I*=1.-.72*fila;I*=mix(1.,.3,um)*mix(1.,.72,pen);
    I*=mix(.55,1.,pow(mu,.55));
    I+=.30*pow(1.-mu,5.);
    return mix(vec3(.95,.045,.008),vec3(1.5,.62,.17),sat(I*.85-.12))*I*1.5;
  }
  /* extreme ultraviolet, 17.1 nm, false colour gold: coronal loops and moss */
  float lp=pow(ridg(flow(p*1.15+9.)*vec3(15.,17.,13.),5),5.)*3.;float hole=smoothstep(.35,.62,fbm3(p*1.7+2.,4));
  float I=.05+.30*n3*n1+.5*pow(n2,4.);I=mix(I*.25,I,hole)+pl*(lp*4.5+1.2*n2);I*=1.+1.2*pow(1.-mu,2.);
  return mix(vec3(.62,.27,.03),vec3(1.7,1.15,.42),sat(I))*I*1.25;
}
/* prominences: gas held up on magnetic loops, seen beyond the edge */
vec4 prom(vec3 p){
  float r=length(p);vec3 n=p/r;float h=r-1.;if(h>.24||h<0.)return vec4(0);
  float a=0.;
  for(int i=0;i<6;i++){vec3 c=uLpC[i].xyz,ax=uLpA[i].xyz;vec3 q=p-c;float R=uLpC[i].w;if(dot(q,q)>R*R*1.9)continue;
    vec3 pe=cross(c,ax);float x=dot(q,ax),y=dot(q,c),z=dot(q,pe);if(abs(z)>.075)continue;float fi=float(i);
    float wob=.018*(noise3(p*22.+vec3(0,-uTime*.05,fi))-.5)*2.;
    float d=length(vec2(length(vec2(x,y*.92))-R+wob,z*1.+wob));
    float w=.010+.012*noise3(p*14.+fi);if(d<w*2.6)a+=exp(-d*d/(w*w))*(.35+1.5*pow(noise3(vec3(atan(y,x)*7.-uTime*.12,d*90.,fi)*1.6),2.));
    a+=.30*exp(-z*z*900.)*smoothstep(R,.0,length(vec2(x,y)))*pow(ridg(p*vec3(26.),3),6.)*2.4;}
  if(h<.055){float sp=ridg(vec3(n*62.)+vec3(0,uTime*.03,0),3);a+=1.6*exp(-h/ (.0035+.008*pow(sp,3.)))*(.4+sp);}
  return vec4(a);}
void main(){
  vec2 q=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y;vec3 d=normalize(uCam*vec3(q,-uF));
  vec2 h=hit(uEye,d,1.);vec3 L=vec3(0);float ang=1./(uRes.y*uF);
  bool on=h.x>0.;float end=on?h.x:1e3;
  if(on){vec3 p=uEye+d*h.x;float mu=max(-dot(p,d),0.02);L=surf(p,mu,h.x*ang/sqrt(mu));}
  else if(uMode<.5){vec3 g=d;float s=pow(hash13(floor(d*160.)),60.);L+=vec3(s)*.0;}
  /* corona and prominences */
  float tm=-dot(uEye,d);vec3 cp=uEye+d*tm;float rc=length(cp);
  if(!on&&tm>0.){float e=rc-1.;vec3 n=cp/rc;
    float st=fbm3(n*4.+vec3(0,0,uTime*.01),5);float ra=pow(ridg(n*vec3(9.),4),3.);
    float co=(.55*exp(-e*7.)+.12/pow(rc,6.))*(.3+1.4*st*st+.6*ra);
    if(uMode<.5)L+=vec3(1.,.97,.92)*co*.006;
    else if(uMode<1.5)L+=vec3(1.,.09,.02)*co*.10;else L+=vec3(1.1,.62,.13)*co*1.0*(.6+1.6*ra);}
  if(uMode>.5&&rc<1.24&&(!on||rc>.90)){vec2 a=hit(uEye,d,1.25);if(a.y>0.){float t0=max(a.x,0.),t1=min(a.y,end);const int N=26;
    float tc=clamp(tm,t0,t1);float half_=on?.16:.26;float s0=max(t0,on?t1-half_:tc-half_),s1=min(t1,on?t1:tc+half_);float dt=(s1-s0)/float(N);float j=hash12(gl_FragCoord.xy+fract(uFrame*.618)*50.);float A=0.;
    for(int i=0;i<N;i++){vec3 p=uEye+d*(s0+(float(i)+j)*dt);A+=prom(p).x*dt;}
    if(uMode<1.5){float al=1.-exp(-A*30.);L=on?mix(L,L*.62+vec3(.5,.035,.01)*.3,al):L+vec3(1.25,.13,.03)*al*1.15;}
    else L+=vec3(1.4,.8,.22)*(1.-exp(-A*16.))*(on?.5:.95);}}
  o=vec4(gamutFit(L),1);
}`;
let pr;
/* fixed places of spots and loops, worked out once here rather than for every pixel */
const fr = x => x - Math.floor(x), h11 = p => { p = fr(p * .1031); p *= p + 33.33; p *= p + p; return fr(p); };
const at = (la, lo) => [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
const SP = [...Array(7)].map((_, i) => { const lo = i * 2.399 + .4, sg = i % 2 ? -1 : 1, la = sg * (.2 + .22 * h11(i + 3)); return { c: at(la, lo), t: [Math.cos(lo), -.12 * sg, -Math.sin(lo)], s: .022 + .05 * h11(i + 9) * h11(i + 2) }; });
const LP = [...Array(6)].map((_, i) => { const c = at((h11(i + 4) - .5) * 1.5, i * 1.11 + .35), an = h11(i + 1) * 3.1, tx = V.norm(V.cross(c, [.13, 1, .07])), ty = V.cross(c, tx); return { c, R: .07 + .09 * h11(i + 6), ax: V.add(V.mul(tx, Math.cos(an)), V.mul(ty, Math.sin(an))) }; });
const LC = new Float32Array(LP.flatMap(l => [...l.c, l.R])), LA = new Float32Array(LP.flatMap(l => [...l.ax, 0]));
CH.push({
  id: 'surface', fit: 1.2, nav: 'Surface', tone: '#1c0b05', accent: '#ffb072', scale: .8,
  where: 'The top of the Sun, 696,000 km up', title: 'At last, light breaks free',
  next: 'Take a detour past a black hole',
  lead: ['Here the gas finally thins enough for light to leave. What escapes no longer remembers the nuclear fire below. It carries only the temperature of this last layer.',
    'That is why colour is a thermometer. Slide the temperature and watch the curve peak move.'],
  params: [{ k: 'T', label: 'Surface temperature', min: 2600, max: 30000, v: 5772, log: true, fmt: v => Math.round(v / 10) * 10 + ' K' }, { k: 'act', label: 'Magnetic activity', min: .3, max: 1.8, v: 1, dp: 1, fmt: v => v < .7 ? 'quiet' : v < 1.25 ? 'average' : 'stormy' }],
  state: { mode: 1 },
  picks: [{ label: 'Hydrogen red', set: { mode: 1 } }, { label: 'White light', set: { mode: 0 } }, { label: 'Extreme ultraviolet', set: { mode: 2 } }],
  fig: { h: 170, alt: 'Brightness of the glow against wavelength, with the visible band marked', draw(x, w, h, acc) {
    const T = APP.cur.P.T, l0 = 100, l1 = 1600, X = l => (l - l0) / (l1 - l0) * w, b = h - 20; let m = 0; for (let l = l0; l < l1; l += 10) m = Math.max(m, PH.planck(l, T));
    const Y = l => b - PH.planck(l, T) / m * (b - 14);
    for (let l = 390; l < 700; l += 3) { x.fillStyle = PH.css(PH.fit(PH.xyz2rgb(PH.cie(l)))); const y = Y(l); x.globalAlpha = .9; x.fillRect(X(l), y, X(3 + l0) + .6, b - y); } x.globalAlpha = 1;
    x.strokeStyle = '#f3ede4'; x.lineWidth = 2; x.beginPath(); for (let l = l0; l <= l1; l += 6) x[l === l0 ? 'moveTo' : 'lineTo'](X(l), Y(l)); x.stroke();
    x.fillStyle = '#b9afa3'; x.fillText('ultraviolet', 0, h - 4); x.fillText('visible', X(480), h - 4); x.textAlign = 'right'; x.fillText('infrared', w, h - 4); x.textAlign = 'left';
  } },
  read() { const T = this.P.T; return [['Colour to the eye', `${T < 3700 ? 'orange' : T < 5000 ? 'pale orange' : T < 6600 ? 'white' : T < 10000 ? 'blue-white' : 'blue'}`], ['Brightest wavelength', Math.round(PH.wien(T)) + ' nm'], ['Power from each square metre', PH.sci(PH.sigma * T ** 4 / 1e6) + ' MW'], ['Compared with our Sun', PH.sci((T / 5772) ** 4, 1) + '×']]; },
  quest: { ask: 'Switch to white light and make a star whose glow peaks exactly in the green, near 530 nm. Then ask yourself why it does not look green.', win: 'Its peak is green, yet it looks white. A star always sends out red and blue alongside, and your eye reads that mixture as white. There are no green stars.', test() { const P = APP.cur.P; return P.mode === 0 && Math.abs(PH.wien(P.T) - 530) < 5; } },
  law: { eq: 'λ<sub>peak</sub> = 2.898 × 10⁶ nm·K / <i>T</i>', say: 'Wien’s law, a consequence of Planck’s law for the glow of anything hot. Double the temperature and the peak wavelength halves, while the total power rises sixteenfold.' },
  deep: ['In white light every pixel gets a temperature, and its colour is the full Planck spectrum weighed by the standard human eye. The edge is darker because there you look at a slant and see only higher, cooler gas.',
    'Sunspots are cooler because strong magnetic fields choke the rising heat. If you could see one alone in the night sky, it would far outshine the full Moon.',
    'The cheats: the surface texture is shaped noise. Zoom in close for the convection cells, which are drawn several times larger than the real 1,000 km ones. The hydrogen and ultraviolet views imitate what solar telescopes record through narrow filters. Ultraviolet at 17.1 nm has no visible colour, so astronomers tint it gold. The temperature slider changes only the white-light view.'],
  tour: { each: 8, lines: ['After all that time, the last layer. The light is free.', 'It carries one message: how hot this surface is.', 'This is hydrogen’s own red light, as a solar telescope sees it.', 'And from here, the Earth is eight minutes and twenty seconds away.'],
    run(t, dt, set) { const c = APP.cur.cam; c.t.yaw += dt * .035; c.t.dist = 1.75 + 1.6 * t * t; c.t.pitch = .25 - .2 * t; } },
  init() { pr = E.prog(FS); this.cam = new Orbit({ yaw: .55, pitch: .16, dist: 2.75, min: 1.12, max: 7, k: .7 }); },
  changed(k) { if (k === 'T' && this.P.mode !== 0 && this.touched && !this.auto) { this.auto = 1; APP.set('mode', 0); } },
  opt() { const m = this.P.mode; return { taa: .25, exposure: m < .5 ? 2.6 : 1.35, bloom: m < .5 ? .10 : .12, vignette: .1, punch: m < .5 ? .3 : .75 }; },
  tick(dt) { const c = this.cam; c.k = V.clamp((c.dist - 1) * .55, .05, 1); },
  frame(t) { const c = this.cam; E.draw(pr, t, { uEye: c.eye, uCam: c.mat, uF: 1.5, uT: this.P.T, uMode: this.P.mode, uLpC: LC, uLpA: LA, uSpA: SP.flatMap(q => [...q.c, q.s * this.P.act]), uSpB: SP.flatMap(q => [...V.norm(V.add(q.c, V.mul(q.t, q.s * this.P.act * 3.4))), 0]) }); }
});
}
