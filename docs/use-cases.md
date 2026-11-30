# Đặc tả Use Case (tóm tắt, tuần 1)

Sơ đồ: `docs/diagrams/usecase.png`.

**Tác nhân:** Người dùng công khai; Người dùng đăng nhập (kế thừa người dùng công khai); Quản trị viên/Biên tập viên.

| Mã | Use case | Tác nhân | Mô tả / tiền điều kiện |
|---|---|---|---|
| UC01 | Đăng nhập quản trị | Quản trị | Kiểm tra quyền ở server; chặn người không có quyền |
| UC02 | Quản lý danh mục | Quản trị | Thêm/sửa/xóa loại hình; không xóa danh mục đang có điểm đến |
| UC03 | Thêm/sửa/xóa điểm đến | Quản trị | include UC04, UC05, UC06 |
| UC04 | Chọn tọa độ trên bản đồ | Quản trị | Click bản đồ Leaflet để lấy vĩ độ/kinh độ |
| UC05 | Tải ảnh | Quản trị | Giới hạn định dạng/dung lượng ảnh |
| UC06 | Kiểm tra dữ liệu & tọa độ | Hệ thống | Trường bắt buộc (gồm xã/phường, tỉnh khi công bố); tọa độ phải nằm trong khung địa bàn, phát hiện nhập ngược vĩ/kinh độ; cảnh báo khi địa chỉ không nhắc tới xã/phường đã chọn |
| UC07 | Đổi trạng thái | Quản trị | Draft/Published/Inactive; công bố chỉ khi qua UC06 |
| UC08 | Thống kê cơ bản | Quản trị | Số điểm theo loại hình/khu vực/trạng thái |
| UC09 | Xem bản đồ & marker | Công khai | Chỉ điểm Published |
| UC10 | Tìm kiếm | Công khai | Theo tên; kết quả hiển thị đồng thời list + map |
| UC11 | Lọc | Công khai | Loại hình, khu vực, mức chi phí/trạng thái mở cửa |
| UC12 | Xem chi tiết | Công khai | Mở trang riêng `/diem/:id`: mô tả, ảnh, bản đồ nhỏ, xã/phường - tỉnh, giờ mở cửa/giá vé nếu có |
| UC17 | Chỉ đường | Công khai | **(Chưa triển khai)** Dự kiến: nút mở Google Maps với đích là tọa độ điểm (không cần API key) |
| UC13 | Điểm đến lân cận | Công khai | Bán kính 1/3/5/10/20 km, Haversine, sắp xếp tăng dần; tách nhóm điểm tham quan và ăn uống |
| UC14 | Đăng ký/Đăng nhập (người dùng) | Công khai | |
| UC15 | Lưu/bỏ yêu thích | Đăng nhập | include UC14 |
| UC16 | Xem danh sách yêu thích | Đăng nhập | |
