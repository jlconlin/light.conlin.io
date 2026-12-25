/* Shared by the sky, rain and sea chapters: a physically based atmosphere (Rayleigh, Mie, ozone, multiple scattering;
   after Bruneton 2008 and Hillaire 2020) and a baked landscape. Atmosphere lengths in km, land lengths in km. */
"use strict";
const AIR = (() => {
  const GLSL = `
uniform vec3 uBR,uBM,uBMe,uBO,uG;uniform float uHR,uHM,uRg,uRt,uSunE;uniform vec3 uSun;
uniform sampler2D uTr,uMs,uSv;
vec2 rsph(vec3 e,vec3 d,float R){float b=dot(e,d),c=dot(e,e)-R*R,h=b*b-c;if(h<0.)return vec2(-1);h=sqrt(h);return vec2(-b-h,-b+h);}
void medium(float h,out vec3 sr,out vec3 sm,out vec3 ex){float r=exp(-h/uHR),m=exp(-h/uHM),oz=max(0.,1.-abs(h-25.)/15.);sr=uBR*r;sm=uBM*m;ex=sr+uBMe*m+uBO*oz;}
vec3 trans(float r,float mu){float h=(r-uRg)/(uRt-uRg);vec2 q=vec2(.5+.5*sign(mu)*sqrt(abs(mu)),sqrt(sat(h)));return exp(-texture(uTr,q*vec2(255./256.,63./64.)+vec2(.5/256.,.5/64.)).rgb);}
/* sunlight reaching height r: fades as the disc sinks behind the ground */
vec3 sunT(float r,float mu){float mh=-sqrt(max(0.,1.-uRg*uRg/(r*r)));return trans(r,max(mu,mh+.0005))*smoothstep(-.0046,.0046,mu-mh);}
float pR(float c){return 3./(16.*PI)*(1.+c*c);}
vec3 pM(float c){vec3 g=uG,g2=g*g;return 3./(8.*PI)*(1.-g2)*(1.+c*c)/((2.+g2)*pow(1.+g2-2.*g*c,vec3(1.5)));}
vec3 ms(float r,float mu){return texture(uMs,vec2(.5+.5*mu,sat((r-uRg)/(uRt-uRg)))*31./32.+.5/32.).rgb;}
/* light scattered towards the eye along a stretch of air; T returns what survives */
vec3 inscat(vec3 e,vec3 d,float tmax,int n,float j,out vec3 T){
  T=vec3(1);vec3 L=vec3(0);float c=dot(d,uSun);float pr=pR(c);vec3 pm=pM(c);float t=0.;
  for(int i=0;i<n;i++){float a=float(i)/float(n),b=float(i+1)/float(n);a*=a;b*=b;float dt=(b-a)*tmax;t=tmax*mix(a,b,j);
    vec3 p=e+d*t;float r=length(p);vec3 sr,sm,ex;medium(r-uRg,sr,sm,ex);float mu=dot(p,uSun)/r;
    vec3 S=(sr*pr+sm*pm)*sunT(r,mu)+(sr+sm)*ms(r,mu);vec3 st=exp(-ex*dt);L+=T*S*(1.-st)/max(ex,1e-7);T*=st;}
  return L*uSunE;}
vec3 skyLUT(vec3 d){float l=asin(clamp(d.y,-1.,1.));float v=.5+.5*sign(l)*sqrt(abs(l)/(PI*.5));vec2 a=normalize(d.xz+1e-6),b=normalize(uSun.xz+1e-6);float az=acos(clamp(dot(a,b),-1.,1.))/PI;return texture(uSv,vec2(sqrt(az)*.995+.0025,v)).rgb;}
vec3 sunDisc(vec3 d,float r){float c=length(cross(d,uSun));if(dot(d,uSun)<0.)return vec3(0);float q=c/.00465;float e=1.-smoothstep(.96,1.04,q);if(e<=0.)return vec3(0);float m=sqrt(max(0.,1.-q*q));vec3 ld=1.-vec3(.45,.6,.74)*(1.-m);return e*ld*uSunE*14700.*trans(r,max(d.y,-.01));}
`;
  let pT, pM, pS, tT, tM, tS, on = false;
  const EARTH = { uBR: [.005802, .013558, .0331], uBM: [.0032, .0032, .0032], uBMe: [.0036, .0036, .0036], uBO: [.00065, .001881, .000085], uG: [.8, .8, .8], uHR: 8, uHM: 1.2, uRg: 6360, uRt: 6460, uSunE: 20 };
  /* Mars: thin CO2, thick fine dust that absorbs blue and sends the blue it scatters mostly forward */
  const MARS = { uBR: [.000060, .000145, .00036], uBM: [.0282, .0212, .0128], uBMe: [.0290, .0285, .0262], uBO: [0, 0, 0], uG: [.58, .74, .87], uHR: 11, uHM: 11, uRg: 3390, uRt: 3490, uSunE: 8.6 };
  function init() {
    if (on) return; on = true;
    tT = E.target(256, 64); tM = E.target(32, 32); tS = E.target(256, 192, { mips: true });
    pT = E.prog(GLSL + `void main(){vec2 q=(uv*vec2(256,64)-.5)/vec2(255,63);float x=q.x*2.-1.;float mu=sign(x)*x*x;float r=uRg+(uRt-uRg)*q.y*q.y;
      vec3 p=vec3(0,r,0),d=vec3(sqrt(max(0.,1.-mu*mu)),mu,0);float t=rsph(p,d,uRt).y;vec3 s=vec3(0);for(int i=0;i<64;i++){vec3 a,b,ex;float dt=t/64.;medium(max(0.,length(p+d*(float(i)+.5)*dt)-uRg),a,b,ex);s+=ex*dt;}o=vec4(s,1);}`);
    pM = E.prog(GLSL + `uniform float uAlb;void main(){vec2 q=(uv*32.-.5)/31.;float mu=q.x*2.-1.;float r=uRg+max(.01,(uRt-uRg)*q.y);vec3 sun=vec3(sqrt(1.-mu*mu),mu,0);vec3 e=vec3(0,r,0);vec3 L=vec3(0),F=vec3(0);
      for(int a=0;a<8;a++)for(int b=0;b<8;b++){float z=1.-2.*(float(a)+.5)/8.,ph=TAU*(float(b)+.5)/8.;vec3 d=vec3(sqrt(1.-z*z)*cos(ph),z,sqrt(1.-z*z)*sin(ph));
        vec2 g=rsph(e,d,uRg);bool gr=g.x>0.;float t=gr?g.x:rsph(e,d,uRt).y;vec3 T=vec3(1),l=vec3(0),f=vec3(0);
        for(int i=0;i<20;i++){float dt=t/20.;vec3 p=e+d*(float(i)+.5)*dt;float rr=length(p);vec3 sr,sm,ex;medium(rr-uRg,sr,sm,ex);vec3 s=sr+sm;vec3 st=exp(-ex*dt),w=T*(1.-st)/max(ex,1e-7);l+=w*s*sunT(rr,dot(p,sun)/rr)/(4.*PI);f+=w*s;T*=st;}
        if(gr){vec3 p=e+d*t;float m=dot(p,sun)/uRg;l+=T*uAlb/PI*max(m,0.)*sunT(uRg,m);}L+=l/64.;F+=f/64.;}
      o=vec4(L/(1.-min(F,vec3(.98))),1);}`);
    pS = E.prog(GLSL + `uniform float uH;void main(){float x=(uv.x-.0025)/.995;float az=x*x*PI,v=uv.y*2.-1.;float l=sign(v)*v*v*PI*.5;vec2 s=normalize(uSun.xz+1e-6);float c=cos(az),n=sin(az);vec2 h=vec2(s.x*c-s.y*n,s.x*n+s.y*c);vec3 d=vec3(cos(l)*h.x,sin(l),cos(l)*h.y);
      vec3 e=vec3(0,uRg+uH,0);vec2 g=rsph(e,d,uRg);float t=g.x>0.?g.x:rsph(e,d,uRt).y;vec3 T;o=vec4(inscat(e,d,t,40,.5,T),1);}`);
  }
  const mul = (a, k) => a.map(v => v * k);
  /* returns uniforms for a world. o: {world, air, haze, el, az, h} angles in degrees */
  function set(o) {
    init(); const W = o.world ? MARS : EARTH, k = o.air ?? 1, hz = (o.haze ?? 1) * k;
    const el = o.el * PH.rad, az = (o.az || 0) * PH.rad;
    const U = { ...W, uBR: mul(W.uBR, k), uBM: mul(W.uBM, hz), uBMe: mul(W.uBMe, hz), uBO: mul(W.uBO, k), uSun: [Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)], uTr: tT, uMs: tM, uSv: tS, uAlb: o.world ? .2 : .25, uH: o.h || .1 };
    const { uTr, uMs, uSv, ...u1 } = U;
    E.draw(pT, tT, u1); E.draw(pM, tM, { ...u1, uTr }); E.draw(pS, tS, { ...u1, uTr, uMs }); E.mips(tS);
    /* metering: mean sky light above the horizon */
    const gl = E.gl, px = new Float32Array(256 * 96 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, tS.fb); gl.readPixels(0, 96, 256, 96, gl.RGBA, gl.FLOAT, px);
    let s = [0, 0, 0], w = 0; for (let y = 0; y < 96; y += 3) { const v = (y + .5) / 96, l = v * v * Math.PI / 2, c = Math.cos(l) * v; for (let x = 0; x < 256; x += 4) { const q = (x + .5) / 256, k2 = c * q, i = (y * 256 + x) * 4; for (let j = 0; j < 3; j++) s[j] += px[i + j] * k2 * Math.sin(l + .15); w += k2 * Math.sin(l + .15); } }
    U.uAmb = s.map(v => v / w);   /* average sky radiance */
    U.lum = .2126 * U.uAmb[0] + .7152 * U.uAmb[1] + .0722 * U.uAmb[2];
    /* direct sunlight colour at the viewer */
    const mu = Math.sin(el), R = W.uRg, tau = [0, 0, 0]; { const r0 = R + U.uH, t1 = -r0 * mu + Math.sqrt(r0 * r0 * mu * mu - r0 * r0 + W.uRt ** 2), n = 200; for (let i = 0; i < n; i++) { const t = (i + .5) / n, d = t1 * t * t, dd = 2 * t * t1 / n, h = Math.sqrt(r0 * r0 + d * d + 2 * r0 * d * mu) - R; if (h < 0) { for (let j = 0; j < 3; j++) tau[j] += 1; continue; } for (let j = 0; j < 3; j++) tau[j] += dd * (U.uBR[j] * Math.exp(-h / W.uHR) + U.uBMe[j] * Math.exp(-h / W.uHM) + U.uBO[j] * Math.max(0, 1 - Math.abs(h - 25) / 15)); } }
    U.tau = tau; U.direct = tau.map(v => Math.exp(-v));
    return U;
  }
  const GROUND = `
float cloudShade(vec3 p);
vec3 ground(vec3 p,vec3 d,float t,float j,bool full){
  float px=t*.9/uRes.y;vec4 g=land(p.xz,max(0.,log2(px*51.)));vec3 n=normalize(vec3(-g.y,1.,-g.z));
  float det=smoothstep(9.,1.5,t);float cu=g.w;
  vec2 q=p.xz*60.;float a1=fbm2(q,5),a2=fbm2(q*.23+4.,5);
  vec3 bump=vec3(noise2(p.xz*170.)-.5,0,noise2(p.xz*170.+40.)-.5)*.5+vec3(fbm2(p.xz*42.,4)-.47,0,fbm2(p.xz*42.+9.,4)-.47)*1.1;
  vec3 nr=normalize(n+bump*(.25+.75*det)*smoothstep(1.,.75,n.y));
  vec3 alb;float sp=0.;
  if(uMars>.5){alb=mix(vec3(.36,.16,.075),vec3(.52,.27,.14),a2);alb*=.7+.5*a1;alb=mix(alb,vec3(.20,.10,.06),smoothstep(.82,.62,n.y));nr=normalize(n+bump*.35);}
  else{
    float strat=noise2(vec2(p.y*26.+a2*2.,a2*3.));
    vec3 rock=mix(vec3(.11,.105,.10),vec3(.27,.245,.215),a1*.8+.3*strat);
    vec3 grass=mix(vec3(.055,.07,.022),vec3(.13,.115,.045),a2*1.1);
    alb=rock;float soil=smoothstep(.70,.88,n.y+.10*(a1-.5));alb=mix(alb,grass,soil*smoothstep(1.35,.6,p.y+.4*(a2-.5)));
    /* forest: crowns as small bumps */
    float wood=smoothstep(.66,.8,n.y)*smoothstep(.80,.42,p.y+.35*(a2-.5))*smoothstep(.0,.05,p.y)*smoothstep(.36,.52,noise2(p.xz*1.9+3.)+.15*(a1-.5));
    if(wood>.01){vec2 c=p.xz*85.;float cr=1.;vec2 ic=floor(c),fc=fract(c),off=vec2(0);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 h=hash22(ic+vec2(x,y));vec2 r=vec2(x,y)+h-fc;float l=dot(r,r);if(l<cr){cr=l;off=r;}}
      float s=smoothstep(7.,.8,t);vec3 tn=normalize(n+vec3(-off.x,.15,-off.y)*1.5);nr=mix(nr,tn,wood*mix(.4,1.,s));alb=mix(alb,mix(vec3(.016,.030,.012),vec3(.042,.058,.020),hash12(ic+3.)*.8)*(1.-.55*sqrt(cr)*s),wood);}
    if(uMeadow>.5){vec2 f=rot(.35)*p.xz*vec2(2.1,3.3);f+=.25*noise2(p.xz*1.3);vec2 id=floor(f);vec2 fr=abs(fract(f)-.5);float hd=smoothstep(.455,.47,max(fr.x,fr.y));float k=hash12(id+5.);
      vec3 fld=k<.3?vec3(.115,.145,.030):k<.55?vec3(.24,.19,.055):k<.78?vec3(.075,.115,.024):vec3(.16,.17,.045);float row=.5+.5*sin(dot(f,k<.5?vec2(230.,0):vec2(0,170.))+a2*3.);fld*=.82+.30*a1+.16*row*smoothstep(3.5,.6,t);
      alb=mix(alb,fld,(1.-wood)*(1.-hd));if(hd>.0){alb=mix(alb,vec3(.028,.042,.014),hd);nr=normalize(mix(nr,nr+bump*2.,hd));}
      return alb/PI*(uSunE*sunT(uRg+p.y+.02,uSun.y)*max(dot(nr,uSun),0.)*shade(p+n*.006,uSun)*cloudShade(p)+(uAmb*.32+vec3(.10,.12,.15)*uAmb.b)*PI*(.6+.4*n.y));}
    float line=1.02+.5*(a2-.5)-.25*n.z;float snow=smoothstep(line,line+.28,p.y+cu*.25)*smoothstep(.60,.76,n.y+.12*(a1-.5));

#ifdef WINTER
    snow=max(snow,smoothstep(.48,.70,n.y+.16*(a1-.5))*(1.-wood*(.80-.45*a2)));
#endif
    alb=mix(alb,vec3(.86,.88,.92),snow);nr=normalize(mix(nr,n+bump*.12,snow*.8));
    float shore=smoothstep(.028,.0,p.y);
#ifdef WINTER
    shore=0.;
#endif
    alb=mix(alb,vec3(.16,.14,.115)*(.6+.8*a1),shore);
  }
  float r=uRg+p.y+.02;vec3 S=sunT(r,uSun.y)*uSunE;float sh=dot(n,uSun)>-.2&&lum(S)>1e-6?shade(p+n*.006,uSun):0.;
  float dif=max(dot(nr,uSun),0.);float ao=sat(.62+.38*n.y)*sat(1.-cu*.16);
  vec3 amb=(skyLUT(normalize(nr+vec3(0,.9,0)))*.45+uAmb*.55)*PI*ao;
  vec3 bounce=S*.10*alb*max(uSun.y,0.)*(1.-n.y*.5);
  return alb/PI*(S*dif*sh+amb)+bounce/PI*sh;}
`;
  return { GLSL, GROUND, init, set, EARTH, MARS };
})();
/* A landscape baked once into a height texture, then ray-marched. */
const LAND = (() => {
  const S = 1536;
  const BAKE = `uniform float uKind;
/* value noise with derivatives; dampening by slope gives eroded ridges */
vec3 nd(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);float a=hash12(i),b=hash12(i+vec2(1,0)),c=hash12(i+vec2(0,1)),d=hash12(i+1.);
  return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y,du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx));}
float ero(vec2 p,int n){float a=0.,b=1.;vec2 d=vec2(0);for(int i=0;i<n;i++){vec3 q=nd(p);d+=q.yz;a+=b*q.x/(1.+dot(d,d));b*=.5;p=M2*p*2.;}return a;}
float ridge(vec2 p,int n){float a=.5,s=0.,w=1.;for(int i=0;i<n;i++){float v=1.-abs(2.*noise2(p)-1.);v*=v*w;w=sat(v*1.9);s+=a*v;p=M2*p*2.07+3.1;a*=.5;}return s;}
void main(){vec2 p=(uv-.5)*30.;/* km */
  float h;
  if(uKind<.5){
    vec2 w=p+.55*(vec2(noise2(p*.5+3.),noise2(p*.5+9.))-.5);
    float e=ero(w*.42+vec2(11.3,4.7),12);float r=ridge(w*.23+vec2(2.2,7.9),10);
    h=(e*1.15+r*1.75-1.02)*1.55;
    /* a valley with a lake running away from the viewer at (0,8) */
    float x=p.x-1.5*sin(p.y*.23+.4)-.35*sin(p.y*.9);float v=smoothstep(.5,5.2,abs(x));float far=smoothstep(-2.,-12.,p.y);
    h=mix(-.22+.42*pow(abs(x)*.55,1.5),h+.55,max(v,far*.96));h=mix(h,h*1.1+.25,far);
    h+=.035*(ero(p*3.,7)-.8)*smoothstep(-.05,.3,h);
  }else{
    float e=ero(p*.35+5.,8);h=.16*e+.26*smoothstep(-1.,-9.,p.y)*noise2(p*.33+8.)+.035*(noise2(p*1.3)-.5)-.02;
    h+=.55*smoothstep(-8.,-14.,p.y)*ridge(p*.2+1.,8);
  }
  o=vec4(h,0,0,1);}`;
  const NRM = `uniform sampler2D a;void main(){ivec2 i=ivec2(gl_FragCoord.xy),m=ivec2(${S - 1});
#define H(x,y) texelFetch(a,clamp(i+ivec2(x,y),ivec2(0),m),0).r
    float h=H(0,0);float px=30./${S}.;float gx=(H(1,0)-H(-1,0))/(2.*px),gy=(H(0,1)-H(0,-1))/(2.*px);
    float cu=(H(3,0)+H(-3,0)+H(0,3)+H(0,-3)-4.*h)/px;o=vec4(h,gx,gy,cu);}`;
  const c = {};
  function get(kind) {
    if (c[kind]) return c[kind]; const a = E.target(S, S, { fmt: 'rgba16f' }), b = E.target(S, S, { fmt: 'rgba16f', mips: true });
    E.draw(E.prog(BAKE), a, { uKind: kind }); E.draw(E.prog(NRM), b, { a }); E.free(a); E.mips(b); return c[kind] = b;
  }
  const GLSL = `
uniform sampler2D uLand;
vec4 land(vec2 p,float l){return textureLod(uLand,p/30.+.5,l);}
/* march the height field. returns distance or -1 */
float march(vec3 e,vec3 d,float tmax,float jit,float soft){
  float t=.004+jit*.004,pt=0.,ph=0.;
  for(int i=0;i<230;i++){vec3 p=e+d*t;if(t>tmax||(p.y>3.6&&d.y>0.))break;float l=max(0.,log2(t*soft*50.));float h=p.y-land(p.xz,l).x;
    if(h<.00028*t+.00004){/* refine */float a=pt,b=t;for(int k=0;k<6;k++){float m=.5*(a+b);vec3 q=e+d*m;if(q.y<land(q.xz,l).x)b=m;else a=m;}return b;}
    pt=t;ph=h;t+=max(h*.34,.0009+.0016*t);if(i==229)return d.y<.0||h<.02*t?t:-1.;}
  return -1.;}
float shade(vec3 p,vec3 s){float r=1.,t=.02;for(int i=0;i<56;i++){vec3 q=p+s*t;if(q.y>3.6)break;float h=q.y-land(q.xz,1.5).x;r=min(r,h/(t*.0095)+.0);if(r<-1.)break;t+=clamp(h*.6,.012,.35);}r=clamp(r*.5+.5,0.,1.);return r*r*(3.-2.*r);}
`;
  return { get, GLSL };
})();
