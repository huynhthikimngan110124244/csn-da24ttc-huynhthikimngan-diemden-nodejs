# Xây dựng nền tảng số hóa thông tin điểm đến tích hợp bản đồ số

Thực tập đồ án cơ sở ngành - Khoa Công nghệ Thông tin, Trường Kỹ thuật và Công nghệ.

- Sinh viên: Huỳnh Thị Kim Ngân - MSSV 110124244 - Lớp DA24TTC
- Email: huynhthikimngan1990mwg@gmail.com - Điện thoại: 0865856707
- GVHD: ThS. Nguyễn Ngọc Đan Thanh

## Mô tả
Nền tảng web **số hóa thông tin điểm đến** (địa điểm tham quan, tâm linh, ẩm thực, vui chơi... tại Trà Vinh) thành một cơ sở dữ liệu có kiểm soát, sau đó **tích hợp bản đồ số** (Leaflet + OpenStreetMap) để tra cứu. Trọng tâm là CSDL và quy trình số hóa dữ liệu; bản đồ chỉ hiển thị dữ liệu lấy từ CSDL.

Quy trình số hóa: người quản trị nhập thông tin điểm đến ở trạng thái **nháp**, bổ sung ảnh (ghi nguồn ảnh), nguồn dữ liệu và tọa độ, rồi **công bố**. Chỉ điểm đã công bố mới hiện trên bản đồ công khai. Điều kiện công bố: đủ mô tả, địa chỉ, tọa độ, ít nhất 1 ảnh có nguồn và 1 nguồn dữ liệu.

Công nghệ: Node.js, PostgreSQL, HTML5, CSS3, Bootstrap 5, JavaScript, Leaflet, OpenStreetMap.

## Tiến độ
| Tuần | Nội dung | Trạng thái |
|---|---|---|
| 1 (12-18/10) | Khảo sát, Use Case, ERD, nguồn dữ liệu, repo, Leaflet mẫu | Hoàn thành phần lớn, xem `progress-report/` |
| 2 | **Số hóa CSDL**: dựng PostgreSQL theo ERD, trang quản trị (đăng nhập, CRUD danh mục và điểm đến, ảnh, nguồn dữ liệu, chọn tọa độ, công bố) | Đã dựng bản đầu; chưa nhập/kiểm chứng dữ liệu 43 điểm |
| 3 | Gắn bản đồ vào CSDL, tìm kiếm/lọc trên bản đồ, chi tiết điểm đến, điểm lân cận (Haversine), yêu thích | Đã có: bản đồ đọc từ CSDL, tìm kiếm/lọc, trang chi tiết riêng (`/diem/:id`), điểm và dịch vụ lân cận (Haversine), xã/phường - tỉnh, kiểm tra tọa độ. Chưa làm: đăng ký/đăng nhập người dùng và yêu thích, nút chỉ đường (UC17) |
| 4 | Hoàn thiện dữ liệu đã kiểm chứng, kiểm thử, báo cáo | Chưa bắt đầu |

## Cài đặt và chạy
Yêu cầu: **Node.js 18+** và **PostgreSQL 12+** (nhớ mật khẩu của tài khoản `postgres` khi cài).

```
npm install                      # cài thư viện (pg)
copy .env.example .env           # Windows (macOS/Linux: cp .env.example .env)
```
Mở file `.env` bằng Notepad, sửa `MAT_KHAU_POSTGRES` thành mật khẩu PostgreSQL của bạn (và đổi `ADMIN_PASSWORD`). Sau đó:
```
npm run db:init                  # tạo database, các bảng, tài khoản quản trị, nạp 43 điểm ứng viên (trạng thái nháp)
npm start                        # mở http://localhost:3000
npm test                         # kiểm thử công thức Haversine và hàm đối chiếu địa chỉ
```
- Bản đồ công khai: http://localhost:3000
- Trang quản trị: http://localhost:3000/admin (đăng nhập bằng `ADMIN_EMAIL` / `ADMIN_PASSWORD` trong `.env`)

Lệnh `npm run db:init` chạy lại nhiều lần vẫn an toàn (kể cả khi CSDL tạo từ phiên bản cũ: nó tự bổ sung cột `ward`, `province` mà không mất dữ liệu): chỉ nạp danh sách ban đầu khi CSDL còn trống, không ghi đè những gì đã sửa trong trang quản trị. Cần Internet để tải nền bản đồ OpenStreetMap. Ban đầu bản đồ chưa có marker nào vì cả 43 điểm đang ở trạng thái nháp; sau khi nhập đủ thông tin và công bố trong trang quản trị, marker sẽ xuất hiện.

## Triển khai bằng Docker
Chạy cả ứng dụng và PostgreSQL bằng một lệnh, không cần cài riêng Node.js và PostgreSQL (chỉ cần Docker Desktop):
```
cd docker
copy .env.example .env           # đặt POSTGRES_PASSWORD và ADMIN_PASSWORD trong docker/.env
docker compose up -d --build     # mở http://localhost:3000
```
Chi tiết kiến trúc, lệnh, sao lưu, triển khai lên máy chủ: `docs/trien-khai-docker.md`.

## Bản đồ, tile layer và attribution
- Thư viện: Leaflet 1.9.4 (`src/public/vendor/leaflet`), giao diện Bootstrap 5.3.3 (`src/public/vendor/bootstrap`).
- Tile layer: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, dùng cho bản đồ tương tác, không tải hàng loạt/prefetch tile theo Tile Usage Policy của OSMF.
- Attribution `© OpenStreetMap contributors` luôn hiển thị trên bản đồ, không được ẩn.
- Marker lấy tọa độ từ bảng `destinations`, không gắn cứng trong JavaScript.

## Cơ sở dữ liệu
Lược đồ: `db/schema.sql` (9 bảng: users, categories, areas, destinations, destination_images, services, destination_services, favorites, data_sources). Mô tả từng cột: `docs/data-dictionary.md`; sơ đồ: `docs/diagrams/erd.png`.

## Cấu trúc
- `src/` mã nguồn: `server.js` (API + máy chủ), `db.js`, `config.js`, `util.js`, `public/` (giao diện `index.html` bản đồ, `admin.html` quản trị)
- `db/` lược đồ `schema.sql` và script khởi tạo `init.js`
- `docker/` `Dockerfile`, `docker-compose.yml`, `.env.example` để triển khai bằng Docker
- `data/candidates.csv` danh sách điểm đến ứng viên (id, name, category, coord_status; có thể thêm cột lat, lon khi đã xác minh tọa độ)
- `docs/` Use Case, ERD, từ điển dữ liệu, nguồn dữ liệu, danh sách điểm đến
- `progress-report/` báo cáo tiến độ hằng tuần
- `thesis/` (doc, pdf, html, abs, refs), `setup/`
- `uploads/` ảnh tải lên từ trang quản trị (không đưa lên GitHub); `.env` cấu hình riêng (không đưa lên GitHub)

## Ghi chú dữ liệu
Dữ liệu chỉ lấy từ nguồn công khai có ghi nhận (`docs/data-sources.md`). Điểm chưa kiểm chứng thông tin và tọa độ để ở trạng thái nháp, không hiển thị trên bản đồ.

Bản đồ nền (c) OpenStreetMap contributors.
