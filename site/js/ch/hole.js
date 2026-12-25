/* A black hole: every pixel is a light ray bent by the exact Schwarzschild geodesic equation. Lengths in units of the horizon radius rs. */
"use strict";
{
const FS = `
uniform vec3 uEye;uniform mat3 uCam;uniform float uF,uT,uDisk,uSpin,uBend,uDop;uniform sampler2D uGas;
/* sky: a procedural star field with a galactic band, in direction space */
vec3 stars(vec3 d){
  vec3 c=vec3(0);
  for(int k=0;k<3;k++){
    float s=k==0?42.:k==1?95.:190.;vec3 q=d*s;vec3 id=floor(q);
    vec3 h=hash33(id+float(k)*17.);
    vec3 p=(id+.2+.6*h)/s;p=normalize(p);
    float a=length(cross(p,d))*s;
    float mag=pow(hash13(id+7.7),k==0?22.:26.)*(k==0?30.:k==1?14.:7.);
    float T=mix(2800.,16000.,pow(h.y,3.));
    c+=mix(vec3(1),bbCol(T),.6)*mag*exp(-a*a*(k==0?620.:380.))*step(hash13(id+3.),.55);
  }
  vec3 g=normalize(vec3(.25,.93,-.27));float b=dot(d,g);
  float band=exp(-b*b*22.);
  float n=fbm3(d*3.2+4.,6),dust=smoothstep(.42,.72,fbm3(d*6.+vec3(9.,2.,1.),6));
  float core=exp(-2.6*(1.-dot(d,normalize(vec3(-.75,.0,-.66)))));
  vec3 gl=mix(vec3(.55,.66,1.),vec3(1.,.78,.5),core)*band*(.05+.26*core)*(.35+1.5*n*n)*(1.-.85*dust*band);
  return c*(1.+band*1.2)+gl*.55;
}
/* accretion disk: gas on Keplerian orbits, sheared; two phases blended so it never winds up */
float gas(vec3 p,float r){
  float om=.7071/pow(r,1.5);float per=26.;float s=0.;
  for(int k=0;k<2;k++){
    float ph=fract(uTime*uSpin/per+float(k)*.5);float w=1.-abs(ph*2.-1.);
    float an=-om*(ph+.55)*per*2.2;float ca=cos(an),sa=sin(an);
    vec2 q=mat2(ca,sa,-sa,ca)*p.xz;
    float g=dot(textureLod(uGas,q/31.+.5,0.),k==0?vec4(1,0,0,0):vec4(0,1,0,0));s+=w*g;
  }
  return s;
}
float dens(vec3 p,float r){
  if(r<3.||r>15.)return 0.;
  float h=.017*r*(.6+.4*sqrt(1.-sqrt(3./r)+1e-3));
  float v=exp(-p.y*p.y/(h*h*.5));if(v<.004)return 0.;
  float e=smoothstep(3.,3.5,r)*(1.-smoothstep(9.,15.,r));
  float g=gas(p,r);
  return v*e*(max(0.,g*2.3-.72)*3.6+.16);
}
void main(){
  vec2 px=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y;
  vec3 d=normalize(uCam*vec3(px,-uF));vec3 x=uEye,v=d;
  vec3 hv=cross(x,v);float h2=dot(hv,hv);
  vec3 L=vec3(0);float T=1.;bool in_=false;
  float dith=hash12(gl_FragCoord.xy+fract(uFrame*.618)*97.);
  float r=length(x);
  /* fast-forward: beyond 32 rs bending is integrated with long steps */
  for(int i=0;i<360;i++){
    r=length(x);
    if(r<1.003){in_=true;break;}
    if(r>45.&&dot(x,v)>0.)break;
    float ds=.085*r*smoothstep(.6,3.2,r)+.012*r;
    if(uDisk>.5&&r<16.5){float ay=abs(x.y);ds=min(ds,max(.011*r,ay*.6));}
    if(i==0)ds*=dith;
    /* velocity Verlet on x'' = -3/2 h^2 x / r^5 */
    vec3 a=-1.5*uBend*h2*x/(r*r*r*r*r);
    vec3 xm=x+v*ds+.5*a*ds*ds;float r1=length(xm);
    vec3 a1=-1.5*uBend*h2*xm/(r1*r1*r1*r1*r1);
    vec3 v1=v+.5*(a+a1)*ds;
    if(uDisk>.5&&r1<15.&&r1>3.){
      vec3 q=mix(x,xm,.5);float rq=length(q.xz);
      float dn=dens(q,rq);
      if(dn>.001){
        /* frequency shift for gas on a circular orbit: gravity and motion together */
        float om=.70710678/pow(rq,1.5);
        /* photon goes from gas to eye: reverse of the traced direction */
        float Lz=-(q.z*v.x-q.x*v.z);
        float E=sqrt(max(dot(v,v)*(1.-1./rq)+h2/(rq*rq*rq)*0.+0.,1e-4));
        float b=Lz;/* angular momentum per unit energy at infinity, |v|=1 far away */
        float g=sqrt(max(1.-1.5/rq,1e-3))/max(1.+om*b,.05);
        g=mix(1.,g,uDop);
        float tp=pow(3./rq,.75)*pow(max(1.-sqrt(3./rq)*.985,1e-3),.25)/.4880;
        float Tk=uT*tp*g;
        vec4 bbv=bbRaw(Tk),b0=bbRaw(uT);
        vec3 em=bbv.rgb*exp(bbv.a-b0.a);
        float al=1.-exp(-dn*ds*3.4);
        L+=T*al*em*(.55+.9*dn*.35);T*=1.-al*.93;
        if(T<.01)break;
      }
    }
    x=xm;v=v1;
  }
  if(!in_&&T>.01)L+=T*stars(normalize(v))*.9;
  o=vec4(gamutFit(L),1);
}`;
/* the gas pattern is a function of position alone, so it is baked once: long streaks, noise stretched along the orbit */
const GAS = `float g(vec2 q,float k){float r=length(q)+1e-3;float n=fbm3(vec3(q*.8,r*3.4+k*31.),5);float st=noise3(vec3(q*1.6/r*2.,r*11.+k*9.))*.6+noise3(vec3(q/r*4.,r*31.))*.5;return smoothstep(.22,.78,n)*.75+st*.55*n*1.6;}
void main(){vec2 q=(uv-.5)*31.;o=vec4(g(q,0.),g(q,1.),0,1);}`;
/* one light path in the plane, for the figure. Returns points and the outcome. */
function path(b, bend = 1) {
  let x = -14, y = b, vx = 1, vy = 0; const h2 = b * b, P = [[x, y]]; let turn = 0, pa = 0;
  for (let i = 0; i < 20000; i++) {
    let r = Math.hypot(x, y); if (r < 1) return { P, fell: true, turn };
    if (r > 15 && x * vx + y * vy > 0) break;
    const ds = Math.min(.1, r < 4 ? .006 * r : .025 * r), k = -1.5 * bend * h2 / r ** 5, ax = k * x, ay = k * y;
    x += vx * ds + .5 * ax * ds * ds; y += vy * ds + .5 * ay * ds * ds; const r1 = Math.hypot(x, y), k1 = -1.5 * bend * h2 / r1 ** 5;
    vx += .5 * (ax + k1 * x) * ds; vy += .5 * (ay + k1 * y) * ds; const a = Math.atan2(vy, vx); let d = a - pa; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; turn += d; pa = a;
    if (i % 5 === 0) P.push([x, y]);
  }
  return { P, fell: false, turn: -turn };
}
const BC = 1.5 * Math.sqrt(3); /* critical aim */
let pr, gas, cache = {};
const get = b => cache.b === b ? cache : (cache = { b, ...path(b), fell: b <= BC, turn: b <= BC ? Infinity : PH.deflect(b) });
CH.push({
  id: 'black-hole', nav: 'Black hole', tone: '#14100f', accent: '#ffc58a', scale: .8,
  where: 'A detour, thousands of light-years away', title: 'Light can be bent until it circles',
  next: 'Meet the Moon on the way home',
  lead: ['Our sunbeam reaches Earth in eight minutes and never meets one of these. Other starlight does. Near a black hole, space itself is curved, and light, which always takes the straightest path available, follows the curve.',
    'You are seeing one flat ring of hot gas. The arch over the top is the far side of that same ring, its light hauled up and over the hole and down to you.'],
  params: [
    { k: 'b', label: 'Aim a ray this far off centre', min: 1, max: 7, v: 4.2, /* finest travel near the critical aim */ from: s => s < 400 ? BC - ((400 - s) / 400) ** 3 * (BC - 1) : BC + ((s - 400) / 600) ** 3 * (7 - BC), to: v => v < BC ? 400 - 400 * Math.cbrt((BC - v) / (BC - 1)) : 400 + 600 * Math.cbrt((v - BC) / (7 - BC)), fmt: v => v.toFixed(3) + ' horizon radii' },
    { k: 'T', label: 'Temperature of the gas', min: 2500, max: 20000, v: 5200, log: true, fmt: v => Math.round(v / 100) * 100 + ' K' }],
  state: { bend: 1, dop: 1 },
  picks: [{ label: 'Gravity on', set: { bend: 1, dop: 1 } }, { label: 'Gravity off', set: { bend: 0, dop: 1 } }, { label: 'Ignore Doppler', set: { bend: 1, dop: 0 } }],
  fig: { h: 210, alt: 'Path of a light ray past the black hole for the chosen aim', draw(x, w, h, acc) {
    const s = h / 13, X = v => w * .52 + v * s, Y = v => h / 2 - v * s; x.lineWidth = 1;
    x.strokeStyle = '#ffffff1c'; for (const b of [-7, -5.5, -4, -2.8, -2.3, -1.2, 1.2, 2.3, 2.8, 5.5]) { const q = (this.c ||= {})[b] ||= path(b); x.beginPath(); q.P.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); x.stroke(); }
    x.setLineDash([3, 4]); x.strokeStyle = '#ffffff66'; x.beginPath(); x.arc(X(0), Y(0), 1.5 * s, 0, 7); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#000'; x.beginPath(); x.arc(X(0), Y(0), s, 0, 7); x.fill(); x.strokeStyle = '#ffffff50'; x.stroke();
    const q = get(APP.cur.P.b); x.strokeStyle = acc; x.lineWidth = 2.2; x.beginPath(); q.P.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); x.stroke();
    x.fillStyle = '#b9afa3'; x.fillText('dashed: where light can orbit', 0, h - 4);
  } },
  read() { const q = get(this.P.b); return [['The ray turns through', q.fell ? 'falls in' : Math.round(q.turn / PH.rad) + '°'], ['Closest call that escapes', '2.598 radii'], ['Fastest gas here moves at', '50% of light speed'], ['Horizon if the Sun collapsed', '2.95 km']]; },
  quest: { ask: 'Slide the aim until the ray makes at least one full loop around the hole and still gets away. The window is narrow, so go gently.', win: 'You found the photon sphere. Just outside 2.598 radii a ray can circle as often as you like, which is why the hole wears a razor-thin bright ring.', test() { const q = get(APP.cur.P.b); return !q.fell && q.turn > 2 * Math.PI; } },
  law: { eq: 'd²<b>x</b>/dλ² = −(3/2) <i>r</i><sub>s</sub> <i>h</i>² <b>x</b>/<i>r</i>⁵', say: 'The path of light around a mass that does not spin, from Einstein’s equations. Far away it gives the tiny 1.75 arcsecond bend at the Sun’s edge measured in 1919. Up close it closes into a circle.' },
  deep: ['For each pixel a ray is stepped backwards from your eye through the equation above, up to 360 steps, until it falls in, meets gas, or reaches the stars. The shadow, the arch and the thin inner ring are not drawn. They fall out.',
    'The gas moves on circular orbits. On the side coming towards you its light is brighter and bluer, on the other side dimmer and redder, and all of it is reddened climbing out. That is why one side glows more. Switch Doppler off to see the difference.',
    'The cheats: this hole does not spin, though real ones do, which would flatten one side of the shadow. The gas temperature is chosen so you can see colour. Around a hole the mass of a few Suns it would shine mostly in X-rays. The gas pattern is noise carried round at the right orbital speeds, not a fluid simulation.'],
  tour: { each: 8.5, lines: ['Before it reaches us, a detour. Light always takes the straightest path.', 'But a black hole curves the space that the path runs through.', 'The arch you see is the back of the disk, bent up and over the top.', 'Aim close enough, and light goes round and round.'],
    run(t, dt) { const c = APP.cur.cam; c.t.yaw += dt * .05; c.t.pitch = .06 + .5 * Math.sin(t * 3.0) ** 2; c.t.dist = 26 - 9 * t; } },
  init() { pr = E.prog(FS); gas = E.target(2048, 2048); E.draw(E.prog(GAS), gas); this.cam = new Orbit({ yaw: .6, pitch: .115, dist: 21, min: 5, max: 42, pmin: -1.45, pmax: 1.45 }); },
  opt: () => ({ taa: .35, exposure: 1.05, bloom: .07, vignette: .2, punch: .8 }),
  tick(dt) { this.sp = this.sp || 0; },
  frame(t) { const c = this.cam, P = this.P; E.draw(pr, t, { uGas: gas, uEye: c.eye, uCam: c.mat, uF: innerWidth < 821 ? 1.05 : 1.25, uT: P.T, uDisk: 1, uSpin: 1.6, uBend: P.bend, uDop: P.dop }); }
});
}
