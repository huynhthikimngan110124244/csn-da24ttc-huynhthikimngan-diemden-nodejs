// Bản đồ công khai: toàn bộ điểm đến (marker, danh sách, tìm kiếm, lọc) lấy từ CSDL qua /api/destinations.
// Không có tọa độ nào được gắn cứng trong JavaScript; chỉ điểm đã công bố mới xuất hiện.
const VIEW_CENTER = [9.9347, 106.3453]; // chỉ đặt khung nhìn ban đầu quanh Trà Vinh
const map = L.map('map').setView(VIEW_CENTER, 10);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(map);

const layer = L.layerGroup().addTo(map);
const $ = id => document.getElementById(id);
const markers = new Map();
// Lưu thông tin vị trí người dùng
let viTriNguoiDung = null;
// Marker vị trí người dùng
let markerViTriNguoiDung = null;
// Vòng tròn thể hiện sai số định vị
let vongTronViTri = null;
// Trạng thái tìm kiếm gần người dùng
let dangTimGanToi = false;
// Vòng tròn bán kính tìm kiếm
let vongTronTimKiem = null;
// Lưu tuyến đường trên bản đồ
let tuyenDuong = null;
// Lưu điểm đến đang được chỉ đường
let diemDenDangChiDuong = null;
// Tìm kiếm địa điểm gần vị trí người dùng
function timGanToi() {
    if (!viTriNguoiDung) {
        alert('Vui lòng nhấn Vị trí của tôi trước.');
        return;
    }
    dangTimGanToi = true;
    const banKinh = Number(
        $('banKinhTimKiem').value
    );
    // Xóa vòng tròn tìm kiếm cũ
    if (vongTronTimKiem) {
        map.removeLayer(vongTronTimKiem);
    }
    // Vẽ vòng tròn bán kính tìm kiếm
    vongTronTimKiem = L.circle(
        viTriNguoiDung,
        {
            radius: banKinh * 1000,
            color: '#198754',
            fillColor: '#198754',
            fillOpacity: 0.08,
            dashArray: '6, 6'
        }
    ).addTo(map);
    vongTronTimKiem.bringToBack();
    // Hiển thị toàn bộ phạm vi tìm kiếm
    map.fitBounds(
        vongTronTimKiem.getBounds()
    );
    // Hiển thị nút hủy
    $('nutHuyTimKiem').classList.remove('d-none');
    // Tải lại danh sách địa điểm
    load(false);
}
// Hủy chế độ tìm kiếm gần người dùng
function huyTimGanToi() {
    dangTimGanToi = false;
    if (vongTronTimKiem) {
        map.removeLayer(vongTronTimKiem);
        vongTronTimKiem = null;
    }
    $('nutHuyTimKiem').classList.add('d-none');
    load(true);
}
// Xác định vị trí hiện tại của người dùng
function xacDinhViTri() {
    if (!navigator.geolocation) {
        alert('Trình duyệt không hỗ trợ định vị.');
        return;
    }
    const nutViTri = $('nutViTri');
    nutViTri.disabled = true;
    nutViTri.textContent = 'Đang định vị...';
    navigator.geolocation.getCurrentPosition(
        function(ketQua) {
            const viDo = ketQua.coords.latitude;
            const kinhDo = ketQua.coords.longitude;
            const doChinhXac = ketQua.coords.accuracy;
            viTriNguoiDung = [viDo, kinhDo];
            // Xóa vị trí cũ nếu đã định vị trước đó
            if (markerViTriNguoiDung) {
                map.removeLayer(markerViTriNguoiDung);
            }
            if (vongTronViTri) {
                map.removeLayer(vongTronViTri);
            }
            // Tạo chấm tròn xanh
            markerViTriNguoiDung = L.circleMarker(
                viTriNguoiDung,
                {
                    radius: 9,
                    color: '#ffffff',
                    weight: 3,
                    fillColor: '#4285f4',
                    fillOpacity: 1
                }
            ).addTo(map);
            markerViTriNguoiDung.bindPopup(
                'Vị trí của bạn'
            );
            // Hiển thị phạm vi sai số
            vongTronViTri = L.circle(
                viTriNguoiDung,
                {
                    radius: doChinhXac,
                    color: '#4285f4',
                    fillColor: '#4285f4',
                    fillOpacity: 0.15
                }
            ).addTo(map);
            vongTronViTri.bringToBack();
            // Di chuyển bản đồ đến vị trí người dùng
            map.flyTo(viTriNguoiDung, 16);
            markerViTriNguoiDung.openPopup();
            nutViTri.disabled = false;
            nutViTri.textContent = '📍 Vị trí của tôi';
        },
        function(loi) {
            nutViTri.disabled = false;
            nutViTri.textContent = '📍 Vị trí của tôi';
            if (loi.code === 1) {
                alert('Bạn chưa cho phép truy cập vị trí.');
            } else if (loi.code === 2) {
                alert('Không xác định được vị trí hiện tại.');
            } else if (loi.code === 3) {
                alert('Định vị quá thời gian. Vui lòng thử lại.');
            } else {
                alert('Không thể xác định vị trí.');
            }
        },

        {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0
        }
    );
}
// Dựng DOM bằng textContent để tránh XSS từ dữ liệu nhập.
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(kid));
  return e;
}

// Chỉ đường từ vị trí người dùng đến điểm đến
async function chiDuong(diaDiem) {
    if (!viTriNguoiDung) {
        alert('Vui lòng nhấn Vị trí của tôi trước.');
        return;
    }
    diemDenDangChiDuong = diaDiem;
    const viTriBatDau = L.latLng(viTriNguoiDung);
    const kinhDoBatDau = viTriBatDau.lng;
    const viDoBatDau = viTriBatDau.lat;
    const kinhDoKetThuc = diaDiem.lon;
    const viDoKetThuc = diaDiem.lat;
    // Lấy phương tiện người dùng đã chọn
    const phuongTien = $('phuongTien').value;
    // Danh sách tên phương tiện
    const danhSachPhuongTien = {
        car: 'Ô tô',
        bike: 'Xe đạp',
        foot: 'Đi bộ'
    };
    // Địa chỉ API chỉ đường OSRM
    const duongDan =
        'https://routing.openstreetmap.de/routed-' +
        phuongTien + '/route/v1/driving/' +
        kinhDoBatDau + ',' + viDoBatDau + ';' +
        kinhDoKetThuc + ',' + viDoKetThuc +
        '?overview=full&geometries=geojson';
    try {
        const phanHoi = await fetch(duongDan);
        const duLieu = await phanHoi.json();
        if (!phanHoi.ok ||
            !duLieu.routes ||
            duLieu.routes.length === 0) {
            alert('Không tìm được tuyến đường.');
            return;
        }
        const ketQua = duLieu.routes[0];
        // Xóa tuyến đường cũ
        if (tuyenDuong) {
            map.removeLayer(tuyenDuong);
        }
        // Vẽ tuyến đường mới
        tuyenDuong = L.geoJSON(ketQua.geometry, {
            style: {
                color: '#2563eb',
                weight: 5,
                opacity: 0.9
            }
        }).addTo(map);
        // Hiển thị toàn bộ tuyến đường
        map.fitBounds(tuyenDuong.getBounds(), {
            padding: [40, 40]
        });
        // Tính khoảng cách và thời gian
        const khoangCach = (ketQua.distance / 1000).toFixed(1);
        const thoiGian = Math.ceil(ketQua.duration / 60);
        // Chuyển thời gian từ phút sang giờ và phút
        const soGio = Math.floor(thoiGian / 60);
        const soPhut = thoiGian % 60;
        let thoiGianHienThi = '';
        if (soGio > 0) {
            thoiGianHienThi = soGio + ' giờ';
            if (soPhut > 0) {
                thoiGianHienThi += ' ' + soPhut + ' phút';
            }
        } else {
            thoiGianHienThi = soPhut + ' phút';
        }
        // Hiển thị tên điểm đến
        $('tenDiemDen').textContent = diaDiem.name;
        // Hiển thị tên phương tiện
        $('tenPhuongTien').textContent = danhSachPhuongTien[phuongTien];
        // Hiển thị khoảng cách đường bộ
        $('khoangCachChiDuong').textContent = khoangCach + ' km';
        // Hiển thị thời gian di chuyển
        $('thoiGianChiDuong').textContent = thoiGianHienThi;
        // Đóng popup trên bản đồ
        map.closePopup();
        // Hiển thị khung thông tin chỉ đường
        $('khungChiDuong').classList.remove('d-none');
    } catch (loi) {
        console.error(loi);
        alert('Không thể tải tuyến đường.');
    }
}

// Tự động chỉ đường lại khi thay đổi phương tiện
$('phuongTien').addEventListener('change', function () {
    if (diemDenDangChiDuong !== null) {
        chiDuong(diemDenDangChiDuong);
    }
});

// Xóa tuyến đường đang hiển thị
function xoaTuyenDuong() {
  // Xóa thông tin điểm đến đang chỉ đường
  diemDenDangChiDuong = null;
  if (tuyenDuong) {
      map.removeLayer(tuyenDuong);
      tuyenDuong = null;
  }
  // Ẩn khung thông tin chỉ đường
  $('khungChiDuong').classList.add('d-none');
  // Xóa thông tin tuyến đường cũ
  $('tenDiemDen').textContent = '';
  $('khoangCachChiDuong').textContent = '';
  $('thoiGianChiDuong').textContent = '';
}

function popupFor(d) {
    return h('div', {},
        d.cover && h('img', {
            class: 'popup-img',
            src: d.cover,
            alt: d.name
        }),
        h('b', {}, d.name),
        h('br'),
        h('span', {
            class: 'text-muted'
        }, d.category),
        d.short_desc && h('div', {
            class: 'mt-1'
        }, d.short_desc),
        d.address && h('div', {
            class: 'small mt-1'
        }, d.address),
        h('div', {
            class: 'd-flex gap-1 mt-2'
        },
            // Nút xem chi tiết
            h('a', {
                class: 'popup-btn',
                href: '/diem/' + d.id,
                target: '_blank',
                rel: 'noopener'
            }, 'Xem chi tiết'),
            // Nút chỉ đường
            h('button', {
                class: 'btn btn-success btn-sm',
                type: 'button',
                onclick: function() {
                    chiDuong(d);
                }
            }, '➤ Chỉ đường')

        )
    );
}

// Đánh dấu mục đang chọn trong danh sách
function danhDauMuc(id) {
  document.querySelectorAll('#list .item').forEach(function(e) {
    e.classList.toggle('active', e.dataset.id === String(id));
  });
}
function focusOn(d) {
  danhDauMuc(d.id);
  const m = markers.get(d.id);
  map.flyTo([d.lat, d.lon], Math.max(map.getZoom(), 16), { duration: 0.8 });
  if (m) m.openPopup();
}
// Danh sách icon theo loại hình dịch vụ
const danhSachIcon = {
    'Nhà hàng' : '🍴', 'Khách sạn' : '🛏️', 'Trạm xăng' : '⛽', 'Điểm đỗ xe' : '🅿️', 'Ngân hàng' : '🏦',
   'Quán cà phê' : '☕', 'Cửa hàng tạp hóa' : '🛒', 'Bưu điện' : '✉️', 'Bệnh viện' : '🏥', 'ATM' : '🏧', 'Hiệu thuốc' : '💊'
};
// Tạo icon theo loại hình điểm đến
function taoIcon(loaiHinh) {
    const bieuTuong = danhSachIcon[loaiHinh];

    if (!bieuTuong) {
        return new L.Icon.Default();
    }

    return L.divIcon({
        html: bieuTuong,
        className: 'icon-dich-vu',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -16]
    });
}
let seq = 0;
async function load(fit) {
  const my = ++seq;
  const params = new URLSearchParams();
  if ($('q').value.trim()) params.set('q', $('q').value.trim());
  if ($('cat').value) params.set('category', $('cat').value);
  // Lọc theo mức giá vé.
  if ($('giaVe').value) params.set('price', $('giaVe').value);
  // Lọc điểm đến theo khu vực.
  if ($('khuVuc').value) {
      params.set('area', $('khuVuc').value);
  }
  let list;
  try { list = await (await fetch('/api/destinations?' + params)).json(); if (!Array.isArray(list)) throw 0; }
  catch { $('info').textContent = 'Không tải được dữ liệu'; return; }
  if (my !== seq) return; // bỏ kết quả cũ nếu đã có truy vấn mới
  // Lọc địa điểm theo bán kính tìm kiếm
if (dangTimGanToi && viTriNguoiDung) {
    const banKinh = Number(
        $('banKinhTimKiem').value
    );
    list.forEach(function(diaDiem) {
        diaDiem.khoangCach = map.distance(
            viTriNguoiDung,
            [diaDiem.lat, diaDiem.lon]
        ) / 1000;
    });
    // Chỉ giữ địa điểm nằm trong bán kính
    list = list.filter(function(diaDiem) {
        return diaDiem.khoangCach <= banKinh;
    });
    // Sắp xếp từ gần nhất đến xa nhất
    list.sort(function(diaDiemThuNhat, diaDiemThuHai) {
        return diaDiemThuNhat.khoangCach -
               diaDiemThuHai.khoangCach;
    });
}
  layer.clearLayers(); markers.clear();
  list.forEach(d => { const m = L.marker([d.lat, d.lon], {
    icon: taoIcon(d.category)
}).bindPopup(() => popupFor(d)); m.addTo(layer); markers.set(d.id, m); });
  $('info').textContent = list.length + ' điểm';
  const filtering = params.toString() !== '' || dangTimGanToi;
  $('nutXoaLoc').classList.toggle('d-none', !filtering);
  $('list').replaceChildren(...(list.length ? list.map(d => h('div', { class: 'item', tabindex: 0, role: 'button', 'data-id': d.id, onclick: () => focusOn(d), onkeydown: e => { if (e.key === 'Enter') focusOn(d); } },
      d.cover
        ? h('img', { class: 'thumb', src: d.cover, alt: '', loading: 'lazy' })
        : h('div', { class: 'thumb none' }, '📍'),
      h('div', { class: 'flex-grow-1', style: 'min-width:0' },
        h('div', { class: 'd-flex justify-content-between align-items-start gap-2' },
          h('div', { class: 'name' }, d.name),
          dangTimGanToi ? h('span', { class: 'small text-success fw-semibold text-nowrap' }, d.khoangCach.toFixed(1) + ' km') : null),
        h('div', { class: 'small text-muted' }, d.category + (d.address ? ' - ' + d.address : '')),
        h('div', { class: 'mt-1' },
          d.ticket_price === 0 ? h('span', { class: 'tag' }, 'Miễn phí') : null,
          d.ticket_price > 0 ? h('span', { class: 'tag' }, d.ticket_price.toLocaleString('vi-VN') + ' đ') : null,
          d.opening_hours ? h('span', { class: 'tag' }, '🕒 ' + d.opening_hours) : null))))
    : [h('div', { class: 'p-3 text-muted' }, filtering ? 'Không có điểm đến nào phù hợp. Hãy thử bỏ bớt bộ lọc.' : 'Chưa có điểm đến nào được công bố. Dữ liệu đang được số hóa và kiểm chứng.')]));
  if (fit && list.length && !dangTimGanToi) map.fitBounds(L.latLngBounds(list.map(d => [d.lat, d.lon])), { padding: [40, 40], maxZoom: 16 });
}
// Tải danh sách khu vực từ máy chủ.
async function taiDanhSachKhuVuc() {
    try {
        const phanHoi = await fetch('/api/areas');
        if (!phanHoi.ok) {
            throw new Error('Không thể tải danh sách khu vực.');
        }
        const danhSachKhuVuc = await phanHoi.json();
        const oChonKhuVuc = $('khuVuc');
        danhSachKhuVuc.forEach(function(khuVuc) {
            const luaChon = document.createElement('option');
            luaChon.value = khuVuc.id;
            luaChon.textContent = khuVuc.name;
            oChonKhuVuc.appendChild(luaChon);
        });
    } catch (loi) {
        console.error(loi);
    }
}

// Gọi hàm tải danh sách khu vực.
taiDanhSachKhuVuc();
fetch('/api/categories').then(r => r.json()).then(cs => cs.forEach(c => $('cat').append(h('option', { value: c.id }, c.name + ' (' + c.published_count + ')')))).catch(() => {});
let timer; $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load(true), 250); });
$('cat').addEventListener('change', () => load(true));
// Lọc theo giá vé.
$('giaVe').addEventListener('change', () => load(true));
// Xóa toàn bộ bộ lọc.
$('nutXoaLoc').addEventListener('click', function() {
    $('q').value = ''; $('cat').value = ''; $('khuVuc').value = ''; $('giaVe').value = '';
    if (dangTimGanToi) huyTimGanToi(); else load(true);
});
// Tải lại điểm đến khi thay đổi khu vực.
$('khuVuc').addEventListener('change', function() {
    load(true);
});
// Xử lý khi người dùng nhấn nút định vị
$('nutViTri').addEventListener('click', function() {
    xacDinhViTri();
});
// Xử lý nút tìm gần tôi
$('nutTimGanToi').addEventListener('click', function() {
    timGanToi();
});
// Xử lý nút hủy tìm kiếm
$('nutHuyTimKiem').addEventListener('click', function() {
    huyTimGanToi();
});
// Tìm kiếm lại khi thay đổi bán kính
$('banKinhTimKiem').addEventListener('change', function() {
    if (dangTimGanToi) {
        timGanToi();
    }
});
// Xử lý khi người dùng nhấn xóa tuyến đường
$('nutXoaTuyenDuong').addEventListener(
    'click',
    function() {
        xoaTuyenDuong();
    }
);
load(true);
