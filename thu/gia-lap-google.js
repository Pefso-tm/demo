/* Giả lập phần dịch vụ Google mà Code.gs dùng, để chạy thử không cần file thật. */
(function (G) {
  function o(v) {
    if (typeof v !== 'string') return v;
    if (v[0] === "'") return v.slice(1);
    if (/^\d{4}-\d\d-\d\d$/.test(v)) return new Date(v + 'T00:00:00+07:00'); // như Google thật: ngày trả về theo múi giờ của dự án (giờ Việt Nam), dù file khai GMT
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    if (v[0] === '+' ) return '#ERROR!';
    return v;
  }
  var CAM_KH = ['Dòng hàng', 'Đã lập lệnh', 'Đã làm', 'Đã đóng gói', 'Đã giao', 'Còn phải làm', 'Còn phải giao', 'Tiến độ', 'Số ngày còn lại', 'Cảnh báo', 'Năm'];
  /* cam: các cột công thức, ghi vào là báo lỗi. luaChon: danh sách chọn sẵn theo cột, dạng { số cột: [giá trị] }. */
  function Sheet(ten, hang) { this.ten = ten; this.d = hang.map(function (r) { return r.slice(); }); this.max = Math.max(1000, hang.length); var ct = { 'Giao-hang': ['SKU', 'Tiến độ'], 'Ke-hoach': CAM_KH }[ten] || []; this.cam = hang[0].map(function (x, i) { return ct.indexOf(x) >= 0 ? i : -1; }).filter(function (i) { return i >= 0; }); this.luaChon = {}; }
  function quyTac(ds) { return { getCriteriaType: function () { return 'DS'; }, getCriteriaValues: function () { return [ds, true]; }, copy: function () { var m = ds, q = { requireValueInList: function (x) { m = x; return q; }, build: function () { return quyTac(m); } }; return q; } }; }
  Sheet.prototype = {
    setName: function (t) { this.ten = t; }, getName: function () { return this.ten; }, setFrozenRows: function () {}, getMaxRows: function () { return this.max; }, insertRowsAfter: function (h, n) { this.max += n; },
    getLastRow: function () { return this.d.length; }, getLastColumn: function () { return this.d[0].length; },
    getDataRange: function () { return this.getRange(1, 1, this.d.length, this.d[0].length); }, deleteRow: function (h) { this.d.splice(h - 1, 1); this.max--; },
    getRange: function (r, c, nr, nc) {
      var s = this; nr = nr || 1; nc = nc || 1; if (r + nr - 1 > s.max) throw new Error('Ngoài phạm vi trang tính');
      return {
        getValues: function () { var k = []; for (var i = 0; i < nr; i++) { k.push([]); for (var j = 0; j < nc; j++) { var v = (s.d[r - 1 + i] || [])[c - 1 + j]; k[i].push(v === undefined ? '' : v); } } return k; },
        setValues: function (v) { if (s.chiDoc) throw new Error('File chỉ đọc'); if (v.length !== nr || v[0].length !== nc) throw new Error('Sai kích thước'); if ((s.cam || []).some(function (k) { return k >= c - 1 && k < c - 1 + nc; })) throw new Error('Ghi vào cột công thức của ' + s.ten); for (var i = 0; i < nr; i++) for (var j = 0; j < nc; j++) { while (s.d.length < r + i) s.d.push([]); s.d[r - 1 + i][c - 1 + j] = o(v[i][j]); } },
        getFormulaR1C1: function () { var v = this.getValues()[0][0]; return typeof v === 'string' && v[0] === '=' ? v : ''; }, clearContent: function () { if (s.chiDoc) throw new Error('File chỉ đọc'); for (var i = 0; i < nr; i++) for (var j = 0; j < nc; j++) if (s.d[r - 1 + i]) s.d[r - 1 + i][c - 1 + j] = ''; while (s.d.length > 1 && s.d[s.d.length - 1].every(function (x) { return x === '' || x === undefined; })) s.d.pop(); }, setFormulaR1C1: function (v) { this.setValue(v); }, setValue: function (v) { this.setValues([[v]]); }, setDataValidation: function () {},
        getDataValidations: function () { var k = []; for (var i = 0; i < nr; i++) k.push([s.luaChon[c] ? quyTac(s.luaChon[c]) : null]); return k; }, setDataValidations: function (v) { if (v.length !== nr) throw new Error('Sai kích thước'); if (v[0][0]) s.luaChon[c] = v[0][0].getCriteriaValues()[0]; }
      };
    }
  };
  G.taoGoogle = function (files, thuocTinh) {
    var cache = {}, F = {};
    Object.keys(files).forEach(function (id) { F[id] = Object.keys(files[id]).map(function (t) { var x = new Sheet(t, files[id][t]); x.chiDoc = id === 'gcu'; return x; }); }); // gcu: file gia công đang dùng, ghi vào là lỗi
    var dem = 0, FILE = { root: { name: 'root', parents: [] } };
    /* Drive giả: tạo thư mục, tải file lên, đọc, chuyển thư mục. Đặt FILE.hong = true để thử lúc Drive lỗi. */
    function drive(u, o) {
      function tra(m, x, byte) { return { getResponseCode: function () { return m; }, getContentText: function () { return JSON.stringify(x); }, getBlob: function () { return { getBytes: function () { return byte; } }; } }; }
      if (FILE.hong) return tra(500, { error: 'hong' }); if (o.headers.Authorization !== 'Bearer the-thu') return tra(401, {});
      var ma = (/files\/([^?]+)/.exec(u) || [])[1], x, id; if (ma && (!FILE[ma] || FILE[ma].xoa)) return tra(404, {});
      if (/^upload/.test(u.split('googleapis.com/')[1])) { var p = o.payload.split('\r\n\r\n'); x = JSON.parse(p[1].split('\r\n--')[0]); x.b64 = p[2].split('\r\n--')[0]; }
      else if (o.method === 'post') x = JSON.parse(o.payload);
      if (x) { if ((x.parents || []).some(function (q) { return !FILE[q] || FILE[q].xoa; })) return tra(404, {}); if ((x.parents || []).some(function (q) { return FILE[q].rac; })) return tra(200, { id: 'RAC', trashed: true }); id = 'FILE-DRIVE-' + Object.keys(FILE).length; x.parents = x.parents || ['root']; FILE[id] = x; return tra(200, { id: id }); }
      if (o.method === 'patch') { FILE[ma].parents = [/addParents=([^&]+)/.exec(u)[1]]; return tra(200, {}); }
      if (/alt=media/.test(u)) return tra(200, {}, giaiMa(FILE[ma].b64)); return tra(200, { parents: FILE[ma].parents });
    }
    function giaiMa(s) { return Array.prototype.map.call(atob(s), function (c) { var n = c.charCodeAt(0); return n > 127 ? n - 256 : n; }); }
    return {
      F: F, cache: cache, FILE: FILE, ScriptApp: { getOAuthToken: function () { return 'the-thu'; } },
      SpreadsheetApp: { DataValidationCriteria: { VALUE_IN_LIST: 'DS' }, flush: function () {}, openById: function (id) { if (!F[id]) throw new Error('Không mở được file'); return { getName: function () { return id; }, getSheets: function () { return F[id].slice(); }, getSheetByName: function (t) { return F[id].filter(function (s) { return s.ten === t; })[0] || null; }, getSpreadsheetTimeZone: function () { return 'Etc/GMT'; } }; } },
      PropertiesService: { getScriptProperties: function () { return { getProperty: function (k) { return thuocTinh[k] || null; }, setProperty: function (k, v) { thuocTinh[k] = v; }, getProperties: function () { return Object.assign({}, thuocTinh); }, deleteProperty: function (k) { delete thuocTinh[k]; } }; } },
      CacheService: { getScriptCache: function () { return { get: function (k) { return cache[k] || null; }, put: function (k, v) { cache[k] = v; }, remove: function (k) { delete cache[k]; } }; } },
      LockService: { getScriptLock: function () { return { tryLock: function () { return true; }, releaseLock: function () {} }; } },
      ContentService: { MimeType: { JSON: 1 }, createTextOutput: function (t) { return { t: t, setMimeType: function () { return this; } }; } },
      UrlFetchApp: { fetch: function (u, o) { if (u.indexOf('https://www.googleapis.com/') === 0) return drive(u, o); var t; try { t = JSON.parse(decodeURIComponent(u.split('id_token=')[1])); } catch (e) { t = null; } return { getResponseCode: function () { return t ? 200 : 400; }, getContentText: function () { return JSON.stringify(t); } }; } },
      Utilities: {
        DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
        getUuid: function () { dem++; return ('00000000' + dem).slice(-8) + '-' + (Math.random().toString(16) + '000000000000000').slice(2, 14) + '-0000-0000-00000'; },
        computeDigest: function (a, s) { var k = []; for (var n = 0; n < 4; n++) { var x = 2166136261 ^ (n * 7919); for (var i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); k.push(x >>> 0); } return k; },
        base64Decode: giaiMa,
        base64Encode: function (k) { if (k.length !== 4 || k.every(function (x) { return x < 256; })) { var t = ''; k.forEach(function (x) { t += String.fromCharCode(x & 255); }); return btoa(t); } return k.map(function (x) { return ('0000000' + x.toString(16)).slice(-8); }).join(''); },
        formatDate: function (d, z, f) { var t = new Date(d.getTime() + (z === 'Asia/Ho_Chi_Minh' ? 252e5 : 0)).toISOString(); return f.length > 10 ? t.slice(0, 10) + ' ' + t.slice(11, 19) : t.slice(0, 10); }
      }
    };
  };
  /* Dữ liệu hư cấu: tên khách, email và giá đều không có thật. */
  G.duLieuThu = function (nay, coGC) { // coGC: thêm người gia công vào danh sách nhà cung cấp
    function n(k) { return new Date(Date.parse(nay + 'T00:00:00+07:00') + k * 864e5); }
    var kh = ['Ma_KH', 'Ma_cu', 'Ten_cong_ty', 'Nguoi_lien_he', 'Thi_truong', 'Vai_tro', 'Email', 'Email_khac', 'Dien_thoai', 'WhatsApp', 'Xac_minh_WhatsApp', 'Link_WhatsApp', 'Muc_uu_tien', 'Nguoi_phu_trach', 'Trang_thai', 'Dong_san_pham', 'Ghi_chu'];
    var ten = [['Bakkerij Voorbeeld', 'Hà Lan', 'Banneton', 'Đã mua'], ['Example Bakes Ltd', 'Anh', 'Banneton', 'Đã đặt đơn'], ['Panadería Ejemplo', 'Tây Ban Nha', 'Banneton', 'Mẫu'], ['Demo Fragrance Co', 'Mỹ', 'Que mây', 'Đã mua'], ['Muster Duft GmbH', 'Đức', 'Que mây', 'Hỏi hàng'], ['Sample Garden Pty', 'Úc', 'Tre', 'Hỏi hàng'], ['Atelier Exemple', 'Pháp', 'Khác', 'Hỏi hàng'], ['Test Kitchen Supply', 'Canada', 'Banneton', 'Hỏi hàng']];
    var P = [['BN-R185-01', 'Round banneton', 'Ø18.5 × H8 cm', 'Basket'], ['BN-R220-01', 'Round banneton', 'Ø22 × H9 cm', 'Basket'], ['BN-L310-01', 'Oblong banneton', '31 × 13 × H7 cm', 'Basket'], ['BN-B380-01', 'Baguette banneton', '38 × 10 × H7 cm', 'Basket'], ['LN-R220-01', 'Round liner', 'Ø22 cm', 'Liner'], ['LN-L310-01', 'Oblong liner', '31 × 13 cm', 'Liner'], ['AC-BS150-01', 'Bench scraper', '15 × 11 cm', 'Accessory'], ['AC-FS120-01', 'Bowl scraper', '12 × 9 cm', 'Accessory']];
    var don = [['Số', 'Ngày', 'Mã KH', 'Số báo giá', 'Ngày giao dự kiến', 'Trạng thái', 'Tổng tiền', 'Tiền tệ', 'Incoterms', 'Nơi giao', 'Điều khoản thanh toán', 'Tỷ lệ đặt cọc (%)', 'Phí vận chuyển', 'Thời gian sản xuất (ngày làm việc)', 'Ngày tạo', 'Ngày sửa', 'Người sửa', 'Hiệu lực (ngày)', 'Duyệt giá', 'Ngày duyệt', 'PO khách', 'Ngày hủy', 'Người hủy', 'Lý do hủy', 'Cách thu còn lại', 'Hạn đặt cọc', 'Hạn thu còn lại', 'Ngày xuất giao', 'Cho sản xuất khi chưa đủ cọc', 'Cho giao khi chưa trả đủ', 'Cho thu thiếu']], dd = [['Số đơn', 'Dòng', 'SKU', 'Số lượng', 'Đơn giá', 'Thành tiền', 'Lý do giá thấp']], nam = nay.slice(0, 4);
    [[1, 'Đã thu tiền', -20, [[0, 500, 2.5]]], [2, 'Đang sản xuất', -2, [[1, 600, 3], [4, 600, 0.5]]], [4, 'Đã đóng gói', 6, [[2, 400, 3.2]]], [1, 'Đã chốt', 30, [[3, 500, 3.5]]], [3, 'Báo giá', 45, [[0, 300, 2.6], [1, 300, 3.1]]], [8, 'Báo giá', 60, [[2, 1000, 3.05]]]].forEach(function (x, i) {
      var so = 'DBH-' + nam + '-000' + (i + 1), t = 0; x[3].forEach(function (l, j) { var tt = l[1] * l[2]; t += tt; dd.push([so, j + 1, P[l[0]][0], l[1], l[2], tt, '']); });
      don.push([so, n(-60 + i * 10), 'KH-000' + x[0], '', n(x[2]), x[1], t, 'USD', 'FOB', 'Hai Phong', '30% deposit, 70% before shipment', 30, '', '', n(-60 + i * 10), n(-3), 'sales@vidu.test', 30, i === 4 ? '' : 'ceo@vidu.test', i === 4 ? '' : i === 5 ? n(-1) : n(-58 + i * 10), i === 1 ? 'PO-THU-001' : '', '', '', '', 'Khi hàng lên tàu', i < 3 ? n(-50 + i * 10) : i === 3 ? n(5) : '', '', i ? '' : n(-18), '', '', '']);
    });
    // Tiền về: đơn 1 trả đủ hai lần, đơn 2 và 3 mới trả cọc, đơn 4 chưa trả cọc.
    var tm = [['Số phiếu', 'Ngày thu', 'Số đơn', 'Số tiền về', 'Phí ngân hàng', 'Tiền tệ', 'Tỷ giá', 'Thành tiền VND', 'Số chứng từ', 'Ghi chú', 'Ngày hủy', 'Người hủy', 'Lý do hủy', 'Ngày tạo', 'Người tạo']];
    [[1, -55, 365, 10], [2, -45, 610, 20], [3, -35, 384, 0], [1, -15, 855, 20]].forEach(function (x, i) { tm.push(['PT-' + nam + '-000' + (i + 1), n(x[1]), 'DBH-' + nam + '-000' + x[0], x[2], x[3], 'USD', 25000, x[2] * 25000, 'NH-THU-0' + (i + 1), '', '', '', '', n(x[1]), 'ketoan@vidu.test']); });
    var ke = [['Số đơn', 'Dòng', 'PO khách', 'Ngày chốt', 'Mã KH', 'Khách hàng', 'SKU', 'Quy cách', 'SL đặt', 'ĐVT', 'Hạn giao', 'Tình trạng'].concat(CAM_KH, ['Ghi chú'])];
    // Đơn số 2 giao hai đợt: đợt 1 đã giao thiếu, đợt 2 chưa giao.
    var gh = [['Số đơn', 'Dòng', 'Đợt', 'Ngày dự kiến', 'SL dự kiến', 'Ngày giao thật', 'SL giao thật', 'Số chứng từ', 'SKU', 'Tiến độ', 'Ghi chú', 'Ngày tạo', 'Ngày sửa', 'Người sửa']];
    [[1, 1, -5, 300, -4, 280, 'CT-THU-01'], [2, 1, -5, 300, -4, 300, 'CT-THU-01'], [1, 2, 3, 320, '', '', ''], [2, 2, 3, 300, '', '', '']].forEach(function (x) { gh.push(['DBH-' + nam + '-0002', x[0], x[1], n(x[2]), x[3], x[4] === '' ? '' : n(x[4]), x[5], x[6], '', '', '', n(-10), n(-4), 'sanxuat@vidu.test']); });
    // Nhà cung cấp, tài khoản, tiền chi: tên và số tài khoản đều bịa.
    var N = nam + '-', kyNay = nay.slice(0, 7);
    var ncc = [['Ma_NCC', 'Ten_cong_ty', 'Loai_NCC', 'Mat_hang_dich_vu', 'Nguoi_lien_he', 'Dien_thoai', 'Email', 'Dia_chi', 'Dieu_kien_thanh_toan', 'Danh_gia', 'Trang_thai', 'Thu_muc_ho_so_link', 'Ghi_chu', 'Duyet', 'Nguoi_them', 'Nguoi_duyet', 'Ngay_duyet', 'Ly_do_tra'],
      ['NCC-0001', 'Xưởng mây Thử Nghiệm', 'Gia công', 'Đan rổ mây', 'Người liên hệ A', '0900000001', '', 'Hà Nội', '7 ngày sau khi nhận hàng', 'DANH-GIA-KIN', 'Đang dùng', '', 'GHI-CHU-NCC-KIN', 'Đã duyệt', 'ceo@vidu.test', 'ceo@vidu.test', n(-90), ''],
      ['NCC-0002', 'Vận tải Ví Dụ', 'Dịch vụ', 'Vận chuyển ra cảng', 'Người liên hệ B', '0900000002', '', 'Hải Phòng', '', '', 'Đang dùng', '', '', 'Đã duyệt', 'ketoan@vidu.test', 'ceo@vidu.test', n(-80), ''],
      ['NCC-0003', 'Cơ sở đan Mẫu Mới', 'Gia công', 'Đan rổ oval', 'Người liên hệ C', '0900000003', '', 'Hưng Yên', '', '', 'Đang dùng', '', '', 'Chờ duyệt', 'sanxuat@vidu.test', '', '', ''],
      ['NCC-0004', 'Nhà cung cấp cũ (thử)', 'Mua hàng', '', '', '', '', '', '', '', 'Đang báo giá', '', '', '', '', '', '', '']];
    var tk = [['Ma_TK', 'Ma_NCC', 'Ngan_hang', 'So_tai_khoan', 'Chu_tai_khoan', 'Chi_nhanh', 'SWIFT', 'Trang_thai', 'Nguoi_nhap', 'Ngay_nhap', 'Nguoi_duyet', 'Ngay_duyet', 'Ly_do'],
      ['TK-0001', 'NCC-0001', 'Vietcombank', '0011223344550', 'XUONG MAY THU NGHIEM', '', '', 'Đang dùng', 'ketoan@vidu.test', n(-90), 'ceo@vidu.test', n(-90), ''],
      ['TK-0002', 'NCC-0002', 'ACB', '99887766554', 'VAN TAI VI DU', '', '', 'Đang dùng', 'ketoan@vidu.test', n(-80), 'ceo@vidu.test', n(-80), ''],
      ['TK-0003', 'NCC-0003', 'Techcombank', '19012345678901', 'NGUOI THU C', '', '', 'Chờ duyệt', 'sanxuat@vidu.test', n(-1), '', '', '']];
    if (coGC) [['TK-0004', 'GC-0001', 'Vietcombank', '0099000000001', 'NGƯỜI THỬ A', 'Đang dùng'], ['TK-0005', 'GC-0002', 'LPBank', '0099000000002', 'NGƯỜI NHẬN & HỘ B', 'Đang dùng'], ['TK-0006', 'GC-0003', 'MB', '0099000000003', 'NGƯỜI THỬ C', 'Chờ duyệt']].forEach(function (x) { tk.push([x[0], x[1], x[2], x[3], x[4], '', '', x[5], 'ketoan@vidu.test', n(-9), x[5] === 'Đang dùng' ? 'ceo@vidu.test' : '', '', '']); });
    var dc = [['Số', 'Ngày lập', 'Người lập', 'Loại chi', 'Mã NCC', 'Người nhận', 'Nội dung', 'Số tiền', 'Tiền tệ', 'Hạn trả', 'Cách trả', 'Trạng thái', 'Người duyệt', 'Ngày duyệt', 'Ý kiến CEO', 'Mã chi cố định', 'Kỳ', 'Ngày hủy', 'Người hủy', 'Lý do hủy', 'Ngày sửa', 'Người sửa'],
      ['DC-' + N + '0001', n(-12), 'sanxuat@vidu.test', 'Gia công', 'NCC-0001', 'Xưởng mây Thử Nghiệm', 'Gia công thô 600 rổ tròn', 24000000, 'VND', n(4), 'Chuyển khoản', 'Đã duyệt', 'ceo@vidu.test', n(-11), '', '', '', '', '', '', n(-11), 'ceo@vidu.test'],
      ['DC-' + N + '0002', n(-6), 'sales@vidu.test', 'Vận chuyển và xuất hàng', 'NCC-0002', 'Vận tải Ví Dụ', 'Xe chở hàng ra cảng', 3500000, 'VND', n(-2), 'Chuyển khoản', 'Đã duyệt', 'ceo@vidu.test', n(-5), '', '', '', '', '', '', n(-5), 'ceo@vidu.test'],
      ['DC-' + N + '0003', n(-1), 'sanxuat@vidu.test', 'Nguyên liệu', 'NCC-0001', 'Xưởng mây Thử Nghiệm', 'Sợi mây cho hai đơn', 9000000, 'VND', n(6), 'Tiền mặt', 'Chờ duyệt', '', '', '', '', '', '', '', '', n(-1), 'sanxuat@vidu.test']];
    var dcd = [['Số đề nghị', 'Số đơn', 'Số tiền'], ['DC-' + N + '0001', 'DBH-' + N + '0002', 24000000], ['DC-' + N + '0002', 'DBH-' + N + '0003', 3500000], ['DC-' + N + '0003', 'DBH-' + N + '0002', 5000000], ['DC-' + N + '0003', 'DBH-' + N + '0003', 4000000]];
    var pc = [['Số phiếu', 'Ngày trả', 'Số đề nghị', 'Số tiền trả', 'Phí ngân hàng (VND)', 'Tiền tệ', 'Tỷ giá', 'Thành tiền VND', 'Cách trả', 'Trả từ', 'Mã TK nhận', 'Số chứng từ', 'Ghi chú', 'Ngày hủy', 'Người hủy', 'Lý do hủy', 'Ngày tạo', 'Người tạo'],
      ['PC-' + N + '0001', n(-8), 'DC-' + N + '0001', 10000000, 0, 'VND', 1, 10000000, 'Chuyển khoản', 'Ngân hàng thử', 'TK-0001', 'UNC-THU-01', '', '', '', '', n(-8), 'ketoan@vidu.test']];
    var cd = [['Mã', 'Tên khoản', 'Loại chi', 'Mã NCC', 'Người nhận', 'Cách trả', 'Số tiền', 'Tiền tệ', 'Ngày trả', 'Từ kỳ', 'Đến kỳ', 'Trạng thái', 'Người duyệt', 'Ngày duyệt', 'Người sửa'],
      ['CD-0001', 'Điện nước xưởng', 'Xưởng và điện nước', 'NCC-0002', 'Vận tải Ví Dụ', 'Chuyển khoản', 5000000, 'VND', 31, kyNay, '', 'Đang dùng', 'ceo@vidu.test', n(-30), 'ceo@vidu.test'],
      ['CD-0002', 'Lương toàn xưởng', 'Lương', '', '', 'Theo bảng kê', 77000000, 'VND', 5, kyNay, '', 'Đang dùng', 'ceo@vidu.test', n(-30), 'ceo@vidu.test']];
    var ct = [['Mã CT', 'Nhóm', 'Loại', 'Số đề nghị', 'Số phiếu', 'Mã NCC', 'Tên file', 'Mã file', 'Người tải', 'Ngày tải', 'Ngày hủy', 'Người hủy', 'Lý do hủy']];
    // Gia công: file đang dùng (chỉ đọc) và file mới của app. Người, số bó, số tiền đều bịa.
    if (coGC) [['GC-0001', 'Người Thử A'], ['GC-0002', 'Người Thử B'], ['GC-0003', 'Người Thử C'], ['GC-0004', 'Người Thử D']].forEach(function (x, i) { ncc.push([x[0], x[1], 'Nhân công', 'Bó que mây', '', '', '', '', '', '', 'Đang dùng', '', '', i === 3 ? 'Chờ duyệt' : 'Đã duyệt', 'ceo@vidu.test', i === 3 ? '' : 'ceo@vidu.test', i === 3 ? '' : n(-20), '']); });
    var t0 = +nay.slice(5, 7) - 1, y0 = +nam; if (!t0) { t0 = 12; y0--; } var t00 = t0 - 1 || 12, y00 = t0 === 1 ? y0 - 1 : y0, D0 = function (y, t, d) { return new Date(y + '-' + ('0' + t).slice(-2) + '-' + ('0' + d).slice(-2) + 'T00:00:00+07:00'); }, tn = +nay.slice(5, 7);
    var so = [['Tháng', 'Ngày ', 'Mã', 'Họ tên', 'Xuất kho', '', 'Nhập kho ', 'Trả lại ', 'Thiếu', 'Thừa', 'Số lượng thực tế\n(set)', 'Đơn giá', 'Thành tiền ', 'Nhà cung cấp', 'Ghi chú', 'SỐ PO'], [' ', '', '', '', 'Nguyên liệu (kg)', 'Dây buộc (cuộn )', 'set ', '', '', '', '', '', '', '', '', ' ']];
    [[t00, y00, 5, 'g1', 40, 5, 10000, 100, 100, 'LO1', 'PEF01'], [t00, y00, 9, 'G2', 20, 2, 5000, 0, 60, 'LO1', 'PEF01'], [t00, y00, 20, 'g3', '', '', 1000, 0, 100, 'LO1', 'PEF01'],
      [t0, y0, 3, 'g1', 260, 6, 60000, 500, 100, 'LO2', 'PEF02'], [t0, y0, 8, 'g2', 40, 3, 8000, 80, 100, 'LO2', 'PEF02'], [t0, y0, 12, 'g3', 25, 1, 3000, 0, 100, 'LO2', ''], [t0, y0, 15, 'g3', '', '', 1000, 0, '', 'LO2', 'PEF02'],
      [tn, +nam, 1, 'g1', 20, 2, 4000, 40, 100, 'LO2', 'PEF02'], [tn, +nam, 1, 'g99', 10, 1, '', '', '', 'LO2', 'PEF02']].forEach(function (x) { var d = x[6] ? x[6] - x[7] : 0; so.push([x[0], D0(x[1], x[0], x[2]), x[3], 'Tên', x[4], x[5], x[6], x[7] || '', '', '', d, x[8], d * (x[8] || 0), x[9], '', x[10]]); });
    so.push([tn, '', '', '#N/A', '', '', '', '', '', '', 0, 100, 0, '', '', '']);
    function bangCu(t, y, dau, ds) { return [['CÔNG TY THỬ'].concat(dau.slice(1).map(function () { return ''; })), ['BẢNG LƯƠNG GIA CÔNG THÁNG ' + t + ' NĂM ' + y], [], dau].concat(ds).map(function (r) { r = r.slice(); while (r.length < dau.length) r.push(''); return r; }); }
    var gcu = { 'NHẬP -XUẤT': [[], []].concat(so).map(function (r) { r = r.slice(); while (r.length < 16) r.push(''); return r; }),
      A: bangCu(t00, y00, ['STT', 'Mã', 'Họ tên ', 'Số lượng', 'Trả lại', 'Lương tháng ' + t00 + '\n(vnđ)', 'Thông tin'], [[1, 'G1', 'A', 10000, 100, 990000, 'SO-TK-KIN'], [2, 'G2', 'B', 5000, 0, 300000, 'Tiền mặt '], [3, 'g3', 'C', 1000, 0, '', '']]),
      B: bangCu(t0, y0, ['STT', 'Mã', 'Họ tên ', 'Số lượng', 'Trả lại', 'Lương bó que mây ', 'Lương làm \nbê tông', 'Số công ', 'Số tiền lương \nthời vụ ', 'Thực Lĩnh tháng ' + t0, 'Thông tin'], [[1, 'G1', 'A', 60000, 500, 5950000, 200000, 1, 250000, 6400000, 'SO-TK-KIN'], [2, 'G2', 'B', 8000, 80, 792000, 0, '', '', 892000, 'SO-TK-KIN'], [3, 'G3', 'C', 4000, 0, 300000, 0, '', '', 300000, '']]),
      'Baloon w': [['', '', '', '', '', '', '', '', ''], ['', '', '', '', '', '', '', '', ''], ['Ngày ', 'Mã ', 'Tên ', 'Màu', 'SL', 'Dây', 'Giá', 'Thành tiền ', 'Thành tiền '], [D0(y0, t0, 5), 'g1', '', '', 1, '', 1, 200000, '']] };
    var tab0 = function (c) { return [c]; }, gc = { 'So-cu': tab0(['Dòng', 'Tháng', 'Ngày', 'Mã GC', 'PO', 'Lô', 'Mây giao (kg)', 'Dây giao (cuộn)', 'Bó mang về', 'Bó lỗi', 'Bó thiếu', 'Bó thừa', 'Đơn giá', 'Thành tiền file cũ', 'Ghi chú']), 'Bang-cu': tab0(['Tháng', 'Mã GC', 'Tiền bó', 'Tiền công thời vụ', 'Tiền bê tông', 'Nợ tháng trước', 'Thực lĩnh', 'Bê tông theo sổ', 'Tiền mặt']), Luot: tab0(['Số phiếu', 'Ngày', 'Mã GC', 'PO', 'Lô', 'Mây giao (kg)', 'Dây giao (cuộn)', 'Bó mang về', 'Bó lỗi', 'Phế phẩm (kg)', 'Mây trả lại (kg)', 'Đơn giá', 'Thành tiền', 'Ghi chú', 'Ngày tạo', 'Người tạo', 'Ngày hủy', 'Người hủy', 'Lý do hủy']), 'Khoan-khac': tab0(['Số', 'Tháng', 'Mã GC', 'Loại', 'Số tiền', 'Ghi chú', 'Ngày tạo', 'Người tạo', 'Ngày hủy', 'Người hủy']), 'Bang-thang': tab0(['Khóa', 'Nguồn', 'Tháng', 'Mã GC', 'Bó đạt', 'Tiền bó', 'Khoản khác', 'Thực lĩnh', 'Ngày chốt', 'Người chốt']), 'Xuat-CK': tab0(['Khóa', 'Nguồn', 'Tháng', 'Mã GC', 'Số tiền', 'Mã TK', 'Lúc xuất', 'Người xuất']), 'Giai-thich': tab0(['Khóa', 'Tháng', 'Mã GC', 'Lệch', 'Giải thích', 'Người ghi', 'Ngày ghi']), 'Thay-doi': tab0(['Lúc', 'Loại', 'Tháng', 'Ngày', 'Mã GC', 'Trước', 'Sau', 'Dòng']), 'Dong-bo': tab0(['Lúc', 'Kết quả', 'Số dòng', 'Thêm', 'Sửa', 'Bỏ', 'Nhập muộn', 'Ghi chú']), 'Thiet-lap': [['Muc', 'Gia_tri'], ['DON_GIA', 100], ['DINH_MUC_G', 4], ['MUC_NHAC_THUE', 5000000]] };
    // Giá thành: giá mua, công thức, tỷ lệ đều bịa, chọn cho dễ tính nhẩm. BN-R220-01: 40.000 + 5.000 + 10.000 + 6 phút công.
    var gt = { 'Gia-mua': [['Số', 'Mã', 'Tên', 'Đơn vị', 'Giá', 'VAT (%)', 'Loại giá', 'Mã NCC', 'Áp dụng từ', 'Căn cứ', 'Trạng thái', 'Người nhập', 'Lúc nhập', 'Người duyệt', 'Lúc duyệt', 'Lý do trả']].concat([['GM-00001', 'VT-0001', 'Mây sợi thử', 'kg', 100000, 10, 'Giá thật', 'NCC-0001', -30, 'HD-THU-01', 'Đã duyệt'], ['GM-00002', 'VT-0002', 'Thùng carton thử', 'cái', 20000, 10, 'Tạm tính', '', -30, '', 'Đã duyệt'], ['GM-00003', 'VT-0001', 'Mây sợi thử', 'kg', 120000, 10, 'Giá thật', 'NCC-0001', -1, 'HD-THU-02', 'Chờ duyệt']].map(function (x) { var c = x[10] === 'Đã duyệt'; return x.slice(0, 8).concat([n(x[8]), x[9], x[10], 'ketoan@vidu.test', nay + ' 08:00:00', c ? 'ceo@vidu.test' : '', c ? nay + ' 09:00:00' : '', '']); })),
      'Cong-thuc': [['Số', 'SKU', 'Nguyên liệu', 'Tiền gia công', 'Tiền khác', 'Phút công', 'Loại số', 'Ghi chú', 'Trạng thái', 'Người nhập', 'Lúc nhập', 'Người duyệt', 'Lúc duyệt', 'Lý do trả'], ['CT-00001', 'BN-R220-01', 'VT-0001 x 0.4; VT-0002 x 0.25', 10000, 0, 6, 'Giá thật', '', 'Đã duyệt', 'ketoan@vidu.test', nay + ' 08:00:00', 'ceo@vidu.test', nay + ' 09:00:00', '']],
      'Thiet-lap': [['Muc', 'Gia_tri'], ['GIO_CONG_XUONG', 100000], ['CHI_PHI_CHUNG', 10], ['LAI_Banneton', 15], ['LAI_Rattan', 15], ['LAI_Bamboo', 15], ['LAI_PVC', 15], ['TY_GIA_USD', 25000], ['TY_GIA_EUR', 27000], ['PHI_DON_XK', 3000000], ['PHI_DON_TN', 1000000], ['VAT_XK', 100]] };
    return {
      gt: gt, gc: gc, gcu: gcu,
      nc: { Nha_cung_cap: ncc, Tai_khoan_NCC: tk, Gia_theo_NCC: [['Ma_NCC', 'SKU', 'Don_gia'], ['NCC-0001', 'BN-R185-01', 'GIA-MUA-BI-MAT']] },
      kh: { Khach_hang: [kh].concat(ten.map(function (t, i) { return ['KH-000' + (i + 1), '', t[0], 'Người liên hệ ' + (i + 1), t[1], '', 'khach' + (i + 1) + '@example.com', '', '', '', '', '', i < 2 ? 'Cao' : '', i === 5 ? '' : i === 6 ? 'sales2@vidu.test' : 'sales@vidu.test', t[3], t[2], '']; })), KH_theo_dong_hang: [['Ma_KH', 'Ma_cu', 'Ten_cong_ty', 'Dong_san_pham', 'Trang_thai', 'Nhom_giao_dich_cu', 'Lich_su_giao_dich', 'San_pham', 'Vat_lieu', 'So_luong', 'Viec_tiep_theo', 'Ngay_ra_soat', 'Nguon_email', 'Ghi_chu', 'Ngay_hen']].concat(ten.map(function (t, i) { return ['KH-000' + (i + 1), '', t[0], t[2], t[3], '', '', '', '', '', i === 2 ? 'Hỏi phản hồi về hàng mẫu' : i === 4 ? 'Gửi lại báo giá que 3 mm' : '', '', '', '', i === 2 ? n(1) : i === 4 ? n(4) : '']; })) },
      sp: { 'Product Master': [['SKU', 'Supplier SKU • mã NCC / mã cũ', 'Category', 'Subcategory', 'Product Name', 'Dimensions', 'Unit', 'Status', 'QA • kiểm tra', 'Shape', 'Material', 'Color', 'MOQ', 'Packing', 'Description', 'Matching SKU', 'Internal notes']].concat(P.map(function (p) { return [p[0], 'NCC-BI-MAT', 'Banneton', p[3], p[1], p[2], 'piece', 'Pending Approval', '=IF(RC[-8]="","","CHỜ DUYỆT")', { R: 'Round', L: 'Oblong', B: 'Baguette' }[/^(BN|LN)/.test(p[0]) ? p[0][3] : ''] || '', /^BN/.test(p[0]) ? 'Natural rattan' : '', '', '500', '', '', '', 'GHI-CHU-NOI-BO']; })) },
      gd: { 'Don-ban-hang': don, 'Don-ban-hang-dong': dd, 'Thu-tien': tm, 'De-nghi-chi': dc, 'De-nghi-chi-don': dcd, 'Chi-tien': pc, 'Chi-co-dinh': cd, 'Chung-tu': ct },
      kx: { 'Giao-hang': gh, 'Ke-hoach': ke },
      ch: { Cong_ty: [['Muc', 'Gia_tri'], ['Ten_cong_ty', 'PEFSO COMPANY LIMITED'], ['Dia_chi', '71/43 Chua Boc Street, Kim Lien Ward, Hanoi, 100000, Vietnam'], ['Dien_thoai', "+84 24 62920360"], ['Email', ''], ['Website', 'www.pefso.com'], ['Ghi_chu_bao_gia', '']], Nguoi_dung: [['Email', 'Ten', 'Vai_tro', 'Trang_thai', 'Ghi_chu'], ['ceo@vidu.test', 'Giám đốc (thử)', 'CEO', 'Đang dùng', ''], ['sales@vidu.test', 'Sales (thử)', 'SALES', 'Đang dùng', ''], ['ketoan@vidu.test', 'Kế toán (thử)', 'KETOAN', 'Đang dùng', ''], ['sanxuat@vidu.test', 'Sản xuất (thử)', 'SANXUAT', 'Đang dùng', ''], ['nghi@vidu.test', 'Đã nghỉ', 'CEO', 'Ngừng', ''], ['sales2@vidu.test', 'Sales hai (thử)', 'SALES', 'Đang dùng', '']], Nhat_ky: [['Thoi_gian', 'Email', 'Viec', 'Ma', 'Truoc', 'Sau']] }
    };
  };
})(typeof window === 'undefined' ? global : window);
