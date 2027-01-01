/* Public library page: browse clips from the registry. */
(function () {
  'use strict';
  var K = window.Kinetype, qs = window.KTUI.qs, qsa = window.KTUI.qsa, esc = window.KTUI.escapeHtml;
  var activeStyle = '';

  function styleName(id) {
    for (var i = 0; i < K.STYLES.length; i++) if (K.STYLES[i].id === id) return K.STYLES[i].name;
    return id;
  }

  function card(c) {
    return '<a class="clip-card" href="/clip.html?id=' + encodeURIComponent(c.id) + '">' +
      '<div class="clip-thumb" style="--accent:' + esc(c.accent) + '"><canvas width="720" height="1280" data-seed="' + esc(c.seed) + '" data-text="' + esc(c.text) + '" data-style="' + esc(c.style) + '" data-accent="' + esc(c.accent) + '" data-weight="' + esc(c.weight) + '" data-bg="' + esc(c.bg) + '" data-speed="' + esc(c.speed) + '" data-duration="' + esc(c.duration) + '"></canvas></div>' +
      '<div class="clip-meta"><span class="clip-style">' + esc(styleName(c.style)) + '</span>' +
      '<p class="clip-text">' + esc(c.text) + '</p>' +
      '<p class="clip-sub">' + esc(window.KTUI.timeAgo(c.createdAt)) + ' · ' + esc(c.views) + ' views · ' + esc(c.downloads) + ' downloads</p></div></a>';
  }

  function drawThumbs() {
    qsa('.clip-thumb canvas').forEach(function (cv) {
      var ctx = cv.getContext('2d');
      K.drawPoster(ctx, {
        text: cv.dataset.text, style: cv.dataset.style, accent: cv.dataset.accent,
        weight: Number(cv.dataset.weight), bg: cv.dataset.bg, speed: Number(cv.dataset.speed),
        duration: Number(cv.dataset.duration), seed: cv.dataset.seed
      });
    });
  }

  async function load() {
    var grid = qs('#grid');
    grid.setAttribute('aria-busy', 'true');
    try {
      var data = await window.KT.list(36, activeStyle);
      if (!data.clips.length) {
        grid.innerHTML = '<div class="empty"><p class="empty-title">No clips here yet.</p><p>Make the first one in the studio.</p><a class="btn btn-primary" href="/studio.html">Open the studio</a></div>';
      } else {
        grid.innerHTML = data.clips.map(card).join('');
        drawThumbs();
      }
      qs('#libError').hidden = true;
    } catch (e) {
      grid.innerHTML = '';
      grid.removeAttribute('aria-busy');
      qs('#libError').hidden = false;
      return;
    }
    grid.removeAttribute('aria-busy');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var chips = qs('#libFilters');
    chips.innerHTML = '<button type="button" class="seg" data-filter="" aria-pressed="true">All</button>' +
      K.STYLES.map(function (s) { return '<button type="button" class="seg" data-filter="' + s.id + '" aria-pressed="false">' + s.name + '</button>'; }).join('');
    chips.addEventListener('click', function (e) {
      var b = e.target.closest('[data-filter]'); if (!b) return;
      activeStyle = b.getAttribute('data-filter');
      qsa('[data-filter]', chips).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      load();
    });
    qs('#libRetry').addEventListener('click', load);
    load();

    window.KT.stats().then(function (s) {
      qs('#libStats').textContent = s.clips + ' clips in the library · ' + s.views + ' views · ' + s.downloads + ' downloads';
      qs('#libStats').hidden = false;
    }).catch(function () {});
  });
})();
