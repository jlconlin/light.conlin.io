"use strict";
{
const $ = s => document.querySelector(s), app = $('#app'), cv = $('#view'), stage = $('#stage');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let cur = null, last = 0, scale = 1, slow = 0, fast = 0, heavy = 0, fade = 0, dirty = true, paused = false, tour = null, frames = 0;
const store = { get(k) { try { return JSON.parse(localStorage.getItem('eye.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('eye.' + k, JSON.stringify(v)); } catch {} } };
const done = new Set(store.get('done') || []);
const fmtP = (p, v) => p.fmt ? p.fmt(v) : v.toFixed(p.dp ?? 0) + (p.unit ? ' ' + p.unit : '');
const toS = (p, v) => p.to ? p.to(v) : p.log ? Math.log(v / p.min) / Math.log(p.max / p.min) * 1000 : (v - p.min) / (p.max - p.min) * 1000;
const fromS = (p, s) => { if (p.from) return p.from(s); s /= 1000; const v = p.log ? p.min * Math.pow(p.max / p.min, s) : p.min + (p.max - p.min) * s; return p.step ? Math.round(v / p.step) * p.step : v; };

function build(c) {
  const i = CH.indexOf(c);
  $('#words').innerHTML = `
  <p class="where">${c.where}</p><h1>${c.title}</h1><div class="lead">${c.lead.map(x => `<p>${x}</p>`).join('')}</div>
  <div id="ctls">${(c.params || []).map(p => `<div class="ctl" id="c-${p.k}"><label for="p-${p.k}">${p.label}</label><output for="p-${p.k}" id="o-${p.k}"></output><input id="p-${p.k}" type="range" min="0" max="1000" step="any" class="${p.spec ? 'spec' : ''}"></div>`).join('')}</div>
  ${c.picks ? `<div class="pick" role="group" aria-label="${c.picksLabel || 'Presets'}">${c.picks.map((q, j) => `<button data-pick="${j}" aria-pressed="false">${q.label}</button>`).join('')}</div>` : ''}
  ${c.fig ? `<canvas id="fig" role="img" aria-label="${c.fig.alt}" style="height:${c.fig.h}px"></canvas>` : ''}
  <dl class="read">${(c.read ? c.read() : []).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
  ${c.quest ? `<div class="try"><h2>Try this</h2><p>${c.quest.ask}</p><p class="win" ${done.has(c.id) ? '' : 'hidden'}>${c.quest.win}</p></div>` : ''}
  <h2>The law at work</h2><div class="law"><div class="eq">${c.law.eq}</div><p>${c.law.say}</p></div>
  <details><summary>How this picture is made, and where it cheats</summary><div class="deep">${c.deep.map(x => `<p>${x}</p>`).join('')}</div></details>
  <div class="step">${i ? '<button data-go="-1">Back</button>' : ''}${i < CH.length - 1 ? `<button class="next" data-go="1">${c.next}</button>` : '<button class="next" data-go="0">Start again at the Sun</button>'}</div>`;
  $('#panel').scrollTop = 0;
  for (const p of c.params || []) {
    const el = $('#p-' + p.k);
    el.addEventListener('input', () => { c.P[p.k] = fromS(p, +el.value); show(p); touch(p.k); marks(); });
    el.addEventListener('dblclick', () => { set(p.k, p.v); });
    show(p, true);
  }
  marks();
}
function show(p, move) { const el = $('#p-' + p.k); if (!el) return; const s = toS(p, cur.P[p.k]); if (move) el.value = s; el.style.setProperty('--f', s / 10 + '%'); const t = fmtP(p, cur.P[p.k]); $('#o-' + p.k).textContent = t; el.setAttribute('aria-valuetext', t); }
function set(k, v) { cur.P[k] = v; const p = (cur.params || []).find(q => q.k === k); if (p) show(p, true); touch(k); if (!tour) marks(); }
function touch(k) { if (tour && k === 'v') marks(); dirty = true; cur.changed && cur.changed(k); }
function marks() { for (const p of cur.params || []) if (p.when) $('#c-' + p.k).hidden = !p.when(cur.P); if (!cur.picks) return; document.querySelectorAll('[data-pick]').forEach((b, j) => { const s = cur.picks[j].set; b.setAttribute('aria-pressed', !!s && Object.keys(s).every(k => Math.abs(cur.P[k] - s[k]) < 1e-6 * Math.max(1, Math.abs(s[k])))); }); }
function reads() { if (!cur.read) return; const r = cur.read(), d = document.querySelectorAll('.read dd'), t = document.querySelectorAll('.read dt'); r.forEach((x, i) => { if (t[i] && t[i].textContent !== x[0]) t[i].textContent = x[0]; if (d[i] && d[i].textContent !== String(x[1])) d[i].textContent = x[1]; }); }
function fig() {
  const f = $('#fig'); if (!f || !f.clientWidth) return; const d = Math.min(devicePixelRatio || 1, 2), w = f.clientWidth, h = f.clientHeight;
  if (f.width !== Math.round(w * d)) { f.width = Math.round(w * d); f.height = Math.round(h * d); }
  const x = f.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); x.font = '13px "Instrument Sans",system-ui,sans-serif'; x.fillStyle = '#b9afa3'; x.strokeStyle = '#ffffff40'; x.lineWidth = 1; x.lineJoin = 'round'; cur.fig.draw(x, w, h, cur.accent);
}
function check() {
  if (!cur.quest || done.has(cur.id) || tour || !cur.touched) return;
  if (cur.quest.test()) { done.add(cur.id); store.set('done', [...done]); const w = $('.win'); if (w) w.hidden = false; nav(); window.Sound && Sound.chime(); }
}
function nav() {
  const i = CH.indexOf(cur);
  $('#ray').innerHTML = CH.map((c, j) => `<button data-ch="${j}" ${c === cur ? 'aria-current="step"' : ''} class="${done.has(c.id) ? 'done' : ''}" aria-label="${c.nav}${done.has(c.id) ? ', experiment solved' : ''}">${c.nav}</button>`).join('');
  requestAnimationFrame(() => $('#ray').style.setProperty('--at', (i + .5) / CH.length));
}
function ready(c) {
  if (c.on) return;
  c.P = c.P || {}; for (const p of c.params || []) c.P[p.k] ??= p.v; for (const k in c.state || {}) c.P[k] ??= c.state[k];
  c.init && c.init(); c.on = true;
}
function go(i, push = true) {
  const c = CH[V.clamp(i, 0, CH.length - 1)]; if (c === cur) return;
  $('#wait').classList.add('on');
  const jump = () => {
    if (cur && cur.leave) cur.leave();
    cur = c;
    document.documentElement.style.setProperty('--bg', c.tone); document.documentElement.style.setProperty('--acc', c.accent);
    try { ready(c); } catch (e) { console.error(e); }
    /* on a narrow stage, start a globe further back so all of it shows */
    if (c.fit && c.cam && !c.fitted) { c.fitted = 1; const r = stage.getBoundingClientRect(), k = V.clamp(c.fit * r.height / Math.max(r.width, 1), 1, 1.7); c.cam.t.dist = c.cam.dist = Math.min(c.cam.max, c.cam.dist * k); }
    build(c); nav(); scale = c.sc || c.scale || 1; size(); E.reset(); dirty = true; fade = 0; frames = 0; slow = fast = heavy = 0;
    c.enter && c.enter(); const h = $('#hint'); h.textContent = c.hint || 'Drag to look around, scroll to zoom'; h.style.opacity = 1; setTimeout(() => h.style.opacity = 0, 6000);
    if (push) try { history.replaceState(null, '', '#' + c.id); } catch { location.hash = c.id; }
    window.Sound && Sound.scene(c.id);
    $('#caption').classList.remove('on');
  };
  /* two frames so the veil paints before shaders compile */
  requestAnimationFrame(() => setTimeout(jump, cur ? 380 : 30));
}
function size() {
  const r = stage.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  /* cap output pixels so big Retina windows stay smooth */
  const cap = Math.min(1, Math.sqrt(3.2e6 / (r.width * r.height * dpr * dpr)));
  if (E.resize(r.width, r.height, dpr * cap, scale)) { dirty = true; cur && cur.resize && cur.resize(E.w, E.h); }
}
function loop(now) {
  requestAnimationFrame(loop);
  if (!cur || !cur.on || paused || document.hidden) { last = now; return; }
  const raw = now - last, dt = Math.min(.05, raw / 1000); last = now;
  if (raw < 4) return;
  E.clock.dt = dt; E.clock.t += dt;
  size();
  const moved = cur.cam && cur.cam.step(dt);
  if (tour) tour.step(dt * (APP.warp || 1));
  cur.tick && cur.tick(dt);
  const o = cur.opt ? cur.opt() : {};
  fade = Math.min(1, fade + dt * 1.4);
  E.render(cur, { ...o, fade: fade * fade * (3 - 2 * fade), reset: moved || dirty });
  dirty = false; frames++;
  if (frames === 2) $('#wait').classList.remove('on');
  /* adaptive resolution for animated scenes */
  if (frames > 6 && !cur.fixed && !(o.still && E.accum > 40)) {
    const top = cur.scale || 1;
    if (raw > 27) { slow++; heavy += raw; fast = 0; } else { fast++; if (slow && fast % 3 === 0) { slow = Math.max(0, slow - 1); heavy *= .8; } }
    /* very slow frames count for more, so a weak GPU recovers within a second */
    if ((slow > 12 || heavy > 700 && slow > 2) && scale > .3) { scale = Math.max(.3, scale * V.clamp(Math.sqrt(19 / (heavy / slow)), .5, .92)); cur.sc = scale; slow = heavy = 0; cur.hold = (cur.hold || 0) + 1; }
    else if (fast > 260 && raw < 18.5 && scale < top && (cur.hold || 0) < 3) { scale = Math.min(top, scale * 1.1); cur.sc = scale; fast = 0; }
  }
  if (cur.fig && frames % 3 === 0) fig();
  if (frames % 6 === 0) { reads(); check(); }
}
/* input */
{
  const pts = new Map(); let pinch = 0, travelled = 0;
  cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); travelled = 0; try { cv.setPointerCapture(e.pointerId); } catch {} if (cur.down) { cur.touched = true; if (cur.down(...rel(e))) dirty = true; } });
  const rel = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, r.width / r.height]; };
  cv.addEventListener('pointermove', e => {
    if (cur && cur.hover) cur.hover(...rel(e));
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; travelled += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) { if (cur.move) { if (cur.move(...rel(e), dx, dy)) dirty = true; } else if (cur.cam) cur.cam.drag(dx, dy); cur.touched = true; }
    else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; }
  });
  const up = e => { if (pts.delete(e.pointerId) && travelled < 6 && cur.tap) { cur.touched = true; cur.tap(...rel(e)); } pinch = 0; cur.up && cur.up(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const zoom = f => { cur.touched = true; if (cur.zoom) cur.zoom(f); else if (cur.cam) cur.cam.zoom(f); };
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(V.clamp(e.deltaY, -80, 80) * .0022)); }, { passive: false });
  addEventListener('keydown', e => {
    if (e.target.matches('input') || e.metaKey || e.ctrlKey) return;
    const m = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (m && e.target === cv) { e.preventDefault(); cur.touched = true; cur.move ? cur.move(0, 0, 1, ...m) : cur.cam && cur.cam.drag(...m); }
    else if (e.key === '+' || e.key === '=') zoom(.9); else if (e.key === '-') zoom(1.1);
    else if (e.key === 'h') words(); else if (e.key === 'n') go(CH.indexOf(cur) + 1); else if (e.key === 'b') go(CH.indexOf(cur) - 1);
    else if (e.key === 'Escape' && tour) stop();
  });
}
function words(on) { const b = app.classList.toggle('bare', on === undefined ? undefined : !on); $('#bWords').setAttribute('aria-pressed', !b); }
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ch) { stop(); go(+b.dataset.ch); }
  else if (b.dataset.go) { stop(); go(b.dataset.go === '0' ? 0 : CH.indexOf(cur) + +b.dataset.go); }
  else if (b.dataset.pick) { const q = cur.picks[+b.dataset.pick]; cur.touched = true; if (q.run) q.run(); for (const k in q.set || {}) set(k, q.set[k]); dirty = true; marks(); }
  else if (b.id === 'bWords') words(); else if (b.id === 'bTour') tour ? stop() : play();
  else if (b.id === 'bSound') { const on = Sound.toggle(); b.setAttribute('aria-pressed', on); if (on) Sound.scene(cur.id); }
});
document.addEventListener('input', () => { if (cur) cur.touched = true; });
/* the guided journey: each chapter supplies lines and a script that moves its own controls */
function play() {
  $('#bTour').setAttribute('aria-pressed', true); $('#bTour').textContent = 'Stop'; words(false);
  let t = 0, line = -1, ch = null; const cap = $('#caption');
  tour = { step(dt) {
    if (ch !== cur) { ch = cur; t = 0; line = -1; cur.P0 = { ...cur.P }; }
    t += dt; const L = cur.tour.lines, D = cur.tour.each || 8, i = Math.floor((t - 1) / D);
    if (i !== line && i >= 0) { line = i; cap.classList.remove('on'); if (i < L.length) setTimeout(() => { if (tour) { cap.textContent = L[i]; cap.classList.add('on'); } }, 500);
      else if (cur !== CH[CH.length - 1]) { t = -1e9; go(CH.indexOf(cur) + 1); } else { stop(); } }
    if (cur && ch === cur && t > 0 && !calm) cur.tour.run && cur.tour.run(V.clamp(t / (L.length * D), 0, 1), dt, set);
  } };
  go(0);
}
function stop() { if (!tour) return; tour = null; $('#bTour').setAttribute('aria-pressed', false); $('#bTour').textContent = 'Play the journey'; $('#caption').classList.remove('on'); words(true); marks(); }
addEventListener('hashchange', () => { const i = CH.findIndex(c => '#' + c.id === location.hash); if (i >= 0) go(i, false); });
window.APP = { go, set, get cur() { return cur; }, get scale() { return scale; }, touch: () => { dirty = true; }, get frames() { return frames; }, get tour() { return !!tour; }, play: () => play(), check: () => check(), get done() { return [...done]; }, set paused(v) { paused = v; } };
let ok = false; try { ok = E.init(cv); } catch (e) { console.error(e); }
if (!ok) { app.hidden = true; $('#fail').hidden = false; }
else { const i = CH.findIndex(c => '#' + c.id === location.hash); go(i < 0 ? 0 : i, i >= 0); requestAnimationFrame(loop); }
}
