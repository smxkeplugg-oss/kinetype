/* Kinetype engine (1 of 4): constants, helpers, background, caption. No dependencies. */
(function () {
  'use strict';
  var E = window.KTEngine = window.KTEngine || {};
  var W = 720, H = 1280;
  E.W = W; E.H = H;
  E.DISPLAY = '"Arial Black", "Helvetica Neue", Impact, "Segoe UI", Arial, sans-serif';
  E.MONO = '"Courier New", "Cascadia Mono", "Roboto Mono", ui-monospace, monospace';
  E.STYLES = [
    { id: 'hardcut', name: 'Hard cut', blurb: 'One word at a time. Snap. Next.' },
    { id: 'bounce', name: 'Bounce', blurb: 'Words drop in and land hard.' },
    { id: 'slide', name: 'Slide', blurb: 'Words swing in from both sides.' },
    { id: 'typewriter', name: 'Typewriter', blurb: 'The line types itself out.' },
    { id: 'zoompunch', name: 'Zoom punch', blurb: 'Every word punches the frame.' },
    { id: 'kineticgrid', name: 'Kinetic grid', blurb: 'Words hop across a tile grid.' }
  ];
  E.ACCENTS = [
    { name: 'Lemon', hex: '#FFE14D' }, { name: 'Flare', hex: '#FF5C3A' }, { name: 'Mint', hex: '#3DF2B6' },
    { name: 'Sky', hex: '#6EA8FF' }, { name: 'Gum', hex: '#FF6BD6' }, { name: 'Chalk', hex: '#F5F1E8' }
  ];
  E.BGS = [
    { id: 'ink', name: 'Ink', bg: '#0B0B10', fg: '#F6F1E7' },
    { id: 'navy', name: 'Navy', bg: '#0E1B4D', fg: '#F6F1E7' },
    { id: 'paper', name: 'Paper', bg: '#F1E9D8', fg: '#101014' },
    { id: 'crimson', name: 'Crimson', bg: '#3B0A14', fg: '#FFF3E2' },
    { id: 'void', name: 'Void', bg: '#000000', fg: '#FFFFFF' }
  ];
  E.WEIGHTS = [
    { value: 500, name: 'Medium' }, { value: 700, name: 'Bold' },
    { value: 800, name: 'Heavy' }, { value: 900, name: 'Black' }
  ];
  E.SPEEDS = [0.75, 1, 1.25, 1.5];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function easeOutCubic(x) { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }
  function easeInOutQuad(x) { x = clamp(x, 0, 1); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }
  function easeOutBounce(x) {
    x = clamp(x, 0, 1);
    var n1 = 7.5625, d1 = 2.75;
    if (x < 1 / d1) return n1 * x * x;
    if (x < 2 / d1) { x -= 1.5 / d1; return n1 * x * x + 0.75; }
    if (x < 2.5 / d1) { x -= 2.25 / d1; return n1 * x * x + 0.9375; }
    x -= 2.625 / d1; return n1 * x * x + 0.984375;
  }
  function easeOutBack(x) {
    x = clamp(x, 0, 1);
    var c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }
  function hashStr(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  // Small deterministic random number generator (mulberry32).
  function makeRng(seed) {
    var a = hashStr(String(seed)) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function cleanText(text) {
    return String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, 60);
  }
  function accentOf(hex) { return /^#[0-9a-fA-F]{6}$/.test(hex || '') ? hex.toUpperCase() : '#FFE14D'; }
  function bgOf(id) {
    for (var i = 0; i < E.BGS.length; i++) if (E.BGS[i].id === id) return E.BGS[i];
    return E.BGS[0];
  }
  function weightOf(w) {
    w = Number(w);
    for (var i = 0; i < E.WEIGHTS.length; i++) if (E.WEIGHTS[i].value === w) return w;
    return 900;
  }
  function styleOf(id) {
    for (var i = 0; i < E.STYLES.length; i++) if (E.STYLES[i].id === id) return id;
    return 'hardcut';
  }
  function speedOf(s) {
    s = Number(s);
    return E.SPEEDS.indexOf(s) >= 0 ? s : 1;
  }
  // Clip length: grows with word count, divided by speed, kept between 4 and 8 seconds.
  function durationFor(text, speed) {
    text = cleanText(text);
    var words = text ? text.split(' ').length : 1;
    var base = 3.1 + words * 0.34 + text.length * 0.03;
    return Math.round(clamp(base / (speed || 1), 4, 8) * 10) / 10;
  }
  function normalize(state) {
    state = state || {};
    var text = cleanText(state.text) || 'Type a hook line';
    var bg = state.bg && bgOf(state.bg).id === state.bg ? state.bg : 'ink';
    var duration = state.duration ? clamp(Number(state.duration), 4, 8) : durationFor(text, speedOf(state.speed));
    return {
      text: text, style: styleOf(state.style), accent: accentOf(state.accent), speed: speedOf(state.speed),
      weight: weightOf(state.weight), bg: bg, seed: String(state.seed || 'kinetype'), duration: duration
    };
  }
  // Canonical string for the content hash. Must match the worker.
  function canonicalString(state) {
    var s = normalize(state);
    return JSON.stringify([s.text, s.style, s.accent.toUpperCase(), Number(s.speed), Number(s.weight), s.bg, Number(s.duration), s.seed]);
  }
  function font(size, weight, mono) {
    return weight + ' ' + Math.round(size) + 'px ' + (mono ? E.MONO : E.DISPLAY);
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function wrapAt(ctx, text, maxW) {
    var words = text.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width <= maxW || !cur) cur = test;
      else { lines.push(cur); cur = words[i]; }
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function fitBlock(ctx, text, maxW, maxH, weight, maxSize, minSize, maxLines, mono) {
    for (var size = maxSize; size >= minSize; size -= 4) {
      ctx.font = font(size, weight, mono);
      var lines = wrapAt(ctx, text, maxW);
      if (lines.length <= maxLines && lines.length * size * 1.06 <= maxH) return { size: size, lines: lines };
    }
    ctx.font = font(minSize, weight, mono);
    return { size: minSize, lines: wrapAt(ctx, text, maxW).slice(0, maxLines + 2) };
  }
  function fitWord(ctx, word, maxW, maxH, weight, maxSize, minSize, mono) {
    ctx.font = font(100, weight, mono);
    var w100 = ctx.measureText(word).width || 1;
    return clamp(Math.floor(Math.min(maxSize, 100 * (maxW / w100), maxH / 0.83)), minSize, maxSize);
  }
  function isLight(hex) {
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
  }
  function drawBackground(ctx, pal, deco, accent, fg) {
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    var x, y;
    if (deco === 0) {
      ctx.fillStyle = fg; ctx.globalAlpha = 0.10;
      for (y = 40; y < H; y += 72) for (x = 36; x < W; x += 72) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill(); }
    } else if (deco === 1) {
      ctx.strokeStyle = fg; ctx.globalAlpha = 0.07; ctx.lineWidth = 2;
      for (x = -H; x < W + H; x += 92) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H * 0.55, H); ctx.stroke(); }
    } else if (deco === 2) {
      ctx.strokeStyle = accent; ctx.globalAlpha = 0.20; ctx.lineWidth = 26;
      ctx.beginPath(); ctx.arc(360, 560, 290, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.strokeStyle = fg; ctx.globalAlpha = 0.08; ctx.lineWidth = 2;
      for (y = 92; y < 1100; y += 84) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    }
    ctx.restore();
  }
  function drawProgress(ctx, t, dur, accent, fg) {
    var p = clamp(t / dur, 0, 1);
    ctx.save();
    ctx.fillStyle = fg; ctx.globalAlpha = 0.14; ctx.fillRect(0, 0, W, 10);
    ctx.globalAlpha = 1; ctx.fillStyle = accent; ctx.fillRect(0, 0, W * p, 10);
    ctx.restore();
  }
  // Caption bar - the full hook stays readable on every frame.
  function drawCaption(ctx, text, accent) {
    var top = 1108, h = H - top;
    ctx.save();
    ctx.fillStyle = '#07070A'; ctx.fillRect(0, top, W, h);
    ctx.fillStyle = accent; ctx.fillRect(0, top, 10, h);
    var fit = fitBlock(ctx, text, W - 80, h - 44, 700, 36, 20, 2, false);
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = font(fit.size, 700, false);
    var lh = fit.size * 1.16, total = fit.lines.length * lh, startY = top + (h - total) / 2 + lh / 2;
    for (var i = 0; i < fit.lines.length; i++) ctx.fillText(fit.lines[i], 40, startY + i * lh);
    ctx.restore();
  }
  function drawUnderline(ctx, accent, cx, baseY, width, thickness, alpha, tilt) {
    ctx.save();
    ctx.translate(cx, baseY); ctx.rotate(tilt);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = accent;
    roundRect(ctx, -width / 2, -thickness / 2, width, thickness, thickness / 2);
    ctx.fill();
    ctx.restore();
  }
  function drawBigWord(ctx, word, cx, cy, size, weight, fill) {
    ctx.save();
    ctx.fillStyle = fill; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = font(size, weight, false);
    ctx.fillText(word, cx, cy);
    ctx.restore();
  }

  E.clamp = clamp; E.easeOutCubic = easeOutCubic; E.easeInOutQuad = easeInOutQuad;
  E.easeOutBounce = easeOutBounce; E.easeOutBack = easeOutBack;
  E.makeRng = makeRng; E.cleanText = cleanText; E.bgOf = bgOf;
  E.normalize = normalize; E.canonicalString = canonicalString; E.durationFor = durationFor;
  E.font = font; E.roundRect = roundRect; E.wrapAt = wrapAt; E.fitBlock = fitBlock; E.fitWord = fitWord;
  E.isLight = isLight; E.drawBackground = drawBackground; E.drawProgress = drawProgress;
  E.drawCaption = drawCaption; E.drawUnderline = drawUnderline; E.drawBigWord = drawBigWord;
})();
