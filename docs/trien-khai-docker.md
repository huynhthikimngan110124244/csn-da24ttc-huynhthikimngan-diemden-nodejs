# Triển khai hệ thống bằng Docker

## 1. Docker là gì, vì sao dùng cho đề tài
Docker đóng gói ứng dụng cùng môi trường chạy của nó (hệ điều hành rút gọn, Node.js, thư viện) vào một **container**. Container chạy giống nhau trên mọi máy, nên người khác (giáo viên, người chấm, máy chủ thật) chỉ cần cài Docker rồi chạy một lệnh, **không phải cài riêng Node.js và PostgreSQL**, không phải sửa cấu hình thủ công.

| Khái niệm | Ý nghĩa trong dự án |
|---|---|
| **Image** (ảnh) | "Khuôn" tạo container. Ứng dụng web được build từ `docker/Dockerfile`; PostgreSQL dùng image chính thức `postgres:17-alpine`. |
| **Container** | Một tiến trình đang chạy từ image. Hệ thống có 2 container: `app` và `db`. |
| **Volume** | Nơi lưu dữ liệu bền vững ngoài container: `pgdata` (CSDL) và `uploads` (ảnh tải lên). Xóa container không mất dữ liệu. |
| **Docker Compose** | Tệp `docker/docker-compose.yml` khai báo cả hệ thống để bật/tắt bằng một lệnh. |

## 2. Kiến trúc triển khai
```
Trình duyệt ──http://localhost:3000──▶  [ container app ]  ──postgres://db:5432──▶  [ container db ]
                                         Node.js (src/server.js)                       PostgreSQL 17
                                              │                                            │
                                         volume uploads                              volume pgdata
                                         (ảnh tải lên)                               (dữ liệu CSDL)
```
- Hai container nằm chung một mạng nội bộ do Compose tạo. Ứng dụng gọi CSDL bằng tên dịch vụ `db`, không dùng `localhost`.
- Chỉ cổng **3000** (web) được mở ra máy chủ. Cổng 5432 của PostgreSQL **không** mở ra ngoài nên CSDL không bị truy cập trực tiếp từ bên ngoài.
- Container `app` chờ `db` báo sẵn sàng (healthcheck `pg_isready`) rồi mới chạy.
- Khi khởi động, `app` chạy `node db/init.js` (tạo bảng, tài khoản quản trị, nạp 43 điểm ứng viên **chỉ khi CSDL còn trống**) rồi `node src/server.js`.

## 3. Các tệp liên quan (thư mục `docker/` và gốc repo)
- `docker/Dockerfile`: dựa trên `node:22-alpine`; cài thư viện bằng `npm ci --omit=dev`; chép mã nguồn; tạo thư mục `uploads` cho người dùng `node`; chạy bằng người dùng thường (không phải root).
- `docker/docker-compose.yml`: khai báo 2 dịch vụ, 2 volume, cổng, biến môi trường, thứ tự khởi động và kiểm tra sức khỏe (healthcheck) cho cả CSDL lẫn ứng dụng.
- `docker/.env.example`: mẫu mật khẩu CSDL, tài khoản quản trị, cổng. Sao chép thành `docker/.env` (file này không đưa lên GitHub).
- `.dockerignore`: loại `node_modules`, `.git`, `.env`, `uploads`, tài liệu... khỏi ảnh để ảnh nhẹ và không lộ mật khẩu.

## 4. Cách chạy trên Windows
1. Cài **Docker Desktop** (https://www.docker.com/products/docker-desktop/). Bản cài sẽ bật WSL 2 nếu cần; có thể phải khởi động lại máy, và cần bật ảo hóa (Virtualization) trong BIOS nếu máy chưa bật. Mở Docker Desktop và chờ biểu tượng báo "Running".
2. Nếu đang chạy `npm start` thì tắt đi (nhấn `Ctrl + C`) để khỏi trùng cổng 3000.
3. Mở cmd trong thư mục `docker` của dự án:
   ```
   copy .env.example .env
   notepad .env
   ```
   Đặt `POSTGRES_PASSWORD` (chỉ chữ và số) và `ADMIN_PASSWORD`, lưu lại.
4. Chạy:
   ```
   docker compose up -d --build
   ```
   Lần đầu Docker tải image và build nên mất vài phút.
5. Mở `http://localhost:3000` (bản đồ) và `http://localhost:3000/admin` (quản trị, đăng nhập bằng `ADMIN_EMAIL` / `ADMIN_PASSWORD`).

Máy dùng Linux/macOS làm tương tự (`cp` thay cho `copy`).

### Cập nhật khi có phiên bản mã nguồn mới
Sau khi chép mã mới (hoặc `git pull`), chạy lại `docker compose up -d --build` trong thư mục `docker`. Khi khởi động, `db/init.js` chạy lại `schema.sql`; các cột mới (ví dụ `ward`, `province`) được thêm vào CSDL cũ bằng `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` nên **dữ liệu hiện có không bị mất** và không cần xóa volume.

## 5. Lệnh thường dùng (chạy trong thư mục `docker`)
| Việc cần làm | Lệnh |
|---|---|
| Xem trạng thái | `docker compose ps` |
| Xem nhật ký ứng dụng | `docker compose logs -f app` |
| Dừng (giữ dữ liệu) | `docker compose down` |
| Bật lại | `docker compose up -d` |
| Build lại sau khi sửa mã | `docker compose up -d --build` |
| **Xóa cả dữ liệu** (CSDL và ảnh) | `docker compose down -v` (**cẩn thận, không hoàn tác được**) |

## 6. Sao lưu và khôi phục
```
docker compose exec db pg_dump -U postgres diemden > sao-luu-diemden.sql       (sao lưu CSDL)
docker compose cp app:/app/uploads ./sao-luu-uploads                            (sao lưu ảnh)
docker compose exec -T db psql -U postgres diemden < sao-luu-diemden.sql        (khôi phục CSDL)
```
Trên Windows nên chạy các lệnh sao lưu/khôi phục trong **cmd** (PowerShell ghi tệp bằng mã hóa UTF-16 nên khôi phục sẽ lỗi). Tệp sao lưu chứa dữ liệu và mật khẩu quản trị đã băm, nên không đưa lên GitHub.

## 6b. Chuyển dữ liệu đang có trên máy (PostgreSQL cài trực tiếp) vào Docker
Dùng khi bạn đã nhập nhiều điểm đến trên máy và muốn bản Docker có đúng dữ liệu đó. Làm trong **cmd**, thư mục `docker`:
```
"C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" -U postgres -d diemden --no-owner -f diemden.sql
docker compose up -d db
docker compose exec -T db psql -U postgres diemden < diemden.sql
docker compose up -d --build
docker compose cp ..\uploads\. app:/app/uploads
docker compose exec -u root app chown -R node:node /app/uploads
```
Giải thích: bước 1 xuất CSDL ra tệp (hỏi mật khẩu PostgreSQL trên máy); bước 2-3 bật riêng CSDL trong Docker và nạp dữ liệu vào đó **trước khi** ứng dụng chạy, để ứng dụng không nạp 43 điểm ứng viên chồng lên; bước 4 bật ứng dụng; bước 5-6 chép ảnh đã tải lên và trả quyền sở hữu cho người dùng `node`. Lưu ý tài khoản quản trị lúc này là tài khoản đã có trong tệp sao lưu, nên đăng nhập bằng mật khẩu quản trị **cũ** trên máy, không phải `ADMIN_PASSWORD` trong `docker/.env`. Nếu `pg_dump` không tìm thấy, kiểm tra lại đường dẫn thư mục cài PostgreSQL. Tệp `diemden.sql` chứa dữ liệu nên không đưa lên GitHub.

## 6c. Xử lý sự cố thường gặp
| Hiện tượng | Nguyên nhân và cách xử lý |
|---|---|
| `Cannot connect to the Docker daemon` / lỗi pipe `dockerDesktopLinuxEngine` | Docker Desktop chưa chạy. Mở Docker Desktop, chờ biểu tượng báo Running rồi chạy lại |
| `required variable POSTGRES_PASSWORD is missing` | Chưa tạo `docker/.env`. Chạy `copy .env.example .env` rồi sửa |
| `port is already allocated` / không mở được cổng 3000 | Đang chạy `npm start` hoặc chương trình khác chiếm cổng 3000. Tắt nó hoặc đặt `APP_PORT=3001` trong `docker/.env` rồi mở `http://localhost:3001` |
| Container `app` cứ khởi động lại | Xem lỗi bằng `docker compose logs app`. Thường do mật khẩu trong `.env` đổi sau khi volume `pgdata` đã được tạo với mật khẩu cũ: đổi lại cho khớp, hoặc xóa dữ liệu bằng `docker compose down -v` (chỉ khi chấp nhận mất dữ liệu) |
| Bản đồ trống (không có nền) | Máy không có Internet nên không tải được ô bản đồ OpenStreetMap |
| Đăng nhập `/admin` bị đăng xuất sau khi khởi động lại | Bình thường: phiên lưu trong bộ nhớ của tiến trình (xem mục 8) |

## 7. Triển khai lên máy chủ thật (ví dụ VPS Linux)
1. Cài Docker và Docker Compose trên máy chủ.
2. `git clone` repo, vào thư mục `docker`, tạo `.env` với mật khẩu mạnh.
3. `docker compose up -d --build`.
4. Đặt một reverse proxy (Nginx hoặc Caddy) phía trước cổng 3000 để có tên miền và HTTPS. Khi chạy trên HTTPS, nên bổ sung thuộc tính `Secure` cho cookie đăng nhập (hiện chưa bật vì đang chạy `http://localhost`).
5. Chỉ mở cổng 80/443 ra Internet; không mở 5432.

## 8. Lưu ý bảo mật và hạn chế hiện tại
- Mật khẩu nằm trong `docker/.env`, không ghi vào mã nguồn hay Dockerfile; `.gitignore` và `.dockerignore` đều loại tệp này.
- Phiên đăng nhập quản trị lưu trong bộ nhớ của tiến trình, nên khởi động lại container thì phải đăng nhập lại. Phù hợp quy mô đồ án, chưa dành cho chạy nhiều bản sao song song.
- Bản đồ nền lấy từ máy chủ OpenStreetMap nên máy chạy hệ thống cần có Internet.
- Nên cố định phiên bản image (`postgres:17-alpine`, `node:22-alpine`) như hiện tại để môi trường ổn định.

## 9. Xử lý sự cố thường gặp
| Hiện tượng | Cách xử lý |
|---|---|
| `required variable ... is missing` | Chưa tạo `docker/.env`, hoặc thiếu `POSTGRES_PASSWORD` / `ADMIN_PASSWORD`. |
| `port is already allocated` (cổng 3000) | Đang chạy `npm start` hoặc chương trình khác; tắt nó hoặc đặt `APP_PORT=3001` trong `docker/.env`. |
| `app` khởi động lại liên tục | Xem `docker compose logs app`; thường do sai mật khẩu CSDL. Nếu đã đổi `POSTGRES_PASSWORD` sau lần chạy đầu thì CSDL cũ vẫn giữ mật khẩu cũ: đặt lại mật khẩu cũ hoặc `docker compose down -v` (mất dữ liệu). |
| Docker Desktop không khởi động | Bật ảo hóa trong BIOS, bật WSL 2, khởi động lại máy. |
