/* ==========================================================================
   رجال الفجر — المعرض (Supabase REST + Storage، من غير أي مكتبة خارجية)
   كل النداءات بتستخدم الـ publishable key من js/config.js، والـ RLS
   على السيرفر هو اللي بيحدد مين يشوف إيه.
   ========================================================================== */
'use strict';

const Gallery = (function () {
  const CFG = (typeof FAJR_SUPABASE !== 'undefined') ? FAJR_SUPABASE : null;
  const DEVICE_KEY = 'fajr.device.v1';

  let mounted = false;
  let loading = false;
  let items = [];
  let signed = {};
  const reported = new Set();
  let onToast = function () {};
  let tr = function (k) { return k; };

  /* ------------------------------------------------------------ helpers */
  function ready() {
    return !!CFG && !!CFG.url && !!CFG.anonKey;
  }

  function headers(extra) {
    return Object.assign({
      apikey: CFG.anonKey,
      Authorization: 'Bearer ' + CFG.anonKey,
    }, extra || {});
  }

  function rest(path, opts) {
    return fetch(CFG.url + '/rest/v1' + path, Object.assign({ headers: headers() }, opts || {}))
      .then(function (r) {
        if (!r.ok) {
          return r.text().then(function (txt) {
            const err = new Error('http ' + r.status);
            err.status = r.status;
            err.body = txt;
            throw err;
          });
        }
        if (r.status === 204) return null;
        return r.text().then(function (t) { return t ? JSON.parse(t) : null; });
      });
  }

  function rpc(name, args) {
    return rest('/rpc/' + name, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(args || {}),
    });
  }

  function deviceHash() {
    let v = '';
    try { v = localStorage.getItem(DEVICE_KEY) || ''; } catch (e) { v = ''; }
    if (!v) {
      v = 'd-' + (Date.now().toString(36)) + '-' + Math.random().toString(36).slice(2, 12);
      try { localStorage.setItem(DEVICE_KEY, v); } catch (e) { /* private mode */ }
    }
    return v;
  }

  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    // fallback
    const b = new Uint8Array(16);
    for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }

  /* --------------------------------------------------------- data layer */
  function loadApproved() {
    return rest('/photos?select=id,name,country,city,storage_path,created_at'
      + '&status=eq.approved&order=created_at.desc&limit=' + CFG.pageSize)
      .then(function (rows) {
        items = rows || [];
        return signAll(items.map(function (p) { return p.storage_path; }));
      });
  }

  function signAll(paths) {
    if (!paths.length) return Promise.resolve({});
    return fetch(CFG.url + '/storage/v1/object/sign/' + CFG.bucket, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ expiresIn: CFG.signedUrlSeconds, paths: paths }),
    })
      .then(function (r) {
        if (!r.ok) throw new Error('sign ' + r.status);
        return r.json();
      })
      .then(function (list) {
        const out = {};
        (list || []).forEach(function (s) {
          if (s && s.signedURL && !s.error) out[s.path] = CFG.url + '/storage/v1' + s.signedURL;
        });
        signed = Object.assign(signed, out);
        return out;
      })
      .catch(function () {
        // لو النداء الجماعي مش مدعوم، واحد واحد
        return Promise.all(paths.map(function (p) {
          return fetch(CFG.url + '/storage/v1/object/sign/' + CFG.bucket + '/' + p, {
            method: 'POST',
            headers: headers({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ expiresIn: CFG.signedUrlSeconds }),
          })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (j) {
              if (j && j.signedURL) signed[p] = CFG.url + '/storage/v1' + j.signedURL;
            })
            .catch(function () { /* skip */ });
        })).then(function () { return signed; });
      });
  }

  function urlFor(path) { return signed[path] || ''; }

  // لو الرابط المؤقت انتهت صلاحيته والصورة لسه مفتوحة، نجدّده مرة واحدة
  window.__galResign = function (img) {
    if (!img || img.dataset.retried === '1') return;
    img.dataset.retried = '1';
    const p = img.getAttribute('data-path');
    if (!p) return;
    delete signed[p];
    signAll([p]).then(function () {
      const u = urlFor(p);
      if (u) img.src = u;
    });
  };

  function upload(blob, meta) {
    const id = newId();
    const path = id + '.jpg';

    return fetch(CFG.url + '/storage/v1/object/' + CFG.bucket + '/' + path, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'image/jpeg', 'x-upsert': 'false' }),
      body: blob,
    })
      .then(function (r) {
        if (!r.ok) {
          return r.text().then(function (t) { throw new Error('upload ' + r.status + ' ' + t.slice(0, 160)); });
        }
        return rest('/photos', {
          method: 'POST',
          headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
          body: JSON.stringify({
            name: meta.name,
            country: meta.country,
            city: meta.city,
            storage_path: path,
          }),
        });
      });
  }

  function report(photoId) {
    return rest('/photo_reports', {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({
        photo_id: photoId,
        reason: 'inappropriate',
        device_hash: deviceHash(),
      }),
    });
  }

  /* ---------------------------------------------------------------- view */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtDate(iso) {
    try {
      const d = new Date(iso);
      const lang = (document.documentElement.lang || 'ar');
      return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : lang === 'fr' ? 'fr-FR' : 'en-GB',
        { day: 'numeric', month: 'short' }).format(d);
    } catch (e) { return ''; }
  }

  function render() {
    const grid = document.getElementById('galGrid');
    if (!grid) return;
    grid.innerHTML = items.map(function (p) {
      const src = urlFor(p.storage_path);
      return ''
        + '<figure class="gal-card" data-id="' + esc(p.id) + '">'
        + '  <div class="gal-shot">'
        + (src
          ? '<img src="' + esc(src) + '" data-path="' + esc(p.storage_path) + '" onerror="window.__galResign&&window.__galResign(this)" alt="' + esc(tr('galPhotoAlt')) + '" loading="lazy" decoding="async" />'
          : '<span class="gal-missing" aria-hidden="true">🌅</span>')
        + '  </div>'
        + '  <figcaption>'
        + '    <b>' + esc(p.name) + '</b>'
        + '    <span class="muted">' + esc(p.city) + ' · ' + esc(fmtDate(p.created_at)) + '</span>'
        + '  </figcaption>'
        + '  <button type="button" class="gal-report" data-report="' + esc(p.id) + '" aria-label="' + esc(tr('galReport')) + '">'
        + '    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V4s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/></svg>'
        + '  </button>'
        + '</figure>';
    }).join('');
  }

  function setState(kind, msg) {
    const el = document.getElementById('galState');
    if (!el) return;
    if (!kind) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.className = 'hint-card' + (kind === 'bad' ? ' is-bad' : '');
    el.innerHTML = '<p>' + esc(msg) + '</p>';
  }

  function setBusy(on) {
    loading = on;
    const b = document.getElementById('galRefresh');
    if (b) b.disabled = on;
    const u = document.getElementById('galUpload');
    if (u) u.disabled = on;
  }

  function refresh() {
    if (!ready() || loading) return Promise.resolve();
    setBusy(true);
    if (!items.length) setState('info', tr('galLoading'));
    return loadApproved()
      .then(function () {
        setBusy(false);
        if (!items.length) setState('info', tr('galEmpty'));
        else setState(null);
        render();
      })
      .catch(function () {
        setBusy(false);
        const offline = (typeof navigator !== 'undefined' && navigator.onLine === false);
        setState('bad', offline ? tr('galOffline') : tr('galError'));
        render();
      });
  }

  /* ---------------------------------------------------------------- bind */
  function bind() {
    if (mounted) return;
    mounted = true;

    const grid = document.getElementById('galGrid');
    if (grid) {
      grid.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-report]');
        if (!btn) return;
        const id = btn.getAttribute('data-report');
        if (!id || reported.has(id)) { onToast(tr('galReportAlready')); return; }
        if (!window.confirm(tr('galReportAsk'))) return;
        btn.disabled = true;
        report(id)
          .then(function () {
            reported.add(id);
            onToast(tr('galReportOk'));
          })
          .catch(function (err) {
            btn.disabled = false;
            onToast(err && err.status === 409 ? tr('galReportAlready') : tr('galReportFail'));
          });
      });
    }

    const refreshBtn = document.getElementById('galRefresh');
    if (refreshBtn) refreshBtn.addEventListener('click', function () { refresh(); });

    window.addEventListener('online', function () { if (items.length === 0) refresh(); });
  }

  /* ---------------------------------------------------------------- api */
  return {
    ready: ready,
    bind: function (opts) {
      onToast = (opts && opts.toast) || onToast;
      bind();
    },
    refresh: refresh,
    upload: upload,
    report: report,
    items: function () { return items; },
    /* النصوص بتيجي من app.js عشان تتبع لغة التطبيق */
    setTranslator: function (fn) { tr = fn; },
    signAll: signAll,
  };
})();
