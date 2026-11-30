const crypto = require('crypto');

function parseCsv(t) { // hỗ trợ trường có dấu ngoặc kép
  t = t.replace(/^﻿/, '');
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"' && t[i+1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; } else cur += c; }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [h, ...r] = rows; return r.filter(x => x.length === h.length).map(x => Object.fromEntries(h.map((k, i) => [k.trim(), x[i]])));
}

// Bỏ dấu tiếng Việt, hạ chữ thường: "Chùa Âng" -> "chua ang" (dùng cho tìm kiếm và slug).
function fold(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
}
function slugify(s) { return fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }

// Khoảng cách đường tròn lớn giữa hai điểm (km) theo công thức Haversine; bán kính Trái Đất 6371 km.
function haversineKm(lat1, lon1, lat2, lon2) {
  const rad = d => d * Math.PI / 180, dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}
// Tên xã/phường không kèm tiền tố: "Phường Trà Vinh" -> "tra vinh" (dùng để đối chiếu với địa chỉ).
function bareWard(w) { return fold(w).replace(/^(phuong|xa|thi tran|p\.?|x\.?)\s+/, '').trim(); }

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return 'scrypt$' + salt + '$' + crypto.scryptSync(pw, salt, 64).toString('hex');
}
function verifyPassword(pw, stored) {
  const [alg, salt, hash] = String(stored).split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const a = Buffer.from(hash, 'hex'), b = crypto.scryptSync(pw, salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
module.exports = { parseCsv, fold, slugify, haversineKm, bareWard, hashPassword, verifyPassword };
