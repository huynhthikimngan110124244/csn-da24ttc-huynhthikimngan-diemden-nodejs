// Khung nhìn ban đầu quanh thành phố Trà Vinh (chỉ để đặt khung nhìn, KHÔNG phải dữ liệu điểm đến).
const VIEW_CENTER = [9.9347, 106.3453];
const map = L.map('map').setView(VIEW_CENTER, 10);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(map);

// Marker của điểm đến luôn lấy từ máy chủ/CSDL (không gắn cứng trong JavaScript).
fetch('/api/destinations').then(r => r.json()).then(list => {
  list.forEach(d => {
    const m = L.marker([d.lat, d.lon]).addTo(map);
    const b = document.createElement('b'); b.textContent = d.name; // textContent để tránh XSS
    const div = document.createElement('div'); div.append(b, document.createElement('br'), d.category);
    m.bindPopup(div);
  });
  document.getElementById('info').textContent = list.length + ' điểm đã công bố trên bản đồ';
}).catch(() => { document.getElementById('info').textContent = 'không tải được dữ liệu'; });

// Thử nghiệm tương tác chọn vị trí (nền cho chức năng quản trị ở tuần 2): bấm lên bản đồ để xem vĩ độ/kinh độ.
let picker = null;
map.on('click', e => {
  const lat = e.latlng.lat.toFixed(6), lon = e.latlng.lng.toFixed(6);
  if (picker) picker.setLatLng(e.latlng); else picker = L.marker(e.latlng).addTo(map);
  picker.bindPopup('Vĩ độ: ' + lat + '<br>Kinh độ: ' + lon).openPopup();
});
