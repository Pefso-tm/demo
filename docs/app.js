/* PEFSO App: giao diện. Không chứa dữ liệu; mọi số liệu lấy từ máy chủ sau khi đăng nhập. */
(function () {
  'use strict';
  var CH = window.PEFSO_CAU_HINH || {}, goc = document.getElementById('app'), D = null, dangLuu = false, chuaLuu = false;
  var KHOA = 'pefso_phien';

  /* ----- Tiện ích ----- */
  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function $(s, n) { return (n || document).querySelector(s); }
  function $$(s, n) { return Array.prototype.slice.call((n || document).querySelectorAll(s)); }
  function tim(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'); }
  function so(n, le) { return n === '' || n == null ? '' : Number(n).toLocaleString('vi-VN', { maximumFractionDigits: le == null ? 4 : le }); }
  function tien(n, t) { return n === '' || n == null ? '' : Number(n).toLocaleString('vi-VN', { minimumFractionDigits: t === 'VND' ? 0 : 2, maximumFractionDigits: t === 'VND' ? 0 : 2 }) + ' ' + (t || ''); }
  function ngay(s) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); return m ? m[3] + '/' + m[2] + '/' + m[1] : h(s); }
  function cachNgay(s) { return /^\d{4}-\d\d-\d\d$/.test(s) ? Math.round((Date.parse(s) - Date.parse(D.homNay)) / 864e5) : null; }
  function lienKet(u) { return /^https:\/\//.test(u) ? u : ''; }
  function luaChon(ds, chon, trong) { if (chon && !ds.some(function (x) { return (Array.isArray(x) ? x[0] : x) === chon; })) ds = ds.concat([chon]); return (trong == null ? '' : '<option value="">' + h(trong) + '</option>') + ds.map(function (x) { var v = Array.isArray(x) ? x[0] : x, t = Array.isArray(x) ? x[1] : x; return '<option value="' + h(v) + '"' + (v === chon ? ' selected' : '') + '>' + h(t) + '</option>'; }).join(''); }
  var hen; function bao(t, laLoi) { var b = $('#thongbao'); b.innerHTML = '<div' + (laLoi ? ' class="loi"' : '') + '>' + h(t) + '</div>'; b.onclick = function () { b.innerHTML = ''; }; clearTimeout(hen); hen = setTimeout(function () { b.innerHTML = ''; }, laLoi ? 8000 : 3500); }
  function phien(v) { try { if (v === undefined) return localStorage.getItem(KHOA) || ''; if (v) localStorage.setItem(KHOA, v); else localStorage.removeItem(KHOA); } catch (e) { if (v !== undefined) phien.tam = v; return phien.tam || ''; } }
  function coVaiTro() { return Array.prototype.indexOf.call(arguments, D.nguoi.vaiTro) >= 0; }

  /* ----- Gọi máy chủ ----- */
  var vaiThu = ''; // CEO đang xem thử vai trò nào, tải lại trang là về CEO
  function goi(action, data, them) {
    var than = JSON.stringify(Object.assign({ action: action, token: phien(), vaiThu: vaiThu, data: data || {} }, them));
    var p = window.PEFSO_MAY_CHU_THU ? window.PEFSO_MAY_CHU_THU(than) : fetch(CH.API_URL, { method: 'POST', body: than, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow' }).then(function (r) { return r.text(); });
    return p.then(function (t) {
      var o; try { o = JSON.parse(t); } catch (e) { throw new Error('Máy chủ trả về nội dung lạ. Hãy kiểm tra lần triển khai Apps Script.'); }
      if (o.ok) return o.data;
      var l = new Error(o.loi); l.ma = o.ma; l.trung = o.trung; throw l;
    }, function () { throw new Error('Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.'); });
  }
  /* Máy chủ gửi kèm tình trạng thu tiền của đơn vừa đổi: thu theo số đơn, thuTien là các lần tiền về. */
  function nhanThu(r) { if (!D || !r) return; if (r.goi) Object.assign(D, r.goi); if (r.thu) D.thu = Object.assign(D.thu || {}, r.thu); if (r.thuTien) D.thuTien = (D.thuTien || []).filter(function (p) { return p['Số đơn'] !== r.ma; }).concat(r.thuTien); }
  function xuLyLoi(e) { if (e.ma === 'HET_PHIEN') { phien(''); D = null; manDangNhap(e.message); } else bao(e.message, true); }
  function luu(nut, action, data, xong, hong) {
    if (dangLuu) return; dangLuu = true; var chuCu = nut.textContent; nut.disabled = true; nut.textContent = 'Đang lưu…';
    goi(action, data).then(function (r) { dangLuu = false; chuaLuu = false; if (!/GC$/.test(action)) GC.quen(); /* đơn, nhà cung cấp vừa đổi: Gia công phải tải lại */ nhanThu(r); xong(r); }, function (e) { dangLuu = false; nut.disabled = false; nut.textContent = chuCu; if (hong && e.ma !== 'HET_PHIEN') hong(e); else xuLyLoi(e); });
  }

  /* ----- Đăng nhập ----- */
  function manDangNhap(thongBao) {
    $$('dialog').forEach(function (d) { d.close(); }); ngan = [];
    goc.innerHTML = '<div class="vao dan"><div class="the"><img src="logo.png" alt="PEFSO"><h1>Quản trị Pefso</h1><p>Đăng nhập bằng tài khoản Google công ty.</p>' + (thongBao ? '<div class="bao">' + h(thongBao) + '</div>' : '') + '<div id="nutgoogle"></div>' + (daCai() ? '' : '<button type="button" class="chu" id="cai0">Cài app vào điện thoại</button>') + '</div></div>';
    if ($('#cai0')) $('#cai0').onclick = caiApp;
    if (window.PEFSO_MAY_CHU_THU) { window.PEFSO_DANG_NHAP_THU($('#nutgoogle'), vao); return; }
    if (!CH.API_URL || !CH.CLIENT_ID) { $('#nutgoogle').innerHTML = '<div class="bao">App chưa được cài đặt: thiếu địa chỉ máy chủ hoặc Client ID trong config.js.</div>'; return; }
    if (trongAppKhac()) { $('#nutgoogle').innerHTML = '<div class="bao">Trang đang mở bên trong ' + trongAppKhac() + ' nên không đăng nhập và cài app được. Bấm nút ba chấm ở góc màn hình, chọn <b>Mở bằng trình duyệt</b>.</div>'; return; }
    $('#nutgoogle').innerHTML = '<button class="nut chinh" id="gg">Đăng nhập bằng Google</button>'; $('#gg').onclick = sangGoogle;
  }
  /* Chuyển cả trang sang Google rồi quay lại, không dùng cửa sổ bật lên: app cài trên iPhone hay chặn cửa sổ bật lên. */
  function diaChiApp() { return location.origin + location.pathname.replace(/index\.html$/, ''); }
  function ngau() { return Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(24)), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function sangGoogle() {
    var g = { state: ngau(), nonce: ngau() }; try { localStorage.setItem('pefso_dn', JSON.stringify(g)); } catch (e) { bao('Trình duyệt đang chặn lưu trữ nên không đăng nhập được. Hãy tắt chế độ ẩn danh.', true); return; }
    var q = { client_id: CH.CLIENT_ID, redirect_uri: diaChiApp(), response_type: 'id_token', scope: 'openid email', prompt: 'select_account', state: g.state, nonce: g.nonce };
    location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + Object.keys(q).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&'));
  }
  function tuGoogleVe() { // trả về true nếu trang vừa quay lại từ Google
    if (!/^#(?!\/)(.*&)?(id_token|error)=/.test(location.hash)) return false;
    var q = new URLSearchParams(location.hash.slice(1)), g = {}, nonce; history.replaceState(null, '', diaChiApp()); hashCu = '';
    try { g = JSON.parse(localStorage.getItem('pefso_dn')) || {}; localStorage.removeItem('pefso_dn'); nonce = JSON.parse(atob(q.get('id_token').split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).nonce; } catch (e) { /* kiểm tra ngay dưới */ }
    manDangNhap(q.get('error') ? 'Google chưa cho đăng nhập (' + q.get('error') + '). Hãy thử lại.' : !g.state || g.state !== q.get('state') || !nonce || g.nonce !== nonce ? 'Lần đăng nhập này không khớp. Hãy bấm đăng nhập lại.' : '');
    if (!$('.vao .bao')) vao(q.get('id_token'));
    return true;
  }

  /* ----- Cài app lên màn hình chính ----- */
  var loiMoiCai = null, UA = navigator.userAgent, laIOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  function trongAppKhac() { var m = /Zalo|FBAN|FBAV|Messenger|Instagram|Line\//.exec(UA); return m ? { FBAN: 'Facebook', FBAV: 'Facebook', 'Line/': 'Line' }[m[0]] || m[0] : ''; }
  function daCai() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); loiMoiCai = e; });
  window.addEventListener('appinstalled', function () { loiMoiCai = null; bao('Đã cài app PEFSO.'); if (D) ve(); });
  function caiApp() {
    if (loiMoiCai) { var l = loiMoiCai; loiMoiCai = null; l.prompt(); return; }
    var CHIA = '<svg viewBox="0 0 24 24" class="ic"><path d="M12 15V3m0 0L8 7m4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
    var ios = '<h3>iPhone, iPad</h3><ol><li>Mở app bằng <b>Safari</b>.</li><li>Bấm nút Chia sẻ ' + CHIA + '.</li><li>Chọn <b>Thêm vào MH chính</b>, rồi bấm <b>Thêm</b>.</li></ol>', an = '<h3>Android</h3><ol><li>Mở app bằng <b>Chrome</b>.</li><li>Bấm nút ba chấm ở góc trên.</li><li>Chọn <b>Cài đặt ứng dụng</b> hoặc <b>Thêm vào màn hình chính</b>.</li></ol>';
    hopThoai('<h2>Cài app vào điện thoại</h2>' + (window.PEFSO_MAY_CHU_THU ? '<p class="bao nhe">Trang dùng thử này không cài được. Các bước dưới đây dùng cho app thật.</p>' : '') + (laIOS ? ios : /Android/.test(UA) ? an : an + ios));
  }
  function hopThoai(trong) { var d = document.createElement('dialog'); d.innerHTML = trong + '<div class="cuoi"><button class="nut" data-dong>Đóng</button></div>'; d.onclose = function () { d.remove(); }; $('[data-dong]', d).onclick = function () { d.close(); }; document.body.appendChild(d); d.showModal(); return d; }
  function vao(credential) {
    $('#nutgoogle').textContent = 'Đang đăng nhập…';
    goi('dangNhap', null, { credential: credential }).then(function (r) { phien(r.token); tai(); }, function (e) { manDangNhap(e.message); });
  }
  function tai(giuTrang) {
    if (!giuTrang) goc.innerHTML = '<div class="vao dan"><div class="the"><img src="logo.png" alt="PEFSO"><p>Đang tải dữ liệu…</p></div></div>';
    // Hai phần tải cùng lúc cho nhanh; đang mở trang Gia công thì tải luôn phần đó.
    var cho = goi('taiDuLieu', { phan: 'chinh' }), chi = goi('taiChi'); if (!giuTrang) { CC.quen(); GC.quen(); LG.quen(); GT.quen(); if (duong()[0] === 'giacong' && !vaiThu) GC.truoc(); if (duong()[0] === 'chamcong') CC.truoc(); }
    return Promise.all([cho, chi]).then(function (k) { var d = Object.assign(k[0], k[1]); if (vaiThu && d.nguoi.vaiTro !== vaiThu.split(':')[0]) { vaiThu = ''; bao('Máy chủ chưa có chức năng xem thử. Cần cập nhật Code.gs lên bản 1.3.', true); } D = d; if (giuTrang || !D.giaCong) GC.quen(); if (giuTrang) { CC.quen(); LG.quen(); GT.quen(); } ve(); if (D.giaCong) GC.truoc(); if (giuTrang) bao('Đã tải dữ liệu mới nhất.'); }, function (e) {
      if (e.ma === 'HET_PHIEN' || e.ma === 'KHONG_CO_QUYEN') { phien(''); D = null; manDangNhap(e.message); }
      else if (giuTrang) bao(e.message, true);
      else { goc.innerHTML = '<div class="vao dan"><div class="the"><h1>Chưa tải được dữ liệu</h1><p>' + h(e.message) + '</p><button class="nut chinh" id="lai">Thử lại</button></div></div>'; $('#lai').onclick = function () { tai(); }; }
    });
  }

  /* Trang Gia công nằm ở gia-cong.js, dùng chung các hàm của file này. */
  var GC = window.PEFSO_GIA_CONG({ taiFile: function (ten, f) { return Promise.resolve(window.PEFSO_TAI_FILE ? window.PEFSO_TAI_FILE(ten, f) : taiFile(ten, f)); }, h: h, $: $, $$: $$, tim: tim, so: so, tien: tien, ngay: ngay, cachNgay: cachNgay, luaChon: luaChon, bao: bao, goi: goi, luu: luu, xuLyLoi: xuLyLoi, hoi: hoi, dau: dau, khongThay: khongThay, duong: duong, di: di, hopChon: hopChon, truong: truong, truongChon: truongChon, layGiaTri: layGiaTri, theoDoi: theoDoi, nhapNhanh: nhapNhanh, coGC: function () { return !!(D && D.giaCong); } });

  /* Mục Chấm công nằm ở cham-cong.js, có máy chủ riêng. Chưa có địa chỉ máy chủ đó thì ẩn mục này. */
  var CC = window.PEFSO_CHAM_CONG({ h: h, $: $, $$: $$, so: so, ngay: ngay, dau: dau, truong: truong, luaChon: luaChon, bao: bao, goi: goi, xuLyLoi: xuLyLoi, hoi: hoi, hopThoai: hopThoai, khongThay: khongThay, duong: duong, di: di, layGiaTri: layGiaTri, nhapNhanh: nhapNhanh, truongChon: truongChon, dsPO: function () { return D.don.filter(function (x) { return !daHuy(x) && x['Trạng thái'] !== 'Báo giá' && x['Trạng thái'] !== 'Đóng'; }).map(function (x) { return x['PO khách'] ? x['PO khách'] + ' (' + x['Số'] + ')' : x['Số']; }); }, coLuong: function () { return !!(D && D.luong); }, diaChi: function () { return CH.API_CHAM; }, co: coCham, taiFile: function (ten, f) { return Promise.resolve(window.PEFSO_TAI_FILE ? window.PEFSO_TAI_FILE(ten, f) : taiFile(ten, f)); } });
  /* Trang Lương nằm ở luong.js, chỉ hiện khi máy chủ báo có (CEO, Kế toán chỉ xem). */
  var LG = window.PEFSO_LUONG({ h: h, $: $, $$: $$, so: so, ngay: ngay, dau: dau, truong: truong, luaChon: luaChon, bao: bao, goi: goi, xuLyLoi: xuLyLoi, hoi: hoi, khongThay: khongThay, duong: duong, di: di, layGiaTri: layGiaTri, nhapNhanh: nhapNhanh, truongChon: truongChon, laCEO: function () { return coVaiTro('CEO'); }, congTy: function () { return D.congTy || {}; }, logo: function () { return LOGO; }, co: function () { return !!(D && D.luong); }, tepExcel: function (ds) { return CC.tepExcel(ds); }, taiFile: function (ten, f) { return Promise.resolve(window.PEFSO_TAI_FILE ? window.PEFSO_TAI_FILE(ten, f) : taiFile(ten, f)); } });
  /* Trang Giá thành, giá gợi ý và bảng lãi nằm ở gia-thanh.js. Máy chủ quyết định vai nào được gì: D.giaThanh, D.goiYGia. */
  var GT = window.PEFSO_GIA_THANH({ h: h, $: $, $$: $$, tim: tim, so: so, ngay: ngay, dau: dau, truong: truong, luaChon: luaChon, bao: bao, goi: goi, xuLyLoi: xuLyLoi, hoi: hoi, khongThay: khongThay, duong: duong, di: di, layGiaTri: layGiaTri, nhapNhanh: nhapNhanh, truongChon: truongChon, sp: sp, tenNCC: tenNCC, laCEO: function () { return coVaiTro('CEO'); }, co: function () { return !!(D && D.giaThanh); }, dsSP: function () { return D.sanPham.filter(function (s) { return s.Status !== 'Discontinued'; }); }, dsNCC: function () { return (D.ncc || []).filter(function (x) { return nccDung(x) && x.Loai_NCC !== 'Nhân công' && x.Loai_NCC !== 'Nhân viên'; }); } });
  function coCham() { return !!(D && CH.API_CHAM && coVaiTro('CEO', 'SANXUAT')); }

  /* ----- Khung và điều hướng ----- */
  var MUC = [['', 'Tổng quan', 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z'], ['don', 'Đơn hàng', 'M8 4H5v17h14V4h-3M8 2.5h8V6H8zM8.5 11h7M8.5 15.5h7'], ['chi', 'Tiền chi', 'M3 7h18v12H3zM3 11h18M7 15h4M6 7l9-4 2 4'], ['giacong', 'Gia công', 'M7 3c-1 6-1 12 0 18M12 3v18M17 3c1 6 1 12 0 18M5.5 9.5h13M5.5 14.5h13'], ['chamcong', 'Chấm công', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.5 2'], ['luong', 'Lương', 'M4 6h16v12H4zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM7 9v0M17 15v0'], ['khach', 'Khách hàng', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-7 7-7s7 3 7 7M16 3.3a4 4 0 0 1 0 7.4M18.5 14.6c2.2 1.1 3.5 3.4 3.5 6.4'], ['sanpham', 'Sản phẩm', 'M3 10h18l-2 11H5zM7 10c0-4 2-7 5-7s5 3 5 7M9 14v3.5M12 14v3.5M15 14v3.5'], ['giathanh', 'Giá thành', 'M4 4h8l8 8-8 8-8-8zM8 8v0M9.5 13.5l4-4'], ['quyen', 'Phân quyền', 'M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6zM9 12l2 2 4-4']];
  function duong() { return location.hash.replace(/^#\/?/, '').split('/').map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } }); }
  function di(p) { if (location.hash === '#/' + p) ve(); else location.hash = '#/' + p; }
  /* Nút quay lại: nhớ các trang vừa xem (bỏ qua trang nhập liệu) và vị trí cuộn của từng trang. */
  var ngan = [], cuon = {}, dangLui = false;
  function trangNhap(p) { return p[1] === 'moi' || p[1] === 'toi' || p[2] === 'sua' || p[2] === 'nhucau'; }
  function cha() { var p = duong(); if (p[0] === 'giacong' || p[0] === 'chamcong' || p[0] === 'luong' || p[0] === 'giathanh') return '#/' + p[0]; if (p[0] === 'codinh' || (p[0] === 'ncc' && (!p[1] || p[1] === 'ds'))) return '#/chi'; if (p[0] === 'ncc' && p.length < 3) return '#/ncc/ds'; return p.length > 2 ? '#/' + p[0] + '/' + encodeURIComponent(p[1]) : '#/' + p[0]; }
  function truocDo() { for (var i = ngan.length - 1; i >= 0; i--) if (ngan[i] !== location.hash) return ngan[i]; return cha(); }
  function lui() { var toi = truocDo(); dangLui = true; location.hash = toi; }
  function nutLui() { var p = truocDo().replace(/^#\/?/, '').split('/'), t = p[0] === 'thu' ? 'Tiền thu' : p[0] === 'codinh' ? 'Chi cố định' : p[0] === 'giacong' ? 'Gia công' : p[0] === 'chamcong' ? 'Chấm công' : p[0] === 'luong' ? 'Lương' : p[0] === 'giathanh' ? 'Giá thành' : p[0] === 'ncc' ? (p[1] && p[1] !== 'ds' ? tenNCC(decodeURIComponent(p[1])) : 'Nhà cung cấp') : p[1] ? (p[0] === 'khach' ? tenKhach(decodeURIComponent(p[1])) : decodeURIComponent(p[1])) : (MUC.filter(function (m) { return m[0] === p[0]; })[0] || MUC[0])[1]; return '<button type="button" class="lui" data-lui><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg><span>Quay lại ' + h(t) + '</span></button>'; }
  function ve() {
    if (!D) return; chuaLuu = false; var p = duong(), hash = location.hash || '#/', o;
    if (!p[1]) ngan = [hash]; else if (!trangNhap(p)) { o = ngan.indexOf(hash); if (o >= 0) ngan.length = o + 1; else ngan.push(hash); }
    var chuCai = String(D.nguoi.ten).replace(/\(.*/, '').trim().split(/\s+/).pop().charAt(0).toUpperCase();
    goc.innerHTML = '<div class="khung"><nav class="ben dan' + (D.giaCong || D.luong || coCham() ? ' nhieu' : '') + (D.luong && coVaiTro('CEO') || D.giaCong && coCham() ? ' day' : '') + '" aria-label="Menu chính"><img src="logo-trang.png" alt="PEFSO">' + MUC.filter(function (m) { return m[0] === 'giacong' ? D.giaCong : m[0] === 'chamcong' ? coCham() : m[0] === 'luong' ? D.luong : m[0] === 'giathanh' ? D.giaThanh : m[0] !== 'quyen' || coVaiTro('CEO'); }).map(function (m) { return '<a href="#/' + m[0] + '"' + (p[0] === m[0] || (m[0] === 'chi' && (p[0] === 'ncc' || p[0] === 'codinh')) ? ' aria-current="page"' : '') + '><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="' + m[2] + '"/></svg><span>' + m[1] + '</span></a>'; }).join('') + '</nav><div class="phan">' + (vaiThu ? '<div class="thuvai"><span>Đang xem thử vai <b>' + h(D.nguoi.tenVaiTro + (vaiThu.indexOf(':') > 0 ? ' của ' + D.nguoi.ten : '')) + '</b>. Lưu là ghi dữ liệu thật.</span><button type="button" id="vethat">Về vai CEO</button></div>' : '') + '<div class="thanh">' + (p[1] ? nutLui() : '<img src="logo-trang.png" alt="PEFSO">') + '<button type="button" class="toi" aria-label="Tài khoản của ' + h(D.nguoi.ten) + '"><span>' + h(D.nguoi.ten) + '<small>' + h(D.nguoi.tenVaiTro) + '</small></span><i>' + h(chuCai) + '</i></button></div><main id="chinh" tabindex="-1"></main></div></div>';
    $('.toi').onclick = taiKhoan; if ($('#vethat')) $('#vethat').onclick = function () { doiVai(''); };
    ({ '': tongQuan, giacong: GC.ve, chamcong: CC.ve, luong: LG.ve, giathanh: GT.ve, thu: xemThu, chi: p[1] === 'moi' || p[2] === 'sua' ? suaChi : p[1] ? xemChi : dsChi, ncc: p[1] === 'moi' || p[1] === 'toi' || p[2] === 'sua' ? suaNCC : p[1] && p[1] !== 'ds' ? xemNCC : dsNCC, codinh: dsCoDinh, don: p[1] === 'moi' ? suaDon : p[2] === 'sua' ? suaDon : p[1] ? p[2] === 'baogia' ? xemBaoGia : xemDon : dsDon, khach: p[1] === 'moi' ? suaKhach : p[2] === 'sua' ? suaKhach : p[2] === 'nhucau' ? suaDong : p[1] === 'phan' ? phanKhach : p[1] ? xemKhach : dsKhach, quyen: quyen, sanpham: p[1] === 'moi' ? suaSP : p[1] ? xemSP : dsSP }[p[0]] || tongQuan)($('#chinh'), p[1], p[2] === 'nhucau' ? p[3] : undefined);
    $$('[data-lui]').forEach(function (b) { b.onclick = lui; });
    window.scrollTo(0, dangLui ? cuon[hash] || 0 : 0); dangLui = false;
  }
  function doiVai(v) {
    function lam() { chuaLuu = false; vaiThu = v; history.replaceState(null, '', v ? '#/' : '#/quyen'); hashCu = location.hash; tai(); }
    if (chuaLuu) hoi('Bạn chưa lưu phần đang nhập.', 'Bỏ và đổi vai', lam); else lam();
  }
  /* ----- Phân quyền (chỉ CEO) ----- */
  var VAI = [['CEO', 'CEO', 'Toàn quyền, duyệt giá, duyệt chi, phân quyền.'], ['SALES', 'Sales', 'Khách được giao, sản phẩm mới, báo giá theo giá gợi ý. Không thấy giá thành và lãi. Gửi khách sau khi CEO duyệt giá. Lập đề nghị chi, chỉ thấy khoản mình lập.'], ['KETOAN', 'Kế toán', 'Xem khách, đơn và giá bán. Ghi tiền về, ghi đã trả tiền, chi cố định, đóng đơn. Xem bảng lương, gửi phiếu lương. Nhập giá mua và công thức giá thành, chờ CEO duyệt.'], ['SANXUAT', 'Quản lý sản xuất', 'Xem đơn cần làm, cập nhật tiến độ, ghi ngày và số giao thật, thêm nhà cung cấp, lập đề nghị chi. Không thấy giá bán và thông tin liên hệ khách.']];
  function tenVai(v) { var x = VAI.filter(function (y) { return y[0] === v; })[0]; return x ? x[1] : v; }
  function quyen(m) {
    if (!coVaiTro('CEO')) return di('');
    m.innerHTML = dau('Phân quyền', '<button class="nut chinh" id="themnv">Thêm nhân viên</button>') + '<h2>Nhân viên dùng app</h2><p class="dem">Mỗi Sales chỉ thấy khách được giao cho mình, cùng đơn và tiền của khách đó. <a href="#/khach/phan">Phân khách cho Sales</a></p><div id="dsnv"><p class="trong">Đang tải…</p></div><h2>Xem thử từng vai trò</h2><p class="dem">App hiện đúng những gì vai đó thấy và làm được. Dữ liệu là thật, nên lưu gì sẽ ghi vào Sheet.</p><ul class="ds vai">' + VAI.slice(1).filter(function (v) { return v[0] !== 'SALES' || !(D.nhanVien || []).some(function (x) { return x.dung && x.vaiTro === 'SALES'; }); }).map(function (v) { return '<li><div><b>' + v[1] + '</b><small>' + v[2] + '</small></div><button class="nut nho" data-thu="' + v[0] + '">Xem thử</button></li>'; }).join('') + '</ul>';
    $$('[data-thu]').forEach(function (b) { b.onclick = function () { doiVai(b.dataset.thu); }; });
    $('#themnv').onclick = function () { formNV(null); };
    goi('dsNguoiDung').then(function (r) { hienNV(r.ds); }, function (e) { if (e.ma === 'HET_PHIEN') xuLyLoi(e); else if ($('#dsnv')) $('#dsnv').innerHTML = '<div class="bao">' + h(e.message) + '</div>'; });
    var ds = [];
    function hienNV(moi) {
      ds = moi; var o = $('#dsnv'); if (!o) return;
      o.innerHTML = '<ul class="ds vai">' + ds.map(function (x, i) { var bat = x.Trang_thai === 'Đang dùng'; return '<li><div><b>' + h(x.Ten || x.Email) + '</b><small>' + h(x.Email) + '</small><span class="nhan ' + (bat ? 'tot' : '') + '">' + h(tenVai(x.Vai_tro)) + (bat ? '' : ', đã ngừng') + '</span></div><div class="hainut">' + (bat && x.Vai_tro === 'SALES' ? '<button class="nut nho" data-thu1="' + h(String(x.Email).trim().toLowerCase()) + '">Xem thử</button>' : '') + '<button class="nut nho" data-nv="' + i + '">Sửa</button></div></li>'; }).join('') + '</ul>';
      $$('[data-thu1]', o).forEach(function (b) { b.onclick = function () { doiVai('SALES:' + b.dataset.thu1); }; });
      $$('[data-nv]', o).forEach(function (b) { b.onclick = function () { formNV(ds[b.dataset.nv]); }; });
    }
    function formNV(x) {
      var laToi = x && String(x.Email).trim().toLowerCase() === D.nguoi.email;
      nhapNhanh(x ? 'Sửa quyền' : 'Thêm nhân viên', '<div class="luoi">' + truong('email', 'Email Google (bắt buộc)', x ? x.Email : '', 'email', x ? 'readonly' : 'required') + truong('ten', 'Tên (bắt buộc)', x ? x.Ten : '', '', 'required') + '<label>Vai trò (bắt buộc)<select name="vaiTro" required' + (laToi ? ' disabled' : '') + '>' + luaChon(VAI, x ? x.Vai_tro : '', x ? null : 'Chọn') + '</select></label><label>Trạng thái<select name="trangThai"' + (laToi ? ' disabled' : '') + '>' + luaChon(['Đang dùng', 'Ngừng'], x ? x.Trang_thai : 'Đang dùng') + '</select></label></div><p class="dem" style="margin-top:14px">' + (laToi ? 'Bạn không tự đổi vai trò của chính mình được.' : 'Đổi vai trò hoặc chọn Ngừng có hiệu lực ngay.') + '</p>', null, function (nut, f, xong, hong) {
        var g = layGiaTri(f); g.v = x ? x._v : ''; luu(nut, 'luuNguoiDung', g, function (r) { xong(); hienNV(x ? ds.map(function (y) { return y === x ? r.nguoi : y; }) : ds.concat([r.nguoi])); var nv = r.nguoi, em = String(nv.Email).trim().toLowerCase(); D.nhanVien = (D.nhanVien || []).filter(function (y) { return y.email !== em; }); if (nv.Vai_tro === 'SALES' || nv.Vai_tro === 'CEO') D.nhanVien.push({ email: em, ten: nv.Ten, vaiTro: nv.Vai_tro, dung: nv.Trang_thai === 'Đang dùng' });
          bao(x ? 'Đã lưu quyền.' : 'Đã thêm ' + nv.Ten + '. Hãy gửi link app cho nhân viên.' + (nv.Vai_tro === 'SALES' ? ' Nhớ phân khách cho người này.' : '')); }, hong);
      }, null, 'Lưu');
    }
  }
  function taiKhoan() {
    var d = hopThoai('<h2>' + h(D.nguoi.ten) + '</h2><p class="dem">' + h(D.nguoi.tenVaiTro) + ', ' + h(D.nguoi.email) + '</p><div class="doc"><button class="nut" id="tk1">Tải lại dữ liệu</button>' + (vaiThu ? '<button class="nut" id="tk4">Về vai CEO</button>' : coVaiTro('CEO') ? '<button class="nut" id="tk4">Phân quyền và xem thử vai trò</button>' : '') + (daCai() ? '' : '<button class="nut" id="tk2">Cài app vào điện thoại</button>') + '<button class="nut" id="tk3">Đăng xuất</button></div>');
    function sau(f) { return function () { d.close(); f(); }; }
    $('#tk1').onclick = sau(function () { if (chuaLuu) bao('Hãy lưu hoặc hủy phần đang nhập trước khi tải lại.', true); else tai(true); }); if ($('#tk4')) $('#tk4').onclick = sau(function () { if (vaiThu) doiVai(''); else di('quyen'); }); if ($('#tk2')) $('#tk2').onclick = sau(caiApp);
    $('#tk3').onclick = sau(function () { if (chuaLuu) hoi('Bạn chưa lưu phần đang nhập.', 'Bỏ và đăng xuất', ra); else ra(); });
  }
  function ra() { goi('dangXuat').catch(function () {}); vaiThu = ''; phien(''); D = null; chuaLuu = false; location.hash = ''; manDangNhap(); }
  function dau(ten, nut) { return '<div class="dau"><h1>' + h(ten) + '</h1><div>' + (nut || '') + '</div></div>'; }
  function khongThay(m, ve2) { m.innerHTML = dau('Không tìm thấy') + '<p>Mục này không có hoặc đã bị xóa.</p><a class="nut" href="#/' + ve2 + '">Quay lại danh sách</a>'; }
  function hoi(t, nut, dongY) {
    var d = document.createElement('dialog'); d.innerHTML = '<p>' + h(t) + '</p><div class="cuoi"><button class="nut chinh">' + h(nut) + '</button><button class="nut">Quay lại</button></div>';
    var b = $$('button', d); b[0].onclick = function () { d.close(); dongY(); }; b[1].onclick = function () { d.close(); }; d.onclose = function () { d.remove(); };
    document.body.appendChild(d); d.showModal();
  }
  var hashCu = location.hash, boQua = false;
  window.addEventListener('hashchange', function () {
    if (boQua) { boQua = false; return; }
    if (chuaLuu) { var toi = location.hash; dangLui = false; boQua = true; location.hash = hashCu; hoi('Bạn chưa lưu phần đang nhập.', 'Bỏ và rời trang', function () { chuaLuu = false; location.hash = toi; }); return; }
    hashCu = location.hash; ve();
  });
  window.addEventListener('scroll', function () { if (D && location.hash === hashCu) cuon[location.hash || '#/'] = window.scrollY; }, { passive: true });
  window.addEventListener('beforeunload', function (e) { if (chuaLuu) { e.preventDefault(); e.returnValue = ''; } });

  /* ----- Tra cứu ----- */
  function khach(ma) { return D.khach.filter(function (k) { return k.Ma_KH === ma; })[0]; }
  function tenKhach(ma) { var k = khach(ma); return k ? k.Ten_cong_ty : ma; }
  function sp(ma) { return D.sanPham.filter(function (s) { return s.SKU === ma; })[0]; }
  function don(ma) { return D.don.filter(function (x) { return x['Số'] === ma; })[0]; }
  function dongCua(ma) { return D.donDong.filter(function (x) { return x['Số đơn'] === ma; }); }
  function nhuCau(ma) { return D.khachDong.filter(function (x) { return x.Ma_KH === ma; }); }
  var BAC = ['Đã mua', 'Đã đặt đơn', 'Mẫu', 'Hỏi hàng'];
  function trangThaiKH(ma) { var t = nhuCau(ma).map(function (x) { return x.Trang_thai; }); return BAC.filter(function (b) { return t.indexOf(b) >= 0; })[0] || t[0] || ''; }
  function daHuy(x) { return !!x['Ngày hủy']; }
  function choDuyet(x) { return !daHuy(x) && x['Trạng thái'] === 'Báo giá' && x['Duyệt giá'] === ''; }
  function daDuyet(x) { return !daHuy(x) && x['Trạng thái'] === 'Báo giá' && !!x['Duyệt giá']; }
  function hanBaoGia(x) { var t = Date.parse(x['Ngày duyệt']); return isNaN(t) ? '' : new Date(t + (Number(x['Hiệu lực (ngày)']) || D.danhMuc.hieuLuc) * 864e5).toISOString().slice(0, 10); }
  function hetHan(x) { return daDuyet(x) && hanBaoGia(x) < D.homNay; } // dùng được đến hết ngày cuối, giống máy chủ
  function nhanTT(x) { return daHuy(x) ? '<span class="nhan huy">Đã hủy</span>' : choDuyet(x) ? '<span class="nhan lam">Chờ duyệt giá</span>' : hetHan(x) ? '<span class="nhan huy">Hết hiệu lực</span>' : daDuyet(x) ? '<span class="nhan tot">Đã duyệt giá</span>' : nhanDon(x['Trạng thái']); }
  function nhanDon(t) { return '<span class="nhan ' + (t === 'Đã thu tiền' || t === 'Đóng' ? 'tot' : t === 'Báo giá' ? '' : 'lam') + '">' + h(t) + '</span>'; }
  function nhanKH(t) { return t ? '<span class="nhan ' + (t === 'Đã mua' ? 'tot' : t === 'Mẫu' || t === 'Đã đặt đơn' ? 'lam' : '') + '">' + h(t) + '</span>' : ''; }
  function chuaGiao(x) { return !daHuy(x) && ['Đã chốt', 'Đang sản xuất', 'Đã đóng gói'].indexOf(x['Trạng thái']) >= 0; }
  /* Đợt giao: gom các dòng của tab Giao-hang theo số đợt. */
  function dotCua(ma) {
    var o = {}; (D.giaoHang || []).forEach(function (r) { if (r['Số đơn'] === ma) (o[r['Đợt']] = o[r['Đợt']] || []).push(r); });
    return Object.keys(o).map(Number).sort(function (a, b) { return a - b; }).map(function (k) {
      var ds = o[k].sort(function (a, b) { return a['Dòng'] - b['Dòng']; });
      return { so: k, dong: ds, v: ds.map(function (r) { return r._v; }).join(','), ngay: ds[0]['Ngày dự kiến'], thuc: ds.map(function (r) { return r['Ngày giao thật']; }).filter(Boolean)[0] || '', chungTu: ds[0]['Số chứng từ'], ghiChu: ds[0]['Ghi chú'], xong: ds.some(function (r) { return r['Ngày giao thật'] || Number(r['SL giao thật']) > 0; }) };
    });
  }
  function demGiao(ma) { // mỗi mặt hàng: đặt, đã giao, đã xếp vào đợt
    var dot = dotCua(ma); return dongCua(ma).map(function (l) { var g = 0, x = 0; dot.forEach(function (d) { d.dong.forEach(function (r) { if (Number(r['Dòng']) === Number(l['Dòng'])) { g += Number(r['SL giao thật']) || 0; x += Number(r[d.xong ? 'SL giao thật' : 'SL dự kiến']) || 0; } }); }); return { l: l, dat: l['Số lượng'], giao: g, xep: x, con: Math.max(0, l['Số lượng'] - g) }; });
  }
  function dotToi(x) { return dotCua(x['Số']).filter(function (d) { return !d.xong && d.ngay; }).sort(function (a, b) { return a.ngay < b.ngay ? -1 : 1; })[0]; }
  function ngayCanGiao(x) { var d = dotToi(x); return d ? d.ngay : x['Ngày giao dự kiến']; }
  function hanGiao(x) { var d = chuaGiao(x) && dotToi(x); return d ? hanDon({ 'Ngày giao dự kiến': d.ngay, 'Trạng thái': x['Trạng thái'] }).replace('Giao ', 'Đợt ' + d.so + ' giao ') : hanDon(x); }
  function thuCua(x) { return daHuy(x) || x['Trạng thái'] === 'Báo giá' ? null : (D.thu || {})[x['Số']] || null; }
  function trongNuoc(k) { return !!k && /^(vn|viet ?nam|trong nuoc|noi dia)\b/.test(tim(k.Thi_truong).trim()); }
  function hanDon(x) { if (!x['Ngày giao dự kiến']) return ''; var n = cachNgay(x['Ngày giao dự kiến']), t = 'Giao ' + ngay(x['Ngày giao dự kiến']); return chuaGiao(x) && n < 0 ? '<span class="tre">' + t + ', trễ ' + -n + ' ngày</span>' : t; }
  function dsDonHtml(ds) { return '<ul class="ds">' + ds.map(dongDon).join('') + '</ul>'; }
  function dongDon(x) { return '<li><a href="#/don/' + encodeURIComponent(x['Số']) + '"><b>' + h(tenKhach(x['Mã KH'])) + '</b><span class="phai">' + nhanTT(x) + '</span><small>' + h(x['Số']) + (x['PO khách'] ? ', PO ' + h(x['PO khách']) : '') + (!daHuy(x) && ngayCanGiao(x) ? ', ' + hanGiao(x) : '') + '</small><small class="phai">' + (x['Tổng tiền'] === undefined ? '' : tien(x['Tổng tiền'], x['Tiền tệ'])) + '</small></a></li>'; }
  function moiNhat(a, b) { return a['Số'] < b['Số'] ? 1 : -1; }

  /* ----- Tổng quan ----- */
  function tongQuan(m) {
    var dem = {}; D.don.forEach(function (x) { if (!daHuy(x)) dem[x['Trạng thái']] = (dem[x['Trạng thái']] || 0) + 1; });
    var gan = D.don.filter(function (x) { var n = cachNgay(ngayCanGiao(x)); return chuaGiao(x) && n !== null && n <= 14; }).sort(function (a, b) { return ngayCanGiao(a) < ngayCanGiao(b) ? -1 : 1; });
    var henKH = D.khachDong.filter(function (x) { var n = cachNgay(x.Ngay_hen); return n !== null && n <= 7; }).sort(function (a, b) { return a.Ngay_hen < b.Ngay_hen ? -1 : 1; });
    var cho = D.don.filter(choDuyet), xong = D.don.filter(function (x) { return daDuyet(x) && !hetHan(x); }), het = D.don.filter(hetHan), ban = coVaiTro('CEO', 'SALES');
    var tc = tongChi();
    m.innerHTML = dau('Tổng quan', '<a class="nut" href="#/chi/moi">Lập đề nghị chi</a>' + (ban ? '<a class="nut chinh" href="#/don/moi">Tạo báo giá</a>' : '')) +
      (ban && cho.length ? '<section class="noibat"><h2>' + (coVaiTro('CEO') ? cho.length + ' báo giá chờ anh duyệt' : cho.length + ' báo giá đang chờ CEO duyệt') + '</h2>' + dsDonHtml(cho) + '</section>' : '') + tc.tren +
      (ban && xong.length ? '<h2>Đã duyệt giá, gửi khách được</h2>' + dsDonHtml(xong) : '') +
      (ban && het.length ? '<h2>Báo giá đã hết hiệu lực, cần duyệt lại giá mới chốt được</h2>' + dsDonHtml(het) : '') +
      '<h2>Đơn hàng theo từng bước</h2><div class="o">' + D.danhMuc.trangThaiDon.slice(0, 6).map(function (t) { return '<a href="#/don" data-tt="' + h(t) + '"' + (dem[t] ? '' : ' class="khong"') + '><strong>' + (dem[t] || 0) + '</strong><span>' + h(t) + '</span></a>'; }).join('') + '</div>' +
      (D.thu && !coVaiTro('SANXUAT') ? '<h2>Tiền thu</h2>' + oThu() + '<a class="nut nho" href="#/thu/don">Xem từng khoản phải thu</a>' : '') + tc.duoi +
      '<h2>Cần giao trong 14 ngày hoặc đã trễ</h2>' + (gan.length ? dsDonHtml(gan) : '<p class="trong">Không có đơn nào cần giao gấp.</p>') +
      (D.khachDong.length ? '<h2>Khách cần liên hệ trong 7 ngày</h2>' + (henKH.length ? '<ul class="ds">' + henKH.map(function (x) { return '<li><a href="#/khach/' + encodeURIComponent(x.Ma_KH) + '"><b>' + h(tenKhach(x.Ma_KH)) + '</b><span class="phai">' + ngay(x.Ngay_hen) + '</span><small>' + h(x.Viec_tiep_theo) + '</small></a></li>'; }).join('') + '</ul>' : '<p class="trong">Chưa có lịch hẹn. Đặt ngày hẹn trong trang của từng khách.</p>') : '');
    $$('[data-tt]').forEach(function (a) { a.onclick = function () { L.don = { q: '', tt: a.dataset.tt }; }; });
    if (D.giaThanh && coVaiTro('CEO')) GT.demCho(function (n) { var o = $('.dau', m); if (n && o && document.contains(o) && !$('#gtcho')) o.insertAdjacentHTML('afterend', '<p class="bao nhe" id="gtcho">' + n + ' giá mua hoặc công thức giá thành chờ anh duyệt. <a href="#/giathanh">Mở trang Giá thành</a></p>'); });
  }

  /* ----- Tiền thu ----- */
  function khoanThu() { // mỗi đơn còn nợ có tối đa hai khoản: đặt cọc và phần còn lại
    var ds = []; D.don.forEach(function (x) {
      var t = thuCua(x); if (!t || !(t.con > 0) || (D.danhMuc.conThu || []).indexOf(x['Trạng thái']) < 0 || t.choXong) return;
      var tt = x['Tiền tệ'], coc = Math.min(t.con, Math.max(0, t.coc - t.da)), con = Math.round((t.con - coc) * 100) / 100, cho = !t.truocKhiGiao && x['Trạng thái'] !== 'Đã xuất giao' && !x['Hạn thu còn lại'];
      if (coc > 0) ds.push({ x: x, ten: 'đặt cọc', tien: coc, tt: tt, han: t.hanCoc });
      if (con > 0) ds.push({ x: x, ten: 'phần còn lại', tien: con, tt: tt, han: t.hanCon, cho: cho }); // cho: thu khi hàng lên tàu, hàng chưa đi thì chưa thể quá hạn
    });
    return ds.sort(function (a, b) { return (a.han || '9') < (b.han || '9') ? -1 : 1; });
  }
  function quaHan(k) { return !k.cho && k.han && k.han < D.homNay; }
  function congTien(ds) { var o = {}; ds.forEach(function (k) { o[k.tt] = (o[k.tt] || 0) + k.tien; }); var t = Object.keys(o); return t.length ? t.map(function (x) { return '<span>' + h(tien(o[x], x)) + '</span>'; }).join('') : '0'; }
  function oThu() {
    var ds = khoanThu(), tre = ds.filter(quaHan), thang = D.homNay.slice(0, 7), ve = (D.thuTien || []).filter(function (p) { return !p['Ngày hủy'] && String(p['Ngày thu']).slice(0, 7) === thang; }).map(function (p) { return { tien: Number(p['Số tiền về']) || 0, tt: p['Tiền tệ'] }; });
    return '<div class="o tienthu">' + [['Tiền về tháng này', ve, ''], ['Còn phải thu', ds, ''], ['Đã quá hạn', tre, 'tre']].map(function (x) { return '<a href="#/thu/don"' + (x[1].length ? '' : ' class="khong"') + '><strong' + (x[1].length && x[2] ? ' class="' + x[2] + '"' : '') + '>' + congTien(x[1]) + '</strong><span>' + x[0] + '</span></a>'; }).join('') + '</div>';
  }
  function xemThu(m) {
    if (!D.thu || coVaiTro('SANXUAT')) return di('');
    var ds = khoanThu(), tre = ds.filter(quaHan), gan = ds.filter(function (k) { var n = cachNgay(k.han); return !quaHan(k) && n !== null && n <= 14; }), sau = ds.filter(function (k) { return tre.indexOf(k) < 0 && gan.indexOf(k) < 0; });
    function dong(k) { var n = cachNgay(k.han), t = quaHan(k); return '<li><a href="#/don/' + encodeURIComponent(k.x['Số']) + '"><b>' + h(tenKhach(k.x['Mã KH'])) + '</b><span class="phai"><span class="nhan ' + (t ? 'huy' : 'lam') + '">' + (t ? 'Trễ ' + -n + ' ngày' : k.ten === 'đặt cọc' ? 'Chờ cọc' : 'Còn lại') + '</span></span><small>' + h(k.x['Số']) + ', ' + k.ten + (k.cho ? ', thu khi hàng lên tàu' + (k.han ? ', dự kiến ' + ngay(k.han) : '') : k.han ? ', hạn ' + ngay(k.han) : ', chưa đặt hạn') + '</small><small class="phai">' + tien(k.tien, k.tt) + '</small></a></li>'; }
    function nhom(ten, a) { return a.length ? '<h2>' + ten + '</h2><ul class="ds">' + a.map(dong).join('') + '</ul>' : ''; }
    var ve = (D.thuTien || []).filter(function (p) { return !p['Ngày hủy']; }).sort(function (a, b) { return a['Ngày thu'] + a['Số phiếu'] < b['Ngày thu'] + b['Số phiếu'] ? 1 : -1; }).slice(0, 10);
    m.innerHTML = dau('Tiền thu') + oThu() + (ds.length ? '' : '<p class="trong">Không còn khoản nào phải thu.</p>') + nhom('Quá hạn', tre) + nhom('Đến hạn trong 14 ngày', gan) + nhom('Các khoản sau', sau) +
      (ve.length ? '<h2>Tiền về gần đây</h2><ul class="ds">' + ve.map(function (p) { var x = don(p['Số đơn']); return '<li><a href="#/don/' + encodeURIComponent(p['Số đơn']) + '"><b>' + h(x ? tenKhach(x['Mã KH']) : p['Số đơn']) + '</b><span class="phai">' + ngay(p['Ngày thu']) + '</span><small>' + h(p['Số phiếu']) + ', ' + h(p['Số đơn']) + '</small><small class="phai">' + tien(p['Số tiền về'], p['Tiền tệ']) + '</small></a></li>'; }).join('') + '</ul>' : '') + '<p class="dem">Số trong app dùng để theo dõi. Sổ kế toán chính thức ở MISA.</p>';
  }
  /* ----- Tiền chi -----
     Mỗi lần ghi, máy chủ trả lại cả phần tiền chi (r.goi) nên màn hình luôn khớp với Sheet. Số tài khoản đầy đủ chỉ lấy khi bấm xem, không giữ lại trong D. */
  function deNghi(so1) { return (D.deNghi || []).filter(function (x) { return x['Số'] === so1; })[0]; }
  function chiCua(x) { return (D.chi || {})[x['Số']] || { da: 0, con: Number(x['Số tiền']) || 0 }; }
  function ncc(ma) { return (D.ncc || []).filter(function (x) { return x.Ma_NCC === ma; })[0]; }
  function tenNCC(ma) { var x = ncc(ma); return x ? x.Ten_cong_ty : ma; }
  function nccDung(x) { return x.Duyet === 'Đã duyệt' && x.Trang_thai !== 'Ngừng'; }
  function choNCC(x) { return x.Duyet === 'Chờ duyệt' || x.Duyet === '' || x.choTK; }
  function laToi(e) { return String(e || '').toLowerCase() === (vaiThu.split(':')[1] || D.nguoi.email); }
  function keToan() { return coVaiTro('CEO', 'KETOAN'); }
  function conTra(x) { return x['Trạng thái'] === 'Đã duyệt' && chiCua(x).con > 0; }
  function nguoiNhan(x) { return x['Người nhận'] || x['Loại chi']; }
  function nhanChi(x) {
    var t = x['Trạng thái'], c = chiCua(x), n = cachNgay(x['Hạn trả']); if (t !== 'Đã duyệt') return '<span class="nhan ' + (t === 'Chờ duyệt' ? 'lam' : 'huy') + '">' + h(t) + '</span>';
    return c.con <= 0 ? '<span class="nhan tot">Đã trả đủ</span>' : n !== null && n < 0 ? '<span class="nhan huy">Trễ ' + -n + ' ngày</span>' : '<span class="nhan lam">' + (c.da > 0 ? 'Trả một phần' : 'Chờ trả') + '</span>';
  }
  function dongChi(x) { var c = chiCua(x), con = conTra(x); return '<li><a href="#/chi/' + encodeURIComponent(x['Số']) + '"><b>' + h(nguoiNhan(x)) + '</b><span class="phai">' + nhanChi(x) + '</span><small>' + h(x['Số']) + ', ' + h(x['Nội dung']) + (x['Trạng thái'] === 'Đã hủy' || (x['Trạng thái'] === 'Đã duyệt' && !con) ? '' : ', hạn ' + ngay(x['Hạn trả'])) + '</small><small class="phai">' + tien(con ? c.con : x['Số tiền'], x['Tiền tệ']) + '</small></a></li>'; }
  function dsChiHtml(ds) { return '<ul class="ds">' + ds.map(dongChi).join('') + '</ul>'; }
  function theoHan(a, b) { return a['Hạn trả'] < b['Hạn trả'] ? -1 : 1; }
  function dongNCC(x) { return '<li><a href="#/ncc/' + encodeURIComponent(x.Ma_NCC) + '"><b>' + h(x.Ten_cong_ty) + '</b><span class="phai">' + nhanNCC(x) + '</span><small>' + h([x.Ma_NCC, x.Loai_NCC, x.Mat_hang_dich_vu].filter(Boolean).join(', ')) + '</small><small class="phai">' + (x.coTK ? '' : x.choTK ? 'Có tài khoản mới' : 'Chưa có tài khoản') + '</small></a></li>'; }
  function nhanNCC(x) { return x.Trang_thai === 'Ngừng' ? '<span class="nhan huy">Đã ngừng</span>' : x.Duyet === 'Trả lại' ? '<span class="nhan huy">Trả lại</span>' : x.Duyet !== 'Đã duyệt' ? '<span class="nhan lam">Chờ duyệt</span>' : x.choTK ? '<span class="nhan lam">Tài khoản chờ duyệt</span>' : '<span class="nhan tot">Đã duyệt</span>'; }
  /* Các tháng cần lập của khoản cố định: tháng này, và tháng sau nếu hạn trả còn trong 7 ngày. */
  function kyHan(ky, n) { var c = new Date(Date.UTC(+ky.slice(0, 4), +ky.slice(5), 0)).getUTCDate(); return ky + '-' + ('0' + Math.min(n, c)).slice(-2); }
  function tenKy(ky) { return ky.slice(5) + '/' + ky.slice(0, 4); }
  function kyCanLap() {
    var nay = D.homNay.slice(0, 7), sau = new Date(Date.UTC(+nay.slice(0, 4), +nay.slice(5), 1)).toISOString().slice(0, 7), r = [];
    (D.coDinh || []).forEach(function (c) { if (c['Trạng thái'] === 'Đang dùng') [nay, sau].forEach(function (ky) {
      var han = kyHan(ky, Number(c['Ngày trả'])); if (ky < c['Từ kỳ'] || (c['Đến kỳ'] && ky > c['Đến kỳ']) || (ky === sau && cachNgay(han) > 7)) return;
      if (!D.deNghi.some(function (x) { return x['Mã chi cố định'] === c['Mã'] && x['Kỳ'] === ky && x['Trạng thái'] !== 'Đã hủy'; })) r.push({ c: c, ky: ky, han: han });
    }); }); return r.sort(function (a, b) { return a.han < b.han ? -1 : 1; });
  }
  function kyHtml(ds) { return '<ul class="ds vai">' + ds.map(function (k, i) { var n = cachNgay(k.han); return '<li><div><b>' + h(k.c['Tên khoản']) + ', tháng ' + tenKy(k.ky) + '</b><small>' + (n < 0 ? '<span class="tre">Hạn ' + ngay(k.han) + ', trễ ' + -n + ' ngày</span>' : 'Hạn ' + ngay(k.han)) + ', mức ' + tien(k.c['Số tiền'], k.c['Tiền tệ']) + '</small></div><button class="nut nho" data-ky="' + i + '">Lập khoản chi</button></li>'; }).join('') + '</ul>'; }
  function noiKy(ds) { $$('[data-ky]').forEach(function (b) { b.onclick = function () {
    var k = ds[b.dataset.ky], tt = k.c['Tiền tệ'];
    nhapNhanh(k.c['Tên khoản'] + ', tháng ' + tenKy(k.ky), truongTien('soTien', 'Số tiền tháng này, ' + tt + ' (bắt buộc)', k.c['Số tiền']) + '<p class="bao nhe" id="nhacky" style="margin-top:14px"></p>', function (f) {
      function tinh() { var n = Number(layGiaTri(f).soTien) || 0; $('#nhacky', f).textContent = n > Number(k.c['Số tiền']) && !coVaiTro('CEO') ? 'Vượt mức đã duyệt ' + tien(k.c['Số tiền'], tt) + ' nên phải chờ CEO duyệt.' : 'Trong mức đã duyệt, trả được ngay.'; } f.addEventListener('input', tinh); tinh(); docTienChu(f);
    }, function (nut, f, dong, hong) { luu(nut, 'lapKyCoDinh', { cd: k.c['Mã'], v: k.c._v, ky: k.ky, soTien: layGiaTri(f).soTien }, function (r) { dong(); di('chi/' + r.so); bao('Đã lập ' + r.so + '.'); }, hong); }, null, 'Lập khoản chi');
  }; }); }
  function oChi() {
    var con = D.deNghi.filter(conTra), k = function (ds) { return ds.map(function (x) { return { tien: chiCua(x).con, tt: x['Tiền tệ'] }; }); }, tre = con.filter(function (x) { return x['Hạn trả'] < D.homNay; }), gan = con.filter(function (x) { var n = cachNgay(x['Hạn trả']); return n >= 0 && n <= 7; });
    return '<div class="o tienthu">' + [['Phải trả trong 7 ngày', k(gan), ''], ['Đã quá hạn', k(tre), 'tre'], ['Tổng còn phải trả', k(con), '']].map(function (x) { return '<a href="#/chi"' + (x[1].length ? '' : ' class="khong"') + '><strong' + (x[1].length && x[2] ? ' class="tre"' : '') + '>' + congTien(x[1]) + '</strong><span>' + x[0] + '</span></a>'; }).join('') + '</div>';
  }
  /* Phần tiền chi ở Tổng quan. */
  function tongChi() {
    if (!D.deNghi) return { tren: '', duoi: '' }; var cho = D.deNghi.filter(function (x) { return x['Trạng thái'] === 'Chờ duyệt'; }).sort(theoHan), cn = D.ncc.filter(choNCC), ky = kyCanLap(), cua = D.deNghi.filter(function (x) { return x['Trạng thái'] === 'Trả lại' || x['Trạng thái'] === 'Chờ duyệt' || conTra(x); }).sort(theoHan);
    if (coVaiTro('CEO')) return { tren: (cho.length ? '<section class="noibat"><h2>' + cho.length + ' khoản chi chờ duyệt</h2>' + dsChiHtml(cho) + '</section>' : '') + (cn.length ? '<section class="noibat"><h2>' + cn.length + ' nhà cung cấp chờ duyệt</h2><ul class="ds">' + cn.slice(0, 5).map(dongNCC).join('') + '</ul>' + (cn.length > 5 ? '<a class="nut nho" href="#/ncc/ds">Xem cả ' + cn.length + ' nhà cung cấp</a>' : '') + '</section>' : ''), duoi: '<h2>Tiền chi</h2>' + oChi() + '<a class="nut nho" href="#/chi">Xem từng khoản phải trả</a>' };
    if (keToan()) return { tren: '', duoi: '<h2>Tiền chi</h2>' + oChi() + (ky.length ? '<p class="bao nhe" style="margin-top:12px">Có ' + ky.length + ' khoản chi cố định cần lập. <a href="#/codinh/ds">Mở danh sách</a></p>' : '<a class="nut nho" href="#/chi">Xem từng khoản phải trả</a>') };
    return { tren: '', duoi: cua.length ? '<h2>Đề nghị chi của bạn đang chờ</h2>' + dsChiHtml(cua) : '' };
  }
  function dsChi(m) {
    if (!D.deNghi) return di('');
    m.innerHTML = dau('Tiền chi', '<a class="nut" href="#/ncc/ds">Nhà cung cấp</a>' + (keToan() ? '<a class="nut" href="#/codinh/ds">Chi cố định</a>' : '') + '<a class="nut chinh" href="#/chi/moi">Lập đề nghị chi</a>') + (keToan() ? oChi() : '') + '<div class="loc">' + oTim('Tìm số đề nghị, người nhận, nội dung, số đơn') + '<select data-l="tt" aria-label="Loại chi">' + luaChon(D.dmChi.loai, '', 'Mọi loại chi') + '</select></div><div id="kq"></div>';
    var l = L.chi; function hien() {
      var q = tim(l.q).split(/\s+/).filter(Boolean), ds = D.deNghi.filter(function (x) { var t = tim([x['Số'], x['Người nhận'], x['Nội dung'], x['Loại chi'], donCuaChi(x['Số']).map(function (y) { return y.don; }).join(' ')].join(' ')); return (!l.tt || x['Loại chi'] === l.tt) && q.every(function (w) { return t.indexOf(w) >= 0; }); }), con = ds.filter(conTra).sort(theoHan);
      function nhom(ten, a) { return a.length ? '<h2>' + ten + '</h2>' + dsChiHtml(a) : ''; }
      function tt(t) { return ds.filter(function (x) { return x['Trạng thái'] === t; }).sort(theoHan); }
      var xong = ds.filter(function (x) { return x['Trạng thái'] === 'Đã duyệt' && !conTra(x); }).sort(moiNhat), n = function (a, b) { return con.filter(function (x) { var k = cachNgay(x['Hạn trả']); return k >= a && k <= b; }); };
      $('#kq').innerHTML = (nhom('Bị trả lại, cần sửa', tt('Trả lại')) + nhom('Chờ CEO duyệt', tt('Chờ duyệt')) + nhom('Quá hạn', n(-1e6, -1)) + nhom('Đến hạn trong 7 ngày', n(0, 7)) + nhom('Các khoản sau', n(8, 1e6)) + nhom('Đã trả đủ', xong.slice(0, l.toi || 30)) + (xong.length > (l.toi || 30) ? '<div class="cuoi" style="margin:0 0 28px"><button class="nut" id="themchi">Xem thêm khoản đã trả</button></div>' : '') + nhom('Đã hủy', tt('Đã hủy').sort(moiNhat).slice(0, 30))) || '<p class="trong">' + (D.deNghi.length ? 'Không có kết quả phù hợp.' : 'Chưa có đề nghị chi nào.') + '</p>';
      if ($('#themchi')) $('#themchi').onclick = function () { l.toi = (l.toi || 30) + 100; hien(); };
    }
    $$('[data-l]', m).forEach(function (i) { i.value = l[i.dataset.l]; i.oninput = function () { l[i.dataset.l] = i.value; hien(); }; }); hien();
  }
  function donCuaChi(so1) { return (D.deNghiDon || []).filter(function (r) { return r.so === so1; }); }
  /* Ô tiền có dòng đọc lại, để không gõ thiếu hoặc thừa số 0. */
  function truongTien(ten, nhan, v) { return '<label>' + h(nhan) + '<input name="' + h(ten) + '" value="' + h(v) + '" type="number" required min="0" step="any" inputmode="decimal" data-tien><small class="dem"></small></label>'; }
  function docTienChu(f) { $$('[data-tien]', f).forEach(function (i) { function doc() { var o = i.nextElementSibling; o.textContent = Number(i.value) > 0 ? '= ' + so(i.value, 2) : ''; } i.addEventListener('input', doc); doc(); }); }
  function chonNCC(xong) { hopChon({ tieuDe: 'Chọn người nhận tiền', nhom: khacNhau(D.ncc.filter(nccDung), 'Loai_NCC'), tenNhom: 'Loại', tatCa: 'Mọi loại', trong: 'Chưa có ai được CEO duyệt trong danh sách của bạn.', ds: D.ncc.filter(nccDung).sort(function (a, b) { return String(a.Ten_cong_ty).localeCompare(String(b.Ten_cong_ty), 'vi'); }).map(function (x) { return { v: x.Ma_NCC, ten: x.Ten_cong_ty, phu: [x.Ma_NCC, x.Loai_NCC, x.Mat_hang_dich_vu, x.coTK ? '' : 'chưa có tài khoản'].filter(Boolean).join(', '), nhom: x.Loai_NCC }; }) }, xong); }
  function chonDon(tru, xong) { hopChon({ tieuDe: 'Chọn đơn hàng', nhieu: true, nhom: D.danhMuc.trangThaiDon, tenNhom: 'Bước', tatCa: 'Mọi bước', trong: 'Chưa có đơn nào.', ds: D.don.filter(function (x) { return !daHuy(x) && tru.indexOf(x['Số']) < 0; }).sort(moiNhat).map(function (x) { return { v: x['Số'], ten: x['Số'] + ', ' + tenKhach(x['Mã KH']), phu: [x['Trạng thái'], x['PO khách'] ? 'PO ' + x['PO khách'] : ''].filter(Boolean).join(', '), nhom: x['Trạng thái'] }; }) }, xong); }
  /* Ô chọn người nhận, dùng cho đề nghị và chi cố định. Loại chi "kín" (lương, thuế) trả theo bảng kê thì không cần người nhận. */
  function oNguoiNhan(x) { return '<label>Loại chi (bắt buộc)<select name="Loại chi" required>' + luaChon(D.dmChi.loai, x['Loại chi'], 'Chọn') + '</select></label><label>Cách trả (bắt buộc)<select name="Cách trả" required></select></label><div class="rong kem" id="khoincc"><div class="onut"><span id="nhanncc">Người nhận tiền (bắt buộc)</span><button type="button" class="ochon" id="ncc" aria-labelledby="nhanncc ncc"></button><input type="hidden" name="Mã NCC" value="' + h(x['Mã NCC']) + '"></div></div>'; }
  function noiNguoiNhan(f, x) {
    var i = $('[name="Mã NCC"]', f), loai = $('[name="Loại chi"]', f), cach = $('[name="Cách trả"]', f), K = D.dmChi;
    function veN() { var n = i.value && ncc(i.value); $('#ncc', f).innerHTML = n ? '<b>' + h(n.Ten_cong_ty) + '</b><small>' + h([n.Ma_NCC, n.Loai_NCC, n.coTK ? '' : 'chưa có tài khoản được duyệt'].filter(Boolean).join(', ')) + '</small>' : i.value ? h(x['Người nhận'] || i.value) : '<span class="dem">Chọn từ danh sách</span>'; }
    function veC(dau1) { var kin = K.kin.indexOf(loai.value) >= 0, cu = dau1 ? x['Cách trả'] || K.cachTra[0] : cach.value; if (kin && !dau1 && !i.value) cu = K.cachTra[2]; var ds = kin ? K.cachTra : K.cachTra.slice(0, 2); cach.innerHTML = luaChon(ds, ds.indexOf(cu) >= 0 ? cu : ds[0]); an(); }
    function an() { var b = cach.value === K.cachTra[2]; $('#khoincc', f).hidden = b; if (b) { i.value = ''; veN(); } }
    loai.addEventListener('input', function () { veC(); }); cach.addEventListener('input', an); $('#ncc', f).onclick = function () { chonNCC(function (v) { i.value = v; veN(); i.dispatchEvent(new Event('input', { bubbles: true })); }); }; veN(); veC(true);
  }
  function suaChi(m, ma) {
    var moi = ma === 'moi', x = moi ? { 'Tiền tệ': 'VND', 'Loại chi': '' } : deNghi(ma); if (!x) return khongThay(m, 'chi'); if (!moi && !suaDuocChi(x)) return di('chi/' + ma);
    var don0 = moi ? [] : donCuaChi(ma).map(function (r) { return { so: r.don, tien: r.tien }; }), toi1 = D.ncc.filter(function (n) { return n.Loai_NCC === 'Nhân viên' && laToi(n.Email); })[0];
    if (moi && chiChoDon && don(chiChoDon)) don0 = [{ so: chiChoDon, tien: '' }]; chiChoDon = '';
    m.innerHTML = dau(moi ? 'Lập đề nghị chi' : 'Sửa ' + ma) + (!moi && x['Trạng thái'] === 'Đã duyệt' && !coVaiTro('CEO') ? '<p class="bao nhe">Khoản này đã được duyệt. Lưu thay đổi thì CEO phải duyệt lại.</p>' : '') + (x['Trạng thái'] === 'Trả lại' ? '<p class="bao">CEO trả lại: ' + h(x['Ý kiến CEO']) + '</p>' : '') +
      '<form><div class="the"><div class="luoi">' + oNguoiNhan(x) + '<p class="dem rong" style="margin:0">Chưa có trong danh sách? ' + (coVaiTro('SALES') ? '' : '<a href="#/ncc/moi">Thêm nhà cung cấp</a>, CEO duyệt xong thì chọn được. ') + (toi1 ? '' : 'Bạn đã ứng tiền trước? <a href="#/ncc/toi">Khai tài khoản của bạn</a>.') + '</p>' + truong('Nội dung', 'Nội dung chi (bắt buộc)', x['Nội dung'], 'dai') + truongTien('Số tiền', 'Số tiền (bắt buộc)', x['Số tiền'] || '') + '<label>Loại tiền<select name="Tiền tệ">' + luaChon(D.danhMuc.tienTe.slice().reverse(), x['Tiền tệ']) + '</select></label>' + truong('Hạn trả', 'Hạn trả (bắt buộc)', x['Hạn trả'], 'date', 'required') + '</div></div>' +
      '<div class="the"><h2>Chi cho đơn hàng nào?</h2><div id="dschidon"></div><div class="cuoi" style="margin-top:12px"><button type="button" class="nut nho" id="themdon">Chọn đơn hàng</button></div><label class="tich" id="oChung" style="padding-left:0"><input type="checkbox" id="chung"' + (!moi && !don0.length ? ' checked' : '') + '><span>Chung cả xưởng, không cho riêng đơn nào</span></label></div>' +
      (moi ? '<div class="the"><h2>Chứng từ</h2>' + oFile('chi') + '</div>' : '') + '<div class="cuoi"><button class="nut chinh">' + (coVaiTro('CEO') ? 'Lưu và duyệt luôn' : 'Gửi CEO duyệt') + '</button><a class="nut" href="#/chi' + (moi ? '' : '/' + encodeURIComponent(ma)) + '">Hủy</a></div></form>';
    var f = $('form', m), ds = don0; noiNguoiNhan(f, x); theoDoi(f); docTienChu(f); var file = moi ? noiFile(f) : null;
    f.querySelector('textarea').maxLength = 1000; f.querySelector('textarea').required = true;
    function veDon() {
      $('#dschidon', f).innerHTML = ds.map(function (l, i) { var o = don(l.so); return '<div class="kem chidon"><div class="onut"><b>' + h(l.so) + '</b><br>' + h(o ? tenKhach(o['Mã KH']) : '') + '</div>' + (ds.length > 1 ? '<label>Số tiền cho đơn này<input type="number" min="0" step="any" required inputmode="decimal" data-cd="' + i + '" value="' + h(l.tien) + '"></label>' : '') + '<button type="button" class="nut" data-bocd="' + i + '" aria-label="Bỏ đơn ' + h(l.so) + '">Bỏ</button></div>'; }).join('') + (ds.length > 1 ? '<p class="dem" id="tongcd" style="margin-top:10px"></p>' : '');
      $('#oChung', f).hidden = ds.length > 0; $$('[data-cd]', f).forEach(function (i) { i.oninput = function () { ds[i.dataset.cd].tien = i.value; tong(); }; }); $$('[data-bocd]', f).forEach(function (b) { b.onclick = function () { ds.splice(b.dataset.bocd, 1); chuaLuu = true; veDon(); }; }); tong();
    }
    function tong() { var o = $('#tongcd', f); if (!o) return; var t = ds.reduce(function (a, l) { return a + (Number(l.tien) || 0); }, 0), can1 = (Number($('[name="Số tiền"]', f).value) || 0) - t; o.innerHTML = 'Đã chia ' + so(t, 2) + '. ' + (Math.abs(can1) < 0.005 ? 'Vừa đủ số tiền đề nghị.' : '<span class="tre">' + (can1 > 0 ? 'Còn thiếu ' : 'Thừa ') + so(Math.abs(can1), 2) + '.</span>'); }
    $('[name="Số tiền"]', f).addEventListener('input', tong); $('#themdon', f).onclick = function () { chonDon(ds.map(function (l) { return l.so; }), function (r) { r.forEach(function (s) { ds.push({ so: s, tien: '' }); }); chuaLuu = true; veDon(); }); }; veDon();
    f.onsubmit = function (e) {
      e.preventDefault(); var g = layGiaTri(f), nut = $('.cuoi .chinh', f), kin = g['Cách trả'] === D.dmChi.cachTra[2]; if (!g['Mã NCC'] && !kin) return bao('Hãy chọn người nhận tiền.', true);
      if (!ds.length && D.dmChi.canDon.indexOf(g['Loại chi']) >= 0 && !$('#chung', f).checked) return bao('Hãy chọn đơn hàng, hoặc đánh dấu "Chung cả xưởng".', true); var goi1 = { giaTri: g, don: ds, chung: !ds.length }; if (!moi) { goi1.so = ma; goi1.v = x._v; }
      (function gui() { luu(nut, 'luuDeNghi', goi1, function (r) { if (!file || !file.ds.length) { di('chi/' + r.so); bao(coVaiTro('CEO') ? 'Đã lưu ' + r.so + '.' : 'Đã gửi ' + r.so + ' cho CEO duyệt.'); } else guiFile(file.ds, { nhom: 'chi', so: r.so, loai: file.loai() }, function (loi1) { di('chi/' + r.so); bao(loi1 ? 'Đã lưu ' + r.so + ' nhưng có ' + loi1 + ' file chưa lên. Hãy thêm lại ở mục Chứng từ.' : 'Đã lưu ' + r.so + ' cùng chứng từ.', !!loi1); }); }, function (l) { if (l.ma === 'CO_THE_TRUNG') hoi(l.message + ' Có đúng là khoản khác không?', 'Đúng, vẫn lập', function () { goi1.nhanTrung = true; gui(); }); else bao(l.message, true); }); })();
    };
  }
  var chiChoDon = '';
  function suaDuocChi(x) { return ['Chờ duyệt', 'Trả lại', 'Đã duyệt'].indexOf(x['Trạng thái']) >= 0 && !(chiCua(x).da > 0) && !x['Mã chi cố định'] && (coVaiTro('CEO') || laToi(x['Người lập'])); }
  function veLai(cau1) { var y = window.scrollY; ve(); window.scrollTo(0, y); if (cau1) bao(cau1); }
  function oLyDo(nhan) { return '<label>' + nhan + '<textarea name="lyDo" required maxlength="1000"></textarea></label>'; }
  function hopLyDo(tieuDe, cau1, nut1, viec, data, xong) { nhapNhanh(tieuDe, (cau1 ? '<p style="margin-bottom:14px">' + cau1 + '</p>' : '') + oLyDo('Lý do (bắt buộc)'), null, function (nut, f, dong, hong) { data.lyDo = layGiaTri(f).lyDo; luu(nut, viec, data, function (r) { dong(); xong(r); }, hong); }, null, nut1); }
  function xemChi(m, ma) {
    var x = deNghi(ma); if (!x) return khongThay(m, 'chi'); var c = chiCua(x), tt = x['Tiền tệ'], t = x['Trạng thái'], ds = donCuaChi(ma), cho = t === 'Chờ duyệt', n = ncc(x['Mã NCC']), ck = x['Cách trả'] === D.dmChi.cachTra[0], phieu = (D.chiTien || []).filter(function (p) { return p['Số đề nghị'] === ma; }), huyDuoc = t !== 'Đã hủy' && !(c.da > 0) && (coVaiTro('CEO') || (laToi(x['Người lập']) && t !== 'Đã duyệt')), tk = (D.taiKhoan || []).filter(function (y) { return y.ncc === x['Mã NCC'] && y.trangThai === 'Đang dùng'; })[0], tra = conTra(x) && keToan(), ct = (D.chungTu || []).filter(function (y) { return y.nhom === 'chi' && y.so === ma; });
    m.innerHTML = dau(ma, (suaDuocChi(x) ? '<a class="nut" href="#/chi/' + encodeURIComponent(ma) + '/sua">Sửa</a>' : '') + (cho && coVaiTro('CEO') ? '<button class="nut" id="tralai">Trả lại</button><button class="nut chinh" id="duyetchi">Duyệt chi</button>' : '')) +
      (t === 'Trả lại' ? '<p class="bao">CEO trả lại: ' + h(x['Ý kiến CEO']) + '</p>' : t === 'Đã hủy' ? '<p class="bao">Đã hủy ngày ' + ngay(x['Ngày hủy']) + ', người hủy ' + h(x['Người hủy']) + '. Lý do: ' + h(x['Lý do hủy']) + '</p>' : '') +
      (cho && coVaiTro('CEO') && !ct.length ? '<p class="bao nhe">Đề nghị này chưa có chứng từ kèm theo.</p>' : '') + (ck && t !== 'Đã hủy' && n && !n.coTK ? '<p class="bao nhe">' + h(n.Ten_cong_ty) + ' chưa có tài khoản được CEO duyệt, nên chưa chuyển khoản được. <a href="#/ncc/' + encodeURIComponent(n.Ma_NCC) + '">Mở người nhận</a></p>' : '') +
      '<div class="the"><div class="tienchi"><strong>' + tien(x['Số tiền'], tt) + '</strong> ' + nhanChi(x) + '</div><dl>' + muc('Người nhận', n ? '<a href="#/ncc/' + encodeURIComponent(n.Ma_NCC) + '">' + h(n.Ten_cong_ty) + '</a>' : h(x['Người nhận'])) + muc('Nội dung', h(x['Nội dung'])) + muc('Loại chi', h(x['Loại chi'])) + muc('Hạn trả', ngay(x['Hạn trả'])) + muc('Cách trả', h(x['Cách trả'])) + (c.da > 0 ? muc('Đã trả', tien(c.da, tt)) + muc('Còn phải trả', tien(c.con, tt)) : '') + muc('Chi cho', ds.length ? ds.map(function (r) { var o = don(r.don); return (o ? '<a href="#/don/' + encodeURIComponent(r.don) + '">' + h(r.don) + '</a>, ' + h(tenKhach(o['Mã KH'])) : h(r.don)) + (ds.length > 1 ? ': ' + tien(r.tien, tt) : ''); }).join('<br>') : 'Chung cả xưởng') + muc('Người lập', h(x['Người lập']) + ', ' + ngay(x['Ngày lập'])) + (t === 'Đã duyệt' ? muc('Người duyệt', h(x['Người duyệt']) + ', ' + ngay(x['Ngày duyệt'])) + muc('Ý kiến CEO', h(x['Ý kiến CEO'])) : '') + (x['Kỳ'] ? muc('Chi cố định', 'Tháng ' + tenKy(x['Kỳ'])) : '') + '</dl></div>' +
      (tra ? '<section class="the"><div class="dau"><h2 style="margin:0">Trả tiền</h2><div>' + (ck && tk ? '<button class="nut nho" id="xemtk">Xem số tài khoản</button>' : '') + (!ck || tk ? '<button class="nut nho chinh" id="ghichi">Ghi đã trả</button>' : '') + '</div></div>' + (ck ? tk ? '<p class="dem">' + h(tk.nganHang) + ', tài khoản ' + h(tk.so) + '. Chuyển tiền ở ngân hàng trước, rồi ghi vào đây. Mỗi lần xem số đầy đủ, app ghi lại người xem.</p><div id="otk"></div>' : '<p class="dem">Chờ tài khoản được duyệt.</p>' : '<p class="dem">' + h(x['Cách trả']) + '. Trả xong thì ghi vào đây.</p>') + '</section>' : '') +
      (phieu.length ? '<section class="the thu"><h2>Các lần trả tiền</h2>' + phieu.map(function (p) { var huy = !!p['Ngày hủy'], cp = D.chungTu.filter(function (y) { return y.phieu === p['Số phiếu']; }); return '<div class="dot" data-pc="' + h(p['Số phiếu']) + '"><h3>' + tien(p['Số tiền trả'], tt) + ' ' + (huy ? '<span class="nhan huy">Đã hủy</span>' : '') + '</h3><small class="dem">' + h(p['Số phiếu']) + ', ' + ngay(p['Ngày trả']) + ', ' + h(p['Cách trả'].toLowerCase()) + (p['Trả từ'] ? ' từ ' + h(p['Trả từ']) : '') + (tt === 'VND' ? '' : ', tỷ giá ' + so(p['Tỷ giá']) + ', bằng ' + tien(p['Thành tiền VND'], 'VND')) + (p['Số chứng từ'] ? '<br>Chứng từ ' + h(p['Số chứng từ']) : '') + (p['Ghi chú'] ? '<br>' + h(p['Ghi chú']) : '') + (huy ? '<br>Lý do hủy: ' + h(p['Lý do hủy']) : '') + '</small>' + dsFile(cp, false) + (huy ? '' : '<div class="cuoi"><button class="nut nho" data-themunc>Thêm ủy nhiệm chi</button><button class="nut nho" data-huychi>Hủy phiếu</button></div>') + '</div>'; }).join('') + '</section>' : '') +
      khoiFile(ct, t !== 'Đã hủy', keToan() || (t !== 'Đã duyệt' && t !== 'Đã hủy')) + (huyDuoc ? '<div class="cuoi duoi"><button class="nut nho" id="huychi">Hủy đề nghị</button></div>' : '');
    noiFileTrang({ nhom: 'chi', so: ma });
    if ($('#duyetchi')) $('#duyetchi').onclick = function () { var b = this; hoi('Duyệt chi ' + tien(x['Số tiền'], tt) + ' cho ' + nguoiNhan(x) + '?', 'Duyệt', function () { luu(b, 'duyetChi', { so: ma, v: x._v, dongY: true }, function () { veLai('Đã duyệt ' + ma + '.'); }); }); };
    if ($('#tralai')) $('#tralai').onclick = function () { hopLyDo('Trả lại ' + ma, 'Người lập sẽ thấy lý do, sửa rồi gửi lại.', 'Trả lại', 'duyetChi', { so: ma, v: x._v, dongY: false }, function () { veLai('Đã trả lại ' + ma + '.'); }); };
    if ($('#huychi')) $('#huychi').onclick = function () { hopLyDo('Hủy ' + ma, 'Đề nghị vẫn được giữ lại, nhưng không trả tiền được nữa.', 'Hủy đề nghị', 'huyDeNghi', { so: ma, v: x._v }, function () { veLai('Đã hủy ' + ma + '.'); }); };
    if ($('#xemtk')) $('#xemtk').onclick = function () { var b = this; b.disabled = true; goi('xemTaiKhoan', { so: ma }).then(function (r) { b.hidden = true; var o = $('#otk'), y = r.ds.filter(function (z) { return z.trangThai === 'Đang dùng'; })[0]; if (!o || !y) return; oChep(o, [['Ngân hàng', y.nganHang + (y.chiNhanh ? ', ' + y.chiNhanh : '')], ['Số tài khoản', y.soTK], ['Chủ tài khoản', y.chuTK]].concat(y.swift ? [['SWIFT', y.swift]] : [], [['Số tiền còn phải trả', String(c.con), tien(c.con, tt)], ['Nội dung chuyển khoản', 'PEFSO ' + ma]])); }, function (e) { b.disabled = false; xuLyLoi(e); }); };
    if ($('#ghichi')) $('#ghichi').onclick = function () {
      var file; nhapNhanh('Ghi đã trả, ' + ma, '<div class="luoi">' + truong('ngay', 'Ngày trả (bắt buộc)', D.homNay, 'date', 'required max="' + D.homNay + '"') + truongTien('soTien', 'Số tiền đã trả, ' + tt + ' (bắt buộc)', c.con) + (tt === 'VND' ? '' : truong('tyGia', 'Tỷ giá ngân hàng (bắt buộc)', '', 'number', 'required min="0" step="any" inputmode="decimal"')) + (ck ? truong('phi', 'Phí ngân hàng, VND', '', 'number', 'min="0" step="any" inputmode="decimal"') + truongChon('traTu', 'Trả từ tài khoản nào', '', D.dmChi.traTu) + truong('chungTu', 'Số ủy nhiệm chi', '', '', 'maxlength="200" autocomplete="off"') : '') + truong('ghiChu', 'Ghi chú', '', '', 'maxlength="1000" autocomplete="off"') + '</div><h3 style="margin:18px 0 8px">' + (ck ? 'Ảnh ủy nhiệm chi' : 'Ảnh phiếu chi hoặc biên nhận') + '</h3>' + oFile('tra'), function (f) { docTienChu(f); file = noiFile(f); }, function (nut, f, dong, hong) {
        var g = layGiaTri(f); g.so = ma; g.v = c.v; g.tk = tk ? tk.ma : '';
        luu(nut, 'ghiChi', g, function (r) { dong(); if (!file.ds.length) return veLai('Đã ghi trả tiền, phiếu ' + r.phieu + '.'); guiFile(file.ds, { nhom: 'tra', so: ma, phieu: r.phieu, loai: 'Ủy nhiệm chi' }, function (l) { veLai(); bao(l ? 'Đã ghi phiếu ' + r.phieu + ' nhưng ảnh chưa lên. Hãy thêm lại.' : 'Đã ghi trả tiền, phiếu ' + r.phieu + '.', !!l); }); }, hong);
      }, null, 'Lưu');
    };
    $$('[data-pc]').forEach(function (o) { var p = phieu.filter(function (y) { return y['Số phiếu'] === o.dataset.pc; })[0], a = $('[data-huychi]', o), b = $('[data-themunc]', o);
      if (a) a.onclick = function () { hopLyDo('Hủy phiếu ' + p['Số phiếu'], 'Dùng khi ghi nhầm. Phiếu vẫn được giữ lại, nhưng không tính là đã trả.', 'Hủy phiếu', 'huyChi', { phieu: p['Số phiếu'], v: p._v }, function () { veLai('Đã hủy phiếu ' + p['Số phiếu'] + '.'); }); };
      if (b) b.onclick = function () { hopFile({ nhom: 'tra', so: ma, phieu: p['Số phiếu'] }); }; });
  }
  function oChep(o, ds) {
    o.innerHTML = '<ul class="ds chep">' + ds.map(function (x, i) { return '<li><div><small>' + h(x[0]) + '</small><b>' + h(x[2] || x[1]) + '</b></div><button type="button" class="nut nho" data-chep="' + i + '" aria-label="Sao chép ' + h(x[0].toLowerCase()) + '">Sao chép</button></li>'; }).join('') + '</ul>';
    $$('[data-chep]', o).forEach(function (b) { b.onclick = function () { var v = ds[b.dataset.chep]; Promise.resolve().then(function () { return navigator.clipboard.writeText(v[1]); }).then(function () { bao('Đã sao chép ' + v[0].toLowerCase() + '.'); }, function () { bao('Máy này không cho sao chép. Hãy giữ tay vào số để chép.', true); }); }; });
  }

  /* ----- Chứng từ: chụp ảnh hoặc chọn file, thu nhỏ ảnh ngay trên máy trước khi gửi ----- */
  function oFile(nhom) { var ds = D.dmChi.loaiCT[nhom]; return '<div class="luoi">' + (ds.length > 1 ? '<label>Loại chứng từ<select data-loaict>' + luaChon(ds, ds[0]) + '</select></label>' : '') + '<label class="nut chonfile">Chụp ảnh hoặc chọn file<input type="file" accept="image/*,application/pdf" multiple data-file></label></div><ul class="dsfile"></ul>'; }
  function docFile(file) {
    return new Promise(function (ok, hong) {
      var r = new FileReader(); r.onerror = function () { hong(new Error('Không đọc được ' + file.name + '.')); };
      r.onload = function () {
        if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) { if (file.size > 6e6) return hong(new Error(file.name + ' lớn hơn 6 MB.')); return ok({ ten: file.name, b64: r.result.split(',')[1] }); }
        var a = new Image(); a.onerror = function () { hong(new Error('Chỉ nhận ảnh hoặc PDF. Không đọc được ' + file.name + '.')); };
        a.onload = function () { var k = Math.min(1, 1800 / Math.max(a.width, a.height)), c = document.createElement('canvas'), x; c.width = Math.max(1, Math.round(a.width * k)); c.height = Math.max(1, Math.round(a.height * k)); x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(a, 0, 0, c.width, c.height); var u = c.toDataURL('image/jpeg', 0.8); ok({ ten: file.name, b64: u.split(',')[1], anh: u }); };
        a.src = r.result;
      }; r.readAsDataURL(file);
    });
  }
  function noiFile(f) {
    var o = { ds: [], loai: function () { var s = $('[data-loaict]', f); return s ? s.value : ''; } }, i = $('[data-file]', f), u = $('.dsfile', f);
    function veF() { u.innerHTML = o.ds.map(function (x, k) { return '<li>' + (x.anh ? '<img alt="" src="' + x.anh + '">' : '<span class="nhan">PDF</span>') + '<span>' + h(x.ten) + '</span><button type="button" class="nut nho" data-bof="' + k + '" aria-label="Bỏ ' + h(x.ten) + '">Bỏ</button></li>'; }).join(''); $$('[data-bof]', u).forEach(function (b) { b.onclick = function () { o.ds.splice(b.dataset.bof, 1); veF(); }; }); }
    i.onchange = function () { var fs = Array.prototype.slice.call(i.files); i.value = ''; fs.reduce(function (p, x) { return p.then(function () { return docFile(x).then(function (y) { if (o.ds.length < 10) o.ds.push(y); else throw new Error('Mỗi lần gửi tối đa 10 file.'); }); }).catch(function (e) { bao(e.message, true); }); }, Promise.resolve()).then(veF); };
    return o;
  }
  /* Gửi lần lượt từng file. xong(số file lỗi) */
  function guiFile(ds, x, xong) {
    dangLuu = true; var hong = 0; bao('Đang gửi ' + ds.length + ' file…');
    ds.reduce(function (p, y) { return p.then(function () { return goi('taiChungTu', Object.assign({ duLieu: y.b64 }, x)); }).then(function (r) { if (D && r.goi) Object.assign(D, r.goi); }, function () { hong++; }); }, Promise.resolve()).then(function () { dangLuu = false; if (D) xong(hong); });
  }
  function dsFile(ds, bo) { return ds.length ? '<ul class="dsfile">' + ds.map(function (x) { return '<li><button type="button" class="nut nho" data-xemct="' + h(x.ma) + '">Xem</button><span><b>' + h(x.loai) + '</b><small>' + h(x.ten) + '</small></span>' + (bo && (keToan() || laToi(x.nguoi)) ? '<button type="button" class="nut nho" data-boct="' + h(x.ma) + '">Bỏ</button>' : '') + '</li>'; }).join('') + '</ul>' : ''; }
  function khoiFile(ds, them, bo) { return them || ds.length ? '<section class="the"><div class="dau"><h2 style="margin:0">Chứng từ</h2><div>' + (them ? '<button class="nut nho" id="themct">Thêm chứng từ</button>' : '') + '</div></div>' + (dsFile(ds, bo) || '<p class="dem">Chưa có chứng từ.</p>') + '</section>' : ''; }
  function hopFile(x) { var file; nhapNhanh('Thêm chứng từ', oFile(x.nhom), function (f) { file = noiFile(f); }, function (nut, f, dong, hong) { if (!file.ds.length) return hong(new Error('Hãy chụp ảnh hoặc chọn file.')); if (dangLuu) return; nut.disabled = true; guiFile(file.ds, Object.assign({ loai: file.loai() || D.dmChi.loaiCT[x.nhom][0] }, x), function (l) { dong(); veLai(); bao(l ? 'Có ' + l + ' file chưa lên. Hãy thử lại.' : 'Đã thêm chứng từ.', !!l); }); }, null, 'Lưu'); }
  function noiFileTrang(x) {
    if ($('#themct')) $('#themct').onclick = function () { hopFile(x); };
    $$('[data-xemct]').forEach(function (b) { b.onclick = function () { b.disabled = true; b.textContent = 'Đang mở…'; goi('xemChungTu', { ct: b.dataset.xemct }).then(function (r) { if (r.kieu !== 'application/pdf') { hopThoai('<h2>' + h(r.ten) + '</h2><img class="anhct" alt="' + h(r.ten) + '" src="data:' + h(r.kieu) + ';base64,' + r.duLieu + '">').className = 'rongra'; return; } var t = atob(r.duLieu), a = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); var f = new Blob([a], { type: r.kieu }); return window.PEFSO_TAI_FILE ? window.PEFSO_TAI_FILE(r.ten, f) : taiFile(r.ten, f); }).catch(xuLyLoi).then(function () { b.disabled = false; b.textContent = 'Xem'; }); }; });
    $$('[data-boct]').forEach(function (b) { b.onclick = function () { hopLyDo('Bỏ chứng từ', 'File được chuyển vào thư mục đã hủy, không xóa hẳn.', 'Bỏ chứng từ', 'huyChungTu', { ct: b.dataset.boct }, function () { veLai('Đã bỏ chứng từ.'); }); }; });
  }

  /* ----- Nhà cung cấp và tài khoản nhận tiền ----- */
  function dsNCC(m) {
    if (!D.ncc) return di(''); var cho = D.ncc.filter(choNCC), toi1 = D.ncc.some(function (n) { return n.Loai_NCC === 'Nhân viên' && laToi(n.Email); });
    m.innerHTML = dau('Nhà cung cấp', (toi1 ? '' : '<a class="nut" href="#/ncc/toi">Khai tài khoản của tôi</a>') + (coVaiTro('SALES') ? '' : '<a class="nut chinh" href="#/ncc/moi">Thêm nhà cung cấp</a>')) + (cho.length ? '<h2>Chờ CEO duyệt</h2><ul class="ds">' + cho.map(dongNCC).join('') + '</ul>' : '') + '<div class="loc">' + oTim('Tìm tên, mã, mặt hàng, điện thoại') + '<select data-l="nhom" aria-label="Loại">' + luaChon(khacNhau(D.ncc, 'Loai_NCC'), '', 'Mọi loại') + '</select></div><div id="kq"></div>';
    danhSach(m, L.ncc, function (x) { return !L.ncc.nhom || x.Loai_NCC === L.ncc.nhom; }, D.ncc.map(function (x) { return { o: x, t: tim([x.Ma_NCC, x.Ten_cong_ty, x.Mat_hang_dich_vu, x.Nguoi_lien_he, x.Dien_thoai].join(' ')) }; }), dongNCC, 'người nhận');
  }
  function suaDuocNCC(x) { return x.Loai_NCC === 'Nhân viên' ? coVaiTro('CEO') || laToi(x.Email) : !coVaiTro('SALES'); }
  function xemNCC(m, ma) {
    var x = ncc(ma); if (!x) return khongThay(m, 'ncc'); var tk = (D.taiKhoan || []).filter(function (t) { return t.ncc === ma; }), cho = tk.filter(function (t) { return t.trangThai === 'Chờ duyệt'; })[0], duyet = coVaiTro('CEO') && choNCC(x), dn = D.deNghi.filter(function (y) { return y['Mã NCC'] === ma; }).sort(moiNhat).slice(0, 20), dsCT = D.chungTu.filter(function (y) { return y.nhom === 'ncc' && y.ncc === ma; });
    m.innerHTML = dau(x.Ten_cong_ty, (suaDuocNCC(x) ? '<a class="nut" href="#/ncc/' + encodeURIComponent(ma) + '/sua">Sửa</a>' : '') + (duyet ? '<button class="nut" id="tralaincc">Trả lại</button><button class="nut chinh" id="duyetncc">Duyệt</button>' : '')) +
      (x.Duyet === 'Trả lại' ? '<p class="bao">CEO trả lại: ' + h(x.Ly_do_tra) + '</p>' : x.Duyet !== 'Đã duyệt' && !duyet ? '<p class="bao nhe">Chờ CEO duyệt. Duyệt xong mới lập được khoản chi cho bên này.</p>' : '') +
      (duyet && cho ? '<section class="the duyettk"><h2>' + (x.coTK ? 'Đổi tài khoản nhận tiền' : 'Tài khoản nhận tiền chờ duyệt') + '</h2>' + (x.coTK ? '<p class="bao">Đây là yêu cầu đổi tài khoản. Hãy gọi cho nhà cung cấp theo số điện thoại đã biết từ trước để hỏi lại, rồi mới duyệt.</p>' : '') + (cho.trung ? '<p class="bao">Số tài khoản này đang dùng cho: ' + h(cho.trung) + '. Hãy kiểm tra kỹ.</p>' : '') + '<div id="tkduyet"><p class="dem">Đang lấy số tài khoản…</p></div></section>' : '') +
      '<div class="the"><dl>' + muc('Trạng thái', nhanNCC(x)) + muc('Mã', h(x.Ma_NCC)) + muc('Loại', h(x.Loai_NCC)) + muc('Mặt hàng, dịch vụ', h(x.Mat_hang_dich_vu)) + muc('Người liên hệ', h(x.Nguoi_lien_he)) + muc('Điện thoại', h(x.Dien_thoai)) + muc('Email', h(x.Email)) + muc('Địa chỉ', h(x.Dia_chi)) + muc('Điều kiện thanh toán', h(x.Dieu_kien_thanh_toan)) + muc('Người thêm', h(x.Nguoi_them)) + (x.Duyet === 'Đã duyệt' ? muc('Người duyệt', h(x.Nguoi_duyet) + (x.Ngay_duyet ? ', ' + ngay(x.Ngay_duyet) : '')) : '') + '</dl></div>' +
      '<section class="the"><h2>Tài khoản nhận tiền</h2>' + (tk.length ? tk.slice().reverse().map(function (t) { return '<div class="dot"><h3>' + h(t.nganHang) + ' ' + h(t.so) + ' <span class="nhan ' + (t.trangThai === 'Đang dùng' ? 'tot' : t.trangThai === 'Chờ duyệt' ? 'lam' : 'huy') + '">' + h(t.trangThai) + '</span></h3><small class="dem">' + h(t.ma) + ', nhập ' + ngay(t.ngay) + ', ' + h(t.nguoi) + (t.lyDo ? '<br>' + h(t.lyDo) : '') + '</small></div>'; }).join('') : '<p class="dem">' + (x.coTK ? 'Đã có tài khoản được duyệt.' : 'Chưa có tài khoản được duyệt.') + '</p>') + '</section>' +
      khoiFile(dsCT, suaDuocNCC(x), keToan() || !nccDung(x)) + (dn.length ? '<h2>Khoản chi gần đây</h2>' + dsChiHtml(dn) : '') + (coVaiTro('CEO') ? '<div class="cuoi"><button class="nut" id="xoancc">Xóa khỏi danh sách</button></div>' : '');
    noiFileTrang({ nhom: 'ncc', ncc: ma }); var g = { ncc: ma, v: x._v, tk: cho ? cho.ma : '' };
    if (duyet && cho) goi('xemTaiKhoan', { ncc: ma }).then(function (r) { var o = $('#tkduyet'); if (!o) return; o.innerHTML = '<div class="luoi">' + r.ds.sort(function (a) { return a.trangThai === 'Đang dùng' ? -1 : 1; }).map(function (t) { return '<div><b>' + (t.trangThai === 'Đang dùng' ? 'Đang dùng' : 'Mới, chờ duyệt') + '</b><dl class="tkso">' + muc('Ngân hàng', h(t.nganHang)) + muc('Số tài khoản', '<b>' + h(t.soTK) + '</b>') + muc('Chủ tài khoản', h(t.chuTK)) + muc('Chi nhánh', h(t.chiNhanh)) + muc('SWIFT', h(t.swift)) + '</dl></div>'; }).join('') + '</div>'; }, function (e) { if ($('#tkduyet')) $('#tkduyet').innerHTML = '<p class="bao">' + h(e.message) + '</p>'; });
    if ($('#duyetncc')) $('#duyetncc').onclick = function () { var b = this; hoi('Duyệt ' + x.Ten_cong_ty + (cho ? ' và tài khoản ' + cho.nganHang + ' ' + cho.so : '') + '?', 'Duyệt', function () { luu(b, 'duyetNCC', Object.assign({ dongY: true }, g), function () { veLai('Đã duyệt ' + x.Ten_cong_ty + '.'); }); }); };
    if ($('#xoancc')) $('#xoancc').onclick = function () { var b = this; hoi('Xóa ' + x.Ten_cong_ty + ' khỏi danh sách? Sẽ không chọn được bên này để chi tiền nữa. Các khoản đã chi trước đây vẫn giữ nguyên.', 'Xóa', function () { luu(b, 'xoaNCC', { ncc: ma, v: x._v }, function () { di('ncc/ds'); bao('Đã xóa ' + x.Ten_cong_ty + ' khỏi danh sách.'); }); }); };
    if ($('#tralaincc')) $('#tralaincc').onclick = function () { hopLyDo('Trả lại ' + x.Ten_cong_ty, x.Duyet === 'Đã duyệt' ? 'Chỉ trả lại tài khoản mới. Tài khoản đang dùng giữ nguyên.' : '', 'Trả lại', 'duyetNCC', Object.assign({ dongY: false }, g), function () { veLai('Đã trả lại.'); }); };
  }
  function suaNCC(m, ma) {
    var toi1 = ma === 'toi', moi = toi1 || ma === 'moi', x = moi ? { Loai_NCC: toi1 ? 'Nhân viên' : '', Ten_cong_ty: toi1 ? D.nguoi.ten : '' } : ncc(ma); if (!x) return khongThay(m, 'ncc'); if (moi ? coVaiTro('SALES') && !toi1 : !suaDuocNCC(x)) return di('ncc/ds');
    var nv = x.Loai_NCC === 'Nhân viên', khoaTen = nv || (!moi && x.Duyet === 'Đã duyệt' && !coVaiTro('CEO'));
    m.innerHTML = dau(toi1 ? 'Khai tài khoản của tôi' : moi ? 'Thêm nhà cung cấp' : 'Sửa ' + x.Ten_cong_ty) + '<p class="dem">' + (coVaiTro('CEO') ? 'Lưu là dùng được ngay.' : nv ? 'Dùng để nhận lại tiền bạn đã ứng trước. CEO duyệt một lần, các lần sau chỉ việc chọn.' : 'CEO duyệt xong thì mới có trong danh sách chọn.') + '</p><form><div class="the"><div class="luoi">' + truong('Ten_cong_ty', nv ? 'Tên' : 'Tên nhà cung cấp (bắt buộc)', x.Ten_cong_ty, '', khoaTen ? 'readonly' : 'required maxlength="200"') +
      (nv ? '<input type="hidden" name="Loai_NCC" value="Nhân viên">' : '<label>Loại (bắt buộc)<select name="Loai_NCC" required' + (khoaTen ? ' disabled' : '') + '>' + luaChon(D.dmChi.loaiNCC.slice(0, -1), D.dmChi.loaiNCC.indexOf(x.Loai_NCC) >= 0 || khoaTen ? x.Loai_NCC : '', 'Chọn') + '</select></label>' + truongChon('Mat_hang_dich_vu', 'Mặt hàng, dịch vụ', x.Mat_hang_dich_vu, khacNhau(D.ncc, 'Mat_hang_dich_vu')) + truong('Nguoi_lien_he', 'Người liên hệ', x.Nguoi_lien_he) + truong('Dien_thoai', 'Điện thoại', x.Dien_thoai, 'tel') + truong('Email', 'Email', x.Email, 'email') + truong('Dia_chi', 'Địa chỉ', x.Dia_chi) + truongChon('Dieu_kien_thanh_toan', 'Điều kiện thanh toán', x.Dieu_kien_thanh_toan, gop(['Trả ngay khi nhận hàng', '7 ngày sau khi nhận hàng', '30 ngày sau khi nhận hàng', 'Đặt cọc trước, trả nốt khi nhận hàng'], khacNhau(D.ncc, 'Dieu_kien_thanh_toan')))) +
      (!moi && coVaiTro('CEO') ? '<label>Đang làm việc<select name="Trang_thai">' + luaChon([['Đang dùng', 'Đang dùng'], ['Ngừng', 'Ngừng, không chi nữa']], x.Trang_thai === 'Ngừng' ? 'Ngừng' : 'Đang dùng') + '</select></label>' : '') + '</div></div>' +
      '<div class="the"><h2>' + (x.coTK ? 'Đổi tài khoản nhận tiền' : 'Tài khoản nhận tiền') + '</h2><p class="dem">' + (x.coTK ? 'Để trống nếu không đổi. ' + (coVaiTro('CEO') ? '' : 'Tài khoản mới phải chờ CEO duyệt, trong lúc đó vẫn dùng tài khoản cũ.') : 'Nhập đúng như trên hóa đơn hoặc hợp đồng. Lưu xong app chỉ hiện 4 số cuối. Trả tiền mặt thì để trống.') + '</p><div class="luoi">' + truongChon('tk_nganHang', 'Ngân hàng', '', D.dmChi.nganHang) + truong('tk_soTK', 'Số tài khoản', '', '', 'maxlength="40" autocomplete="off" inputmode="numeric"') + truong('tk_chuTK', 'Chủ tài khoản', '', '', 'maxlength="200" autocomplete="off"') + truong('tk_chiNhanh', 'Chi nhánh (nếu cần)', '', '', 'autocomplete="off"') + truong('tk_swift', 'SWIFT (ngân hàng nước ngoài)', '', '', 'maxlength="20" autocomplete="off"') + '</div></div>' +
      '<div class="the"><h2>Ảnh hóa đơn hoặc hợp đồng có ghi tài khoản</h2>' + oFile('ncc') + '</div><div class="cuoi"><button class="nut chinh">' + (coVaiTro('CEO') ? 'Lưu' : 'Lưu và gửi CEO duyệt') + '</button><button type="button" class="nut" id="huyncc">Hủy</button></div></form>';
    var f = $('form', m), file = noiFile(f); theoDoi(f); $('#huyncc').onclick = lui;
    f.onsubmit = function (e) {
      e.preventDefault(); var g = layGiaTri(f), tk = {}; Object.keys(g).forEach(function (c) { if (c.indexOf('tk_') === 0) { tk[c.slice(3)] = g[c].trim(); delete g[c]; } }); if (g.Email === undefined) delete g.Email;
      luu($('.cuoi .chinh', f), 'luuNCC', moi ? { giaTri: g, tk: tk } : { ncc: ma, v: x._v, giaTri: g, tk: tk }, function (r) { function xong(l) { di('ncc/' + r.ncc); bao(l ? 'Đã lưu nhưng ảnh chưa lên. Hãy thêm lại ở mục Chứng từ.' : coVaiTro('CEO') ? 'Đã lưu.' : 'Đã lưu ' + tenNCC(r.ncc) + '.', !!l); } if (file.ds.length) guiFile(file.ds, { nhom: 'ncc', ncc: r.ncc, loai: file.loai() }, xong); else xong(0); });
    };
  }

  /* ----- Chi cố định hằng tháng ----- */
  function dsCoDinh(m) {
    if (!keToan()) return di('chi'); var ky = kyCanLap(), ds = D.coDinh;
    m.innerHTML = dau('Chi cố định', '<button class="nut chinh" id="themcd">Thêm khoản</button>') + '<p class="dem">Khoản trả hằng tháng. CEO duyệt mức chi một lần, tháng nào vượt mức thì duyệt lại.</p>' + (ky.length ? '<h2>Cần lập</h2>' + kyHtml(ky) : '') + '<h2>Các khoản</h2>' + (ds.length ? '<ul class="ds vai">' + ds.map(function (c, i) { var t = c['Trạng thái']; return '<li><div><b>' + h(c['Tên khoản']) + '</b><small>' + tien(c['Số tiền'], c['Tiền tệ']) + ', ngày ' + h(c['Ngày trả']) + ' hằng tháng, từ ' + tenKy(c['Từ kỳ']) + (c['Đến kỳ'] ? ' đến ' + tenKy(c['Đến kỳ']) : '') + '</small><small>' + h([c['Loại chi'], c['Người nhận'], c['Cách trả'].toLowerCase()].filter(Boolean).join(', ')) + '</small><span class="nhan ' + (t === 'Đang dùng' ? 'tot' : t === 'Chờ duyệt' ? 'lam' : '') + '">' + h(t) + '</span></div><div class="hainut">' + (coVaiTro('CEO') ? '<button class="nut nho' + (t === 'Chờ duyệt' ? ' chinh' : '') + '" data-doicd="' + i + '">' + (t === 'Đang dùng' ? 'Ngừng' : t === 'Chờ duyệt' ? 'Duyệt' : 'Dùng lại') + '</button>' : '') + '<button class="nut nho" data-suacd="' + i + '">Sửa</button></div></li>'; }).join('') + '</ul>' : '<p class="trong">Chưa có khoản nào.</p>');
    noiKy(ky); $('#themcd').onclick = function () { form(null); }; $$('[data-suacd]').forEach(function (b) { b.onclick = function () { form(ds[b.dataset.suacd]); }; });
    $$('[data-doicd]').forEach(function (b) { b.onclick = function () { var c = ds[b.dataset.doicd], sang = c['Trạng thái'] === 'Đang dùng' ? 'Ngừng' : 'Đang dùng'; hoi((sang === 'Ngừng' ? 'Ngừng khoản ' : 'Duyệt mức ' + tien(c['Số tiền'], c['Tiền tệ']) + ' mỗi tháng cho ') + c['Tên khoản'] + '?', sang === 'Ngừng' ? 'Ngừng' : 'Duyệt', function () { luu(b, 'doiCoDinh', { cd: c['Mã'], v: c._v, sang: sang }, function () { veLai(sang === 'Ngừng' ? 'Đã ngừng.' : 'Đã duyệt.'); }); }); }; });
    function form(c) {
      var x = c || { 'Tiền tệ': 'VND', 'Từ kỳ': D.homNay.slice(0, 7) }, th = []; for (var i = 1; i <= 31; i++) th.push(String(i));
      nhapNhanh(c ? 'Sửa ' + c['Tên khoản'] : 'Thêm khoản chi cố định', '<div class="luoi">' + truong('Tên khoản', 'Tên khoản (bắt buộc)', x['Tên khoản'], '', 'required maxlength="200"') + oNguoiNhan(x) + truongTien('Số tiền', 'Mức chi mỗi tháng (bắt buộc)', x['Số tiền'] || '') + '<label>Loại tiền<select name="Tiền tệ">' + luaChon(D.danhMuc.tienTe.slice().reverse(), x['Tiền tệ']) + '</select></label><label>Ngày trả hằng tháng (bắt buộc)<select name="Ngày trả" required>' + luaChon(th, x['Ngày trả'] ? String(x['Ngày trả']) : '', 'Chọn') + '</select></label>' + truong('Từ kỳ', 'Từ tháng (bắt buộc)', x['Từ kỳ'], 'month', 'required') + truong('Đến kỳ', 'Đến tháng (để trống nếu chưa biết)', x['Đến kỳ'], 'month') + '</div>' + (coVaiTro('CEO') ? '' : '<p class="bao nhe" style="margin-top:14px">CEO duyệt xong thì mới lập được khoản chi hằng tháng.</p>'), function (f) { noiNguoiNhan(f, x); docTienChu(f); }, function (nut, f, dong, hong) {
        luu(nut, 'luuCoDinh', { cd: c ? c['Mã'] : '', v: c ? c._v : '', giaTri: layGiaTri(f) }, function () { dong(); veLai('Đã lưu.'); }, hong);
      }, null, 'Lưu');
    }
  }
  /* Trong trang đơn hàng: đã chi gì cho đơn này. Chỉ CEO và Kế toán. */
  function khoiChi(ma) {
    if (!D.deNghi || !keToan()) return ''; var ds = D.deNghiDon.filter(function (r) { return r.don === ma; }).map(function (r) { var x = deNghi(r.so); return x && { x: x, phan: Number(r.tien), da: chiCua(x).da * Number(r.tien) / Number(x['Số tiền']), tt: x['Tiền tệ'] }; }).filter(function (r) { return r && r.x['Trạng thái'] !== 'Đã hủy' && r.x['Trạng thái'] !== 'Trả lại'; });
    return '<section class="the"><div class="dau"><h2 style="margin:0">Chi cho đơn này</h2><div><button class="nut nho" id="chichodon">Lập đề nghị chi</button></div></div>' + (ds.length ? '<table class="gon"><thead><tr><th>Khoản</th><th class="s">Đề nghị</th><th class="s">Đã trả</th></tr></thead><tbody>' + ds.map(function (r) { return '<tr><td><a href="#/chi/' + encodeURIComponent(r.x['Số']) + '"><b>' + h(r.x['Loại chi']) + '</b></a> ' + nhanChi(r.x) + '<br>' + h(nguoiNhan(r.x)) + '</td><td class="s" data-t="Đề nghị">' + tien(r.phan, r.tt) + '</td><td class="s" data-t="Đã trả">' + tien(r.da, r.tt) + '</td></tr>'; }).join('') + '</tbody></table><div class="tong"><span>Tổng đã trả</span><b class="congchi">' + congTien(ds.map(function (r) { return { tien: r.da, tt: r.tt }; })) + '</b></div>' : '<p class="dem">Chưa có khoản chi nào.</p>') + '</section>';
  }

  /* Vì sao đơn chưa đi tiếp được. Sản xuất chỉ thấy câu báo, không thấy số tiền. */
  function chanThu(x) {
    var t = thuCua(x), b = x['Trạng thái'], ds = []; if (!t) return ds;
    if (b === 'Đã chốt' && !t.choSX) ds.push(['sx', 'Chưa nhận đủ tiền đặt cọc nên chưa chuyển sang sản xuất được.', 'Đang sản xuất']);
    if ((D.danhMuc.dangLam || []).indexOf(b) >= 0 && !t.choGiao) ds.push(['giao', 'Đơn này khách phải trả đủ tiền trước khi giao. Hiện chưa trả đủ nên chưa giao hàng được.', 'Đã xuất giao']);
    if (b === 'Đã xuất giao' && t.choXong === false) ds.push(['thu', 'Khách còn thiếu ' + tien(t.con, x['Tiền tệ']) + ' nên chưa chuyển sang Đã thu tiền được.', 'Đã thu tiền']);
    return ds;
  }
  function khoiChan(x) { return chanThu(x).map(function (c) { return '<div class="bao nhe chan"><span>' + c[1] + '</span>' + (coVaiTro('CEO') ? '<button class="nut nho" data-ngoaile="' + c[0] + '">Duyệt ngoại lệ</button>' : '') + '</div>'; }).join(''); }
  function khoiThu(ma, x) {
    var t = thuCua(x), phieu = (D.thuTien || []).filter(function (p) { return p['Số đơn'] === ma; }), tt = x['Tiền tệ']; if (coVaiTro('SANXUAT') || (!t && !phieu.length)) return '';
    var ghi = t && (D.danhMuc.conThu || []).indexOf(x['Trạng thái']) >= 0 && coVaiTro('CEO', 'KETOAN'), html = '';
    function khoan(ten, phai, da, han) { return '<tr><td><b>' + ten + '</b> ' + (da >= phai ? '<span class="nhan tot">Đã đủ</span>' : '<span class="nhan lam">Chờ thu</span>') + (han ? '<br>' + han : '') + '</td><td class="s" data-t="Phải thu">' + tien(phai, tt) + '</td><td class="s" data-t="Đã thu">' + tien(da, tt) + '</td></tr>'; }
    if (t) {
      var daCoc = Math.min(t.da, t.coc), lau = !t.truocKhiGiao && !x['Hạn thu còn lại'] && !x['Ngày xuất giao'];
      html = '<table class="gon"><thead><tr><th>Khoản</th><th class="s">Phải thu</th><th class="s">Đã thu</th></tr></thead><tbody>' + (t.coc > 0 ? khoan('Đặt cọc ' + so(x['Tỷ lệ đặt cọc (%)']) + '%', t.coc, daCoc, t.hanCoc ? 'Hạn ' + ngay(t.hanCoc) : '') : '') + (t.tong > t.coc ? khoan(t.coc > 0 ? 'Phần còn lại' : 'Cả đơn', Math.round((t.tong - t.coc) * 100) / 100, Math.round((t.da - daCoc) * 100) / 100, (t.truocKhiGiao ? 'Trả trước khi giao' : 'Trả khi hàng lên tàu') + (t.hanCon ? (lau ? ', dự kiến ' : ', hạn ') + ngay(t.hanCon) : '')) : '') + '</tbody></table>' +
        '<div class="tong"><span>' + (t.con < 0 ? 'Khách trả thừa' : 'Còn phải thu') + '</span><b>' + tien(Math.abs(t.con), tt) + '</b></div>';
    }
    var le = [['Cho sản xuất khi chưa đủ cọc', 'Cho sản xuất khi chưa đủ cọc'], ['Cho giao khi chưa trả đủ', 'Cho giao khi chưa trả đủ'], ['Cho thu thiếu', 'Cho kết thúc thu khi còn thiếu']].filter(function (c) { return x[c[0]]; }).map(function (c) { return '<p class="dem">Ngoại lệ, ' + c[1].charAt(0).toLowerCase() + c[1].slice(1) + ': ' + h(x[c[0]]) + '</p>'; }).join('');
    return '<section class="the thu"><div class="dau"><h2 style="margin:0">Tiền thu</h2><div>' + (ghi ? '<button class="nut nho" id="hanthu">Sửa hạn thu</button><button class="nut nho chinh" id="ghithu">Ghi tiền về</button>' : '') + '</div></div>' + html + le +
      phieu.map(function (p) { var huy = !!p['Ngày hủy']; return '<div class="dot" data-phieu="' + h(p['Số phiếu']) + '"><h3>' + h(p['Số phiếu']) + ', ' + ngay(p['Ngày thu']) + (huy ? ' <span class="nhan huy">Đã hủy</span>' : '') + '</h3><small class="dem">Tiền về ' + tien(p['Số tiền về'], p['Tiền tệ']) + (Number(p['Phí ngân hàng']) ? ', phí ngân hàng ' + tien(p['Phí ngân hàng'], p['Tiền tệ']) : '') + (p['Tiền tệ'] === 'VND' ? '' : '<br>Tỷ giá ' + so(p['Tỷ giá']) + ', bằng ' + tien(p['Thành tiền VND'], 'VND')) + (p['Số chứng từ'] ? '<br>Chứng từ ' + h(p['Số chứng từ']) : '') + (p['Ghi chú'] ? '<br>' + h(p['Ghi chú']) : '') + (huy ? '<br>Lý do hủy: ' + h(p['Lý do hủy']) : '') + '</small>' + (ghi && !huy ? '<div class="cuoi"><button class="nut nho" data-huythu>Hủy phiếu</button></div>' : '') + '</div>'; }).join('') + '</section>';
  }
  function noiThu(ma, x) {
    var t = thuCua(x), tt = x['Tiền tệ'];
    function xong(cau) { return function (r) { thay(D.don, function (y) { return y['Số'] === ma; }, r.don); var y = window.scrollY; ve(); window.scrollTo(0, y); bao(cau); }; }
    function lyDo(nhan) { return '<label>' + nhan + '<textarea name="lyDo" required maxlength="1000"></textarea></label>'; }
    $$('[data-ngoaile]').forEach(function (b) { b.onclick = function () {
      var c = chanThu(x).filter(function (y) { return y[0] === b.dataset.ngoaile; })[0];
      nhapNhanh('Duyệt ngoại lệ', '<p style="margin-bottom:14px">' + c[1] + ' Duyệt thì đơn được đi tiếp, lý do ghi vào đơn và nhật ký.</p>' + lyDo('Lý do (bắt buộc)'), null, function (nut, f, dong, hong) { luu(nut, 'duyetNgoaiLe', { ma: ma, v: x._v, viec: c[0], lyDo: layGiaTri(f).lyDo }, function (r) { dong(); xong('Đã duyệt ngoại lệ.')(r); }, hong); }, null, 'Duyệt');
    }; });
    if ($('#hanthu')) $('#hanthu').onclick = function () {
      nhapNhanh('Sửa hạn thu', '<div class="luoi">' + (t.coc > 0 ? truong('hanCoc', 'Hạn đặt cọc', x['Hạn đặt cọc'], 'date') : '') + truong('hanCon', 'Hạn thu phần còn lại', x['Hạn thu còn lại'], 'date') + '</div><p class="dem" style="margin-top:14px">Để trống hạn phần còn lại thì app lấy theo ngày ' + (t.truocKhiGiao ? 'giao dự kiến' : 'xuất giao') + '.</p>', null, function (nut, f, dong, hong) { var g = layGiaTri(f); luu(nut, 'luuHanThu', { ma: ma, v: x._v, hanCoc: g.hanCoc, hanCon: g.hanCon }, function (r) { dong(); xong('Đã lưu hạn thu.')(r); }, hong); }, null, 'Lưu');
    };
    if ($('#ghithu')) $('#ghithu').onclick = function () {
      var goiY = t.coc > t.da ? Math.round((t.coc - t.da) * 100) / 100 : Math.max(0, t.con);
      nhapNhanh('Ghi tiền về, ' + ma, '<div class="luoi">' + truong('ngay', 'Ngày tiền về (bắt buộc)', D.homNay, 'date', 'required max="' + D.homNay + '"') + truong('soTien', 'Số tiền về tài khoản, ' + tt + ' (bắt buộc)', goiY || '', 'number', 'required min="0" step="any" inputmode="decimal"') + truong('phi', 'Phí ngân hàng bị trừ, ' + tt, '', 'number', 'min="0" step="any" inputmode="decimal"') + (tt === 'VND' ? '' : truong('tyGia', 'Tỷ giá ngân hàng (bắt buộc)', '', 'number', 'required min="0" step="any" inputmode="decimal"')) + truong('chungTu', 'Số chứng từ ngân hàng', '', '', 'maxlength="200" autocomplete="off"') + truong('ghiChu', 'Ghi chú', '', '', 'maxlength="1000" autocomplete="off"') + '</div><p class="bao nhe" id="tinhthu" style="margin-top:14px"></p>', function (f) {
        function tinh() { var g = layGiaTri(f), tra = (Number(g.soTien) || 0) + (Number(g.phi) || 0), con = Math.round((t.con - tra) * 100) / 100; $('#tinhthu', f).textContent = 'Tính là khách trả ' + tien(tra, tt) + '. ' + (con > 0 ? 'Đơn còn thiếu ' + tien(con, tt) + '.' : con < 0 ? 'Thừa ' + tien(-con, tt) + ' so với số còn thiếu.' : 'Đơn đã trả đủ.') + (tt !== 'VND' && g.tyGia ? ' Tiền về bằng ' + tien((Number(g.soTien) || 0) * Number(g.tyGia), 'VND') + '.' : ''); }
        f.addEventListener('input', tinh); tinh();
      }, function (nut, f, dong, hong) {
        var g = layGiaTri(f); g.ma = ma; g.v = t.v;
        function gui(n) { luu(n, 'ghiThu', g, function (r) { dong(); xong('Đã ghi tiền về, phiếu ' + r.phieu + '.')(r); }, function (l) { if (l.ma === 'THU_THUA') hoi(l.message + ' Vẫn ghi là khách trả thừa?', 'Vẫn ghi', function () { g.nhanThua = true; gui(nut); }); else hong(l); }); }
        gui(nut);
      }, null, 'Lưu');
    };
    $$('[data-huythu]').forEach(function (b) { b.onclick = function () {
      var so1 = b.closest('[data-phieu]').dataset.phieu, p = D.thuTien.filter(function (y) { return y['Số phiếu'] === so1; })[0];
      nhapNhanh('Hủy phiếu ' + so1, '<p style="margin-bottom:14px">Dùng khi ghi nhầm. Phiếu vẫn được giữ lại, nhưng không tính vào tiền đã thu.</p>' + lyDo('Lý do hủy (bắt buộc)'), null, function (nut, f, dong, hong) { luu(nut, 'huyThu', { so: so1, v: p._v, lyDo: layGiaTri(f).lyDo }, function (r) { dong(); xong('Đã hủy phiếu ' + so1 + '.')(r); }, hong); }, null, 'Hủy phiếu');
    }; });
  }

  /* ----- Danh sách có tìm kiếm ----- */
  var L = { don: { q: '', tt: '' }, khach: { q: '', dong: '', tt: '' }, sp: { q: '', nhom: '' }, chi: { q: '', tt: '' }, ncc: { q: '', nhom: '' } };
  function danhSach(m, l, loc, tatCa, dongHtml, donVi) {
    function hien() {
      var q = tim(l.q).split(/\s+/).filter(Boolean), kq = tatCa.filter(function (x) { return q.every(function (t) { return x.t.indexOf(t) >= 0; }) && loc(x.o); }); if (l.q0 !== JSON.stringify([l.q, l.tt, l.dong, l.nhom])) { l.q0 = JSON.stringify([l.q, l.tt, l.dong, l.nhom]); l.toi = 100; }
      function trang() {
        $('#kq').innerHTML = '<p class="dem">' + so(kq.length) + ' ' + donVi + '</p>' + (kq.length ? '<ul class="ds">' + kq.slice(0, l.toi).map(function (x) { return dongHtml(x.o); }).join('') + '</ul>' : '<p class="trong">Không có kết quả phù hợp. Thử từ khóa ngắn hơn.</p>') + (kq.length > l.toi ? '<div class="cuoi"><button class="nut" id="them">Xem thêm ' + Math.min(100, kq.length - l.toi) + '</button></div>' : '');
        var b = $('#them'); if (b) b.onclick = function () { l.toi += 100; trang(); };
      } trang();
    }
    $$('[data-l]', m).forEach(function (i) { i.value = l[i.dataset.l]; i.oninput = function () { l[i.dataset.l] = i.value; hien(); }; }); hien();
  }
  function oTim(goiY) { return '<input type="search" data-l="q" placeholder="' + goiY + '" aria-label="' + goiY + '">'; }

  /* ----- Khách hàng ----- */
  function dsKhach(m) {
    var sua = coVaiTro('CEO', 'SALES'), gon = !D.khachDong.length;
    if (coVaiTro('SALES') && !D.khach.length) { m.innerHTML = dau('Khách hàng', '<a class="nut chinh" href="#/khach/moi">Thêm khách</a>') + '<p class="bao nhe">Chưa có khách nào được giao cho bạn. Hãy báo CEO phân khách, hoặc thêm khách mới.</p>'; return; }
    m.innerHTML = dau('Khách hàng', (coVaiTro('CEO') ? '<a class="nut" href="#/khach/phan">Phân khách</a>' : '') + (sua ? '<a class="nut chinh" href="#/khach/moi">Thêm khách</a>' : '')) + '<div class="loc">' + oTim('Tìm tên, mã, người liên hệ, email') + (gon ? '' : '<select data-l="dong" aria-label="Dòng sản phẩm">' + luaChon(D.danhMuc.dongSP, '', 'Mọi dòng hàng') + '</select><select data-l="tt" aria-label="Trạng thái">' + luaChon(D.danhMuc.trangThaiKH, '', 'Mọi trạng thái') + '</select>') + '</div><div id="kq"></div>';
    if (gon) { L.khach.dong = ''; L.khach.tt = ''; }
    danhSach(m, L.khach, function (k) { return (!L.khach.dong || nhuCau(k.Ma_KH).some(function (x) { return x.Dong_san_pham === L.khach.dong; })) && (!L.khach.tt || trangThaiKH(k.Ma_KH) === L.khach.tt); },
      D.khach.map(function (k) { return { o: k, t: tim([k.Ma_KH, k.Ma_cu, k.Ten_cong_ty, k.Nguoi_lien_he, k.Email, k.Email_khac, k.Thi_truong, k.Dien_thoai].join(' ')) }; }),
      function (k) { return '<li><a href="#/khach/' + encodeURIComponent(k.Ma_KH) + '"><b>' + h(k.Ten_cong_ty) + '</b><span class="phai">' + nhanKH(trangThaiKH(k.Ma_KH)) + '</span><small>' + h([k.Ma_KH, k.Thi_truong, nhuCau(k.Ma_KH).map(function (x) { return x.Dong_san_pham; }).join(', '), coVaiTro('CEO', 'KETOAN') && k.Nguoi_phu_trach ? 'phụ trách ' + tenNV(k.Nguoi_phu_trach) : ''].filter(Boolean).join(', ')) + '</small></a></li>'; }, 'khách');
  }
  function muc(ten, v) { return v === '' || v == null ? '' : '<dt>' + h(ten) + '</dt><dd>' + v + '</dd>'; }
  function xemKhach(m, ma) {
    var k = khach(ma); if (!k) return khongThay(m, 'khach');
    var sua = coVaiTro('CEO', 'SALES'), dons = D.don.filter(function (x) { return x['Mã KH'] === ma; }).sort(moiNhat), con = D.danhMuc.dongSP.filter(function (d) { return !nhuCau(ma).some(function (x) { return x.Dong_san_pham === d; }); });
    var emails = [k.Email].concat(String(k.Email_khac || '').split(/[;,\s]+/)).filter(function (e) { return /^[^\s@"<>]+@[^\s@"<>]+$/.test(e || ''); });
    m.innerHTML = dau(k.Ten_cong_ty, sua ? '<a class="nut" href="#/khach/' + encodeURIComponent(ma) + '/sua">Sửa</a><a class="nut chinh" href="#/don/moi" id="tao">Tạo báo giá</a>' : '') +
      '<div class="the"><dl>' + muc('Mã khách', h(k.Ma_KH) + (k.Ma_cu ? ' (mã cũ ' + h(k.Ma_cu) + ')' : '')) + muc('Người liên hệ', h(k.Nguoi_lien_he)) + muc('Thị trường', h(k.Thi_truong)) + muc('Email', emails.map(function (e) { return '<a href="mailto:' + h(e) + '">' + h(e) + '</a>'; }).join('<br>')) + muc('Điện thoại', h(k.Dien_thoai)) + muc('WhatsApp', lienKet(k.Link_WhatsApp) ? '<a href="' + h(k.Link_WhatsApp) + '" target="_blank" rel="noopener noreferrer">' + h(k.WhatsApp || 'Mở cuộc trò chuyện') + '</a>' : h(k.WhatsApp)) + muc('Vai trò', h(k.Vai_tro)) + muc('Ưu tiên', h(k.Muc_uu_tien)) + muc('Phụ trách', coVaiTro('SANXUAT') ? '' : h(k.Nguoi_phu_trach ? tenNV(k.Nguoi_phu_trach) : 'Chưa giao')) + muc('Ghi chú', h(k.Ghi_chu)) + '</dl></div>' +
      nhuCau(ma).map(function (x, i) { return '<section class="the" data-i="' + i + '"><div class="dau"><h2 style="margin:0">' + h(x.Dong_san_pham) + ' ' + nhanKH(x.Trang_thai) + '</h2><div>' + (sua ? '<button class="nut nho" data-suadong="' + h(x.Dong_san_pham) + '">Cập nhật</button>' : '') + '</div></div><dl>' + muc('Việc tiếp theo', h(x.Viec_tiep_theo)) + muc('Ngày hẹn', ngay(x.Ngay_hen)) + muc('Sản phẩm', h(x.San_pham)) + muc('Số lượng', h(x.So_luong)) + muc('Lịch sử', h(x.Lich_su_giao_dich)) + '</dl></section>'; }).join('') +
      (sua && con.length ? '<div class="cuoi" style="margin:0 0 20px">' + con.map(function (d) { return '<button class="nut nho" data-suadong="' + h(d) + '">Thêm nhu cầu ' + h(d) + '</button>'; }).join('') + '</div>' : '') +
      '<h2>Đơn hàng</h2>' + (dons.length ? '<ul class="ds">' + dons.map(dongDon).join('') + '</ul>' : '<p class="trong">Chưa có đơn nào.</p>');
    if ($('#tao')) $('#tao').onclick = function () { donMoiCho = ma; };
    $$('[data-suadong]').forEach(function (b) { b.onclick = function () { di('khach/' + encodeURIComponent(ma) + '/nhucau/' + encodeURIComponent(b.dataset.suadong)); }; });
  }
  function tenNV(e) { e = String(e || '').trim(); var x = (D.nhanVien || []).filter(function (y) { return y.email === e.toLowerCase(); })[0]; return x ? x.ten + (x.dung ? '' : ' (đã ngừng)') : e; }
  function dsPhuTrach() { return (D.nhanVien || []).filter(function (x) { return x.dung; }).map(function (x) { return [x.email, x.ten + (x.vaiTro === 'SALES' ? ' (Sales)' : '')]; }); }
  /* Phân khách cho Sales: lọc, đánh dấu nhiều khách rồi giao một lần. */
  function phanKhach(m) {
    if (!coVaiTro('CEO')) return di('khach');
    var nv = dsPhuTrach(), chon = {}, moiSales = (D.nhanVien || []).some(function (x) { return x.dung && x.vaiTro === 'SALES'; }), cu = {};
    D.khach.forEach(function (k) { var e = String(k.Nguoi_phu_trach || '').trim().toLowerCase(); if (e) cu[e] = (cu[e] || 0) + 1; });
    var chua = D.khach.filter(function (k) { return !String(k.Nguoi_phu_trach || '').trim(); }).length;
    m.innerHTML = dau('Phân khách cho Sales') + (moiSales ? '' : '<p class="bao nhe">Chưa có Sales nào trong app. Hãy thêm ở mục <a href="#/quyen">Phân quyền</a> trước.</p>') +
      '<p class="dem">Sales chỉ thấy khách được giao cho mình. ' + (chua ? 'Còn ' + chua + ' khách chưa giao cho ai, hiện chỉ CEO và Kế toán thấy đầy đủ.' : 'Mọi khách đã có người phụ trách.') + '</p>' +
      '<div class="loc"><input type="search" id="pq" placeholder="Tìm tên, mã, thị trường" aria-label="Tìm khách"><select id="pcu" aria-label="Đang giao cho">' + '<option value="*">Mọi khách</option><option value="">Chưa giao</option>' + Object.keys(cu).sort().map(function (e) { return '<option value="' + h(e) + '">' + h(tenNV(e)) + ' (' + cu[e] + ')</option>'; }).join('') + '</select><select id="ptt" aria-label="Thị trường">' + luaChon(khacNhau(D.khach, 'Thi_truong'), '', 'Mọi thị trường') + '</select></div>' +
      '<label class="tich tatca"><input type="checkbox" id="ptat"><span>Chọn tất cả khách đang hiện</span></label><ul class="ds" id="pds"></ul>' +
      '<div class="the giao"><b id="psl"></b><select id="pnhan" aria-label="Giao cho"><option value="*">Giao cho…</option>' + nv.map(function (x) { return '<option value="' + h(x[0]) + '">' + h(x[1]) + '</option>'; }).join('') + '<option value="">Bỏ phân công</option></select><button class="nut chinh" id="pgiao">Giao khách</button></div>';
    var hien = [];
    function dem() { var n = Object.keys(chon).length; $('#psl').textContent = 'Đã chọn ' + n + ' khách'; $('#ptat').checked = !!hien.length && hien.every(function (k) { return chon[k.Ma_KH]; }); }
    function veDS() {
      var q = tim($('#pq').value).trim(), e = $('#pcu').value, t = $('#ptt').value;
      hien = D.khach.filter(function (k) { return (e === '*' || String(k.Nguoi_phu_trach || '').trim().toLowerCase() === e) && (!t || k.Thi_truong === t) && (!q || tim([k.Ma_KH, k.Ten_cong_ty, k.Thi_truong, k.Nguoi_lien_he].join(' ')).indexOf(q) >= 0); });
      $('#pds').innerHTML = hien.map(function (k) { return '<li><label class="tich"><input type="checkbox" value="' + h(k.Ma_KH) + '"' + (chon[k.Ma_KH] ? ' checked' : '') + '><span><b>' + h(k.Ten_cong_ty) + '</b><small>' + h([k.Ma_KH, k.Thi_truong, k.Nguoi_phu_trach ? tenNV(k.Nguoi_phu_trach) : 'chưa giao'].filter(Boolean).join(', ')) + '</small></span></label></li>'; }).join('') || '<li class="khongco">Không có khách nào.</li>'; dem();
    }
    ['#pq', '#pcu', '#ptt'].forEach(function (x) { $(x).addEventListener('input', function () { chon = {}; veDS(); }); }); // đổi bộ lọc thì bỏ chọn, để không giao nhầm khách đang khuất
    $('#pds').addEventListener('change', function (e) { if (e.target.checked) chon[e.target.value] = 1; else delete chon[e.target.value]; dem(); });
    $('#ptat').onchange = function () { var b = this.checked; hien.forEach(function (k) { if (b) chon[k.Ma_KH] = 1; else delete chon[k.Ma_KH]; }); veDS(); };
    $('#pgiao').onclick = function () {
      var ds = Object.keys(chon), e = $('#pnhan').value, nut = this; if (!ds.length) return bao('Hãy chọn ít nhất một khách.', true); if (e === '*') return bao('Hãy chọn người nhận khách.', true);
      hoi(e ? 'Giao ' + ds.length + ' khách cho ' + tenNV(e) + '? Người phụ trách cũ sẽ không thấy các khách này nữa.' : 'Bỏ phân công ' + ds.length + ' khách? Sales sẽ không thấy các khách này nữa.', e ? 'Giao khách' : 'Bỏ phân công', function () {
        luu(nut, 'giaoKhach', { email: e, ds: ds.map(function (x) { return { ma: x, v: khach(x)._v }; }) }, function (r) { r.khach.forEach(function (k) { thay(D.khach, function (y) { return y.Ma_KH === k.Ma_KH; }, k); }); ve(); bao((e ? 'Đã giao ' : 'Đã bỏ phân công ') + r.khach.length + ' khách' + (e ? ' cho ' + tenNV(e) : '') + '.'); });
      });
    };
    veDS();
  }
  /* ----- Chọn từ danh sách, không phải gõ -----
     Ô có nhiều giá trị quen dùng: chọn trong danh sách, hoặc "Khác, tự nhập". Ô input[name] luôn giữ giá trị thật. */
  function khacNhau(ds, c) { return ds.map(function (x) { return String(x[c] || '').trim(); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).sort(function (a, b) { return a.localeCompare(b, 'vi'); }); }
  function gop(a, b) { return a.concat(b || []).filter(function (x, i, t) { return x && t.indexOf(x) === i; }); }
  function cacChon(ds, v) { return luaChon(ds, v || '', 'Chọn') + '<option value="__khac">Khác, tự nhập…</option>'; }
  function truongChon(ten, nhan, v, ds, batBuoc) { return '<label>' + h(nhan) + '<select data-chon' + (batBuoc ? ' required' : '') + '>' + cacChon(ds, v) + '</select><input name="' + h(ten) + '" value="' + h(v) + '" hidden autocomplete="off" aria-label="' + h(nhan) + ', tự nhập"></label>'; }
  document.addEventListener('input', function (e) {
    var s = e.target; if (!s.matches || !s.matches('[data-chon]')) return; var i = s.nextElementSibling, khac = s.value === '__khac';
    i.hidden = !khac; i.required = khac && s.required; i.value = khac ? '' : s.value; if (khac) i.focus();
  }, true);
  var BEN_CANG = ['Hai Phong port, Vietnam', 'Ho Chi Minh City port, Vietnam', 'Noi Bai airport, Hanoi, Vietnam', 'Pefso factory, Hanoi, Vietnam'];
  var DIEU_KHOAN = ['30% deposit, 70% balance when goods are on board', '50% deposit, 50% balance when goods are on board', '30% deposit, 70% balance before delivery', '50% deposit, 50% balance before delivery', '100% payment in advance'];
  /* Hộp chọn có ô tìm và bộ lọc. c: { tieuDe, ds: [{ v, ten, phu, nhom }], nhom, nhieu, trong }. xong nhận một giá trị, hoặc danh sách nếu nhieu. */
  function hopChon(c, xong) {
    var d = document.createElement('dialog'), da = [], MAX = 200; d.className = 'rongra hopchon';
    d.innerHTML = '<h2 tabindex="-1" autofocus>' + h(c.tieuDe) + '</h2><div class="loc"><input type="search" placeholder="Tìm trong danh sách" aria-label="Tìm trong danh sách">' + (c.nhom ? '<select aria-label="' + h(c.tenNhom || 'Nhóm') + '">' + luaChon(c.nhom, '', c.tatCa || 'Tất cả') + '</select>' : '') + '</div><ul class="ds"></ul><div class="cuoi"><button type="button" class="nut chinh"' + (c.nhieu ? '' : ' hidden') + '></button><button type="button" class="nut" data-dong>Đóng</button></div>';
    var o = $('ul', d), q = $('input', d), n = $('select', d), nut = $('.chinh', d), ds = c.ds.map(function (x) { return { x: x, t: tim(x.v + ' ' + x.ten + ' ' + x.phu) }; });
    function dem() { nut.textContent = da.length ? 'Thêm ' + da.length + ' mục đã chọn' : 'Chọn mục cần thêm'; nut.disabled = !da.length; }
    function veDS() {
      var k = tim(q.value).trim().split(/\s+/), r = ds.filter(function (y) { return (!n || !n.value || y.x.nhom === n.value) && k.every(function (w) { return y.t.indexOf(w) >= 0; }); });
      o.innerHTML = r.slice(0, MAX).map(function (y) { var x = y.x, chu1 = '<span><b>' + h(x.ten) + '</b><small>' + h(x.phu) + '</small></span>'; return '<li>' + (c.nhieu ? '<label class="tich"><input type="checkbox" value="' + h(x.v) + '"' + (da.indexOf(x.v) >= 0 ? ' checked' : '') + '>' + chu1 + '</label>' : '<button type="button" class="tich" data-v="' + h(x.v) + '">' + chu1 + '</button>') + '</li>'; }).join('') + (r.length > MAX ? '<li class="khongco">Còn ' + (r.length - MAX) + ' mục nữa. Hãy tìm hoặc lọc để thu gọn.</li>' : r.length ? '' : '<li class="khongco">' + h(c.ds.length ? 'Không tìm thấy mục nào.' : c.trong || 'Danh sách đang trống.') + '</li>');
    }
    q.oninput = veDS; if (n) n.oninput = veDS;
    o.onclick = function (e) { var b = e.target.closest('[data-v]'); if (b) { d.close(); xong(b.dataset.v); } };
    o.onchange = function (e) { var i = da.indexOf(e.target.value); if (e.target.checked && i < 0) da.push(e.target.value); if (!e.target.checked && i >= 0) da.splice(i, 1); dem(); };
    nut.onclick = function () { d.close(); xong(da); }; $('[data-dong]', d).onclick = function () { d.close(); }; d.onclose = function () { d.remove(); };
    veDS(); dem(); document.body.appendChild(d); d.showModal();
  }
  function chonKhach(xong) { hopChon({ tieuDe: 'Chọn khách hàng', nhom: khacNhau(D.khach, 'Thi_truong'), tenNhom: 'Thị trường', tatCa: 'Mọi thị trường', trong: 'Chưa có khách nào trong danh sách của bạn.', ds: D.khach.slice().sort(function (a, b) { return String(a.Ten_cong_ty).localeCompare(String(b.Ten_cong_ty), 'vi'); }).map(function (k) { return { v: k.Ma_KH, ten: k.Ten_cong_ty, phu: [k.Ma_KH, k.Thi_truong, k.Nguoi_lien_he].filter(Boolean).join(', '), nhom: String(k.Thi_truong || '').trim() }; }) }, xong); }
  function chonSP(nhieu, xong) { hopChon({ tieuDe: 'Chọn sản phẩm', nhieu: nhieu, nhom: cacNhom(), tenNhom: 'Nhóm hàng', tatCa: 'Mọi nhóm hàng', ds: D.sanPham.filter(function (s) { return s.Status !== 'Discontinued'; }).map(function (s) { return { v: s.SKU, ten: s['Product Name'] + ', ' + s.Dimensions, phu: [s.SKU, s.Material, s.Color].filter(Boolean).join(', '), nhom: s.Category }; }) }, xong); }

  function truong(ten, nhan, v, kieu, them) { return '<label' + (kieu === 'dai' ? ' class="rong"' : '') + '>' + h(nhan) + (kieu === 'dai' ? '<textarea name="' + h(ten) + '">' + h(v) + '</textarea>' : '<input name="' + h(ten) + '" value="' + h(v) + '" ' + (kieu ? 'type="' + kieu + '" ' : '') + (them || '') + '>') + '</label>'; }
  function layGiaTri(f) { var g = {}; $$('[name]', f).forEach(function (i) { g[i.name] = i.value; }); return g; }
  function phanDoi(f, cu) { var g = layGiaTri(f); Object.keys(g).forEach(function (c) { if (g[c] === cu[c]) delete g[c]; }); return g; }
  function theoDoi(f) { f.addEventListener('input', function () { chuaLuu = true; }); }
  function thay(ds, khop, moi) { var i = ds.findIndex(khop); if (i >= 0) ds[i] = moi; else ds.push(moi); }
  function suaDong(m, ma, dong) {
    if (!khach(ma) || D.danhMuc.dongSP.indexOf(dong) < 0) return khongThay(m, 'khach'); if (!coVaiTro('CEO', 'SALES')) return di('khach');
    var x = nhuCau(ma).filter(function (y) { return y.Dong_san_pham === dong; })[0] || { Trang_thai: 'Hỏi hàng' };
    m.innerHTML = dau(tenKhach(ma) + ': ' + dong) + '<form class="the"><div class="luoi"><label>Trạng thái<select name="Trang_thai">' + luaChon(D.danhMuc.trangThaiKH, x.Trang_thai) + '</select></label>' + truong('Ngay_hen', 'Ngày hẹn liên hệ', x.Ngay_hen, 'date') + truong('Viec_tiep_theo', 'Việc tiếp theo', x.Viec_tiep_theo, 'dai') + '<div class="kem">' + truong('San_pham', 'Sản phẩm quan tâm', x.San_pham) + '<button type="button" class="nut" id="chonsp">Chọn</button></div>' + truong('So_luong', 'Số lượng', x.So_luong) + truong('Lich_su_giao_dich', 'Lịch sử giao dịch', x.Lich_su_giao_dich, 'dai') + '</div><div class="cuoi"><button class="nut chinh">Lưu</button><button type="button" class="nut" id="huy">Hủy</button></div></form>';
    var f = $('form', m), dau0 = layGiaTri(f); theoDoi(f); $('#huy').onclick = function () { chuaLuu = false; di('khach/' + encodeURIComponent(ma)); };
    $('#chonsp').onclick = function () { chonSP(true, function (ds) { var i = $('[name=San_pham]', f), co = i.value.split(',').map(function (y) { return y.trim(); }).filter(Boolean); i.value = gop(co, ds).join(', '); chuaLuu = true; }); };
    f.onsubmit = function (e) { e.preventDefault(); luu($('.chinh', f), 'luuKhachDong', { ma: ma, dongSP: dong, v: x._v, giaTri: phanDoi(f, dau0) }, function (r) { thay(D.khachDong, function (y) { return y.Ma_KH === ma && y.Dong_san_pham === dong; }, r.khachDong); di('khach/' + encodeURIComponent(ma)); bao('Đã lưu.'); }); };
  }
  function cacThiTruong() { return gop(['Việt Nam'], D.danhMuc.thiTruong); }
  function suaKhach(m, ma) {
    var moi = ma === 'moi', k = moi ? {} : khach(ma); if (!k) return khongThay(m, 'khach'); if (!coVaiTro('CEO', 'SALES')) return di('khach');
    m.innerHTML = dau(moi ? 'Thêm khách' : 'Sửa ' + k.Ten_cong_ty) + '<form class="the"><div class="luoi">' + truong('Ten_cong_ty', 'Tên công ty (bắt buộc)', k.Ten_cong_ty, '', 'required') + (moi ? '<label>Quan tâm dòng hàng (bắt buộc)<select id="dsp" required>' + luaChon(D.danhMuc.dongSP, '', 'Chọn') + '</select></label>' : '') + truong('Nguoi_lien_he', 'Người liên hệ', k.Nguoi_lien_he) + truongChon('Thi_truong', 'Thị trường', k.Thi_truong, cacThiTruong()) + truong('Email', 'Email chính', k.Email, 'email') + truong('Email_khac', 'Email khác', k.Email_khac) + truong('Dien_thoai', 'Điện thoại', k.Dien_thoai, 'tel') + truong('WhatsApp', 'WhatsApp', k.WhatsApp, 'tel') + truongChon('Vai_tro', 'Vai trò', k.Vai_tro, D.danhMuc.vaiTroKH || []) + '<label>Mức ưu tiên<select name="Muc_uu_tien">' + luaChon(['Cao', 'Thông thường', 'Rà soát trước'], k.Muc_uu_tien, 'Chưa đặt') + '</select></label>' + (coVaiTro('CEO') ? '<label>Người phụ trách<select name="Nguoi_phu_trach">' + luaChon(dsPhuTrach().concat(k.Nguoi_phu_trach && !dsPhuTrach().some(function (y) { return y[0] === k.Nguoi_phu_trach; }) ? [[k.Nguoi_phu_trach, tenNV(k.Nguoi_phu_trach)]] : []), k.Nguoi_phu_trach, 'Chưa giao') + '</select></label>' : '') + truong('Ghi_chu', 'Ghi chú', k.Ghi_chu, 'dai') + '</div><div class="cuoi"><button class="nut chinh">Lưu</button><a class="nut" href="#/khach' + (moi ? '' : '/' + encodeURIComponent(ma)) + '">Hủy</a></div></form>';
    var f = $('form', m), dau0 = layGiaTri(f); theoDoi(f);
    f.onsubmit = function (e) { e.preventDefault(); luu($('.chinh', f), 'luuKhach', { ma: moi ? '' : ma, v: k._v, dongSP: moi ? $('#dsp').value : '', giaTri: phanDoi(f, dau0) }, function (r) { thay(D.khach, function (x) { return x.Ma_KH === r.khach.Ma_KH; }, r.khach); if (r.khachDong) D.khachDong.push(r.khachDong); di('khach/' + r.khach.Ma_KH); bao(moi ? 'Đã thêm khách ' + r.khach.Ma_KH + '.' : 'Đã lưu.'); }); };
  }

  /* ----- Sản phẩm ----- */
  // Cả công ty chỉ có 4 nhóm hàng (cột Category). Rổ, lót và mọi phụ kiện làm bánh đều thuộc Banneton. Cột Subcategory chỉ là loại chi tiết, không dùng làm nhóm.
  var TEN_NHOM = { Banneton: 'Banneton', Rattan: 'Que khuếch tán', Bamboo: 'Bát tre', PVC: 'Túi PVC' };
  function tenNhom(x) { return TEN_NHOM[x] || x; }
  function cacNhom() { return D.danhMuc.nhomSP.map(function (x) { return [x, tenNhom(x)]; }); }
  function dsSP(m) {
    m.innerHTML = dau('Sản phẩm', (D.giaThanh ? '<a class="nut" href="#/giathanh">Giá thành</a>' : '') + (coVaiTro('CEO', 'SALES') ? '<a class="nut chinh" href="#/sanpham/moi">Thêm sản phẩm</a>' : '')) + '<div class="loc">' + oTim('Tìm mã, tên, kích thước') + '<select data-l="nhom" aria-label="Nhóm hàng">' + luaChon(cacNhom(), '', 'Mọi nhóm hàng') + '</select></div><div id="kq"></div>';
    danhSach(m, L.sp, function (s) { return !L.sp.nhom || s.Category === L.sp.nhom; }, D.sanPham.map(function (s) { return { o: s, t: tim([s.SKU, s['Product Name'], s.Dimensions, s.Material, s.Subcategory, tenNhom(s.Category)].join(' ')) }; }),
      function (s) { return '<li><a href="#/sanpham/' + encodeURIComponent(s.SKU) + '"><b>' + h(s.SKU) + '</b><small class="phai">' + h(s.Dimensions) + '</small><small>' + h(s['Product Name']) + '</small></a></li>'; }, 'sản phẩm');
  }
  function xemSP(m, ma) {
    var s = sp(ma); if (!s) return khongThay(m, 'sanpham'); var g = s['Matching SKU'];
    m.innerHTML = dau(s.SKU, D.giaThanh ? '<a class="nut" href="#/giathanh/sp/' + encodeURIComponent(s.SKU) + '">Giá thành</a>' : '') + '<div class="the"><dl>' + muc('Tên', h(s['Product Name'])) + muc('Kích thước', h(s.Dimensions)) + muc('Nhóm hàng', h(tenNhom(s.Category))) + muc('Loại', h(s.Subcategory)) + muc('Vật liệu', h(s.Material)) + muc('Màu', h(s.Color)) + muc('Đơn vị', h(s.Unit)) + muc('MOQ', h(s.MOQ)) + muc('Đóng gói', h(s.Packing)) + muc('Mô tả', h(s.Description)) + muc('Đi kèm', g ? '<a href="#/sanpham/' + encodeURIComponent(g) + '">' + h(g) + '</a>' : '') + muc('Trạng thái', h({ Draft: 'Bản nháp, chờ duyệt', 'Pending Approval': 'Chờ duyệt', Approved: 'Đã duyệt', Active: 'Đang bán', 'Temporarily Unavailable': 'Tạm ngừng', Discontinued: 'Ngừng bán' }[s.Status] || s.Status)) + '</dl></div><p class="dem">Muốn sửa hoặc duyệt sản phẩm, mở file Product Master.</p>';
  }

  /* Gợi ý mã theo các mã cùng loại, cùng hình đã có: BN-R + 240 + -01. Chưa có tiền lệ thì để trống. */
  function goiYMa(g) {
    var dem = {}, tot = ''; D.sanPham.forEach(function (s) { var m = /^([A-Z]{2}-[A-Z]+)\d*-\d{2}$/.exec(s.SKU); if (m && s.Category === g.Category && tim(s.Subcategory) === tim(g.Subcategory.trim()) && (s.Shape || '') === g.Shape) dem[m[1]] = (dem[m[1]] || 0) + 1; });
    Object.keys(dem).forEach(function (k) { if (!tot || dem[k] > dem[tot]) tot = k; });
    var cac = (g.Dimensions.match(/\d+(?:[.,]\d+)?/g) || []).map(function (x) { return parseFloat(x.replace(',', '.')); });
    if (!tot && g.Category !== 'Banneton') { // que mây, tre: RT hoặc BM + chữ đầu tiếng Anh của loại + cạnh dài nhất
      var tu = tim(g.Subcategory).toUpperCase().match(/[A-Z]+/g); if (tu) tot = D.danhMuc.dauMa[g.Category][0] + '-' + (tu.length > 1 ? tu.map(function (x) { return x[0]; }).join('') : tu[0].slice(0, 2)).slice(0, 4);
    }
    if (!tot || !cac.length) return ''; var c = g.Category === 'Banneton' ? cac[0] : Math.max.apply(null, cac);
    var mm = String(Math.round(c * (/\d\s*mm\b/i.test(g.Dimensions) ? 1 : 10))); while (mm.length < 3) mm = '0' + mm;
    for (var i = 1; i < 100; i++) { var ma = tot + mm + '-' + (i < 10 ? '0' : '') + i; if (!sp(ma)) return ma; } return '';
  }
  var LOAI_SAN = { Banneton: ['Basket', 'Liner', 'Accessory'], Rattan: ['Diffuser reeds'], Bamboo: ['Bowl'], PVC: ['Tote bag'] };
  function cacLoai(nhom) { return gop(khacNhau(D.sanPham.filter(function (s) { return s.Category === nhom; }), 'Subcategory'), LOAI_SAN[nhom]); }
  function formSP(ten) {
    return '<div class="luoi"><label>Nhóm hàng (bắt buộc)<select name="Category" required>' + luaChon(cacNhom(), D.danhMuc.nhomSP[0]) + '</select></label>' + truongChon('Subcategory', 'Loại chi tiết (bắt buộc)', '', cacLoai(D.danhMuc.nhomSP[0]), true) + truong('Product Name', 'Tên tiếng Anh, in trên báo giá (bắt buộc)', ten, '', 'required') + '<label>Hình dạng<select name="Shape">' + luaChon(['Round', 'Oval', 'Oblong', 'Baguette'], '', 'Không áp dụng') + '</select></label>' + truong('Dimensions', 'Kích thước (bắt buộc)', '', '', 'required placeholder="Ø24 × H8 cm"') + '<label>Đơn vị (bắt buộc)<select name="Unit" required>' + luaChon(['piece', 'pack', 'set', 'kg'], 'piece') + '</select></label>' + truongChon('Material', 'Vật liệu (tiếng Anh)', '', khacNhau(D.sanPham, 'Material')) + truongChon('Color', 'Màu', '', khacNhau(D.sanPham, 'Color')) + truong('MOQ', 'MOQ', '', '', 'inputmode="numeric"') + truongChon('Packing', 'Đóng gói', '', khacNhau(D.sanPham, 'Packing')) + '<label class="rong">Mã sản phẩm (bắt buộc)<input name="SKU" required autocomplete="off" autocapitalize="characters" placeholder="BN-R240-01"><small class="dem" id="goima"></small></label></div>';
  }
  function noiFormSP(f) {
    var ma = $('[name=SKU]', f), tuSua = false; ma.addEventListener('input', function () { tuSua = !!ma.value; });
    $('[name=Category]', f).addEventListener('input', function () { var i = $('[name=Subcategory]', f), s = i.previousElementSibling; s.innerHTML = cacChon(cacLoai(this.value), ''); i.value = ''; i.hidden = true; i.required = false; });
    f.addEventListener('input', function (e) { if (e.target === ma || tuSua) return; var g = goiYMa(layGiaTri(f)); ma.value = g; $('#goima', f).textContent = g ? 'App gợi ý theo các mã cùng loại. Anh/chị sửa được.' : 'Nhập đủ loại và kích thước để app gợi ý mã, hoặc tự nhập theo dạng ' + D.danhMuc.dauMa[$('[name=Category]', f).value][0] + '-R185-01.'; });
  }
  function suaSP(m) {
    if (!coVaiTro('CEO', 'SALES')) return di('sanpham');
    m.innerHTML = dau('Thêm sản phẩm') + '<form class="the">' + formSP('') + '<div class="cuoi"><button class="nut chinh">Lưu</button><a class="nut" href="#/sanpham">Hủy</a></div></form>';
    var f = $('form', m); theoDoi(f); noiFormSP(f);
    f.onsubmit = function (e) { e.preventDefault(); luu($('.chinh', f), 'luuSanPham', { giaTri: layGiaTri(f) }, function (r) { D.sanPham.push(r.sanPham); di('sanpham/' + encodeURIComponent(r.sanPham.SKU)); bao('Đã thêm sản phẩm ' + r.sanPham.SKU + '.'); }); };
  }
  /* Hộp nhập nhanh, mở ngay trong lúc làm báo giá. xong(ma) nhận mã khách hoặc mã sản phẩm. */
  function nhapNhanh(tieuDe, truongHtml, noi, gui, dungCu, nutLuu) {
    var d = document.createElement('dialog'); d.className = 'rongra';
    d.innerHTML = '<form><h2>' + h(tieuDe) + '</h2><div class="loi0"></div>' + truongHtml + '<div class="cuoi"><button class="nut chinh">' + (nutLuu || 'Lưu và dùng') + '</button><button type="button" class="nut" data-dong>Đóng</button></div></form>';
    var f = $('form', d); d.onclose = function () { d.remove(); }; $('[data-dong]', d).onclick = function () { d.close(); };
    document.body.appendChild(d); d.showModal(); if (noi) noi(f);
    f.onsubmit = function (e) {
      e.preventDefault(); var giu = chuaLuu; $('.loi0', d).innerHTML = '';
      gui($('.chinh', f), f, function () { chuaLuu = giu; d.close(); }, function (l) {
        $('.loi0', d).innerHTML = '<div class="bao">' + h(l.message) + (l.trung ? '<br><button type="button" class="nut nho" style="margin-top:8px">Dùng ' + h(l.trung) + '</button>' : '') + '</div>'; d.scrollTop = 0;
        var b = $('.loi0 button', d); if (b) b.onclick = function () { if (dungCu(l.trung)) d.close(); else { $('.loi0', d).innerHTML = '<div class="bao">Mục này vừa được người khác thêm. Hãy lưu báo giá đang làm, rồi tải lại dữ liệu.</div>'; } };
      });
    };
  }

  /* ----- Đơn hàng ----- */
  var donMoiCho = '';
  function dsDon(m) {
    m.innerHTML = dau('Đơn hàng', coVaiTro('CEO', 'SALES') ? '<a class="nut chinh" href="#/don/moi">Tạo báo giá</a>' : '') + '<div class="loc">' + oTim('Tìm số đơn, PO, khách, mã hàng') + '<select data-l="tt" aria-label="Trạng thái">' + luaChon(D.danhMuc.trangThaiDon.concat(['Đã hủy']), '', 'Mọi trạng thái') + '</select></div><div id="kq"></div>';
    danhSach(m, L.don, function (x) { return !L.don.tt || (daHuy(x) ? 'Đã hủy' : x['Trạng thái']) === L.don.tt; }, D.don.slice().sort(moiNhat).map(function (x) { return { o: x, t: tim([x['Số'], x['Mã KH'], tenKhach(x['Mã KH']), x['Số báo giá'], x['PO khách'], dongCua(x['Số']).map(function (l) { return l.SKU; }).join(' ')].join(' ')) }; }), dongDon, 'đơn');
  }
  function xemDon(m, ma) {
    var x = don(ma); if (!x) return khongThay(m, 'don');
    var DS = D.danhMuc.trangThaiDon, i = DS.indexOf(x['Trạng thái']), sau = DS[i + 1], truoc = DS[i - 1], coGia = x['Tổng tiền'] !== undefined, dong = dongCua(ma), t = x['Tiền tệ'];
    var coLai = D.goiYGia && coVaiTro('CEO') && i === 0 && !daHuy(x); // bảng lãi: chỉ CEO, lúc còn ở bước Báo giá
    var huy = daHuy(x), het = hetHan(x), hang = dotCua(ma), dangLam = !huy && (D.danhMuc.dangLam || []).indexOf(x['Trạng thái']) >= 0, chua = choDuyet(x), tien1 = sau && !huy && !chua && !het && D.danhMuc.duocChuyen[sau].indexOf(D.nguoi.vaiTro) >= 0 && !chanThu(x).some(function (c) { return c[2] === sau; }), lui = truoc && !huy && coVaiTro('CEO'), sua = !huy && x['Trạng thái'] === 'Báo giá' && coVaiTro('CEO', 'SALES');
    var huyDuoc = !huy && (i === 0 ? coVaiTro('CEO', 'SALES') : dangLam && coVaiTro('CEO')) && !hang.some(function (d) { return d.xong; }), suaPO = !huy && coVaiTro('CEO', 'SALES');
    m.innerHTML = dau(ma, (coGia && !huy ? '<a class="nut" href="#/don/' + encodeURIComponent(ma) + '/baogia">Báo giá PDF</a>' : '') + (sua ? '<a class="nut" href="#/don/' + encodeURIComponent(ma) + '/sua">Sửa</a>' : '') + ((chua || het) && coVaiTro('CEO') ? '<button class="nut chinh" data-duyet>' + (het ? 'Duyệt lại giá' : 'Duyệt giá') + '</button>' : '') + (huy && coVaiTro('CEO') ? '<button class="nut" id="khoiphuc">Khôi phục đơn</button>' : '') + (tien1 ? '<button class="nut chinh" data-sang="' + h(sau) + '">Chuyển sang ' + h(sau) + '</button>' : '')) +
      '<ol class="buoc">' + DS.map(function (s, j) { return '<li class="' + (j < i ? 'qua' : j === i ? 'nay' : '') + '"' + (j === i ? ' aria-current="step"' : '') + '>' + h(s) + '</li>'; }).join('') + '</ol>' +
      (huy ? '<p class="bao">Đơn đã hủy ngày ' + ngay(x['Ngày hủy']) + ', người hủy ' + h(x['Người hủy']) + '.' + (x['Lý do hủy'] ? ' Lý do: ' + h(x['Lý do hủy']) : '') + '</p>' : '') +
      (coGia && i === 0 && !huy ? '<p class="bao nhe">' + (chua ? 'Báo giá chưa được duyệt nên chưa gửi khách được.' : het ? 'Báo giá đã hết hiệu lực từ sau ngày ' + ngay(hanBaoGia(x)) + ' nên không chốt được. ' + (coVaiTro('CEO') ? 'Duyệt lại thì hiệu lực tính lại từ hôm nay.' : 'Cần CEO duyệt lại giá.') : 'Giá đã được ' + h(x['Duyệt giá']) + ' duyệt ngày ' + ngay(x['Ngày duyệt']) + '. Báo giá gửi khách được. Nếu sửa, phải duyệt lại.') + '</p>' : '') +
      (coGia && i === 0 && !huy && x['Cách thu còn lại'] === 'Khi hàng lên tàu' && trongNuoc(khach(x['Mã KH'])) ? '<p class="bao nhe">Khách trong nước nhưng báo giá này chọn thu phần còn lại khi hàng lên tàu. Theo quy định, khách trong nước trả đủ trước khi giao.</p>' : '') + khoiChan(x) +
      '<div class="the"><dl>' + muc('Khách hàng', '<a href="#/khach/' + encodeURIComponent(x['Mã KH']) + '">' + h(tenKhach(x['Mã KH'])) + '</a>') + muc('Ngày tạo', ngay(x['Ngày'])) + muc('Giao dự kiến', hanDon(x).replace('Giao ', '')) + muc('Số PO khách', suaPO ? '<span class="po"><span>' + h(x['PO khách'] || 'Chưa có') + '</span><button class="nut nho" id="suapo">' + (x['PO khách'] ? 'Sửa PO' : 'Nhập PO') + '</button></span>' : h(x['PO khách'])) + muc('Số báo giá', h(x['Số báo giá'])) + (coGia ? muc('Hiệu lực', (x['Hiệu lực (ngày)'] || D.danhMuc.hieuLuc) + ' ngày kể từ ngày duyệt') : '') + muc('Giao hàng', h([x['Incoterms'], x['Nơi giao']].filter(Boolean).join(' '))) + muc('Thanh toán', h(x['Điều khoản thanh toán'])) + muc('Đặt cọc', x['Tỷ lệ đặt cọc (%)'] === '' || x['Tỷ lệ đặt cọc (%)'] === undefined ? '' : so(x['Tỷ lệ đặt cọc (%)']) + '%') + (coGia ? muc('Phần còn lại thu', h(x['Cách thu còn lại'])) : '') + muc('Cập nhật', ngay(x['Ngày sửa']) + ' ' + h(x['Người sửa'])) + '</dl></div>' +
      '<div class="the"><table class="gon"><thead><tr><th>Sản phẩm</th><th class="s">Số lượng</th>' + (coGia ? '<th class="s">Đơn giá</th><th class="s">Thành tiền</th>' : '') + '</tr></thead><tbody>' + dong.map(function (l) { var s = sp(l.SKU); return '<tr><td><b>' + h(l.SKU) + '</b><br>' + h(s ? s['Product Name'] + ', ' + s.Dimensions : '') + (l['Lý do giá thấp'] && !coLai ? '<br><small class="dem">Lý do giá thấp: ' + h(l['Lý do giá thấp']) + '</small>' : '') + '</td><td class="s" data-t="Số lượng">' + so(l['Số lượng']) + '</td>' + (coGia ? '<td class="s" data-t="Đơn giá">' + so(l['Đơn giá']) + '</td><td class="s" data-t="Thành tiền">' + tien(l['Thành tiền'], t) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table>' + (coGia ? (x['Phí vận chuyển'] ? '<div class="tong" style="font-size:16px"><span>Phí vận chuyển</span><span>' + tien(x['Phí vận chuyển'], t) + '</span></div>' : '') + '<div class="tong"><span>Tổng tiền</span><b>' + tien(x['Tổng tiền'], t) + '</b></div>' : '') + '</div>' +
      (coLai ? '<section id="gtlai"></section>' : '') + khoiThu(ma, x) + khoiChi(ma) + (dangLam || hang.length ? khoiGiao(ma, hang, dangLam, (thuCua(x) || {}).choGiao === false) : '') +
      (lui || huyDuoc ? '<div class="cuoi duoi">' + (lui ? '<button class="nut nho" data-sang="' + h(truoc) + '">Đưa về ' + h(truoc) + '</button>' : '') + (huyDuoc ? '<button class="nut nho" id="huydon">Hủy đơn</button>' : '') + '</div>' : '');
    if (coLai) GT.bangLai($('#gtlai'), ma, x._v, t); noiDuyet(ma, x); noiGiao(ma, x, hang); noiHuy(ma, x); noiThu(ma, x); if ($('#chichodon')) $('#chichodon').onclick = function () { chiChoDon = huy ? '' : ma; di('chi/moi'); };
    $$('[data-sang]').forEach(function (b) { b.onclick = function () {
      var thieu = b.dataset.sang === 'Đã xuất giao' && b.dataset.sang === sau && hang.length ? demGiao(ma).filter(function (g) { return g.con; }).map(function (g) { return g.l.SKU + ' còn ' + so(g.con); }).join('; ') : '';
      if (thieu && !coVaiTro('CEO')) return bao('Đơn chưa giao đủ: ' + thieu + '. Hãy ghi số giao thật. Nếu khách đồng ý nhận thiếu thì CEO chuyển.', true);
      hoi(thieu ? 'Đơn chưa giao đủ: ' + thieu + '. Khách đồng ý nhận thiếu và vẫn chuyển sang "Đã xuất giao"?' : 'Chuyển đơn ' + ma + ' sang "' + b.dataset.sang + '"?', 'Chuyển', function () { luu(b, 'chuyenTrangThai', { ma: ma, v: x._v, sang: b.dataset.sang, nhanThieu: !!thieu }, function (r) { thay(D.don, function (y) { return y['Số'] === ma; }, r.don); ve(); bao('Đơn đã chuyển sang ' + r.don['Trạng thái'] + '.'); }); }); }; });
  }
  function noiHuy(ma, x) {
    function xong(cau) { return function (r) { thay(D.don, function (y) { return y['Số'] === ma; }, r.don); ve(); bao(cau); }; }
    if ($('#suapo')) $('#suapo').onclick = function () {
      nhapNhanh('Số PO của khách', truong('po', 'Số PO ghi trên đơn đặt hàng của khách', x['PO khách'], '', 'maxlength="100" autocomplete="off"'), null, function (nut, f, dong, hong) { luu(nut, 'luuPO', { ma: ma, v: x._v, po: layGiaTri(f).po }, function (r) { dong(); xong('Đã lưu số PO.')(r); }, hong); }, null, 'Lưu');
    };
    var daTra = (thuCua(x) || {}).da || 0;
    if ($('#huydon')) $('#huydon').onclick = function () {
      nhapNhanh('Hủy đơn ' + ma, '<p style="margin-bottom:14px">Đơn vẫn được giữ lại và ghi vào nhật ký. Chỉ CEO khôi phục được.</p>' + (daTra > 0 ? '<p class="bao">Khách đã trả ' + tien(daTra, x['Tiền tệ']) + '. App không tự hoàn tiền. Hãy ghi rõ hoàn hay giữ trong lý do.</p>' : '') + '<label>Lý do hủy (bắt buộc)<textarea name="lyDo" required maxlength="1000"></textarea></label>', null, function (nut, f, dong, hong) { luu(nut, 'huyDon', { ma: ma, v: x._v, lyDo: layGiaTri(f).lyDo, bietTien: daTra > 0 }, function (r) { dong(); xong('Đã hủy đơn ' + ma + '.')(r); }, hong); }, null, 'Hủy đơn');
    };
    if ($('#khoiphuc')) $('#khoiphuc').onclick = function () { var b = this; hoi('Khôi phục đơn ' + ma + ' về bước "' + x['Trạng thái'] + '"?', 'Khôi phục', function () { luu(b, 'khoiPhucDon', { ma: ma, v: x._v }, xong('Đã khôi phục đơn ' + ma + '.')); }); };
  }

  /* ----- Đợt giao hàng ----- */
  function nhanDot(d) { var n = cachNgay(d.ngay); return d.xong ? '<span class="nhan tot">Đã giao</span>' : n !== null && n < 0 ? '<span class="nhan huy">Trễ ' + -n + ' ngày</span>' : '<span class="nhan lam">Chờ giao</span>'; }
  function khoiGiao(ma, hang, dangLam, chan) {
    var dat = dangLam && coVaiTro('CEO', 'SALES', 'SANXUAT'), ghi = dangLam && coVaiTro('CEO', 'SANXUAT'), ten = {}; dongCua(ma).forEach(function (l) { ten[l['Dòng']] = l.SKU; });
    return '<section class="the gh"><div class="dau"><h2 style="margin:0">Giao hàng</h2><div>' + (dat ? '<button class="nut nho" id="themdot">Thêm đợt giao</button>' : '') + '</div></div>' + (hang.length ?
      '<table class="gon"><thead><tr><th>Sản phẩm</th><th class="s">Đặt</th><th class="s">Đã giao</th><th class="s">Còn phải giao</th></tr></thead><tbody>' + demGiao(ma).map(function (g) { return '<tr><td><b>' + h(g.l.SKU) + '</b>' + (g.giao > g.dat ? ' <span class="tre">Giao vượt ' + so(g.giao - g.dat) + '</span>' : g.xep > g.dat ? ' <span class="tre">Các đợt vượt số đặt ' + so(g.xep - g.dat) + '</span>' : '') + '</td><td class="s" data-t="Đặt">' + so(g.dat) + '</td><td class="s" data-t="Đã giao">' + so(g.giao) + '</td><td class="s" data-t="Còn phải giao">' + so(g.con) + '</td></tr>'; }).join('') + '</tbody></table>' +
      hang.map(function (d) {
        return '<div class="dot" data-dot="' + d.so + '"><h3>Đợt ' + d.so + ' ' + nhanDot(d) + '</h3><small class="dem">Dự kiến ' + (ngay(d.ngay) || 'chưa có ngày') + (d.thuc ? ', giao thật ' + ngay(d.thuc) : '') + (d.chungTu ? ', chứng từ ' + h(d.chungTu) : '') + '</small><ul>' + d.dong.map(function (r) { return '<li>' + h(ten[r['Dòng']] || 'Dòng ' + r['Dòng']) + ': dự kiến ' + so(r['SL dự kiến']) + (d.xong ? ', đã giao <b>' + so(r['SL giao thật'] || 0) + '</b>' : '') + '</li>'; }).join('') + '</ul>' + (d.ghiChu ? '<small class="dem">' + h(d.ghiChu) + '</small>' : '') +
          ((ghi && !(chan && !d.xong)) || (dat && !d.xong) ? '<div class="cuoi">' + (ghi && !(chan && !d.xong) ? '<button class="nut nho' + (d.xong ? '' : ' chinh') + '" data-ghi>' + (d.xong ? 'Sửa số đã giao' : 'Ghi đã giao') + '</button>' : '') + (dat && !d.xong ? '<button class="nut nho" data-suadot>Sửa đợt</button><button class="nut nho" data-bo>Bỏ đợt</button>' : '') + '</div>' : '') + '</div>';
      }).join('') : '<p class="dem">Chưa chia đợt. Nếu giao một lần thì không cần thêm đợt.</p>') + '</section>';
  }
  function noiGiao(ma, x, hang) {
    function nhan(cau) { return function (r) { D.giaoHang = (D.giaoHang || []).filter(function (y) { return y['Số đơn'] !== ma; }).concat(r.giaoHang); var y = window.scrollY; ve(); window.scrollTo(0, y); bao(cau); }; }
    function oSo(ds) { return ds.map(function (o) { var s = sp(o.sku); return '<label class="rong">' + h(o.sku + (s ? ', ' + s['Product Name'] + ' ' + s.Dimensions : '')) + '<input data-mh="' + h(o.dong) + '" type="number" min="0" step="1" required inputmode="numeric" value="' + h(o.sl) + '"><small class="dem">' + h(o.nhac) + '</small></label>'; }).join(''); }
    function laySo(f) { return $$('[data-mh]', f).map(function (i) { return { dong: Number(i.dataset.mh), sl: Number(i.value) }; }); }
    function theo(d, r) { return demGiao(ma).filter(function (g) { return Number(g.l['Dòng']) === Number(r['Dòng']); })[0]; }
    function formDot(d) {
      var ds = demGiao(ma).map(function (g) { var r = d && d.dong.filter(function (y) { return Number(y['Dòng']) === Number(g.l['Dòng']); })[0], cu = r ? Number(r['SL dự kiến']) || 0 : 0, con = Math.max(0, g.dat - g.xep + cu); return { dong: g.l['Dòng'], sku: g.l.SKU, sl: d ? cu : con, nhac: 'Đặt ' + so(g.dat) + ', chưa xếp vào đợt khác ' + so(con) + '. Không đi đợt này thì để 0.' }; });
      var n = d ? d.so : hang.reduce(function (t, y) { return Math.max(t, y.so); }, 0) + 1;
      nhapNhanh((d ? 'Sửa đợt ' : 'Thêm đợt ') + n, '<div class="luoi">' + truong('ngay', 'Ngày giao dự kiến (bắt buộc)', d ? d.ngay : hang.length ? '' : x['Ngày giao dự kiến'], 'date', 'required') + oSo(ds) + truong('ghiChu', 'Ghi chú', d ? d.ghiChu : '', 'dai') + '</div>', null, function (nut, f, dong, hong) {
        var g = layGiaTri(f); luu(nut, 'luuDot', { ma: ma, dot: n, v: d ? d.v : '', ngay: g.ngay, ghiChu: g.ghiChu, dong: laySo(f) }, function (r) { dong(); nhan('Đã lưu đợt ' + n + '.')(r); }, hong);
      }, null, 'Lưu');
    }
    function formGhi(d) {
      nhapNhanh((d.xong ? 'Sửa số đã giao, đợt ' : 'Ghi đã giao, đợt ') + d.so, '<div class="luoi">' + truong('ngay', 'Ngày giao thật', d.thuc || D.homNay, 'date', 'max="' + D.homNay + '"') + truong('chungTu', 'Số chứng từ', d.chungTu, '', 'maxlength="200" autocomplete="off"') + oSo(d.dong.map(function (r) { var g = theo(d, r); return { dong: r['Dòng'], sku: g ? g.l.SKU : 'Dòng ' + r['Dòng'], sl: d.xong ? r['SL giao thật'] || 0 : r['SL dự kiến'], nhac: 'Dự kiến ' + so(r['SL dự kiến']) }; })) + '</div>' + (d.xong ? '<p class="dem" style="margin-top:14px">Nếu ghi nhầm đợt chưa giao: xóa ngày và để mọi số bằng 0.</p>' : ''), null, function (nut, f, dong, hong) {
        var g = layGiaTri(f); luu(nut, 'ghiGiao', { ma: ma, dot: d.so, v: d.v, ngay: g.ngay, chungTu: g.chungTu, dong: laySo(f) }, function (r) { dong(); nhan('Đã lưu số giao của đợt ' + d.so + '.')(r); }, hong);
      }, null, 'Lưu');
    }
    if ($('#themdot')) $('#themdot').onclick = function () { formDot(null); };
    $$('[data-dot]').forEach(function (o) {
      var d = hang.filter(function (y) { return y.so === Number(o.dataset.dot); })[0], g = $('[data-ghi]', o), s = $('[data-suadot]', o), b = $('[data-bo]', o);
      if (g) g.onclick = function () { formGhi(d); }; if (s) s.onclick = function () { formDot(d); };
      if (b) b.onclick = function () { hoi('Bỏ đợt ' + d.so + ' của đơn ' + ma + '? Nội dung cũ vẫn còn trong nhật ký.', 'Bỏ đợt', function () { luu(b, 'boDot', { ma: ma, dot: d.so, v: d.v }, nhan('Đã bỏ đợt ' + d.so + '.')); }); };
    });
  }
  function noiDuyet(ma, x) {
    var b = $('[data-duyet]'); if (!b) return;
    function hop(nhac) { hoi('Duyệt giá ' + ma + ' cho ' + tenKhach(x['Mã KH']) + ', tổng ' + tien(x['Tổng tiền'], x['Tiền tệ']) + '? Sau khi duyệt, Sales gửi được cho khách.' + nhac, 'Duyệt giá', function () { luu(b, 'duyetGia', { ma: ma, v: x._v }, function (r) { thay(D.don, function (y) { return y['Số'] === ma; }, r.don); ve(); bao('Đã duyệt giá ' + ma + '.'); }); }); }
    b.onclick = function () { if (!D.goiYGia) return hop(''); b.disabled = true; GT.nhacDuyet(ma, x._v, function (nhac) { if (!document.contains(b)) return; b.disabled = false; hop(nhac); }); };
  }
  var LOGO = new Image(); LOGO.src = 'logo.png'; // logo màu cho báo giá
  function xemBaoGia(m, ma) {
    var x = don(ma); if (!x) return khongThay(m, 'don'); if (x['Tổng tiền'] === undefined || daHuy(x)) return di('don/' + ma);
    var B = window.PEFSO_BAO_GIA, k = khach(x['Mã KH']) || { Ten_cong_ty: x['Mã KH'] }, b = B.noiDung(x, dongCua(ma), k, sp, D.congTy || {}, D.nguoi), logo = LOGO.src, chua = choDuyet(x);
    if (chua) { m.innerHTML = dau('Báo giá ' + b.so, coVaiTro('CEO') ? '<button class="nut chinh" data-duyet>Duyệt giá</button>' : '') + '<p class="bao nhe">Bản xem trước. CEO duyệt giá xong mới tải và gửi khách được.</p>' + B.html(b, h, h(logo), true); noiDuyet(ma, x); return; }
    var thu = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(k.Email || '') + '&su=' + encodeURIComponent('PEFSO quotation ' + b.so) + '&body=' + encodeURIComponent('Dear ' + (k.Nguoi_lien_he || 'Sir or Madam') + ',\n\nThank you for your interest in our products. Please find our quotation ' + b.so + ' attached.\n\nIf you would like us to change any item, quantity or delivery term, just let me know.\n\nBest regards,\n' + D.nguoi.ten + '\n' + b.cty.ten);
    m.innerHTML = dau('Báo giá ' + b.so, '<button class="nut chinh" id="taipdf">Tải PDF</button><button class="nut" id="guipdf" hidden>Gửi file</button><a class="nut" target="_blank" rel="noopener noreferrer" href="' + h(thu) + '">Soạn email</a>') + '<p class="dem">Tải PDF về máy, rồi đính kèm vào email.<span id="ggui" hidden> Hoặc bấm Gửi file để chuyển thẳng PDF sang Zalo, WhatsApp hay email.</span></p>' + B.html(b, h, h(logo));
    if (hetHan(x)) $('.dau', m).insertAdjacentHTML('afterend', '<p class="bao">Báo giá đã hết hiệu lực từ sau ngày ' + ngay(hanBaoGia(x)) + '. Cần CEO duyệt lại giá trước khi gửi khách.</p>');
    var thuFile; try { thuFile = new File([new Blob(['x'])], 'x.pdf', { type: 'application/pdf' }); $('#guipdf').hidden = !(navigator.canShare && navigator.canShare({ files: [thuFile] })); $('#ggui').hidden = $('#guipdf').hidden; } catch (e) { /* máy không hỗ trợ gửi file */ }
    var san = null; function tao() { if (!san) san = B.pdf(b, LOGO).catch(function (e) { san = null; throw e; }); return san; }
    if (!$('#guipdf').hidden) tao().catch(function () {}); // tạo sẵn để nút Gửi mở ngay khi bấm
    $('#taipdf').onclick = function () { var n = this; n.disabled = true; tao().then(function (f) { return window.PEFSO_TAI_FILE ? window.PEFSO_TAI_FILE(b.ten, f) : taiFile(b.ten, f); }).then(function () { bao('Đã tạo ' + b.ten + '.'); }, function (e) { bao(e.message || 'Chưa tải được file.', true); }).then(function () { n.disabled = false; }); };
    $('#guipdf').onclick = function () { tao().then(function (f) { return navigator.share({ files: [new File([f], b.ten, { type: 'application/pdf' })], title: b.ten }); }).catch(function (e) { if (e.name !== 'AbortError') bao('Máy này chưa gửi thẳng được. Hãy bấm Tải PDF rồi đính kèm.', true); }); };
  }
  function taiFile(ten, f) { var a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = ten; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }
  function suaDon(m, ma) {
    var moi = ma === 'moi', x = moi ? { 'Tiền tệ': 'USD', 'Mã KH': donMoiCho, 'Hiệu lực (ngày)': D.danhMuc.hieuLuc } : don(ma); if (!x) return khongThay(m, 'don'); donMoiCho = '';
    if (!coVaiTro('CEO', 'SALES') || (!moi && (daHuy(x) || x['Trạng thái'] !== 'Báo giá'))) return di('don' + (moi ? '' : '/' + ma));
    var maKH = khach(x['Mã KH']) ? x['Mã KH'] : '', dong = moi ? [] : dongCua(ma);
    m.innerHTML = dau(moi ? 'Tạo báo giá' : 'Sửa ' + ma) + '<form><div class="the"><div class="luoi"><div class="rong kem"><div class="onut"><span id="nhankh">Khách hàng (bắt buộc)</span><button type="button" class="ochon" id="kh" aria-labelledby="nhankh kh"></button></div><button type="button" class="nut" id="khmoi">Khách mới</button></div>' + truong('Ngày giao dự kiến', 'Ngày giao dự kiến', x['Ngày giao dự kiến'], 'date') + '<label>Tiền tệ<select name="Tiền tệ">' + luaChon(D.danhMuc.tienTe, x['Tiền tệ']) + '</select></label><label>Incoterms<select name="Incoterms">' + luaChon(D.danhMuc.incoterms, x['Incoterms'], 'Chưa chọn') + '</select></label>' + truongChon('Nơi giao', 'Nơi giao, cảng', x['Nơi giao'], gop(BEN_CANG, khacNhau(D.don, 'Nơi giao'))) + truongChon('Điều khoản thanh toán', 'Điều khoản thanh toán', x['Điều khoản thanh toán'], gop(DIEU_KHOAN, khacNhau(D.don, 'Điều khoản thanh toán'))) + truong('Tỷ lệ đặt cọc (%)', 'Đặt cọc (%)', x['Tỷ lệ đặt cọc (%)'], 'number', 'min="0" max="100" step="any" inputmode="decimal"') + (D.danhMuc.cachThu ? '<label>Phần còn lại thu<select name="Cách thu còn lại">' + luaChon(D.danhMuc.cachThu, x['Cách thu còn lại'], 'App tự chọn theo khách') + '</select></label>' : '') + truong('Phí vận chuyển', 'Phí vận chuyển', x['Phí vận chuyển'], 'number', 'min="0" step="any" inputmode="decimal"') + truong('Hiệu lực (ngày)', 'Hiệu lực báo giá (ngày)', x['Hiệu lực (ngày)'] || D.danhMuc.hieuLuc, 'number', 'min="1" max="365" step="1" inputmode="numeric"') + truong('Số báo giá', 'Số báo giá gửi khách', x['Số báo giá']) + truong('PO khách', 'Số PO của khách', x['PO khách'], '', 'maxlength="100" autocomplete="off"') + '</div></div><div class="the"><h2>Sản phẩm</h2><div id="cacdong"></div><p class="dem" id="chuaco">Chưa có sản phẩm nào.</p><div class="cuoi"><button type="button" class="nut" id="themdong">Chọn sản phẩm</button><button type="button" class="nut" id="spmoi">Tạo sản phẩm mới</button></div><div class="tong"><span>Tổng tiền</span><b id="tong"></b></div></div><div class="cuoi"><button class="nut chinh" id="ld">Lưu báo giá</button><a class="nut" href="#/don' + (moi ? '' : '/' + encodeURIComponent(ma)) + '">Hủy</a></div></form>';
    var f = $('form', m), o = $('#cacdong');
    function themDong(l) {
      var d = document.createElement('div'); d.className = 'dongdon';
      d.innerHTML = '<div class="onut"><span>Sản phẩm</span><input type="hidden" data-c="SKU" value="' + h(l.SKU) + '"><button type="button" class="ochon" aria-label="Đổi sản phẩm"></button></div><label>Số lượng<input data-c="Số lượng" type="number" min="1" step="1" required inputmode="numeric" value="' + h(l['Số lượng']) + '"></label><label>Đơn giá<input data-c="Đơn giá" type="number" min="0" step="any" required inputmode="decimal" value="' + h(l['Đơn giá']) + '"></label><label class="tt">Thành tiền<output></output></label><button type="button" class="xoa" aria-label="Xóa dòng">✕</button><div class="goiy" hidden></div><label class="lydogia" hidden>Lý do bán thấp hơn giá gợi ý (bắt buộc)<input data-c="Lý do giá thấp" maxlength="300" autocomplete="off" value="' + h(l['Lý do giá thấp']) + '"></label>';
      $('.xoa', d).onclick = function () { d.remove(); chuaLuu = true; tinh(); };
      $('.ochon', d).onclick = function () { chonSP(false, function (v) { $('input', d).value = v; chuaLuu = true; tinh(); }); }; o.appendChild(d);
    }
    function tinh() {
      var t = $('[name="Tiền tệ"]', f).value, tr = t === 'VND' ? 1 : 100, tong = 0;
      $$('.dongdon', o).forEach(function (d) { var v = $$('input', d), tt = Math.round((Number(v[1].value) || 0) * (Number(v[2].value) || 0) * tr) / tr; tong += tt; $('output', d).textContent = tien(tt, t); var s = sp(v[0].value); $('.ochon', d).innerHTML = '<b>' + h(v[0].value) + '</b><small>' + h(s ? s['Product Name'] + ', ' + s.Dimensions : 'Mã này không còn trong danh mục') + '</small>'; });
      $('#chuaco').hidden = !!o.children.length;
      $('#tong').textContent = tien(tong + (Number($('[name="Phí vận chuyển"]', f).value) || 0), t); if (doiGia) doiGia();
    }
    var doiGia = D.goiYGia ? GT.noiBaoGia({ o: o, kh: function () { return maKH; }, tien: function () { return $('[name="Tiền tệ"]', f).value; }, tinh: tinh }) : null;
    dong.forEach(themDong); tinh(); theoDoi(f); f.addEventListener('input', tinh); $('#themdong').onclick = function () { chonSP(true, function (ds) { ds.forEach(function (v) { themDong({ SKU: v }); }); chuaLuu = true; tinh(); var d = $$('.dongdon', o)[o.children.length - ds.length]; if (d) $('[data-c="Số lượng"]', d).focus(); }); };
    function hienKH() { var k = khach(maKH); $('#kh').innerHTML = k ? '<b>' + h(k.Ten_cong_ty) + '</b><small>' + h([k.Ma_KH, k.Thi_truong].filter(Boolean).join(', ')) + '</small>' : '<span class="dem">Bấm để chọn khách</span>'; $('#kh').dataset.ma = maKH; }
    hienKH(); $('#kh').onclick = function () { chonKhach(function (v) { maKH = v; chuaLuu = true; hienKH(); tinh(); }); };
    // Chọn điều khoản có sẵn thì app điền luôn % đặt cọc và lúc thu, để hai chỗ không nói khác nhau.
    $('[name="Điều khoản thanh toán"]', f).previousElementSibling.addEventListener('input', function () {
      var v = this.value, p = /^(\d+)% (deposit|payment in advance)/.exec(v), c = $('[name="Cách thu còn lại"]', f); if (!p) return; $('[name="Tỷ lệ đặt cọc (%)"]', f).value = p[1];
      if (c) { if (/on board/.test(v)) c.value = D.danhMuc.cachThu[0]; else if (/before delivery|in advance/.test(v)) c.value = D.danhMuc.cachThu[1]; }
    });
    $('#khmoi').onclick = function () {
      function chon(ma) { if (!khach(ma)) return false; maKH = ma; hienKH(); tinh(); chuaLuu = true; return true; }
      nhapNhanh('Khách mới', '<div class="luoi">' + truong('Ten_cong_ty', 'Tên công ty (bắt buộc)', '', '', 'required') + '<label>Quan tâm dòng hàng (bắt buộc)<select id="dsp2" required>' + luaChon(D.danhMuc.dongSP, '', 'Chọn') + '</select></label>' + truong('Nguoi_lien_he', 'Người liên hệ') + truongChon('Thi_truong', 'Thị trường', '', cacThiTruong()) + truong('Email', 'Email', '', 'email') + truong('Dien_thoai', 'Điện thoại, WhatsApp', '', 'tel') + '</div>', null, function (nut, fk, xong, hong) {
        luu(nut, 'luuKhach', { dongSP: $('#dsp2').value, giaTri: layGiaTri(fk) }, function (r) { D.khach.push(r.khach); D.khachDong.push(r.khachDong); xong(); chon(r.khach.Ma_KH); bao('Đã thêm khách ' + r.khach.Ma_KH + '.'); }, hong);
      }, chon);
    };
    $('#spmoi').onclick = function () {
      function chon(ma) { if (!sp(ma)) return false; themDong({ SKU: ma }); chuaLuu = true; tinh(); return true; }
      nhapNhanh('Sản phẩm mới', formSP(''), noiFormSP, function (nut, fs, xong, hong) {
        luu(nut, 'luuSanPham', { giaTri: layGiaTri(fs) }, function (r) { var s = r.sanPham; D.sanPham.push(s); xong(); chon(s.SKU); bao('Đã thêm sản phẩm ' + s.SKU + '.'); }, hong);
      }, chon);
    };
    f.onsubmit = function (e) {
      e.preventDefault(); var g = layGiaTri(f);
      if (!khach(maKH)) { bao('Hãy chọn khách hàng.', true); $('#kh').focus(); return; } g['Mã KH'] = maKH;
      if (!o.children.length) { bao('Đơn cần ít nhất một sản phẩm. Hãy bấm Chọn sản phẩm.', true); $('#themdong').focus(); return; }
      var ds = $$('.dongdon', o).map(function (d) { var l = {}; $$('input', d).forEach(function (i) { l[i.dataset.c] = i.dataset.c === 'SKU' ? i.value.trim().toUpperCase() : i.dataset.c === 'Lý do giá thấp' ? i.value.trim() : Number(i.value); }); return l; });
      var sai = ds.filter(function (l) { return !sp(l.SKU); })[0]; if (sai) { bao('Mã "' + sai.SKU + '" không còn trong danh mục. Hãy chọn sản phẩm khác.', true); return; }
      luu($('#ld'), 'luuDon', { ma: moi ? '' : ma, v: x._v, giaTri: g, dong: ds }, function (r) { var s = r.don['Số']; thay(D.don, function (y) { return y['Số'] === s; }, r.don); D.donDong = D.donDong.filter(function (l) { return l['Số đơn'] !== s; }).concat(r.donDong); di('don/' + s); bao('Đã lưu ' + s + (coVaiTro('CEO') ? '.' : ', chờ CEO duyệt giá.')); });
    };
  }

  if (!window.PEFSO_MAY_CHU_THU && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { /* vẫn dùng được như trang web */ });
  if (window.PEFSO_MAY_CHU_THU) manDangNhap(); else if (tuGoogleVe()) { /* đang xử lý đăng nhập */ } else if (phien()) tai(); else manDangNhap();
})();
