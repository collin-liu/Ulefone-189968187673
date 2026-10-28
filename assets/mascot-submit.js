/* Ulefone Mascot Contest — submission form (vanilla JS, deferred, no dependencies)
   Flow: validate → upload each file to Google Apps Script (→ Google Drive) → submit row (→ Google Sheets) → Entry ID
   预览技巧：?cat=B 预选板块；?now=2026-11-10 模拟活动期间；?fail=1 预览失败页 */
(function () {
  'use strict';
  var C = window.UB_CONFIG || {};
  var qs = new URLSearchParams(location.search);
  var NOWQ = qs.get('now') || C.previewNow || '';
  var NOW = NOWQ ? new Date(NOWQ + (NOWQ.length <= 10 ? 'T12:00:00+08:00' : '')) : new Date();
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var form = $('[data-form]');

  /* ---------- countries ---------- */
  var COUNTRIES = 'Afghanistan|Albania|Algeria|Andorra|Angola|Argentina|Armenia|Australia|Austria|Azerbaijan|Bahamas|Bahrain|Bangladesh|Barbados|Belarus|Belgium|Belize|Benin|Bhutan|Bolivia|Bosnia and Herzegovina|Botswana|Brazil|Brunei|Bulgaria|Burkina Faso|Burundi|Cambodia|Cameroon|Canada|Cape Verde|Central African Republic|Chad|Chile|China|Colombia|Comoros|Congo|Costa Rica|Côte d\'Ivoire|Croatia|Cuba|Cyprus|Czech Republic|Democratic Republic of the Congo|Denmark|Djibouti|Dominica|Dominican Republic|Ecuador|Egypt|El Salvador|Equatorial Guinea|Eritrea|Estonia|Eswatini|Ethiopia|Fiji|Finland|France|Gabon|Gambia|Georgia|Germany|Ghana|Greece|Grenada|Guatemala|Guinea|Guinea-Bissau|Guyana|Haiti|Honduras|Hong Kong SAR|Hungary|Iceland|India|Indonesia|Iran|Iraq|Ireland|Israel|Italy|Jamaica|Japan|Jordan|Kazakhstan|Kenya|Kiribati|Kosovo|Kuwait|Kyrgyzstan|Laos|Latvia|Lebanon|Lesotho|Liberia|Libya|Liechtenstein|Lithuania|Luxembourg|Macao SAR|Madagascar|Malawi|Malaysia|Maldives|Mali|Malta|Marshall Islands|Mauritania|Mauritius|Mexico|Micronesia|Moldova|Monaco|Mongolia|Montenegro|Morocco|Mozambique|Myanmar|Namibia|Nauru|Nepal|Netherlands|New Zealand|Nicaragua|Niger|Nigeria|North Macedonia|Norway|Oman|Pakistan|Palau|Palestine|Panama|Papua New Guinea|Paraguay|Peru|Philippines|Poland|Portugal|Puerto Rico|Qatar|Romania|Russia|Rwanda|Saint Kitts and Nevis|Saint Lucia|Saint Vincent and the Grenadines|Samoa|San Marino|São Tomé and Príncipe|Saudi Arabia|Senegal|Serbia|Seychelles|Sierra Leone|Singapore|Slovakia|Slovenia|Solomon Islands|Somalia|South Africa|South Korea|South Sudan|Spain|Sri Lanka|Sudan|Suriname|Sweden|Switzerland|Syria|Taiwan|Tajikistan|Tanzania|Thailand|Timor-Leste|Togo|Tonga|Trinidad and Tobago|Tunisia|Türkiye|Turkmenistan|Tuvalu|Uganda|Ukraine|United Arab Emirates|United Kingdom|United States|Uruguay|Uzbekistan|Vanuatu|Vatican City|Venezuela|Vietnam|Yemen|Zambia|Zimbabwe|Other'.split('|');
  var sel = $('#f-country');
  sel.insertAdjacentHTML('beforeend', COUNTRIES.map(function (c) { return '<option>' + c + '</option>'; }).join(''));

  /* ---------- submission window ---------- */
  var START = new Date(C.start), END = new Date(C.deadline), win = $('[data-window]'), submitBtn = $('[data-submit]');
  if (NOW < START) { win.hidden = false; win.textContent = 'Submissions open on Nov 4, 2026 (UTC+8). You can explore the form now — the Submit button will be enabled when the contest begins.'; submitBtn.disabled = true; }
  else if (NOW > END) { win.hidden = false; win.classList.add('is-closed'); win.textContent = 'The submission period ended on Dec 4, 2026 (UTC+8). Thank you for your interest!'; submitBtn.disabled = true; }

  /* ---------- category switch ---------- */
  var cat = '';
  function setCat(v) {
    cat = v;
    $('[data-after-cat]').hidden = !v;
    $$('[data-cat-panel]').forEach(function (p) { p.hidden = p.dataset.catPanel !== v; });
  }
  $$('input[name="category"]').forEach(function (r) { r.addEventListener('change', function () { setCat(r.value); }); });
  var pre = (qs.get('cat') || '').toUpperCase();
  if (/^[ABC]$/.test(pre)) { $('#cat' + pre).checked = true; setCat(pre); }

  /* ---------- upload / link toggles ---------- */
  ['b', 'c'].forEach(function (k) {
    $$('input[name="' + k + '_mode"]').forEach(function (r) {
      r.addEventListener('change', function () {
        $('[data-mode="' + k.toUpperCase() + '-upload"]').hidden = r.value !== 'upload';
        $('[data-mode="' + k.toUpperCase() + '-link"]').hidden = r.value !== 'link';
        clearErr(r.closest('.ub-field'));
      });
    });
  });

  /* ---------- AI toggle ---------- */
  $$('input[name="ai"]').forEach(function (r) {
    r.addEventListener('change', function () { $('[data-ai-more]').hidden = r.value !== 'Yes'; clearErr(r.closest('.ub-field')); });
  });

  /* ---------- char counters ---------- */
  $$('[data-count]').forEach(function (el) {
    var out = el.parentNode.querySelector('.ub-count'), max = +el.getAttribute('maxlength');
    function u() { out.textContent = el.value.length + ' / ' + max; out.classList.toggle('is-over', el.value.length >= max); }
    el.addEventListener('input', u); u();
  });
  form.addEventListener('input', function (e) { var f = e.target.closest('.ub-field'); if (f) clearErr(f); var ch = e.target.closest('.ub-check'); if (ch) ch.classList.remove('has-err'); });
  form.addEventListener('change', function (e) { var ch = e.target.closest('.ub-check'); if (ch) ch.classList.remove('has-err'); var f = e.target.closest('.ub-field'); if (f) clearErr(f); });

  /* ================= FILE UPLOAD ZONES ================= */
  var zones = {};
  $$('[data-upload]').forEach(function (z) {
    var key = z.dataset.upload, input = $('input[type=file]', z), drop = $('.ub-drop', z);
    zones[key] = { el: z, files: [], max: +z.dataset.max };
    input.addEventListener('change', function () { addFiles(key, input.files); input.value = ''; });
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove('is-over'); }); });
    drop.addEventListener('drop', function (e) { e.preventDefault(); addFiles(key, e.dataTransfer.files); });
  });

  function addFiles(key, list) {
    var zn = zones[key], z = zn.el, errBox = $('.ub-file-err', z), errs = [];
    clearErr(z);
    var arr = Array.prototype.slice.call(list), room = zn.max - zn.files.length;
    if (arr.length > room) { errs.push('You can upload up to ' + zn.max + ' file' + (zn.max > 1 ? 's' : '') + ' here. Extra files were skipped.'); arr = arr.slice(0, Math.max(0, room)); }
    errBox.innerHTML = '';
    Promise.all(arr.map(function (f) { return checkFile(f, z.dataset).then(function (msg) { if (msg) errs.push('“' + f.name + '”: ' + msg); else zn.files.push({ file: f, id: null }); }); }))
      .then(function () { errBox.innerHTML = errs.map(function (m) { return '<span>' + esc(m) + '</span>'; }).join(''); drawThumbs(key); });
  }

  function drawThumbs(key) {
    var zn = zones[key], box = $('.ub-thumbs', zn.el);
    box.innerHTML = '';
    zn.files.forEach(function (o, i) {
      var url = URL.createObjectURL(o.file), isVid = /^video\//.test(o.file.type);
      var d = document.createElement('div'); d.className = 'ub-thumb';
      d.innerHTML = (isVid ? '<video src="' + url + '" muted loop autoplay playsinline></video>' : '<img src="' + url + '" alt="">') +
        '<div class="ub-thumb__meta">' + esc(o.file.name) + ' · ' + (o.file.size / 1048576).toFixed(1) + ' MB</div><div class="ub-thumb__bar"></div>' +
        '<button type="button" class="ub-thumb__x" aria-label="Remove">×</button>';
      $('.ub-thumb__x', d).addEventListener('click', function () { URL.revokeObjectURL(url); zn.files.splice(i, 1); drawThumbs(key); });
      o.bar = $('.ub-thumb__bar', d);
      box.appendChild(d);
    });
    $('.ub-drop', zn.el).classList.toggle('is-full', zn.files.length >= zn.max);
    var left = $('[data-left]', zn.el); if (left) left.textContent = zn.max - zn.files.length;
  }

  /* validate one file → resolves '' if OK, otherwise an error message */
  function checkFile(f, ds) {
    var ext = (f.name.split('.').pop() || '').toLowerCase();
    var accept = ds.accept.split(','), extOk = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', webp: 'image/webp', apng: 'image/apng' };
    var type = f.type || extOk[ext] || '';
    if (accept.indexOf(type) < 0 && accept.indexOf(extOk[ext]) < 0) return Promise.resolve('This file format is not supported.');
    var maxMb = +ds.maxmb;
    if (f.size > maxMb * 1048576) return Promise.resolve('File is ' + (f.size / 1048576).toFixed(1) + ' MB. Maximum is ' + maxMb + ' MB. Please compress it or use “Submit a Link”.');
    var min = +ds.min || 0;
    return dims(f, type).then(function (wh) {
      if (!wh) return 'We could not read this file. Please check it isn’t damaged.';
      var w = wh[0], h = wh[1];
      if (ds.animated) {
        if (Math.min(w, h) < min) return 'Shorter side is ' + Math.min(w, h) + ' px. Minimum is ' + min + ' px.';
      } else {
        if (w < min || h < min) return 'Image is ' + w + ' × ' + h + ' px. Minimum is ' + min + ' × ' + min + ' px.';
        if (ds.square && w !== h) return 'Cover image must be square (1500 × 1500 px). This one is ' + w + ' × ' + h + ' px.';
      }
      if (ds.animated && /^image\//.test(type)) return isAnimated(f, type).then(function (yes) { return yes ? '' : 'This looks like a static image. Category C only accepts animations.'; });
      return '';
    });
  }

  function dims(f, type) {
    return new Promise(function (res) {
      var url = URL.createObjectURL(f), done = function (v) { URL.revokeObjectURL(url); res(v); };
      if (/^video\//.test(type)) {
        var v = document.createElement('video'); v.preload = 'metadata'; v.muted = true;
        v.onloadedmetadata = function () { done([v.videoWidth, v.videoHeight]); };
        v.onerror = function () { done(type === 'video/quicktime' ? [9999, 9999] : null); }; // some browsers can't decode MOV: accept, server keeps it
        v.src = url;
      } else {
        var i = new Image(); i.onload = function () { done([i.naturalWidth, i.naturalHeight]); }; i.onerror = function () { done(null); }; i.src = url;
      }
    });
  }

  /* static-vs-animated sniffing for GIF / PNG(APNG) / WebP */
  function isAnimated(f, type) {
    return f.slice(0, Math.min(f.size, 4 * 1048576)).arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf), i, n = 0;
      if (type === 'image/gif') { for (i = 0; i < b.length - 3; i++) if (b[i] === 0x21 && b[i + 1] === 0xF9 && b[i + 2] === 0x04) { if (++n > 1) return true; } return false; }
      var tag = type === 'image/webp' ? [65, 78, 73, 77] /*ANIM*/ : [97, 99, 84, 76] /*acTL*/;
      for (i = 0; i < Math.min(b.length, 262144) - 4; i++) if (b[i] === tag[0] && b[i + 1] === tag[1] && b[i + 2] === tag[2] && b[i + 3] === tag[3]) return true;
      return false;
    }).catch(function () { return true; });
  }

  /* ================= VALIDATION ================= */
  function setErr(field) { if (field) field.classList.add('has-err'); }
  function clearErr(field) { if (field) field.classList.remove('has-err'); }
  var urlRe = /^https?:\/\/[^\s.]+\.[^\s]{2,}$/i, mailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function validate() {
    var bad = [];
    function req(sel, test) { var el = $(sel); if (!el) return; var ok = test ? test(el.value.trim()) : !!el.value.trim(); if (!ok) { setErr(el.closest('.ub-field')); bad.push(el); } }
    function optUrl(sel) { var el = $(sel); if (el.value.trim() && !urlRe.test(el.value.trim())) { setErr(el.closest('.ub-field')); bad.push(el); } }
    function radio(name, fieldSel) { if (!$('input[name="' + name + '"]:checked')) { var f = $(fieldSel); setErr(f); bad.push(f); return null; } return $('input[name="' + name + '"]:checked').value; }

    req('#f-name'); req('#f-email', function (v) { return mailRe.test(v); }); req('#f-country');
    optUrl('#f-social'); optUrl('#f-portfolio');

    if (cat === 'A') { req('#a-name'); req('#a-meaning'); }
    if (cat === 'B' || cat === 'C') {
      var k = cat.toLowerCase();
      req('#' + k + '-title'); req('#' + k + '-desc');
      var mode = radio(k + '_mode', '[data-mode-field="' + cat + '"]');
      if (mode === 'link') req('#' + k + '-link', function (v) { return urlRe.test(v); });
      if (mode === 'upload') {
        var zk = cat === 'B' ? 'cover' : 'anim';
        if (!zones[zk].files.length) { setErr(zones[zk].el); bad.push(zones[zk].el); }
        if (cat === 'B' && zones.extra.files.length < (+zones.extra.el.dataset.minfiles || 0)) { setErr(zones.extra.el); bad.push(zones.extra.el); }
      }
    }
    var ai = radio('ai', '[data-ai-field]');
    if (ai === 'Yes') { req('#ai-platform'); req('#ai-how'); }
    $$('.ub-check[data-req]').forEach(function (l) { if (!$('input', l).checked) { l.classList.add('has-err'); bad.push(l); } });

    if (bad.length) { bad[0].scrollIntoView({ behavior: 'smooth', block: 'center' }); if (bad[0].focus) bad[0].focus({ preventScroll: true }); }
    return !bad.length;
  }

  /* ================= SUBMIT ================= */
  var prog = $('[data-progress]'), pFill = $('[data-progress-fill]'), pText = $('[data-progress-text]'), pTitle = $('[data-progress-title]');
  var subKey = 'S' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!cat) { $('.ub-pick').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if ($('input[name="company"]').value) return; // bot
    if (!validate()) return;
    run();
  });
  $('[data-retry]').addEventListener('click', function () { view('form'); run(); });

  function run() {
    var files = collectFiles();
    prog.classList.add('is-on'); setP(0, files.length ? 'Uploading 1 of ' + files.length + ' file(s)…' : 'Sending your entry…');
    pTitle.textContent = 'Submitting your entry…';
    var done = 0;
    var chain = Promise.resolve();
    files.forEach(function (o, idx) {
      chain = chain.then(function () {
        if (o.id) { done++; return; }            // already uploaded on a previous try
        pText.textContent = 'Uploading ' + (idx + 1) + ' of ' + files.length + ' file(s)…';
        return uploadOne(o, function (p) { setP((done + p) / (files.length + 0.5) * 100); if (o.bar) o.bar.style.width = (p * 100) + '%'; })
          .then(function (r) { o.id = r.fileId; o.url = r.url; done++; });
      });
    });
    chain.then(function () {
      pText.textContent = 'Saving your entry…'; setP(files.length ? 92 : 60);
      return post({ action: 'submit', key: subKey, data: payload(files) });
    }).then(function (r) {
      setP(100);
      if (!r || !r.ok) throw new Error((r && r.error) || 'submit failed');
      $('[data-entry-id]').textContent = r.entryId;
      setTimeout(function () { prog.classList.remove('is-on'); view('ok'); }, 300);
    }).catch(function (err) {
      if (window.console) console.warn('[UB submit]', err);
      prog.classList.remove('is-on'); view('fail');
    });
  }
  function setP(p) { pFill.style.width = Math.min(100, p) + '%'; }

  function collectFiles() {
    var out = [];
    if (cat === 'B' && val('b_mode') === 'upload') { zones.cover.files.forEach(function (o) { o.role = 'cover'; out.push(o); }); zones.extra.files.forEach(function (o, i) { o.role = 'extra-' + (i + 1); out.push(o); }); }
    if (cat === 'C' && val('c_mode') === 'upload') zones.anim.files.forEach(function (o) { o.role = 'animation'; out.push(o); });
    return out;
  }
  function val(name) { var el = form.querySelector('[name="' + name + '"]:checked') || form.querySelector('[name="' + name + '"]'); return el ? (el.type === 'checkbox' ? (el.checked ? 'Yes' : 'No') : el.value.trim()) : ''; }

  function payload(files) {
    var k = cat.toLowerCase(), d = {
      category: cat, name: val('name'), email: val('email'), country: val('country'), phone: val('phone'), social: val('social'), portfolio: val('portfolio'),
      ai: val('ai'), aiPlatform: val('ai') === 'Yes' ? val('ai_platform') : '', aiHow: val('ai') === 'Yes' ? val('ai_how') : '',
      thirdParty: val('d_rights'), rules: val('d_rules'), share: val('d_share'),
      page: location.href.split('?')[0], ua: navigator.userAgent.slice(0, 200)
    };
    if (cat === 'A') { d.title = val('a_name'); d.description = val('a_meaning'); }
    else { d.title = val(k + '_title'); d.description = val(k + '_desc'); d.mode = val(k + '_mode'); d.link = d.mode === 'link' ? val(k + '_link') : ''; }
    d.files = files.map(function (o) { return { role: o.role, name: o.file.name, id: o.id, url: o.url }; });
    return d;
  }

  /* ---- transport: fetch + text/plain (a "simple" request, so the browser sends no CORS preflight —
     Google Apps Script cannot answer preflights; an XHR with upload-progress listeners would trigger one).
     fetch can't report upload progress, so the bar eases forward based on file size and jumps to 100% on reply. */
  function uploadOne(o, onProg) {
    return toBase64(o.file).then(function (b64) {
      return post({ action: 'upload', key: subKey, category: cat, role: o.role, name: o.file.name, type: o.file.type || 'application/octet-stream', data: b64 }, onProg);
    }).then(function (r) { if (!r || !r.ok) throw new Error((r && r.error) || 'upload failed'); return r; });
  }
  function toBase64(f) {
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1]); }; r.onerror = rej; r.readAsDataURL(f); });
  }
  function post(body, onProg) {
    if (!C.endpoint) return demo(body, onProg);
    var size = (body.data && body.data.length) || 2000, t0 = Date.now(), timer = null;
    var est = Math.max(1500, size / 350);                 // ~350 KB/s rough estimate, in ms
    if (onProg) timer = setInterval(function () { onProg(Math.min(0.92, (Date.now() - t0) / est)); }, 150);
    var ctrl = window.AbortController ? new AbortController() : null;
    var to = setTimeout(function () { if (ctrl) ctrl.abort(); }, 180000);
    return fetch(C.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), credentials: 'omit', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (onProg) onProg(1); return d; })
      .finally(function () { clearInterval(timer); clearTimeout(to); });
  }
  /* demo mode (no endpoint configured) — lets designers preview every state */
  function demo(body, onProg) {
    return new Promise(function (res) {
      var p = 0, t = setInterval(function () {
        p += 0.2; if (onProg) onProg(Math.min(1, p));
        if (p >= 1) {
          clearInterval(t);
          if (qs.get('fail')) return res({ ok: false, error: 'demo fail' });
          if (body.action === 'upload') return res({ ok: true, fileId: 'demo', url: '#' });
          var d = new Date(), id = 'UB-' + cat + '-' + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
          res({ ok: true, entryId: id });
        }
      }, 160);
    });
  }

  /* ---------- views ---------- */
  function view(v) { $$('[data-view]').forEach(function (m) { m.hidden = m.dataset.view !== v; }); window.scrollTo(0, 0); }
  $('[data-copy]').addEventListener('click', function () {
    var b = this, t = $('[data-entry-id]').textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1500); }).catch(function () {});
  });
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  if (qs.get('view') === 'ok' || qs.get('view') === 'fail') view(qs.get('view'));
})();
