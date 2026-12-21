(() => {
  const $ = id => document.getElementById(id);
  const icons = ['🦊','🐻','🐰','🦌','🐿️','🦉'];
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
    radio.setAttribute('aria-label', ['Tilki','Ayı','Tavşan','Geyik','Sincap','Baykuş'][i]);
    label.append(radio, element('span', icon));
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
      const name = icons[person.avatar] + ' ' + person.name;
      const other = me && person.id !== me;
      const item = other ? button(name, () => {
        selected = person.id;
        $('guest').textContent = name;
        $('silence').textContent = muted.has(selected) ? 'Sesi aç' : 'Sustur';
        dialog.showModal();
      }) : element('span', name);
      if (other) item.title = 'İkram et, sustur veya şikâyet et';
      if (person.id === me) item.textContent += ' (sen)';
      if (muted.has(person.id)) item.textContent += ' · sessiz';
      $('people').append(item);
    }
    $('hint').hidden = !me || people.length < 2;
  }

  function membership(id) {
    me = id;
    $('join').hidden = !!me;
    $('leave').hidden = $('conversation').hidden = !me;
    if (!me) {
      sessionStorage.removeItem('guest');
      $('messages').replaceChildren();
      $('reply').hidden = true;
      $('message').value = '';
      $('join').querySelector('button').disabled = false;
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
      row.append(element('strong', icons[data.avatar] + ' ' + data.name));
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

  function connect() {
    $('join').querySelector('button').disabled = true;
    if (location.protocol === 'file:') {
      $('status').textContent = 'Canlı sohbet için sunucudan açmalısın.';
      $('question').textContent = 'Bugün seni gülümseten küçük bir şey neydi?';
      $('status').append(element('br',''), Object.assign(element('a','Yerel sunucuya git ↗'), { href:'http://localhost:3000/somine.html' }));
      return;
    }
    socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/oda');
    socket.onopen = () => {
      retry = 1000;
      const token = sessionStorage.getItem('guest');
      if (token) send('resume', { token });
      else $('join').querySelector('button').disabled = false;
    };
    socket.onmessage = event => receive(JSON.parse(event.data));
    socket.onclose = event => {
      people = [];
      showPeople();
      dialog.close();
      if (event.code === 4001) membership(null);
      $('status').textContent = 'Yeniden bağlanılıyor…';
      $('join').querySelector('button').disabled = true;
      setTimeout(connect, retry);
      retry = Math.min(15000, retry * 2);
    };
  }

  $('join').onsubmit = event => {
    event.preventDefault();
    send('join', { name:$('name').value, avatar:Number(new FormData(event.target).get('avatar')) });
  };
  $('leave').onclick = () => send('leave');
  $('compose').onsubmit = event => {
    event.preventDefault();
    pending = $('message').value;
    send('message', { text:pending, answer:!$('reply').hidden });
  };
  $('answer').onclick = () => {
    $('reply').hidden = false;
    if (!me) feedback('Yanıtını paylaşmak için önce bir takma ad seç.');
    $(me ? 'message' : 'name').focus();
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
