// 1. HAM TAO PHAN TU HTML
function taoPhanTu(the, lop, noiDung, duongDan) {
    const phanTu = document.createElement(the);
    if (lop) {
        phanTu.className = lop;
    }
    if (noiDung) {
        phanTu.textContent = noiDung;
    }
    if (duongDan) {
        phanTu.href = duongDan;
    }
    return phanTu;
}

// 2. HAM HIEN THI TAI KHOAN
async function hienThiTaiKhoan() {
    const khungTaiKhoan = document.getElementById("auth");
    if (!khungTaiKhoan) {
        return;
    }
    let nguoiDung = null;
    // Lay thong tin nguoi dung tu server
    try {
        const ketQua = await fetch("/api/auth/me");
        if (ketQua.ok) {
            nguoiDung = await ketQua.json();
        }
    } catch (loi) {
        nguoiDung = null;
    }
    // Xoa noi dung cu
    khungTaiKhoan.innerHTML = "";

// 3. TRUONG HOP CHUA DANG NHAP
    if (nguoiDung == null) {
        const nutDangNhap = taoPhanTu(
            "a",
            "btn btn-sm btn-outline-light",
            "Đăng nhập",
            "/dang-nhap"
        );
        const nutDangKy = taoPhanTu(
            "a",
            "btn btn-sm btn-light",
            "Đăng ký",
            "/dang-ky"
        );
        khungTaiKhoan.appendChild(nutDangNhap);
        khungTaiKhoan.appendChild(nutDangKy);
        return;
    }

// 4. TRUONG HOP DA DANG NHAP
    const loiChao = taoPhanTu(
        "span",
        "small",
        "Xin chào, " + nguoiDung.full_name
    );
    khungTaiKhoan.appendChild(loiChao);
    // TAO NUT YEU THICH
    const nutYeuThich = taoPhanTu(
        "a",
        "btn btn-sm btn-light text-danger",
        "♥ Yêu thích",
        "/yeu-thich"
    );
    khungTaiKhoan.appendChild(nutYeuThich);
// 5. KIEM TRA QUYEN QUAN TRI
    if (nguoiDung.role == "admin") {
        const nutQuanTri = taoPhanTu(
            "a",
            "btn btn-sm btn-outline-light",
            "Quản trị",
            "/admin"
        );
        khungTaiKhoan.appendChild(nutQuanTri);
    }

// 6. TAO NUT DANG XUAT
    const nutDangXuat = taoPhanTu(
        "button",
        "btn btn-sm btn-outline-light",
        "Đăng xuất"
    );
    nutDangXuat.type = "button";
    nutDangXuat.addEventListener("click", async function() {
        try {
            const ketQua = await fetch("/api/auth/logout", {
                method: "POST",
                headers: {
                    "X-Requested-With": "fetch"
                }
            });
            if (ketQua.ok) {
                location.reload();
            } else {
                alert("Đăng xuất thất bại.");
            }
        } catch (loi) {
            alert("Không thể kết nối máy chủ.");
        }
    });
    khungTaiKhoan.appendChild(nutDangXuat);
}

// 7. GOI HAM KHI TRANG WEB DUOC MO
hienThiTaiKhoan();