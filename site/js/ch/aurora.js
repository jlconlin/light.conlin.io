/* The aurora. Sheets of falling electrons curl up under their own electric field; each height glows in the colours its gases allow.
   Glowing sheets are drawn as see-through ribbons onto a map of the whole sky, which then lights the snow and the ice. Lengths in km. */
"use strict";
{
const N = 360, ARCS = 5, L = 900, S = 1024, RE = 6371, MAP = 1792, DEL = 7;
/* place(x along the oval, y towards the pole, h up) in a frame standing at the viewer: x east, y up, z south */
const PLACE = `uniform float uCol;uniform vec3 uEyeA;
float wander(float x){return 34.*sin(x/730.+1.3)+16.*sin(x/291.+4.);}
vec3 place(float x,float y,float h){float th=uCol-y/6371.,ph=x/(6371.*sin(uCol));vec3 pole=vec3(0,cos(uCol),-sin(uCol)),s=vec3(0,sin(uCol),cos(uCol));return (cos(th)*pole+sin(th)*(cos(ph)*s+sin(ph)*vec3(1,0,0)))*(6371.+h);}
`;
const FINE = `uniform sampler2D uPos;layout(location=1) out vec4 o1;
vec4 P(int i,int r){int w=i<0?i+${N}:i>=${N}?i-${N}:i;vec4 q=texelFetch(uPos,ivec2(w,r),0);float k=i<0?-${L}.:i>=${N}?${L}.:0.;q.x+=k;return q;}
void main(){int r=int(gl_FragCoord.y);float f=(gl_FragCoord.x-.5)/${S}.*${N}.;int i=int(floor(f));float t=f-float(i);vec4 a=P(i-1,r),b=P(i,r),c=P(i+1,r),d=P(i+2,r);
  float t2=t*t,t3=t2*t;/* smooth B-spline */vec4 q=(a*(1.-3.*t+3.*t2-t3)+b*(4.-6.*t2+3.*t3)+c*(1.+3.*t+3.*t2-3.*t3)+d*t3)/6.;
  vec4 g=(a*(-1.+2.*t-t2)+b*(-4.*t+3.*t2)+c*(1.+2.*t-3.*t2)+d*t2)*.5;o=q;o1=vec4(g.xy,length(g.xy)/${(L / N).toFixed(4)},1);}`;
const VS = PLACE + `uniform sampler2D uA,uB;uniform int uRow,uCols,uRows,uC0,uNC,uSpace,uSlow;uniform float uW,uH0,uH1,uOff,uDrift,uShift;uniform mat3 uCam;uniform float uF;
out vec3 vP;out vec4 vS;out vec4 vK;uniform float uT;flat out float vWt;out vec3 vN;
void main(){int id=gl_VertexID,cx=id%(uCols+1),cy=id/(uCols+1);int cp=uC0+gl_InstanceID%uNC,ly=gl_InstanceID/uNC;
  int col=cx*(${S}/uCols);float wrap=0.;if(col>=${S}){col-=${S};wrap=${L}.;}
  vec4 a=texelFetch(uA,ivec2(col,uRow),0),b=texelFetch(uB,ivec2(col,uRow),0);float gx=a.x+wrap+float(cp)*${L}.;
  float v=float(cy)/float(uRows),h=uH0+(uH1-uH0)*pow(v,1.6);
  vec2 tg=normalize(b.xy);vec2 nm=vec2(-tg.y,tg.x);float k=(float(ly)+uOff-.5)/float(NL)*2.-1.;/* across the sheet */
  float w=uW*(1.+.8*noise2(vec2(gx*.021,float(uRow)*7.)));k*=2.1;vWt=exp(-.5*k*k)*2.*2.1/float(NL)/2.5066;
  vec2 q=vec2(gx,a.y+wander(gx)+uShift)+nm*k*w;q.x+=uDrift;
  /* field lines lean: going up they run towards the equator */
  float lean=.2*(h-110.);vP=place(q.x,q.y-lean,h);vec3 e=place(q.x+tg.x*2.,q.y-lean+tg.y*2.,h)-vP,u=place(q.x,q.y-lean-1.,h+5.)-vP;vN=normalize(cross(e,u));
  vP-=uEyeA;vS=vec4((float(cp)*${S}.+float(cx)*float(${S}/uCols))*${(L / S).toFixed(6)},h,b.z,w);
  {float x=vS.x+float(uRow)*331.,r=float(uRow);vK=vec4(smoothstep(.15,.60,noise2(vec2(x*.0050,uT*.018+r*3.))),smoothstep(.38,.68,noise2(vec2(x*.011+9.,uT*.03))),noise2(vec2(x*.34+uT*.55,uT*.22)),noise2(vec2(x*.09+uT*.12,uT*.09+2.)));}
  if(uSpace==1){vec3 c=transpose(uCam)*vP;gl_Position=vec4(c.xy*2.*uF*vec2(uRes.y/uRes.x,1),0.,-c.z);}
  else{vec3 d=normalize(vP);gl_Position=vec4(normalize(d.xz+1e-7)*sqrt(max(1.-d.y,0.)),0,1);}}`;
const FS = `in vec3 vP;in vec4 vS;in vec4 vK;flat in float vWt;in vec3 vN;out vec4 o;uniform sampler2D uProf;uniform int uSpace,uSlow,uRow;uniform vec3 uEyeA;uniform float uFlux,uRay,uT;
void main(){float r=float(uRow);vec3 d=normalize(vP);
  if(uSpace==1){float b=dot(uEyeA,d),c=dot(uEyeA,uEyeA)-6371.*6371.,h=b*b-c;if(h>0.&&-b-sqrt(h)>0.&&-b-sqrt(h)<length(vP))discard;}
  float x=vS.x+r*331.,h=vS.y,L;
  float patchy=vK.x,lively=vK.y;
  float cosv=abs(dot(normalize(vN),d));
  if(uSlow==1){o=vec4(texture(uProf,vec2((h-85.)/515.,.75)).rgb*uFlux*patchy*vWt*1.8*2.5/max(cosv,.3)*clamp(1./vS.z,.2,1.6),1);return;}
  /* fine rays along the field, a few hundred metres to a few km wide, sliding along the sheet */
  float a=vK.z,b=noise2(vec2(x*1.05-uT*.8,uT*.5+5.)),c=vK.w;
  float ray=pow(a*.62+b*.38,2.2)*4.4;ray=mix(1.,ray,uRay*(.25+.75*lively));
  float en=exp2((c-.5)*1.5-(a-.5)*1.1*lively*uRay);/* each ray has its own energy, so its own depth */
  vec3 p=texture(uProf,vec2((h-85.)/515.,clamp((log2(en)+2.)/4.,.02,.98)*.5)).rgb;
  o=vec4(p*uFlux*ray*(.34+.9*patchy)*(.6+1.0*c)*vWt*vS.w*2.5/sqrt(cosv*cosv+.045)*clamp(1./vS.z,.3,1.8),1);}`;
/* a glow map over the ground, for light on clouds seen from orbit */
const VG = `uniform sampler2D uA,uB;uniform float uShift,uLife[5];out float vF;void main(){int r=gl_InstanceID,i=gl_VertexID;vec4 a=texelFetch(uA,ivec2((i*4)%${S},r),0),b=texelFetch(uB,ivec2((i*4)%${S},r),0);float x=float(i)*${(L / S * 4).toFixed(5)}+float(r)*331.;vF=(.12+smoothstep(.20,.62,noise2(vec2(x*.0065,uTime*.018+float(r)*3.))))/64.*uLife[r];gl_Position=vec4(fract(a.x/${L}.)*2.-1.,(a.y+uShift+200.)/450.-1.,0,1);gl_PointSize=5.;}`;
const NIGHT = `
vec3 stars(vec3 d){vec3 L=vec3(0);for(int k=0;k<3;k++){float sc=k==0?38.:k==1?95.:210.;vec3 id=floor(d*sc);vec3 h=hash33(id+float(k)*31.);if(h.x>.11)continue;vec3 pp=normalize((id+.25+.5*hash33(id+7.7))/sc);float a=length(cross(pp,d));float m=min(.05/pow(hash13(id+3.3)+.004,1.1),9.)*(k==0?1.:k==1?.30:.10);float sz=.46*PX*(1.+.10*min(m,4.));
    float tw=1.+.35*sin(uTime*(5.+9.*h.y)+h.z*40.)*(1.-sat(d.y*1.4));L+=mix(vec3(1),bbCol(3800.+9000.*h.y),.6)*m*tw*exp(-a*a/(2.*sz*sz))*uStar;}
  vec3 ax=normalize(vec3(.62,.38,-.35));float b=dot(d,ax);float mw=exp(-b*b*34.);if(mw>.01){float f=fbm3(d*5.+3.,5),g=fbm3(d*13.,5);L+=vec3(1.,.93,.86)*mw*(.10+.9*smoothstep(.33,.75,f))*(1.-.85*smoothstep(.45,.62,g)*exp(-b*b*260.))*.10;}
  return L;}
`;
const GF = `#define WINTER 1
#define PX (1./uRes.y/uF)
` + AIR.GLSL + LAND.GLSL + `
uniform vec3 uEye,uAmbM;uniform mat3 uCam;uniform float uF,uMk,uStar;uniform sampler2D uMap;const float uMeadow=0.,uMars=0.;vec3 ambA;
` + NIGHT + `
vec2 dome(vec3 d){return normalize(d.xz+1e-7)*sqrt(max(1.-d.y,0.))*.5+.5;}
vec3 aur(vec3 d,float l){return textureLod(uMap,dome(vec3(d.x,max(d.y,.002),d.z)),l).rgb;}
/* the whole night sky as a lamp: a thin Moon behind you, airglow, and the aurora */
vec3 lamp(vec3 d){float y=max(d.y,.0012);return skyLUT(vec3(d.x,y,d.z))*uMk+aur(normalize(vec3(d.x,max(d.y,.12),d.z)),7.2)*.75+vec3(.035,.05,.045);}
vec3 sky(vec3 d,float l){float y=max(d.y,.0012);vec3 T=trans(uRg+.1,y);vec3 A=aur(d,l);
  vec3 G=vec3(.05,.085,.055)/sqrt(1.-pow(.985*sqrt(1.-y*y),2.))*.55;/* airglow, stronger sideways */
  vec3 S=skyLUT(vec3(d.x,y,d.z))*uMk;vec3 s=l<2.?stars(d):vec3(.02);
  return S+(A+G+s)*T+(1.-T)*ambA*.36;}
#define skyLUT lamp
#define uAmb (uAmbM+ambA)
`+AIR.GROUND+`
#undef skyLUT
float cloudShade(vec3 p){return 1.;}
vec3 fog(vec3 c,float t){float a=1.-exp(-t*.016);return mix(c,ambA*.5+uAmbM*.6+vec3(.02,.028,.03),a);}
vec3 snowy(vec3 p,vec3 d,float t){float w0=fbm2(p.xz*vec2(150.,70.),5);vec2 e=vec2(.0006,0);float hx=fbm2((p.xz+e)*vec2(150.,70.),5)-w0,hz=fbm2((p.xz+e.yx)*vec2(150.,70.),5)-w0;float nr=.35+exp(-t*18.);
  vec3 n=normalize(vec3(-hx*5.*nr,1.,-hz*5.*nr));vec3 S=sunT(uRg+.02,uSun.y)*uSunE;return vec3(.86,.89,.93)*(S*max(dot(n,uSun),0.)/PI+lamp(normalize(n+vec3(0,.3,0)))*.55+ambA*.45);}
void main(){ambA=max(textureLod(uMap,vec2(.5),10.).rgb,0.)*1.27;
  vec2 q=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y/uF;float r=length(q),th=2.*atan(r*.5);vec3 d=normalize(uCam*vec3(q/max(r,1e-5)*sin(th),-cos(th)));float j=hash12(gl_FragCoord.xy+fract(uFrame*.618)*97.);
  vec3 L;float t=d.y>.42?-1.:march(uEye,d,22.,j,1./uRes.y);float lake=d.y<0.?uEye.y/-d.y:1e9;
  if(lake<22.&&(t<0.||lake<t)){vec3 p=uEye+d*lake;
    /* wind-scoured black ice, with drifts of snow */
    float dr=fbm2(p.xz*vec2(16.,42.)+3.,5)+.35*fbm2(p.xz*vec2(3.,7.),4);float sn=smoothstep(.70,.80,dr);sn=max(sn,smoothstep(1.5,6.,lake)*.25);
    vec3 S=snowy(p,d,lake);
    float gr=exp(-lake*5.);vec2 u=p.xz*vec2(420.,420.);vec2 b=(vec2(noise2(u),noise2(u+17.))-.5)*.020*gr+(vec2(noise2(p.xz*60.),noise2(p.xz*60.+9.))-.5)*.012;b+=(vec2(hash12(gl_FragCoord.xy+uFrame),hash12(gl_FragCoord.yx+uFrame*1.7))-.5)*.018;
    vec3 n=normalize(vec3(b.x,1.,b.y));vec3 R=reflect(d,n);R.y=abs(R.y);float c=max(dot(-d,n),0.),F=.018+.982*pow(1.-c,5.);
    float t2=R.y>.42?-1.:march(p+vec3(0,.0006,0),R,16.,j,3./uRes.y);vec3 rf=t2>0.?fog(ground(p+R*t2,R,t2+lake,j,false),t2):sky(R,2.);
    /* cracks: thin white walls hanging down into the ice */
    float ck=0.;vec2 cq=p.xz*38.;if(lake<1.2)for(int k=0;k<4;k++){vec2 v=cq-d.xz/max(-d.y,.05)*float(k)*.035;v+=.55*vec2(noise2(v*.7),noise2(v*.7+8.));vec2 iv=floor(v),fv=fract(v);float f1=9.,f2=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 h=vec2(x,y)+hash22(iv+vec2(x,y))-fv;float l=length(h);if(l<f1){f2=f1;f1=l;}else f2=min(f2,l);}ck+=smoothstep(.035+.02*float(k),.0,f2-f1)*(1.-.2*float(k))*.45;}
    vec3 ice=(ambA+uAmbM+.03)*(vec3(.010,.022,.026)+vec3(.12,.17,.19)*ck*exp(-lake*2.2));
    L=fog(mix(mix(ice,rf,F),S,sn),lake);}
  else if(t>0.)L=fog(ground(uEye+d*t,d,t,j,true),t);
  else L=sky(d,0.);
  o=vec4(gamutFit(L*vec3(.80,1.,1.32)),1);}`;
const OF = `#define PX (1./uRes.y/uF)
uniform mat3 uCam;uniform float uF,uStar,uShift,uMoon;uniform vec3 uTint,uSunD;uniform sampler2D uAur,uGl;
` + PLACE + NIGHT + `
vec2 toXY(vec3 n){vec3 pole=vec3(0,cos(uCol),-sin(uCol)),s=vec3(0,sin(uCol),cos(uCol));float th=acos(clamp(dot(n,pole),-1.,1.));return vec2(atan(n.x,dot(n,s))*6371.*sin(uCol),(uCol-th)*6371.);}
void main(){vec2 q=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y;vec3 d=normalize(uCam*vec3(q,-uF));vec3 e=uEyeA;float b=dot(e,d),c=dot(e,e),h=b*b-c+6371.*6371.;vec3 L=vec3(0);float imp=sqrt(max(c-b*b,0.))-6371.;
  bool hit=h>0.&&b<0.;
  if(hit){float t=-b-sqrt(h);vec3 n=(e+d*t)/6371.;vec2 xy=toXY(n);vec3 p=n*6371.;float px=t*PX;
    vec3 w=p*.0042;w+=1.3*vec3(fbm3(p*.0016,4),fbm3(p*.0016+9.,4),fbm3(p*.0016+17.,4));float cl=fbm3(w*1.7,10),cb=fbm3(p*.0011+4.,4);float cd=smoothstep(.47,.70,cl+.7*(cb-.47));
    float cl2=fbm3((w+uSunD*.05)*1.7,10);float rel=clamp(1.+(cl-cl2)*6.,.35,1.9);
    float ld=smoothstep(.485,.50,fbm3(p*.00125+vec3(2.3,7.1,.4),9));
    vec2 gu=vec2(fract((xy.x-0.)/${L}.),(xy.y-wander(xy.x)+200.)/900.);float inb=smoothstep(-.15,.05,gu.y)*smoothstep(1.15,.95,gu.y);
    float g=0.,gw=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){vec2 k=vec2(x,y);float w=exp(-dot(k,k)*.45);g+=w*textureLod(uGl,gu+k*.026,2.6).r;gw+=w;}g*=.85*inb/gw;vec3 E=uTint*g;
    float day=max(dot(n,uSunD),0.);vec3 lit=E+vec3(1.,.98,.95)*uMoon*day*rel;
    vec3 sfc=mix(vec3(.010,.016,.024),mix(vec3(.05,.052,.05),vec3(.5,.52,.55),smoothstep(300.,1100.,xy.y+300.*fbm3(p*.003,4))),ld);
    L=mix(sfc*lit,vec3(.62)*lit,cd);
    /* towns, thinning towards the pole */
    vec2 cu=xy/9.;vec2 ic=floor(cu);float pop=smoothstep(.52,.72,fbm3(p*.0042+5.,4))*ld*smoothstep(150.,-500.,xy.y);float hc=hash12(ic);if(pop>0.&&hc<pop*.55){vec2 o2=fract(cu)-.25-.5*hash22(ic+4.);float s=.05+.13*pow(hash12(ic+9.),3.);s=max(s,px/9.*.6);float tx=.4+1.2*noise2(xy*1.1);L+=vec3(1.,.62,.28)*3.2*pow(hash12(ic+9.),2.)*exp(-dot(o2,o2)/(2.*s*s))*tx*(1.-.88*cd);}
    float mu=dot(-d,n);float veil=exp(-mu*5.);L=mix(L,(E*.5+vec3(.02,.035,.05)*uMoon*2.)*.35+.004,veil*.75);}
  else L+=stars(d);
  /* airglow: thin shells of faint light, bright where the line of sight runs along them */
  float ti=max(-b,0.);if(b<0.||hit){
    #define SH(z,wd) exp(-pow((imp-z)/wd,2.))
    if(!hit){L+=vec3(.10,.26,.07)*(SH(94.,5.)+.55*smoothstep(94.,60.,imp)*.7)*1.1+vec3(.22,.13,.05)*SH(88.,4.)*.35+vec3(.16,.02,.012)*SH(235.,60.)*.35;L+=vec3(.03,.07,.16)*exp(-max(imp,0.)/9.)*uMoon*3.;}
    else L+=vec3(.05,.12,.04)*.55*exp(-(-imp)/260.);}
  L+=texture(uAur,uv).rgb;o=vec4(gamutFit(L*vec3(.80,1.,1.32)),1);}`;

/* ---- the moving sheets: rows of electric charge, each pushed around by the rest (Krasny's vortex sheet) ---- */
const base = [18, 74, 128, 205, 300], push = [3.0, 3.8, 2.6, 3.2, 2.2];
const X = [], Y = [], VX = [], VY = [], SX = [], SY = []; const f32 = () => new Float32Array(N);
for (let a = 0; a < ARCS; a++) { X[a] = f32(); Y[a] = f32(); VX[a] = f32(); VY[a] = f32(); SX[a] = f32(); SY[a] = f32(); for (let i = 0; i < N; i++) { const s = i / N * 2 * Math.PI; X[a][i] = SX[a][i] = i * L / N; Y[a][i] = SY[a][i] = base[a] + 9 * Math.sin(s * (2 + a) + a) + 4 * Math.sin(s * (7 + a) + 2 * a) + 1.5 * Math.sin(s * 15 + a); } }
const sa = f32(), ca = f32(), sh = f32(), ch = f32(), gm = f32();
let simT = 0;
/* an arc forms, brightens, folds, breaks up and fades within a minute or two; then another forms */
const age = [], span = [], seedA = [], life = new Float32Array(ARCS);
function born(a, at = 0) { age[a] = at; span[a] = 78 + 34 * Math.random(); const s = seedA[a] = Math.random() * 100; for (let i = 0; i < N; i++) { const p = i / N * 6.2832; X[a][i] = SX[a][i] = i * L / N; Y[a][i] = SY[a][i] = base[a] + 9 * Math.sin(p * 2 + s) + 5 * Math.sin(p * 5 + s * 3) + 3 * Math.sin(p * (8 + a) + s * 7) + 1.5 * Math.sin(p * 17 + s * 5); VX[a][i] = VY[a][i] = 0; } }
for (let a = 0; a < ARCS; a++) born(a, a * 19 % 80);
const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
function speeds(a) {
  const K = 2 * Math.PI / L, x = X[a], y = Y[a], vx = VX[a], vy = VY[a], d2 = (DEL * K) ** 2;
  for (let i = 0; i < N; i++) { const t = x[i] * K, u = Math.max(-6, Math.min(6, (y[i] - base[a]) * K)); sa[i] = Math.sin(t); ca[i] = Math.cos(t); const e = Math.exp(u); sh[i] = (e - 1 / e) / 2; ch[i] = (e + 1 / e) / 2; gm[i] = push[a] / N * (1 + .8 * Math.sin(i / N * 6.2832 * 3 + simT * .02 + seedA[a])); }
  for (let i = 0; i < N; i++) { let u = 0, v = 0; const s0 = sa[i], c0 = ca[i], h0 = sh[i], k0 = ch[i]; for (let j = 0; j < N; j++) { const g = gm[j] / (k0 * ch[j] - h0 * sh[j] - c0 * ca[j] - s0 * sa[j] + d2 + 1e-9); u -= (h0 * ch[j] - k0 * sh[j]) * g; v += (s0 * ca[j] - c0 * sa[j]) * g; } vx[i] = u; vy[i] = v; }
}
function advance(dt, act) {
  simT += dt; for (let a = 0; a < ARCS; a++) { age[a] += dt; if (age[a] > span[a]) born(a); life[a] = ease(age[a] / 12) * ease((span[a] - age[a]) / 16) * (1 + .5 * ease((age[a] - 20) / 25)); const x = X[a], y = Y[a], q = dt / 34, s = dt / 70; for (let i = 0; i < N; i++) { const p = i / N * 6.2832, x0 = i * L / N;
    x[i] += VX[a][i] * dt * act + (x0 - x[i]) * q; y[i] += VY[a][i] * dt * act + (base[a] + 10 * Math.sin(p * 2 + simT * .013 + seedA[a]) + 5 * Math.sin(p * 5 - simT * .031 + seedA[a] * 3) + 1.6 * Math.sin(p * 13 + simT * .07 + seedA[a] * 5) - y[i]) * q;
    SX[a][i] += (x[i] - SX[a][i]) * s; SY[a][i] += (y[i] - SY[a][i]) * s; } }
}
let pF, pV, pV3, pG, pGr, pO, tPos, posD, fine, prof, map, map2, half = 0, fresh = 0, gl0, aur, grid = [], land, U, turn = 0, ready = false, colm, lumK = 1, tint = [0, 0, 0], shift = 0, dr;
function mesh(c, r) { const gl = E.gl, v = gl.createVertexArray(), b = gl.createBuffer(), ix = new Uint32Array(c * r * 6); let n = 0; for (let y = 0; y < r; y++) for (let x = 0; x < c; x++) { const i = y * (c + 1) + x, k = i + c + 1; ix[n++] = i; ix[n++] = i + 1; ix[n++] = k; ix[n++] = k; ix[n++] = i + 1; ix[n++] = k + 1; } gl.bindVertexArray(v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null); return { v, n, c, r }; }
/* light per km of path, by height, for sixteen beam energies around the chosen one, and a row for the slow red */
const PW = 256, PH_ = 32; const pd = new Float32Array(PW * PH_ * 4);
function bake(E0) {
  const R = AUR.RGB; let lm = 0; tint = [0, 0, 0];
  for (let y = 0; y < PH_; y++) { const slow = y >= 16, en = slow ? E0 : Math.min(60, Math.max(.12, E0 * 2 ** ((y + .5) / 16 * 4 - 2))); for (let x = 0; x < PW; x++) { const h = 85 + 515 * (x + .5) / PW, g = AUR.beam(en, h), k = (y * PW + x) * 4;
    for (let j = 0; j < 3; j++) { pd[k + j] = slow ? g.red * R.red[j] : g.green * R.green[j] + g.blue * R.blue[j] + g.pink * R.pink[j]; } pd[k + 3] = 1;
    if (y === 8 || y === 24) for (let j = 0; j < 3; j++) tint[j] += pd[k + j] * 515 / PW; } }
  prof.upd(pd); colm = AUR.column(E0); lumK = .2126 * tint[0] + .7152 * tint[1] + .0722 * tint[2] + .25 * Math.max(...tint);
}
const VIEWLAT = 66;
CH.push({
  EXK: 1.417, id: 'aurora', nav: 'Aurora', tone: '#07130f', accent: '#a4f5b4', scale: .85,
  where: 'The far north, past midnight', title: 'The night sky, lit by the solar wind',
  next: 'Wait for the Sun to rise',
  hint: 'Drag to look around, scroll to zoom',
  lead: ['The Sun sends out more than light. A thin wind of charged particles leaves it too, and takes days to cover what light covers in eight minutes. Most of it slides around Earth’s magnetic field.',
    'When the wind’s own magnetism points south, it links up with Earth’s. Energy pours into the long magnetic tail on the night side, and electrons come down the field lines. Where they strike the air, the air glows.'],
  params: [{ k: 'E', label: 'Energy of the falling electrons', min: .2, max: 30, v: 5, log: true, fmt: v => (v < 10 ? v.toFixed(1) : Math.round(v)) + ' keV' }, { k: 'bz', label: 'Magnetism of the wind', min: -20, max: 10, v: -7, fmt: v => Math.abs(v) < .3 ? 'level' : Math.abs(v).toFixed(0) + ' nT ' + (v < 0 ? 'south' : 'north') }, { k: 'v', label: 'Speed of the wind', min: 300, max: 900, v: 480, fmt: v => Math.round(v) + ' km/s' }],
  state: { space: 0 },
  picksLabel: 'Views', picks: [{ label: 'From the ice', set: { space: 0 } }, { label: 'From orbit', set: { space: 1 } }, { label: 'Look straight up', run() { APP.set('space', 0); const c = APP.cur.cam; c.t.pitch = -1.36; c.t.yaw = .1; c.t.dist = 1.5; } }, { label: 'Great storm', run() { APP.set('E', 6); APP.set('bz', -18); APP.set('v', 780); } }, { label: 'Quiet night', run() { APP.set('E', 2.5); APP.set('bz', 6); APP.set('v', 340); } }],
  fig: { h: 176, alt: 'How brightly each colour glows at each height, for the chosen electrons', draw(x, w, h) {
    const x0 = 58, b = h - 20, Yy = z => b - (Math.log(z - 60) - Math.log(25)) / (Math.log(360) - Math.log(25)) * (b - 6), E0 = CH.find(c => c.id === 'aurora').P.E;
    x.textAlign = 'right'; for (const z of [90, 100, 120, 150, 200, 300, 400]) { x.strokeStyle = '#ffffff18'; x.beginPath(); x.moveTo(x0, Yy(z)); x.lineTo(w, Yy(z)); x.stroke(); if (z !== 90) x.fillText(z + ' km', x0 - 8, Yy(z) + 4); }
    const zs = []; for (let i = 0; i <= 90; i++) zs.push(60 + 25 * Math.pow(360 / 25, i / 90)); const g = zs.map(z => AUR.beam(E0, z)); let m = 0; for (const q of g) m = Math.max(m, q.green, q.red, q.blue * 3, q.pink);
    for (const [k, c, f] of [['green', '#9df27a', 1], ['red', '#ff5a4a', 1], ['pink', '#ff9ec4', 1], ['blue', '#7f9bff', 3]]) { x.strokeStyle = c; x.lineWidth = 2; x.beginPath(); g.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](x0 + q[k] * f / m * (w - x0 - 6), Yy(zs[i]))); x.stroke(); }
    x.textAlign = 'left'; let tx = x0; for (const [t, c] of [['Oxygen', '#9df27a'], ['Oxygen', '#ff5a4a'], ['Nitrogen', '#ff9ec4'], ['Nitrogen, ×3', '#7f9bff']]) { x.fillStyle = c; if (tx + x.measureText(t).width > w) break; x.fillText(t, tx, h - 3); tx += x.measureText(t).width + 12; }
  } },
  read() { const c = colm || AUR.column(this.P.E), d = AUR.drive(this.P.v, this.P.bz), r = c.red / c.green; return [['Brightest at a height of', c.at + ' km'], ['Red light for each green', r.toFixed(r < 1 ? 2 : 1)], ['This wind left the Sun', d.days.toFixed(1) + ' days ago'], ['Storm level, 0 to 9', d.kp.toFixed(1)]]; },
  quest: { ask: 'Make a blood-red aurora, with at least twice as much red light as green. Do the electrons need to hit harder, or softer?', win: 'Softer. Weak electrons stop some 200 km up, where the air is so thin that an oxygen atom can wait almost two minutes to let go of its red light. Lower down, something bumps into it first and the red is lost.', test() { const c = AUR.column(APP.cur.P.E); return c.red / c.green >= 2; } },
  law: { eq: '<i>glow</i> = <i>A</i> ÷ (<i>A</i> + collisions per second)', say: 'An excited atom can give out its light, or lose the energy in a collision first. <i>A</i> is how fast it would glow if left alone. Green oxygen needs about 0.7 seconds and manages it above roughly 100 km. Red oxygen needs about 110 seconds, so it only shows much higher up. That is why the colours come in layers.' },
  deep: ['Each curtain is a sheet of electric charge. The electric field of every part pushes every other part sideways, in the way whirlpools push each other. The page works that out for 360 points on each of five sheets, many times a second. The folds and curls appear by themselves.',
    'The light at each height comes from how deep electrons of that energy get, how much nitrogen and oxygen is there, and how long each excited atom survives. The colours are those of the real spectral lines, at 557.7, 630.0 and 427.8 nanometres, plus the red bands of nitrogen.',
    'The aurora then lights everything else. The snow, the ice and the clouds seen from orbit have no other lamp but starlight and a thin Moon.',
    'The electrons are mostly not fresh from the Sun. Stretched magnetic field lines behind Earth snap back, and waves and electric fields close to Earth speed up electrons that were already there. The wind supplies the push.',
    'The cheats: here you set the electron energy and the wind separately, while in nature they are linked. The fine rays are moving noise. Each sheet is given a life of a minute or two, then fades as another forms. The brightness of each line is fitted to typical measurements. The red glow should lag by about two minutes, and here it lags by about one. The land and towns below are invented. Your own eyes would see less colour than this, because faint light mostly reaches the part of the eye that is colour-blind.'],
  tour: { each: 9, lines: ['The Sun sends a wind as well as light. It arrives days later.', 'Earth’s magnetism turns most of it aside.', 'Some of its energy comes down the field lines, and the air glows.', 'From above, it is a ring of light around the pole.'],
    run(t, dt, set) { const c = APP.cur.cam, P = APP.cur.P, s = t > .74 ? 1 : 0; if (P.space !== s) set('space', s); if (!s) { set('bz', t < .2 ? 4 - 5 * t / .2 : Math.max(-13, -1 - 26 * (t - .2))); c.t.pitch = -.22 - .4 * t; c.t.yaw = -.25 + .5 * t; c.t.dist = 1.15; } } },
  init() {
    AIR.init(); land = LAND.get(0); const gl = E.gl;
    pF = E.prog(FINE); pV = E.prog(FS, '#define NL 5\n' + VS); pV3 = E.prog(FS, '#define NL 3\n' + VS); pG = E.prog('in float vF;out vec4 o;void main(){o=vec4(vF);}', VG); pGr = E.prog(GF); pO = E.prog(OF);
    posD = new Float32Array(N * ARCS * 2 * 4); tPos = E.dataTex(N, ARCS * 2, posD); fine = E.target(S, ARCS * 2, { fmt: 'rgba32f', nearest: true, count: 2 }); prof = E.dataTex(PW, PH_, pd, { fmt: 'rgba16f', linear: true });
    map = E.target(MAP, MAP, { mips: true }); map2 = E.target(MAP, MAP, { mips: true }); gl0 = E.target(256, 256, { mips: true, repeat: true }); grid = [mesh(512, 22), mesh(256, 14), mesh(128, 8), mesh(512, 14)];
    U = AIR.set({ el: 21, air: 1, az: 152, h: .1, haze: .35 }); this.U = U;
    this.cam = this.camG = new Orbit({ yaw: .06, pitch: -.40, dist: 1.45, min: .35, max: 2.4, pmin: -1.5, pmax: .4, k: -.5 }); this.camO = new Orbit({ yaw: .42, pitch: .36, dist: 1.1, min: .35, max: 1.5, pmin: -.4, pmax: 1.3, k: -.5 });
    bake(this.P.E); for (let k = 0; k < 420; k++) { if (k % 2 === 0) for (let a = 0; a < ARCS; a++) speeds(a); advance(.16, 1); }
    dr = AUR.drive(this.P.v, this.P.bz); shift = this.edge(); ready = true;
  },
  /* the ring grows towards the equator in a storm */
  edge() { return (AUR.drive(this.P.v, this.P.bz).lat - 57.6) * 13 - 10; },
  enter() { fresh = 0; U = AIR.set({ el: 21, air: 1, az: 152, h: .1, haze: .35 }); this.U = U; },
  changed(k) { if (!ready) return; if (k === 'E') bake(this.P.E); if (k === 'space') { this.cam = this.P.space ? this.camO : this.camG; fresh = 0; E.reset(); } },
  tick(dt) {
    const g = AUR.drive(this.P.v, this.P.bz), k = 1 - Math.exp(-dt * 1.2); for (const q in g) dr[q] += (g[q] - dr[q]) * k; shift += (this.edge() - shift) * k;
    speeds(turn % ARCS); speeds((turn + 2) % ARCS); turn++; advance(dt, .35 + .11 * dr.kp);
    for (let a = 0; a < ARCS; a++) for (let i = 0; i < N; i++) { const p = (a * N + i) * 4, q = ((a + ARCS) * N + i) * 4; posD[p] = X[a][i]; posD[p + 1] = Y[a][i]; posD[q] = SX[a][i]; posD[q + 1] = SY[a][i]; } tPos.upd(posD);
    E.draw(pF, fine, { uPos: tPos });
  },
  /* draw every sheet into a sky map or a camera view */
  sheets(tgt, o) {
    const gl = E.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, tgt.fb); gl.viewport(0, 0, tgt.w, tgt.h); if (!o.keep) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const sp = o.uSpace, t = E.clock.t, base_ = { uRes: [tgt.w, tgt.h], uTime: t, uFrame: E.frameId, uA: fine.ts[0], uB: fine.ts[1], uProf: prof, uFlux: dr.flux, uT: t, uCol: (90 - VIEWLAT) * PH.rad, uShift: shift, uDrift: 0, uOff: E.halton(E.frameId % 64 + 1, 2), uRay: V.clamp(.35 + .06 * dr.kp, 0, .85), ...o };
    const go = (P, g, NL, c0, nc, x) => { E.finish(P); gl.useProgram(P.p); gl.bindVertexArray(g.v); E.setU(P, { ...base_, uCols: g.c, uRows: g.r, uC0: c0, uNC: nc, ...x }); gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0, NL * nc); };
    for (let a = o.from || 0; a < Math.min(o.to || ARCS, ARCS); a++) {
      const lit = dr.flux * life[a], fast = { uFlux: lit, uRow: a, uSlow: 0, uW: [.9, 1.3, .8, 1.1, 1.6][a], uH0: 86, uH1: 420 };
      if (sp) { go(pV3, grid[3], 3, -4, 8, fast); }
      else { go(pV, grid[0], 5, -1, 2, fast); go(pV3, grid[1], 3, -3, 2, fast); go(pV3, grid[1], 3, 1, 2, fast); }
      go(pV3, grid[2], 3, sp ? -5 : -3, sp ? 10 : 6, { uFlux: lit, uRow: a + ARCS, uSlow: 1, uW: 9, uH0: 140, uH1: 590 });
    }
    gl.disable(gl.BLEND);
  },
  /* used by the tests */ state_: () => ({ X, Y, dr, colm, map, tint }),
  opt() { const f = Math.pow(lumK * dr.flux * 3 + .10, .56) * this.EXK; return { taa: this.P.space ? .2 : .10, exposure: (this.P.space ? .75 : 1.15) / f, bloom: .07, vignette: .22, punch: .22 }; },
  frame(t) {
    const c = this.cam, p = -c.pitch, dir = [Math.sin(c.yaw) * Math.cos(p), Math.sin(p), -Math.cos(c.yaw) * Math.cos(p)], cam = lookAt([0, 0, 0], dir), gl = E.gl;
    if (this.P.space) {
      if (!aur || aur.w !== t.w || aur.h !== t.h) { E.free(aur); aur = E.target(t.w, t.h); }
      /* 420 km up, south of the ring */
      const back = 760 / RE, eye = [0, Math.cos(back) * (RE + 420), Math.sin(back) * (RE + 420)], uF = .95 / c.dist;
      this.sheets(aur, { uSpace: 1, uEyeA: eye, uCam: cam, uF });
      gl.bindFramebuffer(gl.FRAMEBUFFER, gl0.fb); gl.viewport(0, 0, 256, 256); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); E.finish(pG); gl.useProgram(pG.p); gl.bindVertexArray(grid[0].v); E.setU(pG, { uRes: [256, 256], uTime: E.clock.t, uA: fine.ts[0], uB: fine.ts[1], uShift: shift, uLife: life }); gl.drawArraysInstanced(gl.POINTS, 0, 256, ARCS); gl.disable(gl.BLEND); E.mips(gl0);
      E.draw(pO, t, { uCam: cam, uF, uEyeA: eye, uCol: (90 - VIEWLAT) * PH.rad, uAur: aur, uGl: gl0, uTint: tint.map(v => v * dr.flux * 120), uStar: 2.4, uMoon: 1.3, uSunD: V.norm([-.55, .62, .5]), uShift: shift });
    } else {
      const o = { uSpace: 0, uEyeA: [0, RE, 0], uCam: cam, uF: 1 };
      if (!fresh) { this.sheets(map, o); E.mips(map); fresh = 1; half = 0; }
      else { this.sheets(map2, { ...o, from: half * 2, to: half * 2 + 2, keep: half }); if (++half === 3) { E.mips(map2); const q = map; map = map2; map2 = q; half = 0; } }
      const k = .06, { lum: _, tau: _t, direct: _d, uAmb, ...u } = U;
      E.draw(pGr, t, { ...u, uSunE: u.uSunE * k, uMk: k, uAmbM: uAmb.map(v => v * k), uEye: [1.05, .009, 8.0], uCam: cam, uF: 1 / c.dist, uLand: land, uMap: map, uStar: 3.2 });
    }
  }
});
}
