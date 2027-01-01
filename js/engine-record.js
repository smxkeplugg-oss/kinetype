/* Kinetype engine (4 of 4): poster, WebM recorder, seed, downloads, preview, export. */
(function () {
  'use strict';
  var E = window.KTEngine;
  var W = E.W, H = E.H, clamp = E.clamp;

  function makeCanvas() {
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    return c;
  }

  function posterBlob(rawState) {
    return new Promise(function (resolve, reject) {
      var c = makeCanvas();
      E.drawPoster(c.getContext('2d'), rawState);
      c.toBlob(function (b) { if (b) resolve(b); else reject(new Error('Could not make the poster image.')); }, 'image/png');
    });
  }

  function pickMime() {
    if (typeof MediaRecorder === 'undefined') return '';
    var list = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (var i = 0; i < list.length; i++) if (MediaRecorder.isTypeSupported(list[i])) return list[i];
    return '';
  }

  // Record exactly one loop in real time to a .webm file.
  function recordWebm(rawState, onProgress) {
    return new Promise(function (resolve, reject) {
      var mime = pickMime();
      if (!mime) { reject(new Error('This browser cannot record WebM video. Try Chrome, Edge, Firefox or a recent Android browser.')); return; }
      var s = E.normalize(rawState);
      var c = makeCanvas(), ctx = c.getContext('2d');
      E.drawFrame(ctx, s, 0);
      var stream, rec;
      try {
        stream = c.captureStream(30);
        rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5000000 });
      } catch (err) {
        reject(new Error('Could not start the recorder in this browser.'));
        return;
      }
      var chunks = [];
      rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
      rec.onerror = function () { reject(new Error('Recording failed in this browser.')); };
      rec.onstop = function () {
        try { stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) {}
        var blob = new Blob(chunks, { type: 'video/webm' });
        if (!blob.size) reject(new Error('The recorder returned an empty file.'));
        else resolve(blob);
      };
      var ms = s.duration * 1000;
      rec.start(250);
      var start = performance.now();
      function tick(now) {
        var el = now - start;
        E.drawFrame(ctx, s, Math.min(el / 1000, s.duration));
        if (onProgress) onProgress(clamp(el / ms, 0, 1));
        if (el >= ms) {
          E.drawFrame(ctx, s, s.duration - 0.001);
          setTimeout(function () {
            try { rec.stop(); } catch (e) { reject(new Error('Could not finish the recording.')); }
          }, 90);
          return;
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  function randomHex(n) {
    var bytes = new Uint8Array(n);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else for (var i = 0; i < n; i++) bytes[i] = Math.floor(Math.random() * 256);
    var out = '';
    for (var j = 0; j < n; j++) out += bytes[j].toString(16).padStart(2, '0');
    return out;
  }
  function newSeed() { return 'kt' + randomHex(6); }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      try { document.body.removeChild(a); } catch (e) {}
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    }, 200);
  }

  // Live preview loop bound to a canvas.
  function Preview(canvas, state) {
    this.canvas = canvas;
    this.canvas.width = W; this.canvas.height = H;
    this.ctx = canvas.getContext('2d');
    this.state = E.normalize(state);
    this.raf = 0;
    this.running = false;
    this.drawOnce();
  }
  Preview.prototype.setState = function (state) {
    this.state = E.normalize(state);
    this.drawOnce();
  };
  Preview.prototype.drawOnce = function () {
    E.drawFrame(this.ctx, this.state, this.state.duration * 0.8);
  };
  Preview.prototype.start = function () {
    var self = this;
    if (self.running) return;
    self.running = true;
    var startAt = performance.now();
    function tick(now) {
      if (!self.running) return;
      E.drawFrame(self.ctx, self.state, (now - startAt) / 1000);
      self.raf = requestAnimationFrame(tick);
    }
    self.raf = requestAnimationFrame(tick);
  };
  Preview.prototype.stop = function () {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
  };

  window.Kinetype = {
    W: W, H: H,
    STYLES: E.STYLES, ACCENTS: E.ACCENTS, BGS: E.BGS, WEIGHTS: E.WEIGHTS, SPEEDS: E.SPEEDS,
    normalize: E.normalize, durationFor: E.durationFor, canonicalString: E.canonicalString,
    drawFrame: E.drawFrame, drawPoster: E.drawPoster, posterBlob: posterBlob,
    recordWebm: recordWebm, pickMime: pickMime, newSeed: newSeed, downloadBlob: downloadBlob,
    Preview: Preview, clamp: clamp
  };
})();
