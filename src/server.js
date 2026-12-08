// Máy chủ Node.js (http thuần + pg): API công khai cho bản đồ, API quản trị để số hóa dữ liệu điểm đến.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const config = require('./config');
const db = require('./db');
const { fold, slugify, hashPassword, verifyPassword, haversineKm, bareWard } = require('./util');

const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.map': 'application/json' };
const STATUSES = ['draft', 'published', 'archived'];
const MAX_JSON = 7 * 1024 * 1024, MAX_IMAGE = 4 * 1024 * 1024;

class HttpError extends Error { constructor(status, message, details) { super(message); this.status = status; this.details = details; } }
const bad = (msg, details) => new HttpError(400, msg, details);

// ---------- phiên đăng nhập (trong bộ nhớ) ----------
const sessions = new Map(); // token -> { user, exp }
const SESSION_MS = 8 * 3600 * 1000;
const fails = new Map();    // ip -> { n, until }

function getSession(req) {
  const m = /(?:^|;\s*)sid=([a-f0-9]{48})/.exec(req.headers.cookie || '');
  const s = m && sessions.get(m[1]);
  if (!s) return null;
  if (s.exp < Date.now()) { sessions.delete(m[1]); return null; }
  return { token: m[1], user: s.user };
}
function requireAdmin(req) {
  const s = getSession(req);
  if (!s) throw new HttpError(401, 'Chưa đăng nhập hoặc phiên đã hết hạn.');
  if (s.user.role !== 'admin') throw new HttpError(403, 'Chỉ quản trị viên được thực hiện thao tác này.');
  if (req.method !== 'GET' && req.headers['x-requested-with'] !== 'fetch') throw new HttpError(403, 'Yêu cầu không hợp lệ.');
  return s.user;
}

// ---------- tiện ích ----------
function send(res, status, body, headers = {}) {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(data);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > MAX_JSON) { reject(new HttpError(413, 'Dữ liệu gửi lên quá lớn.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (!size) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(bad('Dữ liệu JSON không hợp lệ.')); }
    });
    req.on('error', reject);
  });
}
const str = (v, max) => { if (v === undefined || v === null) return null; const s = String(v).trim(); if (!s) return null; if (s.length > max) throw bad(`Giá trị quá dài (tối đa ${max} ký tự).`); return s; };
const num = (v, name) => { if (v === undefined || v === null || v === '') return null; const n = Number(v); if (!isFinite(n)) throw bad(`${name} phải là số.`); return n; };

async function uniqueSlug(name, ignoreId = 0) {
  const base = slugify(name) || 'diem-den';
  let slug = base, i = 2;
  while ((await db.query('SELECT 1 FROM destinations WHERE slug=$1 AND id<>$2', [slug, ignoreId])).rowCount) slug = base + '-' + i++;
  return slug;
}

// ---------- điểm đến ----------
const DEST_SELECT = `
    SELECT
        d.id, d.name, d.slug, d.short_desc,
        d.description, d.address, d.area_id,

        CASE
            WHEN a.level = 'ward' THEN a.name
            ELSE NULL
        END AS ward,

        CASE
            WHEN a.level = 'province' THEN a.name
            WHEN a.level = 'ward' THEN p.name
            ELSE NULL
        END AS province,

        d.latitude::float8 AS lat,
        d.longitude::float8 AS lon,
        d.status, d.category_id,
        c.name AS category,
        d.opening_hours,
        d.ticket_price::float8 AS ticket_price,
        d.price_note, d.visit_duration_min,
        d.phone, d.website, d.social_url,
        d.updated_at,

        (SELECT file_path
         FROM destination_images i
         WHERE i.destination_id = d.id
         ORDER BY is_cover DESC, sort_order, id
         LIMIT 1) AS cover,

        (SELECT count(*)
         FROM destination_images i
         WHERE i.destination_id = d.id)::int AS image_count,

        (SELECT count(*)
         FROM data_sources s
         WHERE s.destination_id = d.id)::int AS source_count

    FROM destinations d
    JOIN categories c ON c.id = d.category_id
    LEFT JOIN areas a ON a.id = d.area_id
    LEFT JOIN areas p ON p.id = a.parent_id
`;

function matches(d, q) {
  if (!q) return true;
  // Mỗi từ khóa phải khớp phần đầu của một từ (không phân biệt hoa thường, bỏ dấu): "chua ang" không khớp "Chùa Hang".
  const words = fold([d.name, d.address, d.category, d.short_desc].filter(Boolean).join(' ')).split(/[^a-z0-9]+/).filter(Boolean);
  return fold(q).split(/[^a-z0-9]+/).filter(Boolean).every(k => words.some(w => w.startsWith(k)));
}

async function loadDetail(id, publicOnly) {
  const r = await db.query(DEST_SELECT + ' WHERE d.id=$1' + (publicOnly ? " AND d.status='published'" : ''), [id]);
  if (!r.rowCount) throw new HttpError(404, 'Không tìm thấy điểm đến.');
  const d = r.rows[0];
  d.images = (await db.query('SELECT id,file_path,caption,image_source,is_cover FROM destination_images WHERE destination_id=$1 ORDER BY is_cover DESC, sort_order, id', [id])).rows;
  d.sources = (await db.query("SELECT id,source_name,source_url,to_char(retrieved_at,'YYYY-MM-DD') AS retrieved_at,note FROM data_sources WHERE destination_id=$1 ORDER BY id", [id])).rows;
  d.services = (await db.query('SELECT s.name FROM destination_services ds JOIN services s ON s.id=ds.service_id WHERE ds.destination_id=$1 AND s.status=\'active\' ORDER BY s.name', [id])).rows.map(r => r.name);
  return d;
}

function parseDestination(b) {
  const o = {
    name: str(b.name, 200), category_id: num(b.category_id, 'Loại hình'),
    short_desc: str(b.short_desc, 300), description: str(b.description, 20000), address: str(b.address, 300), area_id: num(b.area_id, 'Đơn vị hành chính'),
    lat: num(b.lat, 'Vĩ độ'), lon: num(b.lon, 'Kinh độ'),
    status: b.status || 'draft',
    opening_hours: str(b.opening_hours, 200), ticket_price: num(b.ticket_price, 'Giá vé'), price_note: str(b.price_note, 200),
    visit_duration_min: num(b.visit_duration_min, 'Thời gian tham quan'), phone: str(b.phone, 30), website: str(b.website, 300), social_url: str(b.social_url, 300),
  };
  const errs = [];
  if (!o.name) errs.push('Tên điểm đến là bắt buộc.');
  if (!o.category_id) errs.push('Loại hình là bắt buộc.');
  if (o.area_id !== null) {
    if (!Number.isInteger(o.area_id) || o.area_id <= 0) {
        errs.push('Đơn vị hành chính không hợp lệ.');
    }
}
  if (!STATUSES.includes(o.status)) errs.push('Trạng thái không hợp lệ.');
  if ((o.lat === null) !== (o.lon === null)) errs.push('Phải nhập đủ cả vĩ độ và kinh độ (hoặc để trống cả hai).');
  const B = config.regionBounds, inside = (la, lo) => la >= B.latMin && la <= B.latMax && lo >= B.lonMin && lo <= B.lonMax;
  const swapped = o.lat !== null && o.lon !== null && !inside(o.lat, o.lon) && inside(o.lon, o.lat);
  if (swapped) errs.push('Vĩ độ và kinh độ có vẻ bị nhập ngược. Việt Nam: vĩ độ khoảng 9-10, kinh độ khoảng 106.');
  if (!swapped && o.lat !== null && (o.lat < -90 || o.lat > 90)) errs.push('Vĩ độ phải trong khoảng -90 đến 90.');
  if (!swapped && o.lon !== null && (o.lon < -180 || o.lon > 180)) errs.push('Kinh độ phải trong khoảng -180 đến 180.');
  if (!swapped && o.lat !== null && o.lon !== null && !inside(o.lat, o.lon)) errs.push(`Tọa độ nằm ngoài địa bàn (${config.defaultProvince}): vĩ độ phải từ ${B.latMin} đến ${B.latMax}, kinh độ từ ${B.lonMin} đến ${B.lonMax}.`);
  if (o.address && o.address.length < 8) errs.push('Địa chỉ quá ngắn, hãy ghi rõ số nhà/khóm/ấp, xã/phường.');
  if (o.ticket_price !== null && o.ticket_price < 0) errs.push('Giá vé không được âm.');
  if (o.visit_duration_min !== null) {
    if (o.visit_duration_min <= 0 || !Number.isInteger(o.visit_duration_min)) {
        errs.push('Thời gian tham quan phải là số phút nguyên lớn hơn 0.');
    }
}
  for (const k of ['website', 'social_url']) if (o[k] && !/^https?:\/\//i.test(o[k])) errs.push(`${k === 'website' ? 'Website' : 'Liên kết mạng xã hội'} phải bắt đầu bằng http:// hoặc https://.`);
  if (errs.length) throw bad(errs[0], errs);
  return o;
}

// Kiểm tra các điều kiện công bố điểm đến.
function publishErrors(o, imageCount, sourceCount) {
    const danhSachLoi = [];
    if (!o.description) {
        danhSachLoi.push('thiếu mô tả');
    }
    if (!o.address) {
        danhSachLoi.push('thiếu địa chỉ');
    }
    if (o.area_id === null) {
        danhSachLoi.push('chưa xác định đơn vị hành chính');
    } else {
        if (!o.ward) {
            danhSachLoi.push('thiếu xã/phường');
        }
        if (!o.province) {
            danhSachLoi.push('thiếu tỉnh');
        }
    }
    if (o.lat === null || o.lon === null) {
        danhSachLoi.push('thiếu tọa độ');
    }
    if (imageCount < 1) {
        danhSachLoi.push('cần ít nhất 1 ảnh (có ghi nguồn ảnh)');
    }
    if (sourceCount < 1) {
        danhSachLoi.push('cần ít nhất 1 nguồn dữ liệu');
    }
    return danhSachLoi;
}
// Cảnh báo khi địa chỉ không khớp với đơn vị hành chính.
function addressWarnings(o) {
    const danhSachCanhBao = [];
    if (o.address && o.ward) {
        const diaChi = fold(o.address);
        const tenXaPhuong = bareWard(o.ward);

        if (!diaChi.includes(tenXaPhuong)) {
            danhSachCanhBao.push(
                'Địa chỉ chưa nhắc tới "' + o.ward +
                '". Hãy kiểm tra địa chỉ và xã/phường có khớp nhau không.'
            );
        }
    }
    return danhSachCanhBao;
}
async function assertCategoryUsable(categoryId, existingCategoryId) {
  const r = await db.query('SELECT status FROM categories WHERE id=$1', [categoryId]);
  if (!r.rowCount) throw bad('Loại hình không tồn tại.');
  if (r.rows[0].status !== 'active' && Number(categoryId) !== Number(existingCategoryId)) throw bad('Loại hình này đang bị khóa, không thể gán cho điểm đến.');
}

// Kiểm tra đơn vị hành chính của điểm đến.
async function checkDestinationArea(areaId) {
    if (areaId === null) {
        return {
            ward: null,
            province: null
        };
    }
    const ketQua = await db.query(
        `SELECT
            areas.name,
            areas.level,
            parent.name AS province_name
         FROM areas
         LEFT JOIN areas AS parent
            ON parent.id = areas.parent_id
         WHERE areas.id = $1`,
        [areaId]
    );
    if (ketQua.rowCount === 0) {
        throw bad('Đơn vị hành chính không tồn tại.');
    }
    const donViHanhChinh = ketQua.rows[0];
    if (donViHanhChinh.level === 'ward') {
        return {
            ward: donViHanhChinh.name,
            province: donViHanhChinh.province_name
        };
    }
    if (donViHanhChinh.level === 'province') {
        return {
            ward: null,
            province: donViHanhChinh.name
        };
    }
    throw bad('Cấp đơn vị hành chính không hợp lệ.');
}

// ---------- ảnh ----------
function sniffImage(buf) {
  if (buf.length > 3 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf.length > 2 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

// ---------- định tuyến ----------
const routes = [];
const route = (method, pattern, handler) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), handler });

// Công khai
route('GET', '/api/categories', async () => (await db.query(
  `SELECT c.id, c.name, c.slug, count(d.id) FILTER (WHERE d.status='published')::int AS published_count
   FROM categories c LEFT JOIN destinations d ON d.category_id=c.id WHERE c.status='active' GROUP BY c.id ORDER BY c.name`)).rows);
// Công khai: lấy danh sách khu vực.
route('GET', '/api/areas', async function(req) {
    const ketQua = await db.query(`
        SELECT
            id,
            name
        FROM areas
        WHERE level = 'ward'
        ORDER BY name
    `);
    return ketQua.rows;
});
// Công khai: lấy và lọc danh sách điểm đến.
route('GET', '/api/destinations', async function(req, res, p, url) {
    // Lấy từ khóa tìm kiếm.
    const tuKhoa = url.searchParams.get('q') || '';
    // Lấy mã loại hình.
    const maLoaiHinh = Number(
        url.searchParams.get('category')
    ) || null;
    // Lấy mã khu vực.
    const maKhuVuc = Number(
        url.searchParams.get('area')
    ) || null;
    // Lấy mức giá: free = miễn phí, paid = có thu phí.
    // Điểm chưa có thông tin giá vé (NULL) không thuộc nhóm nào.
    const mucGia = url.searchParams.get('price');
    // Các điều kiện bắt buộc.
    const dieuKien = [
        "d.status = 'published'",
        "d.latitude IS NOT NULL"
    ];
    // Danh sách tham số truyền vào câu SQL.
    const thamSo = [];
    // Lọc theo loại hình.
    if (maLoaiHinh !== null) {
        thamSo.push(maLoaiHinh);
        dieuKien.push(
            'd.category_id = $' + thamSo.length
        );
    }
    // Lọc theo khu vực.
    if (maKhuVuc !== null) {
        thamSo.push(maKhuVuc);
        dieuKien.push(
            'd.area_id = $' + thamSo.length
        );
    }
    // Lọc theo mức giá vé.
    if (mucGia === 'free') {
        dieuKien.push('d.ticket_price = 0');
    } else if (mucGia === 'paid') {
        dieuKien.push('d.ticket_price > 0');
    }
    // Tạo câu truy vấn SQL.
    const cauTruyVan = DEST_SELECT +
        ' WHERE ' + dieuKien.join(' AND ') +
        ' ORDER BY d.name';
    // Truy vấn cơ sở dữ liệu.
    const ketQua = await db.query(
        cauTruyVan,
        thamSo
    );
    // Lọc theo từ khóa tìm kiếm.
    const danhSachDiemDen = ketQua.rows.filter(
        function(diemDen) {
            return matches(diemDen, tuKhoa);
        }
    );
    // Loại bỏ mô tả chi tiết khỏi danh sách.
    return danhSachDiemDen.map(function(diemDen) {
        const { description, ...thongTin } = diemDen;
        return thongTin;
    });
});
route('GET', '/api/destinations/:id', (req, res, p) => loadDetail(Number(p.id), true));

// Điểm đến lân cận: khoảng cách Haversine từ điểm đang xem tới các điểm đã công bố khác, trong bán kính (km), gần nhất trước.
route('GET', '/api/destinations/:id/nearby', async (req, res, p, url) => {
  const id = Number(p.id), radius = Math.min(Math.max(Number(url.searchParams.get('radius')) || 5, 0.5), 50);
  const me = await loadDetail(id, true);
  if (me.lat == null) return { radius, items: [] };
  const rows = (await db.query(DEST_SELECT + " WHERE d.status='published' AND d.latitude IS NOT NULL AND d.id<>$1", [id])).rows;
  const items = rows.map(({ description, ...d }) => ({ ...d, distance_km: Math.round(haversineKm(me.lat, me.lon, d.lat, d.lon) * 100) / 100 }))
    .filter(d => d.distance_km <= radius).sort((a, b) => a.distance_km - b.distance_km).slice(0, 30);
  return { radius, items };
});

// Đăng ký tài khoản
route('POST', '/api/auth/register', async function(req, res) {
// Kiểm tra yêu cầu
if (req.headers['x-requested-with'] !== 'fetch') {
    throw new HttpError(403, 'Yêu cầu không hợp lệ.');
}
// Nhận dữ liệu từ form đăng ký
const b = await readBody(req);

// Lấy thông tin người dùng
const hoTen = String(b.full_name || '').trim();
const email = String(b.email || '').trim().toLowerCase();
const matKhau = String(b.password || '');
// Kiểm tra họ tên
if (hoTen.length == 0 || hoTen.length > 100) {
    throw bad('Họ tên không hợp lệ.');
}
// Kiểm tra email
const kiemTraEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

if (!kiemTraEmail.test(email) || email.length > 150) {
    throw bad('Email không hợp lệ.');
}
// Kiểm tra mật khẩu
if (matKhau.length < 8 || matKhau.length > 128) {
    throw bad('Mật khẩu phải từ 8 đến 128 ký tự.');
}
// Kiểm tra email đã tồn tại
const ketQua = await db.query(
    'SELECT id FROM users WHERE email = $1',
    [email]
);

if (ketQua.rowCount > 0) {
    throw new HttpError(409, 'Email đã được đăng ký.');
}
// Băm mật khẩu
const matKhauBam = hashPassword(matKhau);
// Lưu tài khoản vào cơ sở dữ liệu
try {
    await db.query(
        "INSERT INTO users (email, password_hash, full_name, role, status) VALUES ($1, $2, $3, 'user', 'active')",
        [email, matKhauBam, hoTen]
    );
} catch (loi) {
    if (loi.code === '23505') {
        throw new HttpError(409, 'Email đã được đăng ký.');
    }
    throw loi;
}
// Trả kết quả đăng ký
return {
    ok: true,
    message: 'Đăng ký tài khoản thành công!'
};
});
// Đăng nhập
route('POST', '/api/auth/login', async (req, res) => {
  const ip = req.socket.remoteAddress, f = fails.get(ip);
  if (f && f.n >= 5 && f.until > Date.now()) throw new HttpError(429, 'Đăng nhập sai quá nhiều lần, vui lòng thử lại sau vài phút.');
  if (req.headers['x-requested-with'] !== 'fetch') throw new HttpError(403, 'Yêu cầu không hợp lệ.');
  const b = await readBody(req);
  const r = await db.query('SELECT id,email,full_name,role,status,password_hash FROM users WHERE email=$1', [String(b.email || '').trim().toLowerCase()]);
  const u = r.rows[0];
  if (!u || u.status !== 'active' || !verifyPassword(String(b.password || ''), u.password_hash)) {
    const n = (f && f.until > Date.now() ? f.n : 0) + 1; fails.set(ip, { n, until: Date.now() + 10 * 60 * 1000 });
    throw new HttpError(401, 'Email hoặc mật khẩu không đúng.');
  }
  fails.delete(ip);
  const token = crypto.randomBytes(24).toString('hex');
  const user = { id: u.id, email: u.email, full_name: u.full_name, role: u.role };
  sessions.set(token, { user, exp: Date.now() + SESSION_MS });
  res.setHeader('Set-Cookie', `sid=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MS / 1000}`);
  return user;
});
route('POST', '/api/auth/logout', async (req, res) => {
  const s = getSession(req); if (s) sessions.delete(s.token);
  res.setHeader('Set-Cookie', 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  return { ok: true };
});
route('GET', '/api/auth/me', async (req) => { const s = getSession(req); if (!s) throw new HttpError(401, 'Chưa đăng nhập.'); return s.user; });
// ==================== ĐIỂM ĐẾN YÊU THÍCH ====================

// Lấy danh sách điểm đến yêu thích của người dùng.
route('GET', '/api/favorites', async function(req) {

    // Kiểm tra phiên đăng nhập.
    const phienDangNhap = getSession(req);

    if (!phienDangNhap) {
        throw new HttpError(401, 'Vui lòng đăng nhập.');
    }

    // Lấy mã người dùng đang đăng nhập.
    const maNguoiDung = phienDangNhap.user.id;

    // Truy vấn danh sách điểm đến yêu thích.
    const ketQua = await db.query(`
        SELECT
            destinations.id,
            destinations.name,
            destinations.address,
            destinations.latitude,
            destinations.longitude,
            categories.name AS category_name,
            favorites.created_at
        FROM favorites
        INNER JOIN destinations
            ON favorites.destination_id = destinations.id
        LEFT JOIN categories
            ON destinations.category_id = categories.id
        WHERE favorites.user_id = $1
            AND destinations.status = 'published'
        ORDER BY favorites.created_at DESC
    `, [maNguoiDung]);

    return ketQua.rows;
});
// Thêm điểm đến vào danh sách yêu thích.
route('POST', '/api/favorites', async function(req) {

    // Kiểm tra phiên đăng nhập.
    const phienDangNhap = getSession(req);

    if (!phienDangNhap) {
        throw new HttpError(401, 'Vui lòng đăng nhập.');
    }

    // Kiểm tra yêu cầu gửi từ giao diện.
    if (req.headers['x-requested-with'] !== 'fetch') {
        throw new HttpError(403, 'Yêu cầu không hợp lệ.');
    }

    // Nhận dữ liệu từ giao diện.
    const duLieu = await readBody(req);

    // Lấy mã người dùng và mã điểm đến.
    const maNguoiDung = phienDangNhap.user.id;
    const maDiemDen = Number(duLieu?.destination_id);

    // Kiểm tra mã điểm đến.
    if (!Number.isInteger(maDiemDen) ||
        maDiemDen <= 0 ||
        maDiemDen > 2147483647) {
        throw bad('Mã điểm đến không hợp lệ.');
    }

    // Kiểm tra điểm đến có tồn tại và đã công bố.
    const diemDen = await db.query(`
        SELECT id
        FROM destinations
        WHERE id = $1
            AND status = 'published'
    `, [maDiemDen]);

    if (diemDen.rowCount === 0) {
        throw new HttpError(
            404,
            'Không tìm thấy điểm đến đã công bố.'
        );
    }

    // Lưu điểm đến vào danh sách yêu thích.
    const ketQua = await db.query(`
        INSERT INTO favorites (
            user_id,
            destination_id
        )
        VALUES ($1, $2)
        ON CONFLICT (user_id, destination_id)
        DO NOTHING
    `, [maNguoiDung, maDiemDen]);

    // Kiểm tra điểm đến đã được yêu thích trước đó.
    if (ketQua.rowCount === 0) {
        return {
            ok: true,
            message: 'Điểm đến đã có trong danh sách yêu thích.'
        };
    }

    // Trả về kết quả thành công.
    return {
        ok: true,
        message: 'Đã thêm điểm đến vào danh sách yêu thích.'
    };
});
// Xóa điểm đến khỏi danh sách yêu thích.
route('DELETE', '/api/favorites', async function(req) {

    // Kiểm tra phiên đăng nhập.
    const phienDangNhap = getSession(req);

    if (!phienDangNhap) {
        throw new HttpError(401, 'Vui lòng đăng nhập.');
    }

    // Kiểm tra yêu cầu gửi từ giao diện.
    if (req.headers['x-requested-with'] !== 'fetch') {
        throw new HttpError(403, 'Yêu cầu không hợp lệ.');
    }

    // Lấy mã người dùng đang đăng nhập.
    const maNguoiDung = phienDangNhap.user.id;

    // Đọc dữ liệu được gửi lên.
    const duLieu = await readBody(req);

    const maDiemDen = Number(duLieu.destination_id);

    // Kiểm tra mã điểm đến.
    if (!Number.isInteger(maDiemDen) || maDiemDen <= 0) {
        throw new HttpError(400, 'Mã điểm đến không hợp lệ.');
    }

    // Xóa điểm đến yêu thích của người dùng.
    await db.query(`
        DELETE FROM favorites
        WHERE user_id = $1
        AND destination_id = $2
    `, [maNguoiDung, maDiemDen]);

    return {
        ok: true,
        message: 'Đã xóa điểm đến yêu thích.'
    };
});
// Quản trị: danh sách đơn vị hành chính.
route('GET', '/api/admin/areas', async function(req) {
    requireAdmin(req);
    const ketQua = await db.query(`
        SELECT
            areas.id,
            areas.name,
            areas.level,
            areas.parent_id,
            parent.name AS province_name
        FROM areas
        LEFT JOIN areas AS parent
            ON parent.id = areas.parent_id
        ORDER BY
            CASE
                WHEN areas.level = 'province' THEN 1
                ELSE 2
            END,
            areas.name
    `);
    return ketQua.rows;
});
// Quản trị: thống kê + điểm đến
route('GET', '/api/admin/stats', async function(req) {
    requireAdmin(req);
    const ketQua = await db.query(`
        SELECT
            count(*)::int AS total,
            count(*) FILTER (
                WHERE status = 'published'
            )::int AS published,
            count(*) FILTER (
                WHERE status = 'draft'
            )::int AS draft,
            count(*) FILTER (
                WHERE status = 'archived'
            )::int AS archived,
            count(*) FILTER (
                WHERE latitude IS NOT NULL
                AND longitude IS NOT NULL
            )::int AS with_coords
        FROM destinations
    `);
    return ketQua.rows[0];
});
route('GET', '/api/admin/destinations', async (req, res, p, url) => {
  requireAdmin(req);
  const q = url.searchParams.get('q') || '', cat = Number(url.searchParams.get('category')) || null, st = url.searchParams.get('status');
  const where = [], args = [];
  if (cat) { args.push(cat); where.push('d.category_id=$' + args.length); }
  if (STATUSES.includes(st)) { args.push(st); where.push('d.status=$' + args.length); }
  const rows = (await db.query(DEST_SELECT + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY d.id', args)).rows;
  return rows.filter(d => matches(d, q)).map(({ description, ...d }) => d);
});
route('GET', '/api/admin/destinations/:id', async (req, res, p) => { requireAdmin(req); return loadDetail(Number(p.id), false); });

// Thêm điểm đến mới.
route('POST', '/api/admin/destinations', async function(req) {
    // Kiểm tra quyền quản trị.
    const nguoiDung = requireAdmin(req);

    // Tiếp nhận và kiểm tra dữ liệu.
    const o = parseDestination(await readBody(req));

    // Kiểm tra loại hình điểm đến.
    await assertCategoryUsable(o.category_id);

    // Kiểm tra đơn vị hành chính.
    const donViHanhChinh = await checkDestinationArea(o.area_id);

    o.ward = donViHanhChinh.ward;
    o.province = donViHanhChinh.province;

    // Điểm đến mới chưa có hình ảnh và nguồn dữ liệu.
    if (o.status === 'published') {
        const danhSachLoi = publishErrors(o, 0, 0);

        throw bad(
            'Chưa thể công bố: ' +
            danhSachLoi.join(', ') +
            '. Hãy lưu ở trạng thái nháp, bổ sung ảnh và nguồn rồi công bố sau.',
            danhSachLoi
        );
    }

    // Thêm điểm đến vào cơ sở dữ liệu.
    const ketQua = await db.query(
        `INSERT INTO destinations (
            category_id,
            created_by,
            name,
            slug,
            short_desc,
            description,
            address,
            area_id,
            latitude,
            longitude,
            status,
            opening_hours,
            ticket_price,
            price_note,
            visit_duration_min,
            phone,
            website,
            social_url
        )
        VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, $11, $12,
            $13, $14, $15, $16, $17, $18
        )
        RETURNING id`,
        [
            o.category_id,
            nguoiDung.id,
            o.name,
            await uniqueSlug(o.name),
            o.short_desc,
            o.description,
            o.address,
            o.area_id,
            o.lat,
            o.lon,
            o.status,
            o.opening_hours,
            o.ticket_price,
            o.price_note,
            o.visit_duration_min,
            o.phone,
            o.website,
            o.social_url
        ]
    );
    // Lấy thông tin điểm đến vừa thêm.
    const diemDen = await loadDetail(
        ketQua.rows[0].id,
        false
    );
    // Trả về thông tin và cảnh báo địa chỉ.
    diemDen.warnings = addressWarnings(o);

    return diemDen;
});
// Chỉnh sửa thông tin điểm đến.
route('PUT', '/api/admin/destinations/:id', async function(req, res, p) {
    // Kiểm tra quyền quản trị.
    requireAdmin(req);

    // Lấy ID điểm đến cần chỉnh sửa.
    const id = Number(p.id);

    // Lấy thông tin điểm đến hiện tại.
    const diemDenCu = await loadDetail(id, false);

    // Tiếp nhận và kiểm tra dữ liệu mới.
    const o = parseDestination(await readBody(req));

    // Kiểm tra loại hình điểm đến.
    await assertCategoryUsable(
        o.category_id,
        diemDenCu.category_id
    );

    // Kiểm tra đơn vị hành chính.
    const donViHanhChinh = await checkDestinationArea(o.area_id);

    o.ward = donViHanhChinh.ward;
    o.province = donViHanhChinh.province;

    // Kiểm tra điều kiện công bố.
    if (o.status === 'published') {
        const danhSachLoi = publishErrors(
            o,
            diemDenCu.image_count,
            diemDenCu.source_count
        );

        if (danhSachLoi.length > 0) {
            throw bad(
                'Chưa thể công bố: ' +
                danhSachLoi.join(', ') + '.',
                danhSachLoi
            );
        }
    }

    // Xác định slug của điểm đến.
    let slug = diemDenCu.slug;

    if (o.name !== diemDenCu.name) {
        slug = await uniqueSlug(o.name, id);
    }

    // Cập nhật thông tin trong cơ sở dữ liệu.
    await db.query(
        `UPDATE destinations SET
            category_id = $2,
            name = $3,
            slug = $4,
            short_desc = $5,
            description = $6,
            address = $7,
            area_id = $8,
            latitude = $9,
            longitude = $10,
            status = $11,
            opening_hours = $12,
            ticket_price = $13,
            price_note = $14,
            visit_duration_min = $15,
            phone = $16,
            website = $17,
            social_url = $18
        WHERE id = $1`,
        [
            id,
            o.category_id,
            o.name,
            slug,
            o.short_desc,
            o.description,
            o.address,
            o.area_id,
            o.lat,
            o.lon,
            o.status,
            o.opening_hours,
            o.ticket_price,
            o.price_note,
            o.visit_duration_min,
            o.phone,
            o.website,
            o.social_url
        ]
    );
    // Lấy thông tin điểm đến sau khi cập nhật.
    const diemDen = await loadDetail(id, false);
    // Bổ sung cảnh báo địa chỉ.
    diemDen.warnings = addressWarnings(o);
    return diemDen;
});
route('DELETE', '/api/admin/destinations/:id', async (req, res, p) => {
  requireAdmin(req); const id = Number(p.id);
  const files = (await db.query('SELECT file_path FROM destination_images WHERE destination_id=$1', [id])).rows;
  const r = await db.query('DELETE FROM destinations WHERE id=$1', [id]);
  if (!r.rowCount) throw new HttpError(404, 'Không tìm thấy điểm đến.');
  files.forEach(f => fs.unlink(path.join(config.uploadDir, path.basename(f.file_path)), () => {}));
  return { ok: true };
});

// Quản trị: ảnh
route('POST', '/api/admin/destinations/:id/images', async (req, res, p) => {
  requireAdmin(req); const id = Number(p.id);
  await loadDetail(id, false);
  const b = await readBody(req);
  const source = str(b.image_source, 300), caption = str(b.caption, 200);
  if (!source) throw bad('Nguồn/quyền sử dụng ảnh là bắt buộc (không dùng ảnh không rõ nguồn).');
  const m = /^data:image\/[a-z+.-]+;base64,(.+)$/s.exec(String(b.data || ''));
  if (!m) throw bad('Chưa chọn tệp ảnh.');
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length > MAX_IMAGE) throw bad('Ảnh quá lớn (tối đa 4 MB).');
  const ext = sniffImage(buf);
  if (!ext) throw bad('Chỉ chấp nhận ảnh PNG, JPG hoặc WEBP.');
  fs.mkdirSync(config.uploadDir, { recursive: true });
  const name = `${id}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(config.uploadDir, name), buf);
  const first = !(await db.query('SELECT 1 FROM destination_images WHERE destination_id=$1', [id])).rowCount;
  await db.query('INSERT INTO destination_images(destination_id,file_path,caption,image_source,is_cover) VALUES($1,$2,$3,$4,$5)', [id, '/uploads/' + name, caption, source, first]);
  return loadDetail(id, false);
});
route('PUT', '/api/admin/destinations/:id/images/:imgId/cover', async (req, res, p) => {
  requireAdmin(req); const id = Number(p.id);
  const r = await db.query('SELECT 1 FROM destination_images WHERE id=$1 AND destination_id=$2', [Number(p.imgId), id]);
  if (!r.rowCount) throw new HttpError(404, 'Không tìm thấy ảnh.');
  await db.query('UPDATE destination_images SET is_cover=(id=$1) WHERE destination_id=$2', [Number(p.imgId), id]);
  return loadDetail(id, false);
});
route('DELETE', '/api/admin/destinations/:id/images/:imgId', async (req, res, p) => {
  requireAdmin(req); const id = Number(p.id), d = await loadDetail(id, false);
  const img = d.images.find(i => i.id === Number(p.imgId));
  if (!img) throw new HttpError(404, 'Không tìm thấy ảnh.');
  if (d.status === 'published' && d.images.length <= 1) throw bad('Điểm đang công bố phải còn ít nhất 1 ảnh. Hãy thêm ảnh khác hoặc chuyển về nháp trước khi xóa.');
  await db.query('DELETE FROM destination_images WHERE id=$1', [img.id]);
  fs.unlink(path.join(config.uploadDir, path.basename(img.file_path)), () => {});
  if (img.is_cover) await db.query('UPDATE destination_images SET is_cover=true WHERE id=(SELECT id FROM destination_images WHERE destination_id=$1 ORDER BY sort_order,id LIMIT 1)', [id]);
  return loadDetail(id, false);
});

// Quản trị: nguồn dữ liệu
route('POST', '/api/admin/destinations/:id/sources', async (req, res, p) => {
  requireAdmin(req); const id = Number(p.id); await loadDetail(id, false);
  const b = await readBody(req), name = str(b.source_name, 150), url = str(b.source_url, 500), note = str(b.note, 2000), date = str(b.retrieved_at, 10);
  if (!name) throw bad('Tên nguồn là bắt buộc.');
  if (url && !/^https?:\/\//i.test(url)) throw bad('Đường dẫn nguồn phải bắt đầu bằng http:// hoặc https://.');
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw bad('Ngày truy cập phải có dạng YYYY-MM-DD.');
  await db.query('INSERT INTO data_sources(destination_id,source_name,source_url,retrieved_at,note) VALUES($1,$2,$3,$4,$5)', [id, name, url, date, note]);
  return loadDetail(id, false);
});
route('DELETE', '/api/admin/destinations/:id/sources/:sid', async (req, res, p) => {
  requireAdmin(req); const id = Number(p.id), d = await loadDetail(id, false);
  if (!d.sources.some(s => s.id === Number(p.sid))) throw new HttpError(404, 'Không tìm thấy nguồn.');
  if (d.status === 'published' && d.sources.length <= 1) throw bad('Điểm đang công bố phải còn ít nhất 1 nguồn dữ liệu. Hãy thêm nguồn khác hoặc chuyển về nháp trước khi xóa.');
  await db.query('DELETE FROM data_sources WHERE id=$1', [Number(p.sid)]);
  return loadDetail(id, false);
});

// Quản trị: danh mục
route('GET', '/api/admin/categories', async (req) => {
  requireAdmin(req);
  return (await db.query('SELECT c.id,c.name,c.slug,c.description,c.status,count(d.id)::int AS destination_count FROM categories c LEFT JOIN destinations d ON d.category_id=c.id GROUP BY c.id ORDER BY c.id')).rows;
});
// Tiếp nhận và kiểm tra thông tin danh mục.
function parseCategory(b) {
    const name = str(b.name, 80);
    const description = str(b.description, 2000);
    const status = b.status || 'active';

    // Kiểm tra tên danh mục.
    if (!name) {
        throw bad('Tên danh mục là bắt buộc.');
    }

    // Kiểm tra trạng thái danh mục.
    if (!['active', 'inactive'].includes(status)) {
        throw bad('Trạng thái không hợp lệ.');
    }

    return {
        name: name,
        description: description,
        status: status,
        slug: slugify(name)
    };
}
route('POST', '/api/admin/categories', async (req) => {
  requireAdmin(req); const c = parseCategory(await readBody(req));
  const r = await db.query('INSERT INTO categories(name,slug,description,status) VALUES($1,$2,$3,$4) RETURNING id', [c.name, c.slug, c.description, c.status]);
  return { id: r.rows[0].id, ...c };
});
route('PUT', '/api/admin/categories/:id', async (req, res, p) => {
  requireAdmin(req); const c = parseCategory(await readBody(req));
  const r = await db.query('UPDATE categories SET name=$2,slug=$3,description=$4,status=$5 WHERE id=$1', [Number(p.id), c.name, c.slug, c.description, c.status]);
  if (!r.rowCount) throw new HttpError(404, 'Không tìm thấy danh mục.');
  return { id: Number(p.id), ...c };
});
route('DELETE', '/api/admin/categories/:id', async (req, res, p) => {
  requireAdmin(req);
  const n = (await db.query('SELECT count(*)::int AS n FROM destinations WHERE category_id=$1', [Number(p.id)])).rows[0].n;
  if (n) throw new HttpError(409, `Danh mục đang có ${n} điểm đến nên không xóa được. Hãy chuyển sang "Khóa" để ngừng sử dụng.`);
  const r = await db.query('DELETE FROM categories WHERE id=$1', [Number(p.id)]);
  if (!r.rowCount) throw new HttpError(404, 'Không tìm thấy danh mục.');
  return { ok: true };
});

// ---------- tệp tĩnh ----------
function serveFile(res, root, rel, cache) {
  const file = path.normalize(path.join(root, rel));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { send(res, 404, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8' }); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', ...(cache ? { 'Cache-Control': 'public, max-age=86400' } : {}) });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const pathname = url.pathname;
    if (pathname.startsWith('/api/')) {
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = r.re.exec(pathname); if (!m) continue;
        const out = await r.handler(req, res, m.groups || {}, url);
        return send(res, 200, out);
      }
      throw new HttpError(404, 'Không tìm thấy API.');
    }
    if (pathname.startsWith('/uploads/')) return serveFile(res, config.uploadDir, decodeURIComponent(pathname.slice(9)), true);
    if (/^\/diem\/\d+$/.test(pathname)) return serveFile(res, PUBLIC, 'diem.html', false);
    // Mo trang dang nhap
    if (pathname === '/dang-nhap') {
        return serveFile(res, PUBLIC, 'tai-khoan.html', false);
    }
    // Mo trang dang ky
    if (pathname === '/dang-ky') {
        return serveFile(res, PUBLIC, 'tai-khoan.html', false);
    }
    // Mở trang danh sách điểm đến yêu thích.
    if (pathname === '/yeu-thich') {
        return serveFile(res, PUBLIC, 'yeu-thich.html', false);
    }
    // Kiểm tra quyền truy cập trang quản trị.
if (pathname === '/admin' || pathname === '/admin.html') {

    // Lấy phiên đăng nhập hiện tại.
    const phienDangNhap = getSession(req);

    // Chưa đăng nhập thì chuyển đến trang đăng nhập chung.
    if (!phienDangNhap) {
        res.writeHead(302, {
            Location: '/dang-nhap'
        });
        return res.end();
    }

    // Không phải quản trị viên thì chuyển về trang chủ.
    if (phienDangNhap.user.role !== 'admin') {
        res.writeHead(302, {
            Location: '/'
        });
        return res.end();
    }

    // Cho phép quản trị viên truy cập trang quản trị.
    return serveFile(res, PUBLIC, 'admin.html', false);
}

// Xác định tệp cần hiển thị.
const rel = pathname === '/'
    ? 'index.html'
    : decodeURIComponent(pathname.slice(1));

return serveFile(res, PUBLIC, rel, false);
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { error: e.message, details: e.details });
    if (e.code === '23505') return send(res, 409, { error: 'Giá trị bị trùng với bản ghi đã có (tên hoặc slug phải là duy nhất).' });
    if (e.code === '23514') return send(res, 400, { error: 'Dữ liệu vi phạm ràng buộc của CSDL: ' + (e.constraint || '') });
    if (e.code === '23503') return send(res, 409, { error: 'Dữ liệu đang được tham chiếu hoặc tham chiếu không tồn tại.' });
    console.error(e);
    send(res, 500, { error: 'Lỗi máy chủ.' });
  }
});

// Khởi động máy chủ và kiểm tra kết nối cơ sở dữ liệu.
server.listen(config.port, async function() {
    console.log('Website: http://localhost:' + config.port);

    console.log('Quản trị: http://localhost:' + config.port + '/admin');

    try {
        const ketQua = await db.query(
            'SELECT current_database() AS database_name'
        );

        console.log('Kết nối cơ sở dữ liệu thành công!');

        console.log(
            'Cơ sở dữ liệu: ' + ketQua.rows[0].database_name
        );

    } catch (loi) {
        console.error('CHƯA KẾT NỐI ĐƯỢC CƠ SỞ DỮ LIỆU!');

        console.error('Chi tiết lỗi: ' + loi.message);

        console.error('Hãy kiểm tra các nội dung sau:');
        console.error('1. PostgreSQL đã được khởi động chưa.');
        console.error('2. Thông tin kết nối trong file .env.');
        console.error('3. Cơ sở dữ liệu đã tồn tại chưa.');
    }
});
