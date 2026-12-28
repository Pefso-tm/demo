/* PEFSO App: các trang Gia công. app.js gọi và truyền vào bộ hàm dùng chung U.
   Số liệu tải riêng khi mở trang, chỉ giữ trong bộ nhớ của lần mở này. Mọi phép tính tiền do máy chủ làm. */
window.PEFSO_GIA_CONG = function (U) {
  'use strict';
  var h = U.h, $ = U.$, $$ = U.$$, so = U.so, ngay = U.ngay, dau = U.dau, truong = U.truong, luaChon = U.luaChon, G = null, nguon = 'cu', luot = 0, truoc = null; // truoc: lần tải sẵn đang chạy
  function dong(n) { return U.tien(n, 'VND').replace(' VND', ' đ'); }
  function thang(t) { return 'Tháng ' + Number(String(t).slice(5)) + '/' + String(t).slice(0, 4); }
  function ten(ma) { return Object.prototype.hasOwnProperty.call(G.ten, ma) ? G.ten[ma] : ma; }
  function pt(a, b) { return b ? so(a / b * 100, 1) + '%' : ''; }
  function nhan(kieu, t) { return '<span class="nhan ' + kieu + '">' + h(t) + '</span>'; }
  function cotSo(t) { return '<td class="s">' + t + '</td>'; }
  function bang(cot, hang) { return hang.length ? '<div class="the cuonngang"><table class="gc"><thead><tr>' + cot.map(function (c, i) { return '<th' + (i ? ' class="s"' : '') + '>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' + hang.join('') + '</tbody></table></div>' : '<p class="trong">Chưa có số liệu.</p>'; }

  /* Tải số liệu rồi vẽ; người dùng đã sang trang khác thì bỏ kết quả. */
  function tai(m, xong, lamMoi) {
    if (G && G.nguon === nguon && !lamMoi) return xong();
    var toi = ++luot, o = location.hash; m.innerHTML = dau('Gia công') + '<p class="trong">Đang tải số liệu gia công…</p>';
    var p = !lamMoi && nguon === 'cu' && truoc || U.goi('taiGiaCong', { nguon: nguon }); truoc = nguon === 'cu' ? p : null; // vào nhiều trang liền nhau vẫn chỉ tải một lần
    p.then(function (r) { if (truoc === p) truoc = null; if (toi !== luot) return; G = r; if (location.hash === o) xong(); }, function (e) { if (truoc === p) truoc = null; if (toi !== luot || location.hash !== o) return; U.xuLyLoi(e); if ($('#chinh')) { $('#chinh').innerHTML = dau('Gia công') + '<div class="bao">' + h(e.message) + '</div><button class="nut" id="gclai">Thử lại</button>'; $('#gclai').onclick = function () { ve($('#chinh')); }; } });
  }
  /* Tải sẵn khi vừa mở app, để bấm vào Gia công là có. Lỗi thì bỏ qua, lúc vào trang sẽ tải lại và báo. */
  function taiTruoc() {
    if (G || truoc || nguon !== 'cu') return;
    var p = truoc = U.goi('taiGiaCong', { nguon: 'cu' }); p.then(function (r) { if (truoc === p) { if (!G) G = r; truoc = null; } }, function () { if (truoc === p) truoc = null; });
  }
  function veLai() { G = null; truoc = null; ve($('#chinh')); }
  function ve(m, trang, ma) {
    var p = U.duong(); trang = p[1]; ma = p[2];
    if (!U.coGC()) return U.di('');
    if (trang === 'moi') nguon = 'app';
    tai(m, { t: function () { trangThang(m, ma); }, ck: function () { trangCK(m, ma); }, ng: function () { trangNguoi(m, ma); }, moi: function () { trangNhap(m); }, thaydoi: function () { trangThayDoi(m); } }[trang] || function () { tongQuan(m); });
  }

  /* ----- Trang chính ----- */
  function tongQuan(m) {
    var cu = nguon === 'cu', nay = G.homNay.slice(0, 7), tn = G.thang.filter(function (t) { return t.t === nay; })[0] || { dat: 0, tong: 0 }, coBang = G.thang.filter(function (t) { return t.coBang; }), khop = coBang.filter(function (t) { return !t.chuaRo; }).length, ton = 0, db = G.dongBo[0], coDon = G.po.some(function (x) { return x.dat0; });
    G.nguoi.forEach(function (x) { ton += x.ton; });
    m.innerHTML = dau('Gia công', cu ? '<button class="nut" id="gccapnhat">Cập nhật ngay</button>' : '<button class="nut" id="gckhoan">Thêm khoản khác</button><a class="nut chinh" href="#/giacong/moi">Nhập lượt</a>') +
      '<div class="chuyen" role="group" aria-label="Nguồn số liệu"><button type="button" data-ng="cu" aria-pressed="' + cu + '">Số từ file đang dùng</button><button type="button" data-ng="app" aria-pressed="' + !cu + '">Nhập trên app</button></div>' +
      (cu ? db ? db['Kết quả'] === 'Xong' ? '<p class="dem">Cập nhật lần cuối ' + luc(db['Lúc']) + ', đọc ' + so(db['Số dòng']) + ' dòng. Đã chạy đều ' + G.ngayDat + ' ngày liền. App chỉ đọc file này, không ghi vào.</p>' : '<div class="bao">Lần cập nhật ' + luc(db['Lúc']) + ' bị lỗi: ' + h(db['Ghi chú']) + ' Số bên dưới là của lần trước.</div>' : '<div class="bao nhe">Chưa có số liệu. Hãy bấm Cập nhật ngay.</div>' : '<p class="dem">Phần nhập thử trên app, để riêng, không cộng vào số của file đang dùng.</p>') +
      '<div class="o gco"><a href="#/giacong/t/' + nay + '"><strong>' + so(tn.dat) + '</strong><span>bó đạt tháng này</span></a><a href="#/giacong/t/' + nay + '"><strong>' + dong(tn.tong) + '</strong><span>tiền gia công tháng này</span></a><a href="#/giacong" data-xuong="gcnguoi"><strong>' + so(ton, 0) + ' kg</strong><span>mây đang ở ngoài, ước tính</span></a>' + (cu ? '<a href="#/giacong" data-xuong="gcthang"><strong>' + khop + '/' + coBang.length + '</strong><span>tháng khớp hoặc đã rõ lý do</span></a>' : '') + '</div>' +
      '<h2 id="gcthang">Theo tháng</h2>' + (G.thang.length ? '<ul class="ds">' + G.thang.map(function (t) { return '<li><a href="#/giacong/t/' + t.t + '"><b>' + thang(t.t) + '</b><span class="phai">' + nhanThang(t) + '</span><small>' + so(t.dat) + ' bó đạt, ' + pt(t.loi, t.ve) + ' lỗi' + (t.thue ? ', <span class="tre">' + t.thue + ' người từ ' + so(G.thietLap.MUC_NHAC_THUE / 1e6) + ' triệu</span>' : '') + '</small><small class="phai">' + dong(t.tong) + '</small></a></li>'; }).join('') + '</ul>' : '<p class="trong">Chưa có số liệu.</p>') +
      '<h2 id="gcnguoi">Theo người</h2><p class="dem">Mây đang giữ = đã giao − phế − trả lại − số bó × ' + so(G.thietLap.DINH_MUC_G) + ' g. ' + (cu ? 'File đang dùng không ghi phế và mây trả lại, định mức chưa cân mẫu, nên số này chỉ để tham khảo, chưa dùng để trừ tiền. Số âm là sổ ghi thiếu lượt giao, hoặc người đó dùng ít mây hơn định mức.' : 'Định mức chưa cân mẫu nên chưa dùng để trừ tiền.') + ' <button type="button" class="chu" id="gctl">Đổi định mức, đơn giá</button></p><div class="loc"><input type="search" id="gctim" placeholder="Tìm người gia công" aria-label="Tìm người gia công"></div><div id="gcds"></div>' +
      '<h2>Theo PO</h2>' + bang(['PO', 'Bó đạt'].concat(coDon ? ['Đơn đặt'] : [], ['Lỗi', 'Tiền bó']), G.po.map(function (x) { return '<tr><td>' + (x.ma ? h(x.ma) : 'Chưa ghi PO') + '</td>' + cotSo(so(x.dat)) + (coDon ? cotSo(x.dat0 ? so(x.dat0) + '<small>xong ' + pt(x.dat, x.dat0) + '</small>' : '') : '') + cotSo(pt(x.loi, x.ve)) + cotSo(dong(x.tienBo)) + '</tr>'; })) +
      '<h2>Theo lô mây</h2><p class="dem">Gam mây giao cho mỗi bó mang về. Lô có số cao hơn hẳn thì nên xem lại chất lượng mây hoặc cách ghi lô.</p>' + bang(['Lô', 'Giao đi', 'Bó mang về', 'Gam mỗi bó', 'Lỗi'], G.lo.slice().reverse().map(function (x) { return '<tr><td>' + h(x.ma) + '</td>' + cotSo(so(x.kg, 1) + ' kg') + cotSo(so(x.ve)) + cotSo(so(x.gBo, 1)) + cotSo(pt(x.loi, x.ve)) + '</tr>'; })) +
      (cu ? '<h2>Chỗ cần xem lại trong sổ</h2>' + (Object.keys(G.demCanhBao).length ? '<p>' + Object.keys(G.demCanhBao).map(function (k) { return h(k.charAt(0).toUpperCase() + k.slice(1)) + ': <b>' + so(G.demCanhBao[k]) + '</b> dòng'; }).join('. ') + '.</p>' : '<p class="trong">Không có.</p>') + '<a class="nut" href="#/giacong/thaydoi">Xem thay đổi trong sổ và lịch cập nhật</a>' : '');
    function veNguoi() {
      var k = U.tim($('#gctim').value).trim(), ds = G.nguoi.filter(function (x) { return U.tim(x.ma + ' ' + ten(x.ma)).indexOf(k) >= 0; }).sort(function (a, b) { return b.ton - a.ton; });
      $('#gcds').innerHTML = ds.length ? '<ul class="ds">' + ds.map(function (x) { var c = x.veCuoi > x.giaoCuoi ? x.veCuoi : x.giaoCuoi, lau = c && x.ton > 2 ? -U.cachNgay(c) : 0; return '<li><a href="#/giacong/ng/' + encodeURIComponent(x.ma) + '"><b>' + h(ten(x.ma)) + '</b><span class="phai">' + so(x.ton, 1) + ' kg</span><small>' + h(x.ma) + (c ? ', lượt cuối ' + ngay(c) : ', chưa có lượt nào') + (lau > 14 ? ', <span class="tre">' + lau + ' ngày chưa quay lại</span>' : '') + '</small><small class="phai">' + so(x.dat) + ' bó' + (x.gBo ? ', ' + so(x.gBo, 1) + ' g/bó' : '') + '</small></a></li>'; }).join('') + '</ul>' : '<p class="trong">Không tìm thấy ai.</p>';
    }
    veNguoi(); $('#gctim').oninput = veNguoi; $('#gctl').onclick = thietLap;
    $$('[data-ng]').forEach(function (b) { b.onclick = function () { if (nguon !== b.dataset.ng) { nguon = b.dataset.ng; ve(m); } }; });
    $$('[data-xuong]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); $('#' + a.dataset.xuong).scrollIntoView({ behavior: 'smooth' }); }; });
    if ($('#gccapnhat')) $('#gccapnhat').onclick = function () { U.luu(this, 'dongBoGC', { nguon: 'cu' }, function (r) { G = r; tongQuan($('#chinh')); U.bao('Đã cập nhật: thêm ' + r.vuaXong.them + ', sửa ' + r.vuaXong.sua + ', bỏ ' + r.vuaXong.bo + ' dòng.'); }, function (e) { U.bao(e.message, true); }); };
    if ($('#gckhoan')) $('#gckhoan').onclick = function () { themKhoan('', nay); };
  }
  function luc(s) { return h(String(s).slice(11, 16)) + ' ngày ' + ngay(String(s).slice(0, 10)); }
  function nhanThang(t) { return (t.chot ? nhan(t.chot.khac.length ? 'huy' : 'tot', t.chot.khac.length ? 'Đổi sau khi chốt' : 'Đã chốt') : '') + ' ' + (t.coBang ? t.chuaRo ? nhan('huy', 'Lệch ' + t.chuaRo + ' chỗ') : nhan('tot', t.lech ? 'Lệch đã rõ' : 'Khớp') : t.t === G.homNay.slice(0, 7) ? nhan('lam', 'Đang chạy') : ''); }
  function thietLap() {
    var t = G.thietLap; U.nhapNhanh('Định mức và đơn giá', '<div class="luoi">' + truong('DON_GIA', 'Đơn giá một bó, đồng', t.DON_GIA, 'number', 'required min="1" step="any" inputmode="decimal"') + truong('DINH_MUC_G', 'Mây cho một bó, gam', t.DINH_MUC_G, 'number', 'required min="1" max="20" step="any" inputmode="decimal"') + truong('MUC_NHAC_THUE', 'Nhắc kiểm tra thuế từ, đồng', t.MUC_NHAC_THUE, 'number', 'required min="1000" step="any" inputmode="numeric"') + '</div><p class="dem" style="margin-top:14px">Đơn giá mới chỉ dùng cho lượt nhập trên app từ lúc này, không sửa lượt cũ.</p>', null, function (nut, f, xong, hong) { U.luu(nut, 'thietLapGC', U.layGiaTri(f), function () { xong(); U.bao('Đã lưu.'); veLai(); }, hong); }, null, 'Lưu');
  }

  /* ----- Một tháng ----- */
  function trangThang(m, t) {
    if (!/^\d{4}-\d\d$/.test(t || '')) return U.khongThay(m, 'giacong');
    var r = G.thang.filter(function (x) { return x.t === t; })[0]; if (!r) { m.innerHTML = dau(thang(t)) + '<p class="trong">Tháng này chưa có số liệu.</p>'; return; }
    var dang = t >= G.homNay.slice(0, 7);
    m.innerHTML = dau(thang(t), (r.chot ? '<button class="nut" id="gcmo">Mở lại tháng</button><a class="nut chinh" href="#/giacong/ck/' + t + '">Xuất file Sacombank</a>' : '<button class="nut chinh" id="gcchot">Chốt thử tháng này</button>')) + '<p>' + nhanThang(r) + '</p>' +
      (r.chot ? '<div class="bao nhe">Đã chốt ' + ngay(r.chot.ngay) + ', tổng ' + dong(r.chot.tong) + '.' + (r.chot.khac.length ? ' Sau khi chốt, số của ' + r.chot.khac.length + ' người đã đổi: ' + r.chot.khac.map(function (x) { return h(ten(x.ma)) + ' từ ' + dong(x.truoc) + ' thành ' + dong(x.sau); }).join('; ') + '.' : '') + '</div>' : '') +
      '<div class="the"><dl><dt>Bó mang về</dt><dd>' + so(r.ve) + '</dd><dt>Bó lỗi</dt><dd>' + so(r.loi) + ' (' + pt(r.loi, r.ve) + ')</dd><dt>Mây giao</dt><dd>' + so(r.kg, 1) + ' kg</dd><dt>App tính</dt><dd><b>' + dong(r.tong) + '</b></dd>' + (r.coBang ? '<dt>Bảng lương trong file</dt><dd>' + dong(r.cu) + '</dd>' + (r.tienMat ? '<dt>Tạm coi đã chi tiền mặt</dt><dd>' + dong(r.tienMat) + '</dd>' : '') : '') + '</dl></div>' +
      (r.thue ? '<div class="bao">' + r.thue + ' người từ ' + so(G.thietLap.MUC_NHAC_THUE) + ' đ trở lên trong tháng. Kế toán cần kiểm tra lại quy định thuế trước khi trả.</div>' : '') +
      '<h2>Từng người</h2><ul class="ds">' + r.dong.map(function (x) { return '<li class="gcd"><a href="#/giacong/ng/' + encodeURIComponent(x.ma) + '"><b>' + h(x.ma === '(không mã)' ? 'Dòng không ghi mã người' : ten(x.ma)) + '</b><b class="phai' + (x.thue ? ' tre' : '') + '">' + dong(x.tong) + '</b><small>' + h(x.ma) + ', ' + so(x.dat || 0) + ' bó đạt' + (x.khac ? ', khoản khác ' + dong(x.khac) : '') + (x.tm && !(x.tam && x.giai) ? ', ' + h(x.tm.toLowerCase()) : '') + '</small><small class="phai">' + (x.thue ? '<span class="tre">Kiểm tra thuế</span>' : '') + '</small></a>' + (x.lech ? '<div class="gclech"><span>' + (x.giai ? nhan('', 'Đã rõ') + ' ' + h(x.giai) : nhan('huy', 'Lệch')) + ' File ghi ' + dong(x.cu) + ', app tính ' + (x.lech > 0 ? 'nhiều hơn ' : 'ít hơn ') + dong(Math.abs(x.lech)) + '.</span><button type="button" class="nut nho" data-giai="' + h(x.ma) + '">' + (x.giai ? 'Sửa lý do' : 'Ghi lý do') + '</button></div>' : x.tam ? '<div class="gclech"><span>' + (x.giai ? nhan('', 'Đã rõ') + ' ' + h(x.giai) : 'Bảng lương để trống số tiền của người này.') + '</span><button type="button" class="nut nho" data-giai="' + h(x.ma) + '">' + (x.giai ? 'Sửa cách trả' : 'Ghi cách trả thật') + '</button></div>' : '') + '</li>'; }).join('') + '</ul>' + (nguon === 'app' && !r.chot ? '<button class="nut" id="gckhoan">Thêm khoản khác</button>' : '');
    $$('[data-giai]').forEach(function (b) { b.onclick = function () { var x = r.dong.filter(function (y) { return y.ma === b.dataset.giai; })[0]; U.nhapNhanh(x.lech ? 'Lý do chênh lệch' : 'Cách trả thật', '<p>' + h(ten(x.ma)) + ', ' + thang(t).toLowerCase() + ': ' + (x.lech ? 'lệch ' : '') + dong(Math.abs(x.lech || x.tong)) + '.</p>' + truong('chu', x.lech ? 'Lý do (bắt buộc)' : 'Đã trả thế nào, ngày nào (bắt buộc)', x.giai || '', 'dai'), null, function (nut, f, xong, hong) { U.luu(nut, 'giaiThichGC', { thang: t, nguoi: x.ma, chu: U.layGiaTri(f).chu }, function () { xong(); U.bao('Đã ghi.'); veLai(); }, hong); }, null, 'Lưu'); }; });
    if ($('#gcchot')) $('#gcchot').onclick = function () { U.nhapNhanh('Chốt thử ' + thang(t).toLowerCase(), '<p>Lưu lại số của ' + r.dong.length + ' dòng, tổng <b>' + dong(r.tong) + '</b>. Nếu sau đó có ai sửa số cũ, app sẽ báo.</p><p class="dem">' + (dang ? 'Tháng này chưa hết. ' : '') + 'Đây là chốt thử: không tạo đề nghị chi, không trả tiền.</p>', null, function (nut, f, xong, hong) { U.luu(nut, 'chotThangGC', { nguon: nguon, thang: t, tong: r.tong }, function () { xong(); U.bao('Đã chốt thử.'); veLai(); }, hong); }, null, 'Chốt thử'); };
    if ($('#gcmo')) $('#gcmo').onclick = function () { U.nhapNhanh('Mở lại ' + thang(t).toLowerCase(), truong('lyDo', 'Lý do (bắt buộc)', '', 'dai'), null, function (nut, f, xong, hong) { U.luu(nut, 'moThangGC', { nguon: nguon, thang: t, lyDo: U.layGiaTri(f).lyDo }, function () { xong(); U.bao('Đã mở lại.'); veLai(); }, hong); }, null, 'Mở lại'); };
    if ($('#gckhoan')) $('#gckhoan').onclick = function () { themKhoan('', t); };
  }
  /* ----- Danh sách chuyển khoản theo lô của tháng đã chốt ----- */
  function trangCK(m, t) {
    if (!/^\d{4}-\d\d$/.test(t || '')) return U.khongThay(m, 'giacong');
    var S = window.PEFSO_SACOMBANK, tua = 'Chuyển khoản ' + thang(t).toLowerCase(), o = location.hash, file = null, tenFile = 'Pefso_CK_gia_cong_' + t.slice(5) + '.' + t.slice(0, 4) + '.xlsx';
    m.innerHTML = dau(tua) + '<p class="trong">Đang tải…</p>';
    Promise.all([U.goi('xemCKGC', { nguon: nguon, thang: t }), S.nap()]).then(function (kq) { if (location.hash === o) hien(kq[0].ds); }, function (e) { if (location.hash !== o) return; if (e.ma) U.xuLyLoi(e); if ($('#chinh')) $('#chinh').innerHTML = dau(tua) + '<div class="bao">' + h(e.message) + '</div>'; });
    function hien(ds) {
      ds.forEach(function (x) { if (!x.khong && !S.nganHang(x.tk.nganHang)) x.khong = 'Mẫu Sacombank không có ngân hàng ' + x.tk.nganHang; });
      m = $('#chinh'); m.innerHTML = dau(tua) + '<p class="dem">File theo đúng mẫu chi lương hàng loạt của Sacombank, Kế toán tải thẳng lên ngân hàng. App không chuyển tiền và không biết khoản nào đã trả ngoài app: chỉ chọn người chưa được trả.</p>' +
        '<ul class="ds">' + ds.map(function (x, i) { return '<li><label class="gck' + (x.khong ? ' tat' : '') + '"><input type="checkbox" data-i="' + i + '"' + (x.khong ? ' disabled' : x.nhac.length ? '' : ' checked') + '><span><b>' + h(x.ten) + '</b><small>' + h(x.ma) + (x.tk ? ', ' + h(x.tk.nganHang) + ' •••• ' + h(x.tk.duoi) + (S.boDau(x.tk.chu).toUpperCase() !== S.boDau(x.ten).toUpperCase() ? ', người nhận ' + h(x.tk.chu) : '') : '') + '</small>' + (x.khong ? nhan('huy', x.khong) : x.nhac.map(function (c) { return nhan('lam', c); }).join(' ')) + (x.da.length ? '<small>Đã xuất ' + x.da.map(function (y) { return dong(y.tien) + ' lúc ' + luc(y.luc); }).join('; ') + '</small>' : '') + (x.giai ? '<small>Ghi chú: ' + h(x.giai) + '</small>' : '') + '</span><b class="phai' + (x.thue ? ' tre' : '') + '">' + dong(x.tien) + '</b></label></li>'; }).join('') + '</ul>' +
        (ds.some(function (x) { return x.thue; }) ? '<div class="bao">Người có số tiền màu đỏ: Kế toán kiểm tra lại quy định thuế trước khi trả.</div>' : '') +
        '<div class="the"><p id="gcktong" aria-live="polite"></p>' + truong('dienGiai', 'Diễn giải, không dấu', 'Pefso TT luong thang ' + t.slice(5) + '.' + t.slice(0, 4), 'text', 'maxlength="105"') + '<div class="cuoi"><button class="nut chinh" id="gckxuat">Tải file Excel</button><button class="nut" id="gckgui" hidden>Gửi file</button></div><p class="dem">File có đủ số tài khoản: chỉ gửi cho Kế toán, dùng xong thì xóa.</p></div>';
      function chon() { return $$('[data-i]').filter(function (c) { return c.checked; }).map(function (c) { return ds[c.dataset.i]; }); }
      function tong() { var c = chon(), t_ = 0; c.forEach(function (x) { t_ += x.tien; }); $('#gcktong').innerHTML = 'Đã chọn <b>' + c.length + '</b> người, tổng <b>' + dong(t_) + '</b>. Không chọn ' + (ds.length - c.length) + ' người.'; $('#gckxuat').disabled = !c.length; $('#gckgui').hidden = true; file = null; }
      tong(); $$('[data-i]').forEach(function (c) { c.onchange = tong; });
      function xuat(lai) {
        var c = chon(), dg = S.boDau($('[name=dienGiai]').value), nut = $('#gckxuat'); if (!dg) return U.bao('Hãy ghi diễn giải.', true);
        U.luu(nut, 'xuatCKGC', { nguon: nguon, thang: t, lai: lai, chon: c.map(function (x) { return { ma: x.ma, tk: x.tk.ma, tien: x.tien }; }) }, function (r) {
          nut.disabled = false; nut.textContent = 'Tải file Excel'; c.forEach(function (x) { x.da.push({ luc: '', tien: x.tien }); });
          var f; try { f = S.tao(r.ds, dg); } catch (e) { return U.bao(e.message, true); }
          U.taiFile(tenFile, f).then(function () { U.bao('Đã tạo file: ' + r.ds.length + ' người, ' + dong(r.tong) + '.'); }, function (e) { U.bao(e.message || 'Chưa tải được file.', true); });
          try { file = new File([f], tenFile, { type: f.type }); $('#gckgui').hidden = !(navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { /* máy không hỗ trợ gửi file */ }
        }, function (e) { if (e.ma === 'DA_XUAT') U.hoi(e.message + ' Xuất lại có thể trả tiền hai lần. Vẫn xuất?', 'Vẫn xuất', function () { xuat(true); }); else U.xuLyLoi(e); });
      }
      $('#gckxuat').onclick = function () { xuat(false); };
      $('#gckgui').onclick = function () { navigator.share({ files: [file], title: tenFile }).catch(function (e) { if (e.name !== 'AbortError') U.bao('Máy này chưa gửi thẳng được. Hãy tải file rồi gửi.', true); }); };
    }
  }
  function cacNguoi() { return G.duocChon.map(function (k) { return [k, G.ten[k] + ', ' + k]; }).sort(function (a, b) { return a[1].localeCompare(b[1], 'vi'); }); }
  function themKhoan(ma, t) {
    U.nhapNhanh('Thêm khoản khác', '<div class="luoi"><label>Người (bắt buộc)<select name="nguoi" required>' + luaChon(cacNguoi(), ma, 'Chọn') + '</select></label>' + truong('thang', 'Tháng (bắt buộc)', t, 'month', 'required') + '<label>Loại<select name="loai">' + luaChon(G.loaiKhoan, 'Công thời vụ') + '</select></label>' + truong('soTien', 'Số tiền, đồng (bắt buộc)', '', 'number', 'required min="1" step="1" inputmode="numeric"') + truong('ghiChu', 'Nội dung (bắt buộc)', '', 'dai') + '</div>', null, function (nut, f, xong, hong) { U.luu(nut, 'luuKhoanGC', U.layGiaTri(f), function () { xong(); U.bao('Đã thêm khoản.'); veLai(); }, hong); }, null, 'Lưu');
  }

  /* ----- Một người: mọi lượt giao, nhận ----- */
  function trangNguoi(m, ma) {
    var x = G.nguoi.filter(function (y) { return y.ma === ma; })[0], coTen = Object.prototype.hasOwnProperty.call(G.ten, ma || ''); if (!x && !coTen) return U.khongThay(m, 'giacong'); x = x || {};
    m.innerHTML = dau(ten(ma), nguon === 'app' ? '<button class="nut" id="gckhoan">Thêm khoản khác</button><a class="nut chinh" href="#/giacong/moi/' + encodeURIComponent(ma) + '">Nhập lượt</a>' : '') + '<div class="the"><dl><dt>Mã</dt><dd>' + h(ma) + '</dd><dt>Mây đã giao</dt><dd>' + so(x.kg || 0, 1) + ' kg, ' + so(x.cuon || 0) + ' cuộn dây</dd><dt>Bó mang về</dt><dd>' + so(x.ve || 0) + ', lỗi ' + so(x.loi || 0) + (x.ve ? ' (' + pt(x.loi, x.ve) + ')' : '') + '</dd><dt>Gam mỗi bó</dt><dd>' + (x.gBo ? so(x.gBo, 2) + ' g' : 'Chưa tính được') + '</dd><dt>Đang giữ, ước tính</dt><dd>' + so(x.ton || 0, 1) + ' kg</dd><dt>Tiền bó</dt><dd>' + dong(x.tienBo || 0) + '</dd></dl></div><h2>Các lượt</h2><div id="gcluot"><p class="trong">Đang tải…</p></div>';
    if ($('#gckhoan')) $('#gckhoan').onclick = function () { themKhoan(ma, G.homNay.slice(0, 7)); };
    U.goi('luotGiaCong', { nguon: nguon, nguoi: ma }).then(function (r) {
      var o = $('#gcluot'); if (!o || U.duong()[2] !== ma) return;
      o.innerHTML = (r.luot.length ? '<ul class="ds">' + r.luot.map(function (l, i) { return '<li class="gcl' + (l.huy ? ' dahuy' : '') + '"><div><b>' + (l.ngay ? ngay(l.ngay) : 'Chưa ghi ngày') + '</b><small>' + [l.kg ? 'Giao ' + so(l.kg, 2) + ' kg' : '', l.cuon ? so(l.cuon, 1) + ' cuộn dây' : '', l.ve ? 'mang về ' + so(l.ve) + ' bó' : '', l.loi ? 'lỗi ' + so(l.loi) : '', l.thieu ? 'thiếu ' + so(l.thieu) : '', l.thua ? 'thừa ' + so(l.thua) : '', l.phe ? 'phế ' + so(l.phe, 2) + ' kg' : '', l.tra ? 'trả lại ' + so(l.tra, 2) + ' kg' : ''].filter(Boolean).join(', ') + '</small><small>' + h([l.po, l.lo ? 'lô ' + l.lo : '', l.ref, l.ghi].filter(Boolean).join(', ')) + '</small>' + (l.canh || []).map(function (c) { return nhan('huy', c); }).join(' ') + (l.huy ? nhan('huy', 'Đã hủy: ' + l.huy) : '') + '</div><div class="phai"><b>' + (l.tien || l.thang_ ? dong(l.tien || l.thang_) : '') + '</b>' + (nguon === 'app' && !l.huy ? '<button type="button" class="nut nho" data-huy="' + i + '">Hủy</button>' : '') + '</div></li>'; }).join('') + '</ul>' : '<p class="trong">Chưa có lượt nào.</p>') + (r.tatCa > r.luot.length ? '<p class="dem">Đang hiện ' + r.luot.length + ' trong ' + r.tatCa + ' lượt.</p>' : '') +
        (r.khoan.length ? '<h2>Khoản khác</h2><ul class="ds">' + r.khoan.map(function (k, i) { return '<li class="gcl' + (k['Ngày hủy'] ? ' dahuy' : '') + '"><div><b>' + h(k['Loại']) + ', ' + thang(k['Tháng']).toLowerCase() + '</b><small>' + h(k['Ghi chú']) + '</small></div><div class="phai"><b>' + (k['Loại'] === 'Trừ' ? '−' : '') + dong(k['Số tiền']) + '</b>' + (k['Ngày hủy'] ? '<small>Đã hủy</small>' : '<button type="button" class="nut nho" data-huyk="' + i + '">Hủy</button>') + '</div></li>'; }).join('') + '</ul>' : '');
      $$('[data-huy]', o).forEach(function (b) { b.onclick = function () { var l = r.luot[b.dataset.huy]; U.nhapNhanh('Hủy lượt ' + l.ref, truong('lyDo', 'Lý do (bắt buộc)', '', 'dai'), null, function (nut, f, xong, hong) { U.luu(nut, 'huyLuotGC', { so: l.ref, v: l._v, lyDo: U.layGiaTri(f).lyDo }, function () { xong(); U.bao('Đã hủy lượt.'); veLai(); }, hong); }, null, 'Hủy lượt'); }; });
      $$('[data-huyk]', o).forEach(function (b) { b.onclick = function () { var k = r.khoan[b.dataset.huyk]; U.hoi('Hủy khoản ' + dong(k['Số tiền']) + '?', 'Hủy khoản', function () { U.luu(b, 'huyKhoanGC', { so: k['Số'], v: k._v }, function () { U.bao('Đã hủy khoản.'); veLai(); }); }); }; });
    }, U.xuLyLoi);
  }

  /* ----- Nhập một lượt: nhận về và giao đi trên cùng một màn hình ----- */
  function trangNhap(m) {
    var chon = U.duong()[2] || '', nho = trangNhap.nho || {}, f;
    function o(t, nh, le) { return truong(t, nh, '', 'number', 'min="0" step="' + (le ? '0.01' : '1') + '" inputmode="' + (le ? 'decimal' : 'numeric') + '"'); }
    m.innerHTML = dau('Nhập lượt gia công') + '<form class="the" id="gcf"><div class="luoi"><label>Người gia công (bắt buộc)<button type="button" class="nut onchon" id="gcng">Chọn người</button></label>' + truong('Ngày', 'Ngày (bắt buộc)', G.homNay, 'date', 'required max="' + G.homNay + '"') + '</div><p class="bao nhe" id="gcgiu" hidden></p><h2 class="tren">Nhận về</h2><div class="luoi">' + o('Bó mang về', 'Số bó mang về') + o('Bó lỗi', 'Trong đó bó lỗi') + U.truongChon('PO', 'PO', nho.PO || G.dsPO[0] || '', G.dsPO) + o('Phế phẩm (kg)', 'Phế phẩm, kg', true) + o('Mây trả lại (kg)', 'Mây tốt trả lại, kg', true) + '</div><h2 class="tren">Giao đi</h2><div class="luoi">' + o('Mây giao (kg)', 'Mây giao, kg', true) + o('Dây giao (cuộn)', 'Dây buộc, cuộn', true) + U.truongChon('Lô', 'Lô mây', nho['Lô'] || '', G.dsLo) + truong('Ghi chú', 'Ghi chú', '') + '</div><p id="gctinh" class="dem" aria-live="polite"></p><div class="cuoi"><button class="nut chinh" id="gcluu">Lưu lượt này</button><button type="button" class="nut" data-lui>Hủy</button></div></form>';
    f = $('#gcf'); U.theoDoi(f);
    function hienNguoi() { var x = G.nguoi.filter(function (y) { return y.ma === chon; })[0]; $('#gcng').textContent = chon ? ten(chon) + ', ' + chon : 'Chọn người'; $('#gcgiu').hidden = !chon; if (chon) $('#gcgiu').textContent = 'Đang giữ theo sổ, ước tính: ' + so(x ? x.ton : 0, 1) + ' kg mây.'; tinh(); }
    function tinh() { var g = U.layGiaTri(f), ve_ = Number(g['Bó mang về']) || 0, loi = Number(g['Bó lỗi']) || 0, x = G.nguoi.filter(function (y) { return y.ma === chon; })[0], ton = x ? x.ton : 0, can = ve_ * G.thietLap.DINH_MUC_G / 1000; $('#gctinh').innerHTML = ve_ ? 'Bó đạt: <b>' + so(ve_ - loi) + '</b>, tạm tính <b>' + dong((ve_ - loi) * G.thietLap.DON_GIA) + '</b>.' + (chon && can > ton + 1 ? ' <span class="tre">Số bó này cần khoảng ' + so(can, 1) + ' kg mây, nhiều hơn số đang giữ. Hãy kiểm tra lại.</span>' : '') : ''; }
    f.addEventListener('input', tinh); hienNguoi();
    $('#gcng').onclick = function () { U.hopChon({ tieuDe: 'Chọn người gia công', ds: cacNguoi().map(function (c) { var x = G.nguoi.filter(function (y) { return y.ma === c[0]; })[0]; return { v: c[0], ten: G.ten[c[0]], phu: c[0] + (x ? ', đang giữ ' + so(x.ton, 1) + ' kg' : '') }; }) }, function (v) { chon = v; hienNguoi(); }); };
    f.onsubmit = function (e) {
      e.preventDefault(); if (!chon) { U.bao('Hãy chọn người gia công.', true); $('#gcng').focus(); return; } var g = U.layGiaTri(f); g['Mã GC'] = chon;
      function gui(chac) { U.luu($('#gcluu'), 'luuLuotGC', { giaTri: g, chac: chac }, function (r) { trangNhap.nho = { PO: g.PO, 'Lô': g['Lô'] }; G = null; U.bao('Đã lưu ' + r.so + '. Còn giữ khoảng ' + so(r.ton, 1) + ' kg.'); if (U.duong()[2]) U.di('giacong/moi'); else ve($('#chinh')); }, function (l) { if (l.ma === 'GC_TRUNG') U.hoi(l.message + ' Vẫn lưu thêm lượt này?', 'Vẫn lưu', function () { gui(true); }); else U.xuLyLoi(l); }); }
      gui(false);
    };
  }

  /* ----- Thay đổi trong sổ và lịch cập nhật ----- */
  function trangThayDoi(m) {
    m.innerHTML = dau('Thay đổi trong sổ') + '<p class="dem">App so nội dung sổ giữa hai lần cập nhật. Từ lần nạp đầu có ' + so(G.soSua) + ' chỗ sửa hoặc bỏ dòng cũ, ' + so(G.soMuon) + ' dòng ghi muộn hơn 3 ngày. Dùng để xem quy trình ghi sổ có ổn không.</p>' +
      (G.thayDoi.length ? '<ul class="ds">' + G.thayDoi.map(function (x) { return '<li class="gcl"><div><b>' + h(ten(x['Mã GC'])) + '</b> ' + nhan(x['Loại'] === 'Nhập muộn' ? 'lam' : 'huy', x['Loại']) + '<small>Lượt ngày ' + ngay(x['Ngày']) + ', dòng ' + h(x['Dòng']) + ', app thấy lúc ' + luc(x['Lúc']) + '</small>' + (x['Trước'] ? '<small>Trước: ' + h(x['Trước']) + '</small>' : '') + (x['Sau'] ? '<small>Sau: ' + h(x['Sau']) + '</small>' : '') + '</div></li>'; }).join('') + '</ul>' : '<p class="trong">Chưa có thay đổi nào.</p>') +
      '<h2>Cần xem lại, 45 ngày gần đây</h2>' + (G.canhBao.length ? '<ul class="ds">' + G.canhBao.map(function (x) { return '<li class="gcl"><div><b>' + h(ten(x.ma)) + '</b><small>' + (x.ngay ? ngay(x.ngay) + ', ' : '') + h(x.ref) + ': ' + h(x.loi) + '</small></div></li>'; }).join('') + '</ul>' : '<p class="trong">Không có.</p>') +
      '<h2>Lịch cập nhật</h2>' + bang(['Lúc', 'Kết quả', 'Thêm', 'Sửa', 'Bỏ'], G.dongBo.map(function (x) { return '<tr><td>' + luc(x['Lúc']) + '</td>' + cotSo(x['Kết quả'] === 'Xong' ? 'Xong' : '<span class="tre">Lỗi</span>') + cotSo(so(x['Thêm'])) + cotSo(so(x['Sửa'])) + cotSo(so(x['Bỏ'])) + '</tr>'; }));
  }
  return { ve: ve, truoc: taiTruoc, quen: function () { G = null; truoc = null; nguon = 'cu'; } };
};
