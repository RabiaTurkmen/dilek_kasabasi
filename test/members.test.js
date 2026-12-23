const test = require('node:test');
const assert = require('node:assert/strict');
const {randomBytes,createHash} = require('node:crypto');
const createServer = require('../server');
const {createPool} = require('../server/database');

test('Üyelik, oturum ve özel ağaç sınırları', {skip:process.env.TEST_NEON !== '1'},async () => {
  const pool = createPool();
  const client = await pool.connect();
  const app = createServer(client);
  try {
    await client.query('BEGIN');
    await new Promise(resolve => app.listen(0,'127.0.0.1',resolve));
    const origin = 'http://127.0.0.1:' + app.address().port;
    function browser() {
      let cookie = '';
      return async (path,data={},status=200) => {
        const r = await fetch(origin+'/api/'+path,{method:'POST',body:JSON.stringify(data),
          headers:{origin,cookie,'Content-Type':'application/json'}});
        const body = await r.json();
        assert.equal(r.status,status,path + ' ' + (body.error || ''));
        const header = r.headers.get('set-cookie');
        if (header) {
          assert.ok(header.includes('HttpOnly') && header.includes('SameSite=Strict'));
          cookie = header.split(';')[0];
        }
        return {...body,cookie};
      };
    }
    const a = browser(), b = browser(), c = browser();
    const tree = {title:'Karlı Gece',note:'Mutlu yıllar',style:2,shared:false,design:{scene:1,lights:0,top:2,balls:Array(18).fill(2)}};
    await a('mine',{},401);
    await a('save',tree,401);
    const password = randomBytes(24).toString('hex');
    const alias = 'kış_'+randomBytes(4).toString('hex').replace(/[0-9]/g,'a');
    await a('register',{alias,password:'short'},400);
    const {cookie} = await a('register',{alias,password});
    const [record] = (await client.query('SELECT * FROM winter_members WHERE alias=$1',[alias])).rows;
    assert.equal(record.password_hash.length,64);
    assert.equal(record.salt.length,16);
    assert.deepEqual(record.session_hash,createHash('sha256').update(cookie.split('=')[1]).digest());
    await a('save',{...tree,account:'wrong'},409);
    await a('save',{...tree,account:alias});
    assert.deepEqual((await a('mine')).tree,{...tree,share_key:null,hung:null});
    await a('save',{...tree,account:alias,design:{...tree.design,balls:[99]}},400);
    await b('link',{enabled:true},401);
    const {key} = await a('link',{account:alias,enabled:true});
    const {shared,...publicView} = tree;
    assert.deepEqual((await b('invite',{key} )).tree,{...publicView,hung:null});
    const gift = {key,sender:'Kar Çiçeği',note:'Mutlu yıllar!',kind:10};
    await b('gift',{...gift,note:''},400);
    await b('gift',{...gift,sender:'a@example.com'},400);
    assert.equal((await a('session')).unread,false);
    await b('gift',gift);
    assert.equal((await a('session')).unread,true);
    assert.equal((await b('session')).unread,false);
    await b('gift',gift,409);
    await b('gifts',{},401);
    const [box] = (await a('gifts')).gifts;
    assert.deepEqual(box,{id:box.id,kind:10,sender:gift.sender,opened:false,branch:null});
    await b('open-gift',box,401);
    await a('hang-gift',{id:box.id,branch:3},409);
    await a('link',{account:alias,enabled:false});
    await c('gift',gift,409);
    await b('invite',{key},404);
    const id = (await client.query('SELECT id FROM wish_trees WHERE member_id=$1',[record.id])).rows[0].id;
    await b('visit',{id},404);
    const second = (await b('session')).suggestion;
    await b('register',{alias:second,password});
    assert.equal((await b('mine')).tree,null);
    await b('open-gift',box,404);
    await b('hang-gift',{id:box.id,branch:3},409);
    assert.equal((await a('gifts')).gifts[0].opened,false);
    assert.deepEqual(await a('open-gift',box),{note:gift.note,sender:gift.sender,cookie});
    assert.equal((await a('gifts')).gifts[0].opened,true);
    assert.equal((await a('session')).unread,false);
    await b('remove-tree',{account:second});
    await a('save',{...tree,account:alias,shared:true});
    assert.equal((await b('visit',{id})).tree.title,tree.title);
    await a('hang-gift',{id:box.id,branch:18},400);
    await a('hang-gift',{id:box.id,branch:3});
    assert.deepEqual((await b('visit',{id})).tree.hung,{'3':10});
    await a('hang-gift',{id:box.id,branch:null});
    assert.equal((await a('mine')).tree.hung,null);
    await c('login',{alias,password:password+'x'},401);
    await c('login',{alias,password});
    await a('mine',{},401);
    await c('logout');
    await c('save',tree,401);
    await c('login',{alias,password});
    await c('delete-account',{password:password+'x'},401);
    await c('delete-account',{password});
    await b('visit',{id},404);
    await c('login',{alias,password},401);
  } finally {
    app.close();
    await client.query('ROLLBACK');
    client.release();
    await pool.end();
  }
});
