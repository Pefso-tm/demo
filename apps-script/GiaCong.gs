/**
 * PEFSO App: phân hệ gia công. Dùng chung các hàm đọc, ghi, khóa, nhật ký của Code.gs nên phải nằm cùng dự án Apps Script.
 * Thuộc tính cần có: SHEET_GC_CU là file gia công đang dùng, app CHỈ ĐỌC, không bao giờ ghi. SHEET_GC do caiDatGiaCong() tự tạo.
 *
 * Hai nguồn số liệu, không cộng lẫn nhau:
 *   cu   số chép từ file đang dùng (tab So-cu, Bang-cu), mỗi lần cập nhật là thay toàn bộ.
 *   app  số nhập trên app (tab Luot, Khoan-khac).
 * Hiện chỉ CEO dùng. Mở cho vai khác thì sửa gcQuyen() và viết kiểm thử cho từng vai.
 */
var HANH_DONG_GC = { taiGiaCong: taiGiaCong, luotGiaCong: luotGiaCong, dongBoGC: dongBoGC, luuLuotGC: luuLuotGC, huyLuotGC: huyLuotGC, luuKhoanGC: luuKhoanGC, huyKhoanGC: huyKhoanGC, chotThangGC: chotThangGC, moThangGC: moThangGC, giaiThichGC: giaiThichGC, xemCKGC: xemCKGC, xuatCKGC: xuatCKGC, thietLapGC: thietLapGC };
var GC_TAB = ['gcSoCu', 'gcBangCu', 'gcLuot', 'gcKhoan', 'gcChot', 'gcGiaiThich', 'gcThayDoi', 'gcDongBo', 'gcThietLap', 'gcXuat'];
// Mức mặc định, CEO sửa được trên app. Định mức là số tạm tính, chưa cân mẫu.
var GC_THIET_LAP = { DON_GIA: 100, DINH_MUC_G: 3.9, MUC_NHAC_THUE: 5000000 };
var GC_LOAI_KHOAN = ['Công thời vụ', 'Việc khác', 'Cộng thêm', 'Trừ'];
var GC_MUON = 3; // ghi sau ngày làm quá số ngày này thì tính là nhập muộn

function gcQuyen(nguoi) { can(nguoi, ['CEO']); }
function gcBat(nguoi) { return nguoi.vaiTro === 'CEO' && !!PropertiesService.getScriptProperties().getProperty('SHEET_GC'); }
function gcNguon(v) { return trongDS(v || 'cu', ['cu', 'app'], 'nguồn số liệu'); }
function gcSo(v) { var n = typeof v === 'number' ? v : Number(String(v == null ? '' : v).replace(/,/g, '').trim() || 0); return isFinite(n) ? n : 0; }
function gcMa(v) { var m = /^g(?:c-?)?0*(\d{1,4})$/i.exec(String(v == null ? '' : v).trim()); return m ? 'GC-' + ('000' + m[1]).slice(-4) : ''; }
function gcTron(n, le) { var k = Math.pow(10, le || 0); return Math.round((n + 1e-9) * k) / k; }
function gcTen(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim(); }
function gcThietLap() { var r = {}; Object.keys(GC_THIET_LAP).forEach(function (k) { r[k] = GC_THIET_LAP[k]; }); docBang('gcThietLap').dong.forEach(function (d) { if (cuaMinh(GC_THIET_LAP, d.Muc) && gcSo(d.Gia_tri) > 0) r[d.Muc] = gcSo(d.Gia_tri); }); return r; }
function gcNguoi() { return docBang('ncc').dong.filter(function (x) { return x.Loai_NCC === 'Nhân công'; }); }

/* ---------- Đọc file đang dùng (chỉ đọc) ---------- */
function gcFileCu() { return SpreadsheetApp.openById(thuocTinh('SHEET_GC_CU')); }
function gcNgayCu(v) { return v instanceof Date ? Utilities.formatDate(v, MUI_GIO, 'yyyy-MM-dd') : ''; }
// Tháng tính tiền lấy theo cột Tháng, không theo ngày. Năm lấy theo ngày; tháng 12 mà ghi ngày tháng 1 thì là năm trước.
function gcThangCu(thang, ngay, nam) {
  thang = Math.floor(gcSo(thang)); if (!(thang >= 1 && thang <= 12)) return ''; var n = ngay ? +ngay.slice(0, 4) : nam, l = ngay ? thang - ngay.slice(5, 7) : 0;
  return (n - (l === 11 ? 1 : l === -11 ? -1 : 0)) + '-' + ('0' + thang).slice(-2);
}
function gcTimTab(f, dung) { return f.getSheets().filter(dung); }
function gcDocSoCu(f, nam) {
  var COT_CU = ['thang', 'ngay', 'ma', 'ho ten', 'xuat kho', '', 'nhap kho', 'tra lai', 'thieu', 'thua', 'so luong thuc te', 'don gia', 'thanh tien', 'nha cung cap', 'ghi chu', 'so po'];
  var s = gcTimTab(f, function (x) { return /^nhap ?- ?xuat$/.test(gcTen(x.getName()).replace(/ - ?| ?- /, '-')); })[0]; if (!s) throw loi('FILE_CU', 'Không thấy tab NHẬP - XUẤT trong file gia công.');
  var v = s.getDataRange().getValues(), dau = -1;
  for (var k = 0; k < Math.min(10, v.length) && dau < 0; k++) if (gcTen(v[k][0]) === 'thang' && gcTen(v[k][2]) === 'ma') dau = k;
  if (dau < 0 || COT_CU.some(function (c, j) { return c && gcTen(v[dau][j]).indexOf(c) !== 0; }) || gcTen((v[dau + 1] || [])[4]).indexOf('nguyen lieu') !== 0) throw loi('FILE_CU', 'Tab NHẬP - XUẤT đã đổi tên hoặc thứ tự cột. Chưa cập nhật gì.');
  var kq = [];
  for (var i = dau + 2; i < v.length; i++) {
    var r = v[i], ngay = gcNgayCu(r[1]), so_ = [4, 5, 6, 7, 8, 9].map(function (j) { return gcSo(r[j]); });
    if (!ngay && !so_.some(Boolean)) continue; // dòng mẫu chưa nhập
    if (!String(r[2]).trim() && !so_.some(Boolean)) continue;
    kq.push({ 'Dòng': i + 1, 'Tháng': gcThangCu(r[0], ngay, nam) || ngay.slice(0, 7), 'Ngày': ngay, 'Mã GC': gcMa(r[2]) || String(r[2]).trim(), PO: String(r[15]).trim(), 'Lô': String(r[13]).trim(), 'Mây giao (kg)': so_[0], 'Dây giao (cuộn)': so_[1], 'Bó mang về': so_[2], 'Bó lỗi': so_[3], 'Bó thiếu': so_[4], 'Bó thừa': so_[5], 'Đơn giá': gcSo(r[11]), 'Thành tiền file cũ': gcSo(r[12]), 'Ghi chú': String(r[14]).trim() });
  }
  return kq;
}
function gcDocBangCu(f) {
  var kq = [], coBT = [];
  gcTimTab(f, function () { return true; }).forEach(function (s) {
    if (s.getLastRow() < 5 || s.getLastColumn() < 6) return;
    var dau = s.getRange(1, 1, 4, Math.min(20, s.getLastColumn())).getValues(), m = /bang luong gia cong thang (\d+) nam (\d{4})/.exec(gcTen(dau[1][0])); if (!m) return;
    var cot = dau[3].map(gcTen), t = m[2] + '-' + ('0' + m[1]).slice(-2);
    function tim(re) { for (var j = 0; j < cot.length; j++) if (re.test(cot[j])) return j; return -1; }
    var c = { ma: tim(/^ma$/), bo: tim(/^(luong|luuong) (thang \d+$|thang \d+ ?\(|bo que)/), cong: tim(/^so tien luong/), bt: tim(/^luong lam be tong/), no: tim(/chua tra/), tl: tim(/^thuc linh/) };
    if (c.ma < 0 || c.bo < 0) throw loi('FILE_CU', 'Bảng lương ' + t + ' đã đổi tên cột. Chưa cập nhật gì.');
    if (c.bt >= 0) coBT.push(t);
    s.getRange(5, 1, Math.min(s.getLastRow() - 4, 200), Math.min(20, s.getLastColumn())).getValues().forEach(function (r) {
      function o(j) { return j < 0 ? 0 : gcSo(r[j]); }
      var tl = c.tl < 0 ? r[c.bo] : r[c.tl], ma = gcMa(r[c.ma]); if (!ma && !gcSo(tl)) return;
      kq.push({ 'Tháng': t, 'Mã GC': ma || '(không mã)', 'Tiền bó': o(c.bo), 'Tiền công thời vụ': o(c.cong), 'Tiền bê tông': o(c.bt), 'Nợ tháng trước': c.tl < 0 ? 0 : o(c.no), 'Thực lĩnh': gcSo(tl), 'Bê tông theo sổ': 0, 'Tiền mặt': r.some(function (x) { return /tien mat/.test(gcTen(x)); }) ? 'Có' : '' });
    });
  });
  // Việc bó bóng ghi ở tab Baloon, trả gộp vào tháng nào có cột lương bê tông. Có nhiều tháng thì chia theo ngày làm.
  var b = gcTimTab(f, function (s) { return /^bal+oon/.test(gcTen(s.getName())); })[0];
  if (b && coBT.length) {
    var v = b.getDataRange().getValues(), ngay = '', theo = {};
    if (gcTen(v[2][1]) !== 'ma' || gcTen(v[2][7]) !== 'thanh tien' || gcTen(v[2][8]) !== 'thanh tien') throw loi('FILE_CU', 'Tab Baloon đã đổi cột. Chưa cập nhật gì.');
    for (var i = 3; i < v.length; i++) { ngay = gcNgayCu(v[i][0]) || ngay; var ma = gcMa(v[i][1]), t = coBT.length === 1 ? coBT[0] : ngay.slice(0, 7); if (ma) theo[t + '|' + ma] = (theo[t + '|' + ma] || 0) + gcSo(v[i][7]) + gcSo(v[i][8]); }
    Object.keys(theo).forEach(function (k) {
      if (!theo[k]) return; var p = k.split('|'), x = kq.filter(function (y) { return y['Tháng'] === p[0] && y['Mã GC'] === p[1]; })[0];
      if (!x) { x = { 'Tháng': p[0], 'Mã GC': p[1], 'Tiền bó': 0, 'Tiền công thời vụ': 0, 'Tiền bê tông': 0, 'Nợ tháng trước': 0, 'Thực lĩnh': 0, 'Tiền mặt': '' }; kq.push(x); }
      x['Bê tông theo sổ'] = theo[k];
    });
  }
  return kq;
}

/* ---------- Cập nhật từ file đang dùng ---------- */
var GC_CHU = ['Tháng', 'Ngày', 'Mã GC', 'PO', 'Lô', 'Ghi chú', 'Tiền mặt'];
function gcThayTab(ten, ds) { // ghi bản mới đè lên, rồi mới xóa phần thừa: hỏng giữa chừng cũng không mất trắng
  var b = docBang(ten), n = b.s.getLastRow() - 1; if (ds.length) { duCho(b.s, 2, ds.length); b.s.getRange(2, 1, ds.length, b.cot.length).setValues(ds.map(function (o) { return b.cot.map(function (c) { return o[c] === undefined ? '' : GC_CHU.indexOf(c) >= 0 ? chu(o[c]) : o[c]; }); })); }
  if (n > ds.length) b.s.getRange(ds.length + 2, 1, n - ds.length, b.cot.length).clearContent();
}
function gcTomTat(o) { return [['Tháng', 'tháng '], ['PO', ''], ['Lô', 'lô '], ['Mây giao (kg)', 'giao kg '], ['Dây giao (cuộn)', 'dây '], ['Bó mang về', 'về '], ['Bó lỗi', 'lỗi '], ['Bó thiếu', 'thiếu '], ['Bó thừa', 'thừa '], ['Đơn giá', 'giá ']].filter(function (c) { return o[c[0]]; }).map(function (c) { return c[1] + o[c[0]]; }).join(', '); }
function gcSoSanh(cu, moi, nay) { // so theo nội dung, không theo số dòng: chèn dòng vào giữa file không phải là sửa
  var cot = COT.gcSoCu.filter(function (c) { return c !== 'Dòng' && c !== 'Thành tiền file cũ'; }), khoaCu = {}, them = [], bo = [], kq = { them: 0, sua: 0, bo: 0, muon: 0, dong: [] };
  function k(o) { return JSON.stringify(cot.map(function (c) { return String(o[c] == null ? '' : o[c]); })); }
  cu.forEach(function (o) { var x = k(o); (khoaCu[x] = khoaCu[x] || []).push(o); });
  moi.forEach(function (o) { var x = khoaCu[k(o)]; if (x && x.length) x.pop(); else them.push(o); });
  Object.keys(khoaCu).forEach(function (x) { bo = bo.concat(khoaCu[x]); });
  function dong(loai, a, b) { var o = b || a; kq.dong.push({ 'Loại': loai, 'Tháng': o['Tháng'], 'Ngày': o['Ngày'], 'Mã GC': o['Mã GC'], 'Trước': a ? gcTomTat(a) : '', 'Sau': b ? gcTomTat(b) : '', 'Dòng': o['Dòng'] }); }
  bo.forEach(function (a) { // cùng người, cùng ngày là một dòng được sửa; không có thì thử cùng số dòng và cùng người
    var i = -1; them.forEach(function (b, j) { if (i < 0 && a['Mã GC'] === b['Mã GC'] && a['Ngày'] === b['Ngày']) i = j; }); if (i < 0) them.forEach(function (b, j) { if (i < 0 && a['Mã GC'] === b['Mã GC'] && a['Dòng'] === b['Dòng']) i = j; });
    if (i >= 0) { kq.sua++; dong('Sửa', a, them.splice(i, 1)[0]); } else { kq.bo++; dong('Bỏ dòng', a, null); }
  });
  them.forEach(function (b) { kq.them++; if (b['Ngày'] && b['Ngày'] < congNgay(nay, -GC_MUON)) { kq.muon++; dong('Nhập muộn', null, b); } });
  return kq;
}
function gcCapNhat() {
  var luc = Utilities.formatDate(new Date(), MUI_GIO, 'yyyy-MM-dd HH:mm:ss');
  try {
    var f = gcFileCu(), nay = homNay(), so_ = gcDocSoCu(f, +nay.slice(0, 4)), bang = gcDocBangCu(f);
    return khoa(function () {
      var cu = docBang('gcSoCu').dong;
      // File bị xóa hay lỗi giữa chừng thì giữ số cũ, không thay bằng bản thiếu.
      if (!so_.length || so_.length < cu.length * 0.7) throw loi('FILE_CU', 'File gia công chỉ còn ' + so_.length + ' dòng, lần trước có ' + cu.length + '. Giữ nguyên số cũ, hãy kiểm tra file.');
      var k = cu.length ? gcSoSanh(cu, so_, nay) : { them: so_.length, sua: 0, bo: 0, muon: 0, dong: [] };
      gcThayTab('gcSoCu', so_); gcThayTab('gcBangCu', bang);
      if (k.dong.length) { var b = docBang('gcThayDoi'), h = b.s.getLastRow() + 1, ds = k.dong.slice(0, 500); duCho(b.s, h, ds.length); b.s.getRange(h, 1, ds.length, b.cot.length).setValues(ds.map(function (o) { return b.cot.map(function (c) { return c === 'Lúc' ? chu(luc) : c === 'Dòng' ? o[c] : chu(o[c]); }); })); }
      var kq = { 'Lúc': luc, 'Kết quả': 'Xong', 'Số dòng': so_.length, 'Thêm': k.them, 'Sửa': k.sua, 'Bỏ': k.bo, 'Nhập muộn': k.muon, 'Ghi chú': cu.length ? '' : 'Nạp lần đầu' };
      themDong(docBang('gcDongBo'), gcChuLuc(kq)); return kq;
    });
  } catch (e) {
    if (!e.ma) console.error(e && e.stack || e);
    try { khoa(function () { themDong(docBang('gcDongBo'), gcChuLuc({ 'Lúc': luc, 'Kết quả': 'Lỗi', 'Ghi chú': chu(e.ma ? e.message : 'Không mở được file gia công. Kiểm tra file còn chia sẻ cho tài khoản này không.') })); }); } catch (e2) { console.error(e2); }
    throw e.ma ? e : loi('FILE_CU', 'Không đọc được file gia công. Kiểm tra file còn chia sẻ cho tài khoản này không.');
  }
}
function gcChuLuc(o) { o['Lúc'] = chu(o['Lúc']); return o; }
function dongBoHangNgay() { gcCapNhat(); } // hẹn giờ mỗi tối; lỗi thì ghi vào tab Dong-bo và Google gửi email báo
function dongBoGC(nguoi, d) { gcQuyen(nguoi); var k = gcCapNhat(), r = taiGiaCong(nguoi, d); r.vuaXong = { them: k['Thêm'], sua: k['Sửa'], bo: k['Bỏ'] }; return r; }

/* ---------- Tính ---------- */
function gcLuot(nguon) { // đưa hai nguồn về cùng một dạng; tiền luôn do máy chủ tính lại
  return (nguon === 'cu' ? docBang('gcSoCu').dong : docBang('gcLuot').dong).map(function (o) {
    var n = function (c) { return gcSo(o[c]); }, x = { ref: nguon === 'cu' ? 'Dòng ' + o['Dòng'] : o['Số phiếu'], t: nguon === 'cu' ? String(o['Tháng']) : String(o['Ngày']).slice(0, 7), ngay: String(o['Ngày']), ma: String(o['Mã GC']), po: String(o.PO), lo: String(o['Lô']), kg: n('Mây giao (kg)'), cuon: n('Dây giao (cuộn)'), ve: n('Bó mang về'), loi: n('Bó lỗi'), thieu: n('Bó thiếu'), thua: n('Bó thừa'), phe: n('Phế phẩm (kg)'), tra: n('Mây trả lại (kg)'), gia: n('Đơn giá'), ghi: String(o['Ghi chú']) };
    x.dat = x.ve + x.thua - x.thieu - x.loi; x.tien = Math.round(x.dat * x.gia); if (nguon === 'cu') { x.tienCu = n('Thành tiền file cũ'); x.thang_ = !x.dat && x.tienCu ? Math.round(x.tienCu) : 0; } else { x.huy = o['Ngày hủy'] ? String(o['Lý do hủy'] || 'đã hủy') : ''; x._v = phienBanDong('gcLuot', o); }
    return x;
  });
}
function gcCanhBao(x, nguon, coMa) {
  var r = []; if (nguon !== 'cu') return r; // thang_: dòng ghi thẳng số tiền, không có số bó (xé túi, việc khác)
  if (!cuaMinh(coMa, x.ma)) r.push('mã không có trong App'); if (!x.ngay) r.push('thiếu ngày'); else if (x.ngay.slice(0, 7) !== x.t) r.push('tháng và ngày không khớp');
  if (x.dat && !x.gia) r.push('thiếu đơn giá'); if (x.ve && !x.po) r.push('thiếu PO'); if ((x.kg || x.ve) && !x.lo) r.push('thiếu lô');
  if (x.dat < 0 || x.kg < 0) r.push('số âm'); if (x.dat && Math.abs(x.tien - x.tienCu) > 1) r.push('thành tiền trong file khác phép tính');
  return r;
}
function gcThem(o, x) { ['kg', 'cuon', 've', 'loi', 'dat', 'phe', 'tra'].forEach(function (c) { o[c] = gcTron((o[c] || 0) + x[c], 2); }); o.tienBo = (o.tienBo || 0) + x.tien; return o; }
function gcThangSau(t) { return congNgay(t + '-01', 32).slice(0, 7); }
function gcBangThang(nguon, luot, tl) { // { tháng: { mã: dòng } }
  var kq = {}; function o(t, ma) { kq[t] = kq[t] || {}; return kq[t][ma] = kq[t][ma] || { ma: ma, khac: 0, tienBo: 0 }; }
  luot.forEach(function (x) { if (!x.huy) gcThem(o(x.t, x.ma), x).khac += x.thang_ || 0; });
  if (nguon === 'app') docBang('gcKhoan').dong.forEach(function (k) { if (!k['Ngày hủy']) o(String(k['Tháng']), k['Mã GC']).khac += k['Loại'] === 'Trừ' ? -gcSo(k['Số tiền']) : gcSo(k['Số tiền']); });
  else {
    var cu = docBang('gcBangCu').dong, no = {}, co = {}; cu.forEach(function (b) { co[b['Tháng']] = true; if (gcSo(b['Nợ tháng trước'])) no[b['Tháng'] + '|' + b['Mã GC']] = true; });
    cu.forEach(function (b) { var x = o(String(b['Tháng']), b['Mã GC']); x.coDong = true; x.khac += gcSo(b['Tiền công thời vụ']) + gcSo(b['Bê tông theo sổ']) + gcSo(b['Nợ tháng trước']); x.cu = (x.cu || 0) + gcSo(b['Thực lĩnh']); if (b['Tiền mặt']) x.tm = 'Tiền mặt'; });
    Object.keys(kq).forEach(function (t) { if (co[t]) Object.keys(kq[t]).forEach(function (ma) { var x = kq[t][ma]; x.cu = x.cu || 0; // tháng đã có bảng lương mà người này không có số tiền
      if (!x.cu && x.tienBo + x.khac > 0) { if (no[gcThangSau(t) + '|' + ma]) x.tm = 'Trả cùng tháng sau'; else { x.tm = 'Tiền mặt, tạm coi là đã chi'; x.tam = true; } } }); });
  }
  Object.keys(kq).forEach(function (t) { Object.keys(kq[t]).forEach(function (ma) { var x = kq[t][ma]; x.tong = Math.round(x.tienBo + x.khac); x.thue = x.tong >= tl.MUC_NHAC_THUE; if (x.cu !== undefined) x.lech = !x.cu && x.tm ? 0 : x.tong - x.cu; }); });
  return kq;
}
function gcMoi(o) { return Object.keys(o).map(function (k) { return o[k]; }); }
function taiGiaCong(nguoi, d) {
  gcQuyen(nguoi); var nguon = gcNguon(d.nguon), tl = gcThietLap(), ds = gcNguoi(), ten = {}, luot = gcLuot(nguon).filter(function (x) { return !x.huy; }), bang = gcBangThang(nguon, luot, tl), nay = homNay();
  ds.forEach(function (x) { ten[x.Ma_NCC] = x.Ten_cong_ty; });
  var ng = {}, po = {}, lo = {}, cb = [], dem = {};
  luot.forEach(function (x) {
    var a = gcThem(ng[x.ma] = ng[x.ma] || { ma: x.ma, giaoCuoi: '', veCuoi: '' }, x); if (x.kg && x.ngay > a.giaoCuoi) a.giaoCuoi = x.ngay; if (x.ve && x.ngay > a.veCuoi) a.veCuoi = x.ngay;
    if (x.po || x.ve) gcThem(po[x.po] = po[x.po] || { ma: x.po }, x); if (x.lo && (x.kg || x.ve)) gcThem(lo[x.lo.toUpperCase()] = lo[x.lo.toUpperCase()] || { ma: x.lo.toUpperCase() }, x);
    gcCanhBao(x, nguon, ten).forEach(function (c) { dem[c] = (dem[c] || 0) + 1; if (x.t >= congNgay(nay, -45).slice(0, 7)) cb.push({ ref: x.ref, ngay: x.ngay, ma: x.ma, loi: c }); });
  });
  gcMoi(ng).forEach(function (a) { a.ton = gcTron(a.kg - a.phe - a.tra - a.ve * tl.DINH_MUC_G / 1000, 1); a.gBo = a.ve ? gcTron(a.kg * 1000 / a.ve, 2) : ''; });
  gcMoi(lo).forEach(function (a) { a.gBo = a.ve ? gcTron(a.kg * 1000 / a.ve, 2) : ''; });
  if (d.nguon === 'app') ds.forEach(function (x) { ng[x.Ma_NCC] = ng[x.Ma_NCC] || { ma: x.Ma_NCC, kg: 0, ve: 0, loi: 0, dat: 0, tienBo: 0, ton: 0, gBo: '', giaoCuoi: '', veCuoi: '' }; });
  // PO khách trong App, để biết còn bao nhiêu bó. Chỉ lấy số lượng, không lấy giá.
  var don = docBang('don').dong.filter(function (o) { return o['PO khách'] && !o['Ngày hủy']; }), dd = don.length ? docBang('donDong').dong : [], dsPO = [];
  don.forEach(function (o) { var p = chuan(o['PO khách']), sl = 0; dd.forEach(function (l) { if (l['Số đơn'] === o['Số'] && /^RT-/.test(l.SKU)) sl += gcSo(l['Số lượng']); }); if (!sl) return; if (DANG_LAM.indexOf(o['Trạng thái']) >= 0) dsPO.push(String(o['PO khách'])); Object.keys(po).forEach(function (k) { if (chuan(k) === p) { po[k].dat0 = (po[k].dat0 || 0) + sl; po[k].don = o['Số']; } }); });
  var chot = {}; docBang('gcChot').dong.forEach(function (c) { if (c['Nguồn'] === nguon) (chot[c['Tháng']] = chot[c['Tháng']] || []).push(c); });
  var giai = {}; docBang('gcGiaiThich').dong.forEach(function (g) { giai[g['Khóa']] = { chu: g['Giải thích'], lech: gcSo(g['Lệch']) }; });
  var thang = Object.keys(bang).sort().reverse().map(function (t) {
    var r = { t: t, coBang: false, tong: 0, cu: 0, tienMat: 0, lech: 0, chuaRo: 0, thue: 0, dong: gcMoi(bang[t]) };
    r.dong.forEach(function (x) { gcThemTong(r, x); if (x.cu !== undefined) { r.coBang = true; r.cu += x.cu; } if (x.thue) r.thue++; var g = giai[t + '|' + x.ma]; if (x.lech) { r.lech++; if (g && g.lech === x.lech) x.giai = g.chu; else r.chuaRo++; } else if (x.tam) { if (g && g.lech === x.tong) x.giai = g.chu; else r.tienMat += x.tong; } });
    r.dong.sort(function (a, b) { return a.ma < b.ma ? -1 : 1; });
    if (chot[t]) { r.chot = { ngay: chot[t][0]['Ngày chốt'], nguoi: chot[t][0]['Người chốt'], tong: 0, khac: [] }; var c0 = {}; chot[t].forEach(function (c) { r.chot.tong += gcSo(c['Thực lĩnh']); c0[c['Mã GC']] = gcSo(c['Thực lĩnh']); }); r.dong.forEach(function (x) { if ((c0[x.ma] || 0) !== x.tong) r.chot.khac.push({ ma: x.ma, truoc: c0[x.ma] || 0, sau: x.tong }); delete c0[x.ma]; }); Object.keys(c0).forEach(function (m) { if (c0[m]) r.chot.khac.push({ ma: m, truoc: c0[m], sau: 0 }); }); }
    return r;
  });
  var db = docBang('gcDongBo').dong, td = docBang('gcThayDoi').dong;
  return { nguon: nguon, homNay: nay, ten: ten, thietLap: tl, loaiKhoan: GC_LOAI_KHOAN, dsPO: dsPO, duocChon: ds.filter(nccDuyet).map(function (x) { return x.Ma_NCC; }), dsLo: gcMoi(lo).map(function (x) { return x.ma; }), nguoi: gcMoi(ng), thang: thang, po: gcMoi(po).sort(function (a, b) { return a.ma < b.ma ? 1 : -1; }), lo: gcMoi(lo), canhBao: cb.slice(-100).reverse(), demCanhBao: dem,
    dongBo: db.slice(-30).reverse(), ngayDat: gcNgayDat(db, nay), thayDoi: td.slice(-100).reverse(), soSua: td.filter(function (x) { return x['Loại'] !== 'Nhập muộn'; }).length, soMuon: td.filter(function (x) { return x['Loại'] === 'Nhập muộn'; }).length };
}
function gcThemTong(r, x) { ['ve', 'loi', 'dat', 'kg'].forEach(function (c) { r[c] = gcTron((r[c] || 0) + (x[c] || 0), 2); }); r.tong += x.tong; }
function gcNgayDat(db, nay) { // số ngày liền nhau có ít nhất một lần cập nhật xong, tính tới hôm nay hoặc hôm qua
  var co = {}, n = 0; db.forEach(function (x) { if (x['Kết quả'] === 'Xong') co[String(x['Lúc']).slice(0, 10)] = true; }); var k = co[nay] ? nay : congNgay(nay, -1); while (co[k]) { n++; k = congNgay(k, -1); } return n;
}
function luotGiaCong(nguoi, d) {
  gcQuyen(nguoi); var nguon = gcNguon(d.nguon), ten = {}; gcNguoi().forEach(function (x) { ten[x.Ma_NCC] = x.Ten_cong_ty; });
  var ds = gcLuot(nguon).filter(function (x) { return (!d.nguoi || x.ma === d.nguoi) && (!d.thang || x.t === d.thang); });
  ds.forEach(function (x) { x.canh = gcCanhBao(x, nguon, ten); }); ds.sort(function (a, b) { return a.ngay < b.ngay ? 1 : a.ngay > b.ngay ? -1 : 0; });
  return { luot: ds.slice(0, 500), tatCa: ds.length, khoan: nguon === 'app' ? docBang('gcKhoan').dong.filter(function (k) { return (!d.nguoi || k['Mã GC'] === d.nguoi) && (!d.thang || k['Tháng'] === d.thang); }).map(function (k) { return locDong(nguoi, 'gcKhoan', k); }) : [] };
}

/* ---------- Nhập trên app ---------- */
function gcChonNguoi(ma) { var x = gcNguoi().filter(function (y) { return y.Ma_NCC === ma; })[0]; if (!x || !nccDuyet(x)) throw loi('DU_LIEU', 'Cần chọn người gia công đã được duyệt.'); return x; }
function gcChuaChot(t) { if (docBang('gcChot').dong.some(function (c) { return c['Nguồn'] === 'app' && c['Tháng'] === t; })) throw loi('DA_CHOT', 'Tháng ' + t.slice(5) + '/' + t.slice(0, 4) + ' đã chốt. Mở lại tháng rồi mới sửa được.'); }
function luuLuotGC(nguoi, d) {
  gcQuyen(nguoi); var x = d.giaTri || {}, g = { 'Mã GC': x['Mã GC'], 'Ngày': kiemNgay(x['Ngày'], 'Ngày'), PO: cau(x.PO, 60), 'Lô': cau(x['Lô'], 60).toUpperCase(), 'Ghi chú': cau(x['Ghi chú'], 500) };
  if (g['Ngày'] > homNay()) throw loi('DU_LIEU', 'Ngày không được sau hôm nay.');
  [['Mây giao (kg)', 200], ['Dây giao (cuộn)', 100], ['Bó mang về', 100000], ['Bó lỗi', 100000], ['Phế phẩm (kg)', 200], ['Mây trả lại (kg)', 200]].forEach(function (c) { var v = x[c[0]]; v = v === '' || v == null ? 0 : /^Bó/.test(c[0]) ? soNguyen(v, c[0]) : gcTron(so(v, c[0], 0), 2); if (v > c[1]) throw loi('DU_LIEU', c[0] + ' lớn quá mức thường gặp. Hãy kiểm tra lại.'); g[c[0]] = v; });
  if (!(g['Mây giao (kg)'] || g['Dây giao (cuộn)'] || g['Bó mang về'] || g['Phế phẩm (kg)'] || g['Mây trả lại (kg)'])) throw loi('DU_LIEU', 'Lượt này chưa có số nào.');
  if (g['Bó lỗi'] > g['Bó mang về']) throw loi('DU_LIEU', 'Bó lỗi nhiều hơn bó mang về.');
  if (g['Bó mang về'] && !g.PO) throw loi('DU_LIEU', 'Có bó mang về thì cần chọn PO.'); if (g['Mây giao (kg)'] && !g['Lô']) throw loi('DU_LIEU', 'Giao mây thì cần ghi lô mây.');
  return khoa(function () {
    var ng = gcChonNguoi(g['Mã GC']), tl = gcThietLap(), b = docBang('gcLuot'); gcChuaChot(g['Ngày'].slice(0, 7));
    var con = b.dong.filter(function (o) { return !o['Ngày hủy'] && o['Mã GC'] === g['Mã GC']; });
    if (!d.chac && con.some(function (o) { return o['Ngày'] === g['Ngày'] && ['Mây giao (kg)', 'Dây giao (cuộn)', 'Bó mang về', 'Bó lỗi'].every(function (c) { return gcSo(o[c]) === g[c]; }); })) throw loi('GC_TRUNG', 'Hôm đó ' + ng.Ten_cong_ty + ' đã có một lượt giống hệt.');
    var ton = 0; con.concat([g]).forEach(function (o) { ton += gcSo(o['Mây giao (kg)']) - gcSo(o['Phế phẩm (kg)']) - gcSo(o['Mây trả lại (kg)']) - gcSo(o['Bó mang về']) * tl.DINH_MUC_G / 1000; });
    g['Đơn giá'] = tl.DON_GIA; g['Thành tiền'] = Math.round((g['Bó mang về'] - g['Bó lỗi']) * tl.DON_GIA); g['Số phiếu'] = maTiep(b.dong, 'Số phiếu', 'GN-' + g['Ngày'].slice(0, 4) + '-', 5); g['Ngày tạo'] = homNay(); g['Người tạo'] = nguoi.email;
    var ghi = {}; Object.keys(g).forEach(function (c) { ghi[c] = typeof g[c] === 'number' ? g[c] : chu(g[c]); }); themDong(b, ghi);
    ghiNhatKy(nguoi, 'Ghi lượt gia công', g['Số phiếu'], '', g['Mã GC'] + ', ' + gcTomTat(g));
    return { so: g['Số phiếu'], tien: g['Thành tiền'], ton: gcTron(ton, 1) };
  });
}
function huyLuotGC(nguoi, d) {
  gcQuyen(nguoi); var ly = canLyDo(d.lyDo, 'hủy lượt');
  return khoa(function () { var b = docBang('gcLuot'), x = motDong(b, 'Số phiếu', d.so, 'lượt này', d.v, 'gcLuot'); if (x['Ngày hủy']) throw loi('DA_HUY', 'Lượt này đã hủy.'); gcChuaChot(String(x['Ngày']).slice(0, 7)); ghiO(b, x._hang, { 'Ngày hủy': chu(homNay()), 'Người hủy': chu(nguoi.email), 'Lý do hủy': chu(ly) }); ghiNhatKy(nguoi, 'Hủy lượt gia công', d.so, gcTomTat(x), ly); return {}; });
}
function luuKhoanGC(nguoi, d) {
  gcQuyen(nguoi); var t = kiemKy(d.thang, 'Tháng'), loai = trongDS(d.loai, GC_LOAI_KHOAN, 'loại khoản'), n = docTien(d.soTien, 'VND'), ghi = canLyDo(d.ghiChu, 'cho khoản này');
  return khoa(function () { gcChonNguoi(d.nguoi); gcChuaChot(t); var b = docBang('gcKhoan'), so_ = maTiep(b.dong, 'Số', 'KK-' + t.slice(0, 4) + '-', 4); themDong(b, { 'Số': so_, 'Tháng': chu(t), 'Mã GC': d.nguoi, 'Loại': loai, 'Số tiền': n, 'Ghi chú': chu(ghi), 'Ngày tạo': chu(homNay()), 'Người tạo': chu(nguoi.email) }); ghiNhatKy(nguoi, 'Thêm khoản gia công', so_, '', [t, d.nguoi, loai, n].join(', ')); return { so: so_ }; });
}
function huyKhoanGC(nguoi, d) {
  gcQuyen(nguoi); return khoa(function () { var b = docBang('gcKhoan'), x = motDong(b, 'Số', d.so, 'khoản này', d.v, 'gcKhoan'); if (x['Ngày hủy']) throw loi('DA_HUY', 'Khoản này đã hủy.'); gcChuaChot(String(x['Tháng'])); ghiO(b, x._hang, { 'Ngày hủy': chu(homNay()), 'Người hủy': chu(nguoi.email) }); ghiNhatKy(nguoi, 'Hủy khoản gia công', d.so, x['Số tiền'], ''); return {}; });
}

/* ---------- Chốt tháng, giải thích chênh lệch, thiết lập ---------- */
function chotThangGC(nguoi, d) {
  gcQuyen(nguoi); var nguon = gcNguon(d.nguon), t = kiemKy(d.thang, 'Tháng');
  return khoa(function () {
    var b = docBang('gcChot'); if (b.dong.some(function (c) { return c['Nguồn'] === nguon && c['Tháng'] === t; })) throw loi('DA_CHOT', 'Tháng này đã chốt.');
    var luot = gcLuot(nguon).filter(function (x) { return !x.huy; }), ds = gcMoi(gcBangThang(nguon, luot, gcThietLap())[t] || {}).filter(function (x) { return x.tong || x.ve; }); if (!ds.length) throw loi('DU_LIEU', 'Tháng này chưa có số liệu.');
    if (luot.some(function (x) { return x.t === t && x.dat && !x.gia; })) throw loi('DU_LIEU', 'Còn lượt thiếu đơn giá. Hãy sửa rồi chốt lại.');
    var tong = ds.reduce(function (s, x) { return s + x.tong; }, 0); if (d.tong !== tong) throw loi('DA_DOI', 'Số liệu tháng này vừa thay đổi. Hãy tải lại rồi xem trước khi chốt.'); // người chốt phải thấy đúng số đang chốt
    var h = b.s.getLastRow() + 1; duCho(b.s, h, ds.length); b.s.getRange(h, 1, ds.length, b.cot.length).setValues(ds.map(function (x) { var o = { 'Khóa': nguon + '|' + t + '|' + x.ma, 'Nguồn': nguon, 'Tháng': chu(t), 'Mã GC': x.ma, 'Bó đạt': x.dat || 0, 'Tiền bó': x.tienBo, 'Khoản khác': x.khac, 'Thực lĩnh': x.tong, 'Ngày chốt': chu(homNay()), 'Người chốt': chu(nguoi.email) }; return b.cot.map(function (c) { return o[c] === undefined ? '' : o[c]; }); }));
    ghiNhatKy(nguoi, 'Chốt tháng gia công', nguon + ' ' + t, '', ds.length + ' người, ' + tong); return { tong: tong };
  });
}
function moThangGC(nguoi, d) {
  gcQuyen(nguoi); var nguon = gcNguon(d.nguon), t = kiemKy(d.thang, 'Tháng'), ly = canLyDo(d.lyDo, 'mở lại tháng');
  return khoa(function () { var b = docBang('gcChot'), ds = b.dong.filter(function (c) { return c['Nguồn'] === nguon && c['Tháng'] === t; }); if (!ds.length) throw loi('KHONG_THAY', 'Tháng này chưa chốt.'); var tong = 0; ds.map(function (c) { tong += gcSo(c['Thực lĩnh']); return c._hang; }).sort(function (x, y) { return y - x; }).forEach(function (h) { b.s.deleteRow(h); }); ghiNhatKy(nguoi, 'Mở lại tháng gia công', nguon + ' ' + t, tong, ly); return {}; });
}
function giaiThichGC(nguoi, d) {
  gcQuyen(nguoi); var t = kiemKy(d.thang, 'Tháng'), ma = cau(d.nguoi, 20), y = canLyDo(d.chu, 'chênh lệch'), k = t + '|' + ma;
  return khoa(function () { var x = (gcBangThang('cu', gcLuot('cu'), gcThietLap())[t] || {})[ma]; if (!x || !(x.lech || x.tam)) throw loi('KHONG_THAY', 'Người này không có chỗ cần giải thích trong tháng.'); var so_ = x.lech || x.tong; var b = docBang('gcGiaiThich'), cu = b.dong.filter(function (g) { return g['Khóa'] === k; })[0], g = { 'Khóa': k, 'Tháng': chu(t), 'Mã GC': ma, 'Lệch': so_, 'Giải thích': chu(y), 'Người ghi': chu(nguoi.email), 'Ngày ghi': chu(homNay()) }; if (cu) ghiO(b, cu._hang, g); else themDong(b, g); ghiNhatKy(nguoi, 'Giải thích lệch gia công', k, so_, y); return {}; });
}
/* ---------- Danh sách chuyển khoản theo lô, chỉ cho tháng đã chốt ----------
 * App không chuyển tiền. Số tài khoản đầy đủ chỉ đi qua xuatCKGC(), chỉ của người được chọn, và mỗi lần đều ghi lại ở tab Xuat-CK và nhật ký. */
function gcDanhSachCK(nguon, t) {
  var c0 = {}, chot = docBang('gcChot').dong.filter(function (c) { return c['Nguồn'] === nguon && c['Tháng'] === t; }); if (!chot.length) throw loi('CHUA_CHOT', 'Tháng này chưa chốt. Chốt xong mới xuất được danh sách chuyển khoản.');
  var bang = gcBangThang(nguon, gcLuot(nguon).filter(function (x) { return !x.huy; }), gcThietLap())[t] || {}; chot.forEach(function (c) { c0[c['Mã GC']] = gcSo(c['Thực lĩnh']); });
  if (Object.keys(c0).concat(Object.keys(bang)).some(function (m) { return (c0[m] || 0) !== (bang[m] ? bang[m].tong : 0); })) throw loi('CHOT_CU', 'Số liệu đã đổi sau khi chốt. Hãy mở lại tháng, kiểm tra rồi chốt lại trước khi xuất.');
  var ng = {}, tk = docBang('taiKhoan').dong, giai = {}, da = {}; gcNguoi().forEach(function (x) { ng[x.Ma_NCC] = x; });
  docBang('gcGiaiThich').dong.forEach(function (g) { if (g['Tháng'] === t) giai[g['Mã GC']] = { chu: String(g['Giải thích']), lech: gcSo(g['Lệch']) }; });
  docBang('gcXuat').dong.forEach(function (x) { if (x['Nguồn'] === nguon && x['Tháng'] === t) (da[x['Mã GC']] = da[x['Mã GC']] || []).push({ luc: String(x['Lúc xuất']), tien: gcSo(x['Số tiền']) }); });
  return Object.keys(c0).filter(function (m) { return c0[m] > 0; }).sort().map(function (m) {
    var x = bang[m], n = ng[m], a = tkCua(tk, m, 'Đang dùng'), cho = tkCua(tk, m, 'Chờ duyệt'), g = giai[m], r = { ma: m, ten: n ? n.Ten_cong_ty : m, tien: c0[m], da: da[m] || [], khong: '', nhac: [] };
    if (!n) r.khong = 'Dòng này không có mã người trong App'; else if (!nccDuyet(n)) r.khong = 'Người này chưa được duyệt hoặc đã ngừng'; else if (!a) r.khong = cho ? 'Tài khoản đang chờ CEO duyệt' : 'Chưa có số tài khoản';
    if (a) { r.tk = { ma: a.Ma_TK, nganHang: a.Ngan_hang, duoi: String(a.So_tai_khoan).slice(-4), chu: a.Chu_tai_khoan }; r.so_ = a; if (cho) r.nhac.push('Có tài khoản mới đang chờ duyệt'); }
    if (r.da.length) r.nhac.push('Đã xuất file trước đó'); if (x.thue) r.thue = true;
    if (g && g.lech === (x.lech || x.tong)) r.giai = g.chu;
    if (x.lech && !r.giai) r.nhac.push('Đang lệch với bảng lương, chưa ghi lý do');
    if (x.tam ? !r.giai || /tiền mặt/i.test(r.giai) : x.tm) r.nhac.push(x.tm);
    return r;
  });
}
function xemCKGC(nguoi, d) { gcQuyen(nguoi); return { ds: gcDanhSachCK(gcNguon(d.nguon), kiemKy(d.thang, 'Tháng')).map(function (r) { delete r.so_; return r; }) }; }
function xuatCKGC(nguoi, d) {
  gcQuyen(nguoi); var nguon = gcNguon(d.nguon), t = kiemKy(d.thang, 'Tháng'), chon = Array.isArray(d.chon) ? d.chon : []; if (!chon.length) throw loi('DU_LIEU', 'Chưa chọn người nào.');
  return khoa(function () {
    var ds = {}, co = {}, tong = 0; gcDanhSachCK(nguon, t).forEach(function (r) { ds[r.ma] = r; });
    var ra = chon.map(function (c) {
      var r = cuaMinh(ds, c && c.ma) ? ds[c.ma] : null; if (!r || co[r.ma]) throw loi('DU_LIEU', 'Danh sách người không đúng. Hãy tải lại trang.'); co[r.ma] = true;
      if (r.khong) throw loi('KHONG_XUAT', r.ten + ': ' + r.khong + '.');
      if (r.tien !== c.tien || r.tk.ma !== c.tk) throw loi('DA_DOI', 'Số tiền hoặc tài khoản của ' + r.ten + ' vừa thay đổi. Hãy tải lại rồi kiểm tra.'); // người xuất phải thấy đúng cái đang xuất
      if (r.da.length && !d.lai) throw loi('DA_XUAT', r.ten + ' đã có trong file xuất trước đó.');
      tong += r.tien; return { ma: r.ma, ten: String(r.so_.Chu_tai_khoan), stk: String(r.so_.So_tai_khoan), nganHang: r.tk.nganHang, tien: r.tien, tk: r.tk.ma };
    });
    var b = docBang('gcXuat'), luc = Utilities.formatDate(new Date(), MUI_GIO, 'yyyy-MM-dd HH:mm:ss'), h = b.s.getLastRow() + 1; duCho(b.s, h, ra.length);
    b.s.getRange(h, 1, ra.length, b.cot.length).setValues(ra.map(function (x) { var o = { 'Khóa': [nguon, t, x.ma].join('|'), 'Nguồn': nguon, 'Tháng': chu(t), 'Mã GC': x.ma, 'Số tiền': x.tien, 'Mã TK': x.tk, 'Lúc xuất': chu(luc), 'Người xuất': chu(nguoi.email) }; return b.cot.map(function (c) { return o[c] === undefined ? '' : o[c]; }); }));
    ghiNhatKy(nguoi, 'Xuất danh sách chuyển khoản gia công', nguon + ' ' + t, '', ra.length + ' người, ' + tong + ': ' + ra.map(function (x) { return x.ma + ' ' + x.tk; }).join(', '));
    return { ds: ra.map(function (x) { return { ma: x.ma, ten: x.ten, stk: x.stk, nganHang: x.nganHang, tien: x.tien }; }), tong: tong };
  });
}
function thietLapGC(nguoi, d) {
  gcQuyen(nguoi); var g = {}; [['DON_GIA', 'Đơn giá', 1, 10000], ['DINH_MUC_G', 'Định mức', 1, 20], ['MUC_NHAC_THUE', 'Mức nhắc thuế', 1000, 1e9]].forEach(function (c) { var n = so(d[c[0]], c[1], c[2]); if (n > c[3]) throw loi('DU_LIEU', c[1] + ' không đúng.'); g[c[0]] = n; });
  return khoa(function () { var truoc = gcThietLap(), b = docBang('gcThietLap'); Object.keys(g).forEach(function (k) { var x = b.dong.filter(function (y) { return y.Muc === k; })[0]; if (x) ghiO(b, x._hang, { Gia_tri: g[k] }); else themDong(b, { Muc: k, Gia_tri: g[k] }); }); ghiNhatKy(nguoi, 'Sửa thiết lập gia công', '', JSON.stringify(truoc), JSON.stringify(g)); return {}; });
}

/* ---------- Cài đặt: chạy tay một lần trong Apps Script, chạy lại cũng không sao ---------- */
function caiDatGiaCong() {
  var p = PropertiesService.getScriptProperties(); console.log('File đang dùng: ' + gcFileCu().getName());
  if (!p.getProperty('SHEET_GC')) { var f = SpreadsheetApp.create('Pefso_Gia-cong'); p.setProperty('SHEET_GC', f.getId()); console.log('Đã tạo file mới: ' + f.getUrl()); }
  GC_TAB.forEach(themTab);
  var f2 = moFile('gcLuot'), trong = f2.getSheets().filter(function (s) { return /^(Sheet1|Trang tính1)$/.test(s.getName()) && s.getLastRow() === 0; })[0]; if (trong) f2.deleteSheet(trong);
  if (!docBang('gcThietLap').dong.length) Object.keys(GC_THIET_LAP).forEach(function (k) { themDong(docBang('gcThietLap'), { Muc: k, Gia_tri: GC_THIET_LAP[k] }); });
  if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'dongBoHangNgay'; })) { ScriptApp.newTrigger('dongBoHangNgay').timeBased().everyDays(1).atHour(20).inTimezone(MUI_GIO).create(); console.log('Đã hẹn cập nhật mỗi tối, khoảng 20 đến 21 giờ.'); }
  var k = gcCapNhat(); console.log('Đã nạp ' + k['Số dòng'] + ' dòng. Cài đặt gia công xong.');
}
function ngungDongBoGiaCong() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'dongBoHangNgay') ScriptApp.deleteTrigger(t); }); console.log('Đã ngừng cập nhật mỗi tối.'); }
