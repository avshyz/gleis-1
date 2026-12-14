import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const ROOT = path.resolve(process.env.SERVE_ROOT ?? 'docs');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
export function serve(port = 4173, root = ROOT) {
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    let f = path.join(root, u === '/' ? 'index.html' : u);
    if (!f.startsWith(root)) { res.writeHead(403).end(); return; }
    fs.readFile(f, (e, d) => {
      if (e) { res.writeHead(404).end('404'); return; }
      res.writeHead(200, { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(d);
    });
  });
  return new Promise((r) => srv.listen(port, () => r(srv)));
}
// argv[1] can contain spaces, so compare properly-encoded file URLs
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  serve(Number(process.env.PORT ?? 4173), ROOT).then(() => console.log(`serving ${ROOT} on http://localhost:${process.env.PORT ?? 4173}`));
}
