/* Landing page: example clip and live library counters. */
(function () {
  'use strict';
  var K = window.Kinetype, qs = window.KTUI.qs;

  document.addEventListener('DOMContentLoaded', function () {
    var canvas = qs('#exampleCanvas');
    if (canvas && K) {
      var p = new K.Preview(canvas, {
        text: '3 fixes for muddy 808s', style: 'hardcut', accent: '#FFE14D',
        speed: 1, weight: 900, bg: 'ink', seed: 'kinetype-example-01'
      });
      p.start();
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) p.stop(); else p.start();
      });
    }

    // Live counters from the registry. Hidden if the registry cannot be reached.
    var box = qs('#homeCounters');
    if (box && window.KT) {
      window.KT.stats().then(function (s) {
        qs('#statClips').textContent = s.clips;
        qs('#statViews').textContent = s.views;
        qs('#statDownloads').textContent = s.downloads;
        box.hidden = false;
      }).catch(function () { box.hidden = true; });
    }
  });
})();
