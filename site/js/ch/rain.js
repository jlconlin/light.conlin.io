/* Rain and the rainbow: brightness and colour from Airy's 1838 theory of the bow, looked up by angle. */
"use strict";
{
const FS = AIR.GLSL + LAND.GLSL + `
uniform vec3 uEye;uniform mat3 uCam;uniform float uF;uniform vec3 uAmb;uniform sampler2D uBow;uniform float uDrop,uWet;const float uMars=0.,uMeadow=1.;
float cloudShade(vec3 p){float c=fbm2(p.xz*.42+vec2(3.1,8.4),4);float open=smoothstep(-6.5,2.,p.z);return mix(smoothstep(.52,.36,c),1.,open*.85+.05);}
` + AIR.GROUND + `
/* storm cloud: a layer 1.4 km up, dark ahead and broken behind */
vec4 storm(vec3 d,vec3 S){if(d.y<.004)return vec4(0);float t=(1.4-uEye.y)/(d.y+.03);if(t<0.)return vec4(0);vec2 p=d.xz*t;
  vec2 q=p*.62+vec2(1.7,4.);float w=fbm2(q*.7+3.,4);float n=fbm2(q+vec2(w,-w)*1.4,7);float n2=fbm2(q+vec2(w,-w)*1.4+normalize(uSun.xz)*.14,6);
  float ahead=smoothstep(.75,-.45,d.z+.25*(w-.5));float al=max(smoothstep(.40,.66,n),ahead*smoothstep(.12,.34,n)*.97);
  float under=mix(.55,.16,ahead)*(.35+1.5*smoothstep(.7,.3,n));float edge=sat((n2-n)*3.+.12);
  vec3 c=mix(uAmb,vec3(lum(uAmb)),.78)*vec3(.92,.98,1.08)*under*1.35+S*edge*.09*(1.-.55*ahead);
  return vec4(c,al*smoothstep(.0,.05,d.y));}
float curtain(vec3 d){float a=atan(d.x,-d.z);float s=noise2(vec2(a*2.6+3.,1.))*.65+noise2(vec2(a*9.+d.y*1.6,4.))*.35;float f=.42+.85*smoothstep(.2,.75,s);return f*smoothstep(1.9,.9,abs(a));}
void main(){vec2 q=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y;vec3 d=normalize(uCam*vec3(q,-uF));float j=hash12(gl_FragCoord.xy+fract(uFrame*.618)*97.);
  float r=uRg+max(uEye.y,.02);vec3 S=sunT(r,max(uSun.y,.004))*uSunE;
  float t=march(uEye,d,22.,j,1./uRes.y);vec3 L;vec4 cl=storm(d,S);vec3 base=skyLUT(vec3(d.x,max(d.y,.002),d.z));
  vec3 behind=mix(base*.75,cl.rgb,cl.a);
  if(t>0.){vec3 p=uEye+d*t;L=ground(p,d,t,j,true);
    /* rain dims and greys the distance */
    vec3 veil=mix(uAmb,vec3(lum(uAmb)),.75)*vec3(.92,.98,1.08)*.34;float k=exp(-t*.10*curtain(d));L=mix(veil,L,k);vec3 T;vec3 A=inscat(vec3(0,r,0),d,t,8,j,T);L=L*T+A*.35;}
  else{L=behind;float cu=curtain(d);vec3 veil=mix(uAmb,vec3(lum(uAmb)),.75)*vec3(.92,.98,1.08)*.34;L=mix(L,veil,cu*.55*smoothstep(.42,.0,d.y)*smoothstep(.8,-.1,d.z));}
  /* sunlit rain between here and there, scattering by angle from the antisolar point */
  float ang=acos(clamp(dot(d,-uSun),-1.,1.))/PI*180.;
  vec3 P=texture(uBow,vec2(clamp(ang/75.,0.,.999),.5)).rgb;P=gamutFit(P);
  /* path through the shower: it starts 0.35 km away and ends at the ground, or 4 km, or the cloud base */
  float far=t>0.?t:1e3;float top=d.y>0.?(1.35-uEye.y)/d.y:1e3;float pl=max(0.,min(min(far,top),4.)-.35);
  float lit=mix(1.,.75,smoothstep(.0,.7,d.y));
  L+=S*P*uWet*(1.-exp(-pl*.55*curtain(d)*1.6))*lit;
  /* a few drops close by, streaked by the shutter */
  o=vec4(L,1);}`;
let pr, U, land, bow, bowR = 0;
const N = 1024;
/* one ray through a round drop. b: offset from centre, -1 to 1 */
function trace(b, n, k) { const i = Math.asin(b), r = Math.asin(b / n); let a = Math.PI - i, P = [[-1.9, b], [Math.cos(a), Math.sin(a)]]; for (let j = 0; j <= k; j++) { a -= Math.PI - 2 * r; P.push([Math.cos(a), Math.sin(a)]); } const D = 2 * (i - r) + k * (Math.PI - 2 * r); const h = -D; P.push([P.at(-1)[0] + Math.cos(h) * 1.6, P.at(-1)[1] + Math.sin(h) * 1.6]); return { P, ang: 180 - D / PH.rad }; }
CH.push({
  id: 'rain', nav: 'Rain', tone: '#101a1d', accent: '#ffd98a', scale: .85,
  where: 'A shower, two kilometres off', title: 'Every drop sends you one colour',
  next: 'Fall into the sea',
  lead: ['A raindrop bends light on the way in, reflects a little off its back wall, and bends it again on the way out. Most angles get a smear. One angle gets a crowd: about 42 degrees for red, 40 for blue.',
    'So the bow is not a thing in a place. It is the set of all drops that happen to sit at the right angle from your eye. The person next to you sees different drops.'],
  params: [{ k: 'b', label: 'Where the ray strikes the drop', min: .05, max: .99, v: .62, fmt: v => Math.round(v * 100) + '% of the way out' }, { k: 'a', label: 'Size of the drops', min: .008, max: 1, v: .42, log: true, fmt: v => (v * 2 < .1 ? (v * 2).toFixed(3) : (v * 2).toFixed(2)) + ' mm' }, { k: 'el', label: 'Height of the Sun', min: 2, max: 50, v: 15, fmt: v => v.toFixed(0) + '°' }, { k: 'h', label: 'Your height above the ground', min: .02, max: 1.1, v: .06, log: true, fmt: v => v < .995 ? Math.round(v * 1000) + ' m' : v.toFixed(1) + ' km' }],
  picks: [{ label: 'After a shower', set: { a: .42, el: 15, h: .06 } }, { label: 'Fine drizzle', set: { a: .11, el: 15, h: .06 } }, { label: 'White fogbow', set: { a: .012, el: 15, h: .06 } }],
  fig: { h: 230, alt: 'A light ray entering a round drop, reflecting inside and leaving as a fan of colours', draw(x, w, h, acc) {
    const s = h / 2.95, X = v => w * .60 + v * s, Y = v => h * .40 - v * s, b = APP.cur.P.b; x.strokeStyle = '#ffffff66'; x.beginPath(); x.arc(X(0), Y(0), s, 0, 7); x.fillStyle = '#ffffff0d'; x.fill(); x.stroke();
    x.save(); x.globalCompositeOperation = 'lighter';
    x.strokeStyle = '#ffffff16'; for (let i = 1; i < 26; i++) { const q = trace(i / 26, 1.333, 1); x.beginPath(); q.P.forEach((p, j) => x[j ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); x.stroke(); }
    x.lineWidth = 1.8; for (let l = 410; l <= 680; l += 18) { x.strokeStyle = PH.css(PH.fit(PH.xyz2rgb(PH.cie(l)))) + '88'; const q = trace(b, PH.nWater(l), 1); x.beginPath(); q.P.forEach((p, j) => x[j ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); x.stroke(); }
    x.restore(); x.fillStyle = '#b9afa3'; x.fillText('sunlight', 0, Y(b) - 8); x.fillText('to your eye', 0, h - 4);
  } },
  read() { const q = trace(this.P.b, 1.3318, 1).ang, v = trace(this.P.b, 1.3435, 1).ang; return [['Red returns at', q.toFixed(1) + '°'], ['Violet returns at', v.toFixed(1) + '°'], ['Main bow, red edge', PH.bowAngle(PH.nWater(700), 1).toFixed(1) + '°'], ['Second bow, red edge', PH.bowAngle(PH.nWater(700), 2).toFixed(1) + '°']]; },
  quest: { ask: 'A rainbow is really a full circle, but the ground gets in the way. Climb until you can see all of it, and drag to look down.', win: 'There it is, a full circle centred on the shadow of your own head. Pilots see this. On flat ground, with the Sun higher than 42°, you see no bow at all.', test() { const P = APP.cur.P; return P.h > .6 && APP.cur.cam.pitch > .12; } },
  law: { eq: 'sin θ<sub>air</sub> = <i>n</i> sin θ<sub>water</sub>', say: 'Snell’s law, with n = 1.331 for red and 1.344 for violet. Move the strike point outward and the returning angle climbs, stops near 86%, and turns back. Rays pile up at that turning point, and the pile is the bow.' },
  deep: ['The colours come from adding 30 wavelengths, each with its own measured index of water. The brightness near the edge of the bow uses George Airy’s wave theory of 1838, then everything is blurred by the half-degree width of the Sun.',
    'Because it uses waves, small drops behave differently. With drizzle, faint extra arcs appear inside the main bow. They come from interference, and they helped convince people that light is a wave. In fog the colours blur into a white bow. Try the presets.',
    'Look between the two bows. That sky is darker, because no drop there can send you once- or twice-reflected light. It is called Alexander’s band, after a description from about 200 AD.',
    'The cheats: every drop here is a perfect sphere and within about 40% of the same size. Real large drops flatten as they fall. The storm clouds and fields are procedural scenery.'],
  tour: { each: 8.5, lines: ['Rain. Each drop bends the light, reflects it, and bends it again.', 'Every colour leaves at its own angle, 42 degrees for red.', 'Each drop sends you a single colour. Millions of them draw the arc.', 'And from high enough, a rainbow is a circle.'],
    run(t, dt, set) { const c = APP.cur.cam; const u = V.clamp((t - .62) / .34, 0, 1), e = u * u * (3 - 2 * u); set('h', .06 * Math.pow(15, e)); c.t.pitch = -.16 + e * .42; c.t.dist = 1.25 + .5 * e; c.t.yaw = -.25 + .25 * t; } },
  init() { AIR.init(); land = LAND.get(1); pr = E.prog(FS); this.cam = new Orbit({ yaw: 0, pitch: -.17, dist: 1.2, min: .4, max: 2.1, pmin: -.9, pmax: 1.3, k: -.55 }); this.sky(); this.bow(); },
  sky() { U = AIR.set({ el: this.P.el, az: 176, air: 1, haze: .7, world: 0, h: Math.max(.06, this.P.h) }); },
  bow() { if (bowR === this.P.a) return; bowR = this.P.a; const p = new Float64Array(N * 3), mix = [[.72, .12], [.84, .22], [1, .32], [1.18, .22], [1.38, .12]]; /* no shower has drops of one size */
    for (const [f, w] of mix) { const q = PH.dropPhase(bowR * f); for (let i = 0; i < N * 3; i++) p[i] += q[i] * w; }
    const d = new Float32Array(N * 4); for (let i = 0; i < N; i++) { d[i * 4] = p[i * 3]; d[i * 4 + 1] = p[i * 3 + 1]; d[i * 4 + 2] = p[i * 3 + 2]; d[i * 4 + 3] = 1; } if (bow) bow.upd(d); else bow = E.dataTex(N, 1, d, { fmt: 'rgba16f', linear: true }); },
  changed(k) { if (!pr) return; if (k === 'el' || k === 'h') this.sky(); if (k === 'a') this.pend = 1; },
  tick() { if (this.pend) { this.pend = 0; this.bow(); APP.touch(); } },
  opt() { return { still: true, maxAcc: 160, exposure: 1.1 / Math.pow(U.lum + .03, .8), bloom: .04, vignette: .3, punch: .8 }; },
  frame(t) { const c = this.cam, p = -c.pitch, dir = [Math.sin(c.yaw) * Math.cos(p), Math.sin(p), -Math.cos(c.yaw) * Math.cos(p)]; const { lum: _, ...u } = U; E.draw(pr, t, { ...u, uEye: [0, .17 + this.P.h, 9], uCam: lookAt([0, 0, 0], dir), uF: .95 / c.dist, uLand: land, uBow: bow, uWet: .42 }); }
});
}
