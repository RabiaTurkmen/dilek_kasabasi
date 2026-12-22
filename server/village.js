const { randomUUID, createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createPool } = require('./database');
const { clean } = require('./moderation');

const schema = readFileSync(join(__dirname, 'village.sql'), 'utf8');
const publicFields = 'id, title, style';
const readOne = `DELETE FROM winter_letters
  WHERE id = (
    SELECT id FROM winter_letters
    WHERE sender_key <> $1
    ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED
  ) RETURNING body`;

function validText(value, limit) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/\r?\n/g, ' ').trim();
  if (/(?:https?:|www\.|@|\+?\d(?:[ .()-]*\d){8})/iu.test(text)) return '';
  return clean(text, limit);
}

function village(server, database) {
  let pool = database;
  const counters = new Map();
  server.on('close', () => { if (!database) pool?.end(); });

  return async function api(req, res) {
    const reply = (status, body) => {
      res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' });
      res.end(JSON.stringify(body));
    };
    const fail = (status, error) => reply(status, { error });
    const origin = req.headers.origin;
    if (req.method !== 'POST' || !['https://','http://'].some(prefix => origin === prefix + req.headers.host)
        || req.headers['content-type'] !== 'application/json') return fail(403, 'İstek kabul edilmedi.');

    const token = req.headers.cookie?.match(/(?:^|; *)winter_guest=([a-f0-9-]{36})(?:;|$)/)?.[1];
    if (!token && req.url !== '/api/start') return fail(401, 'Çerezlere izin verip sayfayı yenile.');
    const key = token || randomUUID();
    const owner = createHash('sha256').update(key).digest('hex');
    if (!token) res.setHeader('Set-Cookie', 'winter_guest=' + key +
      '; Path=/api; HttpOnly; SameSite=Strict; Max-Age=31536000' + (origin.startsWith('https:') ? '; Secure' : ''));

    const now = Date.now();
    for (const [id, counter] of counters) if (counter.until < now) counters.delete(id);
    const limit = (id, max) => {
      const counter = counters.get(id) || { count:0, until:now+60000 };
      counters.set(id, counter);
      return ++counter.count <= max;
    };
    if (!limit(req.socket.remoteAddress, 120) ||
        (['/api/send','/api/read','/api/save'].includes(req.url) && !limit(owner+req.url, 6))) {
      return fail(429, 'Biraz yavaşlayalım. Bir dakika sonra yeniden dene.');
    }

    try {
      let raw = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 4096) return fail(413, 'Metin çok uzun.');
      }
      let data;
      try { data = JSON.parse(raw); } catch { return fail(400, 'Geçersiz istek.'); }
      if (!data || typeof data !== 'object') return fail(400, 'Geçersiz istek.');
      if (req.url === '/api/start') return reply(200, {});
      pool ??= createPool();
      if (!pool) return fail(503, 'Veritabanı bağlantısı henüz kurulmadı.');
      const query = async (sql, params) => (await pool.query(sql, params)).rows;

      switch (req.url) {
        case '/api/mine': {
          const [tree] = await query('SELECT title,note,style,shared FROM wish_trees WHERE owner_key=$1', [owner]);
          return reply(200, { tree:tree || null });
        }
        case '/api/save': {
          const title = validText(data.title, 34);
          const note = validText(data.note, 240);
          if (!title || !note || ![0,1,2,3].includes(data.style) || typeof data.shared !== 'boolean') {
            return fail(400, 'Adı ve notu kontrol et. Kişisel bilgi, bağlantı veya kırıcı sözler kullanma.');
          }
          await query(`INSERT INTO wish_trees (owner_key,id,title,note,style,shared)
            VALUES ($1,$2,$3,$4,$5,$6)
            ON CONFLICT (owner_key) DO UPDATE SET title=excluded.title, note=excluded.note,
              style=excluded.style, shared=excluded.shared, updated_at=now()`,
            [owner,randomUUID(),title,note,data.style,data.shared]);
          return reply(200, {});
        }
        case '/api/forest': {
          const offset = Number.isSafeInteger(data.offset) && data.offset >= 0 ? data.offset : 0;
          const trees = await query('SELECT '+publicFields+' FROM wish_trees WHERE shared ORDER BY updated_at DESC,id LIMIT 10 OFFSET $1', [offset]);
          return reply(200, { trees:trees.slice(0,9), more:trees.length > 9 });
        }
        case '/api/visit': {
          if (!/^[a-f0-9-]{36}$/.test(data.id)) return fail(400,'Geçersiz ağaç.');
          const [tree] = await query('SELECT title,note,style FROM wish_trees WHERE shared AND id::text=$1', [data.id]);
          if (!tree) return fail(404,'Bu ağaç artık ziyarete açık değil.');
          return reply(200, { tree });
        }
        case '/api/send': {
          if (!validText(data.body,800) || data.body.length > 800) {
            return fail(400,'Mektubunu kontrol et. Kişisel bilgi, bağlantı veya kırıcı sözler kullanma.');
          }
          await query('INSERT INTO winter_letters (sender_key,body) VALUES ($1,$2)', [owner,data.body.trim()]);
          return reply(201, {});
        }
        case '/api/read': {
          const [letter] = await query(readOne, [owner]);
          return reply(200, { letter:letter?.body ?? null });
        }
        default: return fail(404,'Sayfa bulunamadı.');
      }
    } catch {
      return fail(503,'İşlem tamamlanamadı. Bağlantını kontrol et.');
    }
  };
}

module.exports = { village, schema, readOne };
if (require.main === module) {
  (async () => {
    const pool = createPool();
    if (!pool) throw new Error();
    try {
      await pool.query(schema);
      console.log('Orman ve postane tabloları hazır.');
    } finally { await pool.end(); }
  })().catch(() => { console.error('Tablolar hazırlanamadı.'); process.exitCode = 1; });
}
