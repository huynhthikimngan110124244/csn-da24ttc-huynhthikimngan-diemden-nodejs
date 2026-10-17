# Đặc tả Use Case (tóm tắt, tuần 1)

Sơ đồ: `docs/diagrams/usecase.png`.

**Tác nhân:** Người dùng công khai; Người dùng đăng nhập (kế thừa người dùng công khai); Quản trị viên/Biên tập viên.

| Mã | Use case | Tác nhân | Mô tả / tiền điều kiện |
|---|---|---|---|
| UC01 | Quản lý danh mục | Quản trị | Thêm/sửa/xóa loại hình; không xóa danh mục đang có điểm đến |
| UC02 | Thêm/sửa/xóa điểm đến | Quản trị | include UC03, UC04, UC05 |
| UC03 | Chọn tọa độ trên bản đồ | Quản trị | Click bản đồ Leaflet để lấy vĩ độ/kinh độ |
| UC04 | Tải ảnh | Quản trị | Giới hạn định dạng/dung lượng ảnh |
| UC05 | Kiểm tra dữ liệu & tọa độ | Hệ thống | Trường bắt buộc, tọa độ nằm trong giới hạn hợp lệ |
| UC06 | Đổi trạng thái | Quản trị | Draft/Published/Inactive; công bố chỉ khi qua UC05 |
| UC07 | Thống kê cơ bản | Quản trị | Số điểm theo loại hình/khu vực/trạng thái |
| UC08 | Xem bản đồ & marker | Công khai | Chỉ điểm Published |
| UC09 | Tìm kiếm | Công khai | Theo tên; kết quả hiển thị đồng thời list + map |
| UC10 | Lọc | Công khai | Loại hình, khu vực, mức chi phí/trạng thái mở cửa |
| UC11 | Xem chi tiết | Công khai | Mô tả, ảnh, bản đồ, giờ mở cửa/giá vé nếu có |
| UC12 | Điểm đến lân cận | Công khai | Bán kính 2/5/10 km, Haversine, sắp xếp tăng dần |
| UC13 | Đăng ký/Đăng nhập | Công khai | |
| UC14 | Lưu/bỏ yêu thích | Đăng nhập | include UC13 |
| UC15 | Xem danh sách yêu thích | Đăng nhập | |
