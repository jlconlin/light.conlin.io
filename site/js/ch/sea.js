/* The sea: waves from an inverse FFT of a wind-sea spectrum (Tessendorf), and light lost with depth by measured absorption. Lengths in metres. */
"use strict";
{
const N = 256, LOG = 8, SZ = [313, 71, 13.7], Z = ['313.', '71.', '13.7'];
const INIT = `uniform float uL,uWind,uSeed,uK0,uK1;
vec2 gauss(vec2 p){vec2 h=max(hash22(p),1e-6);return sqrt(-2.*log(h.x))*vec2(cos(TAU*h.y),sin(TAU*h.y));}
void main(){vec2 n=floor(gl_FragCoord.xy)-${N / 2}.;vec2 k=n*TAU/uL;float K=length(k);if(K<uK0||K>=uK1||K<1e-5){o=vec4(0);return;}
  /* Elfouhaily-like: JONSWAP with short fetch, cosine spreading */
  float g=9.81,w=sqrt(g*K);float U=uWind;float wp=22.*pow(g*g/(U*42000.),.3333);float al=.076*pow(U*U/(42000.*g),.22);
  float s=w<=wp?.07:.09;float r=exp(-pow(w-wp,2.)/(2.*s*s*wp*wp));float S=al*g*g/pow(w,5.)*exp(-1.25*pow(wp/w,4.))*pow(3.3,r);
  float th=atan(k.y,k.x);float sp=w<wp?5.:max(1.2,5.*pow(w/wp,-1.3));float D=pow(max(cos(th*.5-.35),0.),2.*sp);float nrm=.5/PI*(1.+sp*.75)*.9;
  float P=S*D*nrm*(.5*sqrt(g/K))/K*exp(-K*K*.000012);float dk=TAU/uL;
  o=vec4(gauss(n+uSeed)*sqrt(P*.5)*dk,k);}`;
const EVO = `uniform sampler2D h0;uniform float uL;layout(location=1) out vec4 o1;
vec2 cm(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(h0,i,0);vec4 b=texelFetch(h0,(ivec2(${N})-i)%${N},0);vec2 k=(vec2(i)-${N / 2}.)*TAU/uL;float K=max(length(k),1e-5);
  float w=sqrt(9.81*K);vec2 e=vec2(cos(w*uTime),-sin(w*uTime));vec2 h=cm(a.xy,e)+cm(vec2(b.x,-b.y),vec2(e.x,-e.y));if(i.x==0||i.y==0)h=vec2(0);
  vec2 ih=vec2(-h.y,h.x);vec2 dx=ih*k.x/K,dz=ih*k.y/K;vec2 sx=ih*k.x,sz=ih*k.y;
  /* pack real fields two at a time: A + iB */
  o=vec4(h.x-dx.y,h.y+dx.x,dz.x,dz.y);o1=vec4(sx.x-sz.y,sx.y+sz.x,0,0);}`;
const FFT = `uniform sampler2D a,b;uniform float uDir,uM;layout(location=1) out vec4 o1;
vec2 cm(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
void main(){ivec2 i=ivec2(gl_FragCoord.xy);int x=uDir<.5?i.x:i.y;int m=int(uM);int k=x&(m-1);int j=((x-k)>>1)+(k&((m>>1)-1));
  ivec2 p=uDir<.5?ivec2(j,i.y):ivec2(i.x,j),q=uDir<.5?ivec2(j+${N / 2},i.y):ivec2(i.x,j+${N / 2});
  float an=TAU*float(k)/float(m);vec2 w=vec2(cos(an),sin(an));vec4 A=texelFetch(a,p,0),B=texelFetch(a,q,0),C=texelFetch(b,p,0),D=texelFetch(b,q,0);
  o=A+vec4(cm(w,B.xy),cm(w,B.zw));o1=C+vec4(cm(w,D.xy),cm(w,D.zw));}`;
const PACK = `uniform sampler2D a,b;layout(location=1) out vec4 o1;void main(){ivec2 i=ivec2(gl_FragCoord.xy);float s=((i.x+i.y)&1)==0?1.:-1.;vec4 A=texelFetch(a,i,0)*s,B=texelFetch(b,i,0)*s;
  o=vec4(A.y,A.x,A.z,1);o1=vec4(B.x,B.y,B.x*B.x,B.y*B.y);}`;
const CAU = `uniform sampler2D s1,s2;uniform vec3 uSun;
/* sunlight focused by the waves: how much a patch of light shrinks on its way down */
vec2 sl(vec2 p){return texture(s1,p/${Z[1]}).xy*.22+texture(s2,p/${Z[2]}).xy*.36;}
vec2 land_(vec2 p,float dep){vec2 g=sl(p);vec3 n=normalize(vec3(-g.x,1.,-g.y));vec3 r=refract(-uSun,n,1./1.336);return p+r.xz/-r.y*dep;}
void main(){vec2 p=uv*${Z[2]};/* iterate to find the surface point that feeds this floor point */
  vec3 c=vec3(0);for(int k=0;k<3;k++){float dep=k==0?1.6:k==1?3.6:7.;vec2 q=p;vec3 r0=refract(-uSun,vec3(0,1,0),1./1.336);vec2 off=r0.xz/-r0.y*dep;float I=0.;
    for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){vec2 s=q-off+(vec2(x,y)+hash22(gl_FragCoord.xy+vec2(x,y)*7.)-.5)*.045*dep;
      vec2 a=land_(s,dep);vec2 ax=land_(s+vec2(.02,0),dep),ay=land_(s+vec2(0,.02),dep);float J=abs((ax.x-a.x)*(ay.y-a.y)-(ax.y-a.y)*(ay.x-a.x))/.0004;vec2 d=(a-q)/(.045*dep);I+=exp(-dot(d,d))/max(J,.06);}
    c[k]=I;}
  o=vec4(pow(c*.34,vec3(1.35)),1);}`;
const FS = AIR.GLSL + `
uniform vec3 uEye;uniform mat3 uCam;uniform float uF,uWind,uTorch,uSky;uniform vec3 uAmb,uAbs,uSca;uniform sampler2D d0,d1,d2,s0,s1,s2,uCau;
/* one more octave of variation breaks up tiling */
vec3 disp(vec2 p,float t){vec3 a=textureLod(d0,p/${Z[0]},log2(1.+t*.0012)).xyz,b=textureLod(d1,p/${Z[1]},log2(1.+t*.006)).xyz*smoothstep(900.,200.,t);if(t<70.)b+=textureLod(d2,p/${Z[2]},log2(1.+t*.03)).xyz*smoothstep(70.,20.,t);return a+b;}
float hgt(vec2 p,float t){vec3 d=disp(p,t);vec2 q=p-d.yz*1.;d=disp(q,t);q=p-d.yz;return disp(q,t).x;}
vec4 slope(vec2 p,float t,float px){vec2 q=p-disp(p,t).yz;vec4 a=textureLod(s0,q/${Z[0]},log2(1.+px*${N}./${Z[0]})),b=textureLod(s1,q/${Z[1]},log2(1.+px*${N}./${Z[1]})),c=textureLod(s2,q/${Z[2]},log2(1.+px*${N}./${Z[2]}));vec4 s=a+b+c;/* slope variance lost to filtering becomes roughness */float v=(a.z-a.x*a.x)+(a.w-a.y*a.y)+(b.z-b.x*b.x)+(b.w-b.y*b.y)+(c.z-c.x*c.x)+(c.w-c.y*c.y);return vec4(s.xy,max(v,0.),0);}
vec3 sky(vec3 d){d.y=abs(d.y);vec3 L=skyLUT(vec3(d.x,max(d.y,.004),d.z));float t=2.2/(d.y+.06);vec2 p=d.xz*t;float n=fbm2(p*.55+vec2(uTime*.004,3.),6);float w=fbm2(p*1.3+n*2.,5);float c=smoothstep(.50,.80,n*.7+w*.42)*smoothstep(.02,.20,d.y);
  float th=max(dot(d,uSun),0.);vec3 S=sunT(uRg+1.,max(uSun.y,.002))*uSunE;vec3 C=S*(.055+.05*pow(th,4.)+.16*pow(th,40.))*(1.-.45*w)+uAmb*.75;return mix(L,C,c*.82);}
float ggx(float c,float a){float d=c*c*(a*a-1.)+1.;return a*a/(PI*d*d);}
/* colour of deep water: sunlight and skylight scattered back up, minus what water absorbs */
vec3 deep(vec3 S){vec3 E=S*max(uSun.y,0.)+uAmb*PI;return E*.33*uSca/(uAbs+uSca)/PI*1.05;}
vec3 water(vec3 p,vec3 d,float t){float px=t/(uRes.y*uF)/max(.12,sqrt(-d.y));vec4 g=slope(p.xz,t,px);vec3 n=normalize(vec3(-g.x,1.,-g.y));float c=dot(-d,n);if(c<.03){n=normalize(n-d*(.03-c));c=.03;}
  float F=.02+.98*pow(1.-c,5.)/(1.+4.*g.z*3.);vec3 R=reflect(d,n);R.y=abs(R.y);R.y+=g.z*.5;R=normalize(R);vec3 S=sunT(uRg+.02,uSun.y)*uSunE;
  float a=sqrt(g.z*.9+.00006);vec3 h=normalize(uSun-d);float sp=ggx(max(dot(n,h),0.),sqrt(a*a+.0004))*.25/max(max(n.y,.1)*max(c,.12),.02)*(.02+.98*pow(1.-max(dot(h,-d),0.),5.));
  vec3 up=deep(S);/* light passing through thin crests */float cr=sat(p.y*.55+.18)*pow(sat(dot(d,normalize(vec3(uSun.x,.0,uSun.z)))),2.)*sat(1.-n.y+.35);up+=S*vec3(.010,.075,.060)*cr*.75+S*vec3(.004,.022,.020)*sat(p.y*.4+.1);
  vec3 L=mix(up,sky(R),F)+min(S*sp,vec3(60.));
  /* whitecaps where the surface folds */
  vec2 q=p.xz-disp(p.xz,t).yz;float e=.35;vec3 A=disp(q,t),B=disp(q+vec2(e,0),t),C=disp(q+vec2(0,e),t);float J=(1.+(B.y-A.y)/e)*(1.+(C.z-A.z)/e)-(B.z-A.z)*(C.y-A.y)/e/e;
  float f=smoothstep(.42,-.10,J)*smoothstep(4.,11.,uWind);float ft=fbm2(q*3.,5)*.7+.3*noise2(q*17.);f=sat(f*1.6-ft*.9)*smoothstep(500.,40.,t)+f*.25*smoothstep(40.,500.,t);
  return mix(L,(S*max(dot(n,uSun),0.)*.8+uAmb*PI*.9)*.78/PI,f);}
/* ---- below the surface ---- */
float cau(vec2 p,float dep){vec3 c=texture(uCau,p/${Z[2]}).rgb;float k=dep<3.6?mix(c.x,c.y,sat((dep-1.6)/2.)):mix(c.y,c.z,sat((dep-3.6)/3.4));return mix(k,1.,sat((dep-5.)/22.));}
float floorY(vec2 p){return -uSky+.55*(noise2(p*.13)-.5)+.05*sin(p.x*7.+3.*noise2(p*.9)+p.y*1.5)*noise2(p*.4+3.);}
float sdRock(vec3 p){float d=1e3;for(int i=0;i<7;i++){float f=float(i);vec3 c=vec3(-5.2+f*1.9+1.6*hash11(f),0,-5.2-7.*hash11(f*3.1+4.));c.y=floorY(c.xz)+.05;vec3 q=p-c;float r=.35+1.1*pow(hash11(f+8.),1.5);q.y*=1.1;float n=length(q)-r;if(n<.6)n+=.55*(fbm3(q*1.7+f,3)-.45)*r+.09*(noise3(q*6.)-.5)+.03*(noise3(q*17.)-.5);d=min(d,n);}return d*.62;}
/* a dive slate: six painted squares plus a white one */
vec3 slateCol(vec2 u){int i=int(floor(u.x*3.))+3*int(floor(u.y*2.));return i==3?vec3(.78,.03,.02):i==4?vec3(.88,.30,.02):i==5?vec3(.88,.72,.03):i==0?vec3(.04,.42,.08):i==1?vec3(.03,.10,.55):vec3(.82);}
vec3 dirL(vec3 p){float dep=-p.y;vec3 r=refract(-uSun,vec3(0,1,0),1./1.336);return vec3(-r);}
vec3 lightAt(vec3 p,vec3 n,vec3 S,float ao){float dep=max(-p.y,0.);vec3 l=dirL(p);vec3 K=uAbs+uSca*.35;vec3 q=p+l*(dep/l.y);float k=cau(p.xz,dep);
  vec3 E=S*max(dot(n,l),0.)*exp(-K*dep/l.y)*k*.95;E+=(uAmb*PI*.9+S*max(uSun.y,0.)*.35)*exp(-K*1.2*dep)*(.35+.65*sat(.5+.5*n.y))*ao;return E;}
vec3 waterGlow(vec3 d,float dep,vec3 S){vec3 K=uAbs+uSca*.35;vec3 l=dirL(vec3(0));float c=dot(d,l);float ph=.035+.36*pow(max(c,0.),5.)+.10*pow(sat(.5+.5*d.y),2.);vec3 E=(S*max(uSun.y,.05)+uAmb*PI)*exp(-K*1.15*dep);return E*uSca/(uAbs+uSca)*ph*1.1;}
void main(){vec2 q=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y;vec3 d=normalize(uCam*vec3(q,-uF));float j=hash12(gl_FragCoord.xy+fract(uFrame*.618)*97.);vec3 S=sunT(uRg+.02,uSun.y)*uSunE;vec3 L;
  if(uEye.y>0.){
    float top=3.5+uWind*.22;float t=0.;bool h=false;
    if(d.y<0.||uEye.y<top){if(uEye.y>top)t=(uEye.y-top)/-d.y;
      for(int i=0;i<90;i++){vec3 p=uEye+d*t;float y=p.y-hgt(p.xz,t);if(y<.0006*t){h=true;break;}if(t>9000.||(p.y>top&&d.y>0.))break;t+=max(y*.62/(1.+.5*abs(d.y)),.02+.0025*t);}
      if(!h&&d.y<-.0004){t=min(-uEye.y/d.y,2e4);h=true;}}
    if(h){vec3 p=uEye+d*t;L=water(p,d,t);vec3 T;vec3 A=inscat(vec3(0,uRg+.01,0),d,t*.001,8,j,T);L=L*T+A;}
    else{L=sky(d)+min(sunDisc(d,uRg+.02),vec3(1500.));float sa=length(d-uSun);/* the glow any lens or eye adds around the Sun */L+=S*(.9*exp(-sa*sa/.00011)+.22*exp(-sa/.016)+.035*exp(-sa/.07));}
    L=max(L,0.);
  }else{
    float dep=-uEye.y;vec3 K=uAbs+uSca*.30;float t=1e3;int m=0;
    /* surface from below */
    if(d.y>0.){t=dep/d.y;m=1;}
    float tf=0.;bool hf=false;float rk=0.;
    if(uSky<60.){for(int i=0;i<96;i++){vec3 p=uEye+d*tf;float a=(p.y-floorY(p.xz))*.8,b=sdRock(p);float y=min(a,b);if(y<.002*tf+.002){hf=true;rk=b<a?1.:0.;break;}tf+=y;if(tf>70.)break;}}
    if(hf&&tf<t){t=tf;m=2;}
    /* slate held in front of the camera */
    vec3 so=uCam*vec3(.42,-.30,-1.35),sx=normalize(uCam[0]+uCam[2]*.22),sy=normalize(uCam[1]*.94+uCam[2]*.33),sn=cross(sx,sy);float ts=dot(so,sn)/dot(d,sn);vec2 u=vec2(dot(d*ts-so,sx),dot(d*ts-so,sy));vec2 hs=vec2(.285,.19);
    vec2 rb=abs(u)-hs;float bx=length(max(rb,0.))+min(max(rb.x,rb.y),0.);
    if(ts>0.&&bx<.02&&ts<t){t=ts;m=3;}
    vec3 T=exp(-(uAbs+uSca)*t*1.);vec3 G=waterGlow(d,dep,S);
    if(m==1){vec3 p=uEye+d*t;vec4 g=slope(p.xz,0.,t*.002);vec3 n=normalize(vec3(-g.x,1.,-g.y));vec3 r=refract(d,-n,1.336);
      if(dot(r,r)>.01){float c=dot(d,n);float F=.02+.98*pow(1.-max(dot(r,n),0.),5.);L=mix((sky(r)+min(sunDisc(r,uRg+.02),vec3(900.)))*1.6,G,F);}else{vec3 R=reflect(d,-n);L=waterGlow(R,dep*.6,S);}}
    else if(m==2){vec3 p=uEye+d*t;vec3 n;vec3 al;if(rk<.5){vec2 e=vec2(.03,0);n=normalize(vec3(floorY(p.xz-e)-floorY(p.xz+e),.06,floorY(p.xz-e.yx)-floorY(p.xz+e.yx)));al=vec3(.56,.47,.33)*(.72+.4*fbm2(p.xz*3.,4)+.12*noise2(p.xz*60.));al*=mix(.45,1.,smoothstep(0.,.35,sdRock(p)));}
      else{vec2 e=vec2(.012,-.012);n=normalize(e.xyy*sdRock(p+e.xyy)+e.yyx*sdRock(p+e.yyx)+e.yxy*sdRock(p+e.yxy)+e.xxx*sdRock(p+e.xxx));float v=fbm3(p*2.3,4);al=mix(vec3(.20,.17,.13),vec3(.13,.17,.06),smoothstep(.4,.6,v)*sat(n.y+.3));al=mix(al,vec3(.55,.09,.07),smoothstep(.60,.66,noise3(p*3.3+4.)));al=mix(al,vec3(.60,.33,.06),smoothstep(.66,.70,noise3(p*4.1+14.)));al*=.65+.7*noise3(p*19.);}
      vec3 E=lightAt(p,n,S,1.);if(uTorch>.5){float r=length(p-uEye);E+=vec3(26.)*smoothstep(.80,.97,dot(d,-uCam[2]))*max(dot(n,-d),0.)/(1.+r*r)*exp(-uAbs*r);}L=al/PI*E;}
    else if(m==3){vec3 p=uEye+d*t;vec2 c=(u+hs)/(2.*hs);vec3 al=vec3(.05);vec2 f=fract(c*vec2(3,2));float in_=step(.07,min(min(f.x,1.-f.x)*1.,min(f.y,1.-f.y)));if(bx<0.&&in_>0.)al=slateCol(clamp(c,0.,.999));
      vec3 nn=normalize(sn+vec3(0,.9,0));vec3 E=lightAt(p,nn,S,1.);if(uTorch>.5)E+=vec3(16.)*exp(-uAbs*2.*t);L=al/PI*E*1.15;}
    else L=vec3(0);
    if(m==0)T=vec3(0);
    L=L*T+G*(1.-T);
    /* shafts: the same focusing, seen in the water itself */
    vec3 l=dirL(uEye);float sh=0.;float far=min(t,16.);for(int i=0;i<14;i++){float s=(float(i)+j)/14.*far;vec3 p=uEye+d*s;float dp=max(-p.y,0.);vec2 o2=p.xz+l.xz/l.y*dp;float k=texture(uCau,(o2)/${Z[2]}/1.7).y;sh+=(k-1.)*exp(-dot(K,vec3(.3333))*(dp*.5+s*.6));}
    float c=dot(d,l);L+=S*exp(-K*dep)*uSca*(sh/14.*far)*(.06+.22*pow(max(c,0.),4.))*step(1.5,t)*.9;
    /* drifting specks */
    L=max(L,0.);L=vec3(L.r,L.g+.17*L.b,L.b*.93);
  }
  o=vec4(L,1);}`;
let P, h0, pp, out, U, cau, wind0 = -1, eye = [0, 3.2, 0];
/* pure water absorption (Pope & Fry 1997) and backscatter-scaled scattering at 620, 540, 450 nm, per metre */
const ABS = [.2755, .0474, .0092], SCA = [.0062, .0098, .0215];
const aw = [[400, .00663], [420, .00454], [440, .00635], [460, .00979], [480, .0127], [500, .0204], [520, .0409], [540, .0474], [560, .0619], [580, .0896], [600, .2224], [620, .2755], [640, .3108], [660, .41], [680, .465], [700, .624]];
CH.push({
  id: 'sea', nav: 'Sea', tone: '#041a24', accent: '#7fe0e6', scale: .72,
  where: 'Open ocean, going down', title: 'Water swallows red first',
  next: 'Rise into a soap bubble',
  lead: ['Part of our sunbeam skips off the waves. The rest goes in, and the water starts to eat it. Red goes within a few metres, then orange, then yellow. Blue lasts longest.',
    'Slide down and watch the red square on the slate. The paint has not changed. There is simply no red light left for it to reflect.'],
  params: [{ k: 'dep', label: 'How deep you are', min: -6, max: 40, v: -2.6, fmt: v => v < 0 ? (-v).toFixed(1) + ' m above' : v.toFixed(1) + ' m down' }, { k: 'w', label: 'Wind', min: 2, max: 18, v: 10, fmt: v => v.toFixed(0) + ' m/s' }, { k: 'el', label: 'Height of the Sun', min: 1.5, max: 70, v: 7, fmt: v => v.toFixed(0) + '°' }],
  state: { torch: 0 },
  picks: [{ label: 'On the surface', set: { dep: -2.6, el: 7, torch: 0 } }, { label: 'Coral shallows', set: { dep: 2.2, el: 52, torch: 0 } }, { label: 'Thirty metres', set: { dep: 30, el: 52, torch: 0 } }, { label: 'Torch', run() { APP.set('torch', APP.cur.P.torch ? 0 : 1); } }],
  fig: { h: 150, alt: 'How much of each colour is left at this depth', draw(x, w, h) {
    const d = Math.max(0, APP.cur.P.dep), b = h - 20; for (let i = 0; i < w; i += 2) { const l = 400 + i / w * 300; let k = 0; while (aw[k + 1][0] < l) k++; const f = (l - aw[k][0]) / 20, a = V.mix(aw[k][1], aw[k + 1][1], f), t = Math.exp(-a * d); x.fillStyle = PH.css(PH.fit(PH.xyz2rgb(PH.cie(Math.max(415, Math.min(l, 680)))))); x.fillRect(i, b - t * (b - 12), 2.2, t * (b - 12)); }
    x.fillStyle = '#b9afa3'; x.fillText('400 nm', 0, h - 4); x.textAlign = 'right'; x.fillText('700 nm', w, h - 4); x.textAlign = 'center'; x.fillText('light still left', w / 2, h - 4); x.textAlign = 'left';
  } },
  read() { const d = Math.max(0, this.P.dep), f = a => { const v = Math.exp(-a * d) * 100; return v < .1 ? '<0.1%' : v.toFixed(v < 10 ? 1 : 0) + '%'; }; return [['Red left (620 nm)', f(ABS[0])], ['Blue left (450 nm)', f(ABS[2])], ['Fastest big waves', (9.81 / (2 * Math.PI) * 2 * Math.PI / (22 * Math.cbrt(9.81 ** 2 / (this.P.w * 42000)))).toFixed(1) + ' m/s'], ['Light travels in water at', '225,000 km/s']]; },
  quest: { ask: 'Go down until the red square on the slate looks as dark as its black frame. Then switch on the torch.', win: 'The red comes straight back, because the torch brings its own red light and the path is short. This is why divers carry lamps even at midday.', test() { const P = APP.cur.P; return P.dep > 14 && P.torch === 1; } },
  law: { eq: '<i>I</i>(<i>d</i>) = <i>I</i><sub>0</sub> e<sup>−<i>a d</i></sup>', say: 'Beer and Lambert’s law. Every metre removes the same fraction of what is left. In pure water that is 24% per metre for red at 620 nm, but only about 1% for blue at 450 nm. Water really is blue, just very faintly.' },
  deep: ['The surface is the sum of nearly 200,000 waves, each moving at its own correct speed. In deep water long waves outrun short ones. Their sizes follow a spectrum measured in the North Sea in the 1970s for the chosen wind.',
    'Looking up from below, the whole sky squeezes into a bright circle about 97 degrees across. Outside it the surface acts as a perfect mirror. That is Snell’s window. The dancing lines on the sand are sunlight focused by the waves overhead.',
    'The cheats: this is very pure water with a sandy bottom always a few metres below you. Real sea water also holds plankton, which turns it greener and murkier. Absorption is followed for three colours, and the caustic lines repeat every 14 metres.'],
  tour: { each: 8.5, lines: ['Seven tenths of the planet is water, so the light is likely to land here.', 'Some of it glances off. The rest goes in.', 'Red is gone in a few metres. Then orange. Then yellow.', 'Watch the slate. Below thirty metres, the world is blue.'],
    run(t, dt, set) { const u = V.clamp((t - .3) / .7, 0, 1); set('dep', t < .3 ? -2.6 + 1.6 * t / .3 : -1 + 32 * u * u); set('el', 11 + 38 * V.clamp(t * 2, 0, 1)); const c = APP.cur.cam; c.t.pitch = u > 0 ? -.05 + .16 * Math.sin(u * 5) : .03; } },
  init() {
    AIR.init(); const f = (a, n = 1) => E.prog(a);
    P = { i: f(INIT), e: f(EVO), f: f(FFT), k: f(PACK), c: f(CAU), s: f(FS) };
    h0 = SZ.map(() => E.target(N, N, { fmt: 'rgba32f', nearest: true })); pp = [0, 1].map(() => E.target(N, N, { fmt: 'rgba32f', nearest: true, count: 2 }));
    out = SZ.map(() => E.target(N, N, { fmt: 'rgba16f', count: 2, mips: true, repeat: true })); cau = E.target(384, 384, { repeat: true, mips: true });
    this.cam = new Orbit({ yaw: .12, pitch: .03, dist: 1, min: .5, max: 1.5, pmin: -1.45, pmax: 1.45, k: -.55 }); this.sky(); this.spec();
  },
  sky() { U = AIR.set({ el: this.P.el, az: 14, air: 1, haze: .6, world: 0, h: .03 }); },
  spec() { if (wind0 === this.P.w) return; wind0 = this.P.w; SZ.forEach((L, i) => { const k = i => 2 * Math.PI / SZ[i] * N * .42; E.draw(P.i, h0[i], { uL: L, uWind: wind0, uSeed: 100 * i + 3, uK0: i ? k(i - 1) : 0, uK1: i < 2 ? k(i) : 1e9 }); }); },
  changed(k) { if (!P) return; if (k === 'el') this.sky(); if (k === 'w') this.spec(); },
  opt() { const d = Math.max(0, this.P.dep), l = U.lum + .02; /* a diver's eye adapts */ const ex = this.P.dep < 0 ? .50 / Math.pow(l, .82) : 1.35 / Math.pow(U.lum + U.uSunE * Math.max(U.uSun[1], .05) * .12, .82) * Math.exp(d * .037); return { taa: .4, exposure: ex, bloom: .05, vignette: .3, punch: .7 }; },
  frame(t) {
    const base = { uTime: E.clock.t };
    SZ.forEach((L, i) => { E.draw(P.e, pp[0], { ...base, h0: h0[i], uL: L }); let a = pp[0], b = pp[1]; for (let d = 0; d < 2; d++) for (let m = 1; m <= LOG; m++) { E.draw(P.f, b, { a: a.ts[0], b: a.ts[1], uDir: d, uM: 1 << m }); const q = a; a = b; b = q; } E.draw(P.k, out[i], { a: a.ts[0], b: a.ts[1] }); E.mips(out[i]); });
    const c = this.cam, p = -c.pitch, dir = [Math.sin(c.yaw) * Math.cos(p), Math.sin(p), -Math.cos(c.yaw) * Math.cos(p)], dep = this.P.dep;
    if (dep > 0) { E.draw(P.c, cau, { s1: out[1].ts[1], s2: out[2].ts[1], uSun: U.uSun }); E.mips(cau); }
    const { lum: _, ...u } = U; const y = dep < 0 ? Math.max(-dep, .5) + (dep > -1.2 ? 0 : 0) : -Math.max(dep, .25);
    E.draw(P.s, t, { ...u, uEye: [0, y, 0], uCam: lookAt([0, 0, 0], dir), uF: 1.0 / c.dist, uWind: this.P.w, uTorch: this.P.torch, uSky: Math.max(dep, .25) + 2.6, uAbs: ABS, uSca: SCA, d0: out[0].ts[0], d1: out[1].ts[0], d2: out[2].ts[0], s0: out[0].ts[1], s1: out[1].ts[1], s2: out[2].ts[1], uCau: cau });
  }
});
}
