const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { WebSocketServer } = require('ws');
const createRoom = require('./server/room');

const types = {
  html: 'text/html', js: 'text/javascript', css: 'text/css',
  webp: 'image/webp', svg: 'image/svg+xml', ttf: 'font/ttf'
};

function createServer() {
  const server = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    const file = url === '/' ? 'anasayfa.html' : url.slice(1);
    if (!/^(anasayfa|somine)\.html$|^(styles|assets|scripts)\/[\w-]+\.(js|css|webp|svg|ttf)$/.test(file)) {
      return res.writeHead(404).end();
    }
    fs.readFile(path.join(__dirname, file), (err, data) => {
      if (err) return res.writeHead(404).end();
      res.writeHead(200, {
        'Content-Type': types[file.split('.').pop()],
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'self'; connect-src 'self' ws: wss:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"
      });
      res.end(data);
    });
  });

  const sockets = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  server.on('upgrade', (req, socket, head) => {
    const origin = req.headers.origin;
    if (req.url !== '/oda' || !['http://', 'https://'].some(s => origin === s + req.headers.host)
        || sockets.clients.size >= 200) return socket.destroy();
    sockets.handleUpgrade(req, socket, head, ws => sockets.emit('connection', ws, req));
  });
  createRoom(sockets);
  server.on('close', () => sockets.close());
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port, process.env.HOST || '127.0.0.1', () => {
    console.log('Dilek Kasabası http://localhost:' + port + '/somine.html');
  });
}
module.exports = createServer;
