(() => {
  const $ = id => document.getElementById(id);
  const icons = ['Tilki','Ayı','Tavşan','Geyik','Sincap','Baykuş'];
  function portrait(i) {
    const image = document.createElement('span');
    image.className = 'avatar animal-' + i;
    image.setAttribute('aria-hidden', 'true');
    return image;
  }
  const drinks = ['Kahve','Çay','Sıcak çikolata','Bitki çayı','Salep'];
  const dialog = document.querySelector('dialog');
  const muted = new Set(JSON.parse(sessionStorage.getItem('muted') || '[]'));
  let socket, me, selected, pending, retry = 1000, timer;
  let people = [];

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }
  function button(text, action) {
    const node = element('button', text);
    node.type = 'button';
    node.onclick = action;
    return node;
  }
  icons.forEach((icon, i) => {
    const label = element('label', '');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'avatar';
    radio.value = i;
    radio.checked = i === 0;
    radio.setAttribute('aria-label', icon);
    label.append(radio, portrait(i));
    $('avatars').append(label);
  });

  function feedback(text) {
    clearTimeout(timer);
    $('feedback').textContent = text;
    timer = setTimeout(() => { $('feedback').textContent = ''; }, 6000);
  }
  function send(type, details = {}) {
    if (socket?.readyState !== WebSocket.OPEN) {
      feedback('Bağlantı bekleniyor. Lütfen tekrar dene.');
      return;
    }
    socket.send(JSON.stringify({ type, ...details }));
  }
  function log(node) {
    const list = $('messages');
    const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
    list.append(node);
    if (list.children.length > 120) list.firstChild.remove();
    if (atEnd) list.scrollTop = list.scrollHeight;
  }
  function showPeople() {
    $('people').replaceChildren();
    for (const person of people) {
      const name = person.name;
      const other = me && person.id !== me;
      const item = other ? button(name, () => {
        selected = person.id;
        $('guest').replaceChildren(portrait(person.avatar), name);
        $('silence').textContent = muted.has(selected) ? 'Sesi aç' : 'Sustur';
        dialog.showModal();
      }) : element('span', name);
      if (other) item.title = 'İkram et, sustur veya şikâyet et';
      if (person.id === me) item.textContent += ' (sen)';
      if (muted.has(person.id)) item.textContent += ' · sessiz';
      item.prepend(portrait(person.avatar));
      $('people').append(item);
    }
    $('hint').hidden = !me || people.length < 2;
  }

  function membership(id) {
    me = id;
    $('bell').hidden = !me;
    if (me) document.dispatchEvent(new Event('room-joined'));
    $('join').hidden = !!me;
    $('leave').hidden = $('conversation').hidden = !me;
    if (!me) {
      sessionStorage.removeItem('guest');
      $('messages').replaceChildren();
      $('reply').hidden = true;
      $('message').value = '';
      $('enter').disabled = false;
    }
    showPeople();
  }

  function receive(data) {
    if (data.type === 'list') {
      people = data.people;
      $('status').textContent = people.length + ' kişi çevrimiçi';
      $('question').textContent = data.question;
      showPeople();
      return;
    }
    if (data.type === 'joined') {
      sessionStorage.setItem('guest', data.token);
      membership(data.id);
      feedback('');
      $('message').focus({ preventScroll: true });
      return;
    }
    if (data.type === 'expired') return membership(null);
    if (data.type === 'notice' || data.type === 'error') {
      pending = null;
      return feedback(data.text);
    }
    if (!me || muted.has(data.id)) return;
    const row = element('p', '');
    row.className = data.type;
    if (data.type === 'message') {
      if (data.id === me) {
        if (pending === $('message').value) $('message').value = '';
        pending = null;
        $('reply').hidden = true;
      }
      if (data.id !== me) document.dispatchEvent(new Event('incoming-message'));
      const author = element('strong', data.name);
      author.prepend(portrait(data.avatar));
      row.append(author);
      if (data.id === me) row.classList.add('own');
      if (data.question) row.append(element('em', data.question));
      row.append(element('span', data.text));
    } else if (data.type === 'gift') {
      row.append(data.name + ' sana ' + drinks[data.drink].toLocaleLowerCase('tr') + ' ısmarladı. ☕ ');
      row.append(button('Teşekkür et', event => {
        send('thanks', { to:data.id });
        event.target.disabled = true;
      }));
    } else if (data.type === 'thanks') {
      row.textContent = data.name + ' ikramın için teşekkür etti. ♡';
    } else {
      row.textContent = data.name + (data.type === 'arrived' ? ' şöminenin başına katıldı.' : ' şöminenin başından ayrıldı.');
    }
    log(row);
  }

  // A local HTML file cannot start Node. Hand off to the running app automatically.
  function findLocalRoom() {
    const probe = new Image();
    probe.onload = () => location.replace('http://127.0.0.1:3000/somine.html');
    probe.onerror = () => {

      $('status').textContent = 'Sohbet çevrimdışı';
      setTimeout(findLocalRoom, 4000);
    };
    probe.src = 'http://127.0.0.1:3000/assets/avatars.webp';
  }

  function connect() {
    $('enter').disabled = true;
    if (location.protocol === 'file:') return findLocalRoom();
    // Live Server uses its own WebSocket for page refreshes.
    const endpoint = new URL('/oda', location.href);
    endpoint.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    if (location.port === '5500') endpoint.port = '3000';
    socket = new WebSocket(endpoint);
    const timeout = setTimeout(() => socket.close(), 8000);
    let ready = false;
    socket.onmessage = event => {
      let data;
      try { data = JSON.parse(event.data); } catch { return; }
      if (!ready) {
        if (data?.type !== 'list' || !Array.isArray(data.people)) return;
        clearTimeout(timeout);
        ready = true;
        retry = 1000;
        const token = sessionStorage.getItem('guest');
        if (token) send('resume', { token });
        else $('enter').disabled = false;
      }
      receive(data);
    };
    socket.onclose = event => {
      clearTimeout(timeout);
      people = [];
      showPeople();
      dialog.close();
      if (event.code === 4001) membership(null);
      $('status').textContent = 'Yeniden bağlanılıyor…';
      $('enter').disabled = true;
      setTimeout(connect, retry);
      retry = Math.min(15000, retry * 2);
    };
  }

  const adjectives = ['Uykucu','Karlı','Neşeli','Meraklı','Gezgin','Minik','Sakin','Tatlı','Mutlu','Cesur','Şirin','Dalgın'];
  const selectedAvatar = () => Number($('join').elements.avatar.value);
  const nameKey = value => value.trim().toLocaleLowerCase('tr').replace(/ı/g, 'i');
  let manualName = '';

  function suggestName() {
    const animal = icons[selectedAvatar()];
    const taken = new Set(people.map(person => nameKey(person.name)));
    taken.add(nameKey($('name').value));
    const start = Math.floor(Math.random() * adjectives.length);
    let i = 0, suggestion;
    do {
      const word = adjectives[(start + i) % adjectives.length];
      const round = Math.floor(i++ / adjectives.length);
      suggestion = word + ' ' + animal + (round ? ' ' + (round + 1) : '');
    } while (taken.has(nameKey(suggestion)));
    $('name').value = suggestion;
    $('suggestion').textContent = 'Önerilen ad: ' + suggestion;
    feedback('');
  }

  $('auto').onchange = () => {
    $('reroll').hidden = !$('auto').checked;
    if ($('auto').checked) {
      manualName = $('name').value;
      suggestName();
    } else {
      $('name').value = manualName;
      $('suggestion').textContent = '';
    }
  };
  $('name').oninput = () => {
    manualName = $('name').value;
    $('suggestion').textContent = '';
  };
  $('avatars').onchange = () => {
    if ($('auto').checked) suggestName();
  };
  $('reroll').onclick = () => {
    suggestName();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      $('reroll').querySelector('svg').animate(
        [{ transform:'rotate(0deg)' }, { transform:'rotate(360deg)' }],
        { duration:450, easing:'ease-out' }
      );
    }
  };
  $('join').onsubmit = event => {
    event.preventDefault();
    // Submit exactly the previewed name for the server's final availability check.
    send('join', { name:$('name').value, avatar:selectedAvatar() });
  };
  $('leave').onclick = () => send('leave');
  $('compose').onsubmit = event => {
    event.preventDefault();
    pending = $('message').value;
    send('message', { text:pending, answer:!$('reply').hidden });
  };
  $('answer').onclick = () => {
    $('note').hidePopover();
    $('reply').hidden = false;
    if (!me) feedback('Yanıtını paylaşmak için önce sohbete katıl.');
    $(me ? 'message' : $('auto').checked ? 'enter' : 'name').focus();
  };
  $('reply').onclick = () => { $('reply').hidden = true; };
  drinks.forEach((drink, index) => {
    $('drinks').append(button(drink, () => {
      send('gift', { to:selected, drink:index });
      dialog.close();
    }));
  });
  $('silence').onclick = () => {
    if (muted.has(selected)) muted.delete(selected);
    else muted.add(selected);
    sessionStorage.setItem('muted', JSON.stringify([...muted].slice(-200)));
    showPeople();
    dialog.close();
  };
  $('report').onclick = () => {
    send('report', { to:selected });
    dialog.close();
  };
  connect();
})();
