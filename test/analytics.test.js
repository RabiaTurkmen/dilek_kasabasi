const test = require('node:test');
const assert = require('node:assert/strict');
const analytics = require('../server/analytics');

test('Yalnızca izin verilen sayfalar ve işlemler sayılır',async()=>{
  const recorded = [];
  const track = analytics({query:async (sql,args)=>recorded.push(args)});
  for (const item of ['anasayfa.html','agacim.html','/api/save','/api/read','/api/session',
    'agacim.html#davet=private','/api/register','/api/gift','/api/send']) await track(item);
  await track('/api/save',true);
  assert.deepEqual(recorded,[['sayfa_anasayfa'],['sayfa_agacim'],['hediye'],['mektup'],['agac']]);
});