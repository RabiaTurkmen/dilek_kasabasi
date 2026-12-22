const toggle = document.querySelector('#toggle');
function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
}
toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    toggle.focus();
  }
});

const preview = document.querySelector('dialog[aria-labelledby=preview-title]');
document.addEventListener('click', event => {
  if (toggle.contains(event.target)) return;
  setMenu(false);
  const button = event.target.closest('[data-preview]');
  if (button) {
    preview.querySelector('h2').textContent = button.dataset.preview;
    preview.showModal();
  }
});
