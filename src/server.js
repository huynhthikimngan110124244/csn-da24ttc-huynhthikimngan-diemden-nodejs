// Máy chủ tĩnh tối giản (không phụ thuộc thư viện) phục vụ bản đồ mẫu tuần 1.
const http = require('http'), fs = require('fs'), path = require('path');
const PUBLIC = path.join(__dirname, 'public');
const CSV = path.join(__dirname, '..', 'data', 'candidates.csv');
const TYPES = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.png':'image/png', '.svg':'image/svg+xml' };

function parseCsv(t) { // hỗ trợ trường có dấu ngoặc kép
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"' && t[i+1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; } else cur += c; }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [h, ...r] = rows; return r.filter(x => x.length === h.length).map(x => Object.fromEntries(h.map((k, i) => [k, x[i]])));
}

http.createServer((req, res) => {
  if (req.url.startsWith('/api/destinations')) {
    // Chỉ trả các điểm đã có tọa độ hợp lệ; điểm "chờ xác minh" không bị đưa lên bản đồ.
    const list = parseCsv(fs.readFileSync(CSV, 'utf8')).map(d => ({ ...d, lat: parseFloat(d.lat), lon: parseFloat(d.lon) }))
      .filter(d => d.coord_status === 'đã xác minh' && isFinite(d.lat) && isFinite(d.lon));
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); return res.end(JSON.stringify(list));
  }
  const rel = req.url.split('?')[0] === '/' ? '/index.html' : decodeURIComponent(req.url.split('?')[0]);
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
}).listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
