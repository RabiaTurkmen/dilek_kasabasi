const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { WebSocketServer } = require('ws');
const createRoom = require('./server/room');

const types = {
  html: 'text/html', js: 'text/javascript', css: 'text/css',
  wav: 'audio/wav', webp: 'image/webp', svg: 'image/svg+xml', ttf: 'font/ttf'
};

const { village } = require('./server/village');
function createServer(database) {
  const statsPool = process.env.NODE_ENV === 'production' && process.env.DAILY_STATS !== '0' && !database ? require('./server/database').createPool() : null;
  const track = statsPool ? require('./server/analytics')(statsPool) : null;
  const download = require('./server/pdf-download')();
  const server = http.createServer((req, res) => {
    if (req.url === '/defter-pdf' || req.url.startsWith('/defter-pdf/')) return download(req,res);
    if (req.url.startsWith('/api/')) return api(req,res);
    const url = req.url.split('?')[0];
    const file = url === '/' ? 'anasayfa.html' : url.slice(1);
    if (!/^(anasayfa|somine|orman|postane|defter|filmler|agacim)\.html$|^(styles|assets|scripts)\/[\w-]+\.(js|css|webp|svg|ttf|wav)$/.test(file)) {
      return res.writeHead(404).end();
    }
    fs.readFile(path.join(__dirname, file), (err, data) => {
      if (err) return res.writeHead(404).end();
      res.writeHead(200, {
        'Content-Type': types[file.split('.').pop()],
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'self'; connect-src 'self' ws: wss:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"
      });
      if (track && req.method === 'GET' && file.endsWith('.html') &&
          req.headers['sec-fetch-dest'] === 'document' && !req.headers['sec-purpose'] && !req.headers.purpose) {
        res.once('finish',()=>track(file));
      }
      res.end(data);
    });
  });

  const api = village(server, database, track);
  if (statsPool) server.on('close',()=>statsPool.end());

  // When LAN mode is enabled, accept loopback and the local Wi-Fi subnet only.
  if (process.env.WIFI_ROOM === '1') {
    const allowed = new (require('node:net').BlockList)();
    allowed.addSubnet('127.0.0.0', 8);
    for (const [name, addresses] of Object.entries(require('node:os').networkInterfaces())) {
      if (!/wi-fi|wireless|wlan/i.test(name)) continue;
      for (const address of addresses) {
        if (address.family !== 'IPv4' || !address.cidr) continue;
        const prefix = Number(address.cidr.split('/')[1]);
        if (prefix > 0) allowed.addSubnet(address.address, prefix);
      }
    }
    server.prependListener('connection', socket => {
      if (!allowed.check(socket.remoteAddress)) socket.destroy();
    });
  }

  const sockets = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  server.on('upgrade', (req, socket, head) => {
    const origin = req.headers.origin;
    const host = req.headers.host || '';
    const sameOrigin = ['http://', 'https://'].some(s => origin === s + host);
    const liveServer = host.endsWith(':3000') && origin === 'http://' + host.slice(0, -5) + ':5500';
    if (req.url !== '/oda' || !(sameOrigin || liveServer)
        || sockets.clients.size >= 200) return socket.destroy();
    sockets.handleUpgrade(req, socket, head, ws => sockets.emit('connection', ws, req));
  });
  createRoom(sockets);
  server.on('close', () => sockets.close());
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port, process.env.HOST || (process.env.WIFI_ROOM === '1' ? '0.0.0.0' : '127.0.0.1'), () => {
    console.log('Dilek Kasabası http://localhost:' + port + '/somine.html');
  });
}
module.exports = createServer;
