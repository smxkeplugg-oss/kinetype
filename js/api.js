/* Kinetype registry client. The app works without this; only sharing and the library need it. */
(function () {
  'use strict';
  var API = window.KT_API || 'https://kinetype-api.smokemixlab.workers.dev';

  function request(path, options) {
    options = options || {};
    return fetch(API + path, {
      method: options.method || 'GET',
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.message || data.error || ('Request failed (' + res.status + ')'));
          err.code = data.error || String(res.status);
          err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }

  async function contentHash(state) {
    var str = window.Kinetype.canonicalString(state);
    if (window.crypto && crypto.subtle && crypto.subtle.digest) {
      var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    }
    // Fallback for browsers without WebCrypto on insecure origins.
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'fnv' + (h >>> 0).toString(16).padStart(8, '0');
  }

  async function register(state) {
    var s = window.Kinetype.normalize(state);
    var hash = await contentHash(s);
    return request('/api/clips', {
      method: 'POST',
      body: {
        text: s.text, style: s.style, accent: s.accent, speed: s.speed,
        weight: s.weight, bg: s.bg, duration: s.duration, seed: s.seed, contentHash: hash
      }
    });
  }

  window.KT = {
    API: API,
    contentHash: contentHash,
    register: register,
    list: function (limit, style) {
      var q = '/api/clips?limit=' + encodeURIComponent(limit || 24);
      if (style) q += '&style=' + encodeURIComponent(style);
      return request(q);
    },
    get: function (id) { return request('/api/clips/' + encodeURIComponent(id)); },
    trackDownload: function (id) { return request('/api/clips/' + encodeURIComponent(id) + '/download', { method: 'POST' }); },
    stats: function () { return request('/api/stats'); },
    health: function () { return request('/api/health'); }
  };
})();
