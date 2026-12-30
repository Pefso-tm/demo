/* Kiểm thử phần giá thành (bản 1.11): quyền từng vai, công thức, duyệt, giá gợi ý ở máy chủ; rồi giao diện ở 375 và 1280, chạy đúng CSP.
   Chạy: node thu/gia-thanh.js. Chỉ kiểm máy chủ: node thu/gia-thanh.js may-chu. Giá và tỷ lệ đều hư cấu, chọn cho dễ tính nhẩm. */
require('./gia-lap-google.js'); const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const { mayChu, thoiGianThat } = require('./khung-cham-cong.js');
let n = 0; const T = (t, f) => { f(); n++; console.log('  đạt: ' + t); }, ma = (r, x) => { assert.strictEqual(r.ok ? 'OK' : r.ma, x, r.loi); return r.data; }, eq = assert.strictEqual, de = assert.deepStrictEqual;
const nay = new Date(Date.now() + 252e5).toISOString().slice(0, 10), ngayKhac = k => new Date(Date.parse(nay) + k * 864e5).toISOString().slice(0, 10);
const MUC = { GIO_CONG_XUONG: 100000, CHI_PHI_CHUNG: 10, LAI_Banneton: 15, LAI_Rattan: 15, LAI_Bamboo: 15, LAI_PVC: 15, TY_GIA_USD: 25000, TY_GIA_EUR: 27000, PHI_DON_XK: 3000000, PHI_DON_TN: 1000000, VAT_XK: 100 };
const MAY = { ten: 'Mây sợi <b>thử', donVi: 'kg', gia: 100000, vat: '10', loai: 'Giá thật', tu: nay, ncc: 'NCC-0001', canCu: '=HD-01' }, THUNG = { ten: 'Thùng carton thử', donVi: 'cái', gia: 20000, vat: '10', loai: 'Tạm tính', tu: nay, ncc: '', canCu: '' };
const SKU = 'BN-R220-01', CT = { giaCong: 10000, khac: '', phut: 6, loai: 'Giá thật', ghiChu: '' }, NL = [{ ma: 'VT-0001', sl: 0.4 }, { ma: 'VT-0002', sl: 0.25 }];
function dung(cai) {
  const x = mayChu(); if (cai !== false) { x.A.caiDatGiaThanh(); x.A.caiDatGiaThanh(); } const tk = {}; const vai = v => (action, data, vaiThu) => x.goiApp({ action, data, vaiThu, token: tk[v] = tk[v] || x.vao(v + '@vidu.test') });
  return { x, ceo: vai('ceo'), kt: vai('ketoan'), sales: vai('sales'), s2: vai('sales2'), sx: vai('sanxuat'), tab: t => x.g.F.gt.find(s => s.ten === t).d };
}
const mucTrong = () => Object.fromEntries(Object.keys(MUC).map(k => [k, k === 'VAT_XK' ? 100 : '']));
function day(q) { // số liệu đủ để gợi ý giá: giá vốn trong nước 65.000, xuất khẩu 69.500
  ma(q.ceo('luuMucGia', { giaTri: MUC, cu: mucTrong() }), 'OK'); ma(q.ceo('luuGiaMua', { giaTri: MAY }), 'OK'); ma(q.ceo('luuGiaMua', { giaTri: THUNG }), 'OK'); return ma(q.ceo('luuCongThuc', { sku: SKU, giaTri: CT, nl: NL }), 'OK');
}
const don = (dong, them) => ({ giaTri: { 'Mã KH': 'KH-0002', 'Tiền tệ': 'USD', ...them }, dong: dong.map(l => ({ SKU: l[0], 'Số lượng': l[1], 'Đơn giá': l[2], 'Lý do giá thấp': l[3] })) });

T('chưa cài đặt thì app chạy như cũ: không có cờ, không gợi ý, lưu báo giá không hỏi lý do', () => {
  const q = dung(false); ['ceo', 'kt', 'sales', 'sx'].forEach(v => { const r = ma(q[v]('taiDuLieu'), 'OK'); assert(!r.giaThanh && !r.goiYGia); }); de(ma(q.sales('goiYGia', don([[SKU, 5, 1]])), 'OK').gia, [null]); ma(q.sales('luuDon', don([[SKU, 5, 0.01]])), 'OK'); ma(q.ceo('taiGiaThanh'), 'CHUA_CAI_DAT');
});
const q = dung(), sp = r => r.sp.find(y => y.SKU === SKU), vt = (r, m) => r.mua.find(y => y.ma === m);
T('cài đặt hai lần chỉ có một bộ tab; mã nguồn để trống mọi mức của công ty', () => {
  de(q.x.g.F.gt.map(s => s.ten), ['Gia-mua', 'Cong-thuc', 'Thiet-lap']); eq(q.tab('Thiet-lap').length, 12); de(ma(q.ceo('taiGiaThanh'), 'OK').muc, mucTrong());
  const m = /GT_MUC = \{([^}]*)\}/.exec(fs.readFileSync(path.join(__dirname, '../apps-script/GiaThanh.gs'), 'utf8'))[1]; de(m.match(/: [^,]+/g).filter(t => t.trim() !== ": ''"), [': 100 ']);
});
T('quyền: Sales và Sản xuất không gọi được trang giá thành, không xem lãi, không nhập; Kế toán không duyệt, không đặt mức, không xem lãi', () => {
  ['sales', 'sx'].forEach(v => ['taiGiaThanh', 'luuGiaMua', 'luuCongThuc', 'duyetGiaThanh', 'luuMucGia', 'laiDon'].forEach(a => ma(q[v](a, { ds: [], giaTri: {} }), 'KHONG_CO_QUYEN'))); ma(q.sx('goiYGia', don([[SKU, 1, 1]])), 'KHONG_CO_QUYEN'); ma(q.kt('goiYGia', don([[SKU, 1, 1]])), 'KHONG_CO_QUYEN');
  ['duyetGiaThanh', 'luuMucGia', 'laiDon'].forEach(a => ma(q.kt(a, {}), 'KHONG_CO_QUYEN')); const c = v => { const r = ma(q[v]('taiDuLieu'), 'OK'); return [!!r.giaThanh, !!r.goiYGia]; }; de(['ceo', 'kt', 'sales', 'sx'].map(c), [[true, true], [true, false], [false, true], [false, false]]);
  ['SALES:sales@vidu.test', 'SANXUAT', 'KETOAN'].forEach(v => ma(q.ceo('laiDon', { ma: 'DBH-2026-0005' }, v), 'KHONG_CO_QUYEN')); // CEO xem thử vai cũng bị chặn như vai đó
});
let ds;
T('Kế toán nhập thì chờ duyệt, chưa được dùng; chặn số liệu sai, trùng tên, công thức trong chữ', () => {
  [{ ten: '' }, { donVi: '' }, { gia: 0 }, { gia: -1 }, { gia: 'x' }, { vat: '7' }, { loai: 'Chắc' }, { tu: '2027-02-31' }, { tu: '' }, { ncc: 'NCC-9999' }].forEach(s => ma(q.kt('luuGiaMua', { giaTri: { ...MAY, ...s } }), 'DU_LIEU'));
  let r = ma(q.kt('luuGiaMua', { giaTri: MAY }), 'OK'); eq(vt(r, 'VT-0001').dung, ''); eq(vt(r, 'VT-0001').ds[0]['Trạng thái'], 'Chờ duyệt'); eq(vt(r, 'VT-0001').ds[0]['Căn cứ'], '=HD-01'); assert(!('muc' in r)); ma(q.kt('luuGiaMua', { giaTri: { ...MAY, ten: ' mây  SỢI <b>thử' } }), 'TRUNG'); ma(q.kt('luuGiaMua', { giaTri: THUNG }), 'OK');
  [{ nl: [{ ma: 'VT-9999', sl: 1 }] }, { nl: [{ ma: '__proto__', sl: 1 }] }, { nl: [{ ma: 'VT-0001', sl: 0 }] }, { nl: [null] }, { nl: [NL[0], NL[0]] }, { nl: [], giaTri: { loai: 'Giá thật' } }, { sku: 'LẠ' }, { giaTri: { ...CT, phut: -1 } }].forEach(s => ma(q.kt('luuCongThuc', { sku: SKU, giaTri: CT, nl: NL, ...s }), 'DU_LIEU'));
  r = ma(q.kt('luuCongThuc', { sku: SKU, giaTri: CT, nl: NL }), 'OK'); eq(sp(r).nhan, 'Chưa có'); eq(sp(r).ds[0]['Nguyên liệu'], 'VT-0001 x 0.4; VT-0002 x 0.25'); de(ma(q.sales('goiYGia', don([[SKU, 1000, 0]])), 'OK').gia, [null]);
});
T('nhập lại khi đang chờ thì bản cũ được thay, chỉ còn một bản chờ; bản app thấy đã cũ thì từ chối', () => {
  let r = ma(q.kt('taiGiaThanh'), 'OK'), v = vt(r, 'VT-0002').v; r = ma(q.kt('luuGiaMua', { vt: 'VT-0002', v, giaTri: THUNG }), 'OK'); de(vt(r, 'VT-0002').ds.map(y => y['Trạng thái']), ['Đã thay', 'Chờ duyệt']); ma(q.kt('luuGiaMua', { vt: 'VT-0002', v, giaTri: THUNG }), 'DA_DOI'); ma(q.kt('luuCongThuc', { sku: SKU, v: '', giaTri: CT, nl: NL }), 'DA_DOI');
  ma(q.kt('luuGiaMua', { vt: 'VT-0002', v: vt(r, 'VT-0002').v, giaTri: { ...THUNG, donVi: 'kg' } }), 'DU_LIEU'); ma(q.kt('luuGiaMua', { vt: 'VT-0099', v: '', giaTri: { ...THUNG, ten: 'Khác' } }), 'KHONG_THAY');
});
T('CEO duyệt nhiều mục một lần; một mục đã đổi thì không duyệt mục nào; trả lại phải có lý do', () => {
  const r = ma(q.ceo('taiGiaThanh'), 'OK'); ds = r.mua.concat(r.sp).map(y => y.ds[y.ds.length - 1]).map(y => ({ so: y['Số'], v: y._v })); eq(ds.length, 3);
  ma(q.ceo('duyetGiaThanh', { duyet: true, ds: [ds[0], { ...ds[1], v: 'cũ' }] }), 'DA_DOI'); assert(q.tab('Gia-mua').slice(1).every(y => y[10] !== 'Đã duyệt')); [[], [{ so: 'GM-99999' }], [ds[0], ds[0]], [null]].forEach(y => ma(q.ceo('duyetGiaThanh', { duyet: true, ds: y }), y.length ? 'KHONG_THAY' : 'DU_LIEU'));
  ma(q.ceo('duyetGiaThanh', { duyet: false, ds: [ds[0]], lyDo: '' }), 'DU_LIEU'); let k = ma(q.ceo('duyetGiaThanh', { duyet: true, ds }), 'OK'); eq(sp(k).nhan, 'Chưa có'); assert(/giờ xưởng/.test(sp(k).thieu)); ma(q.ceo('duyetGiaThanh', { duyet: true, ds: [ds[0]] }), 'DA_DOI');
});
T('các mức chung: chỉ nhận số hợp lệ, so với bản đang thấy; đủ mức thì ra đúng giá tính tay', () => {
  const g = (giaTri, cu) => q.ceo('luuMucGia', { giaTri, cu: cu || mucTrong() }); [{ CHI_PHI_CHUNG: 'x' }, { TY_GIA_USD: -1 }, { VAT_XK: 101 }, { VAT_XK: '' }, { CHI_PHI_CHUNG: 85 }].forEach(s => ma(g({ ...MUC, ...s }), 'DU_LIEU')); ma(q.ceo('luuMucGia', { giaTri: {}, cu: mucTrong() }), 'DU_LIEU'); ma(g(MUC, MUC), 'DA_DOI');
  const r = ma(g(MUC), 'OK'), s = sp(r); de(r.muc, MUC); de(s.kq, { nl: 45000, vat: 4500, gc: 10000, dg: 0, xuong: 10000, von: 65000 }); eq(s.nhan, 'Tạm tính'); eq(s.giaTN, 86700); eq(s.giaXK, 3.71); // 65.000/0,75 và 69.500/0,75/25.000, làm tròn lên
});
T('giá gợi ý: đơn nhỏ gánh phí nhiều hơn, khách trong nước không cộng VAT, đúng từng loại tiền; Sales chỉ nhận con số', () => {
  const goi = (dong, them) => ma(q.sales('goiYGia', don(dong, them)), 'OK'); de(goi([[SKU, 1000, 0]]), { gia: [3.87] }); de(goi([[SKU, 100, 0]]), { gia: [5.31] }); de(goi([[SKU, 1000, 0]], { 'Tiền tệ': 'EUR' }).gia, [3.59]); de(goi([[SKU, 0, 0], ['BN-R185-01', 10, 1], [SKU, 1000, 0]]).gia.map(y => y === null), [true, true, false]); de(goi([['__proto__', 1, 1], ['constructor', 1, 1]]).gia, [null, null]);
  const k = ma(q.ceo('taiDuLieu'), 'OK').khach.find(y => y.Ma_KH === 'KH-0002'); ma(q.ceo('luuKhach', { ma: 'KH-0002', v: k._v, giaTri: { Thi_truong: 'Việt Nam' } }), 'OK'); de(goi([[SKU, 1000, 0]], { 'Tiền tệ': 'VND' }).gia, [88000]); const k2 = ma(q.ceo('taiDuLieu'), 'OK').khach.find(y => y.Ma_KH === 'KH-0002'); ma(q.ceo('luuKhach', { ma: 'KH-0002', v: k2._v, giaTri: { Thi_truong: 'Anh' } }), 'OK');
  ma(q.sales('goiYGia', don([[SKU, 1, 1]], { 'Mã KH': 'KH-0007' })), 'DU_LIEU'); ma(q.s2('goiYGia', don([[SKU, 1, 1]])), 'DU_LIEU'); ma(q.sales('goiYGia', don([[SKU, 1, 1]], { 'Tiền tệ': 'JPY' })), 'DU_LIEU');
  // dòng chưa có giá thành vẫn gánh phần phí của nó, không dồn hết cho dòng kia
  assert(goi([[SKU, 100, 0], ['BN-R185-01', 1000, 4]]).gia[0] < 5.31);
});
let maDon;
T('Sales để giá dưới mức gợi ý phải ghi lý do; đủ giá thì không giữ lý do; CEO không cần; câu báo lỗi không lộ giá thành', () => {
  const r0 = q.sales('luuDon', don([[SKU, 1000, 3.5]])); ma(r0, 'CAN_LY_DO'); assert(/3,87 USD/.test(r0.loi) && !/thành|lãi|hòa vốn|69|72/.test(r0.loi), r0.loi); ma(q.sales('luuDon', don([[SKU, 1000, 3.5, ' x ']])), 'CAN_LY_DO');
  let r = ma(q.sales('luuDon', don([[SKU, 1000, 3.5, '=khách quen'], ['BN-R185-01', 500, 2]])), 'OK'); maDon = r.don['Số']; de(r.donDong.map(y => y['Lý do giá thấp']), ['=khách quen', '']); eq(ma(q.ceo('taiDuLieu'), 'OK').donDong.find(y => y['Số đơn'] === maDon)['Lý do giá thấp'], '=khách quen'); assert(!JSON.stringify(ma(q.sx('taiDuLieu'), 'OK')).includes('khách quen'));
  r = ma(q.sales('luuDon', don([[SKU, 1000, 3.87, 'thừa']])), 'OK'); eq(r.donDong[0]['Lý do giá thấp'], ''); ma(q.ceo('luuDon', don([[SKU, 1000, 1]])), 'OK'); ma(q.ceo('luuDon', don([[SKU, 1000, 1]]), 'SALES:sales@vidu.test'), 'CAN_LY_DO');
});
T('lãi từng dòng cho CEO: xanh, vàng, đỏ, lãi góp, dòng chưa có giá thành', () => {
  const lai = p => { const r = ma(q.ceo('luuDon', don(p)), 'OK'); return ma(q.ceo('laiDon', { ma: r.don['Số'] }), 'OK'); }; let r = lai([[SKU, 1000, 4]]), y = r.dong[0]; // vốn 72.500: bán 100.000 thì lãi 100 - 10 - 72,5 = 17,5%
  de([y.mau, y.lai, y.muon, y.goiY, y.hoaVon, y.gop, y.nhan], ['xanh', 17.5, 15, 3.87, 3.23, 37500, 'Tạm tính']); de(r.tong, { gop: 37500000, lai: 17500000, pt: 17.5, thieu: 0 }); eq(r.xk, true);
  eq(lai([[SKU, 1000, 3.87]]).dong[0].mau, 'xanh'); eq(lai([[SKU, 1000, 3.5]]).dong[0].mau, 'vang'); y = lai([[SKU, 1000, 3]]).dong[0]; eq(y.mau, 'do'); eq(y.gop, 12500); eq(lai([[SKU, 1000, 0]]).dong[0].mau, 'do');
  r = ma(q.ceo('laiDon', { ma: maDon }), 'OK'); eq(r.tong.thieu, 1); eq(r.dong[1].nhan, 'Chưa có'); assert(!('goiY' in r.dong[1])); eq(r.dong[0].lyDo, '=khách quen'); ma(q.ceo('laiDon', { ma: 'KHÔNG' }), 'KHONG_THAY');
});
T('đổi giá: ngày áp dụng chưa tới thì vẫn dùng giá cũ, tới ngày thì mọi sản phẩm đổi theo; báo giá đã lưu không đổi; giữ đủ lịch sử', () => {
  const truoc = JSON.stringify(ma(q.ceo('taiDuLieu'), 'OK').donDong); let r = ma(q.ceo('taiGiaThanh'), 'OK'), dat = (gia, tu) => ma(q.ceo('luuGiaMua', { vt: 'VT-0001', v: vt(r, 'VT-0001').v, giaTri: { ...MAY, gia, tu } }), 'OK');
  r = dat(200000, ngayKhac(5)); eq(sp(r).kq.von, 65000); r = dat(150000, nay); eq(sp(r).kq.von, 85000); r = dat(50000, ngayKhac(-9)); eq(sp(r).kq.von, 85000, 'giá có ngày cũ hơn không đè giá mới'); eq(vt(r, 'VT-0001').ds.length, 4); eq(JSON.stringify(ma(q.ceo('taiDuLieu'), 'OK').donDong), truoc);
  r = ma(q.kt('luuGiaMua', { vt: 'VT-0001', v: vt(r, 'VT-0001').v, giaTri: MAY }), 'OK'); const c = vt(r, 'VT-0001').ds[4]; r = ma(q.ceo('duyetGiaThanh', { duyet: false, lyDo: 'sai hóa đơn', ds: [{ so: c['Số'], v: c._v }] }), 'OK'); eq(sp(r).kq.von, 85000); eq(vt(r, 'VT-0001').ds[4]['Lý do trả'], 'sai hóa đơn');
});
T('Sales và Sản xuất không nhận số nào của giá thành; nhật ký có đủ việc', () => {
  ['sales', 's2', 'sx'].forEach(v => { const t = JSON.stringify([ma(q[v]('taiDuLieu'), 'OK'), ma(q[v]('taiChi'), 'OK')]); assert(!/Mây sợi <b>thử|VT-0001|GM-0|Phút công|Tiền gia công|GIO_CONG|CHI_PHI/.test(t), v); });
  const k = ma(q.kt('taiGiaThanh'), 'OK'); assert(!/GIO_CONG|CHI_PHI|LAI_|"lai"|"muon"|hoaVon/.test(JSON.stringify(k))); const nk = JSON.stringify(q.x.g.F.ch.find(s => s.ten === 'Nhat_ky').d); ['Thêm hàng mua', 'Đổi giá mua', 'Thêm công thức giá thành', 'Duyệt giá thành', 'Trả lại giá thành', 'Đổi mức tính giá'].forEach(t => assert(nk.includes(t), t));
});
T('hàng rẻ dưới 1 USD giữ 4 số lẻ, làm tròn luôn lên; VAT xuất khẩu giảm về 0 thì giá giảm theo', () => {
  const A = q.x.A; de([0.01234, 0.5, 3.701, 3.71].map(p => A.gtTronLen(p, 'USD')), [0.0124, 0.5, 3.71, 3.71]); de([86666.7, 88000, 950.2].map(p => A.gtTronLen(p, 'VND')), [86700, 88000, 951]);
  const p = dung(); day(p); ma(p.ceo('luuMucGia', { giaTri: { ...MUC, VAT_XK: 0 }, cu: MUC }), 'OK'); de(ma(p.sales('goiYGia', don([[SKU, 1000, 0]])), 'OK').gia, [3.63]);
});
assert(!q.x.nhatKy.length, q.x.nhatKy.join('\n')); console.log('Máy chủ giá thành: đạt ' + n + ' bài.');
if (process.argv[2] === 'may-chu') process.exit(0);

const { chromium } = require(process.env.PLAYWRIGHT || 'playwright'), O = (process.env.ANH || fs.mkdtempSync(path.join(os.tmpdir(), 'pefso-anh-'))) + path.sep; console.log('Ảnh chụp:', O); thoiGianThat();
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: ['--lang=vi-VN'] }), loi = [], D = path.join(__dirname, '../docs'), G = 'https://pefso.test/demo/';
  const KIEU = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
  try {
    await Promise.all([[1280, 800, false], [375, 780, true]].map(async ([w, hh, mob]) => {
      const y = dung(), c = await b.newContext({ viewport: { width: w, height: hh }, isMobile: mob, hasTouch: mob, locale: 'vi-VN', serviceWorkers: 'block' }), g = await c.newPage(); g.setDefaultTimeout(8000); g.on('pageerror', e => loi.push(String(e))); g.on('console', m => m.type() === 'error' && loi.push(m.text())); const goiDi = [];
      await c.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'script.google.com') { const than = JSON.parse(r.request().postData()), tra = y.x.goiApp(than); goiDi.push([than.action, JSON.stringify(tra)]); return r.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(tra) }); } if (u.pathname === '/demo/config.js') return r.fulfill({ contentType: 'text/javascript', body: 'window.PEFSO_CAU_HINH={API_URL:"https://script.google.com/macros/s/APP/exec",CLIENT_ID:"x"}' }); let f = path.join(D, u.pathname.replace('/demo/', '')); if (u.pathname.endsWith('/')) f = path.join(f, 'index.html'); return fs.existsSync(f) ? r.fulfill({ contentType: KIEU[f.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404 }); });
      const co = t => g.waitForSelector('text=' + t), chu = o => g.innerText(o || 'main'), di = p => g.evaluate(q0 => { location.hash = '#/' + q0; }, p), dong = () => g.waitForSelector('dialog', { state: 'detached' });
      const chup = async t => { const z = await g.evaluate('document.documentElement.scrollWidth-innerWidth'); if (z > 0) loi.push(`TRÀN NGANG ${t} ${w}: ${z}`); const nho = await g.evaluate(() => [...document.querySelectorAll('main button:not(.chu):not(.lui),main a.nut,nav a,dialog button,dialog input,dialog select')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 40).map(e => e.outerHTML.slice(0, 80))); if (nho.length) loi.push('NÚT NHỎ ' + t + ': ' + nho); await g.evaluate(() => { window.scrollTo(0, 0); document.querySelector("#thongbao").innerHTML = ""; }); await g.waitForTimeout(80); await g.screenshot({ path: `${O}gt_${t}_${w}.png`, fullPage: true }); };
      const vai = async v => { await g.goto(G + 'logo.png'); await g.evaluate(t => localStorage.setItem('pefso_phien', t), y.x.vao(v + '@vidu.test')); await g.goto(G + '#/'); await g.waitForSelector('main h1'); }, vaoGT = async () => { if (mob) { await g.click('nav a[href="#/sanpham"]'); await g.click('main a[href="#/giathanh"]'); } else await g.click('nav a[href="#/giathanh"]'); await g.waitForSelector('#gtthem'); };
      const themMua = async (x, sua) => { if (!sua) { await g.fill('[name=ten]', x.ten); await g.selectOption('dialog [data-chon]', x.donVi); } await g.fill('[name=gia]', String(x.gia)); await g.selectOption('[name=vat]', x.vat); await g.selectOption('[name=loai]', x.loai); await g.fill('[name=canCu]', x.canCu); };
      // vai không được xem
      for (const v of ['sanxuat', 'sales']) { await vai(v); eq(await g.locator('a[href="#/giathanh"]').count(), 0); await di('giathanh'); await g.waitForSelector('main h1:has-text("Tổng quan")'); }
      // Kế toán nhập
      await vai('ketoan'); await vaoGT(); eq(await g.locator('#gtmuc').count(), 0); await co('CEO chưa đặt các mức chung'); await g.click('#gtthem'); await themMua(MAY); await chup('nhap-gia'); await g.click('dialog .chinh'); await dong(); await co('1 mục đang chờ CEO duyệt'); eq(await g.locator('[data-duyet1]').count(), 0);
      await g.click('#gtthem'); await themMua(THUNG); await g.click('dialog .chinh'); await dong(); await g.click('[data-tab=mua]'); assert((await chu()).includes('Mây sợi <b>thử')); await g.click('[data-tab=sp]'); await g.fill('#gtq', 'R220'); await g.click(`#gtkq a[href="#/giathanh/sp/${SKU}"]`); await g.click('#gtct');
      await g.selectOption('.gtnl select', 'VT-0001'); await g.fill('.gtnl input', '0.4'); await g.click('#gtnlthem'); await g.selectOption('.gtnl:nth-child(2) select', 'VT-0002'); await g.fill('.gtnl:nth-child(2) input', '0.25'); await g.fill('[name=giaCong]', '10000'); await g.fill('[name=phut]', '6'); await g.selectOption('[name=loai]', 'Giá thật'); await chup('cong-thuc'); await g.click('dialog .chinh'); await dong(); await co('đang chờ CEO duyệt');
      // CEO đặt mức, trả lại, duyệt
      await vai('ceo'); await co('3 giá mua hoặc công thức giá thành chờ anh duyệt'); await vaoGT(); if (mob) eq(await g.locator('nav a[href="#/giathanh"]').isVisible(), false); await chup('cho-duyet'); await g.click('#gtmuc'); for (const [k, v] of Object.entries(MUC)) await g.fill(`[name=${k}]`, String(v)); await chup('muc-chung'); await g.click('dialog .chinh'); await dong(); assert(!(await chu()).includes('Chưa đặt chi phí'));
      await g.click('[data-tra="1"]'); await g.fill('[name=lyDo]', 'chưa rõ cỡ thùng'); await g.click('dialog .chinh'); await dong(); await co('2 mục chờ anh duyệt'); await g.click('#gttatca'); await g.click('dialog .chinh'); await co('Đã duyệt 2 mục'); await di('giathanh/sp/' + SKU); await co('Chưa có giá đang dùng của VT-0002');
      await di('giathanh/vt/VT-0002'); await co('chưa rõ cỡ thùng'); await g.click('#gtdoi'); await themMua(THUNG, true); await g.click('dialog .chinh'); await dong(); await co('Đang dùng'); await chup('hang-mua'); await g.click(`main a[href="#/giathanh/sp/${SKU}"]`); await co('65.000 đ'); assert(/86\.700 đ/.test(await chu()) && /3,71 USD/.test(await chu())); await chup('san-pham'); await g.click('.lui'); await g.waitForSelector('#gtq'); await g.fill('#gtq', ''); await chup('danh-sach');
      // Sales làm báo giá: giá tự điền, đổi số lượng thì đổi theo, hạ giá phải ghi lý do
      await vai('sales'); await di('don/moi'); await g.click('#themdong'); await g.check(`dialog input[value="${SKU}"]`); await g.check('dialog input[value="BN-R185-01"]'); await g.click('dialog .chinh'); await co('Chọn khách để xem giá gợi ý'); await g.click('#kh'); await g.click('dialog [data-v="KH-0002"]');
      const o = (i, t) => g.locator('.dongdon').nth(i).locator(`[data-c="${t}"]`), cho = v => g.waitForFunction(x => document.querySelector('.dongdon [data-c="Đơn giá"]').value === x, v); const iR = (await o(0, 'SKU').inputValue()) === SKU ? 0 : 1; eq(iR, 0);
      await o(0, 'Số lượng').fill('100'); await cho('5.31'); await o(0, 'Số lượng').fill('1000'); await cho('3.87'); await o(1, 'Số lượng').fill('10'); await co('Chưa có giá gợi ý cho mã này'); await o(1, 'Đơn giá').fill('2'); await chup('sales-goi-y');
      await o(0, 'Đơn giá').fill('3.5'); await co('giá đang nhập thấp hơn'); assert(await o(0, 'Lý do giá thấp').isVisible()); await g.click('#ld'); await g.waitForTimeout(300); assert(/moi$/.test(await g.evaluate('location.hash'))); await o(0, 'Lý do giá thấp').fill('khách <i>quen'); await chup('sales-gia-thap'); await g.waitForTimeout(700); eq(await o(0, 'Đơn giá').inputValue(), '3.5'); await g.click('#ld'); await co('chờ CEO duyệt giá'); await co('Lý do giá thấp: khách <i>quen'); eq(await g.locator('#gtlai').count(), 0); const so = (await g.evaluate('location.hash')).slice(6);
      assert(goiDi.filter(r => r[0] === 'goiYGia').every(r => Object.keys(JSON.parse(r[1]).data).join() === 'gia')); await di('don/' + so + '/sua'); await g.waitForSelector('.dongdon'); await g.waitForTimeout(900); eq(await o(0, 'Đơn giá').inputValue(), '3.5', 'mở lại để sửa thì không tự đổi giá'); await g.click('[data-dung]'); await g.waitForTimeout(100); assert(!(await o(0, 'Lý do giá thấp').isVisible())); await di('don'); if (await g.locator('dialog').count()) await g.click('dialog .chinh');
      // CEO thấy lãi rồi duyệt; Kế toán không thấy
      await vai('ketoan'); await di('don/' + so); await co('Lý do giá thấp'); eq(await g.locator('#gtlai').count(), 0); await vai('ceo'); await di('don/' + so); await co('Lãi thấp'); await co('Chưa có giá thành'); assert((await chu('#gtlai')).includes('khách <i>quen')); await chup('ceo-lai'); await g.click('[data-duyet]'); await co('1 dòng lãi thấp hơn mong muốn'); await chup('ceo-duyet'); await g.click('dialog .chinh'); await co('Đã duyệt giá');
      de(await g.evaluate(() => Object.keys(localStorage)), ['pefso_phien']); await c.close(); console.log('  đạt ở bề rộng ' + w);
    }));
  } finally { await b.close(); console.log('lỗi:', loi); if (loi.length) process.exitCode = 1; }
})().catch(e => { console.error(e); process.exitCode = 1; });
