/* Ice halos: photons traced through six-sided crystals and gathered on a map of the whole sky.
   The map is equal-area: straight up is the middle, the horizon is the rim. */
"use strict";
{
const N = 1024, M = 180000;
const nIce = l => 1.3008 + 2970 / (l * l); /* fits 1.3194 at 400 nm and 1.3069 at 700 nm */
const WB = (() => { const s = [0, 0, 0]; let n = 0; for (let l = 400; l <= 690; l++) { const c = PH.xyz2rgb(PH.cie(l)), p = PH.planck(l, 5772) / PH.planck(560, 5772); for (let j = 0; j < 3; j++) s[j] += c[j] * p; n++; } return s.map(v => (n / v).toFixed(5)).join(','); })();
const PV = `uniform vec3 uSun,uMix;uniform float uTilt,uSeed;out vec3 vC;
float gauss(){return sqrt(-2.*log(max(rnd(),1e-7)))*cos(TAU*rnd());}
float fres(float ci,float n){float s2=(1.-ci*ci)/(n*n);if(s2>=1.)return 1.;float ct=sqrt(1.-s2);float a=(ci-n*ct)/(ci+n*ct),b=(n*ci-ct)/(n*ci+ct);return .5*(a*a+b*b);}
void basis(vec3 w,out vec3 u,out vec3 v){u=normalize(abs(w.y)<.9?cross(vec3(0,1,0),w):cross(vec3(1,0,0),w));v=cross(w,u);}
/* leaving a six-sided prism from inside: nearest face ahead */
float leave(vec3 o,vec3 d,float L,out vec3 n){float t=1e9;n=vec3(0);for(int i=0;i<6;i++){float a=float(i)*PI/3.;vec3 m=vec3(cos(a),sin(a),0);float k=dot(m,d);if(k>1e-6){float s=(.8660254-dot(m,o))/k;if(s<t){t=s;n=m;}}}
  if(abs(d.z)>1e-6){float z=sign(d.z),s=(L-o.z*z)/(d.z*z);if(s<t){t=s;n=vec3(0,0,z);}}return max(t,0.);}
bool enter(vec3 o,vec3 d,float L,out float t,out vec3 n){float a=-1e9,b=1e9;n=vec3(0);for(int i=0;i<8;i++){vec3 m;float w;if(i<6){float q=float(i)*PI/3.;m=vec3(cos(q),sin(q),0);w=.8660254;}else{m=vec3(0,0,i==6?1.:-1.);w=L;}
    float k=dot(m,d),s=w-dot(m,o);if(abs(k)<1e-7){if(s<0.)return false;continue;}float r=s/k;if(k<0.){if(r>a){a=r;n=m;}}else b=min(b,r);}t=a;return a<b;}
void main(){pcgState=uint(gl_VertexID)*7919u+uint(uSeed)*104729u+17u;rnd();rnd();vC=vec3(0);gl_PointSize=1.;gl_Position=vec4(9,9,9,1);
  float l=400.+290.*rnd(),ni=1.3008+2970./(l*l);
  vec3 su,sv;basis(uSun,su,sv);float a=rnd()*TAU,r=sqrt(rnd())*.00465;vec3 din=normalize(-uSun+(su*cos(a)+sv*sin(a))*r);
  /* how this crystal hangs in the air. w is its long axis */
  float k=rnd()*(uMix.x+uMix.y+uMix.z),L;vec3 w;
  if(k<uMix.x){L=.10+.14*rnd();w=normalize(vec3(tan(uTilt*gauss()),1.,tan(uTilt*gauss())));}
  else if(k<uMix.x+uMix.y){L=1.2+1.6*rnd();float q=rnd()*TAU;w=normalize(vec3(cos(q),tan(uTilt*gauss()),sin(q)));}
  else{L=.6+.9*rnd();float z=rnd()*2.-1.,q=rnd()*TAU;w=vec3(sqrt(1.-z*z)*cos(q),z,sqrt(1.-z*z)*sin(q));}
  vec3 u,v;basis(w,u,v);float ro=rnd()*TAU;vec3 u2=u*cos(ro)+v*sin(ro);v=cross(w,u2);u=u2;
  vec3 d=vec3(dot(din,u),dot(din,v),dot(din,w));vec3 pu,pv;basis(d,pu,pv);float R=sqrt(1.+L*L);a=rnd()*TAU;r=sqrt(rnd())*R;vec3 o=(pu*cos(a)+pv*sin(a))*r-d*(R+2.);
  float t;vec3 n;if(!enter(o,d,L,t,n))return;o+=d*t;
  if(rnd()<fres(-dot(d,n),ni))d=reflect(d,n);
  else{d=refract(d,n,1./ni);bool out_=false;for(int i=0;i<12;i++){t=leave(o,d,L,n);o+=d*t;float c=dot(d,n);if(rnd()>=fres(c,1./ni)){d=refract(d,-n,ni);out_=true;break;}d=reflect(d,n);}if(!out_)return;}
  vec3 p=-normalize(u*d.x+v*d.y+w*d.z);if(p.y<=.0||dot(p,uSun)>.99993)return;
  vec2 m=normalize(p.xz+1e-9)*sqrt(1.-p.y);gl_Position=vec4(m,0,1);vec3 c=xyz2rgb(cie(l))*planck(l,5772.);vC=c*vec3(${WB});}`;
const PF = `in vec3 vC;out vec4 o;uniform float uE;void main(){o=vec4(vC*uE,1);}`;
const FS = `#define WINTER 1
` + AIR.GLSL + LAND.GLSL + `
uniform vec3 uEye,uAmb,uDir;uniform mat3 uCam;uniform float uF,uLod,uDen;uniform sampler2D uMap;const float uMeadow=0.,uMars=0.;
vec3 halo(vec3 d){d.y=max(d.y,.0);vec2 m=normalize(d.xz+1e-6)*sqrt(1.-d.y);return max(textureLod(uMap,m*.5+.5,uLod).rgb,0.)*uDir*uDen;}
vec3 sky(vec3 d){vec3 L=skyLUT(vec3(d.x,max(d.y,.0012),d.z));
  /* a thin veil of ice, slightly uneven */
  float t=5./(d.y+.05);vec2 p=d.xz*t;float v=.55+.9*fbm2(p*vec2(.10,.22)+.8*vec2(fbm2(p*.09,4),0.),6);v=mix(1.,v,smoothstep(.02,.2,d.y)*.8);
  vec3 S=sunT(uRg+.1,uSun.y)*uSunE;float c=dot(d,uSun);L=L*.86+(S*.012+uAmb*.10)*v*uDen;L+=halo(d)*v;
  float sa=length(d-uSun);L+=min(sunDisc(d,uRg+.1),vec3(1800.));L+=S*(1.2*exp(-sa*sa/.00012)+.30*exp(-sa/.016)+.035*exp(-sa/.09));return L;}
vec3 airlight(vec3 p,vec3 d,float t,vec3 c,float j){vec3 T;vec3 e=vec3(0,uRg+max(p.y,0.)+.02,0);vec3 L=inscat(e,d,t,10,j,T);return c*T+L;}
`+AIR.GROUND+`
float cloudShade(vec3 p){return 1.;}
vec3 field(vec3 p,vec3 d,float t,float j){vec2 x=p.xz*vec2(900.,500.);float near=exp(-t*18.);
  float w0=fbm2(p.xz*vec2(130.,60.),5);vec2 e=vec2(.0006,0);float hx=fbm2((p.xz+e)*vec2(130.,60.),5)-w0,hz=fbm2((p.xz+e.yx)*vec2(130.,60.),5)-w0;
  vec3 n=normalize(vec3(-hx*5.*(.35+near),1.,-hz*5.*(.35+near)));vec3 S=sunT(uRg+.02,uSun.y)*uSunE;float sh=shade(p+vec3(0,.0008,0),uSun);
  float dif=max(dot(n,uSun),0.);vec3 al=vec3(.88,.90,.94);vec3 L=al/PI*(S*dif*sh+(uAmb*.8+skyLUT(vec3(0,1,0))*.3)*PI);
  /* light that soaks into snow and comes back a little blue */L+=al*S*sh*vec3(.010,.016,.024)*(1.-dif);
  /* sparkle: single flat grains acting as mirrors */vec2 g=p.xz*5200.;vec2 id=floor(g);float k=hash12(id);if(t<.09&&k>.985){vec2 h=hash22(id+3.);vec3 m=normalize(vec3(h.x-.5,.9,h.y-.5));float s=pow(max(dot(reflect(d,m),uSun),0.),90.);L+=S*sh*s*9.*smoothstep(.09,.02,t);}
  return L;}
void main(){vec2 q=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y/uF;float r=length(q),th=2.*atan(r*.5);vec3 d=normalize(uCam*vec3(q/max(r,1e-5)*sin(th),-cos(th)));float j=hash12(gl_FragCoord.xy+fract(uFrame*.618)*97.);
  vec3 L;float t=march(uEye,d,22.,j,1./uRes.y);float lake=d.y<0.?uEye.y/-d.y:1e9;float dist=30.;
  if(lake<22.&&(t<0.||lake<t)){vec3 p=uEye+d*lake;L=airlight(uEye,d,lake,field(p,d,lake,j),j);dist=lake;}
  else if(t>0.){L=airlight(uEye,d,t,ground(uEye+d*t,d,t,j,true),j);dist=t;}
  else L=sky(d);
  /* diamond dust: crystals close by, each flashing for a moment when it hangs just right */
  vec3 H=halo(d);float hl=lum(H);for(int k=0;k<3;k++){float s=70.+55.*float(k);vec2 a=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));a.y+=uTime*(.010+.006*float(k));a.x+=.05*sin(uTime*.2+float(k));vec2 g=a*s,id=floor(g);vec2 h=hash22(id+float(k)*37.);float fl=pow(max(sin(uTime*(1.3+2.*h.x)+h.y*40.),0.),24.);
    vec2 c=fract(g)-(.2+.6*h);float sz=.0009*uRes.y*1.;float pr=smoothstep(.72,1.,hash12(id+91.));L+=(H*5.+uDir*.10)*pr*fl*uDen*exp(-dot(c,c)*(2600.-700.*float(k)))*1.6;}
  o=vec4(gamutFit(L),1);}`;
let pr, pt, cp, tmp, acc, tab, vao, land, U, n = 0;
const kinds = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [.17, .38, .45]];
CH.push({
  id: 'halo', nav: 'Ice', tone: '#111a24', accent: '#bfe3ff', scale: .8,
  where: 'A frozen lake, minus twenty', title: 'Rings drawn by falling ice',
  next: 'Fly into a raindrop',
  lead: ['On a still winter day the air can fill with tiny ice crystals. Each one is a six-sided prism, no bigger than a grain of salt. Together they draw rings, arcs and false suns around the real one.',
    'The shape of the crystal decides the figure. Flat plates drift down level, like leaves, and make the two bright sundogs. Pencil-shaped columns lie on their sides and make arcs. Tumbling grains make the plain ring.'],
  params: [{ k: 'el', label: 'Height of the Sun', min: 1, max: 60, v: 17, fmt: v => v.toFixed(1) + '°' }, { k: 'tilt', label: 'How much the crystals wobble', min: .2, max: 25, v: 2, log: true, fmt: v => (v < 3 ? v.toFixed(1) : Math.round(v)) + '°' }, { k: 'den', label: 'Ice in the air', min: 0, max: 2.5, v: 1, fmt: v => v < .02 ? 'none' : v.toFixed(1) + '×' }],
  state: { kind: 3 },
  picksLabel: 'Crystals', picks: [{ label: 'A mixture', set: { kind: 3 } }, { label: 'Flat plates', set: { kind: 0 } }, { label: 'Columns', set: { kind: 1 } }, { label: 'Tumbling grains', set: { kind: 2 } }, { label: 'Look straight up', run() { const c = APP.cur.cam; c.t.pitch = -1.25; c.t.yaw = .157; c.t.dist = 1.5; } }],
  hint: 'Drag to look around, scroll to zoom out',
  fig: { h: 150, alt: 'How far a crystal turns light, against how the crystal is tilted. The curve is flat near 22 degrees, so light piles up there', draw(x, w, h, acc) {
    const b = h - 20, x0 = 132, X = i => x0 + (i - 13) / 77 * (w - x0), Y = d => b - (d - 18) / 27 * (b - 6), rd = PH.rad;
    /* a crystal seen end on, with the ray that is turned least */
    const cx = 56, cy = b / 2 + 4, R = 34; x.strokeStyle = '#e8f4ff'; x.lineWidth = 1.5; x.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 3; x[i ? 'lineTo' : 'moveTo'](cx + R * Math.cos(a), cy + R * Math.sin(a)); } x.stroke();
    const m = 10.9 * rd, p = [cx - R * .75, cy - R * .433], q = [cx + R * .75, cy - R * .433]; x.strokeStyle = '#ffe9b0'; x.lineWidth = 2; x.beginPath(); x.moveTo(p[0] - 30 * Math.cos(m), p[1] + 30 * Math.sin(m)); x.lineTo(...p); x.lineTo(...q); x.lineTo(q[0] + 32 * Math.cos(m), q[1] + 32 * Math.sin(m)); x.stroke();
    x.lineWidth = 2; for (const [l, c] of [[650, '#ff7a62'], [450, '#7fb0ff']]) { x.strokeStyle = c; x.beginPath(); let on = 0; for (let i = 13; i < 90; i += .5) { const d = PH.prismDev(nIce(l), 60 * rd, i * rd) / rd; if (!(d < 45)) continue; x[on ? 'lineTo' : 'moveTo'](X(i), Y(d)); on = 1; } x.stroke(); }
    x.setLineDash([3, 4]); x.strokeStyle = '#ffffff55'; x.lineWidth = 1; x.beginPath(); x.moveTo(x0, Y(21.8)); x.lineTo(w, Y(21.8)); x.stroke(); x.setLineDash([]); x.fillStyle = '#fff'; x.fillText('22°', x0 - 24, Y(21.8) + 4); x.fillStyle = '#b9afa3'; x.textAlign = 'right'; x.fillText('tilt of the crystal', w, h - 4); x.textAlign = 'left'; x.fillText('path of least turn', 0, h - 4);
  } },
  read() { const e = this.P.el, D = PH.prismDev(nIce(589), 60 * PH.rad, Math.asin(nIce(589) / 2)) / PH.rad, k = Math.cos(e * PH.rad), n2 = Math.sqrt((nIce(589) ** 2 - Math.sin(e * PH.rad) ** 2)) / k, s = n2 / 2, dog = s < 1 ? (2 * Math.asin(s) / PH.rad - 60) : NaN, z = Math.sqrt(nIce(589) ** 2 - Math.cos(e * PH.rad) ** 2);
    return [['Radius of the ring', D.toFixed(1) + '°'], ['Sundogs, sideways from the Sun', isNaN(dog) ? 'gone' : dog.toFixed(1) + '°'], ['Arc near the top of the sky', z < 1 ? 'up at ' + (Math.asin(z) / PH.rad).toFixed(0) + '° high' : 'gone'], ['Photons traced so far', PH.sci(n * M, 0)]]; },
  quest: { ask: 'Choose flat plates and look straight up. There is an arc like an upside-down rainbow. Raise the Sun until it just disappears.', win: 'It vanishes at 32°. Its light goes in through the top of a plate and out through a side. With the Sun any higher, that side turns into a perfect mirror and the light cannot get out.', test() { const P = APP.cur.P; return P.kind === 0 && P.el > 31.5 && P.el < 35; } },
  law: { eq: '<i>D</i><sub>min</sub> = 2 arcsin(<i>n</i> sin 30°) − 60° = 21.8°', say: 'Two faces of the hexagon form a 60° prism. However you turn it, it cannot bend light by less than this. Many crystals crowd just above that limit, so the ring has a sharp inner edge, and red, bent least, is on the inside. A rainbow is the same trick with a largest angle instead.' },
  deep: ['Nothing here is drawn as a ring. Every frame fires 180,000 photons at crystals with random sizes and tilts, follows each one through up to 12 reflections, and marks where in the sky it would seem to come from. The picture sharpens as they add up.',
    'The white line level with the Sun is made of light mirrored off upright faces. The fainter, bigger ring at 46° uses the square corner between a side and an end.',
    'You can often see the 22° ring from anywhere on Earth, in thin high cloud. Stretch out your arm and spread your hand. From thumb to little finger is about the ring’s radius. Hide the Sun behind something first, and never stare at it.',
    'The cheats: every crystal is a perfect prism, and light meets only one of them. Real crystals are often hollow or uneven, which dulls the arcs. The veil of ice is patchy noise, and the flashes of diamond dust are sized to be seen.'],
  tour: { each: 9, lines: ['Some of it meets ice, adrift in the winter air.', 'Each crystal bends it by at least twenty-two degrees.', 'Plates make false suns. Columns make arcs.', 'No one placed them. A billion crystals agree.'],
    run(t, dt, set) { const c = APP.cur.cam, P = APP.cur.P, k = t < .3 ? 2 : t < .55 ? 0 : 3; if (P.kind !== k) set('kind', k); c.t.dist = 1.2 + .5 * t; c.t.pitch = -.26 - .22 * t; c.t.yaw = .157; } },
  init() { AIR.init(); land = LAND.get(0); pr = E.prog(FS); pt = E.prog(PF, PV); cp = E.prog(`uniform sampler2D a,b;uniform float k;void main(){o=mix(texture(b,uv),texture(a,uv),k);}`);
    tmp = E.target(N, N); acc = E.target(N, N, { mips: true }); tab = E.target(N, N, { mips: true }); vao = E.gl.createVertexArray(); this.cam = new Orbit({ yaw: .157, pitch: -.30, dist: 1.4, min: .3, max: 2.6, pmin: -1.5, pmax: .4, k: -.5 }); this.upd(); },
  upd() { U = AIR.set({ el: this.P.el, air: 1, az: 9, h: .1, haze: .35 }); this.U = U; n = 0; },
  enter() { this.upd(); },
  changed(k) { if (!U) return; if (k === 'el') this.upd(); else if (k !== 'den') n = 0; },
  cast() { const gl = E.gl, P = this.P, reps = n < 4 ? 4 : 1; gl.bindFramebuffer(gl.FRAMEBUFFER, tmp.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.viewport(0, 0, N, N); E.finish(pt); gl.useProgram(pt.p); gl.bindVertexArray(vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    /* light per texel: photons share the scattered beam; equal areas on the map cover 2x their size in steradians */
    const uE = .125 / (M * reps * .42) / (2 * (2 / N) ** 2);
    for (let r = 0; r < reps; r++) { E.setU(pt, { uRes: [N, N], uTime: 0, uSun: U.uSun, uMix: kinds[P.kind], uTilt: P.tilt * PH.rad, uE, uSeed: (E.frameId * 5 + r) % 60000 }); gl.drawArrays(gl.POINTS, 0, M); } gl.disable(gl.BLEND);
    E.draw(cp, tab, { a: tmp, b: acc, k: 1 / (n + 1) }); const q = tab; tab = acc; acc = q; E.mips(acc); n++; },
  map: () => acc,
  tick() { if (n < 1500) this.cast(); },
  opt() { const l = Math.max(U.lum, 1e-5); return { taa: .10, exposure: .44 / Math.pow(l + .016, .84), bloom: .05, vignette: .22, punch: .85 }; },
  frame(t) { const c = this.cam, p = -c.pitch, dir = [Math.sin(c.yaw) * Math.cos(p), Math.sin(p), -Math.cos(c.yaw) * Math.cos(p)]; const { lum: _, tau: _t, direct, ...u } = U; E.draw(pr, t, { ...u, uEye: [1.05, .012, 8.0], uCam: lookAt([0, 0, 0], dir), uF: 1.0 / c.dist, uLand: land, uMap: acc, uLod: Math.max(0, 3.2 - Math.log2(n + 1) * .42), uDir: direct.map(v => v * U.uSunE), uDen: this.P.den }); }
});
}
