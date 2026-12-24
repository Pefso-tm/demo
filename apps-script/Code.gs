/**
 * PEFSO App: phần máy chủ. Chạy trong Google Apps Script, đọc và ghi vào các file Google Sheet gốc.
 * Mã file Sheet nằm trong Script Properties, không ghi trong mã nguồn.
 * Thuộc tính cần có: SHEET_KH, SHEET_SP, SHEET_GD, SHEET_KHSX, CLIENT_ID. SHEET_CH do hàm caiDat() tự tạo.
 */
var PHIEN_BAN = '1.4.1';
var SO_NGAY_PHIEN = 7; // đăng nhập một lần dùng được 7 ngày trên mỗi máy
var HIEU_LUC = 30; // báo giá có hiệu lực 30 ngày nếu không có thỏa thuận riêng
var VAI_TRO = { CEO: 'CEO', SALES: 'Sales', KETOAN: 'Kế toán', SANXUAT: 'Quản lý sản xuất' };
var TRANG_THAI_DON = ['Báo giá', 'Đã chốt', 'Đang sản xuất', 'Đã đóng gói', 'Đã xuất giao', 'Đã thu tiền', 'Đóng'];
// Vai trò được chuyển đơn SANG trạng thái này. CEO luôn được, và là người duy nhất chốt giá.
var DUOC_CHUYEN = {
  'Đã chốt': ['CEO'], 'Đang sản xuất': ['CEO', 'SANXUAT'], 'Đã đóng gói': ['CEO', 'SANXUAT'],
  'Đã xuất giao': ['CEO', 'SANXUAT'], 'Đã thu tiền': ['CEO', 'KETOAN'], 'Đóng': ['CEO', 'KETOAN']
};
var DANG_LAM = ['Đã chốt', 'Đang sản xuất', 'Đã đóng gói']; // các bước được đặt đợt giao và ghi giao hàng
var DONG_SP = ['Banneton', 'Que mây', 'Tre', 'Túi PVC', 'Khác'];
var TRANG_THAI_KH = ['Hỏi hàng', 'Mẫu', 'Đã đặt đơn', 'Đã mua', 'Cần xác minh'];
var TIEN_TE = ['USD', 'EUR', 'VND'];
var INCOTERMS = ['EXW', 'FCA', 'FAS', 'FOB', 'CFR', 'CIF', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP'];

var NHOM_SP = ['Banneton', 'Rattan', 'Bamboo', 'PVC'];
var DAU_MA = { Banneton: ['BN', 'LN', 'AC'], Rattan: ['RT'], Bamboo: ['BM'], PVC: ['PV'] };
// Thông tin in trên báo giá. caiDat() ghi vào tab Cong_ty; sau đó sửa ở tab đó, không sửa ở đây.
var CONG_TY = [
  ['Ten_cong_ty', 'PEFSO COMPANY LIMITED'], ['Dia_chi', '71/43 Chua Boc Street, Kim Lien Ward, Hanoi, 100000, Vietnam'],
  ['Dien_thoai', '+84 24 62920360'], ['Email', ''], ['Website', 'www.pefso.com'],
  ['Ghi_chu_bao_gia', '']
];

var BANG = {
  khach: { file: 'SHEET_KH', tab: 'Khach_hang' },
  khachDong: { file: 'SHEET_KH', tab: 'KH_theo_dong_hang' },
  sanPham: { file: 'SHEET_SP', tab: 'Product Master' },
  don: { file: 'SHEET_GD', tab: 'Don-ban-hang' },
  donDong: { file: 'SHEET_GD', tab: 'Don-ban-hang-dong' },
  giaoHang: { file: 'SHEET_KHSX', tab: 'Giao-hang' },
  nguoiDung: { file: 'SHEET_CH', tab: 'Nguoi_dung' },
  congTy: { file: 'SHEET_CH', tab: 'Cong_ty' },
  nhatKy: { file: 'SHEET_CH', tab: 'Nhat_ky' }
};
// Cột được gửi về app. Cột không có ở đây thì không vai trò nào nhận được qua app.
var COT = {
  khach: ['Ma_KH', 'Ma_cu', 'Ten_cong_ty', 'Nguoi_lien_he', 'Thi_truong', 'Vai_tro', 'Email', 'Email_khac', 'Dien_thoai', 'WhatsApp', 'Link_WhatsApp', 'Muc_uu_tien', 'Nguoi_phu_trach', 'Ghi_chu'],
  khachDong: ['Ma_KH', 'Dong_san_pham', 'Trang_thai', 'Lich_su_giao_dich', 'San_pham', 'So_luong', 'Viec_tiep_theo', 'Ngay_hen'],
  sanPham: ['SKU', 'Category', 'Subcategory', 'Product Name', 'Dimensions', 'Unit', 'Status', 'Shape', 'Material', 'Color', 'MOQ', 'Packing', 'Description', 'Matching SKU'],
  nguoiDung: ['Email', 'Ten', 'Vai_tro', 'Trang_thai'],
  don: ['Số', 'Ngày', 'Mã KH', 'Số báo giá', 'Ngày giao dự kiến', 'Trạng thái', 'Tổng tiền', 'Tiền tệ', 'Incoterms', 'Nơi giao', 'Điều khoản thanh toán', 'Tỷ lệ đặt cọc (%)', 'Phí vận chuyển', 'Ngày sửa', 'Người sửa', 'Hiệu lực (ngày)', 'Duyệt giá', 'Ngày duyệt', 'PO khách', 'Ngày hủy', 'Người hủy', 'Lý do hủy'],
  donDong: ['Số đơn', 'Dòng', 'SKU', 'Số lượng', 'Đơn giá', 'Thành tiền'],
  // Tab Giao-hang còn hai cột công thức (tiêu đề cam) SKU và Tiến độ: không khai ở đây, app không đọc và không ghi.
  giaoHang: ['Số đơn', 'Dòng', 'Đợt', 'Ngày dự kiến', 'SL dự kiến', 'Ngày giao thật', 'SL giao thật', 'Số chứng từ', 'Ghi chú', 'Ngày sửa', 'Người sửa']
};
var COT_THEO_VAI_TRO = {
  SANXUAT: {
    khach: ['Ma_KH', 'Ten_cong_ty', 'Thi_truong'], khachDong: [],
    don: ['Số', 'Ngày', 'Mã KH', 'Ngày giao dự kiến', 'Trạng thái', 'Incoterms', 'Nơi giao', 'Ngày sửa', 'Người sửa', 'PO khách', 'Ngày hủy', 'Người hủy'], // không có Lý do hủy: lý do có thể nhắc tới giá
    donDong: ['Số đơn', 'Dòng', 'SKU', 'Số lượng']
  }
};
var SUA_KHACH = ['Ten_cong_ty', 'Nguoi_lien_he', 'Thi_truong', 'Vai_tro', 'Email', 'Email_khac', 'Dien_thoai', 'WhatsApp', 'Muc_uu_tien', 'Nguoi_phu_trach', 'Ghi_chu'];
var SUA_KHACH_DONG = ['Trang_thai', 'Lich_su_giao_dich', 'San_pham', 'So_luong', 'Viec_tiep_theo', 'Ngay_hen'];

/* ---------- Cổng vào ---------- */
function doGet() { return traLoi({ ok: true, data: { app: 'PEFSO', phienBan: PHIEN_BAN } }); }

function doPost(e) {
  try {
    var y = JSON.parse(e.postData.contents);
    if (y.action === 'dangNhap') return traLoi({ ok: true, data: dangNhap(y.credential) });
    var nguoi = nguoiTuPhien(y.token, y.vaiThu);
    var ham = Object.prototype.hasOwnProperty.call(HANH_DONG, y.action) ? HANH_DONG[y.action] : null;
    if (!ham) throw loi('KHONG_HO_TRO', 'Máy chủ chưa có chức năng "' + y.action + '". Cần triển khai lại bản Code.gs mới nhất.');
    return traLoi({ ok: true, data: ham(nguoi, y.data || {}) });
  } catch (err) {
    if (!err.ma) console.error(err && err.stack || err);
    return traLoi({ ok: false, ma: err.ma || 'LOI_MAY_CHU', trung: err.trung, loi: err.ma ? err.message : 'Máy chủ gặp lỗi. Dữ liệu vừa nhập có thể chưa được lưu, hãy tải lại rồi kiểm tra.' });
  }
}
var HANH_DONG = { taiDuLieu: taiDuLieu, luuKhach: luuKhach, luuKhachDong: luuKhachDong, luuSanPham: luuSanPham, luuDon: luuDon, duyetGia: duyetGia, chuyenTrangThai: chuyenTrangThai, luuPO: luuPO, huyDon: huyDon, khoiPhucDon: khoiPhucDon, luuDot: luuDot, boDot: boDot, ghiGiao: ghiGiao, dsNguoiDung: dsNguoiDung, luuNguoiDung: luuNguoiDung, dangXuat: dangXuat };

function traLoi(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function loi(ma, thongBao) { var e = new Error(thongBao); e.ma = ma; return e; }
function thuocTinh(k) { var v = PropertiesService.getScriptProperties().getProperty(k); if (!v) throw loi('CHUA_CAI_DAT', 'Máy chủ chưa cài đặt ' + k + '.'); return v; }

/* ---------- Đăng nhập ---------- */
function dangNhap(credential) {
  if (typeof credential !== 'string' || credential.length > 4096 || !credential) throw loi('DANG_NHAP', 'Thiếu thông tin đăng nhập.');
  // Chỉ gọi một lần mỗi lần đăng nhập, nên không chạm giới hạn của tokeninfo.
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw loi('DANG_NHAP', 'Google không xác nhận được lần đăng nhập này. Hãy thử lại.');
  var t = JSON.parse(r.getContentText());
  var hopLe = t.aud === thuocTinh('CLIENT_ID') && (t.iss === 'accounts.google.com' || t.iss === 'https://accounts.google.com') &&
    Number(t.exp) * 1000 > Date.now() && String(t.email_verified) === 'true';
  if (!hopLe) throw loi('DANG_NHAP', 'Thông tin đăng nhập không hợp lệ hoặc đã hết hạn.');
  var nguoi = timNguoi(t.email);
  var token = Utilities.getUuid() + Utilities.getUuid();
  var p = PropertiesService.getScriptProperties(), het = p.getProperties(), nay = Date.now();
  Object.keys(het).forEach(function (k) { if (k.indexOf('P:') === 0 && Number(het[k].split('|')[0]) < nay) p.deleteProperty(k); }); // dọn phiên cũ
  p.setProperty('P:' + bam(token), (nay + SO_NGAY_PHIEN * 864e5) + '|' + nguoi.email);
  khoa(function () { ghiNhatKy(nguoi, 'Đăng nhập', '', '', ''); });
  return { token: token, nguoi: nguoi };
}
function nguoiTuPhien(token, vaiThu) {
  if (typeof token !== 'string' || token.length < 60) throw loi('HET_PHIEN', 'Hãy đăng nhập lại.');
  var ph = String(PropertiesService.getScriptProperties().getProperty('P:' + bam(token)) || '').split('|'), email = ph[1];
  if (!email || Number(ph[0]) < Date.now()) throw loi('HET_PHIEN', 'Phiên làm việc đã hết. Hãy đăng nhập lại.');
  var n = timNguoi(email); n._token = token; n.vaiThat = n.vaiTro;
  // CEO xem thử vai trò khác: máy chủ áp đúng quyền của vai đó, chỉ có thể hạ quyền chứ không nâng.
  if (vaiThu && n.vaiThat === 'CEO' && Object.prototype.hasOwnProperty.call(VAI_TRO, vaiThu)) n.vaiTro = vaiThu;
  return n;
}
function timNguoi(email) {
  email = String(email).trim().toLowerCase();
  var d = docBang('nguoiDung').dong.filter(function (x) { return String(x.Email).trim().toLowerCase() === email; })[0];
  if (!d || d.Trang_thai !== 'Đang dùng' || !Object.prototype.hasOwnProperty.call(VAI_TRO, d.Vai_tro)) throw loi('KHONG_CO_QUYEN', 'Email ' + email + ' chưa được cấp quyền dùng app. Hãy liên hệ người quản trị app.');
  return { email: email, ten: String(d.Ten || email), vaiTro: d.Vai_tro };
}
function dangXuat(nguoi) { PropertiesService.getScriptProperties().deleteProperty('P:' + bam(nguoi._token)); return {}; }
function bam(s) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
function can(nguoi, ds) { if (ds.indexOf(nguoi.vaiTro) < 0) throw loi('KHONG_CO_QUYEN', 'Vai trò ' + VAI_TRO[nguoi.vaiTro] + ' không được làm việc này.'); }

/* ---------- Đọc và ghi Sheet ---------- */
function moBang(ten) {
  var b = BANG[ten], f = SpreadsheetApp.openById(thuocTinh(b.file)), s = f.getSheetByName(b.tab);
  if (!s) throw loi('THIEU_BANG', 'Không tìm thấy tab "' + b.tab + '".');
  return { s: s };
}
// Google trả ô ngày theo múi giờ của dự án Apps Script, không theo múi giờ khai trong file. Đọc theo múi giờ của file thì file khai GMT bị lùi một ngày.
var MUI_GIO = 'Asia/Ho_Chi_Minh';
function docBang(ten) {
  var m = moBang(ten), v = m.s.getDataRange().getValues(), cot = v[0].map(function (x) { return String(x).trim(); }), dong = [];
  (COT[ten] || []).forEach(function (c) { if (cot.indexOf(c) < 0) throw loi('THIEU_COT', 'Tab "' + BANG[ten].tab + '" thiếu cột "' + c + '". Có người đã đổi tên hoặc xóa cột.'); });
  for (var i = 1; i < v.length; i++) {
    if (v[i][0] === '' || v[i][0] == null) continue;
    var o = { _hang: i + 1 };
    cot.forEach(function (c, j) { if (c) o[c] = v[i][j] instanceof Date ? Utilities.formatDate(v[i][j], MUI_GIO, 'yyyy-MM-dd') : v[i][j]; });
    dong.push(o);
  }
  return { s: m.s, cot: cot, dong: dong };
}
var MUOI = '';
function phienBanDong(ten, o) { MUOI = MUOI || thuocTinh('SHEET_CH'); return bam(MUOI + JSON.stringify(COT[ten].map(function (c) { return o[c] === undefined ? '' : String(o[c]); }))).slice(0, 16); }
function chu(v) { v = v == null ? '' : String(v).trim(); return v ? "'" + v : ''; } // luôn lưu dạng chữ: không bị hiểu thành công thức, ngày hay số
function ghiO(b, hang, giaTri) { Object.keys(giaTri).forEach(function (c) { var j = b.cot.indexOf(c); if (j >= 0) b.s.getRange(hang, j + 1).setValue(giaTri[c]); }); }
function duCho(s, h, n) { var thieu = h + n - 1 - s.getMaxRows(); if (thieu > 0) s.insertRowsAfter(s.getMaxRows(), thieu + 50); }
function themDong(b, giaTri) { var h = b.s.getLastRow() + 1; duCho(b.s, h, 1); b.s.getRange(h, 1, 1, b.cot.length).setValues([b.cot.map(function (c) { return giaTri[c] === undefined ? '' : giaTri[c]; })]); return h; }
function khoa(ham) {
  var k = LockService.getScriptLock();
  if (!k.tryLock(20000)) throw loi('BAN', 'Có người khác đang lưu. Hãy thử lại sau vài giây.');
  try { var r = ham(); SpreadsheetApp.flush(); return r; } finally { k.releaseLock(); }
}
function maTiep(dong, cot, dau, soChuSo) {
  var max = 0; dong.forEach(function (d) { var s = String(d[cot]); if (s.indexOf(dau) === 0) { var n = Number(s.slice(dau.length)); if (n > max) max = n; } });
  var t = String(max + 1); while (t.length < soChuSo) t = '0' + t; return dau + t;
}
function homNay() { return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function ghiNhatKy(nguoi, viec, ma, cu, moi) {
  var s = moBang('nhatKy').s, b = { s: s, cot: s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0] };
  themDong(b, { Thoi_gian: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'), Email: chu(nguoi.email), Viec: chu(viec + (nguoi.vaiThat && nguoi.vaiThat !== nguoi.vaiTro ? ' (thử vai ' + VAI_TRO[nguoi.vaiTro] + ')' : '')), Ma: chu(ma), Truoc: chu(String(cu).slice(0, 2000)), Sau: chu(String(moi).slice(0, 2000)) });
}

/* ---------- Tải dữ liệu theo quyền ---------- */
function cotDuocXem(nguoi, ten) { var r = COT_THEO_VAI_TRO[nguoi.vaiTro]; return r && r[ten] ? r[ten] : COT[ten]; }
function locDong(nguoi, ten, o) { var r = ten === 'donDong' || ten === 'sanPham' ? {} : { _v: phienBanDong(ten, o) }; cotDuocXem(nguoi, ten).forEach(function (c) { r[c] = o[c] === undefined ? '' : o[c]; }); return r; }
function taiDuLieu(nguoi) {
  var kq = {
    nguoi: { email: nguoi.email, ten: nguoi.ten, vaiTro: nguoi.vaiTro, tenVaiTro: VAI_TRO[nguoi.vaiTro], vaiThat: nguoi.vaiThat }, homNay: homNay(), phienBan: PHIEN_BAN,
    danhMuc: { trangThaiDon: TRANG_THAI_DON, duocChuyen: DUOC_CHUYEN, dongSP: DONG_SP, trangThaiKH: TRANG_THAI_KH, tienTe: TIEN_TE, incoterms: INCOTERMS, nhomSP: NHOM_SP, dauMa: DAU_MA, hieuLuc: HIEU_LUC, dangLam: DANG_LAM }
  };
  if (nguoi.vaiTro !== 'SANXUAT') { kq.congTy = {}; docBang('congTy').dong.forEach(function (d) { kq.congTy[d.Muc] = d.Gia_tri; }); }
  ['khach', 'khachDong', 'sanPham', 'don', 'donDong', 'giaoHang'].forEach(function (t) {
    kq[t] = cotDuocXem(nguoi, t).length ? docBang(t).dong.map(function (o) { return locDong(nguoi, t, o); }) : [];
  });
  return kq;
}

/* ---------- Nhân viên và phân quyền ---------- */
function dsNguoiDung(nguoi) { can(nguoi, ['CEO']); return { ds: docBang('nguoiDung').dong.map(function (o) { return locDong(nguoi, 'nguoiDung', o); }) }; }
function luuNguoiDung(nguoi, d) {
  can(nguoi, ['CEO']);
  var email = String(d.email || '').trim().toLowerCase(), g = { Ten: String(d.ten || '').trim().slice(0, 100), Vai_tro: d.vaiTro, Trang_thai: d.trangThai };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw loi('DU_LIEU', 'Email không đúng dạng.');
  if (!g.Ten) throw loi('DU_LIEU', 'Cần nhập tên.');
  if (typeof g.Vai_tro !== 'string' || !Object.prototype.hasOwnProperty.call(VAI_TRO, g.Vai_tro)) throw loi('DU_LIEU', 'Cần chọn vai trò.');
  if (['Đang dùng', 'Ngừng'].indexOf(g.Trang_thai) < 0) throw loi('DU_LIEU', 'Trạng thái không hợp lệ.');
  if (email === nguoi.email && (g.Vai_tro !== 'CEO' || g.Trang_thai !== 'Đang dùng')) throw loi('DU_LIEU', 'Không tự bỏ quyền CEO của chính mình được, để tránh không còn ai quản trị app.');
  return khoa(function () {
    var b = docBang('nguoiDung'), cu = b.dong.filter(function (x) { return String(x.Email).trim().toLowerCase() === email; })[0], o = { Email: email, Ten: g.Ten, Vai_tro: g.Vai_tro, Trang_thai: g.Trang_thai };
    if (d.v) {
      if (!cu || phienBanDong('nguoiDung', cu) !== d.v) throw loi('DA_DOI', 'Nhân viên này vừa được người khác sửa. Hãy mở lại mục Phân quyền.');
      o.Email = cu.Email; ghiO(b, cu._hang, { Ten: chu(g.Ten), Vai_tro: g.Vai_tro, Trang_thai: g.Trang_thai });
    } else {
      if (cu) throw loi('DU_LIEU', 'Email này đã có trong danh sách.');
      themDong(b, { Email: chu(email), Ten: chu(g.Ten), Vai_tro: g.Vai_tro, Trang_thai: g.Trang_thai });
    }
    ghiNhatKy(nguoi, cu ? 'Sửa quyền' : 'Thêm nhân viên', email, cu ? [cu.Ten, cu.Vai_tro, cu.Trang_thai].join(', ') : '', [g.Ten, g.Vai_tro, g.Trang_thai].join(', '));
    return { nguoi: locDong(nguoi, 'nguoiDung', o) };
  });
}

/* ---------- Khách hàng ---------- */
function chuan(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\u00c0-\u1ef9]/g, ''); }
function luuKhach(nguoi, d) {
  can(nguoi, ['CEO', 'SALES']);
  var g = {}; SUA_KHACH.forEach(function (c) { if (d.giaTri && d.giaTri[c] !== undefined) g[c] = String(d.giaTri[c]).trim().slice(0, 5000); });
  if (g.Email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g.Email)) throw loi('DU_LIEU', 'Email chính không đúng dạng.');
  return khoa(function () {
    var b = docBang('khach');
    if (d.ma) {
      var cu = b.dong.filter(function (x) { return x.Ma_KH === d.ma; })[0];
      if (!cu) throw loi('KHONG_THAY', 'Không tìm thấy khách ' + d.ma + '.');
      if (phienBanDong('khach', cu) !== d.v) throw loi('DA_DOI', 'Khách này vừa được người khác sửa. Hãy tải lại để xem bản mới.');
      if (g.Ten_cong_ty === '') throw loi('DU_LIEU', 'Tên công ty không được để trống.');
      var doi = {}, truoc = {}; Object.keys(g).forEach(function (c) { if (String(cu[c]) !== g[c]) { doi[c] = chu(g[c]); truoc[c] = cu[c]; cu[c] = g[c]; } });
      if (Object.keys(doi).length) { ghiO(b, cu._hang, doi); ghiNhatKy(nguoi, 'Sửa khách', d.ma, JSON.stringify(truoc), JSON.stringify(doi)); }
      return { khach: locDong(nguoi, 'khach', cu) };
    }
    if (!g.Ten_cong_ty) throw loi('DU_LIEU', 'Cần nhập tên công ty.');
    if (DONG_SP.indexOf(d.dongSP) < 0) throw loi('DU_LIEU', 'Cần chọn dòng sản phẩm khách quan tâm.');
    var trung = b.dong.filter(function (x) { return chuan(x.Ten_cong_ty) === chuan(g.Ten_cong_ty) || (g.Email && (x.Email + ' ' + x.Email_khac).toLowerCase().split(/[\s;,]+/).indexOf(g.Email.toLowerCase()) >= 0); })[0];
    if (trung) { var et = loi('TRUNG', 'Có thể khách đã có: ' + trung.Ma_KH + ' ' + trung.Ten_cong_ty + '.'); et.trung = trung.Ma_KH; throw et; }
    var ma = maTiep(b.dong, 'Ma_KH', 'KH-', 4), h = b.s.getLastRow() + 1, moi = { Ma_KH: ma }, ghi = { Ma_KH: ma };
    Object.keys(g).forEach(function (c) { moi[c] = g[c]; ghi[c] = chu(g[c]); });
    var K = 'KH_theo_dong_hang!';
    ghi.Trang_thai = '=IF(COUNTIFS(' + K + '$A:$A,A' + h + ',' + K + '$E:$E,"Đã mua")>0,"Đã mua",IF(COUNTIFS(' + K + '$A:$A,A' + h + ',' + K + '$E:$E,"Đã đặt đơn")>0,"Đã đặt đơn",IF(COUNTIFS(' + K + '$A:$A,A' + h + ',' + K + '$E:$E,"Mẫu")>0,"Mẫu",IF(COUNTIFS(' + K + '$A:$A,A' + h + ',' + K + '$E:$E,"Hỏi hàng")>0,"Hỏi hàng","Cần xác minh"))))';
    ghi.Dong_san_pham = '=IFERROR(TEXTJOIN(", ",TRUE,UNIQUE(FILTER(' + K + '$D:$D,' + K + '$A:$A=A' + h + '))),"")';
    themDong(b, ghi);
    var bd = docBang('khachDong'), dong = { Ma_KH: ma, Dong_san_pham: d.dongSP, Trang_thai: 'Hỏi hàng' };
    themDong(bd, { Ma_KH: ma, Ten_cong_ty: chu(g.Ten_cong_ty), Dong_san_pham: d.dongSP, Trang_thai: 'Hỏi hàng', Ngay_ra_soat: homNay() });
    ghiNhatKy(nguoi, 'Thêm khách', ma, '', JSON.stringify(g));
    return { khach: locDong(nguoi, 'khach', moi), khachDong: locDong(nguoi, 'khachDong', dong) };
  });
}
function luuKhachDong(nguoi, d) {
  can(nguoi, ['CEO', 'SALES']);
  if (DONG_SP.indexOf(d.dongSP) < 0) throw loi('DU_LIEU', 'Dòng sản phẩm không hợp lệ.');
  var g = {}; SUA_KHACH_DONG.forEach(function (c) { if (d.giaTri && d.giaTri[c] !== undefined) g[c] = String(d.giaTri[c]).trim().slice(0, 5000); });
  if (g.Trang_thai !== undefined && TRANG_THAI_KH.indexOf(g.Trang_thai) < 0) throw loi('DU_LIEU', 'Trạng thái không hợp lệ.');
  if (g.Ngay_hen) kiemNgay(g.Ngay_hen, 'Ngày hẹn');
  return khoa(function () {
    var kh = docBang('khach').dong.filter(function (x) { return x.Ma_KH === d.ma; })[0];
    if (!kh) throw loi('KHONG_THAY', 'Không tìm thấy khách ' + d.ma + '.');
    var b = docBang('khachDong'), cu = b.dong.filter(function (x) { return x.Ma_KH === d.ma && x.Dong_san_pham === d.dongSP; })[0];
    if (cu) {
      if (phienBanDong('khachDong', cu) !== d.v) throw loi('DA_DOI', 'Dòng hàng này vừa được người khác sửa. Hãy tải lại để xem bản mới.');
      var doi = {}, truoc = {}; Object.keys(g).forEach(function (c) { if (String(cu[c]) !== g[c]) { doi[c] = chu(g[c]); truoc[c] = cu[c]; cu[c] = g[c]; } });
      if (Object.keys(doi).length) { doi.Ngay_ra_soat = homNay(); ghiO(b, cu._hang, doi); ghiNhatKy(nguoi, 'Sửa nhu cầu khách', d.ma + ' ' + d.dongSP, JSON.stringify(truoc), JSON.stringify(doi)); }
      return { khachDong: locDong(nguoi, 'khachDong', cu) };
    }
    if (d.v) throw loi('DA_DOI', 'Dòng hàng này không còn trong file. Hãy tải lại.');
    var moi = { Ma_KH: d.ma, Dong_san_pham: d.dongSP, Trang_thai: g.Trang_thai || 'Hỏi hàng' }, ghi = { Ma_KH: d.ma, Ten_cong_ty: chu(kh.Ten_cong_ty), Dong_san_pham: d.dongSP, Trang_thai: moi.Trang_thai, Ngay_ra_soat: homNay() };
    Object.keys(g).forEach(function (c) { if (c !== 'Trang_thai') { moi[c] = g[c]; ghi[c] = chu(g[c]); } });
    themDong(b, ghi); ghiNhatKy(nguoi, 'Thêm nhu cầu khách', d.ma + ' ' + d.dongSP, '', JSON.stringify(g));
    return { khachDong: locDong(nguoi, 'khachDong', moi) };
  });
}

/* ---------- Sản phẩm mới ---------- */
function luuSanPham(nguoi, d) {
  can(nguoi, ['CEO', 'SALES']);
  var x = d.giaTri || {}, g = {};
  ['SKU', 'Category', 'Subcategory', 'Product Name', 'Dimensions', 'Unit', 'Shape', 'Material', 'Color', 'MOQ', 'Packing', 'Description'].forEach(function (c) { g[c] = String(x[c] == null ? '' : x[c]).trim().slice(0, 2000); });
  g.SKU = g.SKU.toUpperCase();
  if (!/^[A-Z]{2}-[A-Z0-9]{2,12}-\d{2}$/.test(g.SKU)) throw loi('DU_LIEU', 'Mã sản phẩm phải theo dạng BN-R185-01.');
  if (NHOM_SP.indexOf(g.Category) < 0) throw loi('DU_LIEU', 'Cần chọn dòng sản phẩm.');
  if (DAU_MA[g.Category].indexOf(g.SKU.slice(0, 2)) < 0) throw loi('DU_LIEU', 'Mã của dòng ' + g.Category + ' phải bắt đầu bằng ' + DAU_MA[g.Category].join(', ') + '.');
  [['Subcategory', 'loại sản phẩm'], ['Product Name', 'tên sản phẩm'], ['Dimensions', 'kích thước'], ['Unit', 'đơn vị']].forEach(function (c) { if (!g[c[0]]) throw loi('DU_LIEU', 'Cần nhập ' + c[1] + '.'); });
  return khoa(function () {
    var b = docBang('sanPham');
    var trung = b.dong.filter(function (p) { return String(p.SKU).toUpperCase() === g.SKU; })[0] ||
      b.dong.filter(function (p) { return ['Product Name', 'Dimensions', 'Material', 'Color'].every(function (c) { return chuan(p[c]) === chuan(g[c]); }); })[0];
    if (trung) { var et = loi('TRUNG', 'Sản phẩm đã có: ' + trung.SKU + ' ' + trung['Product Name'] + ', ' + trung.Dimensions + '.'); et.trung = trung.SKU; throw et; }
    var ghi = {}; Object.keys(g).forEach(function (c) { ghi[c] = chu(g[c]); });
    // Sản phẩm mới luôn là Draft: chờ duyệt, chưa lên website, theo quy trình của file Product Master.
    ghi.Status = g.Status = 'Draft'; ghi.Website = 'No'; ghi['Google Sites'] = 'No'; ghi['Last Updated'] = homNay(); ghi['Sync Status'] = 'Not synced'; ghi.RFQ = 'Hold'; ghi['Source status'] = 'Request quote';
    ghi['Order unit • source'] = chu(g.Unit); ghi.Source = chu('PEFSO App, ' + nguoi.email); ghi['Internal notes'] = 'Thêm từ app, chờ duyệt.'; ghi.Version = "'1.0";
    var truoc = b.s.getLastRow(), qa = b.cot.indexOf('QA • kiểm tra') + 1, congThuc = qa && truoc > 1 ? b.s.getRange(truoc, qa).getFormulaR1C1() : '';
    var h = themDong(b, ghi); if (congThuc) b.s.getRange(h, qa).setFormulaR1C1(congThuc);
    ghiNhatKy(nguoi, 'Thêm sản phẩm', g.SKU, '', JSON.stringify(g));
    return { sanPham: locDong(nguoi, 'sanPham', g) };
  });
}

/* ---------- Đơn hàng ---------- */
function timDon(b, ma, v) {
  var cu = b.dong.filter(function (r) { return r['Số'] === ma; })[0];
  if (!cu) throw loi('KHONG_THAY', 'Không tìm thấy đơn ' + ma + '.');
  if (v !== undefined && phienBanDong('don', cu) !== v) throw loi('DA_DOI', 'Đơn này vừa được người khác sửa. Hãy tải lại để xem bản mới.');
  return cu;
}
function chuaHuy(cu) { if (cu['Ngày hủy']) throw loi('DA_HUY', 'Đơn ' + cu['Số'] + ' đã hủy. CEO khôi phục đơn rồi mới làm tiếp được.'); return cu; }
// Báo giá dùng được đến hết ngày "Valid until" in trên PDF: ngày duyệt + số ngày hiệu lực.
function hetHieuLuc(o) { return new Date(Date.parse(o['Ngày duyệt']) + (Number(o['Hiệu lực (ngày)']) || HIEU_LUC) * 864e5).toISOString().slice(0, 10) < homNay(); }
function kiemNgay(s, ten) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s), t = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); if (!m || t.getUTCDate() !== +m[3] || t.getUTCMonth() !== m[2] - 1) throw loi('DU_LIEU', ten + ' không đúng.'); return s; }
function so(v, ten, min) { var n = typeof v === 'number' ? v : Number(String(v).trim() || NaN); if (!isFinite(n) || n < min) throw loi('DU_LIEU', ten + ' không đúng.'); return n; }
function luuDon(nguoi, d) {
  can(nguoi, ['CEO', 'SALES']);
  var x = d.giaTri || {}, tien = x['Tiền tệ'];
  if (TIEN_TE.indexOf(tien) < 0) throw loi('DU_LIEU', 'Cần chọn tiền tệ.');
  if (x['Incoterms'] && INCOTERMS.indexOf(x['Incoterms']) < 0) throw loi('DU_LIEU', 'Incoterms không hợp lệ.');
  if (!Array.isArray(d.dong) || !d.dong.length || d.dong.length > 200) throw loi('DU_LIEU', 'Đơn cần có ít nhất một sản phẩm.');
  var tron = tien === 'VND' ? 1 : 100;
  return khoa(function () {
    if (!docBang('khach').dong.some(function (k) { return k.Ma_KH === x['Mã KH']; })) throw loi('DU_LIEU', 'Cần chọn khách hàng.');
    var sku = {}; docBang('sanPham').dong.forEach(function (p) { sku[p.SKU] = 1; });
    var tong = 0, dong = d.dong.map(function (l, i) {
      var t = 'Dòng ' + (i + 1) + ': ';
      if (!Object.prototype.hasOwnProperty.call(sku, l.SKU)) throw loi('DU_LIEU', t + 'mã sản phẩm "' + String(l.SKU).slice(0, 40) + '" không có trong Product Master.');
      var q = so(l['Số lượng'], t + 'số lượng', 1), g = so(l['Đơn giá'], t + 'đơn giá', 0);
      if (q % 1) throw loi('DU_LIEU', t + 'số lượng phải là số nguyên.');
      var tt = Math.round(q * g * tron) / tron; tong += tt;
      return { 'Dòng': i + 1, SKU: l.SKU, 'Số lượng': q, 'Đơn giá': g, 'Thành tiền': tt };
    });
    var phi = x['Phí vận chuyển'] === '' || x['Phí vận chuyển'] == null ? '' : so(x['Phí vận chuyển'], 'Phí vận chuyển', 0);
    var coc = x['Tỷ lệ đặt cọc (%)'] === '' || x['Tỷ lệ đặt cọc (%)'] == null ? '' : so(x['Tỷ lệ đặt cọc (%)'], 'Tỷ lệ đặt cọc', 0);
    if (coc > 100) throw loi('DU_LIEU', 'Tỷ lệ đặt cọc không quá 100%.');
    var hl = x['Hiệu lực (ngày)'] === '' || x['Hiệu lực (ngày)'] == null ? HIEU_LUC : so(x['Hiệu lực (ngày)'], 'Số ngày hiệu lực', 1);
    if (hl % 1 || hl > 365) throw loi('DU_LIEU', 'Số ngày hiệu lực phải là số nguyên từ 1 đến 365.');
    tong = Math.round((tong + (phi || 0)) * tron) / tron;
    var b = docBang('don'), bd = docBang('donDong'), nay = homNay();
    var o = { 'Mã KH': x['Mã KH'], 'Số báo giá': String(x['Số báo giá'] || '').trim(), 'Ngày giao dự kiến': x['Ngày giao dự kiến'] ? kiemNgay(x['Ngày giao dự kiến'], 'Ngày giao') : '', 'Tổng tiền': tong, 'Tiền tệ': tien, 'Incoterms': x['Incoterms'] || '', 'Nơi giao': String(x['Nơi giao'] || '').trim(), 'Điều khoản thanh toán': String(x['Điều khoản thanh toán'] || '').trim(), 'Tỷ lệ đặt cọc (%)': coc, 'Phí vận chuyển': phi, 'Ngày sửa': nay, 'Người sửa': nguoi.email, 'Hiệu lực (ngày)': hl, 'Duyệt giá': '', 'Ngày duyệt': '', 'PO khách': kiemPO(x['PO khách']) }; // sửa là phải duyệt lại
    var ghi = {}; Object.keys(o).forEach(function (c) { ghi[c] = ['Số báo giá', 'Nơi giao', 'Điều khoản thanh toán', 'Người sửa', 'PO khách'].indexOf(c) >= 0 ? chu(o[c]) : o[c]; });
    var soDon = d.ma, cu = null, cuDong = [];
    if (soDon) {
      cu = chuaHuy(timDon(b, soDon, String(d.v)));
      if (cu['Trạng thái'] !== 'Báo giá') throw loi('DA_CHOT', 'Đơn đã chốt nên không sửa được nữa. CEO có thể đưa đơn về "Báo giá" để sửa.');
      cuDong = bd.dong.filter(function (r) { return r['Số đơn'] === soDon; });
      if (x['PO khách'] === undefined) { delete ghi['PO khách']; o['PO khách'] = cu['PO khách']; } // app bản cũ không gửi PO thì giữ nguyên
      ghiO(b, cu._hang, ghi);
      o['Số'] = soDon; o['Ngày'] = cu['Ngày']; o['Trạng thái'] = cu['Trạng thái'];
    } else {
      soDon = maTiep(b.dong, 'Số', 'DBH-' + nay.slice(0, 4) + '-', 4);
      o['Số'] = ghi['Số'] = soDon; o['Ngày'] = ghi['Ngày'] = nay; o['Trạng thái'] = ghi['Trạng thái'] = 'Báo giá'; ghi['Ngày tạo'] = nay;
      themDong(b, ghi);
    }
    // Ghi dòng mới trước, xóa dòng cũ sau: nếu đứt giữa chừng thì không mất dữ liệu.
    var h = bd.s.getLastRow() + 1; duCho(bd.s, h, dong.length);
    bd.s.getRange(h, 1, dong.length, bd.cot.length).setValues(dong.map(function (l) { l['Số đơn'] = soDon; return bd.cot.map(function (c) { return l[c] === undefined ? '' : l[c]; }); }));
    cuDong.slice().reverse().forEach(function (r) { bd.s.deleteRow(r._hang); });
    ghiNhatKy(nguoi, cu ? 'Sửa đơn' : 'Thêm đơn', soDon, cu ? JSON.stringify({ tong: cu['Tổng tiền'], dong: cuDong.map(function (r) { return [r.SKU, r['Số lượng'], r['Đơn giá']]; }) }) : '', JSON.stringify({ tong: tong, dong: dong.map(function (r) { return [r.SKU, r['Số lượng'], r['Đơn giá']]; }) }));
    return { don: locDong(nguoi, 'don', o), donDong: dong.map(function (l) { return locDong(nguoi, 'donDong', l); }) };
  });
}
function duyetGia(nguoi, d) {
  can(nguoi, ['CEO']);
  return khoa(function () {
    var b = docBang('don'), cu = b.dong.filter(function (r) { return r['Số'] === d.ma; })[0];
    if (!cu) throw loi('KHONG_THAY', 'Không tìm thấy đơn ' + d.ma + '.');
    if (phienBanDong('don', cu) !== d.v) throw loi('DA_DOI', 'Báo giá này vừa được người khác sửa. Hãy tải lại để xem bản mới rồi duyệt.');
    chuaHuy(cu);
    if (cu['Trạng thái'] !== 'Báo giá') throw loi('DU_LIEU', 'Chỉ duyệt giá khi đơn còn ở bước Báo giá.');
    cu['Duyệt giá'] = nguoi.email; cu['Ngày duyệt'] = homNay();
    ghiO(b, cu._hang, { 'Duyệt giá': chu(nguoi.email), 'Ngày duyệt': cu['Ngày duyệt'] });
    ghiNhatKy(nguoi, 'Duyệt giá', d.ma, '', cu['Tổng tiền'] + ' ' + cu['Tiền tệ']);
    return { don: locDong(nguoi, 'don', cu) };
  });
}
function chuyenTrangThai(nguoi, d) {
  return khoa(function () {
    var b = docBang('don'), cu = chuaHuy(timDon(b, d.ma));
    if (phienBanDong('don', cu) !== d.v) throw loi('DA_DOI', 'Đơn này vừa được người khác sửa. Hãy tải lại để xem bản mới.');
    var i = TRANG_THAI_DON.indexOf(cu['Trạng thái']), j = TRANG_THAI_DON.indexOf(d.sang);
    if (i < 0 || j < 0 || Math.abs(j - i) !== 1) throw loi('DU_LIEU', 'Đơn chỉ chuyển được từng bước một.');
    can(nguoi, j > i ? DUOC_CHUYEN[d.sang] : ['CEO']);
    if (d.sang === 'Đã chốt' && !cu['Duyệt giá']) throw loi('CHUA_DUYET', 'Cần duyệt giá trước khi chốt đơn.');
    if (d.sang === 'Đã chốt' && j > i && (!cu['Ngày duyệt'] || hetHieuLuc(cu))) throw loi('HET_HIEU_LUC', 'Báo giá đã hết hiệu lực nên không chốt được. Hãy duyệt lại giá, hiệu lực sẽ tính lại từ hôm nay.');
    var thieu = '';
    if (d.sang === 'Đã xuất giao' && j > i) {
      thieu = conThieu(d.ma);
      if (thieu && !(nguoi.vaiTro === 'CEO' && d.nhanThieu === true)) throw loi('CHUA_GIAO_DU', 'Đơn chưa giao đủ: ' + thieu + '. Hãy ghi số giao thật. Nếu khách đồng ý nhận thiếu thì CEO chuyển.');
    }
    if (d.sang === 'Báo giá' && dotCua(docBang('giaoHang'), d.ma).length) throw loi('CO_DOT_GIAO', 'Đơn đang có đợt giao hàng nên không đưa về Báo giá được. Hãy bỏ các đợt chưa giao trước.');
    var truoc = cu['Trạng thái']; cu['Trạng thái'] = d.sang; cu['Ngày sửa'] = homNay(); cu['Người sửa'] = nguoi.email;
    ghiO(b, cu._hang, { 'Trạng thái': d.sang, 'Ngày sửa': cu['Ngày sửa'], 'Người sửa': chu(nguoi.email) });
    ghiNhatKy(nguoi, 'Chuyển trạng thái đơn', d.ma, truoc, d.sang + (thieu ? ' (khách nhận thiếu: ' + thieu + ')' : ''));
    return { don: locDong(nguoi, 'don', cu) };
  });
}
function kiemPO(v) { v = String(v == null ? '' : v).trim(); if (v.length > 100) throw loi('DU_LIEU', 'Số PO không quá 100 ký tự.'); return v; }
/* Sửa riêng số PO: không đụng giá nên không phải duyệt lại, dùng được cả khi đơn đã chốt. */
function luuPO(nguoi, d) {
  can(nguoi, ['CEO', 'SALES']); var po = kiemPO(d.po);
  return khoa(function () {
    var b = docBang('don'), cu = chuaHuy(timDon(b, d.ma, String(d.v))), truoc = String(cu['PO khách']);
    if (truoc !== po) {
      cu['PO khách'] = po; cu['Ngày sửa'] = homNay(); cu['Người sửa'] = nguoi.email;
      ghiO(b, cu._hang, { 'PO khách': chu(po), 'Ngày sửa': cu['Ngày sửa'], 'Người sửa': chu(nguoi.email) });
      ghiNhatKy(nguoi, 'Sửa PO khách', d.ma, truoc, po);
    }
    return { don: locDong(nguoi, 'don', cu) };
  });
}
/* Hủy đơn: chỉ đánh dấu, không xóa gì. Đơn giữ nguyên bước lúc bị hủy để khôi phục được. */
function huyDon(nguoi, d) {
  can(nguoi, ['CEO', 'SALES']);
  var lyDo = String(d.lyDo == null ? '' : d.lyDo).trim().slice(0, 1000);
  if (lyDo.length < 3) throw loi('DU_LIEU', 'Cần ghi lý do hủy đơn.');
  return khoa(function () {
    var b = docBang('don'), cu = chuaHuy(timDon(b, d.ma, String(d.v))), buoc = cu['Trạng thái'];
    if (buoc !== 'Báo giá') can(nguoi, ['CEO']);
    if (buoc !== 'Báo giá' && DANG_LAM.indexOf(buoc) < 0) throw loi('DA_GIAO', 'Đơn đã ở bước ' + buoc + ' nên không hủy được.');
    if (dotCua(docBang('giaoHang'), d.ma).some(daGiao)) throw loi('DA_GIAO', 'Đơn đã giao một phần nên không hủy được.');
    cu['Ngày hủy'] = homNay(); cu['Người hủy'] = nguoi.email; cu['Lý do hủy'] = lyDo; cu['Ngày sửa'] = homNay(); cu['Người sửa'] = nguoi.email;
    ghiO(b, cu._hang, { 'Ngày hủy': cu['Ngày hủy'], 'Người hủy': chu(nguoi.email), 'Lý do hủy': chu(lyDo), 'Ngày sửa': cu['Ngày sửa'], 'Người sửa': chu(nguoi.email) });
    ghiNhatKy(nguoi, 'Hủy đơn', d.ma, buoc, lyDo);
    return { don: locDong(nguoi, 'don', cu) };
  });
}
function khoiPhucDon(nguoi, d) {
  can(nguoi, ['CEO']);
  return khoa(function () {
    var b = docBang('don'), cu = timDon(b, d.ma, String(d.v));
    if (!cu['Ngày hủy']) throw loi('DU_LIEU', 'Đơn này chưa bị hủy.');
    var truoc = [cu['Ngày hủy'], cu['Người hủy'], cu['Lý do hủy']].join(', ');
    cu['Ngày hủy'] = cu['Người hủy'] = cu['Lý do hủy'] = ''; cu['Ngày sửa'] = homNay(); cu['Người sửa'] = nguoi.email;
    ghiO(b, cu._hang, { 'Ngày hủy': '', 'Người hủy': '', 'Lý do hủy': '', 'Ngày sửa': cu['Ngày sửa'], 'Người sửa': chu(nguoi.email) });
    ghiNhatKy(nguoi, 'Khôi phục đơn', d.ma, truoc, cu['Trạng thái']);
    return { don: locDong(nguoi, 'don', cu) };
  });
}

/* ---------- Đợt giao hàng: tab Giao-hang của file kế hoạch sản xuất, nơi lưu duy nhất ----------
   Mỗi dòng là một mặt hàng trong một đợt. Chỉ ghi từng ô của cột nhập tay, không ghi cả hàng, để không chạm cột công thức. */
function dotCua(b, ma, dot) { return b.dong.filter(function (r) { return r['Số đơn'] === ma && (dot === undefined || Number(r['Đợt']) === dot); }).sort(function (x, y) { return x['Đợt'] - y['Đợt'] || x['Dòng'] - y['Dòng']; }); }
function daGiao(r) { return !!r['Ngày giao thật'] || Number(r['SL giao thật']) > 0; }
function phienBanDot(ds) { return ds.map(function (r) { return phienBanDong('giaoHang', r); }).join(','); }
function dongDon(ma) { return docBang('donDong').dong.filter(function (r) { return r['Số đơn'] === ma; }); }
function conThieu(ma) { // đơn không chia đợt thì không kiểm tra số giao
  var ds = dotCua(docBang('giaoHang'), ma); if (!ds.length) return '';
  return dongDon(ma).map(function (l) {
    var giao = 0; ds.forEach(function (r) { if (Number(r['Dòng']) === Number(l['Dòng'])) giao += Number(r['SL giao thật']) || 0; });
    return giao < l['Số lượng'] ? l.SKU + ' còn ' + (l['Số lượng'] - giao) : '';
  }).filter(String).join('; ');
}
function hangTrong(b) { // tìm theo cột nhập tay: cột công thức có thể làm getLastRow() trả về dòng cuối trang
  var v = b.s.getDataRange().getValues(), cot = COT.giaoHang.map(function (c) { return b.cot.indexOf(c); }), h = v.length;
  while (h > 1 && cot.every(function (j) { return v[h - 1][j] === '' || v[h - 1][j] == null; })) h--;
  return h + 1;
}
function soNguyen(v, ten) { var n = so(v, ten, 0); if (n % 1) throw loi('DU_LIEU', ten + ' phải là số nguyên.'); return n; }
function docSoLuong(ds) { // [{dong, sl}] thành { số dòng: số lượng }
  if (!Array.isArray(ds) || !ds.length || ds.length > 200) throw loi('DU_LIEU', 'Đợt giao cần có ít nhất một mặt hàng.');
  var r = {}; ds.forEach(function (x) { var k = soNguyen(x && x.dong, 'Số dòng'); if (r[k] !== undefined) throw loi('DU_LIEU', 'Dòng ' + k + ' bị lặp.'); r[k] = soNguyen(x.sl, 'Dòng ' + k + ': số lượng'); }); return r;
}
function donDangLam(ma) { var cu = chuaHuy(timDon(docBang('don'), ma)); if (DANG_LAM.indexOf(cu['Trạng thái']) < 0) throw loi('DU_LIEU', 'Chỉ sửa đợt giao khi đơn đã chốt và chưa xuất giao xong. CEO có thể đưa đơn về bước trước để sửa.'); return cu; }
function laySoDot(v) { var n = Number(v); if (!(n >= 1) || n % 1) throw loi('DU_LIEU', 'Số đợt không đúng.'); return n; }
function layDot(b, d) {
  var ds = dotCua(b, d.ma, laySoDot(d.dot));
  if (!ds.length || phienBanDot(ds) !== d.v) throw loi('DA_DOI', 'Đợt giao này vừa được người khác sửa. Hãy tải lại để xem bản mới.');
  return ds;
}
function traDot(nguoi, ma, ds) { return { ma: ma, giaoHang: ds.map(function (r) { return locDong(nguoi, 'giaoHang', r); }) }; }
function tomTatDot(ds, thuc) { return JSON.stringify({ ngay: ds[0][thuc ? 'Ngày giao thật' : 'Ngày dự kiến'], chungTu: thuc ? ds[0]['Số chứng từ'] : undefined, dong: ds.map(function (r) { return [r['Dòng'], r[thuc ? 'SL giao thật' : 'SL dự kiến']]; }) }); }

/* Đặt hoặc sửa đợt dự kiến. Đợt mới gửi v rỗng và dot là số đợt tiếp theo app đang thấy. */
function luuDot(nguoi, d) {
  can(nguoi, ['CEO', 'SALES', 'SANXUAT']);
  var sl = docSoLuong(d.dong), ngay = kiemNgay(String(d.ngay || ''), 'Ngày giao dự kiến'), ghiChu = String(d.ghiChu == null ? '' : d.ghiChu).trim().slice(0, 1000), dot = laySoDot(d.dot);
  if (!Object.keys(sl).some(function (k) { return sl[k] > 0; })) throw loi('DU_LIEU', 'Đợt giao cần có ít nhất một mặt hàng có số lượng.');
  return khoa(function () {
    donDangLam(d.ma);
    var co = {}; dongDon(d.ma).forEach(function (l) { co[l['Dòng']] = 1; });
    Object.keys(sl).forEach(function (k) { if (!co[k]) throw loi('DU_LIEU', 'Đơn không có dòng ' + k + '.'); });
    var b = docBang('giaoHang'), tatCa = dotCua(b, d.ma), cu = [], nay = homNay();
    if (d.v) {
      cu = layDot(b, d);
      if (cu.some(daGiao)) throw loi('DA_GIAO', 'Đợt này đã giao nên không sửa phần dự kiến nữa.');
    } else if (dot !== tatCa.reduce(function (m, r) { return Math.max(m, Number(r['Đợt'])); }, 0) + 1) throw loi('DA_DOI', 'Vừa có người đặt thêm đợt giao cho đơn này. Hãy tải lại để xem bản mới.');
    cu.forEach(function (r) { if (sl[r['Dòng']] === undefined) throw loi('DU_LIEU', 'Thiếu số lượng của dòng ' + r['Dòng'] + '.'); });
    var truoc = cu.length ? tomTatDot(cu) : '', kq = [], h = 0;
    Object.keys(sl).map(Number).sort(function (x, y) { return x - y; }).forEach(function (k) {
      var r = cu.filter(function (y) { return Number(y['Dòng']) === k; })[0];
      if (!r && !sl[k]) return; // mặt hàng không đi trong đợt này
      var g = { 'Ngày dự kiến': ngay, 'SL dự kiến': sl[k], 'Ghi chú': chu(ghiChu), 'Ngày sửa': nay, 'Người sửa': chu(nguoi.email) };
      if (!r) {
        if (!h) h = hangTrong(b);
        r = { _hang: h++, 'Số đơn': d.ma, 'Dòng': k, 'Đợt': dot }; duCho(b.s, r._hang, 1);
        g['Số đơn'] = d.ma; g['Dòng'] = k; g['Đợt'] = dot; g['Ngày tạo'] = nay;
      }
      ghiO(b, r._hang, g); r['Ngày dự kiến'] = ngay; r['SL dự kiến'] = sl[k]; r['Ghi chú'] = ghiChu; r['Ngày sửa'] = nay; r['Người sửa'] = nguoi.email; kq.push(r);
    });
    ghiNhatKy(nguoi, cu.length ? 'Sửa đợt giao' : 'Thêm đợt giao', d.ma + ' đợt ' + dot, truoc, tomTatDot(kq));
    return traDot(nguoi, d.ma, tatCa.filter(function (r) { return Number(r['Đợt']) < dot; }).concat(kq, tatCa.filter(function (r) { return Number(r['Đợt']) > dot; })));
  });
}
/* Bỏ một đợt chưa giao. Nội dung cũ còn trong nhật ký. */
function boDot(nguoi, d) {
  can(nguoi, ['CEO', 'SALES', 'SANXUAT']);
  return khoa(function () {
    donDangLam(d.ma);
    var b = docBang('giaoHang'), cu = layDot(b, d);
    if (cu.some(daGiao)) throw loi('DA_GIAO', 'Đợt này đã giao nên không bỏ được.');
    ghiNhatKy(nguoi, 'Bỏ đợt giao', d.ma + ' đợt ' + Number(d.dot), tomTatDot(cu), '');
    cu.map(function (r) { return r._hang; }).sort(function (x, y) { return y - x; }).forEach(function (h) { b.s.deleteRow(h); });
    return traDot(nguoi, d.ma, dotCua(b, d.ma).filter(function (r) { return cu.indexOf(r) < 0; }));
  });
}
/* Ghi ngày và số giao thật của một đợt. Ghi nhầm thì để trống ngày và để mọi số bằng 0. */
function ghiGiao(nguoi, d) {
  can(nguoi, ['CEO', 'SANXUAT']);
  var sl = docSoLuong(d.dong), coHang = Object.keys(sl).some(function (k) { return sl[k] > 0; }), ngay = String(d.ngay || ''), ct = String(d.chungTu == null ? '' : d.chungTu).trim().slice(0, 200);
  if (coHang || ngay) {
    kiemNgay(ngay, 'Ngày giao thật');
    if (ngay > homNay()) throw loi('DU_LIEU', 'Ngày giao thật không được sau hôm nay.');
    if (!coHang) throw loi('DU_LIEU', 'Cần nhập số lượng đã giao.');
  }
  return khoa(function () {
    donDangLam(d.ma);
    var b = docBang('giaoHang'), cu = layDot(b, d), truoc = tomTatDot(cu, true), nay = homNay();
    if (Object.keys(sl).length !== cu.length || cu.some(function (r) { return sl[r['Dòng']] === undefined; })) throw loi('DU_LIEU', 'Cần nhập đủ số lượng cho các mặt hàng của đợt này.');
    if (!coHang && !cu.some(daGiao)) throw loi('DU_LIEU', 'Cần nhập ngày và số lượng đã giao.');
    cu.forEach(function (r) {
      r['Ngày giao thật'] = ngay; r['SL giao thật'] = coHang ? sl[r['Dòng']] : ''; r['Số chứng từ'] = coHang ? ct : ''; r['Ngày sửa'] = nay; r['Người sửa'] = nguoi.email;
      ghiO(b, r._hang, { 'Ngày giao thật': ngay, 'SL giao thật': r['SL giao thật'], 'Số chứng từ': chu(r['Số chứng từ']), 'Ngày sửa': nay, 'Người sửa': chu(nguoi.email) });
    });
    ghiNhatKy(nguoi, 'Ghi giao hàng', d.ma + ' đợt ' + Number(d.dot), truoc, tomTatDot(cu, true));
    return traDot(nguoi, d.ma, dotCua(b, d.ma));
  });
}

/* ---------- Cài đặt: chạy trong trình soạn Apps Script khi cài lần đầu và khi lên bản mới, chạy lại nhiều lần không sao ---------- */
/* Thêm một lựa chọn vào danh sách chọn sẵn của cột. Ô không có danh sách, hoặc đã có lựa chọn này, thì giữ nguyên. */
function themLuaChon(ten, cot, them) {
  var s = moBang(ten).s, j = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); }).indexOf(cot) + 1, doi = 0;
  if (!j || s.getMaxRows() < 2) return;
  var o = s.getRange(2, j, s.getMaxRows() - 1, 1), moi = o.getDataValidations().map(function (r) {
    var k = r[0]; if (!k || k.getCriteriaType() !== SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) return [k];
    var ds = k.getCriteriaValues()[0]; if (ds.indexOf(them) >= 0) return [k];
    doi++; return [k.copy().requireValueInList(ds.concat([them]), true).build()];
  });
  if (doi) { o.setDataValidations(moi); console.log('Đã thêm lựa chọn ' + them + ' vào cột ' + cot); }
}
function caiDat() {
  var p = PropertiesService.getScriptProperties();
  ['SHEET_KH', 'SHEET_SP', 'SHEET_GD', 'SHEET_KHSX', 'CLIENT_ID'].forEach(thuocTinh);
  if (!p.getProperty('SHEET_CH')) {
    var f = SpreadsheetApp.create('PEFSO_App_Cau_hinh'), s = f.getSheets()[0]; s.setName('Nguoi_dung');
    s.getRange(1, 1, 2, 5).setValues([['Email', 'Ten', 'Vai_tro', 'Trang_thai', 'Ghi_chu'], [Session.getEffectiveUser().getEmail(), 'CEO', 'CEO', 'Đang dùng', 'Vai_tro nhận: CEO, SALES, KETOAN, SANXUAT']]);
    s.getRange('C2:C200').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(Object.keys(VAI_TRO), true).setAllowInvalid(false).build());
    s.getRange('D2:D200').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Đang dùng', 'Ngừng'], true).setAllowInvalid(false).build());
    s.setFrozenRows(1);
    var k = f.insertSheet('Nhat_ky'); k.getRange(1, 1, 1, 6).setValues([['Thoi_gian', 'Email', 'Viec', 'Ma', 'Truoc', 'Sau']]); k.setFrozenRows(1);
    p.setProperty('SHEET_CH', f.getId()); console.log('Đã tạo file phân quyền: ' + f.getUrl());
  }
  var ch = SpreadsheetApp.openById(p.getProperty('SHEET_CH'));
  if (!ch.getSheetByName('Cong_ty')) {
    var ct = ch.insertSheet('Cong_ty'); ct.getRange(1, 1, CONG_TY.length + 1, 2).setValues([['Muc', 'Gia_tri']].concat(CONG_TY.map(function (x) { return [x[0], chu(x[1])]; }))); ct.setFrozenRows(1);
  }
  // Thêm vào cuối tab Don-ban-hang các cột app cần mà file chưa có. Không đụng cột sẵn có.
  var sd = moBang('don').s, coSan = sd.getRange(1, 1, 1, sd.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); });
  COT.don.forEach(function (c) { if (coSan.indexOf(c) < 0) { var j = sd.getLastColumn() + 1; if (j > sd.getMaxColumns()) sd.insertColumnAfter(sd.getMaxColumns()); sd.getRange(1, j).setValue(c); console.log('Đã thêm cột ' + c); } });
  themLuaChon('sanPham', 'Category', 'PVC'); themLuaChon('khachDong', 'Dong_san_pham', 'Túi PVC');
  ['khach', 'khachDong', 'sanPham', 'don', 'donDong', 'giaoHang', 'nguoiDung', 'congTy'].forEach(function (t) { console.log(BANG[t].tab + ': ' + docBang(t).dong.length + ' dòng'); });
  console.log('Cài đặt xong.');
}
