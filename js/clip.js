/* Shared clip page: plays one clip from the registry and lets anyone download it. */
(function () {
  'use strict';
  var K = window.Kinetype, qs = window.KTUI.qs;
  var clip = null;
  var preview = null;
  var busy = false;

  function styleName(id) {
    for (var i = 0; i < K.STYLES.length; i++) if (K.STYLES[i].id === id) return K.STYLES[i].name;
    return id;
  }
  function bgName(id) {
    for (var i = 0; i < K.BGS.length; i++) if (K.BGS[i].id === id) return K.BGS[i].name;
    return id;
  }

  function setStatus(msg, kind) {
    var el = qs('#clipStatus');
    el.textContent = msg;
    el.setAttribute('data-kind', kind || 'info');
  }

  function paintMeta() {
    qs('#clipTitle').textContent = clip.text;
    qs('#clipStyle').textContent = styleName(clip.style);
    qs('#clipDetails').textContent = styleName(clip.style) + ' · ' + clip.duration.toFixed(1) + ' s · ' + bgName(clip.bg) + ' background · ' + clip.views + ' views · ' + clip.downloads + ' downloads';
    qs('#clipSeed').textContent = 'Seed ' + clip.seed + ' · hash ' + clip.contentHash;
    qs('#clipPlayLink').href = '/studio.html?clip=' + encodeURIComponent(clip.id);
    document.title = clip.text + ' - Kinetype';
  }

  function stateOf(c) {
    return { text: c.text, style: c.style, accent: c.accent, speed: c.speed, weight: c.weight, bg: c.bg, seed: c.seed, duration: c.duration };
  }

  async function download(kind) {
    if (busy || !clip) return;
    busy = true;
    qs('#clipStatus').setAttribute('data-kind', 'busy');
    if (kind === 'webm' && !K.pickMime()) {
      setStatus('This browser cannot record WebM video. The poster download still works.', 'warn');
      busy = false;
      return;
    }
    setStatus(kind === 'webm' ? 'Rendering the .webm file in your browser. Keep this tab open.' : 'Making the poster .png with this clip\'s settings.', 'busy');
    try {
      var s = stateOf(clip);
      if (kind === 'webm') {
        var blob = await K.recordWebm(s);
        K.downloadBlob(blob, 'kinetype-' + clip.style + '-' + clip.seed + '.webm');
      } else {
        var png = await K.posterBlob(s);
        K.downloadBlob(png, 'kinetype-' + clip.style + '-' + clip.seed + '.png');
      }
      setStatus(kind === 'webm' ? 'Saved the .webm file to your downloads.' : 'Saved the poster .png to your downloads.', 'ok');
      try {
        var data = await window.KT.trackDownload(clip.id);
        clip = data.clip; paintMeta();
      } catch (e) {}
    } catch (err) {
      setStatus(err && err.message ? err.message : 'Could not make the file. Try again.', 'warn');
    } finally {
      busy = false;
    }
  }

  document.addEventListener('DOMContentLoaded', async function () {
    var id = new URLSearchParams(location.search).get('id');
    if (!id) {
      qs('#clipError').hidden = false;
      qs('#clipMain').hidden = true;
      return;
    }
    try {
      var data = await window.KT.get(id);
      clip = data.clip;
    } catch (e) {
      qs('#clipError').hidden = false;
      qs('#clipMain').hidden = true;
      return;
    }
    qs('#clipMain').hidden = false;
    qs('#clipError').hidden = true;
    paintMeta();
    preview = new K.Preview(qs('#clipCanvas'), stateOf(clip));
    preview.start();
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) preview.stop(); else preview.start();
    });
    qs('#clipWebm').addEventListener('click', function () { download('webm'); });
    qs('#clipPoster').addEventListener('click', function () { download('png'); });
    setStatus('This clip plays from its seed. Press a download button to make the file in your browser.', 'info');
  });
})();
