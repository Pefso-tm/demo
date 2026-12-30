/**
 * PEFSO App: phân hệ giá thành và giá gợi ý. Phải nằm cùng dự án Apps Script với Code.gs vì dùng chung hàm đọc, ghi, khóa, nhật ký.
 * Dữ liệu ở file riêng Pefso_Gia-thanh (SHEET_GIA), do caiDatGiaThanh() tạo.
 * CEO thấy hết: giá mua, giá thành, lãi, mức chung. Kế toán nhập và xem giá thành, giá gợi ý, không thấy lãi và các mức chung; số Kế toán nhập phải chờ CEO duyệt mới dùng.
 * Sales chỉ nhận giá gợi ý. Quản lý sản xuất không nhận gì. Câu báo lỗi cho Sales không được nhắc tới giá thành hay lãi.
 * Mức chi phí, tỷ lệ, giá mua thật chỉ nằm trong file Sheet. Kho mã công khai: không ghi các số đó vào đây.
 * Tab Gia-mua và Cong-thuc chỉ thêm dòng: đổi giá là dòng mới, dòng cũ giữ làm lịch sử. Giá thành luôn tính ra, không lưu.
 */
var HANH_DONG_GIA = { taiGiaThanh: taiGiaThanh, luuGiaMua: luuGiaMua, luuCongThuc: luuCongThuc, duyetGiaThanh: duyetGiaThanh, luuMucGia: luuMucGia, goiYGia: goiYGia, laiDon: laiDon };
var GT_TAB = ['gtMua', 'gtCT', 'gtThietLap'];
var GT_LOAI = ['Giá thật', 'Tạm tính'], GT_VAT = [0, 5, 8, 10], GT_CHO = 'Chờ duyệt', GT_DUNG = 'Đã duyệt', GT_TRA = 'Trả lại', GT_THAY = 'Đã thay';
// Các mức CEO đặt trong app. Mức của công ty để trống, điền trong app thì ghi vào Sheet; còn trống thì app chưa gợi ý giá.
var GT_MUC = { GIO_CONG_XUONG: '', CHI_PHI_CHUNG: '', LAI_Banneton: '', LAI_Rattan: '', LAI_Bamboo: '', LAI_PVC: '', TY_GIA_USD: '', TY_GIA_EUR: '', PHI_DON_XK: '', PHI_DON_TN: '', VAT_XK: 100 };

function gtBat() { return !!PropertiesService.getScriptProperties().getProperty('SHEET_GIA'); }
function gtXemGia(nguoi) { return ['CEO', 'KETOAN'].indexOf(nguoi.vaiTro) >= 0 && gtBat(); }
function gtBan(nguoi) { return ['CEO', 'SALES'].indexOf(nguoi.vaiTro) >= 0 && gtBat(); }
function gtSo(v) { var n = typeof v === 'number' ? v : Number(String(v == null ? '' : v).trim() || 0); return isFinite(n) ? n : 0; }
function gtMuc() { var r = {}; Object.keys(GT_MUC).forEach(function (k) { r[k] = GT_MUC[k]; }); docBang('gtThietLap').dong.forEach(function (d) { if (!cuaMinh(GT_MUC, d.Muc) || String(d.Gia_tri).trim() === '') return; var n = Number(d.Gia_tri); if (!(n >= 0)) throw loi('CHUA_CAI_DAT', 'File giá thành có một mức không phải là số. CEO mở trang Giá thành, mục Các mức chung để sửa.'); r[d.Muc] = n; }); return r; }

/* ---------- Giá đang dùng: dòng đã duyệt, đã tới ngày áp dụng, ngày áp dụng gần nhất; cùng ngày thì dòng ghi sau ---------- */
function gtGiaDung() { var nay = homNay(), r = {}; docBang('gtMua').dong.forEach(function (x) { if (x['Trạng thái'] !== GT_DUNG || x['Áp dụng từ'] > nay) return; var c = r[x['Mã']]; if (!c || x['Áp dụng từ'] >= c['Áp dụng từ']) r[x['Mã']] = x; }); return r; }
function gtCTDung() { var r = {}; docBang('gtCT').dong.forEach(function (x) { if (x['Trạng thái'] === GT_DUNG) r[x.SKU] = x; }); return r; }
function gtTachNL(s) { return String(s || '').split(';').map(function (x) { var p = x.trim().split(' x '); return p.length === 2 ? { ma: p[0].trim(), sl: Number(p[1]) } : null; }).filter(Boolean); }
function gtDoc() { var nhom = {}; docBang('sanPham').dong.forEach(function (s) { nhom[s.SKU] = s.Category; }); return { gia: gtGiaDung(), ct: gtCTDung(), muc: gtMuc(), nhom: nhom }; }

/* ---------- Giá thành một sản phẩm. Mọi công thức nằm từ đây tới hết gtDon ---------- */
function gtTinh(ct, K) { // VND cho một đơn vị, chưa gồm phí mỗi đơn
  if (!ct) return { nhan: 'Chưa có', thieu: 'Chưa có công thức giá thành' };
  var k = { nl: 0, vat: 0, gc: gtSo(ct['Tiền gia công']), dg: gtSo(ct['Tiền khác']), xuong: 0, nhan: ct['Loại số'] === 'Tạm tính' ? 'Tạm tính' : 'Giá thật', thieu: '' }, thieu = [];
  gtTachNL(ct['Nguyên liệu']).forEach(function (x) { var g = cuaMinh(K.gia, x.ma) ? K.gia[x.ma] : null; if (!g) { thieu.push(x.ma); return; } var t = gtSo(g['Giá']) * x.sl; k.nl += t; k.vat += t * gtSo(g['VAT (%)']) / 100; if (g['Loại giá'] === 'Tạm tính') k.nhan = 'Tạm tính'; });
  if (thieu.length) return { nhan: 'Chưa có', thieu: 'Chưa có giá đang dùng của ' + thieu.join(', ') };
  var phut = gtSo(ct['Phút công']); if (phut && K.muc.GIO_CONG_XUONG === '') return { nhan: 'Chưa có', thieu: 'Chưa đặt chi phí một giờ xưởng' };
  k.xuong = phut / 60 * gtSo(K.muc.GIO_CONG_XUONG); k.truc = k.nl + k.gc + k.dg; return k;
}
function gtTyLe(nhom, m) { // null: chưa đặt đủ mức
  var l = cuaMinh(m, 'LAI_' + nhom) ? m['LAI_' + nhom] : ''; if (l === '' || m.CHI_PHI_CHUNG === '') return null; var c = m.CHI_PHI_CHUNG / 100; l = l / 100; return c + l < 0.95 ? { chung: c, lai: l } : null;
}
function gtTyGia(tien, m) { return tien === 'VND' ? 1 : gtSo(m['TY_GIA_' + tien]); }
// Làm tròn lên để không xuống dưới mức lãi mong muốn. Hàng dưới 1 USD (que, sợi) giữ 4 số lẻ.
function gtTronLen(p, tien) { var k = tien === 'VND' ? (p >= 1000 ? 0.01 : 1) : p >= 1 ? 100 : 10000; return Math.round(Math.ceil(p * k - 1e-6) / k * 10000) / 10000; }
/* Tính cả đơn: d = { tien, xk, dong: [{ SKU, sl, gia }] }. Phí mỗi đơn chia cho các dòng theo giá trị, nên đơn nhỏ gánh nhiều hơn.
   Dòng chưa có giá thành thì ước theo giá bán đang nhập, chỉ để chia phí cho đều. */
function gtDon(d, K) {
  var m = K.muc, ty = gtTyGia(d.tien, m), vatXK = d.xk ? gtSo(m.VAT_XK) / 100 : 0, phi = gtSo(d.xk ? m.PHI_DON_XK : m.PHI_DON_TN), tong = 0;
  var ds = d.dong.map(function (l) {
    var k = gtTinh(cuaMinh(K.ct, l.SKU) ? K.ct[l.SKU] : null, K), t = gtTyLe(K.nhom[l.SKU], m), sl = gtSo(l.sl), x = { SKU: l.SKU, sl: sl, gia: gtSo(l.gia), k: k, t: t, von: null };
    if (!k.thieu && !t) k.thieu = 'Chưa đặt chi phí chung hoặc lãi mong muốn của nhóm hàng'; if (!k.thieu && !ty) k.thieu = 'Chưa đặt tỷ giá ' + d.tien;
    if (!k.thieu) { x.truc = k.truc + k.vat * vatXK; x.von = x.truc + k.xuong; }
    x.nang = sl * (x.von === null ? x.gia * ty * 0.7 : x.von); tong += x.nang; return x;
  });
  ds.forEach(function (x) {
    if (x.von === null) return; x.phi = x.sl && tong ? phi * x.nang / tong / x.sl : 0; x.truc += x.phi; x.von += x.phi;
    x.goiY = gtTronLen(x.von / (1 - x.t.chung - x.t.lai) / ty, d.tien); x.hoaVon = x.von / (1 - x.t.chung) / ty;
    var ban = x.gia * ty; x.gop = ban - x.truc; x.lai = ban ? 1 - x.t.chung - x.von / ban : -1;
    // Sát mức mong muốn trong phạm vi làm tròn vẫn coi là đạt.
    x.mau = x.gia >= x.goiY || x.lai >= x.t.lai - 1e-9 ? 'xanh' : x.lai >= 0 ? 'vang' : 'do';
  });
  return { ds: ds, ty: ty };
}

/* ---------- Bán hàng: giá gợi ý cho Sales, lãi từng dòng cho CEO ---------- */
function gtLaXK(maKH) { var k = docBang('khach').dong.filter(function (x) { return x.Ma_KH === maKH; })[0]; if (!k) throw loi('DU_LIEU', 'Cần chọn khách hàng.'); return !trongNuoc(k.Thi_truong); }
function goiYGia(nguoi, d) { // Sales chỉ nhận đúng một con số cho mỗi dòng, hoặc trống nếu chưa gợi ý được
  can(nguoi, ['CEO', 'SALES']); var x = d.giaTri || {}; if (TIEN_TE.indexOf(x['Tiền tệ']) < 0 || !Array.isArray(d.dong) || d.dong.length > 200) throw loi('DU_LIEU', 'Thông tin báo giá không đúng.');
  if (!gtBat()) return { gia: d.dong.map(function () { return null; }) };
  var r = gtDon({ tien: x['Tiền tệ'], xk: gtLaXK(x['Mã KH']), dong: d.dong.map(function (l) { l = l || {}; return { SKU: String(l.SKU || ''), sl: Math.max(0, gtSo(l['Số lượng'])), gia: Math.max(0, gtSo(l['Đơn giá'])) }; }) }, gtDoc());
  return { gia: r.ds.map(function (y) { return y.sl && y.goiY ? y.goiY : null; }) };
}
/* luuDon gọi hàm này. Trả về lý do giá thấp của từng dòng; Sales để giá dưới mức gợi ý mà không ghi lý do thì không lưu được. */
function gtLyDoGia(nguoi, tien, maKH, dong, lyDo) {
  var r = gtDon({ tien: tien, xk: gtLaXK(maKH), dong: dong.map(function (l) { return { SKU: l.SKU, sl: l['Số lượng'], gia: l['Đơn giá'] }; }) }, gtDoc());
  return r.ds.map(function (y, i) {
    if (!y.goiY || y.gia >= y.goiY - 1e-9) return ''; var t = cau(lyDo[i], 300);
    if (nguoi.vaiTro === 'SALES' && t.length < 3) throw loi('CAN_LY_DO', 'Dòng ' + (i + 1) + ': đơn giá thấp hơn giá gợi ý ' + String(y.goiY).replace('.', ',') + ' ' + tien + '. Hãy ghi lý do để CEO xem khi duyệt.'); return t;
  });
}
function laiDon(nguoi, d) { // giá thành lấy theo hôm nay, không phải theo ngày lập đơn
  can(nguoi, ['CEO']); var don = docBang('don').dong.filter(function (x) { return x['Số'] === d.ma; })[0]; if (!don) throw loi('KHONG_THAY', 'Không tìm thấy đơn này.');
  var K = gtDoc(), dong = docBang('donDong').dong.filter(function (l) { return l['Số đơn'] === d.ma; }).sort(function (a, b) { return a['Dòng'] - b['Dòng']; }), xk = gtLaXK(don['Mã KH']);
  var r = gtDon({ tien: don['Tiền tệ'], xk: xk, dong: dong.map(function (l) { return { SKU: l.SKU, sl: l['Số lượng'], gia: l['Đơn giá'] }; }) }, K), t = { ban: 0, gop: 0, lai: 0, thieu: 0 };
  var ds = r.ds.map(function (y, i) {
    var o = { dong: dong[i]['Dòng'], SKU: y.SKU, gia: y.gia, nhan: y.k.nhan, thieu: y.k.thieu, lyDo: String(dong[i]['Lý do giá thấp'] || '') }; if (y.von === null) { t.thieu++; return o; }
    o.goiY = y.goiY; o.hoaVon = gtTronLen(y.hoaVon, don['Tiền tệ']); o.lai = Math.round(y.lai * 1000) / 10; o.muon = y.t.lai * 100; o.gop = Math.round(y.gop); o.tongGop = Math.round(y.gop * y.sl); o.mau = y.mau;
    t.ban += y.gia * r.ty * y.sl; t.gop += y.gop * y.sl; t.lai += y.lai * y.gia * r.ty * y.sl; return o;
  });
  return { ma: d.ma, v: phienBanDong('don', don), xk: xk, dong: ds, tong: { gop: Math.round(t.gop), lai: Math.round(t.lai), pt: t.ban ? Math.round(t.lai / t.ban * 1000) / 10 : null, thieu: t.thieu } };
}

/* ---------- Trang Giá thành ---------- */
function gtGon(ten, x) { var r = { _v: phienBanDong(ten, x) }; COT[ten].forEach(function (c) { r[c] = x[c] === undefined ? '' : x[c]; }); return r; }
function taiGiaThanh(nguoi) {
  can(nguoi, ['CEO', 'KETOAN']); if (!gtBat()) throw loi('CHUA_CAI_DAT', 'Phần giá thành chưa cài đặt.');
  var K = gtDoc(), vt = {}, sp = {}, ceo = nguoi.vaiTro === 'CEO';
  docBang('gtMua').dong.forEach(function (x) { var o = vt[x['Mã']] = vt[x['Mã']] || { ma: x['Mã'], ds: [] }; o.ds.push(gtGon('gtMua', x)); });
  var mua = Object.keys(vt).sort().map(function (k) { var o = vt[k], c = o.ds[o.ds.length - 1]; o.ten = c['Tên']; o.dv = c['Đơn vị']; o.dung = K.gia[k] ? K.gia[k]['Số'] : ''; o.v = c._v; return o; });
  docBang('gtCT').dong.forEach(function (x) { (sp[x.SKU] = sp[x.SKU] || { SKU: x.SKU, ds: [] }).ds.push(gtGon('gtCT', x)); });
  var ds = Object.keys(sp).sort().map(function (s) {
    var o = sp[s], k = gtTinh(K.ct[s], K); o.dung = K.ct[s] ? K.ct[s]['Số'] : ''; o.v = o.ds[o.ds.length - 1]._v; o.nhan = k.nhan; o.thieu = k.thieu; if (k.thieu) return o;
    o.kq = { nl: Math.round(k.nl), vat: Math.round(k.vat * gtSo(K.muc.VAT_XK) / 100), gc: k.gc, dg: k.dg, xuong: Math.round(k.xuong) }; o.kq.von = Math.round(k.truc + k.xuong);
    var g = function (tien, xk) { var y = gtDon({ tien: tien, xk: xk, dong: [{ SKU: s, sl: 0, gia: 0 }] }, K).ds[0]; return y.goiY || null; }; o.giaXK = g('USD', true); o.giaTN = g('VND', false); return o; // chưa gồm phí mỗi đơn vì chưa biết số lượng
  });
  var kq = { homNay: homNay(), mua: mua, sp: ds, loai: GT_LOAI, vat: GT_VAT, du: K.muc.CHI_PHI_CHUNG !== '' && K.muc.GIO_CONG_XUONG !== '' }; if (ceo) kq.muc = K.muc; return kq;
}
function gtCuoi(b, ten, loc, v) { // dòng cuối của mục này phải đúng là dòng app đang thấy
  var cu = b.dong.filter(loc), cuoi = cu[cu.length - 1]; if ((cuoi ? phienBanDong(ten, cuoi) : '') !== String(v || '')) throw loi('DA_DOI', 'Mục này vừa được người khác sửa. Hãy tải lại rồi nhập lại.');
  return cuoi;
}
// Ghi dòng mới trước, rồi mới đánh dấu bản đang chờ là đã thay: mỗi mục chỉ có một bản chờ duyệt. Chỉ gọi khi mọi kiểm tra đã qua.
function gtThem(b, o, loc) { var cho = b.dong.filter(loc).filter(function (x) { return x['Trạng thái'] === GT_CHO; }); themDong(b, o); cho.forEach(function (x) { sua(b, x, { 'Trạng thái': GT_THAY }); }); }
function gtDuyetSan(nguoi, o) { // CEO nhập thì dùng ngay, Kế toán nhập thì chờ duyệt
  var luc = Utilities.formatDate(new Date(), MUI_GIO, 'yyyy-MM-dd HH:mm:ss'), ceo = nguoi.vaiTro === 'CEO'; o['Người nhập'] = chu(nguoi.email); o['Lúc nhập'] = chu(luc); o['Trạng thái'] = ceo ? GT_DUNG : GT_CHO; if (ceo) { o['Người duyệt'] = chu(nguoi.email); o['Lúc duyệt'] = chu(luc); } return o;
}
function luuGiaMua(nguoi, d) {
  can(nguoi, ['CEO', 'KETOAN']); var x = d.giaTri || {}, ten = cau(x.ten, 120), dv = cau(x.donVi, 20), gia = so(x.gia, 'Giá mua', 0), vat = so(x.vat, 'Thuế VAT', 0), loai = trongDS(x.loai, GT_LOAI, 'loại giá'), tu = kiemNgay(String(x.tu || ''), 'Ngày áp dụng');
  if (!ten) throw loi('DU_LIEU', 'Cần ghi tên hàng mua.'); if (!dv) throw loi('DU_LIEU', 'Cần ghi đơn vị.'); if (!gia) throw loi('DU_LIEU', 'Giá mua phải lớn hơn 0.'); if (GT_VAT.indexOf(vat) < 0) throw loi('DU_LIEU', 'Thuế VAT không đúng.');
  return khoa(function () {
    var b = docBang('gtMua'), ma = cau(d.vt, 20), loc = function (y) { return ma && y['Mã'] === ma; }, cu = gtCuoi(b, 'gtMua', loc, d.v); if (ma && !cu) throw loi('KHONG_THAY', 'Không tìm thấy hàng mua này.');
    if (x.ncc && !docBang('ncc').dong.some(function (n) { return n.Ma_NCC === x.ncc; })) throw loi('DU_LIEU', 'Nhà cung cấp không có trong danh sách.');
    if (cu && cu['Đơn vị'] !== dv) throw loi('DU_LIEU', 'Không đổi đơn vị được vì công thức đang tính theo ' + cu['Đơn vị'] + '. Hãy thêm một mục mới.');
    var gon = function (t) { return t.toLowerCase().replace(/\s+/g, ' ').trim(); }; if (b.dong.some(function (y) { return y['Mã'] !== ma && gon(String(y['Tên'])) === gon(ten); })) throw loi('TRUNG', 'Đã có hàng mua tên "' + ten + '". Hãy mở mục đó để đổi giá.');
    ma = ma || maTiep(b.dong, 'Mã', 'VT-', 4); var o = gtDuyetSan(nguoi, { 'Số': maTiep(b.dong, 'Số', 'GM-', 5), 'Mã': ma, 'Tên': chu(ten), 'Đơn vị': chu(dv), 'Giá': gia, 'VAT (%)': vat, 'Loại giá': loai, 'Mã NCC': cau(x.ncc, 20), 'Áp dụng từ': tu, 'Căn cứ': chu(cau(x.canCu, 200)) });
    gtThem(b, o, loc); ghiNhatKy(nguoi, cu ? 'Đổi giá mua' : 'Thêm hàng mua', ma, cu ? cu['Số'] : '', o['Số'] + ', ' + o['Trạng thái']); SpreadsheetApp.flush(); return taiGiaThanh(nguoi);
  });
}
function luuCongThuc(nguoi, d) {
  can(nguoi, ['CEO', 'KETOAN']); var x = d.giaTri || {}, loai = trongDS(x.loai, GT_LOAI, 'loại số'), nl = Array.isArray(d.nl) ? d.nl : [], gc = so(x.giaCong || 0, 'Tiền gia công', 0), khac = so(x.khac || 0, 'Tiền khác', 0), phut = so(x.phut || 0, 'Phút công', 0);
  if (nl.length > 40) throw loi('DU_LIEU', 'Một sản phẩm không quá 40 loại hàng mua.'); if (!nl.length && !gc && !khac) throw loi('DU_LIEU', 'Cần chọn ít nhất một hàng mua, hoặc ghi tiền gia công.');
  return khoa(function () {
    if (typeof d.sku !== 'string' || !docBang('sanPham').dong.some(function (s) { return s.SKU === d.sku; })) throw loi('DU_LIEU', 'Mã sản phẩm không có trong Product Master.');
    var co = {}, thay = {}; docBang('gtMua').dong.forEach(function (y) { co[y['Mã']] = true; });
    var chuoi = nl.map(function (y, i) { var ma = y && y.ma; if (!cuaMinh(co, ma)) throw loi('DU_LIEU', 'Dòng ' + (i + 1) + ': cần chọn hàng mua.'); if (thay[ma]) throw loi('DU_LIEU', ma + ' bị chọn hai lần. Hãy gộp lại một dòng.'); thay[ma] = true; var sl = so(y.sl, 'Dòng ' + (i + 1) + ': số lượng', 0); if (!(sl >= 1e-6)) throw loi('DU_LIEU', 'Dòng ' + (i + 1) + ': số lượng phải lớn hơn 0.'); return ma + ' x ' + Number(sl.toFixed(6)); }).join('; ');
    var b = docBang('gtCT'), loc = function (y) { return y.SKU === d.sku; }, cu = gtCuoi(b, 'gtCT', loc, d.v), o = gtDuyetSan(nguoi, { 'Số': maTiep(b.dong, 'Số', 'CT-', 5), SKU: d.sku, 'Nguyên liệu': chu(chuoi), 'Tiền gia công': gc, 'Tiền khác': khac, 'Phút công': phut, 'Loại số': loai, 'Ghi chú': chu(cau(x.ghiChu, 300)) });
    gtThem(b, o, loc); ghiNhatKy(nguoi, cu ? 'Sửa công thức giá thành' : 'Thêm công thức giá thành', d.sku, cu ? cu['Số'] : '', o['Số'] + ', ' + o['Trạng thái']); SpreadsheetApp.flush(); return taiGiaThanh(nguoi);
  });
}
function duyetGiaThanh(nguoi, d) { // ds: [{ so, v }], duyệt hoặc trả lại nhiều dòng một lần. Một dòng đã đổi thì không làm dòng nào.
  can(nguoi, ['CEO']); if (!Array.isArray(d.ds) || !d.ds.length || d.ds.length > 500) throw loi('DU_LIEU', 'Chưa chọn mục nào.'); var tra = d.duyet !== true, lyDo = tra ? canLyDo(d.lyDo, 'trả lại') : '';
  return khoa(function () {
    var bang = { gtMua: docBang('gtMua'), gtCT: docBang('gtCT') }, luc = Utilities.formatDate(new Date(), MUI_GIO, 'yyyy-MM-dd HH:mm:ss'), da = {};
    var viec = d.ds.map(function (y) { var s = String(y && y.so || ''), t = s.indexOf('GM-') === 0 ? 'gtMua' : 'gtCT', x = bang[t].dong.filter(function (z) { return z['Số'] === s; })[0]; if (!x || da[s]) throw loi('KHONG_THAY', 'Có mục không còn trong danh sách. Hãy tải lại.'); da[s] = true; if (x['Trạng thái'] !== GT_CHO || phienBanDong(t, x) !== y.v) throw loi('DA_DOI', 'Mục ' + (x['Tên'] || x.SKU) + ' vừa thay đổi. Hãy tải lại rồi xem lại.'); return { b: bang[t], x: x }; });
    viec.forEach(function (y) { sua(y.b, y.x, { 'Trạng thái': tra ? GT_TRA : GT_DUNG, 'Người duyệt': chu(nguoi.email), 'Lúc duyệt': chu(luc), 'Lý do trả': chu(lyDo) }); });
    ghiNhatKy(nguoi, tra ? 'Trả lại giá thành' : 'Duyệt giá thành', viec.length + ' mục', '', Object.keys(da).join(', ') + (lyDo ? ': ' + lyDo : '')); SpreadsheetApp.flush(); return taiGiaThanh(nguoi);
  });
}
function luuMucGia(nguoi, d) {
  can(nguoi, ['CEO']); var x = d.giaTri || {}, moi = {}; Object.keys(GT_MUC).forEach(function (k) { if (!cuaMinh(x, k)) throw loi('DU_LIEU', 'Thiếu một mức. Hãy tải lại trang.'); moi[k] = String(x[k] == null ? '' : x[k]).trim() === '' ? '' : so(x[k], 'Một mức', 0); });
  if (moi.VAT_XK === '' || moi.VAT_XK > 100) throw loi('DU_LIEU', 'Phần VAT tính vào giá hàng xuất khẩu phải từ 0 đến 100%.');
  NHOM_SP.forEach(function (n) { if (gtSo(moi.CHI_PHI_CHUNG) + gtSo(moi['LAI_' + n]) >= 95) throw loi('DU_LIEU', 'Chi phí chung cộng lãi mong muốn phải dưới 95%.'); });
  return khoa(function () {
    var b = docBang('gtThietLap'), cu = gtMuc(), doi = Object.keys(GT_MUC).filter(function (k) { return moi[k] !== cu[k]; }); if (JSON.stringify(cu) !== JSON.stringify(d.cu)) throw loi('DA_DOI', 'Các mức vừa được sửa ở nơi khác. Hãy tải lại.');
    doi.forEach(function (k) { var o = b.dong.filter(function (y) { return y.Muc === k; })[0]; if (o) sua(b, o, { Gia_tri: moi[k] }); else themDong(b, { Muc: k, Gia_tri: moi[k] }); });
    if (doi.length) ghiNhatKy(nguoi, 'Đổi mức tính giá', doi.join(', '), doi.map(function (k) { return cu[k]; }).join(', '), doi.map(function (k) { return moi[k]; }).join(', ')); SpreadsheetApp.flush(); return taiGiaThanh(nguoi);
  });
}

/** CEO chạy một lần trong Apps Script, chạy lại không hỏng dữ liệu. Tạo file riêng, không chia sẻ cho ai. */
function caiDatGiaThanh() {
  var p = PropertiesService.getScriptProperties(); if (!p.getProperty('SHEET_GIA')) { var f = SpreadsheetApp.create('Pefso_Gia-thanh'); p.setProperty('SHEET_GIA', f.getId()); console.log('Đã tạo file mới: ' + f.getUrl()); }
  GT_TAB.forEach(themTab);
  var f2 = moFile('gtMua'), trong = f2.getSheets().filter(function (s) { return /^(Sheet1|Trang tính1)$/.test(s.getName()) && s.getLastRow() === 0; })[0]; if (trong) f2.deleteSheet(trong);
  var b = docBang('gtThietLap'), co = {}; b.dong.forEach(function (x) { co[x.Muc] = true; }); Object.keys(GT_MUC).forEach(function (k) { if (!co[k]) themDong(b, { Muc: k, Gia_tri: GT_MUC[k] }); });
  console.log('Cài đặt phần giá thành xong. Mở app, trang Giá thành, mục Các mức chung để điền.');
}
