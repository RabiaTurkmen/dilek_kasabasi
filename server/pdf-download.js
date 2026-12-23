const { randomUUID } = require('node:crypto');
const { packWishPages } = require('../scripts/defter-pdf');

const maxBytes = 16 * 1024 * 1024;
const lifetime = 120000;

function pdfDownloads() {
  const files = new Map();
  let uploading = 0;
  return async function handle(req, res) {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const host = req.headers.host;
    const origin = req.headers.origin;
    if (origin) {
      const allowed = origin === 'http://' + host || origin === 'https://' + host ||
        (host.endsWith(':3000') && origin === 'http://' + host.slice(0,-5) + ':5500');
      if (!allowed) return res.writeHead(403).end();
      res.setHeader('Access-Control-Allow-Origin', origin);
    }
    if (req.url === '/defter-pdf') {
      if (!origin || req.method !== 'POST') return res.writeHead(405).end();
      if (!req.headers['content-type']?.startsWith('multipart/form-data;')) return res.writeHead(415).end();
      const length = Number(req.headers['content-length']);
      if (!length || length > maxBytes) return res.writeHead(413).end();
      if (uploading >= 3 || files.size + uploading >= 12) return res.writeHead(429).end();
      uploading++;
      try {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const form = await new Response(Buffer.concat(chunks), {
          headers: {'Content-Type':req.headers['content-type']}
        }).formData();
        const pages = form.getAll('page');
        if (!pages.length || pages.length > 64) return res.writeHead(400).end();
        for (const page of pages) {
          if (page.type !== 'image/jpeg' || page.size < 4) return res.writeHead(400).end();
          const signature = new Uint8Array(await page.slice(0,2).arrayBuffer());
          if (signature[0] !== 255 || signature[1] !== 216) return res.writeHead(400).end();
        }
        const path = '/defter-pdf/' + randomUUID() + '/Dilek-Defterim.pdf';
        files.set(path, {pdf:packWishPages(pages, 1488, 2105), ip:req.socket.remoteAddress});
        setTimeout(() => files.delete(path), lifetime).unref();
        res.writeHead(201, {'Content-Type':'application/json'}).end(JSON.stringify({path}));
      } catch {
        res.writeHead(400).end();
      } finally {
        uploading--;
      }
      return;
    }
    const item = files.get(req.url);
    if (!item || item.ip !== req.socket.remoteAddress || !['HEAD','GET'].includes(req.method)) {
      return res.writeHead(404).end();
    }
    res.writeHead(200, {
      'Content-Type':'application/pdf',
      'Content-Disposition':'attachment; filename="Dilek-Defterim.pdf"',
      'Content-Length':item.pdf.size,
      'Content-Security-Policy':"default-src 'none'; sandbox"
    });
    if (req.method === 'HEAD') return res.end();
    res.end(Buffer.from(await item.pdf.arrayBuffer()));
  };
}

module.exports = pdfDownloads;
