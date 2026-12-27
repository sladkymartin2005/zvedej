// Malý webový server pro zkoušky: chová se jako GitHub Pages i Cloudflare Pages (gzip, neznámá adresa = 404.html).
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { createGzip } from 'node:zlib';

const root = 'dist';
// adresa, pod kterou web běží: /zvedej/ nebo / (posílá playwright.config.ts)
const base = (process.env.BASE ?? '/').replace(/\/$/, '');
const types = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
};

createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.startsWith(`${base}/`) ? join(root, normalize(path.slice(base.length))) : '';
  if (file && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  // Cloudflare Pages složky node_modules nezveřejní
  const found = file !== '' && existsSync(file) && !path.includes('/node_modules/');
  if (!found) file = join(root, '404.html');
  const type = types[extname(file)] ?? 'application/octet-stream';
  const zip = /text|json|javascript|xml|ttf/.test(type);
  res.writeHead(found ? 200 : 404, { 'content-type': type, ...(zip ? { 'content-encoding': 'gzip' } : {}) });
  const body = createReadStream(file);
  (zip ? body.pipe(createGzip({ level: 1 })) : body).pipe(res);
}).listen(Number(process.env.PORT ?? 8130));
