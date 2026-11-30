-- Lược đồ CSDL: Nền tảng số hóa thông tin điểm đến (PostgreSQL 12+)
-- Khớp docs/data-dictionary.md và docs/diagrams/erd.png.
-- Điểm ở trạng thái 'draft' được phép thiếu mô tả/địa chỉ/tọa độ (đang chờ kiểm chứng);
-- ràng buộc ck_published_complete bắt buộc đủ thông tin khi chuyển sang 'published'.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name     VARCHAR(100) NOT NULL,
  role          VARCHAR(10)  NOT NULL CHECK (role IN ('admin','user')),
  status        VARCHAR(10)  NOT NULL DEFAULT 'active' CHECK (status IN ('active','locked')),
  created_at    TIMESTAMP    NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(80)  NOT NULL UNIQUE,
  slug        VARCHAR(100) UNIQUE,
  description TEXT,
  status      VARCHAR(10)  NOT NULL DEFAULT 'active' CHECK (status IN ('active','locked'))
);

CREATE TABLE IF NOT EXISTS areas (
  id        SERIAL PRIMARY KEY,
  name      VARCHAR(100) NOT NULL,
  level     VARCHAR(10),
  parent_id INT REFERENCES areas(id)
);

CREATE TABLE IF NOT EXISTS destinations (
  id                 SERIAL PRIMARY KEY,
  category_id        INT NOT NULL REFERENCES categories(id),
  area_id            INT REFERENCES areas(id),
  created_by         INT REFERENCES users(id),
  name               VARCHAR(200) NOT NULL,
  slug               VARCHAR(220) UNIQUE,
  short_desc         VARCHAR(300),
  description        TEXT,
  address            VARCHAR(300),
  ward               VARCHAR(100),
  province           VARCHAR(100),
  latitude           NUMERIC(9,6) CHECK (latitude  BETWEEN -90  AND 90),
  longitude          NUMERIC(9,6) CHECK (longitude BETWEEN -180 AND 180),
  status             VARCHAR(10) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','inactive')),
  opening_hours      VARCHAR(200),
  ticket_price       NUMERIC(12,0),
  price_note         VARCHAR(200),
  visit_duration_min INT,
  phone              VARCHAR(30),
  website            VARCHAR(300),
  social_url         VARCHAR(300),
  created_at         TIMESTAMP NOT NULL DEFAULT now(),
  updated_at         TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT ck_latlon_pair CHECK ((latitude IS NULL) = (longitude IS NULL)),
  CONSTRAINT ck_published_complete CHECK (
    status <> 'published' OR (
      description IS NOT NULL AND address IS NOT NULL AND latitude IS NOT NULL AND longitude IS NOT NULL))
);
-- CSDL tạo từ phiên bản cũ (chưa có xã/phường, tỉnh) được bổ sung cột khi chạy lại "npm run db:init".
ALTER TABLE destinations ADD COLUMN IF NOT EXISTS ward     VARCHAR(100);
ALTER TABLE destinations ADD COLUMN IF NOT EXISTS province VARCHAR(100);
CREATE INDEX IF NOT EXISTS idx_destinations_category ON destinations(category_id);
CREATE INDEX IF NOT EXISTS idx_destinations_status   ON destinations(status);

CREATE TABLE IF NOT EXISTS destination_images (
  id             SERIAL PRIMARY KEY,
  destination_id INT NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  file_path      VARCHAR(300) NOT NULL,
  caption        VARCHAR(200),
  image_source   VARCHAR(300) NOT NULL,
  is_cover       BOOLEAN NOT NULL DEFAULT false,
  sort_order     INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS services (
  id     SERIAL PRIMARY KEY,
  name   VARCHAR(100) NOT NULL UNIQUE,
  status VARCHAR(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active','locked'))
);

CREATE TABLE IF NOT EXISTS destination_services (
  destination_id INT NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  service_id     INT NOT NULL REFERENCES services(id),
  PRIMARY KEY (destination_id, service_id)
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id        INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  destination_id INT NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  created_at     TIMESTAMP NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, destination_id)
);

CREATE TABLE IF NOT EXISTS data_sources (
  id             SERIAL PRIMARY KEY,
  destination_id INT NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  source_name    VARCHAR(150) NOT NULL,
  source_url     VARCHAR(500),
  retrieved_at   DATE,
  note           TEXT
);
