(() => {
  // Live Server only serves static files. Use the app origin for private cookies.
  if (location.protocol === 'file:' || location.port === '5500') {
    const page = location.pathname.split('/').pop();
    location.replace('http://' + (location.hostname || '127.0.0.1') + ':3000/' + page);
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
      await request('start');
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

    let leaving = false;
    function clearLetter() {
      $('paper').textContent = '';
      $('letter').close();
    }
    $('letter').onclose = () => { $('paper').textContent = ''; };
    window.addEventListener('pagehide', () => { leaving = true; clearLetter(); });
    window.addEventListener('pageshow', () => { leaving = false; });
    $('read').onclick = () => run($('read'), async () => {
      const { letter } = await request('read');
      if (leaving) return;
      if (!letter) return info('Şimdilik sana açılacak bir mektup yok. Daha sonra tekrar uğra.');
      $('paper').textContent = letter;
      $('letter').showModal();
    });
    return;
  }

  const plant = $('plant');
  const fields = plant.elements;
  ['Çam yeşili','Buz mavisi','Gül kurusu','Lavanta'].forEach((color,index) => {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.name = 'style';
    radio.type = 'radio';
    radio.value = index;
    radio.setAttribute('aria-label', color);
    label.title = color;
    const pine = document.createElement('span');
    pine.className = 'pine tone' + index;
    label.append(radio, pine);
    $('colors').append(label);
  });

  $('edit').onclick = () => run($('edit'), async () => {
    const { tree } = await request('mine');
    fields.title.value = tree?.title ?? '';
    fields.note.value = tree?.note ?? '';
    fields.style.value = String(tree?.style ?? 0);
    fields.shared.checked = tree?.shared ?? false;
    $('editor').showModal();
  });
  plant.onsubmit = event => {
    event.preventDefault();
    const data = { title:fields.title.value, note:fields.note.value,
      style:Number(fields.style.value), shared:fields.shared.checked };
    run(event.submitter, async () => {
      await request('save', data);
      $('editor').close();
      await forest();
      info(data.shared ? 'Ağacın ormanda ziyarete açık.' : 'Ağacın kaydedildi. Yalnızca sen görebilirsin.');
    });
  };

  function card(tree) {
    const button = document.createElement('button');
    button.className = 'tree';
    const pine = document.createElement('span');
    pine.className = 'pine tone' + tree.style;
    const title = document.createElement('strong');
    title.textContent = tree.title;
    button.append(pine,title,'Ziyaret et →');
    button.onclick = () => run(button, async () => {
      const result = await request('visit', { id:tree.id });
      $('treeTitle').textContent = result.tree.title;
      $('wish').textContent = result.tree.note;
      $('visit').querySelector('.pine').className = 'pine tone' + result.tree.style;
      $('visit').showModal();
    });
    return button;
  }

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
