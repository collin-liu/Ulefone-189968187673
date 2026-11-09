(() => {
  function initialize(root) {
    if (root.dataset.initialized) return;
    root.dataset.initialized = 'true';
    const form = root.querySelector('form');
    const button = form.querySelector('button[type="submit"]');
    const status = root.querySelector('[role="status"]');
    const originalLabel = button.textContent;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (button.disabled || !form.reportValidity()) return;
      status.textContent = '';
      status.dataset.error = 'false';
      const values = Object.fromEntries(new FormData(form));
      for (const key of ['full_name', 'company', 'email', 'interests']) {
        if (!String(values[key] || '').trim()) {
          const field = form.elements.namedItem(key);
          field.setCustomValidity('Please complete this field.');
          field.reportValidity();
          field.addEventListener('input', () => field.setCustomValidity(''), { once: true });
          return;
        }
      }
      // Local previews validate the actual form without sending test leads.
      if (['localhost', '127.0.0.1', '::1', '[::1]'].includes(location.hostname)) {
        status.textContent = 'Local preview: validation passed. No registration was sent.';
        return;
      }
      if (!form.dataset.endpoint) {
        status.dataset.error = 'true';
        status.textContent = form.dataset.error;
        return;
      }
      button.disabled = true;
      button.textContent = form.dataset.sending;
      form.setAttribute('aria-busy', 'true');
      try {
        // Preserve the original Google Apps Script payload keys, including interests.
        await fetch(form.dataset.endpoint, {
          method: 'POST', mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify(values)
        });
        status.textContent = form.dataset.success;
        form.reset();
      } catch {
        status.dataset.error = 'true';
        status.textContent = form.dataset.error;
      } finally {
        button.disabled = false;
        button.textContent = originalLabel;
        form.removeAttribute('aria-busy');
      }
    });
  }
  function initializeWithin(scope) {
    if (scope.matches?.('[data-exhibition-registration]')) initialize(scope);
    scope.querySelectorAll('[data-exhibition-registration]').forEach(initialize);
  }
  initializeWithin(document);
  document.addEventListener('shopify:section:load', event => initializeWithin(event.target));
})();
