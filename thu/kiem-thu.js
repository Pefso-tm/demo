// Chạy: node thu/kiem-thu.js. Kiểm tra Code.gs thật trên dữ liệu hư cấu.
require('./gia-lap-google.js'); const fs = require('fs'), path = require('path'), assert = require('assert');
const nay = new Date(Date.now() + 252e5).toISOString().slice(0, 10), tt = { SHEET_KH: 'kh', SHEET_SP: 'sp', SHEET_GD: 'gd', SHEET_KHSX: 'kx', SHEET_CH: 'ch', CLIENT_ID: 'app' };
const g = taoGoogle(duLieuThu(nay), tt), ten = Object.keys(g).filter(k => /[A-Z]\w+(App|Service|ities)$/.test(k));
const api = new Function(...ten, 'console', fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8') + ';return doPost')(...ten.map(k => g[k]), { error() {}, log() {} });
const goi = y => JSON.parse(api({ postData: { contents: JSON.stringify(y) } }).t);
const cred = (e, x) => JSON.stringify({ aud: 'app', iss: 'https://accounts.google.com', exp: Date.now() / 1000 + 999, email_verified: 'true', email: e, ...x });
const vao = e => { const r = goi({ action: 'dangNhap', credential: cred(e) }); assert(r.ok, r.loi); return (action, data) => goi({ action, data, token: r.data.token }); };
const tab = (f, t) => g.F[f].find(s => s.ten === t).d;
let n = 0; const T = (t, f) => { f(); n++; console.log('  đạt: ' + t); }, ma = (r, m) => assert.strictEqual(r.ok ? 'OK' : r.ma, m, r.loi);

T('từ chối đăng nhập sai ứng dụng, sai nguồn, hết hạn, chưa xác minh, người lạ, người đã ngừng', () => {
  [{ aud: 'khac' }, { iss: 'x' }, { exp: 1 }, { email_verified: 'false' }].forEach(x => ma(goi({ action: 'dangNhap', credential: cred('ceo@vidu.test', x) }), 'DANG_NHAP'));
  ma(goi({ action: 'dangNhap', credential: 'rac' }), 'DANG_NHAP'); ['la@x.y', 'nghi@vidu.test'].forEach(e => ma(goi({ action: 'dangNhap', credential: cred(e) }), 'KHONG_CO_QUYEN'));
  ma(goi({ action: 'taiDuLieu' }), 'HET_PHIEN'); ma(goi({ action: 'taiDuLieu', token: 'x'.repeat(80) }), 'HET_PHIEN');
});
const ceo = vao('ceo@vidu.test'), sales = vao('sales@vidu.test'), kt = vao('ketoan@vidu.test'), sx = vao('sanxuat@vidu.test');
ma(ceo('constructor'), 'KHONG_HO_TRO');
T('sản xuất không nhận giá, tổng tiền, email khách', () => { const t = JSON.stringify(sx('taiDuLieu').data); ['Đơn giá', 'Thành tiền', 'Tổng tiền', 'Điều khoản', '@example.com', 'Tiền tệ"'].forEach(k => assert(!t.includes(k), k)); });
T('không vai trò nào nhận mã nhà cung cấp, ghi chú nội bộ', () => [ceo, sales, kt, sx].forEach(u => { const t = JSON.stringify(u('taiDuLieu').data); assert(!/NCC-BI-MAT|GHI-CHU-NOI-BO/.test(t)); }));
const D = u => u('taiDuLieu').data, K = m => D(ceo).khach.find(k => k.Ma_KH === m), Đ = m => D(ceo).don.find(k => k['Số'] === m);
T('kế toán và sản xuất không sửa được khách, đơn', () => [kt, sx].forEach(u => { ma(u('luuKhach', { ma: 'KH-0001', v: K('KH-0001')._v, giaTri: { Ghi_chu: 'x' } }), 'KHONG_CO_QUYEN'); ma(u('luuDon', {}), 'KHONG_CO_QUYEN'); ma(u('luuKhachDong', {}), 'KHONG_CO_QUYEN'); }));
T('sửa khách, giữ nguyên cột công thức, từ chối bản cũ', () => {
  const v = K('KH-0001')._v, r = sales('luuKhach', { ma: 'KH-0001', v, giaTri: { Dien_thoai: '+84 912', Ghi_chu: '=IMPORTRANGE("x")', Trang_thai: 'PHA' } }); ma(r, 'OK');
  const d = tab('kh', 'Khach_hang')[1]; assert.strictEqual(d[8], '+84 912'); assert.strictEqual(d[16], '=IMPORTRANGE("x")'); assert.strictEqual(d[14], 'Đã mua');
  assert.strictEqual(r.data.khach._v, K('KH-0001')._v); ma(ceo('luuKhach', { ma: 'KH-0001', v, giaTri: { Ghi_chu: 'đè' } }), 'DA_DOI');
});
T('thêm khách: cấp mã tiếp, chặn trùng tên và email, có công thức', () => {
  ma(sales('luuKhach', { dongSP: 'Tre', giaTri: { Ten_cong_ty: 'example bakes, ltd' } }), 'TRUNG'); ma(sales('luuKhach', { dongSP: 'Tre', giaTri: { Ten_cong_ty: 'Moi', Email: 'KHACH3@example.com' } }), 'TRUNG');
  const r = sales('luuKhach', { dongSP: 'Tre', giaTri: { Ten_cong_ty: '1234', Email: 'a@b.co' } }); ma(r, 'OK'); assert.strictEqual(r.data.khach.Ma_KH, 'KH-0009'); assert.strictEqual(r.data.khach._v, K('KH-0009')._v);
  assert(tab('kh', 'Khach_hang')[9][14].includes('A10,')); assert.strictEqual(tab('kh', 'KH_theo_dong_hang')[9][3], 'Tre');
  const k = sales('luuKhachDong', { ma: 'KH-0009', dongSP: 'Tre', v: r.data.khachDong._v, giaTri: { Ngay_hen: '2027-01-05', Trang_thai: 'Mẫu' } }); ma(k, 'OK');
  ma(sales('luuKhachDong', { ma: 'KH-0009', dongSP: 'Tre', v: k.data.khachDong._v, giaTri: { Viec_tiep_theo: 'gọi' } }), 'OK'); ma(sales('luuKhachDong', { ma: 'KH-0009', dongSP: 'Tre', v: k.data.khachDong._v, giaTri: { Ngay_hen: '2027-02-31' } }), 'DU_LIEU');
});
const G = (x, dong, them) => ({ giaTri: { 'Mã KH': 'KH-0002', 'Tiền tệ': 'USD', ...x }, dong: dong || [{ SKU: 'BN-R185-01', 'Số lượng': 3, 'Đơn giá': 1.115 }], ...them });
let don;
T('tạo đơn: máy chủ tự tính tiền, bỏ qua tổng do trình duyệt gửi, chặn số liệu sai', () => {
  const r = sales('luuDon', G({ 'Phí vận chuyển': '10.5', 'Tổng tiền': 1, 'Ngày giao dự kiến': '2027-01-20' }, [{ SKU: 'BN-R185-01', 'Số lượng': 1850, 'Đơn giá': 2.35, 'Thành tiền': 1 }, { SKU: 'LN-R220-01', 'Số lượng': 100, 'Đơn giá': 0.45 }])); ma(r, 'OK'); don = r.data.don;
  assert.strictEqual(don['Tổng tiền'], 4403); assert.strictEqual(don['Số'], 'DBH-' + nay.slice(0, 4) + '-0007'); assert.strictEqual(don._v, Đ(don['Số'])._v); assert.strictEqual(don['Trạng thái'], 'Báo giá');
  [[{ SKU: 'LẠ', 'Số lượng': 1, 'Đơn giá': 1 }], [{ SKU: 'BN-R185-01', 'Số lượng': -1, 'Đơn giá': 1 }], [{ SKU: 'BN-R185-01', 'Số lượng': 1.5, 'Đơn giá': 1 }], [{ SKU: 'BN-R185-01', 'Số lượng': 1, 'Đơn giá': '' }], []].forEach(d => ma(sales('luuDon', G({}, d)), 'DU_LIEU'));
  ma(sales('luuDon', G({ 'Mã KH': 'KH-9999' })), 'DU_LIEU');
});
T('ngày đọc lại từ Sheet đúng ngày đã ghi; đơn vừa lưu duyệt giá được ngay, không phải tải lại', () => {
  const x = Đ(don['Số']); assert.strictEqual(x['Ngày'], nay); assert.strictEqual(x['Ngày giao dự kiến'], '2027-01-20'); assert.strictEqual(x['Ngày sửa'], nay);
  const r = sales('luuDon', G({ 'Ngày giao dự kiến': '2027-01-20' })); ma(r, 'OK'); const s = r.data.don['Số'], y = ceo('duyetGia', { ma: s, v: r.data.don._v }); ma(y, 'OK'); assert.strictEqual(y.data.don._v, Đ(s)._v); assert.strictEqual(Đ(s)['Ngày duyệt'], nay);
  tab('gd', 'Don-ban-hang').pop(); tab('gd', 'Don-ban-hang-dong').splice(-r.data.donDong.length);
});
T('sửa đơn: thay dòng hàng, không mất hay nhân đôi, không đụng đơn khác', () => {
  const kh = tab('gd', 'Don-ban-hang-dong').length; const r = sales('luuDon', G({}, null, { ma: don['Số'], v: don._v })); ma(r, 'OK'); assert.strictEqual(tab('gd', 'Don-ban-hang-dong').length, kh - 1);
  assert.strictEqual(D(ceo).donDong.filter(l => l['Số đơn'] === don['Số']).length, 1); assert.strictEqual(r.data.don._v, Đ(don['Số'])._v); ma(sales('luuDon', G({}, null, { ma: don['Số'], v: don._v })), 'DA_DOI'); don = r.data.don;
});
T('chuyển trạng thái đúng người, từng bước; đơn đã chốt thì khóa', () => {
  const ch = (u, sang) => { const r = u('chuyenTrangThai', { ma: don['Số'], v: Đ(don['Số'])._v, sang }); if (r.ok) don = r.data.don || don; return r; };
  ma(ch(sales, 'Đã chốt'), 'KHONG_CO_QUYEN'); ma(ch(ceo, 'Đang sản xuất'), 'DU_LIEU'); ma(ch(ceo, 'Đã chốt'), 'CHUA_DUYET');
  const dy = u => u('duyetGia', { ma: don['Số'], v: Đ(don['Số'])._v }); [sales, kt, sx].forEach(u => ma(dy(u), 'KHONG_CO_QUYEN')); const a = dy(ceo); ma(a, 'OK'); assert.strictEqual(a.data.don['Duyệt giá'], 'ceo@vidu.test'); assert.strictEqual(a.data.don['Ngày duyệt'], nay);
  ma(sales('luuDon', G({ 'Hiệu lực (ngày)': 45 }, null, { ma: don['Số'], v: Đ(don['Số'])._v })), 'OK'); assert.strictEqual(Đ(don['Số'])['Duyệt giá'], ''); assert.strictEqual(Đ(don['Số'])['Hiệu lực (ngày)'], 45); ma(ch(ceo, 'Đã chốt'), 'CHUA_DUYET'); ma(sales('duyetGia', { ma: don['Số'], v: a.data.don._v }), 'KHONG_CO_QUYEN'); ma(ceo('duyetGia', { ma: don['Số'], v: a.data.don._v }), 'DA_DOI'); ma(dy(ceo), 'OK');
  ma(sales('luuDon', G({ 'Hiệu lực (ngày)': 0 })), 'DU_LIEU'); assert(!JSON.stringify(sx('taiDuLieu').data.don).includes('Duyệt giá')); ma(ch(sales, 'Đã chốt'), 'KHONG_CO_QUYEN'); ma(ch(ceo, 'Đã chốt'), 'OK'); ma(sales('luuDon', G({}, null, { ma: don['Số'], v: Đ(don['Số'])._v })), 'DA_CHOT');
  ma(ch(kt, 'Đang sản xuất'), 'KHONG_CO_QUYEN'); ma(ch(sx, 'Đang sản xuất'), 'CHUA_COC'); ma(ceo('duyetNgoaiLe', { ma: don['Số'], v: Đ(don['Số'])._v, viec: 'sx', lyDo: 'Khách quen' }), 'OK'); const r = ch(sx, 'Đang sản xuất'); ma(r, 'OK'); assert(!('Tổng tiền' in r.data.don)); ma(ch(sx, 'Đã chốt'), 'KHONG_CO_QUYEN'); ma(ch(sx, 'Đã đóng gói'), 'OK'); ma(ch(sales, 'Đã xuất giao'), 'KHONG_CO_QUYEN'); ma(ch(kt, 'Đã xuất giao'), 'KHONG_CO_QUYEN'); ma(ch(sx, 'Đã xuất giao'), 'OK'); ma(ch(sales, 'Đã thu tiền'), 'KHONG_CO_QUYEN'); ma(ch(kt, 'Đã thu tiền'), 'CHUA_THU_DU'); ma(kt('ghiThu', { ma: don['Số'], v: D(kt).thu[don['Số']].v, ngay: nay, soTien: D(kt).thu[don['Số']].con, tyGia: 25000 }), 'OK'); ma(ch(kt, 'Đã thu tiền'), 'OK');
});
T('thêm sản phẩm: ghi đúng cột, luôn là Draft, chép công thức QA, chặn trùng và mã sai, đúng vai trò', () => {
  const g0 = { SKU: 'bn-r240-01', Category: 'Banneton', Subcategory: 'Basket', 'Product Name': 'Round banneton', Dimensions: 'Ø24 × H8 cm', Unit: 'piece', Shape: 'Round', Status: 'Active', 'Internal notes': 'PHA' };
  [kt, sx].forEach(u => ma(u('luuSanPham', { giaTri: g0 }), 'KHONG_CO_QUYEN')); const r = sales('luuSanPham', { giaTri: g0 }); ma(r, 'OK'); assert.strictEqual(r.data.sanPham.SKU, 'BN-R240-01');
  const t = tab('sp', 'Product Master'), d = t[t.length - 1], c = x => d[t[0].indexOf(x)]; assert.strictEqual(c('Status'), 'Draft'); assert.strictEqual(c('Internal notes'), 'Thêm từ app, chờ duyệt.'); assert(c('QA • kiểm tra').startsWith('=')); assert.strictEqual(c('Supplier SKU • mã NCC / mã cũ'), '');
  assert.deepStrictEqual(D(ceo).sanPham.find(s => s.SKU === 'BN-R240-01'), r.data.sanPham);
  const l = sales('luuSanPham', { giaTri: g0 }); ma(l, 'TRUNG'); assert.strictEqual(l.trung, 'BN-R240-01'); ma(sales('luuSanPham', { giaTri: { ...g0, SKU: 'BN-R240-02' } }), 'TRUNG');
  ['R240', 'PF-BN-R240', 'BN-R240-1'].forEach(x => ma(sales('luuSanPham', { giaTri: { ...g0, SKU: x, Dimensions: '1' } }), 'DU_LIEU')); ma(sales('luuSanPham', { giaTri: { ...g0, SKU: 'BN-R250-01', Dimensions: '' } }), 'DU_LIEU');
  ma(sales('luuSanPham', { giaTri: { ...g0, SKU: 'BN-DR300-01', Category: 'Rattan', Dimensions: 'Ø3 × 300 mm' } }), 'DU_LIEU'); ma(sales('luuSanPham', { giaTri: { ...g0, SKU: 'RT-DR300-01', Category: 'Rattan', Dimensions: 'Ø3 × 300 mm' } }), 'OK');
  ma(sales('luuDon', G({}, [{ SKU: 'BN-R240-01', 'Số lượng': 10, 'Đơn giá': 2 }])), 'OK');
});
T('túi PVC: mã PV đúng dòng PVC, khách quan tâm Túi PVC', () => {
  const p = { SKU: 'PV-TB300-01', Category: 'PVC', Subcategory: 'Tote bag', 'Product Name': 'PVC tote bag', Dimensions: '30 × 25 cm', Unit: 'piece' };
  [kt, sx].forEach(u => ma(u('luuSanPham', { giaTri: p }), 'KHONG_CO_QUYEN')); ma(sales('luuSanPham', { giaTri: { ...p, SKU: 'BN-TB300-01' } }), 'DU_LIEU'); ma(sales('luuSanPham', { giaTri: { ...p, Category: 'Rattan' } }), 'DU_LIEU'); ma(sales('luuSanPham', { giaTri: p }), 'OK');
  const dm = D(ceo).danhMuc; assert(dm.nhomSP.includes('PVC')); assert.deepStrictEqual(dm.dauMa.PVC, ['PV']); ma(sales('luuKhach', { dongSP: 'Túi PVC', giaTri: { Ten_cong_ty: 'Khách túi thử' } }), 'OK');
  ma(sales('luuDon', G({}, [{ SKU: 'PV-TB300-01', 'Số lượng': 10, 'Đơn giá': 1 }])), 'OK');
});
const V = m => Đ(m)._v, qua = (m, ...b) => b.forEach(sang => { if (sang === 'Đã chốt') ma(ceo('duyetGia', { ma: m, v: V(m) }), 'OK'); if (sang === 'Đang sản xuất' && !D(ceo).thu[m].choSX) ma(ceo('duyetNgoaiLe', { ma: m, v: V(m), viec: 'sx', lyDo: 'Khách quen' }), 'OK'); ma(ceo('chuyenTrangThai', { ma: m, v: V(m), sang }), 'OK'); });
const taoDon = (them, dong) => { const r = sales('luuDon', G(them || {}, dong)); ma(r, 'OK'); return r.data.don['Số']; };
const hang = m => tab('gd', 'Don-ban-hang').find(r => r[0] === m), o = (m, c) => hang(m)[tab('gd', 'Don-ban-hang')[0].indexOf(c)], lui = k => new Date(Date.parse(nay + 'T00:00:00+07:00') - k * 864e5);
T('số PO: CEO và Sales sửa được cả khi đã chốt, không mất duyệt giá, không thành công thức', () => {
  const m = taoDon({ 'PO khách': '00123' }), po = (u, x, v) => u('luuPO', { ma: m, v: v || V(m), po: x }); assert.strictEqual(o(m, 'PO khách'), '00123');
  ma(sales('luuDon', G({}, null, { ma: m, v: V(m) })), 'OK'); assert.strictEqual(Đ(m)['PO khách'], '00123'); // app cũ không gửi PO: giữ nguyên
  qua(m, 'Đã chốt'); [kt, sx].forEach(u => ma(po(u, 'x'), 'KHONG_CO_QUYEN')); const cu = V(m), r = po(sales, '=1+1'); ma(r, 'OK'); assert.strictEqual(o(m, 'PO khách'), '=1+1'); assert.strictEqual(r.data.don._v, V(m)); assert(Đ(m)['Duyệt giá']);
  ma(po(ceo, 'y', cu), 'DA_DOI'); ma(ceo('luuPO', { ma: m, po: 'y' }), 'DA_DOI'); ma(po(ceo, 'x'.repeat(101)), 'DU_LIEU'); assert.strictEqual(D(sx).don.find(x => x['Số'] === m)['PO khách'], '=1+1'); assert.strictEqual(D(kt).don.find(x => x['Số'] === m)['PO khách'], '=1+1');
});
T('báo giá hết hiệu lực: không chốt được, ngày cuối vẫn chốt được, duyệt lại thì chốt được', () => {
  const m = taoDon({ 'Hiệu lực (ngày)': 10 }), chot = () => ceo('chuyenTrangThai', { ma: m, v: V(m), sang: 'Đã chốt' }), dat = k => { hang(m)[tab('gd', 'Don-ban-hang')[0].indexOf('Ngày duyệt')] = lui(k); };
  ma(ceo('duyetGia', { ma: m, v: V(m) }), 'OK'); dat(11); ma(chot(), 'HET_HIEU_LUC'); assert.strictEqual(Đ(m)['Trạng thái'], 'Báo giá'); [sales, kt, sx].forEach(u => ma(u('duyetGia', { ma: m, v: V(m) }), 'KHONG_CO_QUYEN')); ma(ceo('duyetGia', { ma: m, v: V(m) }), 'OK'); ma(chot(), 'OK');
  ma(ceo('chuyenTrangThai', { ma: m, v: V(m), sang: 'Báo giá' }), 'OK'); dat(10); ma(chot(), 'OK');
  qua(m, 'Đang sản xuất'); dat(50); ma(ceo('chuyenTrangThai', { ma: m, v: V(m), sang: 'Đã chốt' }), 'OK'); // lùi bước không bị chặn vì hết hiệu lực
});
T('hủy đơn: đúng người, có lý do, giữ dữ liệu, khóa mọi thao tác, CEO khôi phục được', () => {
  const huy = (u, m, lyDo = 'Khách đổi ý', v) => u('huyDon', { ma: m, v: v || V(m), lyDo }), a = taoDon(), b = taoDon();
  [kt, sx].forEach(u => ma(huy(u, a), 'KHONG_CO_QUYEN')); [undefined, null, '', '  ', 'x'].forEach(l => ma(sales('huyDon', { ma: a, v: V(a), lyDo: l }), 'DU_LIEU')); ma(ceo('huyDon', { ma: a, lyDo: 'thiếu bản' }), 'DA_DOI');
  const so = tab('gd', 'Don-ban-hang').length, dg = tab('gd', 'Don-ban-hang-dong').length, tong = Đ(a)['Tổng tiền']; ma(huy(sales, a, '=xấu'), 'OK'); assert.strictEqual(tab('gd', 'Don-ban-hang').length, so); assert.strictEqual(tab('gd', 'Don-ban-hang-dong').length, dg);
  assert.deepStrictEqual(['Trạng thái', 'Ngày hủy', 'Người hủy', 'Lý do hủy', 'Tổng tiền'].map(c => Đ(a)[c]), ['Báo giá', nay, 'sales@vidu.test', '=xấu', tong]);
  const x = D(sx).don.find(y => y['Số'] === a); assert.strictEqual(x['Ngày hủy'], nay); assert(!('Lý do hủy' in x)); assert(!JSON.stringify(D(sx)).includes('=xấu')); assert.strictEqual(D(kt).don.find(y => y['Số'] === a)['Lý do hủy'], '=xấu');
  ma(huy(ceo, a), 'DA_HUY'); ma(ceo('duyetGia', { ma: a, v: V(a) }), 'DA_HUY'); ma(ceo('chuyenTrangThai', { ma: a, v: V(a), sang: 'Đã chốt' }), 'DA_HUY'); ma(ceo('luuPO', { ma: a, v: V(a), po: 'x' }), 'DA_HUY'); ma(sales('luuDon', G({}, null, { ma: a, v: V(a) })), 'DA_HUY'); ma(ceo('luuDot', { ma: a, dot: 1, ngay: nay, dong: [{ dong: 1, sl: 1 }] }), 'DA_HUY');
  qua(b, 'Đã chốt'); ma(huy(sales, b), 'KHONG_CO_QUYEN'); ma(huy(ceo, b), 'OK'); [sales, kt, sx].forEach(u => ma(u('khoiPhucDon', { ma: b, v: V(b) }), 'KHONG_CO_QUYEN')); ma(ceo('khoiPhucDon', { ma: b, v: V(b) }), 'OK'); assert.deepStrictEqual(['Trạng thái', 'Ngày hủy', 'Lý do hủy'].map(c => Đ(b)[c]), ['Đã chốt', '', '']); ma(ceo('khoiPhucDon', { ma: b, v: V(b) }), 'DU_LIEU');
  const nk = tab('ch', 'Nhat_ky'); assert(nk.some(r => r[2] === 'Hủy đơn' && r[3] === b && r[4] === 'Đã chốt' && r[5] === 'Khách đổi ý')); assert(nk.some(r => r[2] === 'Khôi phục đơn' && r[4].includes('Khách đổi ý')));
  qua(b, 'Đang sản xuất', 'Đã đóng gói', 'Đã xuất giao'); ma(huy(ceo, b), 'DA_GIAO');
});
T('đợt giao: đặt, sửa, bỏ, ghi giao thật; đúng người, đúng bước, chống ghi đè, không chạm cột công thức', () => {
  const L2 = [{ SKU: 'BN-R185-01', 'Số lượng': 100, 'Đơn giá': 1 }, { SKU: 'BN-R220-01', 'Số lượng': 50, 'Đơn giá': 2 }], m = taoDon({}, L2), gh = () => D(ceo).giaoHang.filter(r => r['Số đơn'] === m).sort((a, b) => a['Đợt'] - b['Đợt'] || a['Dòng'] - b['Dòng']), v = d => gh().filter(r => r['Đợt'] === d).map(r => r._v).join(',');
  const dat = (u, dot, sl, them) => u('luuDot', { ma: m, dot, ngay: nay, dong: sl.map((x, i) => ({ dong: i + 1, sl: x })), ...them }), giao = (u, dot, sl, them) => u('ghiGiao', { ma: m, dot, v: v(dot), ngay: nay, chungTu: '=CT', dong: sl.map((x, i) => ({ dong: i + 1, sl: x })), ...them });
  ma(dat(ceo, 1, [1, 1]), 'DU_LIEU'); qua(m, 'Đã chốt'); ma(dat(kt, 1, [1, 1]), 'KHONG_CO_QUYEN'); ma(dat(sales, 2, [60, 0]), 'DA_DOI');
  [[0, 0], [-1, 1], [1.5, 1], ['', 1], [1, 1, 1]].forEach(x => ma(dat(sales, 1, x), 'DU_LIEU')); ma(dat(sales, 1, [1, 1], { ngay: '' }), 'DU_LIEU'); ma(dat(sales, 1, [], { dong: [{ dong: 1, sl: 1 }, { dong: 1, sl: 2 }] }), 'DU_LIEU');
  const t0 = tab('kx', 'Giao-hang').length, r = dat(sales, 1, [60, 0], { ghiChu: '+gấp' }); ma(r, 'OK'); assert.strictEqual(tab('kx', 'Giao-hang').length, t0 + 1); assert.deepStrictEqual(r.data.giaoHang, gh()); assert.strictEqual(gh()[0]['Ghi chú'], '+gấp');
  ma(dat(sx, 1, [1, 1]), 'DA_DOI'); const cu = v(1); ma(dat(sx, 1, [60, 20], { v: cu }), 'OK'); ma(dat(ceo, 1, [5, 5], { v: cu }), 'DA_DOI'); ma(dat(ceo, 1, [], { v: v(1), dong: [{ dong: 1, sl: 5 }] }), 'DU_LIEU'); assert.deepStrictEqual(gh().map(r => r['SL dự kiến']), [60, 20]); // bị từ chối thì không ghi gì
  ma(dat(ceo, 2, [40, 30]), 'OK'); ma(dat(ceo, 3, [1, 0]), 'OK'); ma(kt('boDot', { ma: m, dot: 3, v: v(3) }), 'KHONG_CO_QUYEN'); ma(sales('boDot', { ma: m, dot: 3, v: 'cũ' }), 'DA_DOI'); const b = sales('boDot', { ma: m, dot: 3, v: v(3) }); ma(b, 'OK'); assert.deepStrictEqual(b.data.giaoHang, gh()); assert.strictEqual(gh().length, 4);
  [sales, kt].forEach(u => ma(giao(u, 1, [60, 20]), 'KHONG_CO_QUYEN')); const mai = new Date(Date.parse(nay) + 864e5).toISOString().slice(0, 10); [{ ngay: mai }, { ngay: '' }, { dong: [{ dong: 1, sl: 5 }] }, { dong: [{ dong: 1, sl: 0 }, { dong: 2, sl: 0 }] }].forEach(x => ma(giao(sx, 1, [60, 20], x), 'DU_LIEU')); ma(giao(sx, 1, [0, 0], { ngay: '' }), 'DU_LIEU');
  const g1 = giao(sx, 1, [60, 15]); ma(g1, 'OK'); assert.deepStrictEqual(g1.data.giaoHang, gh()); assert.deepStrictEqual([gh()[1]['SL giao thật'], gh()[1]['Ngày giao thật'], gh()[1]['Số chứng từ']], [15, nay, '=CT']); assert.strictEqual(D(sx).giaoHang.length, D(ceo).giaoHang.length);
  ma(giao(ceo, 1, [1, 1], { v: cu }), 'DA_DOI'); ma(dat(ceo, 1, [1, 1], { v: v(1) }), 'DA_GIAO'); ma(ceo('boDot', { ma: m, dot: 1, v: v(1) }), 'DA_GIAO'); ma(ceo('huyDon', { ma: m, v: V(m), lyDo: 'thử hủy' }), 'DA_GIAO'); ma(ceo('chuyenTrangThai', { ma: m, v: V(m), sang: 'Báo giá' }), 'CO_DOT_GIAO');
  qua(m, 'Đang sản xuất', 'Đã đóng gói'); const xg = (u, them) => u('chuyenTrangThai', { ma: m, v: V(m), sang: 'Đã xuất giao', ...them }); const th = xg(sx); ma(th, 'CHUA_GIAO_DU'); assert(th.loi.includes('BN-R185-01 còn 40') && th.loi.includes('BN-R220-01 còn 35')); ma(xg(ceo), 'CHUA_GIAO_DU'); ma(xg(sx, { nhanThieu: true }), 'CHUA_GIAO_DU'); ma(xg(sales), 'KHONG_CO_QUYEN');
  ma(giao(ceo, 2, [40, 30]), 'OK'); ma(xg(sx), 'CHUA_GIAO_DU'); ma(giao(sx, 2, [0, 0], { ngay: '' }), 'OK'); assert.strictEqual(gh()[2]['Ngày giao thật'], ''); ma(giao(sx, 2, [40, 35]), 'OK'); ma(xg(sx), 'OK'); ma(giao(sx, 2, [1, 1]), 'DU_LIEU'); ma(dat(ceo, 3, [1, 1]), 'DU_LIEU');
  const n = taoDon({}, L2); qua(n, 'Đã chốt'); ma(ceo('luuDot', { ma: n, dot: 1, ngay: nay, dong: [{ dong: 1, sl: 10 }] }), 'OK'); qua(n, 'Đang sản xuất', 'Đã đóng gói'); ma(ceo('chuyenTrangThai', { ma: n, v: V(n), sang: 'Đã xuất giao', nhanThieu: true }), 'OK'); assert(tab('ch', 'Nhat_ky').some(r => r[3] === n && String(r[5]).includes('khách nhận thiếu')));
});
T('đợt giao vẫn ghi đúng chỗ khi cột công thức làm trang tính dài ra', () => {
  const t = tab('kx', 'Giao-hang'), n0 = t.length; for (let i = 0; i < 5; i++) t.push(['', '', '', '', '', '', '', '', '', '', '', '', '', '']); const m = taoDon(); qua(m, 'Đã chốt'); ma(sx('luuDot', { ma: m, dot: 1, ngay: nay, dong: [{ dong: 1, sl: 3 }] }), 'OK'); assert.strictEqual(t[n0][0], m); assert.strictEqual(t.length, n0 + 5);
});
const thu = m => D(ceo).thu[m], ghi = (u, m, soTien, them) => u('ghiThu', { ma: m, v: (thu(m) || {}).v, ngay: nay, soTien, phi: '', tyGia: 25000, ...them }), sang = (u, m, s) => u('chuyenTrangThai', { ma: m, v: V(m), sang: s }), L1000 = [{ SKU: 'BN-R185-01', 'Số lượng': 100, 'Đơn giá': 10 }];
const ngoaiLe = (u, m, viec, lyDo = 'Khách quen lâu năm') => u('duyetNgoaiLe', { ma: m, v: V(m), viec, lyDo });
T('tiền cọc: chưa đủ thì chưa sản xuất; phí ngân hàng tính là khách đã trả; chỉ CEO duyệt ngoại lệ', () => {
  const m = taoDon({ 'Tỷ lệ đặt cọc (%)': 30, 'Ngày giao dự kiến': '2030-03-01' }, L1000); assert.strictEqual(thu(m), undefined); ma(ghi(kt, m, 10), 'DU_LIEU'); qua(m, 'Đã chốt');
  assert.strictEqual(Đ(m)['Cách thu còn lại'], 'Khi hàng lên tàu'); assert.strictEqual(Đ(m)['Hạn đặt cọc'], new Date(Date.parse(nay) + 7 * 864e5).toISOString().slice(0, 10)); assert.deepStrictEqual([thu(m).coc, thu(m).da, thu(m).con, thu(m).hanCon, thu(m).choSX, thu(m).choGiao], [300, 0, 1000, '2030-03-01', false, true]);
  [ceo, sx].forEach(u => ma(sang(u, m, 'Đang sản xuất'), 'CHUA_COC')); [sales, sx].forEach(u => { ma(ghi(u, m, 300), 'KHONG_CO_QUYEN'); ma(ngoaiLe(u, m, 'sx'), 'KHONG_CO_QUYEN'); ma(u('luuHanThu', { ma: m, v: V(m) }), 'KHONG_CO_QUYEN'); ma(u('huyThu', { so: 'x' }), 'KHONG_CO_QUYEN'); }); ma(ngoaiLe(kt, m, 'sx'), 'KHONG_CO_QUYEN');
  const mai = new Date(Date.parse(nay) + 864e5).toISOString().slice(0, 10); [[0], [-5], [''], ['abc'], [5, { tyGia: '' }], [5, { tyGia: 0 }], [5, { phi: -1 }], [5, { ngay: mai }], [5, { ngay: '' }]].forEach(x => ma(ghi(kt, m, ...x), 'DU_LIEU'));
  const cu = thu(m).v, a = ghi(kt, m, 270, { phi: 10, chungTu: '=CT', ghiChu: '+x' }); ma(a, 'OK'); assert.strictEqual(a.data.phieu, 'PT-' + nay.slice(0, 4) + '-' + String(tab('gd', 'Thu-tien').length - 1).padStart(4, '0')); assert.deepStrictEqual(a.data.thu[m], thu(m)); assert.strictEqual(a.data.thuTien[0]['Thành tiền VND'], 6750000); assert.strictEqual(a.data.thuTien[0]['Số chứng từ'], '=CT');
  ma(sang(sx, m, 'Đang sản xuất'), 'CHUA_COC'); ma(ghi(kt, m, 20, { v: cu }), 'DA_DOI'); ma(ghi(ceo, m, 20), 'OK'); assert.strictEqual(thu(m).da, 300); ma(sang(sx, m, 'Đang sản xuất'), 'OK');
  const c0 = JSON.stringify(D(sx)); assert.deepStrictEqual(D(sx).thu[m], { choSX: true, choGiao: true }); assert.deepStrictEqual(D(sx).thuTien, []); assert(!/PT-\d{4}|Tỷ giá|Hạn đặt cọc|Cho thu thiếu|Cho sản xuất khi/.test(c0)); assert.deepStrictEqual(sang(ceo, m, 'Đã chốt').ok, true); const z = sang(sx, m, 'Đang sản xuất'); assert.deepStrictEqual(z.data.thu[m], { choSX: true, choGiao: true });
  const k = taoDon({}, L1000); qua(k, 'Đã chốt'); assert.strictEqual(Đ(k)['Hạn đặt cọc'], ''); ma(sang(sx, k, 'Đang sản xuất'), 'CHUA_COC'); ['', 'x'].forEach(l => ma(ngoaiLe(ceo, k, 'sx', l), 'DU_LIEU')); ma(ngoaiLe(ceo, k, 'constructor'), 'DU_LIEU'); ma(ngoaiLe(ceo, k, 'thu'), 'DU_LIEU'); ma(ceo('duyetNgoaiLe', { ma: k, viec: 'sx', lyDo: 'thiếu bản' }), 'DA_DOI'); ma(ngoaiLe(ceo, k, 'sx', '=xấu'), 'OK'); assert(Đ(k)['Cho sản xuất khi chưa đủ cọc'].startsWith('=xấu (ceo@vidu.test')); ma(sang(sx, k, 'Đang sản xuất'), 'OK');
  ma(sang(ceo, k, 'Đã chốt'), 'OK'); ma(sang(ceo, k, 'Báo giá'), 'OK'); assert.strictEqual(Đ(k)['Cho sản xuất khi chưa đủ cọc'], ''); // sửa giá lại thì ngoại lệ cũ hết giá trị
});
T('hàng lên tàu: giao không cần trả đủ, hạn thu là ngày xuất giao; thiếu tiền thì không sang Đã thu tiền', () => {
  const m = taoDon({ 'Tỷ lệ đặt cọc (%)': 30, 'Ngày giao dự kiến': '2030-03-01' }, L1000); qua(m, 'Đã chốt'); ma(ghi(kt, m, 300), 'OK'); qua(m, 'Đang sản xuất', 'Đã đóng gói'); ma(sang(sx, m, 'Đã xuất giao'), 'OK'); assert.strictEqual(thu(m).hanCon, nay);
  ma(kt('luuHanThu', { ma: m, v: V(m), hanCoc: '', hanCon: '2030-02-31' }), 'DU_LIEU'); ma(kt('luuHanThu', { ma: m, hanCon: '2030-04-01' }), 'DA_DOI'); ma(kt('luuHanThu', { ma: m, v: V(m), hanCoc: '', hanCon: '2030-04-01' }), 'OK'); assert.strictEqual(thu(m).hanCon, '2030-04-01');
  ma(sang(kt, m, 'Đã thu tiền'), 'CHUA_THU_DU'); ma(ghi(kt, m, 690), 'OK'); const e = sang(kt, m, 'Đã thu tiền'); ma(e, 'CHUA_THU_DU'); assert(e.loi.includes('10 USD')); ma(ghi(kt, m, 11), 'THU_THUA'); ma(ngoaiLe(ceo, m, 'thu', 'Phí ngân hàng nước ngoài'), 'OK'); ma(sang(kt, m, 'Đã thu tiền'), 'OK'); ma(ghi(kt, m, 1), 'DU_LIEU');
  const p = D(kt).thuTien.filter(x => x['Số đơn'] === m)[1], huy = (u, them) => u('huyThu', { so: p['Số phiếu'], v: p._v, lyDo: 'Ghi nhầm đơn', ...them }); ma(huy(kt), 'DU_LIEU'); ma(sang(ceo, m, 'Đã xuất giao'), 'OK'); ma(huy(kt, { lyDo: '' }), 'DU_LIEU'); ma(huy(kt, { v: 'cũ' }), 'DA_DOI'); const so = tab('gd', 'Thu-tien').length; ma(huy(kt), 'OK'); assert.strictEqual(tab('gd', 'Thu-tien').length, so); assert.strictEqual(thu(m).da, 300); ma(huy(kt), 'DA_DOI'); ma(ghi(kt, m, 701, { nhanThua: true }), 'OK'); assert.strictEqual(thu(m).con, -1);
});
T('khách trong nước: trả đủ mới được giao, CEO duyệt ngoại lệ; hủy đơn đã nhận tiền phải xác nhận', () => {
  const k = sales('luuKhach', { dongSP: 'Túi PVC', giaTri: { Ten_cong_ty: 'Khách trong nước thử', Thi_truong: 'Việt Nam' } }).data.khach.Ma_KH, L = [{ SKU: 'PV-TB300-01', 'Số lượng': 10, 'Đơn giá': 50000 }], x = { 'Mã KH': k, 'Tiền tệ': 'VND', 'Tỷ lệ đặt cọc (%)': 50 };
  ma(sales('luuDon', G({ ...x, 'Cách thu còn lại': 'Lúc nào cũng được' }, L)), 'DU_LIEU'); const m = taoDon(x, L); assert.strictEqual(Đ(m)['Cách thu còn lại'], 'Trước khi giao'); qua(m, 'Đã chốt'); ma(ghi(kt, m, 250000, { tyGia: '' }), 'OK'); qua(m, 'Đang sản xuất', 'Đã đóng gói');
  assert.deepStrictEqual(D(sx).thu[m], { choSX: true, choGiao: false }); [sx, ceo].forEach(u => ma(sang(u, m, 'Đã xuất giao'), 'CHUA_TRA_DU')); ma(sx('luuDot', { ma: m, dot: 1, ngay: nay, dong: [{ dong: 1, sl: 10 }] }), 'OK');
  const giao = () => sx('ghiGiao', { ma: m, dot: 1, v: D(sx).giaoHang.filter(r => r['Số đơn'] === m).map(r => r._v).join(','), ngay: nay, dong: [{ dong: 1, sl: 10 }] }); const e = giao(); ma(e, 'CHUA_TRA_DU'); assert(!/\d/.test(e.loi)); ma(ngoaiLe(sales, m, 'giao'), 'KHONG_CO_QUYEN'); ma(ngoaiLe(ceo, m, 'giao'), 'OK'); ma(giao(), 'OK'); ma(sang(sx, m, 'Đã xuất giao'), 'OK'); ma(sang(kt, m, 'Đã thu tiền'), 'CHUA_THU_DU');
  const n = taoDon(x, L); qua(n, 'Đã chốt'); ma(ghi(kt, n, 500000), 'OK'); assert.strictEqual(thu(n).choGiao, true); const h = t => ceo('huyDon', { ma: n, v: V(n), lyDo: 'Khách đổi ý', ...t }); const f = h(); ma(f, 'CO_TIEN'); assert(f.loi.includes('500000 VND')); assert.strictEqual(Đ(n)['Ngày hủy'], ''); ma(h({ bietTien: true }), 'OK'); assert.strictEqual(thu(n), undefined); ma(ghi(kt, n, 1), 'DA_HUY');
});
T('bảng kế hoạch: chốt thì thêm, đổi PO và hủy thì cập nhật, về Báo giá thì bỏ; không có giá, không chạm cột công thức', () => {
  const ke = tab('kx', 'Ke-hoach'), c = x => ke[0].indexOf(x), cua = m => ke.filter(r => r[0] === m), n0 = ke.length; ke.push([], []); // công thức làm trang tính dài ra
  const m = taoDon({ 'PO khách': '0012', 'Ngày giao dự kiến': '2030-03-01' }, [{ SKU: 'BN-R185-01', 'Số lượng': 7, 'Đơn giá': 1234.5 }, { SKU: 'PV-TB300-01', 'Số lượng': 9, 'Đơn giá': 2 }]); assert.strictEqual(cua(m).length, 0); qua(m, 'Đã chốt');
  assert.strictEqual(ke[n0][0], m); assert.deepStrictEqual(cua(m).map(r => ['Dòng', 'PO khách', 'Mã KH', 'Khách hàng', 'SKU', 'Quy cách', 'SL đặt', 'ĐVT'].map(x => r[c(x)])), [[1, '0012', 'KH-0002', 'Example Bakes Ltd', 'BN-R185-01', 'Ø18.5 × H8 cm', 7, 'cái'], [2, '0012', 'KH-0002', 'Example Bakes Ltd', 'PV-TB300-01', '30 × 25 cm', 9, 'cái']]); assert(!JSON.stringify(cua(m)).includes('1234'));
  ma(sales('luuPO', { ma: m, v: V(m), po: '=PO' }), 'OK'); assert(cua(m).every(r => r[c('PO khách')] === '=PO')); ma(ceo('huyDon', { ma: m, v: V(m), lyDo: 'thử hủy' }), 'OK'); assert(cua(m).every(r => r[c('Tình trạng')] === 'Đã hủy')); ma(ceo('khoiPhucDon', { ma: m, v: V(m) }), 'OK'); assert(cua(m).every(r => !r[c('Tình trạng')]));
  const khac = ke.filter(r => r[0] && r[0] !== m).length; ma(sang(ceo, m, 'Báo giá'), 'OK'); assert.strictEqual(cua(m).length, 0); assert.strictEqual(ke.filter(r => r[0]).length - 1, khac - 1); qua(m, 'Đã chốt'); assert.strictEqual(cua(m).length, 2);
});
T('phân khách: Sales chỉ thấy và chỉ sửa khách, đơn, tiền của mình; CEO giao khách; trùng khách không lộ tên', () => {
  const s2 = vao('sales2@vidu.test'), d2 = D(s2), kd = () => K('KH-0002'); assert.deepStrictEqual(d2.khach.map(k => k.Ma_KH), ['KH-0007']); ['don', 'donDong', 'giaoHang', 'thuTien'].forEach(t => assert.deepStrictEqual(d2[t], [], t)); assert.deepStrictEqual(d2.thu, {}); assert.deepStrictEqual(d2.khachDong.map(k => k.Ma_KH), ['KH-0007']);
  const lo = JSON.stringify(d2); ['Example Bakes', 'khach2@example.com', 'KH-0002', 'DBH-', 'PT-', 'sales@vidu.test'].forEach(x => assert(!lo.includes(x), x)); assert(!D(sales).khach.some(k => ['KH-0006', 'KH-0007'].includes(k.Ma_KH))); assert.strictEqual(D(kt).khach.length, D(ceo).khach.length); assert(d2.danhMuc.thiTruong.includes('Anh')); assert(!('nhanVien' in D(sx)));
  const m = taoDon({}, L1000), dot = { ma: m, dot: 1, ngay: nay, dong: [{ dong: 1, sl: 1 }] }; // đơn của KH-0002, thuộc sales
  [['luuKhach', { ma: 'KH-0002', v: kd()._v, giaTri: { Ghi_chu: 'x' } }], ['luuKhachDong', { ma: 'KH-0002', dongSP: 'Tre', giaTri: {} }], ['luuDon', G({}, null, { ma: m, v: V(m) })], ['luuDon', G({ 'Mã KH': 'KH-0007' }, null, { ma: m, v: V(m) })], ['luuPO', { ma: m, v: V(m), po: 'x' }], ['huyDon', { ma: m, v: V(m), lyDo: 'phá đơn' }], ['luuDot', dot], ['boDot', dot], ['luuKhach', { ma: ['KH-0002'], v: kd()._v, giaTri: {} }]].forEach(([v, d]) => ma(s2(v, d), 'KHONG_THAY')); ma(s2('luuDon', G({})), 'DU_LIEU'); ma(s2('luuDon', G({ 'Mã KH': 'KH-0006' })), 'DU_LIEU');
  const tr = s2('luuKhach', { dongSP: 'Tre', giaTri: { Ten_cong_ty: 'Khác hẳn', Email: 'khach2@example.com' } }); ma(tr, 'TRUNG'); assert(!tr.trung && !/KH-|Example/.test(tr.loi));
  const moi = s2('luuKhach', { dongSP: 'Tre', giaTri: { Ten_cong_ty: 'Khách của hai', Nguoi_phu_trach: 'sales@vidu.test' } }); ma(moi, 'OK'); assert.strictEqual(moi.data.khach.Nguoi_phu_trach, 'sales2@vidu.test'); const mk = moi.data.khach.Ma_KH; const su = s2('luuKhach', { ma: mk, v: moi.data.khach._v, giaTri: { Nguoi_phu_trach: 'sales@vidu.test', Ghi_chu: 'ok' } }); ma(su, 'OK'); assert.strictEqual(K(mk).Nguoi_phu_trach, 'sales2@vidu.test'); ma(s2('luuDon', G({ 'Mã KH': mk })), 'OK');
  const giao = (u, ds, email, v) => u('giaoKhach', { email, ds: ds.map(x => ({ ma: x, v: v || K(x)._v })) }); [sales, s2, kt, sx].forEach(u => assert(['KHONG_CO_QUYEN', 'KHONG_THAY'].includes(giao(u, ['KH-0002'], 'sales2@vidu.test').ma))); ['la@x.y', 'ketoan@vidu.test', 'nghi@vidu.test'].forEach(e => ma(giao(ceo, ['KH-0002'], e), 'DU_LIEU')); ma(giao(ceo, [], 'sales2@vidu.test'), 'DU_LIEU'); ma(giao(ceo, ['KH-0002'], 'sales2@vidu.test', 'cũ'), 'DA_DOI'); ma(giao(ceo, ['constructor'], '', 'x'), 'KHONG_THAY');
  const cu = kd()._v; ma(giao(ceo, ['KH-0002', 'KH-0006'], 'sales2@vidu.test'), 'OK'); assert(D(s2).don.some(x => x['Số'] === m)); assert(!D(sales).don.some(x => x['Số'] === m)); ma(sales('luuPO', { ma: m, v: V(m), po: 'x' }), 'KHONG_THAY'); assert.notStrictEqual(kd()._v, cu); const r = giao(ceo, ['KH-0002'], 'sales@vidu.test'); ma(r, 'OK'); assert.strictEqual(r.data.khach[0]._v, kd()._v); ma(giao(ceo, ['KH-0006'], ''), 'OK'); assert(!D(s2).khach.some(k => k.Ma_KH === 'KH-0006'));
  ma(ceo('luuKhach', { ma: 'KH-0006', v: K('KH-0006')._v, giaTri: { Nguoi_phu_trach: 'la@x.y' } }), 'DU_LIEU');
  const t = goi({ action: 'dangNhap', credential: cred('ceo@vidu.test') }).data.token, xem = v => goi({ action: 'taiDuLieu', token: t, vaiThu: v }); assert.deepStrictEqual(xem('SALES:sales2@vidu.test').data.khach, D(s2).khach); ma(xem('SALES:ketoan@vidu.test'), 'DU_LIEU'); assert.deepStrictEqual(xem('SALES').data.khach, []);
  const t2 = goi({ action: 'dangNhap', credential: cred('sales2@vidu.test') }).data.token; assert.deepStrictEqual(goi({ action: 'taiDuLieu', token: t2, vaiThu: 'SALES:sales@vidu.test' }).data.khach, D(s2).khach);
});
T('phân quyền: chỉ CEO, không tự khóa mình, có hiệu lực ngay, chặn trùng và bản cũ', () => {
  [sales, kt, sx].forEach(u => { ma(u('dsNguoiDung'), 'KHONG_CO_QUYEN'); ma(u('luuNguoiDung', { email: 'x@y.co', ten: 'x', vaiTro: 'CEO', trangThai: 'Đang dùng' }), 'KHONG_CO_QUYEN'); });
  const n = (x, u = ceo) => u('luuNguoiDung', { email: 'moi@vidu.test', ten: 'Mới', vaiTro: 'SALES', trangThai: 'Đang dùng', ...x }); const r = n({ email: ' MOI@vidu.test ' }); ma(r, 'OK'); ma(n({}), 'DU_LIEU'); ma(n({ email: 'a' }), 'DU_LIEU'); ma(n({ email: 'b@c.co', vaiTro: 'constructor' }), 'DU_LIEU');
  const u = vao('moi@vidu.test'); assert(D(u).congTy); const s = n({ v: r.data.nguoi._v, vaiTro: 'SANXUAT' }); ma(s, 'OK'); assert(!D(u).congTy); ma(n({ v: r.data.nguoi._v }), 'DA_DOI'); ma(n({ v: s.data.nguoi._v, trangThai: 'Ngừng' }), 'OK'); ma(u('taiDuLieu'), 'KHONG_CO_QUYEN');
  const toi = ceo('dsNguoiDung').data.ds.find(x => x.Email === 'ceo@vidu.test'); ma(n({ email: 'ceo@vidu.test', v: toi._v }), 'DU_LIEU'); ma(n({ email: 'ceo@vidu.test', v: toi._v, vaiTro: 'CEO', trangThai: 'Ngừng' }), 'DU_LIEU');
});
T('xem thử vai: CEO nhận đúng quyền của vai đó; vai khác không nâng quyền được', () => {
  const thu = (e, vaiThu) => { const t = goi({ action: 'dangNhap', credential: cred(e) }).data.token; return (action, data) => goi({ action, data, token: t, vaiThu }); };
  const c = thu('ceo@vidu.test', 'SANXUAT'), a = D(c), b = D(sx); assert.deepStrictEqual([a.don, a.donDong, a.khach, a.khachDong, a.congTy], [b.don, b.donDong, b.khach, b.khachDong, b.congTy]); assert.strictEqual(a.nguoi.vaiThat, 'CEO');
  ['luuDon', 'luuKhach', 'luuPO', 'huyDon', 'khoiPhucDon', 'duyetGia', 'ghiThu', 'huyThu', 'luuHanThu', 'duyetNgoaiLe', 'dsNguoiDung', 'luuNguoiDung'].forEach(x => ma(c(x, {}), 'KHONG_CO_QUYEN'));
  const s = thu('sanxuat@vidu.test', 'CEO'); assert.strictEqual(D(s).nguoi.vaiTro, 'SANXUAT'); ma(s('dsNguoiDung'), 'KHONG_CO_QUYEN'); assert.strictEqual(D(thu('ceo@vidu.test', 'xyz')).nguoi.vaiTro, 'CEO');
});
T('khóa quyền có hiệu lực ngay, đăng xuất hủy phiên', () => { tab('ch', 'Nguoi_dung')[2][3] = 'Ngừng'; ma(sales('taiDuLieu'), 'KHONG_CO_QUYEN'); ma(kt('dangXuat'), 'OK'); ma(kt('taiDuLieu'), 'HET_PHIEN'); Object.keys(tt).filter(k => k.startsWith('P:')).forEach(k => { tt[k] = '1|ceo@vidu.test'; }); ma(ceo('taiDuLieu'), 'HET_PHIEN'); vao('ceo@vidu.test'); assert.strictEqual(Object.keys(tt).filter(k => k.startsWith('P:')).length, 1); });
T('thiếu cột thì báo rõ, không ghi sai chỗ', () => { const ceo = vao('ceo@vidu.test'); tab('kh', 'Khach_hang')[0][2] = 'Tên'; ma(ceo('taiDuLieu'), 'THIEU_COT'); });
T('nhật ký ghi đủ việc', () => { const v = new Set(tab('ch', 'Nhat_ky').map(r => r[2])); ['Đăng nhập', 'Thêm sản phẩm', 'Sửa khách', 'Thêm khách', 'Thêm đơn', 'Sửa đơn', 'Chuyển trạng thái đơn', 'Sửa PO khách', 'Hủy đơn', 'Khôi phục đơn', 'Thêm đợt giao', 'Sửa đợt giao', 'Bỏ đợt giao', 'Ghi giao hàng', 'Ghi tiền về', 'Hủy phiếu thu', 'Sửa hạn thu', 'Duyệt ngoại lệ', 'Giao khách'].forEach(x => assert(v.has(x), x)); });
console.log(n + ' nhóm kiểm thử đều đạt.');
