/* PEFSO App: trang Giá thành (CEO, Kế toán), giá gợi ý trong báo giá (Sales, CEO) và bảng lãi của báo giá (CEO).
   Mọi phép tính nằm ở máy chủ (GiaThanh.gs). Chỉ tải khi mở trang, không lưu gì vào bộ nhớ trình duyệt. */
window.PEFSO_GIA_THANH = function (U) {
  'use strict';
  var h = U.h, $ = U.$, $$ = U.$$, so = U.so, ngay = U.ngay, dau = U.dau, truong = U.truong, L = null, luot = 0, tab = 'sp', q = '', loc = '', LAI = {};
  var NHOM = { Banneton: 'Banneton', Rattan: 'Que mây', Bamboo: 'Tre', PVC: 'Túi PVC' };
  function d(n) { return so(n || 0, Math.abs(n) < 100 ? 2 : 0) + ' đ'; }
  function gia(n, t) { return so(n, 4) + ' ' + (t === 'VND' ? 'đ' : t); }
  function nhan(k, t) { return '<span class="nhan ' + k + '">' + h(t) + '</span>'; }
  function nhanLoai(t) { return nhan(t === 'Giá thật' ? 'tot' : t === 'Tạm tính' ? 'lam' : '', t); }
  function nhanTT(x) { var t = x['Trạng thái']; return nhan(t === 'Đã duyệt' ? 'tot' : t === 'Chờ duyệt' ? 'lam' : t === 'Trả lại' ? 'huy' : '', t); }
  function ten(sku) { var s = U.sp(sku); return s ? s['Product Name'] + ', ' + s.Dimensions : 'Mã này không còn trong danh mục'; }
  function luc(s) { return ngay(String(s).slice(0, 10)); }
  function cuoi(x) { return x.ds[x.ds.length - 1]; }
  function dung(x) { return x.ds.filter(function (y) { return y['Số'] === x.dung; })[0]; }
  function vt(ma) { return L.mua.filter(function (x) { return x.ma === ma; })[0]; }
  function cua(sku) { return L.sp.filter(function (x) { return x.SKU === sku; })[0]; }
  function tachNL(s) { return String(s || '').split(';').map(function (x) { var p = x.trim().split(' x '); return p.length === 2 ? { ma: p[0], sl: Number(p[1]) } : null; }).filter(Boolean); }
  function choDuyet() { var r = []; L.mua.concat(L.sp).forEach(function (x) { var c = cuoi(x); if (c['Trạng thái'] === 'Chờ duyệt') r.push({ x: x, c: c, mua: !!x.ma }); }); return r; }

  function luu(nut, action, data, xong, hong) { var c = nut.textContent; nut.disabled = true; nut.textContent = 'Đang lưu…'; U.goi(action, data).then(function (r) { L = r; LAI = {}; nut.disabled = false; nut.textContent = c; xong(r); }, function (e) { nut.disabled = false; nut.textContent = c; if (hong) hong(e); else U.xuLyLoi(e); }); }
  function hop(tua, trong, noi, action, lay, cau) { U.nhapNhanh(tua, trong, noi, function (b, f, xong, hong) { luu(b, action, lay(U.layGiaTri(f), f), function () { xong(); U.bao(cau || (U.laCEO() ? 'Đã lưu, dùng ngay.' : 'Đã lưu, chờ CEO duyệt.')); veLai(); }, hong); }, null, 'Lưu'); }
  function veLai() { if ($('#chinh')) ve($('#chinh')); }
  function ve(m) {
    var p = U.duong(); if (!U.co()) return U.di('');
    function xong() { if (p[1] === 'vt') trangVT(m, p[2]); else if (p[1] === 'sp') trangSP(m, p[2]); else tongQuan(m); }
    if (L) return xong(); var toi = ++luot, o = location.hash; m.innerHTML = dau('Giá thành') + '<p class="trong">Đang tính giá thành…</p>';
    U.goi('taiGiaThanh').then(function (r) { if (toi !== luot) return; L = r; if (location.hash === o) xong(); }, function (e) { if (toi !== luot || location.hash !== o || !$('#chinh')) return; if (e.ma === 'HET_PHIEN') return U.xuLyLoi(e); m.innerHTML = dau('Giá thành') + '<div class="bao">' + h(e.message) + '</div><button class="nut" id="gtlai0">Thử lại</button>'; $('#gtlai0').onclick = veLai; });
  }

  /* ----- Danh sách ----- */
  function tongQuan(m) {
    var ceo = U.laCEO(), cho = choDuyet();
    m.innerHTML = dau('Giá thành', (ceo ? '<button class="nut" id="gtmuc">Các mức chung</button>' : '') + '<button class="nut chinh" id="gtthem">Thêm hàng mua</button>') +
      (L.du ? '' : '<div class="bao nhe">' + (ceo ? 'Chưa đặt chi phí một giờ xưởng hoặc chi phí chung nên app chưa gợi ý giá bán được. Bấm Các mức chung để điền.' : 'CEO chưa đặt các mức chung nên app chưa gợi ý giá bán. Vẫn nhập giá mua và công thức được.') + '</div>') +
      (cho.length ? '<h2>' + (ceo ? cho.length + ' mục chờ anh duyệt' : cho.length + ' mục đang chờ CEO duyệt') + '</h2><ul class="ds ccviec">' + cho.map(function (y, i) { return '<li><div><b>' + h(y.mua ? y.x.ten : y.x.SKU) + '</b><p>' + (y.mua ? cauMua(y) : h(ten(y.x.SKU)) + '. ' + (y.x.dung ? 'Sửa công thức' : 'Công thức mới')) + '</p><small class="dem">' + h(y.c['Người nhập']) + ', ' + luc(y.c['Lúc nhập']) + '. <a class="gtxem" href="#/giathanh/' + (y.mua ? 'vt/' + h(y.x.ma) : 'sp/' + encodeURIComponent(y.x.SKU)) + '">Xem kỹ</a></small></div>' + (ceo ? '<div class="ccnut"><button class="nut chinh" data-duyet1="' + i + '">Duyệt</button><button class="nut" data-tra="' + i + '">Trả lại</button></div>' : '') + '</li>'; }).join('') + '</ul>' + (ceo && cho.length > 1 ? '<div class="cuoi gttat"><button class="nut" id="gttatca">Duyệt cả ' + cho.length + ' mục</button></div>' : '') : '') +
      '<div class="chuyen" role="group" aria-label="Xem theo"><button type="button" data-tab="sp" aria-pressed="' + (tab === 'sp') + '">Sản phẩm</button><button type="button" data-tab="mua" aria-pressed="' + (tab === 'mua') + '">Hàng mua</button></div>' +
      '<div class="loc"><input type="search" id="gtq" placeholder="Tìm mã, tên" aria-label="Tìm mã, tên" value="' + h(q) + '"><select id="gtloc" aria-label="Loại giá">' + U.luaChon(tab === 'sp' ? ['Giá thật', 'Tạm tính', 'Chưa có'] : ['Giá thật', 'Tạm tính'], loc, 'Mọi loại giá') + '</select></div><div id="gtkq"></div>';
    function hien() { $('#gtkq').innerHTML = tab === 'sp' ? dsSP() : dsMua(); }
    hien(); $('#gtq').oninput = function () { q = this.value; hien(); }; $('#gtloc').onchange = function () { loc = this.value; hien(); };
    $$('[data-tab]').forEach(function (b) { b.onclick = function () { tab = b.dataset.tab; q = loc = ''; tongQuan(m); }; }); $('#gtthem').onclick = function () { formMua(null); };
    if ($('#gtmuc')) $('#gtmuc').onclick = formMuc; if ($('#gttatca')) $('#gttatca').onclick = function () { var b = this; U.hoi('Duyệt cả ' + cho.length + ' mục? Giá mới được dùng để tính ngay.', 'Duyệt', function () { duyet(b, cho); }); };
    $$('[data-duyet1]').forEach(function (b) { b.onclick = function () { duyet(b, [cho[b.dataset.duyet1]]); }; }); $$('[data-tra]').forEach(function (b) { b.onclick = function () { traLai(cho[b.dataset.tra]); }; });
  }
  function cauMua(y) { var c = y.c, cu = dung(y.x); return (cu ? d(cu['Giá']) + ' đổi thành ' : '') + '<b>' + d(c['Giá']) + '</b> một ' + h(c['Đơn vị']) + ', ' + h(String(c['Loại giá']).toLowerCase()) + ', từ ' + ngay(c['Áp dụng từ']); }
  function duyet(b, ds) { luu(b, 'duyetGiaThanh', { duyet: true, ds: ds.map(function (y) { return { so: y.c['Số'], v: y.c._v }; }) }, function () { U.bao('Đã duyệt ' + ds.length + ' mục.'); veLai(); }); }
  function traLai(y) { hop('Trả lại ' + (y.mua ? y.x.ten : y.x.SKU), truong('lyDo', 'Lý do, để Kế toán sửa (bắt buộc)', '', 'dai'), null, 'duyetGiaThanh', function (g) { return { duyet: false, lyDo: g.lyDo, ds: [{ so: y.c['Số'], v: y.c._v }] }; }, 'Đã trả lại.'); }
  function khop(t) { var k = U.tim(t); return U.tim(q).split(/\s+/).filter(Boolean).every(function (w) { return k.indexOf(w) >= 0; }); }
  function ghiThem(x) { var t = cuoi(x)['Trạng thái']; return t === 'Chờ duyệt' ? ', có bản chờ duyệt' : t === 'Trả lại' ? ', có bản bị trả lại' : ''; }
  function dsSP() {
    var ds = U.dsSP().map(function (s) { return { s: s, x: cua(s.SKU) }; }).filter(function (y) { return khop(y.s.SKU + ' ' + y.s['Product Name'] + ' ' + y.s.Dimensions) && (!loc || (y.x ? y.x.nhan : 'Chưa có') === loc); });
    return '<p class="dem">' + ds.length + ' sản phẩm. Sản phẩm chưa có giá thành thì Sales vẫn báo giá như cũ, app không gợi ý.</p>' + (ds.length ? '<ul class="ds">' + ds.map(function (y) { var k = y.x && y.x.kq; return '<li><a href="#/giathanh/sp/' + encodeURIComponent(y.s.SKU) + '"><b>' + h(y.s.SKU) + '</b><span class="phai">' + (k ? '<b>' + d(k.von) + '</b>' : '') + '</span><small>' + h(y.s['Product Name'] + ', ' + y.s.Dimensions + (y.x ? ghiThem(y.x) : '')) + '</small><small class="phai">' + nhanLoai(y.x ? y.x.nhan : 'Chưa có') + '</small></a></li>'; }).join('') + '</ul>' : '<p class="trong">Không có sản phẩm phù hợp.</p>');
  }
  function dsMua() {
    var ds = L.mua.filter(function (x) { return khop(x.ma + ' ' + x.ten + ' ' + U.tenNCC(cuoi(x)['Mã NCC'])) && (!loc || (dung(x) || cuoi(x))['Loại giá'] === loc); });
    return '<p class="dem">' + ds.length + ' hàng mua. Giá chưa gồm VAT.</p>' + (ds.length ? '<ul class="ds">' + ds.map(function (x) { var g = dung(x); return '<li><a href="#/giathanh/vt/' + h(x.ma) + '"><b>' + h(x.ten) + '</b><span class="phai"><b>' + (g ? d(g['Giá']) : 'Chưa dùng') + '</b></span><small>' + h(x.ma + ', một ' + x.dv + (g && g['Mã NCC'] ? ', ' + U.tenNCC(g['Mã NCC']) : '') + ghiThem(x)) + '</small><small class="phai">' + (g ? nhanLoai(g['Loại giá']) : nhanTT(cuoi(x))) + '</small></a></li>'; }).join('') + '</ul>' : '<p class="trong">' + (L.mua.length ? 'Không có hàng mua phù hợp.' : 'Chưa có hàng mua nào. Bấm Thêm hàng mua: mây sợi, màng PVC, bát tre mua sẵn, thùng carton…') + '</p>');
  }

  /* ----- Một hàng mua ----- */
  function dong(ds) { return '<dl>' + ds.filter(Boolean).map(function (x) { return '<dt>' + h(x[0]) + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl>'; }
  function khungCho(x, mua) { // khung duyệt ở trang từng mục
    var c = cuoi(x), t = c['Trạng thái']; if (t === 'Trả lại') return '<div class="bao">CEO trả lại bản nhập ngày ' + luc(c['Lúc nhập']) + ': ' + h(c['Lý do trả']) + '. ' + (x.dung ? 'App vẫn dùng bản cũ.' : '') + '</div>'; if (t !== 'Chờ duyệt') return '';
    return '<div class="bao nhe">Bản mới do ' + h(c['Người nhập']) + ' nhập ngày ' + luc(c['Lúc nhập']) + ' đang chờ CEO duyệt. ' + (mua ? cauMua({ x: x, c: c }) + '.' : tomTat(c)) + (U.laCEO() ? '<div class="cuoi"><button class="nut chinh" id="gtd1">Duyệt</button><button class="nut" id="gtt1">Trả lại</button></div>' : '') + '</div>';
  }
  function noiCho(x, mua) { var y = { x: x, c: cuoi(x), mua: mua }; if ($('#gtd1')) $('#gtd1').onclick = function () { duyet(this, [y]); }; if ($('#gtt1')) $('#gtt1').onclick = function () { traLai(y); }; }
  function trangVT(m, ma) {
    var x = vt(ma); if (!x) return U.khongThay(m, 'giathanh'); var g = dung(x), dungO = L.sp.filter(function (y) { var c = dung(y); return c && tachNL(c['Nguyên liệu']).some(function (n) { return n.ma === ma; }); });
    m.innerHTML = dau(x.ten, '<button class="nut chinh" id="gtdoi">Đổi giá</button>') + '<p class="dem">' + h(ma) + ', tính theo ' + h(x.dv) + '</p>' + khungCho(x, true) +
      '<div class="the">' + (g ? dong([['Giá đang dùng', '<b>' + d(g['Giá']) + '</b> một ' + h(x.dv) + ', chưa VAT ' + nhanLoai(g['Loại giá'])], ['Thuế VAT', so(g['VAT (%)']) + '%'], g['Mã NCC'] && ['Nhà cung cấp', h(U.tenNCC(g['Mã NCC']))], ['Áp dụng từ', ngay(g['Áp dụng từ'])], g['Căn cứ'] && ['Căn cứ', h(g['Căn cứ'])]]) : '<p class="trong" style="margin:0">Chưa có giá nào đang dùng.</p>') + '</div>' +
      '<h2>Sản phẩm dùng hàng này</h2>' + (dungO.length ? '<ul class="ds">' + dungO.map(function (y) { return '<li><a href="#/giathanh/sp/' + encodeURIComponent(y.SKU) + '"><b>' + h(y.SKU) + '</b><span class="phai">' + (y.kq ? d(y.kq.von) : '') + '</span><small>' + h(ten(y.SKU)) + '</small></a></li>'; }).join('') + '</ul>' : '<p class="trong">Chưa có sản phẩm nào.</p>') +
      '<h2>Các lần nhập giá</h2><ul class="ds">' + x.ds.slice().reverse().map(function (y) { return '<li class="gcl"><div><b>' + d(y['Giá']) + '</b><small class="dem">Từ ' + ngay(y['Áp dụng từ']) + ', ' + h(String(y['Loại giá']).toLowerCase()) + (y['Căn cứ'] ? ', ' + h(y['Căn cứ']) : '') + '. ' + h(y['Người nhập']) + ' nhập ' + luc(y['Lúc nhập']) + (y['Người duyệt'] && y['Người duyệt'] !== y['Người nhập'] ? ', ' + h(y['Người duyệt']) + (y['Trạng thái'] === 'Trả lại' ? ' trả lại ' : ' duyệt ') + luc(y['Lúc duyệt']) : '') + '</small></div><div class="phai">' + (y['Số'] === x.dung ? nhan('tot', 'Đang dùng') : nhanTT(y)) + '</div></li>'; }).join('') + '</ul>';
    $('#gtdoi').onclick = function () { formMua(x); }; noiCho(x, true);
  }
  function chon(t, n, ds, v, trong, them) { return '<label>' + h(n) + '<select name="' + t + '"' + (them || '') + '>' + U.luaChon(ds, v, trong) + '</select></label>'; }
  function soO(t, n, v, them) { return truong(t, n, v === undefined || v === null ? '' : v, 'number', 'inputmode="decimal" ' + (them || 'min="0" step="any"')); }
  function formMua(x) {
    var c = x ? cuoi(x) : {}, ncc = U.dsNCC();
    hop(x ? 'Đổi giá ' + x.ten : 'Thêm hàng mua', '<p class="dem">' + (x ? 'Giá cũ vẫn được giữ trong lịch sử. Báo giá đã duyệt không đổi.' : 'Nguyên liệu, bao bì, hoặc hàng mua sẵn về bán. Mỗi thứ một mục.') + '</p><div class="luoi">' + (x ? '<input type="hidden" name="ten" value="' + h(x.ten) + '"><input type="hidden" name="donVi" value="' + h(x.dv) + '">' : truong('ten', 'Tên hàng mua (bắt buộc)', '', '', 'required maxlength="120" autocomplete="off"') + U.truongChon('donVi', 'Đơn vị (bắt buộc)', '', ['kg', 'cái', 'mét', 'bộ', 'cuộn', 'thùng'], true)) +
      soO('gia', 'Giá một ' + (x ? x.dv : 'đơn vị') + ', chưa VAT, đồng (bắt buộc)', '', 'required min="0" step="any"') + chon('vat', 'Thuế VAT', L.vat.map(function (v) { return [String(v), v ? v + '%' : 'Không có VAT']; }), x ? String(c['VAT (%)']) : '', 'Chọn', ' required') + chon('loai', 'Loại giá', [['Giá thật', 'Giá thật, có hóa đơn hoặc báo giá'], ['Tạm tính', 'Tạm tính, chưa chắc']], '', 'Chọn', ' required') + truong('tu', 'Áp dụng từ ngày (bắt buộc)', L.homNay, 'date', 'required') + chon('ncc', 'Nhà cung cấp', ncc.map(function (n) { return [n.Ma_NCC, n.Ten_cong_ty]; }), c['Mã NCC'] || '', 'Chưa chọn') + truong('canCu', 'Căn cứ: số hóa đơn, báo giá', '', '', 'maxlength="200" autocomplete="off"') + '</div>', null, 'luuGiaMua', function (g) { return { vt: x ? x.ma : '', v: x ? x.v : '', giaTri: g }; });
  }

  /* ----- Một sản phẩm ----- */
  function tomTat(c) { var r = tachNL(c['Nguyên liệu']).map(function (n) { var x = vt(n.ma); return h(x ? x.ten : n.ma) + ' ' + so(n.sl, 6) + ' ' + h(x ? x.dv : ''); }); if (c['Tiền gia công']) r.push('gia công ' + d(c['Tiền gia công'])); if (c['Tiền khác']) r.push('khoản khác ' + d(c['Tiền khác'])); if (c['Phút công']) r.push(so(c['Phút công'], 2) + ' phút công xưởng'); return r.join('; ') + '.' + (c['Ghi chú'] ? ' Ghi chú: ' + h(c['Ghi chú']) : ''); }
  function trangSP(m, sku) {
    if (!U.sp(sku)) return U.khongThay(m, 'giathanh'); var x = cua(sku), c = x && dung(x), k = x && x.kq;
    m.innerHTML = dau(sku, '<button class="nut chinh" id="gtct">' + (x ? 'Sửa công thức' : 'Nhập công thức') + '</button>') + '<p class="dem">' + h(ten(sku)) + '</p>' + (x ? khungCho(x, false) : '') +
      (!x || x.thieu && !c ? '<div class="the"><p class="trong" style="margin:0">Chưa có giá thành. Sales vẫn báo giá như cũ, app không gợi ý.</p></div>' : x.thieu ? '<div class="bao">' + h(x.thieu) + '. App chưa tính được giá thành.</div>' : '<div class="o gco"><div><strong>' + d(k.von) + '</strong><span>Giá thành một ' + h(donVi(sku)) + '</span></div><div><strong>' + (x.giaXK ? gia(x.giaXK, 'USD') : 'Chưa có') + '</strong><span>Giá gợi ý xuất khẩu</span></div><div><strong>' + (x.giaTN ? gia(x.giaTN, 'VND') : 'Chưa có') + '</strong><span>Giá gợi ý trong nước</span></div></div><p class="dem">Giá gợi ý ở đây chưa gồm phí mỗi đơn. Khi làm báo giá, app cộng thêm phí theo số lượng, nên đơn nhỏ sẽ có giá cao hơn.' + (x.nhan === 'Tạm tính' ? ' Có số tạm tính nên giá thành có thể còn thay đổi.' : '') + '</p>') +
      (c ? '<h2>Giá thành gồm ' + nhanLoai(x.nhan) + '</h2><div class="the"><table class="gon"><thead><tr><th>Hàng mua</th><th class="s">Dùng</th><th class="s">Giá</th><th class="s">Thành tiền</th></tr></thead><tbody>' + tachNL(c['Nguyên liệu']).map(function (n) { var v = vt(n.ma), g = v && dung(v); return '<tr><td><a href="#/giathanh/vt/' + h(n.ma) + '">' + h(v ? v.ten : n.ma) + '</a>' + (g && g['Loại giá'] === 'Tạm tính' ? ' ' + nhanLoai('Tạm tính') : '') + '</td><td class="s" data-t="Dùng">' + so(n.sl, 6) + ' ' + h(v ? v.dv : '') + '</td><td class="s" data-t="Giá">' + (g ? d(g['Giá']) : 'Chưa có giá') + '</td><td class="s" data-t="Thành tiền">' + (g ? d(g['Giá'] * n.sl) : '') + '</td></tr>'; }).join('') + '</tbody></table>' +
        (k ? dong([k.gc && ['Tiền gia công', d(k.gc)], k.dg && ['Khoản khác', d(k.dg)], k.xuong && ['Công xưởng', d(k.xuong) + ' (' + so(c['Phút công'], 2) + ' phút công)'], ['Giá thành', '<b>' + d(k.von) + '</b>'], ['VAT đầu vào, cộng khi xuất khẩu', d(k.vat)]]) : '') + (c['Ghi chú'] ? '<p class="dem">Ghi chú: ' + h(c['Ghi chú']) + '</p>' : '') + '</div>' : '') +
      (x ? '<h2>Các lần nhập công thức</h2><ul class="ds">' + x.ds.slice().reverse().map(function (y) { return '<li class="gcl"><div><b>' + luc(y['Lúc nhập']) + '</b><small class="dem">' + tomTat(y) + ' ' + h(y['Người nhập']) + ' nhập' + (y['Người duyệt'] && y['Người duyệt'] !== y['Người nhập'] ? ', ' + h(y['Người duyệt']) + (y['Trạng thái'] === 'Trả lại' ? ' trả lại ' : ' duyệt ') + luc(y['Lúc duyệt']) : '') + '.</small></div><div class="phai">' + (y['Số'] === x.dung ? nhan('tot', 'Đang dùng') : nhanTT(y)) + '</div></li>'; }).join('') + '</ul>' : '');
    $('#gtct').onclick = function () { formCT(sku, x); }; if (x) noiCho(x, false);
  }
  function donVi(sku) { var u = (U.sp(sku) || {}).Unit; return { piece: 'cái', set: 'bộ', kg: 'kg', bag: 'túi', pack: 'gói' }[u] || 'đơn vị'; }
  function formCT(sku, x) {
    var c = x ? cuoi(x) : {}; if (!L.mua.length) return U.bao('Hãy thêm hàng mua trước, rồi quay lại nhập công thức.', true);
    hop((x ? 'Sửa công thức ' : 'Công thức ') + sku, '<p class="dem">Tính cho một ' + h(donVi(sku)) + '. Hàng mua sẵn thì chọn đúng món đó, số lượng 1, thêm bao bì là xong.</p><h3>Hàng mua</h3><p class="dem">Số lượng đã gồm hao hụt.</p><div id="gtnl"></div><button type="button" class="nut" id="gtnlthem">Thêm một dòng</button><h3>Công và khoản khác</h3><div class="luoi">' + soO('giaCong', 'Tiền thuê người gia công, đồng', c['Tiền gia công'] || '') + soO('khac', 'Khoản khác, đồng', c['Tiền khác'] || '') + soO('phut', 'Phút công của xưởng', c['Phút công'] || '') + chon('loai', 'Các số ở đây là', [['Giá thật', 'Đã đo, chắc chắn'], ['Tạm tính', 'Tạm tính, chưa chắc']], c['Loại số'] || '', 'Chọn', ' required') + truong('ghiChu', 'Ghi chú', c['Ghi chú'] || '', 'dai') + '</div><p class="dem" style="margin-top:12px">Phút công bằng số người nhân số phút, chia cho số hàng làm ra. Ví dụ 2 người làm 60 phút được 40 cái thì mỗi cái 3 phút công.</p>', function (f) {
      function them(n) {
        var o = document.createElement('div'); o.className = 'gtnl'; o.innerHTML = '<label>Hàng mua<select required>' + U.luaChon(L.mua.map(function (v) { return [v.ma, v.ten + ' (' + v.dv + ')']; }), n.ma, 'Chọn') + '</select></label><label>Số lượng<input type="number" min="0" step="any" inputmode="decimal" required value="' + h(n.sl || '') + '"></label><button type="button" class="xoa" aria-label="Bỏ dòng">✕</button>';
        $('.xoa', o).onclick = function () { o.remove(); }; $('#gtnl', f).appendChild(o);
      }
      tachNL(c['Nguyên liệu']).forEach(them); if (!x) them({}); $('#gtnlthem', f).onclick = function () { them({}); };
    }, 'luuCongThuc', function (g, f) { return { sku: sku, v: x ? x.v : '', giaTri: g, nl: $$('.gtnl', f).map(function (o) { return { ma: $('select', o).value, sl: Number($('input', o).value) }; }) }; });
  }

  /* ----- Các mức chung, chỉ CEO ----- */
  function formMuc() {
    var t = L.muc;
    hop('Các mức chung để tính giá', '<p class="dem">Đổi ở đây thì giá gợi ý đổi theo ngay. Báo giá đã duyệt không đổi. Kế toán và Sales không thấy bảng này.</p><h3>Chi phí</h3><div class="luoi">' + soO('GIO_CONG_XUONG', 'Chi phí một giờ công xưởng, đồng', t.GIO_CONG_XUONG) + soO('CHI_PHI_CHUNG', 'Chi phí chung, % giá bán', t.CHI_PHI_CHUNG, 'min="0" max="94" step="any"') + soO('PHI_DON_XK', 'Phí mỗi đơn xuất khẩu (xe, cảng, chứng từ), đồng', t.PHI_DON_XK) + soO('PHI_DON_TN', 'Phí mỗi đơn trong nước (xe), đồng', t.PHI_DON_TN) + soO('VAT_XK', 'VAT đầu vào tính vào giá hàng xuất khẩu, %', t.VAT_XK, 'required min="0" max="100" step="any"') + '</div><p class="dem" style="margin-top:12px">VAT đầu vào: để 100 khi chưa hoàn được thuế. Khi hoàn thuế đều thì giảm xuống.</p><h3>Lãi mong muốn, % giá bán</h3><div class="luoi">' +
      Object.keys(NHOM).map(function (n) { return soO('LAI_' + n, NHOM[n], t['LAI_' + n], 'min="0" max="94" step="any"'); }).join('') + '</div><h3>Tỷ giá để báo giá</h3><div class="luoi">' + soO('TY_GIA_USD', '1 USD bằng bao nhiêu đồng', t.TY_GIA_USD) + soO('TY_GIA_EUR', '1 EUR bằng bao nhiêu đồng', t.TY_GIA_EUR) + '</div>', null, 'luuMucGia', function (g) { return { giaTri: g, cu: t }; }, 'Đã lưu các mức chung.');
  }

  /* ----- Giá gợi ý trong lúc làm báo giá. c: { o: khung các dòng, kh(), tien(), tinh() } ----- */
  function noiBaoGia(c) {
    var hen, toi = 0;
    c.o.addEventListener('input', function (e) { if (e.target.dataset.c === 'Đơn giá') { var r = e.target.closest('.dongdon'); delete r.dataset.tudong; hienDong(r); } });
    function o(r, t) { return $('[data-c="' + t + '"]', r); }
    function hienDong(r) {
      var g = Number(r.dataset.goiy) || 0, v = o(r, 'Đơn giá').value, thap = g && v !== '' && Number(v) < g - 1e-9, e = $('.goiy', r), l = $('.lydogia', r), kh = c.kh(), sl = Number(o(r, 'Số lượng').value);
      e.hidden = false; e.className = 'goiy' + (thap ? ' thap' : ''); e.innerHTML = r.dataset.goiy === undefined ? (kh && sl ? 'Đang tính giá gợi ý…' : !kh ? 'Chọn khách để xem giá gợi ý.' : 'Nhập số lượng để xem giá gợi ý.') : !g ? (r.dataset.goiy === 'loi' ? 'Chưa lấy được giá gợi ý. Vẫn nhập giá được.' : 'Chưa có giá gợi ý cho mã này.') : '<span>Giá gợi ý <b>' + gia(g, c.tien()) + '</b>' + (thap ? ', giá đang nhập thấp hơn' : '') + '</span>' + (v === '' || Number(v) !== g ? '<button type="button" class="nut nho" data-dung>Dùng giá này</button>' : '');
      l.hidden = !thap || U.laCEO(); $('input', l).required = !l.hidden; if ($('[data-dung]', e)) $('[data-dung]', e).onclick = function () { o(r, 'Đơn giá').value = g; r.dataset.tudong = '1'; hienDong(r); c.tinh(); };
    }
    function hoi() {
      var ds = $$('.dongdon', c.o), lan = ++toi, kh = c.kh(); if (!kh || !ds.some(function (r) { return Number(o(r, 'Số lượng').value) > 0; })) { ds.forEach(function (r) { delete r.dataset.goiy; hienDong(r); }); return; }
      U.goi('goiYGia', { giaTri: { 'Mã KH': kh, 'Tiền tệ': c.tien() }, dong: ds.map(function (r) { return { SKU: o(r, 'SKU').value, 'Số lượng': Number(o(r, 'Số lượng').value) || 0, 'Đơn giá': Number(o(r, 'Đơn giá').value) || 0 }; }) }).then(function (k) {
        if (lan !== toi || !document.contains(c.o)) return; ds.forEach(function (r, i) { var g = k.gia[i], p = o(r, 'Đơn giá'); if (Number(o(r, 'Số lượng').value) > 0) r.dataset.goiy = g || ''; else delete r.dataset.goiy; if (g && (p.value === '' || r.dataset.tudong)) { p.value = g; r.dataset.tudong = '1'; } hienDong(r); }); c.tinh();
      }, function (e) { if (lan !== toi || !document.contains(c.o)) return; if (e.ma === 'HET_PHIEN') return U.xuLyLoi(e); ds.forEach(function (r) { r.dataset.goiy = 'loi'; hienDong(r); }); });
    }
    var cu = ''; // chỉ hỏi lại máy chủ khi khách, tiền tệ, mã hàng, số lượng hoặc giá đã đổi
    return function () { var k = JSON.stringify([c.kh(), c.tien(), $$('.dongdon', c.o).map(function (r) { return [o(r, 'SKU').value, o(r, 'Số lượng').value, r.dataset.tudong ? '' : o(r, 'Đơn giá').value]; })]); if (k === cu) return; cu = k; toi++; $$('.dongdon', c.o).forEach(hienDong); clearTimeout(hen); hen = setTimeout(hoi, 500); };
  }

  /* ----- Lãi của báo giá, chỉ CEO xem ----- */
  function layLai(ma, v) { var k = ma + '|' + v; if (!LAI[k]) { LAI[k] = U.goi('laiDon', { ma: ma }); LAI[k].catch(function () { delete LAI[k]; }); } return LAI[k]; }
  var MAU = { xanh: ['tot', 'Đạt lãi mong muốn'], vang: ['lam', 'Lãi thấp'], do: ['huy', 'Dưới hòa vốn'] };
  function bangLai(o, ma, v, tien) {
    if (!o) return; o.innerHTML = '<h2>Lãi của báo giá</h2><div class="the"><p class="trong" style="margin:0">Đang tính lãi…</p></div>';
    layLai(ma, v).then(function (r) {
      if (!document.contains(o)) return; var t = r.tong;
      o.innerHTML = '<h2>Lãi của báo giá</h2><div class="the"><p class="dem">Chỉ CEO thấy phần này. Tính theo giá thành hôm nay, ' + (r.xk ? 'hàng xuất khẩu nên có cộng VAT đầu vào' : 'hàng trong nước') + '. Chưa tính phí vận chuyển thu riêng của khách.</p>' + r.dong.map(function (x) {
        if (x.thieu) return '<div class="gtl"><div class="gtld"><b>' + h(x.SKU) + '</b>' + nhan('', 'Chưa có giá thành') + '</div><p class="dem">' + h(x.thieu) + ', nên app không biết dòng này lãi hay lỗ. <a href="#/giathanh/sp/' + encodeURIComponent(x.SKU) + '">Nhập giá thành</a></p></div>';
        var c = MAU[x.mau]; return '<div class="gtl"><div class="gtld"><b>' + h(x.SKU) + '</b>' + nhan(c[0], c[1]) + (x.nhan === 'Tạm tính' ? nhan('lam', 'Giá thành tạm tính') : '') + '</div><dl><dt>Lãi</dt><dd><b>' + so(x.lai, 1) + '%</b> (mong muốn ' + so(x.muon, 1) + '%)</dd><dt>Giá bán, giá gợi ý</dt><dd>' + gia(x.gia, tien) + ', ' + gia(x.goiY, tien) + '</dd><dt>Giá hòa vốn</dt><dd>' + gia(x.hoaVon, tien) + '</dd><dt>Lãi góp</dt><dd>' + d(x.gop) + ' một sản phẩm, cả dòng ' + d(x.tongGop) + '</dd>' + (x.lyDo ? '<dt>Lý do giá thấp</dt><dd>' + h(x.lyDo) + '</dd>' : '') + '</dl>' + (x.mau === 'do' ? '<p class="bao" style="margin:8px 0 0">' + (x.gop > 0 ? 'Giá này chưa đủ trả phần chi phí chung và công xưởng, nhưng vẫn góp được ' + d(x.tongGop) + ' vào chi phí đó.' : 'Giá này lỗ ngay cả tiền hàng và chi phí trực tiếp.') + '</p>' : '') + '</div>';
      }).join('') + (t.pt === null ? '' : '<div class="tong"><span>' + (t.thieu ? 'Lãi các dòng tính được' : 'Lãi cả báo giá') + '</span><b>' + d(t.lai) + ' (' + so(t.pt, 1) + '%)</b></div>') + '</div>';
    }, function (e) { if (!document.contains(o)) return; if (e.ma === 'HET_PHIEN') return U.xuLyLoi(e); o.innerHTML = '<h2>Lãi của báo giá</h2><div class="bao">' + h(e.message) + ' <button class="nut nho" id="gtlai1">Thử lại</button></div>'; $('#gtlai1').onclick = function () { bangLai(o, ma, v, tien); }; });
  }
  function nhacDuyet(ma, v, xong) { // câu nhắc trong hộp duyệt giá
    layLai(ma, v).then(function (r) {
      function dem(f) { return r.dong.filter(f).length; } var c = [], a = dem(function (x) { return x.mau === 'do'; }), b = dem(function (x) { return x.mau === 'vang'; }), t = dem(function (x) { return !x.thieu && x.nhan === 'Tạm tính'; });
      if (a) c.push(a + ' dòng dưới giá hòa vốn'); if (b) c.push(b + ' dòng lãi thấp hơn mong muốn'); if (t) c.push(t + ' dòng dùng giá thành tạm tính'); if (r.tong.thieu) c.push(r.tong.thieu + ' dòng chưa có giá thành'); xong(c.length ? ' Lưu ý: ' + c.join(', ') + '.' : ' Mọi dòng đều đạt lãi mong muốn.');
    }, function () { xong(' Lưu ý: chưa tính được lãi của báo giá này.'); });
  }
  /* Đếm số mục chờ duyệt cho trang Tổng quan. Tải nền, sau khi trang đã hiện. */
  function demCho(xong) { if (L) return xong(choDuyet().length); var toi = ++luot; U.goi('taiGiaThanh').then(function (r) { if (toi !== luot) return; L = r; xong(choDuyet().length); }, function () { /* mở trang Giá thành sẽ báo lỗi rõ */ }); }
  return { ve: ve, quen: function () { L = null; LAI = {}; luot++; }, noiBaoGia: noiBaoGia, bangLai: bangLai, nhacDuyet: nhacDuyet, demCho: demCho };
};
