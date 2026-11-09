(() => {
  'use strict';

  const root = document.querySelector('.x17-page');
  if (!root) return;

  async function fitFeatureText() {
    await Promise.all([
      document.fonts.load('100px BatmanForeverAlternate'),
      document.fonts.load('400 100px ArmorX17Text'),
      document.fonts.load('600 100px ArmorX17Text')
    ]);
    const context = document.createElement('canvas').getContext('2d');
    for (const text of root.querySelectorAll('.x17-hero-copy text')) {
      const [x, y, width, height] = text.dataset.ink.split(',').map(Number);
      const family = text.classList.contains('x17-model') ? 'BatmanForeverAlternate' : 'ArmorX17Text';
      const weight = text.style.getPropertyValue('--ink-weight') || '400';
      context.font = weight + ' 100px ' + family;
      const metrics = context.measureText(text.textContent);
      const inkWidth = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
      const inkHeight = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
      if (inkWidth <= 0 || inkHeight <= 0) continue;
      text.style.setProperty('--ink-size', (100 * height / inkHeight) + 'px');
      text.setAttribute('x', x + metrics.actualBoundingBoxLeft * width / inkWidth);
      text.setAttribute('y', y + metrics.actualBoundingBoxAscent * height / inkHeight);
      text.setAttribute('textLength', metrics.width * width / inkWidth);
    }
  }
  fitFeatureText().catch(() => {});

  const nav = root.querySelector('#faq_nav');
  const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
  const features = root.querySelector('#featurescontent');
  const specs = root.querySelector('#speccontent');
  const header = document.getElementById('site-control');

  function measureNav() {
    const fixed = ['fixed', 'absolute'].includes(getComputedStyle(nav).position);
    root.style.setProperty('--x17-nav-space', (fixed ? nav.offsetHeight : 0) + 'px');
    if (header && fixed) {
      const top = window.scrollY > 0 && header.classList.contains('nav-hidden') ? 0 : header.offsetHeight;
      nav.style.setProperty('top', top + 'px', 'important');
    }
  }

  const navObserver = new ResizeObserver(measureNav);
  navObserver.observe(nav);
  if (header) navObserver.observe(header);
  measureNav();

  let featuresScroll = 0;
  function selectTab(showSpecs, scroll = true) {
    if (showSpecs && !features.hidden && scroll) featuresScroll = window.scrollY;
    features.hidden = showSpecs;
    specs.hidden = !showSpecs;
    tabs.forEach((tab, index) => {
      const active = index === Number(showSpecs);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      tab.closest('li').classList.toggle('active-button', active);
      tab.closest('li').classList.toggle('current', active);
    });

    const dropdown = nav.querySelector('.subnav-dd');
    if (dropdown) {
      dropdown.classList.remove('is-open');
      const toggle = dropdown.querySelector('.subnav-dd__toggle');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.textContent = tabs[Number(showSpecs)].textContent;
      if (dropdown.contains(document.activeElement)) toggle.focus({ preventScroll: true });
    }

    if (!scroll) return;
    if (showSpecs) {
      const align = () => {
        const bottom = Math.max(0, nav.getBoundingClientRect().bottom);
        window.scrollBy({ top: specs.getBoundingClientRect().top - bottom - 10, behavior: 'instant' });
      };
      align();
      requestAnimationFrame(align);
    } else {
      window.scrollTo({ top: featuresScroll, behavior: 'instant' });
    }
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const showSpecs = index === 1;
      selectTab(showSpecs);
      history.replaceState(null, '', showSpecs ? '#specs' : location.pathname + location.search);
    });
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - index;
      tabs[next].focus({ preventScroll: true });
      tabs[next].click();
    });
  });

  function syncHash(scroll) {
    selectTab(location.hash === '#specs', scroll);
  }

  if (location.hash === '#specs') {
    syncHash(false);
    window.addEventListener('load', () => {
      if (location.hash === '#specs') syncHash(true);
    }, { once: true });
  }
  window.addEventListener('hashchange', () => syncHash(true));

  const track = root.querySelector('.x17-track');
  const slides = Array.from(track.children);
  const swatches = Array.from(root.querySelectorAll('.x17-swatch'));
  const status = root.querySelector('.x17-carousel-status');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let selected = 0;
  let requested = null;
  let frame;

  function update(index) {
    if (selected === index) return;
    selected = index;
    swatches.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)));
    slides.forEach((slide, i) => slide.setAttribute('aria-hidden', String(index !== i)));
    status.textContent = swatches[index].getAttribute('aria-label') + ', ' + (index + 1) + ' of ' + slides.length;
  }

  function go(index) {
    requested = (index + slides.length) % slides.length;
    track.scrollTo({ left: requested * track.clientWidth, behavior: reduceMotion.matches ? 'instant' : 'smooth' });
  }

  swatches.forEach((button, index) => button.addEventListener('click', () => go(index)));
  root.querySelector('.x17-prev').addEventListener('click', () => go((requested ?? selected) - 1));
  root.querySelector('.x17-next').addEventListener('click', () => go((requested ?? selected) + 1));
  track.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    go((requested ?? selected) + (event.key === 'ArrowRight' ? 1 : -1));
  });
  track.addEventListener('pointerdown', () => { requested = null; }, { passive: true });
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (!track.clientWidth) return;
      const index = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
      if (requested !== null && Math.abs(track.scrollLeft - requested * track.clientWidth) < 1) requested = null;
      update(index);
    });
  }, { passive: true });
  new ResizeObserver(() => {
    if (track.clientWidth) track.scrollTo({ left: (requested ?? selected) * track.clientWidth, behavior: 'instant' });
  }).observe(track);
})();
