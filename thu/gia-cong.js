/* Kiểm thử phân hệ gia công (bản 1.7): đọc file đang dùng, đối chiếu, nhập lượt, chốt thử, quyền; rồi giao diện ở 1280 và 375.
   Chạy: node thu/gia-cong.js. Chỉ kiểm máy chủ: node thu/gia-cong.js may-chu. Giao diện cần playwright, Chrome và Python như tien-chi.js. */
require('./gia-lap-google.js'); const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), { execFileSync } = require('child_process');
function mayChu(nay) {
  const RealDate = Date, luc = RealDate.parse(nay + 'T09:00:00+07:00'); let lech = 0; // giữ ngày cố định để thử được đầu tháng, cuối năm
  class Ngay extends RealDate { constructor(...a) { if (a.length) super(...a); else super(luc + lech); } static now() { return luc + lech; } }
  const cu = global.Date; global.Date = Ngay; const nhatKy = [];
  const g = taoGoogle(duLieuThu(nay, true), { SHEET_KH: 'kh', SHEET_SP: 'sp', SHEET_GD: 'gd', SHEET_KHSX: 'kx', SHEET_NCC: 'nc', SHEET_CH: 'ch', SHEET_GC: 'gc', SHEET_GC_CU: 'gcu', CLIENT_ID: 'app' }), ten = Object.keys(g).filter(k => /[A-Z]\w+(App|Service|ities)$/.test(k)), R = p => fs.readFileSync(path.join(__dirname, '../apps-script', p), 'utf8');
  const m = new Function(...ten, 'console', R('Code.gs') + '\n' + R('GiaCong.gs') + ';return { doPost, dongBoHangNgay }')(...ten.map(k => g[k]), { error: x => nhatKy.push(String(x)), log() {} });
  const goi = y => JSON.parse(m.doPost({ postData: { contents: JSON.stringify(y) } }).t);
  const vao = e => { const r = goi({ action: 'dangNhap', credential: JSON.stringify({ aud: 'app', iss: 'https://accounts.google.com', exp: Date.now() / 1000 + 999, email_verified: 'true', email: e }) }); assert(r.ok, r.loi); return (action, data, vaiThu) => goi({ action, data, vaiThu, token: r.data.token }); };
  return { g, m, vao, nhatKy, tab: (f, t) => g.F[f].find(s => s.ten === t), qua: n => { lech += n * 864e5; }, xong: () => { global.Date = cu; } };
}
let n = 0; const T = (t, f) => { f(); n++; console.log('  đạt: ' + t); }, ma = (r, x) => { assert.strictEqual(r.ok ? 'OK' : r.ma, x, r.loi); return r.data; };
const HD = ['taiGiaCong', 'luotGiaCong', 'dongBoGC', 'luuLuotGC', 'huyLuotGC', 'luuKhoanGC', 'huyKhoanGC', 'chotThangGC', 'moThangGC', 'giaiThichGC', 'thietLapGC', 'xemCKGC', 'xuatCKGC'];

['2026-12-25', '2027-01-02', '2027-02-01'].forEach(nay => {
  const x = mayChu(nay), ceo = x.vao('ceo@vidu.test'), khac = ['sales', 'ketoan', 'sanxuat'].map(v => x.vao(v + '@vidu.test')), t1 = new Date(Date.parse(nay.slice(0, 8) + '01') - 864e5).toISOString().slice(0, 7), t0 = new Date(Date.parse(t1 + '-01') - 864e5).toISOString().slice(0, 7), tn = nay.slice(0, 7);
  console.log('Ngày ' + nay);
  T('chỉ CEO dùng được; vai khác, kể cả CEO xem thử, không biết có phần này', () => {
    khac.forEach(u => { HD.forEach(a => ma(u(a, {}), 'KHONG_CO_QUYEN')); assert.strictEqual(ma(u('taiDuLieu'), 'OK').giaCong, undefined); }); ['SANXUAT', 'KETOAN', 'SALES'].forEach(v => { ma(ceo('taiGiaCong', {}, v), 'KHONG_CO_QUYEN'); assert.strictEqual(ma(ceo('taiDuLieu', {}, v), 'OK').giaCong, undefined); });
    assert.strictEqual(ceo('taiDuLieu').data.giaCong, true); ma(ceo('HANH_DONG_GC'), 'KHONG_HO_TRO');
  });
  const truoc = JSON.stringify(x.g.F.gcu.map(s => s.d)); let r, N = (t, m) => r.thang.find(y => y.t === t).dong.find(y => y.ma === m);
  T('nạp file đang dùng: đúng tháng, đúng tiền, không ghi vào file đó, không chép số tài khoản', () => {
    r = ma(ceo('dongBoGC', {}), 'OK'); assert.strictEqual(r.vuaXong.them, 9); assert.strictEqual(JSON.stringify(x.g.F.gcu.map(s => s.d)), truoc); assert(!/SO-TK-KIN/.test(JSON.stringify(x.g.F.gc.map(s => s.d)) + JSON.stringify(r)));
    assert.deepStrictEqual(r.thang.map(t => t.t), [tn, t1, t0]); assert.strictEqual(N(t0, 'GC-0001').tong, 990000); assert.strictEqual(N(t0, 'GC-0001').lech, 0); assert.strictEqual(N(t0, 'GC-0002').lech, 0); assert.strictEqual(N(t0, 'GC-0002').tm, 'Tiền mặt');
    assert.strictEqual(N(t0, 'GC-0003').lech, 0); assert(/tạm coi là đã chi/.test(N(t0, 'GC-0003').tm)); // bảng lương để trống số tiền
    assert.strictEqual(N(t1, 'GC-0001').tong, 5950000 + 250000 + 200000); assert.strictEqual(N(t1, 'GC-0001').lech, 0); assert.strictEqual(N(t1, 'GC-0001').thue, true); assert.strictEqual(N(t1, 'GC-0002').lech, -100000); assert.strictEqual(r.thang[1].chuaRo, 1); assert.strictEqual(r.thang[0].coBang, false);
    assert.deepStrictEqual(r.demCanhBao, { 'thiếu PO': 1, 'thiếu đơn giá': 1, 'mã không có trong App': 1 }); assert.strictEqual(r.nguoi.find(y => y.ma === 'GC-0001').ton, 40 + 260 + 20 - 74 * 4);
  });
  T('bảng lương để trống số tiền: ghi được cách trả thật, hết tính là tiền mặt', () => {
    const y = N(t0, 'GC-0003'); assert.strictEqual(y.tam, true); assert.strictEqual(r.thang[2].tienMat, y.tong); assert(y.tong > 0); khac.forEach(u => ma(u('giaiThichGC', { thang: t0, nguoi: 'GC-0003', chu: 'x' }), 'KHONG_CO_QUYEN'));
    ma(ceo('giaiThichGC', { thang: t0, nguoi: 'GC-0003', chu: 'Đã chuyển khoản' }), 'OK'); r = ceo('taiGiaCong', {}).data; assert.strictEqual(r.thang[2].tienMat, 0); assert.strictEqual(N(t0, 'GC-0003').giai, 'Đã chuyển khoản'); x.tab('gc', 'Giai-thich').d.splice(1, 1);
  });
  T('cập nhật lại không đổi gì; chèn dòng không tính là sửa; sửa, bỏ, nhập muộn được ghi lại', () => {
    r = ma(ceo('dongBoGC', {}), 'OK'); assert.deepStrictEqual(r.vuaXong, { them: 0, sua: 0, bo: 0 }); assert.strictEqual(r.ngayDat, 1);
    const s = x.tab('gcu', 'NHẬP -XUẤT'), moi = s.d[4].slice(); moi[6] = 777; s.d.splice(4, 0, moi); s.d[6][6] = 5001; s.d.splice(7, 1); x.qua(1); r = ma(ceo('dongBoGC', {}), 'OK'); assert.deepStrictEqual(r.vuaXong, { them: 1, sua: 1, bo: 1 }); assert.deepStrictEqual([r.soSua, r.soMuon, r.ngayDat], [2, 1, 2]);
    const sua = r.thayDoi.find(y => y['Loại'] === 'Sửa'); assert(/về 5000/.test(sua['Trước']) && /về 5001/.test(sua['Sau']));
  });
  T('file đổi cột, mất dòng hoặc ngừng chia sẻ thì giữ số cũ và báo lỗi', () => {
    const s = x.tab('gcu', 'NHẬP -XUẤT'), so = x.tab('gc', 'So-cu').d.length, d = s.d; s.d = d.map(q => q.slice()); s.d[2][6] = 'Cột lạ'; ma(ceo('dongBoGC', {}), 'FILE_CU'); s.d = d.slice(0, 6); ma(ceo('dongBoGC', {}), 'FILE_CU');
    s.d = d; const f = x.g.F.gcu; delete x.g.F.gcu; ma(ceo('dongBoGC', {}), 'FILE_CU'); assert.throws(() => x.m.dongBoHangNgay()); x.g.F.gcu = f; assert.strictEqual(x.tab('gc', 'So-cu').d.length, so); r = ma(ceo('taiGiaCong', {}), 'OK'); assert.strictEqual(r.dongBo[0]['Kết quả'], 'Lỗi'); x.m.dongBoHangNgay(); assert.strictEqual(ceo('taiGiaCong', {}).data.dongBo[0]['Kết quả'], 'Xong');
  });
  T('ghi lý do chênh lệch; số lệch đổi thì phải xem lại', () => {
    ma(ceo('giaiThichGC', { thang: t1, nguoi: 'GC-0002', chu: '' }), 'DU_LIEU'); ma(ceo('giaiThichGC', { thang: t1, nguoi: 'GC-0001', chu: 'không lệch' }), 'KHONG_THAY'); ma(ceo('giaiThichGC', { thang: t1, nguoi: 'GC-0002', chu: '=HYPERLINK("x")' }), 'OK');
    r = ceo('taiGiaCong', {}).data; assert.strictEqual(r.thang[1].chuaRo, 0); assert.strictEqual(N(t1, 'GC-0002').giai, '=HYPERLINK("x")'); assert.strictEqual(x.tab('gc', 'Giai-thich').d[1][4], '=HYPERLINK("x")');
    const b = x.tab('gcu', 'B').d.find(q => q[1] === 'G2'); b[9] += 1; ma(ceo('dongBoGC', {}), 'OK'); assert.strictEqual(ceo('taiGiaCong', {}).data.thang[1].chuaRo, 1);
  });
  const L = (y, them) => ({ giaTri: { 'Mã GC': 'GC-0001', 'Ngày': nay, PO: 'PEF03', 'Lô': 'lo3', 'Mây giao (kg)': '', 'Bó mang về': '', ...y }, ...them });
  T('nhập lượt trên app: tiền do máy chủ tính, chặn số sai, người chưa duyệt, lượt trùng', () => {
    ma(ceo('luuLuotGC', L({ 'Mây giao (kg)': 20.5, 'Dây giao (cuộn)': 2, 'Đơn giá': 9999 })), 'OK'); const q = ma(ceo('luuLuotGC', L({ 'Bó mang về': 3000, 'Bó lỗi': 30, 'Phế phẩm (kg)': 0.5, 'Thành tiền': 1 })), 'OK'); assert.strictEqual(q.tien, 297000); assert.strictEqual(q.ton, 8); assert(/^GN-\d{4}-00002$/.test(q.so));
    ma(ceo('luuLuotGC', L({ 'Mây giao (kg)': 20.5, 'Dây giao (cuộn)': 2 })), 'GC_TRUNG'); [{}, { 'Bó mang về': 1.5 }, { 'Bó mang về': -1 }, { 'Bó mang về': 5, 'Bó lỗi': 6 }, { 'Mây giao (kg)': 900 }, { 'Mây giao (kg)': 'abc' }, { 'Bó mang về': 5, PO: '' }, { 'Mây giao (kg)': 5, 'Lô': '' }, { 'Mây giao (kg)': 5, 'Ngày': '2099-01-01' }, { 'Mây giao (kg)': 5, 'Ngày': '2026-02-31' }, { 'Mây giao (kg)': 5, 'Mã GC': 'GC-0004' }, { 'Mây giao (kg)': 5, 'Mã GC': 'NCC-0001' }].forEach(y => ma(ceo('luuLuotGC', L(y)), 'DU_LIEU'));
    ma(ceo('luuKhoanGC', { nguoi: 'GC-0001', thang: tn, loai: 'Công thời vụ', soTien: 250000, ghiChu: 'Một công' }), 'OK'); ma(ceo('luuKhoanGC', { nguoi: 'GC-0001', thang: tn, loai: 'Trừ', soTien: 50000, ghiChu: 'Ứng trước' }), 'OK'); ma(ceo('luuKhoanGC', { nguoi: 'GC-0001', thang: tn, loai: 'Trừ', soTien: 5, ghiChu: '' }), 'DU_LIEU');
    r = ma(ceo('taiGiaCong', { nguon: 'app' }), 'OK'); assert.strictEqual(r.thang.length, 1); assert.strictEqual(N(tn, 'GC-0001').tong, 497000); assert.strictEqual(ceo('taiGiaCong', {}).data.thang.find(t => t.t === tn).dong.find(y => y.ma === 'GC-0001').tienBo, 396000); // hai nguồn không cộng lẫn
  });
  T('hủy lượt cần lý do và đúng bản mới; chốt tháng khóa số trên app', () => {
    const l = ma(ceo('luotGiaCong', { nguon: 'app', nguoi: 'GC-0001' }), 'OK').luot.find(y => y.kg); ma(ceo('huyLuotGC', { so: l.ref, v: l._v, lyDo: '' }), 'DU_LIEU'); ma(ceo('huyLuotGC', { so: l.ref, v: 'cu', lyDo: 'nhập nhầm' }), 'DA_DOI'); ma(ceo('huyLuotGC', { so: l.ref, v: l._v, lyDo: 'nhập nhầm' }), 'OK'); assert.strictEqual(ceo('taiGiaCong', { nguon: 'app' }).data.nguoi.find(y => y.ma === 'GC-0001').kg, 0);
    ma(ceo('chotThangGC', { nguon: 'app', thang: tn, tong: 1 }), 'DA_DOI'); ma(ceo('chotThangGC', { nguon: 'app', thang: tn, tong: 497000 }), 'OK'); ma(ceo('chotThangGC', { nguon: 'app', thang: tn, tong: 497000 }), 'DA_CHOT'); ma(ceo('luuLuotGC', L({ 'Mây giao (kg)': 9 })), 'DA_CHOT'); ma(ceo('luuKhoanGC', { nguoi: 'GC-0001', thang: tn, loai: 'Trừ', soTien: 5, ghiChu: 'abc' }), 'DA_CHOT');
    ma(ceo('moThangGC', { nguon: 'app', thang: tn, lyDo: 'sửa số' }), 'OK'); ma(ceo('luuLuotGC', L({ 'Mây giao (kg)': 9 })), 'OK');
  });
  T('chốt số của file đang dùng rồi có người sửa sổ thì báo', () => {
    const q = ceo('taiGiaCong', {}).data.thang.find(t => t.t === t0); ma(ceo('chotThangGC', { thang: t0, tong: q.tong }), 'OK'); const s = x.tab('gcu', 'NHẬP -XUẤT').d.find(y => y[2] === 'g1' && y[6] === 10000); s[6] = 10100; ma(ceo('dongBoGC', {}), 'OK'); const k = ceo('taiGiaCong', {}).data.thang.find(t => t.t === t0).chot.khac; assert.strictEqual(k.length, 1); assert.strictEqual(k[0].sau - k[0].truoc, 10000);
    ma(ceo('chotThangGC', { thang: t1, tong: ceo('taiGiaCong', {}).data.thang[1].tong }), 'DU_LIEU'); // còn lượt thiếu đơn giá
  });
  T('chuyển khoản theo lô: chỉ tháng đã chốt, tài khoản đã duyệt, đúng số đang thấy, không trả hai lần', () => {
    const xem = t => ceo('xemCKGC', { thang: t }), xuat = o => ceo('xuatCKGC', { thang: t0, ...o }); ma(xem(t1), 'CHUA_CHOT'); ma(xem(t0), 'CHOT_CU'); ma(xuat({ chon: [{ ma: 'GC-0001', tk: 'TK-0004', tien: 990000 }] }), 'CHOT_CU');
    ma(ceo('moThangGC', { thang: t0, lyDo: 'sổ sửa' }), 'OK'); ma(ceo('chotThangGC', { thang: t0, tong: ceo('taiGiaCong', {}).data.thang.find(t => t.t === t0).tong }), 'OK');
    assert(xem(t0).data.ds.find(y => y.ma === 'GC-0001').nhac.some(c => /Đang lệch/.test(c))); ma(ceo('giaiThichGC', { thang: t0, nguoi: 'GC-0001', chu: 'sổ sửa sau' }), 'OK'); // lệch chưa rõ thì không chọn sẵn
    const N1 = ceo('taiGiaCong', {}).data.thang.find(t => t.t === t0).dong.find(y => y.ma === 'GC-0001').tong, nkTruoc = x.tab('ch', 'Nhat_ky').d.length, r0 = xem(t0), d = ma(r0, 'OK').ds, P = m => d.find(y => y.ma === m); assert(!/0099000/.test(JSON.stringify(r0)), 'màn hình xem không có số tài khoản đầy đủ'); assert.strictEqual(P('GC-0001').tk.duoi, '0001'); assert.deepStrictEqual(P('GC-0001').nhac, []); assert.strictEqual(P('GC-0001').tien, N1); assert(P('GC-0002').nhac.includes('Tiền mặt'));
    if (P('GC-0003')) assert(/chờ CEO duyệt/.test(P('GC-0003').khong));
    const A = { ma: 'GC-0001', tk: 'TK-0004', tien: N1 }, B = { ma: 'GC-0002', tk: 'TK-0005', tien: P('GC-0002').tien };
    ma(xuat({}), 'DU_LIEU'); ma(xuat({ chon: [A, A] }), 'DU_LIEU'); ma(xuat({ chon: [{ ma: '__proto__' }] }), 'DU_LIEU'); ma(xuat({ chon: [null] }), 'DU_LIEU'); ma(xuat({ chon: [{ ...A, tien: 1 }] }), 'DA_DOI'); ma(xuat({ chon: [{ ...A, tk: 'TK-0005' }] }), 'DA_DOI'); if (P('GC-0003')) ma(xuat({ chon: [{ ma: 'GC-0003', tk: 'TK-0006', tien: P('GC-0003').tien }] }), 'KHONG_XUAT');
    assert.strictEqual(x.tab('gc', 'Xuat-CK').d.length, 1); assert.strictEqual(x.tab('ch', 'Nhat_ky').d.length, nkTruoc);
    const kq = ma(xuat({ chon: [A] }), 'OK'); assert.deepStrictEqual(kq, { ds: [{ ma: 'GC-0001', ten: 'NGƯỜI THỬ A', stk: '0099000000001', nganHang: 'Vietcombank', tien: N1 }], tong: N1 });
    ma(xuat({ chon: [A, B] }), 'DA_XUAT'); ma(xuat({ chon: [B] }), 'OK'); ma(xuat({ chon: [A], lai: true }), 'OK'); assert.strictEqual(x.tab('gc', 'Xuat-CK').d.length, 4); assert.strictEqual(xem(t0).data.ds.find(y => y.ma === 'GC-0001').da.length, 2);
    ma(ceo('moThangGC', { thang: t0, lyDo: 'thử' }), 'OK'); ma(ceo('chotThangGC', { thang: t0, tong: ceo('taiGiaCong', {}).data.thang.find(t => t.t === t0).tong }), 'OK'); ma(xuat({ chon: [A] }), 'DA_XUAT'); // mở lại rồi chốt lại vẫn nhớ đã xuất
    assert(!/0099000/.test(JSON.stringify(x.g.F.gc.map(s => s.d)) + JSON.stringify(x.tab('ch', 'Nhat_ky').d)), 'nhật ký không có số tài khoản đầy đủ'); assert(x.tab('ch', 'Nhat_ky').d.some(y => y[2] === 'Xuất danh sách chuyển khoản gia công'));
  });
  T('đổi đơn giá chỉ áp dụng lượt mới; có nhật ký; không động vào đề nghị chi', () => {
    ma(ceo('thietLapGC', { DON_GIA: 0, DINH_MUC_G: 4, MUC_NHAC_THUE: 5000000 }), 'DU_LIEU'); ma(ceo('thietLapGC', { DON_GIA: 120, DINH_MUC_G: 3.8, MUC_NHAC_THUE: 5000000 }), 'OK'); assert.strictEqual(ma(ceo('luuLuotGC', L({ 'Bó mang về': 10 })), 'OK').tien, 1200); assert.strictEqual(ceo('taiGiaCong', { nguon: 'app' }).data.nguoi.find(y => y.ma === 'GC-0001').tienBo, 298200);
    const nk = x.tab('ch', 'Nhat_ky').d.map(y => y[2]); ['Ghi lượt gia công', 'Hủy lượt gia công', 'Chốt tháng gia công', 'Mở lại tháng gia công', 'Giải thích lệch gia công', 'Sửa thiết lập gia công'].forEach(v => assert(nk.includes(v), v)); assert.strictEqual(x.tab('gd', 'De-nghi-chi').d.length, 4); assert.deepStrictEqual(x.nhatKy.filter(y => !/Không mở được file/.test(y)), []);
  });
  x.xong();
});
T('caiDatGiaCong: tạo file mới đủ tab, hẹn giờ một lần, chạy lại không tạo thêm', () => {
  const tt = { SHEET_KH: 'kh', SHEET_SP: 'sp', SHEET_GD: 'gd', SHEET_KHSX: 'kx', SHEET_NCC: 'nc', SHEET_CH: 'ch', SHEET_GC_CU: 'gcu' }, du = duLieuThu('2026-12-25', true); delete du.gc;
  const g = taoGoogle(du, tt), P = Object.getPrototypeOf(g.F.gcu[0]), hen = [], log = []; let taoFile = 0; P.getMaxColumns = function () { return 26; };
  const them = t => { const s = Object.create(P); Object.assign(s, { ten: t, d: [], max: 1000, cam: [], luaChon: {} }); return s; };
  const mo = id => { const f = g.F[id]; if (!f) throw Error('mở'); return { getId: () => id, getUrl: () => 'u', getName: () => id, getSheets: () => f.slice(), getSheetByName: t => f.find(s => s.ten === t) || null, insertSheet: t => { const s = them(t); f.push(s); return s; }, deleteSheet: s => f.splice(f.indexOf(s), 1) }; };
  g.SpreadsheetApp = { flush() {}, openById: mo, create: () => { taoFile++; g.F.moi = [them('Trang tính1')]; return mo('moi'); } };
  const H = { timeBased: () => H, everyDays: () => H, atHour: () => H, inTimezone: () => H, create: () => hen.push(H.ten) }; g.ScriptApp = { getProjectTriggers: () => hen.map(x => ({ getHandlerFunction: () => x })), newTrigger: x => { H.ten = x; return H; }, deleteTrigger: () => hen.pop() };
  const ten = Object.keys(g).filter(k => /[A-Z]\w+(App|Service|ities)$/.test(k)), R = p => fs.readFileSync(path.join(__dirname, '../apps-script', p), 'utf8');
  const m = new Function(...ten, 'console', R('Code.gs') + '\n' + R('GiaCong.gs') + ';return { caiDatGiaCong, ngungDongBoGiaCong }')(...ten.map(k => g[k]), { log: x => log.push(x), error: x => log.push('LỖI ' + x) });
  m.caiDatGiaCong(); m.caiDatGiaCong(); assert.strictEqual(taoFile, 1); assert.deepStrictEqual(hen, ['dongBoHangNgay']); assert(!log.some(x => /LỖI/.test(x)));
  assert.deepStrictEqual(g.F.moi.map(s => s.ten), ['So-cu', 'Bang-cu', 'Luot', 'Khoan-khac', 'Bang-thang', 'Giai-thich', 'Thay-doi', 'Dong-bo', 'Thiet-lap', 'Xuat-CK']); assert.strictEqual(g.F.moi[0].d.length, 10); assert.strictEqual(g.F.moi[8].d.length, 4); m.ngungDongBoGiaCong(); assert.strictEqual(hen.length, 0);
});
console.log('Máy chủ gia công: đạt ' + n + ' bài.');
if (process.argv[2] === 'may-chu') process.exit(0);

const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), [path.join(__dirname, 'dung-ban-thu.py')], { stdio: 'inherit' });
const URL_ = 'file:///' + path.join(__dirname, 'ban-thu.html').replace(/\\/g, '/').replace(/^\//, ''), O = (process.env.ANH || fs.mkdtempSync(path.join(os.tmpdir(), 'pefso-anh-'))) + path.sep; console.log('Ảnh chụp:', O);
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: ['--lang=vi-VN'] }), loi = [];
  try {
    await Promise.all([[1280, 800, false], [375, 780, true]].map(async ([w, hh, mob]) => {
      const c = await b.newContext({ viewport: { width: w, height: hh }, isMobile: mob, hasTouch: mob, locale: 'vi-VN' }), g = await c.newPage(); g.setDefaultTimeout(8000); g.on('pageerror', e => loi.push(String(e))); g.on('console', m => m.type() === 'error' && !/ERR_FILE_NOT_FOUND/.test(m.text()) && loi.push(m.text()));
      const chu = s => g.innerText(s || 'main'), bao = t => g.waitForSelector(`#thongbao >> text=${t}`), chup = async t => { const x = await g.evaluate('document.documentElement.scrollWidth-innerWidth'); if (x > 0) loi.push(`TRÀN NGANG ${t} ${w}: ${x}`); const nho = await g.evaluate(() => [...document.querySelectorAll('main a.nut, main button:not(.chu), dialog button, main select, main .gck:not(.x), main input:not(.gck *):not([type=hidden])')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43).map(e => e.outerHTML.slice(0, 80))); if (nho.length) loi.push(`Ô BẤM NHỎ ${t} ${w}: ${nho}`); await g.screenshot({ path: `${O}gc_${t}_${w}.png`, fullPage: true }); };
      const vai = async v => { if (await g.locator('.toi').count()) { await g.click('.toi'); await g.click('#tk3'); } await g.click(`[data-e=${v}]`); await g.waitForSelector('main h1'); }, mo = async (p, t) => { await g.evaluate(x => { location.hash = '#/' + x; }, p); await g.waitForSelector(`main h1:has-text("${t}")`); };
      await g.goto(URL_);
      for (const v of ['sanxuat', 'ketoan', 'sales']) { await vai(v); assert.strictEqual(await g.locator('nav >> text=Gia công').count(), 0); await mo('giacong', 'Tổng quan'); }
      await g.evaluate(() => { const f = window.PEFSO_MAY_CHU_THU; window.DEM = {}; window.PEFSO_MAY_CHU_THU = t => { const a = JSON.parse(t).action; DEM[a] = (DEM[a] || 0) + 1; return f(t); }; });
      await vai('ceo'); await g.click('nav >> text=Gia công'); await g.waitForSelector('text=Chưa có số liệu. Hãy bấm Cập nhật ngay'); assert.deepStrictEqual(await g.evaluate('[DEM.taiGiaCong, DEM.taiDuLieu, DEM.taiChi]'), [1, 1, 1]); await g.click('#gccapnhat'); await bao('Đã cập nhật: thêm 9'); assert(/1\/2/.test(await chu('.gco'))); await chup('chinh');
      await g.fill('#gctim', 'thu a'); assert.strictEqual(await g.locator('#gcds li').count(), 1); await g.click('ul.ds a:has-text("Lệch 1 chỗ")'); await g.waitForSelector('main h1:has-text("Tháng")'); assert(/Kiểm tra thuế/.test(await chu()) && /ít hơn 100\.000 đ/.test(await chu())); await chup('thang');
      await g.click('[data-giai]'); await g.fill('[name=chu]', 'Trả bù <b>tháng trước'); await g.click('dialog .chinh'); await bao('Đã ghi'); await g.waitForSelector('text=Đã rõ'); assert((await chu()).includes('Trả bù <b>tháng trước')); assert(!/Lệch 1 chỗ/.test(await chu()));
      await mo('giacong/ng/GC-0001', 'Người Thử A'); await g.waitForSelector('#gcluot li'); assert.strictEqual(await g.locator('#gcluot li').count(), 3); assert.strictEqual(await g.locator('[data-huy]').count(), 0); await chup('nguoi'); await g.click('[data-lui]'); await mo('giacong/thaydoi', 'Thay đổi trong sổ'); await chup('thaydoi');
      await mo('giacong/moi', 'Nhập lượt'); await g.click('#gcluu'); await bao('Hãy chọn người'); await g.click('#gcng'); await g.waitForSelector('.hopchon'); assert(!/Người Thử D/.test(await chu('.hopchon'))); await g.click('.hopchon [data-v="GC-0002"]'); assert(/Đang giữ theo sổ/.test(await chu()));
      const chonKhac = async (t, v) => { await g.selectOption(`label:has([name="${t}"]) select`, '__khac'); await g.fill(`[name="${t}"]`, v); }; await chonKhac('PO', 'PEF03'); await chonKhac('Lô', 'LO3'); await g.fill('[name="Mây giao (kg)"]', '18.5'); await g.fill('[name="Dây giao (cuộn)"]', '2'); await g.fill('[name="Bó mang về"]', '4000'); await g.fill('[name="Bó lỗi"]', '60'); await g.evaluate(() => document.querySelector('#thongbao').onclick()); assert(/394\.000 đ/.test(await chu('#gctinh')) && /nhiều hơn số đang giữ/.test(await chu('#gctinh'))); await chup('nhap');
      await g.click('#gcluu'); await bao('Đã lưu GN-'); await g.waitForSelector('#gcng:has-text("Chọn người")'); await mo('giacong/ng/GC-0002', 'Người Thử B'); await g.waitForSelector('[data-huy]'); await g.click('#gckhoan'); await g.fill('[name=soTien]', '250000'); await g.fill('[name=ghiChu]', 'Một công'); await chup('khoan'); await g.click('dialog .chinh'); await bao('Đã thêm khoản'); await g.waitForSelector('[data-huyk]'); await chup('nguoiapp');
      await mo('giacong', 'Gia công'); assert(/644\.000 đ/.test(await chu('.gco'))); await g.click('.gco a >> nth=0'); await g.click('#gcchot'); await g.click('dialog .chinh'); await bao('Đã chốt thử'); await g.waitForSelector('#gcmo'); await chup('chot'); await g.click('text=Xuất file Sacombank'); await g.waitForSelector('#gckxuat'); assert(/Đã chọn 1 người/.test(await chu())); assert(!/0099000/.test(await g.content().then(t => t.split('id="app"')[1].split('id="thongbao"')[0]))); await chup('chuyenkhoan');
      const [tai] = await Promise.all([g.waitForEvent('download'), g.click('#gckxuat')]); const f = path.join(O, 'ck-' + w + '.xlsx'); await tai.saveAs(f); const nd = fs.readFileSync(f).toString('utf8'); assert(/Pefso_CK_gia_cong_\d\d\.\d{4}\.xlsx/.test(tai.suggestedFilename())); ['0099000000002', 'NGUOI NHAN HO B', 'LPB-NH TMCP Loc Phat Viet Nam', '<v>644000</v>', 'Pefso TT luong thang'].forEach(t => assert(nd.includes(t), t)); await bao('Đã tạo file');
      await g.click('#gckxuat'); await g.waitForSelector('dialog >> text=trả tiền hai lần'); await g.keyboard.press('Escape'); await g.uncheck('[data-i]'); assert(await g.isDisabled('#gckxuat')); await mo('giacong/ng/GC-0002', 'Người Thử B'); await g.click('[data-huy]'); await g.fill('[name=lyDo]', 'thử'); await g.fill('[name=lyDo]', 'nhập nhầm'); await g.click('dialog .chinh'); await g.waitForSelector('dialog >> text=đã chốt');
      console.log('  đạt ở bề rộng ' + w);
    }));
  } finally { await b.close(); }
  console.log('lỗi:', loi); process.exitCode = loi.length ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
