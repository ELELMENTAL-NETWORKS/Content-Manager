// Solo sirve esta carpeta de documentación en loopback. No lee .env ni ejecuta la app.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.ttf': 'font/ttf', '.bin': 'application/octet-stream', '.png': 'image/png', '.md': 'text/plain; charset=utf-8' };
http.createServer((req, res) => {
  let file;
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    file = path.resolve(root, '.' + (pathname === '/' ? '/propuesta.html' : pathname));
  } catch { res.writeHead(400).end(); return; }
  if (!file.startsWith(root + path.sep) || !mime[path.extname(file)]) { res.writeHead(404).end(); return; }
  fs.readFile(file, (error, content) => {
    if (error) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': mime[path.extname(file)], 'cache-control': 'no-store' });
    res.end(content);
  });
}).listen(4317, '127.0.0.1', () => console.log('Propuesta UX/UI: http://127.0.0.1:4317/propuesta.html'));
