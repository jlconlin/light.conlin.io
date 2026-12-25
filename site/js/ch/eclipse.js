/* A total eclipse, seen through a telescope, from a lakeshore, and from space.
   Telescope units: the Sun's apparent radius is 1. */
"use strict";
{
const SUN = 695700 / 149.6e6, RM = 1737.4, SPEED = .0219; /* Moon's drift, solar radii per minute */
const FS = `
uniform float uM,uV,uTau,uAct,uEx,uZ,uAsp,uF,uVis,uShade;uniform vec2 uMo,uPan,uDia;uniform vec3 uEye;uniform mat3 uCam;
float rid(vec2 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*(1.-abs(2.*noise2(p)-1.));p=p*vec2(2.03,1.7)+7.3;a*=.55;}return s;}
/* mountains and valleys on the Moon's rim, up to about 3 km high, true to scale */
float limb(vec2 n){vec3 q=vec3(n*5.,2.7);return ((fbm3(q,3)-.44)*.0042+(fbm3(q*9.,4)-.47)*.0030);}
/* one sheet of corona: gas strung along field lines that arch near the Sun and are drawn out straight further off */
float sheet(vec2 p,float r,float sd){float a=atan(p.y,p.x),s=0.;float lr=log(r);
  float eq=mix(1.,.0,uAct);/* a quiet Sun keeps its streamers near the equator */
  float bend=.55*(1.-exp(-(r-1.)*1.1));float pole=sin(a);
  /* follow the line back down to where it is rooted */
  float a0=a+eq*bend*pole*cos(a)*1.15*sign(1.)+(1.-eq)*bend*.34*sin(3.*a+sd*2.1);
  vec2 c=vec2(cos(a0),sin(a0));
  float fine=rid(vec2(0,lr*.55+sd)+vec2(c.x+c.y*.7,c.y-c.x*.4)*19.,5);float mid=noise3(vec3(c*4.2,sd*3.+lr*.35));
  float rays=pow(sat(fine),3.2)*2.5;
  float st=0.;for(int i=0;i<3;i++){float h=hash11(sd*7.+float(i)*3.1),h2=hash11(sd*3.+float(i)*5.7);
    float ce=mix(TAU*h,(i%2==0?0.:PI)+(h-.5)*1.15,eq);float d=abs(mod(a-ce+PI,TAU)-PI);
    float w=mix(.34,.085+.06*h2,smoothstep(1.,2.7,r))*(.8+.5*h2);float he=exp(-d*d/(w*w));
    /* closed arches inside the helmet, dark cavity at its foot */
    float u=(r-1.)/(.95*(1.-min(d*d/(w*w*3.),1.))+.02);float arch=.55+.45*sin(u*21.+noise2(vec2(a*9.,r*5.))*3.);
    float in_=smoothstep(1.05,.75,u)*he;st+=he*(1.+.35*arch*in_)*(.7+.6*h2)*(1.-.35*exp(-(r-1.12)*(r-1.12)*160.)*exp(-d*d*90.));}
  float hole=eq*smoothstep(.62,.95,abs(pole));
  return mix(st*(.50+.75*rays)+.07*rays,.05+.34*rays*rays,hole*.85)*(.45+1.1*mid)+.02;}
vec3 corona(vec2 p){float r=max(length(p),1.);
  float K=2.565*pow(r,-17.)+1.425*pow(r,-7.)+.0532*pow(r,-2.5);
  float s=0.;for(int i=0;i<3;i++)s+=sheet(p,r,float(i)*1.7+1.);s*=.30;s=mix(s,s*s*1.15,smoothstep(1.1,2.2,r)*.8);
  float F=.0022*pow(r,-2.2);return (vec3(1.,.985,.965)*K*mix(1.,s*1.75,smoothstep(1.,1.35,r)*.45+.55)+vec3(1.,.95,.86)*F);}
/* red hydrogen: a thin ragged rim, and clouds hung on magnetic arches */
float chromo(vec2 p){float r=length(p),h=r-1.;if(h<-.004||h>.16)return 0.;vec2 n=p/r;float a=atan(p.y,p.x);
  float sp=rid(n*95.,3);float I=1.5*exp(-max(h,0.)/(.0016+.0032*sp*sp))*smoothstep(-.003,.0,h);
  for(int i=0;i<7;i++){float fi=float(i),c=fi*2.4+.55+hash11(fi)*.6,w=.030+.055*hash11(fi+4.),H=.035+.075*hash11(fi+8.)*(.6+.6*uAct);
    float d=mod(a-c+PI,TAU)-PI;if(abs(d)>w*2.2)continue;vec2 q=vec2(d/w,h/H);
    vec2 wq=q+.30*(vec2(noise2(q*3.+fi*9.),noise2(q*3.+fi*9.+40.))-.5);
    float arch=exp(-pow((length(wq*vec2(1.,1.))-.78)/.17,2.));float fl=pow(rid(vec2(wq.x*7.+fi*3.,wq.y*4.),4),2.6)*2.4;
    float body=exp(-wq.x*wq.x*1.9)*smoothstep(1.15,.2,wq.y);
    I+=(hash11(fi+2.)>.45?arch*1.1:body*.9)*fl*smoothstep(1.35,.9,wq.y)*step(0.,h);}
  return I;}
vec3 photo(vec2 p){float r=length(p);if(r>1.)return vec3(0);float mu=sqrt(1.-r*r);vec3 l=1.-vec3(.50,.62,.78)*(1.-mu);
  float s=0.,pe=0.;for(int i=0;i<4;i++){float fi=float(i);vec2 c=vec2(hash11(fi+3.)*1.3-.65,(i%2==0?.24:-.27)+.1*hash11(fi+7.));float R=(.014+.030*hash11(fi+5.))*(.4+uAct);
      float d=length((p-c)*vec2(1.+.4*abs(c.x),1.))/R+(noise2(p*90.)-.5)*.35;s=max(s,1.-smoothstep(.45,.58,d));pe=max(pe,1.-smoothstep(1.,1.15,d));}
  return l*mix(1.,.72,pe)*mix(1.,.3,s)*(.97+.06*noise2(p*140.));}
/* the Moon's near side, lit only by light from the Earth */
vec3 moon(vec2 q){float r2=dot(q,q);if(r2>1.)return vec3(0);vec3 n=vec3(q,sqrt(1.-r2));
  float ma=0.;vec4 M[8]=vec4[8](vec4(-.55,.35,.42,1.),vec4(-.18,.55,.27,1.),vec4(.28,.42,.20,1.),vec4(.40,.12,.22,.9),vec4(.60,.28,.12,1.),vec4(.62,-.05,.17,.8),vec4(-.25,-.32,.20,.8),vec4(-.62,-.36,.12,.8));
  vec2 w=q+.10*(vec2(fbm2(q*4.,4),fbm2(q*4.+9.,4))-.45);for(int i=0;i<8;i++)ma=max(ma,smoothstep(1.12,.72,length(w-M[i].xy)/M[i].z)*M[i].w);
  float al=.125-.062*ma+.03*(fbm3(n*9.,5)-.45);
  for(int k=0;k<3;k++){float s=6.*pow(2.1,float(k));vec3 g=floor(n*s);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec3 c=g+vec3(x,y,0),h=hash33(c+float(k)*17.);float d=length((n*s-c-h).xy);float R=.16+.3*h.z*h.z;al+=.018*(smoothstep(R*1.15,R,d)-1.35*smoothstep(R,R*.8,d))*(1.-.5*ma);}}
  vec2 t=q-vec2(-.10,-.70);float an=atan(t.y,t.x);al+=.055*pow(noise2(vec2(an*9.,2.)),3.)*exp(-length(t)*1.5)*smoothstep(.02,.07,length(t))+.05*exp(-dot(t,t)*900.);
  return vec3(.80,.92,1.12)*al*7.*(.55+.45*n.z);}
/* a photograph's response: squeeze a range of ten thousand to one into something a screen can show */
vec3 squeeze(vec3 c,float g){float L=max(lum(c),1e-9);return c*pow(L,g-1.);}
float discs(float d,float a,float b){/* share of disc a hidden behind disc b */if(d>=a+b)return 0.;if(d<=b-a)return 1.;if(d<=a-b)return b*b/(a*a);
  float x=acos(clamp((d*d+a*a-b*b)/(2.*d*a),-1.,1.)),y=acos(clamp((d*d+b*b-a*a)/(2.*d*b),-1.,1.));
  return sat((a*a*(x-sin(2.*x)*.5)+b*b*(y-sin(2.*y)*.5))/(PI*a*a));}
vec3 sunMoon(vec2 p,float px){vec2 m=p-uMo;float rm=length(m);vec2 n=m/max(rm,1e-4);float edge=uM*(1.+(abs(rm-uM)<.02?limb(n):0.));float cov=smoothstep(edge-px,edge+px,rm);
  float r=length(p);float ex=exp2(uEx);vec3 L=vec3(0);
  /* filtered view: only the bright surface shows. Unfiltered: everything else */
  float f=smoothstep(.0009,.004,uVis);
  vec3 un=vec3(0);if(f<1.){vec3 ch=vec3(1.,.13,.22)*chromo(p)*2.6;un=corona(p)*step(1.,r+px);un=squeeze(un*ex,.60)*.62;un=mix(un,vec3(1.25,.10,.22)*(.8+.5*sat(ch.r*.4)),sat(ch.r*.42)*.92);
    un*=cov;un+=squeeze(moon(m/uM)*.0011*ex,.62)*(1.-cov)*step(rm,uM*1.001);
    float edgeA=smoothstep(1.+px,1.-px,r);un+=vec3(1.,.96,.9)*edgeA*cov*34.;
    /* glare from the last bead, spread by air and glass */
    float v=pow(uVis,.42)*16.;vec2 g=p-uDia;float gd=length(g);un+=vec3(1.,.95,.86)*v*(.75/(1.+gd*gd*160.)+5.5*exp(-gd*gd*230.)+.012/(.10+gd*gd));
    vec2 q=abs(g);un+=vec3(1.,.96,.9)*v*1.2*(exp(-q.y*85.-q.x*3.4)+exp(-q.x*85.-q.y*3.4));}
  if(f>0.){vec3 fi=photo(p)*vec3(1.35,.62,.17)*smoothstep(1.+px,1.-px,r)*cov;L=mix(un,fi*1.25,f);}else L=un;
  return L;}
/* --- lakeshore --- */
float ridge(float x,float k){return k<.5?.050+.090*fbm2(vec2(x*2.1+3.,1.),6):k<1.5?.022+.066*fbm2(vec2(x*3.6+9.,4.),6):.004+.040*fbm2(vec2(x*7.+1.,8.),6);}
vec3 skyAt(vec3 d){float el=max(d.y,0.);float vis=max(uVis,1e-6);
  float day=pow(vis,.42);vec3 blue=mix(vec3(.50,.66,.90),vec3(.10,.24,.62),pow(el,.42))*day;
  /* in the shadow: deep blue overhead, sunset colours all the way round where the Sun still shines on far air */
  float side=.5+.5*dot(normalize(d.xz),normalize(vec2(1.,.35)))*clamp(uTau*.55,-1.,1.);
  vec3 z=vec3(.007,.014,.038);vec3 h=vec3(.92,.36,.10)*exp(-el*15.)*(.35+.9*side)+vec3(.35,.24,.20)*exp(-el*6.)*(.35+.6*side)+vec3(.030,.056,.12)*exp(-el*2.6);
  float cl=smoothstep(.52,.80,fbm2(vec2(atan(d.x,-d.z)*3.,d.y*34.),5))*exp(-abs(el-.10)*18.);
  vec3 dusk=z+h*.55;dusk*=1.-.38*cl;dusk+=vec3(.9,.30,.10)*cl*.16*side;
  return blue+dusk*smoothstep(.25,.002,vis);}
vec3 heaven(vec3 d,vec3 s){vec3 L=skyAt(d);float c=dot(d,s);vec3 ux=normalize(cross(vec3(0,1,0),s)),uy=cross(s,ux);float dark=smoothstep(.02,.0008,uVis);
  if(c>.8){vec2 p=vec2(dot(d,ux),dot(d,uy))/.0215;float r=length(p);
    if(r<9.){vec3 q=sunMoon(p,.02);float f=smoothstep(.0009,.004,uVis);if(f>0.){float cr=smoothstep(1.02,.98,r)*smoothstep(uM-.02,uM+.02,length(p-uMo));q=mix(q,vec3(1.,.97,.9)*cr*40.,f);}
      float bl=smoothstep(uM-.02,uM+.02,length(p-uMo));L=mix(L*mix(1.,.42,dark),L,bl)+q*1.25*smoothstep(9.,4.,r);}
    L+=vec3(1.,.95,.85)*pow(uVis,.4)*(.012/(.0006+(1.-c)*1.))*.05;}
  if(dark>0.){vec3 k=normalize(s+ux*.30+uy*-.10),j=normalize(s-ux*.44+uy*.16);L+=dark*(vec3(1.,.98,.92)*7.*exp(-(1.-dot(d,k))*2.6e6)+vec3(1.,.93,.82)*4.*exp(-(1.-dot(d,j))*3.4e6));
    vec3 g=floor(d*150.);float h=hash13(g);if(h>.9994){vec3 u=normalize(g+.5+.0*h);L+=dark*vec3(.8,.9,1.)*.7*exp(-(1.-dot(d,u))*9e5)*smoothstep(.1,.35,d.y);}}
  return L;}
vec3 shore(vec3 d,vec3 s){bool w=d.y<0.;vec3 q=d;float F=1.;
  if(w){float t=1.7/max(-d.y,.0008);vec2 x=d.xz*t;float a=1./(1.+t*.028);vec2 g=vec2(noise2(x*vec2(1.6,3.2)+uTime*.35)-noise2(x*vec2(1.6,3.2)+vec2(.35,0)+uTime*.35),noise2(x*vec2(2.1,5.)-uTime*.3)-noise2(x*vec2(2.1,5.)+vec2(0,.35)-uTime*.3));
    g+=.5*vec2(noise2(x*7.+uTime)-.5,noise2(x*7.+31.-uTime)-.5);vec3 n=normalize(vec3(g.x*.05*a,1.,g.y*.13*a+.0));q=reflect(d,n);q.y=abs(q.y);F=.05+.95*pow(1.-max(dot(-d,n),0.),4.);F=mix(F,1.,.25);}
  float az=atan(q.x,-q.z),el=q.y;vec3 L=vec3(0);bool land=false;float amb=max(pow(uVis,.42),.0);
  for(int k=2;k>=0;k--){float h=ridge(az,float(k));if(k==2)h+=.012*pow(noise2(vec2(az*260.,3.)),2.)*step(.3,noise2(vec2(az*9.,5.)));if(el<h){vec3 c=k==0?vec3(.16,.19,.26):k==1?vec3(.075,.095,.10):vec3(.028,.036,.026);
      vec3 hz=skyAt(normalize(vec3(q.x,.03,q.z)));L=c*(amb*1.1+.0)+hz*(k==0?.30:k==1?.11:.018);land=true;break;}}
  if(!land)L=heaven(q,s);
  if(w)L=L*F+vec3(.004,.010,.014)*(amb*2.+.25);return L;}
/* --- from space. Units: Earth radii --- */
vec2 sph(vec3 e,vec3 d,float R){float b=dot(e,d),c=dot(e,e)-R*R,h=b*b-c;if(h<0.)return vec2(-1);h=sqrt(h);return vec2(-b-h,-b+h);}
uniform vec3 uMoon;const vec3 SD=vec3(0,0,1);
float lit(vec3 p){vec3 m=uMoon-p;float D=length(m);float a=.0046505,b=.27270/D;float s=acos(clamp(dot(m/D,SD),-1.,1.));if(s>.02)return 1.;s=length(cross(m/D,SD));return 1.-discs(s,a,b);}
vec3 globe(vec3 e,vec3 d){vec2 h=sph(e,d,1.);vec2 at=sph(e,d,1.018);vec3 L=vec3(0);
  if(h.x>0.){vec3 p=e+d*h.x,n=p;float mu=max(dot(n,SD),0.);float li=lit(p);
    vec3 w=p*1.7+vec3(2.2,5.1,.4);float c=fbm3(w+.55*(fbm3(w*2.1,4)-.45),8);float land=smoothstep(.505,.513,c);float dry=smoothstep(.42,.58,fbm3(p*3.1+8.,5)+.16-abs(abs(p.y)-.38)*.55);
    vec3 g=mix(vec3(.030,.055,.020),vec3(.23,.155,.085),dry)*(.65+.8*fbm3(p*34.,4));g=mix(g,vec3(.62,.66,.70),smoothstep(.86,.93,abs(p.y)+.08*fbm3(p*9.,4)));
    vec3 sea=mix(vec3(.0035,.013,.036),vec3(.008,.05,.062),smoothstep(.482,.507,c));vec3 r=reflect(d,n);float gl=pow(max(dot(r,SD),0.),42.)*.42+pow(max(dot(r,SD),0.),400.)*.7;
    vec3 col=mix(sea,g,land)*mu*1.25+(1.-land)*gl*vec3(1.,.9,.72);
    /* clouds, stretched and swirled by a made-up wind */
    vec3 q=p*2.2;q+=.75*(vec3(fbm3(q*1.1+3.,4),fbm3(q*1.1+11.,4),fbm3(q*1.1+23.,4))-.45)*vec3(1.6,.6,1.6);float cn=fbm3(q*vec3(1.5,2.9,1.5),8);
    float wis=fbm3(q*vec3(9.,15.,9.),6);cn+=.34*(wis-.46);float cd=smoothstep(.47,.74,cn+.045*cos(p.y*9.));float cs=smoothstep(.47,.74,fbm3((q+SD*.02)*vec3(1.5,2.9,1.5),6)+.05*cos(p.y*9.));
    col*=1.-.55*cs*(1.-cd);col=mix(col,vec3(.88,.91,.95)*(mu*1.15)*(1.-.30*smoothstep(.4,1.,cs)),cd*.95);
    col*=mix(vec3(.0016,.0022,.0034),vec3(1),li);
    float vz=max(dot(-d,n),0.);float day=smoothstep(-.12,.25,dot(n,SD));col+=vec3(.10,.24,.62)*day*li*(.05+.75*pow(1.-vz,3.2));col*=mix(vec3(1.),vec3(1.1,.72,.5),exp(-mu*11.)*.6);
    L=col;}
  else if(at.y>0.){float b=length(e-d*dot(e,d));float a=exp(-(b-1.)*330.);vec3 p=normalize(e-d*dot(e,d));L+=vec3(.16,.42,1.)*a*1.0*smoothstep(-.18,.3,dot(p,SD))*lit(p);}
  if(h.x<0.){vec3 g=floor(d*170.);float k=hash13(g);if(k>.9965){vec3 u=normalize(g+.5);L+=vec3(.85,.92,1.)*exp(-(1.-dot(d,u))*1.4e6)*(k-.9965)*260.;}}
  return L;}
void main(){vec2 q=(gl_FragCoord.xy+uJit-.5*uRes)/uRes.y;vec3 L;
  if(uV<.5){float s=uZ/min(1.,uAsp*.95);vec2 p=q*s+uPan;L=sunMoon(p,s/uRes.y*.75);}
  else{vec3 d=normalize(uCam*vec3(q,-uF));if(uV<1.5){vec3 s=normalize(vec3(0.,.42,-1.));L=shore(d,s);}else L=globe(uEye,d);}
  o=vec4(gamutFit(L),1);}`;
/* share of the Sun's disc still showing */
function shown(d, m) { if (d >= 1 + m) return 1; if (d <= m - 1) return 0; if (d <= 1 - m) return 1 - m * m; const A = Math.acos(V.clamp((d * d + 1 - m * m) / (2 * d), -1, 1)), B = Math.acos(V.clamp((d * d + m * m - 1) / (2 * d * m), -1, 1)); return V.clamp(1 - (A - Math.sin(2 * A) / 2 + m * m * (B - Math.sin(2 * B) / 2)) / Math.PI, 0, 1); }
const ratio = d => RM / d / SUN, WAY = [.94, .342];
let pr, live = 0;
const minutes = v => { const s = Math.round(Math.abs(v) * 60); return s < 1 ? 'middle of the eclipse' : `${s >= 60 ? Math.floor(s / 60) + ' min ' : ''}${s % 60 && s < 1200 ? s % 60 + ' s ' : ''}${v < 0 ? 'before' : 'after'} the middle`; };
CH.push({
  id: 'eclipse', nav: 'Eclipse', tone: '#0d0f16', accent: '#cfe0ff', scale: .85,
  where: 'Passing the Moon, 1.3 seconds from home', title: 'The day the Moon gets in the way',
  next: 'On to Earth and its sky',
  lead: ['The Sun is 400 times wider than the Moon, and about 400 times further away. So in our sky they are the same size, and now and then the Moon covers the Sun exactly.',
    'Then you see what was there all along. The corona is gas at more than a million degrees, reaching out for millions of kilometres. It is a million times fainter than the disc, so every ordinary day hides it.'],
  params: [
    { k: 'tau', label: 'Time', min: -95, max: 95, v: 0, from: s => 95 * Math.pow(Math.abs(s - 500) / 500, 3) * Math.sign(s - 500), to: v => 500 + 500 * Math.cbrt(v / 95), fmt: minutes },
    { k: 'dist', label: 'Distance to the Moon', min: 352000, max: 404000, v: 359500, fmt: v => (Math.round(v / 100) * 100).toLocaleString('en-US') + ' km' },
    { k: 'act', label: 'The Sun’s magnetic season', min: 0, max: 1, v: .38, fmt: v => v < .33 ? 'quiet' : v < .7 ? 'in between' : 'stormy' },
    { k: 'ex', label: 'Exposure', min: -5, max: 5, v: 0, fmt: v => (v > 0 ? '+' : '') + v.toFixed(1) + ' stops' }],
  state: { view: 0 },
  picksLabel: 'Watch from', picks: [{ label: 'Telescope', set: { view: 0 } }, { label: 'Lakeshore', set: { view: 1 } }, { label: 'Space', set: { view: 2 } }, { label: 'Run the eclipse', run() { live = live ? 0 : 1; if (live) APP.set('tau', -2.75); } }],
  hint: 'Drag to look around, scroll to zoom',
  fig: { h: 130, alt: 'Daylight through the eclipse, on a scale where each line is a hundred times darker', draw(x, w, h, acc) {
    const P = APP.cur.P, m = ratio(P.dist), b = h - 20, X = t => (t + 95) / 190 * w, Y = f => 6 + -Math.log10(Math.max(f, 1.2e-6)) / 6.2 * (b - 8), F = t => shown(Math.hypot(t * SPEED, .004), m);
    x.strokeStyle = '#ffffff1c'; x.lineWidth = 1; for (const e of [0, 2, 4, 6]) { const y = Y(10 ** -e); x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); }
    x.strokeStyle = acc; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= 760; i++) { const t = -95 + i / 4; x[i ? 'lineTo' : 'moveTo'](X(t), Y(F(t))); } x.stroke();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(X(P.tau), Y(F(P.tau)), 4.5, 0, 7); x.fill(); x.fillStyle = '#b9afa3'; x.fillText('daylight', 0, h - 4); x.textAlign = 'right'; x.fillText('each line: 100 times darker', w, h - 4); x.textAlign = 'left';
  } },
  read() { const m = ratio(this.P.dist), s = this.sky(), T = m > 1 ? 2 * (m - 1) / SPEED * 60 : 0; return [['Moon’s width compared with the Sun’s', (m * 100).toFixed(1) + '%'], ['Sun covered', s.vis < 5e-5 ? 'all of it' : ((1 - s.vis) * 100).toFixed(1) + '%'], ['Total darkness lasts', T ? `${Math.floor(T / 60)} min ${Math.round(T % 60)} s` : 'never, a ring is left']]; },
  quest: { ask: 'Stop at the middle of the eclipse. Now move the Moon away until it can no longer cover the Sun. What is left?', win: 'A ring of fire, called an annular eclipse. It happens when the Moon is on the far part of its oval path. The Moon also drifts 3.8 cm further away each year. In some 600 million years the last total eclipse will be over.', test() { const P = APP.cur.P, m = ratio(P.dist); return m < .995 && Math.abs(P.tau) * SPEED < 1 - m; } },
  law: { eq: 'θ = 2 arctan(<i>R</i> / <i>d</i>)', say: 'How big a ball of radius R looks from a distance d. The Sun and the Moon both come out near half a degree. No law demands it. We happen to live at a time when they match.' },
  deep: ['The corona shines with borrowed light. Loose electrons in the hot gas scatter sunlight toward us, so it is the same white as the Sun. Its fall in brightness here follows a formula Sigmund Baumbach fitted in 1937 to photographs from ten eclipses.',
    'The pink rim and clouds are cooler hydrogen, glowing in its own colours. The clouds hang on magnetic arches. Many are bigger than the Earth.',
    'Just before and after totality, sunlight squeezes through valleys on the Moon’s edge and breaks into beads. Zoom in near the edge to see them. The mountains here are at true scale but in invented places.',
    'During the 1919 eclipse, astronomers photographed stars beside the hidden Sun and found them shifted. It was the first test of the light bending you saw at the black hole.',
    'From space, the page works out for each point on the globe how much of the Sun is covered there. The dark core is the only place where the eclipse is total.',
    'The cheats: the streamers follow plausible magnetic shapes, but they are drawn, not simulated. Brightness is squeezed so you can see faint and bright parts together, as a careful photographer would. During the partial phases the telescope wears a dark filter. The coastlines are not Earth’s real ones. Never look at the real Sun without proper eclipse glasses unless it is completely covered.'],
  tour: { each: 9, lines: ['Almost home, the light meets the Moon.', 'For a few minutes, on one small patch of Earth, the day goes out.', 'What appears was always there, hidden by the glare.', 'Then a single bead of sunlight, and the day returns.'],
    run(t, dt, set) { if (t < .05) { live = 0; if (APP.cur.P.dist !== 359500) set('dist', 359500); } const v = t < .25 ? 2 : t < .5 ? 1 : 0; if (APP.cur.P.view !== v) set('view', v); set('tau', t < .25 ? -26 + 100 * t : t < .5 ? -1.9 + (t - .25) * 5 : -.4 + (t - .5) * 5.4); const c = APP.cur.cams[v]; if (v === 0) c.t.dist = 5.6 - 4.2 * (t - .5); } },
  init() { pr = E.prog(FS); this.cams = [new Orbit({ yaw: 0, pitch: 0, dist: 5.0, min: .12, max: 11, pmin: -1.2, pmax: 1.2 }), new Orbit({ yaw: 0, pitch: -.21, dist: 1, min: .16, max: 1.15, pmin: -.9, pmax: .22 }), new Orbit({ yaw: .42, pitch: .30, dist: 3.5, min: 1.25, max: 7 })]; this.cam = this.cams[0]; this.changed('view'); },
  sky() { const P = this.P, m = ratio(P.dist), x = P.tau * SPEED, mo = [x * WAY[0], x * WAY[1]], d = Math.hypot(...mo), n = d > 1e-6 ? [-mo[0] / d, -mo[1] / d] : [0, 0]; return { m, mo, vis: shown(d, m), dia: n }; },
  changed(k) { if (!this.cams) return; if (k === 'view') this.cam = this.cams[this.P.view]; if (k === 'tau' && this.touched && !live) live = 0; },
  tick(dt) { const c = this.cam; c.k = this.P.view === 0 ? .12 : this.P.view === 1 ? -.45 * Math.min(1, c.dist) : V.clamp((c.dist - 1) * .6, .05, 1); if (this.P.view === 0) { c.t.yaw = V.clamp(c.t.yaw, -.6, .6); }
    if (live) { let v = this.P.tau + dt * (Math.abs(this.P.tau) < 2.9 ? .12 : .8); if (v > 3.2) { v = 3.2; live = 0; } APP.set('tau', v); } },
  opt() { const v = this.P.view, s = this.sky(); return { taa: v === 1 ? .30 : .22, exposure: v === 0 ? 1.0 : v === 1 ? 1.5 : 1.25, bloom: v === 0 ? .08 : .11, vignette: v === 0 ? .05 : .2, punch: v === 0 ? .15 : .55 }; },
  frame(t) { const P = this.P, c = this.cam, s = this.sky(), v = P.view, k = P.tau * 60 * .95 / 6371; const w = t.w || E.canvas.width, h = t.h || E.canvas.height;
    E.draw(pr, t, { uV: v, uM: s.m, uMo: s.mo, uVis: s.vis, uDia: s.dia, uTau: P.tau, uAct: P.act, uEx: P.ex, uZ: v ? 1 : c.dist, uAsp: w / h, uPan: v ? [0, 0] : [-c.yaw * 5, c.pitch * 5], uEye: v === 2 ? c.eye : [0, 0, 0], uCam: v === 1 ? new Orbit({ yaw: c.yaw, pitch: c.pitch, dist: 1 }).mat : c.mat, uF: v === 1 ? 1.12 / c.dist : 1.6, uMoon: [.16 + k * WAY[0], .24 + k * WAY[1], P.dist / 6371 + 1] }); }
});
}
