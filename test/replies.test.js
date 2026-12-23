const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const createRoom = require('../server/room');

test('Şömine yanıtı özgün mesajı alıntılar ve geçersiz hedefi reddeder', t => {
  const sockets = new EventEmitter();
  sockets.clients = new Set();
  createRoom(sockets);
  t.after(() => sockets.emit('close'));
  function join(name) {
    const ws = new EventEmitter();
    ws.readyState = 1;
    ws.send = data => { ws.last = JSON.parse(data); };
    sockets.clients.add(ws);
    sockets.emit('connection', ws, { socket:{ remoteAddress:'127.0.0.1' } });
    ws.post = data => ws.emit('message', JSON.stringify(data));
    ws.post({ type:'join', name });
    return ws;
  }

  const a = join('Kar');
  const b = join('Deniz');
  a.post({ type:'message', text:'Merhaba' });
  const original = b.last;
  assert.ok(original.messageId);
  b.post({ type:'message', text:'Selam', replyTo:'missing' });
  assert.equal(b.last.type, 'error');
  assert.equal(a.last.messageId, original.messageId);
  b.post({ type:'message', text:'Selam', replyTo:original.messageId, reply:{ name:'Sahte', text:'Test' }, answer:true });
  assert.deepEqual(a.last.reply, { id:original.id, name:'Kar', text:'Merhaba' });
  assert.equal(a.last.question, '');
  assert.deepEqual(a.last, b.last);

  const c = join('Çam');
  c.post({ type:'message', sticker:99 });
  assert.equal(c.last.type, 'error');
  c.post({ type:'message', sticker:0, text:'Sahte', replyTo:original.messageId });
  assert.equal(a.last.sticker, 0);
  assert.equal(a.last.text, 'Çıkartma · Selam!');
  assert.equal(a.last.reply.text, original.text);
  const stickerId = a.last.messageId;
  const d = join('Kış');
  d.post({ type:'message', text:'Merhaba!', replyTo:stickerId });
  assert.equal(b.last.reply.text, 'Çıkartma · Selam!');

  const react = { type:'react', messageId:stickerId, emoji:'🔥' };
  a.post(react);
  assert.equal(a.last.mine, '🔥');
  assert.equal(b.last.mine, undefined);
  b.post(react);
  assert.deepEqual(c.last.counts, { '🔥':2 });
  a.post({ ...react, emoji:'👏' });
  assert.deepEqual(c.last.counts, { '🔥':1, '👏':1 });
  b.post(react);
  assert.deepEqual(c.last.counts, { '👏':1 });
  a.post({ ...react, emoji:'unknown' });
  assert.equal(a.last.type, 'error');
  a.post({ ...react, messageId:'missing' });
  assert.equal(a.last.type, 'error');
});
