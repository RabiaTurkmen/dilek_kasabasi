const test = require('node:test');
const assert = require('node:assert/strict');
const createServer = require('../server');

test('Aynı okurun eşzamanlı ikinci isteği başka mektup almaz', async () => {
  let queries = 0;
  let start,finish;
  const started = new Promise(resolve=>{ start=resolve; });
  const finished = new Promise(resolve=>{ finish=resolve; });
  const app = createServer({async query() {
    queries++;
    if (queries === 1) {
      start();
      await finished;
    }
    return {rows:[{body:String(queries)}]};
  }});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  const origin = 'http://127.0.0.1:'+app.address().port;
  const read = () => fetch(origin+'/api/read',{method:'POST',body:'{}',
    headers:{origin,'Content-Type':'application/json',cookie:'winter_guest='+ 'a'.repeat(36)}});
  try {
    const first = read();
    await started;
    assert.equal((await read()).status,409);
    assert.equal(queries,1);
    finish();
    assert.equal((await (await first).json()).letter,'1');
    assert.equal((await (await read()).json()).letter,'2');
  } finally {
    finish();
    app.close();
  }
});