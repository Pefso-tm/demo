/* Trang chấm công: nhân viên quét mã QR ở cổng là tới đây. Không chứa đơn hàng hay tiền.
   Điện thoại chỉ giữ một khóa đăng ký. Giờ lấy theo máy chủ. Vị trí chỉ hỏi lúc mở trang, máy chủ chỉ lưu khoảng cách tới cổng. */
(function () {
  'use strict';
  var URL_ = (window.PEFSO_CAU_HINH || {}).API_CHAM, m = document.getElementById('m'), c = new URLSearchParams(location.search).get('c'), cong = c === '1' || c === '2' ? c : '', S = null, viTri = null, xong = null, dangGui = false;
  function $(q) { return document.querySelector(q); }
  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (k) { return '&#' + k.charCodeAt(0) + ';'; }); }
  function kho(k, v) { try { if (v === undefined) return localStorage.getItem(k) || ''; if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); return true; } catch (e) { return v === undefined ? '' : false; } }
  function ngay(s) { return s.slice(8) + '/' + s.slice(5, 7); }
  function thu(s) { return ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'][new Date(s + 'T00:00:00Z').getUTCDay()]; }
  function goi(action, data) {
    return fetch(URL_, { method: 'POST', body: JSON.stringify({ action: action, may: kho('pefso_cham'), data: data || {} }), headers: { 'Content-Type': 'text/plain;charset=utf-8' } }).then(function (r) { return r.json(); }).then(function (o) { if (o.ok) return o.data; var l = new Error(o.loi); l.ma = o.ma; throw l; }, function () { throw new Error('Chưa kết nối được nên có thể giờ chưa được ghi. Kiểm tra mạng rồi bấm lại, bấm lại không bị ghi hai lần.'); });
  }
  function hoiViTri() {
    viTri = new Promise(function (ok) {
      if (!navigator.geolocation) return ok({ tuChoi: true }); var het = setTimeout(function () { ok({}); }, 12000);
      navigator.geolocation.getCurrentPosition(function (p) { clearTimeout(het); ok({ lat: p.coords.latitude, lng: p.coords.longitude, saiSo: p.coords.accuracy }); }, function (e) { clearTimeout(het); ok({ tuChoi: e.code === 1 }); }, { enableHighAccuracy: true, timeout: 11000, maximumAge: 15000 });
    });
  }
  function loi(t, lai) { m.innerHTML = '<div class="bao loi" role="alert">' + h(t) + '</div><button id="lai">Thử lại</button>'; $('#lai').onclick = lai; }
  function trongApp() { var a = /Zalo|FBAN|FBAV|Messenger|Instagram/.exec(navigator.userAgent); return a ? a[0].indexOf('FB') === 0 ? 'Facebook' : a[0] : ''; }

  function mo() {
    $('#cong').textContent = cong ? 'Cổng ' + cong : '';
    if (!URL_) return loi('Phần chấm công chưa được cài đặt.', function () { location.reload(); });
    if (trongApp()) { m.innerHTML = '<h1>Mở bằng trình duyệt</h1><p>Trang đang mở bên trong ' + trongApp() + ' nên không chấm công được.</p><p>Hãy quét lại mã bằng <b>máy ảnh</b> của điện thoại, hoặc bấm nút ba chấm và chọn <b>Mở bằng trình duyệt</b>.</p>'; return; }
    if (!kho('pefso_cham')) return manDangKy('');
    m.innerHTML = '<p class="mo">Đang mở, chờ vài giây…</p>'; hoiViTri();
    goi('mo').then(function (r) { S = r; ve(); }, function (e) { if (e.ma === 'CHUA_DANG_KY') { kho('pefso_cham', ''); manDangKy(e.message); } else loi(e.message, mo); });
  }
  function manDangKy(t) {
    m.innerHTML = '<h1>Đăng ký điện thoại</h1><p class="mo">Chỉ làm một lần. Nhập mã 8 số mà quản lý đưa cho bạn.</p>' + (t ? '<div class="bao">' + h(t) + '</div>' : '') + '<form><label>Mã đăng ký<input id="ma" inputmode="numeric" autocomplete="one-time-code" maxlength="9" required></label><label class="chon"><input type="checkbox" id="dy" required><span>Tôi đồng ý để công ty ghi giờ vào, giờ ra và khoảng cách từ điện thoại tới cổng lúc tôi chấm công. Công ty không theo dõi vị trí vào lúc khác.</span></label><div id="l" role="alert"></div><button class="to">Đăng ký</button></form>';
    $('#ma').oninput = function () { var s = this.value.replace(/\D/g, '').slice(0, 8); this.value = s.length > 4 ? s.slice(0, 4) + ' ' + s.slice(4) : s; };
    $('form').onsubmit = function (e) {
      e.preventDefault(); if (dangGui) return; dangGui = true; var b = $('button.to'); b.disabled = true; b.textContent = 'Đang đăng ký…';
      var may = kho('pefso_may'); if (!may) { may = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
      if (!kho('pefso_may', may)) { dangGui = false; b.disabled = false; b.textContent = 'Đăng ký'; $('#l').innerHTML = '<div class="bao loi">Trình duyệt đang chặn lưu trữ. Hãy tắt chế độ ẩn danh rồi quét lại.</div>'; return; }
      var ua = navigator.userAgent, ten = /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android ' + ((/Android [\d.]+; ([^;)]+)/.exec(ua) || [])[1] || '').replace(/Build.*/, '').trim() : 'Máy khác';
      goi('dangKy', { ma: $('#ma').value, dongY: $('#dy').checked, may: may, tenMay: ten }).then(function (r) { dangGui = false; kho('pefso_cham', r.khoa); delete r.khoa; S = r; hoiViTri(); ve(); }, function (x) { dangGui = false; b.disabled = false; b.textContent = 'Đăng ký'; $('#l').innerHTML = '<div class="bao loi">' + h(x.message) + '</div>'; });
    };
  }
  function ve() {
    var g = S.goiY, k = g === 'Vào' ? 'Ra' : 'Vào', thieu = S.gan.filter(function (x) { return x.thieu; }), da = xong;
    m.innerHTML = '<h1>Chào ' + h(S.ten) + '</h1><p class="mo">' + thu(S.homNay) + ', ' + ngay(S.homNay) + '</p>' +
      (da ? '<div class="xong" role="status"><b>' + (da.trung ? 'Đã ghi từ trước' : 'Đã ghi') + ' giờ ' + da.loai.toLowerCase() + ' ' + h(da.luc) + '</b>Có thể đóng trang này.</div>' + (da.viTri === 'Không rõ vị trí' || da.viTri === 'Xa cổng' ? '<div class="bao">' + (da.viTri === 'Xa cổng' ? 'Điện thoại báo bạn đang ở xa cổng.' : 'Chưa lấy được vị trí. Lần sau hãy bật định vị và chọn Cho phép.') + ' Giờ vẫn được ghi, quản lý sẽ xem lại.</div>' : '') : '') +
      '<div id="l" role="alert"></div>' + (da ? '' : '<button class="to" data-loai="' + g + '">' + (g === 'Vào' ? 'Chấm VÀO' : S.ra ? 'Ghi lại giờ RA' : 'Chấm RA') + '</button><button data-loai="' + k + '">Không phải, tôi đang ' + (k === 'Vào' ? 'đến làm' : 'ra về') + '</button>') +
      '<div class="gio"><div><span>Giờ vào</span><b>' + (S.vao || '…') + '</b></div><div><span>Giờ ra</span><b>' + (S.ra || '…') + '</b></div></div>' +
      thieu.map(function (x) { return '<div class="bao">' + thu(x.ngay) + ' ' + ngay(x.ngay) + ' còn thiếu ' + (x.vao ? 'giờ ra' : x.ra ? 'giờ vào' : 'giờ') + '. ' + (x.cho ? 'Đã gửi, đang chờ quản lý duyệt.' : '<br><button class="nho" data-sua="' + x.ngay + '">Báo giờ đúng</button>') + '</div>'; }).join('') +
      '<h2>7 ngày gần đây</h2>' + (S.gan.length ? '<ul>' + S.gan.map(function (x) { return '<li><span>' + thu(x.ngay) + ' ' + ngay(x.ngay) + (x.sua ? '<br><small class="mo">đã sửa</small>' : '') + (x.tc ? '<br><small class="mo">tăng ca được duyệt ' + Math.floor(x.tc / 60) + ' giờ ' + (x.tc % 60 ? x.tc % 60 + ' phút' : '') + '</small>' : '') + '</span><span' + (x.thieu ? ' class="do"' : '') + '>' + (x.vao || 'thiếu') + ' đến ' + (x.ra || (x.ngay === S.homNay ? '…' : 'thiếu')) + '</span></li>'; }).join('') + '</ul>' : '<p class="mo">Chưa có lần chấm nào.</p>') + '<button class="nho" data-sua="">Quên chấm cả ngày? Báo quản lý</button>';
    Array.prototype.forEach.call(document.querySelectorAll('[data-loai]'), function (b) { b.onclick = function () { bam(b); }; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-sua]'), function (b) { b.onclick = function () { manSua(b.dataset.sua); }; });
  }
  function bam(b) {
    if (dangGui) return; dangGui = true; var cu = b.textContent; Array.prototype.forEach.call(document.querySelectorAll('button'), function (x) { x.disabled = true; }); b.textContent = 'Đang ghi…';
    viTri.then(function (v) { return goi('cham', { loai: b.dataset.loai, cong: cong, lat: v.lat, lng: v.lng, saiSo: v.saiSo }); }).then(function (r) { dangGui = false; xong = r.da; S = r; ve(); window.scrollTo(0, 0); }, function (e) {
      dangGui = false; if (e.ma === 'CHUA_DANG_KY') { kho('pefso_cham', ''); return manDangKy(e.message); }
      Array.prototype.forEach.call(document.querySelectorAll('button'), function (x) { x.disabled = false; }); b.textContent = cu; $('#l').innerHTML = '<div class="bao loi">' + h(e.message) + '</div>';
    });
  }
  function manSua(d) {
    var x = S.gan.filter(function (y) { return y.ngay === d; })[0] || {};
    m.innerHTML = '<h1>Báo giờ đúng</h1><p class="mo">Quản lý xem rồi mới sửa. Ô nào đã đúng thì để trống.</p><form>' + (d ? '<p><b>' + thu(d) + ' ' + ngay(d) + '</b>, đang ghi ' + (x.vao || x.ra ? (x.vao || 'thiếu') + ' đến ' + (x.ra || 'thiếu') : 'chưa có giờ') + '</p>' : '<label>Ngày<input type="date" id="ng" max="' + S.homNay + '" required></label>') + '<div class="hai"><label>Giờ vào đúng<input type="time" id="v"></label><label>Giờ ra đúng<input type="time" id="r"></label></div><label>Lý do<textarea id="ly" maxlength="300" required placeholder="Ví dụ: quên quét lúc về"></textarea></label><div id="l" role="alert"></div><button class="to">Gửi quản lý</button><button type="button" id="thoi">Quay lại</button></form>';
    $('#thoi').onclick = ve;
    $('form').onsubmit = function (e) {
      e.preventDefault(); if (dangGui) return; dangGui = true; var b = $('button.to'); b.disabled = true; b.textContent = 'Đang gửi…';
      goi('deNghi', { ngay: d || $('#ng').value, vao: $('#v').value, ra: $('#r').value, lyDo: $('#ly').value }).then(function (r) { dangGui = false; S = r; ve(); $('#l').innerHTML = '<div class="xong">Đã gửi quản lý.</div>'; window.scrollTo(0, 0); }, function (x) { dangGui = false; b.disabled = false; b.textContent = 'Gửi quản lý'; $('#l').innerHTML = '<div class="bao loi">' + h(x.message) + '</div>'; });
    };
  }
  // Mở lại trang cũ sau một lúc thì tải lại, để không bấm nhầm theo số của hôm qua.
  var an = 0; document.addEventListener('visibilitychange', function () { if (document.hidden) an = Date.now(); else if (an && Date.now() - an > 60000 && !dangGui && S && !$('form')) { an = 0; xong = null; mo(); } });
  mo();
})();
