const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const WebSocket = require('ws');
const { clean } = require('../server/moderation');
const createServer = require('../server');

test('Metin sınırları ve Türkçe filtre', () => {
  for (const text of ['salak', 'APTAL', '<b>merhaba</b>', 'javascript:alert(1)', 'x'.repeat(401), null]) {
    assert.equal(clean(text, 400), '');
  }
  assert.equal(clean('  Sıcak   çikolata!  ', 400), 'Sıcak çikolata!');
});

function client(origin, t) {
  const ws = new WebSocket(origin.replace('http', 'ws') + '/oda', { origin });
  t.after(() => ws.terminate());
  const inbox = [];
  ws.on('message', bytes => inbox.push(JSON.parse(bytes.toString())));
  return {
    send(type, data = {}) { ws.send(JSON.stringify({ type, ...data })); },
    close() { ws.close(); },
    async read(type, predicate = () => true) {
      const end = Date.now()+3000;
      while (Date.now()<end) {
        const i = inbox.findIndex(msg => msg.type === type && predicate(msg));
        if (i >= 0) return inbox.splice(i,1)[0];
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      assert.fail('Olay gelmedi: ' + type);
    }
  };
}

test('Odaya katılım, sohbet, ikram, teşekkür ve yenileme', async t => {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const a = client(origin,t);
  const b = client(origin,t);
  assert.equal((await a.read('list')).question,(await b.read('list')).question);
  a.send('join', { name:'Güneş', avatar:2 });
  const first = await a.read('joined');
  b.send('join', { name:'GÜNEŞ' });
  assert.match((await b.read('error')).text,/kullanımda/);
  b.send('join', { name:'Çınar' });
  const second = await b.read('joined');
  const list = await a.read('list', msg => msg.people.length === 2);
  assert.equal(list.people[0].token, undefined);
  a.send('message', { text:'Merhaba', answer:true });
  assert.equal((await b.read('message')).question,list.question);
  a.send('message', { text:'Merhaba' });
  assert.match((await a.read('error')).text,/bekle/);
  a.send('gift', { to:second.id, drink:4 });
  assert.equal((await b.read('gift')).drink,4);
  a.send('gift', { to:second.id, drink:1 });
  assert.match((await a.read('error')).text,/30/);
  b.send('thanks', { to:first.id });
  assert.equal((await a.read('thanks')).name,'Çınar');
  b.close();
  await a.read('list', msg => msg.people.length === 1);
  const renewed = client(origin,t);
  await renewed.read('list');
  renewed.send('resume', { token:second.token });
  assert.equal((await renewed.read('joined')).id,second.id);
  renewed.send('leave');
  assert.equal((await a.read('left')).name,'Çınar');
});

test('Aynı avatarı seçen misafirlere benzersiz hayvan adları verilir', async t => {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const names = new Set();
  for (let i=0; i<6; i++) {
    const guest = client('http://127.0.0.1:' + server.address().port, t);
    await guest.read('list');
    guest.send('join', { auto:true, avatar:5 });
    const { name } = await guest.read('joined');
    assert.match(name, / Baykuş$/);
    names.add(name);
  }
  assert.equal(names.size, 6);
});
