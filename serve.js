// Máy chủ thử trên máy này: node serve.js rồi mở http://localhost:8080
const http = require('http'), fs = require('fs'), path = require('path');
const U8 = '; charset=utf-8', T = { '.html': 'text/html' + U8, '.js': 'text/javascript' + U8, '.mjs': 'text/javascript' + U8, '.css': 'text/css' + U8, '.wasm': 'application/wasm', '.task': 'application/octet-stream' }, port = process.env.PORT || 8080;
http.createServer((q, r) => {
  const n = q.url.split('?')[0].slice(1) || 'index.html';
  if (!/^(lib\/(mediapipe\/(wasm\/)?)?)?[\w.-]+\.(html|js|mjs|css|wasm|task)$/.test(n)) { r.writeHead(404); return r.end(); }
  fs.readFile(path.join(__dirname, n), (e, b) => {
    r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(n)] || 'text/plain', 'cache-control': 'no-store' }); r.end(e ? '' : b);
  });
}).listen(port, '127.0.0.1', () => console.log('http://localhost:' + port));
