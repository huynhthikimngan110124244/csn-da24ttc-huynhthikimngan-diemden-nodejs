# Danh sách nguồn dữ liệu (Tuần 1)

Địa bàn: **Trà Vinh** (nay thuộc tỉnh Vĩnh Long sau sắp xếp đơn vị hành chính 2025). Truy cập các nguồn ngày 17/10/2026.

| Mã | Nguồn | URL | Dùng cho |
|----|-------|-----|----------|
| S1 | Mytour - 12 điểm du lịch Trà Vinh | https://mytour.vn/vi/blog/bai-viet/12-diem-du-lich-tra-vinh-day-me-hoac-dang-de-kham-pha.html | Tên điểm đến |
| S2 | Mia.vn - Du lịch Trà Vinh | https://mia.vn/cam-nang-du-lich/du-lich-tra-vinh-12533 | Tên điểm đến |
| S3 | 24hMoney - Chơi gì khi đến Trà Vinh | https://24hmoney.vn/news/choi-gi-khi-den-tra-vinh-c68a2378127.html | Tên điểm đến |
| S4 | Momo - Kinh nghiệm du lịch Trà Vinh | https://www.momo.vn/blog/du-lich-tra-vinh-c101dt895 | Tên điểm đến |
| S5 | Foody - Quán ăn Trà Vinh | https://www.foody.vn/tra-vinh/quan-an | Quán ăn |
| S6 | Foody - Cafe Trà Vinh | https://www.foody.vn/tra-vinh/cafe | Quán cà phê |
| S7 | Foody - Địa điểm TP Trà Vinh | https://www.foody.vn/tra-vinh/dia-diem-tai-tp-tra-vinh | Quán ăn, khu sinh thái |
| S8 | Mia.vn - Bánh canh Bến Có | https://mia.vn/cam-nang-du-lich/banh-canh-ben-co-ngon-nuc-tieng-14579 | Quán ăn đặc sản |
| S9 | Mytour - Đặc sản Trà Vinh | https://mytour.vn/vi/blog/bai-viet/dac-san-tra-vinh-7-mon-an-hap-dan-ban-khong-the-bo-qua.html | Quán ăn đặc sản |
| S10 | Vietnam Airlines - Đặc sản Trà Vinh | https://www.vietnamairlines.com/go/vi/plan-book/travel/travel-guide/dac-san-tra-vinh | Quán ăn, chợ |

Đây là các trang tổng hợp/danh bạ (thứ cấp). Trước khi nhập chính thức cần đối chiếu với nguồn gốc: cổng thông tin du lịch/văn hóa của tỉnh, trang chính thức của đơn vị quản lý, và OpenStreetMap (tọa độ).

## Tiêu chí nguồn dữ liệu
1. Ưu tiên nguồn chính thức: cổng thông tin/du lịch của tỉnh, trang của đơn vị quản lý điểm đến, OpenStreetMap; trang tổng hợp/danh bạ chỉ dùng để lập danh sách ban đầu.
2. Công khai, truy cập được; ghi tên nguồn, URL và ngày truy cập.
3. Thông tin biến động (giờ mở cửa, giá vé, liên hệ) phải có nguồn và ngày cập nhật; không có nguồn thì để trống.
4. Mỗi điểm đối chiếu ít nhất một nguồn trước khi công bố; thông tin mâu thuẫn giữa các nguồn phải kiểm chứng.
5. Hình ảnh phải rõ nguồn/quyền sử dụng; không dùng ảnh không rõ nguồn trong bản công khai.
6. Không tự suy diễn thông tin chưa có nguồn.
7. Bản đồ nền: OpenStreetMap, hiển thị attribution; không tải hàng loạt tile từ máy chủ OSM.

## Quy tắc
- Không nhập thông tin không có nguồn; tọa độ, giờ mở cửa, giá vé để trống cho đến khi có nguồn.
- Mỗi điểm lưu nguồn vào bảng `data_sources`.
- Danh sách ứng viên: `data/candidates.csv` (43 điểm, chỉ gồm tên và loại hình).

## Phạm vi loại hình
Theo đề cương, "điểm đến" gồm cả văn hóa - lịch sử, tâm linh, sinh thái, ẩm thực, vui chơi - trải nghiệm, check-in/địa điểm đặc trưng, không chỉ điểm du lịch. Danh sách hiện có (43 điểm): Ẩm thực 18, Tâm linh 9, Sinh thái - thiên nhiên 6, Check-in/đặc trưng 6, Văn hóa - lịch sử 2, Vui chơi - trải nghiệm 2.

## Còn thiếu / cần làm
- Nhóm vui chơi - trải nghiệm và văn hóa - lịch sử còn ít (2 điểm mỗi nhóm).
- Kiểm chứng thông tin từng điểm (địa chỉ, tọa độ, còn hoạt động) và xác nhận các điểm có thể trùng nhau (Huỳnh Kha / Déjà Vu, Cù lao Long Trị) trước khi nhập.
