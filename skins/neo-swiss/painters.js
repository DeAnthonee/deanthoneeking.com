/* swiss.style.js: the canvas painters for the Neo-Swiss v3 mock (posters, the chapter card, the lane). */
(window.PAINTERS = window.PAINTERS || {})['neo-swiss'] = (() => {
  const tok = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const C = () => ({ paper: tok('--paper'), paper2: tok('--paper-2'), ink: tok('--ink'), red: tok('--red'), redInk: tok('--red-ink'), mute: tok('--mute'), white: '#ffffff' });
  const DISP = (px) => `800 ${px}px Archivo, Arial, sans-serif`;
  const BODY = (px, w = 700) => `${w} ${px}px Archivo, Arial, sans-serif`;
  const MONO = (px) => `400 ${px}px 'Space Mono', monospace`;
  const track = (ctx, em) => { if ('letterSpacing' in ctx) ctx.letterSpacing = em; };
  function grid(ctx, w, h, col, pad, n = 12, gut = 18) {
    ctx.fillStyle = col;
    const cw = (w - pad * 2 + gut) / n;
    for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(pad + i * cw - gut / 2), 0, 1, h);
  }
  function fit(ctx, text, maxW, maxPx) {
    ctx.font = DISP(100); track(ctx, '-6px');
    const w = ctx.measureText(text).width || 1;
    return Math.min(maxPx, Math.floor(100 * maxW / w));
  }
  function poster(ctx, w, h, p) {
    const k = window.SITE.projects.findIndex((q) => q.slug === p.slug);
    const c = C();
    const pal = [
      { bg: c.paper, fg: c.ink, dot: c.red, line: 'rgba(17,17,16,.14)', box: c.paper2, acc: c.red, sub: c.redInk },
      { bg: c.ink, fg: c.paper, dot: c.red, line: 'rgba(255,255,255,.12)', box: c.paper, acc: c.red, sub: c.red },
      { bg: c.redInk, fg: c.white, dot: c.ink, line: 'rgba(255,255,255,.18)', box: c.paper, acc: c.redInk, sub: c.white },
      { bg: c.paper2, fg: c.ink, dot: c.red, line: 'rgba(17,17,16,.14)', box: c.paper, acc: c.red, sub: c.redInk },
    ][k % 4];
    const pad = w * 0.05;
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, w, h);
    grid(ctx, w, h, pal.line, pad);
    // the red disc: the one round thing on the sheet, behind the motif
    const R = h * 0.36;
    ctx.fillStyle = pal.dot === c.ink ? c.ink : c.red;
    ctx.beginPath(); ctx.arc(w - pad - R * 0.9, h - pad - R * 0.95, R, 0, 7); ctx.fill();
    // top strip
    ctx.fillStyle = pal.fg; ctx.font = MONO(22); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; track(ctx, '0px');
    ctx.fillText(`${p.no} / 04 — Engineering`, pad, pad + 18);
    ctx.textAlign = 'right'; ctx.fillText('deanthoneeking.com', w - pad, pad + 18); ctx.textAlign = 'left';
    ctx.fillRect(pad, pad + 34, w - pad * 2, 3);
    // the name, tight, with the red full stop
    const lines = p.lines;
    const size = Math.min(...lines.map((s, i) => fit(ctx, s + (i === lines.length - 1 ? '.' : ''), w - pad * 2, lines.length > 1 ? 230 : 300)));
    let y = pad + 44;
    ctx.font = DISP(size); track(ctx, `${(-0.06 * size).toFixed(1)}px`);
    lines.forEach((s, i) => {
      const m = ctx.measureText(s);
      y += m.actualBoundingBoxAscent + (i ? size * 0.08 : size * 0.06);
      ctx.fillStyle = pal.fg; ctx.fillText(s, pad - size * 0.04, y);
      if (i === lines.length - 1) { ctx.fillStyle = pal.dot; ctx.fillText('.', pad - size * 0.04 + m.width, y); }
    });
    // the motif sits on the disc, in a paper card
    const bw = w * 0.4, bh = h * 0.36, bx = w - pad - bw, by = h - pad - bh;
    ctx.fillStyle = pal.box; ctx.fillRect(bx, by, bw, bh);
    window.MOTIF[p.slug](ctx, bx + bw * 0.08, by + bh * 0.1, bw * 0.84, bh * 0.8, { ink: c.ink, paper: c.paper, acc: c.red, lw: 4 });
    // tagline and stack, bottom left, on the grid
    track(ctx, '0px');
    let ty = Math.max(y + 60, h * 0.6);
    if (p.tag) {
      ctx.fillStyle = pal.sub; ctx.font = BODY(32, 800);
      const words = p.tag.split(' '); let line = ''; const out = [];
      for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > bx - pad * 2) { out.push(line); line = wd; } else line = t; }
      out.push(line);
      out.forEach((l) => { ctx.fillText(l, pad, ty); ty += 38; });
      ty += 6;
    }
    ctx.font = BODY(20, 700); ctx.strokeStyle = pal.fg; ctx.fillStyle = pal.fg; ctx.lineWidth = 2;
    let cx = pad, cy = ty;
    for (const s of p.stack) {
      const tw = ctx.measureText(s).width + 32;
      if (cx + tw > bx - 20) { cx = pad; cy += 50; }
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx, cy, tw, 40, 20) : ctx.rect(cx, cy, tw, 40); ctx.stroke();
      ctx.fillText(s, cx + 16, cy + 27);
      cx += tw + 10;
    }
  }
  // The chapter card the dither-burst burns: the cutout as a print beside the chapter's name.
  function chapter(ctx, w, h) {
    const c = C();
    ctx.fillStyle = c.paper; ctx.fillRect(0, 0, w, h);
    const pad = Math.max(16, w * 0.03);
    grid(ctx, w, h, 'rgba(17,17,16,.14)', pad, w < 700 ? 4 : 12);
    const narrow = w < 700;
    const s = narrow ? Math.min(w * 0.95, h * 0.55) : Math.min(h * 0.98, w * 0.5);
    const R = s * 0.42;
    ctx.fillStyle = c.ink; ctx.beginPath(); ctx.arc(narrow ? w / 2 : w * 0.28, h - s * 0.5, R, 0, 7); ctx.fill();
    const img = document.querySelector('.pp-photo img');
    if (img && img.complete) {
      ctx.save(); ctx.filter = 'grayscale(1) contrast(1.4) brightness(1.1)';
      ctx.drawImage(img, narrow ? (w - s) / 2 : w * 0.28 - s / 2, h - s, s, s); ctx.restore();
    }
    const fs = narrow ? Math.min(w * 0.22, h * 0.13) : Math.min(w * 0.13, h * 0.24);
    ctx.fillStyle = c.ink; ctx.font = DISP(fs); track(ctx, `${(-0.06 * fs).toFixed(1)}px`); ctx.textAlign = narrow ? 'left' : 'right';
    const x = narrow ? pad : w - pad, y0 = narrow ? h * 0.2 : h * 0.4;
    ctx.fillText('Projects', x - (narrow ? 0 : ctx.measureText('.').width), y0 + fs * 0.88);
    const m = ctx.measureText('Projects');
    ctx.fillStyle = c.red; ctx.textAlign = 'left';
    ctx.fillText('.', (narrow ? pad + m.width : w - pad - ctx.measureText('.').width), y0 + fs * 0.88);
    track(ctx, '0px'); ctx.fillStyle = c.redInk; ctx.font = MONO(Math.max(13, fs * 0.11)); ctx.textAlign = narrow ? 'left' : 'right';
    ctx.fillText('04 — Engineering', x, y0 + fs * 1.3);
    ctx.textAlign = 'left';
  }
  function lane(ctx, w, h, tracked) {
    const c = C();
    window.MOTIF.lane(ctx, w, h, tracked, { dark: '#1a1a19', mid: '#2e2d2b', wood: '#d0ab76', wood2: '#76593a', ball: '#121212', ball2: '#5c5b58', acc: c.red, accInk: c.white });
  }
  return { poster, chapter, lane };
})();
