// Local midnight at the end of December 31.
function countdownParts(now) {
  const year = Math.max(2026, now.getFullYear());
  const target = new Date(year + 1, 0, 1);
  const seconds = Math.ceil((target - now) / 1000);
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60, seconds % 60];
}

const digits = document.querySelectorAll('[role="timer"] b');
function tick() {
  countdownParts(new Date()).forEach((value, index) => {
    const next = String(value).padStart(2, '0');
    if (digits[index].textContent !== next) digits[index].textContent = next;
  });
  setTimeout(tick, 1000 - Date.now() % 1000);
}
tick();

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

const preview = document.querySelector('dialog');
document.addEventListener('click', event => {
  if (toggle.contains(event.target)) return;
  setMenu(false);
  const button = event.target.closest('[data-preview]');
  if (button) {
    preview.querySelector('h2').textContent = button.dataset.preview;
    preview.showModal();
  }
});

const snow = document.querySelector('.snow');
for (let i = 0; i < 36; i++) {
  const flake = document.createElement('i');
  flake.style.left = Math.random() * 100 + '%';
  flake.style.width = 2 + Math.random() * 4 + 'px';
  flake.style.animationDuration = 8 + Math.random() * 10 + 's';
  flake.style.animationDelay = -Math.random() * 18 + 's';
  snow.append(flake);
}
