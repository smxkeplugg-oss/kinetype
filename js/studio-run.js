/* Kinetype studio (2 of 2): render, register, share, downloads, init. */
(function () {
  'use strict';
  var K = window.Kinetype, qs = window.KTUI.qs;
  var S = window.KTStudio;

  async function registerFresh(s) {
    try {
      return (await window.KT.register(s)).clip;
    } catch (err) {
      if (err && err.code === 'seed_taken') {
        // The registry never stores a seed twice. Take a fresh seed and try once more.
        S.state.seed = K.newSeed();
        s = S.effectiveState();
        S.preview.setState(s);
        S.persist();
        return (await window.KT.register(s)).clip;
      }
      throw err;
    }
  }

  function showShare(clip) {
    var url = location.origin + '/clip.html?id=' + encodeURIComponent(clip.id);
    var link = qs('#shareLink');
    link.href = url;
    link.textContent = url;
    qs('#shareBox').hidden = false;
    qs('#btnCopy').disabled = false;
    var stats = qs('#clipStats');
    stats.hidden = false;
    stats.textContent = 'Seed ' + clip.seed + ' · hash ' + clip.contentHash.slice(0, 12) + '…';
    qs('#shareBox').setAttribute('data-clip-id', clip.id);
  }

  async function doRender() {
    if (S.busy) return;
    if (!K.pickMime()) {
      S.setStatus('This browser cannot record WebM video. The live preview and poster still work. Try Chrome, Edge, Firefox or a recent Android browser.', 'warn');
      return;
    }
    if (!S.state.text.replace(/\s+/g, ' ').trim()) {
      S.setStatus('Type a hook line first. Then press Render clip.', 'warn');
      qs('#hook').focus();
      return;
    }
    S.busy = true;
    S.invalidate();
    qs('#btnRender').disabled = true;
    qs('#btnVariation').disabled = true;
    qs('#btnRender').textContent = 'Rendering…';
    var s = S.effectiveState();
    S.setStatus('Rendering a ' + s.duration.toFixed(1) + ' second clip in your browser. Keep this tab open.', 'busy');
    S.setProgress(0);
    try {
      var webm = await K.recordWebm(s, function (p) { S.setProgress(p); });
      var poster = await K.posterBlob(s);
      S.current.webm = webm; S.current.poster = poster;
      qs('#btnWebm').disabled = false;
      qs('#btnPoster').disabled = false;
      S.setProgress(null);
      S.setStatus('Clip ready. Saving it to the library…', 'busy');
      try {
        var clip = await registerFresh(s);
        S.current.clip = clip;
        showShare(clip);
        S.setStatus('Clip ready and saved to the library. Download the .webm or poster, or copy the share link.', 'ok');
      } catch (err) {
        S.setStatus('Clip ready. Downloads work now. The library could not be reached, so this clip is not shared yet.', 'warn');
      }
    } catch (err) {
      S.setProgress(null);
      S.setStatus(err && err.message ? err.message : 'Something went wrong while rendering. Try again.', 'warn');
    } finally {
      S.busy = false;
      qs('#btnRender').disabled = false;
      qs('#btnVariation').disabled = false;
      qs('#btnRender').textContent = 'Render clip';
    }
  }

  function fileName(ext) {
    var s = S.effectiveState();
    return 'kinetype-' + s.style + '-' + s.seed + '.' + ext;
  }

  function doDownload(kind) {
    if (S.busy) return;
    var blob = kind === 'webm' ? S.current.webm : S.current.poster;
    if (!blob) {
      S.setStatus('Press Render clip first. The download buttons turn on when the clip is ready.', 'info');
      return;
    }
    K.downloadBlob(blob, fileName(kind === 'webm' ? 'webm' : 'png'));
    S.setStatus(kind === 'webm' ? 'Saved the .webm file to your downloads.' : 'Saved the poster .png to your downloads.', 'ok');
    if (S.current.clip) window.KT.trackDownload(S.current.clip.id).catch(function () {});
  }

  async function doCopy() {
    var link = qs('#shareLink');
    var url = link.href || link.textContent;
    if (!url) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(url);
      else {
        var r = document.createRange(); r.selectNodeContents(link);
        var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
        document.execCommand('copy');
      }
      S.setStatus('Share link copied.', 'ok');
    } catch (e) {
      S.setStatus('Could not copy the link. Press and hold the link to copy it.', 'warn');
    }
  }

  async function applyClipFromQuery() {
    var id = new URLSearchParams(location.search).get('clip');
    if (!id) return false;
    try {
      var c = (await window.KT.get(id)).clip;
      var st = S.state;
      st.text = c.text; st.style = c.style; st.accent = c.accent;
      st.speed = c.speed; st.weight = c.weight; st.bg = c.bg; st.seed = c.seed;
      qs('#hook').value = st.text;
      S.refresh(true);
      S.invalidate();
      S.setStatus('Loaded settings from a shared clip. Press Render clip to make your own file, or press New variation for a fresh take.', 'info');
      return true;
    } catch (e) {
      S.setStatus('That shared clip was not found. The studio still works on its own.', 'warn');
      return false;
    }
  }

  document.addEventListener('DOMContentLoaded', async function () {
    S.loadStored();
    qs('#hook').value = S.state.text;
    S.buildControls();
    S.preview = new K.Preview(qs('#preview'), S.effectiveState());
    S.refresh(true);
    S.invalidate();
    var canRecord = !!K.pickMime();
    S.setStatus(canRecord
      ? 'Live preview is running. Change the controls, then press Render clip.'
      : 'This browser cannot record WebM video. The live preview and poster still work.', canRecord ? 'info' : 'warn');

    qs('#btnRender').addEventListener('click', doRender);
    qs('#btnVariation').addEventListener('click', async function () {
      if (S.busy) return;
      S.state.seed = K.newSeed();
      S.refresh();
      S.setStatus('New variation: fresh seed ' + S.state.seed + '. Rendering…', 'info');
      await doRender();
    });
    qs('#btnWebm').addEventListener('click', function () { doDownload('webm'); });
    qs('#btnPoster').addEventListener('click', function () { doDownload('png'); });
    qs('#btnCopy').addEventListener('click', doCopy);

    await applyClipFromQuery();
    S.preview.start();
    // Pause the loop when the tab is hidden to save battery on phones.
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) S.preview.stop(); else S.preview.start();
    });
    qs('#hook').value = S.state.text;
  });
})();
