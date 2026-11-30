// Kiểm thử công thức Haversine và hàm đối chiếu xã/phường (chạy: npm test).
const test = require('node:test'), assert = require('node:assert');
const { haversineKm, bareWard, fold } = require('../src/util');

test('khoảng cách giữa hai điểm trùng nhau bằng 0', () => assert.strictEqual(haversineKm(9.9347, 106.3453, 9.9347, 106.3453), 0));
test('đối xứng: d(A,B) = d(B,A)', () => assert.ok(Math.abs(haversineKm(9.9347, 106.3453, 10.2433, 106.3756) - haversineKm(10.2433, 106.3756, 9.9347, 106.3453)) < 1e-9));
test('1 độ vĩ tuyến xấp xỉ 111,19 km', () => assert.ok(Math.abs(haversineKm(10, 106, 11, 106) - 111.19) < 0.05));
test('1 độ kinh tuyến ở vĩ độ 10° xấp xỉ 109,5 km', () => assert.ok(Math.abs(haversineKm(10, 106, 10, 107) - 111.19 * Math.cos(10 * Math.PI / 180)) < 0.2));
test('Hà Nội - TP.HCM xấp xỉ 1.137 km (đường chim bay)', () => { const d = haversineKm(21.0285, 105.8542, 10.8231, 106.6297); assert.ok(d > 1120 && d < 1150, String(d)); });
test('bỏ tiền tố xã/phường', () => { assert.strictEqual(bareWard('Phường Trà Vinh'), 'tra vinh'); assert.strictEqual(bareWard('Xã Long Đức'), 'long duc'); assert.strictEqual(bareWard('Thị trấn Càng Long'), 'cang long'); });
test('địa chỉ có nhắc tới phường', () => assert.ok(fold('Số 1 Phạm Ngũ Lão, Phường Trà Vinh').includes(bareWard('Phường Trà Vinh'))));
