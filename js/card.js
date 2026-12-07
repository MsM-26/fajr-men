/* رجال الفجر — مولّد صورة اليوم على canvas (client-side, no server) */
'use strict';

const Card = (function () {
  const W = 1080;
  const H = 1350;

  let canvas = null;
  let ctx = null;
  let photo = null;      // HTMLImageElement
  let zoom = 100;        // 100 = cover fit
  let ox = 0;
  let oy = 0;
  let last = null;       // last draw payload
  let crescentCache = null;

  const GOLD = '#F0C063';
  const GOLD_SOFT = 'rgba(240,192,99,.75)';
  const INK = '#080B18';

  /* ------------------------------------------------------------ helpers */
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, weight, opts) {
    opts = opts || {};
    ctx.font = (weight || 600) + ' ' + size + 'px Cairo, system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = opts.align || 'center';
    ctx.textBaseline = 'alphabetic';
    try { ctx.direction = opts.rtl ? 'rtl' : 'ltr'; } catch (e) { /* old browsers */ }
    if (opts.spacing) { try { ctx.letterSpacing = opts.spacing + 'px'; } catch (e) {} }
    if (opts.maxWidth) ctx.fillText(str, x, y, opts.maxWidth);
    else ctx.fillText(str, x, y);
    if (opts.spacing) { try { ctx.letterSpacing = '0px'; } catch (e) {} }
  }

  function wrapLines(str, maxWidth, font) {
    ctx.font = font;
    const words = String(str).split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = words[i];
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function seeded(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /* --------------------------------------------------------- backdrop art */
  function drawBackdrop() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0.00, '#0A1030');
    g.addColorStop(0.34, '#1E2350');
    g.addColorStop(0.58, '#4A3A63');
    g.addColorStop(0.76, '#8E5A56');
    g.addColorStop(0.90, '#C98552');
    g.addColorStop(1.00, '#EDAE68');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const sun = ctx.createRadialGradient(W * 0.5, H * 0.86, 0, W * 0.5, H * 0.86, W * 0.85);
    sun.addColorStop(0, 'rgba(255,214,150,.55)');
    sun.addColorStop(0.35, 'rgba(255,170,96,.20)');
    sun.addColorStop(1, 'rgba(255,170,96,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, W, H);

    const rand = seeded(20260101);
    for (let i = 0; i < 110; i++) {
      const x = rand() * W;
      const y = rand() * H * 0.55;
      const r = rand() * 2.2 + 0.6;
      const a = (1 - y / (H * 0.6)) * (0.35 + rand() * 0.55);
      ctx.beginPath();
      ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // distant skyline for depth
    ctx.fillStyle = 'rgba(9,12,28,.45)';
    const dB = H * 0.885;
    [-1, 1].forEach(function (dir) {
      const mx = W / 2 + dir * 300;
      ctx.fillRect(mx - 12, dB - 250, 24, 252);
      ctx.beginPath();
      ctx.moveTo(mx - 12, dB - 250);
      ctx.lineTo(mx, dB - 292);
      ctx.lineTo(mx + 12, dB - 250);
      ctx.closePath();
      ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(W / 2 + 480, dB - 60, 86, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W / 2 - 480, dB - 60, 86, Math.PI, 0);
    ctx.fill();

    drawMosque();
  }

  function drawMosque() {
    const baseY = H * 0.905;
    ctx.fillStyle = INK;
    ctx.fillRect(0, baseY, W, H - baseY);

    const cx = W / 2;
    const half = 215;
    const top = baseY - 300;

    // main onion dome
    ctx.beginPath();
    ctx.moveTo(cx - half, baseY + 2);
    ctx.bezierCurveTo(cx - half, baseY - 200, cx - half * 0.60, top, cx, top);
    ctx.bezierCurveTo(cx + half * 0.60, top, cx + half, baseY - 200, cx + half, baseY + 2);
    ctx.closePath();
    ctx.fill();

    // finial
    ctx.strokeStyle = INK;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(cx, top);
    ctx.lineTo(cx, top - 62);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, top - 74, 15, 0, Math.PI * 2);
    ctx.fill();

    // minarets
    [-1, 1].forEach(function (dir) {
      const mx = cx + dir * 395;
      ctx.fillStyle = INK;
      ctx.fillRect(mx - 27, baseY - 430, 54, 432);
      ctx.fillRect(mx - 42, baseY - 336, 84, 17);
      ctx.fillRect(mx - 37, baseY - 244, 74, 15);
      ctx.beginPath();
      ctx.moveTo(mx - 27, baseY - 430);
      ctx.lineTo(mx, baseY - 505);
      ctx.lineTo(mx + 27, baseY - 430);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(mx, baseY - 522, 12, 0, Math.PI * 2);
      ctx.fill();
    });

    // side domes
    [-1, 1].forEach(function (dir) {
      const sx = cx + dir * 660;
      const sr = 118;
      ctx.beginPath();
      ctx.moveTo(sx - sr, baseY + 2);
      ctx.bezierCurveTo(sx - sr, baseY - 120, sx - sr * 0.5, baseY - 190, sx, baseY - 190);
      ctx.bezierCurveTo(sx + sr * 0.5, baseY - 190, sx + sr, baseY - 120, sx + sr, baseY + 2);
      ctx.closePath();
      ctx.fill();
    });

    // arcade arches
    ctx.fillStyle = 'rgba(8,11,24,.92)';
    for (let i = 0; i < 7; i++) {
      const ax = cx - 300 + i * 100;
      ctx.beginPath();
      ctx.moveTo(ax - 26, baseY + 46);
      ctx.lineTo(ax - 26, baseY - 20);
      ctx.arc(ax, baseY - 20, 26, Math.PI, 0);
      ctx.lineTo(ax + 26, baseY + 46);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,205,140,.10)';
      ctx.fill();
    }
  }

  /* ------------------------------------------------------------- the photo */
  function clampOffsets() {
    if (!photo) return;
    const s = Math.max(W / photo.width, H / photo.height) * (zoom / 100);
    const w = photo.width * s;
    const h = photo.height * s;
    const maxX = Math.max(0, (w - W) / 2);
    const maxY = Math.max(0, (h - H) / 2);
    ox = Math.min(maxX, Math.max(-maxX, ox));
    oy = Math.min(maxY, Math.max(-maxY, oy));
  }

  function drawPhoto() {
    clampOffsets();
    const s = Math.max(W / photo.width, H / photo.height) * (zoom / 100);
    const w = photo.width * s;
    const h = photo.height * s;
    ctx.drawImage(photo, (W - w) / 2 + ox, (H - h) / 2 + oy, w, h);
  }

  function drawScrims() {
    let g = ctx.createLinearGradient(0, 0, 0, H * 0.34);
    g.addColorStop(0, 'rgba(5,7,16,.72)');
    g.addColorStop(1, 'rgba(5,7,16,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H * 0.34);

    g = ctx.createLinearGradient(0, H * 0.38, 0, H);
    g.addColorStop(0, 'rgba(5,7,16,0)');
    g.addColorStop(0.45, 'rgba(5,7,16,.62)');
    g.addColorStop(0.78, 'rgba(5,7,16,.88)');
    g.addColorStop(1, 'rgba(5,7,16,.96)');
    ctx.fillStyle = g;
    ctx.fillRect(0, H * 0.38, W, H * 0.62);

    // warm grade
    ctx.fillStyle = 'rgba(255,170,90,.05)';
    ctx.fillRect(0, 0, W, H);
  }

  /* -------------------------------------------------------------- frame */
  function crescent(size) {
    if (crescentCache && crescentCache.size === size) return crescentCache.canvas;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const x = c.getContext('2d');
    const r = size * 0.42;
    x.fillStyle = GOLD;
    x.beginPath();
    x.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    x.fill();
    x.globalCompositeOperation = 'destination-out';
    x.beginPath();
    x.arc(size / 2 + r * 0.42, size / 2 - r * 0.34, r * 0.88, 0, Math.PI * 2);
    x.fill();
    crescentCache = { size: size, canvas: c };
    return c;
  }

  function drawFrame(rtl) {
    const inset = 38;
    rr(inset, inset, W - inset * 2, H - inset * 2, 42);
    ctx.strokeStyle = 'rgba(240,192,99,.85)';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    rr(inset + 13, inset + 13, W - (inset + 13) * 2, H - (inset + 13) * 2, 34);
    ctx.strokeStyle = 'rgba(240,192,99,.30)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // corner ticks
    const c = 34;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const corners = [
      [inset + 22, inset + 22, 1, 1],
      [W - inset - 22, inset + 22, -1, 1],
      [inset + 22, H - inset - 22, 1, -1],
      [W - inset - 22, H - inset - 22, -1, -1],
    ];
    corners.forEach(function (k) {
      ctx.beginPath();
      ctx.moveTo(k[0], k[1] + c * k[3]);
      ctx.lineTo(k[0], k[1]);
      ctx.lineTo(k[0] + c * k[2], k[1]);
      ctx.stroke();
    });
  }

  function drawBrand(rtl) {
    const cy = 132;
    const mark = crescent(74);
    const label = rtl ? 'رجال الفجر' : 'FAJR MEN';

    ctx.font = '700 46px Cairo, system-ui, sans-serif';
    const textW = ctx.measureText(label).width;
    const markW = 52;
    const gap = 22;
    const totalW = markW + gap + textW;
    const startX = (W - totalW) / 2;

    ctx.drawImage(mark, startX, cy - markW / 2 - 6, markW, markW);

    if (rtl) {
      // mark on the left, the Arabic word to its right (RTL start edge)
      text(label, startX + totalW, cy + 14, 46, '#FFFFFF', 700, { align: 'start', rtl: true });
    } else {
      text(label, startX + markW + gap, cy + 14, 46, '#FFFFFF', 700, { align: 'start', spacing: 3 });
    }

    text(rtl ? 'FAJR MEN' : 'رجال الفجر', W / 2, cy + 62, 22,
      'rgba(240,192,99,.9)', 600, { spacing: rtl ? 6 : 5, rtl: !rtl });
  }

  /* --------------------------------------------------------- text block */
  function drawBlock(data) {
    const padX = 108;
    const maxW = W - padX * 2;
    const rtl = !!data.rtl;
    let y = H - 96;

    // country · gregorian · hijri
    text(data.meta, W / 2, y, 25, 'rgba(255,255,255,.72)', 500, { rtl: rtl });
    y -= 52;

    // name
    let nameSize = 54;
    ctx.font = '800 ' + nameSize + 'px Cairo, system-ui, sans-serif';
    while (ctx.measureText(data.name).width > maxW && nameSize > 30) {
      nameSize -= 2;
      ctx.font = '800 ' + nameSize + 'px Cairo, system-ui, sans-serif';
    }
    text(data.name, W / 2, y, nameSize, '#FFFFFF', 800, { rtl: rtl });
    y -= 70;

    // divider
    const dg = ctx.createLinearGradient(W / 2 - 110, 0, W / 2 + 110, 0);
    dg.addColorStop(0, 'rgba(240,192,99,0)');
    dg.addColorStop(0.5, 'rgba(240,192,99,.9)');
    dg.addColorStop(1, 'rgba(240,192,99,0)');
    ctx.fillStyle = dg;
    ctx.fillRect(W / 2 - 110, y, 220, 2);
    y -= 46;

    // quote ref
    text(data.quoteRef, W / 2, y, 24, GOLD_SOFT, 600, { rtl: rtl });
    y -= 46;

    // quote text, shrink to fit 3 lines
    let size = 42;
    let lines = [];
    for (; size >= 26; size -= 2) {
      lines = wrapLines(data.quoteText, maxW, '600 ' + size + 'px Cairo, system-ui, sans-serif');
      if (lines.length <= 3) break;
    }
    if (lines.length > 3) lines = lines.slice(0, 3);
    const lh = Math.round(size * 1.62);
    for (let i = lines.length - 1; i >= 0; i--) {
      text(lines[i], W / 2, y, size, 'rgba(255,255,255,.95)', 600, { rtl: rtl });
      y -= lh;
    }
  }

  /* ---------------------------------------------------------------- API */
  function draw(payload) {
    if (payload) last = payload;
    if (!ctx || !last) return;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    if (photo) {
      drawPhoto();
    } else {
      drawBackdrop();
    }
    drawScrims();
    drawFrame(last.rtl);
    drawBrand(last.rtl);
    drawBlock(last);
    ctx.restore();
  }

  return {
    W: W,
    H: H,
    init: function () {
      canvas = document.getElementById('card');
      ctx = canvas.getContext('2d');
    },
    draw: draw,
    setPhoto: function (img) {
      photo = img;
      zoom = 100;
      ox = 0;
      oy = 0;
      draw();
    },
    clearPhoto: function () {
      photo = null;
      zoom = 100;
      ox = 0;
      oy = 0;
      draw();
    },
    hasPhoto: function () { return !!photo; },
    getZoom: function () { return zoom; },
    setZoom: function (v) {
      zoom = Math.min(260, Math.max(100, v));
      clampOffsets();
      draw();
    },
    pan: function (dx, dy) {
      if (!photo) return;
      ox += dx;
      oy += dy;
      clampOffsets();
      draw();
    },
    toBlob: function () {
      return new Promise(function (resolve) { canvas.toBlob(resolve, 'image/png'); });
    },
  };
})();
