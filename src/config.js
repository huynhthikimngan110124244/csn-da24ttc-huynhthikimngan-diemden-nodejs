// Đọc cấu hình từ biến môi trường; nếu có file .env ở thư mục gốc thì nạp thêm (không cần thư viện).
const fs = require('fs'), path = require('path');
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
// Kiểm tra cấu hình kết nối cơ sở dữ liệu.
if (!process.env.DATABASE_URL) {
    throw new Error(
        'Chưa cấu hình DATABASE_URL trong file .env.'
    );
}
// Kiểm tra cấu hình mật khẩu quản trị
if (!process.env.ADMIN_PASSWORD) {
    throw new Error(
        'Chưa cấu hình ADMIN_PASSWORD trong file .env.'
    );
}
module.exports = {
  port: Number(process.env.PORT) || 3000,
      databaseUrl: process.env.DATABASE_URL,
  adminEmail: process.env.ADMIN_EMAIL || 'admin@diemden.local',
  adminPassword: process.env.ADMIN_PASSWORD,
  // Khung tọa độ của địa bàn (tỉnh Vĩnh Long sau sáp nhập, gồm Trà Vinh, Bến Tre, Vĩnh Long cũ).
  // Tọa độ nằm ngoài khung bị từ chối để bắt lỗi nhập sai/nhập ngược vĩ độ - kinh độ.
  regionBounds: { latMin: 9.40, latMax: 10.50, lonMin: 105.50, lonMax: 107.00 },
  defaultProvince: 'Vĩnh Long',
  uploadDir: path.join(__dirname, '..', 'uploads'),
};
