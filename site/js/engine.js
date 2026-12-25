/* The Long Way to Your Eye: a small WebGL2 engine.
   Scenes render linear HDR light into a float buffer; this file handles targets, accumulation, bloom and tone mapping. */
"use strict";
const E = (() => {
  let gl, canvas, W = 1, H = 1, rw = 1, rh = 1, scale = 1, dead = false;
  const T = {};               // named internal targets
  let quad, frameId = 0, accumN = 0;

  /* ---------- GLSL shared by every scene ---------- */
  const COMMON = `
#define PI 3.14159265358979
#define TAU 6.28318530717959
#define sat(x) clamp(x,0.,1.)
float hash11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float hash13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 hash33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
uint pcgState;
void seed(vec2 px,float f){pcgState=uint(px.x)*1973u+uint(px.y)*9277u+uint(f)*26699u+1u;}
float rnd(){pcgState=pcgState*747796405u+2891336453u;uint w=((pcgState>>((pcgState>>28u)+4u))^pcgState)*277803737u;w=(w>>22u)^w;return float(w)/4294967296.;}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+1.),f.x),f.y);}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x),mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),mix(hash13(i+vec3(0,1,1)),hash13(i+1.),f.x),f.y),f.z);}
const mat3 M3=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fbm3(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*noise3(p);p=M3*p*2.02;a*=.5;}return s;}
const mat2 M2=mat2(.8,-.6,.6,.8);
float fbm2(vec2 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*noise2(p);p=M2*p*2.03;a*=.5;}return s;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
/* CIE 1931 colour matching: multi-lobe fit, Wyman, Sloan & Shirley 2013. l in nm. */
float cg(float x,float m,float a,float b){float t=(x-m)*(x<m?a:b);return exp(-.5*t*t);}
vec3 cie(float l){return vec3(
 .362*cg(l,442.,.0624,.0374)+1.056*cg(l,599.8,.0264,.0323)-.065*cg(l,501.1,.0490,.0382),
 .821*cg(l,568.8,.0213,.0247)+.286*cg(l,530.9,.0613,.0322),
 1.217*cg(l,437.,.0845,.0278)+.681*cg(l,459.,.0385,.0725));}
vec3 xyz2rgb(vec3 c){return mat3(3.2406,-.9689,.0557,-1.5372,1.8758,-.2040,-.4986,.0415,1.0570)*c;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
/* Planck radiance, scaled to 1 at 560 nm and 5772 K. l in nm. */
float planck(float l,float T){float x=1.4387769e7/(l*T);float x0=1.4387769e7/(560.*5772.);return pow(560./l,5.)*(exp(x0)-1.)/(exp(min(x,80.))-1.);}
uniform sampler2D uBB;
/* Blackbody: rgb chromaticity (unit luminance) from a table; brightness kept as a log so hot and cold both fit. */
vec4 bbRaw(float T){return texture(uBB,vec2((log(clamp(T,500.,60000.)/500.)/log(120.)*255.+.5)/256.,.5));}
vec3 bbCol(float T){return bbRaw(T).rgb;}
vec3 bb(float T){vec4 c=bbRaw(T);return c.rgb*exp(c.a);}
vec3 gamutFit(vec3 c){float L=max(lum(c),0.);float m=min(c.r,min(c.g,c.b));if(m<0.)c=mix(vec3(L),c,L/(L-m+1e-9));return max(c,0.);}
`;
  const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;
uniform vec2 uRes;uniform float uTime,uFrame;uniform vec2 uJit;
`;
  const VS = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;

  const progs = [];
  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s;
  }
  /* Compile a program. Fullscreen by default; pass vs for geometry. */
  function prog(fs, vs) {
    const p = gl.createProgram();
    const v = sh(gl.VERTEX_SHADER, vs ? HEAD + COMMON + vs : VS);
    const f = sh(gl.FRAGMENT_SHADER, HEAD + (vs ? '' : 'in vec2 uv;layout(location=0) out vec4 o;\n') + COMMON + fs);
    gl.attachShader(p, v); gl.attachShader(p, f);
    if (!vs) gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    const P = { p, v, f, fs, u: null, name: (new Error().stack || '').split('\n')[2] };
    progs.push(P); return P;
  }
  function finish(P) {
    if (P.u) return;
    if (!gl.getProgramParameter(P.p, gl.LINK_STATUS) && !gl.isContextLost()) {
      const log = (gl.getShaderInfoLog(P.v) || '') + (gl.getShaderInfoLog(P.f) || '') + (gl.getProgramInfoLog(P.p) || '');
      const m = /0:(\d+)/.exec(log), src = gl.getShaderSource(P.f).split('\n');
      const n = m ? +m[1] : 0;
      console.error('SHADER ' + log + '\n>> ' + src.slice(Math.max(0, n - 2), n + 1).join('\n') + '\n' + P.name);
      throw new Error('shader failed');
    }
    P.u = {};
    const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(P.p, i), nm = a.name.replace('[0]', '');
      P.u[nm] = { l: gl.getUniformLocation(P.p, a.name), t: a.type, n: a.size };
    }
  }
  function setU(P, U) {
    let unit = 0;
    for (const k in P.u) {
      const q = P.u[k]; let v = U[k];
      if (v === undefined) continue;
      switch (q.t) {
        case gl.FLOAT: q.n > 1 || v.length ? gl.uniform1fv(q.l, v) : gl.uniform1f(q.l, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(q.l, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(q.l, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(q.l, v); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(q.l, v); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(q.l, false, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(q.l, false, v); break;
        case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.t || v); gl.uniform1i(q.l, unit++); break;
        case gl.SAMPLER_3D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_3D, v.t || v); gl.uniform1i(q.l, unit++); break;
      }
    }
  }
  const FM = () => ({
    rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT],
    rg32f: [gl.RG32F, gl.RG, gl.FLOAT], r32f: [gl.R32F, gl.RED, gl.FLOAT], rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]
  });
  /* Render target; count > 1 gives several colour attachments. */
  function target(w, h, o = {}) {
    const f = FM()[o.fmt || 'rgba16f'], n = o.count || 1, t = [];
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const flt = o.nearest ? gl.NEAREST : gl.LINEAR, wr = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    for (let i = 0; i < n; i++) {
      const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texStorage2D(gl.TEXTURE_2D, o.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, f[0], w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : flt);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, flt);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0); t.push(x);
    }
    if (n > 1) gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    let depth = null;
    if (o.depth) { depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); }
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { fb, t: t[0], ts: t, w, h, mips: o.mips, depth };
  }
  function free(x) { if (!x) return; x.ts.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(x.fb); if (x.depth) gl.deleteRenderbuffer(x.depth); }
  function mips(x) { for (const t of x.ts) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); } }
  function dataTex(w, h, data, o = {}) {
    const f = FM()[o.fmt || 'rgba32f'], t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    const ty = f[2] === gl.HALF_FLOAT ? gl.FLOAT : f[2];
    gl.texImage2D(gl.TEXTURE_2D, 0, f[0], w, h, 0, f[1], ty, data);
    const flt = o.linear && (canLin || f[2] === gl.HALF_FLOAT) ? gl.LINEAR : gl.NEAREST, wr = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, flt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, flt);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    return { t, ts: [t], w, h, upd(d) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, f[1], ty, d); } };
  }
  let canLin = false;
  /* Fullscreen pass */
  function draw(P, tgt, U = {}, blend) {
    finish(P);
    gl.bindFramebuffer(gl.FRAMEBUFFER, tgt ? tgt.fb : null);
    const w = tgt ? tgt.w : canvas.width, h = tgt ? tgt.h : canvas.height;
    gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST);
    if (blend) { gl.enable(gl.BLEND); gl.blendFunc(blend[0], blend[1]); } else gl.disable(gl.BLEND);
    gl.useProgram(P.p); gl.bindVertexArray(quad);
    setU(P, { uRes: [w, h], uTime: clock.t, uFrame: frameId, uJit: jit, uBB: bbTex, ...U });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const clock = { t: 0, dt: 0 };
  let jit = [0, 0];
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

  let pAcc, pDown, pUp, pFinal, pCopy;
  function init(c) {
    canvas = c;
    gl = c.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) return false;
    canLin = !!gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
    quad = gl.createVertexArray(); gl.bindVertexArray(quad);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; });
    c.addEventListener('webglcontextrestored', () => location.reload());
    pCopy = prog(`uniform sampler2D a;void main(){o=texture(a,uv);}`);
    pAcc = prog(`uniform sampler2D cur,old;uniform float k;void main(){vec4 c=texelFetch(cur,ivec2(gl_FragCoord.xy),0);
      if(any(isnan(c))||any(isinf(c)))c=vec4(0,0,0,1);c=min(c,vec4(6e4));o=mix(texelFetch(old,ivec2(gl_FragCoord.xy),0),c,k);}`);
    pDown = prog(`uniform sampler2D a;uniform vec2 px;uniform float first;
      vec3 s(vec2 d){vec3 c=min(texture(a,uv+d*px).rgb,vec3(4e3));return first>.5?c/(1.+lum(c)*.02):c;}
      void main(){vec3 c=s(vec2(0))*.125;
      c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;
      c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;
      c+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125;o=vec4(max(c,0.),1);}`);
    pUp = prog(`uniform sampler2D a;uniform vec2 px;uniform float g;void main(){vec3 c=texture(a,uv).rgb*4.;
      c+=2.*(texture(a,uv+vec2(px.x,0)).rgb+texture(a,uv-vec2(px.x,0)).rgb+texture(a,uv+vec2(0,px.y)).rgb+texture(a,uv-vec2(0,px.y)).rgb);
      c+=texture(a,uv+px).rgb+texture(a,uv-px).rgb+texture(a,uv+px*vec2(1,-1)).rgb+texture(a,uv+px*vec2(-1,1)).rgb;o=vec4(c/16.*g,1);}`);
    /* AgX-style display transform (Sobotka; polynomial fit by Wrensch) */
    pFinal = prog(`uniform sampler2D a,b;uniform float ex,bloom,fade,vig,punch;uniform vec2 src;
      vec3 agx(vec3 v){v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v;
        v=clamp((log2(max(v,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);vec3 x2=v*v,x4=x2*x2;
        v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
        float l=lum(v);v=pow(max(v,0.),vec3(mix(1.,1.28,punch)));v=l+(v-l)*mix(1.,1.32,punch);
        v=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v;
        return clamp(v,0.,1.);}
      vec3 cub(vec2 q){vec2 t=q*src-.5,f=fract(t);t=floor(t);vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);
        vec2 w=w1+w2,p0=(t-.5)/src,p3=(t+2.5)/src,p1=(t+.5+w2/w)/src;
        vec3 mid=texture(a,p1).rgb,n=texture(a,vec2(p1.x,p0.y)).rgb,l=texture(a,vec2(p0.x,p1.y)).rgb,e=texture(a,vec2(p3.x,p1.y)).rgb,u=texture(a,vec2(p1.x,p3.y)).rgb;
        vec3 c=n*w.x*w0.y+l*w0.x*w.y+mid*w.x*w.y+e*w3.x*w.y+u*w.x*w3.y;
        float s=w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y;c/=s;/* no overshoot at bright edges */return clamp(c,min(mid,texture(a,q).rgb),max(mid,texture(a,q).rgb)+.04*mid);}
      void main(){vec3 c=cub(uv);c=mix(c,texture(b,uv).rgb,bloom)*ex;
        vec2 q=uv-.5;c*=1.-vig*smoothstep(.2,1.,length(q)*1.35);c=agx(c)*1.;
        c+=(hash12(gl_FragCoord.xy+fract(uTime)*61.)-.5)/180.;o=vec4(c*fade,1);}`);
    { const d = new Float32Array(256 * 4), y0 = PH.blackXYZ(5772)[1];
      for (let i = 0; i < 256; i++) { const Tk = 500 * Math.pow(120, i / 255), x = PH.blackXYZ(Tk), c = PH.fit(PH.xyz2rgb(x.map(v => v / x[1]))); d.set([...c, Math.log(x[1] / y0)], i * 4); }
      bbTex = dataTex(256, 1, new Float32Array(d), { fmt: 'rgba16f', linear: true }); }
    return true;
  }
  let bbTex;
  function alloc() {
    for (const k in T) { free(T[k]); delete T[k]; }
    T.cur = target(rw, rh); T.a = target(rw, rh, { fmt: 'rgba16f' }); T.b = target(rw, rh, { fmt: 'rgba16f' });
    let w = rw, h = rh, i = 0;
    while (Math.min(w, h) > 12 && i < 7) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); T['d' + i] = target(w, h); T['u' + i] = target(w, h); i++; }
    T.n = { ts: [], fb: null, n: i }; accumN = 0;
  }
  /* Size the canvas. s is the internal render scale. */
  function resize(cssW, cssH, dpr, s) {
    const w = Math.max(2, Math.round(cssW * dpr)), h = Math.max(2, Math.round(cssH * dpr));
    const a = Math.max(2, Math.round(w * s)), b = Math.max(2, Math.round(h * s));
    if (w === W && h === H && a === rw && b === rh && T.cur) return false;
    canvas.width = W = w; canvas.height = H = h; rw = a; rh = b; scale = s; alloc(); return true;
  }
  /* One frame. scene.frame(target) must fill the target with linear HDR light.
     opt.still: progressive accumulation; opt.taa: mix factor for moving scenes. */
  function render(scene, opt) {
    if (dead) return; frameId++;
    if (opt.reset) accumN = 0;
    const k = opt.still ? 1 / (accumN + 1) : (accumN === 0 ? 1 : opt.taa || 1);
    const i = opt.still ? accumN : frameId;
    jit = (opt.still || opt.taa) ? [halton(i % 256 + 1, 2) - .5, halton(i % 256 + 1, 3) - .5] : [0, 0];
    if (!(opt.still && accumN >= (opt.maxAcc || 256))) {
      scene.frame(T.cur);
      draw(pAcc, T.b, { cur: T.cur, old: T.a, k });
      const t = T.a; T.a = T.b; T.b = t; accumN++;
    }
    const n = T.n.n; let src = T.a;
    for (let j = 0; j < n; j++) { draw(pDown, T['d' + j], { a: src, px: [1 / src.w, 1 / src.h], first: j === 0 ? 1 : 0 }); src = T['d' + j]; }
    /* widening tent filters, energy kept constant */
    for (let j = n - 2; j >= 0; j--) {
      draw(pCopy, T['u' + j], { a: T['d' + j] });
      const s = j === n - 2 ? T['d' + (j + 1)] : T['u' + (j + 1)];
      gl.blendColor(.58, .58, .58, .58);
      draw(pUp, T['u' + j], { a: s, px: [1 / s.w, 1 / s.h], g: 1 }, [gl.CONSTANT_COLOR, gl.ONE_MINUS_CONSTANT_COLOR]);
    }
    draw(pFinal, null, { a: T.a, b: T.u0, ex: opt.exposure || 1, bloom: opt.bloom ?? .06, fade: opt.fade ?? 1, vig: opt.vignette ?? .25, punch: opt.punch ?? .7, src: [rw, rh] });
  }
  return { init, prog, finish, draw, setU, target, free, mips, dataTex, resize, render, clock, halton,
    get gl() { return gl; }, get w() { return rw; }, get h() { return rh; }, get frameId() { return frameId; }, get accum() { return accumN; }, reset() { accumN = 0; }, get jit() { return jit; }, get dead() { return dead; } };
})();

/* Small vector helpers and an orbit camera shared by the scenes */
const V = {
  sub: (a, b) => a.map((x, i) => x - b[i]), add: (a, b) => a.map((x, i) => x + b[i]), mul: (a, s) => a.map(x => x * s),
  dot: (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), len: a => Math.hypot(...a), norm: a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); },
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  clamp: (x, a, b) => Math.min(b, Math.max(a, x)), mix: (a, b, t) => a + (b - a) * t
};
/* Column basis: right, up, back. Use as d = uCam * normalize(vec3(p.xy, -focal)). */
function lookAt(eye, at, up = [0, 1, 0]) {
  const z = V.norm(V.sub(eye, at)), x = V.norm(V.cross(up, z)), y = V.cross(z, x);
  return new Float32Array([...x, ...y, ...z]);
}
class Orbit {
  constructor(o) { Object.assign(this, { yaw: 0, pitch: .2, dist: 5, min: 1, max: 100, pmin: -1.5, pmax: 1.5, at: [0, 0, 0] }, o); this.t = { yaw: this.yaw, pitch: this.pitch, dist: this.dist }; this.home = { ...this.t }; }
  drag(dx, dy) { this.t.yaw -= dx * .005 * (this.k || 1); this.t.pitch = V.clamp(this.t.pitch + dy * .005 * (this.k || 1), this.pmin, this.pmax); }
  zoom(f) { this.t.dist = V.clamp(this.t.dist * f, this.min, this.max); }
  /* returns true while still moving */
  step(dt) { const k = 1 - Math.exp(-dt * 9); let m = 0; for (const q of ['yaw', 'pitch', 'dist']) { const d = this.t[q] - this[q]; if (Math.abs(d) > 1e-4 * Math.max(1, Math.abs(this[q]))) { this[q] += d * k; m = 1; } } return !!m; }
  get eye() { const c = Math.cos(this.pitch); return V.add(this.at, V.mul([Math.sin(this.yaw) * c, Math.sin(this.pitch), Math.cos(this.yaw) * c], this.dist)); }
  get mat() { return lookAt(this.eye, this.at); }
}
