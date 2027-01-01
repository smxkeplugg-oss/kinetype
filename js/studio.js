/* Kinetype studio (1 of 2): state, storage, controls, live preview refresh. */
(function () {
  'use strict';
  var K = window.Kinetype, qs = window.KTUI.qs, qsa = window.KTUI.qsa;
  var STORE_KEY = 'kinetype.studio.v1';
  var EXAMPLE = '3 fixes for muddy 808s';

  var S = {
    state: { text: EXAMPLE, style: 'hardcut', accent: '#FFE14D', speed: 1, weight: 900, bg: 'ink', seed: K.newSeed() },
    preview: null, busy: false,
    current: { webm: null, poster: null, clip: null }
  };

  S.loadStored = function () {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return;
      var st = S.state;
      if (typeof saved.text === 'string') st.text = saved.text.slice(0, 60);
      if (saved.style) st.style = saved.style;
      if (saved.accent) st.accent = saved.accent;
      if (saved.speed) st.speed = saved.speed;
      if (saved.weight) st.weight = saved.weight;
      if (saved.bg) st.bg = saved.bg;
      if (typeof saved.seed === 'string' && saved.seed) st.seed = saved.seed;
    } catch (e) {}
  };
  S.persist = function () {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S.state)); } catch (e) {}
  };

  S.effectiveState = function () {
    var st = S.state;
    var text = st.text.replace(/\s+/g, ' ').trim();
    var s = { text: text || EXAMPLE, style: st.style, accent: st.accent, speed: st.speed, weight: st.weight, bg: st.bg, seed: st.seed };
    s.duration = K.durationFor(s.text, s.speed);
    return K.normalize(s);
  };

  S.setStatus = function (msg, kind) {
    var el = qs('#status');
    el.textContent = msg;
    el.setAttribute('data-kind', kind || 'info');
  };

  S.setProgress = function (p) {
    var track = qs('#progressTrack'), bar = qs('#progress');
    if (p == null) { track.hidden = true; bar.style.width = '0%'; return; }
    track.hidden = false;
    bar.style.width = Math.round(K.clamp(p, 0, 1) * 100) + '%';
  };

  S.invalidate = function () {
    S.current.webm = null; S.current.poster = null; S.current.clip = null;
    qs('#btnWebm').disabled = true;
    qs('#btnPoster').disabled = true;
    qs('#btnCopy').disabled = true;
    qs('#shareBox').hidden = true;
    qs('#shareLink').textContent = '';
    qs('#shareLink').removeAttribute('href');
    qs('#clipStats').hidden = true;
  };

  S.styleInfo = function (id) {
    for (var i = 0; i < K.STYLES.length; i++) if (K.STYLES[i].id === id) return K.STYLES[i];
    return K.STYLES[0];
  };

  S.refresh = function (keepStatus) {
    var s = S.effectiveState();
    S.preview.setState(s);
    qs('#hookCount').textContent = S.state.text.length + ' / 60';
    qs('#durationOut').textContent = s.duration.toFixed(1) + ' s';
    qs('#styleBlurb').textContent = S.styleInfo(s.style).blurb;
    qsa('[data-style]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-style') === s.style ? 'true' : 'false'); });
    qsa('[data-accent]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-accent') === s.accent ? 'true' : 'false'); });
    qsa('[data-speed]').forEach(function (b) { b.setAttribute('aria-pressed', Number(b.getAttribute('data-speed')) === s.speed ? 'true' : 'false'); });
    qsa('[data-weight]').forEach(function (b) { b.setAttribute('aria-pressed', Number(b.getAttribute('data-weight')) === s.weight ? 'true' : 'false'); });
    qsa('[data-bg]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-bg') === s.bg ? 'true' : 'false'); });
    S.persist();
    if (!keepStatus) {
      S.invalidate();
      if (!S.state.text.trim()) S.setStatus('Type a hook line first. The preview shows an example.', 'info');
      else S.setStatus('Preview updated. Press Render clip to make the file.', 'info');
    }
  };

  S.buildControls = function () {
    qs('#styleGrid').innerHTML = K.STYLES.map(function (st, i) {
      return '<button type="button" class="style-chip" data-style="' + st.id + '" aria-pressed="false">' +
        '<span class="chip-num">0' + (i + 1) + '</span><span class="chip-name">' + st.name + '</span></button>';
    }).join('');
    qs('#accentRow').innerHTML = K.ACCENTS.map(function (a) {
      return '<button type="button" class="swatch" data-accent="' + a.hex + '" aria-pressed="false" aria-label="Accent color ' + a.name + '" title="' + a.name + '" style="--sw:' + a.hex + '"><span></span></button>';
    }).join('');
    qs('#bgRow').innerHTML = K.BGS.map(function (b) {
      return '<button type="button" class="bg-chip" data-bg="' + b.id + '" aria-pressed="false" title="' + b.name + '" style="--bgc:' + b.bg + ';--fgc:' + b.fg + '"><span class="bg-dot"></span><span>' + b.name + '</span></button>';
    }).join('');
    qs('#speedRow').innerHTML = K.SPEEDS.map(function (sp) {
      return '<button type="button" class="seg" data-speed="' + sp + '" aria-pressed="false">' + (sp === 1 ? '1x' : sp + 'x') + '</button>';
    }).join('');
    qs('#weightRow').innerHTML = K.WEIGHTS.map(function (w) {
      return '<button type="button" class="seg" data-weight="' + w.value + '" aria-pressed="false">' + w.name + '</button>';
    }).join('');

    qs('#styleGrid').addEventListener('click', function (e) {
      var b = e.target.closest('[data-style]'); if (!b) return;
      S.state.style = b.getAttribute('data-style'); S.refresh();
    });
    qs('#accentRow').addEventListener('click', function (e) {
      var b = e.target.closest('[data-accent]'); if (!b) return;
      S.state.accent = b.getAttribute('data-accent'); S.refresh();
    });
    qs('#bgRow').addEventListener('click', function (e) {
      var b = e.target.closest('[data-bg]'); if (!b) return;
      S.state.bg = b.getAttribute('data-bg'); S.refresh();
    });
    qs('#speedRow').addEventListener('click', function (e) {
      var b = e.target.closest('[data-speed]'); if (!b) return;
      S.state.speed = Number(b.getAttribute('data-speed')); S.refresh();
    });
    qs('#weightRow').addEventListener('click', function (e) {
      var b = e.target.closest('[data-weight]'); if (!b) return;
      S.state.weight = Number(b.getAttribute('data-weight')); S.refresh();
    });
    qs('#hook').addEventListener('input', function () {
      var el = qs('#hook');
      if (el.value.length > 60) el.value = el.value.slice(0, 60);
      S.state.text = el.value;
      S.refresh();
      if (S.current.webm) S.invalidate();
    });
  };

  S.EXAMPLE = EXAMPLE;
  window.KTStudio = S;
})();
