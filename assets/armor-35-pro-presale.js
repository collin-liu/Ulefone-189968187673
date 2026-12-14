(() => {
  if (window.armor35LaunchInitialized) return;
  window.armor35LaunchInitialized = true;

  function initializeNewsletter() {
    document.querySelectorAll('body.template-suffix-armor-35-pro-launch-event #page-content > .section-newsletter').forEach((section) => {
      const email = section.querySelector('input[type="email"]');
      const button = section.querySelector('.inline-mini-form button[type="submit"]');
      if (email) email.placeholder = 'Email address';
      if (button) {
        button.textContent = 'NOTIFY ME';
        button.setAttribute('aria-label', 'Notify me about the Armor 35 Pro launch');
      }
    });
  }

  initializeNewsletter();
  document.addEventListener('shopify:section:load', initializeNewsletter);

  let purchaseTrigger = null;

  function restorePurchasePage() {
    if (document.querySelector('.a35-purchase-dialog[open]')) return;
    document.documentElement.classList.remove('a35-purchase-open');
    if (purchaseTrigger?.isConnected) {
      purchaseTrigger.setAttribute('aria-expanded', 'false');
      purchaseTrigger.focus({ preventScroll: true });
    }
    purchaseTrigger = null;
  }

  function closePurchaseDialog(dialog) {
    if (dialog?.open) dialog.close();
    restorePurchasePage();
  }

  document.addEventListener('close', (event) => {
    if (event.target instanceof HTMLDialogElement && event.target.classList.contains('a35-purchase-dialog')) restorePurchasePage();
  }, true);

  document.addEventListener('shopify:section:unload', (event) => {
    closePurchaseDialog(event.target.querySelector('.a35-purchase-dialog[open]'));
  });

  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const openPurchase = event.target.closest('[data-a35-purchase-open]');
    if (openPurchase) {
      const controlsId = openPurchase.getAttribute('aria-controls');
      const dialog = (controlsId && document.getElementById(controlsId)) || document.querySelector('.a35-purchase-dialog');
      if (!(dialog instanceof HTMLDialogElement)) return;
      event.preventDefault();
      if (dialog.open) return;
      purchaseTrigger = openPurchase;
      openPurchase.setAttribute('aria-expanded', 'true');
      document.documentElement.classList.add('a35-purchase-open');
      dialog.showModal();
      return;
    }

    const closePurchase = event.target.closest('[data-a35-purchase-close]');
    if (closePurchase) {
      closePurchaseDialog(closePurchase.closest('.a35-purchase-dialog'));
      return;
    }

    if (event.target.matches('.a35-purchase-dialog[open]')) {
      const bounds = event.target.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closePurchaseDialog(event.target);
      return;
    }

    const trigger = event.target.closest('[data-a35-notify]');
    if (!trigger) return;
    const main = trigger.closest('main') || document;
    const newsletter = main.querySelector('.section-newsletter');
    if (!newsletter) return;
    event.preventDefault();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    newsletter.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'center' });
    newsletter.querySelector('input[type="email"]')?.focus({ preventScroll: true });
  });
})();
