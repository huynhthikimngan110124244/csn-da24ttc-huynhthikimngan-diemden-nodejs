# Xây dựng nền tảng số hóa thông tin điểm đến tích hợp bản đồ số

Thực tập đồ án cơ sở ngành - Khoa Công nghệ Thông tin, Trường Kỹ thuật và Công nghệ.

- Sinh viên: Huỳnh Thị Kim Ngân - MSSV 110124244 - Lớp DA24TTC
- Email: huynhthikimngan1990mwg@gmail.com - Điện thoại: 0865856707
- GVHD: ThS. Nguyễn Ngọc Đan Thanh

## Mô tả
Nền tảng web số hóa, quản lý và tra cứu điểm đến trên bản đồ số (Leaflet + OpenStreetMap) cho một địa bàn cụ thể (Trà Vinh), bộ dữ liệu thử nghiệm 30-50 điểm. Công nghệ: Node.js, PostgreSQL, HTML5, CSS3, Bootstrap 5, JavaScript, Leaflet, OpenStreetMap.

## Tiến độ
| Tuần | Nội dung | Trạng thái |
|---|---|---|
| 1 (12-18/10) | Khảo sát, Use Case, ERD, nguồn dữ liệu, repo, Leaflet mẫu | Hoàn thành phần lớn, xem `progress-report/` |
| 2 | CRUD danh mục/điểm đến, ảnh, chọn tọa độ, công bố | Chưa bắt đầu |
| 3 | Tìm kiếm/lọc, chi tiết, Haversine, yêu thích | Chưa bắt đầu |
| 4 | Hoàn thiện dữ liệu, kiểm thử, báo cáo | Chưa bắt đầu |

## Chạy bản đồ mẫu
```
npm start      # cần Node.js 18+; mở http://localhost:3000
```
Cần Internet để tải nền bản đồ OpenStreetMap. Hiện tại (tuần 1) trang chỉ hiển thị bản đồ và cho bấm để xem tọa độ; marker điểm đến sẽ lấy từ CSDL từ tuần 2.

## Bản đồ, tile layer và attribution
- Thư viện: Leaflet 1.9.4 (đặt trong `src/public/vendor/leaflet`).
- Tile layer: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, dùng cho bản đồ tương tác, không tải hàng loạt/prefetch tile theo Tile Usage Policy của OSMF.
- Attribution `© OpenStreetMap contributors` luôn hiển thị trên bản đồ, không được ẩn.

## Cài đặt CSDL
Sẽ bổ sung khi có schema (tuần 2). Thiết kế dữ liệu xem `docs/data-dictionary.md` và `docs/diagrams/erd.png`.

## Cấu trúc
- `src/` mã nguồn (`server.js`, `public/`)
- `data/candidates.csv` danh sách điểm đến ứng viên (id, name, category, coord_status; thêm cột lat, lon khi đã xác minh tọa độ)
- `docs/` Use Case, ERD, từ điển dữ liệu, nguồn dữ liệu
- `progress-report/` báo cáo tiến độ hằng tuần
- `thesis/` (doc, pdf, html, abs, refs), `setup/`

## Ghi chú dữ liệu
Dữ liệu chỉ lấy từ nguồn công khai có ghi nhận (`docs/data-sources.md`). Điểm chưa xác minh tọa độ sẽ không hiển thị trên bản đồ.

Bản đồ nền (c) OpenStreetMap contributors.
