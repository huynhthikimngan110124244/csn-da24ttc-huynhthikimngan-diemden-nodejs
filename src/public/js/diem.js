// Trang chi tiết điểm đến (/diem/:id): thông tin đầy đủ, bản đồ nhỏ và điểm/dịch vụ lân cận.
const $ = id => document.getElementById(id);
const ID = Number(location.pathname.split('/').pop());

function h(tag, attrs, ...kids) { // dựng DOM bằng textContent để tránh XSS từ dữ liệu nhập
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(kid));
  return e;
}
const money = n => n === 0 ? 'Miễn phí' : Number(n).toLocaleString('vi-VN') + ' đ';
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
const isFood = c => fold(c).startsWith('am thuc');
// Các loại dịch vụ lân cận: tên trùng tên loại hình trong Danh mục
const SERVICES = [
  ['Nhà hàng', '🍴'], ['Khách sạn', '🛏️'], ['Trạm xăng', '⛽'], ['Điểm đỗ xe', '🅿️'], ['Ngân hàng', '🏦'],
  ['Quán cà phê', '☕'], ['Cửa hàng tạp hóa', '🛒'], ['Bưu điện', '✉️'], ['Bệnh viện', '🏥'], ['ATM', '🏧'], ['Hiệu thuốc', '💊']
];
const svcOf = c => SERVICES.find(s => fold(s[0]) === fold(c));
// Kiểm tra địa điểm có thuộc nhóm ăn uống không
function laDiaDiemAnUong(loaiHinh) {
    return isFood(loaiHinh) ||
           fold(loaiHinh) === fold('Nhà hàng') ||
           fold(loaiHinh) === fold('Quán cà phê');
}
// Tạo icon cho dịch vụ lân cận
function taoIconDichVu(loaiHinh) {
    const dichVu = svcOf(loaiHinh);

    if (!dichVu) {
        return new L.Icon.Default();
    }

    return L.divIcon({
        html: dichVu[1],
        className: 'icon-dich-vu',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -16]
    });
}
let svcFilter = null; // null = hiện tất cả dịch vụ
// Lớp chứa các điểm lân cận trên bản đồ
let map = null;
let tuyenDuongChiTiet = null;
// Lưu thông tin chỉ đường hiện tại
let viDoDangChiDuong = null;
let kinhDoDangChiDuong = null;
let diemDenDangChiDuong = null;
let markerViTriNguoiDung = null;
let lopDichVuLanCan = null;
// Số thứ tự yêu cầu tải dữ liệu
let lanTaiLanCan = 0;
// Tạo các nút lọc dịch vụ lân cận
function taoBoLocDichVu(d) {
    const khungBoLoc = $('boLocDichVu');
    khungBoLoc.replaceChildren();
    function taoNut(ten, giaTri) {
        const nut = document.createElement('button');
        nut.type = 'button';
        nut.textContent = ten;
        if (svcFilter === giaTri) {
            nut.className = 'btn btn-success btn-sm';
        } else {
            nut.className = 'btn btn-outline-success btn-sm';
        }
        nut.addEventListener('click', function() {
            svcFilter = giaTri;
            taoBoLocDichVu(d);
            nearby(d);
        });
        khungBoLoc.appendChild(nut);
    }
    // Nút hiển thị tất cả
    taoNut('Tất cả', null);
    // Nút lọc điểm tham quan
    taoNut('📍 Tham quan', 'tham-quan');
    // Nút lọc địa điểm ăn uống
    taoNut('🍜 Ăn uống', 'an-uong');
    // Tạo nút cho từng loại dịch vụ
    SERVICES.forEach(function(dichVu) {
        taoNut(
            dichVu[1] + ' ' + dichVu[0],
            dichVu[0]
        );
    });
}
const link = u => u ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, u) : null;
const row = (k, v) => v ? h('tr', {}, h('th', { class: 'text-nowrap pe-3', style: 'width:1%' }, k), h('td', {}, v)) : null;

function fail(msg) { $('state').textContent = msg; }
// Xác định vị trí để chỉ đường
function chiDuongChiTiet(diaDiem) {
    if (!navigator.geolocation) {
        alert('Trình duyệt không hỗ trợ định vị.');
        return;
    }
    navigator.geolocation.getCurrentPosition(
        function(viTri) {
            const viDo = viTri.coords.latitude;
            const kinhDo = viTri.coords.longitude;
            veTuyenDuongChiTiet(
                viDo,
                kinhDo,
                diaDiem
            );
        },
        function(loi) {
            alert('Không thể xác định vị trí của bạn.');
        },
        {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0
        }
    );
}

// Vẽ tuyến đường trên bản đồ nhỏ
async function veTuyenDuongChiTiet(
    viDoBatDau,
    kinhDoBatDau,
    diaDiem
) {
    const kinhDoKetThuc = diaDiem.lon;
    const viDoKetThuc = diaDiem.lat;
    // Lấy phương tiện người dùng đã chọn
    const phuongTien =
        $('phuongTienChiTiet').value;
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
        xoaTuyenDuongChiTiet();
        // Lưu tọa độ và điểm đến đang chỉ đường
        viDoDangChiDuong = viDoBatDau;
        kinhDoDangChiDuong = kinhDoBatDau;
        diemDenDangChiDuong = diaDiem;
        // Hiển thị vị trí người dùng
        markerViTriNguoiDung = L.circleMarker(
            [viDoBatDau, kinhDoBatDau],
            {
                radius: 8,
                color: '#ffffff',
                fillColor: '#2563eb',
                fillOpacity: 1,
                weight: 3
            }
        ).addTo(map);
        markerViTriNguoiDung.bindPopup(
            'Vị trí của bạn'
        );
        // Vẽ tuyến đường mới
        tuyenDuongChiTiet = L.geoJSON(
            ketQua.geometry,
            {
                style: {
                    color: '#2563eb',
                    weight: 5,
                    opacity: 0.9
                }
            }
        ).addTo(map);
        // Hiển thị toàn bộ tuyến đường
        map.closePopup();
        map.fitBounds(
            tuyenDuongChiTiet.getBounds(),
            {
                padding: [30, 30],
                maxZoom: 16
            }
        );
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
        // Hiển thị thông tin chỉ đường
        $('noiDungChiDuongChiTiet').replaceChildren(
            h('div', {}, 'Điểm xuất phát:'),
            h('strong', {}, 'Vị trí của bạn'),
            h('hr'),
            h('div', {}, 'Điểm đến:'),
            h('strong', {}, diaDiem.name),
            h('hr'),
            h('div', {}, 'Khoảng cách đường bộ:'),
            h('h4', { class: 'text-success' },
                khoangCach + ' km'),
            h('div', {}, 'Thời gian dự kiến:'),
            h('h4', { class: 'text-success' },
                thoiGianHienThi),
            h('div', { class: 'text-muted' },
                'Phương tiện: ' + danhSachPhuongTien[phuongTien])
        );
        $('khungChiDuongChiTiet')
            .classList.remove('d-none');
    } catch (loi) {
        console.error(loi);
        alert('Không thể tải tuyến đường.');
    }
}

// Tự động tính lại tuyến đường khi đổi phương tiện
$('phuongTienChiTiet').addEventListener('change', function () {
    if (diemDenDangChiDuong !== null) {
        veTuyenDuongChiTiet(
            viDoDangChiDuong,
            kinhDoDangChiDuong,
            diemDenDangChiDuong
        );
    }
});

// Xóa tuyến đường trên trang chi tiết
function xoaTuyenDuongChiTiet() {
    // Xóa thông tin chỉ đường đang lưu
    viDoDangChiDuong = null;
    kinhDoDangChiDuong = null;
    diemDenDangChiDuong = null;
    if (tuyenDuongChiTiet) {
        map.removeLayer(tuyenDuongChiTiet);
        tuyenDuongChiTiet = null;
    }
    if (markerViTriNguoiDung) {
        map.removeLayer(markerViTriNguoiDung);
        markerViTriNguoiDung = null;
    }
    $('khungChiDuongChiTiet')
        .classList.add('d-none');
}
// Cập nhật giao diện nút yêu thích.
function capNhatNutYeuThich(daYeuThich) {
    const nutYeuThich = document.getElementById('nutYeuThich');
    if (daYeuThich) {
        nutYeuThich.textContent = '♥ Đã yêu thích';
        nutYeuThich.classList.remove('btn-outline-danger');
        nutYeuThich.classList.add('btn-danger');
    } else {
        nutYeuThich.textContent = '♡ Thêm vào yêu thích';
        nutYeuThich.classList.remove('btn-danger');
        nutYeuThich.classList.add('btn-outline-danger');
    }
}
// Kiểm tra điểm đến đã được yêu thích hay chưa.
async function kiemTraYeuThich(maDiemDen) {
    try {
        // Lấy danh sách điểm đến yêu thích.
        const phanHoi = await fetch('/api/favorites');
        // Kiểm tra người dùng chưa đăng nhập.
        if (phanHoi.status === 401) {
            capNhatNutYeuThich(false);
            return false;
        }
        // Kiểm tra lỗi từ máy chủ.
        if (!phanHoi.ok) {
            throw new Error('Không thể tải danh sách yêu thích.');
        }
        const danhSachYeuThich = await phanHoi.json();
        // Kiểm tra điểm đến có trong danh sách hay không.
        const daYeuThich = danhSachYeuThich.some(
            function(diemDen) {
                return Number(diemDen.id) === Number(maDiemDen);
            }
        );
        // Cập nhật giao diện nút.
        capNhatNutYeuThich(daYeuThich);
        return daYeuThich;
    } catch (loi) {
        console.error(loi);
        return null;
    }
}
// Thêm hoặc bỏ điểm đến yêu thích.
async function xuLyYeuThich(maDiemDen) {
    const nutYeuThich = document.getElementById('nutYeuThich');
    // Tạm khóa nút để tránh nhấn nhiều lần.
    nutYeuThich.disabled = true;
    try {
        // Kiểm tra phiên đăng nhập.
        const phanHoiDangNhap = await fetch('/api/auth/me');
        if (phanHoiDangNhap.status === 401) {
            alert('Vui lòng đăng nhập để lưu điểm đến yêu thích.');
            window.location.href = '/dang-nhap';
            return;
        }
        if (!phanHoiDangNhap.ok) {
            throw new Error('Không thể kiểm tra tài khoản.');
        }
        // Kiểm tra trạng thái yêu thích hiện tại.
        const daYeuThich = await kiemTraYeuThich(maDiemDen);

        if (daYeuThich === null) {
            throw new Error('Không thể kiểm tra trạng thái yêu thích.');
        }
        // Xác định phương thức gửi yêu cầu.
        let phuongThuc;

        if (daYeuThich) {
            phuongThuc = 'DELETE';
        } else {
            phuongThuc = 'POST';
        }
        // Gửi yêu cầu đến máy chủ.
        const phanHoi = await fetch('/api/favorites', {
            method: phuongThuc,
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'fetch'
            },
            body: JSON.stringify({
                destination_id: Number(maDiemDen)
            })
        });
        if (phanHoi.status === 401) {
            alert('Phiên đăng nhập đã hết hạn.');
            window.location.href = '/dang-nhap';
            return;
        }
        const duLieu = await phanHoi.json();
        if (!phanHoi.ok) {
            throw new Error(duLieu.error || 'Không thể lưu thay đổi.');
        }
        // Cập nhật trạng thái nút sau khi thành công.
        capNhatNutYeuThich(!daYeuThich);
    } catch (loi) {
        console.error(loi);
        alert(loi.message);
    } finally {
        // Cho phép người dùng tiếp tục nhấn nút.
        nutYeuThich.disabled = false;
    }
}
// Tạo trình chiếu hình ảnh của điểm đến.
function taoTrinhChieuAnh(diemDen) {
    const khungAnh = $('gallery');
    khungAnh.replaceChildren();
    // Kiểm tra điểm đến có hình ảnh hay không.
    if (!diemDen.images || diemDen.images.length === 0) {
        return;
    }
    // Sắp xếp ảnh đại diện lên đầu danh sách.
    const danhSachAnh = [...diemDen.images];

    danhSachAnh.sort(function(anhThuNhat, anhThuHai) {
        return Number(Boolean(anhThuHai.is_cover)) -
               Number(Boolean(anhThuNhat.is_cover));
    });
    // Vị trí ảnh đang hiển thị.
    let viTriAnh = 0;
    // Tạo khung trình chiếu.
    const khungTrinhChieu = document.createElement('div');
    khungTrinhChieu.className = 'khung-trinh-chieu';
    // Tạo phần tử hình ảnh.
    const hinhAnh = document.createElement('img');
    // Tạo phần hiển thị chú thích và nguồn ảnh.
    const chuThich = document.createElement('div');
    chuThich.className = 'chu-thich-anh';
    // Tạo phần hiển thị số thứ tự ảnh.
    const soThuTu = document.createElement('span');
    soThuTu.className = 'so-thu-tu-anh';
    // Cập nhật hình ảnh đang được chọn.
    function hienThiAnh() {
        const anhHienTai = danhSachAnh[viTriAnh];
        hinhAnh.src = anhHienTai.file_path;
        hinhAnh.alt = anhHienTai.caption || diemDen.name;
        chuThich.textContent =
            (anhHienTai.caption
                ? anhHienTai.caption + ' - '
                : '') +
            'Nguồn ảnh: ' +
            (anhHienTai.image_source || 'Chưa cập nhật');
        soThuTu.textContent =
            (viTriAnh + 1) + ' / ' + danhSachAnh.length;
    }
    khungTrinhChieu.appendChild(hinhAnh);
    // Chỉ tạo nút chuyển ảnh khi có nhiều ảnh.
    if (danhSachAnh.length > 1) {
        // Nút chuyển về ảnh trước.
        const nutAnhTruoc = document.createElement('button');
        nutAnhTruoc.type = 'button';
        nutAnhTruoc.className =
            'nut-chuyen-anh nut-anh-truoc';
        nutAnhTruoc.textContent = '❮';
        nutAnhTruoc.setAttribute('aria-label', 'Ảnh trước');
        nutAnhTruoc.addEventListener('click', function() {
            viTriAnh--;
            if (viTriAnh < 0) {
                viTriAnh = danhSachAnh.length - 1;
            }
            hienThiAnh();
        });
        // Nút chuyển đến ảnh tiếp theo.
        const nutAnhSau = document.createElement('button');
        nutAnhSau.type = 'button';
        nutAnhSau.className =
            'nut-chuyen-anh nut-anh-sau';
        nutAnhSau.textContent = '❯';
        nutAnhSau.setAttribute('aria-label', 'Ảnh tiếp theo');
        nutAnhSau.addEventListener('click', function() {
            viTriAnh++;
            if (viTriAnh >= danhSachAnh.length) {
                viTriAnh = 0;
            }
            hienThiAnh();
        });
        khungTrinhChieu.appendChild(nutAnhTruoc);
        khungTrinhChieu.appendChild(nutAnhSau);
        khungTrinhChieu.appendChild(soThuTu);
    }
    // Đưa khung trình chiếu vào trang chi tiết.
    khungAnh.appendChild(khungTrinhChieu);
    khungAnh.appendChild(chuThich);
    // Hiển thị ảnh đầu tiên.
    hienThiAnh();
}
async function nearby(d) {
  const lanTaiHienTai = ++lanTaiLanCan;

  if (lopDichVuLanCan) {
      lopDichVuLanCan.clearLayers();
  }
  const box = $('nearby');
  box.replaceChildren(h('div', { class: 'p-3 text-muted' }, 'Đang tìm...'));
  let r;
  try { const res = await fetch(`/api/destinations/${d.id}/nearby?radius=${$('radius').value}`); r = await res.json(); if (!res.ok) throw 0; }
  catch { box.replaceChildren(h('div', { class: 'p-3 text-danger' }, 'Không tải được danh sách lân cận.')); return; }
  // Bỏ kết quả nếu người dùng đã đổi bán kính
if (lanTaiHienTai !== lanTaiLanCan) {
    return;
}
// Lọc địa điểm theo loại hình được chọn
if (svcFilter !== null) {
    r.items = r.items.filter(function(diaDiem) {
        if (svcFilter === 'tham-quan') {
            return !svcOf(diaDiem.category) &&
                   !isFood(diaDiem.category);
        }
        if (svcFilter === 'an-uong') {
        return laDiaDiemAnUong(diaDiem.category);
        }
        return fold(diaDiem.category) ===
               fold(svcFilter);
    });
}
// Hiển thị các điểm lân cận trên bản đồ
if (lopDichVuLanCan) {
    lopDichVuLanCan.clearLayers();
    const danhSachToaDo = [[d.lat, d.lon]];
    r.items.forEach(function(diaDiem) {
        const marker = L.marker(
            [diaDiem.lat, diaDiem.lon],
            {
                icon: taoIconDichVu(diaDiem.category)
            }
        );
        const noiDung = h(
            'div',
            {},
            h('strong', {}, diaDiem.name),
            h('br'),
            h('span', {}, diaDiem.category),
            h('br'),
            h(
                'span',
                {},
                'Khoảng cách: ' +
                diaDiem.distance_km.toFixed(1) +
                ' km'
            ),
            h('br'),
            h(
                'a',
                {
                    href: '/diem/' + diaDiem.id
                },
                'Xem chi tiết'
            )
        );
                marker.bindPopup(noiDung);
        marker.addTo(lopDichVuLanCan);

        danhSachToaDo.push([
            diaDiem.lat,
            diaDiem.lon
        ]);
    });

    map.fitBounds(danhSachToaDo, {
        padding: [30, 30],
        maxZoom: 15
    });
}
  const item = x => h('a', { class: 'nearby-item', href: '/diem/' + x.id },
    h('div', { class: 'd-flex justify-content-between gap-2' }, h('span', { class: 'fw-semibold' }, x.name), h('span', { class: 'text-nowrap small' }, x.distance_km.toFixed(1) + ' km')),
    h('div', { class: 'small text-muted' }, x.category + (x.address ? ' - ' + x.address : '')));
  const group = (title, list) => list.length ? [h('div', { class: 'px-3 pt-2 small fw-semibold text-success' }, title + ' (' + list.length + ')'), ...list.map(item)] : [];
// Danh sách điểm tham quan
const danhSachThamQuan = r.items.filter(function(diaDiem) {
    return !svcOf(diaDiem.category) &&
           !isFood(diaDiem.category);
});

// Danh sách địa điểm ăn uống
const danhSachAnUong = r.items.filter(function(diaDiem) {
    return !svcOf(diaDiem.category) &&
           isFood(diaDiem.category);
});

// Tạo các nhóm hiển thị
const danhSachNhom = [];

// Thêm nhóm điểm tham quan
danhSachNhom.push(
    ...group('📍 Điểm tham quan', danhSachThamQuan)
);

// Thêm nhóm ăn uống
danhSachNhom.push(
    ...group('🍜 Ăn uống', danhSachAnUong)
);

// Phân nhóm từng loại dịch vụ
SERVICES.forEach(function(dichVu) {
    const tenDichVu = dichVu[0];
    const iconDichVu = dichVu[1];
    const danhSachDichVu = r.items.filter(function(diaDiem) {
        return fold(diaDiem.category) === fold(tenDichVu);
    });
    danhSachNhom.push(
        ...group(
            iconDichVu + ' ' + tenDichVu,
            danhSachDichVu
        )
    );
});

// Hiển thị kết quả
if (r.items.length > 0) {
    box.replaceChildren(...danhSachNhom);
} else {
    box.replaceChildren(
        h('div', { class: 'p-3 text-muted' },
            'Không có địa điểm trong bán kính ' +
            r.radius + ' km.'
        )
    );
}
}

(async () => {
  let d;
  try { const res = await fetch('/api/destinations/' + ID); d = await res.json(); if (!res.ok) throw new Error(d.error); }
  catch (e) { return fail(e.message || 'Không tải được dữ liệu.'); }
  document.title = d.name + ' - Bản đồ điểm đến Trà Vinh';
  $('dName').textContent = d.name; $('dCat').textContent = d.category;
  $('dSvc').replaceChildren(...(d.services || []).map(s => h('span', { class: 'badge text-bg-light border me-1' }, s)));
 // Hiển thị trình chiếu hình ảnh điểm đến.
taoTrinhChieuAnh(d);
  $('dDesc').textContent = d.description || d.short_desc || '';
  const area = [d.ward, d.province].filter(Boolean).join(', ');
  $('dInfo').replaceChildren(...[
    row('Địa chỉ', d.address), row('Xã/phường, tỉnh', area), row('Giờ hoạt động', d.opening_hours),
    row('Giá vé', d.ticket_price != null ? money(d.ticket_price) + (d.price_note ? ' (' + d.price_note + ')' : '') : d.price_note),
    row('Thời gian tham quan', d.visit_duration_min ? d.visit_duration_min + ' phút' : null),
    row('Điện thoại', d.phone), row('Website', link(d.website)), row('Mạng xã hội', link(d.social_url)),
    row('Tọa độ', d.lat != null ? d.lat.toFixed(6) + ', ' + d.lon.toFixed(6) : null)].filter(Boolean));
 // Hiển thị nguồn dữ liệu của điểm đến.
const khungNguonDuLieu = $('dSrc');
// Xóa nội dung cũ.
khungNguonDuLieu.replaceChildren();
// Kiểm tra điểm đến có nguồn dữ liệu hay không.
if (d.sources && d.sources.length > 0) {
    const tieuDe = document.createElement('strong');
    tieuDe.textContent = 'Nguồn dữ liệu: ';
    khungNguonDuLieu.appendChild(tieuDe);
    d.sources.forEach(function(nguon, viTri) {
        // Chỉ lấy tên trang, bỏ tiêu đề bài viết.
        const tenTrang = nguon.source_name.split(' - ')[0].trim();
        // Thêm dấu phân cách giữa các nguồn.
        if (viTri > 0) {
            khungNguonDuLieu.append(' | ');
        }
        // Kiểm tra đường dẫn nguồn.
        if (nguon.source_url &&
            /^https?:\/\//i.test(nguon.source_url)) {
            const lienKet = document.createElement('a');
            lienKet.href = nguon.source_url;
            lienKet.textContent = tenTrang;
            lienKet.target = '_blank';
            lienKet.rel = 'noopener noreferrer';
            lienKet.className = 'text-primary text-decoration-underline';
            lienKet.title = nguon.source_name;
            khungNguonDuLieu.appendChild(lienKet);
        } else {
            khungNguonDuLieu.append(tenTrang);
        }
    });
}
  // Liên kết mở Google Maps và nút sao chép địa chỉ.
  // Truyền tên địa điểm kèm xã/phường, tỉnh để Google Maps hiện thẻ địa điểm; thiếu thông tin thì dùng tọa độ.
  const tuKhoaBanDo = [d.name, area].filter(Boolean).join(', ');
  $('nutGoogleMaps').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(tuKhoaBanDo || (d.lat + ',' + d.lon));
  $('nutSaoChepDiaChi').addEventListener('click', async function() {
    const noiDung = [d.address, area].filter(Boolean).join(', ') || d.name;
    try { await navigator.clipboard.writeText(noiDung); this.textContent = '✔ Đã sao chép'; }
    catch { this.textContent = 'Không sao chép được'; }
    setTimeout(() => { this.textContent = '📋 Sao chép địa chỉ'; }, 2000);
  });
  $('state').classList.add('d-none'); $('content').classList.remove('d-none');

  map = L.map('miniMap').setView([d.lat, d.lon], 15);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
  L.marker([d.lat, d.lon])
    .addTo(map)
    .bindPopup(h('span', {}, d.name))
    .openPopup();
// Tạo lớp chứa các dịch vụ lân cận
lopDichVuLanCan = L.layerGroup().addTo(map);
taoBoLocDichVu(d);
  $('radius').addEventListener('change', () => nearby(d));
  nearby(d);
  // Kiểm tra trạng thái yêu thích khi mở trang.
kiemTraYeuThich(d.id);

// Xử lý khi người dùng nhấn nút yêu thích.
document.getElementById('nutYeuThich')
    .addEventListener('click', function() {

        xuLyYeuThich(d.id);

    });
// Xử lý khi nhấn nút chỉ đường
$('nutChiDuongChiTiet').addEventListener(
    'click',
    function() {
        chiDuongChiTiet(d);
    }
);
// Xử lý khi nhấn nút xóa tuyến đường
$('nutXoaTuyenDuongChiTiet').addEventListener(
    'click',
    function() {
        xoaTuyenDuongChiTiet();
    }
);
})();
