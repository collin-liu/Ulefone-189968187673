/* Ulefone Mascot Contest — landing page script (vanilla JS, deferred, no dependencies)
   Data: window.UB_CONFIG (set in the page template). Stats come from the Google Sheet "Stats" tab
   via the Apps Script web app (?action=stats), fetched only when the counter is about to scroll into view. */
(function () {
  'use strict';
  var C = window.UB_CONFIG || {};
  var qs = new URLSearchParams(location.search);
  var NOWQ = qs.get('now') || C.previewNow || '';
  var NOW = NOWQ ? new Date(NOWQ + (NOWQ.length <= 10 ? 'T12:00:00+08:00' : '')) : new Date();
  var START = new Date(C.start), END = new Date(C.deadline);
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };

  /* ---------- reveal on scroll ---------- */
  if (hasIO && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px' });
    $$('.ub-rv').forEach(function (el) { io.observe(el); });
  } else { $$('.ub-rv').forEach(function (el) { el.classList.add('is-in'); }); }

  /* ---------- sub-nav active link ---------- */
  var links = $$('.ub-subnav__links a');
  if (links.length && hasIO) {
    var nio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) {
          var on = a.getAttribute('href') === '#' + e.target.id;
          a.classList.toggle('is-active', on);
          if (on && a.scrollIntoView && window.innerWidth < 992) a.parentNode.scrollTo({ left: a.offsetLeft - 16, behavior: 'smooth' });
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach(function (a) { var t = document.getElementById(a.getAttribute('href').slice(1)); if (t) nio.observe(t); });
  }

  /* ---------- timeline status ---------- */
  var tl = $$('[data-timeline] li'), nowIdx = -1;
  tl.forEach(function (li, i) { if (new Date(li.dataset.date) <= NOW) nowIdx = i; });
  tl.forEach(function (li, i) { if (i < nowIdx) li.classList.add('is-done'); if (i === nowIdx) li.classList.add('is-now'); });

  /* ---------- resources: links from config, offline after Dec 4 ---------- */
  var res = $('[data-resources]');
  if (res && NOW > new Date(res.dataset.offlineAfter)) res.classList.add('is-res-closed');
  $$('[data-dl]').forEach(function (a) {
    var url = (C.downloads || {})[a.dataset.dl];
    if (url) { a.href = url; if (!/^\//.test(url) && url.indexOf(location.host) < 0) { a.removeAttribute('download'); a.target = '_blank'; a.rel = 'noopener'; } }
    else a.addEventListener('click', function (e) { e.preventDefault(); var o = a.innerHTML; a.textContent = 'Coming soon'; setTimeout(function () { a.innerHTML = o; }, 1600); });
  });

  /* ---------- video carousel ----------
     Speed: nothing is downloaded until the carousel is near the viewport, and then only the video on screen
     (the next one is fetched when the current one is ~60% through). Muted autoplay, advances on "ended",
     pauses when scrolled away. Reduced-motion users get a play button instead of autoplay. */
  var vc = $('[data-vc]');
  if (vc) (function () {
    var list = (C.videos || []).filter(Boolean), stage = $('[data-vc-stage]', vc), dotsBox = $('[data-vc-dots]', vc);
    if (!list.length) { $('[data-vc-soon]', vc).hidden = false; vc.classList.add('is-empty'); return; }
    if (list.length < 2) vc.classList.add('is-single');
    var vids = [], dots = [], cur = 0, inView = false, userPaused = reduce, muted = true;
    list.forEach(function (src, i) {
      var v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'none';
      v.setAttribute('aria-label', 'Ulefone Bear video ' + (i + 1) + ' of ' + list.length);
      v.dataset.src = src;
      stage.insertBefore(v, stage.firstChild);
      v.addEventListener('ended', function () { if (i === cur) go(cur + 1); });
      v.addEventListener('timeupdate', function () {
        if (i !== cur || !v.duration) return;
        var p = v.currentTime / v.duration;
        dots[i].firstChild.style.width = (p * 100) + '%';
        if (p > 0.6) load(vids[(i + 1) % vids.length], 'auto');
      });
      vids.push(v);
      var d = document.createElement('button');
      d.type = 'button'; d.className = 'ub-vc__dot'; d.setAttribute('aria-label', 'Play video ' + (i + 1));
      d.innerHTML = '<span></span>';
      d.addEventListener('click', function () { userPaused = false; go(i); });
      dotsBox.appendChild(d); dots.push(d);
    });
    function load(v, pre) { if (!v.src) { v.preload = pre || 'auto'; v.src = v.dataset.src; } }
    function sync() {
      vids.forEach(function (v, i) { v.classList.toggle('is-on', i === cur); v.muted = muted; if (i !== cur && !v.paused) v.pause(); });
      dots.forEach(function (d, i) { d.classList.toggle('is-on', i === cur); d.setAttribute('aria-current', i === cur ? 'true' : 'false'); if (i !== cur) d.firstChild.style.width = '0'; });
      var v = vids[cur];
      if (inView && !userPaused) { load(v); var p = v.play(); if (p && p.catch) p.catch(function () { userPaused = true; state(); }); }
      else if (!v.paused) v.pause();
      state();
    }
    function state() { var v = vids[cur], paused = userPaused || v.paused; stage.classList.toggle('is-paused', userPaused); $('[data-vc-toggle]', vc).setAttribute('aria-label', paused ? 'Play' : 'Pause'); }
    function go(n) { cur = (n + vids.length) % vids.length; vids[cur].currentTime = 0; sync(); }
    $('[data-vc-prev]', vc).addEventListener('click', function () { userPaused = false; go(cur - 1); });
    $('[data-vc-next]', vc).addEventListener('click', function () { userPaused = false; go(cur + 1); });
    $('[data-vc-toggle]', vc).addEventListener('click', function () { userPaused = !userPaused; sync(); });
    stage.addEventListener('click', function (e) { if (e.target.tagName === 'VIDEO') { userPaused = !userPaused; sync(); } });
    var mb = $('[data-vc-mute]', vc);
    mb.addEventListener('click', function () { muted = !muted; mb.setAttribute('aria-pressed', String(!muted)); mb.setAttribute('aria-label', muted ? 'Unmute' : 'Mute'); vc.classList.toggle('is-sound', !muted); sync(); });
    if (hasIO) {
      new IntersectionObserver(function (es) { inView = es[0].isIntersecting; sync(); }, { threshold: 0.35 }).observe(stage);
    } else { inView = true; }
    sync();
  })();

  /* ---------- entry counter (always visible; countdown added on top before Nov 4) ---------- */
  var box = $('[data-stats]');
  var catCounts = $$('[data-cat-count]');
  var pre = $('[data-pre]');
  if (pre && NOW < START) { pre.hidden = false; runCountdown(); }

  var started = false;
  function go() {
    if (started) return; started = true;
    getStats().then(render).catch(function (err) { if (window.console) console.warn('[UB stats]', err); render(C.demo || {}); });
  }
  if (hasIO && (box || catCounts.length)) {
    var sio = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { sio.disconnect(); go(); }
    }, { rootMargin: '400px 0px' });
    if (box) sio.observe(box);
    catCounts.forEach(function (p) { sio.observe(p); });
  } else go();

  function getStats() {
    if (!C.endpoint) return Promise.resolve(C.demo || {});
    var KEY = 'ubStats', TTL = 5 * 60 * 1000;
    try { var c = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (c && Date.now() - c.t < TTL) return Promise.resolve(c.d); } catch (e) {}
    return fetch(C.endpoint + (C.endpoint.indexOf('?') > -1 ? '&' : '?') + 'action=stats', { credentials: 'omit' })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (!d || d.ok === false) throw new Error('bad stats'); try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {} return d; });
  }

  function render(d) {
    d = d || {};
    var a = +d.a || 0, b = +d.b || 0, c = +d.c || 0, total = d.total != null && d.total !== '' ? +d.total : a + b + c;
    var closed = NOW > END;
    catCounts.forEach(function (p) { countUp($('strong', p), { a: a, b: b, c: c }[p.dataset.catCount] || 0); });
    if (!box) return;
    if (closed) { $('[data-live-label]', box).textContent = 'Final count'; $('[data-cap]', box).textContent = 'creative entries from around the world. Thank you, creators!'; }
    var daysLeft = Math.max(0, Math.ceil((END - NOW) / 864e5));
    $('[data-days]', box).textContent = closed ? 'Closed' : daysLeft;
    if (closed) $('[data-days-label]', box).textContent = 'Submissions';
    $('[data-countries]', box).textContent = +d.countries ? fmt(d.countries) + '+' : '0';
    var max = Math.max(a, b, c, 1);
    countUp($('[data-total]', box), total);
    [['a', a], ['b', b], ['c', c]].forEach(function (p) {
      countUp($('[data-n="' + p[0] + '"]', box), p[1]);
      var bar = $('[data-bar="' + p[0] + '"]', box);
      requestAnimationFrame(function () { requestAnimationFrame(function () { bar.style.width = (p[1] ? Math.max(3, p[1] / max * 100) : 0) + '%'; }); });
    });
    var goal = d.goal != null && d.goal !== '' ? +d.goal : 1000;
    if (goal > 0) paws(total, goal); else $('[data-goal-wrap]', box).hidden = true;
  }

  function paws(total, goal) {
    var wrap = $('[data-goal-wrap]', box), grid = $('[data-paws]', box), N = 40, on = Math.min(N, Math.floor(total / goal * N));
    wrap.hidden = false;
    var html = ''; for (var i = 0; i < N; i++) html += '<i></i>';
    grid.innerHTML = html;
    var items = grid.children;
    for (var j = 0; j < on; j++) (function (k) { setTimeout(function () { items[k].classList.add('on'); }, reduce ? 0 : 400 + k * 35); })(j);
    var note = total >= goal ? fmt(goal) + ' entries reached — thank you! · each paw = ' + fmt(goal / N) + ' entries' : 'Road to ' + fmt(goal) + ' entries · each paw = ' + fmt(goal / N) + ' entries';
    $('[data-goal-note]', box).textContent = note;
  }

  function countUp(el, to) {
    if (!el) return;
    if (reduce) { el.textContent = fmt(to); return; }
    var dur = 1600, t0 = null;
    function step(t) { if (!t0) t0 = t; var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(to * e); if (p < 1) requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }

  function runCountdown() {
    var els = {}; ['d', 'h', 'm', 's'].forEach(function (k) { els[k] = $('[data-cd="' + k + '"]'); });
    var offset = NOW - new Date(), timer;
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function tick() {
      var ms = START - (Date.now() + offset);
      if (ms <= 0) { clearInterval(timer); if (!NOWQ) location.reload(); return; }
      var s = Math.floor(ms / 1000);
      els.d.textContent = pad(Math.floor(s / 86400));
      els.h.textContent = pad(Math.floor(s % 86400 / 3600));
      els.m.textContent = pad(Math.floor(s % 3600 / 60));
      els.s.textContent = pad(s % 60);
    }
    tick(); timer = setInterval(tick, 1000);
  }
})();


/* BEGIN Ulefone Bear automatic submission cutoff — 2026-12-04 */
(function () { if (!document.getElementById("ub-top") || document.getElementById("ub-deadline-styles")) return; var style = document.createElement("style"); style.id = "ub-deadline-styles"; style.textContent = "/* Add-on for the existing Ulefone Bear contest page. */\n#ub-top .ub-deadline-notice {\n  padding: 22px 24px;\n  background: #fff5cd;\n  border-block: 1px solid #edda8e;\n  color: #232323;\n  text-align: center;\n}\n#ub-top .ub-deadline-notice strong {\n  display: block;\n  margin-bottom: 5px;\n  font-size: 21px;\n  line-height: 1.3;\n}\n#ub-top .ub-deadline-notice p { margin: 0; font-size: 15px; line-height: 1.6; }\n#ub-top .ub-deadline-preview {\n  padding: 9px 18px;\n  background: #202938;\n  color: #fff;\n  font: 13px/1.5 Arial, sans-serif;\n  text-align: center;\n}\n#ub-top [data-ub-entry][aria-disabled=\"true\"],\n#ub-top [data-dl][aria-disabled=\"true\"] { cursor: not-allowed; pointer-events: auto; }\n#ub-top .ub-btn[aria-disabled=\"true\"],\n#ub-top .ub-btn[aria-disabled=\"true\"]:hover {\n  background: #dfe1e4;\n  border-color: #dfe1e4;\n  color: #535963 !important;\n  opacity: 1;\n  box-shadow: none;\n  transform: none;\n}\n#ub-top [data-ub-entry][aria-disabled=\"true\"]:focus-visible,\n#ub-top [data-dl][aria-disabled=\"true\"]:focus-visible {\n  outline: 3px solid #a87700;\n  outline-offset: 4px;\n}\n#ub-top .ub-hero__link[aria-disabled=\"true\"] { position: relative; }\n#ub-top .ub-hero__closed-label {\n  position: absolute;\n  left: 8.6%;\n  top: 81.8%;\n  width: 13%;\n  height: 5.8%;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  border-radius: clamp(4px, .8vw, 18px);\n  background: #dfe1e4;\n  color: #535963;\n  font: 700 clamp(10px, 1.05vw, 23px)/1 Arial, sans-serif;\n  white-space: nowrap;\n}\n#ub-top.ub-submissions-closed .ub-live { background: #737982; animation: none; }\n.ub-deadline-tip {\n  position: fixed;\n  z-index: 2147483647;\n  box-sizing: border-box;\n  width: max-content;\n  max-width: min(310px, calc(100vw - 24px));\n  padding: 11px 15px;\n  border: 1px solid #ffffff24;\n  border-radius: 9px;\n  background: #252a32;\n  color: #fff;\n  box-shadow: 0 5px 22px #0003;\n  font: 14px/1.6 Arial, sans-serif;\n  text-align: left;\n  white-space: normal;\n}\n.ub-deadline-tip[hidden],\n#ub-top .ub-deadline-notice[hidden],\n#ub-top .ub-hero__closed-label[hidden] { display: none !important; }\n@media (max-width: 767px) {\n  #ub-top .ub-deadline-notice { padding: 18px 20px; }\n  #ub-top .ub-deadline-notice strong { font-size: 19px; }\n  #ub-top .ub-hero__closed-label { left: 34.8%; top: 29.5%; width: 30.4%; height: 5.8%; font-size: clamp(10px, 2.7vw, 20px); }\n}\n"; document.head.appendChild(style); })();
/*
 * Install AFTER the existing mascot-contest.js script in the Shopify template.
 * Real visitors use the current time. ?now=YYYY-MM-DD previews Beijing noon.
 * A date preview only changes this page; it never submits or changes contest data.
 */
(function () {
  'use strict';

  function init() {
    var root = document.getElementById('ub-top');
    if (!root || root.hasAttribute('data-ub-deadline-ready')) return;
    root.setAttribute('data-ub-deadline-ready', '');

    var config = window.UB_CONFIG || {};
    var deadline = Date.parse(config.deadline || '2026-12-04T23:59:59+08:00');
    if (!Number.isFinite(deadline)) return;
    // The configured deadline includes its final second: close at Dec 5, 00:00:00.
    var closesAt = deadline + 1000;
    var start = Date.parse(config.start || '2026-11-04T00:00:00+08:00');
    var rawPreview = new URLSearchParams(location.search).get('now') || config.previewNow || '';
    var previewTime = parsePreview(String(rawPreview));
    var isPreview = Number.isFinite(previewTime);
    var closedMessage = 'Submissions closed on December 4, 2026 at 23:59:59 (Beijing Time, UTC+8). Thank you for your interest!';
    var downloadMessage = 'The submission period has ended. Official resources are no longer available for download.';
    var closed = false;
    var previousState;
    var activeTip;
    var hideTimer;
    var tooltip = document.createElement('div');
    tooltip.id = 'ub-deadline-tip';
    tooltip.className = 'ub-deadline-tip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.hidden = true;
    document.body.appendChild(tooltip);

    function parsePreview(value) {
      // Interpret timezone-free input in Beijing Time on every visitor's device.
      var match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?)?$/.exec(value);
      if (!match) return NaN;
      var calendar = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
      if (calendar.getUTCFullYear() !== +match[1] || calendar.getUTCMonth() !== +match[2] - 1 || calendar.getUTCDate() !== +match[3]) return NaN;
      if (+match[4] > 23 || +match[5] > 59 || +match[6] > 59) return NaN;
      return Date.parse(value + (value.length === 10 ? 'T12:00:00+08:00' : match[7] ? '' : '+08:00'));
    }

    function now() { return isPreview ? previewTime : Date.now(); }
    function setText(selector, value) {
      var element = root.querySelector(selector);
      if (element && element.textContent !== value) element.textContent = value;
    }

    var notice = document.createElement('div');
    notice.className = 'ub-deadline-notice';
    notice.setAttribute('role', 'status');
    notice.hidden = true;
    notice.innerHTML = '<strong>Submissions Closed</strong><p>The submission period has ended. Thank you to everyone who entered!</p>';
    var hero = root.querySelector('.ub-hero');
    if (hero) hero.insertAdjacentElement('afterend', notice);
    else root.prepend(notice);

    if (isPreview) {
      var preview = document.createElement('div');
      preview.className = 'ub-deadline-preview';
      preview.textContent = 'Date preview: ' + new Date(previewTime).toLocaleString('en-GB', {
        timeZone: 'Asia/Shanghai', year: 'numeric', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
      }) + ' (Beijing Time, UTC+8)';
      root.prepend(preview);
    }

    var entries = Array.from(root.querySelectorAll('a[href]')).filter(function (a) {
      try { return /\/pages\/bear-contest-submit\/?$/.test(new URL(a.href, location.href).pathname); }
      catch (_) { return false; }
    });
    var downloads = Array.from(root.querySelectorAll('[data-dl]'));
    var resources = root.querySelector('[data-resources]');
    var resourceEnd = resources ? Date.parse(resources.dataset.offlineAfter) : NaN;
    var snapshots = new Map();
    var attributes = ['href', 'role', 'tabindex', 'aria-label', 'aria-disabled', 'aria-describedby', 'title'];
    entries.concat(downloads).forEach(function (a) {
      var saved = { text: a.textContent, attributes: {} };
      attributes.forEach(function (key) { saved.attributes[key] = a.getAttribute(key); });
      snapshots.set(a, saved);
      if (entries.indexOf(a) !== -1) a.setAttribute('data-ub-entry', '');
      a.addEventListener('pointerenter', function (event) { showTip(a, event); });
      a.addEventListener('pointermove', function (event) { if (activeTip === a) positionTip(a, event); });
      a.addEventListener('pointerleave', function () {
        if (document.activeElement !== a) scheduleHide();
      });
      a.addEventListener('focus', function () { showTip(a); });
      a.addEventListener('blur', hideTip);
    });
    var heroLink = root.querySelector('.ub-hero__link');
    var heroLabel;
    if (heroLink && entries.indexOf(heroLink) !== -1) {
      heroLabel = document.createElement('span');
      heroLabel.className = 'ub-hero__closed-label';
      heroLabel.textContent = 'Submissions Closed';
      heroLabel.hidden = true;
      heroLink.appendChild(heroLabel);
    }

    function setDisabled(a, disabled, message) {
      var saved = snapshots.get(a);
      if (disabled) {
        // Remove the destination as well as blocking events, including middle-click.
        a.removeAttribute('href');
        a.setAttribute('role', 'link');
        a.setAttribute('tabindex', '0');
        a.setAttribute('aria-disabled', 'true');
        a.setAttribute('aria-describedby', [saved.attributes['aria-describedby'], tooltip.id].filter(Boolean).join(' '));
        a.setAttribute('title', message);
        if (entries.indexOf(a) !== -1) {
          if (a.classList.contains('ub-btn')) a.textContent = 'Submissions Closed';
          else a.setAttribute('aria-label', 'Submissions Closed — Ulefone Bear Contest');
        }
      } else if (a.getAttribute('aria-disabled') === 'true') {
        attributes.forEach(function (key) {
          if (saved.attributes[key] === null) a.removeAttribute(key);
          else a.setAttribute(key, saved.attributes[key]);
        });
        if (a.classList.contains('ub-btn') && entries.indexOf(a) !== -1) a.textContent = saved.text;
      }
    }

    function sync() {
      var current = now();
      closed = current >= closesAt;
      var resourcesClosed = current >= (Number.isFinite(resourceEnd) ? resourceEnd + 1000 : closesAt);
      var state = String(closed) + String(resourcesClosed);
      if (state !== previousState) {
        previousState = state;
        root.classList.toggle('ub-submissions-closed', closed);
        notice.hidden = !closed;
        if (heroLabel) heroLabel.hidden = !closed;
        entries.forEach(function (a) { setDisabled(a, closed, closedMessage); });
        if (resources) resources.classList.toggle('is-res-closed', resourcesClosed);
        downloads.forEach(function (a) { setDisabled(a, resourcesClosed, downloadMessage); });
      }
      // Keep status text independent from the asynchronous entries statistics.
      if (closed) {
        setText('[data-live-label]', 'Final count');
        setText('[data-cap]', 'creative entries from around the world. Thank you, creators!');
        setText('[data-days]', 'Closed');
        setText('[data-days-label]', 'Submissions');
        setText('.ub-cta h2', 'Thank You, Creators!');
        setText('.ub-cta p', "Thank you for being part of the Ulefone Bear's story. The submission period has ended.");
      } else if (Number.isFinite(deadline)) {
        setText('[data-live-label]', 'Entries so far');
        setText('[data-cap]', 'creative entries from around the world — and counting.');
        setText('[data-days-label]', 'Days Left to Submit');
        setText('[data-days]', String(Math.max(0, Math.ceil((closesAt - current) / 86400000))));
      }
      var pre = root.querySelector('[data-pre]');
      if (pre && current >= start) pre.hidden = true;
      var timeline = Array.from(root.querySelectorAll('[data-timeline] li'));
      var currentIndex = -1;
      timeline.forEach(function (li, index) { if (Date.parse(li.dataset.date) <= current) currentIndex = index; });
      timeline.forEach(function (li, index) {
        li.classList.toggle('is-done', index < currentIndex);
        li.classList.toggle('is-now', index === currentIndex);
      });
    }

    function positionTip(a, event) {
      var rect = a.getBoundingClientRect();
      var x = event && event.clientX !== undefined ? event.clientX : rect.left + rect.width / 2;
      var y = event && event.clientY !== undefined ? event.clientY + 18 : rect.bottom + 10;
      var width = tooltip.offsetWidth;
      var height = tooltip.offsetHeight;
      if (y + height > window.innerHeight - 12) y = (event ? event.clientY : rect.top) - height - 12;
      tooltip.style.left = Math.max(12, Math.min(x - width / 2, window.innerWidth - width - 12)) + 'px';
      tooltip.style.top = Math.max(12, y) + 'px';
    }
    function showTip(a, event) {
      if (a.getAttribute('aria-disabled') !== 'true') return;
      clearTimeout(hideTimer);
      activeTip = a;
      tooltip.textContent = a.getAttribute('title');
      tooltip.hidden = false;
      positionTip(a, event);
    }
    function hideTip() { tooltip.hidden = true; activeTip = null; }
    function scheduleHide() { clearTimeout(hideTimer); hideTimer = setTimeout(hideTip, 140); }
    tooltip.addEventListener('pointerenter', function () { clearTimeout(hideTimer); });
    tooltip.addEventListener('pointerleave', scheduleHide);

    function blockActivation(event) {
      if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
      var a = event.target.closest && event.target.closest('[data-ub-entry], [data-dl]');
      if (!a || !root.contains(a)) return;
      sync();
      if (a.getAttribute('aria-disabled') !== 'true') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      showTip(a, event.type === 'keydown' ? undefined : event);
    }
    ['click', 'auxclick', 'keydown'].forEach(function (type) { root.addEventListener(type, blockActivation, true); });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape') hideTip(); });
    document.addEventListener('pointerdown', function (event) {
      if (!event.target.closest || !event.target.closest('[data-ub-entry], [data-dl], .ub-deadline-tip')) hideTip();
    });
    window.addEventListener('scroll', hideTip, true);
    window.addEventListener('resize', hideTip);
    window.addEventListener('pageshow', sync);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) sync(); });
    sync();
    // Also handles visitors leaving the page open across the deadline.
    setInterval(sync, 1000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* END Ulefone Bear automatic submission cutoff */
