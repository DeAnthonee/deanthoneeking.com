/* v5.js: round five's layer over the v3 deck engine (deanthoneeking.com), round four's tricks with two full halves
   and a steady wheel. Every scene-to-scene move runs a
   full-screen trick on one WebGL canvas (TX: halftone, Bauhaus shapes, exploded shards, ascii dissolve, liquid
   melt, glitch slit-scan, dither wipe, grid cells, torn strips), and each scene gets its headline tricks:
   kinetic split type, text scramble, odometer numerals, counters, magnetic cursor and buttons, 3D tilt,
   marquees, glitch, stamps. Recipes: .claude/skills/motion-craft (SKILL.md and effects/*.md), adapted.
   Transform and opacity only in CSS; the heavy layers are canvas. Reduced motion: every trick on its still. */
(() => {
'use strict';
const E = window.ENGINE, SK = window.V4SKIN || {};
const html = document.documentElement;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { clamp, sstep, rgb, GL } = E;
const reduced = () => html.dataset.motion === 'reduce';
const fine = matchMedia('(pointer: fine)');
const cssv = (n) => getComputedStyle(html).getPropertyValue(n).trim();
const pad2 = (n) => String(n).padStart(2, '0');

/* ================= TX: the transition shader, one canvas for every deck ================= */
const KINDS = { dither: 0, melt: 1, ascii: 2, shards: 3, glitch: 4, halftone: 5, shapes: 6, grid: 7, torn: 8 };
const TX = (() => {
  const canvas = document.createElement('canvas');
  canvas.className = 'fx-tx'; canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const gl = GL.ctx(canvas, true);
  if (!gl) { html.dataset.txgl = '0'; return { draw() {} }; }
  const FRAG = `precision highp float; varying vec2 v_uv;
uniform vec2 u_res; uniform float u_t, u_k, u_dpr; uniform vec3 u_ink, u_acc, u_acc2, u_paper, u_gc; uniform sampler2D u_gly;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float inTri(float tri, vec2 lp) {
  return tri > 0.5 ? step(lp.y, lp.x) * step(0.0, lp.y) * step(lp.x, 1.0) : step(lp.x, lp.y) * step(0.0, lp.x) * step(lp.y, 1.0);
}
/* Two halves on one clock. The outgoing half (o: 0 open, 1 closed) closes the trick over the old scene; the incoming
   half (i: 0 closed, 1 open) is the same trick opening on the new scene. Both meet at one solid frame at the midpoint. */
vec4 outHalf(int k, vec2 fc, vec2 uv, float asp, float A) {
  vec3 col = u_ink; float a = 0.0;
  if (k == 0) {            // dither: a diagonal front broken into an 8x8 Bayer screen, with a lit edge
    float g = uv.x * 0.55 + uv.y * 0.45;
    float f = g * 0.78 + bayer8(fc / 4.0) * 0.22;
    float A2 = A * 1.06;
    a = step(f, A2);
    col = mix(u_ink, u_acc, step(A2 - f, 0.05) * a);
  } else if (k == 1) {     // melt: goo drips from the top edge until it fills the screen
    float x = uv.x * asp;
    float drip = fbm(vec2(x * 3.2, 1.7)) * 0.42 + noise(vec2(x * 26.0, 0.0)) * 0.07;
    float f = clamp(uv.y * 0.6 + drip * 0.9 - 0.02, 0.0, 1.0);
    float A2 = A * 1.12;
    float lead = smoothstep(f - 0.004, f + 0.004, A2 * 1.06 + 0.02);
    float main = smoothstep(f - 0.004, f + 0.004, A2);
    float rim = main * (1.0 - smoothstep(0.0, 0.018, A2 - f));
    a = max(lead, main);
    col = main > 0.5 ? mix(u_gc, u_acc, rim) : u_acc2;
  } else if (k == 2) {     // ascii: cells turn into glyphs from the middle out and fill in
    float cs = u_res.x < 700.0 ? 16.0 : 24.0;
    vec2 cell = floor(fc / vec2(cs * 0.62, cs)), cen = (cell + 0.5) * vec2(cs * 0.62, cs) / u_res;
    float r = hash(cell);
    float d = length((cen - 0.5) * vec2(asp, 1.0)) / (0.5 * sqrt(asp * asp + 1.0));
    float f = d * 0.55 + r * 0.42;
    float q = clamp((A * 1.45 - f) / 0.45, 0.0, 1.0);          // 0 untouched, 1 solid
    if (q > 0.0) {
      float idx = floor(clamp(q * 0.92 + r * 0.08, 0.05, 0.999) * 10.0);
      vec2 l = fract(fc / vec2(cs * 0.62, cs));
      float gly = texture2D(u_gly, vec2((idx + l.x) / 10.0, 1.0 - l.y)).a;
      float bg = smoothstep(0.35, 1.0, q);
      a = max(bg, gly);
      col = mix(u_ink, u_acc, gly);
    }
  } else if (k == 3) {     // shards: triangles fly in from all sides and lock into one sheet
    float s = max(u_res.x, u_res.y) / 8.5;
    vec2 q = rot(0.36) * (fc - u_res * 0.5) / s;
    vec2 cid = floor(q), fq = fract(q);
    float tri = step(fq.y, fq.x);
    vec2 id = cid * 2.0 + vec2(tri, 0.0);
    float r = hash(id + 3.1), r2 = hash(id + 9.7);
    vec2 cn = tri > 0.5 ? vec2(0.6667, 0.3333) : vec2(0.3333, 0.6667);
    float d = length((cid + cn) * s / u_res);
    float f = clamp(r * 0.55 + d * 0.5, 0.0, 1.0);
    float sc = smoothstep(0.0, 1.0, clamp((A * 1.3 - f) / 0.3, 0.0, 1.0));
    vec2 dir = vec2(cos(r2 * 6.2832), sin(r2 * 6.2832));
    vec2 lp = fq - cn - dir * (1.0 - sc) * 1.6;
    lp = rot((1.0 - sc) * (r2 - 0.5) * 5.0) * lp / max(sc * 0.955, 0.001) + cn;
    a = inTri(tri, lp) * step(0.001, sc);
    col = r > 0.82 ? u_acc : (r < 0.12 ? u_acc2 : u_ink);
  } else if (k == 4) {     // glitch: bars slide across from alternate sides, split into colour fringes
    float rows = u_res.x < 700.0 ? 14.0 : 20.0;
    float row = floor(uv.y * rows + noise(vec2(uv.y * 3.0, 0.0)) * 2.0);
    float r = hash(vec2(row, 4.0));
    float xs = r > 0.5 ? uv.x : 1.0 - uv.x;
    float A2 = A * 1.38 - r * 0.38;
    float c0 = step(xs, A2), c1 = step(xs - 0.02, A2), c2 = step(xs + 0.02, A2);
    a = max(c0, c1);
    col = c2 > 0.5 ? u_gc : (c0 > 0.5 ? u_acc2 : u_acc);
    col *= 1.0 - 0.18 * step(0.5, fract(fc.y / 3.0)) * c2;
  } else if (k == 5) {     // halftone: two inks, misregistered, the dots swell until they merge
    float sp = u_res.x < 700.0 ? 12.0 : 16.0;
    vec2 o = vec2(0.58, 0.5);
    float dd = length((uv - o) * vec2(asp, 1.0)) / (0.5 * sqrt(asp * asp + 1.0)) * 0.8;
    vec2 g1 = rot(0.26) * fc / sp, g2 = rot(0.26) * (fc + vec2(4.0, -3.0)) / sp;
    float e1 = length(fract(g1) - 0.5), e2 = length(fract(g2) - 0.5);
    float f = clamp(dd + (hash(floor(g1)) - 0.5) * 0.08, 0.0, 1.0);
    float r1 = clamp((A * 1.45 - f) * 2.4, 0.0, 1.0) * 0.75, r2 = clamp((A * 1.45 + 0.12 - f) * 2.4, 0.0, 1.0) * 0.75;
    float ink = 1.0 - smoothstep(r1 - 0.04, r1, e1), acc = 1.0 - smoothstep(r2 - 0.04, r2, e2);
    a = max(ink, acc);
    col = ink > 0.5 ? u_acc : u_acc2;
  } else if (k == 6) {     // Bauhaus: circle, square and triangle swell to cover
    vec2 p = (uv - 0.5) * vec2(asp, 1.0);
    float g = A * 1.7;
    float ci = length(p - vec2(0.32 * asp * 0.5, -0.05)) - g * 0.95;
    vec2 sq = rot((1.0 - A) * 1.2) * (p - vec2(-0.55 * asp * 0.5, 0.25));
    float sqd = max(abs(sq.x), abs(sq.y)) - g * 0.8;
    vec2 tp = p - vec2(-0.05, -0.32);
    float h = g * 1.1;
    float trd = max(-tp.y - h * 0.5, abs(tp.x) * 1.732 + tp.y - h * 0.5);
    if (trd < 0.0) { a = 1.0; col = u_acc2; }
    else if (sqd < 0.0) { a = 1.0; col = u_ink; }
    else if (ci < 0.0) { a = 1.0; col = u_acc; }
  } else if (k == 7) {     // constructivist grid: cells of the grid fill from their corner along a diagonal
    float nc = u_res.x < 700.0 ? 6.0 : 12.0, nr = u_res.x < 700.0 ? 10.0 : 8.0;
    vec2 g = uv * vec2(nc, nr), cid = floor(g), l = fract(g);
    float r = hash(cid + 1.3);
    float f = (cid.x / nc) * 0.55 + (cid.y / nr) * 0.3 + r * 0.15;
    float sa = clamp((A * 1.25 - f) / 0.22, 0.0, 1.0);
    a = step(l.x, sa) * step(l.y, sa) * step(0.001, sa);
    col = r > 0.8 ? u_acc : u_ink;
  } else {                 // torn: paper bands with ragged edges slide across from alternate sides
    float n = u_res.x < 700.0 ? 5.0 : 6.0;
    float y = uv.y + (noise(vec2(uv.x * 40.0, 2.0)) - 0.5) * 0.02;
    float bi = floor(y * n);
    float dir = mod(bi, 2.0) < 0.5 ? 1.0 : -1.0;
    float xs = dir > 0.0 ? uv.x : 1.0 - uv.x;
    float rag = (noise(vec2(uv.y * 90.0, bi * 7.0)) - 0.5) * 0.05;
    float f = xs * 0.72 + bi / n * 0.22 + rag;
    a = step(f, A * 1.1);
    float m = mod(bi, 3.0);
    col = m < 0.5 ? u_ink : (m < 1.5 ? u_acc : u_ink * 0.8 + u_paper * 0.2);
  }
  return vec4(col, a);
}
vec4 inHalf(int k, vec2 fc, vec2 uv, float asp, float I) {
  vec3 col = u_ink; float a = 0.0;
  if (k == 0) {            // dither: the same front sweeps on and leaves the new scene behind it
    float g = uv.x * 0.55 + uv.y * 0.45;
    float f = g * 0.78 + bayer8(fc / 4.0) * 0.22;
    float I2 = I * 1.06;
    a = 1.0 - step(f, I2);
    col = mix(u_ink, u_acc, step(f - I2, 0.05) * a);
  } else if (k == 1) {     // melt: the new scene pours in from the top, a glossy rim on its leading drips
    float x = uv.x * asp;
    float drip = fbm(vec2(x * 3.2 + 11.0, 4.3)) * 0.42 + noise(vec2(x * 26.0, 5.0)) * 0.07;
    float f = clamp(uv.y * 0.6 + drip * 0.9 - 0.02, 0.0, 1.0);
    float I2 = I * 1.14;
    float open = smoothstep(f - 0.004, f + 0.004, I2);
    float rim = (1.0 - open) * (1.0 - smoothstep(0.0, 0.024, f - I2));
    a = 1.0 - open;
    col = mix(u_gc, u_acc2, rim);
  } else if (k == 2) {     // ascii: the glyphs thin out from the middle and resolve into the new scene
    float cs = u_res.x < 700.0 ? 16.0 : 24.0;
    vec2 cell = floor(fc / vec2(cs * 0.62, cs)), cen = (cell + 0.5) * vec2(cs * 0.62, cs) / u_res;
    float r = hash(cell);
    float d = length((cen - 0.5) * vec2(asp, 1.0)) / (0.5 * sqrt(asp * asp + 1.0));
    float f = d * 0.55 + r * 0.42;
    float q = clamp((I * 1.45 - f) / 0.45, 0.0, 1.0);          // 0 solid, 1 resolved
    float idx = floor(clamp((1.0 - q) * 0.92 + r * 0.08, 0.05, 0.999) * 10.0);
    vec2 l = fract(fc / vec2(cs * 0.62, cs));
    float gly = texture2D(u_gly, vec2((idx + l.x) / 10.0, 1.0 - l.y)).a * (1.0 - smoothstep(0.7, 1.0, q));
    float bg = 1.0 - smoothstep(0.0, 0.55, q);
    a = max(bg, gly);
    col = mix(u_ink, u_acc, gly);
  } else if (k == 3) {     // shards: windows on the new scene fly in from all sides and lock, each with a lit edge
    float s = max(u_res.x, u_res.y) / 8.5;
    vec2 q = rot(0.36) * (fc - u_res * 0.5) / s;
    vec2 cid = floor(q), fq = fract(q);
    float tri = step(fq.y, fq.x);
    vec2 id = cid * 2.0 + vec2(tri, 0.0);
    float r = hash(id + 3.1), r2 = hash(id + 9.7);
    vec2 cn = tri > 0.5 ? vec2(0.6667, 0.3333) : vec2(0.3333, 0.6667);
    float d = length((cid + cn) * s / u_res);
    float f = clamp(r * 0.55 + d * 0.5, 0.0, 1.0);
    float sc = smoothstep(0.0, 1.0, clamp((I * 1.3 - f) / 0.3, 0.0, 1.0));
    vec2 dir = vec2(cos(r2 * 6.2832), sin(r2 * 6.2832));
    vec2 lp = fq - cn + dir * (1.0 - sc) * 1.6;
    mat2 rr = rot((1.0 - sc) * (r2 - 0.5) * 5.0);
    float win = inTri(tri, rr * lp / max(sc, 0.001) + cn) * step(0.001, sc);
    float lit = inTri(tri, rr * lp / max(sc + 0.08 * (1.0 - sc) + 0.02, 0.001) + cn) * step(0.001, sc) * (1.0 - win);
    a = 1.0 - win;
    col = lit > 0.5 ? (r > 0.5 ? u_acc : u_acc2) : u_ink;
  } else if (k == 4) {     // glitch: the bars slide off with a jitter that settles, fringes thinning as they go
    float rows = u_res.x < 700.0 ? 14.0 : 20.0;
    float row = floor(uv.y * rows + noise(vec2(uv.y * 3.0, 0.0)) * 2.0);
    float r = hash(vec2(row, 4.0)), r3 = hash(vec2(row, 8.0));
    float xs = r > 0.5 ? uv.x : 1.0 - uv.x;
    float F = I * 1.42 - r * 0.38;
    float xj = xs + (1.0 - I) * (r3 - 0.5) * 0.14;
    float sp = 0.026 * (1.0 - I) + 0.004;
    float c0 = step(F, xj), c1 = step(F, xj + sp), c2 = step(F, xj - sp);
    a = c1;
    col = c2 > 0.5 ? u_gc : (c0 > 0.5 ? u_acc2 : u_acc);
    col *= 1.0 - 0.18 * step(0.5, fract(fc.y / 3.0)) * c2;
  } else if (k == 5) {     // halftone: the new scene grows in through dots that swell until they merge
    float sp = u_res.x < 700.0 ? 12.0 : 16.0;
    vec2 o = vec2(0.58, 0.5);
    float dd = length((uv - o) * vec2(asp, 1.0)) / (0.5 * sqrt(asp * asp + 1.0)) * 0.8;
    vec2 g1 = rot(0.26) * fc / sp, g2 = rot(0.26) * (fc + vec2(4.0, -3.0)) / sp;
    float e1 = length(fract(g1) - 0.5), e2 = length(fract(g2) - 0.5);
    float f = clamp(dd + (hash(floor(g1)) - 0.5) * 0.08, 0.0, 1.0);
    float rh = clamp((I * 1.45 - f) * 2.4, 0.0, 1.0) * 0.76;
    float hole = 1.0 - smoothstep(rh - 0.04, rh, e1);
    float pk = (1.0 - smoothstep(rh + 0.02, rh + 0.06, e2)) * step(rh, 0.7);
    a = 1.0 - hole;
    col = pk > 0.5 ? u_acc2 : u_acc;
  } else if (k == 6) {     // Bauhaus: the three shapes hold while an iris with a red ring opens on the new scene
    vec2 p = (uv - 0.5) * vec2(asp, 1.0);
    float ci = length(p - vec2(0.32 * asp * 0.5, -0.05)) - 1.7 * 0.95;
    vec2 sq = p - vec2(-0.55 * asp * 0.5, 0.25);
    float sqd = max(abs(sq.x), abs(sq.y)) - 1.7 * 0.8;
    vec2 tp = p - vec2(-0.05, -0.32);
    float trd = max(-tp.y - 0.935, abs(tp.x) * 1.732 + tp.y - 0.935);
    a = 1.0; col = trd < 0.0 ? u_acc2 : (sqd < 0.0 ? u_ink : (ci < 0.0 ? u_acc : u_ink));
    float hole = length(p) - I * 1.25;
    if (hole < 0.0) { a = step(-0.035, hole) * step(0.02, I) * step(I, 0.98); col = u_acc; }
  } else if (k == 7) {     // constructivist grid: each cell slides back into its far corner
    float nc = u_res.x < 700.0 ? 6.0 : 12.0, nr = u_res.x < 700.0 ? 10.0 : 8.0;
    vec2 g = uv * vec2(nc, nr), cid = floor(g), l = fract(g);
    float r = hash(cid + 1.3);
    float f = (cid.x / nc) * 0.55 + (cid.y / nr) * 0.3 + r * 0.15;
    float sb = clamp((I * 1.25 - f) / 0.22, 0.0, 1.0);
    a = 1.0 - step(l.x, sb) * step(l.y, sb) * step(0.001, sb);
    col = r > 0.8 ? u_acc : u_ink;
  } else {                 // torn: the sheet tears from the right edge and peels back, its paper core showing
    float w = (1.0 - uv.x) * 0.8 + (1.0 - uv.y) * 0.2;
    float along = uv.y - uv.x * 0.25;
    float rag = (noise(vec2(along * 70.0, 3.0)) - 0.5) * 0.022 + (noise(vec2(along * 9.0, 7.0)) - 0.5) * 0.05;
    float S = I * 1.32 - 0.12;
    float e = w - S - rag;
    float fw = 0.11 * (1.0 - I * 0.6);
    if (e > 0.0) {
      float core = step(e, 0.006 + noise(vec2(along * 140.0, 1.0)) * 0.01);
      a = 1.0; col = core > 0.5 ? u_paper : u_ink * (0.72 + 0.28 * smoothstep(0.0, 0.05, e));
    } else if (e > -fw) {
      a = 1.0; col = mix(u_paper, u_paper * 0.7, clamp(-e / fw, 0.0, 1.0));
    }
  }
  return vec4(col, a);
}
vec3 midCol(int k) { return (k == 1 || k == 4) ? u_gc : (k == 5 ? u_acc : u_ink); }
void main() {
  vec2 fc = vec2(gl_FragCoord.x, u_res.y * u_dpr - gl_FragCoord.y) / u_dpr;   // css px, top-left origin
  vec2 uv = fc / u_res;
  float asp = u_res.x / u_res.y;
  int k = int(u_k + 0.5);
  vec4 c; float s;
  if (u_t < 0.5) { float o = clamp(u_t * 2.0, 0.0, 1.0); c = outHalf(k, fc, uv, asp, o); s = smoothstep(0.84, 1.0, o); }
  else { float i = clamp(u_t * 2.0 - 1.0, 0.0, 1.0); c = inHalf(k, fc, uv, asp, i); s = 1.0 - smoothstep(0.0, 0.14, i); }
  // the hand-off: whatever the trick left open fills to one solid frame at the midpoint (Bauhaus keeps its shapes)
  float m = k == 6 ? s * (1.0 - c.a) : s;
  c.rgb = mix(c.rgb, midCol(k), m); c.a = mix(c.a, 1.0, s);
  gl_FragColor = vec4(c.rgb * c.a, c.a);
}`;
  let prog, draw, U, gtex;
  try {
    prog = GL.prog(gl, GL.QUAD, FRAG); draw = GL.quad(gl, prog);
    U = Object.fromEntries(['u_res', 'u_t', 'u_k', 'u_dpr', 'u_ink', 'u_acc', 'u_acc2', 'u_paper', 'u_gly', 'u_gc'].map((k) => [k, gl.getUniformLocation(prog, k)]));
  } catch (err) { console.warn('tx: off', err); html.dataset.txgl = '0'; return { draw() {} }; }
  // the glyph atlas for the ascii dissolve: the tunnel's own ramp, white on clear
  const RAMP = ' .:-=+*#%@';
  document.fonts.ready.then(() => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 32;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = `700 28px ${cssv('--font-mono') || 'monospace'}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    [...RAMP].forEach((ch, i) => x.fillText(ch, i * 32 + 16, 17));
    gtex = GL.tex(gl, c);
  });
  let on = false, cols = null;
  const colours = () => { cols = { ink: rgb(cssv('--tx-ink')), acc: rgb(cssv('--tx-acc')), acc2: rgb(cssv('--tx-acc2')), paper: rgb(cssv('--tx-paper')), gc: rgb(cssv('--tx-glitch') || cssv('--tx-ink')) }; };
  addEventListener('resize', () => { cols = null; });
  canvas.addEventListener('webglcontextlost', () => { html.dataset.txgl = '0'; });
  html.dataset.txgl = '1';
  return {
    draw(kind, t) {
      if (kind == null || t <= 0.0005 || t >= 0.9995) {
        if (on) { GL.fit(canvas, gl); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); on = false; canvas.dataset.on = '0'; }
        return;
      }
      if (!cols) colours();
      on = true; canvas.dataset.on = '1'; canvas.dataset.kind = kind;
      GL.fit(canvas, gl);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.uniform2f(U.u_res, canvas.clientWidth, canvas.clientHeight);
      gl.uniform1f(U.u_t, t); gl.uniform1f(U.u_k, KINDS[kind]); gl.uniform1f(U.u_dpr, canvas.width / Math.max(1, canvas.clientWidth));
      gl.uniform3f(U.u_ink, ...cols.ink); gl.uniform3f(U.u_acc, ...cols.acc); gl.uniform3f(U.u_acc2, ...cols.acc2); gl.uniform3f(U.u_paper, ...cols.paper); gl.uniform3f(U.u_gc, ...cols.gc);
      if (gtex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gtex); gl.uniform1i(U.u_gly, 0); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      draw();
    },
  };
})();

// which trick each deck's transitions use: V4SKIN.tx[view] lists one kind per scene boundary (null: the v3 move alone)
const planOf = (d) => (SK.tx || {})[d.view.dataset.view] || [];
// a jump across several scenes plays no cover (no strobe): only a single step or a scrub draws one
const covered = (d) => html.dataset.txgl === '1' && !(d.tw && Math.abs(d.tw.to - d.tw.from) > 1.01);
for (const [view, d] of E.decks) {
  const plan = planOf(d);
  d.rest = Math.round(d.pos);
  const land0 = d.land.bind(d);
  d.land = function (q) { this.rest = Math.round(this.pos); return land0(q); };
  /* v5: the scenes on a covered boundary run on the two halves of the film. The leaving scene plays its exit in the
     first half and is gone by the midpoint, under the closed cover; the arriving scene is set in place under it and
     only its staged copy (--ain, data-stage) moves, starting as the cover opens. Backwards plays the same film in
     reverse. */
  d.v5 = (s, p, vin, vout, ain) => {
    if (!covered(d)) return [vin, vout, ain, false];
    let hide = false, txin = '';
    const k = s._k;
    if (k > 0 && plan[k - 1]) {
      const u = p - (s._a - 1);
      if (u > 0 && u < 1) { vin = u >= 0.5 ? 1 : 0; ain = clamp((u - 0.5) * 2); hide = u < 0.5; txin = '1'; }
    }
    if (k < d.scenes.length - 1 && plan[k]) {
      const u = p - s._b;
      if (u > 0 && u < 1) { vout = clamp(u * 2); hide = hide || u >= 0.5; }
    }
    if ((s.dataset.txin || '') !== txin) s.dataset.txin = txin;
    return [vin, vout, ain, hide];
  };
  d.hooks.push((p, R) => {
    if (E.deck !== d) return;
    let kind = null, t = 0;
    if (!R) for (let k = 0; k < d.scenes.length - 1; k++) {
      const s = d.scenes[k], u = p - s._b;
      if (u > 0 && u < 1) { kind = plan[k] || null; t = u; break; }
    }
    if (!covered(d)) kind = null;
    // the film runs in time order: going back, the scene we leave is the higher one, so the clock turns round
    const back = p < d.rest;
    html.dataset.tx = kind || '';
    TX.draw(kind, back ? 1 - t : t);
  });
  d.render();
}

addEventListener('viewchange', () => { E.PP.draw('hero', null); E.PP.draw('end', null); });

/* a jump across several scenes (a dot, a bar link, Run it again, a burst of keys) is one cut, not a sweep: a cover
   in the target scene's own colour fades in, the deck jumps under it, the cover fades out. One luminance change,
   so the six scenes' light and dark grounds never strobe past (WCAG 2.3.1: at most three flashes a second). */
const cut = document.createElement('div');
cut.className = 'fx-cut'; cut.setAttribute('aria-hidden', 'true');
document.body.appendChild(cut);
const ground = (el) => {
  for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(.*,\s*0\)$|transparent/.test(c)) return c; }
  return cssv('--tx-paper') || '#fff';
};
for (const [, d] of E.decks) {
  const go = d.goTo.bind(d), nx = d.next.bind(d);
  let pend = null;
  d.goTo = function (i, o = {}) {
    if (reduced()) return go(i, o);
    i = clamp(Math.round(i), 0, this.N - 1);
    if (pend !== null) { pend = i; return; }
    const from = this.tw ? this.pos : this.scrub !== null ? this.scrub : this.pos;
    if (Math.abs(i - from) <= 1.01) return go(i, o);
    pend = i; this.tw = null; this.scrub = null;
    cut.style.backgroundColor = ground(this.stops[i]);
    cut.classList.add('on');
    setTimeout(() => {
      const t = pend; pend = null;
      cut.style.backgroundColor = ground(this.stops[t]);
      this.tw = null; this.scrub = null; this.pos = t; this.render(); this.land();
      requestAnimationFrame(() => cut.classList.remove('on'));
    }, 230);
  };
  d.next = function (k, antic) { if (pend !== null) { pend = clamp(pend + k, 0, this.N - 1); return; } return nx(k, antic); };
}

/* ================= v5: one film per step, a steady wheel ================= */
/* A single step plays one film of FILM ms on a symmetric curve, so the two halves mirror each other and hand off at
   full speed at the midpoint. A step that starts mid-way (a released swipe) joins the same film where it stands. */
const FILM = 1000, COOL = 220;
const INOUT = E.bez(0.6, 0, 0.4, 1);
const INV = (y) => { let lo = 0, hi = 1; for (let n = 0; n < 24; n++) { const m = (lo + hi) / 2; if (INOUT(m) < y) lo = m; else hi = m; } return (lo + hi) / 2; };
function film(d, from, to) {
  const k = to > from ? to - 1 : to;
  const t0 = INV(clamp(from - k)), t1 = to > from ? 1 : 0;
  d.tw.dur = Math.max(240, FILM * Math.abs(t1 - t0));
  d.tw.ease = (u) => (k + INOUT(t0 + (t1 - t0) * u) - from) / (to - from);
}
for (const [, d] of E.decks) {
  const g4 = d.goTo.bind(d);
  d.goTo = function (i, o = {}) {
    g4(i, o);
    if (reduced() || !this.tw) return;
    const span = Math.abs(this.tw.to - this.tw.from);
    if (span > 1e-3 && span <= 1.01) film(this, this.tw.from, this.tw.to);
  };
}

/* The wheel and trackpad no longer scrub. One gesture starts one step; every wheel event after it is swallowed until
   the film ends plus a cooldown, and then until the gesture itself is over: a quiet gap, or a fresh push that rises
   well above the decaying momentum tail. So a flick, a fast wheel spin or a trackpad's inertia moves one scene. */
const W = { acc: 0, last: 0, mags: [], until: 0, armed: true };
addEventListener('wheel', (e) => {
  const d = E.deck;
  if (reduced() || !d || e.ctrlKey) return;
  e.preventDefault();
  let dy = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1);
  if (Math.abs(e.deltaX) > Math.abs(dy)) return;
  const now = performance.now(), gap = now - W.last, mag = Math.abs(dy);
  const prev = W.mags.length ? Math.max(...W.mags) : 0;
  W.last = now; W.mags.push(mag); if (W.mags.length > 4) W.mags.shift();
  if (now < W.until || d.tw || d.scrub !== null) { W.armed = false; W.acc = 0; return; }
  if (!W.armed) { if (gap > 180 || (mag > prev * 2.2 && mag > 14)) W.armed = true; else return; }
  if (gap > 180) W.acc = 0;
  W.acc += dy;
  if (Math.abs(W.acc) < 26) return;           // a trackpad starts small; a wheel notch fires at once
  const dir = Math.sign(W.acc);
  W.acc = 0; W.armed = false;
  const from = Math.round(d.pos), to = clamp(from + dir, 0, d.N - 1);
  if (to === from) return;
  d.goTo(to);
  W.until = now + (d.tw ? d.tw.dur : FILM) + COOL;
  html.dataset.wheel = String((+html.dataset.wheel || 0) + 1);   // the steady-scroll check counts steps here
}, { passive: false });

/* ================= kinetic split type: lines split into letters that rise in, follow the pointer, scatter out ================= */
function split(el) {
  if (el.dataset.split) return;
  el.dataset.split = '1';
  const host = el.closest('h1,h2');
  if (host && !host.hasAttribute('aria-label')) host.setAttribute('aria-label', host.textContent.replace(/\s+/g, ' ').trim());
  let i = +(host && host.dataset.chn) || 0;
  const walk = (node) => {
    for (const n of [...node.childNodes]) {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const ch of n.textContent) {
          if (/\s/.test(ch)) { frag.appendChild(document.createTextNode(ch)); continue; }
          const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; s.setAttribute('aria-hidden', 'true');
          const h = Math.sin((i + 1) * 12.9898) * 43758.5453; const r = h - Math.floor(h);
          s.style.setProperty('--i', i); s.style.setProperty('--j', (r * 2 - 1).toFixed(3)); s.style.setProperty('--r', ((r * 97 % 1) * 2 - 1).toFixed(3));
          frag.appendChild(s); i++;
        }
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && !n.classList.contains('vh')) walk(n);
    }
  };
  walk(el);
  if (host) host.dataset.chn = i;
}
$$('[data-split]').forEach((h) => $$(h.dataset.split, h).forEach(split));
// the letters near the pointer lift (mouse only, the hero and the call to action)
const lifts = $$('[data-lift]');
let liftRaf = 0, lx = -1e4, ly = -1e4;
function liftFrame() {
  liftRaf = 0;
  for (const h of lifts) {
    const sc = h.closest('.scene'); if (!sc || sc.dataset.vis !== '1' || reduced()) continue;
    for (const c of h.querySelectorAll('.ch')) {
      const r = c.getBoundingClientRect(); const dx = (r.left + r.width / 2 - lx) / 160, dy = (r.top + r.height / 2 - ly) / 220;
      const v = Math.exp(-(dx * dx + dy * dy));
      const old = +c.style.getPropertyValue('--lift') || 0, nv = old + (v - old) * 0.3;
      if (Math.abs(nv - old) > 0.002) { c.style.setProperty('--lift', nv.toFixed(3)); liftRaf = liftRaf || requestAnimationFrame(liftFrame); }
    }
  }
}
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; lx = e.clientX; ly = e.clientY; if (!liftRaf) liftRaf = requestAnimationFrame(liftFrame); }, { passive: true });
document.addEventListener('pointerleave', () => { lx = ly = -1e4; if (!liftRaf) liftRaf = requestAnimationFrame(liftFrame); });

/* ================= text scramble: mono labels decode into place when their scene lands ================= */
const GLY = '!<>-_\\/[]{}=+*^?#%01234567890ABCDEFXYZ';
function scramble(el, ms = 620) {
  if (reduced() || el._scr) return;
  const nodes = []; const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) if (tw.currentNode.textContent.trim()) nodes.push([tw.currentNode, tw.currentNode.textContent]);
  if (!nodes.length) return;
  const t0 = performance.now(); el._scr = 1;
  const total = nodes.reduce((n, [, s]) => n + s.length, 0);
  const step = (now) => {
    const u = clamp((now - t0) / ms); let k = 0;
    for (const [n, s] of nodes) {
      let out = '';
      for (const ch of s) { const done = k / total < u * 1.15 - 0.15; out += done || ch === ' ' || ch === '·' ? ch : GLY[(Math.random() * GLY.length) | 0]; k++; }
      n.textContent = out;
    }
    if (u < 1) requestAnimationFrame(step); else { for (const [n, s] of nodes) n.textContent = s; el._scr = 0; }
  };
  requestAnimationFrame(step);
}
$$('[data-scramble-hover]').forEach((el) => { el.addEventListener('pointerenter', () => scramble(el, 420)); el.addEventListener('focus', () => scramble(el, 420)); });

/* ================= counters: numbers count up when their scene lands ================= */
$$('[data-players]').forEach((el) => { el.dataset.count = el.dataset.players; });
function count(el) {
  const to = +el.dataset.count, from = +(el.dataset.from || 0), suf = el.dataset.suffix || '';
  if (reduced() || to === from) { el.textContent = to + suf; return; }
  const t0 = performance.now(), dur = +el.dataset.dur || 1100;
  const step = (now) => { const u = clamp((now - t0) / dur), e = 1 - Math.pow(1 - u, 3); el.textContent = Math.round(from + (to - from) * e) + suf; if (u < 1) requestAnimationFrame(step); };
  el.textContent = from + suf; requestAnimationFrame(step);
}

/* ================= odometer numerals: each scene's number rolls into place ================= */
function odo(host, n) {
  host.textContent = '';
  for (const d of String(n)) {
    const col = document.createElement('i'); col.className = 'od'; col.style.setProperty('--d', d);
    host.appendChild(col);
  }
}
for (const [, d] of E.decks) d.scenes.forEach((s, k) => {
  if (s.querySelector('.knum')) return;
  const kn = document.createElement('span'); kn.className = 'knum'; kn.setAttribute('aria-hidden', 'true');
  odo(kn, pad2(k + 1)); s.appendChild(kn);
  if (SK.gridlines) { const g = document.createElement('span'); g.className = 'gridlines'; g.setAttribute('aria-hidden', 'true'); g.innerHTML = Array.from({ length: 12 }, (_, k) => `<i style="--k:${k}"></i>`).join(''); s.prepend(g); }
});
$$('.lq-count b').forEach((b) => { b.classList.add('odo-host'); });

/* ================= magnetic cursor and buttons (mouse only) ================= */
const MAG = '.vb-btn,.again,.sg-pause,.as-pause,.nx,.back,.ct-links a,.mt,.bar nav a,[data-mag]';
const cur = document.createElement('div'); cur.className = 'v4-cur'; cur.setAttribute('aria-hidden', 'true'); cur.innerHTML = '<i></i>';
document.body.appendChild(cur);
const C = { x: -100, y: -100, tx: -100, ty: -100, raf: 0, el: null, last: 0 };
function curFrame(t) {
  C.raf = 0;
  const k = 1 - Math.exp(-(Math.min(50, t - (C.last || t)) / 1000) * 22); C.last = t;
  let tx = C.tx, ty = C.ty;
  if (C.el) {
    const r = C.el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    tx = cx + (C.tx - cx) * 0.35; ty = cy + (C.ty - cy) * 0.35;
    C.el.style.translate = `${((C.tx - cx) * 0.22).toFixed(1)}px ${((C.ty - cy) * 0.3).toFixed(1)}px`;
  }
  C.x += (tx - C.x) * k; C.y += (ty - C.y) * k;
  cur.style.transform = `translate3d(${C.x.toFixed(1)}px, ${C.y.toFixed(1)}px, 0)`;
  if (Math.abs(tx - C.x) + Math.abs(ty - C.y) > 0.3) C.raf = requestAnimationFrame(curFrame); else C.last = 0;
}
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || reduced() || !fine.matches) return;
  C.tx = e.clientX; C.ty = e.clientY;
  const m = e.target.closest && e.target.closest(MAG);
  if (m !== C.el) { if (C.el) C.el.style.translate = ''; C.el = m; cur.dataset.on = m ? 'mag' : 'free'; }
  const lnk = !m && e.target.closest && e.target.closest('a,button,input,.sg-scene');
  cur.dataset.on = m ? 'mag' : lnk ? 'link' : 'free';
  html.dataset.cursor = '1';
  if (!C.raf) C.raf = requestAnimationFrame(curFrame);
}, { passive: true });
document.addEventListener('pointerleave', () => { cur.dataset.on = 'off'; if (C.el) { C.el.style.translate = ''; C.el = null; } });
addEventListener('pointerdown', () => { cur.classList.remove('tap'); void cur.offsetWidth; cur.classList.add('tap'); });
addEventListener('motionchange', () => { if (reduced()) { cur.dataset.on = 'off'; if (C.el) C.el.style.translate = ''; C.el = null; } });

/* ================= 3D tilt: cards lean toward the pointer ================= */
$$('[data-tilt]').forEach((host) => $$(host.dataset.tilt, host).forEach((card) => {
  let raf = 0, px = 0, py = 0;
  const put = () => { raf = 0; card.style.rotate = `${(-py).toFixed(3)} ${px.toFixed(3)} 0 ${(Math.hypot(px, py) * 9).toFixed(2)}deg`; };
  card.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || reduced()) return;
    const r = card.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = (e.clientY - r.top) / r.height * 2 - 1;
    card.style.setProperty('--gx', ((px + 1) * 50).toFixed(1) + '%'); card.style.setProperty('--gy', ((py + 1) * 50).toFixed(1) + '%');
    card.classList.add('tilting'); if (!raf) raf = requestAnimationFrame(put);
  });
  card.addEventListener('pointerleave', () => { card.classList.remove('tilting'); card.style.rotate = ''; });
}));

/* ================= the brutalist poster triptych: the portrait printed three times, one as a colour negative ================= */
const heroImg = $('.s-hero .pp-photo img');
$$('[data-copy-of=hero]').forEach((img) => { if (heroImg) img.src = heroImg.src; });
$$('[data-z]').forEach((el) => el.style.setProperty('--dz', el.dataset.z));

/* ================= landing: each scene's land runs its numerals, counters, scrambles, stamps and glitch ================= */
function land(s) {
  s.classList.remove('v4-land'); void s.offsetWidth; s.classList.add('v4-land');
  $$('[data-count]', s).forEach(count);
  $$('[data-scramble]', s).forEach((el) => scramble(el));
  const g = $$('[data-glitch]', s); g.forEach((el) => { el.classList.remove('glitching'); void el.offsetWidth; el.classList.add('glitching'); });
}
const leave = (s) => s.classList.remove('v4-land');
new MutationObserver((ms) => {
  for (const m of ms) {
    const s = m.target;
    if (m.attributeName === 'class' && s.classList.contains('landed') && !(m.oldValue || '').includes('landed')) land(s);
    if (m.attributeName === 'data-vis' && s.dataset.vis === '0') leave(s);
  }
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class', 'data-vis'], attributeOldValue: true });
// reduced motion: everything rests on its final frame
function still() { if (!reduced()) return; $$('[data-count]').forEach((el) => { el.textContent = el.dataset.count + (el.dataset.suffix || ''); }); $$('.scene').forEach((s) => s.classList.add('v4-land')); }
addEventListener('motionchange', still);

/* ================= the intro: the hero's letters and numerals arrive once the fonts are in ================= */
document.fonts.ready.then(() => {
  html.dataset.v4 = 'ready';
  const first = E.deck && E.deck.scene();
  if (first && !reduced()) land(first);
  still();
  E.deck && E.deck.render();
});
})();
