/**
 * PEFSO App: phân hệ lương. Phải nằm cùng dự án Apps Script với Code.gs vì dùng chung hàm đọc, ghi, khóa, nhật ký.
 * Dữ liệu ở file riêng Pefso_Luong (SHEET_LUONG), do caiDatLuong() tạo.
 * CEO làm được mọi việc, chặn ở luQuyen(). Kế toán chỉ xem bảng lương và phiếu lương, chặn ở luXem(): không nhập, không chốt, không thấy tài khoản nhận lương.
 * Mức tiền của công ty (thang lương, hỗ trợ, thưởng, từng người) chỉ nằm trong file Sheet. Kho mã công khai: không ghi các số đó vào đây.
 * Giờ công lấy từ máy chủ chấm công bằng vé dùng một lần, chép vào tab Cong-thang rồi mới tính. Số nào tính ra được thì không lưu, trừ lúc chốt.
 */
var HANH_DONG_LUONG = { taiLuong: taiLuong, layCongLuong: layCongLuong, luuMucLuong: luuMucLuong, luuNhapLuong: luuNhapLuong, chotLuong: chotLuong, moLuong: moLuong, luuTKLuong: luuTKLuong, xemCKLuong: xemCKLuong, xuatCKLuong: xuatCKLuong };
var LU_TAB = ['luChuc', 'luThang', 'luMuc', 'luCong', 'luNhap', 'luChot', 'luThietLap', 'luTK', 'luXuat'];
var LU_MAY_CHU_CONG = 'https://script.google.com/macros/s/AKfycbxTKjx77KGrAC484_3vSoMijQOUexJHTra-p0Wvq8KKaZcOE8s4DBb74cdpDfGYwHupWA/exec'; // trùng API_CHAM trong docs/config.js
var LU_LOAI = ['Chính thức', 'Thử việc', 'Thời vụ'], LU_THUE = ['Lũy tiến', 'Khấu trừ 10%', 'Cam kết 08'], LU_DIEM = [60, 80, 90, 100], LU_NHAN = ['Chuyển khoản', 'Tiền mặt'];
// Hệ số và mức theo luật, sửa ở tab Thiet-lap. AN_CA là mức của công ty nên để 0, điền trong Sheet.
var LU_THIET_LAP = { GIO_CONG: 8, HS_THUONG: 2, HS_NGHI: 2, HS_LE: 3, THU_VIEC: 85, AN_CA: 0, AN_CA_MIEN_THUE: 1200000, BHXH_BHYT_NLD: 9.5, BHTN_NLD: 1, BHXH_BHYT_DN: 20.5, BHTN_DN: 1, KPCD_DN: 2, TRAN_BHXH: 50600000, TRAN_BHTN: 114000000, GIAM_TRU: 15500000, NGUOI_PHU_THUOC: 6200000, NGUONG_KHAU_TRU: 5000000, KPI_TOI_THIEU: 70, TC_TOI_DA_THANG: 40 };
var LU_BIEU_THUE = [[10e6, 5], [30e6, 10], [60e6, 20], [100e6, 30], [Infinity, 35]]; // phần thu nhập tính thuế tháng đến mức này thì chịu tỷ lệ này

function luQuyen(nguoi) { can(nguoi, ['CEO']); }
function luXem(nguoi) { can(nguoi, ['CEO', 'KETOAN']); }
function luBat(nguoi) { return ['CEO', 'KETOAN'].indexOf(nguoi.vaiTro) >= 0 && !!PropertiesService.getScriptProperties().getProperty('SHEET_LUONG'); }
function luSo(v) { var n = typeof v === 'number' ? v : Number(String(v == null ? '' : v).trim() || 0); return isFinite(n) ? n : 0; }
function luTron(n) { return Math.round(n + 1e-6); }
function luTron2(n) { return Math.round((n + 1e-9) * 100) / 100; }
function luThietLap() { var r = {}; Object.keys(LU_THIET_LAP).forEach(function (k) { r[k] = LU_THIET_LAP[k]; }); docBang('luThietLap').dong.forEach(function (d) { if (cuaMinh(LU_THIET_LAP, d.Muc) && String(d.Gia_tri).trim() !== '') { var n = Number(d.Gia_tri); if (!(n >= 0)) throw loi('DU_LIEU', 'Tab Thiet-lap của file lương: ' + d.Muc + ' không phải là số.'); r[d.Muc] = n; } }); if (!r.GIO_CONG) r.GIO_CONG = 8; return r; }
function luCongChuan(t) { var n = 0; for (var d = t + '-01'; d.slice(0, 7) === t; d = congNgay(d, 1)) if (new Date(d + 'T00:00:00Z').getUTCDay()) n++; return n; } // thứ Hai đến thứ Bảy, tính cả ngày lễ
function luDaChot(t) { return docBang('luChot').dong.filter(function (c) { return c['Tháng'] === t; }); }

/* Mức lương đang áp dụng: dòng ghi sau cùng của tháng gần nhất. Tab Muc-luong chỉ thêm dòng, không sửa dòng cũ. */
function luMucCua(ds, ma, t) { var kq = null; ds.forEach(function (m) { if (m['Mã NV'] === ma && m['Từ tháng'] <= t && (!kq || m['Từ tháng'] >= kq['Từ tháng'])) kq = m; }); return kq; }

/* ---------- Tính lương một người. Mọi công thức nằm ở đây ---------- */
function luThueLuyTien(n) { var thue = 0, truoc = 0; LU_BIEU_THUE.forEach(function (b) { if (n > truoc) thue += (Math.min(n, b[0]) - truoc) * b[1] / 100; truoc = b[0]; }); return thue; }
function luKPI(m, n, chuc) { // null: chưa chấm đủ 5 tiêu chí
  var tong = 0; for (var i = 1; i <= 5; i++) { var d = String(n['TC' + i] == null ? '' : n['TC' + i]).trim(); if (d === '') return null; tong += luSo(d) * luSo(chuc['TC' + i]) / 100; } return luTron2(Math.min(100, tong));
}
function luTinh(m, c, n, chuc, tl, chuan) {
  var k = { chan: [], nhac: [] }, muc = luSo(m['Mức lương']), tv = m['Loại'] === 'Thời vụ', thu = m['Loại'] === 'Thử việc', cong = luSo(c['Công']), phep = luSo(n['Nghỉ có lương']), ct = luSo(n['Công tác']), le = tv ? 0 : luSo(c['Ngày lễ']);
  var di = cong + ct, huong = tv ? di : Math.min(chuan, di + phep + le), thang = muc * (thu ? tl.THU_VIEC / 100 : 1), gio = tv ? muc / tl.GIO_CONG : thang / (chuan * tl.GIO_CONG);
  k.cong = luTron2(di); k.phep = phep; k.le = le; k.huong = luTron2(huong); k.chuan = chuan; k.gioLuong = luTron(gio);
  k.luongCong = luTron(tv ? muc * huong : thang / chuan * huong);
  var gT = luSo(c['Tăng ca thường']) / 60, gN = luSo(c['Tăng ca nghỉ']) / 60, gL = luSo(c['Tăng ca lễ']) / 60;
  k.gioTC = luTron2(gT + gN + gL); k.tangCa = luTron(gio * (gT * tl.HS_THUONG + gN * tl.HS_NGHI + gL * tl.HS_LE));
  var tyLe = Math.min(1, di / chuan); k.an = tv ? 0 : luTron(tl.AN_CA * cong); k.xang = tv ? 0 : luTron(luSo(m['Xăng xe']) * tyLe); k.dienThoai = tv ? 0 : luTron(luSo(m['Điện thoại']) * tyLe);
  // Thưởng KPI: dưới mức tối thiểu thì không thưởng; đi làm dưới nửa công chuẩn thì nhân thêm tỷ lệ công.
  k.pt = null; k.kpi = 0; k.xep = '';
  if (m['Loại'] === 'Chính thức' && luSo(m['KPI tối đa'])) {
    k.pt = luKPI(m, n, chuc); if (k.pt !== null) { k.xep = k.pt >= 95 ? 'A' : k.pt >= 85 ? 'B' : k.pt >= tl.KPI_TOI_THIEU ? 'C' : 'D'; if (k.pt >= tl.KPI_TOI_THIEU && n['Không xét KPI'] !== 'Có') k.kpi = luTron(luSo(m['KPI tối đa']) * k.pt / 100 * (di < chuan / 2 ? tyLe : 1)); }
    else if (n['Không xét KPI'] !== 'Có') { var co = [1, 2, 3, 4, 5].some(function (i) { return String(n['TC' + i] == null ? '' : n['TC' + i]).trim() !== ''; }); (co ? k.chan : k.nhac).push(co ? 'Chấm KPI chưa đủ 5 tiêu chí' : 'Chưa chấm KPI nên chưa có thưởng'); }
  }
  k.sanPham = luSo(n['Tiền làm tại nhà']); k.thuong = luSo(n['Thưởng khác']); k.dieuChinh = luSo(n['Điều chỉnh']); k.tamUng = luSo(n['Tạm ứng']);
  k.tong = k.luongCong + k.tangCa + k.an + k.xang + k.dienThoai + k.kpi + k.sanPham + k.thuong + k.dieuChinh;
  // Bảo hiểm: nghỉ không lương từ 14 ngày làm việc trở lên thì tháng đó không đóng.
  k.bh = k.bhDN = 0;
  if (m['Đóng BH'] === 'Có') { if (chuan - huong >= 14) k.nhac.push('Nghỉ từ 14 ngày làm việc trở lên nên tháng này không trừ bảo hiểm'); else { var a = Math.min(muc, tl.TRAN_BHXH), b = Math.min(muc, tl.TRAN_BHTN); k.bh = luTron(a * tl.BHXH_BHYT_NLD / 100 + b * tl.BHTN_NLD / 100); k.bhDN = luTron(a * (tl.BHXH_BHYT_DN + tl.KPCD_DN) / 100 + b * tl.BHTN_DN / 100); } }
  // Không chịu thuế: tiền tăng ca, điện thoại, ăn ca trong mức quy định.
  k.chiuThue = Math.max(0, k.luongCong + Math.max(0, k.an - tl.AN_CA_MIEN_THUE) + k.xang + k.kpi + k.sanPham + k.thuong + k.dieuChinh); k.thue = 0;
  if (m['Cách tính thuế'] === 'Lũy tiến') k.thue = luTron(luThueLuyTien(Math.max(0, k.chiuThue - k.bh - tl.GIAM_TRU - tl.NGUOI_PHU_THUOC * luSo(m['Người phụ thuộc']))));
  else if (m['Cách tính thuế'] === 'Khấu trừ 10%' && k.chiuThue >= tl.NGUONG_KHAU_TRU) k.thue = luTron(k.chiuThue * 0.1);
  k.nhan = k.tong - k.bh - k.thue - k.tamUng; k.chiPhi = k.tong + k.bhDN;
  if (luSo(c['Ngày thiếu giờ'])) k.chan.push(c['Ngày thiếu giờ'] + ' ngày thiếu giờ vào hoặc ra');
  if (luSo(c['Chờ duyệt'])) k.chan.push(c['Chờ duyệt'] + ' đề nghị sửa giờ chưa duyệt');
  if (k.nhan < 0) k.chan.push('Thực nhận bị âm');
  if (!tv && di + phep + le + luSo(n['Nghỉ BHXH']) > chuan + 0.001) k.nhac.push('Tổng ngày công và ngày nghỉ nhiều hơn công chuẩn, chỉ tính ' + chuan + ' công');
  var vang = luSo(c['Ngày không chấm']) - phep - ct - luSo(n['Nghỉ BHXH']); if (!tv && vang > 0) k.nhac.push(luTron2(vang) + ' ngày không chấm công, đang tính là nghỉ không lương');
  if (luSo(c['Tăng ca chưa duyệt'])) k.nhac.push(luTron2(c['Tăng ca chưa duyệt'] / 60) + ' giờ tăng ca chưa giải trình, chưa tính tiền');
  if (luSo(c['Giờ quá chuẩn'])) k.nhac.push(luTron2(c['Giờ quá chuẩn']) + ' giờ làm quá ' + tl.GIO_CONG + ' giờ mỗi ngày trong khung làm việc, chưa tính tiền');
  if (k.gioTC > tl.TC_TOI_DA_THANG) k.nhac.push('Tăng ca quá ' + tl.TC_TOI_DA_THANG + ' giờ một tháng');
  if (k.tamUng > (tv ? k.luongCong : thang) / 2) k.nhac.push('Tạm ứng quá 50% lương tháng');
  if (!tv && !tl.AN_CA) k.nhac.push('Chưa điền mức ăn ca trong file lương');
  return k;
}

/* ---------- Tải và tính cả tháng ---------- */
function luThang(t) {
  var tl = luThietLap(), chuc = {}, nhap = {}, chuan = luCongChuan(t), muc = docBang('luMuc').dong, chot = luDaChot(t); docBang('luChuc').dong.forEach(function (x) { chuc[x['Chức danh']] = x; }); docBang('luNhap').dong.forEach(function (x) { if (x['Tháng'] === t) nhap[x['Mã NV']] = x; });
  var ds = docBang('luCong').dong.filter(function (c) { return c['Tháng'] === t; }).map(function (c) {
    var ma = c['Mã NV'], m = luMucCua(muc, ma, t), n = nhap[ma] || {}, k = m ? luTinh(m, c, n, chuc[m['Chức danh']] || {}, tl, chuan) : null;
    return { ma: ma, ten: c['Tên'], cong: c, muc: m, nhap: n, vN: nhap[ma] ? phienBanDong('luNhap', nhap[ma]) : '', vM: m ? phienBanDong('luMuc', m) : '', kq: k };
  });
  if (chot.length) ds = chot.map(function (c) { var x = ds.filter(function (y) { return y.ma === c['Mã NV']; })[0] || {}, k = JSON.parse(c['Chi tiết']); return { ma: c['Mã NV'], ten: c['Tên'], cong: x.cong || {}, muc: k.muc, nhap: x.nhap || {}, vN: x.vN || '', vM: x.vM || '', kq: k.kq }; }); // tháng đã chốt thì giữ đúng số lúc chốt
  return { ds: ds, tl: tl, chuan: chuan, chot: chot.length ? { ngay: chot[0]['Ngày chốt'], nguoi: chot[0]['Người chốt'] } : null };
}
function luTong(ds) { return ds.reduce(function (s, x) { return s + (x.kq ? x.kq.nhan : 0); }, 0); }
function luLoc(ten, o) { if (!o) return null; var r = {}; COT[ten].forEach(function (c) { r[c] = o[c] === undefined ? '' : o[c]; }); return r; }
function taiLuong(nguoi, d) {
  luXem(nguoi); var nay = homNay().slice(0, 7), t = d.thang ? kiemKy(d.thang, 'Tháng') : nay, k = luThang(t), kq = { thang: t, thangNay: nay, chuan: k.chuan, chot: k.chot, thietLap: k.tl, loai: LU_LOAI, thue: LU_THUE, tong: luTong(k.ds), layLuc: k.ds.length ? k.ds[0].cong['Lúc lấy'] || '' : '',
    ds: k.ds.map(function (x) { return { ma: x.ma, ten: x.ten, cong: luLoc('luCong', x.cong), muc: x.muc ? luLoc('luMuc', x.muc) : null, nhap: luLoc('luNhap', x.nhap), vN: x.vN, vM: x.vM, kq: x.kq }; }),
    chucDanh: docBang('luChuc').dong.map(function (x) { return luLoc('luChuc', x); }), thangLuong: docBang('luThang').dong.map(function (x) { return luLoc('luThang', x); }) };
  if (nguoi.vaiTro === 'CEO') { var tk = docBang('luTK').dong; kq.ds.forEach(function (x) { x.tk = luTKGon(luTKCua(tk, x.ma)); }); kq.nganHang = NGAN_HANG; kq.daXuat = luDaXuat(t).length; }
  return kq;
}
function luChuaChot(t) { if (luDaChot(t).length) throw loi('DA_CHOT', 'Lương tháng này đã chốt. Hãy mở lại tháng rồi mới sửa.'); }

/* ---------- Lấy giờ công từ máy chủ chấm công ---------- */
function luHoiCong(nguoi, t) {
  var o; try { o = JSON.parse(UrlFetchApp.fetch(LU_MAY_CHU_CONG, { method: 'post', contentType: 'text/plain', payload: JSON.stringify({ action: 'moPhien', data: { ve: veChamCong(nguoi).ve, thang: t } }), muteHttpExceptions: true }).getContentText()); } catch (e) { o = null; }
  if (!o || !o.ok || !o.data || !Array.isArray(o.data.cong)) throw loi('CHAM_CONG', 'Chưa lấy được giờ từ phần chấm công. ' + (o && o.loi ? o.loi : 'Hãy thử lại.')); if (o.data.thang !== t) throw loi('CHAM_CONG', 'Phần chấm công trả về sai tháng. Hãy thử lại.'); return o.data;
}
function layCongLuong(nguoi, d) {
  luQuyen(nguoi); var t = kiemKy(d.thang, 'Tháng'); if (t > homNay().slice(0, 7)) throw loi('DU_LIEU', 'Tháng này chưa tới.'); luChuaChot(t);
  var tl = luThietLap(), c = luHoiCong(nguoi, t), nv = {}, luc = Utilities.formatDate(new Date(), MUI_GIO, 'yyyy-MM-dd HH:mm:ss'); c.nv.forEach(function (x) { nv[x.ma] = x; }); // gọi mạng xong mới khóa
  var hang = c.cong.filter(function (r) { return Object.keys(r.ngay).length || (nv[r.ma] && nv[r.ma].trangThai === 'Đang làm'); }).map(function (r) {
    var cong = 0, qua = 0; Object.keys(r.ngay).forEach(function (k) { var g = luSo(r.ngay[k].gio); cong += Math.min(1, luTron2(g / tl.GIO_CONG)); qua += Math.max(0, g - tl.GIO_CONG); });
    return { 'Khóa': t + '|' + r.ma, 'Tháng': chu(t), 'Mã NV': chu(r.ma), 'Tên': chu(nv[r.ma] ? nv[r.ma].ten : r.ma), 'Công': luTron2(cong), 'Giờ quá chuẩn': luTron2(qua), 'Tăng ca thường': luSo(r.tcThuong), 'Tăng ca nghỉ': luSo(r.tcNghi), 'Tăng ca lễ': luSo(r.tcLe), 'Tăng ca chưa duyệt': luSo(r.tcChua), 'Ngày lễ': (r.ngayLe || []).length, 'Ngày thiếu giờ': luSo(r.thieu), 'Ngày không chấm': (r.vang || []).length,
      'Chờ duyệt': (c.choDuyet || []).filter(function (s) { return s.ma === r.ma && String(s.ngay).slice(0, 7) === t; }).length, 'Lúc lấy': chu(luc) };
  });
  if (!hang.length) throw loi('DU_LIEU', 'Phần chấm công chưa có nhân viên nào trong tháng này.');
  return khoa(function () {
    luChuaChot(t); var b = docBang('luCong'); b.dong.filter(function (x) { return x['Tháng'] === t; }).map(function (x) { return x._hang; }).sort(function (x, y) { return y - x; }).forEach(function (h) { b.s.deleteRow(h); });
    var h = b.s.getLastRow() + 1; duCho(b.s, h, hang.length); b.s.getRange(h, 1, hang.length, b.cot.length).setValues(hang.map(function (o) { return b.cot.map(function (x) { return o[x] === undefined ? '' : o[x]; }); }));
    ghiNhatKy(nguoi, 'Lấy giờ công tính lương', t, '', hang.length + ' người'); SpreadsheetApp.flush(); return taiLuong(nguoi, { thang: t });
  });
}

/* ---------- Ghi. Nhật ký chung không ghi số tiền lương của từng người ---------- */
function luNV(ma) { ma = cau(ma, 20); if (!docBang('luCong').dong.some(function (c) { return c['Mã NV'] === ma; })) throw loi('KHONG_THAY', 'Không tìm thấy nhân viên này. Hãy lấy giờ công trước.'); return ma; }
function luTien(v, ten, max, am) { var n = so(String(v == null ? '' : v).trim() === '' ? 0 : v, ten, am ? -1e9 : 0); if (n > (max || 1e9) || n % 1) throw loi('DU_LIEU', ten + ' không đúng.'); return n; }
function luuMucLuong(nguoi, d) {
  luQuyen(nguoi); var tu = kiemKy(d.tuThang, 'Từ tháng'), loai = trongDS(d.loai, LU_LOAI, 'loại hợp đồng'), thue = trongDS(d.cachThue, LU_THUE, 'cách tính thuế'), tv = loai === 'Thời vụ', muc = luTien(d.muc, tv ? 'Tiền một công' : 'Mức lương', 5e8), pt = so(d.phuThuoc || 0, 'Số người phụ thuộc', 0); if (!muc) throw loi('DU_LIEU', 'Cần nhập ' + (tv ? 'tiền một công.' : 'mức lương.')); if (pt > 20 || pt % 1) throw loi('DU_LIEU', 'Số người phụ thuộc không đúng.');
  if (loai !== 'Chính thức' && d.dongBH === 'Có') throw loi('DU_LIEU', 'Chỉ người có hợp đồng chính thức mới trừ bảo hiểm.');
  return khoa(function () {
    var ma = luNV(d.nv), b = docBang('luMuc'), chuc = tv ? cau(d.chucDanh, 60) : trongDS(d.chucDanh, docBang('luChuc').dong.map(function (x) { return x['Chức danh']; }), 'chức danh');
    if (docBang('luChot').dong.some(function (c) { return c['Tháng'] >= tu; })) throw loi('DA_CHOT', 'Đã chốt lương từ tháng này trở đi. Hãy chọn tháng chưa chốt, hoặc mở lại tháng đó.');
    var cu = luMucCua(b.dong, ma, t0(d)); if ((cu ? phienBanDong('luMuc', cu) : '') !== (d.v || '')) throw loi('DA_DOI', 'Mức lương vừa được sửa ở máy khác. Hãy tải lại.');
    themDong(b, { 'Mã NV': chu(ma), 'Từ tháng': chu(tu), 'Loại': loai, 'Chức danh': chu(chuc), 'Bậc': chu(cau(d.bac, 10)), 'Mức lương': muc, 'Xăng xe': tv ? 0 : luTien(d.xang, 'Tiền xăng xe'), 'Điện thoại': tv ? 0 : luTien(d.dienThoai, 'Tiền điện thoại'), 'KPI tối đa': loai === 'Chính thức' ? luTien(d.kpi, 'Thưởng KPI tối đa') : 0, 'Đóng BH': d.dongBH === 'Có' ? 'Có' : 'Không', 'Cách tính thuế': thue, 'Người phụ thuộc': pt, 'Người ghi': chu(nguoi.email), 'Lúc ghi': chu(Utilities.formatDate(new Date(), MUI_GIO, 'yyyy-MM-dd HH:mm:ss')) });
    ghiNhatKy(nguoi, 'Đặt mức lương', ma, '', 'Từ tháng ' + tu + ', ' + loai); SpreadsheetApp.flush(); return taiLuong(nguoi, { thang: d.thang });
  });
  function t0(x) { return kiemKy(x.thang, 'Tháng'); }
}
function luNgay(v, ten) { var n = so(v || 0, ten, 0); if (n > 31 || (n * 2) % 1) throw loi('DU_LIEU', ten + ' phải tròn hoặc nửa ngày, không quá 31.'); return n; }
function luuNhapLuong(nguoi, d) {
  luQuyen(nguoi); var t = kiemKy(d.thang, 'Tháng'), g = { 'Nghỉ có lương': luNgay(d.phep, 'Số ngày nghỉ có lương'), 'Công tác': luNgay(d.congTac, 'Số ngày công tác'), 'Nghỉ BHXH': luNgay(d.bhxh, 'Số ngày nghỉ ốm, thai sản'), 'Không xét KPI': d.khongKPI === 'Có' ? 'Có' : '', 'Tiền làm tại nhà': luTien(d.sanPham, 'Tiền làm tại nhà'), 'Thưởng khác': luTien(d.thuong, 'Thưởng khác'), 'Điều chỉnh': luTien(d.dieuChinh, 'Điều chỉnh', 1e9, true), 'Tạm ứng': luTien(d.tamUng, 'Tạm ứng') };
  for (var i = 1; i <= 5; i++) { var s = String(d['tc' + i] == null ? '' : d['tc' + i]).trim(); if (s !== '') { s = so(s, 'Điểm tiêu chí ' + i, 0); if (s > 40 && LU_DIEM.indexOf(s) < 0) throw loi('DU_LIEU', 'Điểm tiêu chí ' + i + ' chỉ nhận 100, 90, 80, 60 hoặc từ 0 đến 40.'); } g['TC' + i] = s; }
  var ghiChu = cau(d.ghiChu, 500); if ((g['Thưởng khác'] || g['Điều chỉnh'] || g['Không xét KPI']) && ghiChu.length < 3) throw loi('DU_LIEU', 'Có thưởng khác, điều chỉnh hoặc không xét KPI thì cần ghi chú lý do.'); g['Ghi chú'] = chu(ghiChu);
  return khoa(function () {
    luChuaChot(t); var ma = luNV(d.nv), b = docBang('luNhap'), cu = b.dong.filter(function (x) { return x['Tháng'] === t && x['Mã NV'] === ma; })[0]; if ((cu ? phienBanDong('luNhap', cu) : '') !== (d.v || '')) throw loi('DA_DOI', 'Số liệu người này vừa được sửa ở máy khác. Hãy tải lại.');
    g['Người ghi'] = chu(nguoi.email); g['Lúc ghi'] = chu(Utilities.formatDate(new Date(), MUI_GIO, 'yyyy-MM-dd HH:mm:ss')); if (cu) ghiO(b, cu._hang, g); else { g['Khóa'] = t + '|' + ma; g['Tháng'] = chu(t); g['Mã NV'] = chu(ma); themDong(b, g); }
    ghiNhatKy(nguoi, 'Nhập số liệu lương', t + ' ' + ma, '', ghiChu); SpreadsheetApp.flush(); return taiLuong(nguoi, { thang: t });
  });
}
function chotLuong(nguoi, d) {
  luQuyen(nguoi); var t = kiemKy(d.thang, 'Tháng'); if (t >= homNay().slice(0, 7)) throw loi('DU_LIEU', 'Hết tháng mới chốt được lương.');
  return khoa(function () {
    luChuaChot(t); var k = luThang(t); if (!k.ds.length) throw loi('DU_LIEU', 'Tháng này chưa lấy giờ công.');
    var cuoi = congNgay(congNgay(t + '-01', 32).slice(0, 7) + '-01', 0); if (k.ds.some(function (x) { return String(x.cong['Lúc lấy']).slice(0, 10) < cuoi; })) throw loi('DU_LIEU', 'Giờ công được lấy khi chưa hết tháng. Hãy bấm Lấy giờ công lần nữa.');
    k.ds.forEach(function (x) { if (!x.muc) throw loi('DU_LIEU', x.ten + ' chưa có mức lương.'); if (x.kq.chan.length) throw loi('DU_LIEU', x.ten + ': ' + x.kq.chan[0] + '. Xử lý xong mới chốt được.'); });
    if (d.tong !== luTong(k.ds)) throw loi('DA_DOI', 'Số liệu tháng này vừa thay đổi. Hãy tải lại rồi xem trước khi chốt.');
    var b = docBang('luChot'), h = b.s.getLastRow() + 1; duCho(b.s, h, k.ds.length);
    b.s.getRange(h, 1, k.ds.length, b.cot.length).setValues(k.ds.map(function (x) { var q = x.kq, o = { 'Khóa': t + '|' + x.ma, 'Tháng': chu(t), 'Mã NV': chu(x.ma), 'Tên': chu(x.ten), 'Lương theo công': q.luongCong, 'Tăng ca': q.tangCa, 'Hỗ trợ': q.an + q.xang + q.dienThoai, 'Thưởng KPI': q.kpi, 'Khoản khác': q.sanPham + q.thuong + q.dieuChinh, 'Tổng thu nhập': q.tong, 'Bảo hiểm': q.bh, 'Thuế': q.thue, 'Tạm ứng': q.tamUng, 'Thực nhận': q.nhan, 'BH công ty đóng': q.bhDN, 'Chi tiết': JSON.stringify({ muc: luLoc('luMuc', x.muc), kq: q }), 'Ngày chốt': chu(homNay()), 'Người chốt': chu(nguoi.email) }; return b.cot.map(function (c) { return o[c] === undefined ? '' : o[c]; }); }));
    ghiNhatKy(nguoi, 'Chốt lương', t, '', k.ds.length + ' người'); SpreadsheetApp.flush(); return taiLuong(nguoi, { thang: t });
  });
}
function moLuong(nguoi, d) {
  luQuyen(nguoi); var t = kiemKy(d.thang, 'Tháng'), ly = canLyDo(d.lyDo, 'mở lại tháng'), xuat = 0;
  return khoa(function () { var b = docBang('luChot'), ds = b.dong.filter(function (c) { return c['Tháng'] === t; }); if (!ds.length) throw loi('KHONG_THAY', 'Tháng này chưa chốt.'); if (b.dong.some(function (c) { return c['Tháng'] > t; })) throw loi('DU_LIEU', 'Đã chốt tháng sau. Hãy mở lại tháng mới nhất trước.'); xuat = luDaXuat(t).length; if (xuat && d.lai !== true) throw loi('DA_XUAT', 'Tháng này đã xuất file chuyển khoản, có thể đã trả lương. Hãy tải lại trang rồi xác nhận mở lại.'); ds.map(function (c) { return c._hang; }).sort(function (x, y) { return y - x; }).forEach(function (h) { b.s.deleteRow(h); }); ghiNhatKy(nguoi, 'Mở lại lương', t, '', ly + (xuat ? ' (tháng đã xuất file chuyển khoản)' : '')); SpreadsheetApp.flush(); return taiLuong(nguoi, { thang: t }); });
}

/* ---------- Tài khoản nhận lương và file chuyển khoản, chỉ CEO ----------
 * Tab Tai-khoan chỉ thêm dòng, dòng cuối của mỗi người là dòng đang dùng. Số đầy đủ chỉ rời máy chủ qua xuatCKLuong(), của người được chọn.
 * App không chuyển tiền: tab Xuat-CK chỉ cho biết đã xuất file, không cho biết đã trả. */
function luTKCua(ds, ma) { var kq = null; ds.forEach(function (x) { if (x['Mã NV'] === ma) kq = x; }); return kq; }
function luTKGon(x) { return x ? { cach: x['Cách nhận'], nganHang: x['Ngân hàng'], duoi: String(x['Số tài khoản']).slice(-4), chu: x['Chủ tài khoản'], uyQuyen: x['Ủy quyền'] === 'Có', luc: String(x['Lúc ghi']).slice(0, 10), v: phienBanDong('luTK', x) } : null; }
function luDaXuat(t) { return docBang('luXuat').dong.filter(function (x) { return x['Tháng'] === t; }); }
function luTenGon(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/\s+/g, ' ').trim().toUpperCase(); }
function luuTKLuong(nguoi, d) {
  luQuyen(nguoi); var cach = trongDS(d.cach, LU_NHAN, 'cách nhận lương'), g = cach === LU_NHAN[0] ? docTK(d) : { Ngan_hang: '', So_tai_khoan: '', Chu_tai_khoan: '' };
  if (!g) throw loi('DU_LIEU', 'Cần nhập đủ ngân hàng, số tài khoản và chủ tài khoản.'); if (g.So_tai_khoan.length > 25) throw loi('DU_LIEU', 'Số tài khoản dài quá, mẫu Sacombank chỉ nhận tới 25 ký tự.');
  return khoa(function () {
    var ma = luNV(d.nv), b = docBang('luTK'), cu = luTKCua(b.dong, ma), ten = docBang('luCong').dong.filter(function (c) { return c['Mã NV'] === ma; }).pop()['Tên'], khac = g.So_tai_khoan && luTenGon(ten) !== luTenGon(g.Chu_tai_khoan);
    if ((cu ? phienBanDong('luTK', cu) : '') !== (d.v || '')) throw loi('DA_DOI', 'Tài khoản vừa được sửa ở máy khác. Hãy tải lại.');
    if (khac && d.uyQuyen !== 'Có') throw loi('CAN_UY_QUYEN', 'Tên chủ tài khoản khác tên nhân viên. Chỉ lưu được khi đã có giấy ủy quyền nhận tiền.');
    themDong(b, { 'Mã NV': chu(ma), 'Cách nhận': cach, 'Ngân hàng': chu(g.Ngan_hang), 'Số tài khoản': chu(g.So_tai_khoan), 'Chủ tài khoản': chu(g.Chu_tai_khoan), 'Ủy quyền': khac ? 'Có' : '', 'Người ghi': chu(nguoi.email), 'Lúc ghi': chu(Utilities.formatDate(new Date(), MUI_GIO, 'yyyy-MM-dd HH:mm:ss')) });
    function noi(x, s) { return x === LU_NHAN[1] ? x : cheTK(s); }
    ghiNhatKy(nguoi, 'Đặt tài khoản nhận lương', ma, cu ? noi(cu['Cách nhận'], cu['Số tài khoản']) : '', noi(cach, g.So_tai_khoan) + (khac ? ', có giấy ủy quyền' : '')); SpreadsheetApp.flush(); return taiLuong(nguoi, { thang: d.thang });
  });
}
function luDanhSachCK(t) {
  var chot = luDaChot(t), tk = docBang('luTK').dong, da = {}, dung = {}; if (!chot.length) throw loi('CHUA_CHOT', 'Tháng này chưa chốt. Chốt xong mới xuất được file chuyển khoản.');
  luDaXuat(t).forEach(function (x) { (da[x['Mã NV']] = da[x['Mã NV']] || []).push({ luc: String(x['Lúc xuất']), tien: luSo(x['Số tiền']) }); });
  var ds = chot.filter(function (c) { return luSo(c['Thực nhận']) > 0; }).map(function (c) {
    var ma = c['Mã NV'], a = luTKCua(tk, ma), r = { ma: ma, ten: c['Tên'], tien: luSo(c['Thực nhận']), da: da[ma] || [], khong: '', nhac: [], tk: luTKGon(a) };
    if (!a) r.khong = 'Chưa có số tài khoản'; else if (a['Cách nhận'] === LU_NHAN[1]) { r.khong = 'Nhận tiền mặt'; r.tienMat = true; } else { r.so_ = a; (dung[a['Số tài khoản']] = dung[a['Số tài khoản']] || []).push(r); }
    if (r.da.length) r.nhac.push(r.da[r.da.length - 1].tien === r.tien ? 'Đã xuất file trước đó' : 'Đã xuất file trước đó với số tiền khác'); return r;
  });
  Object.keys(dung).forEach(function (s) { if (dung[s].length > 1) dung[s].forEach(function (r) { r.nhac.push('Chung số tài khoản với ' + dung[s].filter(function (y) { return y !== r; }).map(function (y) { return y.ten; }).join(', ')); }); });
  return ds;
}
function xemCKLuong(nguoi, d) { luQuyen(nguoi); return { ds: luDanhSachCK(kiemKy(d.thang, 'Tháng')).map(function (r) { delete r.so_; return r; }) }; }
function xuatCKLuong(nguoi, d) {
  luQuyen(nguoi); var t = kiemKy(d.thang, 'Tháng'), chon = Array.isArray(d.chon) ? d.chon : []; if (!chon.length) throw loi('DU_LIEU', 'Chưa chọn người nào.');
  return khoa(function () {
    var ds = {}, co = {}, tong = 0; luDanhSachCK(t).forEach(function (r) { ds[r.ma] = r; });
    var ra = chon.map(function (c) {
      var r = c && cuaMinh(ds, c.ma) ? ds[c.ma] : null; if (!r || co[r.ma]) throw loi('DU_LIEU', 'Danh sách người không đúng. Hãy tải lại trang.'); co[r.ma] = true;
      if (r.khong) throw loi('KHONG_XUAT', r.ten + ': ' + r.khong + '.');
      if (r.tien !== c.tien || r.tk.v !== c.tk) throw loi('DA_DOI', 'Số tiền hoặc tài khoản của ' + r.ten + ' vừa thay đổi. Hãy tải lại rồi kiểm tra.'); // người xuất phải thấy đúng cái đang xuất
      if (r.da.length && d.lai !== true) throw loi('DA_XUAT', r.ten + ' đã có trong file xuất trước đó.');
      tong += r.tien; return { ma: r.ma, ten: String(r.so_['Chủ tài khoản']), stk: String(r.so_['Số tài khoản']), nganHang: r.tk.nganHang, tien: r.tien };
    });
    var b = docBang('luXuat'), luc = Utilities.formatDate(new Date(), MUI_GIO, 'yyyy-MM-dd HH:mm:ss'), h = b.s.getLastRow() + 1; duCho(b.s, h, ra.length);
    b.s.getRange(h, 1, ra.length, b.cot.length).setValues(ra.map(function (x) { var o = { 'Khóa': t + '|' + x.ma, 'Tháng': chu(t), 'Mã NV': chu(x.ma), 'Số tiền': x.tien, 'Ngân hàng': chu(x.nganHang), 'Bốn số cuối': chu(x.stk.slice(-4)), 'Lúc xuất': chu(luc), 'Người xuất': chu(nguoi.email) }; return b.cot.map(function (c) { return o[c] === undefined ? '' : o[c]; }); }));
    ghiNhatKy(nguoi, 'Xuất file chuyển khoản lương', t, '', ra.length + ' người: ' + ra.map(function (x) { return x.ma; }).join(', ') + (d.lai === true ? ' (có người xuất lại)' : '')); // không ghi số tiền
    return { ds: ra, tong: tong };
  });
}

/* ---------- Cài đặt: chạy tay một lần trong Apps Script, chạy lại cũng không sao ---------- */
function caiDatLuong() {
  var p = PropertiesService.getScriptProperties(); if (!p.getProperty('SHEET_LUONG')) { var f = SpreadsheetApp.create('Pefso_Luong'); p.setProperty('SHEET_LUONG', f.getId()); console.log('Đã tạo file mới: ' + f.getUrl()); }
  LU_TAB.forEach(themTab);
  var f2 = moFile('luMuc'), trong = f2.getSheets().filter(function (s) { return /^(Sheet1|Trang tính1)$/.test(s.getName()) && s.getLastRow() === 0; })[0]; if (trong) f2.deleteSheet(trong);
  var b = docBang('luThietLap'), co = {}; b.dong.forEach(function (x) { co[x.Muc] = true; }); Object.keys(LU_THIET_LAP).forEach(function (k) { if (!co[k]) themDong(b, { Muc: k, Gia_tri: LU_THIET_LAP[k] }); });
  console.log('Cài đặt phần lương xong.');
}
