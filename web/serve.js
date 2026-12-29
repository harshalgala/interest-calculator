/*
 * Serves web/public, as the website does.
 *   npm start            http://localhost:8000
 *   npm start -- 8080    another port
 */
'use strict';
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.join(__dirname, 'public');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };

/** Port 0 picks a free one. Resolves to { url, close }. */
function serve(port = 0) {
  const server = http.createServer((req, res) => {
    let file;
    try { file = path.join(ROOT, path.normalize(decodeURIComponent(req.url.split(/[?#]/)[0])).replace(/\/$/, '/index.html')); } catch { res.writeHead(400).end(); return; }
    if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
    fs.readFile(file, (err, body) => {
      if (err) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    });
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({ url: `http://localhost:${server.address().port}/`, close: () => server.close() }));
  });
}

module.exports = { serve };
if (require.main === module) {
  serve(Number(process.argv[2]) || 8000).then(({ url }) => console.log(`${url}\nPress Ctrl+C to stop.`), (e) => {
    console.error(e.code === 'EADDRINUSE' ? 'That port is in use. Try another: npm start -- 8080' : e.message);
    process.exitCode = 1;
  });
}
