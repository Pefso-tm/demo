/* PEFSO App: ghi danh sách chuyển khoản vào mẫu chi lương hàng loạt của Sacombank (.xlsx).
   Mẫu gốc nằm ở sacombank-mau.js. File được tạo ngay trên máy người dùng, không gửi đi đâu, không giữ lại. */
window.PEFSO_SACOMBANK = (function () {
  'use strict';
  var CHI_NHANH = 'Trung Tam Thanh Toan', DONG_TRONG = 500, M = null, // chừa dòng trống có sẵn công thức để Kế toán thêm người
    KHAC = { LPBANK: 'LPB' }; // tên trong App khác tên viết tắt của mẫu
  function nap() {
    if (window.PEFSO_SACOMBANK_MAU) { M = window.PEFSO_SACOMBANK_MAU; return Promise.resolve(); }
    return new Promise(function (ok, hong) { var s = document.createElement('script'); s.src = 'sacombank-mau.js'; s.onload = function () { M = window.PEFSO_SACOMBANK_MAU; ok(); }; s.onerror = function () { hong(new Error('Không tải được mẫu Sacombank. Hãy kiểm tra mạng rồi thử lại.')); }; document.head.appendChild(s); });
  }
  function nganHang(t) { var k = String(t || '').trim().toUpperCase(); k = KHAC[k] || k; return k ? Object.keys(M.nganHang).filter(function (x) { return x.split('-')[0].trim().toUpperCase() === k; })[0] || '' : ''; }
  function boDau(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9 .]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function crc(b) { var c, n, k, r = -1; if (!crc.bang) { crc.bang = []; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crc.bang[n] = c; } } for (n = 0; n < b.length; n++) r = crc.bang[(r ^ b[n]) & 255] ^ (r >>> 8); return (r ^ -1) >>> 0; }
  function byte(s) { return new TextEncoder().encode(s); }
  function so2(n) { return [n & 255, n >>> 8 & 255]; }
  function so4(n) { return [n & 255, n >>> 8 & 255, n >>> 16 & 255, n >>> 24 & 255]; }
  function dongGoi(ds) { // file zip: mỗi phần gồm tên, mã kiểm, cỡ thật, nội dung, cách nén (0 là không nén, 8 là nén sẵn)
    var ra = [], muc = [], cho = 0, dai = 0;
    ds.forEach(function (x) { var t = byte(x.ten), chung = [].concat(so2(20), so2(0), so2(x.nen), so2(0), so2(0x5A21), so4(x.crc), so4(x.b.length), so4(x.co), so2(t.length), so2(0)), d = new Uint8Array([].concat(so4(0x04034b50), chung)); ra.push(d, t, x.b); muc.push(new Uint8Array([].concat(so4(0x02014b50), so2(20), chung, so2(0), so2(0), so2(0), so4(0), so4(cho))), t); cho += d.length + t.length + x.b.length; });
    muc.forEach(function (x) { dai += x.length; });
    return new Blob(ra.concat(muc, new Uint8Array([].concat(so4(0x06054b50), so2(0), so2(0), so2(ds.length), so2(ds.length), so4(dai), so4(cho), so2(0)))), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  /* ds: [{ stk, ten, nganHang, tien }]. Lỗi ở dòng nào thì dừng, không tạo file thiếu người. */
  function tao(ds, dienGiai) {
    var chu = [], hang = [], n = M.soChu, dg = boDau(dienGiai), cuoi = ds.length + DONG_TRONG + 1, dem = 0, i;
    if (!ds.length) throw new Error('Chưa chọn người nào.');
    if (!dg || dg.length > 105) throw new Error('Diễn giải cần từ 1 đến 105 ký tự.');
    function o(cot, r, kieu, t) { chu.push('<si><t>' + t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</t></si>'); dem++; return '<c r="' + cot + r + '" s="' + kieu + '" t="s"><v>' + (n + chu.length - 1) + '</v></c>'; }
    for (i = 0; i < cuoi - 1; i++) {
      var r = i + 2, x = ds[i], ct = 'IF( ISNA( INDEX(bank!C:C, MATCH(C' + r + '&amp;1,bank!D:D,0))),IF(ISNA(VLOOKUP(C' + r + '&amp;D' + r + ',BranchCode!$A$3:$D$1189,4,0)),"",VLOOKUP(C' + r + '&amp;D' + r + ',BranchCode!$A$3:$D$1189,4,0)), INDEX(bank!C:C, MATCH(C' + r + '&amp;1,bank!D:D,0)))', ma = '', d;
      if (x) {
        var nh = nganHang(x.nganHang), ten = boDau(x.ten); ma = M.nganHang[nh];
        if (!nh) throw new Error('Mẫu Sacombank không có ngân hàng ' + x.nganHang + '.');
        if (!/^[0-9A-Za-z]{4,25}$/.test(x.stk) || !ten || ten.length > 70 || !(x.tien > 0) || x.tien % 1) throw new Error('Dòng của ' + (ten || 'người chưa có tên') + ' chưa đúng mẫu của ngân hàng.');
        d = o('A', r, 20, x.stk) + o('B', r, 20, ten) + o('C', r, 19, nh) + o('D', r, 19, CHI_NHANH);
      } else d = '<c r="A' + r + '" s="20"/><c r="B' + r + '" s="20"/><c r="C' + r + '" s="19"/><c r="D' + r + '" s="19"/>';
      hang.push('<row r="' + r + '" spans="1:8">' + d + '<c r="E' + r + '" s="23" t="str"><f>' + ct + '</f><v>' + ma + '</v></c>' + (x ? '<c r="F' + r + '" s="25"><v>' + x.tien + '</v></c>' + o('G', r, 20, dg) : '<c r="F' + r + '" s="21"/><c r="G' + r + '" s="20"/>') + '<c r="H' + r + '" s="20"/></row>');
    }
    var phan = Object.keys(M.phan).map(function (k) { var p = M.phan[k], s = atob(p[2]), b = new Uint8Array(s.length); for (var j = 0; j < s.length; j++) b[j] = s.charCodeAt(j); return { ten: k, crc: p[0], co: p[1], b: b, nen: 8 }; });
    [['xl/sharedStrings.xml', M.chuDau + '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + M.chu + chu.join('') + '</sst>'], ['xl/worksheets/sheet1.xml', M.dau.replace('{CUOI}', cuoi) + hang.join('') + M.cuoi]].forEach(function (x) { var b = byte(x[1]); phan.push({ ten: x[0], crc: crc(b), co: b.length, b: b, nen: 0 }); });
    return dongGoi(phan);
  }
  /* Đóng gói các phần chữ [tên, nội dung] thành file Excel. Bảng chấm công dùng chung. */
  function zip(ds) { return dongGoi(ds.map(function (x) { var b = byte(x[1]); return { ten: x[0], crc: crc(b), co: b.length, b: b, nen: 0 }; })); }
  return { zip: zip, nap: nap, nganHang: nganHang, boDau: boDau, tao: tao };
})();
