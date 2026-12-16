/* brutalism.style.js: the canvas painters for the Brutalism v3 mock (posters, the chapter card, the lane). */
(window.PAINTERS = window.PAINTERS || {})['brutalism'] = (() => {
  const tok = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const C = () => ({ paper: tok('--paper'), ink: tok('--ink'), yel: tok('--yel') });
  const ANTON = (px) => `400 ${px}px Anton, Impact, 'Arial Narrow', sans-serif`;
  const MONO = (px) => `400 ${px}px 'Space Mono', monospace`;
  const BODY = (px, w = 700) => `${w} ${px}px Archivo, Arial, sans-serif`;
  function fitText(ctx, text, maxW, maxPx, font) {
    ctx.font = font(100);
    const w = ctx.measureText(text).width || 1;
    return Math.min(maxPx, Math.floor(100 * maxW / w));
  }
  function rules(ctx, w, h, col, n = 6, lw = 2) {
    ctx.fillStyle = col;
    for (let i = 1; i < n; i++) ctx.fillRect(Math.round(w * i / n), 0, lw, h);
  }
  function poster(ctx, w, h, p) {
    const k = window.SITE.projects.findIndex((q) => q.slug === p.slug);
    const c = C();
    const pal = [
      { bg: c.paper, fg: c.ink, band: c.yel, bandFg: c.ink, box: c.paper },
      { bg: c.ink, fg: c.paper, band: c.yel, bandFg: c.ink, box: c.paper },
      { bg: c.yel, fg: c.ink, band: c.ink, bandFg: c.yel, box: c.paper },
      { bg: c.paper, fg: c.ink, band: c.ink, bandFg: c.paper, box: c.yel },
    ][k % 4];
    const pad = w * 0.045, lw = 6;
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.5; rules(ctx, w, h, pal.fg, 6, 2); ctx.globalAlpha = 1;
    // top strip
    ctx.fillStyle = pal.fg; ctx.font = MONO(22); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fillText(`${p.no} / 04 — ENGINEERING`, pad, pad + 18);
    ctx.textAlign = 'right'; ctx.fillText('DEANTHONEEKING.COM', w - pad, pad + 18); ctx.textAlign = 'left';
    ctx.fillRect(0, pad + 36, w, lw);
    // the name: one or two Anton lines filling the width, the last on a band
    let y = pad + 40;
    const lines = p.lines.map((s) => s.toUpperCase());
    const sizes = lines.map((s) => fitText(ctx, s, w - pad * 2, lines.length > 1 ? 250 : 360, ANTON));
    const size = Math.min(...sizes);
    lines.forEach((s, i) => {
      ctx.font = ANTON(size);
      const m = ctx.measureText(s);
      const asc = m.actualBoundingBoxAscent, top = y + size * 0.08;
      const last = i === lines.length - 1;
      if (last) { ctx.fillStyle = pal.band; ctx.fillRect(pad - 10, top, m.width + 20, asc + size * 0.06); }
      ctx.fillStyle = last ? pal.bandFg : pal.fg;
      ctx.fillText(s, pad, top + asc + size * 0.02);
      y = top + asc + size * 0.06;
    });
    // bottom: tagline and stack on the left, the motif in a ruled box on the right
    const by = Math.max(y + 30, h * 0.56), bh = h - by - pad;
    const bx = w * 0.5, bw = w - bx - pad;
    ctx.fillStyle = pal.box; ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = c.ink; ctx.lineWidth = lw; ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = c.ink; ctx.fillRect(bx + 14, by + bh, bw, 14); ctx.fillRect(bx + bw, by + 14, 14, bh);
    const draw = window.MOTIF[p.slug];
    draw(ctx, bx + bw * 0.08, by + bh * 0.1, bw * 0.84, bh * 0.8, { ink: c.ink, paper: c.paper, acc: pal.box === c.yel ? c.ink : c.yel, lw: 4 });
    ctx.fillStyle = pal.fg;
    let ty = by + 4;
    if (p.tag) {
      ctx.font = BODY(34, 800); const t = p.tag.toUpperCase();
      const words = t.split(' '); let line = ''; const lines2 = [];
      for (const wd of words) { const tryl = line ? line + ' ' + wd : wd; if (ctx.measureText(tryl).width > bx - pad * 2) { lines2.push(line); line = wd; } else line = tryl; }
      lines2.push(line);
      lines2.forEach((l) => { ty += 40; ctx.fillText(l, pad, ty); });
      ty += 26;
    }
    ctx.font = BODY(22, 700);
    let cx = pad, cy = ty + 10;
    for (const s of p.stack) {
      const t = s.toUpperCase(); const tw = ctx.measureText(t).width + 24;
      if (cx + tw > bx - 20) { cx = pad; cy += 52; }
      ctx.strokeStyle = pal.fg; ctx.lineWidth = 3; ctx.strokeRect(cx, cy, tw, 42);
      ctx.fillText(t, cx + 12, cy + 29);
      cx += tw + 10;
    }
    ctx.font = ANTON(150); ctx.fillStyle = pal.fg; ctx.globalAlpha = 0.12; ctx.textAlign = 'left';
    ctx.fillText(p.no.slice(1), pad, h - pad); ctx.globalAlpha = 1;
  }
  // The chapter card the dither-burst burns: the portrait as a halftone print beside the chapter's name.
  function chapter(ctx, w, h) {
    const c = C();
    ctx.fillStyle = c.paper; ctx.fillRect(0, 0, w, h);
    const img = document.querySelector('.pp-photo img');
    const s = Math.min(h * 1.05, w * 0.62);
    if (img && img.complete) {
      ctx.save(); ctx.filter = 'grayscale(1) contrast(1.5) brightness(1.08)';
      ctx.drawImage(img, w * 0.02, h - s, s, s); ctx.restore();
    }
    ctx.fillStyle = c.ink;
    const narrow = w < 700;
    const fs = Math.min(narrow ? w * 0.36 : w * 0.2, h * 0.36);
    ctx.font = ANTON(fs); ctx.textAlign = 'right';
    ctx.fillText('PROJ-', w * 0.97, h * (narrow ? 0.3 : 0.42));
    ctx.fillText('ECTS', w * 0.97, h * (narrow ? 0.3 : 0.42) + fs * 0.92);
    ctx.font = MONO(Math.max(14, fs * 0.12)); ctx.fillText('Nº 04 — ENGINEERING', w * 0.97, h * (narrow ? 0.3 : 0.42) + fs * 1.25);
    ctx.fillRect(0, h * 0.06, w, 6);
    ctx.textAlign = 'left';
  }
  function lane(ctx, w, h, tracked) {
    const c = C();
    window.MOTIF.lane(ctx, w, h, tracked, { dark: '#161616', mid: '#2c2c2c', wood: '#caa36b', wood2: '#6d5233', ball: '#101010', ball2: '#5a5a5a', acc: c.yel, accInk: c.ink });
  }
  return { poster, chapter, lane };
})();
