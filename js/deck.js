/* deck.js: the shared scene-deck engine of the round-five deanthoneeking.com mocks.
   The page never scrolls: every scene fills the screen and the deck holds one number, pos (0 = the first
   scene, N-1 the last; a scene with data-steps="4" takes four places). Wheel, trackpad and touch scrub pos,
   and the screen transforms with it; it snaps on release or past halfway. Keys and the rail play a whole
   transition (700 ms, the emphasized curve, a small anticipation dip first). Each scene gets --in (0 to 1
   as it arrives) and --out (0 to 1 as it leaves); CSS stages the copy off those two numbers and the
   transitions below drive the effects (.claude/skills/motion-craft/effects/<slug>.md, adapted; gl.js inlined).
   Reduced motion: the same scenes as a plain scroll-snapped page, every effect on its still version. */
(() => {
'use strict';
const html = document.documentElement;
const S = window.STYLE || {};
const SITE = window.SITE || { projects: [] };
const mq = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => html.dataset.motion === 'reduce';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const cssv = (n, el = html) => getComputedStyle(el).getPropertyValue(n).trim();
const pad2 = (n) => String(n).padStart(2, '0');
const debounce = (f, ms = 160) => { let t = 0; return () => { clearTimeout(t); t = setTimeout(f, ms); }; };
function rgb(css) {
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#000'; x.fillStyle = css; x.fillRect(0, 0, 1, 1);
  const d = x.getImageData(0, 0, 1, 1).data;
  return [d[0] / 255, d[1] / 255, d[2] / 255];
}
// cubic-bezier as a function of x, for the tweens (Newton steps, then bisection)
function bez(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = (t) => ((ax * t + bx) * t + cx) * t, Y = (t) => ((ay * t + by) * t + cy) * t, dX = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const e = X(t) - x, d = dX(t); if (Math.abs(e) < 1e-5 || Math.abs(d) < 1e-6) break; t -= e / d; }
    let lo = 0, hi = 1; t = clamp(t);
    for (let i = 0; i < 20 && Math.abs(X(t) - x) > 1e-5; i++) { if (X(t) < x) lo = t; else hi = t; t = (lo + hi) / 2; }
    return Y(t);
  };
}
const EMPH = bez(0.2, 0, 0, 1);          // --ease-out: M3 emphasized
const DECEL = bez(0.05, 0.7, 0.1, 1);    // --ease-decel: arrivals and snaps
// anticipation: a 4% dip the wrong way over the first 12%, then the emphasized curve
const ANTIC = (u) => (u < 0.12 ? -0.04 * Math.sin(Math.PI * u / 0.12) : EMPH((u - 0.12) / 0.88));
window.ENGINE = { rgb, clamp, sstep };

/* ---------- the motion setting: system first, the page toggle overrides ---------- */
let forced = null;
const toggles = $$('[data-motion-toggle]');
function applyMotion() {
  const red = forced === null ? mq.matches : forced;
  html.dataset.motion = red ? 'reduce' : 'full';
  toggles.forEach((b) => { b.setAttribute('aria-pressed', String(red)); const o = b.querySelector('b'); if (o) o.textContent = red ? 'on' : 'off'; });
  dispatchEvent(new Event('motionchange'));
}
toggles.forEach((b) => b.addEventListener('click', () => { forced = !reduced(); applyMotion(); }));
mq.addEventListener('change', () => { forced = null; applyMotion(); });
applyMotion();

/* ---------- GL: effects/gl.js, inlined ---------- */
const GL = {
  QUAD: 'attribute vec2 a_pos; varying vec2 v_uv; void main(){ v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }',
  ctx(c, alpha) { try { return c.getContext('webgl', { alpha, antialias: false, premultipliedAlpha: true }) || null; } catch { return null; } },
  prog(gl, v, f) {
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('program: ' + gl.getProgramInfoLog(p));
    return p;
  },
  quad(gl, p) {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(p, 'a_pos');
    return () => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  },
  tex(gl, src, t) {
    t = t || gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  },
  dpr: () => Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.5 : 2),
  fit(c, gl) {
    const r = GL.dpr();
    const w = Math.max(1, Math.round(c.clientWidth * r)), h = Math.max(1, Math.round(c.clientHeight * r));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    gl.viewport(0, 0, w, h);
  },
};

/* ---------- posters: one painted canvas per project, shared by the reel, the tiles and the pages ---------- */
const PW = 1200, PH = 900;
const posters = {};
const fontsReady = document.fonts.ready;
const postersReady = fontsReady.then(() => {
  for (const p of SITE.projects) {
    const c = document.createElement('canvas'); c.width = PW; c.height = PH;
    S.poster(c.getContext('2d'), PW, PH, p);
    posters[p.slug] = c;
  }
  const urls = {};
  for (const img of $$('img[data-poster]')) {
    const k = img.dataset.poster;
    urls[k] = urls[k] || posters[k].toDataURL('image/jpeg', 0.9);
    img.src = urls[k];
  }
  return posters;
});

/* ---------- fit: a [data-fit] line spans its box (capped by data-max) ---------- */
function fitAll() {
  $$('[data-fit]').forEach((el) => {
    const box = el.closest('[data-fitbox]') || el.parentElement;
    if (!box.clientWidth) return;
    el.style.fontSize = '100px';
    const w = el.getBoundingClientRect().width || 1;
    const maxH = +el.dataset.maxh ? +el.dataset.maxh * innerHeight / 100 : 1e4;
    const fs = 100 * box.clientWidth * (+el.dataset.fit || 1) / w;
    el.style.fontSize = Math.min(fs, +el.dataset.max || 1e4, maxH).toFixed(1) + 'px';
  });
  $$('[data-fit-same]').forEach((el) => { const src = el.parentElement.querySelector(el.dataset.fitSame); if (src) el.style.fontSize = src.style.fontSize; });
}

/* ---------- pointer depth: one lerped pointer for every [data-z] layer (depth-parallax, layer form) ---------- */
const ptr = { x: 0, y: 0, tx: 0, ty: 0, raf: 0, last: 0 };
function ptrFrame(t) {
  ptr.raf = 0;
  const dt = Math.min(0.1, (t - (ptr.last || t)) / 1000); ptr.last = t;
  const k = 1 - Math.exp(-7 * dt);
  ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k;
  html.style.setProperty('--mx', ptr.x.toFixed(4)); html.style.setProperty('--my', ptr.y.toFixed(4));
  if (Math.abs(ptr.tx - ptr.x) + Math.abs(ptr.ty - ptr.y) > 0.001) ptr.raf = requestAnimationFrame(ptrFrame); else ptr.last = 0;
}
const ptrAim = (x, y) => { ptr.tx = reduced() ? 0 : x; ptr.ty = reduced() ? 0 : y; if (!ptr.raf) ptr.raf = requestAnimationFrame(ptrFrame); };
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') ptrAim(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }, { passive: true });
document.addEventListener('pointerleave', () => ptrAim(0, 0));
addEventListener('motionchange', () => ptrAim(0, 0));
$$('[data-z]').forEach((el) => el.style.setProperty('--dz', el.dataset.z));

/* ---------- scene visibility, for the effects that run their own loops ---------- */
const seen = (root) => {
  const v = root.closest('[data-view]'); if (v && v.hidden) return false;
  const s = root.closest('.scene'); if (!s) return true;
  return reduced() ? s.dataset.near === '1' : s.dataset.vis === '1';
};
const visBus = new Set();
const visChanged = () => visBus.forEach((f) => f());

/* ================= the deck ================= */
const views = $$('[data-view]');
const decks = new Map();
let deck = null;
const live = $('#deck-live');
const railList = $('.rail ol'), countNow = $('.count b'), countAll = $('.count i'), prog = $('.prog i');
const slate = $('.slate'), hint = $('.hint');

class Deck {
  constructor(view) {
    this.view = view;
    this.scenes = $$(':scope > .scene', view);
    this.stops = [];
    this.scenes.forEach((s, k) => {
      const n = +s.dataset.steps || 1;
      s._k = k; s._a = this.stops.length; s._b = s._a + n - 1; s._v = {};
      for (let i = 0; i < n; i++) this.stops.push(s);
      s.tabIndex = -1;
      s.style.zIndex = String(k + 1);
    });
    this.N = this.stops.length;
    this.pos = 0; this.tw = null; this.scrub = null; this.raf = 0; this.last = 0; this.cur = null; this.said = null;
    this.hooks = [];
  }
  scene(p = this.pos) { return this.stops[clamp(Math.round(p), 0, this.N - 1)]; }
  put(s, k, v) { const r = Math.round(v * 1e4) / 1e4; if (s._v[k] !== r) { s._v[k] = r; s.style.setProperty(k, r); } }
  render() {
    const R = reduced(), p = this.pos;
    let vchg = false;
    for (const s of this.scenes) {
      let vin = R ? 1 : clamp(p - (s._a - 1)), vout = R ? 0 : clamp(p - s._b), ain = R ? 1 : clamp((vin - 0.45) / 0.55), hide = false;
      if (!R && this.v5) [vin, vout, ain, hide] = this.v5(s, p, vin, vout, ain);
      this.put(s, '--in', vin); this.put(s, '--out', vout); this.put(s, '--ain', ain);
      this.put(s, '--st', R ? 0 : clamp(p - s._a, 0, s._b - s._a));
      const v = R || (!hide && p > s._a - 1 + 1e-4 && p < s._b + 1 - 1e-4) ? '1' : '0';
      if (s.dataset.vis !== v) { s.dataset.vis = v; vchg = true; }
    }
    for (const f of this.hooks) f(p, R);
    if (this === deck) chrome(this);
    if (vchg) visChanged();
  }
  loop() { if (!this.raf) { this.last = 0; this.raf = requestAnimationFrame((t) => this.tick(t)); } }
  tick(now) {
    this.raf = 0;
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now;
    let more = false;
    if (this.tw) {
      const u = clamp((now - this.tw.t0) / this.tw.dur);
      this.pos = this.tw.from + (this.tw.to - this.tw.from) * this.tw.ease(u);
      if (u >= 1) { this.pos = this.tw.to; this.tw = null; } else more = true;
    } else if (this.scrub !== null) {
      this.pos += (this.scrub - this.pos) * (1 - Math.exp(-dt * 18));
      if (Math.abs(this.scrub - this.pos) > 0.0004) more = true; else this.pos = this.scrub;
    }
    this.render();
    if (more) { this.raf = requestAnimationFrame((t) => this.tick(t)); return; }
    if (!this.tw && this.scrub === null) this.land();
  }
  goTo(i, o = {}) {
    i = clamp(Math.round(i), 0, this.N - 1);
    if (reduced()) { const s = this.stops[i]; s.scrollIntoView({ block: 'start' }); if (s.dataset.steps) this.step(s, i - s._a); return; }
    this.scrub = null;
    const from = this.pos, d = Math.abs(i - from);
    if (d < 1e-3) { this.pos = i; this.tw = null; this.render(); this.land(); return; }
    const dur = o.snap ? 220 + 380 * Math.min(1, d) : d > 1.01 ? 800 : 700;
    this.tw = { from, to: i, t0: performance.now(), dur, ease: o.snap ? DECEL : o.antic && Math.abs(from - Math.round(from)) < 1e-3 ? ANTIC : EMPH };
    dismissHint();
    this.loop();
  }
  step(s, i) { // reduced motion: a stepped scene shows the asked step still
    this.put(s, '--st', i); for (const f of this.hooks) f(s._a + i, true, s);
  }
  jump(i) { this.tw = null; this.scrub = null; this.pos = clamp(i, 0, this.N - 1); this.render(); this.land(true); }
  next(d, antic) { const from = this.tw ? this.tw.to : this.scrub !== null ? Math.round(this.scrub) : Math.round(this.pos); this.goTo(from + d, { antic: antic && !this.tw }); }
  land(quiet) {
    const s = this.scene();
    const R = reduced();
    const lost = !R && document.activeElement && document.activeElement !== document.body && !s.contains(document.activeElement)
      && this.view.contains(document.activeElement);
    for (const x of this.scenes) x.inert = !R && x !== s;
    if (lost) s.focus({ preventScroll: true });
    if (s === this.cur) return;
    const first = this.cur === null;
    this.cur = s;
    const h = '#' + s.dataset.hash;
    if (this === deck && location.hash !== h && !(first && !location.hash)) history.replaceState(null, '', h);
    if (this === deck && !quiet) {
      live.textContent = `Scene ${s._k + 1} of ${this.scenes.length}: ${s.dataset.name}`;
      if (!R) {
        slate.textContent = `${pad2(s._k + 1)} — ${s.dataset.name}`;
        slate.classList.remove('show'); void slate.offsetWidth; slate.classList.add('show');
        s.classList.remove('landed'); void s.offsetWidth; s.classList.add('landed');
        setTimeout(() => s.classList.remove('landed'), 900);
      }
    }
  }
}

/* ---------- the chrome: the rail with names, the NN / NN counter, the progress line ---------- */
function buildRail(d) {
  railList.textContent = '';
  d.scenes.forEach((s) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'rail-b';
    // the visible name starts the accessible name (WCAG 2.5.3); the position follows, read but not shown
    b.innerHTML = `<span class="rn mono" aria-hidden="true">${pad2(s._k + 1)}</span><span class="rl">${s.dataset.name}</span><span class="vh">, scene ${s._k + 1} of ${d.scenes.length}</span><i class="rf" aria-hidden="true"></i>`;
    b.addEventListener('click', () => d.goTo(s._a, { antic: true }));
    s._btn = b; li.appendChild(b); railList.appendChild(li);
  });
  countAll.textContent = pad2(d.scenes.length);
}
function chrome(d) {
  const s = d.scene();
  countNow.textContent = pad2(s._k + 1);
  prog.style.transform = `scaleX(${(d.N > 1 ? d.pos / (d.N - 1) : 1).toFixed(4)})`;
  for (const x of d.scenes) {
    if (!x._btn) continue;
    const n = x._b - x._a + 1;
    x._btn.style.setProperty('--f', clamp((d.pos - x._a + 1) / n).toFixed(3));
    if ((x === s) !== (x._btn.getAttribute('aria-current') === 'step')) {
      if (x === s) x._btn.setAttribute('aria-current', 'step'); else x._btn.removeAttribute('aria-current');
    }
  }
  html.dataset.scene = s.dataset.hash.replace(/\W+/g, '-').replace(/^-/, '');
}
let hintT = setTimeout(() => dismissHint(), 6500);
function dismissHint() { clearTimeout(hintT); hint && hint.classList.add('gone'); }

/* ---------- input: wheel and trackpad scrub, touch swipes, keys ---------- */
let wheelIdle = 0, wheelLock = false, wheelBase = 0;
false && addEventListener('wheel', (e) => { // v5: the steady wheel lives in v5.js
  if (reduced() || !deck || e.ctrlKey) return;
  e.preventDefault();
  let dy = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1);
  if (Math.abs(e.deltaX) > Math.abs(dy)) return;
  if (Math.abs(dy) >= 60 && Number.isInteger(dy)) dy *= 2.4; // a mouse wheel's notch: a third of the way
  clearTimeout(wheelIdle);
  wheelIdle = setTimeout(() => {
    wheelLock = false;
    if (deck.scrub !== null) deck.goTo(deck.scrub - wheelBase >= 0.5 ? wheelBase + 1 : deck.scrub - wheelBase <= -0.5 ? wheelBase - 1 : wheelBase, { snap: true });
  }, 240);
  if (wheelLock) return;
  if (deck.scrub === null) { wheelBase = deck.tw ? deck.tw.to : Math.round(deck.pos); deck.tw = null; deck.scrub = deck.pos; dismissHint(); }
  deck.scrub = clamp(deck.scrub + dy / (innerHeight * 0.9), Math.max(0, wheelBase - 1), Math.min(deck.N - 1, wheelBase + 1));
  const d = deck.scrub - wheelBase;
  if (Math.abs(d) >= 0.5) { wheelLock = true; deck.goTo(wheelBase + Math.sign(d), { snap: true }); return; }
  deck.loop();
}, { passive: false });

let tch = null;
addEventListener('touchstart', (e) => {
  if (reduced() || !deck || deck.tw || e.touches.length > 1) { tch = null; return; }
  const p = e.touches[0];
  tch = { x: p.clientX, y: p.clientY, t: performance.now(), axis: null, base: deck.tw ? deck.tw.to : Math.round(deck.pos), dy: 0 };
}, { passive: true });
addEventListener('touchmove', (e) => {
  if (!tch || reduced()) return;
  if (e.touches.length > 1) { tch = null; return; }
  const p = e.touches[0], dx = p.clientX - tch.x, dy = p.clientY - tch.y;
  if (!tch.axis && Math.hypot(dx, dy) > 8) tch.axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
  if (tch.axis !== 'y') return;
  e.preventDefault();
  tch.dy = dy;
  if (deck.scrub === null) { deck.tw = null; dismissHint(); }
  deck.scrub = clamp(tch.base - dy / (innerHeight * 0.7), Math.max(0, tch.base - 1), Math.min(deck.N - 1, tch.base + 1));
  deck.loop();
}, { passive: false });
const touchEnd = () => {
  if (!tch || tch.axis !== 'y' || deck.scrub === null) { tch = null; return; }
  const v = -tch.dy / Math.max(1, performance.now() - tch.t), d = deck.scrub - tch.base;
  const to = Math.abs(d) >= 0.06 || (Math.abs(v) > 0.2 && Math.abs(d) > 0.02 && Math.sign(v) === Math.sign(d)) ? tch.base + Math.sign(d) : tch.base;
  tch = null;
  deck.goTo(to, { snap: true });
};
addEventListener('touchend', touchEnd); addEventListener('touchcancel', touchEnd);

addEventListener('keydown', (e) => {
  if (!deck || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const tg = e.target;
  if (tg.closest && tg.closest('input,textarea,select,[contenteditable="true"]')) return;
  if (reduced()) return; // the scroll-snapped page: the browser's own keys
  let d = 0;
  switch (e.key) {
    case 'ArrowDown': case 'PageDown': d = 1; break;
    case 'ArrowUp': case 'PageUp': d = -1; break;
    case ' ': if (tg.closest && tg.closest('a,button,summary')) return; d = e.shiftKey ? -1 : 1; break;
    case 'Home': e.preventDefault(); deck.goTo(0, { antic: true }); return;
    case 'End': e.preventDefault(); deck.goTo(deck.N - 1, { antic: true }); return;
    default: return;
  }
  e.preventDefault();
  deck.next(d, true);
});

/* ---------- reduced motion: the scroll-snapped page keeps the rail and counter true ---------- */
const nearIO = new IntersectionObserver((es) => {
  let chg = false;
  for (const e of es) { const v = e.isIntersecting ? '1' : '0'; if (e.target.dataset.near !== v) { e.target.dataset.near = v; chg = true; } }
  if (chg) visChanged();
}, { rootMargin: '10% 0px' });
const midIO = new IntersectionObserver((es) => {
  if (!reduced() || !deck) return;
  for (const e of es) if (e.isIntersecting && deck.scenes.includes(e.target)) {
    deck.pos = e.target._a; chrome(deck); deck.cur = e.target;
    const h = '#' + e.target.dataset.hash; if (location.hash !== h && scrollY > 4) history.replaceState(null, '', h);
  }
}, { rootMargin: '-45% 0px -45% 0px' });

/* ================= particle-portrait: points that leave one thing and reform as another ================= */
const PP = (() => {
  const canvas = $('.fx-pp');
  const gl = canvas && GL.ctx(canvas, true);
  if (!gl) { html.dataset.ppgl = '0'; return { draw() {}, add() {}, ok: false }; }
  const VERT = `attribute vec3 a_pos; attribute vec2 a_tgt; attribute vec3 a_col; attribute float a_rnd;
uniform vec2 u_res, u_center, u_mouse; uniform float u_amp, u_size, u_burst, u_morph, u_intro, u_alpha, u_spin; uniform vec3 u_ink;
varying vec3 v_col; varying float v_a;
void main() {
  vec3 p = vec3(a_pos.xy - u_center, a_pos.z);
  float cy = cos(u_spin), sy = sin(u_spin);
  p = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z);
  float w = 1400.0 / (1400.0 - p.z);
  vec2 sp = u_center + p.xy * w;
  float r2 = fract(a_rnd * 91.7);
  float ang = a_rnd * 6.2832;
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 away = normalize(sp - u_center + 0.001) * 0.7 + dir * 0.6;
  float reach = (0.25 + r2 * 0.9) * max(u_res.x, u_res.y) * 0.5;
  float m = smoothstep(0.0, 1.0, clamp(u_morph * 1.5 - r2 * 0.5, 0.0, 1.0));
  vec2 pos = mix(sp, a_tgt, m);
  float b = u_burst * (0.55 + 0.45 * r2);
  pos += away * reach * b;
  float k = 1.0 - u_intro; k = k * k * (0.4 + r2);
  pos += (dir * 0.9 + away * 0.5) * reach * 1.6 * k;
  vec2 d = pos - u_mouse;
  pos += (normalize(d + 0.001) + 0.5 * dir) * exp(-dot(d, d) / 8100.0) * u_amp * 38.0;
  vec2 c = pos / u_res * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  gl_PointSize = u_size * mix(w, 1.0, m) * (1.0 + b * 0.9);
  v_col = mix(a_col, u_ink, max(m, smoothstep(0.15, 0.8, b)));
  v_a = u_alpha * (1.0 - 0.3 * b) * (1.0 - k * 0.6);
}`;
  const FRAG = `precision mediump float; varying vec3 v_col; varying float v_a;
void main() { vec2 c = gl_PointCoord - 0.5; if (dot(c, c) > 0.25) discard; gl_FragColor = vec4(v_col * v_a, v_a); }`;
  const prog = GL.prog(gl, VERT, FRAG);
  const U = Object.fromEntries(['u_res', 'u_center', 'u_mouse', 'u_amp', 'u_size', 'u_burst', 'u_morph', 'u_intro', 'u_alpha', 'u_spin', 'u_ink'].map((k) => [k, gl.getUniformLocation(prog, k)]));
  const A = Object.fromEntries(['a_pos', 'a_tgt', 'a_col', 'a_rnd'].map((k) => [k, gl.getAttribLocation(prog, k)]));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const sets = {};
  let shown = null;

  // a white-on-clear mask of an element: an svg of rects, its .ln text lines, or its own text
  function mask(el, W, H) {
    const c = document.createElement('canvas'); c.width = Math.ceil(W); c.height = Math.ceil(H);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff';
    const svg = el.tagName === 'svg' ? el : $('svg', el);
    if (svg) {
      const r = svg.getBoundingClientRect(); const vb = svg.viewBox.baseVal;
      const sx = r.width / vb.width, sy = r.height / vb.height;
      for (const q of $$('rect', svg)) {
        const g = (n) => +q.getAttribute(n);
        x.fillRect(r.left + (g('x') - vb.x) * sx, r.top + (g('y') - vb.y) * sy, g('width') * sx, g('height') * sy);
      }
    } else {
      const lines = $$('.ln', el); if (!lines.length) lines.push(el);
      for (const ln of lines) {
        const r = ln.getBoundingClientRect(); const cs = getComputedStyle(ln);
        let t = ln.textContent.trim(); if (cs.textTransform === 'uppercase') t = t.toUpperCase();
        x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        if ('letterSpacing' in x) x.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
        const m = x.measureText(t);
        const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
        x.save();
        const left = cs.textAlign === 'right' || cs.textAlign === 'end' ? r.right - m.width : cs.textAlign === 'center' ? r.left + (r.width - m.width) / 2 : r.left;
        x.translate(left, r.top + r.height / 2 + (asc - desc) / 2);
        x.fillText(t, 0, 0);
        x.restore();
      }
    }
    return x.getImageData(0, 0, c.width, c.height).data;
  }
  function grid(d, W, g) {
    const pts = [], w = Math.ceil(W), h = d.length / 4 / w;
    for (let y = 0; y < h; y += g) for (let xx = 0; xx < w; xx += g) if (d[(Math.floor(y) * w + Math.floor(xx)) * 4 + 3] > 120) pts.push(xx, y);
    return pts;
  }
  // from an <img>: its pixels, z from luminance; from an element: its mask, in one colour
  function build(set) {
    const W = innerWidth, H = innerHeight;
    const tgtEl = set.tgt(), srcEl = set.src();
    if (!tgtEl || !srcEl) return false;
    const g = Math.max(2, Math.round(Math.sqrt(W * H / 60000)));
    const tg = grid(mask(tgtEl, W, H), W, g), tn = tg.length / 2;
    const out = [];
    let center, size;
    if (srcEl.tagName === 'IMG') {
      const sr = srcEl.getBoundingClientRect(); if (!sr.width || !srcEl.naturalWidth) return false;
      const s = Math.min(sr.width / srcEl.naturalWidth, sr.height / srcEl.naturalHeight);
      const w = srcEl.naturalWidth * s, h = srcEl.naturalHeight * s;
      const ox = sr.left + (sr.width - w) / 2, oy = sr.top + (sr.height - h);
      const step = Math.max(2.2, Math.sqrt(w * h / 26000));
      const n = Math.floor(w / step), m = Math.floor(h / step);
      const sc = document.createElement('canvas'); sc.width = n; sc.height = m;
      const sx = sc.getContext('2d', { willReadFrequently: true });
      sx.drawImage(srcEl, 0, 0, n, m);
      const px = sx.getImageData(0, 0, n, m).data;
      for (let y = 0; y < m; y++) for (let xx = 0; xx < n; xx++) {
        const i = (y * n + xx) * 4;
        if (px[i + 3] < 140) continue;
        const r = px[i] / 255, gg = px[i + 1] / 255, b = px[i + 2] / 255;
        const l = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
        const k = tn ? Math.floor(Math.random() * tn) * 2 : 0;
        out.push(ox + (xx + 0.5) * step, oy + (y + 0.5) * step, (l - 0.5) * w * 0.32, tn ? tg[k] : ox + w / 2, tn ? tg[k + 1] : oy + h / 2, r, gg, b, Math.random());
      }
      center = [ox + w / 2, oy + h / 2]; size = step * 1.06;
    } else {
      const sp = grid(mask(srcEl, W, H), W, g), sn = sp.length / 2;
      if (!sn) return false;
      const col = rgb(getComputedStyle(srcEl).color);
      const n = Math.max(tn, sn);
      for (let i = 0; i < n; i++) {
        const a = (i % sn) * 2, k = tn ? (i % tn) * 2 : a;
        out.push(sp[a] + (Math.random() - 0.5) * g, sp[a + 1] + (Math.random() - 0.5) * g, (Math.random() - 0.5) * 60, tg[k], tg[k + 1], col[0], col[1], col[2], Math.random());
      }
      const r = srcEl.getBoundingClientRect(); center = [r.left + r.width / 2, r.top + r.height / 2]; size = g * 1.15;
    }
    set.buf = set.buf || gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, set.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    set.count = out.length / 9; set.center = center; set.size = size;
    set.ink = rgb(getComputedStyle(tgtEl).color);
    set.built = true;
    return true;
  }
  function draw(key, o) {
    const set = sets[key];
    if (!o || o.alpha <= 0.001 || !set) { if (shown === key) { GL.fit(canvas, gl); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); shown = null; canvas.dataset.on = '0'; } return; }
    if (!set.built && !build(set)) return;
    shown = key; canvas.dataset.on = '1';
    GL.fit(canvas, gl);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.uniform2f(U.u_res, canvas.clientWidth, canvas.clientHeight);
    gl.uniform2f(U.u_center, set.center[0], set.center[1]);
    gl.uniform2f(U.u_mouse, -9999, -9999);
    gl.uniform1f(U.u_amp, 0);
    gl.uniform1f(U.u_size, set.size * GL.dpr());
    gl.uniform1f(U.u_burst, o.burst || 0);
    gl.uniform1f(U.u_morph, o.morph || 0);
    gl.uniform1f(U.u_intro, o.intro ?? 1);
    gl.uniform1f(U.u_alpha, o.alpha);
    gl.uniform1f(U.u_spin, o.spin || 0);
    gl.uniform3f(U.u_ink, set.ink[0], set.ink[1], set.ink[2]);
    gl.bindBuffer(gl.ARRAY_BUFFER, set.buf);
    const at = (a, sz, off) => { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, sz, gl.FLOAT, false, 36, off); };
    at(A.a_pos, 3, 0); at(A.a_tgt, 2, 12); at(A.a_col, 3, 20); at(A.a_rnd, 1, 32);
    gl.drawArrays(gl.POINTS, 0, set.count);
  }
  const add = (key, src, tgt) => { sets[key] = { src, tgt, built: false }; };
  const stale = () => { for (const k in sets) sets[k].built = false; };
  addEventListener('resize', debounce(() => { stale(); deck && deck.render(); }));
  canvas.addEventListener('webglcontextlost', () => { html.dataset.ppgl = '0'; });
  html.dataset.ppgl = '1';
  return { draw, add, stale, ok: true };
})();

/* ================= depth-parallax: the portrait moves in depth with the pointer ================= */
function depth(root) {
  const canvas = $('canvas', root), img = $('img', root);
  const gl = GL.ctx(canvas, true);
  const still = () => { root.dataset.gl = '0'; root.dataset.running = '0'; root.dataset.ready = '1'; };
  if (!gl) return still();
  const STRENGTH = 0.05, FOCUS = 0.45;
  const FRAG = `precision mediump float; varying vec2 v_uv; uniform sampler2D u_photo, u_depth; uniform vec2 u_ptr;
void main() {
  vec2 uv = v_uv;
  float d = texture2D(u_depth, uv).r;
  vec2 s = u_ptr * (d - ${FOCUS.toFixed(2)}) * ${STRENGTH.toFixed(3)};
  d = texture2D(u_depth, uv + s).r;
  gl_FragColor = texture2D(u_photo, uv + u_ptr * (d - ${FOCUS.toFixed(2)}) * ${STRENGTH.toFixed(3)});
}`;
  let draw, u, photo, dmap, prog, lx = 9, ly = 9, raf = 0;
  function render() {
    raf = 0;
    if (!prog || !seen(root)) return;
    const x = reduced() ? 0 : ptr.x, y = reduced() ? 0 : -ptr.y;
    if (Math.abs(x - lx) + Math.abs(y - ly) < 0.0005 && canvas.width > 1) return;
    lx = x; ly = y;
    GL.fit(canvas, gl);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, photo); gl.uniform1i(u.u_photo, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, dmap); gl.uniform1i(u.u_depth, 1);
    gl.uniform2f(u.u_ptr, x, y);
    draw();
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(render); };
  addEventListener('pointermove', ask, { passive: true });
  new MutationObserver(ask).observe(html, { attributes: true, attributeFilter: ['style'] });
  addEventListener('resize', () => { lx = 9; ask(); });
  visBus.add(() => { lx = 9; ask(); });
  canvas.addEventListener('webglcontextlost', still);
  img.decode().then(() => {
    // the depth map is made here, once: the blurred silhouette is near, the bright parts a little nearer
    const W = img.naturalWidth, H = img.naturalHeight;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.filter = 'blur(16px)'; x.drawImage(img, 0, 0); x.filter = 'none';
    const blur = x.getImageData(0, 0, W, H);
    x.clearRect(0, 0, W, H); x.drawImage(img, 0, 0);
    const sharp = x.getImageData(0, 0, W, H).data;
    const d = blur.data;
    for (let i = 0; i < d.length; i += 4) {
      const l = (0.2126 * sharp[i] + 0.7152 * sharp[i + 1] + 0.0722 * sharp[i + 2]) / 255;
      const v = Math.round(255 * clamp((d[i + 3] / 255) * 0.78 + l * 0.22 * (sharp[i + 3] / 255)));
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    x.putImageData(blur, 0, 0);
    prog = GL.prog(gl, GL.QUAD, FRAG);
    draw = GL.quad(gl, prog);
    photo = GL.tex(gl, img);
    dmap = GL.tex(gl, c);
    u = { u_photo: gl.getUniformLocation(prog, 'u_photo'), u_depth: gl.getUniformLocation(prog, 'u_depth'), u_ptr: gl.getUniformLocation(prog, 'u_ptr') };
    root.dataset.gl = '1'; root.dataset.ready = '1';
    render();
  }).catch((err) => { console.warn('depth-parallax: flat photo', err); still(); });
}

/* ================= dither-burst: one full-screen burn from light, between two scenes ================= */
const DB = (() => {
  const canvas = $('.fx-db');
  const gl = canvas && GL.ctx(canvas, false);
  if (!gl) return { draw() {} };
  const TAPS = 16;
  const FRAG = `precision mediump float; varying vec2 v_uv; uniform sampler2D u_img; uniform float u_b, u_cell; uniform vec3 u_ink, u_paper;
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }
float luma(vec2 uv) { return dot(texture2D(u_img, uv).rgb, vec3(0.2126, 0.7152, 0.0722)); }
void main() {
  vec2 c = vec2(0.5, 0.55), d = v_uv - c;
  float l = 0.0, peak = 0.0;
  for (int i = 0; i < ${TAPS}; i++) { float s = luma(c + d * (1.0 - u_b * 0.45 * float(i) / ${TAPS - 1}.0)); l += s; peak = max(peak, s); }
  l = mix(luma(v_uv), l / ${TAPS}.0, min(1.0, u_b * 4.0));
  l = l * (1.0 + 1.2 * u_b) + 0.35 * u_b * u_b + u_b * u_b * u_b * 1.4;
  float t = bayer8(gl_FragCoord.xy / u_cell);
  vec3 col = mix(u_ink, u_paper, step(t, l));
  col = mix(col, u_paper, pow(peak, 3.0) * u_b * 0.5);
  gl_FragColor = vec4(col, 1.0);
}`;
  const prog = GL.prog(gl, GL.QUAD, FRAG), quad = GL.quad(gl, prog);
  const u = Object.fromEntries(['u_img', 'u_b', 'u_cell', 'u_ink', 'u_paper'].map((k) => [k, gl.getUniformLocation(prog, k)]));
  const src = document.createElement('canvas');
  let tex = null, painted = '';
  function paint() {
    const w = Math.max(2, Math.round(innerWidth)), h = Math.max(2, Math.round(innerHeight));
    if (painted === w + 'x' + h) return;
    painted = w + 'x' + h;
    src.width = w; src.height = h;
    S.chapter(src.getContext('2d'), w, h);
    tex = GL.tex(gl, src, tex);
  }
  function draw(b, o) {
    canvas.style.opacity = o.toFixed(3);
    if (o <= 0.001) return;
    paint();
    GL.fit(canvas, gl);
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.u_img, 0);
    gl.uniform1f(u.u_b, b);
    gl.uniform1f(u.u_cell, 3 * GL.dpr());
    gl.uniform3f(u.u_ink, ...rgb(cssv('--d-ink'))); gl.uniform3f(u.u_paper, ...rgb(cssv('--d-paper')));
    quad();
  }
  addEventListener('resize', () => { painted = ''; });
  return { draw };
})();

/* ================= liquid: the project reel melts one poster into the next ================= */
function liquid(root, d) {
  const canvas = $('.lq-canvas', root), still = $('.lq-still', root);
  const tiles = $$('[data-tile]', root);
  const order = tiles.map((t) => t.dataset.tile);
  const N = order.length;
  const gl = GL.ctx(canvas, false);
  let active = -1, prog, draw, u, texs = [], seg = 0;
  const t0 = performance.now();
  function mark(i) {
    if (i === active) return;
    active = i;
    tiles.forEach((t, k) => t.classList.toggle('on', k === i));
    const cnt = $('.lq-count b', root); if (cnt) cnt.textContent = pad2(i + 1);
    const im = $(`img[data-poster="${order[i]}"]`, root); if (im && im.src) still.src = im.src;
  }
  function render() {
    if (!prog) return;
    const i = clamp(Math.floor(seg), 0, N - 2), q = sstep(0.12, 0.88, seg - i);
    const R = reduced();
    GL.fit(canvas, gl);
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texs[i]); gl.uniform1i(u.u_a, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texs[i + 1]); gl.uniform1i(u.u_b, 1);
    gl.uniform1f(u.u_p, q);
    gl.uniform1f(u.u_t, R ? 0 : (performance.now() - t0) / 1000);
    gl.uniform1f(u.u_s, R ? 0 : 0.1);
    draw();
  }
  const scene = root.closest('.scene');
  d.hooks.push((p, R, only) => {
    if (only && only !== scene) return;
    seg = clamp(p - scene._a, 0, N - 1);
    mark(clamp(Math.round(seg), 0, N - 1));
    if (scene.dataset.vis === '1' || R) render();
  });
  // a tile that takes focus brings its poster up (keyboard), and hover does too on a mouse
  tiles.forEach((t, k) => {
    t.addEventListener('focusin', () => { if (reduced()) d.step(scene, k); else if (deck === d && d.scene() === scene) d.goTo(scene._a + k); });
    t.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && reduced()) d.step(scene, k); });
  });
  if (!gl) { root.dataset.gl = '0'; return; }
  const FRAG = `precision mediump float; varying vec2 v_uv; uniform sampler2D u_a, u_b; uniform float u_p, u_t, u_s;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main() {
  vec2 uv = v_uv;
  float melt = sin(3.14159 * u_p);
  vec2 d = (vec2(fbm(uv * 4.0 + u_t * 0.1), fbm(uv * 4.0 + 7.3 - u_t * 0.1)) - 0.5) * u_s * melt;
  d += vec2(sin(uv.y * 22.0 + u_t * 2.0), cos(uv.x * 18.0 + u_t * 1.7)) * u_s * 0.1 * melt;
  float n = fbm(uv * 3.0 + vec2(0.0, u_t * 0.08));
  float m = u_s > 0.0 ? smoothstep(n - 0.12, n + 0.12, u_p * 1.24 - 0.12) : u_p;
  gl_FragColor = mix(texture2D(u_a, uv + d), texture2D(u_b, uv - d), m);
}`;
  canvas.addEventListener('webglcontextlost', () => { root.dataset.gl = '0'; });
  postersReady.then((P) => {
    prog = GL.prog(gl, GL.QUAD, FRAG); draw = GL.quad(gl, prog);
    u = Object.fromEntries(['u_a', 'u_b', 'u_p', 'u_t', 'u_s'].map((k) => [k, gl.getUniformLocation(prog, k)]));
    texs = order.map((k) => GL.tex(gl, P[k]));
    root.dataset.gl = '1'; root.dataset.ready = '1';
    active = -1; d.render();
  }).catch((err) => { console.warn('liquid: still posters', err); root.dataset.gl = '0'; });
}

/* ================= ascii: the tunnel, full screen, the camera flying down it ================= */
function ascii(root) {
  const pre = $('pre', root), btn = $('.as-pause'), label = btn && $('.as-pause-label', btn);
  const RAMP = ' .:-=+*#%@';
  let cols = 160, rows = 60, raf = 0, last = 0, paused = false, z = 0, prevT = 0;
  const A = { boost: 0, light: 0 };
  function shape() {
    const W = root.clientWidth || innerWidth, H = root.clientHeight || innerHeight;
    cols = W < 700 ? 72 : W < 1100 ? 120 : 160;
    const probe = document.createElement('span'); probe.textContent = '0123456789'; probe.style.cssText = 'position:absolute;visibility:hidden;font:inherit;white-space:pre';
    pre.appendChild(probe); pre.style.fontSize = '20px';
    const adv = probe.getBoundingClientRect().width / 10 / 20; probe.remove();
    const fs = W / (cols * adv) * 0.999;
    pre.style.fontSize = fs.toFixed(2) + 'px';
    rows = Math.ceil(H / (fs * 1.0)) + 1;
  }
  function draw() {
    const ax = (root.clientWidth || innerWidth) / (root.clientHeight || innerHeight);
    const glow = 16 - A.light * 15.2;
    let out = '';
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const dx = (x / cols - 0.5) * ax, dy = (y / rows - 0.5);
        const r = Math.hypot(dx, dy) + 1e-3, a = Math.atan2(dy, dx);
        const uu = 0.32 / r + z, vv = a / Math.PI * 4 + z * 0.12;
        const ch = ((Math.floor(uu * 2) + Math.floor(vv * 2)) & 1);
        const fog = Math.min(1, r * 2.4);
        const l = (0.22 + 0.72 * ch) * fog + Math.exp(-r * glow) * (0.95 + A.light);
        out += RAMP[Math.min(RAMP.length - 1, Math.floor(clamp(l) * RAMP.length))];
      }
      if (y < rows - 1) out += '\n';
    }
    pre.textContent = out;
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 50) return;
    const dt = Math.min(0.1, (now - (prevT || now)) / 1000); prevT = now; last = now;
    z += dt * (0.5 + A.boost * 3.2);
    draw();
  }
  const wanted = () => seen(root) && !document.hidden && !reduced() && !paused;
  function sync() {
    if (wanted()) { if (!raf) { prevT = 0; raf = requestAnimationFrame(frame); } }
    else { cancelAnimationFrame(raf); raf = 0; if (reduced()) { z = 1; A.light = 0; draw(); } }
    root.dataset.running = raf ? '1' : '0';
  }
  btn && btn.addEventListener('click', () => {
    paused = !paused; root.dataset.paused = paused ? '1' : '0';
    btn.setAttribute('aria-pressed', String(paused));
    label.textContent = paused ? 'Play the tunnel' : 'Pause the tunnel';
    sync();
  });
  visBus.add(sync);
  document.addEventListener('visibilitychange', sync);
  addEventListener('motionchange', sync);
  addEventListener('resize', debounce(() => { shape(); draw(); }));
  fontsReady.then(() => { shape(); z = 1; draw(); root.dataset.ready = '1'; sync(); });
  return { set(boost, light) { A.boost = boost; A.light = light; if (!raf && seen(root) && !reduced()) draw(); } };
}

/* ================= spiral-gallery: the workshop's games, big, as their own scene ================= */
function spiral(root) {
  const scene = $('.sg-scene', root), cards = $$('.sg-card', root);
  const btn = $('.sg-pause', root), label = btn && $('.sg-pause-label', btn);
  const det = $('.sg-detail', root);
  const SPEED = 9, DRAG = 0.3, STEP = 360 / cards.length;
  let turn = -STEP / 2, last = 0, raf = 0, paused = false, hovered = null, focused = null, drag = null, swallow = false, asm = 1, vel = 0;
  const geo = () => {
    const w = root.clientWidth, h = root.clientHeight;
    const cw = clamp(Math.min(w * 0.14, h * 0.2), 104, 200);
    return { cw, R: clamp(w * 0.3, 150, 480), rise: cw * 0.08 };
  };
  let G = geo();
  function render() {
    const R = reduced();
    root.style.setProperty('--w', G.cw.toFixed(1) + 'px');
    const a0 = turn + (1 - asm) * -320;
    let front = null, best = 999;
    cards.forEach((c, i) => {
      if (R) { c.style.transform = ''; if (c.dataset.face !== '1') c.dataset.face = '1'; return; }
      const a = ((((i * STEP + a0) % 360) + 540) % 360) - 180;
      const sx = (+c.dataset.ox || 0) * (1 - asm), sy = (+c.dataset.oy || 0) * (1 - asm), sr = (+c.dataset.or || 0) * (1 - asm);
      c.style.transform = `translate3d(${sx.toFixed(1)}vw, ${sy.toFixed(1)}vh, 0) rotateY(${a.toFixed(2)}deg) translateZ(${(G.R * (0.25 + 0.75 * asm)).toFixed(1)}px) translateY(${((3 - i) * G.rise).toFixed(1)}px) rotate(${sr.toFixed(1)}deg) scale(${(0.5 + 0.5 * asm).toFixed(3)})`;
      let f = Math.abs(a) < 62 && asm > 0.9 ? '1' : '0';
      // edge-on or under 24px: hidden, so no sliver is ever a target
      { const r = c.getBoundingClientRect(); if (r.width < 24 || r.height < 24) f = 'tiny'; }
      if (asm < 0.5) f = 'tiny';
      if (c.dataset.face !== f) c.dataset.face = f;
      if (Math.abs(a) < best) { best = Math.abs(a); front = c; }
    });
    const open = hovered || focused || (R ? null : front);
    cards.forEach((c) => c.classList.toggle('open', c === open && !R));
    if (det && open && det._c !== open) {
      det._c = open;
      $('.d-no', det).textContent = $('.sg-no', open).textContent;
      $('.d-name', det).textContent = $('.sg-name', open).textContent;
      $('.d-desc', det).textContent = open.dataset.desc;
      $('.d-meta', det).textContent = $('.sg-meta', open).textContent;
      det.style.setProperty('--acc', open.style.getPropertyValue('--acc'));
    }
    root.style.setProperty('--asm', asm.toFixed(3));
  }
  const wanted = () => seen(root) && !document.hidden && !reduced() && !paused && !hovered && !focused && !drag;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    vel *= Math.exp(-3 * dt);
    turn -= (SPEED + vel) * dt;
    render();
  }
  function sync() {
    if (wanted()) { if (!raf) { root.classList.remove('sg-ease'); last = performance.now(); raf = requestAnimationFrame(frame); } }
    else if (raf) { cancelAnimationFrame(raf); raf = 0; }
    root.dataset.running = raf ? '1' : '0';
    render();
  }
  btn && btn.addEventListener('click', () => {
    paused = !paused; root.dataset.paused = paused ? '1' : '0';
    btn.setAttribute('aria-pressed', String(paused));
    label.textContent = paused ? 'Play the orbit' : 'Pause the orbit';
    sync();
  });
  for (const c of cards) {
    c.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hovered = c; sync(); } });
    c.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { hovered = null; sync(); } });
    c.addEventListener('focus', () => {
      focused = c;
      if (!reduced()) { const i = cards.indexOf(c); root.classList.add('sg-ease'); turn += ((((-i * STEP - turn) % 360) + 540) % 360) - 180; }
      sync();
    });
    c.addEventListener('blur', () => { focused = null; sync(); });
  }
  // the pointer turns it: drag with any pointer; a mouse also steers it from the sides
  scene.addEventListener('pointerdown', (e) => { swallow = false; if (reduced() || e.button) return; drag = { x: e.clientX, moved: 0, id: e.pointerId }; root.classList.remove('sg-ease'); sync(); });
  addEventListener('pointermove', (e) => {
    if (drag) { const dx = e.clientX - drag.x; drag.x = e.clientX; drag.moved += Math.abs(dx); turn += dx * DRAG; vel = -dx * 6; render(); return; }
    if (e.pointerType === 'mouse' && seen(root) && !reduced() && !paused) { const k = e.clientX / innerWidth * 2 - 1; vel = Math.abs(k) > 0.45 ? -Math.sign(k) * (Math.abs(k) - 0.45) * 90 : vel; }
  }, { passive: true });
  const end = () => { if (!drag) return; swallow = drag.moved > 8; drag = null; sync(); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  root.addEventListener('click', (e) => { if (swallow && e.target.closest('.sg-card')) e.preventDefault(); swallow = false; }, true);
  root.addEventListener('keydown', (e) => {
    if (reduced() || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    const i = cards.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); cards[(i + (e.key === 'ArrowRight' ? 1 : cards.length - 1)) % cards.length].focus();
  });
  visBus.add(sync);
  document.addEventListener('visibilitychange', sync);
  addEventListener('motionchange', sync);
  addEventListener('resize', debounce(() => { G = geo(); render(); }));
  root.dataset.running = '0'; sync(); root.dataset.ready = '1';
  return { assemble(a) { const n = clamp(a); if (Math.abs(n - asm) < 1e-4) return; asm = n; render(); } };
}

/* ================= venom-button: the call to action reaches for the pointer ================= */
function venom(root) {
  const btn = $('.vb-btn', root), blobs = $$('.vb-blob', root);
  const NEAR = 300, REACH = 130, ALONG = [1, 0.8, 0.6, 0.42, 0.25], EASE = [0.09, 0.12, 0.15, 0.19, 0.24];
  const pos = blobs.map(() => ({ x: 0, y: 0 }));
  let aimAt = { x: 0, y: 0 }, tilt = { x: 0, y: 0 }, tiltTo = { x: 0, y: 0 }, relaxAt = 0, raf = 0;
  function aim(cx, cy) {
    const b = btn.getBoundingClientRect(), r = root.getBoundingClientRect();
    const dx = cx - (b.left + b.width / 2), dy = cy - (b.top + b.height / 2), d = Math.hypot(dx, dy) || 1;
    tiltTo = { x: (cx - r.left) / r.width * 2 - 1, y: (cy - r.top) / r.height * 2 - 1 };
    const len = d < NEAR ? Math.min(REACH, Math.max(0, d - 24)) : 0;
    aimAt = { x: dx / d * len, y: dy / d * len };
    start();
  }
  function frame(now) {
    raf = 0;
    if (relaxAt && now > relaxAt) { relaxAt = 0; aimAt = { x: 0, y: 0 }; tiltTo = { x: 0, y: 0 }; }
    let moving = relaxAt > 0;
    pos.forEach((p, i) => {
      const tx = aimAt.x * ALONG[i], ty = aimAt.y * ALONG[i];
      p.x += (tx - p.x) * EASE[i]; p.y += (ty - p.y) * EASE[i];
      if (Math.abs(tx - p.x) + Math.abs(ty - p.y) > 0.3) moving = true;
      blobs[i].style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    });
    tilt.x += (tiltTo.x - tilt.x) * 0.1; tilt.y += (tiltTo.y - tilt.y) * 0.1;
    if (Math.abs(tiltTo.x - tilt.x) + Math.abs(tiltTo.y - tilt.y) > 0.002) moving = true;
    root.style.setProperty('--px', tilt.x.toFixed(3)); root.style.setProperty('--py', tilt.y.toFixed(3));
    if (moving) start(); else root.dataset.running = '0';
  }
  function start() { if (raf || !seen(root) || document.hidden || reduced()) return; raf = requestAnimationFrame(frame); root.dataset.running = '1'; }
  function sync() {
    if (reduced()) { cancelAnimationFrame(raf); raf = 0; root.dataset.running = '0'; pos.forEach((p, i) => { p.x = p.y = 0; blobs[i].style.transform = ''; }); root.style.setProperty('--px', '0'); root.style.setProperty('--py', '0'); }
    else if (!seen(root) || document.hidden) { cancelAnimationFrame(raf); raf = 0; root.dataset.running = '0'; }
  }
  const zone = root.closest('.scene') || root;
  zone.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' && !reduced()) aim(e.clientX, e.clientY); });
  zone.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && !reduced()) { aimAt = { x: 0, y: 0 }; tiltTo = { x: 0, y: 0 }; start(); } });
  root.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch' || reduced()) return; relaxAt = performance.now() + 700; aim(e.clientX, e.clientY); });
  visBus.add(sync);
  document.addEventListener('visibilitychange', sync);
  addEventListener('motionchange', sync);
  root.dataset.running = '0'; sync(); root.dataset.ready = '1';
}

/* ================= before-after: the raw lane frame against the tracked one ================= */
function beforeAfter(root) {
  const range = $('.ba-range', root);
  const paint = () => $$('canvas[data-lane]', root).forEach((c) => {
    if (!c.clientWidth) return;
    const r = GL.dpr(); c.width = Math.round(c.clientWidth * r); c.height = Math.round(c.clientHeight * r);
    const x = c.getContext('2d'); x.setTransform(r, 0, 0, r, 0, 0);
    S.lane(x, c.clientWidth, c.clientHeight, c.dataset.lane === 'tracked');
  });
  const show = () => { root.style.setProperty('--x', `${range.value}%`); range.setAttribute('aria-valuetext', `${range.value}% raw frame, ${100 - range.value}% tracked frame`); };
  range.addEventListener('input', show); show();
  fontsReady.then(paint);
  addEventListener('resize', debounce(paint));
  addEventListener('viewchange', () => requestAnimationFrame(paint));
  root.dataset.running = '0'; root.dataset.ready = '1';
}

/* ================= the decks and their transitions ================= */
const sceneOf = (d, cls) => d.scenes.find((s) => s.classList.contains(cls));
for (const v of views) decks.set(v, new Deck(v));
const home = decks.get(views.find((v) => v.dataset.view === 'home'));
Object.assign(window.ENGINE, { decks, home, seen, visBus, GL, PP, DB, bez });
Object.defineProperty(window.ENGINE, 'deck', { get: () => deck });

// home: hero -(particle-portrait)-> games -(exploded-view into spiral)-> workshop -(dither-burst)-> projects
//       -(liquid inside, then the dive)-> system (ascii) -(light at the end)-> contact (venom) -(particles)-> the end
(() => {
  const d = home;
  const hero = sceneOf(d, 's-hero'), games = sceneOf(d, 's-games'), work = sceneOf(d, 's-work'), proj = sceneOf(d, 's-proj');
  const sys = sceneOf(d, 's-sys'), con = sceneOf(d, 's-contact'), end = sceneOf(d, 's-end');
  const heroImg = $('.pp-photo img', hero);
  PP.add('hero', () => heroImg, () => $('[data-pp-target]', games));
  PP.add('end', () => $('.ct-title', con), () => $('.end-name', end));
  const sp = spiral($('[data-fx=spiral]', work));
  const as = ascii($('[data-fx=ascii]', sys));
  liquid($('[data-fx=liquid]', proj), d);
  // the intro: the points fly in and settle into the portrait
  let intro = reduced() || !PP.ok ? 1 : 0, introT0 = 0;
  const introRun = (t) => {
    if (!introT0) introT0 = t;
    intro = clamp((t - introT0) / 1700);
    html.style.setProperty('--intro', intro.toFixed(3));
    d.render();
    if (intro < 1) requestAnimationFrame(introRun); else html.dataset.intro = 'done';
  };
  if (intro < 1) {
    html.dataset.intro = 'run';
    Promise.all([heroImg.decode(), fontsReady]).then(() => { if (reduced() || d.pos > 0.01) { intro = 1; html.dataset.intro = 'done'; return; } requestAnimationFrame(introRun); })
      .catch(() => { intro = 1; html.dataset.intro = 'done'; });
  } else html.dataset.intro = 'done';
  d.hooks.push((p, R) => {
    if (deck !== d) return;
    // 1 -> 2: the portrait dissolves; its points reform as the Game Room mark
    const t1 = R ? 0 : clamp(p - hero._b);
    // 6 -> 7: the call to action's words come apart and reassemble as the name
    const t6 = R ? 0 : clamp(p - con._b);
    if (!R && intro < 1 && p < 0.01) PP.draw('hero', { intro: 1 - Math.pow(1 - intro, 3), alpha: 1 });
    else if (t1 > 0.0005 && t1 < 0.9995) PP.draw('hero', { burst: sstep(0.04, 0.4, t1) * (1 - sstep(0.42, 0.85, t1)), morph: sstep(0.3, 0.82, t1), alpha: 1 - sstep(0.9, 1, t1), spin: t1 * 0.6 });
    else if (t6 > 0.0005 && t6 < 0.9995) PP.draw('end', { burst: sstep(0.02, 0.35, t6) * (1 - sstep(0.4, 0.85, t6)), morph: sstep(0.3, 0.85, t6), alpha: 1 - sstep(0.92, 1, t6) });
    else { PP.draw('hero', null); PP.draw('end', null); }
    // 2 -> 3: the accordion blows apart; its pieces become the spiral, spun up
    sp.assemble(R ? 1 : sstep(0.25, 1, clamp(p - games._b)));
    // 3 -> 4: a dither-burst burns the Projects scene in from light (one rise, one fall: no strobe)
    const t3 = R ? 0 : clamp(p - work._b);
    DB.draw(0.62 * (t3 < 0.5 ? sstep(0, 0.5, t3) : 1 - sstep(0.5, 0.92, t3)), sstep(0, 0.16, t3) * (1 - sstep(0.88, 1, t3)));
    // 4 -> 5 and 5 -> 6: the camera dives into the tunnel, races down it, and comes out into the light
    const t4 = R ? 1 : clamp(p - proj._b), t5 = R ? 0 : clamp(p - sys._b);
    as.set((1 - t4) * 1.6 + t5 * 2.4, sstep(0.15, 1, t5));
  });
  addEventListener('resize', debounce(() => PP.stale && PP.stale()));
})();

// a project page: the cover poster comes apart into its feature layers (exploded-view), then leaves for the story
for (const [v, d] of decks) {
  if (d === home) continue;
  const stage = $('.pstage', v);
  const anat = sceneOf(d, 's-anat');
  const ba = $('[data-fx="before-after"]', v);
  if (ba) beforeAfter(ba);
  d.hooks.push((p, R) => {
    const e = R ? 1 : clamp(p), off = R ? 0 : clamp(p - anat._b);
    stage.style.setProperty('--e', e.toFixed(4));
    stage.style.setProperty('--off', off.toFixed(4));
    stage.dataset.off = off > 0.999 ? '1' : '0';
  });
}
$$('[data-fx=depth]').forEach(depth);
$$('[data-fx=venom]').forEach(venom);

/* ================= the router: one deck per view, hash per scene, view transitions between pages ================= */
const homeTitle = document.title;
const named = [];
function name(el, n = 'poster') { if (el) { el.style.viewTransitionName = n; named.push(el); } }
function clearNames() { named.splice(0).forEach((el) => { el.style.viewTransitionName = ''; }); }
// the anchors the one-page site had before the deck, so old links still land on their scene
const ALIAS = { how: 'system' };
function parse(hash) {
  let h = decodeURIComponent((hash || '').replace(/^#/, ''));
  h = ALIAS[h] || h;
  for (const [, d] of decks) for (const s of d.scenes) if (s.dataset.hash === h) return { d, stop: s._a, s };
  const m = h.match(/^\/projects\/([a-z]+)/);
  if (m) { const v = views.find((x) => x.dataset.view === 'p-' + m[1]); if (v) return { d: decks.get(v), stop: 0 }; }
  return { d: home, stop: 0 };
}
function show(d, stop) {
  const changed = deck !== d;
  for (const v of views) v.hidden = v !== d.view;
  if (changed) { deck = d; buildRail(d); d.cur = null; }
  document.title = d.view.dataset.title || homeTitle;
  html.dataset.page = d === home ? 'home' : 'project';
  fitAll();
  dispatchEvent(new Event('viewchange'));
  if (reduced()) {
    d.render();
    const s = d.stops[stop]; if (s.dataset.steps) d.step(s, stop - s._a);
    if (stop > 0) s.scrollIntoView({ block: 'start' }); else scrollTo({ top: 0, behavior: 'instant' });
    if (changed && d !== home) { const h = $('h1', d.view); h && h.focus({ preventScroll: true }); }
    return;
  }
  d.jump(stop);
  if (changed && d !== home) { const h = $('h1', d.view); h && h.focus({ preventScroll: true }); }
}
function go(href, from) {
  dismissHint();
  let { d, stop } = parse(href);
  // back from a project page lands on that project's poster in the reel
  if (d === home && deck && deck !== home && href === '#projects') {
    const i = $$('[data-tile]', home.view).findIndex((t) => 'p-' + t.dataset.tile === deck.view.dataset.view);
    if (i > 0) stop += i;
  }
  if (d === deck) { d.goTo(stop, { antic: true }); return; }
  const was = deck;
  const tile = from && from.closest('[data-tile]');
  const update = () => {
    history.pushState(null, '', href);
    show(d, stop);
    if (d === home && was !== home) name($('.reel-stage', d.view));
    if (d !== home) name($('.ev-poster', d.view));
  };
  if (!document.startViewTransition || reduced()) { update(); return; }
  if (tile || was !== home) name(tile ? $('.reel-stage', was.view) : $('.ev-poster', was.view));
  html.dataset.vt = d !== home ? (was !== home ? 'next' : 'open') : 'close';
  const vt = document.startViewTransition(update);
  vt.finished.finally(() => { delete html.dataset.vt; clearNames(); });
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  go(a.getAttribute('href'), a);
});
$$('[data-goto]').forEach((b) => b.addEventListener('click', () => deck && deck.goTo(+b.dataset.goto, { antic: true })));
addEventListener('popstate', () => {
  const { d, stop } = parse(location.hash);
  if (!document.startViewTransition || reduced() || d === deck) { show(d, stop); return; }
  html.dataset.vt = d !== home ? 'open' : 'close';
  document.startViewTransition(() => show(d, stop)).finished.finally(() => { delete html.dataset.vt; });
});
addEventListener('motionchange', () => {
  if (!deck) return;
  const s = deck.cur || deck.scene();
  for (const [, d] of decks) { for (const x of d.scenes) x.inert = false; d.tw = null; d.scrub = null; d.pos = Math.round(d.pos); d.render(); }
  if (reduced()) { s.scrollIntoView({ block: 'start' }); }
  else { scrollTo({ top: 0, behavior: 'instant' }); deck.jump(s._a); }
});
for (const [, d] of decks) for (const s of d.scenes) { nearIO.observe(s); midIO.observe(s); }

fontsReady.then(() => { fitAll(); deck && deck.render(); });
// fonts.ready can settle before a skin's faces are even asked for (they load on first use), so refit when they land
document.fonts.addEventListener('loadingdone', debounce(() => { fitAll(); deck && deck.render(); }, 50));
new ResizeObserver(debounce(() => { fitAll(); deck && deck.render(); }, 80)).observe(document.body);
const first = parse(location.hash);
show(first.d, first.stop);
})();
