const { members,hungGifts } = require('./members');
const { randomUUID, createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createPool } = require('./database');
const { clean } = require('./moderation');

const schema = readFileSync(join(__dirname, 'village.sql'), 'utf8');
const publicFields = 'w.id,w.title,w.style,w.design,w.decoration,m.alias';
const readOne = `WITH candidate AS (
  SELECT id FROM winter_letters
  WHERE sender_key <> $1 AND NOT EXISTS (
    SELECT 1 FROM winter_letter_reads WHERE guest_key=$1 AND next_read>now()
  )
  ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED
), claimed AS (
  INSERT INTO winter_letter_reads(guest_key,next_read)
  SELECT $1,now()+interval '24 hours' FROM candidate
  ON CONFLICT (guest_key) DO UPDATE SET next_read=excluded.next_read
    WHERE winter_letter_reads.next_read<=now()
  RETURNING next_read
), opened AS (
  DELETE FROM winter_letters WHERE id=(SELECT id FROM candidate)
    AND EXISTS (SELECT 1 FROM claimed) RETURNING body
), cleanup AS (
  DELETE FROM winter_letter_reads WHERE next_read<=now() AND guest_key<>$1
)
SELECT (SELECT body FROM opened) AS body, (SELECT next_read FROM claimed) AS next_read`;
const readStatus = 'SELECT next_read FROM winter_letter_reads WHERE guest_key=$1 AND next_read>now()';

function validText(value, limit) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/\r?\n/g, ' ').trim();
  if (/(?:https?:|www\.|@|\+?\d(?:[ .()-]*\d){8})/iu.test(text)) return '';
  return clean(text, limit);
}

function village(server, database, track) {
  let pool = database;
  const counters = new Map();
  const reading = new Set();
  const cleanup = setInterval(() => {
    for (const [id,counter] of counters) if (counter.until <= Date.now()) counters.delete(id);
  },60000);
  cleanup.unref();
  server.on('close', () => { clearInterval(cleanup); if (!database) pool?.end(); });

  return async function api(req, res) {
    const reply = (status, body, created = false) => {
      if (status >= 200 && status < 300) track?.(req.url, created);
      res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' });
      res.end(JSON.stringify(body));
    };
    const fail = (status, error) => reply(status, { error });
    const origin = req.headers.origin;
    // Only the session check is available to Live Server on the same host.
    const live = req.url === '/api/session' && req.headers.host?.endsWith(':3000') &&
      origin === 'http://' + req.headers.host.slice(0,-5) + ':5500' && process.env.NODE_ENV !== 'production';
    if (live) {
      res.setHeader('Access-Control-Allow-Origin',origin);
      res.setHeader('Access-Control-Allow-Credentials','true');
      res.setHeader('Access-Control-Allow-Headers','Content-Type');
      res.setHeader('Access-Control-Allow-Methods','POST');
      res.setHeader('Vary','Origin');
      if (req.method === 'OPTIONS') return res.writeHead(204).end();
    }
    if (req.method !== 'POST' || !live && !['https://','http://'].some(prefix => origin === prefix + req.headers.host)
        || req.headers['content-type'] !== 'application/json') return fail(403, 'İstek kabul edilmedi.');

    const token = req.headers.cookie?.match(/(?:^|; *)winter_guest=([a-f0-9-]{36})(?:;|$)/)?.[1];
    if (!token && ['/api/send','/api/read'].includes(req.url)) return fail(401, 'Çerezlere izin verip sayfayı yenile.');
    const key = token || randomUUID();
    const owner = createHash('sha256').update(key).digest('hex');
    if (!token && ['/api/start','/api/gift'].includes(req.url)) res.setHeader('Set-Cookie', 'winter_guest=' + key +
      '; Path=/api; HttpOnly; SameSite=Strict; Max-Age=31536000' + (origin.startsWith('https:') ? '; Secure' : ''));

    const now = Date.now();

    const limit = (id, max) => {
      const saved = counters.get(id);
      const counter = saved?.until > now ? saved : { count:0, until:now+60000 };
      counters.set(id, counter);
      return ++counter.count <= max;
    };
    if (!limit(createHash('sha256').update(req.socket.remoteAddress).digest('hex'), 120) ||
        (['/api/send','/api/read','/api/save','/api/gift'].includes(req.url) && !limit(owner+req.url, 6))) {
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
        case '/api/session':
        case '/api/login':
        case '/api/register':
        case '/api/logout':
        case '/api/delete-account':
        case '/api/remove-tree':
        case '/api/link':
        case '/api/claim':
        case '/api/gifts':
        case '/api/hang-gift':
        case '/api/open-gift':
        case '/api/mine':
        case '/api/save':
          return await members({req,res,query,reply,fail,limit,data,owner:token ? owner : null,validText});
        case '/api/forest': {
          const offset = Number.isSafeInteger(data.offset) && data.offset >= 0 ? data.offset : 0;
          const trees = await query(`SELECT ${publicFields},
            ${hungGifts}, (SELECT count(*)::int FROM wish_gifts g WHERE g.tree_id=w.id) AS gifts
            FROM wish_trees w LEFT JOIN winter_members m ON m.id=w.member_id
            WHERE w.shared ORDER BY w.updated_at DESC,w.id LIMIT 10 OFFSET $1`, [offset]);
          return reply(200, { trees:trees.slice(0,9), more:trees.length > 9 });
        }
        case '/api/invite': {
          if (typeof data.key !== 'string' || !/^[0-9a-f]{64}$/.test(data.key)) return fail(404,'Geçersiz bağlantı.');
          const [tree] = await query(`SELECT title,note,style,design,${hungGifts} FROM wish_trees w WHERE share_key=$1`,[data.key]);
          if (!tree) return fail(404,'Bu ağacın paylaşım bağlantısı artık geçerli değil.');
          return reply(200,{tree});
        }
        case '/api/visit': {
          if (!/^[a-f0-9-]{36}$/.test(data.id)) return fail(400,'Geçersiz ağaç.');
          const [tree] = await query(`SELECT w.title,w.note,w.style,w.design,w.decoration,m.alias,
            ${hungGifts}, (SELECT count(*)::int FROM wish_gifts g WHERE g.tree_id=w.id) AS gifts
            FROM wish_trees w LEFT JOIN winter_members m ON m.id=w.member_id
            WHERE w.shared AND w.id::text=$1`, [data.id]);
          if (!tree) return fail(404,'Bu ağaç artık ziyarete açık değil.');
          return reply(200, { tree });
        }
        case '/api/gift': {
          const rawSender = data.sender ?? '';
          if (typeof rawSender !== 'string') return fail(400,'İsim alanını kontrol et.');
          const sender = validText(rawSender,30) || null;
          if (rawSender.trim() && (!sender || !/^[\p{L}][\p{L}\p{M}0-9 _’'-]*$/u.test(sender) ||
              (sender.match(/\d/g) || []).length > 6)) return fail(400,'Kısa bir isim veya rumuz yaz. İletişim bilgisi kullanma.');
          const note = validText(data.note,180);
          if (!note || /(?:\d\D*){7}/u.test(note)) return fail(400,'Kısa bir not yaz. Kişisel bilgi veya bağlantı kullanma.');
          const kind = data.kind;
          if (!Number.isInteger(kind) || kind < 0 || kind > 11) return fail(400,'Bir yılbaşı süsü seç.');
          const key = typeof data.key === 'string' && /^[0-9a-f]{64}$/.test(data.key) ? data.key : null;
          const id = typeof data.id === 'string' && /^[a-f0-9-]{36}$/.test(data.id) ? data.id : null;
          if (Number(!!key)+Number(!!id)+Number(data.random===true)!==1)
            return fail(400,'Hediye için bir ağaç seç.');
          const [result] = await query(`WITH target AS (
            SELECT t.id,t.title FROM wish_trees t WHERE
              (t.share_key=$1 OR (t.shared AND ($2=t.id::text OR $3)))
              AND NOT EXISTS (SELECT 1 FROM wish_gifts g WHERE g.tree_id=t.id AND g.sender_key=$4)
            ORDER BY random() LIMIT 1
          ), sent AS (
            INSERT INTO wish_gifts (tree_id,sender_key,kind,note,sender_name)
            SELECT id,$4,$5,$6,$7 FROM target ON CONFLICT (tree_id,sender_key) DO NOTHING RETURNING tree_id
          ) SELECT target.title FROM target JOIN sent ON target.id=sent.tree_id`,
            [key,id,data.random===true,owner,kind,note,sender]);
          if (!result) return fail(409,'Ağaç artık açık değil veya daha önce hediye gönderdin.');
          return reply(200,{sent:true,title:result.title,kind});
        }
        case '/api/send': {
          if (!validText(data.body,800) || data.body.length > 800) {
            return fail(400,'Mektubunu kontrol et. Kişisel bilgi, bağlantı veya kırıcı sözler kullanma.');
          }
          await query('INSERT INTO winter_letters (sender_key,body) VALUES ($1,$2)', [owner,data.body.trim()]);
          return reply(201, {});
        }
        case '/api/read-status': {
          const [status] = token ? await query(readStatus,[owner]) : [];
          return reply(200,{nextRead:status?.next_read ?? null});
        }
        case '/api/read': {
          if (reading.has(owner)) return fail(409,'Bir mektup zaten açılıyor.');
          reading.add(owner);
          try {
            const [letter] = await query(readOne, [owner]);
            const status = letter?.body ? letter : (await query(readStatus,[owner]))[0];
            return reply(200, { letter:letter?.body ?? null, nextRead:status?.next_read ?? null });
          } finally {
            reading.delete(owner);
          }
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
