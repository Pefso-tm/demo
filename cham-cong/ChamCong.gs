/**
 * PEFSO App: máy chủ chấm công. Là dự án Apps Script RIÊNG, không chung với Code.gs, để chấm công lỗi hay đông người quét cũng không ảnh hưởng app.
 * Chỉ mở file Pefso_Cham-cong do caiDatChamCong() tạo. Không đọc được đơn hàng, khách, tiền.
 * Hai loại người gọi: điện thoại nhân viên đã đăng ký (khóa "may"), và CEO, Quản lý sản xuất từ app (khóa "ql", đổi từ vé dùng một lần do Code.gs cấp).
 */
var PHIEN_BAN = '1.1.0';
var MAY_CHU_APP = 'https://script.google.com/macros/s/AKfycbyj3vbFxgEn6CWJMPE0d-Tw1i7WklzgRTWkQx79JYRSFBya4qBBQPvaPAX3Ws6yGv_O/exec'; // địa chỉ máy chủ của app, giống API_URL trong docs/config.js
var BANG = {
  nv: ['Nhan-vien', ['Mã NV', 'Tên', 'Bộ phận', 'Email', 'Trạng thái', 'Ngày tạo', 'Người tạo']],
  may: ['Thiet-bi', ['Mã NV', 'Dấu mã đăng ký', 'Hết hạn mã', 'Dấu khóa', 'Dấu máy', 'Tên máy', 'Trạng thái', 'Lúc gắn', 'Lúc đồng ý', 'Người cấp']],
  cham: ['Cham', ['Mã', 'Ngày', 'Lúc', 'Mã NV', 'Loại', 'Cổng', 'Cách cổng (m)', 'Sai số (m)', 'Vị trí', 'Cách chấm', 'Xem lại', 'Người xem', 'Lúc xem', 'Ghi chú']],
  sua: ['Sua-gio', ['Số', 'Ngày', 'Mã NV', 'Vào mới', 'Ra mới', 'Lý do', 'Người đề nghị', 'Lúc đề nghị', 'Trạng thái', 'Vào cũ', 'Ra cũ', 'Người duyệt', 'Lúc duyệt', 'Ý kiến']],
  tc: ['Tang-ca', ['Số', 'Ngày', 'Mã NV', 'Từ', 'Đến', 'PO', 'Công việc', 'Trạng thái', 'Người duyệt', 'Lúc duyệt', 'Lý do bỏ', 'Người bỏ', 'Lúc bỏ']],
  le: ['Ngay-le', ['Ngày', 'Tên', 'Trạng thái', 'Người ghi', 'Lúc ghi']],
  tl: ['Thiet-lap', ['Muc', 'Gia_tri']],
  nk: ['Nhat-ky', ['Lúc', 'Người', 'Việc', 'Mã', 'Trước', 'Sau']]
};
var MAC_DINH = { VAO: '07:00', NGHI_TU: '12:00', NGHI_DEN: '13:00', RA: '17:00', NGAY_LAM: '1,2,3,4,5,6', BAN_KINH: '150', TC_TOI_THIEU: '60', CONG_1: '', CONG_2: '' }; // NGAY_LAM: 0 là Chủ nhật. CONG_n: vĩ độ, kinh độ
var GAN = 'Gần cổng', XA = 'Xa cổng', KHONG_RO = 'Không rõ vị trí', CHUA_DAT = 'Chưa đặt vị trí cổng';
var HAN_MA = 72, PHUT_TRUNG = 3, NGAY_DE_NGHI = 31, GIU_PHIEN = 7200; // mã đăng ký dùng được 72 giờ; bấm lại trong 3 phút không ghi thêm; phiên quản lý 2 giờ

function doGet() { return traLoi({ ok: true, data: { app: 'PEFSO cham cong', phienBan: PHIEN_BAN } }); }
function doPost(e) {
  try {
    var y = JSON.parse(e.postData.contents), d = y.data || {}, co = Object.prototype.hasOwnProperty;
    if (y.action === 'dangKy') return traLoi({ ok: true, data: dangKy(d) });
    if (y.action === 'moPhien') return traLoi({ ok: true, data: moPhien(d) });
    if (co.call(VIEC_NV, y.action)) return traLoi({ ok: true, data: VIEC_NV[y.action](tuMay(y.may), d) });
    if (co.call(VIEC_QL, y.action)) return traLoi({ ok: true, data: VIEC_QL[y.action](tuQL(y.ql), d) });
    throw loi('KHONG_HO_TRO', 'Máy chủ chấm công chưa có chức năng này. Cần triển khai lại bản mới nhất.');
  } catch (err) {
    if (!err.ma) console.error(err && err.stack || err);
    return traLoi({ ok: false, ma: err.ma || 'LOI_MAY_CHU', loi: err.ma ? err.message : 'Máy chủ chấm công gặp lỗi. Hãy thử lại sau ít phút.' });
  }
}
var VIEC_NV = { mo: function (n) { return trangNV(n); }, cham: cham, deNghi: deNghi };
var VIEC_QL = { taiCham: taiCham, luuNV: luuNV, capMa: capMa, goMay: goMay, duyetSua: duyetSua, suaGio: suaGio, xemLai: xemLai, duyetTC: duyetTC, khongTC: khongTC, boTC: boTC, luuLe: luuLe, boLe: boLe, luuThietLap: luuThietLap, datCong: datCong, nhatKy: nhatKy };

/* ---------- Dùng chung ---------- */
function traLoi(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function loi(ma, t) { var e = new Error(t); e.ma = ma; return e; }
function bam(s) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
function khoaMoi() { return Utilities.getUuid() + Utilities.getUuid(); }
function luc(ms) { return new Date((ms === undefined ? Date.now() : ms) + 252e5).toISOString().slice(0, 19).replace('T', ' '); } // giờ Việt Nam, UTC+7
function congNgay(n, k) { return new Date(Date.parse(n + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10); }
function chu(v) { v = v == null ? '' : String(v).trim(); return v ? "'" + v : ''; } // luôn lưu dạng chữ, không bị hiểu thành công thức
function cau(v, max, ten, batBuoc) { v = String(v == null ? '' : v).trim(); if (batBuoc && v.length < 2) throw loi('DU_LIEU', 'Cần nhập ' + ten + '.'); if (v.length > max) throw loi('DU_LIEU', ten.charAt(0).toUpperCase() + ten.slice(1) + ' dài quá ' + max + ' ký tự.'); return v; }
function gio(v, ten) { v = String(v == null ? '' : v).trim(); if (v && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw loi('DU_LIEU', ten + ' không đúng dạng giờ:phút.'); return v; }
function kiemNgay(v) { v = String(v || ''); if (!/^\d{4}-\d\d-\d\d$/.test(v) || isNaN(Date.parse(v)) || congNgay(v, 0) !== v) throw loi('DU_LIEU', 'Ngày không hợp lệ.'); return v; }
function phut(g) { return +g.slice(0, 2) * 60 + +g.slice(3, 5); }
var F = null;
function tab(ten) {
  if (!F) { var id = PropertiesService.getScriptProperties().getProperty('SHEET_CC'); if (!id) throw loi('CHUA_CAI_DAT', 'Máy chủ chấm công chưa cài đặt.'); F = SpreadsheetApp.openById(id); }
  var s = F.getSheetByName(BANG[ten][0]); if (!s) throw loi('THIEU_BANG', 'Không thấy tab ' + BANG[ten][0] + ' trong file chấm công.'); return s;
}
/* Đọc một tab, tìm cột theo tên ở dòng 1. cuoi: chỉ đọc chừng này dòng cuối, cho tab dài. */
function doc(ten, cuoi) {
  var s = tab(ten), n = s.getLastRow(), k = s.getLastColumn(), cot = s.getRange(1, 1, 1, k).getValues()[0].map(function (x) { return String(x).trim(); });
  BANG[ten][1].forEach(function (c) { if (cot.indexOf(c) < 0) throw loi('THIEU_COT', 'Tab ' + BANG[ten][0] + ' thiếu cột "' + c + '".'); });
  var dau = cuoi ? Math.max(2, n - cuoi + 1) : 2, v = n >= dau ? s.getRange(dau, 1, n - dau + 1, k).getValues() : [];
  return { s: s, cot: cot, dong: v.map(function (r, i) { var o = { _hang: dau + i }; cot.forEach(function (c, j) { var x = r[j]; if (x instanceof Date) { x = x.getFullYear() < 1950 ? Utilities.formatDate(x, 'Asia/Ho_Chi_Minh', 'HH:mm') : luc(x.getTime()); if (/ 00:00:00$/.test(x)) x = x.slice(0, 10); } o[c] = String(x); }); return o; }).filter(function (o) { return o[cot[0]]; }) };
}
function docNeuCo(ten) { try { return doc(ten).dong; } catch (e) { if (e.ma === 'THIEU_BANG') return []; throw e; } } // tab thêm ở bản sau: chưa chạy cài đặt thì nhân viên vẫn chấm được
function them(b, g) { var h = b.s.getLastRow() + 1; if (h > b.s.getMaxRows()) b.s.insertRowsAfter(b.s.getMaxRows(), 200); b.s.getRange(h, 1, 1, b.cot.length).setValues([b.cot.map(function (c) { return chu(g[c]); })]); }
function ghi(b, o, g) { Object.keys(g).forEach(function (c) { b.s.getRange(o._hang, b.cot.indexOf(c) + 1).setValue(chu(g[c])); o[c] = g[c]; }); }
function khoa(ham) { var k = LockService.getScriptLock(); if (!k.tryLock(20000)) throw loi('BAN', 'Đang có nhiều người chấm. Hãy bấm lại sau vài giây.'); try { var r = ham(); SpreadsheetApp.flush(); return r; } finally { k.releaseLock(); } }
function ghiNK(nguoi, viec, ma, truoc, sau) { them(doc('nk', 1), { 'Lúc': luc(), 'Người': nguoi, 'Việc': viec, 'Mã': ma, 'Trước': truoc, 'Sau': sau }); }
function tiep(ds, cot, dau, so) { var m = 0; ds.forEach(function (x) { if (x[cot].indexOf(dau) === 0) m = Math.max(m, Number(x[cot].slice(dau.length)) || 0); }); var t = String(m + 1); while (t.length < so) t = '0' + t; return dau + t; }
function thietLap() { var r = {}; Object.keys(MAC_DINH).forEach(function (k) { r[k] = MAC_DINH[k]; }); doc('tl').dong.forEach(function (d) { if (Object.prototype.hasOwnProperty.call(MAC_DINH, d.Muc)) r[d.Muc] = d.Gia_tri; }); return r; }
function timNV(ds, ma) { var n = ds.filter(function (x) { return x['Mã NV'] === ma; })[0]; if (!n) throw loi('KHONG_THAY', 'Không tìm thấy nhân viên này.'); return n; }
function dauDong(o) { return bam(['Tên', 'Bộ phận', 'Email', 'Trạng thái'].map(function (c) { return o[c]; }).join('|')).slice(0, 12); }

/* ---------- Điện thoại nhân viên ---------- */
function dangKy(d) {
  var ma = String(d.ma || '').replace(/\D/g, ''), cache = CacheService.getScriptCache(), sai = Number(cache.get('SAI')) || 0;
  if (sai >= 20) throw loi('THU_LAI_SAU', 'Có quá nhiều lần nhập sai mã. Hãy thử lại sau 10 phút.');
  if (d.dongY !== true) throw loi('DU_LIEU', 'Cần đồng ý để công ty ghi giờ và khoảng cách tới cổng.');
  return khoa(function () {
    var b = doc('may'), m = ma.length === 8 && b.dong.filter(function (x) { return x['Trạng thái'] === 'Chờ gắn' && x['Dấu mã đăng ký'] === bam('DK' + ma) && x['Hết hạn mã'] > luc(); })[0];
    var n = m && timNV(doc('nv').dong, m['Mã NV']); if (!m || n['Trạng thái'] !== 'Đang làm') { cache.put('SAI', String(sai + 1), 600); throw loi('SAI_MA', 'Mã đăng ký không đúng hoặc đã hết hạn. Hãy xin quản lý mã mới.'); }
    var k = khoaMoi(), may = bam('MAY' + String(d.may || '').slice(0, 100)).slice(0, 16), khac = {}; b.dong.forEach(function (x) { if (d.may && x['Dấu máy'] === may && x['Mã NV'] !== m['Mã NV']) khac[x['Mã NV']] = true; });
    b.dong.forEach(function (x) { if (x !== m && x['Mã NV'] === m['Mã NV'] && x['Trạng thái'] !== 'Đã gỡ') ghi(b, x, { 'Trạng thái': 'Đã gỡ' }); });
    ghi(b, m, { 'Dấu mã đăng ký': '', 'Dấu khóa': bam(k), 'Dấu máy': may, 'Tên máy': String(d.tenMay || '').slice(0, 60), 'Trạng thái': 'Đang dùng', 'Lúc gắn': luc(), 'Lúc đồng ý': luc() });
    khac = Object.keys(khac); ghiNK(n['Tên'], 'Gắn điện thoại', m['Mã NV'], '', khac.length ? 'Máy này từng gắn với ' + khac.join(', ') : '');
    return Object.assign({ khoa: k }, trangNV({ nv: n }));
  });
}
function tuMay(k) {
  if (typeof k !== 'string' || k.length < 60) throw loi('CHUA_DANG_KY', 'Điện thoại này chưa đăng ký.');
  var dau = bam(k), m = doc('may').dong.filter(function (x) { return x['Trạng thái'] === 'Đang dùng' && x['Dấu khóa'] === dau; })[0], n = m && doc('nv').dong.filter(function (x) { return x['Mã NV'] === m['Mã NV'] && x['Trạng thái'] === 'Đang làm'; })[0];
  if (!n) throw loi('CHUA_DANG_KY', 'Điện thoại này không còn được dùng để chấm công. Hãy xin quản lý mã đăng ký mới.'); return { nv: n };
}
/* Chỉ gửi giờ của chính người đó, 7 ngày gần đây. */
function trangNV(n, cc) {
  var ma = n.nv['Mã NV'], nay = luc().slice(0, 10), tu = congNgay(nay, -7), tl = thietLap(), sua = doc('sua').dong.filter(function (s) { return s['Mã NV'] === ma; });
  var ng = gopNgay((cc || doc('cham', 600)).dong.filter(function (c) { return c['Mã NV'] === ma; }), sua, tl, nay, docNeuCo('tc'), docNeuCo('le'))[ma] || {}, cho = {}; sua.forEach(function (s) { if (s['Trạng thái'] === 'Chờ duyệt') cho[s['Ngày']] = true; });
  var gan = Object.keys(ng).filter(function (d) { return d >= tu; }).sort().reverse().map(function (d) { var x = ng[d]; return { ngay: d, vao: x.vao, ra: x.ra, sua: x.sua, tc: x.tcThuong + x.tcNghi + x.tcLe, cho: !!cho[d], thieu: d < nay && !(x.vao && x.ra) }; });
  var h = ng[nay] || {}, phutNay = phut(luc().slice(11, 16)), giua = (phut(tl.VAO) + phut(tl.RA)) / 2;
  return { ma: ma, ten: n.nv['Tên'], homNay: nay, vao: h.vao || '', ra: h.ra || '', goiY: h.vao ? 'Ra' : phutNay < giua ? 'Vào' : 'Ra', gan: gan };
}
function cach(tl, d) { // khoảng cách tới cổng gần nhất, mét; không lưu tọa độ
  var la = Number(d.lat), lo = Number(d.lng), co = d.lat != null && d.lng != null && d.lat !== '' && d.lng !== '' && Math.abs(la) <= 90 && Math.abs(lo) <= 180, ds = [tl.CONG_1, tl.CONG_2].filter(Boolean), ss = Math.round(Math.max(0, Number(d.saiSo) || 0));
  if (!ds.length) return { vt: CHUA_DAT, m: '', ss: '' }; if (!co) return { vt: KHONG_RO, m: '', ss: '' };
  var r = Math.PI / 180, m = Math.min.apply(null, ds.map(function (c) { var p = c.split(',').map(Number), a = Math.pow(Math.sin((p[0] - la) * r / 2), 2) + Math.cos(la * r) * Math.cos(p[0] * r) * Math.pow(Math.sin((p[1] - lo) * r / 2), 2); return Math.round(12742000 * Math.asin(Math.sqrt(a))); }));
  return { vt: m - Math.min(ss, 100) <= Number(tl.BAN_KINH) ? (ss > 1000 ? KHONG_RO : GAN) : ss > 300 ? KHONG_RO : XA, m: m, ss: ss };
}
function cham(n, d) {
  if (['Vào', 'Ra'].indexOf(d.loai) < 0) throw loi('DU_LIEU', 'Cần chọn Vào hoặc Ra.');
  return khoa(function () { return ghiCham(n, d, 'Điện thoại'); });
}
/* Cửa chung để ghi một lần chấm. Sau này có máy quét đặt tại cổng thì xác nhận người bằng thẻ rồi gọi hàm này với cachCham khác, phần còn lại giữ nguyên. */
function ghiCham(n, d, cachCham) {
  var b = doc('cham', 600), bay = Date.now(), l = luc(bay), tu = luc(bay - PHUT_TRUNG * 6e4), ma = n.nv['Mã NV'];
  var cu = b.dong.filter(function (x) { return x['Mã NV'] === ma && x['Loại'] === d.loai && x['Ngày'] + ' ' + x['Lúc'] >= tu && x['Xem lại'] !== 'Không tính'; })[0];
  if (cu) return Object.assign({ da: { loai: d.loai, luc: cu['Lúc'].slice(0, 5), trung: true, viTri: cu['Vị trí'] } }, trangNV(n, b));
  var c = cach(thietLap(), d), g = { 'Mã': tiep(b.dong.slice(-5), 'Mã', 'C', 6), 'Ngày': l.slice(0, 10), 'Lúc': l.slice(11), 'Mã NV': ma, 'Loại': d.loai, 'Cổng': ['1', '2'].indexOf(String(d.cong)) >= 0 ? String(d.cong) : '', 'Cách cổng (m)': c.m, 'Sai số (m)': c.ss, 'Vị trí': c.vt, 'Cách chấm': cachCham, 'Xem lại': c.vt === GAN || c.vt === CHUA_DAT ? '' : 'Cần xem' };
  them(b, g); b.dong.push(g); return Object.assign({ da: { loai: d.loai, luc: g['Lúc'].slice(0, 5), viTri: c.vt } }, trangNV(n, b));
}
function deNghi(n, d) {
  var g = kiemSua(d), nay = luc().slice(0, 10); if (g.ngay < congNgay(nay, -NGAY_DE_NGHI)) throw loi('DU_LIEU', 'Chỉ đề nghị sửa được trong ' + NGAY_DE_NGHI + ' ngày gần đây.');
  return khoa(function () {
    var b = doc('sua'), ma = n.nv['Mã NV']; if (b.dong.some(function (s) { return s['Mã NV'] === ma && s['Ngày'] === g.ngay && s['Trạng thái'] === 'Chờ duyệt'; })) throw loi('DA_CO', 'Ngày này đã có đề nghị đang chờ duyệt.');
    var so = tiep(b.dong, 'Số', 'SG-', 4); them(b, { 'Số': so, 'Ngày': g.ngay, 'Mã NV': ma, 'Vào mới': g.vao, 'Ra mới': g.ra, 'Lý do': g.lyDo, 'Người đề nghị': n.nv['Tên'], 'Lúc đề nghị': luc(), 'Trạng thái': 'Chờ duyệt' });
    ghiNK(n.nv['Tên'], 'Đề nghị sửa giờ', so, '', g.ngay + ' vào ' + (g.vao || 'giữ nguyên') + ', ra ' + (g.ra || 'giữ nguyên') + '. ' + g.lyDo); SpreadsheetApp.flush(); return trangNV(n);
  });
}
function kiemSua(d) {
  var g = { ngay: kiemNgay(d.ngay), vao: gio(d.vao, 'Giờ vào'), ra: gio(d.ra, 'Giờ ra'), lyDo: cau(d.lyDo, 300, 'lý do', true) }, l = luc();
  if (!g.vao && !g.ra) throw loi('DU_LIEU', 'Cần nhập giờ vào hoặc giờ ra.'); if (g.vao && g.ra && g.vao >= g.ra) throw loi('DU_LIEU', 'Giờ ra phải sau giờ vào.');
  if (g.ngay + ' ' + (g.ra || g.vao) > l.slice(0, 16)) throw loi('DU_LIEU', 'Không ghi trước giờ chưa tới.'); return g;
}

/* ---------- Tính công ---------- */
/* Giờ vào là lần Vào đầu tiên, giờ ra là lần Ra cuối cùng trong ngày. Bản sửa đã duyệt sau cùng thì thay giờ đã chấm. */
function gopNgay(ds, sua, tl, nay, tc, le) {
  var kq = {}, tenLe = {}; (le || []).forEach(function (l) { if (l['Trạng thái'] === 'Áp dụng') tenLe[l['Ngày']] = l['Tên']; }); function o(ma, d) { kq[ma] = kq[ma] || {}; return kq[ma][d] = kq[ma][d] || { vao: '', ra: '' }; }
  ds.forEach(function (c) { if (c['Xem lại'] === 'Không tính') return; var x = o(c['Mã NV'], c['Ngày']), g = c['Lúc'].slice(0, 5); if (c['Loại'] === 'Vào') { if (!x.vao || g < x.vao) x.vao = g; } else if (!x.ra || g > x.ra) x.ra = g; if (c['Xem lại'] === 'Cần xem') x.canXem = true; });
  sua.filter(function (s) { return s['Trạng thái'] === 'Đã duyệt'; }).sort(function (a, b) { return a['Lúc duyệt'] + a['Số'] < b['Lúc duyệt'] + b['Số'] ? -1 : 1; }).forEach(function (s) { var x = o(s['Mã NV'], s['Ngày']); if (s['Vào mới']) x.vao = s['Vào mới']; if (s['Ra mới']) x.ra = s['Ra mới']; x.sua = true; });
  Object.keys(kq).forEach(function (ma) { Object.keys(kq[ma]).forEach(function (d) { var x = kq[ma][d]; if (tenLe[d]) x.le = tenLe[d]; tinhNgay(x, tl, d < nay, !!tenLe[d] || ngayNghi(tl, d)); tinhTC(x, tl, (tc || []).filter(function (t) { return t['Mã NV'] === ma && t['Ngày'] === d && t['Trạng thái'] !== 'Đã bỏ'; })); }); }); return kq;
}
function ngayNghi(tl, d) { return tl.NGAY_LAM.split(',').indexOf(String(new Date(d + 'T00:00:00Z').getUTCDay())) < 0; }
/* gio: giờ trong khung làm việc; ngoai: phút trước giờ vào và sau giờ ra; nghi: giờ làm ngày nghỉ tuần (Chủ nhật), để riêng vì trả hệ số khác, không cộng vào gio. */
function tinhNgay(x, tl, quaNgay, laNghi) {
  var V = phut(tl.VAO), R = phut(tl.RA), A = phut(tl.NGHI_TU), B = phut(tl.NGHI_DEN); x.gio = x.muon = x.som = x.ngoai = x.nghi = 0;
  if (x.vao && x.ra && x.vao < x.ra) { var v = phut(x.vao), r = phut(x.ra), giao = function (a, b) { return Math.max(0, Math.min(r, b) - Math.max(v, a)); }; x.gio = Math.round((giao(V, A) + giao(B, R)) / 60 * 100) / 100; x.som = Math.max(0, R - Math.max(r, V)); x.ngoai = Math.max(0, Math.min(r, V) - v) + Math.max(0, r - Math.max(v, R)); }
  else if (quaNgay) x.thieu = !x.vao ? 'Thiếu giờ vào' : !x.ra ? 'Thiếu giờ ra' : 'Giờ ra trước giờ vào';
  if (x.vao) x.muon = Math.max(0, Math.min(phut(x.vao), R) - V);
  if (laNghi) { x.laNghi = true; x.nghi = Math.round((x.gio + x.ngoai / 60) * 100) / 100; x.gio = x.muon = x.som = x.ngoai = 0; } return x;
}

/* Tăng ca: phần giờ chấm thật nằm ngoài khung làm việc (cả ngày, trừ nghỉ trưa, nếu là ngày nghỉ hay ngày lễ) VÀ nằm trong khoảng đã duyệt. Tổng dưới mức tối thiểu thì không tính.
   tcTho: phút có thể là tăng ca theo giờ chấm. tcChua: đủ mức tối thiểu mà chưa ai giải trình. Không ghi hệ số tiền ở đây. */
function tinhTC(x, tl, ds) {
  x.tcThuong = x.tcNghi = x.tcLe = x.tcTho = 0; if (!(x.vao && x.ra && x.vao < x.ra)) return; var v = phut(x.vao), r = phut(x.ra), min = Number(tl.TC_TOI_THIEU) || 60;
  var doan = (x.laNghi ? [[v, Math.min(r, phut(tl.NGHI_TU))], [Math.max(v, phut(tl.NGHI_DEN)), r]] : [[v, Math.min(r, phut(tl.VAO))], [Math.max(v, phut(tl.RA)), r]]).filter(function (d) { return d[1] > d[0]; }), co = 0;
  doan.forEach(function (d) { x.tcTho += d[1] - d[0]; ds.forEach(function (t) { if (t['Trạng thái'] === 'Đã duyệt') co += Math.max(0, Math.min(d[1], phut(t['Đến'])) - Math.max(d[0], phut(t['Từ']))); }); });
  if (co >= min) x[x.le ? 'tcLe' : x.laNghi ? 'tcNghi' : 'tcThuong'] = co; if (x.tcTho >= min && !ds.length) x.tcChua = true;
}

/* ---------- CEO và Quản lý sản xuất, vào từ app ---------- */
function moPhien(d) {
  if (typeof d.ve !== 'string' || d.ve.length < 60) throw loi('HET_PHIEN_CC', 'Hãy mở lại trang Chấm công.');
  var r = UrlFetchApp.fetch(MAY_CHU_APP, { method: 'post', contentType: 'text/plain', payload: JSON.stringify({ action: 'doiVe', ve: d.ve }), muteHttpExceptions: true }), o; try { o = JSON.parse(r.getContentText()); } catch (e) { o = {}; }
  if (!o.ok || !o.data || ['CEO', 'SANXUAT'].indexOf(o.data.vaiTro) < 0) throw loi('KHONG_CO_QUYEN', 'Không mở được phần chấm công. Hãy tải lại app rồi thử lại.');
  var k = khoaMoi(), q = { email: o.data.email, ten: o.data.ten, vaiTro: o.data.vaiTro }; CacheService.getScriptCache().put('QL:' + bam(k), JSON.stringify(q), GIU_PHIEN); return Object.assign({ ql: k }, taiCham(q, d));
}
function tuQL(k) { var q = typeof k === 'string' && k.length >= 60 && CacheService.getScriptCache().get('QL:' + bam(k)); if (!q) throw loi('HET_PHIEN_CC', 'Phiên chấm công đã hết. Hãy mở lại trang.'); return JSON.parse(q); }
function chiCEO(q) { if (q.vaiTro !== 'CEO') throw loi('KHONG_CO_QUYEN', 'Chỉ CEO làm được việc này.'); }
function khongTuDuyet(q, n) { if (q.vaiTro !== 'CEO' && n['Email'].toLowerCase() === String(q.email).toLowerCase()) throw loi('KHONG_CO_QUYEN', 'Giờ của chính mình thì phải để CEO duyệt.'); }
function taiCham(q, d) {
  var l = luc(), nay = l.slice(0, 10), t = /^\d{4}-(0[1-9]|1[0-2])$/.test(d.thang || '') ? d.thang : nay.slice(0, 7), tl = thietLap(), may = doc('may').dong, cc = doc('cham').dong, sua = doc('sua').dong, nv = doc('nv').dong, tc = docNeuCo('tc'), le = docNeuCo('le'), leT = le.filter(function (x) { return x['Trạng thái'] === 'Áp dụng'; });
  function trong(x) { return x['Ngày'].slice(0, 7) === t; }
  var kq = gopNgay(cc.filter(trong), sua.filter(trong), tl, nay, tc, le), cu = gopNgay(cc.filter(function (c) { return c['Ngày'] >= congNgay(nay, -31); }), sua, tl, nay, tc, le), lam = tl.NGAY_LAM.split(',');
  var thieu = []; nv.forEach(function (n) { Object.keys(cu[n['Mã NV']] || {}).sort().forEach(function (d0) { var x = cu[n['Mã NV']][d0]; if (x.thieu) thieu.push({ ma: n['Mã NV'], ngay: d0, vao: x.vao, ra: x.ra, loi: x.thieu, cho: sua.some(function (s) { return s['Mã NV'] === n['Mã NV'] && s['Ngày'] === d0 && s['Trạng thái'] === 'Chờ duyệt'; }) }); }); });
  var chuaTC = []; nv.forEach(function (n) { Object.keys(cu[n['Mã NV']] || {}).sort().forEach(function (d0) { var x = cu[n['Mã NV']][d0]; if (x.tcChua && (d0 < nay || l.slice(11, 16) > tl.RA)) chuaTC.push({ ma: n['Mã NV'], ngay: d0, vao: x.vao, ra: x.ra, phut: x.tcTho, laNghi: !!x.laNghi, le: x.le || '' }); }); });
  return { chuaTC: chuaTC, tangCa: tc.filter(function (x) { return trong(x) || x['Ngày'] >= nay; }).map(function (x) { return { so: x['Số'], ngay: x['Ngày'], ma: x['Mã NV'], tu: x['Từ'], den: x['Đến'], po: x.PO, viec: x['Công việc'], trangThai: x['Trạng thái'], nguoi: x['Người duyệt'], luc: x['Lúc duyệt'], lyDo: x['Lý do bỏ'], nguoiBo: x['Người bỏ'] }; }), ngayLe: leT.map(function (x) { return { ngay: x['Ngày'], ten: x['Tên'] }; }).sort(function (a, b) { return a.ngay < b.ngay ? -1 : 1; }), vaiTro: q.vaiTro, thang: t, homNay: nay, luc: l.slice(11, 16), thietLap: tl, thieu: thieu, dangCo: cu,
    nv: nv.map(function (n) { var m = may.filter(function (x) { return x['Mã NV'] === n['Mã NV'] && x['Trạng thái'] === 'Đang dùng'; })[0]; return { ma: n['Mã NV'], ten: n['Tên'], boPhan: n['Bộ phận'], email: n['Email'], trangThai: n['Trạng thái'], ngayTao: n['Ngày tạo'], v: dauDong(n), may: m ? { ten: m['Tên máy'], luc: m['Lúc gắn'] } : null, choMa: !m && may.some(function (x) { return x['Mã NV'] === n['Mã NV'] && x['Trạng thái'] === 'Chờ gắn' && x['Hết hạn mã'] > l; }), homNay: (cu[n['Mã NV']] || {})[nay] || null }; }),
    cong: nv.map(function (n) { // từng người trong tháng; vang: ngày làm việc không có giờ nào
      var g = kq[n['Mã NV']] || {}, r = { ma: n['Mã NV'], ngay: g, gio: 0, muon: 0, som: 0, ngoai: 0, nghi: 0, thieu: 0, vang: [], ngayLe: [], tcThuong: 0, tcNghi: 0, tcLe: 0, tcChua: 0 }; Object.keys(g).forEach(function (k) { var x = g[k]; r.gio += x.gio; r.muon += x.muon; r.som += x.som; r.ngoai += x.ngoai; r.nghi += x.nghi; r.tcThuong += x.tcThuong; r.tcNghi += x.tcNghi; r.tcLe += x.tcLe; if (x.tcChua) r.tcChua += x.tcTho; if (x.thieu) r.thieu++; }); r.nghi = Math.round(r.nghi * 100) / 100; r.gio = Math.round(r.gio * 100) / 100;
      if (n['Trạng thái'] === 'Đang làm') for (var k = t + '-01'; k.slice(0, 7) === t && k <= nay; k = congNgay(k, 1)) if (k >= n['Ngày tạo'].slice(0, 10) && lam.indexOf(String(new Date(k + 'T00:00:00Z').getUTCDay())) >= 0) { if (leT.some(function (x) { return x['Ngày'] === k; })) r.ngayLe.push(k); else if (!g[k] && k < nay) r.vang.push(k); } return r;
    }).filter(function (r) { return Object.keys(r.ngay).length || nv.some(function (n) { return n['Mã NV'] === r.ma && n['Trạng thái'] === 'Đang làm'; }); }),
    choDuyet: sua.filter(function (s) { return s['Trạng thái'] === 'Chờ duyệt'; }).map(function (s) { var x = (gopNgay(cc.filter(function (c) { return c['Mã NV'] === s['Mã NV'] && c['Ngày'] === s['Ngày']; }), sua.filter(function (y) { return y['Mã NV'] === s['Mã NV'] && y['Ngày'] === s['Ngày']; }), tl, nay)[s['Mã NV']] || {})[s['Ngày']] || {}; return { so: s['Số'], ma: s['Mã NV'], ngay: s['Ngày'], vao: s['Vào mới'], ra: s['Ra mới'], lyDo: s['Lý do'], luc: s['Lúc đề nghị'], vaoCu: x.vao || '', raCu: x.ra || '' }; }),
    canXem: cc.filter(function (c) { return c['Xem lại'] === 'Cần xem'; }).map(function (c) { return { id: c['Mã'], ma: c['Mã NV'], ngay: c['Ngày'], luc: c['Lúc'].slice(0, 5), loai: c['Loại'], viTri: c['Vị trí'], m: c['Cách cổng (m)'], ss: c['Sai số (m)'] }; }),
    lichSu: sua.filter(function (s) { return trong(s) && s['Trạng thái'] !== 'Chờ duyệt'; }).map(function (s) { return { so: s['Số'], ma: s['Mã NV'], ngay: s['Ngày'], vao: s['Vào mới'], ra: s['Ra mới'], vaoCu: s['Vào cũ'], raCu: s['Ra cũ'], lyDo: s['Lý do'], trangThai: s['Trạng thái'], nguoi: s['Người duyệt'], luc: s['Lúc duyệt'], yKien: s['Ý kiến'], deNghi: s['Người đề nghị'] }; }) };
}
function luuNV(q, d) {
  var x = d.giaTri || {}, g = { 'Tên': cau(x.ten, 80, 'tên', true), 'Bộ phận': cau(x.boPhan, 60, 'bộ phận'), 'Email': cau(x.email, 120, 'email').toLowerCase(), 'Trạng thái': x.trangThai || 'Đang làm' };
  if (['Đang làm', 'Đã nghỉ'].indexOf(g['Trạng thái']) < 0) throw loi('DU_LIEU', 'Trạng thái không hợp lệ.'); if (g.Email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g.Email)) throw loi('DU_LIEU', 'Email không đúng dạng.');
  return khoa(function () {
    var b = doc('nv'), ma = d.ma, cu = '';
    if (b.dong.some(function (n) { return n['Mã NV'] !== ma && n['Trạng thái'] === 'Đang làm' && n['Tên'].toLowerCase() === g['Tên'].toLowerCase(); })) throw loi('TRUNG', 'Đã có người tên này. Hãy ghi thêm để phân biệt, ví dụ tên và bộ phận.');
    if (ma) { var n = timNV(b.dong, ma); if (d.v !== dauDong(n)) throw loi('DA_DOI', 'Người khác vừa sửa nhân viên này. Hãy tải lại trang.'); if (q.vaiTro !== 'CEO' && g.Email !== n.Email) throw loi('KHONG_CO_QUYEN', 'Chỉ CEO đổi được email của nhân viên.'); cu = [n['Tên'], n['Bộ phận'], n['Email'], n['Trạng thái']].join(', '); ghi(b, n, g); if (g['Trạng thái'] === 'Đã nghỉ') goHet(ma); }
    else { ma = tiep(b.dong, 'Mã NV', 'NV-', 3); g['Mã NV'] = ma; g['Ngày tạo'] = luc().slice(0, 10); g['Người tạo'] = q.email; them(b, g); }
    ghiNK(q.email, cu ? 'Sửa nhân viên' : 'Thêm nhân viên', ma, cu, [g['Tên'], g['Bộ phận'], g['Email'], g['Trạng thái']].join(', ')); SpreadsheetApp.flush(); return taiCham(q, d);
  });
}
function goHet(ma) { var b = doc('may'); b.dong.forEach(function (x) { if (x['Mã NV'] === ma && x['Trạng thái'] !== 'Đã gỡ') ghi(b, x, { 'Trạng thái': 'Đã gỡ' }); }); }
function capMa(q, d) {
  return khoa(function () {
    var n = timNV(doc('nv').dong, d.ma); if (n['Trạng thái'] !== 'Đang làm') throw loi('DU_LIEU', 'Người này đã nghỉ.'); var b = doc('may');
    b.dong.forEach(function (x) { if (x['Mã NV'] === d.ma && x['Trạng thái'] === 'Chờ gắn') ghi(b, x, { 'Trạng thái': 'Đã gỡ' }); });
    var ma = String(parseInt(khoaMoi().replace(/-/g, '').slice(8, 20), 16) % 1e8); while (ma.length < 8) ma = '0' + ma; var han = luc(Date.now() + HAN_MA * 36e5);
    them(b, { 'Mã NV': d.ma, 'Dấu mã đăng ký': bam('DK' + ma), 'Hết hạn mã': han, 'Trạng thái': 'Chờ gắn', 'Người cấp': q.email }); ghiNK(q.email, 'Cấp mã đăng ký', d.ma, '', 'Dùng tới ' + han); return { maDK: ma, han: han }; // mã chỉ hiện một lần, Sheet chỉ giữ dấu của mã
  });
}
function goMay(q, d) { return khoa(function () { timNV(doc('nv').dong, d.ma); goHet(d.ma); ghiNK(q.email, 'Gỡ điện thoại', d.ma, '', ''); SpreadsheetApp.flush(); return taiCham(q, d); }); }
function gioNgay(ma, ngay) { function dung(x) { return x['Mã NV'] === ma && x['Ngày'] === ngay; } return (gopNgay(doc('cham').dong.filter(dung), doc('sua').dong.filter(dung), thietLap(), ngay)[ma] || {})[ngay] || { vao: '', ra: '' }; }
function duyetSua(q, d) {
  var yk = cau(d.yKien, 300, 'ý kiến', d.dongY !== true);
  return khoa(function () {
    var b = doc('sua'), s = b.dong.filter(function (x) { return x['Số'] === d.so; })[0]; if (!s) throw loi('KHONG_THAY', 'Không tìm thấy đề nghị này.'); if (s['Trạng thái'] !== 'Chờ duyệt') throw loi('DA_DOI', 'Đề nghị này đã được xử lý rồi.');
    khongTuDuyet(q, timNV(doc('nv').dong, s['Mã NV'])); var x = gioNgay(s['Mã NV'], s['Ngày']), v = s['Vào mới'] || x.vao, r = s['Ra mới'] || x.ra; if (d.dongY === true && v && r && v >= r) throw loi('DU_LIEU', 'Giờ ra phải sau giờ vào. Hãy không duyệt và báo lại nhân viên.');
    ghi(b, s, { 'Trạng thái': d.dongY === true ? 'Đã duyệt' : 'Không duyệt', 'Vào cũ': x.vao, 'Ra cũ': x.ra, 'Người duyệt': q.email, 'Lúc duyệt': luc(), 'Ý kiến': yk });
    ghiNK(q.email, d.dongY === true ? 'Duyệt sửa giờ' : 'Không duyệt sửa giờ', s['Số'] + ' ' + s['Mã NV'], s['Ngày'] + ' ' + (x.vao || 'trống') + ' đến ' + (x.ra || 'trống'), d.dongY === true ? (v || 'trống') + ' đến ' + (r || 'trống') : yk); SpreadsheetApp.flush(); return taiCham(q, d);
  });
}
function suaGio(q, d) { // quản lý sửa thẳng, hoặc chấm thay
  var g = kiemSua(d);
  return khoa(function () {
    var n = timNV(doc('nv').dong, d.ma), b = doc('sua'), x = gioNgay(d.ma, g.ngay), v = g.vao || x.vao, r = g.ra || x.ra; khongTuDuyet(q, n); if (v && r && v >= r) throw loi('DU_LIEU', 'Giờ ra phải sau giờ vào.');
    if (b.dong.some(function (s) { return s['Mã NV'] === d.ma && s['Ngày'] === g.ngay && s['Trạng thái'] === 'Chờ duyệt'; })) throw loi('DA_CO', 'Ngày này đang có đề nghị chờ duyệt. Hãy xử lý đề nghị đó trước.');
    var so = tiep(b.dong, 'Số', 'SG-', 4), l = luc(); them(b, { 'Số': so, 'Ngày': g.ngay, 'Mã NV': d.ma, 'Vào mới': g.vao, 'Ra mới': g.ra, 'Lý do': g.lyDo, 'Người đề nghị': q.email, 'Lúc đề nghị': l, 'Trạng thái': 'Đã duyệt', 'Vào cũ': x.vao, 'Ra cũ': x.ra, 'Người duyệt': q.email, 'Lúc duyệt': l });
    ghiNK(q.email, 'Sửa giờ', so + ' ' + d.ma, g.ngay + ' ' + (x.vao || 'trống') + ' đến ' + (x.ra || 'trống'), (v || 'trống') + ' đến ' + (r || 'trống') + '. ' + g.lyDo); SpreadsheetApp.flush(); return taiCham(q, d);
  });
}
function xemLai(q, d) {
  return khoa(function () {
    var b = doc('cham'), c = b.dong.filter(function (x) { return x['Mã'] === d.id; })[0]; if (!c) throw loi('KHONG_THAY', 'Không tìm thấy lần chấm này.'); if (c['Xem lại'] !== 'Cần xem') throw loi('DA_DOI', 'Lần chấm này đã được xem rồi.'); khongTuDuyet(q, timNV(doc('nv').dong, c['Mã NV']));
    var k = d.tinh === true ? 'Chấp nhận' : 'Không tính', gc = cau(d.lyDo, 300, 'lý do', d.tinh !== true); ghi(b, c, { 'Xem lại': k, 'Người xem': q.email, 'Lúc xem': luc(), 'Ghi chú': gc }); ghiNK(q.email, 'Xem lần chấm: ' + k.toLowerCase(), c['Mã'] + ' ' + c['Mã NV'], c['Ngày'] + ' ' + c['Lúc'] + ' ' + c['Loại'] + ', ' + c['Vị trí'], gc); SpreadsheetApp.flush(); return taiCham(q, d);
  });
}
/* Duyệt tăng ca: bắt buộc từ giờ, đến giờ, PO và công việc. Một lần duyệt cho nhiều người thì mỗi người một dòng. Bỏ thì đổi trạng thái, không xóa dòng. */
function duyetTC(q, d) {
  var ngay = kiemNgay(d.ngay), nay = luc().slice(0, 10), tu = gio(d.tu, 'Từ giờ'), den = gio(d.den, 'Đến giờ'), po = cau(d.po, 80, 'PO', true), viec = cau(d.viec, 300, 'công việc', true), ds = (Array.isArray(d.dsNV) ? d.dsNV : []).map(String).filter(function (x, i, a) { return a.indexOf(x) === i; }), tl = thietLap(), min = Number(tl.TC_TOI_THIEU) || 60;
  if (!ds.length || ds.length > 100) throw loi('DU_LIEU', 'Cần chọn người tăng ca.'); if (!tu || !den || tu >= den) throw loi('DU_LIEU', 'Cần nhập từ giờ, đến giờ, và giờ sau phải lớn hơn giờ trước.'); if (viec.length < 5) throw loi('DU_LIEU', 'Hãy ghi rõ tăng ca để làm gì.');
  if (ngay > congNgay(nay, 14) || ngay < congNgay(nay, -62)) throw loi('DU_LIEU', 'Ngày tăng ca phải trong 2 tháng trước hoặc 14 ngày tới.');
  var a = phut(tu), b0 = phut(den), nghi = ngayNghi(tl, ngay) || docNeuCo('le').some(function (x) { return x['Ngày'] === ngay && x['Trạng thái'] === 'Áp dụng'; }), ngoai = nghi ? Math.max(0, Math.min(b0, phut(tl.NGHI_TU)) - a) + Math.max(0, b0 - Math.max(a, phut(tl.NGHI_DEN))) : Math.max(0, Math.min(b0, phut(tl.VAO)) - a) + Math.max(0, b0 - Math.max(a, phut(tl.RA)));
  if (ngoai < min) throw loi('DU_LIEU', 'Phần ngoài giờ làm chỉ có ' + ngoai + ' phút, cần ít nhất ' + min + ' phút mới tính tăng ca.');
  return khoa(function () {
    var b = doc('tc'), nv = doc('nv').dong, l = luc(), so = 0, ten = [];
    ds.forEach(function (ma) { var n = timNV(nv, ma); khongTuDuyet(q, n); if (b.dong.some(function (x) { return x['Mã NV'] === ma && x['Ngày'] === ngay && x['Trạng thái'] === 'Đã duyệt' && x['Từ'] < den && tu < x['Đến']; })) throw loi('DA_CO', n['Tên'] + ' đã có tăng ca được duyệt trùng giờ này.'); });
    ds.forEach(function (ma) {
      b.dong.forEach(function (x) { if (x['Mã NV'] === ma && x['Ngày'] === ngay && x['Trạng thái'] === 'Không tính') ghi(b, x, { 'Trạng thái': 'Đã bỏ', 'Lý do bỏ': 'Có giải trình mới', 'Người bỏ': q.email, 'Lúc bỏ': l }); });
      var s = tiep(b.dong, 'Số', 'TC-', 4), g = { 'Số': s, 'Ngày': ngay, 'Mã NV': ma, 'Từ': tu, 'Đến': den, PO: po, 'Công việc': viec, 'Trạng thái': 'Đã duyệt', 'Người duyệt': q.email, 'Lúc duyệt': l }; them(b, g); b.dong.push(g); so++; ten.push(s + ' ' + ma);
    });
    ghiNK(q.email, 'Duyệt tăng ca', ten.join(', ').slice(0, 500), '', ngay + ' ' + tu + ' đến ' + den + ', PO ' + po + '. ' + viec); SpreadsheetApp.flush(); return taiCham(q, d);
  });
}
function khongTC(q, d) { // giờ ở lại không phải tăng ca: ghi lý do để khỏi nhắc nữa
  var ngay = kiemNgay(d.ngay), ly = cau(d.lyDo, 300, 'lý do', true);
  return khoa(function () { var b = doc('tc'); khongTuDuyet(q, timNV(doc('nv').dong, d.ma)); if (b.dong.some(function (x) { return x['Mã NV'] === d.ma && x['Ngày'] === ngay && x['Trạng thái'] !== 'Đã bỏ'; })) throw loi('DA_DOI', 'Ngày này đã được xử lý rồi.'); var s = tiep(b.dong, 'Số', 'TC-', 4); them(b, { 'Số': s, 'Ngày': ngay, 'Mã NV': d.ma, 'Công việc': ly, 'Trạng thái': 'Không tính', 'Người duyệt': q.email, 'Lúc duyệt': luc() }); ghiNK(q.email, 'Không tính tăng ca', s + ' ' + d.ma, ngay, ly); SpreadsheetApp.flush(); return taiCham(q, d); });
}
function boTC(q, d) {
  var ly = cau(d.lyDo, 300, 'lý do', true);
  return khoa(function () { var b = doc('tc'), x = b.dong.filter(function (y) { return y['Số'] === d.so; })[0]; if (!x) throw loi('KHONG_THAY', 'Không tìm thấy dòng tăng ca này.'); if (x['Trạng thái'] === 'Đã bỏ') throw loi('DA_DOI', 'Dòng này đã bỏ rồi.'); khongTuDuyet(q, timNV(doc('nv').dong, x['Mã NV'])); var cu = x['Trạng thái']; ghi(b, x, { 'Trạng thái': 'Đã bỏ', 'Lý do bỏ': ly, 'Người bỏ': q.email, 'Lúc bỏ': luc() }); ghiNK(q.email, 'Bỏ tăng ca', x['Số'] + ' ' + x['Mã NV'], cu + ', ' + x['Ngày'] + ' ' + x['Từ'] + ' đến ' + x['Đến'], ly); SpreadsheetApp.flush(); return taiCham(q, d); });
}
function luuLe(q, d) {
  chiCEO(q); var ngay = kiemNgay(d.ngay), ten = cau(d.ten, 80, 'tên ngày lễ', true);
  return khoa(function () { var b = doc('le'), x = b.dong.filter(function (y) { return y['Ngày'] === ngay; })[0], g = { 'Tên': ten, 'Trạng thái': 'Áp dụng', 'Người ghi': q.email, 'Lúc ghi': luc() }; if (x && x['Trạng thái'] === 'Áp dụng') throw loi('DA_CO', 'Ngày này đã có trong danh sách.'); if (x) ghi(b, x, g); else { g['Ngày'] = ngay; them(b, g); } ghiNK(q.email, 'Thêm ngày lễ', ngay, '', ten); SpreadsheetApp.flush(); return taiCham(q, d); });
}
function boLe(q, d) { chiCEO(q); return khoa(function () { var b = doc('le'), x = b.dong.filter(function (y) { return y['Ngày'] === d.ngay && y['Trạng thái'] === 'Áp dụng'; })[0]; if (!x) throw loi('KHONG_THAY', 'Không tìm thấy ngày lễ này.'); ghi(b, x, { 'Trạng thái': 'Đã bỏ', 'Người ghi': q.email, 'Lúc ghi': luc() }); ghiNK(q.email, 'Bỏ ngày lễ', d.ngay, x['Tên'], ''); SpreadsheetApp.flush(); return taiCham(q, d); }); }
function ghiTL(q, moi) { var b = doc('tl'), cu = thietLap(); Object.keys(moi).forEach(function (k) { if (cu[k] === moi[k]) return; var o = b.dong.filter(function (x) { return x.Muc === k; })[0]; if (o) ghi(b, o, { Gia_tri: moi[k] }); else them(b, { Muc: k, Gia_tri: moi[k] }); ghiNK(q.email, 'Đổi cài đặt chấm công', k, /^CONG/.test(k) ? (cu[k] ? 'đã đặt' : 'chưa đặt') : cu[k], /^CONG/.test(k) ? 'đặt vị trí mới' : moi[k]); }); SpreadsheetApp.flush(); }
function luuThietLap(q, d) {
  chiCEO(q); var x = d.giaTri || {}, g = {}; [['VAO', 'Giờ vào'], ['NGHI_TU', 'Giờ nghỉ trưa'], ['NGHI_DEN', 'Giờ làm lại buổi chiều'], ['RA', 'Giờ ra']].forEach(function (k) { g[k[0]] = gio(x[k[0]], k[1]); if (!g[k[0]]) throw loi('DU_LIEU', 'Cần nhập ' + k[1].toLowerCase() + '.'); });
  if (!(g.VAO < g.NGHI_TU && g.NGHI_TU <= g.NGHI_DEN && g.NGHI_DEN < g.RA)) throw loi('DU_LIEU', 'Các mốc giờ phải theo thứ tự trong ngày.');
  var ng = String(x.NGAY_LAM || '').split(',').filter(function (k, i, a) { return /^[0-6]$/.test(k) && a.indexOf(k) === i; }).sort(); if (!ng.length) throw loi('DU_LIEU', 'Cần chọn ít nhất một ngày làm.'); g.NGAY_LAM = ng.join(',');
  var bk = Number(x.BAN_KINH); if (!(bk >= 50 && bk <= 1000)) throw loi('DU_LIEU', 'Bán kính từ 50 đến 1000 mét.'); g.BAN_KINH = String(Math.round(bk));
  if (x.TC_TOI_THIEU !== undefined) { var tt = Number(x.TC_TOI_THIEU); if (!(tt >= 1 && tt <= 240)) throw loi('DU_LIEU', 'Tăng ca tối thiểu từ 1 đến 240 phút.'); g.TC_TOI_THIEU = String(Math.round(tt)); }
  return khoa(function () { ghiTL(q, g); return taiCham(q, d); });
}
function datCong(q, d) {
  if (['1', '2'].indexOf(String(d.cong)) < 0) throw loi('DU_LIEU', 'Cổng không hợp lệ.'); var la = Number(d.lat), lo = Number(d.lng), ss = Number(d.saiSo);
  if (d.lat == null || d.lng == null || !(Math.abs(la) <= 90 && Math.abs(lo) <= 180) || (!la && !lo)) throw loi('DU_LIEU', 'Chưa lấy được vị trí.'); if (!(ss <= 100)) throw loi('DU_LIEU', 'Vị trí đang lệch khoảng ' + Math.round(ss || 0) + ' mét, chưa đủ chính xác. Hãy đứng ngoài trời cạnh cổng rồi thử lại bằng điện thoại.');
  var g = {}; g['CONG_' + d.cong] = la.toFixed(6) + ',' + lo.toFixed(6); return khoa(function () { ghiTL(q, g); return taiCham(q, d); });
}
function nhatKy(q) { chiCEO(q); return { ds: doc('nk', 300).dong.reverse().map(function (x) { return { luc: x['Lúc'], nguoi: x['Người'], viec: x['Việc'], ma: x['Mã'], truoc: x['Trước'], sau: x['Sau'] }; }) }; }

/* ---------- Cài đặt: chạy một lần trong trình soạn Apps Script, chạy lại không sao ---------- */
function caiDatChamCong() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('SHEET_CC')) { var f = SpreadsheetApp.create('Pefso_Cham-cong'); f.setSpreadsheetTimeZone('Asia/Ho_Chi_Minh'); p.setProperty('SHEET_CC', f.getId()); console.log('Đã tạo file: ' + f.getUrl()); }
  F = SpreadsheetApp.openById(p.getProperty('SHEET_CC'));
  Object.keys(BANG).forEach(function (k) {
    var s = F.getSheetByName(BANG[k][0]), cot = BANG[k][1]; if (!s) { s = F.insertSheet(BANG[k][0]); s.getRange(1, 1, 1, cot.length).setValues([cot]).setFontWeight('bold'); s.setFrozenRows(1); return; }
    var co = s.getRange(1, 1, 1, Math.max(1, s.getLastColumn())).getValues()[0].map(String); cot.forEach(function (c) { if (co.indexOf(c) < 0) { s.getRange(1, s.getLastColumn() + 1).setValue(c); console.log('Đã thêm cột ' + c); } });
  });
  F.getSheets().forEach(function (s) { if (/^(Sheet1|Trang tính1)$/.test(s.getName()) && s.getLastRow() === 0) F.deleteSheet(s); });
  var r = UrlFetchApp.fetch(MAY_CHU_APP, { muteHttpExceptions: true }); console.log('Nối với máy chủ app: ' + (r.getResponseCode() === 200 ? 'được' : 'lỗi ' + r.getResponseCode())); console.log('Cài đặt chấm công xong.');
}
