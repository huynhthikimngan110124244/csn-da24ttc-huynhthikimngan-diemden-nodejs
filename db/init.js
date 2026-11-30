// Khởi tạo CSDL: tạo database (nếu chưa có), tạo bảng, nạp danh mục, tài khoản quản trị
// và danh sách điểm đến ứng viên từ data/candidates.csv (trạng thái "draft") khi CSDL còn trống. Chạy lại nhiều lần vẫn an toàn.
const fs = require('fs'), path = require('path');
const { Client } = require('pg');
const config = require('../src/config');
const { parseCsv, slugify, hashPassword } = require('../src/util');

(async () => {
  const url = new URL(config.databaseUrl);
  const dbName = decodeURIComponent(url.pathname.slice(1));
  const admin = new URL(config.databaseUrl); admin.pathname = '/postgres';
  let c = new Client({ connectionString: admin.toString() });
  try { await c.connect(); } catch (e) {
    console.error('Không kết nối được PostgreSQL: ' + e.message + '\nKiểm tra PostgreSQL đã chạy và DATABASE_URL trong file .env (user, mật khẩu, cổng).'); process.exit(1);
  }
  if (!(await c.query('SELECT 1 FROM pg_database WHERE datname=$1', [dbName])).rowCount) {
    await c.query('CREATE DATABASE "' + dbName.replace(/"/g, '""') + '" ENCODING \'UTF8\' TEMPLATE template0');
    console.log('Đã tạo database ' + dbName);
  }
  await c.end();

  c = new Client({
    connectionString: config.databaseUrl
});

await c.connect();

// Kiểm tra số lượng bảng hiện có trong schema public
const ketQuaKiemTra = await c.query(`
    SELECT COUNT(*) AS so_luong
    FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_type = 'BASE TABLE'
`);

const soLuongBang = Number(
    ketQuaKiemTra.rows[0].so_luong
);

// Chỉ tạo cấu trúc khi chưa có bảng nào
if (soLuongBang === 0) {
    const noiDungSQL = fs.readFileSync(
        path.join(__dirname, 'schema_3nf.sql'),
        'utf8'
    );

    await c.query('BEGIN');

    try {
        await c.query(noiDungSQL);
        await c.query('COMMIT');

        console.log('Đã tạo cấu trúc cơ sở dữ liệu 3NF.');
    } catch (loi) {
        await c.query('ROLLBACK');
        throw loi;
    }
} else {
    // Danh sách các bảng bắt buộc
    const danhSachBang = [
        'areas',
        'categories',
        'users',
        'services',
        'destinations',
        'favorites',
        'destination_images',
        'destination_services',
        'data_sources'
    ];

    // Lấy danh sách bảng hiện có
    const ketQuaDanhSachBang = await c.query(`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
    `);

    const danhSachBangHienCo = [];

    for (const bang of ketQuaDanhSachBang.rows) {
        danhSachBangHienCo.push(bang.table_name);
    }

    // Kiểm tra các bảng bắt buộc
    for (const tenBang of danhSachBang) {
        if (!danhSachBangHienCo.includes(tenBang)) {
            throw new Error(
                'Cơ sở dữ liệu thiếu bảng: ' + tenBang
            );
        }
    }

    // Kiểm tra cấu trúc bảng destinations
    const ketQuaCot = await c.query(`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
        AND table_name = 'destinations'
    `);

    const danhSachCot = [];

    for (const cot of ketQuaCot.rows) {
        danhSachCot.push(cot.column_name);
    }

    if (
        !danhSachCot.includes('area_id') ||
        danhSachCot.includes('ward') ||
        danhSachCot.includes('province')
    ) {
        throw new Error(
            'Cơ sở dữ liệu chưa đúng cấu trúc 3NF.'
        );
    }

    console.log(
        'Đã kiểm tra cấu trúc cơ bản, không tạo lại bảng.'
    );
}

// Thiết lập lại schema sử dụng
await c.query('SET search_path TO public');
// Nạp dữ liệu đơn vị hành chính
const ketQuaDemKhuVuc = await c.query(
    'SELECT COUNT(*) FROM areas'
);

const soLuongKhuVuc = Number(
    ketQuaDemKhuVuc.rows[0].count
);

if (soLuongKhuVuc === 0) {
    const duongDanFile = path.join(
        __dirname, '..', 'data', 'areas.csv'
    );

    const danhSachKhuVuc = parseCsv(
        fs.readFileSync(duongDanFile, 'utf8')
    );

    await c.query('BEGIN');

    try {
        for (const khuVuc of danhSachKhuVuc) {
            const maKhuVuc = Number(khuVuc.id);

            let maKhuVucCha = null;

            if (
                khuVuc.parent_id &&
                khuVuc.parent_id !== 'NULL'
            ) {
                maKhuVucCha = Number(khuVuc.parent_id);
            }

            await c.query(
                `INSERT INTO areas(id, name, level, parent_id)
                 VALUES($1, $2, $3, $4)`,
                [
                    maKhuVuc,
                    khuVuc.name,
                    khuVuc.level,
                    maKhuVucCha
                ]
            );
        }

        // Đồng bộ sequence với ID lớn nhất
        await c.query(`
            SELECT setval(
                'public.areas_id_seq',
                (SELECT MAX(id) FROM areas),
                true
            )
        `);

        await c.query('COMMIT');

        console.log(
            'Đã nạp ' + danhSachKhuVuc.length +
            ' đơn vị hành chính.'
        );

    } catch (loi) {
        await c.query('ROLLBACK');
        throw loi;
    }

} else {
    console.log(
        'Bảng areas đã có dữ liệu, giữ nguyên.'
    );
}
  // Tài khoản quản trị
  let r = await c.query("SELECT id FROM users WHERE email=$1", [config.adminEmail]);
  let adminId;
  if (r.rowCount) adminId = r.rows[0].id; else {
    adminId = (await c.query("INSERT INTO users(email,password_hash,full_name,role) VALUES($1,$2,'Quản trị viên','admin') RETURNING id",
      [config.adminEmail, hashPassword(config.adminPassword)])).rows[0].id;
    console.log('Đã tạo tài khoản quản trị: ' + config.adminEmail);
  }

  // Danh mục và điểm đến từ CSV: chỉ nạp khi bảng còn TRỐNG, để chạy lại lệnh (hoặc khởi động lại container)
  // không làm xuất hiện lại các điểm/danh mục đã bị xóa hoặc đổi tên trong trang quản trị.
  const count = async t => Number((await c.query('SELECT count(*) FROM ' + t)).rows[0].count);
  const rows = parseCsv(fs.readFileSync(path.join(__dirname, '..', 'data', 'candidates.csv'), 'utf8'));
  // Nạp dữ liệu danh mục
if (await count('categories') === 0) {
    const duongDanDanhMuc = path.join(
        __dirname, '..', 'data', 'categories.csv'
    );

    const danhSachDanhMuc = parseCsv(
        fs.readFileSync(duongDanDanhMuc, 'utf8')
    );

    await c.query('BEGIN');

    try {
        for (const danhMuc of danhSachDanhMuc) {
            const maDanhMuc = Number(danhMuc.id);

            let moTa = null;

            if (
                danhMuc.description &&
                danhMuc.description !== 'NULL'
            ) {
                moTa = danhMuc.description;
            }

            await c.query(
                `INSERT INTO categories(
                    id,
                    name,
                    slug,
                    description,
                    status
                )
                VALUES($1, $2, $3, $4, $5)`,
                [
                    maDanhMuc,
                    danhMuc.name,
                    danhMuc.slug,
                    moTa,
                    danhMuc.status
                ]
            );
        }

        // Đồng bộ sequence
        await c.query(`
            SELECT setval(
                'public.categories_id_seq',
                (SELECT MAX(id) FROM categories),
                true
            )
        `);

        await c.query('COMMIT');

        console.log(
            'Đã nạp ' + danhSachDanhMuc.length +
            ' danh mục.'
        );

    } catch (loi) {
        await c.query('ROLLBACK');
        throw loi;
    }

} else {
    console.log(
        'Bảng categories đã có dữ liệu, giữ nguyên.'
    );
}

  // Nạp danh sách điểm đến ứng viên
if (await count('destinations') === 0) {
    let soLuongDiemDen = 0;

    await c.query('BEGIN');

    try {
        for (const diemDen of rows) {
            const tenDiemDen = diemDen.name.trim();
            const tenDanhMuc = diemDen.category.trim();
            const slug = slugify(tenDiemDen);

            // Tìm mã danh mục tương ứng
            const ketQuaDanhMuc = await c.query(
                'SELECT id FROM categories WHERE name = $1',
                [tenDanhMuc]
            );

            if (ketQuaDanhMuc.rowCount === 0) {
                throw new Error(
                    'Không tìm thấy danh mục: ' + tenDanhMuc
                );
            }

            const maDanhMuc = ketQuaDanhMuc.rows[0].id;

            // Thêm điểm đến ở trạng thái nháp
            const ketQuaThem = await c.query(
                `INSERT INTO destinations(
                    category_id,
                    created_by,
                    name,
                    slug,
                    status
                )
                VALUES($1, $2, $3, $4, 'draft')
                ON CONFLICT (slug) DO NOTHING`,
                [
                    maDanhMuc,
                    adminId,
                    tenDiemDen,
                    slug
                ]
            );

            soLuongDiemDen += ketQuaThem.rowCount;
        }

        await c.query('COMMIT');

        console.log(
            'Đã nạp ' + soLuongDiemDen +
            ' điểm đến ứng viên.'
        );

    } catch (loi) {
        await c.query('ROLLBACK');
        throw loi;
    }

} else {
    console.log(
        'Bảng destinations đã có dữ liệu, giữ nguyên.'
    );
}
  console.log('Tổng điểm đến trong CSDL: ' + await count('destinations') + '.');
  await c.end();
})().catch(e => { console.error(e); process.exit(1); });
