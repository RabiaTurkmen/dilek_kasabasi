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
    assert.equal(queries,1);
  } finally {
    finish();
    app.close();
  }
});

const {createPool} = require('../server/database');
const {readOne} = require('../server/village');

test('Boş kutu hakkı tüketmez, ikinci okuma sıradaki mektubu silmez', {skip:process.env.TEST_NEON !== '1'},async()=>{
  const db = createPool();
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE winter_letters (id serial PRIMARY KEY,sender_key text,body text) ON COMMIT DROP');
    await client.query('CREATE TEMP TABLE winter_letter_reads (guest_key text PRIMARY KEY,next_read timestamptz NOT NULL) ON COMMIT DROP');
    const read = async key => (await client.query(readOne,[key])).rows[0];
    assert.equal((await read('guest')).body,null);
    await client.query("INSERT INTO winter_letters(sender_key,body) VALUES ('sender','first'),('sender','second'),('sender','third')");
    assert.equal((await read('sender')).body,null);
    assert.equal((await read('guest')).body,'first');
    assert.equal((await read('guest')).body,null);
    assert.equal((await read('other')).body,'second');
    const result = await client.query("UPDATE winter_letter_reads SET next_read=now() WHERE guest_key='guest' AND next_read=now()+interval '24 hours'");
    assert.equal(result.rowCount,1);
    assert.equal((await read('guest')).body,'third');
  } finally {
    await client.query('ROLLBACK');
    client.release();
    await db.end();
  }
});