const { randomUUID } = require('node:crypto');
const { clean, reports } = require('./moderation');

const animals = ['Tilki','Ayı','Tavşan','Geyik','Sincap','Baykuş'];
const stickers = ['Selam!', 'Sarıldım', 'Çok tatlı!', 'Mutlu yıllar!', 'Teşekkürler', 'İyi geceler',
  'Kahve molası', 'Kar yağıyor!', 'Dilek tut!', 'Sana özel', 'İçim ısındı', 'Tatlı mola',
  'Harikasın!', 'Koptum!', 'Çok sevdim', 'Oha!', 'Anlaştık', 'Bir alkış!'];
const stickerIcons = ['☕', '⛄', '🌠', '🎁', '🔥', '🍪', '🌟', '🤣', '🥰', '😮', '🤝', '👏'];
const emotions = ['hug','laugh','angry','love','surprise','sad'];
const reactions = ['❤️', '😂', '🥹', '😮', '👏', '🔥'];
const adjectives = ['Uykucu','Karlı','Neşeli','Meraklı','Gezgin','Minik','Sakin','Tatlı','Mutlu','Cesur','Şirin','Dalgın'];
const nameKey = name => name.toLocaleLowerCase('tr').replace(/ı/g, 'i');

function animalName(index, taken) {
  const start = Math.floor(Math.random()*adjectives.length);
  for (let i=0; ; i++) {
    const adjective = adjectives[(start+i)%adjectives.length];
    const round = Math.floor(i/adjectives.length);
    const name = adjective + ' ' + animals[index] + (round ? ' ' + (round+1) : '');
    if (!taken.has(nameKey(name))) return name;
  }
}

const questions = [
  'Bugün seni gülümseten küçük bir şey neydi?',
  'Bu akşam hangi şarkıyı birlikte dinleyelim?',
  'Çocukluğundan hangi kış kokusunu hatırlıyorsun?',
  'Sana huzur veren küçük bir alışkanlığın nedir?',
  'Bir günlüğüne hangi kitabın içinde yaşamak isterdin?',
  'Bugün kendine söylemek istediğin güzel bir cümle ne?',
  'Hayalindeki kış akşamı nasıl geçerdi?',
  'Yeni yılda hangi küçük şeylere daha çok zaman ayırmak istersin?',
  'Karlı bir günde pencerenden nasıl bir manzara görmek isterdin?',
  'Bir fincan çayın yanına en çok ne yakışır?'
];

function dailyQuestion() {
  const day = Math.floor((Date.now() + 3 * 3600000) / 86400000);
  return questions[day % questions.length];
}

const profile = ({ id, name, avatar }) => ({ id, name, avatar });
const send = (socket, data) => {
  if (socket?.readyState === 1) socket.send(JSON.stringify(data));
};

module.exports = function createRoom(sockets) {
  const sessions = new Map();
  const limits = new Map();
  // Keep only short, non-nested quotes in memory, bounded like the chat log.
  const recent = new Map();
  let question = dailyQuestion();
  const online = () => [...sessions.values()].filter(person => person.socket);
  const roster = () => ({ type: 'list', people: online().map(profile), question });
  const broadcast = (event, membersOnly = false) => {
    for (const ws of sockets.clients) {
      if (!membersOnly || ws.person) send(ws, event);
    }
  };

  function reactionState(messageId, votes) {
    const counts = {};
    for (const emoji of votes.values()) counts[emoji] = (counts[emoji] || 0) + 1;
    return { messageId, counts };
  }

  function allowed(key, count, period) {
    const now = Date.now();
    const times = (limits.get(key) || []).filter(t => now - t < period);
    if (times.length >= count) return false;
    times.push(now);
    limits.set(key, times);
    return true;
  }

  function remove(person) {
    sessions.delete(person.token);
    if (!sessions.size) recent.clear();
    broadcast({ type: 'left', ...profile(person) }, true);
  }

  function handle(ws, ip, data) {
    const error = text => send(ws, { type: 'error', text });
    const me = ws.person;
    const now = Date.now();
    if (!data || typeof data !== 'object') return;
    if (!me && (data.type === 'join' || data.type === 'resume')) {
      let person = sessions.get(data.token);
      const resume = data.type === 'resume';
      if (resume) {
        if (!person || person.expires < now) return send(ws, { type: 'expired' });
        if (person.socket) {
          person.socket.person = null;
          person.socket.close(4001, 'Moved');
        }
      } else {
        const avatar = Number.isInteger(data.avatar) && animals[data.avatar] ? data.avatar : 0;
        const taken = new Set(Array.from(sessions.values(), p => p.key));
        const name = data.auto === true ? animalName(avatar, taken) : clean(data.name, 20);
        if (!/^[\p{L}\p{N}][\p{L}\p{N} _-]{1,19}$/u.test(name)) {
          return error('Uygun bir takma ad seç. 2–20 harf, rakam, boşluk, tire veya alt çizgi kullanabilirsin.');
        }
        const key = nameKey(name);
        if (taken.has(key)) return error('Bu takma ad kullanımda. Başka bir ad dene.');
        if (!allowed('join'+ip, 12, 60000)) return error('Biraz bekleyip tekrar katılabilirsin.');
        person = {
          id: randomUUID(), token: randomUUID(), key, name,
          avatar,
          gifts: new Map(), last: '', lastTime: 0
        };
        sessions.set(person.token, person);
      }
      ws.supportsEmotions = data.supportsEmotions === true;
      ws.person = person;
      person.socket = ws;
      person.expires = Infinity;
      send(ws, { type: 'joined', seasonalTreats:true, emotions, stickers, stickerIcons, reactions, token: person.token, ...profile(person) });
      broadcast(roster());
      if (resume) {
        for (const [messageId, { votes }] of recent) {
          if (votes) send(ws, { type:'reactions', ...reactionState(messageId, votes), mine:votes.get(person.id) });
        }
      }
      if (!resume) broadcast({ type: 'arrived', ...profile(person) }, true);
      return;
    }
    if (!me) return;
    if (data.type === 'leave') {
      ws.person = null;
      remove(me);
      send(ws, { type:'expired' });
      broadcast(roster());
      return;
    }
    if (data.type === 'react') {
      const entry = recent.get(data.messageId);
      if (!entry) return error('Bu mesaj artık sohbette yok.');
      if (!reactions.includes(data.emoji)) return error('Bu ifade kullanılamıyor.');
      if (!allowed('react'+me.id, 15, 10000)) return error('İfade bırakmadan önce biraz bekle.');
      const votes = entry.votes ??= new Map();
      if (votes.get(me.id) === data.emoji) votes.delete(me.id);
      else votes.set(me.id, data.emoji);
      const state = reactionState(data.messageId, votes);
      for (const client of sockets.clients) {
        if (client.person) send(client, { type:'reactions', ...state, mine:votes.get(client.person.id) });
      }
      return;
    }
    if (data.type === 'message') {
      const sticker = data.sticker;
      if (sticker !== undefined && (!Number.isInteger(sticker) || !stickers[sticker])) {
        return error('Bu çıkartma bulunamadı.');
      }
      const text = sticker === undefined ? clean(data.text, 400) : 'Çıkartma · ' + stickers[sticker];
      if (!text) return error('Mesajını gözden geçir. Lütfen nazik bir dil kullan ve 400 karakteri aşma.');
      if (now - me.lastTime < 700 || (text === me.last && now - me.lastTime < 15000)
          || !allowed('msg'+me.id, 6, 10000)) return error('Mesajlar arasında biraz bekle lütfen.');
      const reply = recent.get(data.replyTo)?.quote;
      if (data.replyTo != null && !reply) {
        return send(ws, { type:'error', expiredReply:data.replyTo, text:'Bu mesaj artık sohbette yok. Taslağını başka bir mesaja yanıt olarak gönderebilirsin.' });
      }
      me.lastTime = now;
      me.last = text;
      const messageId = randomUUID();
      const chars = Array.from(text);
      const excerpt = chars.length > 100 ? chars.slice(0, 100).join('') + '…' : text;
      recent.set(messageId, { quote:{ id:me.id, name:me.name, text:excerpt } });
      if (recent.size > 120) recent.delete(recent.keys().next().value);
      broadcast({ type:'message', ...profile(me), messageId, sentAt:now, text, sticker, reply, question: !reply && data.answer ? question : '' }, true);
      return;
    }
    if (!['gift', 'thanks', 'report', 'emotion'].includes(data.type)) return;
    const target = online().find(p => p.id === data.to);
    if (!target || target === me) return error('Bu kişi şu anda burada değil.');
    if (data.type === 'emotion') {
      if (!emotions.includes(data.emotion)) return error('Bu duygu bulunamadı.');
      if (!allowed('emotion'+me.id, 1, 3000) || !allowed('emotions'+ip, 20, 60000)) {
        return error('Yeni bir duygu göndermeden önce biraz bekle.');
      }
      const event = { type:'emotion', emotion:data.emotion, sentAt:now };
      // Older clients interpret any unknown event as a departure.
      if (target.socket.supportsEmotions) {
        send(target.socket, { ...event, ...profile(me) });
      } else {
        const icon = { hug:'🤗', laugh:'😂', angry:'😠', love:'🥰', surprise:'😮', sad:'🥺' }[data.emotion];
        send(target.socket, { type:'message', ...profile(me), sentAt:now, text:icon + '  Sana özel bir duygu gönderdi.' });
      }
      send(ws, { ...event, ...profile(target), outgoing:true });
      return;
    }
    if (data.type === 'gift') {
      if (!Number.isInteger(data.drink) || data.drink < 0 || data.drink > 9) return error('Bu ikram bulunamadı.');
      if (!allowed('gift'+me.id, 1, 30000) || !allowed('cups'+ip, 8, 60000)) {
        return error('İki ikram arasında 30 saniye bekleyelim.');
      }
      target.gifts.set(me.id, now);
      send(target.socket, { type: 'gift', sentAt:now, ...profile(me), drink: data.drink });
      send(ws, { type: 'notice', text: target.name + ' için ikramın hazır. ✨' });
    } else if (data.type === 'thanks') {
      if (!me.gifts.delete(target.id)) return error('Bu ikram için zaten teşekkür ettin.');
      send(target.socket, { type: 'thanks', sentAt:now, ...profile(me) });
      send(ws, { type: 'notice', text: 'Teşekkürün iletildi.' });
    } else {
      if (!allowed('report'+ip, 4, 60000)) return error('Yeni bir bildirim için lütfen biraz bekle.');
      try {
        reports({ name: target.name, excerpt: target.last });
        send(ws, { type: 'notice', text: 'Bildirimin kaydedildi. Teşekkürler.' });
      } catch {
        error('Bildirim kaydedilemedi. Lütfen daha sonra tekrar dene.');
      }
    }
  }

  sockets.on('connection', (ws, req) => {
    const ip = req.socket.remoteAddress;
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => ws.terminate());
    ws.on('message', bytes => {
      if (!allowed('events'+ip, 80, 10000)) return ws.close(4008);
      let data;
      try { data = JSON.parse(bytes.toString()); } catch { return; }
      handle(ws, ip, data);
    });
    ws.on('close', () => {
      if (!ws.person) return;
      ws.person.socket = null;
      ws.person.expires = Date.now() + 60000;
      broadcast(roster());
    });
    send(ws, roster());
  });

  function pruneReports() {
    try { reports(); } catch { console.warn('Şikâyet kayıtları temizlenemedi.'); }
  }
  pruneReports();
  let ticks = 0;
  const timer = setInterval(() => {
    ticks++;
    const now = Date.now();
    for (const person of sessions.values()) {
      if (person.expires <= now) remove(person);
      for (const [id, time] of person.gifts) if (now - time > 3600000) person.gifts.delete(id);
    }
    if (dailyQuestion() !== question) {
      question = dailyQuestion();
      broadcast(roster());
    }
    if (ticks % 15) return;
    for (const [key, times] of limits) if (now - times.at(-1) > 60000) limits.delete(key);
    for (const ws of sockets.clients) {
      if (!ws.alive) ws.terminate();
      else { ws.alive = false; ws.ping(); }
    }
    if (ticks % 3600 === 0) pruneReports();
  }, 1000);
  sockets.on('close', () => clearInterval(timer));
};
