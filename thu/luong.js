/* Kiểm thử phần lương (bản 1.9): quyền, công thức, chốt tháng ở máy chủ; rồi trang Lương ở 375 và 1280, chạy đúng CSP.
   Chạy: node thu/luong.js. Chỉ kiểm máy chủ: node thu/luong.js may-chu. Người và số tiền đều hư cấu, chọn cho dễ tính nhẩm. */
require('./gia-lap-google.js'); const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const { mayChu, dat, thoiGianThat } = require('./khung-cham-cong.js');
let n = 0; const T = (t, f) => { f(); n++; console.log('  đạt: ' + t); }, ma = (r, x) => { assert.strictEqual(r.ok ? 'OK' : r.ma, x, r.loi); return r.data; };
const CHUC = ['Thợ thử', 'T', 260000, 130000, 1000000, 30, 25, 20, 15, 10], THANG = ['T', 7800000, 8000000, 0, 0, 0, 0, 0];
function dung(x, ngayTao) { // nhân viên và mức quy định hư cấu
  dat(ngayTao + ' 08:00'); x.m.caiDatChamCong(); x.A.caiDatLuong(); x.A.caiDatLuong(); const tab = t => x.g.F.lu.find(s => s.ten === t); tab('Chuc-danh').d.push(CHUC); tab('Thang-luong').d.push(THANG); tab('Thiet-lap').d.find(r => r[0] === 'AN_CA')[1] = 10000;
  const tk = v => x.vao({ ceo: 'ceo', sx: 'sanxuat', kt: 'ketoan', sales: 'sales' }[v] + '@vidu.test'), app = (v, action, data, vaiThu) => x.goiApp({ action, token: tk(v), data, vaiThu }); // đồng hồ giả nhảy nhiều ngày nên mỗi lần gọi là một lần đăng nhập mới
  const ql = () => ma(x.goi({ action: 'moPhien', data: { ve: ma(app('ceo', 'veChamCong'), 'OK').ve } }), 'OK').ql; let qn = '', q0 = ''; const cc = (action, data) => { const h = new Date().toISOString().slice(0, 10); if (h !== qn) { qn = h; q0 = ql(); } return ma(x.goi({ action, ql: q0, data }), 'OK'); };
  ['Người Thử <b>A', 'Người Thử B', 'Người Thử C'].forEach(ten => cc('luuNV', { giaTri: { ten } })); return { tab, tk, app, cc };
}
const MUC = { loai: 'Chính thức', chucDanh: 'Thợ thử', bac: '1', muc: 7800000, xang: 260000, dienThoai: 130000, kpi: 1000000, dongBH: 'Có', cachThue: 'Lũy tiến', phuThuoc: 0, tuThang: '2027-01', thang: '2027-01', v: '' };
const NHAP = { thang: '2027-01', phep: 0, congTac: 0, bhxh: 0, tc1: '', tc2: '', tc3: '', tc4: '', tc5: '', khongKPI: '', sanPham: 0, thuong: 0, dieuChinh: 0, tamUng: 0, ghiChu: '', v: '' };
const ngayLam = (t, tu, den) => { const r = []; for (let i = tu; i <= den; i++) { const d = t + '-' + String(i).padStart(2, '0'); if (new Date(d + 'T00:00:00Z').getUTCDay()) r.push(d); } return r; };

const x = mayChu(), q = dung(x, '2026-12-28'), L = (a, d) => q.app('ceo', a, { thang: '2027-01', ...d }), cua = (r, m) => r.ds.find(y => y.ma === m), A = 'NV-001', B = 'NV-002', C = 'NV-003';
T('cài đặt hai lần chỉ tạo một bộ tab; mã nguồn không chứa mức tiền của công ty', () => {
  assert.deepStrictEqual(x.g.F.lu.map(s => s.ten), ['Chuc-danh', 'Thang-luong', 'Muc-luong', 'Cong-thang', 'Nhap-thang', 'Bang-luong', 'Thiet-lap']); assert.strictEqual(q.tab('Thiet-lap').d.filter(r => r[0] === 'HS_LE').length, 1);
  assert(/AN_CA: 0,/.test(fs.readFileSync(path.join(__dirname, '../apps-script/Luong.gs'), 'utf8')));
});
T('chỉ CEO: Kế toán, Sản xuất, Sales và cả CEO đang xem thử vai khác đều bị chặn ở mọi hành động', () => {
  ['taiLuong', 'layCongLuong', 'luuMucLuong', 'luuNhapLuong', 'chotLuong', 'moLuong'].forEach(a => { ['kt', 'sx', 'sales'].forEach(v => ma(q.app(v, a, { thang: '2027-01', lyDo: 'thử thôi' }), 'KHONG_CO_QUYEN')); ma(q.app('ceo', a, { thang: '2027-01' }, 'KETOAN'), 'KHONG_CO_QUYEN'); ma(x.goiApp({ action: a, data: {} }), 'HET_PHIEN'); });
  ['kt', 'sx', 'sales'].forEach(v => assert.strictEqual(ma(q.app(v, 'taiDuLieu', { phan: 'chinh' }), 'OK').luong, undefined)); assert.strictEqual(ma(q.app('ceo', 'taiDuLieu', { phan: 'chinh' }), 'OK').luong, true);
});
T('biểu thuế và công chuẩn', () => { const t = x.A.luThueLuyTien; assert.deepStrictEqual([0, 10e6, 30e6, 60e6, 100e6, 120e6].map(t), [0, 500000, 2500000, 8500000, 20500000, 27500000]); assert.deepStrictEqual(['2027-01', '2027-02', '2028-02'].map(x.A.luCongChuan), [26, 24, 25]); });
T('lấy giờ công: chưa có mức lương thì báo, chưa hết tháng thì không chốt; máy chủ chấm công hỏng thì giữ số cũ', () => {
  q.cc('luuLe', { ngay: '2027-01-01', ten: 'Tết' }); dat('2027-01-31 18:00');
  ngayLam('2027-01', 2, 31).forEach(ngay => q.cc('suaGio', { ma: A, ngay, vao: '07:00', ra: ngay === '2027-01-04' ? '19:00' : '16:00', lyDo: 'thử' })); // đủ 8 giờ một ngày
  q.cc('duyetTC', { ngay: '2027-01-04', dsNV: [A], tu: '17:00', den: '19:00', po: 'P1', viec: 'đan gấp' }); q.cc('suaGio', { ma: A, ngay: '2027-01-10', vao: '07:00', ra: '11:00', lyDo: 'thử' }); q.cc('duyetTC', { ngay: '2027-01-10', dsNV: [A], tu: '07:00', den: '11:00', po: 'P1', viec: 'đan gấp' }); q.cc('suaGio', { ma: A, ngay: '2027-01-01', vao: '07:00', ra: '09:00', lyDo: 'thử' }); q.cc('duyetTC', { ngay: '2027-01-01', dsNV: [A], tu: '07:00', den: '09:00', po: 'P1', viec: 'xuất hàng' });
  ngayLam('2027-01', 2, 13).forEach(ngay => q.cc('suaGio', { ma: B, ngay, vao: '07:00', ra: '17:00', lyDo: 'thử' })); ngayLam('2027-01', 2, 5).forEach(ngay => q.cc('suaGio', { ma: C, ngay, vao: '07:00', ra: '12:00', lyDo: 'thử' }));
  let r = ma(L('layCongLuong'), 'OK'); assert.deepStrictEqual([r.ds.length, r.chuan, r.ds[0].kq], [3, 26, null]); const c = cua(r, A).cong; assert.deepStrictEqual([c['Công'], c['Ngày lễ'], c['Tăng ca thường'], c['Tăng ca nghỉ'], c['Tăng ca lễ'], c['Giờ quá chuẩn']], [25, 1, 120, 240, 120, 1]);
  assert.deepStrictEqual([cua(r, B).cong['Công'], cua(r, B).cong['Giờ quá chuẩn']], [10, 10]); assert.strictEqual(cua(r, C).cong['Công'], 1.89); ma(L('chotLuong', { tong: 0 }), 'DU_LIEU');
  x.cat(false); ma(L('layCongLuong'), 'CHAM_CONG'); x.cat(true); assert.strictEqual(ma(L('taiLuong'), 'OK').ds.length, 3); ma(L('layCongLuong', { thang: '2027-03' }), 'DU_LIEU'); ma(L('layCongLuong', { thang: '2027-1' }), 'DU_LIEU');
});
T('người chính thức: từng khoản đúng theo tính tay', () => {
  let k = cua(ma(L('luuMucLuong', { ...MUC, nv: A }), 'OK'), A).kq;
  // 7.800.000 / 26 công; một giờ 37.500; tăng ca 2 giờ x2, Chủ nhật 4 giờ x2, lễ 2 giờ x3; hỗ trợ theo 25/26 công đi làm
  assert.deepStrictEqual([k.huong, k.luongCong, k.gioLuong, k.tangCa], [26, 7800000, 37500, 37500 * (4 + 8 + 6)]); assert.deepStrictEqual([k.an, k.xang, k.dienThoai, k.kpi, k.pt], [250000, 250000, 125000, 0, null]);
  assert.deepStrictEqual([k.bh, k.bhDN, k.thue], [819000, 1833000, 0]); assert.strictEqual(k.nhan, 7800000 + 675000 + 625000 - 819000); assert(k.nhac.some(t => /Chưa chấm KPI/.test(t)) && k.nhac.some(t => /1 giờ làm quá 8 giờ/.test(t)));
  assert.strictEqual(JSON.stringify(x.g.F.ch.find(s => s.ten === 'Nhat_ky').d).includes('7800000'), false);
});
T('KPI: đủ 5 tiêu chí mới tính, dưới 70% không thưởng, không xét phải có lý do', () => {
  const nh = (t, x0) => { const v = cua(ma(L('taiLuong'), 'OK'), A).vN; return L('luuNhapLuong', { ...NHAP, nv: A, v, ...t }); }, d = (a, b, c, e, f) => ({ tc1: a, tc2: b, tc3: c, tc4: e, tc5: f });
  let k = cua(ma(nh(d(100, 90, 100, 100, 80)), 'OK'), A).kq; assert.deepStrictEqual([k.pt, k.xep, k.kpi], [95.5, 'A', 955000]); k = cua(ma(nh(d(60, 60, 80, 60, 80)), 'OK'), A).kq; assert.deepStrictEqual([k.pt, k.xep, k.kpi], [66, 'D', 0]);
  k = cua(ma(nh(d(0, 100, '', 100, 100)), 'OK'), A).kq; assert(k.chan.some(t => /chưa đủ 5/.test(t))); [d(50, 1, 1, 1, 1), d(101, 1, 1, 1, 1), d(-1, 1, 1, 1, 1), { khongKPI: 'Có' }, { thuong: 100000 }, { phep: 0.3 }, { phep: 40 }, { tamUng: -5 }, { sanPham: 'abc' }].forEach(t => ma(nh(t), 'DU_LIEU'));
  k = cua(ma(nh({ ...d(100, 100, 100, 100, 100), khongKPI: 'Có', ghiChu: '=1+1' }), 'OK'), A); assert.deepStrictEqual([k.kq.kpi, k.nhap['Ghi chú']], [0, '=1+1']); ma(L('luuNhapLuong', { ...NHAP, nv: A, v: 'cũ' }), 'DA_DOI'); ma(L('luuNhapLuong', { ...NHAP, nv: 'NV-999' }), 'KHONG_THAY');
});
T('tạm ứng, điều chỉnh, thuế lũy tiến; tăng ca, điện thoại và ăn ca không chịu thuế', () => {
  const v = () => cua(ma(L('taiLuong'), 'OK'), A).vN; let k = cua(ma(L('luuNhapLuong', { ...NHAP, nv: A, v: v(), tc1: 100, tc2: 100, tc3: 100, tc4: 100, tc5: 100, thuong: 20000000, dieuChinh: -50000, tamUng: 1000000, ghiChu: 'thưởng thử' }), 'OK'), A).kq;
  const ct = 7800000 + 250000 + 1000000 + 20000000 - 50000, tt = ct - 819000 - 15500000; assert.deepStrictEqual([k.chiuThue, k.thue], [ct, Math.round(500000 + (tt - 10e6) * 0.1)]); assert.strictEqual(k.nhan, k.tong - 819000 - k.thue - 1000000);
  k = cua(ma(L('luuNhapLuong', { ...NHAP, nv: A, v: v(), tamUng: 90000000 }), 'OK'), A).kq; assert(k.nhan < 0 && k.chan.includes('Thực nhận bị âm')); ma(L('luuNhapLuong', { ...NHAP, nv: A, v: v() }), 'OK');
});
T('thử việc 85%, không KPI; thời vụ theo công, khấu trừ 10% từ ngưỡng; nghỉ nhiều thì không trừ bảo hiểm', () => {
  ma(L('luuMucLuong', { ...MUC, nv: B, loai: 'Thử việc' }), 'DU_LIEU'); let k = cua(ma(L('luuMucLuong', { ...MUC, nv: B, loai: 'Thử việc', dongBH: 'Không', cachThue: 'Khấu trừ 10%' }), 'OK'), B); assert.deepStrictEqual([k.kq.luongCong, k.kq.kpi, k.kq.bh, k.kq.thue], [Math.round(6630000 / 26 * 11), 0, 0, 0]); assert.strictEqual(k.muc['KPI tối đa'], 0);
  k = cua(ma(L('luuMucLuong', { ...MUC, nv: B, v: k.vM }), 'OK'), B); assert.strictEqual(k.kq.bh, 0); assert(k.kq.nhac.some(t => /14 ngày/.test(t))); // 10 công + 1 lễ, nghỉ 15 ngày
  k = cua(ma(L('luuNhapLuong', { ...NHAP, nv: B, phep: 2, tc1: 100, tc2: 100, tc3: 100, tc4: 100, tc5: 100 }), 'OK'), B).kq; assert.deepStrictEqual([k.huong, k.bh, k.kpi], [13, 819000, Math.round(1000000 * 10 / 26)]);
  k = cua(ma(L('luuMucLuong', { ...MUC, nv: C, loai: 'Thời vụ', chucDanh: '', muc: 400000, dongBH: 'Không', cachThue: 'Khấu trừ 10%' }), 'OK'), C); assert.deepStrictEqual([k.kq.luongCong, k.kq.an, k.kq.xang, k.kq.thue], [756000, 0, 0, 0]);
  k = cua(ma(L('luuMucLuong', { ...MUC, nv: C, v: k.vM, loai: 'Thời vụ', chucDanh: '', muc: 4000000, dongBH: 'Không', cachThue: 'Khấu trừ 10%' }), 'OK'), C); assert.strictEqual(k.kq.thue, 756000); k = cua(ma(L('luuMucLuong', { ...MUC, nv: C, v: k.vM, loai: 'Thời vụ', chucDanh: '', muc: 4000000, dongBH: 'Không', cachThue: 'Cam kết 08' }), 'OK'), C); assert.strictEqual(k.kq.thue, 0);
  [{ muc: 0 }, { muc: -1 }, { loai: 'X' }, { chucDanh: 'X' }, { cachThue: 'X' }, { phuThuoc: 1.5 }, { tuThang: '01/2027' }].forEach(t => ma(L('luuMucLuong', { ...MUC, nv: A, ...t }), 'DU_LIEU')); ma(L('luuMucLuong', { ...MUC, nv: A }), 'DA_DOI');
});
T('chốt: hết tháng, giờ lấy sau khi hết tháng, đúng tổng; chốt rồi thì không đổi được nữa', () => {
  dat('2027-02-02 08:00'); let r = ma(L('taiLuong'), 'OK'); ma(L('chotLuong', { tong: r.tong }), 'DU_LIEU'); r = ma(L('layCongLuong'), 'OK'); ma(L('chotLuong', { tong: r.tong + 1 }), 'DA_DOI'); const truoc = r.tong; r = ma(L('chotLuong', { tong: r.tong }), 'OK'); assert(r.chot && r.tong === truoc); ma(L('chotLuong', { tong: r.tong }), 'DA_CHOT');
  ma(L('layCongLuong'), 'DA_CHOT'); ma(L('luuNhapLuong', { ...NHAP, nv: A, v: cua(r, A).vN }), 'DA_CHOT'); ma(L('luuMucLuong', { ...MUC, nv: A, v: cua(r, A).vM }), 'DA_CHOT'); q.tab('Thiet-lap').d.find(y => y[0] === 'HS_LE')[1] = 9; assert.strictEqual(ma(L('taiLuong'), 'OK').tong, truoc); q.tab('Thiet-lap').d.find(y => y[0] === 'HS_LE')[1] = 3;
  assert(!/ds.*Thực nhận.*\d{6}/.test(JSON.stringify(x.g.F.ch.find(s => s.ten === 'Nhat_ky').d.slice(-3))));
});
T('tăng lương từ tháng sau không đổi tháng đã chốt; mở lại phải có lý do', () => {
  let r = ma(q.app('ceo', 'layCongLuong', { thang: '2027-02' }), 'OK'); r = ma(q.app('ceo', 'luuMucLuong', { ...MUC, nv: A, thang: '2027-02', tuThang: '2027-02', muc: 8000000, v: cua(r, A).vM }), 'OK'); assert.strictEqual(cua(r, A).muc['Mức lương'], 8000000); assert.strictEqual(cua(ma(L('taiLuong'), 'OK'), A).muc['Mức lương'], 7800000);
  ma(L('moLuong', { lyDo: '' }), 'DU_LIEU'); r = ma(L('moLuong', { lyDo: 'sửa giờ' }), 'OK'); assert.strictEqual(r.chot, null); assert.strictEqual(cua(r, A).muc['Mức lương'], 7800000); ma(L('moLuong', { lyDo: 'sửa giờ' }), 'KHONG_THAY');
});
T('còn ngày thiếu giờ hoặc đề nghị chưa duyệt thì không cho chốt', () => { q.cc('suaGio', { ma: A, ngay: '2027-01-05', vao: '07:00', ra: '16:00', lyDo: 'thử' }); const s = q.tab('Cong-thang').d, i = s[0].indexOf('Ngày thiếu giờ'), h = s.find(r => String(r[0]) === '2027-01|' + A); h[i] = 2; const r = ma(L('taiLuong'), 'OK'); assert(/2 ngày thiếu giờ/.test(cua(r, A).kq.chan[0])); ma(L('chotLuong', { tong: r.tong }), 'DU_LIEU'); });
assert(!x.nhatKy.length, x.nhatKy.join('\n')); console.log('Máy chủ lương: đạt ' + n + ' bài.');
if (process.argv[2] === 'may-chu') process.exit(0);

const { chromium } = require(process.env.PLAYWRIGHT || 'playwright'), O = (process.env.ANH || fs.mkdtempSync(path.join(os.tmpdir(), 'pefso-anh-'))) + path.sep; console.log('Ảnh chụp:', O);
thoiGianThat();
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: ['--lang=vi-VN'] }), loi = [], D = path.join(__dirname, '../docs'), G = 'https://pefso.test/demo/';
  const KIEU = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' }, nay = new Date().toISOString().slice(0, 7), ht = new Date(Date.UTC(+nay.slice(0, 4), +nay.slice(5) - 2, 1)).toISOString().slice(0, 7);
  try {
    for (const [w, hh, mob] of [[1280, 800, false], [375, 780, true]]) {
      const y = mayChu(), s = dung(y, ht + '-01'); thoiGianThat(); ngayLam(ht, 1, 28).forEach(ngay => s.cc('suaGio', { ma: A, ngay, vao: '07:00', ra: '16:00', lyDo: 'thử' }));
      const c = await b.newContext({ viewport: { width: w, height: hh }, isMobile: mob, hasTouch: mob, locale: 'vi-VN', serviceWorkers: 'block' }), g = await c.newPage(); g.setDefaultTimeout(8000); g.on('pageerror', e => loi.push(String(e))); g.on('console', m => m.type() === 'error' && loi.push(m.text()));
      await c.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'script.google.com') return r.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify((u.pathname.includes('CHAM') ? y.goi : y.goiApp)(JSON.parse(r.request().postData()))) }); if (u.pathname === '/demo/config.js') return r.fulfill({ contentType: 'text/javascript', body: 'window.PEFSO_CAU_HINH={API_URL:"https://script.google.com/macros/s/APP/exec",CLIENT_ID:"x",API_CHAM:"https://script.google.com/macros/s/CHAM/exec"}' }); let f = path.join(D, u.pathname.replace('/demo/', '')); if (u.pathname.endsWith('/')) f = path.join(f, 'index.html'); return fs.existsSync(f) ? r.fulfill({ contentType: KIEU[f.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404 }); });
      const co = t => g.waitForSelector('text=' + t), chu = o => g.innerText(o || 'main'), di = async p => { await g.evaluate(q0 => { location.hash = '#/' + q0; }, p); }, chup = async t => { const z = await g.evaluate('document.documentElement.scrollWidth-innerWidth'); if (z > 0) loi.push(`TRÀN NGANG ${t} ${w}: ${z}`); const nho = await g.evaluate(() => [...document.querySelectorAll('main button:not(.chu),main a.nut,nav a,dialog button,dialog input,dialog select')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 40).map(e => e.outerHTML.slice(0, 80))); if (nho.length) loi.push('NÚT NHỎ ' + t + ': ' + nho); await g.screenshot({ path: `${O}lu_${t}_${w}.png`, fullPage: true }); };
      const vai = async v => { await g.goto(G + 'logo.png'); await g.evaluate(t => localStorage.setItem('pefso_phien', t), s.tk(v)); await g.goto(G + '#/'); await g.waitForSelector('main h1'); };
      for (const v of ['kt', 'sx', 'sales']) { await vai(v); assert.strictEqual(await g.locator('a[href="#/luong"]').count(), 0); await di('luong'); await g.waitForSelector('main h1:has-text("Tổng quan")'); }
      await vai('ceo'); if (mob) { assert.strictEqual(await g.locator('nav a[href="#/luong"]').isVisible(), false); await g.click('nav >> text=Chấm công'); await g.click('main a[href="#/luong"]'); } else await g.click('nav a[href="#/luong"]');
      await g.waitForSelector('#luT0'); await g.click('#luT0'); await co('Chưa có giờ công tháng này'); await chup('trong'); await g.click('#lulay'); await co('Đã lấy giờ công của 3 người'); assert.strictEqual(await g.locator('text=Chưa có mức lương >> visible=true').count() >= 3, true); assert(await g.isDisabled('#luchot'));
      for (const [i, m0] of [A, B, C].entries()) { await di('luong/ng/' + m0); await g.click('#lumuc'); await g.selectOption('[name=chucDanh]', 'Thợ thử'); await g.selectOption('[name=bac]', '1'); assert.deepStrictEqual([await g.inputValue('[name=muc]'), await g.inputValue('[name=xang]')], ['7800000', '260000']); if (i) { await g.selectOption('[name=loai]', 'Thử việc'); assert.strictEqual(await g.inputValue('[name=dongBH]'), 'Không'); } else await chup('muc'); await g.click('dialog .chinh'); await g.waitForSelector('dialog', { state: 'detached' }); await co('Tổng thu nhập'); }
      await di('luong/ng/' + A); await g.click('#lunhap'); for (const [i, v] of [100, 90, 100, 100, 80].entries()) await g.fill(`[name=tc${i + 1}]`, String(v)); await g.fill('[name=thuong]', '500000'); await g.click('dialog .chinh'); await co('cần ghi chú lý do'); await g.fill('[name=ghiChu]', 'việc <i>gấp'); await chup('nhap'); await g.click('dialog .chinh'); await g.waitForSelector('dialog', { state: 'detached' }); assert(/955\.000 đ \(95,5%, loại A\)/.test(await chu()) && (await chu()).includes('việc <i>gấp')); await chup('nguoi');
      await di('luong/quydinh'); await co('Thợ thử'); await chup('quydinh'); await di('luong'); await g.waitForSelector('#luchot:not([disabled])'); await chup('chinh'); await g.click('#luchot'); await g.click('dialog .chinh'); await co('Đã chốt ngày'); await chup('chot');
      const [f] = await Promise.all([g.waitForEvent('download'), g.click('#luxls')]); assert(/^Pefso_Bang_luong_\d\d\.\d{4}\.xlsx$/.test(f.suggestedFilename())); await f.saveAs(O + 'bangluong-' + w + '.xlsx');
      await di('luong/ng/' + A); await co('đã chốt'); assert.strictEqual(await g.locator('#lumuc').count(), 0); await di('luong'); await g.click('#lumo'); await g.fill('[name=lyDo]', 'sửa giờ'); await g.click('dialog .chinh'); await g.waitForSelector('#luchot'); assert.deepStrictEqual(await g.evaluate(() => Object.keys(localStorage)), ['pefso_phien']); await c.close(); console.log('  đạt ở bề rộng ' + w);
    }
  } finally { await b.close(); console.log('lỗi:', loi); if (loi.length) process.exitCode = 1; }
})().catch(e => { console.error(e); process.exitCode = 1; });
