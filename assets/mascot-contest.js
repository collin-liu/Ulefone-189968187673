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
