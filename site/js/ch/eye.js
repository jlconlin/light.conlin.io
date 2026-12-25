/* The eye: a macro iris (millimetres) and the cone cells of the retina (micrometres). */
"use strict";
{
const IRIS = `
uniform vec3 uEye;uniform mat3 uCam;uniform float uF,uPup,uMel,uLit;uniform vec3 uGaze;
const vec3 KEY=vec3(-.46,.62,.64);
float ridg(vec2 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){float v=1.-abs(2.*noise2(p)-1.);s+=a*v*v;p=M2*p*2.1+3.7;a*=.5;}return s;}
/* fibres run from pupil to rim and slacken into waves as the pupil opens. polar noise is wrapped by using a circle */
float fib(float a,float r,float f,float sd){vec2 c=vec2(cos(a),sin(a));float w=(noise3(vec3(c*3.,r*3.+sd))-.5)*.16+(noise3(vec3(c*9.,r*5.+sd))-.5)*.05;c=vec2(cos(a+w),sin(a+w));vec3 q=vec3(c*f,r*1.6+sd);float v=1.-abs(2.*noise3(q)-1.);float u=1.-abs(2.*noise3(q*vec3(2.1,2.1,1.5)+9.)-1.);return v*v*.62+u*u*.38;}
float crypt(float a,float r){vec2 p=vec2(a*3.4,r*2.6);vec2 i=floor(p),f=fract(p);float d=9.,e=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 g=vec2(x,y);vec2 k=i+g;k.x=mod(k.x+21.,21.);vec2 h=hash22(k+3.);vec2 q=(g+.15+.7*h-f)*vec2(1.,1.25);float l=length(q);if(l<d){e=d;d=l;}else e=min(e,l);}return smoothstep(.02,.30,e-d);}
float relief(vec2 p,out vec4 m){float r=length(p),a=atan(p.y,p.x)+PI;a=a*21./TAU/3.4*1.;float an=atan(p.y,p.x);float rh=(r-uPup)/(6.-uPup);
  float col=.27+.05*sin(an*7.+1.)+.045*sin(an*13.+4.)+.03*(noise2(vec2(an*9.,1.))-.5);
  float f1=fib(an,rh,15.,1.),f2=fib(an,rh,34.,5.),f3=fib(an,rh,80.,9.);float cr=crypt(a,rh*1.);
  float inner=smoothstep(col+.02,col-.03,rh);float ring=exp(-pow((rh-col)/.055,2.));
  float h=.42*f1+.34*f2+.17*f3;h*=mix(.62+.55*smoothstep(.0,.9,cr),.8,inner);h+=.24*ring;
  float ruff=exp(-pow(rh/.035,2.));h+=ruff*.30*(.5+.5*sin(an*74.+4.*noise2(vec2(an*8.,2.))));
  /* folds that form as the iris bunches up */
  float fo=smoothstep(2.,3.6,uPup);h-=fo*.16*smoothstep(.5,1.,.5+.5*sin(rh*31.+1.5*noise2(vec2(an*2.5,3.))))*smoothstep(.4,.6,rh)*smoothstep(1.,.85,rh);
  m=vec4(rh,cr,inner,ring);return h;}
/* what the wet eye mirrors: a window with a mountain skyline */
vec3 room(vec3 d){vec3 L=vec3(.012,.013,.016)*(1.2+d.y);vec3 w=normalize(KEY),wx=normalize(cross(vec3(0,1,0),w)),wy=cross(w,wx);float c=dot(d,w);if(c>.1){vec2 q=vec2(dot(d,wx),dot(d,wy))/c;vec2 b=abs(q)-vec2(.42,.52);float m=smoothstep(.015,-.015,max(b.x,b.y))*smoothstep(.014,.028,abs(q.x))*smoothstep(.014,.028,abs(q.y-.05));
    float sk=-.18+.16*noise2(vec2(q.x*5.+3.,1.))+.07*noise2(vec2(q.x*17.,2.));vec3 v=mix(vec3(1.5,1.25,.95),vec3(.42,.72,1.25),smoothstep(-.2,.5,q.y))*2.6;v=mix(v,vec3(.10,.12,.15),smoothstep(sk+.012,sk-.012,q.y));L+=v*m*(.25+uLit);}
  L+=vec3(.7,.55,.42)*smoothstep(.93,.99,dot(d,normalize(vec3(.75,.1,.65))))*.10*(.3+uLit);return L;}
vec3 iris(vec3 p,vec3 l){vec4 m,t;float e=.028;float h=relief(p.xy,m);float hx=relief(p.xy+vec2(e,0),t),hy=relief(p.xy+vec2(0,e),t);vec3 n=normalize(vec3(-(hx-h)/e*.36,-(hy-h)/e*.36,1.));
  float hs=relief(p.xy+l.xy*.16,t);float sh=sat(1.-max(0.,hs-h)*1.5);float r=length(p.xy);
  /* stroma: pale collagen that scatters blue, over a black backing. Pigment filters whatever comes back */
  float th=sat(h*1.25);vec3 sc=mix(vec3(.040,.095,.190),vec3(.36,.50,.62),pow(th,1.7));
  float pat=fbm3(vec3(p.xy*.9,3.),4);float mel=uMel*(.55+.9*pat)+.9*exp(-pow(max(m.x-.03,0.)/.24,1.4))*(.10+uMel*1.1)*smoothstep(0.,.45,uMel+.06);
  vec3 ab=exp(-mel*vec3(.62,1.55,3.9));vec3 br=mix(vec3(.055,.019,.007),vec3(.265,.112,.036),pow(th,1.2))*(1.45-.75*sat(uMel*.4));
  vec3 al=mix(sc*ab,br,smoothstep(.45,2.0,mel)*.92);al*=mix(.42,1.,smoothstep(.12,.5,h));
  al*=mix(1.,.20,smoothstep(.80,1.,m.x));al=mix(al,vec3(.05,.018,.008),exp(-pow(m.x/.022,2.)));
  /* the cornea focuses the window onto the far side of the iris */
  float ca=1.+1.5*pow(sat(dot(normalize(p.xy+1e-4),-normalize(l.xy))),3.)*smoothstep(1.,5.,r);
  float df=max(dot(n,l),0.);return al*(vec3(1.15,1.08,.98)*df*sh*ca*2.6*(.18+uLit)+vec3(.12,.14,.18)*(.25+uLit));}
float yU(float x){return 4.75-.0235*x*x-.02*x;}float yL(float x){return -5.1+.0258*x*x-.02*x;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float ball(vec3 p){return smin(length(p)-12.,length(p-uGaze*5.55)-7.82,.55);}
float lid(vec3 p){float u=p.y-yU(p.x),l=yL(p.x)-p.y;float cr=.42*exp(-pow((u-3.6-.016*p.x*p.x)/.40,2.))*smoothstep(15.,8.,abs(p.x));
  /* lids wrap the globe, then flow into brow, cheek and nose */
  float g=length(p-vec3(0,0,-.35))-13.25,pl=p.z-5.2-.10*max(u-4.,0.)*smoothstep(4.,12.,u)*3.-.03*max(-p.x-13.,0.)*8.;float s=smin(g,pl,6.)+cr;
  float o=max(u,l)*.93;float d=-o;float k=max(.9-abs(s-d),0.)/.9;float f=max(s,d)+k*k*.9*.25;/* moist tissue in both corners */float c=min(length((p-vec3(14.1,-.1,2.9))*vec3(1,1,.8))-3.3,length((p-vec3(-14.2,.1,2.3))*vec3(1,1,.8))-3.2);return smin(f,c,.7);}
float map(vec3 p){return min(ball(p),lid(p));}
vec3 toLocal(vec3 p){vec3 z=uGaze,x=normalize(cross(vec3(0,1,0),z)),y=cross(z,x);return vec3(dot(p,x),dot(p,y),dot(p,z));}
float hairs(vec2 p,out float tone){float a=0.;tone=0.;
  for(int s=0;s<2;s++){int N=s==0?64:44;float w0=26./float(N);int c=int(floor((p.x+13.)/w0));
    for(int k=-9;k<=9;k++){int i=c+k;if(i<0||i>=N)continue;float f=float(i)+float(s)*100.;vec3 h=hash33(vec3(f,3.1,7.7));float x=-13.+(float(i)+.15+.7*h.x)*w0;float sg=s==0?1.:-1.;vec2 r=vec2(x,(s==0?yU(x)+.10:yL(x)-.18)+.22*(h.y-.5));
      float len=(s==0?3.7:1.7)*(.65+.5*h.z)*(1.-.0022*x*x);vec2 t=normalize(vec2(x*.055+(h.y-.5)*.75,sg));vec2 g=vec2(t.y,-t.x)*(h.x-.5)*.9+vec2(sign(x)*.35,0);
      float best=9.,bt=0.;vec2 q0=r;for(int j=1;j<=5;j++){float u=float(j)/5.;vec2 q1=r+t*len*u*(s==0?mix(.35,1.,u):1.)+g*u*u*len*.32;vec2 pa=p-q0,ba=q1-q0;float hh=sat(dot(pa,ba)/dot(ba,ba));float d=length(pa-ba*hh);if(d<best){best=d;bt=u-.2+.2*hh;}q0=q1;}
      float w=(s==0?.062:.038)*(1.-bt*.92);float v=smoothstep(w+.018,w-.012,best);if(v>a){a=v;tone=h.z;}}}
  return a;}
void main(){vec2 q=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y;vec3 d=normalize(uCam*vec3(q,-uF));vec3 l=normalize(KEY);float t=length(uEye)-17.;bool hit=false;
  for(int i=0;i<90;i++){float h=map(uEye+d*t);if(h<.0015){hit=true;break;}t+=h*.85;if(t>120.)break;}
  vec3 L=vec3(.01);
  if(hit){vec3 p=uEye+d*t;vec2 e=vec2(.004,-.004);bool isLid=lid(p)<ball(p);
    if(!isLid){vec3 n=normalize(e.xyy*ball(p+e.xyy)+e.yyx*ball(p+e.yyx)+e.yxy*ball(p+e.yxy)+e.xxx*ball(p+e.xxx));
      /* tear film: tiny ripples */
      vec3 nw=normalize(n+.006*(vec3(noise3(p*3.),noise3(p*3.+5.),noise3(p*3.+9.))-.5));
      float u=p.y-yU(p.x),lo=yL(p.x)-p.y;float occ=smoothstep(.0,-2.6,u)*.72+.28;occ*=smoothstep(.1,-1.2,lo)*.45+.55;occ*=smoothstep(14.,8.,abs(p.x))*.75+.25;
      vec3 lp=toLocal(p);float r=length(lp.xy);
      /* sclera */
      vec3 v3=p+.5*(vec3(noise3(p*1.1),noise3(p*1.1+4.),noise3(p*1.1+8.))-.5);float ve=pow(ridg(v3.xy*vec2(.55,1.2)+3.,5),9.)*smoothstep(6.2,11.,r)*5.;float vf=pow(ridg(v3.xy*vec2(1.6,2.6)+11.,4),8.)*smoothstep(6.,9.5,r)*2.4;
      vec3 sc=mix(vec3(.80,.745,.70),vec3(.76,.62,.56),smoothstep(7.5,12.5,r));sc=mix(sc,vec3(.62,.10,.07),sat(ve*.55+vf*.35)*.6);
      float df=dot(n,l);vec3 S=sc*(vec3(1.12,1.06,.98)*(max(df*.8+.2,0.)*vec3(1.,.93,.88))*1.5*(.14+uLit)+vec3(.15,.17,.2)*(.3+uLit))*occ;
      /* through the cornea to the iris */
      vec3 rd=refract(d,n,1./1.336);vec3 o2=toLocal(p),r2=toLocal(rd);float ti=(9.75-o2.z)/r2.z;vec3 ip=o2+r2*ti;vec4 mm;float hh=relief(ip.xy,mm);ip+=r2*(-(hh-.5)*.32)/abs(r2.z)*1.;float ir=length(ip.xy);
      vec3 I=ir<uPup?vec3(.0012):iris(ip,normalize(toLocal(refract(-l,vec3(0,0,1),1./1.336))*vec3(-1)));
      I=mix(vec3(.0012),I,smoothstep(uPup-.03,uPup+.05,ir));I*=occ;
      float lim=smoothstep(5.35,6.35,max(ir,r*.985));vec3 lr=vec3(.085,.075,.075)*(.3+uLit);I=mix(I,lr,smoothstep(5.1,5.95,ir)*.75);L=mix(I,S,lim);
      vec3 R=reflect(d,nw);float F=.02+.98*pow(1.-max(dot(-d,n),0.),5.);float lm=smoothstep(.35,-.9,u);L+=room(R)*F*(1.6+1.2*F)*lm*1.15;
      /* tear line along the lower lid */
      float te=exp(-pow((lo+.16)/.10,2.));L+=vec3(.95,.92,.9)*te*(.10+.25*pow(noise2(vec2(p.x*2.,1.)),2.))*(.15+uLit);
      /* lash shadows */
    }else{vec3 n=normalize(e.xyy*lid(p+e.xyy)+e.yyx*lid(p+e.yyx)+e.yxy*lid(p+e.yxy)+e.xxx*lid(p+e.xxx));float u=p.y-yU(p.x),lo=yL(p.x)-p.y;float ed=min(abs(u),abs(lo));
      float po=noise3(p*5.2)*.5+noise3(p*11.)*.35+noise3(p*23.)*.2;vec3 g=vec3(noise3(p*5.2+vec3(.2,0,0))-noise3(p*5.2-vec3(.2,0,0)),noise3(p*5.2*vec3(.5,1.6,1.)+vec3(0,.2,0))-noise3(p*5.2*vec3(.5,1.6,1.)-vec3(0,.2,0)),0)+.7*vec3(noise3(p*13.+vec3(.2,0,0))-noise3(p*13.-vec3(.2,0,0)),noise3(p*13.+vec3(0,.2,0))-noise3(p*13.-vec3(0,.2,0)),0);
      n=normalize(n-g*.30);vec3 al=mix(vec3(.47,.275,.195),vec3(.60,.385,.285),po);al=mix(al,vec3(.58,.24,.185),exp(-ed*1.4)*.75);al=mix(al,al*vec3(.72,.60,.60),smoothstep(.6,4.,u)*smoothstep(7.,3.5,u)*.7);
      float df=dot(n,l);vec3 dif=max(vec3(df)*vec3(.82,.88,.92)+vec3(.24,.12,.08),0.);float crs=1.-.55*exp(-pow((u-4.1-.02*p.x*p.x)/.38,2.));L=al*(dif*vec3(1.12,1.04,.96)*1.45*(.14+uLit)*crs+vec3(.10,.115,.14)*(.3+uLit));
      vec3 h=normalize(l-d);float sp=pow(max(dot(n,h),0.),34.)*.34*(.6+.8*po)+pow(max(dot(n,h),0.),160.)*.5*exp(-ed*2.);L+=vec3(1.,.95,.9)*sp*(.14+uLit);}
    float tn;float hr=0.;if(p.y>yU(p.x)-.8||p.y<yL(p.x)+.8){hr=hairs(p.xy,tn);L=mix(L,vec3(.012,.008,.006)*(1.+2.*tn)*(.6+uLit)+vec3(.05,.045,.04)*pow(tn,4.)*uLit,hr*.96);}
  }
  o=vec4(L,1);}`;
const MOS = `
uniform vec3 uEye;uniform mat3 uCam;uniform float uF;uniform vec3 uA,uB;
/* cone cells: a jittered hexagonal pack. Types: about 64% L, 32% M, 4% S */
vec3 cell(vec2 p,out vec2 id){const vec2 s=vec2(1.,1.7320508);vec4 h=floor(vec4(p,p-vec2(.5,.8660254))/s.xyxy)+.5;vec4 q=vec4(p-h.xy*s,p-(h.zw+.5)*s);bool a=dot(q.xy,q.xy)<dot(q.zw,q.zw);id=a?h.xy:h.zw+.5+37.;return vec3(a?q.xy:q.zw,0);}
int kind(vec2 id){float h=hash12(id*1.7+3.);/* S cones keep apart */if(mod(floor(id.x*2.),5.)<1.&&mod(floor(id.y*2.),4.)<1.&&h>.30)return 2;return hash12(id+91.)<.66?0:1;}
float map(vec3 p,out vec2 bi){float d=1e3;vec2 id0;cell(p.xz,id0);bi=id0;const vec2 s=vec2(1.,1.7320508);
  vec2 o[7];o[0]=vec2(0);o[1]=vec2(1,0);o[2]=vec2(-1,0);o[3]=vec2(.5,.866);o[4]=vec2(-.5,.866);o[5]=vec2(.5,-.866);o[6]=vec2(-.5,-.866);
  for(int i=0;i<7;i++){vec2 id;vec3 c=cell(p.xz+o[i]*.98,id);vec2 ctr=p.xz+o[i]*.98-c.xy;vec2 h=hash22(id+5.);ctr+=(h-.5)*.20;int k=kind(id);float R=(k==2?.36:.415)+.03*h.x;float top=.28*hash12(id+17.)+(k==2?.24:0.);
    vec2 q=vec2(length(p.xz-ctr),p.y-top);/* inner segment, then a tapering tip */
    float tp=clamp((q.y+.9)/1.5,0.,1.);float r=mix(R,R*.40,tp*tp);float a=max(q.x-r,q.y-.62);vec2 u=vec2(q.x,q.y-.62+R*.40);float cap=length(max(vec2(q.x,q.y-(.62-r)),0.))-r;float dd=q.y>(.62-r)?cap:q.x-r;dd*=.72;if(dd<d){d=dd;bi=id;}}
  return d;}
void main(){vec2 q=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y;vec3 d=normalize(uCam*vec3(q,-uF));float t=max((uEye.y-1.25)/max(-d.y,.02),0.);vec2 id=vec2(0);bool hit=false;
  for(int i=0;i<110;i++){vec3 p=uEye+d*t;float h=map(p,id);if(h<.002+.0008*t){hit=true;break;}t+=h;if(t>60.||p.y<-2.)break;}
  vec3 L=vec3(0);vec3 T0=vec3(1.,.20,.10),T1=vec3(.18,1.,.28),T2=vec3(.22,.34,1.);
  if(hit){vec3 p=uEye+d*t;vec2 e=vec2(.004,-.004),z;vec3 n=normalize(e.xyy*map(p+e.xyy,z)+e.yyx*map(p+e.yyx,z)+e.yxy*map(p+e.yxy,z)+e.xxx*map(p+e.xxx,z));
    int k=kind(id);vec3 R=p.x<0.?uA:uB;float r=k==0?R.x:k==1?R.y:R.z;vec3 tint=k==0?T0:k==1?T1:T2;
    /* arrivals are random: brightness flickers like counted photons */
    float ti=floor(uTime*9.),f=fract(uTime*9.);float a0=hash13(vec3(id,ti)),a1=hash13(vec3(id,ti+1.));float fl=mix(a0,a1,f*f*(3.-2.*f));float act=r*(.35+1.3*fl);
    float up=smoothstep(-.7,.9,p.y);float ao=smoothstep(-1.1,.5,p.y);float fr=pow(1.-max(dot(n,-d),0.),2.5);
    vec3 base=mix(vec3(.30,.25,.22),tint,.30)*.16;L=base*(max(dot(n,normalize(vec3(.3,.8,.35))),0.)*.5+.10)*ao+vec3(.5,.6,.7)*fr*.10*ao;
    /* light guided up the cell shines at its tip */
    L+=tint*tint*act*(.05+1.25*pow(up,3.5)+.45*fr*up)*1.3;L+=mix(tint,vec3(1),.4)*act*pow(up,8.)*1.1*pow(max(n.y,0.),3.);
    L*=exp(-max(0.,t-9.)*.055);}
  float sx=uEye.x+d.x*((uEye.y-.6)/max(-d.y,.02));float zz=(uEye.y-.6)/max(-d.y,.02);L+=vec3(.9,.9,1.)*.11*smoothstep(.055,.0,abs(sx)-.01)*exp(-max(0.,zz-9.)*.06);
  o=vec4(L,1);}`;
let pi_, pm; const LMS = l => { const [X, Y, Z] = PH.cie(l); return [.38971 * X + .68898 * Y - .07868 * Z, -.22981 * X + 1.1834 * Y + .04641 * Z, Z].map(v => Math.max(0, v) / Y); };
const TG = LMS(580), RD = LMS(650), GR = LMS(535);
const mixed = P => RD.map((v, i) => v * P.r + GR[i] * P.g);
const match = P => { const m = mixed(P); return Math.max(Math.abs(m[0] / TG[0] - 1), Math.abs(m[1] / TG[1] - 1)); };
CH.push({
  id: 'eye', nav: 'Eye', tone: '#15100e', accent: '#f2c9a5', scale: .8,
  where: 'The end of the journey', title: 'It ends in you',
  next: '', hint: 'Drag to look around, scroll to move closer',
  lead: ['The last surface. Light bends at the wet curve of the cornea, slips through the pupil, and crosses the dark. Then it meets one molecule, folded inside one cell at the back of your eye, and straightens it. The light is gone. You have seen something.',
    'The iris around that opening may look blue, but there is no blue in it. Pale fibres scatter short waves the same way air does. A blue eye is a small piece of sky.'],
  params: [{ k: 'lit', label: 'Light in the room', min: .004, max: 1, v: .34, log: true, when: P => !P.v, fmt: v => v < .012 ? 'moonlight' : v < .07 ? 'candle' : v < .45 ? 'window' : 'full daylight' }, { k: 'mel', label: 'Melanin in the iris', min: 0, max: 2.6, v: .16, when: P => !P.v, fmt: v => v < .3 ? 'very little' : v < .8 ? 'some' : v < 1.6 ? 'plenty' : 'a great deal' },
    { k: 'r', label: 'Red light, 650 nm', min: 0, max: 1.4, v: .95, when: P => !!P.v, fmt: v => Math.round(v * 100) + '%' }, { k: 'g', label: 'Green light, 535 nm', min: 0, max: 1.4, v: .22, when: P => !!P.v, fmt: v => Math.round(v * 100) + '%' }],
  state: { v: 0 },
  picks: [{ label: 'The iris', set: { v: 0 } }, { label: 'Cone cells inside', set: { v: 1 } }],
  fig: { h: 170, alt: 'Response of the three kinds of cone cell to pure yellow and to the red and green mixture', draw(x, w, h, acc) {
    const P = APP.cur.P, b = h - 20, C = ['#ff7a5c', '#6fdc7e', '#7d9bff'];
    if (!P.v) { const X = l => (l - 390) / 320 * w; for (let i = 0; i < 3; i++) { let m = 0; const f = l => { const [a, B, c] = PH.cie(l); return [.38971 * a + .68898 * B - .07868 * c, -.22981 * a + 1.1834 * B + .04641 * c, c][i]; }; for (let l = 390; l < 710; l += 4) m = Math.max(m, f(l)); x.strokeStyle = C[i]; x.lineWidth = 2; x.beginPath(); for (let l = 390; l <= 710; l += 4) x[l === 390 ? 'moveTo' : 'lineTo'](X(l), b - Math.max(0, f(l)) / m * (b - 18)); x.stroke(); } x.fillText('S cones', X(462), 12); x.fillText('M', X(528), 12); x.fillText('L cones', X(580), 12); x.fillText('390 nm', 0, h - 4); x.textAlign = 'right'; x.fillText('710 nm', w, h - 4); x.textAlign = 'left'; return; }
    const m = mixed(P), bw = Math.min(58, w / 7), s = (b - 16) / 1.55; [TG, m].forEach((v, k) => { const x0 = k ? w * .54 : 0; for (let i = 0; i < 3; i++) { const u = v[i] / (i === 2 ? 1 : TG[i]); x.fillStyle = C[i]; const hh = Math.min(1.55, u) * s; x.fillRect(x0 + i * (bw + 6), b - hh, bw, hh); } x.fillStyle = '#b9afa3'; x.fillText(k ? 'your mixture' : 'pure yellow, 580 nm', x0, h - 4); }); x.strokeStyle = '#ffffff70'; x.setLineDash([3, 4]); x.beginPath(); x.moveTo(0, b - s); x.lineTo(w, b - s); x.stroke(); x.setLineDash([]);
  } },
  read() { const P = this.P; if (P.v) { const m = mixed(P); return [['L cones, against yellow', Math.round(m[0] / TG[0] * 100) + '%'], ['M cones, against yellow', Math.round(m[1] / TG[1] * 100) + '%'], ['Do the halves match?', match(P) < .04 ? 'yes' : 'not yet'], ['Cones in one eye, about', '6 million']]; } const d = this.pup * 2; return [['Pupil width', d.toFixed(1) + ' mm'], ['Light let in, against the smallest', ((d / 2) ** 2).toFixed(1) + '×'], ['Blue pigment in this eye', 'none'], ['Light’s journey from the Sun', '8 min 20 s']]; },
  quest: { ask: 'Go to the cone cells. The left half is lit by pure yellow. Mix red and green on the right until the two halves fire alike.', win: 'Your eye cannot tell these apart, though not one ray of yellow is in the mixture. Every screen you own depends on this. Three kinds of cell, three numbers, and the rest of colour is made by you.', test() { const P = APP.cur.P; return P.v === 1 && match(P) < .04; } },
  law: { eq: 'signal<sub><i>i</i></sub> = ∫ <i>I</i>(λ) <i>S<sub>i</sub></i>(λ) dλ', say: 'Each kind of cone, L, M and S, adds up all the light it catches into a single number. Two different spectra that give the same three numbers look identical. A photon’s wavelength decides only the odds of being caught, not the message that is sent.' },
  deep: ['The molecule is retinal, a bent chain made from vitamin A. Catching a photon straightens it in about 200 femtoseconds, one of the fastest chemical changes known. The light becomes shape, then an electrical signal.',
    'In the iris view, light is bent by the cornea before it reaches the fibres, so the iris you see is slightly magnified, as in life. The pupil follows a curve measured in people, from about 7.5 mm in the dark to 2 mm in bright light.',
    'The iris colour comes from two things only: fibres that scatter short waves, and melanin that absorbs them. Add melanin and blue turns green, hazel, then brown. All human eye colours are made from these.',
    'The cheats: the fibres, skin and lashes are procedural. Real cones are colourless, so the tints are labels. They are packed close to how they are at the centre of your vision, about 64% L, 32% M and 4% S on average, though people vary a great deal. The flicker is far slower than life.'],
  tour: { each: 9, lines: ['Tens of thousands of years to leave the Sun. Eight minutes to cross space.', 'A thousandth of a second through air, and then this.', 'One photon, one molecule, one cell.', 'The light ends here. What it becomes is up to you.'],
    run(t, dt, set) { const c = APP.cur.cam; if (t < .52) { if (APP.cur.P.v) set('v', 0); c.t.dist = 64 - 40 * Math.pow(t / .52, 1.6); set('lit', .5 * Math.pow(.02, t / .52)); } else { if (!APP.cur.P.v) { set('v', 1); set('r', .95); set('g', .22); } const u = V.clamp((t - .6) / .3, 0, 1); set('r', V.mix(.95, .352, u)); set('g', V.mix(.22, .648, u)); c.t.yaw += dt * .05; } } },
  init() { pi_ = E.prog(IRIS); pm = E.prog(MOS); this.a = new Orbit({ yaw: .10, pitch: .02, dist: 47, min: 22, max: 78, pmin: -.35, pmax: .35, k: .4 }); this.b = new Orbit({ yaw: 0, pitch: .62, dist: 11, min: 4, max: 24, pmin: .3, pmax: 1.45, at: [0, .3, 0] }); this.cam = this.a; this.pup = this.want(); this.gz = [0, 0]; this.gt = [0, 0]; this.nx = 1.5; },
  /* pupil diameter from Moon & Spencer 1944, luminance in cd per square metre */
  want() { const Lb = Math.log10(this.P.lit * 3000 * .32 + 1e-3); return (4.9 - 3 * Math.tanh(.4 * (Lb - .5))) / 2; },
  changed(k) { if (k === 'v') { this.cam = this.P.v ? this.b : this.a; } },
  tick(dt) { if (this.P.v) return; const w = this.want(), d = w - this.pup; /* closes faster than it opens */ if (Math.abs(d) > .002) { this.pup += d * (1 - Math.exp(-dt * (d < 0 ? 4 : 1.4))); APP.touch(); } },
  opt() { return this.P.v ? { taa: .35, exposure: 1.15, bloom: .16, vignette: .35, punch: .7 } : { still: true, maxAcc: 48, exposure: 1.5 / Math.pow(this.P.lit + .10, .62), bloom: .035, vignette: .35, punch: .7 }; },
  frame(t) { const c = this.cam; if (this.P.v) { const m = mixed(this.P); E.draw(pm, t, { uEye: c.eye, uCam: c.mat, uF: 1.5, uA: [1, 1, TG[2]], uB: [m[0] / TG[0], m[1] / TG[1], m[2]] }); } else E.draw(pi_, t, { uEye: c.eye, uCam: c.mat, uF: 3.7, uPup: this.pup, uMel: this.P.mel, uLit: this.P.lit, uGaze: V.norm([Math.sin(c.yaw) * .35, Math.sin(c.pitch) * .3, 1]) }); }
});
}
