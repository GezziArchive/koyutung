// 本機預覽用（npm run preview）：先建置，再用 http://localhost:4173 開 dist/
// 只在自己電腦上用，不會上傳到網站
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const PORT = 4173;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return; }
  const file = path.join(DIST, rel);
  if (!file.startsWith(DIST)) { res.writeHead(403).end(); return; }

  let stat = fs.existsSync(file) && fs.statSync(file);
  // 跟 Vercel 的 trailingSlash 一樣：資料夾網址補上結尾的 /
  if (stat && stat.isDirectory() && !url.pathname.endsWith('/')) {
    res.writeHead(308, { Location: url.pathname + '/' + url.search }).end();
    return;
  }
  const target = stat && stat.isDirectory() ? path.join(file, 'index.html') : file;
  // 跟 Vercel 一樣：找不到的網址顯示 404.html，狀態碼維持 404
  if (!fs.existsSync(target)) {
    const nf = path.join(DIST, '404.html');
    if (fs.existsSync(nf)) { res.writeHead(404, { 'Content-Type': TYPES['.html'] }); fs.createReadStream(nf).pipe(res); }
    else res.writeHead(404, { 'Content-Type': 'text/plain' }).end('404');
    return;
  }

  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(target).toLowerCase()] || 'application/octet-stream',
    'Content-Length': fs.statSync(target).size,
  });
  fs.createReadStream(target).pipe(res);
}).listen(PORT, () => console.log(`預覽：http://localhost:${PORT}`));
