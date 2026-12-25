/* A soap bubble: colour from two reflections adding or cancelling. Film thickness in nanometres. */
"use strict";
{
const N = 320;
/* thickness field on a cylinder map of the sphere: advected by swirling flow, drained by gravity */
const SIM = `uniform sampler2D a;uniform float uDt,uMean,uReset,uStir;uniform vec4 uPoke;
float psi(vec3 p,float t){return noise3(p*1.6+vec3(0,t*.10,3.))*1.0+noise3(p*3.4+vec3(t*.13,0,9.))*.42+noise3(p*7.5+vec3(5.,t*.2,0.))*.13;}
vec3 sph(vec2 q){float y=q.y*2.-1.,f=q.x*TAU,s=sqrt(max(0.,1.-y*y));return vec3(s*cos(f),y,s*sin(f));}
void main(){vec3 n=sph(uv);
  if(uReset>.5){float h=.5+.5*fbm3(n*2.5+4.,5)-.32*n.y;o=vec4(h,0,0,1);return;}
  float t=uTime;vec3 up=abs(n.y)<.99?normalize(cross(vec3(0,1,0),n)):vec3(1,0,0),v=cross(n,up);float e=.02;
  float c=psi(n,t),dx=(psi(normalize(n+up*e),t)-c)/e,dy=(psi(normalize(n+v*e),t)-c)/e;
  vec3 vel=(up*dy-v*dx)*.34*uStir;
  /* thicker patches are heavier and slide down; thin ones float up */
  float h=texture(a,uv).r;float gy=sqrt(max(0.,1.-n.y*n.y));float mean=.5-.30*n.y;vel+=v*sign(dot(v,vec3(0,1,0)))*(-(h-mean))*.55*gy;
  vel+=uPoke.w*cross(uPoke.xyz,n)*0.;float dpk=length(n-uPoke.xyz);vel+=uPoke.w*normalize(cross(n,uPoke.xyz)+1e-5)*exp(-dpk*dpk*9.)*2.2;
  vec3 m=normalize(n-vel*uDt);vec2 q=vec2(fract(atan(m.z,m.x)/TAU+1.),.5+.5*m.y);float x=texture(a,q).r;
  x+=(.5-.42*n.y-x)*uDt*.055;x+=(noise3(n*9.+t*.4)-.5)*uDt*.10;o=vec4(clamp(x,0.,1.4),0,0,1);}`;
/* reflectance table: x = thickness 0..1600 nm, y = cos of incidence. Exact sum over all internal reflections, 64 wavelengths. */
const LUT = `void main(){float d=uv.x*1600.,ci=max(uv.y,.004);vec3 X=vec3(0),W=vec3(0);
  for(int i=0;i<64;i++){float l=385.+float(i)*5.2;float n=1.333+3100./(l*l);float ct=sqrt(1.-(1.-ci*ci)/(n*n));float ph=TAU*2.*n*d*ct/l;float s=sin(ph*.5);s*=s;
    float rs=(ci-n*ct)/(ci+n*ct),rp=(n*ci-ct)/(n*ci+ct);float a=rs*rs,b=rp*rp;float fa=4.*a/((1.-a)*(1.-a)),fb=4.*b/((1.-b)*(1.-b));float R=.5*(fa*s/(1.+fa*s)+fb*s/(1.+fb*s));
    vec3 c=cie(l);float w=planck(l,6500.);X+=c*R*w;W+=c*w;}
  vec3 r=xyz2rgb(X)/max(xyz2rgb(W),1e-4);o=vec4(r,1);}`;
const FS = AIR.GLSL + LAND.GLSL + `
uniform vec3 uEye;uniform mat3 uCam;uniform float uF,uTh,uFlat;uniform vec3 uAmb;uniform sampler2D uFilm,uTab;const float uMars=0.,uMeadow=0.;
/* a clearing in shade under a bright sky: dark trees all round, so a four-percent reflection can be seen */
vec3 env(vec3 d,float blur){vec3 S=sunT(uRg+.1,uSun.y)*uSunE;vec3 L;float a=atan(d.x,-d.z);
  vec3 sk=skyLUT(vec3(d.x,max(d.y,.01),d.z))*1.25;float t=1.6/(max(d.y,0.)+.1);vec2 p=d.xz*t;float c=smoothstep(.42,.70,fbm2(p*.8+4.,5))*smoothstep(.03,.3,d.y);sk=mix(sk,S*(.10+.12*pow(max(dot(d,uSun),0.),8.))+uAmb*.9,c*.85);
  float tr=.40+.16*sin(a*2.+1.)*.5+.16*noise2(vec2(a*3.+7.,1.))+.10*noise2(vec2(a*9.,2.))+.05*noise2(vec2(a*31.,3.));float e=.010+blur*.14;
  float tm=smoothstep(tr+e,tr-e,d.y);
  float lf=mix(fbm2(vec2(a*14.,d.y*16.),4),.5,blur*.8);
  vec3 tree=mix(uAmb,vec3(lum(uAmb)),.7)*vec3(.0145,.0165,.0105)*(.35+1.3*lf)*(.35+smoothstep(-.15,.55,d.y)*1.6);
  float gn=mix(fbm2(d.xz/max(-d.y+.05,.05)*2.,4),.5,blur*.7);vec3 grass=mix(uAmb,vec3(lum(uAmb)),.7)*vec3(.020,.026,.0095)*(.3+1.3*gn)*smoothstep(-.9,.1,d.y+.2);
  L=mix(sk,tree,tm);L=mix(L,grass,smoothstep(.03+e*1.6,-.03-e*1.6,d.y+.04));
  return L;}
/* gaps of sky between leaves, thrown out of focus into discs */
vec3 backdrop(vec3 d){vec3 L=env(d,1.);float a=atan(d.x,-d.z);for(int k=0;k<2;k++){float s=k==0?6.:10.;vec2 q=vec2(a*s,d.y*s)+float(k)*5.3;vec2 id=floor(q);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 i=id+vec2(x,y);vec2 h=hash22(i+float(k)*31.);vec2 c=i+h;float hh=(c.y-float(k)*5.3)/s;float den=smoothstep(.0,.42,hh)*.55;if(hash12(i+9.)>den)continue;float r=length(q-c);float R=.30+.16*h.y;float disc=smoothstep(R,R-.05,r)*(.55+.45*smoothstep(R*.5,R*.95,r));vec3 col=h.x<.3?vec3(1.,.78,.42):h.x<.6?vec3(.55,.72,.42):vec3(.55,.68,.80);L+=disc*lum(uAmb)*col*.045*(.4+h.y);}}
  return L;}
float thick(vec3 n){vec2 q=vec2(atan(n.z,n.x)/TAU,.5+.5*n.y);q.x=fract(q.x+1.);float h=textureLod(uFilm,q,0.).r;return h;}
vec3 film(float h,float c){float d=uTh*2.*h;d=mix(d,8.,smoothstep(.12,.05,d/1000.)*0.);return max(texture(uTab,vec2(clamp(d/1600.,.002,.998),c)).rgb,0.);}
vec4 bubble(vec3 e,vec3 d,vec3 c,float R,float sd,inout vec3 L){vec3 q=e-c;float b=dot(q,d),h=b*b-dot(q,q)+R*R;if(h<0.)return vec4(0);float ed=smoothstep(0.,.012*R*R,h);vec3 L0=L;h=sqrt(h);float t1=-b-h;if(t1<0.)return vec4(0);
  /* back wall first, then front: each reflects a little and passes the rest */
  vec3 nb=normalize(q+d*(-b+h)),nf=normalize(q+d*t1);float cb=dot(nb,d),cf=-dot(nf,d);
  vec3 spin=vec3(0);vec3 Fb=film(thick(nb.zyx*vec3(1,1,sd)),cb),Ff=film(thick(nf.zyx*vec3(1,1,sd)),cf);
  L=L*(1.-Fb)+env(reflect(d,-nb),0.)*Fb;L=L*(1.-Ff)+env(reflect(d,nf),0.)*Ff;L=mix(L0,L,ed);return vec4(1);}
void main(){vec2 q=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y;vec3 d=normalize(uCam*vec3(q,-uF));vec3 L;
  if(uFlat<.5){L=backdrop(d);
    for(int i=0;i<5;i++){float f=float(i);vec3 c=vec3(-3.6+f*1.9+sin(uTime*.13+f*2.)*.35,-.6+1.5*hash11(f+1.)+.25*sin(uTime*.21+f*1.7),-4.8-3.*hash11(f+5.));bubble(uEye,d,c,.24+.38*hash11(f+3.),f*.17+1.,L);}
    bubble(uEye,d,vec3(0),1.,1.,L);}
  else{ /* a flat film in a wire ring, lit from the front against a dark cloth */
    L=vec3(.006,.007,.009)*(1.+.6*noise2(q*300.));vec3 e=uEye,n=vec3(0,0,1);float t=-e.z/d.z;if(t>0.){vec3 p=e+d*t;float r=length(p.xy);float R=1.;
      if(r<R){float y=p.y;vec3 s=normalize(vec3(p.x*.8,p.y,.62));float h=thick(vec3(s.z,s.y,s.x));
        /* a real wedge: thin at the top, thick at the foot, with the swirls riding on it */
        float hh=max(0.,(.5-.5*y)*1.02-.03)*(.93+.14*h);vec3 F=film(hh,abs(d.z));vec3 r2=reflect(d,n);float lit=1.05+.25*noise2(p.xy*1.3);L+=F*vec3(9.)*lit*(uAmb.g*.0+1.);}
      float w=abs(r-1.02);if(w<.028){float k=sqrt(1.-w*w/.000784);vec3 nr=normalize(vec3(p.xy/r*(r-1.02)/.028,k));float sp=pow(max(dot(nr,normalize(vec3(-.4,.7,.6))),0.),28.);L=vec3(.05,.042,.03)*(.3+k)+vec3(1.4,1.15,.8)*sp*1.6;}
      vec2 st=p.xy-vec2(0,-1.05);if(abs(st.x)<.022&&st.y<0.){float k=sqrt(1.-pow(st.x/.022,2.));L=vec3(.05,.042,.03)*(.3+k)+vec3(.9,.75,.5)*pow(max(k-abs(st.x/.022+.35),0.),6.);}}}
  o=vec4(L,1);}`;
let P, A, B, tab, U, poke = [0, 0, 1, 0], S;
CH.push({
  id: 'film', nav: 'Soap film', tone: '#1b1420', accent: '#ffb3d1', scale: .9,
  where: 'A garden, late afternoon', title: 'Colour made from nothing but thickness',
  next: 'Pass through glass',
  lead: ['There is no pigment here. A soap film is clear water, thinner than a thousandth of a millimetre. Light bounces off its front and also off its back, and the two reflections overlap.',
    'If they line up, that colour glows. If they fall half a wave apart, it vanishes. So the colour you see tells you the thickness, to within a few millionths of a millimetre.'],
  params: [{ k: 'th', label: 'Average thickness', min: 6, max: 700, v: 330, log: true, fmt: v => Math.round(v) + ' nm' }, { k: 'stir', label: 'Breeze', min: 0, max: 2.5, v: 1, fmt: v => v < .15 ? 'still' : v < 1.4 ? 'light' : 'brisk' }],
  state: { flat: 0 },
  picks: [{ label: 'Bubbles', set: { flat: 0 } }, { label: 'Flat film in a ring', set: { flat: 1 } }],
  hint: 'Drag to look around. In the ring view, look for the bands',
  fig: { h: 150, alt: 'Reflected brightness of each colour for the current film thickness', draw(x, w, h) {
    const d = APP.cur.P.th, b = h - 20; for (let i = 0; i < w; i += 2) { const l = 400 + i / w * 300, r = PH.film(l, d, 1, PH.nWater(l)) / .0815; x.fillStyle = PH.css(PH.fit(PH.xyz2rgb(PH.cie(Math.max(415, Math.min(l, 680)))))); x.fillRect(i, b - r * (b - 12), 2.2, r * (b - 12)); }
    x.fillStyle = '#b9afa3'; x.fillText('400 nm', 0, h - 4); x.textAlign = 'right'; x.fillText('700 nm', w, h - 4); x.textAlign = 'center'; x.fillText('reflected light', w / 2, h - 4); x.textAlign = 'left';
  } },
  read() { const d = this.P.th; let m = 0, lm = 0; for (let l = 400; l <= 700; l += 2) { const r = PH.film(l, d, 1, PH.nWater(l)); if (r > m) { m = r; lm = l; } } const x = [0, 0, 0], y = [0, 0, 0]; for (let l = 390; l < 720; l += 6) { const c = PH.cie(l), s = PH.planck(l, 6500), r = PH.film(l, d, 1, PH.nWater(l)); for (let j = 0; j < 3; j++) x[j] += c[j] * s * r; } const c = PH.css(PH.fit(PH.xyz2rgb(x)));
    return [['Seen face on, average colour', d < 25 ? 'almost none' : c], ['Strongest reflection', d < 25 ? 'none' : lm + ' nm'], ['Most light it can return', (m * 100).toFixed(2) + '%'], ['Against a human hair', '1/' + Math.round(75000 / d).toLocaleString('en-US')]]; },
  quest: { ask: 'Switch to the flat film and thin it until its upper part goes black, just before it would burst. Why black, and not clear?', win: 'Thinner than about 30 nm the two reflections always cancel. One of them is turned upside down when it bounces, and the extra path is too short to matter. Newton described this black patch.', test() { const P = APP.cur.P; return P.flat === 1 && P.th <= 45; } },
  law: { eq: '2<i>nd</i> cos θ = (<i>m</i> + ½) λ', say: 'The condition for a bright colour. The half is there because light reflecting off the front, where it meets denser stuff, flips over, and light reflecting off the back does not. As your view slants, cos θ falls and the colours slide toward blue.' },
  deep: ['The colours come from a table worked out when you arrived. For every thickness and angle it adds all the reflections inside the film at 64 wavelengths, then converts the result to what your eye would see.',
    'The film flows. Thick patches are heavier and sink, thin ones rise, and the breeze stirs both. A real bubble does the same until the top is too thin to survive.',
    'Each bubble shows the garden twice. The front surface acts as a bulging mirror and shows it upright. The back acts as a hollow one and shows it upside down.',
    'The cheats: the flow is a simplified swirl, not a full fluid simulation. The bubble never pops. The garden is a soft-focus sketch lit by the same sky as the earlier chapter.'],
  tour: { each: 8, lines: ['A film of clear water, thinner than a thousandth of a millimetre.', 'Light reflects from the front, and again from the back.', 'Where the two waves agree, you see colour. Where they cancel, nothing.', 'As it drains, the colours go. Last comes black, and then it is gone.'],
    run(t, dt, set) { set('th', 420 * Math.pow(.045, Math.pow(t, 1.8))); APP.cur.cam.t.yaw += dt * .07; } },
  init() {
    AIR.init(); P = { s: E.prog(SIM), l: E.prog(LUT), f: E.prog(FS) }; A = E.target(N * 2, N, { fmt: 'rgba16f', repeat: true }); B = E.target(N * 2, N, { fmt: 'rgba16f', repeat: true }); tab = E.target(1024, 64); E.draw(P.l, tab);
    E.draw(P.s, A, { a: B, uReset: 1 }); for (let i = 0; i < 260; i++) this.sim(1 / 30, i / 30); this.cam = new Orbit({ yaw: -.35, pitch: .03, dist: 3.5, min: 1.7, max: 7, pmin: -.5, pmax: .9 });
    U = AIR.set({ el: 24, az: 150, air: 1, haze: .8, world: 0, h: .1 });
  },
  enter() { U = AIR.set({ el: 24, az: 150, air: 1, haze: .8, world: 0, h: .1 }); },
  sim(dt, t) { E.draw(P.s, B, { a: A, uDt: dt, uStir: this.P.stir, uPoke: poke, uTime: t ?? E.clock.t + 9 }); const q = A; A = B; B = q; },
  tick(dt) { this.sim(Math.min(dt, .034)); },
  opt() { return { taa: this.P.flat ? .5 : .4, exposure: this.P.flat ? .95 : 3.6 / Math.pow(U.lum + .02, .82), bloom: .05, vignette: .35, punch: .85 }; },
  frame(t) { const c = this.cam; const { lum: _, ...u } = U; const f = this.P.flat; const y = f ? V.clamp(Math.sin(c.yaw), -.6, .6) : c.yaw; const pt = c.pitch, e = [Math.sin(y) * Math.cos(pt) * c.dist, Math.sin(pt) * c.dist, Math.cos(y) * Math.cos(pt) * c.dist]; E.draw(P.f, t, { ...u, uEye: e, uCam: lookAt(e, [0, 0, 0]), uF: 1.35, uTh: this.P.th, uFlat: f, uFilm: A, uTab: tab }); }
});
}
