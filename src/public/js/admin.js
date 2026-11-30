// Trang quản trị: số hóa (nhập, sửa, kiểm duyệt, công bố) thông tin điểm đến trong CSDL.
const $ = id => document.getElementById(id);
// Tên hiển thị và màu sắc của từng trạng thái điểm đến.
const STATUS = {
    draft: ['Nháp', 'secondary'],
    published: ['Đã công bố', 'success'],
    archived: ['Ngừng hiển thị', 'warning']
};
const MAX_IMAGE = 4 * 1024 * 1024;
// Danh sách danh mục điểm đến.
let categories = [];

// Danh sách đơn vị hành chính.
let danhSachDonViHanhChinh = [];

// Điểm đến đang chỉnh sửa (null là đang thêm mới).
let current = null;

function h(tag, attrs, ...kids) { // dựng DOM bằng textContent để tránh XSS từ dữ liệu nhập
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(kid));
  return e;
}
const show = (el, on) => el.classList.toggle('d-none', !on);
const modal = id => bootstrap.Modal.getOrCreateInstance($(id));

async function api(method, url, body) {
  const res = await fetch(url, { method, headers: { 'X-Requested-With': 'fetch', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !url.startsWith('/api/auth/login')) { showLogin(); throw new Error(data.error || 'Chưa đăng nhập.'); }
  if (!res.ok) throw new Error(data.error || 'Có lỗi xảy ra.');
  return data;
}
const err = (id, msg) => { const e = $(id); e.textContent = msg || ''; show(e, !!msg); };

// ---------- đăng nhập ----------
function showLogin() { show($('loginView'), true); show($('dashView'), false); show($('logout'), false); $('who').textContent = ''; }
 // Hiển thị trang quản trị sau khi đăng nhập thành công.
async function enter(user) {
    // Kiểm tra quyền quản trị.
    if (user.role !== 'admin') {
        showLogin();

        err('lErr', 'Tài khoản "' + user.email +
            '" không có quyền quản trị. Hãy đăng nhập bằng tài khoản quản trị viên.');

        return;
    }

    // Hiển thị giao diện quản trị.
    show($('loginView'), false);
    show($('dashView'), true);
    show($('logout'), true);

    // Hiển thị thông tin quản trị viên.
    $('who').textContent = user.full_name + ' (' + user.email + ')';

    // Tải danh sách danh mục.
    await loadCategories();

    // Tải danh sách đơn vị hành chính.
    await loadAreas();

    // Cập nhật thống kê và danh sách dữ liệu.
    await refreshAll();
}
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault(); err('lErr');
  try { const u = await api('POST', '/api/auth/login', { email: $('lEmail').value, password: $('lPass').value }); $('lPass').value = ''; await enter(u); }
  catch (x) { err('lErr', x.message); }
});
$('logout').addEventListener('click', async () => { await api('POST', '/api/auth/logout').catch(() => {}); showLogin(); });
api('GET', '/api/auth/me').then(enter).catch(showLogin);

// ---------- tab ----------
document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('active', x === b));
  show($('tabDest'), b.dataset.tab === 'dest'); show($('tabCat'), b.dataset.tab === 'cat');
}));

// ---------- thống kê + danh sách ----------
async function refreshAll() { await Promise.all([loadStats(), loadDest(), renderCategories()]); }
// Tải và hiển thị số liệu thống kê điểm đến.
async function loadStats() {
    const thongKe = await api('GET', '/api/admin/stats');

    // Tạo nhãn hiển thị số liệu thống kê.
    function taoNhan(tieuDe, giaTri, mauSac) {
        return h('span', {
            class: 'badge text-bg-' + mauSac + ' fs-6 fw-normal'
        }, tieuDe + ': ' + giaTri);
    }

    // Hiển thị các số liệu thống kê.
    $('stats').replaceChildren(
        taoNhan('Tổng điểm', thongKe.total, 'dark'),
        taoNhan('Đã công bố', thongKe.published, 'success'),
        taoNhan('Nháp', thongKe.draft, 'secondary'),
        taoNhan('Ngừng', thongKe.archived, 'warning'),
        taoNhan('Đã có tọa độ',
            thongKe.with_coords + '/' + thongKe.total, 'info')
    );
}
async function loadCategories() {
  categories = await api('GET', '/api/admin/categories');
  const fcat = $('fcat'), v = fcat.value;
  fcat.replaceChildren(h('option', { value: '' }, 'Tất cả loại hình'), ...categories.map(c => h('option', { value: c.id }, c.name)));
  fcat.value = v;
}
// Tải danh sách đơn vị hành chính từ cơ sở dữ liệu.
async function loadAreas() {
    danhSachDonViHanhChinh = await api(
        'GET',
        '/api/admin/areas'
    );
}
async function loadDest() {
  const p = new URLSearchParams();
  if ($('fq').value.trim()) p.set('q', $('fq').value.trim());
  if ($('fcat').value) p.set('category', $('fcat').value);
  if ($('fst').value) p.set('status', $('fst').value);
  const list = await api('GET', '/api/admin/destinations?' + p);
  $('destRows').replaceChildren(...(list.length ? list.map(d => h('tr', {},
    h('td', {}, d.id), h('td', { class: 'name' }, d.name), h('td', {}, d.category),
    h('td', {}, h('span', { class: 'badge text-bg-' + STATUS[d.status][1] }, STATUS[d.status][0])),
    h('td', {}, d.lat != null ? '✓' : '—'), h('td', {}, d.image_count), h('td', {}, d.source_count),
    h('td', { class: 'text-nowrap text-end' },
      h('button', { class: 'btn btn-sm btn-outline-primary me-1', onclick: () => openDest(d.id) }, 'Sửa'),
      h('button', { class: 'btn btn-sm btn-outline-danger', onclick: () => delDest(d) }, 'Xóa'))))
    : [h('tr', {}, h('td', { colspan: 8, class: 'text-center text-muted py-3' }, 'Không có điểm đến nào.'))]));
}
let t; $('fq').addEventListener('input', () => { clearTimeout(t); t = setTimeout(loadDest, 250); });
$('fcat').addEventListener('change', loadDest); $('fst').addEventListener('change', loadDest);

async function delDest(d) {
  if (!confirm(`Xóa vĩnh viễn điểm đến "${d.name}" cùng ảnh và nguồn dữ liệu của nó?\n(Nếu chỉ muốn ẩn khỏi bản đồ, hãy đổi trạng thái sang "Ngừng hiển thị".)`)) return;
  try { await api('DELETE', '/api/admin/destinations/' + d.id); await refreshAll(); } catch (x) { alert(x.message); }
}

// ---------- form điểm đến ----------
let pickMap, pickMarker;
const form = $('destForm');
const F = n => form.elements[n];
// Hiển thị danh sách đơn vị hành chính trong form điểm đến.
function hienThiDonViHanhChinh() {
    const oDonViHanhChinh = $('area_id');

    // Xóa danh sách lựa chọn cũ.
    oDonViHanhChinh.replaceChildren(
        h('option', { value: '' }, '-- Chọn đơn vị hành chính --')
    );

    // Thêm từng đơn vị hành chính vào danh sách lựa chọn.
    for (const donVi of danhSachDonViHanhChinh) {
        let tenHienThi = donVi.name;

        if (donVi.level === 'province') {
            tenHienThi = donVi.name + ' (chưa xác định xã/phường)';
        }

        oDonViHanhChinh.append(
            h('option', { value: donVi.id }, tenHienThi)
        );
    }
}
// Tự động xác định tỉnh theo đơn vị hành chính được chọn.
function capNhatTinh() {
    const maDonViHanhChinh = Number($('area_id').value);

    const donViDuocChon = danhSachDonViHanhChinh.find(
        function(donVi) {
            return Number(donVi.id) === maDonViHanhChinh;
        }
    );

    // Chưa chọn đơn vị hành chính.
    if (!donViDuocChon) {
        $('province').value = '';
        return;
    }

    // Nếu đơn vị được chọn là tỉnh.
    if (donViDuocChon.level === 'province') {
        $('province').value = donViDuocChon.name;
    }

    // Nếu đơn vị được chọn là xã hoặc phường.
    else if (donViDuocChon.level === 'ward') {
        $('province').value = donViDuocChon.province_name || '';
    }
}
// Cập nhật tên tỉnh khi người dùng thay đổi đơn vị hành chính.
$('area_id').addEventListener('change', capNhatTinh);
function setXY(lat, lon, fly) {
  if (lat == null || lon == null || isNaN(lat) || isNaN(lon)) { if (pickMarker) { pickMap.removeLayer(pickMarker); pickMarker = null; } F('lat').value = F('lon').value = ''; return; }
  F('lat').value = Number(lat).toFixed(6); F('lon').value = Number(lon).toFixed(6);
  if (!pickMarker) {
    pickMarker = L.marker([lat, lon], { draggable: true }).addTo(pickMap);
    pickMarker.on('dragend', () => { const p = pickMarker.getLatLng(); setXY(p.lat, p.lng); });
  } else pickMarker.setLatLng([lat, lon]);
  if (fly) pickMap.setView([lat, lon], Math.max(pickMap.getZoom(), 15));
}
function ensureMap() {
  if (pickMap) return;
  pickMap = L.map('pickMap').setView([9.9347, 106.3453], 11);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(pickMap);
  pickMap.on('click', e => setXY(e.latlng.lat, e.latlng.lng));
}
['lat', 'lon'].forEach(n => F(n).addEventListener('change', () => {
  const la = parseFloat(F('lat').value.replace(',', '.')), lo = parseFloat(F('lon').value.replace(',', '.'));
  if (isFinite(la) && isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180) setXY(la, lo, true);
}));
$('clearXY').addEventListener('click', () => setXY(null, null));

// Chuẩn bị dữ liệu cho form thêm và chỉnh sửa điểm đến.
function fillForm(diemDen) {
    // Đặt lại các ô nhập liệu.
    form.reset();

    // Xóa danh sách danh mục cũ.
    F('category_id').replaceChildren();

    // Hiển thị danh sách danh mục điểm đến.
    for (const danhMuc of categories) {
        if (danhMuc.status === 'active' ||
            (diemDen && danhMuc.id === diemDen.category_id)) {

            let tenDanhMuc = danhMuc.name;

            if (danhMuc.status !== 'active') {
                tenDanhMuc += ' (đã khóa)';
            }

            F('category_id').append(
                h('option', { value: danhMuc.id }, tenDanhMuc)
            );
        }
    }

    // Hiển thị danh sách đơn vị hành chính.
    hienThiDonViHanhChinh();

    // Nếu đang chỉnh sửa điểm đến.
    if (diemDen) {
        const danhSachTruong = [
            'name',
            'category_id',
            'short_desc',
            'description',
            'address',
            'area_id',
            'opening_hours',
            'ticket_price',
            'price_note',
            'visit_duration_min',
            'phone',
            'website',
            'social_url',
            'status'
        ];

        // Đưa dữ liệu đã lưu vào các ô nhập liệu.
        for (const tenTruong of danhSachTruong) {
            F(tenTruong).value = diemDen[tenTruong] ?? '';
        }
    }

    // Tự động xác định tỉnh.
    capNhatTinh();

    // Ẩn thông báo lỗi cũ.
    $('destErr').classList.add('d-none');
}
function renderExtra() {
  const d = current;
  show($('extra'), !!d); show($('newHint'), !d);
  if (!d) return;
  $('imgList').replaceChildren(...(d.images.length ? d.images.map(i => h('div', { class: 'text-center', style: 'width:130px' },
    h('img', { class: 'thumb', src: i.file_path, alt: i.caption || d.name }),
    h('div', { class: 'small text-muted text-truncate', title: i.image_source }, 'Nguồn: ' + i.image_source),
    i.is_cover ? h('span', { class: 'badge text-bg-success' }, 'Ảnh đại diện') : h('button', { class: 'btn btn-link btn-sm p-0', onclick: () => imgAct('PUT', i, '/cover') }, 'Đặt làm đại diện'),
    h('div', {}, h('button', { class: 'btn btn-link btn-sm text-danger p-0', onclick: () => { if (confirm('Xóa ảnh này?')) imgAct('DELETE', i, ''); } }, 'Xóa'))))
    : [h('span', { class: 'text-muted small' }, 'Chưa có ảnh.')]));
  $('srcList').replaceChildren(...(d.sources.length ? d.sources.map(s => h('li', { class: 'mb-1' },
    s.source_url ? h('a', { href: s.source_url, target: '_blank', rel: 'noopener noreferrer' }, s.source_name) : s.source_name,
    s.retrieved_at ? ' (' + s.retrieved_at + ')' : '', ' ',
    h('button', { class: 'btn btn-link btn-sm text-danger p-0', onclick: () => { if (confirm('Xóa nguồn này?')) srcDel(s); } }, 'xóa')))
    : [h('li', { class: 'text-muted' }, 'Chưa có nguồn dữ liệu.')]));
}

async function openDest(id) {
  err('destErr');
  try { current = id ? await api('GET', '/api/admin/destinations/' + id) : null; } catch (x) { alert(x.message); return; }
  $('destTitle').textContent = current ? 'Sửa điểm đến #' + current.id : 'Thêm điểm đến';
  fillForm(current); renderExtra();
  modal('destModal').show();
  setTimeout(() => { ensureMap(); pickMap.invalidateSize(); setXY(current?.lat, current?.lon, !!current?.lat); }, 300);
}
$('addDest').addEventListener('click', () => openDest(null));

// Thu thập dữ liệu từ form để gửi đến máy chủ.
function payload() {
    const duLieu = Object.fromEntries(
        new FormData(form).entries()
    );

    // Chuẩn hóa tọa độ.
    for (const tenTruong of ['lat', 'lon']) {
        duLieu[tenTruong] = String(duLieu[tenTruong]).replace(',', '.');
    }

    // Xử lý mã đơn vị hành chính.
    if (duLieu.area_id === '') {
        duLieu.area_id = null;
    } else {
        duLieu.area_id = Number(duLieu.area_id);
    }

    // Không gửi tên tỉnh vì máy chủ tự xác định từ area_id.
    delete duLieu.province;

    return duLieu;
}
$('destSave').addEventListener('click', async () => {
  if (!form.reportValidity()) return;
  err('destErr');
  try {
    const saved = current ? await api('PUT', '/api/admin/destinations/' + current.id, payload()) : await api('POST', '/api/admin/destinations', payload());
    const wasNew = !current; current = saved;
    $('destTitle').textContent = 'Sửa điểm đến #' + saved.id; renderExtra();
    const ok = $('destErr'); ok.className = 'alert alert-success py-2'; ok.textContent = wasNew ? 'Đã tạo. Bạn có thể thêm ảnh và nguồn dữ liệu bên dưới.' : 'Đã lưu.';
    if (saved.warnings && saved.warnings.length) { ok.className = 'alert alert-warning py-2'; ok.textContent += ' Lưu ý: ' + saved.warnings.join(' '); }
    await refreshAll();
  } catch (x) { const e = $('destErr'); e.className = 'alert alert-danger py-2'; e.textContent = x.message; }
});
$('destModal').addEventListener('hidden.bs.modal', () => { current = null; $('destErr').className = 'alert alert-danger py-2 d-none'; });

async function imgAct(method, img, suffix) {
  try { current = await api(method, `/api/admin/destinations/${current.id}/images/${img.id}${suffix}`); renderExtra(); await refreshAll(); }
  catch (x) { alert(x.message); }
}
$('imgAdd').addEventListener('click', async () => {
  const f = $('imgFile').files[0];
  if (!f) return alert('Hãy chọn một tệp ảnh.');
  if (f.size > MAX_IMAGE) return alert('Ảnh quá lớn (tối đa 4 MB).');
  if (!$('imgSource').value.trim()) return alert('Hãy ghi nguồn/quyền sử dụng ảnh.');
  const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
  try {
    current = await api('POST', `/api/admin/destinations/${current.id}/images`, { data, image_source: $('imgSource').value, caption: $('imgCaption').value });
    $('imgFile').value = ''; $('imgSource').value = ''; $('imgCaption').value = ''; renderExtra(); await refreshAll();
  } catch (x) { alert(x.message); }
});
$('srcAdd').addEventListener('click', async () => {
  try {
    current = await api('POST', `/api/admin/destinations/${current.id}/sources`, { source_name: $('srcName').value, source_url: $('srcUrl').value, retrieved_at: $('srcDate').value });
    $('srcName').value = ''; $('srcUrl').value = ''; $('srcDate').value = ''; renderExtra(); await refreshAll();
  } catch (x) { alert(x.message); }
});
async function srcDel(s) {
  try { current = await api('DELETE', `/api/admin/destinations/${current.id}/sources/${s.id}`); renderExtra(); await refreshAll(); } catch (x) { alert(x.message); }
}

// ---------- danh mục ----------
let editingCat = null;
async function renderCategories() {
  await loadCategories();
  $('catRows').replaceChildren(...categories.map(c => h('tr', {},
    h('td', {}, c.id), h('td', {}, c.name), h('td', { class: 'small text-muted' }, c.description || ''), h('td', {}, c.destination_count),
    h('td', {}, h('span', { class: 'badge text-bg-' + (c.status === 'active' ? 'success' : 'secondary') }, c.status === 'active' ? 'Đang dùng' : 'Đã khóa')),
    h('td', { class: 'text-nowrap text-end' },
      h('button', { class: 'btn btn-sm btn-outline-primary me-1', onclick: () => openCat(c) }, 'Sửa'),
      h('button', { class: 'btn btn-sm btn-outline-danger', onclick: () => delCat(c) }, 'Xóa')))));
}
function openCat(c) {
  editingCat = c; err('catErr');
  $('catTitle').textContent = c ? 'Sửa danh mục' : 'Thêm danh mục';
  $('cName').value = c?.name || ''; $('cDesc').value = c?.description || ''; $('cStatus').value = c?.status || 'active';
  modal('catModal').show();
}
$('addCat').addEventListener('click', () => openCat(null));
$('catSave').addEventListener('click', async () => {
  err('catErr');
  const body = { name: $('cName').value, description: $('cDesc').value, status: $('cStatus').value };
  try {
    await (editingCat ? api('PUT', '/api/admin/categories/' + editingCat.id, body) : api('POST', '/api/admin/categories', body));
    modal('catModal').hide(); await refreshAll();
  } catch (x) { err('catErr', x.message); }
});
async function delCat(c) {
  if (!confirm(`Xóa danh mục "${c.name}"?`)) return;
  try { await api('DELETE', '/api/admin/categories/' + c.id); await refreshAll(); } catch (x) { alert(x.message); }
}
