// 1. HAM LAY PHAN TU HTML
function layPhanTu(id) {
    return document.getElementById(id);
}

// 2. HAM HIEN THI THONG BAO LOI
function hienThiLoi(id, thongBao) {
    const phanTu = layPhanTu(id);
    if (thongBao == "") {
        phanTu.textContent = "";
        phanTu.classList.add("d-none");
    } else {
        phanTu.textContent = thongBao;
        phanTu.classList.remove("d-none");
    }
}

// 3. HAM GUI YEU CAU DEN SERVER
async function guiYeuCauDenServer(phuongThuc, duongDan, duLieu) {
    const ketQua = await fetch(duongDan, {
        method: phuongThuc,
        headers: {
            "Content-Type": "application/json",
            "X-Requested-With": "fetch"
        },
        body: JSON.stringify(duLieu)
    });
    const duLieuTraVe = await ketQua.json().catch(function() {
        return {};
    });
    if (!ketQua.ok) {
        throw new Error(duLieuTraVe.error || "Có lỗi xảy ra.");
    }
    return duLieuTraVe;
}

// 4. HAM CHUYEN DOI FORM DANG NHAP VA DANG KY

function chuyenTrangThai(loaiForm) {
    const formDangNhap = layPhanTu("loginForm");
    const formDangKy = layPhanTu("regForm");
    const nutDangNhap = layPhanTu("tabLogin");
    const nutDangKy = layPhanTu("tabReg");
    if (loaiForm == "login") {
        // Hien form dang nhap
        formDangNhap.classList.remove("d-none");
        // An form dang ky
        formDangKy.classList.add("d-none");
        // Danh dau tab dang nhap dang duoc chon
        nutDangNhap.classList.add("active");
        nutDangKy.classList.remove("active");
        // Cap nhat duong dan tren trinh duyet
        history.replaceState(null, "", "/dang-nhap");
    } else {
        // An form dang nhap
        formDangNhap.classList.add("d-none");
        // Hien form dang ky
        formDangKy.classList.remove("d-none");
        // Danh dau tab dang ky dang duoc chon
        nutDangNhap.classList.remove("active");
        nutDangKy.classList.add("active");
        // Cap nhat duong dan tren trinh duyet
        history.replaceState(null, "", "/dang-ky");
    }
    // Xoa thong bao loi cu
    hienThiLoi("lErr", "");
    hienThiLoi("rErr", "");
}

// 5. SU KIEN CHUYEN TAB
// Khi bam nut dang nhap
layPhanTu("tabLogin").addEventListener("click", function() {
    chuyenTrangThai("login");
});
// Khi bam nut dang ky
layPhanTu("tabReg").addEventListener("click", function() {
    chuyenTrangThai("reg");
});

// 6. KIEM TRA DUONG DAN HIEN TAI
if (location.pathname == "/dang-ky") {
    chuyenTrangThai("reg");
} else {
    chuyenTrangThai("login");
}

// 7. XU LY CHUC NANG DANG NHAP
layPhanTu("loginForm").addEventListener("submit", async function(suKien) {
    // Ngan trang web tai lai khi gui form
    suKien.preventDefault();
    // Xoa thong bao loi cu
    hienThiLoi("lErr", "");
    // Lay email va mat khau nguoi dung nhap
    const email = layPhanTu("lEmail").value.trim();
    const matKhau = layPhanTu("lPass").value;
    // Kiem tra email
    if (email == "") {
        hienThiLoi("lErr", "Vui lòng nhập email.");
        return;
    }
    // Kiem tra mat khau
    if (matKhau == "") {
        hienThiLoi("lErr", "Vui lòng nhập mật khẩu.");
        return;
    }
    // Gui thong tin dang nhap den Server
    try {

        await guiYeuCauDenServer(
            "POST",
            "/api/auth/login",
            {
                email: email,
                password: matKhau
            }
        );
        alert("Đăng nhập thành công!");
        // Chuyen ve trang chu
        window.location.href = "/";
    } catch (loi) {
        // Hien thi loi neu dang nhap that bai
        hienThiLoi("lErr", loi.message);
    }
});

// 8. XU LY CHUC NANG DANG KY
layPhanTu("regForm").addEventListener("submit", async function(suKien) {
    // Ngan trang web tai lai khi gui form
    suKien.preventDefault();
    // Xoa thong bao loi cu
    hienThiLoi("rErr", "");
    // Lay thong tin nguoi dung nhap
    const hoTen = layPhanTu("rName").value.trim();
    const email = layPhanTu("rEmail").value.trim();
    const matKhau = layPhanTu("rPass").value;
    const nhapLaiMatKhau = layPhanTu("rPass2").value;
    // Kiem tra ho ten
    if (hoTen == "") {
        hienThiLoi("rErr", "Vui lòng nhập họ tên.");
        return;
    }
    // Kiem tra email
    const kiemTraEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!kiemTraEmail.test(email)) {
        hienThiLoi("rErr", "Email không hợp lệ.");
        return;
    }
    // Kiem tra do dai mat khau
    if (matKhau.length < 8) {
        hienThiLoi("rErr", "Mật khẩu phải có ít nhất 8 ký tự.");
        return;
    }
    // Kiem tra nhap lai mat khau
    if (matKhau != nhapLaiMatKhau) {
        hienThiLoi("rErr", "Mật khẩu nhập lại không khớp.");
        return;
    }
    // Gui thong tin dang ky den Server
    try {
        await guiYeuCauDenServer(
            "POST",
            "/api/auth/register",
            {
                full_name: hoTen,
                email: email,
                password: matKhau
            }
        );
        alert("Đăng ký tài khoản thành công! Hãy đăng nhập.");
        // Chuyen ve trang chu
        window.location.href = "/dang-nhap";
    } catch (loi) {
        // Hien thi loi neu dang ky that bai
        hienThiLoi("rErr", loi.message);
    }
    });
    // Bấm "Đăng ký ngay" ở form đăng nhập thì chuyển sang form đăng ký (không tải lại trang)
    layPhanTu("chuyenDangKy").addEventListener("click", function(suKien) {
        suKien.preventDefault();
        chuyenTrangThai("reg");
});

