const { Pool } = require('pg');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

function connectionUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (process.platform !== 'win32' || !process.env.LOCALAPPDATA) return null;
  const file = path.join(process.env.LOCALAPPDATA, 'DilekKasabasi', 'neon.xml');
  if (!fs.existsSync(file)) return null;
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    ' $ErrorActionPreference = "Stop"; $secret = Import-Clixml -LiteralPath $env:NEON_SETTINGS; [Net.NetworkCredential]::new("", $secret).Password'
  ], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', env: { ...process.env, NEON_SETTINGS: file } }).trim();
}

function options(value) {
  const url = new URL(value);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
      !url.hostname.endsWith('.neon.tech') || !url.username || !url.password ||
      url.pathname.length < 2 || (url.port && url.port !== '5432')) {
    throw new Error('Invalid Neon URL');
  }
  return {
    host: url.hostname, port: 5432, database: decodeURIComponent(url.pathname.slice(1)),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    ssl: { rejectUnauthorized: true }, enableChannelBinding: true,
    max: 4, connectionTimeoutMillis: 35000, idleTimeoutMillis: 15000
  };
}

function createPool() {
  const url = connectionUrl();
  if (!url) return null;
  const pool = new Pool(options(url));
  pool.on('error', () => console.warn('PostgreSQL bağlantısı kesildi.'));
  return pool;
}

async function check() {
  const pool = createPool();
  if (!pool) {
    console.error('Neon bağlantısı ayarlanmamış. Önce npm.cmd run db:setup çalıştır.');
    process.exitCode = 1;
    return;
  }
  try {
    const result = await pool.query('SELECT current_database() AS db');
    console.log('Neon bağlantısı başarılı. Veritabanı: ' + result.rows[0].db);
  } finally {
    await pool.end();
  }
}

if (require.main === module) check().catch(error => {
  const code = String(error.code || '');
  const reason = /timeout|timed out/i.test(error.message) ? 'Bağlantı zaman aşımına uğradı. Biraz sonra tekrar dene.' :
    error.stderr ? 'Kayıtlı ayarlar okunamadı. Kurulum yaptığın Windows hesabını kullan.' :
    /^[A-Z0-9_]{3,40}$/.test(code) ? code : 'Neon bağlantı adresini kontrol et';
  console.error('Bağlantı kurulamadı. ' + reason);
  process.exitCode = 1;
});
module.exports = { createPool, options };