(() => {
  const $ = id => document.getElementById(id);
  const icons = ['Tilki','Ayı','Tavşan','Geyik','Sincap','Baykuş'];
  function portrait(i) {
    const image = document.createElement('span');
    image.className = 'avatar animal-' + i;
    image.setAttribute('aria-hidden', 'true');
    return image;
  }
  const turkeyTime = new Intl.DateTimeFormat('tr-TR', {
    timeZone:'Europe/Istanbul', hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  });
  function messageTime(timestamp) {
    const date = new Date(timestamp);
    const time = element('time', turkeyTime.format(date));
    time.dateTime = date.toISOString();
    time.title = 'Türkiye saati';
    return time;
  }

  const emotions = {
    hug: ['Sarıl', '🤗', '♥', 'sana sarıldı.'],
    laugh: ['Gül', '😂', '✦', 'seninle kahkaha attı.'],
    angry: ['Kız', '😠', 'ϟ', 'sana kızdı.'],
    love: ['Kalp gönder', '🥰', '♥', 'sana kalp gönderdi.'],
    surprise: ['Şaşır', '😮', '!', 'çok şaşırdı.'],
    sad: ['Üzül', '🥺', '💧', 'üzüldü.']
  };
  function emotionArt(key) {
    const [, face, accent] = emotions[key];
    const art = element('span', '');
    art.className = 'emotion-art ' + key;
    art.setAttribute('aria-hidden', 'true');
    art.append(element('span', face), element('i', accent), element('i', accent));
    return art;
  }

  const classics = ['Kahve','Çay','Sıcak çikolata','Bitki çayı','Salep'];
  const seasonal = ['Zencefilli kurabiye','Çam ağacı keki','Kütük pasta','Sıcak kış pançı','Tarçınlı latte'];
  const treats = [...classics, ...seasonal];
  function drinkArt(index) {
    const art = $('drink-art').content.firstElementChild.cloneNode(true);
    if (index >= 5 && index <= 7) art.querySelector('.steam').remove();
    art.querySelector('use').setAttribute('href', '#drink-' + index);
    return art;
  }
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
  let stickers = [], stickerIcons = [], reactions = [];
  function stickerCard(index) {
    const card = element('span', '');
    card.className = 'sticker-card';
    const icon = stickerIcons[index - icons.length];
    const art = icon ? element('span', icon) : portrait(index);
    if (icon) {
      art.className = 'sticker-art';
      art.setAttribute('aria-hidden', 'true');
    }
    card.append(art, element('b', stickers[index]));
    return card;
  }
  function toggleStickers(open) {
    $('stickers').hidden = !open;
    $('sticker-toggle').setAttribute('aria-expanded', String(open));
  }
  function setupStickers(labels = []) {
    stickers = labels;
    toggleStickers(false);
    $('sticker-toggle').hidden = !labels.length;
    $('stickers').replaceChildren();
    labels.forEach((label, index) => {
      const item = button('', () => {
        toggleStickers(false);
        $('sticker-toggle').focus({ preventScroll:true });
        postMessageToRoom({ sticker:index });
      });
      item.setAttribute('aria-label', label + ' çıkartmasını gönder');
      item.append(stickerCard(index));
      $('stickers').append(item);
    });
  }
  $('sticker-toggle').onclick = () => toggleStickers($('stickers').hidden);
  document.addEventListener('click', event => {
    if (!$('stickers').hidden && !event.target.closest('#stickers, #sticker-toggle')) toggleStickers(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || $('stickers').hidden) return;
    toggleStickers(false);
    $('sticker-toggle').focus({ preventScroll:true });
  });

  function closeReactions(restoreFocus = false) {
    const picker = $('messages').querySelector('.reaction-picker');
    if (!picker) return;
    const toggle = picker.parentElement.querySelector('.react-action');
    picker.remove();
    toggle.setAttribute('aria-expanded', 'false');
    if (restoreFocus) toggle.focus({ preventScroll:true });
  }

  function reactionButton(row) {
    const toggle = button('♡', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      closeReactions();
      if (open) return;
      toggle.setAttribute('aria-expanded', 'true');
      const picker = element('span', '');
      picker.className = 'reaction-picker';
      for (const emoji of reactions) {
        const option = button(emoji, () => {
          closeReactions(true);
          send('react', { messageId:row.dataset.messageId, emoji });
        });
        option.setAttribute('aria-pressed', String(row.dataset.mine === emoji));
        picker.append(option);
      }
      row.append(picker);
      picker.firstChild.focus({ preventScroll:true });
      picker.scrollIntoView({ block:'nearest' });
    });
    toggle.className = 'react-action';
    toggle.title = 'İfade bırak';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.setAttribute('aria-expanded', 'false');
    return toggle;
  }

  document.addEventListener('click', event => {
    if (!event.target.closest('.react-action, .reaction-picker')) closeReactions();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeReactions(true);
  });

  function displayReactions({ messageId, counts, mine }) {
    const list = $('messages');
    const row = list.querySelector('[data-message-id="' + CSS.escape(messageId) + '"]');
    if (!row) return;
    const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
    row.dataset.mine = mine || '';
    const summary = row.querySelector('.reaction-summary');
    summary.replaceChildren();
    for (const emoji of reactions) {
      if (!counts[emoji]) continue;
      const chip = button(emoji + ' ' + counts[emoji], () => send('react', { messageId, emoji }));
      chip.setAttribute('aria-pressed', String(mine === emoji));
      chip.title = mine === emoji ? 'İfadeni kaldır' : 'İfade bırak';
      summary.append(chip);
    }
    if (atEnd) list.scrollTop = list.scrollHeight;
  }

  let replyTarget = null;
  function selectReply(target) {
    replyTarget = target;
    const preview = $('reply-preview');
    preview.replaceChildren();
    if (target) {
      preview.append(element('b', target.name), element('span', target.text));
    }
    $('reply').hidden = !target;
  }

  function replyButton(data) {
    const action = button('', () => {
      selectReply(data);
      $('message').focus({ preventScroll:true });
    });
    action.className = 'reply-action';
    action.title = 'Yanıtla';
    action.setAttribute('aria-label', data.name + ' adlı kişinin mesajını yanıtla');
    action.append($('reply-icon').content.cloneNode(true));
    return action;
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
      if (other) item.title = 'İkram et, duygu gönder, sustur veya şikâyet et';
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
      toggleStickers(false);
      sessionStorage.removeItem('guest');
      $('messages').replaceChildren();
      selectReply(null);
      pending = null;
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
      stickerIcons = data.stickerIcons || [];
      reactions = data.reactions || [];
      if ($('treat-groups').hidden) {
        $('treat-groups').hidden = !data.seasonalTreats;
        showTreats(!!data.seasonalTreats);
      }
      setupEmotions(data.emotions || []);
      setupStickers(data.stickers);
      membership(data.id);
      feedback('');
      $('message').focus({ preventScroll: true });
      return;
    }
    if (data.type === 'reactions') return displayReactions(data);
    if (data.type === 'expired') return membership(null);
    if (data.type === 'notice' || data.type === 'error') {
      pending = null;
      if (data.expiredReply && data.expiredReply === replyTarget?.messageId) selectReply(null);
      return feedback(data.text);
    }
    if (!me || (!data.outgoing && muted.has(data.id))) return;
    const row = element('p', '');
    row.className = data.type;
    if (data.type === 'message') {
      if (data.id === me) {
        if (pending?.text === $('message').value) $('message').value = '';
        if (pending?.target === replyTarget) selectReply(null);
        pending = null;
      }
      if (data.id !== me) document.dispatchEvent(new Event('incoming-message'));
      const author = element('strong', data.name);
      author.prepend(portrait(data.avatar));
      if (data.messageId) {
        row.dataset.messageId = data.messageId;
        if (reactions.length) author.append(reactionButton(row));
        author.append(replyButton(data));
      }
      row.append(author);
      if (data.reply && !muted.has(data.reply.id)) {
        const quote = element('span', '');
        quote.className = 'reply-quote';
        quote.append(element('b', data.reply.name), element('span', data.reply.text));
        row.append(quote);
      }
      if (data.id === me) row.classList.add('own');
      if (data.question) row.append(element('em', data.question));
      row.append(stickers[data.sticker] ? stickerCard(data.sticker) : element('span', data.text));
      const summary = element('span', '');
      summary.className = 'reaction-summary';
      row.append(summary);
    } else if (data.type === 'emotion') {
      if (!Object.hasOwn(emotions, data.emotion)) return;
      const [label,,, phrase] = emotions[data.emotion];
      row.classList.toggle('sent-emotion', !!data.outgoing);
      const art = emotionArt(data.emotion);
      if (data.outgoing) {
        row.append(art, element('span', label + ' → ' + data.name));
      } else {
        const copy = element('span', '');
        copy.append(element('b', data.name), ' ' + phrase);
        const replay = button('', () => replay.replaceChildren(emotionArt(data.emotion)));
        replay.className = 'emotion-replay';
        replay.title = 'Animasyonu tekrar oynat';
        replay.setAttribute('aria-label', label + ' · ' + replay.title);
        replay.append(art);
        row.append(replay, copy);
      }
    } else if (data.type === 'gift') {
      const note = data.name + ' sana ' + treats[data.drink].toLocaleLowerCase('tr') + ' ikram etti.';
      row.append(drinkArt(data.drink), element('span', note));
      row.append(button('Teşekkür et', event => {
        send('thanks', { to:data.id });
        event.target.disabled = true;
      }));
    } else if (data.type === 'thanks') {
      row.textContent = data.name + ' ikramın için teşekkür etti. ♡';
    } else if (data.type === 'arrived' || data.type === 'left') {
      row.textContent = data.name + (data.type === 'arrived' ? ' şöminenin başına katıldı.' : ' şöminenin başından ayrıldı.');
    } else {
      return;
    }
    if (data.sentAt) row.append(messageTime(data.sentAt));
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
        if (token) send('resume', { token, supportsEmotions:true });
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
    send('join', { supportsEmotions:true, name:$('name').value, avatar:selectedAvatar() });
  };
  $('leave').onclick = () => send('leave');
  function postMessageToRoom(content) {
    pending = { text:content.text, target:replyTarget };
    send('message', { ...content, answer:!!replyTarget?.questionReply, replyTo:replyTarget?.messageId });
  }
  $('compose').onsubmit = event => {
    event.preventDefault();
    postMessageToRoom({ text:$('message').value });
  };
  $('answer').onclick = () => {
    $('note').hidePopover();
    selectReply({ questionReply:true, name:'Gecenin sorusu', text:$('question').textContent });
    if (!me) feedback('Yanıtını paylaşmak için önce sohbete katıl.');
    $(me ? 'message' : $('auto').checked ? 'enter' : 'name').focus();
  };
  $('cancel-reply').onclick = () => {
    selectReply(null);
    $('message').focus({ preventScroll:true });
  };
  $('message').addEventListener('keydown', event => {
    if (event.key === 'Escape') selectReply(null);
  });
  const [specialButton, classicButton, emotionButton] = $('treat-groups').children;
  function setupEmotions(keys) {
    emotionButton.hidden = !keys.length;
    $('emotions').replaceChildren();
    for (const key of keys) {
      if (!emotions[key]) continue;
      const item = button(emotions[key][0], () => {
        send('emotion', { to:selected, emotion:key });
        dialog.close();
      });
      item.prepend(emotionArt(key));
      $('emotions').append(item);
    }
  }
  function toggleEmotions(active) {
    $('emotions').hidden = !active;
    $('drinks').hidden = active;
    emotionButton.setAttribute('aria-pressed', String(active));
  }
  emotionButton.onclick = () => {
    specialButton.setAttribute('aria-pressed', 'false');
    classicButton.setAttribute('aria-pressed', 'false');
    toggleEmotions(true);
  };
  function showTreats(special) {
    toggleEmotions(false);
    specialButton.setAttribute('aria-pressed', String(special));
    classicButton.setAttribute('aria-pressed', String(!special));
    $('drinks').replaceChildren();
    for (const label of special ? seasonal : classics) {
      const index = treats.indexOf(label);
      const item = button(label, () => {
        send('gift', { to:selected, drink:index });
        dialog.close();
      });
      item.prepend(drinkArt(index));
      $('drinks').append(item);
    }
  }
  specialButton.onclick = () => showTreats(true);
  classicButton.onclick = () => showTreats(false);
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
