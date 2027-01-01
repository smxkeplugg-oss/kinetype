/* Kinetype engine (2 of 4): word motion styles. */
(function () {
  'use strict';
  var E = window.KTEngine;
  var W = E.W, clamp = E.clamp, fitWord = E.fitWord, font = E.font, roundRect = E.roundRect;
  var drawUnderline = E.drawUnderline, drawBigWord = E.drawBigWord;
  var easeOutCubic = E.easeOutCubic, easeOutBounce = E.easeOutBounce;

  E.drawHardcut = function (ctx, s, t, words, slot, pal, rv) {
    var idx = Math.min(words.length - 1, Math.floor(t / slot));
    var local = t - idx * slot;
    var e = clamp(local / 0.09, 0, 1);
    var word = words[idx];
    var size = fitWord(ctx, word, 600, 620, s.weight, 230, 72, false);
    var scale = 1 + (1 - e) * 0.07;
    ctx.save();
    ctx.translate(360, 560); ctx.scale(scale, scale);
    ctx.font = font(size, s.weight, false);
    var tw = Math.min(620, ctx.measureText(word).width);
    drawUnderline(ctx, s.accent, 0, size * 0.42, tw * 0.96, Math.max(18, size * 0.13), 0.95, rv.tilt * 0.04);
    drawBigWord(ctx, word, 0, 0, size, s.weight, pal.fg);
    ctx.restore();
    // Short cut flash on every new word.
    if (local < 0.07) {
      ctx.save();
      ctx.globalAlpha = (1 - local / 0.07) * 0.35;
      ctx.fillStyle = s.accent;
      ctx.fillRect(0, 10, W, 1098);
      ctx.restore();
    }
  };

  E.drawBounce = function (ctx, s, t, words, slot, pal, rv) {
    var idx = Math.min(words.length - 1, Math.floor(t / slot));
    var local = t - idx * slot;
    var word = words[idx];
    var size = fitWord(ctx, word, 600, 600, s.weight, 230, 72, false);
    var p = clamp(local / 0.55, 0, 1);
    var e = easeOutBounce(p);
    var cy = 560 + rv.dy * 0.25;
    var y = cy - 640 * (1 - e);
    var squash = 1 + (1 - p) * 0.12;
    ctx.save();
    ctx.translate(360, y);
    ctx.rotate((rv.tilt * Math.PI) / 180 * 0.5);
    ctx.scale(squash, 2 - squash);
    drawUnderline(ctx, s.accent, 0, size * 0.42, Math.min(600, size * 2.2), Math.max(16, size * 0.12), 0.95, 0);
    drawBigWord(ctx, word, 0, 0, size, s.weight, pal.fg);
    ctx.restore();
    // Impact ticks when the word lands.
    var settled = clamp((local - 0.22) / 0.3, 0, 1);
    if (settled > 0 && settled < 1) {
      ctx.save();
      ctx.globalAlpha = (1 - settled) * 0.9;
      ctx.strokeStyle = s.accent; ctx.lineWidth = 10; ctx.lineCap = 'round';
      var rr = size * (0.95 + settled * 0.35);
      for (var k = 0; k < 6; k++) {
        var a = (Math.PI / 3) * k + rv.tilt * 0.1;
        ctx.beginPath();
        ctx.moveTo(360 + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.85);
        ctx.lineTo(360 + Math.cos(a) * (rr + 46), cy + Math.sin(a) * (rr + 46) * 0.85);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  E.drawSlide = function (ctx, s, t, words, slot, pal, rv) {
    var idx = Math.min(words.length - 1, Math.floor(t / slot));
    var local = t - idx * slot;
    var word = words[idx];
    var size = fitWord(ctx, word, 590, 560, s.weight, 220, 70, false);
    var e = easeOutCubic(clamp(local / 0.32, 0, 1));
    var dir = (idx % 2 === 0 ? 1 : -1) * rv.dir;
    var xOff = dir * 820 * (1 - e);
    var cy = 560 + (idx % 2 === 0 ? -1 : 1) * 26;
    ctx.save();
    // Speed streaks behind the word.
    if (e < 0.98) {
      ctx.save();
      ctx.globalAlpha = 0.85 * (1 - e);
      ctx.fillStyle = s.accent;
      for (var k = 0; k < 5; k++) {
        var sy = 250 + k * 150 + rv.dy;
        var sw = 180 + ((k * 97) % 200);
        var sx = dir > 0 ? xOff * 0.5 + 20 - k * 30 : W - 20 - sw + xOff * 0.5 + k * 30;
        roundRect(ctx, sx, sy, sw, 16, 8); ctx.fill();
      }
      ctx.restore();
    }
    ctx.translate(360 + xOff, cy);
    ctx.transform(1, 0, dir * 0.20 * (1 - e), 1, 0, 0);
    drawUnderline(ctx, s.accent, 0, size * 0.42, Math.min(600, size * 2.2), Math.max(16, size * 0.12), 0.95, 0);
    drawBigWord(ctx, word, 0, 0, size, s.weight, pal.fg);
    ctx.restore();
  };

  E.drawZoompunch = function (ctx, s, t, words, slot, pal, rv) {
    var idx = Math.min(words.length - 1, Math.floor(t / slot));
    var local = t - idx * slot;
    var word = words[idx];
    var size = fitWord(ctx, word, 590, 560, s.weight, 225, 70, false);
    var e = clamp(local / 0.26, 0, 1);
    var sc = 1 + (1 - easeOutCubic(e)) * 0.9;
    var shake = Math.sin(local * 85) * 12 * (1 - e) * rv.dir;
    var cy = 560;
    // Accent flash and ring on the punch.
    if (e < 1) {
      ctx.save();
      ctx.globalAlpha = (1 - e) * 0.24; ctx.fillStyle = s.accent; ctx.fillRect(0, 10, W, 1098);
      ctx.globalAlpha = (1 - e) * 0.95; ctx.strokeStyle = s.accent; ctx.lineWidth = 16;
      ctx.beginPath(); ctx.arc(360, cy, size * (0.6 + e * 1.05), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(360 + shake, cy); ctx.scale(sc, sc); ctx.rotate((rv.tilt * Math.PI) / 180 * 0.5);
    drawUnderline(ctx, s.accent, 0, size * 0.42, Math.min(600, size * 2.15), Math.max(16, size * 0.13), 0.95, 0);
    drawBigWord(ctx, word, 0, 0, size, s.weight, pal.fg);
    ctx.restore();
  };
})();
