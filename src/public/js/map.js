// Tâm hiển thị tham chiếu khu vực thành phố Trà Vinh (chỉ để đặt khung nhìn, KHÔNG phải dữ liệu điểm đến).
const VIEW_CENTER = [9.9347, 106.3453];
const map = L.map('map').setView(VIEW_CENTER, 10);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(map);

// Marker thử nghiệm để kiểm tra marker/popup hoạt động.
L.marker(VIEW_CENTER).addTo(map).bindPopup('Marker thử nghiệm (tâm khung nhìn) - chưa phải điểm đến.');

// Nạp các điểm đã xác minh tọa độ (hiện chưa có điểm nào).
fetch('/api/destinations').then(r => r.json()).then(list => {
  list.forEach(d => L.marker([d.lat, d.lon]).addTo(map).bindPopup('<b>' + d.name + '</b><br>' + d.category));
  document.getElementById('info').textContent = list.length + ' điểm đã xác minh tọa độ';
}).catch(() => { document.getElementById('info').textContent = 'không tải được dữ liệu'; });
