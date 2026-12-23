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

// Account forms live on the application origin, including when using Live Server.
(() => {
  const account = document.querySelector('.account');
  if (!account) return;
  const forest = document.getElementById('membership');
  let version = 0;
  let previous;
  function giftNotice(unread) {
    const link = account.querySelector('.tree-link');
    if (!link) return;
    link.classList.toggle('has-gift',unread);
    if (unread) {
      link.title = 'Açılmamış hediyen var';
      link.setAttribute('aria-label','Ağacım, açılmamış hediyen var');
    } else {
      link.removeAttribute('title');
      link.removeAttribute('aria-label');
    }
  }
  document.addEventListener('gift-status',e => giftNotice(e.detail));
  function links({alias,unread}) {
    const signedIn = !!alias;
    account.classList.remove('account-loading');
    if (signedIn === previous) return giftNotice(!!unread);
    previous = signedIn;
    const choices = signedIn ? [['agac','Ağacım'],['hesap','Hesabım']] : [['giris','Giriş Yap'],['uye','Üye Ol']];
    account.replaceChildren(...choices.map(([action,title],i) => {
      const a = document.createElement('a');
      a.href = action === 'agac' ? 'agacim.html' : 'agacim.html#' + action;
      a.textContent = title;
      if (action === 'agac') a.className = 'tree-link';
      if (i) a.className = 'pill';
      if (forest && action !== 'agac') a.onclick = e => {
        e.preventDefault();
        document.dispatchEvent(new CustomEvent('member-action',{detail:action}));
      };
      return a;
    }));
    giftNotice(!!unread);
  }
  account.classList.add('account-loading');
  document.addEventListener('member-state',e => {
    version++;
    links(e.detail);
  });
  document.querySelectorAll('[data-preview="Gizlilik"]').forEach(button => {
    button.removeAttribute('data-preview');
    button.onclick = () => location.assign('agacim.html#gizlilik');
  });
  if (location.protocol === 'file:') {
    location.replace('http://127.0.0.1:3000/'+location.pathname.split('/').pop()+location.hash);
    return;
  }
  const url = new URL('/api/session',location.href);
  if (url.port === '5500') url.port = '3000';
  async function refresh() {
    const ticket = ++version;
    try {
      const r = await fetch(url,{method:'POST',credentials:'include',cache:'no-store',
        headers:{'Content-Type':'application/json'},body:'{}'});
      if (!r.ok) throw Error();
      const session = await r.json();
      if (ticket !== version) return;
      links(session);
      document.dispatchEvent(new CustomEvent('session-checked',{detail:session}));
    } catch {
      if (ticket !== version || previous !== undefined) return;
      account.classList.remove('account-loading');
      const retry = document.createElement('button');
      retry.textContent = 'Oturumu yenile';
      retry.onclick = refresh;
      account.replaceChildren(retry);
    }
  }
  // The workshop publishes its own initial session via member-state.
  if (!forest || location.hash.startsWith('#davet=')) window.addEventListener('pageshow',refresh);
  document.addEventListener('visibilitychange',() => { if (!document.hidden) refresh(); });
  if ('BroadcastChannel' in window) {
    const changes = new BroadcastChannel('winter-account');
    changes.onmessage = refresh;
  }
})();
