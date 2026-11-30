# Từ điển dữ liệu (PostgreSQL)

Sơ đồ: `docs/diagrams/erd.png`. Lược đồ đã được cài đặt trong `db/schema.sql` (chạy bằng `npm run db:init`).

**Điều chỉnh khi cài đặt (tuần 2):** các điểm đến mới nhập chỉ có tên và loại hình, chưa kiểm chứng thông tin, nên `description`, `address`, `latitude`, `longitude` được phép để trống ở trạng thái `draft`/`inactive`. Ràng buộc `ck_published_complete` bắt buộc đủ bốn trường này khi `status = 'published'`; `ck_latlon_pair` bắt buộc nhập đủ cả vĩ độ và kinh độ hoặc để trống cả hai. Điều kiện về ảnh và nguồn dữ liệu được kiểm tra ở tầng ứng dụng.

## users
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | SERIAL | PK | |
| email | VARCHAR(150) | NOT NULL, UNIQUE | Tên đăng nhập |
| password_hash | VARCHAR(255) | NOT NULL | Mật khẩu băm |
| full_name | VARCHAR(100) | NOT NULL | |
| role | VARCHAR(10) | NOT NULL, CHECK (admin/user) | |
| status | VARCHAR(10) | NOT NULL, DEFAULT 'active' | active/locked |
| created_at | TIMESTAMP | DEFAULT now() | |

## categories
| id | SERIAL | PK | |
| name | VARCHAR(80) | NOT NULL, UNIQUE | Văn hóa - lịch sử, Tâm linh, Sinh thái - thiên nhiên, Ẩm thực, Vui chơi - trải nghiệm, Check-in / đặc trưng |
| slug | VARCHAR(100) | UNIQUE | |
| description | TEXT | | |
| status | VARCHAR(10) | NOT NULL, DEFAULT 'active' | Khóa thay cho xóa cứng khi danh mục đang được dùng |

## areas
| id | SERIAL | PK | |
| name | VARCHAR(100) | NOT NULL | Tên huyện/xã/phường |
| level | VARCHAR(10) | | |
| parent_id | INT | FK areas(id), NULL | |

## destinations
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | SERIAL | PK | |
| category_id | INT | FK categories, NOT NULL | Loại hình |
| area_id | INT | FK areas | Khu vực (phục vụ lọc) |
| created_by | INT | FK users | Người nhập |
| name | VARCHAR(200) | NOT NULL | Tên điểm đến |
| slug | VARCHAR(220) | UNIQUE | |
| short_desc | VARCHAR(300) | | Mô tả ngắn (popup) |
| description | TEXT | NULL (bắt buộc khi công bố) | Nội dung giới thiệu |
| address | VARCHAR(300) | NULL (bắt buộc khi công bố) | Số nhà/khóm/ấp, đường |
| ward | VARCHAR(100) | NULL (bắt buộc khi công bố, kiểm tra ở tầng ứng dụng) | Xã/phường, VD: Phường Trà Vinh |
| province | VARCHAR(100) | NULL (bắt buộc khi công bố, kiểm tra ở tầng ứng dụng) | Tỉnh, mặc định nhập "Vĩnh Long" |
| latitude | NUMERIC(9,6) | NULL (bắt buộc khi công bố), CHECK -90..90 | Vĩ độ |
| longitude | NUMERIC(9,6) | NULL (bắt buộc khi công bố), CHECK -180..180 | Kinh độ |
| status | VARCHAR(10) | NOT NULL, DEFAULT 'draft', CHECK (draft/published/inactive) | Chỉ `published` hiển thị công khai |
| opening_hours | VARCHAR(200) | NULL | Chỉ nhập khi có nguồn |
| ticket_price | NUMERIC(12,0) | NULL | |
| price_note | VARCHAR(200) | NULL | |
| visit_duration_min | INT | NULL | Thời gian tham quan dự kiến |
| phone / website / social_url | VARCHAR | NULL | Liên hệ |
| created_at / updated_at | TIMESTAMP | | |

Quy tắc công bố: để chuyển sang `published` cần đủ tên, loại hình, mô tả, địa chỉ, tọa độ hợp lệ, tối thiểu 1 ảnh (có ghi nguồn ảnh) và 1 nguồn dữ liệu. Điểm đang công bố không được xóa ảnh/nguồn cuối cùng.

## destination_images
| id | SERIAL | PK | |
| destination_id | INT | FK, ON DELETE CASCADE | |
| file_path | VARCHAR(300) | NOT NULL | |
| caption | VARCHAR(200) | | |
| image_source | VARCHAR(300) | NOT NULL | Nguồn/quyền sử dụng ảnh (không dùng ảnh không rõ nguồn) |
| is_cover | BOOLEAN | DEFAULT false | Ảnh đại diện |
| sort_order | INT | DEFAULT 0 | |

## services / destination_services
services(id PK, name UNIQUE, status); destination_services(destination_id FK, service_id FK, PK ghép) - quan hệ n-n.

## favorites
| user_id | INT | PK, FK users | |
| destination_id | INT | PK, FK destinations | |
| created_at | TIMESTAMP | DEFAULT now() | |

## data_sources
| id | SERIAL | PK | |
| destination_id | INT | FK, NOT NULL | |
| source_name | VARCHAR(150) | NOT NULL | |
| source_url | VARCHAR(500) | | |
| retrieved_at | DATE | | Ngày truy cập/cập nhật thông tin |
| note | TEXT | | |

## Ràng buộc nghiệp vụ
- Không xóa cứng danh mục/dịch vụ đang được tham chiếu: chuyển `status` sang khóa.
- Mật khẩu lưu dạng băm; email UNIQUE.
- favorites: PK ghép (user_id, destination_id) nên không thêm trùng.
- Giờ mở cửa, giá vé, liên hệ chỉ nhập khi có nguồn (ghi trong `data_sources`).
- Marker trên bản đồ lấy tọa độ từ bảng `destinations`, không gắn cứng trong mã JavaScript.
