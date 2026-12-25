// node tools/shot.mjs out.png [--url file] [--hash id] [--size 1280x800] [--wait ms] [--js "code"] [--steps "js1|||js2"] [--dpr 1] [--mobile]
import {spawn} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const a=process.argv.slice(2),out=a[0];const g=(k,d)=>{const i=a.indexOf('--'+k);return i<0?d:a[i+1]};
const [w,h]=g('size','1280x800').split('x').map(Number);const port=9300+Math.floor(Math.random()*600);
const prof=fs.mkdtempSync(path.join(process.env.TMPDIR||os.tmpdir(),'cshot-'));
const url='file://'+encodeURI(path.resolve(g('url','site/index.html')))+(g('hash')?'#'+g('hash'):'');
let up=false;try{up=(await fetch('http://127.0.0.1:9333/json/version')).ok}catch{}
const P=up?9333:port;let tid;const c=up?{kill(){}}:spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new',`--remote-debugging-port=${port}`,`--user-data-dir=${prof}`,'--no-first-run','--no-default-browser-check','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--allow-file-access-from-files','--hide-scrollbars','--mute-audio',`--window-size=${w},${h}`,'about:blank'],{stdio:'ignore'});
const sleep=t=>new Promise(r=>setTimeout(r,t));let ws,id=0;const pend={};const logs=[];
setTimeout(()=>{console.log('DEADLINE');console.log([...new Set(logs)].slice(0,15).join('\n'));bye(2)},+g('max','50000')).unref?.();
const bye=async code=>{if(tid)try{await fetch(`http://127.0.0.1:${P}/json/close/${tid}`)}catch{};if(up)process.exit(code);try{c.kill()}catch{};setTimeout(()=>{try{fs.rmSync(prof,{recursive:true,force:true})}catch{};process.exit(code)},400)};
try{let t;if(up){t=await (await fetch(`http://127.0.0.1:${P}/json/new?about:blank`,{method:'PUT'})).json();tid=t.id}else for(let i=0;i<60;i++){try{t=(await (await fetch(`http://127.0.0.1:${P}/json`)).json()).find(x=>x.type==='page');if(t)break}catch{}await sleep(150)}
ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}
 else if(d.method==='Runtime.consoleAPICalled')logs.push(d.params.type+': '+d.params.args.map(x=>x.value??x.description).join(' '));
 else if(d.method==='Runtime.exceptionThrown')logs.push('EXC: '+(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text))};
const S=(method,params={})=>new Promise(r=>{pend[++id]=r;ws.send(JSON.stringify({id,method,params}))});
const ev=async s=>{const r=await S('Runtime.evaluate',{expression:s,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)logs.push('EVAL: '+(r.result.exceptionDetails.exception?.description||'err'));return r.result.result?.value};
await S('Runtime.enable');await S('Page.enable');
await S('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:+g('dpr','1'),mobile:a.includes('--mobile')});
if(a.includes('--mobile'))await S('Emulation.setTouchEmulationEnabled',{enabled:true});
await S('Page.navigate',{url});{const t0=Date.now();while(Date.now()-t0<+g('load','8000')){await sleep(60);if(logs.some(l=>/SHADER|EXC/.test(l)))throw Error('stopped at first page error');if(await ev('!!(window.APP&&APP.cur&&APP.frames>42)'))break}}
if(a.includes('--bare'))await ev("document.querySelector('#app').classList.add('bare')");
const steps=(g('steps')||g('js')||'').split('|||');let n=0;
for(const s of steps){if(s.trim()){const v=await ev(s);if(v!==undefined)console.log('=>',typeof v==='object'?JSON.stringify(v):v)}
 {if(s.includes('APP.go')){await sleep(420);const t1=Date.now();while(Date.now()-t1<6000&&!(await ev('APP.frames>30')))await sleep(60)}const f0=await ev('window.APP?APP.frames:0'),t0=Date.now(),need=+g('frames','45');while(Date.now()-t0<+g('wait','4000')){await sleep(60);if(logs.some(l=>/SHADER|EXC/.test(l)))throw Error('stopped at first page error');if((await ev('window.APP?APP.frames:0'))-f0>=need)break}}const r=await S('Page.captureScreenshot',{format:'png'});
 const f=steps.length>1?out.replace('.png',`-${n}.png`):out;fs.writeFileSync(f,Buffer.from(r.result.data,'base64'));n++;(globalThis.imgs||=[]).push(r.result.data)}
if(steps.length>1){const c=steps.length>4?3:2,iw=Math.round(1500/c);await S('Emulation.setDeviceMetricsOverride',{width:iw*c,height:Math.ceil(iw*h/w)*Math.ceil(steps.length/c),deviceScaleFactor:1,mobile:false});await S('Page.navigate',{url:'about:blank'});await sleep(150);await ev(`document.body.style.cssText='margin:0;display:flex;flex-wrap:wrap;background:#000';document.body.innerHTML=${JSON.stringify(imgs.map(d=>`<img style="width:${iw}px;display:block" src="data:image/png;base64,${d}">`).join(''))};Promise.all([...document.images].map(i=>i.decode()))`);const r=await S('Page.captureScreenshot',{format:'png'});fs.writeFileSync(out,Buffer.from(r.result.data,'base64'))}
}catch(e){logs.push('HARNESS '+e.message)}
if(logs.length)console.log([...new Set(logs)].slice(0,25).join('\n'));bye(0);
