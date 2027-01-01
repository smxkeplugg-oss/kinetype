/* Kinetype engine (3 of 4): typewriter, kinetic grid, frame dispatch. */
(function () {
  'use strict';
  var E = window.KTEngine;
  var W = E.W, clamp = E.clamp, fitWord = E.fitWord, fitBlock = E.fitBlock, font = E.font;
  var roundRect = E.roundRect, wrapAt = E.wrapAt, easeInOutQuad = E.easeInOutQuad, easeOutBack = E.easeOutBack;

  E.drawTypewriter = function (ctx, s, t, words) {
    var pal = E.bgOf(s.bg);
    var full = words.join(' ');
    var typeTime = s.duration * 0.84;
    var p = clamp(t / typeTime, 0, 1);
    var shown = Math.ceil(easeInOutQuad(p) * full.length);
    if (t >= typeTime) shown = full.length;
    var fit = fitBlock(ctx, full, 590, 760, s.weight, 110, 44, 6, true);
    ctx.save();
    ctx.font = font(fit.size, s.weight, true);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    var lh = fit.size * 1.22, total = fit.lines.length * lh;
    var top = 560 - total / 2 + lh / 2;
    var count = 0, lastX = 100, lastY = top;
    for (var i = 0; i < fit.lines.length; i++) {
      var line = fit.lines[i];
      var take = clamp(shown - count, 0, line.length);
      var part = line.slice(0, take);
      var y = top + i * lh;
      if (part) { ctx.fillStyle = pal.fg; ctx.fillText(part, 65, y); }
      if (shown >= count && shown <= count + line.length) {
        lastX = 65 + ctx.measureText(part).width + fit.size * 0.06;
        lastY = y;
      }
      count += line.length + 1;
    }
    // Cursor block.
    var typing = shown < full.length;
    if (typing || Math.floor(t * 2.4) % 2 === 0) {
      ctx.fillStyle = s.accent;
      var cw = fit.size * 0.56, ch = fit.size * 0.94;
      ctx.fillRect(Math.min(lastX, W - 70 - cw), lastY - ch / 2, cw, ch);
    }
    // Accent corner ticks.
    ctx.strokeStyle = s.accent; ctx.lineWidth = 10; ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(44, 176); ctx.lineTo(44, 130); ctx.lineTo(90, 130);
    ctx.moveTo(W - 44, 974); ctx.lineTo(W - 44, 1020); ctx.lineTo(W - 90, 1020);
    ctx.stroke();
    ctx.restore();
  };

  E.drawKineticGrid = function (ctx, s, t, words, slot) {
    var pal = E.bgOf(s.bg);
    var idx = Math.min(words.length - 1, Math.floor(t / slot));
    var local = t - idx * slot;
    var e = easeOutBack(clamp(local / 0.24, 0, 1));
    var cols = 3, rows = 4, gap = 12;
    var areaX = 48, areaY = 140, areaW = W - 96, areaH = 920;
    var cw = (areaW - gap * (cols - 1)) / cols;
    var ch = (areaH - gap * (rows - 1)) / rows;
    var activeCell = (this._rv.start + idx * this._rv.step) % 12;
    for (var c = 0; c < 12; c++) {
      var x = areaX + (c % cols) * (cw + gap), y = areaY + Math.floor(c / cols) * (ch + gap);
      ctx.save();
      if (c === activeCell) {
        var sc = clamp(e, 0.01, 1.08);
        ctx.translate(x + cw / 2, y + ch / 2); ctx.scale(sc, sc); ctx.translate(-(x + cw / 2), -(y + ch / 2));
        ctx.fillStyle = s.accent;
        roundRect(ctx, x, y, cw, ch, 22); ctx.fill();
        var wsize = fitWord(ctx, words[idx], cw - 34, ch - 44, s.weight, 76, 24, false);
        ctx.fillStyle = E.isLight(s.accent) ? '#0B0B10' : '#FFFFFF';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = font(wsize, s.weight, false);
        var lines = wrapAt(ctx, words[idx], cw - 30);
        var lh = wsize * 1.04, top = y + ch / 2 - ((lines.length - 1) * lh) / 2;
        for (var li = 0; li < Math.min(lines.length, 2); li++) ctx.fillText(lines[li], x + cw / 2, top + li * lh);
      } else {
        ctx.strokeStyle = pal.fg; ctx.globalAlpha = 0.16; ctx.lineWidth = 3;
        roundRect(ctx, x, y, cw, ch, 22); ctx.stroke();
      }
      ctx.restore();
    }
  };

  E.drawFrame = function (ctx, rawState, time) {
    var s = E.normalize(rawState);
    var dur = s.duration;
    var t = ((time % dur) + dur) % dur;
    var pal = E.bgOf(s.bg);
    var words = s.text.split(' ');
    var slot = (dur * 0.86) / words.length;

    // Seeded variation values. The call order is fixed so every frame matches.
    var rng = E.makeRng(s.seed);
    var rv = {
      tilt: (rng() - 0.5) * 4.4,
      deco: Math.floor(rng() * 4),
      dy: (rng() - 0.5) * 80,
      dir: rng() < 0.5 ? -1 : 1,
      start: Math.floor(rng() * 12),
      step: [5, 7, 11][Math.floor(rng() * 3)],
      bias: rng()
    };
    E.drawBackground(ctx, pal, rv.deco, s.accent, pal.fg);
    ctx.save();
    if (s.style === 'hardcut') E.drawHardcut(ctx, s, t, words, slot, pal, rv);
    else if (s.style === 'bounce') E.drawBounce(ctx, s, t, words, slot, pal, rv);
    else if (s.style === 'slide') E.drawSlide(ctx, s, t, words, slot, pal, rv);
    else if (s.style === 'typewriter') E.drawTypewriter(ctx, s, t, words, slot, pal, rv);
    else if (s.style === 'zoompunch') E.drawZoompunch(ctx, s, t, words, slot, pal, rv);
    else { E._rv = rv; E.drawKineticGrid(ctx, s, t, words, slot, pal, rv); E._rv = null; }
    ctx.restore();
    E.drawProgress(ctx, t, dur, s.accent, pal.fg);
    E.drawCaption(ctx, s.text, s.accent);
  };

  // Poster: a still frame near the end of the loop, where the last word is settled.
  E.drawPoster = function (ctx, rawState) {
    var s = E.normalize(rawState);
    E.drawFrame(ctx, s, s.duration * 0.8);
  };
})();
