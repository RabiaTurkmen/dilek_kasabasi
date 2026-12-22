const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const pdfDownloads = require('../server/pdf-download');

test('PDF indirme bağlantısı yalnızca izinli kaynaktan oluşturulur', async t => {
  const server = http.createServer(pdfDownloads());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  const send = (origin, page) => {
    const body = new FormData();
    body.append('page', new Blob([Uint8Array.from(page)], {type:'image/jpeg'}), 'page.jpg');
    return fetch(base + '/defter-pdf', {method:'POST', headers:{origin}, body});
  };
  const jpeg = [255,216,255,217];
  assert.equal((await send('https://example.org', jpeg)).status, 403);
  assert.equal((await send(base, [1,2,3,4])).status, 400);
  const response = await send(base, jpeg);
  assert.equal(response.status, 201);
  const {path} = await response.json();
  const file = await fetch(base + path);
  assert.equal(file.headers.get('content-type'), 'application/pdf');
  assert.equal(file.headers.get('content-disposition'), 'attachment; filename="Dilek-Defterim.pdf"');
  assert.match(file.headers.get('cache-control'), /no-store/);
  assert.match(await file.text(), /^%PDF-1\.4/);
  assert.equal((await fetch(base + path + 'x')).status, 404);
});
