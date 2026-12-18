// 本地静态服务 + 双色球接口代理（Node，无需安装依赖）。
// 用法：在本目录运行  node server.js  ，然后访问 http://localhost:8000/
// 为什么需要：福彩官网接口不允许浏览器跨域访问，需要由本地服务转发。
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 8000;
const ROOT = __dirname;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml'
};

function proxySsq(count, res) {
  const options = {
    hostname: 'www.cwl.gov.cn',
    path: '/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=ssq&issueCount=' + count,
    headers: { 'Referer': 'https://www.cwl.gov.cn/ygkj/wqkjgg/ssq/', 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' },
    timeout: 15000
  };
  const req = https.get(options, (up) => {
    res.writeHead(up.statusCode || 502, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    up.pipe(res);
  });
  req.on('timeout', () => req.destroy(new Error('timeout')));
  req.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'upstream failed' }));
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/ssq') {
    const n = parseInt(url.searchParams.get('count'), 10);
    return proxySsq(n >= 1 && n <= 100 ? n : 10, res);
  }
  // 聚合数据 AI 新闻简报：/api/juhe/list 或 /api/juhe/detail，原样转发查询参数（含 key）
  const jm = url.pathname.match(/^\/api\/juhe\/(list|detail)$/);
  if (jm) {
    // 只转发需要的参数，避免被当作任意请求代理
    const allowed = new URLSearchParams();
    ['key', 'page', 'page_size', 'id'].forEach((k) => { if (url.searchParams.has(k)) allowed.set(k, url.searchParams.get(k)); });
    const up = https.get({
      hostname: 'apis.juhe.cn',
      path: '/fapigw/aibrief/' + jm[1] + '?' + allowed.toString(),
      headers: { 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0' },
      timeout: 15000
    }, (r) => {
      res.writeHead(r.statusCode || 502, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      r.pipe(res);
    });
    up.on('timeout', () => up.destroy(new Error('timeout')));
    up.on('error', () => {
      if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error_code: -1, reason: '上游请求失败' }));
    });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end('Method Not Allowed'); }
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch (e) { res.writeHead(400); return res.end('Bad Request'); }
  if (rel.includes('\0')) { res.writeHead(400); return res.end('Bad Request'); }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT + path.sep) || /(^|[\\/])\.[^\\/]/.test(path.relative(ROOT, file))) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    const headers = { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' };
    if (rel.startsWith('/assets/libs/')) headers['Cache-Control'] = 'public, max-age=86400';
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}).listen(PORT, '127.0.0.1', () => {
  console.log('已启动： http://localhost:' + PORT + '/   （按 Ctrl+C 停止）');
});
