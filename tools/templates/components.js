(() => {
  const dialog = document.getElementById('component-dialog');

  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) {
      return;
    }
    const button = event.target.closest('[data-catalog-action]');
    if (!button) {
      return;
    }

    switch (button.dataset.catalogAction) {
      case 'initialize':
        button.textContent = 'Systems ready';
        break;
      case 'open':
        dialog.showModal();
        break;
      case 'close':
        dialog.close();
        break;
    }
  });
})();
