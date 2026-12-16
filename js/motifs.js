/* motifs.js: line drawings each style paints into its posters, chapter cards and the lane frames.
   c = { ink, paper, acc, mute, lw } (colours as CSS strings, lw the base line width). */
window.MOTIF = (() => {
  const rr = (x, ctx, l, t, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(l, t, w, h, r) : ctx.rect(l, t, w, h); };
  function inplay(ctx, x, y, w, h, c) {
    const lw = c.lw;
    ctx.save(); ctx.lineWidth = lw; ctx.strokeStyle = c.ink; ctx.lineJoin = 'round';
    // the web page on the left, the phone on the right, a deep link between them
    const bw = w * 0.42, bh = h * 0.5, bx = x, by = y + h * 0.22;
    ctx.fillStyle = c.paper; ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh);
    ctx.beginPath(); ctx.moveTo(bx, by + bh * 0.16); ctx.lineTo(bx + bw, by + bh * 0.16); ctx.stroke();
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(bx + bh * 0.08 + i * bh * 0.09, by + bh * 0.08, lw * 0.9, 0, 7); ctx.fillStyle = c.ink; ctx.fill(); }
    ctx.fillStyle = c.ink;
    for (let i = 0; i < 4; i++) ctx.fillRect(bx + bw * 0.1, by + bh * (0.3 + i * 0.15), bw * (0.8 - (i % 2) * 0.25), lw * 1.6);
    const pw = w * 0.32, ph = h * 0.92, px = x + w - pw, py = y + h * 0.04;
    rr(0, ctx, px, py, pw, ph, pw * 0.14); ctx.fillStyle = c.paper; ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.acc; ctx.fillRect(px + pw * 0.1, py + ph * 0.1, pw * 0.8, ph * 0.24);
    ctx.strokeRect(px + pw * 0.1, py + ph * 0.1, pw * 0.8, ph * 0.24);
    ctx.fillStyle = c.ink; ctx.font = `800 ${Math.round(ph * 0.1)}px Archivo, Arial, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('2–1', px + pw / 2, py + ph * 0.27);
    ctx.font = `400 ${Math.round(ph * 0.035)}px 'Space Mono', monospace`;
    ctx.fillText("LIVE · 78'", px + pw / 2, py + ph * 0.16);
    for (let i = 0; i < 5; i++) {
      const ry = py + ph * (0.42 + i * 0.1);
      ctx.beginPath(); ctx.arc(px + pw * 0.18, ry, lw * 1.3, 0, 7); ctx.fill();
      ctx.fillRect(px + pw * 0.28, ry - lw * 0.8, pw * (0.55 - (i % 3) * 0.12), lw * 1.6);
    }
    // the link: an arrow from the page into the phone
    ctx.strokeStyle = c.acc === c.paper ? c.ink : c.acc; ctx.lineWidth = lw * 2.2;
    const ax = bx + bw + lw * 3, ay = by + bh * 0.5, ex = px - lw * 4;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.bezierCurveTo(ax + (ex - ax) * 0.5, ay - h * 0.25, ex - (ex - ax) * 0.3, ay - h * 0.2, ex, ay - h * 0.05); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex - lw * 5, ay - h * 0.05 - lw * 5); ctx.lineTo(ex, ay - h * 0.05); ctx.lineTo(ex - lw * 6, ay - h * 0.05 + lw * 3); ctx.stroke();
    ctx.restore();
  }
  function pins(ctx, cx, top, s, col) {
    ctx.fillStyle = col;
    for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) { ctx.beginPath(); ctx.arc(cx + (k - r / 2) * s, top + (3 - r) * s * 0.8, s * 0.28, 0, 7); ctx.fill(); }
  }
  function bowling(ctx, x, y, w, h, c) {
    const lw = c.lw;
    ctx.save(); ctx.strokeStyle = c.ink; ctx.lineWidth = lw;
    const cx = x + w / 2, top = y + h * 0.12, bot = y + h, tw = w * 0.16, bw = w * 0.62;
    ctx.beginPath(); ctx.moveTo(cx - tw / 2, top); ctx.lineTo(cx - bw / 2, bot); ctx.lineTo(cx + bw / 2, bot); ctx.lineTo(cx + tw / 2, top); ctx.closePath();
    ctx.fillStyle = c.paper; ctx.fill(); ctx.stroke();
    ctx.lineWidth = lw * 0.5;
    for (let i = 1; i < 8; i++) { const f = i / 8; ctx.beginPath(); ctx.moveTo(cx - tw / 2 + tw * f, top); ctx.lineTo(cx - bw / 2 + bw * f, bot); ctx.stroke(); }
    pins(ctx, cx, top - h * 0.1, tw * 0.3, c.ink);
    // the tracked path: a hook toward the pocket, with sample dots
    ctx.strokeStyle = c.acc; ctx.lineWidth = lw * 2.4; ctx.setLineDash([]);
    const P = (t) => [cx + bw * 0.2 * (1 - t) - tw * 0.1 * t + Math.sin(t * 3.1) * bw * 0.12 * (1 - t), bot - (bot - top) * t];
    ctx.beginPath(); for (let i = 0; i <= 40; i++) { const [px, py] = P(i / 40 * 0.92); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke();
    ctx.fillStyle = c.ink;
    for (let i = 0; i <= 8; i++) { const [px, py] = P(i / 8 * 0.92); ctx.beginPath(); ctx.arc(px, py, lw * (1.8 - i * 0.12), 0, 7); ctx.fill(); }
    const [bx, by] = P(0.02); ctx.beginPath(); ctx.arc(bx, by, w * 0.05, 0, 7); ctx.fill();
    ctx.restore();
  }
  function kingdom(ctx, x, y, w, h, c) {
    const lw = c.lw; ctx.save(); ctx.lineWidth = lw; ctx.strokeStyle = c.ink;
    const cw = (w - lw * 8) / 3, ch = (h - lw * 6) / 2;
    for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) {
      const l = x + k * (cw + lw * 4), t = y + r * (ch + lw * 6);
      ctx.fillStyle = (r + k) % 3 === 1 ? c.acc : c.paper; ctx.fillRect(l, t, cw, ch); ctx.strokeRect(l, t, cw, ch);
      ctx.fillStyle = c.ink; ctx.font = `400 ${Math.round(ch * 0.11)}px 'Space Mono', monospace`; ctx.textAlign = 'left';
      ctx.fillText(`QUEST ${r * 3 + k + 1}`, l + cw * 0.1, t + ch * 0.2);
      ctx.fillRect(l + cw * 0.1, t + ch * 0.32, cw * 0.7, lw * 1.4); ctx.fillRect(l + cw * 0.1, t + ch * 0.44, cw * 0.5, lw * 1.4);
      ctx.strokeRect(l + cw * 0.1, t + ch * 0.68, cw * 0.8, ch * 0.14);
      ctx.fillRect(l + cw * 0.1, t + ch * 0.68, cw * 0.8 * ((r * 3 + k + 2) % 5 + 1) / 6, ch * 0.14);
    }
    ctx.restore();
  }
  function scribe(ctx, x, y, w, h, c) {
    const lw = c.lw; ctx.save(); ctx.fillStyle = c.ink; ctx.strokeStyle = c.ink; ctx.lineWidth = lw;
    const n = 22, bw = (w * 0.44) / n;
    for (let i = 0; i < n; i++) { const a = Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)) * 0.8 + 0.12; ctx.fillRect(x + i * bw, y + h / 2 - h * a / 2, bw * 0.55, h * a); }
    ctx.lineWidth = lw * 2.2; ctx.strokeStyle = c.acc;
    const ax = x + w * 0.48, ex = x + w * 0.6;
    ctx.beginPath(); ctx.moveTo(ax, y + h / 2); ctx.lineTo(ex, y + h / 2); ctx.moveTo(ex - lw * 5, y + h / 2 - lw * 5); ctx.lineTo(ex, y + h / 2); ctx.lineTo(ex - lw * 5, y + h / 2 + lw * 5); ctx.stroke();
    ctx.fillStyle = c.paper; ctx.lineWidth = lw; ctx.strokeStyle = c.ink;
    const px = x + w * 0.66, pw = w * 0.34; ctx.fillRect(px, y, pw, h); ctx.strokeRect(px, y, pw, h);
    ctx.fillStyle = c.ink;
    for (let i = 0; i < 9; i++) ctx.fillRect(px + pw * 0.12, y + h * (0.12 + i * 0.09), pw * (0.76 - ((i * 37) % 5) * 0.08), lw * 1.3);
    ctx.restore();
  }
  // A lane frame as a camera sees it; tracked adds the vision layer: path, speed, pin boxes, readout.
  function lane(ctx, w, h, tracked, c) {
    ctx.save();
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, c.dark); g.addColorStop(1, c.mid);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const cx = w * 0.5, top = h * 0.2, bot = h * 1.02, tw = w * 0.14, bw = w * 0.9;
    const lg = ctx.createLinearGradient(0, top, 0, bot); lg.addColorStop(0, c.wood2); lg.addColorStop(1, c.wood);
    ctx.beginPath(); ctx.moveTo(cx - tw / 2, top); ctx.lineTo(cx - bw / 2, bot); ctx.lineTo(cx + bw / 2, bot); ctx.lineTo(cx + tw / 2, top); ctx.closePath(); ctx.fillStyle = lg; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1;
    for (let i = 1; i < 39; i++) { const f = i / 39; ctx.beginPath(); ctx.moveTo(cx - tw / 2 + tw * f, top); ctx.lineTo(cx - bw / 2 + bw * f, bot); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    for (let i = 0; i < 7; i++) { const f = (i + 0.5) / 7; const yy = top + (bot - top) * 0.62; const ww = tw + (bw - tw) * 0.62; ctx.beginPath(); ctx.moveTo(cx - ww / 2 + ww * f, yy - 8); ctx.lineTo(cx - ww / 2 + ww * f - 6, yy + 6); ctx.lineTo(cx - ww / 2 + ww * f + 6, yy + 6); ctx.fill(); }
    const s = tw * 0.22;
    for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) {
      const px = cx + (k - r / 2) * s, py = top - (3 - r) * s * 0.5 - s * 0.2;
      ctx.fillStyle = '#f5f3ee'; ctx.beginPath(); ctx.ellipse(px, py, s * 0.22, s * 0.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#c8202b'; ctx.fillRect(px - s * 0.2, py - s * 0.28, s * 0.4, s * 0.07);
    }
    const P = (t) => [cx + bw * 0.28 * (1 - t) - tw * 0.08 * t + Math.sin(t * 3.0) * bw * 0.1 * (1 - t), bot - (bot - top) * t * 0.98];
    const [bx, by] = P(0.36), br = w * 0.045 * (1 - 0.36 * 0.6);
    const bg = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.4, br * 0.1, bx, by, br);
    bg.addColorStop(0, c.ball2); bg.addColorStop(1, c.ball); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(bx, by, br, 0, 7); ctx.fill();
    // a little sensor grain on the raw frame
    if (!tracked) { ctx.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 900; i++) ctx.fillRect((i * 97.13) % w, (i * 57.71) % h, 1.5, 1.5); }
    if (tracked) {
      ctx.strokeStyle = c.acc; ctx.lineWidth = Math.max(2, w * 0.006); ctx.setLineDash([]);
      ctx.beginPath(); for (let i = 0; i <= 50; i++) { const [px, py] = P(i / 50 * 0.97); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke();
      ctx.fillStyle = c.acc; for (let i = 0; i <= 10; i++) { const [px, py] = P(i / 10 * 0.97); ctx.beginPath(); ctx.arc(px, py, Math.max(2.5, w * 0.006), 0, 7); ctx.fill(); }
      ctx.strokeStyle = c.acc; ctx.lineWidth = 2;
      ctx.strokeRect(bx - br * 1.4, by - br * 1.4, br * 2.8, br * 2.8);
      ctx.strokeRect(cx - s * 2, top - s * 2.1, s * 4, s * 2.3);
      const fs = Math.max(11, Math.round(w * 0.022));
      ctx.font = `700 ${fs}px 'Space Mono', monospace`;
      const tag = (t, x0, y0) => { const m = ctx.measureText(t).width; ctx.fillStyle = c.acc; ctx.fillRect(x0, y0 - fs, m + fs * 0.8, fs * 1.45); ctx.fillStyle = c.accInk; ctx.fillText(t, x0 + fs * 0.4, y0 + fs * 0.12); };
      tag('17.8 MPH', bx + br * 1.6, by);
      tag('ENTRY 17.5°', bx + br * 1.6, by + fs * 1.8);
      tag('POCKET 1-3', cx + s * 2.3, top - s * 0.8);
      tag('FRAME 07 · BALL 2', w * 0.04, h * 0.08);
    }
    ctx.restore();
  }
  return { inplay, bowling, kingdom, scribe, lane };
})();
