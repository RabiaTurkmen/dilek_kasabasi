(() => {
  // Live Server only serves static files. Use the app origin for private cookies.
  if (location.protocol === 'file:' || location.port === '5500') {
    const page = location.pathname.split('/').pop();
    location.replace('http://' + (location.hostname || '127.0.0.1') + ':3000/' + page + location.hash);
    return;
  }
  if (['#agac','#giris','#uye','#hesap','#gizlilik'].includes(location.hash)) {
    location.replace('agacim.html'+location.hash);
    return;
  }
  const $ = id => document.getElementById(id);
  let timeout;
  function info(text) {
    clearTimeout(timeout);
    const status = $('status');
    const modal = document.querySelector('dialog[open]');
    (modal || document.querySelector('main')).append(status);
    status.textContent = text;
    timeout = setTimeout(() => { status.textContent = ''; }, 6500);
  }

  async function request(action, data = {}) {
    const response = await fetch('/api/' + action, {
      method:'POST', headers:{ 'Content-Type':'application/json' },
      body:JSON.stringify(data), cache:'no-store'
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    return result;
  }

  async function run(btn, task) {
    btn.disabled = true;
    btn.setAttribute('aria-busy','true');
    const label = btn.textContent;
    if (!btn.classList.contains('tree')) btn.textContent = 'Biraz bekle…';
    info('');
    try {
      if ($('writer') && btn !== $('read')) await request('start');
      await task();
    } catch (error) {
      info(error instanceof TypeError || error instanceof SyntaxError ? 'Bağlantı kurulamadı. Lütfen tekrar dene.' : error.message);
    } finally {
      if (!btn.classList.contains('tree')) btn.textContent = label;
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
    }
  }

  document.querySelectorAll('.close').forEach(button => {
    button.onclick = () => button.closest('dialog').close();
  });

  if ($('writer')) {
    const body = $('body');
    body.oninput = () => { $('count').textContent = body.value.length + ' / 800'; };
    $('writer').onsubmit = event => {
      event.preventDefault();
      const text = body.value.trim();
      if (!text) return info('Önce birkaç satır yaz.');
      run(event.submitter, async () => {
        await request('send', { body:text });
        if (body.value.trim() === text) body.value = '';
        body.oninput();
        info('Mektubun gönderildi. Bir yabancının açmasını bekliyor.');
      });
    };

    const read = $('read');
    const dialog = $('letter');
    let leaving = false;
    let release;
    let nextTimer;
    let checkVersion = 0;
    function updateRead(nextRead) {
      checkVersion++;
      clearTimeout(nextTimer);
      const date = new Date(nextRead);
      const wait = date.getTime() - Date.now();
      read.hidden = wait > 0;
      $('read-next').hidden = !read.hidden;
      if (read.hidden) {
        $('read-next').textContent = 'Yeni mektubunu açabileceğin zaman: ' +
          date.toLocaleString('tr-TR',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
        nextTimer = setTimeout(checkRead,Math.min(wait+500,86401000));
      }
    }
    async function checkRead() {
      const ticket = ++checkVersion;
      try {
        const {nextRead} = await request('read-status');
        if (ticket === checkVersion) updateRead(nextRead);
      } catch { if (ticket === checkVersion) updateRead(null); }
    }
    function clearLetter() {
      $('paper').textContent = '';
      release?.();
      release = null;
    }
    dialog.onclose = clearLetter;
    window.addEventListener('pagehide', () => {
      leaving = true;
      dialog.close();
      clearLetter();
    });
    window.addEventListener('pageshow', () => { leaving = false; checkRead(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkRead(); });

    async function openOne() {
      if (leaving) return;
      await request('start');
      if (leaving) return;
      const {letter,nextRead} = await request('read');
      updateRead(nextRead);
      if (nextRead && !letter) return;
      if (leaving) return;
      if (!letter) return info('Şimdilik sana açılacak bir mektup yok. Daha sonra tekrar uğra.');
      $('paper').textContent = letter;
      dialog.showModal();
      // Keep both the button and the cross-tab lock busy until the reader closes the letter.
      await new Promise(resolve => { release = resolve; });
    }
    read.onclick = () => {
      if (read.hidden || read.disabled || dialog.open || leaving) return;
      return run(read, () => {
        if (!navigator.locks) return openOne();
        return navigator.locks.request('dilek-postane-read',{ifAvailable:true}, lock =>
          lock ? openOne() : info('Önce diğer sekmedeki mektubu kapat.'));
      });
    };
    return;
  }

  function card(tree) {
    const button = document.createElement('button');
    button.className = 'tree';
    button.dataset.treeId = tree.id;
    button.dataset.decoration = tree.decoration || 0;
    const pine = document.createElement('span');
    paintTree(pine,tree);
    pine.dataset.decoration = tree.decoration || 0;
    const owner = document.createElement('small');
    owner.className = 'tree-owner';
    owner.textContent = tree.alias ? '@' + tree.alias : 'Dilek Kasabası misafiri';
    const title = document.createElement('strong');
    title.textContent = tree.title;
    const giftCount = document.createElement('span');
    giftCount.className = 'gift-count';
    giftCount.textContent = tree.gifts ? tree.gifts + ' hediye' : 'İlk hediyeyi gönder';
    button.append(pine,owner,title,giftCount);
    button.onclick = () => run(button, async () => {
      const result = await request('visit', { id:tree.id });
      $('treeTitle').textContent = result.tree.title;
      $('wish').textContent = result.tree.note;
      $('treeOwner').textContent = result.tree.alias ? '@' + result.tree.alias : 'Dilek Kasabası misafiri';
      paintTree($('visit-art'),result.tree);
      $('gift-tree').dataset.treeId = tree.id;
      $('gift-status').textContent = '';
      $('visit').showModal();
    });
    return button;
  }

  const compose = giftComposer(request);
  $('gift-tree').onclick = () => compose({id:$('gift-tree').dataset.treeId},() => {
    $('gift-status').textContent = 'Hediyen ve notun ağaca bırakıldı.';
    forest().catch(error => info(error.message));
  });
  $('random-gift').onclick = () => compose({random:true},result => {
    info(result.title + ' ağacına hediye gönderdin.');
    forest().catch(error => info(error.message));
  });

  let generation = 0;
  async function forest(append = false) {
    const current = ++generation;
    const list = $('trees');
    const { trees, more } = await request('forest', { offset:append ? list.childElementCount : 0 });
    if (current !== generation) return;
    if (!append) list.replaceChildren();
    list.append(...trees.map(card));
    $('empty').hidden = !!list.childElementCount;
    $('more').hidden = !more;
  }
  $('more').onclick = () => run($('more'), () => forest(true));
  $('refresh').onclick = () => run($('refresh'), () => forest());
  $('refresh').click();
})();
