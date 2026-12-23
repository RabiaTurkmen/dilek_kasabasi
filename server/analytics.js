// Only fixed counters, never URL parameters, account identifiers or message content.
const pages = new Set(['anasayfa','agacim','defter','filmler','orman','postane','somine']);
const events = new Map([['/api/gift','hediye'],['/api/send','mektup']]);
function analytics(pool) {
  return function track(path, created = false) {
    const page = path.endsWith('.html') && path.slice(0,-5);
    const metric = pages.has(page) ? 'sayfa_'+page :
      path === '/api/save' && created ? 'agac' : events.get(path);
    if (!metric) return;
    return pool.query(`INSERT INTO daily_stats (day,metric,total)
      VALUES ((now() AT TIME ZONE 'Europe/Istanbul')::date,$1,1)
      ON CONFLICT (day,metric) DO UPDATE SET total=daily_stats.total+1`,[metric])
      .catch(()=>console.warn('İstatistik kaydedilemedi.'));
  };
}
module.exports = analytics;