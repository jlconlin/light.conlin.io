/* The atmosphere: why the sky is blue and the sunset red. */
"use strict";
{
const FS = AIR.GLSL + LAND.GLSL + `
uniform vec3 uEye;uniform mat3 uCam;uniform float uF,uMars,uAir;uniform vec3 uAmb;const float uMeadow=0.;
vec3 airlight(vec3 p,vec3 d,float t,vec3 c,float j){vec3 T;vec3 e=vec3(0,uRg+max(p.y,0.)+.02,0);vec3 L=inscat(e,d,t,10,j,T);return c*T+L;}
float cirrus(vec2 p){vec2 q=p*vec2(.055,.13);q=rot(.5)*q;q+=.9*vec2(fbm2(p*.05+3.,4),fbm2(p*.05+9.,4));float a=fbm2(q*1.7,7);float b=fbm2(p*.21+vec2(fbm2(p*.4,4))*1.6,7);float band=smoothstep(.44,.74,noise2(p*.028+vec2(4.3,1.)));return (smoothstep(.42,.86,a)*.5+smoothstep(.46,.74,b)*.75*smoothstep(.4,.7,noise2(p*.05+20.)))*band;}
vec3 clouds(vec3 d,vec3 L){if(uMars>.5||d.y<.012)return L;float a=min(uAir,1.);if(a<.05)return L;float t=6.5/(d.y+.035);vec2 p=d.xz*t;float c=cirrus(p);if(c<.002)return L;
  float r=uRg+6.5;vec3 q=vec3(p.x,r,p.y);float mu=dot(normalize(q),uSun);vec3 S=sunT(r,mu+.004)*uSunE;float th=dot(d,uSun);
  /* thickness towards the sun shades the lit side */
  float c2=cirrus(p+uSun.xz*.5);float self=exp(-c2*1.5);
  float ph=.06+.10*pow(max(th,0.),3.)+.22*pow(max(th,0.),24.);vec3 C=S*self*ph*1.25+uAmb*.62;
  float al=1.-exp(-c*1.7);vec3 T=exp(-(uBR*6.+uBMe*1.1)*min(t,130.)*.115);return mix(L,mix(L,C,T),al*smoothstep(.012,.07,d.y));}
vec3 sky(vec3 d,bool disc){vec3 L=skyLUT(vec3(d.x,max(d.y,.0012),d.z));L=clouds(d,L);if(disc)L+=min(sunDisc(d,uRg+.1),vec3(3000.));return L;}
`+AIR.GROUND+`
float cloudShade(vec3 p){return 1.;}
void main(){vec2 q=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y;vec3 d=normalize(uCam*vec3(q,-uF));float j=hash12(gl_FragCoord.xy+fract(uFrame*.618)*97.);
  vec3 L;float t=march(uEye,d,24.,j,1./uRes.y);float lake=d.y<0.?(uEye.y-.0)/-d.y:1e9;bool wet=uMars<.5&&lake<24.&&(t<0.||lake<t);
  if(wet){vec3 p=uEye+d*lake;
    float w=smoothstep(6.,.2,lake);vec2 u=p.xz*vec2(70.,120.);vec2 r=vec2(noise2(u)-.5,noise2(u+31.)-.5)*.5+vec2(noise2(u*3.1)-.5,noise2(u*3.1+9.)-.5)*.35*w;
    float calm=.25+.75*smoothstep(.42,.6,noise2(p.xz*vec2(.8,2.2)+3.));r*=.030*calm;r+=(vec2(hash12(gl_FragCoord.xy+uFrame),hash12(gl_FragCoord.yx+uFrame*1.7))-.5)*.022*calm;
    vec3 n=normalize(vec3(r.x,1.,r.y));vec3 R=reflect(d,n);R.y=abs(R.y);float c=max(dot(-d,n),0.);float F=.02+.98*pow(1.-c,5.);
    float t2=march(p+vec3(0,.0006,0),R,22.,j,2./uRes.y);vec3 rf;if(t2>0.){vec3 g=p+R*t2;rf=ground(g,R,t2+lake,j,false);rf=airlight(p,R,t2,rf,j);}else rf=min(sky(R,true),vec3(900.));
    float dep=max(0.,-land(p.xz,0.).x);vec3 body=vec3(.004,.011,.012)*(uAmb*PI+sunT(uRg+.02,uSun.y)*uSunE*max(uSun.y,0.))/PI*2.;vec3 bed=vec3(.10,.085,.06)*exp(-dep*vec3(190.,70.,75.))*(uAmb+sunT(uRg+.02,uSun.y)*uSunE*max(uSun.y,0.)/PI);
    L=mix(body+bed,rf,F);L=airlight(uEye,d,lake,L,j);}
  else if(t>0.){vec3 p=uEye+d*t;L=ground(p,d,t,j,true);L=airlight(uEye,d,t,L,j);}
  else L=sky(d,true);
  /* stars once it is dark enough */
  if(t<0.&&!wet){vec3 s=d*170.;vec3 id=floor(s);float m=pow(hash13(id+7.7),26.);vec3 pp=normalize(id+.2+.6*hash33(id));float a=length(cross(pp,d))*170.;L+=vec3(.9,.95,1.)*m*exp(-a*a*300.)*.012*trans(uRg+.1,d.y);}
  o=vec4(L,1);}`;
let pr, U, land;
const air = () => APP.cur.P;
CH.push({
  id: 'sky', nav: 'Sky', tone: '#0f1722', accent: '#ffc89a', scale: .85, fixed: false,
  where: 'Earth, the last hundred kilometres', title: 'The sky takes the blue and passes on the red',
  next: 'Meet the ice in the air',
  hint: 'Drag to look around, scroll to zoom',
  lead: ['Sunlight arrives white. Molecules of air scatter a little of it sideways, and they scatter blue more than five times as strongly as red. That scattered light is the blue you see in every direction.',
    'At sunset the beam crosses some 38 times as much air as at noon. By the time it gets to you, the blue has been spent on someone else’s daytime sky.'],
  params: [{ k: 'el', label: 'Height of the Sun', min: -6, max: 70, v: 3.4, fmt: v => v.toFixed(1) + '°' }, { k: 'air', label: 'Amount of air', min: 0, max: 14, v: 1, fmt: v => v < .02 ? 'none' : v.toFixed(1) + '× ' + (APP.cur && APP.cur.P.world ? 'Mars' : 'Earth') }],
  state: { world: 0 },
  picks: [{ label: 'Sunset', set: { el: 3.4, air: 1, world: 0 } }, { label: 'Morning', set: { el: 22, air: 1, world: 0 } }, { label: 'Twilight', set: { el: -3.5, air: 1, world: 0 } }, { label: 'No air at all', set: { el: 22, air: 0, world: 0 } }, { label: 'Sunset on Mars', set: { el: 3, air: 1, world: 1 } }],
  read() { if (!U) return [['', ''], ['', ''], ['', ''], ['', '']]; const f = v => v < .01 ? '<1%' : Math.round(v * 100) + '%'; const m = this.P.el > -1 ? 1 / (Math.sin(Math.max(this.P.el, 0) * PH.rad) + .50572 * Math.pow(Math.max(this.P.el, 0) + 6.07995, -1.6364)) : 40; return [['Red light that gets through', f(U.direct[0])], ['Blue light that gets through', f(U.direct[2])], ['Air crossed, against straight up', (m * this.P.air).toFixed(1) + '×'], ['Blue scattered against red', this.P.world ? 'dust rules' : '5.7×']]; },
  quest: { ask: 'Lift the Sun above 50°, then keep adding air until the midday Sun itself burns orange, like a sunset at noon.', win: 'It never was about the time of day. Only the amount of air in the way matters. Smoke and dust do the same, which is why wildfires turn noon orange.', test() { const P = APP.cur.P; return P.el > 50 && !P.world && U && U.direct[2] / U.direct[0] < .2; } },
  law: { eq: 'scattering ∝ 1/λ⁴', say: 'Rayleigh’s law for particles much smaller than the wave. Shorter waves shake molecules harder. The colours used here for red (680 nm) and blue (440 nm) differ by a factor of 5.7. Air also holds ozone, which keeps the twilight sky overhead blue.' },
  deep: ['The air is a shell 100 km deep around a round Earth, thinning with height. For each direction, the page adds up sunlight scattered once at 40 points along the way, plus a table for light scattered many times. No sky colour is chosen by hand.',
    'Mars has little air but plenty of fine dust. Dust swallows some blue, and throws the blue it does scatter mostly forward, close to the Sun. So Martian days are butterscotch and Martian sunsets have a blue glow. Rovers have photographed it.',
    'The mountains are invented by fractal noise that mimics erosion, then lit only by this Sun and this sky. The picture sharpens while you leave it alone, because it keeps averaging new light samples.',
    'The cheats: scattering is worked out for three colours rather than the full spectrum. The camera opens up as it gets darker, as your pupils would. The high clouds are a flat layer, not a volume.'],
  tour: { each: 8.5, lines: ['Eight minutes after leaving the Sun, light meets air.', 'Air scatters blue light in all directions. That is the sky.', 'Late in the day the path through the air grows long.', 'What is left at the end is red.'],
    run(t, dt, set) { set('el', 30 - 31.5 * Math.pow(t, .8)); const c = APP.cur.cam; c.t.pitch = .07; c.t.yaw = -.25 + .3 * t; } },
  init() { AIR.init(); land = LAND.get(0); pr = E.prog(FS); this.cam = new Orbit({ yaw: -.02, pitch: -.075, dist: 1, min: .35, max: 1.6, pmin: -1.2, pmax: .5, k: -.55 }); this.upd(); },
  upd() { U = AIR.set({ ...this.P, az: 9, h: .1, haze: .55 }); this.U = U; },
  enter() { this.upd(); },
  changed() { if (this.on || U) this.upd(); },
  opt() { const l = Math.max(U.lum, 1e-5); return { still: true, maxAcc: 220, exposure: (this.P.world ? .5 : .66) / Math.pow(l + .016, .84), bloom: .045, vignette: .25, punch: this.P.el < 0 ? .5 : .95 }; },
  frame(t) { const c = this.cam, p = -c.pitch; const dir = [Math.sin(c.yaw) * Math.cos(p), Math.sin(p), -Math.cos(c.yaw) * Math.cos(p)]; const { lum: _, ...u } = U; E.draw(pr, t, { ...u, uEye: [1.05, .062, 8.2], uCam: lookAt([0, 0, 0], dir), uF: 1.05 / c.dist, uLand: land, uMars: this.P.world, uAir: this.P.air }); }
});
}
