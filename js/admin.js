/* ==========================================================================
   رجال الفجر — لوحة الإدارة
   بتكلّم Supabase بالـ publishable key بس. كل قرار (موافقة/رفض/حذف) بيعدّي
   على دوال admin_* على السيرفر، وكلها بتتأكد من كود الإدارة الأول.
   ========================================================================== */
'use strict';

(function () {
  const CFG = (typeof FAJR_SUPABASE !== 'undefined') ? FAJR_SUPABASE : null;
  const CODE_KEY = 'fajr.admin.code';

  const $ = function (s) { return document.querySelector(s); };

  let code = '';
  let tab = 'pending';
  let photos = [];
  let reports = [];
  let signed = {};
  let busy = false;

  /* ------------------------------------------------------------- network */
  function headers(extra) {
    return Object.assign({
      apikey: CFG.anonKey,
      Authorization: 'Bearer ' + CFG.anonKey,
    }, extra || {});
  }

  function rpc(name, args) {
    return fetch(CFG.url + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(args || {}),
    }).then(function (r) {
      if (!r.ok) throw new Error('rpc ' + name + ' ' + r.status);
      return r.json();
    });
  }

  function signAll(paths) {
    const list = (paths || []).filter(Boolean);
    if (!list.length) return Promise.resolve({});
    return fetch(CFG.url + '/storage/v1/object/sign/' + CFG.bucket, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ expiresIn: 3600, paths: list }),
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (arr) {
        const out = {};
        (arr || []).forEach(function (s) {
          if (s && s.signedURL && !s.error) out[s.path] = CFG.url + '/storage/v1' + s.signedURL;
        });
        signed = Object.assign(signed, out);
        return out;
      })
      .catch(function () { return {}; });
  }

  /* ---------------------------------------------------------------- view */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmt(iso) {
    try {
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
    } catch (e) { return ''; }
  }

  function show(name) {
    ['#adBoot', '#adSetup', '#adLogin', '#adPanel'].forEach(function (sel) {
      const el = $(sel);
      if (el) el.hidden = (sel !== name);
    });
    const lo = $('#adLogout');
    if (lo) lo.hidden = (name !== '#adPanel');
  }

  function counts() {
    const c = { pending: 0, approved: 0, rejected: 0 };
    photos.forEach(function (p) { if (c[p.status] != null) c[p.status] += 1; });
    return c;
  }

  function render() {
    const list = $('#adList');
    const empty = $('#adEmpty');
    const c = counts();

    $('#adCountPending').textContent = c.pending ? '(' + c.pending + ')' : '';
    $('#adCountApproved').textContent = c.approved ? '(' + c.approved + ')' : '';
    $('#adCountRejected').textContent = c.rejected ? '(' + c.rejected + ')' : '';
    $('#adCountReports').textContent = reports.length ? '(' + reports.length + ')' : '';

    let html = '';

    if (tab === 'reports') {
      html = reports.map(function (r) {
        const src = signed[r.storage_path] || '';
        return ''
          + '<article class="ad-item" data-id="' + esc(r.photo_id) + '">'
          + '  <div class="ad-shot">' + (src ? '<img src="' + esc(src) + '" alt="" loading="lazy" />' : '<span style="opacity:.4;font-size:24px">🌅</span>') + '</div>'
          + '  <div class="ad-meta">'
          + '    <b>' + esc(r.name || '—') + '</b>'
          + '    <span>' + esc(r.city || '') + (r.country ? ' · ' + esc(r.country) : '') + '</span>'
          + '    <span class="ad-chip warn">' + (r.report_count || 1) + ' بلاغ</span>'
          + '    <span class="ad-chip">' + esc(fmt(r.created_at)) + '</span>'
          + '  </div>'
          + '  <div class="ad-actions">'
          + '    <button type="button" class="ad-no" data-act="reject">رفض</button>'
          + '    <button type="button" class="ad-no" data-act="delete">حذف</button>'
          + '  </div>'
          + '</article>';
      }).join('');
    } else {
      const rows = photos.filter(function (p) { return p.status === tab; });
      html = rows.map(function (p) {
        const src = signed[p.storage_path] || '';
        const acts = []
          .concat(tab !== 'approved' ? ['<button type="button" class="ad-ok" data-act="approve">موافقة</button>'] : [])
          .concat(tab !== 'rejected' ? ['<button type="button" class="ad-no" data-act="reject">رفض</button>'] : [])
          .concat(['<button type="button" class="ad-no" data-act="delete">حذف</button>']);
        return ''
          + '<article class="ad-item" data-id="' + esc(p.id) + '">'
          + '  <div class="ad-shot">' + (src ? '<img src="' + esc(src) + '" alt="" loading="lazy" />' : '<span style="opacity:.4;font-size:24px">🌅</span>') + '</div>'
          + '  <div class="ad-meta">'
          + '    <b>' + esc(p.name) + '</b>'
          + '    <span>' + esc(p.city) + (p.country ? ' · ' + esc(p.country) : '') + '</span>'
          + (p.report_count ? '    <span class="ad-chip warn">' + p.report_count + ' بلاغ</span>' : '')
          + '    <span class="ad-chip">' + esc(fmt(p.created_at)) + '</span>'
          + '  </div>'
          + '  <div class="ad-actions">' + acts.join('') + '</div>'
          + '</article>';
      }).join('');
    }

    list.innerHTML = html;
    empty.hidden = !!html;
  }

  /* --------------------------------------------------------------- data */
  async function load() {
    if (busy) return;
    busy = true;
    try {
      const res = await rpc('admin_list', { p_code: code, p_status: 'all' });
      if (!res || !res.ok) { if (res && res.error === 'code') logout(); return; }
      photos = res.items || [];
      const rep = await rpc('admin_reports', { p_code: code });
      reports = (rep && rep.ok) ? (rep.items || []) : [];
      await signAll(photos.map(function (p) { return p.storage_path; })
        .concat(reports.map(function (r) { return r.storage_path; })));
      render();
    } catch (e) {
      $('#adNote').textContent = 'مشكلة في الاتصال. جرّب تحديث الصفحة.';
    } finally {
      busy = false;
    }
  }

  async function act(id, what) {
    const ask = what === 'delete' ? 'حذف الصورة نهائيًا؟' : what === 'reject' ? 'رفض الصورة؟ هتتشال من التخزين.' : '';
    if (ask && !window.confirm(ask)) return;
    try {
      let res;
      if (what === 'delete') res = await rpc('admin_delete', { p_code: code, p_id: id });
      else res = await rpc('admin_set_status', { p_code: code, p_id: id, p_status: what === 'approve' ? 'approved' : 'rejected' });
      if (!res || !res.ok) { if (res && res.error === 'code') logout(); return; }
      await load();
    } catch (e) {
      $('#adNote').textContent = 'الإجراء ماحصلش. جرّب تاني.';
    }
  }

  /* -------------------------------------------------------------- entry */
  function logout() {
    code = '';
    try { sessionStorage.removeItem(CODE_KEY); } catch (e) { /* ignore */ }
    show('#adLogin');
    $('#adCode').value = '';
    $('#adLoginErr').textContent = '';
  }

  function enter(c) {
    code = c;
    try { sessionStorage.setItem(CODE_KEY, c); } catch (e) { /* ignore */ }
    show('#adPanel');
    load();
  }

  async function boot() {
    if (!CFG || !CFG.url) { $('#adBoot').textContent = 'مفيش إعدادات Supabase في js/config.js.'; return; }

    let saved = '';
    try { saved = sessionStorage.getItem(CODE_KEY) || ''; } catch (e) { saved = ''; }

    let state = null;
    try {
      state = await rpc('admin_state', {});
    } catch (e) {
      $('#adBoot').textContent = 'مش قادر أوصل للسيرفر. اتأكد من الإنترنت، وإن سكربت setup.sql اتنفّذ.';
      return;
    }

    if (state && state.code_set === false) { show('#adSetup'); return; }

    if (saved) {
      const ok = await rpc('admin_login', { p_code: saved });
      if (ok && ok.ok) { enter(saved); return; }
    }
    show('#adLogin');
  }

  /* -------------------------------------------------------------- wiring */
  function bind() {
    $('#adCreate').addEventListener('click', async function () {
      const a = $('#adNew1').value.trim();
      const b = $('#adNew2').value.trim();
      const err = $('#adSetupErr');
      err.textContent = '';
      if (a.length < 10) { err.textContent = 'الكود لازم 10 حروف على الأقل.'; return; }
      if (a !== b) { err.textContent = 'الكودين مش زي بعض.'; return; }
      this.disabled = true;
      try {
        const res = await rpc('admin_set_code', { p_new: a });
        if (res && res.ok) { enter(a); }
        else if (res && res.error === 'already_set') { err.textContent = 'فيه كود متسجل قبل كده. سجّل دخول بيه.'; show('#adLogin'); }
        else { err.textContent = 'ماحصلش. جرّب كود أطول.'; }
      } catch (e) {
        err.textContent = 'مشكلة في الاتصال.';
      } finally {
        this.disabled = false;
      }
    });

    $('#adEnter').addEventListener('click', async function () {
      const c = $('#adCode').value.trim();
      const err = $('#adLoginErr');
      err.textContent = '';
      if (!c) return;
      this.disabled = true;
      try {
        const res = await rpc('admin_login', { p_code: c });
        if (res && res.ok) enter(c);
        else err.textContent = 'الكود غلط.';
      } catch (e) {
        err.textContent = 'مشكلة في الاتصال.';
      } finally {
        this.disabled = false;
      }
    });

    $('#adCode').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') $('#adEnter').click();
    });

    $('#adLogout').addEventListener('click', logout);

    document.querySelectorAll('.ad-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        tab = b.dataset.status;
        document.querySelectorAll('.ad-tab').forEach(function (x) {
          x.setAttribute('aria-selected', String(x === b));
        });
        render();
        load();
      });
    });

    $('#adList').addEventListener('click', function (e) {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const item = btn.closest('[data-id]');
      if (!item) return;
      act(item.dataset.id, btn.dataset.act);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!CFG) { $('#adBoot').textContent = 'مفيش إعدادات Supabase في js/config.js.'; return; }
    bind();
    boot();
  });
})();
