const {randomUUID,randomBytes,randomInt,createHash,scrypt,timingSafeEqual} = require('node:crypto');
const derive = require('node:util').promisify(scrypt);
const digest = value => createHash('sha256').update(value).digest();
const lifetime = 7 * 86400;
const animals = ['tilki','geyik','sincap','tavsan','panda','kirpi','serce','ceylan'];
const aliasPattern = /^[a-zçğıöşü][a-zçğıöşü0-9_-]{2,23}$/u;
function designFor(value) {
  if (!value || ![0,1,2].includes(value.scene) || ![0,1,2].includes(value.lights) ||
      ![0,1,2].includes(value.top) || !Array.isArray(value.balls) || value.balls.length !== 18 ||
      !value.balls.every(n => Number.isInteger(n) && n >= 0 && n <= 6)) return null;
  const design = {scene:value.scene,lights:value.lights,top:value.top,balls:value.balls};
  if (value.pastel === true) design.pastel = true;
  return design;
}
const noLogin = 'Ağacını düzenlemek için giriş yap.';
let active = 0;
async function passwordHash(password,salt) {
  active++;
  try {
    return await derive(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024});
  } finally { active--; }
}

async function members({req,res,query,reply,fail,limit,data,owner,validText}) {
  const path = req.url;
  const origin = new URL(req.headers.origin);
  const local = ['localhost','127.0.0.1','[::1]'].includes(origin.hostname) &&
    ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress) && process.env.NODE_ENV !== 'production';
  const secure = origin.protocol === 'https:';
  const controller = process.env.KVKK_CONTROLLER || '';
  const contact = process.env.KVKK_CONTACT || '';
  const ready = !!(controller && contact && process.env.KVKK_REVIEWED === '1');
  const blocked = !secure && !local ? 'Hesap işlemleri için HTTPS bağlantısı gerekiyor. Bilgisayarında localhost kullanabilirsin.'
    : !local && !ready ? 'Üyelik, gizlilik ayarları tamamlanınca açılacak.' : '';
  const token = req.headers.cookie?.match(/(?:^|; *)winter_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  const cookie = value => res.setHeader('Set-Cookie','winter_session=' + value +
    '; Path=/api; SameSite=Strict; HttpOnly; Max-Age=' + (value ? lifetime : 0) + (secure ? '; Secure' : ''));
  const session = token && !blocked ? digest(token) : null;
  const [member] = session ? await query(
    `SELECT m.id,m.alias, CASE WHEN $2 THEN EXISTS (
       SELECT 1 FROM wish_trees t JOIN wish_gifts g ON g.tree_id=t.id
       WHERE t.member_id=m.id AND g.opened_at IS NULL
     ) END AS unread FROM winter_members m WHERE session_hash=$1 AND expires_at>now()`, [session,path === '/api/session']) : [];
  if (path === '/api/session') return reply(200,{
    alias:member?.alias || null,unread:!!member?.unread,controller,contact,blocked,ready,
    suggestion:animals[randomInt(animals.length)] + '-' + randomInt(100000,1000000)
  });
  if (blocked) return fail(403,blocked);
  if (path === '/api/logout') {
    if (session) await query('UPDATE winter_members SET session_hash=NULL,expires_at=NULL WHERE session_hash=$1',[session]);
    cookie('');
    return reply(200,{});
  }

  if (['/api/register','/api/login','/api/delete-account'].includes(path)) {
    const alias = path === '/api/delete-account' ? member?.alias :
      typeof data.alias === 'string' && data.alias.trim().normalize('NFC').replaceAll('İ','i').toLowerCase();
    const password = data.password;
    if (path === '/api/delete-account' && !member) return fail(401,noLogin);
    if (!limit('auth:'+digest(req.socket.remoteAddress).toString('hex'),10) || !limit(path+':alias:'+digest(String(alias)).toString('hex'),6))
      return fail(429,'Çok fazla deneme yapıldı. Bir dakika sonra tekrar dene.');
    if (!alias || !aliasPattern.test(alias) || (alias.match(/[0-9]/g)||[]).length > 6 || !validText(alias,24))
      return fail(400,'Rumuz harfle başlamalı, 3–24 karakter olmalı. Harf, alt çizgi, tire ve en fazla 6 rakam kullan.');
    if (typeof password !== 'string' || [...password].length < 15 || password.length > 128)
      return fail(400,'Rumuzunu ve 15–128 karakterlik parolanı kontrol et.');
    const register = path === '/api/register';
    const [row] = register ? [] : await query('SELECT id,salt,password_hash FROM winter_members WHERE alias=$1',[alias]);
    if (active >= 2) return fail(429,'Biraz bekleyip tekrar dene.');
    const salt = row?.salt || randomBytes(16);
    const hash = await passwordHash(password,salt);
    if (!register && (!row || !timingSafeEqual(row.password_hash,hash))) return fail(401,'Rumuz veya parola hatalı.');
    if (path === '/api/delete-account') {
      const deleted = await query('DELETE FROM winter_members WHERE id=$1 AND session_hash=$2 RETURNING id',[member.id,session]);
      if (!deleted.length) return fail(401,noLogin);
      cookie('');
      return reply(200,{});
    }
    const secret = randomBytes(32).toString('hex');
    const expires = new Date(Date.now()+lifetime*1000);
    const result = register ? await query(`INSERT INTO winter_members
      (id,alias,salt,password_hash,session_hash,expires_at) VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT (alias) DO NOTHING RETURNING id`,[randomUUID(),alias,salt,hash,digest(secret),expires])
      : await query('UPDATE winter_members SET session_hash=$1,expires_at=$2 WHERE id=$3 RETURNING id',[digest(secret),expires,row.id]);
    if (!result.length) return fail(409,'Bu rumuz kullanılamıyor. Başka bir rumuz dene.');
    cookie(secret);
    return reply(200,{alias});
  }

  if (!member) return fail(401,noLogin);
  const id = member.id;
  if (['/api/save','/api/remove-tree','/api/claim','/api/link'].includes(path) && data.account !== member.alias)
    return fail(409,'Oturum değişti. Sayfayı yenileyip tekrar dene.');
  if (path === '/api/gifts') {
    const gifts = await query(`SELECT g.gift_id AS id,g.kind,g.branch,g.sender_name AS sender,g.opened_at IS NOT NULL AS opened
      FROM wish_gifts g JOIN wish_trees t ON t.id=g.tree_id
      WHERE t.member_id=$1 ORDER BY g.created_at DESC,g.gift_id`,[id]);
    return reply(200,{gifts});
  }
  if (path === '/api/hang-gift') {
    const {branch} = data;
    if (typeof data.id !== 'string' || !/^[a-f0-9-]{36}$/.test(data.id) ||
        (branch !== null && (!Number.isInteger(branch) || branch < 0 || branch > 17)))
      return fail(400,'Geçerli bir dal seç.');
    try {
      const [placed] = await query(`UPDATE wish_gifts g SET branch=$1 FROM wish_trees t
        WHERE t.id=g.tree_id AND t.member_id=$2 AND g.gift_id::text=$3 AND g.opened_at IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM wish_gifts other WHERE other.tree_id=g.tree_id
          AND other.branch=$1 AND other.gift_id<>g.gift_id) RETURNING g.branch`,[branch,id,data.id]);
      if (placed) return reply(200,placed);
    } catch (error) {
      if (error.constraint !== 'wish_gift_branch') throw error;
    }
    return fail(409,'Hediye henüz açılmamış veya seçtiğin dal dolu.');
  }
  if (path === '/api/open-gift') {
    if (typeof data.id !== 'string' || !/^[a-f0-9-]{36}$/.test(data.id)) return fail(400,'Geçersiz hediye.');
    const [gift] = await query(`UPDATE wish_gifts g SET opened_at=COALESCE(g.opened_at,now())
      FROM wish_trees t WHERE t.id=g.tree_id AND t.member_id=$1 AND g.gift_id::text=$2
      RETURNING g.note,g.sender_name AS sender`,[id,data.id]);
    return gift ? reply(200,gift) : fail(404,'Hediye bulunamadı.');
  }
  if (path === '/api/mine') {
    const [tree] = await query(`SELECT title,note,style,shared,design,share_key,${hungGifts} FROM wish_trees w WHERE member_id=$1`,[id]);
    const legacy = !tree && owner && (await query('SELECT 1 FROM wish_trees WHERE member_id IS NULL AND owner_key=$1',[owner])).length > 0;
    let shareOrigin = origin.origin;
    if (local && process.env.WIFI_ROOM === '1') {
      const wifi = Object.entries(require('node:os').networkInterfaces())
        .filter(([name]) => /wi-fi|wireless|wlan/i.test(name))
        .flatMap(([,addresses]) => addresses).find(a => a.family === 'IPv4' && !a.internal);
      if (wifi) shareOrigin = 'http://' + wifi.address + ':' + origin.port;
    }
    return reply(200,{tree:tree || null,legacy:!!legacy,shareOrigin});
  }
  if (path === '/api/link') {
    if (typeof data.enabled !== 'boolean') return fail(400,'Geçersiz paylaşım ayarı.');
    const key = data.enabled ? randomBytes(32).toString('hex') : null;
    const [updated] = await query('UPDATE wish_trees SET share_key=$1 WHERE member_id=$2 RETURNING share_key',[key,id]);
    if (!updated) return fail(404,'Önce ağacını kaydet.');
    return reply(200,{key});
  }
  if (path === '/api/claim') {
    const result = await query(`UPDATE wish_trees SET member_id=$1,owner_key=$2,shared=false
      WHERE member_id IS NULL AND owner_key=$3 AND NOT EXISTS (SELECT 1 FROM wish_trees WHERE member_id=$1)
      RETURNING id`,[id,'member:'+id,owner]);
    return result.length ? reply(200,{}) : fail(409,'Eski ağaç aktarılamadı.');
  }
  if (path === '/api/remove-tree') {
    await query('DELETE FROM wish_trees WHERE member_id=$1',[id]);
    return reply(200,{});
  }
  if (path === '/api/save') {
    const design = designFor(data.design);
    if (!design) return fail(400,'Ağaç süslemelerini kontrol et.');
    const title = validText(data.title,34);
    const note = validText(data.note,240);
    if (!title || !note || /(?:\d\D*){7}/u.test(title+' '+note) ||
        ![0,1,2,3].includes(data.style) || typeof data.shared !== 'boolean')
      return fail(400,'Adı ve notu kontrol et. Kişisel bilgi, bağlantı veya kırıcı sözler kullanma.');
    const newId = randomUUID();
    const [saved] = await query(`INSERT INTO wish_trees (member_id,owner_key,id,title,note,style,shared,design)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (member_id) DO UPDATE SET
      title=excluded.title,note=excluded.note,style=excluded.style,design=excluded.design,shared=excluded.shared,updated_at=now() RETURNING id`,
      [id,'member:'+id,newId,title,note,data.style,data.shared,design]);
    return reply(200,{},saved.id === newId);
  }
  return fail(404,'İşlem bulunamadı.');
}
// Public tree renders only need branch numbers and ornament styles.
const hungGifts = `(SELECT jsonb_object_agg(g.branch,g.kind) FROM wish_gifts g
  WHERE g.tree_id=w.id AND g.branch IS NOT NULL AND g.opened_at IS NOT NULL) AS hung`;
module.exports = {members,hungGifts};
