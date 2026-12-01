// Lấy các phần tử HTML cần sử dụng.
const danhSachYeuThich = document.getElementById('danhSachYeuThich');
const soLuongYeuThich = document.getElementById('soLuongYeuThich');
const thongBao = document.getElementById('thongBao');
// Tải danh sách điểm đến yêu thích từ máy chủ.
async function taiDanhSachYeuThich() {
// Xóa điểm đến khỏi danh sách yêu thích.
async function boYeuThich(maDiemDen, nutBoYeuThich) {
    const xacNhan = confirm(
        'Bạn có muốn bỏ điểm đến này khỏi danh sách yêu thích không?'
    );
    if (!xacNhan) {
        return;
    }
    // Tạm khóa nút trong khi xử lý.
    nutBoYeuThich.disabled = true;
    try {
        // Gửi yêu cầu xóa đến máy chủ.
        const phanHoi = await fetch('/api/favorites', {

            method: 'DELETE',

            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'fetch'
            },

            body: JSON.stringify({
                destination_id: Number(maDiemDen)
            })
        });
        // Kiểm tra phiên đăng nhập.
        if (phanHoi.status === 401) {
            alert('Vui lòng đăng nhập lại.');
            window.location.href = '/dang-nhap';
            return;
        }
        // Kiểm tra kết quả xóa.
        if (!phanHoi.ok) {
            throw new Error('Không thể bỏ điểm đến yêu thích.');
        }
        // Tải lại danh sách sau khi xóa.
        await taiDanhSachYeuThich();
    } catch (loi) {
        console.error(loi);
        alert(loi.message);
    } finally {
        nutBoYeuThich.disabled = false;
    }
}
    // Hiển thị danh sách điểm đến yêu thích.
function hienThiDanhSachYeuThich(duLieu) {
    // Xóa nội dung danh sách cũ.
    danhSachYeuThich.innerHTML = '';
    duLieu.forEach(function(diemDen) {
        // Tạo cột chứa điểm đến.
        const cot = document.createElement('div');
        cot.className = 'col-md-6 col-lg-4';
        // Tạo thẻ điểm đến.
        const the = document.createElement('div');
        the.className = 'card h-100 shadow-sm';
        // Tạo phần nội dung.
        const noiDung = document.createElement('div');
        noiDung.className = 'card-body d-flex flex-column';
        // Tên điểm đến.
        const ten = document.createElement('h5');
        ten.className = 'card-title';
        ten.textContent = diemDen.name;
        // Loại hình điểm đến.
        const loaiHinh = document.createElement('p');
        loaiHinh.className = 'text-success';
        loaiHinh.textContent = diemDen.category_name || '';
        // Địa chỉ điểm đến.
        const diaChi = document.createElement('p');
        diaChi.className = 'text-muted';
        diaChi.textContent = diemDen.address || '';
        // Nút xem chi tiết.
        const nutChiTiet = document.createElement('a');
        nutChiTiet.className = 'btn btn-success';
        nutChiTiet.textContent = 'Xem chi tiết';
        nutChiTiet.href = '/diem/' + diemDen.id;
        // Nút bỏ yêu thích.
        const nutBoYeuThich = document.createElement('button');
        nutBoYeuThich.type = 'button';
        nutBoYeuThich.className = 'btn btn-outline-danger';
        nutBoYeuThich.textContent = '♥ Bỏ yêu thích';
        // Xử lý khi nhấn nút.
        nutBoYeuThich.addEventListener('click', function() {
            boYeuThich(diemDen.id, nutBoYeuThich);
        });
        // Đưa các phần tử vào thẻ.
        noiDung.appendChild(ten);
        noiDung.appendChild(loaiHinh);
        noiDung.appendChild(diaChi);
        // Tạo khung chứa các nút chức năng.
        const khungNut = document.createElement('div');
        khungNut.className = 'd-flex gap-2 flex-wrap mt-auto';
        khungNut.appendChild(nutChiTiet);
        khungNut.appendChild(nutBoYeuThich);
        noiDung.appendChild(khungNut);
        the.appendChild(noiDung);
        cot.appendChild(the);
        danhSachYeuThich.appendChild(cot);
    });
}
    try {
        const phanHoi = await fetch('/api/favorites');
        // Kiểm tra người dùng chưa đăng nhập.
        if (phanHoi.status === 401) {
            alert('Vui lòng đăng nhập để xem danh sách yêu thích.');
            window.location.href = '/dang-nhap';
            return;
        }
        // Kiểm tra lỗi từ máy chủ.
        if (!phanHoi.ok) {
            throw new Error('Không thể tải danh sách yêu thích.');
        }
        // Chuyển dữ liệu nhận được sang JSON.
        const duLieu = await phanHoi.json();
        danhSachYeuThich.innerHTML = '';
        // Hiển thị số lượng điểm đến đã lưu.
        soLuongYeuThich.textContent =
            'Số điểm đến đã lưu: ' + duLieu.length;
        // Kiểm tra danh sách trống.
        if (duLieu.length === 0) {
            thongBao.className = 'alert alert-info';
            thongBao.textContent =
                'Bạn chưa có điểm đến yêu thích nào.';
            return;
        }
        // Ẩn thông báo đang tải.
        thongBao.classList.add('d-none');
        // Hiển thị danh sách điểm đến yêu thích.
        hienThiDanhSachYeuThich(duLieu);
    } catch (loi) {
        console.error(loi);
        thongBao.className = 'alert alert-danger';
        thongBao.textContent = loi.message;
    }
}
// Gọi hàm khi mở trang.
taiDanhSachYeuThich();