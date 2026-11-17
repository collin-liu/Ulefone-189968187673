(() => {
  const modelNames = { atom3: 'Atom 3', atom4: 'Atom 4' };

  function selectModel(dialog, model) {
    dialog.querySelector('.purchase-title').textContent = `Buy ${modelNames[model]} Mini PC`;
    for (const button of dialog.querySelectorAll('[data-purchase-model]')) {
      button.setAttribute('aria-pressed', String(button.dataset.purchaseModel === model));
    }
    for (const link of dialog.querySelectorAll('.purchase-link')) {
      link.href = link.dataset[model];
    }
  }

  document.addEventListener('click', (event) => {
    const campaign = event.target.closest('[data-atom-presale]');
    if (!campaign) return;

    const dialog = campaign.querySelector('.purchase-dialog');
    const trigger = event.target.closest('[data-purchase-open]');
    if (trigger) {
      const model = trigger.dataset.purchaseOpen;
      const showModelPicker = model === 'choose';
      dialog.querySelector('.purchase-models').hidden = !showModelPicker;
      selectModel(dialog, showModelPicker ? 'atom3' : model);
      dialog.showModal();
      return;
    }

    const modelButton = event.target.closest('[data-purchase-model]');
    if (modelButton) selectModel(dialog, modelButton.dataset.purchaseModel);
    if (event.target === dialog) dialog.close();
  });
})();
