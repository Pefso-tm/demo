/* PEFSO App: phiếu lương từng người và danh sách ký nhận tiền mặt, dạng PDF. Tạo ngay trên máy người dùng, không gửi đi đâu, không giữ lại.
   Số tiền lấy nguyên từ bảng lương đã chốt, ở đây không tính gì thêm. */
window.PEFSO_PHIEU_LUONG = (function () {
  'use strict';
  function so(n, le) { return Number(n || 0).toLocaleString('vi-VN', { maximumFractionDigits: le || 0 }); }
  function d(n) { return so(n) + ' đ'; }
  function thangChu(t) { return Number(t.slice(5)) + '/' + t.slice(0, 4); }
  function ngay(s) { return String(s || '').split('-').reverse().join('/'); }
  function gio(p) { return so((Number(p) || 0) / 60, 2) + ' giờ'; }
  function dauThu(cty) { cty = cty || {}; return { ten: String(cty['Ten_cong_ty'] || 'PEFSO'), dong: [cty['Dia_chi'], cty['Dien_thoai'] && 'Điện thoại ' + cty['Dien_thoai']].filter(Boolean).map(String) }; }

  /* x: một dòng của bảng lương đã chốt. Ghi chú nội bộ và phần bảo hiểm công ty đóng không in lên phiếu. */
  function noiDung(x, thang, ngayChot, cty) {
    var k = x.kq, u = x.muc, c = x.cong, tv = u['Loại'] === 'Thời vụ';
    function co(ds) { return ds.filter(Boolean); }
    return {
      ten: 'Pefso_Phieu_luong_' + thang.slice(5) + '.' + thang.slice(0, 4) + '_' + String(x.ma).replace(/[^\w-]/g, '') + '.pdf', tua: 'Phiếu lương tháng ' + thangChu(thang), cty: dauThu(cty), ngayChot: ngay(ngayChot),
      nguoi: co([['Họ và tên', x.ten], ['Mã nhân viên', x.ma], ['Chức danh', u['Chức danh'] || u['Loại']], u['Chức danh'] && ['Loại', u['Loại']], [tv ? 'Tiền một công' : 'Mức lương tháng', d(u['Mức lương'])]]),
      nhom: [
        ['Ngày công', co([['Đi làm', so(k.cong, 2) + ' công'], !tv && k.phep && ['Nghỉ có lương', so(k.phep, 1) + ' ngày'], !tv && k.le && ['Ngày lễ', so(k.le) + ' ngày'], ['Công hưởng lương', so(k.huong, 2) + (tv ? '' : ' trên ' + k.chuan) + ' công'], c['Tăng ca thường'] && ['Tăng ca ngày thường', gio(c['Tăng ca thường'])], c['Tăng ca nghỉ'] && ['Làm Chủ nhật', gio(c['Tăng ca nghỉ'])], c['Tăng ca lễ'] && ['Làm ngày lễ', gio(c['Tăng ca lễ'])]])],
        ['Thu nhập', co([['Lương theo công', d(k.luongCong)], ['Tiền tăng ca', d(k.tangCa)], !tv && ['Ăn ca', d(k.an)], k.xang && ['Xăng xe', d(k.xang)], k.dienThoai && ['Điện thoại', d(k.dienThoai)], u['Loại'] === 'Chính thức' && ['Thưởng KPI' + (k.pt === null ? '' : ' (' + so(k.pt, 2) + '%, loại ' + k.xep + ')'), d(k.kpi)], k.sanPham && ['Hàng làm tại nhà', d(k.sanPham)], k.thuong && ['Thưởng khác', d(k.thuong)], k.dieuChinh && ['Điều chỉnh', d(k.dieuChinh)]]), ['Tổng thu nhập', d(k.tong)]],
        ['Các khoản trừ', [['Bảo hiểm', d(k.bh)], ['Thuế thu nhập cá nhân', d(k.thue)], ['Đã tạm ứng', d(k.tamUng)]], ['Tổng các khoản trừ', d(k.bh + k.thue + k.tamUng)]]
      ],
      nhan: ['Thực nhận', d(k.nhan)]
    };
  }
  function html(b, h, logo) {
    function dl(ds, cuoi) { return '<dl>' + ds.concat(cuoi ? [cuoi] : []).map(function (r) { var c = r === cuoi; return '<dt>' + (c ? '<b>' : '') + h(r[0]) + (c ? '</b>' : '') + '</dt><dd>' + (c ? '<b>' : '') + h(r[1]) + (c ? '</b>' : '') + '</dd>'; }).join('') + '</dl>'; }
    return '<article class="to phieul"><header><img src="' + logo + '" alt="PEFSO"><div><b>' + h(b.cty.ten) + '</b>' + b.cty.dong.map(function (x) { return '<br>' + h(x); }).join('') + '</div></header><h2>' + h(b.tua) + '</h2>' + dl(b.nguoi) + b.nhom.map(function (n) { return '<h3>' + h(n[0]) + '</h3>' + dl(n[1], n[2]); }).join('') + '<div class="tong"><span>' + b.nhan[0] + '</span><b>' + h(b.nhan[1]) + '</b></div></article>';
  }

  var XANH = [18, 53, 46], MO = [85, 102, 95], T = 18, P = 192;
  function moi(tua, cty) {
    return window.PEFSO_BAO_GIA.sanSang().then(function () {
      var p = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }), F = window.PEFSO_PHONG_CHU;
      p.addFileToVFS('a.ttf', F.thuong); p.addFont('a.ttf', 'R', 'normal'); p.addFileToVFS('b.ttf', F.dam); p.addFont('b.ttf', 'R', 'bold'); p.setProperties({ title: tua, author: cty.ten }); return p;
    });
  }
  function kieu(p, dam, co, mau) { p.setFont('R', dam ? 'bold' : 'normal'); p.setFontSize(co); p.setTextColor.apply(p, mau || XANH); }
  function dauTrang(p, cty, tua, logo) { // trả về vị trí dòng tiếp theo
    p.addImage(logo, 'PNG', T, 15, 41, 13); kieu(p, true, 10); p.text(p.splitTextToSize(cty.ten, 105), P, 18, { align: 'right' }); var y = 18 + 4.5 * p.splitTextToSize(cty.ten, 105).length;
    kieu(p, false, 8.5, MO); cty.dong.forEach(function (x) { p.splitTextToSize(x, 95).forEach(function (s) { p.text(s, P, y, { align: 'right' }); y += 4; }); });
    y = Math.max(y, 34) + 9; kieu(p, true, 18); p.text(tua, T, y); return y + 9;
  }
  /* ds: danh sách nội dung phiếu, mỗi người một trang. */
  function pdf(ds, logo) {
    return moi(ds.length === 1 ? ds[0].tua : 'Phiếu lương', ds[0].cty).then(function (p) {
      ds.forEach(function (b, i) {
        if (i) p.addPage(); var y = dauTrang(p, b.cty, b.tua, logo);
        function dong(r, dam) { kieu(p, dam, 10, dam ? null : MO); p.text(r[0], T, y); kieu(p, dam || r[2], 10); var s = p.splitTextToSize(String(r[1]), 105); p.text(s, P, y, { align: 'right' }); y += 5.6 * s.length; }
        b.nguoi.forEach(function (r, j) { dong([r[0], r[1], !j]); });
        b.nhom.forEach(function (n) { y += 4.5; p.setFillColor(238, 242, 240); p.rect(T - 3, y - 4.8, P - T + 6, 7, 'F'); kieu(p, true, 10); p.text(n[0], T, y); y += 7.4; n[1].forEach(function (r) { dong(r); }); if (n[2]) { p.setDrawColor(200, 210, 205); p.line(T, y - 3.6, P, y - 3.6); y += 0.8; dong(n[2], true); } });
        y += 4; p.setFillColor.apply(p, XANH); p.rect(T - 3, y - 6, P - T + 6, 11, 'F'); kieu(p, true, 12, [255, 255, 255]); p.text(b.nhan[0], T, y + 1); p.text(b.nhan[1], P, y + 1, { align: 'right' }); y += 13;
        kieu(p, false, 8.5, MO); p.text('Bảng lương chốt ngày ' + b.ngayChot + '. Phiếu này là thông tin riêng của người nhận lương.', T, y); y += 10;
        kieu(p, true, 9.5); p.text('Đại diện công ty', 55, y, { align: 'center' }); p.text('Người nhận', 155, y, { align: 'center' }); kieu(p, false, 8.5, MO); p.text('(Ký, ghi rõ họ tên)', 55, y + 4.5, { align: 'center' }); p.text('(Ký, ghi rõ họ tên)', 155, y + 4.5, { align: 'center' });
      });
      return p.output('blob');
    });
  }
  /* Danh sách trả tiền mặt để ký nhận. ds: [{ ma, ten, tien }] */
  function kyNhan(ds, thang, cty, logo) {
    var c = dauThu(cty), tua = 'Danh sách nhận lương tiền mặt tháng ' + thangChu(thang), X = [T, T + 10, T + 33, 135, 143];
    return moi(tua, c).then(function (p) {
      var y = dauTrang(p, c, tua, logo) + 2, tong = 0;
      function dauBang() { p.setFillColor.apply(p, XANH); p.rect(T - 3, y - 5, P - T + 6, 8, 'F'); kieu(p, true, 9, [255, 255, 255]); ['STT', 'Mã', 'Họ và tên', 'Thực nhận', 'Ngày nhận, ký tên'].forEach(function (t, i) { p.text(t, X[i], y, i === 3 ? { align: 'right' } : {}); }); y += 11; }
      dauBang();
      ds.forEach(function (x, i) { if (y > 255) { p.addPage(); y = 22; dauBang(); } tong += x.tien; kieu(p, false, 10); p.text(String(i + 1), X[0], y); p.text(String(x.ma), X[1], y); p.text(p.splitTextToSize(String(x.ten), 58), X[2], y); kieu(p, true, 10); p.text(d(x.tien), X[3], y, { align: 'right' }); p.setDrawColor(200, 210, 205); p.line(T - 3, y + 7, P + 3, y + 7); y += 14; });
      kieu(p, true, 11); p.text('Cộng', X[2], y); p.text(d(tong), X[3], y, { align: 'right' }); return p.output('blob');
    });
  }
  return { noiDung: noiDung, html: html, pdf: pdf, kyNhan: kyNhan };
})();
