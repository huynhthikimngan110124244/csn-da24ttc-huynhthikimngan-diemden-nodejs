# Ảnh (image) cho ứng dụng Node.js. Build từ thư mục gốc của repo (xem docker-compose.yml).
FROM node:22-alpine

WORKDIR /app

# Cài thư viện trước để Docker tận dụng cache khi mã nguồn thay đổi nhưng package.json không đổi
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Chép mã nguồn (các tệp không cần thiết đã loại bằng .dockerignore)
COPY . .

# Thư mục chứa ảnh tải lên: tạo sẵn và cho phép người dùng "node" (không phải root) ghi
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads

ENV NODE_ENV=production \
    PORT=3000
EXPOSE 3000

# Chạy bằng người dùng thường, không dùng quyền root
USER node

# Khởi tạo CSDL (an toàn khi chạy lại: chỉ nạp dữ liệu khi bảng còn trống) rồi bật máy chủ
CMD ["sh", "-c", "node db/init.js && node src/server.js"]
