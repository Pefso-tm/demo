/* Báo giá gửi khách (tiếng Anh): một bộ nội dung dùng chung cho bản xem trên màn hình và file PDF. */
(function () {
  'use strict';
  var THANG = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function ngay(s) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); return m ? +m[3] + ' ' + THANG[m[2] - 1] + ' ' + m[1] : String(s || ''); }
  function so(n) { return Number(n).toLocaleString('en-US'); }
  function gia(n, t, nhieu) { var d = t === 'VND' ? 0 : 2; return Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: nhieu ? 4 : d }); }
  function donVi(u, n) { return { piece: n === 1 ? 'pc' : 'pcs', pack: n === 1 ? 'pack' : 'packs', set: n === 1 ? 'set' : 'sets' }[u] || u || ''; }
  function congNgay(s, n) { return new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10); }

  /* don, dong, khach: bản ghi trong app. sp(sku): tra sản phẩm. cty: thông tin công ty từ tab Cong_ty. */
  function noiDung(don, dong, khach, sp, cty, nguoi) {
    var t = don['Tiền tệ'], soBG = String(don['Số báo giá'] || don['Số']), han = Number(don['Hiệu lực (ngày)']) || 30, tu = don['Ngày duyệt'] || don['Ngày'];
    var dk = [];
    if (don['Incoterms'] || don['Nơi giao']) dk.push(['Delivery terms', [don['Incoterms'], don['Nơi giao']].filter(Boolean).join(' ')]);
    if (don['Ngày giao dự kiến']) dk.push(['Estimated delivery', ngay(don['Ngày giao dự kiến'])]);
    if (don['Điều khoản thanh toán']) dk.push(['Payment terms', String(don['Điều khoản thanh toán'])]);
    if (Number(don['Tỷ lệ đặt cọc (%)']) > 0) dk.push(['Deposit', so(don['Tỷ lệ đặt cọc (%)']) + '%']);
    if (cty['Ghi_chu_bao_gia']) dk.push(['Notes', String(cty['Ghi_chu_bao_gia'])]);
    var phi = Number(don['Phí vận chuyển']) || 0, tong = Number(don['Tổng tiền']);
    return {
      so: soBG, ten: 'PEFSO_Quotation_' + soBG.replace(/[^A-Za-z0-9._-]+/g, '-') + '.pdf',
      cty: { ten: cty['Ten_cong_ty'] || 'PEFSO', dong: [cty['Dia_chi'], cty['Dien_thoai'] && 'Tel ' + cty['Dien_thoai'], cty['Email'], cty['Website']].filter(Boolean).map(String) },
      dau: [['Quotation no.', soBG], ['Date', ngay(tu)], ['Valid until', ngay(congNgay(tu, han))], ['Currency', t]],
      khach: [khach.Ten_cong_ty, khach.Nguoi_lien_he && 'Attn: ' + khach.Nguoi_lien_he, khach.Email].filter(Boolean).map(String),
      dong: dong.map(function (l, i) { var s = sp(l.SKU) || {}; return [String(i + 1), l.SKU, [s['Product Name'], s.Dimensions, s.Material].filter(Boolean).join(', '), so(l['Số lượng']) + ' ' + donVi(s.Unit, l['Số lượng']), gia(l['Đơn giá'], t, true), gia(l['Thành tiền'], t)]; }),
      cong: (phi ? [['Subtotal', gia(tong - phi, t)], ['Freight', gia(phi, t)]] : []).concat([['Total ' + t, gia(tong, t)]]),
      dk: dk, nguoi: [nguoi.ten, nguoi.email].filter(Boolean).join(', ')
    };
  }
  var COT = ['No.', 'Item code', 'Description', 'Quantity', 'Unit price', 'Amount'];

  function html(b, h, logo, nhap) {
    return '<article class="to' + (nhap ? ' nhap' : '') + '" lang="en"><header><img src="' + logo + '" alt="PEFSO"><div><b>' + h(b.cty.ten) + '</b>' + b.cty.dong.map(function (x) { return '<br>' + h(x); }).join('') + '</div></header><h2>Quotation</h2><div class="hai"><div><span>To</span>' + b.khach.map(function (x, i) { return i ? '<br>' + h(x) : '<br><b>' + h(x) + '</b>'; }).join('') + '</div><dl>' + b.dau.map(function (x) { return '<dt>' + h(x[0]) + '</dt><dd>' + h(x[1]) + '</dd>'; }).join('') + '</dl></div>' +
      '<table class="gon"><thead><tr>' + COT.slice(1).map(function (c, i) { return '<th' + (i > 1 ? ' class="s"' : '') + '>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' + b.dong.map(function (l) { return '<tr><td><b>' + h(l[1]) + '</b></td><td class="mota">' + h(l[2]) + '</td>' + [3, 4, 5].map(function (i) { return '<td class="s" data-t="' + COT[i] + '">' + h(l[i]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>' +
      b.cong.map(function (x, i) { return '<div class="tong"' + (i < b.cong.length - 1 ? ' style="font-size:15px"' : '') + '><span>' + h(x[0]) + '</span><b>' + h(x[1]) + '</b></div>'; }).join('') +
      (b.dk.length ? '<dl class="dk">' + b.dk.map(function (x) { return '<dt>' + h(x[0]) + '</dt><dd>' + h(x[1]) + '</dd>'; }).join('') + '</dl>' : '') + '<p class="lap">Prepared by ' + h(b.nguoi) + '</p></article>';
  }

  function nap(src) { return new Promise(function (ok, hong) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { hong(new Error('Không tải được phần tạo PDF. Hãy kiểm tra mạng rồi thử lại.')); }; document.head.appendChild(s); }); }
  var dangNap;
  function sanSang() { if (!dangNap) dangNap = nap('pdf/jspdf.umd.min.js').then(function () { return nap('pdf/phong-chu.js'); }).catch(function (e) { dangNap = null; throw e; }); return dangNap; }

  function pdf(b, anhLogo) {
    return sanSang().then(function () {
      var d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }), F = window.PEFSO_PHONG_CHU, T = 18, P = 192, y;
      d.addFileToVFS('a.ttf', F.thuong); d.addFont('a.ttf', 'R', 'normal'); d.addFileToVFS('b.ttf', F.dam); d.addFont('b.ttf', 'R', 'bold');
      d.setProperties({ title: 'Quotation ' + b.so, author: b.cty.ten });
      function kieu(dam, co, mau) { d.setFont('R', dam ? 'bold' : 'normal'); d.setFontSize(co); d.setTextColor.apply(d, mau || [18, 53, 46]); }
      var MO = [85, 102, 95], X = [T, T + 9, T + 39, 138, 160, P], RONG = 62;
      d.addImage(anhLogo, 'PNG', T, 15, 41, 13);
      kieu(true, 10); d.text(b.cty.ten, P, 18, { align: 'right' }); kieu(false, 8.5, MO); y = 22.5;
      b.cty.dong.forEach(function (x) { d.splitTextToSize(x, 95).forEach(function (s) { d.text(s, P, y, { align: 'right' }); y += 4; }); });
      y = Math.max(y, 34) + 10; kieu(true, 20); d.text('Quotation', T, y); y += 11;
      var y0 = y; kieu(false, 9, MO); d.text('To', T, y); y += 5;
      b.khach.forEach(function (x, i) { kieu(!i, i ? 9.5 : 11); d.splitTextToSize(x, 95).forEach(function (s) { d.text(s, T, y); y += 5; }); });
      var y1 = y0; b.dau.forEach(function (x) { kieu(false, 9.5, MO); d.text(x[0], 130, y1); kieu(true, 9.5); d.text(x[1], P, y1, { align: 'right' }); y1 += 5.6; });
      y = Math.max(y, y1) + 6;
      function dauBang() { d.setFillColor(18, 53, 46); d.rect(T - 3, y - 5, P - T + 6, 8, 'F'); kieu(true, 9, [255, 255, 255]); COT.forEach(function (c, i) { d.text(c, X[i], y, i > 2 ? { align: 'right' } : {}); }); y += 9; }
      function cho(cao, bang) { if (y + cao > 276) { d.addPage(); y = 22; if (bang) dauBang(); } }
      dauBang();
      b.dong.forEach(function (l) {
        kieu(false, 9.5); var mota = d.splitTextToSize(l[2], RONG), ma = d.splitTextToSize(l[1], 29), cao = Math.max(mota.length, ma.length) * 4.6 + 3.4; cho(cao, true);
        kieu(false, 9.5); d.text(l[0], X[0], y); d.text(mota, X[2], y, { lineHeightFactor: 1.37 }); [3, 4, 5].forEach(function (i) { d.text(l[i], X[i], y, { align: 'right' }); });
        kieu(true, 9.5); d.text(ma, X[1], y, { lineHeightFactor: 1.37 }); y += cao - 3.4; d.setDrawColor(225, 230, 227); d.line(T - 3, y - 2, P + 3, y - 2); y += 3.4;
      });
      cho(b.cong.length * 7 + 4); y += 3;
      b.cong.forEach(function (x, i) { var cuoi = i === b.cong.length - 1; kieu(cuoi, cuoi ? 12 : 10); d.text(x[0], 160, y, { align: 'right' }); d.text(x[1], P, y, { align: 'right' }); y += 7; });
      y += 5; b.dk.forEach(function (x) { kieu(false, 9.5); var s = d.splitTextToSize(x[1], 125); cho(s.length * 4.6 + 2); kieu(false, 9.5, MO); d.text(x[0], T, y); kieu(false, 9.5); d.text(s, T + 42, y, { lineHeightFactor: 1.37 }); y += s.length * 4.6 + 2; });
      cho(12); y += 6; kieu(false, 9, MO); d.text('Prepared by ' + b.nguoi, T, y);
      var n = d.getNumberOfPages(); for (var i = 1; i <= n; i++) { d.setPage(i); kieu(false, 8, MO); d.text(b.so + (n > 1 ? '   ' + i + ' / ' + n : ''), P, 288, { align: 'right' }); }
      return d.output('blob');
    });
  }
  window.PEFSO_BAO_GIA = { noiDung: noiDung, html: html, pdf: pdf, sanSang: sanSang };
})();
