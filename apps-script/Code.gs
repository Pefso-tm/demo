/**
 * PEFSO App: phần máy chủ. Chạy trong Google Apps Script, đọc và ghi vào các file Google Sheet gốc.
 * Mã file Sheet nằm trong Script Properties, không ghi trong mã nguồn.
 * Thuộc tính cần có: SHEET_KH, SHEET_SP, SHEET_GD, SHEET_KHSX, SHEET_NCC, CLIENT_ID. SHEET_CH do hàm caiDat() tự tạo.
 * Phân hệ gia công nằm ở GiaCong.gs, cài bằng caiDatGiaCong(). Giá thành ở GiaThanh.gs, cài bằng caiDatGiaThanh().
 */
var PHIEN_BAN = '1.11.0';
var SO_NGAY_PHIEN = 7; // đăng nhập một lần dùng được 7 ngày trên mỗi máy
var HIEU_LUC = 30; // báo giá có hiệu lực 30 ngày nếu không có thỏa thuận riêng
var VAI_TRO = { CEO: 'CEO', SALES: 'Sales', KETOAN: 'Kế toán', SANXUAT: 'Quản lý sản xuất' };
var TRANG_THAI_DON = ['Báo giá', 'Đã chốt', 'Đang sản xuất', 'Đã đóng gói', 'Đã xuất giao', 'Đã thu tiền', 'Đóng'];
// Vai trò được chuyển đơn SANG trạng thái này. CEO luôn được, và là người duy nhất chốt giá.
var DUOC_CHUYEN = {
  'Đã chốt': ['CEO'], 'Đang sản xuất': ['CEO', 'SANXUAT'], 'Đã đóng gói': ['CEO', 'SANXUAT'],
  'Đã xuất giao': ['CEO', 'SANXUAT'], 'Đã thu tiền': ['CEO', 'KETOAN'], 'Đóng': ['CEO', 'KETOAN']
};
var DANG_LAM = ['Đã chốt', 'Đang sản xuất', 'Đã đóng gói']; // các bước được đặt đợt giao và ghi giao hàng
var CON_THU = DANG_LAM.concat(['Đã xuất giao']); // các bước còn ghi tiền về
var CACH_THU = ['Khi hàng lên tàu', 'Trước khi giao']; // lúc thu phần còn lại sau tiền cọc
var HAN_COC = 7; // hạn đặt cọc mặc định: 7 ngày sau khi chốt đơn
// Ngoại lệ do CEO duyệt: việc được cho qua, cột ghi lý do, các bước duyệt được.
var NGOAI_LE = {
  sx: { ten: 'sản xuất khi chưa đủ tiền cọc', cot: 'Cho sản xuất khi chưa đủ cọc', buoc: ['Đã chốt'] },
  giao: { ten: 'giao hàng khi chưa trả đủ', cot: 'Cho giao khi chưa trả đủ', buoc: DANG_LAM },
  thu: { ten: 'kết thúc thu khi còn thiếu', cot: 'Cho thu thiếu', buoc: ['Đã xuất giao'] }
};
var DONG_SP = ['Banneton', 'Que mây', 'Tre', 'Túi PVC', 'Khác'];
var TRANG_THAI_KH = ['Hỏi hàng', 'Mẫu', 'Đã đặt đơn', 'Đã mua', 'Cần xác minh'];
var TIEN_TE = ['USD', 'EUR', 'VND'];
var INCOTERMS = ['EXW', 'FCA', 'FAS', 'FOB', 'CFR', 'CIF', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP'];

var NHOM_SP = ['Banneton', 'Rattan', 'Bamboo', 'PVC'];
var DAU_MA = { Banneton: ['BN', 'LN', 'AC'], Rattan: ['RT'], Bamboo: ['BM'], PVC: ['PV'] };
// Thông tin in trên báo giá. caiDat() ghi vào tab Cong_ty; sau đó sửa ở tab đó, không sửa ở đây.
var CONG_TY = [
  ['Ten_cong_ty', 'PEFSO COMPANY LIMITED'], ['Dia_chi', '71/43 Chua Boc Street, Kim Lien Ward, Hanoi, 100000, Vietnam'],
  ['Dien_thoai', '+84 24 62920360'], ['Email', ''], ['Website', 'www.pefso.com'],
  ['Ghi_chu_bao_gia', '']
];

var BANG = {
  khach: { file: 'SHEET_KH', tab: 'Khach_hang' },
  khachDong: { file: 'SHEET_KH', tab: 'KH_theo_dong_hang' },
  sanPham: { file: 'SHEET_SP', tab: 'Product Master' },
  don: { file: 'SHEET_GD', tab: 'Don-ban-hang' },
  donDong: { file: 'SHEET_GD', tab: 'Don-ban-hang-dong' },
  giaoHang: { file: 'SHEET_KHSX', tab: 'Giao-hang' },
  thuTien: { file: 'SHEET_GD', tab: 'Thu-tien' },
  keHoach: { file: 'SHEET_KHSX', tab: 'Ke-hoach' },
  ncc: { file: 'SHEET_NCC', tab: 'Nha_cung_cap' },
  taiKhoan: { file: 'SHEET_NCC', tab: 'Tai_khoan_NCC' },
  deNghi: { file: 'SHEET_GD', tab: 'De-nghi-chi' },
  deNghiDon: { file: 'SHEET_GD', tab: 'De-nghi-chi-don' },
  chiTien: { file: 'SHEET_GD', tab: 'Chi-tien' },
  coDinh: { file: 'SHEET_GD', tab: 'Chi-co-dinh' },
  chungTu: { file: 'SHEET_GD', tab: 'Chung-tu' },
  nguoiDung: { file: 'SHEET_CH', tab: 'Nguoi_dung' },
  congTy: { file: 'SHEET_CH', tab: 'Cong_ty' },
  nhatKy: { file: 'SHEET_CH', tab: 'Nhat_ky' },
  gcSoCu: { file: 'SHEET_GC', tab: 'So-cu' }, gcBangCu: { file: 'SHEET_GC', tab: 'Bang-cu' }, gcLuot: { file: 'SHEET_GC', tab: 'Luot' }, gcKhoan: { file: 'SHEET_GC', tab: 'Khoan-khac' }, gcChot: { file: 'SHEET_GC', tab: 'Bang-thang' }, gcXuat: { file: 'SHEET_GC', tab: 'Xuat-CK' },
  gcGiaiThich: { file: 'SHEET_GC', tab: 'Giai-thich' }, gcThayDoi: { file: 'SHEET_GC', tab: 'Thay-doi' }, gcDongBo: { file: 'SHEET_GC', tab: 'Dong-bo' }, gcThietLap: { file: 'SHEET_GC', tab: 'Thiet-lap' },
  luChuc: { file: 'SHEET_LUONG', tab: 'Chuc-danh' }, luThang: { file: 'SHEET_LUONG', tab: 'Thang-luong' }, luMuc: { file: 'SHEET_LUONG', tab: 'Muc-luong' }, luCong: { file: 'SHEET_LUONG', tab: 'Cong-thang' }, luNhap: { file: 'SHEET_LUONG', tab: 'Nhap-thang' }, luChot: { file: 'SHEET_LUONG', tab: 'Bang-luong' }, luThietLap: { file: 'SHEET_LUONG', tab: 'Thiet-lap' },
  luTK: { file: 'SHEET_LUONG', tab: 'Tai-khoan' }, luXuat: { file: 'SHEET_LUONG', tab: 'Xuat-CK' },
  gtMua: { file: 'SHEET_GIA', tab: 'Gia-mua' }, gtCT: { file: 'SHEET_GIA', tab: 'Cong-thuc' }, gtThietLap: { file: 'SHEET_GIA', tab: 'Thiet-lap' }
};
// Cột được gửi về app. Cột không có ở đây thì không vai trò nào nhận được qua app.
var COT = {
  khach: ['Ma_KH', 'Ma_cu', 'Ten_cong_ty', 'Nguoi_lien_he', 'Thi_truong', 'Vai_tro', 'Email', 'Email_khac', 'Dien_thoai', 'WhatsApp', 'Link_WhatsApp', 'Muc_uu_tien', 'Nguoi_phu_trach', 'Ghi_chu'],
  khachDong: ['Ma_KH', 'Dong_san_pham', 'Trang_thai', 'Lich_su_giao_dich', 'San_pham', 'So_luong', 'Viec_tiep_theo', 'Ngay_hen'],
  sanPham: ['SKU', 'Category', 'Subcategory', 'Product Name', 'Dimensions', 'Unit', 'Status', 'Shape', 'Material', 'Color', 'MOQ', 'Packing', 'Description', 'Matching SKU'],
  nguoiDung: ['Email', 'Ten', 'Vai_tro', 'Trang_thai'],
  don: ['Số', 'Ngày', 'Mã KH', 'Số báo giá', 'Ngày giao dự kiến', 'Trạng thái', 'Tổng tiền', 'Tiền tệ', 'Incoterms', 'Nơi giao', 'Điều khoản thanh toán', 'Tỷ lệ đặt cọc (%)', 'Phí vận chuyển', 'Ngày sửa', 'Người sửa', 'Hiệu lực (ngày)', 'Duyệt giá', 'Ngày duyệt', 'PO khách', 'Ngày hủy', 'Người hủy', 'Lý do hủy',
    'Cách thu còn lại', 'Hạn đặt cọc', 'Hạn thu còn lại', 'Ngày xuất giao', 'Cho sản xuất khi chưa đủ cọc', 'Cho giao khi chưa trả đủ', 'Cho thu thiếu'],
  donDong: ['Số đơn', 'Dòng', 'SKU', 'Số lượng', 'Đơn giá', 'Thành tiền', 'Lý do giá thấp'],
  // Tab Giao-hang còn hai cột công thức (tiêu đề cam) SKU và Tiến độ: không khai ở đây, app không đọc và không ghi.
  giaoHang: ['Số đơn', 'Dòng', 'Đợt', 'Ngày dự kiến', 'SL dự kiến', 'Ngày giao thật', 'SL giao thật', 'Số chứng từ', 'Ghi chú', 'Ngày sửa', 'Người sửa'],
  // Mỗi lần tiền về một dòng. Ghi nhầm thì hủy phiếu, không xóa.
  thuTien: ['Số phiếu', 'Ngày thu', 'Số đơn', 'Số tiền về', 'Phí ngân hàng', 'Tiền tệ', 'Tỷ giá', 'Thành tiền VND', 'Số chứng từ', 'Ghi chú', 'Ngày hủy', 'Người hủy', 'Lý do hủy', 'Ngày tạo', 'Người tạo'],
  // Chỉ các cột nhập tay của tab Ke-hoach; các cột tiêu đề cam là công thức. App chỉ ghi, không gửi về giao diện.
  keHoach: ['Số đơn', 'Dòng', 'PO khách', 'Ngày chốt', 'Mã KH', 'Khách hàng', 'SKU', 'Quy cách', 'SL đặt', 'ĐVT', 'Hạn giao', 'Tình trạng', 'Ghi chú'],
  // Suppliers: không khai cột ghi chú, đánh giá, hồ sơ. Tab giá mua (Gia_theo_NCC) app không đọc.
  ncc: ['Ma_NCC', 'Ten_cong_ty', 'Loai_NCC', 'Mat_hang_dich_vu', 'Nguoi_lien_he', 'Dien_thoai', 'Email', 'Dia_chi', 'Dieu_kien_thanh_toan', 'Trang_thai', 'Duyet', 'Nguoi_them', 'Nguoi_duyet', 'Ngay_duyet', 'Ly_do_tra'],
  // Số tài khoản không đi qua locDong(): taiChi() chỉ gửi 4 số cuối, số đầy đủ lấy bằng xemTaiKhoan().
  taiKhoan: ['Ma_TK', 'Ma_NCC', 'Ngan_hang', 'So_tai_khoan', 'Chu_tai_khoan', 'Chi_nhanh', 'SWIFT', 'Trang_thai', 'Nguoi_nhap', 'Ngay_nhap', 'Nguoi_duyet', 'Ngay_duyet', 'Ly_do'],
  deNghi: ['Số', 'Ngày lập', 'Người lập', 'Loại chi', 'Mã NCC', 'Người nhận', 'Nội dung', 'Số tiền', 'Tiền tệ', 'Hạn trả', 'Cách trả', 'Trạng thái', 'Người duyệt', 'Ngày duyệt', 'Ý kiến CEO', 'Mã chi cố định', 'Kỳ', 'Ngày hủy', 'Người hủy', 'Lý do hủy', 'Ngày sửa', 'Người sửa'],
  deNghiDon: ['Số đề nghị', 'Số đơn', 'Số tiền'],
  chiTien: ['Số phiếu', 'Ngày trả', 'Số đề nghị', 'Số tiền trả', 'Phí ngân hàng (VND)', 'Tiền tệ', 'Tỷ giá', 'Thành tiền VND', 'Cách trả', 'Trả từ', 'Mã TK nhận', 'Số chứng từ', 'Ghi chú', 'Ngày hủy', 'Người hủy', 'Lý do hủy', 'Ngày tạo', 'Người tạo'],
  coDinh: ['Mã', 'Tên khoản', 'Loại chi', 'Mã NCC', 'Người nhận', 'Cách trả', 'Số tiền', 'Tiền tệ', 'Ngày trả', 'Từ kỳ', 'Đến kỳ', 'Trạng thái', 'Người duyệt', 'Ngày duyệt', 'Người sửa'],
  // Mã file Drive không gửi về app: taiChi() chọn từng cột.
  chungTu: ['Mã CT', 'Nhóm', 'Loại', 'Số đề nghị', 'Số phiếu', 'Mã NCC', 'Tên file', 'Mã file', 'Người tải', 'Ngày tải', 'Ngày hủy', 'Người hủy', 'Lý do hủy'],
  // Gia công, xem GiaCong.gs. So-cu và Bang-cu là bản chép, bị thay toàn bộ mỗi lần cập nhật: không sửa tay.
  gcSoCu: ['Dòng', 'Tháng', 'Ngày', 'Mã GC', 'PO', 'Lô', 'Mây giao (kg)', 'Dây giao (cuộn)', 'Bó mang về', 'Bó lỗi', 'Bó thiếu', 'Bó thừa', 'Đơn giá', 'Thành tiền file cũ', 'Ghi chú'],
  gcBangCu: ['Tháng', 'Mã GC', 'Tiền bó', 'Tiền công thời vụ', 'Tiền bê tông', 'Nợ tháng trước', 'Thực lĩnh', 'Bê tông theo sổ', 'Tiền mặt'],
  gcLuot: ['Số phiếu', 'Ngày', 'Mã GC', 'PO', 'Lô', 'Mây giao (kg)', 'Dây giao (cuộn)', 'Bó mang về', 'Bó lỗi', 'Phế phẩm (kg)', 'Mây trả lại (kg)', 'Đơn giá', 'Thành tiền', 'Ghi chú', 'Ngày tạo', 'Người tạo', 'Ngày hủy', 'Người hủy', 'Lý do hủy'],
  gcKhoan: ['Số', 'Tháng', 'Mã GC', 'Loại', 'Số tiền', 'Ghi chú', 'Ngày tạo', 'Người tạo', 'Ngày hủy', 'Người hủy'],
  gcChot: ['Khóa', 'Nguồn', 'Tháng', 'Mã GC', 'Bó đạt', 'Tiền bó', 'Khoản khác', 'Thực lĩnh', 'Ngày chốt', 'Người chốt'],
  gcXuat: ['Khóa', 'Nguồn', 'Tháng', 'Mã GC', 'Số tiền', 'Mã TK', 'Lúc xuất', 'Người xuất'],
  gcGiaiThich: ['Khóa', 'Tháng', 'Mã GC', 'Lệch', 'Giải thích', 'Người ghi', 'Ngày ghi'],
  gcThayDoi: ['Lúc', 'Loại', 'Tháng', 'Ngày', 'Mã GC', 'Trước', 'Sau', 'Dòng'],
  gcDongBo: ['Lúc', 'Kết quả', 'Số dòng', 'Thêm', 'Sửa', 'Bỏ', 'Nhập muộn', 'Ghi chú'],
  gcThietLap: ['Muc', 'Gia_tri'],
  luChuc: ['Chức danh', 'Thang', 'Xăng xe', 'Điện thoại', 'KPI tối đa', 'TC1', 'TC2', 'TC3', 'TC4', 'TC5'], luThang: ['Thang', 'Bậc 1', 'Bậc 2', 'Bậc 3', 'Bậc 4', 'Bậc 5', 'Bậc 6', 'Bậc 7'],
  luMuc: ['Mã NV', 'Từ tháng', 'Loại', 'Chức danh', 'Bậc', 'Mức lương', 'Xăng xe', 'Điện thoại', 'KPI tối đa', 'Đóng BH', 'Cách tính thuế', 'Người phụ thuộc', 'Người ghi', 'Lúc ghi'],
  luCong: ['Khóa', 'Tháng', 'Mã NV', 'Tên', 'Công', 'Giờ quá chuẩn', 'Tăng ca thường', 'Tăng ca nghỉ', 'Tăng ca lễ', 'Tăng ca chưa duyệt', 'Ngày lễ', 'Ngày thiếu giờ', 'Ngày không chấm', 'Chờ duyệt', 'Lúc lấy'],
  luNhap: ['Khóa', 'Tháng', 'Mã NV', 'Nghỉ có lương', 'Công tác', 'Nghỉ BHXH', 'TC1', 'TC2', 'TC3', 'TC4', 'TC5', 'Không xét KPI', 'Tiền làm tại nhà', 'Thưởng khác', 'Điều chỉnh', 'Tạm ứng', 'Ghi chú', 'Người ghi', 'Lúc ghi'],
  luChot: ['Khóa', 'Tháng', 'Mã NV', 'Tên', 'Lương theo công', 'Tăng ca', 'Hỗ trợ', 'Thưởng KPI', 'Khoản khác', 'Tổng thu nhập', 'Bảo hiểm', 'Thuế', 'Tạm ứng', 'Thực nhận', 'BH công ty đóng', 'Chi tiết', 'Ngày chốt', 'Người chốt'], luThietLap: ['Muc', 'Gia_tri'],
  luTK: ['Mã NV', 'Cách nhận', 'Ngân hàng', 'Số tài khoản', 'Chủ tài khoản', 'Ủy quyền', 'Người ghi', 'Lúc ghi'], luXuat: ['Khóa', 'Tháng', 'Mã NV', 'Số tiền', 'Ngân hàng', 'Bốn số cuối', 'Lúc xuất', 'Người xuất'],
  // Giá thành, xem GiaThanh.gs. Chỉ CEO, Kế toán nhận qua taiGiaThanh; Sales chỉ nhận giá gợi ý.
  gtMua: ['Số', 'Mã', 'Tên', 'Đơn vị', 'Giá', 'VAT (%)', 'Loại giá', 'Mã NCC', 'Áp dụng từ', 'Căn cứ', 'Trạng thái', 'Người nhập', 'Lúc nhập', 'Người duyệt', 'Lúc duyệt', 'Lý do trả'],
  gtCT: ['Số', 'SKU', 'Nguyên liệu', 'Tiền gia công', 'Tiền khác', 'Phút công', 'Loại số', 'Ghi chú', 'Trạng thái', 'Người nhập', 'Lúc nhập', 'Người duyệt', 'Lúc duyệt', 'Lý do trả'], gtThietLap: ['Muc', 'Gia_tri']
};
var COT_THEO_VAI_TRO = {
  SANXUAT: {
    khach: ['Ma_KH', 'Ten_cong_ty', 'Thi_truong'], khachDong: [],
    don: ['Số', 'Ngày', 'Mã KH', 'Ngày giao dự kiến', 'Trạng thái', 'Incoterms', 'Nơi giao', 'Ngày sửa', 'Người sửa', 'PO khách', 'Ngày hủy', 'Người hủy'], // không có Lý do hủy: lý do có thể nhắc tới giá
    donDong: ['Số đơn', 'Dòng', 'SKU', 'Số lượng'], thuTien: []
  }
};
var SUA_KHACH = ['Ten_cong_ty', 'Nguoi_lien_he', 'Thi_truong', 'Vai_tro', 'Email', 'Email_khac', 'Dien_thoai', 'WhatsApp', 'Muc_uu_tien', 'Nguoi_phu_trach', 'Ghi_chu'];
var SUA_KHACH_DONG = ['Trang_thai', 'Lich_su_giao_dich', 'San_pham', 'So_luong', 'Viec_tiep_theo', 'Ngay_hen'];

/* ---------- Cổng vào ---------- */
function doGet() { return traLoi({ ok: true, data: { app: 'PEFSO', phienBan: PHIEN_BAN } }); }

function doPost(e) {
  var dau = Date.now(); NHO = null; TT = {}; DO = { mo: 0, doc: 0 };
  try {
    var y = JSON.parse(e.postData.contents); if (CHI_DOC.indexOf(y.action) >= 0) NHO = {};
    if (y.action === 'dangNhap') return traLoi({ ok: true, data: dangNhap(y.credential) });
    if (y.action === 'doiVe') return traLoi({ ok: true, data: doiVe((y.data || y).ve) });
    var nguoi = nguoiTuPhien(y.token, y.vaiThu);
    var ham = Object.prototype.hasOwnProperty.call(HANH_DONG, y.action) ? HANH_DONG[y.action] : null;
    if (!ham && typeof HANH_DONG_GC !== 'undefined' && Object.prototype.hasOwnProperty.call(HANH_DONG_GC, y.action)) ham = HANH_DONG_GC[y.action]; // GiaCong.gs
    if (!ham && typeof HANH_DONG_LUONG !== 'undefined' && Object.prototype.hasOwnProperty.call(HANH_DONG_LUONG, y.action)) ham = HANH_DONG_LUONG[y.action]; // Luong.gs
    if (!ham && typeof HANH_DONG_GIA !== 'undefined' && Object.prototype.hasOwnProperty.call(HANH_DONG_GIA, y.action)) ham = HANH_DONG_GIA[y.action]; // GiaThanh.gs
    if (!ham) throw loi('KHONG_HO_TRO', 'Máy chủ chưa có chức năng "' + y.action + '". Cần triển khai lại bản Code.gs mới nhất.');
    if (nguoi.vaiTro === 'SALES') chanKhachNguoiKhac(nguoi, y.action, y.data || {});
    var kq = ham(nguoi, y.data || {}); return traLoi({ ok: true, data: kq, ms: { tong: Date.now() - dau, mo: DO.mo, doc: DO.doc } });
  } catch (err) {
    if (!err.ma) console.error(err && err.stack || err);
    return traLoi({ ok: false, ma: err.ma || 'LOI_MAY_CHU', trung: err.trung, loi: err.ma ? err.message : 'Máy chủ gặp lỗi. Dữ liệu vừa nhập có thể chưa được lưu, hãy tải lại rồi kiểm tra.' });
  }
}
// Việc chỉ đọc: mỗi tab đọc một lần rồi dùng lại trong lần gọi đó. Việc có ghi thì luôn đọc mới.
var CHI_DOC = ['taiDuLieu', 'taiChi', 'taiGiaCong', 'luotGiaCong', 'taiLuong', 'xemCKLuong', 'taiGiaThanh', 'goiYGia', 'laiDon'], NHO = null, TT = {}, DO = { mo: 0, doc: 0 }; // DO: thời gian mở file và đọc Sheet, để biết chậm ở đâu
var HANH_DONG = { veChamCong: veChamCong, taiDuLieu: taiDuLieu, taiChi: taiChi, luuKhach: luuKhach, luuKhachDong: luuKhachDong, giaoKhach: giaoKhach, luuSanPham: luuSanPham, luuDon: luuDon, duyetGia: duyetGia, chuyenTrangThai: chuyenTrangThai, luuPO: luuPO, huyDon: huyDon, khoiPhucDon: khoiPhucDon, luuDot: luuDot, boDot: boDot, ghiGiao: ghiGiao, ghiThu: ghiThu, huyThu: huyThu, luuHanThu: luuHanThu, duyetNgoaiLe: duyetNgoaiLe,
  luuNCC: luuNCC, duyetNCC: duyetNCC, xoaNCC: xoaNCC, xemTaiKhoan: xemTaiKhoan, luuDeNghi: luuDeNghi, duyetChi: duyetChi, huyDeNghi: huyDeNghi, ghiChi: ghiChi, huyChi: huyChi, luuCoDinh: luuCoDinh, doiCoDinh: doiCoDinh, lapKyCoDinh: lapKyCoDinh, taiChungTu: taiChungTu, xemChungTu: xemChungTu, huyChungTu: huyChungTu,
  dsNguoiDung: dsNguoiDung, luuNguoiDung: luuNguoiDung, dangXuat: dangXuat };

function traLoi(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function loi(ma, thongBao) { var e = new Error(thongBao); e.ma = ma; return e; }
function thuocTinh(k) { var v = TT[k] || PropertiesService.getScriptProperties().getProperty(k); TT[k] = v; if (!v) throw loi('CHUA_CAI_DAT', 'Máy chủ chưa cài đặt ' + k + '.'); return v; }

/* ---------- Đăng nhập ---------- */
function dangNhap(credential) {
  if (typeof credential !== 'string' || credential.length > 4096 || !credential) throw loi('DANG_NHAP', 'Thiếu thông tin đăng nhập.');
  // Chỉ gọi một lần mỗi lần đăng nhập, nên không chạm giới hạn của tokeninfo.
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw loi('DANG_NHAP', 'Google không xác nhận được lần đăng nhập này. Hãy thử lại.');
  var t = JSON.parse(r.getContentText());
  var hopLe = t.aud === thuocTinh('CLIENT_ID') && (t.iss === 'accounts.google.com' || t.iss === 'https://accounts.google.com') &&
    Number(t.exp) * 1000 > Date.now() && String(t.email_verified) === 'true';
  if (!hopLe) throw loi('DANG_NHAP', 'Thông tin đăng nhập không hợp lệ hoặc đã hết hạn.');
  var nguoi = timNguoi(t.email);
  var token = Utilities.getUuid() + Utilities.getUuid();
  var p = PropertiesService.getScriptProperties(), het = p.getProperties(), nay = Date.now();
  Object.keys(het).forEach(function (k) { if (k.indexOf('P:') === 0 && Number(het[k].split('|')[0]) < nay) p.deleteProperty(k); }); // dọn phiên cũ
  p.setProperty('P:' + bam(token), (nay + SO_NGAY_PHIEN * 864e5) + '|' + nguoi.email);
  khoa(function () { ghiNhatKy(nguoi, 'Đăng nhập', '', '', ''); });
  return { token: token, nguoi: nguoi };
}
function nguoiTuPhien(token, vaiThu) {
  if (typeof token !== 'string' || token.length < 60) throw loi('HET_PHIEN', 'Hãy đăng nhập lại.');
  var ph = String(PropertiesService.getScriptProperties().getProperty('P:' + bam(token)) || '').split('|'), email = ph[1];
  if (!email || Number(ph[0]) < Date.now()) throw loi('HET_PHIEN', 'Phiên làm việc đã hết. Hãy đăng nhập lại.');
  var n = timNguoi(email); n._token = token; n.vaiThat = n.vaiTro;
  // CEO xem thử vai trò khác: máy chủ áp đúng quyền của vai đó, chỉ có thể hạ quyền chứ không nâng.
  // "SALES:email" là xem đúng như một Sales cụ thể, chỉ thấy khách của người đó.
  var th = String(vaiThu || '').split(':'); n.phuTrach = email;
  if (n.vaiThat === 'CEO' && Object.prototype.hasOwnProperty.call(VAI_TRO, th[0])) {
    n.vaiTro = th[0]; if (th[0] === 'SALES' && th[1]) { var s = timNguoi(th[1]); if (s.vaiTro !== 'SALES') throw loi('DU_LIEU', 'Người này không còn là Sales.'); n.phuTrach = s.email; n.ten = s.ten; }
  }
  return n;
}
function timNguoi(email) {
  email = String(email).trim().toLowerCase();
  var d = docBang('nguoiDung').dong.filter(function (x) { return String(x.Email).trim().toLowerCase() === email; })[0];
  if (!d || d.Trang_thai !== 'Đang dùng' || !Object.prototype.hasOwnProperty.call(VAI_TRO, d.Vai_tro)) throw loi('KHONG_CO_QUYEN', 'Email ' + email + ' chưa được cấp quyền dùng app. Hãy liên hệ người quản trị app.');
  return { email: email, ten: String(d.Ten || email), vaiTro: d.Vai_tro };
}
/* Chấm công là dự án Apps Script riêng (thư mục cham-cong/). App xin vé dùng một lần ở đây rồi đưa cho máy chủ chấm công,
   máy chủ đó gọi doiVe để biết người cầm vé là ai. Vé sống 2 phút. Không gửi khóa đăng nhập của app sang bên kia. */
function veChamCong(nguoi) { can(nguoi, ['CEO', 'SANXUAT']); var v = Utilities.getUuid() + Utilities.getUuid(); CacheService.getScriptCache().put('VE:' + bam(v), JSON.stringify({ email: nguoi.email, ten: nguoi.ten, vaiTro: nguoi.vaiTro }), 120); return { ve: v }; }
function doiVe(v) {
  var c = CacheService.getScriptCache(), k = typeof v === 'string' && v.length >= 60 && v.length < 200 ? 'VE:' + bam(v) : '', x = k && c.get(k); if (!x) throw loi('HET_PHIEN', 'Vé chấm công không đúng hoặc đã hết hạn.');
  c.remove(k); return JSON.parse(x);
}
function dangXuat(nguoi) { PropertiesService.getScriptProperties().deleteProperty('P:' + bam(nguoi._token)); return {}; }
function bam(s) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
function can(nguoi, ds) { if (ds.indexOf(nguoi.vaiTro) < 0) throw loi('KHONG_CO_QUYEN', 'Vai trò ' + VAI_TRO[nguoi.vaiTro] + ' không được làm việc này.'); }

/* ---------- Đọc và ghi Sheet ---------- */
var DA_MO = {}; // mỗi lần gọi chỉ mở một file một lần
function moFile(ten) { var id = thuocTinh(BANG[ten].file); if (!DA_MO[id]) { var t = Date.now(); DA_MO[id] = SpreadsheetApp.openById(id); DO.mo += Date.now() - t; } return DA_MO[id]; }
function moBang(ten) {
  var b = BANG[ten], f = moFile(ten), s = f.getSheetByName(b.tab);
  if (!s) throw loi('THIEU_BANG', 'Không tìm thấy tab "' + b.tab + '".');
  return { s: s };
}
// Google trả ô ngày theo múi giờ của dự án Apps Script, không theo múi giờ khai trong file. Đọc theo múi giờ của file thì file khai GMT bị lùi một ngày.
var MUI_GIO = 'Asia/Ho_Chi_Minh';
// Giờ Việt Nam luôn là UTC+7 từ 1976, nên tự tính ngày thay vì gọi dịch vụ của Google cho từng ô (chậm). Ngày cũ hơn vẫn hỏi Google.
function ngayVN(d) { var t = d.getTime(); return t > 1893456e5 ? new Date(t + 252e5).toISOString().slice(0, 10) : Utilities.formatDate(d, MUI_GIO, 'yyyy-MM-dd'); }
function docBang(ten) { if (!NHO) return docBangMoi(ten); return NHO[ten] = NHO[ten] || docBangMoi(ten); }
function docBangMoi(ten) {
  var m = moBang(ten), t0 = Date.now(), v = m.s.getDataRange().getValues(); DO.doc += Date.now() - t0;
  var cot = v[0].map(function (x) { return String(x).trim(); }), dong = [];
  (COT[ten] || []).forEach(function (c) { if (cot.indexOf(c) < 0) throw loi('THIEU_COT', 'Tab "' + BANG[ten].tab + '" thiếu cột "' + c + '". Có người đã đổi tên hoặc xóa cột.'); });
  for (var i = 1; i < v.length; i++) {
    if (v[i][0] === '' || v[i][0] == null) continue;
    var o = { _hang: i + 1 };
    cot.forEach(function (c, j) { if (c) o[c] = v[i][j] instanceof Date ? ngayVN(v[i][j]) : v[i][j]; });
    dong.push(o);
  }
  return { s: m.s, cot: cot, dong: dong };
}
var MUOI = '';
function phienBanDong(ten, o) { MUOI = MUOI || thuocTinh('SHEET_CH'); return bamNhanh(MUOI + JSON.stringify(COT[ten].map(function (c) { return o[c] === undefined ? '' : String(o[c]); }))).slice(0, 16); }
/* SHA-256 tính ngay trong mã, ra đúng kết quả của bam(). Dùng cho dấu phiên bản của hàng nghìn dòng, gọi dịch vụ Google từng dòng thì chậm. */
var SHA_K = [], SHA_H = [];
(function () { for (var n = 2; SHA_K.length < 64; n++) { for (var i = 2, nt = true; i * i <= n; i++) if (n % i === 0) { nt = false; break; } if (nt) { if (SHA_H.length < 8) SHA_H.push(((r = Math.sqrt(n)) - Math.floor(r)) * 4294967296 | 0); var r = Math.cbrt(n); SHA_K.push((r - Math.floor(r)) * 4294967296 | 0); } } })();
function bamNhanh(s) {
  try { s = unescape(encodeURIComponent(s)); } catch (e) { return bam(s); }
  var L = s.length, N = ((L + 8) >> 6) + 1, w = new Int32Array(N * 16), H = SHA_H.slice(), W = new Int32Array(64), i, j, x, y;
  for (i = 0; i < L; i++) w[i >> 2] |= s.charCodeAt(i) << (24 - (i & 3) * 8);
  w[L >> 2] |= 128 << (24 - (L & 3) * 8); w[N * 16 - 1] = L * 8;
  for (i = 0; i < w.length; i += 16) {
    var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (j = 0; j < 64; j++) {
      if (j < 16) W[j] = w[i + j];
      else { x = W[j - 15]; y = W[j - 2]; W[j] = W[j - 16] + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ x >>> 3) + W[j - 7] + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ y >>> 10) | 0; }
      x = h + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + (e & f ^ ~e & g) + SHA_K[j] + W[j] | 0;
      y = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & b ^ a & c ^ b & c) | 0;
      h = g; g = f; f = e; e = d + x | 0; d = c; c = b; b = a; a = x + y | 0;
    }
    [a, b, c, d, e, f, g, h].forEach(function (v, k) { H[k] = H[k] + v | 0; });
  }
  var B = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', m = [], kq = '';
  H.forEach(function (v) { m.push(v >>> 24, v >>> 16 & 255, v >>> 8 & 255, v & 255); });
  for (i = 0; i < 33; i += 3) { x = m[i] << 16 | (m[i + 1] || 0) << 8 | (m[i + 2] || 0); kq += B[x >> 18] + B[x >> 12 & 63] + B[x >> 6 & 63] + (i === 30 ? '=' : B[x & 63]); }
  return kq;
}
function chu(v) { v = v == null ? '' : String(v).trim(); return v ? "'" + v : ''; } // luôn lưu dạng chữ: không bị hiểu thành công thức, ngày hay số
function ghiO(b, hang, giaTri) { Object.keys(giaTri).forEach(function (c) { var j = b.cot.indexOf(c); if (j >= 0) b.s.getRange(hang, j + 1).setValue(giaTri[c]); }); }
function duCho(s, h, n) { var thieu = h + n - 1 - s.getMaxRows(); if (thieu > 0) s.insertRowsAfter(s.getMaxRows(), thieu + 50); }
function themDong(b, giaTri) { var h = b.s.getLastRow() + 1; duCho(b.s, h, 1); b.s.getRange(h, 1, 1, b.cot.length).setValues([b.cot.map(function (c) { return giaTri[c] === undefined ? '' : giaTri[c]; })]); return h; }
function khoa(ham) {
  var k = LockService.getScriptLock();
  if (!k.tryLock(20000)) throw loi('BAN', 'Có người khác đang lưu. Hãy thử lại sau vài giây.');
  try { var r = ham(); SpreadsheetApp.flush(); return r; } finally { k.releaseLock(); }
}
function maTiep(dong, cot, dau, soChuSo) {
  var max = 0; dong.forEach(function (d) { var s = String(d[cot]); if (s.indexOf(dau) === 0) { var n = Number(s.slice(dau.length)); if (n > max) max = n; } });
  var t = String(max + 1); while (t.length < soChuSo) t = '0' + t; return dau + t;
}
function homNay() { return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function ghiNhatKy(nguoi, viec, ma, cu, moi) {
  var s = moBang('nhatKy').s, b = { s: s, cot: s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0] };
  themDong(b, { Thoi_gian: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'), Email: chu(nguoi.email), Viec: chu(viec + (nguoi.vaiThat && nguoi.vaiThat !== nguoi.vaiTro ? ' (thử vai ' + VAI_TRO[nguoi.vaiTro] + ')' : '')), Ma: chu(ma), Truoc: chu(String(cu).slice(0, 2000)), Sau: chu(String(moi).slice(0, 2000)) });
}

/* ---------- Phân khách cho Sales ----------
   Cột Nguoi_phu_trach của tab Khach_hang ghi email người phụ trách. Sales chỉ nhận khách của mình, cùng đơn, đợt giao, tiền thu của khách đó.
   Ô trống hoặc ghi sai thì không Sales nào thấy, chỉ CEO, Kế toán (và tên khách cho Sản xuất). */
function emailPT(k) { return String(k.Nguoi_phu_trach || '').trim().toLowerCase(); }
function khachCua(nguoi, ds) { var r = {}; (ds || docBang('khach').dong).forEach(function (k) { if (emailPT(k) === nguoi.phuTrach) r[k.Ma_KH] = true; }); return r; }
function cuaMinh(ds, ma) { return typeof ma === 'string' && Object.prototype.hasOwnProperty.call(ds, ma); }
// Chạy trước mọi việc của Sales. Việc mới thêm sau này mặc định coi "ma" là số đơn và bị kiểm tra.
function chanKhachNguoiKhac(nguoi, viec, d) {
  if (['taiDuLieu', 'taiChi', 'dangXuat', 'luuSanPham'].indexOf(viec) >= 0) return;
  if (['luuNCC', 'luuDeNghi', 'huyDeNghi', 'taiChungTu', 'xemChungTu', 'huyChungTu'].indexOf(viec) >= 0) return; // không dùng "ma"; từng hàm tự kiểm tra người lập và đơn của Sales
  var ds = khachCua(nguoi);
  if (viec === 'luuKhach' || viec === 'luuKhachDong') { if (d.ma && !cuaMinh(ds, d.ma)) throw loi('KHONG_THAY', 'Không tìm thấy khách này trong danh sách của bạn.'); return; }
  if (d.ma) { var o = docBang('don').dong.filter(function (x) { return x['Số'] === d.ma; })[0]; if (!o || !cuaMinh(ds, o['Mã KH'])) throw loi('KHONG_THAY', 'Không tìm thấy đơn này trong danh sách của bạn.'); }
  if (d.giaTri && d.giaTri['Mã KH'] && !cuaMinh(ds, d.giaTri['Mã KH'])) throw loi('DU_LIEU', 'Khách này không có trong danh sách của bạn.');
}
function nguoiNhanKhach() { return docBang('nguoiDung').dong.filter(function (x) { return x.Vai_tro === 'SALES' || x.Vai_tro === 'CEO'; }).map(function (x) { return { email: String(x.Email).trim().toLowerCase(), ten: String(x.Ten || x.Email), vaiTro: x.Vai_tro, dung: x.Trang_thai === 'Đang dùng' }; }); }
function kiemPhuTrach(email) {
  email = String(email || '').trim().toLowerCase();
  if (email && !nguoiNhanKhach().some(function (x) { return x.dung && x.email === email; })) throw loi('DU_LIEU', 'Người phụ trách phải là Sales hoặc CEO đang dùng app.');
  return email;
}
function giaoKhach(nguoi, d) {
  can(nguoi, ['CEO']);
  if (!Array.isArray(d.ds) || !d.ds.length || d.ds.length > 1000) throw loi('DU_LIEU', 'Cần chọn ít nhất một khách.');
  var email = kiemPhuTrach(d.email);
  return khoa(function () {
    var b = docBang('khach'), theo = {}, sua = []; b.dong.forEach(function (k) { theo[k.Ma_KH] = k; });
    d.ds.forEach(function (x) {
      var k = x && cuaMinh(theo, x.ma) ? theo[x.ma] : null; if (!k) throw loi('KHONG_THAY', 'Có khách không còn trong file. Hãy tải lại.');
      if (phienBanDong('khach', k) !== x.v) throw loi('DA_DOI', 'Khách ' + k.Ma_KH + ' vừa được người khác sửa. Chưa giao khách nào, hãy tải lại rồi làm lại.');
      if (sua.indexOf(k) < 0) sua.push(k);
    });
    var truoc = sua.map(function (k) { return k.Ma_KH + ':' + emailPT(k); }).join(', ');
    sua.forEach(function (k) { ghiO(b, k._hang, { Nguoi_phu_trach: chu(email) }); k.Nguoi_phu_trach = email; });
    ghiNhatKy(nguoi, 'Giao khách', sua.length + ' khách', truoc, email || 'chưa giao cho ai');
    return { khach: sua.map(function (k) { return locDong(nguoi, 'khach', k); }) };
  });
}
function cacGiaTri(ds, c) { var r = []; ds.forEach(function (o) { var v = String(o[c] || '').trim(); if (v && v.length < 60 && r.indexOf(v) < 0) r.push(v); }); return r.sort(); }

/* ---------- Tải dữ liệu theo quyền ---------- */
function cotDuocXem(nguoi, ten) { var r = COT_THEO_VAI_TRO[nguoi.vaiTro]; return r && r[ten] ? r[ten] : COT[ten]; }
function locDong(nguoi, ten, o) { var r = ten === 'donDong' || ten === 'sanPham' ? {} : { _v: phienBanDong(ten, o) }; cotDuocXem(nguoi, ten).forEach(function (c) { r[c] = o[c] === undefined ? '' : o[c]; }); return r; }
function taiDuLieu(nguoi, d) { // app gửi phan: 'chinh' rồi gọi riêng taiChi cùng lúc, để hai phần chạy song song
  var kq = {
    nguoi: { email: nguoi.email, ten: nguoi.ten, vaiTro: nguoi.vaiTro, tenVaiTro: VAI_TRO[nguoi.vaiTro], vaiThat: nguoi.vaiThat }, homNay: homNay(), phienBan: PHIEN_BAN,
    danhMuc: { trangThaiDon: TRANG_THAI_DON, duocChuyen: DUOC_CHUYEN, dongSP: DONG_SP, trangThaiKH: TRANG_THAI_KH, tienTe: TIEN_TE, incoterms: INCOTERMS, nhomSP: NHOM_SP, dauMa: DAU_MA, hieuLuc: HIEU_LUC, dangLam: DANG_LAM, conThu: CON_THU, cachThu: CACH_THU }
  };
  if (nguoi.vaiTro !== 'SANXUAT') { kq.congTy = {}; docBang('congTy').dong.forEach(function (d) { kq.congTy[d.Muc] = d.Gia_tri; }); }
  var don = [], cuaToi = null, donToi = {};
  ['khach', 'khachDong', 'sanPham', 'don', 'donDong', 'giaoHang'].forEach(function (t) {
    var ds = cotDuocXem(nguoi, t).length ? docBang(t).dong : [];
    if (t === 'khach' && nguoi.vaiTro !== 'SANXUAT') { kq.danhMuc.thiTruong = cacGiaTri(ds, 'Thi_truong'); kq.danhMuc.vaiTroKH = cacGiaTri(ds, 'Vai_tro'); }
    if (nguoi.vaiTro === 'SALES') {
      if (t === 'khach') cuaToi = khachCua(nguoi, ds);
      if (t !== 'sanPham') ds = ds.filter(function (o) { return t === 'khach' || t === 'khachDong' ? cuaMinh(cuaToi, o.Ma_KH) : t === 'don' ? cuaMinh(cuaToi, o['Mã KH']) : cuaMinh(donToi, o['Số đơn']); });
      if (t === 'don') ds.forEach(function (o) { donToi[o['Số']] = true; });
    }
    if (t === 'don') don = ds;
    kq[t] = ds.map(function (o) { return locDong(nguoi, t, o); });
  });
  if (nguoi.vaiTro !== 'SANXUAT') kq.nhanVien = nguoi.vaiTro === 'SALES' ? [{ email: nguoi.phuTrach, ten: nguoi.ten, vaiTro: 'SALES', dung: true }] : nguoiNhanKhach();
  var phieu = docBang('thuTien').dong, theo = {}; if (nguoi.vaiTro === 'SALES') phieu = phieu.filter(function (p) { return cuaMinh(donToi, p['Số đơn']); }); phieu.forEach(function (p) { (theo[p['Số đơn']] = theo[p['Số đơn']] || []).push(p); });
  kq.thuTien = cotDuocXem(nguoi, 'thuTien').length ? phieu.map(function (o) { return locDong(nguoi, 'thuTien', o); }) : [];
  kq.thu = {}; don.forEach(function (o) { if (o['Trạng thái'] !== 'Báo giá' && !o['Ngày hủy']) kq.thu[o['Số']] = locThu(nguoi, tinhThu(o, theo[o['Số']] || [])); });
  if (typeof gcBat === 'function' && gcBat(nguoi)) kq.giaCong = true;
  if (typeof luBat === 'function' && luBat(nguoi)) kq.luong = true;
  if (typeof gtXemGia === 'function') { if (gtXemGia(nguoi)) kq.giaThanh = true; if (gtBan(nguoi)) kq.goiYGia = true; }
  if (d && d.phan === 'chinh') return kq;
  var c = taiChi(nguoi); Object.keys(c).forEach(function (t) { kq[t] = c[t]; });
  return kq;
}

/* ---------- Nhân viên và phân quyền ---------- */
function dsNguoiDung(nguoi) { can(nguoi, ['CEO']); return { ds: docBang('nguoiDung').dong.map(function (o) { return locDong(nguoi, 'nguoiDung', o); }) }; }
function luuNguoiDung(nguoi, d) {
  can(nguoi, ['CEO']);
  var email = String(d.email || '').trim().toLowerCase(), g = { Ten: String(d.ten || '').trim().slice(0, 100), Vai_tro: d.vaiTro, Trang_thai: d.trangThai };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw loi('DU_LIEU', 'Email không đúng dạng.');
  if (!g.Ten) throw loi('DU_LIEU', 'Cần nhập tên.');
  if (typeof g.Vai_tro !== 'string' || !Object.prototype.hasOwnProperty.call(VAI_TRO, g.Vai_tro)) throw loi('DU_LIEU', 'Cần chọn vai trò.');
  if (['Đang dùng', 'Ngừng'].indexOf(g.Trang_thai) < 0) throw loi('DU_LIEU', 'Trạng thái không hợp lệ.');
  if (email === nguoi.email && (g.Vai_tro !== 'CEO' || g.Trang_thai !== 'Đang dùng')) throw loi('DU_LIEU', 'Không tự bỏ quyền CEO của chính mình được, để tránh không còn ai quản trị app.');
  return khoa(function () {
    var b = docBang('nguoiDung'), cu = b.dong.filter(function (x) { return String(x.Email).trim().toLowerCase() === email; })[0], o = { Email: email, Ten: g.Ten, Vai_tro: g.Vai_tro, Trang_thai: g.Trang_thai };
    if (d.v) {
      if (!cu || phienBanDong('nguoiDung', cu) !== d.v) throw loi('DA_DOI', 'Nhân viên này vừa được người khác sửa. Hãy mở lại mục Phân quyền.');
      o.Email = cu.Email; ghiO(b, cu._hang, { Ten: chu(g.Ten), Vai_tro: g.Vai_tro, Trang_thai: g.Trang_thai });
    } else {
      if (cu) throw loi('DU_LIEU', 'Email này đã có trong danh sách.');
      themDong(b, { Email: chu(email), Ten: chu(g.Ten), Vai_tro: g.Vai_tro, Trang_thai: g.Trang_thai });
    }
    ghiNhatKy(nguoi, cu ? 'Sửa quyền' : 'Thêm nhân viên', email, cu ? [cu.Ten, cu.Vai_tro, cu.Trang_thai].join(', ') : '', [g.Ten, g.Vai_tro, g.Trang_thai].join(', '));
    return { nguoi: locDong(nguoi, 'nguoiDung', o) };
  });
}

/* ---------- Khách hàng ---------- */
function chuan(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\u00c0-\u1ef9]/g, ''); }
function luuKhach(nguoi, d) {
  can(nguoi, ['CEO', 'SALES']);
  var g = {}; SUA_KHACH.forEach(function (c) { if (d.giaTri && d.giaTri[c] !== undefined) g[c] = String(d.giaTri[c]).trim().slice(0, 5000); });
  if (g.Email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g.Email)) throw loi('DU_LIEU', 'Email chính không đúng dạng.');
  // Chỉ CEO đổi người phụ trách. Khách do Sales thêm thì tự thuộc về Sales đó.
  if (nguoi.vaiTro === 'SALES') { delete g.Nguoi_phu_trach; if (!d.ma) g.Nguoi_phu_trach = nguoi.phuTrach; } else if (g.Nguoi_phu_trach !== undefined) g.Nguoi_phu_trach = kiemPhuTrach(g.Nguoi_phu_trach);
  return khoa(function () {
    var b = docBang('khach');
    if (d.ma) {
      var cu = b.dong.filter(function (x) { return x.Ma_KH === d.ma; })[0];
      if (!cu) throw loi('KHONG_THAY', 'Không tìm thấy khách ' + d.ma + '.');
      if (phienBanDong('khach', cu) !== d.v) throw loi('DA_DOI', 'Khách này vừa được người khác sửa. Hãy tải lại để xem bản mới.');
      if (g.Ten_cong_ty === '') throw loi('DU_LIEU', 'Tên công ty không được để trống.');
      var doi = {}, truoc = {}; Object.keys(g).forEach(function (c) { if (String(cu[c]) !== g[c]) { doi[c] = chu(g[c]); truoc[c] = cu[c]; cu[c] = g[c]; } });
      if (Object.keys(doi).length) { ghiO(b, cu._hang, doi); ghiNhatKy(nguoi, 'Sửa khách', d.ma, JSON.stringify(truoc), JSON.stringify(doi)); }
      return { khach: locDong(nguoi, 'khach', cu) };
    }
    if (!g.Ten_cong_ty) throw loi('DU_LIEU', 'Cần nhập tên công ty.');
    if (DONG_SP.indexOf(d.dongSP) < 0) throw loi('DU_LIEU', 'Cần chọn dòng sản phẩm khách quan tâm.');
    var trung = b.dong.filter(function (x) { return chuan(x.Ten_cong_ty) === chuan(g.Ten_cong_ty) || (g.Email && (x.Email + ' ' + x.Email_khac).toLowerCase().split(/[\s;,]+/).indexOf(g.Email.toLowerCase()) >= 0); })[0];
    if (trung && nguoi.vaiTro === 'SALES' && emailPT(trung) !== nguoi.phuTrach) throw loi('TRUNG', 'Công ty đã có khách này và bạn không phụ trách. Hãy báo CEO để được giao khách.'); // không nêu tên, mã
    if (trung) { var et = loi('TRUNG', 'Có thể khách đã có: ' + trung.Ma_KH + ' ' + trung.Ten_cong_ty + '.'); et.trung = trung.Ma_KH; throw et; }
    var ma = maTiep(b.dong, 'Ma_KH', 'KH-', 4), h = b.s.getLastRow() + 1, moi = { Ma_KH: ma }, ghi = { Ma_KH: ma };
    Object.keys(g).forEach(function (c) { moi[c] = g[c]; ghi[c] = chu(g[c]); });
    var K = 'KH_theo_dong_hang!';
    ghi.Trang_thai = '=IF(COUNTIFS(' + K + '$A:$A,A' + h + ',' + K + '$E:$E,"Đã mua")>0,"Đã mua",IF(COUNTIFS(' + K + '$A:$A,A' + h + ',' + K + '$E:$E,"Đã đặt đơn")>0,"Đã đặt đơn",IF(COUNTIFS(' + K + '$A:$A,A' + h + ',' + K + '$E:$E,"Mẫu")>0,"Mẫu",IF(COUNTIFS(' + K + '$A:$A,A' + h + ',' + K + '$E:$E,"Hỏi hàng")>0,"Hỏi hàng","Cần xác minh"))))';
    ghi.Dong_san_pham = '=IFERROR(TEXTJOIN(", ",TRUE,UNIQUE(FILTER(' + K + '$D:$D,' + K + '$A:$A=A' + h + '))),"")';
    themDong(b, ghi);
    var bd = docBang('khachDong'), dong = { Ma_KH: ma, Dong_san_pham: d.dongSP, Trang_thai: 'Hỏi hàng' };
    themDong(bd, { Ma_KH: ma, Ten_cong_ty: chu(g.Ten_cong_ty), Dong_san_pham: d.dongSP, Trang_thai: 'Hỏi hàng', Ngay_ra_soat: homNay() });
    ghiNhatKy(nguoi, 'Thêm khách', ma, '', JSON.stringify(g));
    return { khach: locDong(nguoi, 'khach', moi), khachDong: locDong(nguoi, 'khachDong', dong) };
  });
}
function luuKhachDong(nguoi, d) {
  can(nguoi, ['CEO', 'SALES']);
  if (DONG_SP.indexOf(d.dongSP) < 0) throw loi('DU_LIEU', 'Dòng sản phẩm không hợp lệ.');
  var g = {}; SUA_KHACH_DONG.forEach(function (c) { if (d.giaTri && d.giaTri[c] !== undefined) g[c] = String(d.giaTri[c]).trim().slice(0, 5000); });
  if (g.Trang_thai !== undefined && TRANG_THAI_KH.indexOf(g.Trang_thai) < 0) throw loi('DU_LIEU', 'Trạng thái không hợp lệ.');
  if (g.Ngay_hen) kiemNgay(g.Ngay_hen, 'Ngày hẹn');
  return khoa(function () {
    var kh = docBang('khach').dong.filter(function (x) { return x.Ma_KH === d.ma; })[0];
    if (!kh) throw loi('KHONG_THAY', 'Không tìm thấy khách ' + d.ma + '.');
    var b = docBang('khachDong'), cu = b.dong.filter(function (x) { return x.Ma_KH === d.ma && x.Dong_san_pham === d.dongSP; })[0];
    if (cu) {
      if (phienBanDong('khachDong', cu) !== d.v) throw loi('DA_DOI', 'Dòng hàng này vừa được người khác sửa. Hãy tải lại để xem bản mới.');
      var doi = {}, truoc = {}; Object.keys(g).forEach(function (c) { if (String(cu[c]) !== g[c]) { doi[c] = chu(g[c]); truoc[c] = cu[c]; cu[c] = g[c]; } });
      if (Object.keys(doi).length) { doi.Ngay_ra_soat = homNay(); ghiO(b, cu._hang, doi); ghiNhatKy(nguoi, 'Sửa nhu cầu khách', d.ma + ' ' + d.dongSP, JSON.stringify(truoc), JSON.stringify(doi)); }
      return { khachDong: locDong(nguoi, 'khachDong', cu) };
    }
    if (d.v) throw loi('DA_DOI', 'Dòng hàng này không còn trong file. Hãy tải lại.');
    var moi = { Ma_KH: d.ma, Dong_san_pham: d.dongSP, Trang_thai: g.Trang_thai || 'Hỏi hàng' }, ghi = { Ma_KH: d.ma, Ten_cong_ty: chu(kh.Ten_cong_ty), Dong_san_pham: d.dongSP, Trang_thai: moi.Trang_thai, Ngay_ra_soat: homNay() };
    Object.keys(g).forEach(function (c) { if (c !== 'Trang_thai') { moi[c] = g[c]; ghi[c] = chu(g[c]); } });
    themDong(b, ghi); ghiNhatKy(nguoi, 'Thêm nhu cầu khách', d.ma + ' ' + d.dongSP, '', JSON.stringify(g));
    return { khachDong: locDong(nguoi, 'khachDong', moi) };
  });
}

/* ---------- Sản phẩm mới ---------- */
function luuSanPham(nguoi, d) {
  can(nguoi, ['CEO', 'SALES']);
  var x = d.giaTri || {}, g = {};
  ['SKU', 'Category', 'Subcategory', 'Product Name', 'Dimensions', 'Unit', 'Shape', 'Material', 'Color', 'MOQ', 'Packing', 'Description'].forEach(function (c) { g[c] = String(x[c] == null ? '' : x[c]).trim().slice(0, 2000); });
  g.SKU = g.SKU.toUpperCase();
  if (!/^[A-Z]{2}-[A-Z0-9]{2,12}-\d{2}$/.test(g.SKU)) throw loi('DU_LIEU', 'Mã sản phẩm phải theo dạng BN-R185-01.');
  if (NHOM_SP.indexOf(g.Category) < 0) throw loi('DU_LIEU', 'Cần chọn dòng sản phẩm.');
  if (DAU_MA[g.Category].indexOf(g.SKU.slice(0, 2)) < 0) throw loi('DU_LIEU', 'Mã của dòng ' + g.Category + ' phải bắt đầu bằng ' + DAU_MA[g.Category].join(', ') + '.');
  [['Subcategory', 'loại sản phẩm'], ['Product Name', 'tên sản phẩm'], ['Dimensions', 'kích thước'], ['Unit', 'đơn vị']].forEach(function (c) { if (!g[c[0]]) throw loi('DU_LIEU', 'Cần nhập ' + c[1] + '.'); });
  return khoa(function () {
    var b = docBang('sanPham');
    var trung = b.dong.filter(function (p) { return String(p.SKU).toUpperCase() === g.SKU; })[0] ||
      b.dong.filter(function (p) { return ['Product Name', 'Dimensions', 'Material', 'Color'].every(function (c) { return chuan(p[c]) === chuan(g[c]); }); })[0];
    if (trung) { var et = loi('TRUNG', 'Sản phẩm đã có: ' + trung.SKU + ' ' + trung['Product Name'] + ', ' + trung.Dimensions + '.'); et.trung = trung.SKU; throw et; }
    var ghi = {}; Object.keys(g).forEach(function (c) { ghi[c] = chu(g[c]); });
    // Sản phẩm mới luôn là Draft: chờ duyệt, chưa lên website, theo quy trình của file Product Master.
    ghi.Status = g.Status = 'Draft'; ghi.Website = 'No'; ghi['Google Sites'] = 'No'; ghi['Last Updated'] = homNay(); ghi['Sync Status'] = 'Not synced'; ghi.RFQ = 'Hold'; ghi['Source status'] = 'Request quote';
    ghi['Order unit • source'] = chu(g.Unit); ghi.Source = chu('PEFSO App, ' + nguoi.email); ghi['Internal notes'] = 'Thêm từ app, chờ duyệt.'; ghi.Version = "'1.0";
    var truoc = b.s.getLastRow(), qa = b.cot.indexOf('QA • kiểm tra') + 1, congThuc = qa && truoc > 1 ? b.s.getRange(truoc, qa).getFormulaR1C1() : '';
    var h = themDong(b, ghi); if (congThuc) b.s.getRange(h, qa).setFormulaR1C1(congThuc);
    ghiNhatKy(nguoi, 'Thêm sản phẩm', g.SKU, '', JSON.stringify(g));
    return { sanPham: locDong(nguoi, 'sanPham', g) };
  });
}

/* ---------- Đơn hàng ---------- */
function timDon(b, ma, v) {
  var cu = b.dong.filter(function (r) { return r['Số'] === ma; })[0];
  if (!cu) throw loi('KHONG_THAY', 'Không tìm thấy đơn ' + ma + '.');
  if (v !== undefined && phienBanDong('don', cu) !== v) throw loi('DA_DOI', 'Đơn này vừa được người khác sửa. Hãy tải lại để xem bản mới.');
  return cu;
}
function chuaHuy(cu) { if (cu['Ngày hủy']) throw loi('DA_HUY', 'Đơn ' + cu['Số'] + ' đã hủy. CEO khôi phục đơn rồi mới làm tiếp được.'); return cu; }
// Báo giá dùng được đến hết ngày "Valid until" in trên PDF: ngày duyệt + số ngày hiệu lực.
function hetHieuLuc(o) { return new Date(Date.parse(o['Ngày duyệt']) + (Number(o['Hiệu lực (ngày)']) || HIEU_LUC) * 864e5).toISOString().slice(0, 10) < homNay(); }
function kiemNgay(s, ten) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s), t = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); if (!m || t.getUTCDate() !== +m[3] || t.getUTCMonth() !== m[2] - 1) throw loi('DU_LIEU', ten + ' không đúng.'); return s; }
function so(v, ten, min) { var n = typeof v === 'number' ? v : Number(String(v).trim() || NaN); if (!isFinite(n) || n < min) throw loi('DU_LIEU', ten + ' không đúng.'); return n; }
function luuDon(nguoi, d) {
  can(nguoi, ['CEO', 'SALES']);
  var x = d.giaTri || {}, tien = x['Tiền tệ'];
  if (TIEN_TE.indexOf(tien) < 0) throw loi('DU_LIEU', 'Cần chọn tiền tệ.');
  if (x['Incoterms'] && INCOTERMS.indexOf(x['Incoterms']) < 0) throw loi('DU_LIEU', 'Incoterms không hợp lệ.');
  if (x['Cách thu còn lại'] && CACH_THU.indexOf(x['Cách thu còn lại']) < 0) throw loi('DU_LIEU', 'Lúc thu phần còn lại không hợp lệ.');
  if (!Array.isArray(d.dong) || !d.dong.length || d.dong.length > 200) throw loi('DU_LIEU', 'Đơn cần có ít nhất một sản phẩm.');
  var tron = tien === 'VND' ? 1 : 100;
  return khoa(function () {
    var kh = docBang('khach').dong.filter(function (k) { return k.Ma_KH === x['Mã KH']; })[0]; if (!kh) throw loi('DU_LIEU', 'Cần chọn khách hàng.');
    var sku = {}; docBang('sanPham').dong.forEach(function (p) { sku[p.SKU] = 1; });
    var tong = 0, dong = d.dong.map(function (l, i) {
      var t = 'Dòng ' + (i + 1) + ': ';
      if (!Object.prototype.hasOwnProperty.call(sku, l.SKU)) throw loi('DU_LIEU', t + 'mã sản phẩm "' + String(l.SKU).slice(0, 40) + '" không có trong Product Master.');
      var q = so(l['Số lượng'], t + 'số lượng', 1), g = so(l['Đơn giá'], t + 'đơn giá', 0);
      if (q % 1) throw loi('DU_LIEU', t + 'số lượng phải là số nguyên.');
      var tt = Math.round(q * g * tron) / tron; tong += tt;
      return { 'Dòng': i + 1, SKU: l.SKU, 'Số lượng': q, 'Đơn giá': g, 'Thành tiền': tt };
    });
    var lyDo = d.dong.map(function (l) { return l['Lý do giá thấp']; }); if (typeof gtBat === 'function' && gtBat()) lyDo = gtLyDoGia(nguoi, tien, x['Mã KH'], dong, lyDo); // GiaThanh.gs
    dong.forEach(function (l, i) { l['Lý do giá thấp'] = cau(lyDo[i], 300); });
    var phi = x['Phí vận chuyển'] === '' || x['Phí vận chuyển'] == null ? '' : so(x['Phí vận chuyển'], 'Phí vận chuyển', 0);
    var coc = x['Tỷ lệ đặt cọc (%)'] === '' || x['Tỷ lệ đặt cọc (%)'] == null ? '' : so(x['Tỷ lệ đặt cọc (%)'], 'Tỷ lệ đặt cọc', 0);
    if (coc > 100) throw loi('DU_LIEU', 'Tỷ lệ đặt cọc không quá 100%.');
    var hl = x['Hiệu lực (ngày)'] === '' || x['Hiệu lực (ngày)'] == null ? HIEU_LUC : so(x['Hiệu lực (ngày)'], 'Số ngày hiệu lực', 1);
    if (hl % 1 || hl > 365) throw loi('DU_LIEU', 'Số ngày hiệu lực phải là số nguyên từ 1 đến 365.');
    tong = Math.round((tong + (phi || 0)) * tron) / tron;
    var b = docBang('don'), bd = docBang('donDong'), nay = homNay();
    var o = { 'Mã KH': x['Mã KH'], 'Số báo giá': String(x['Số báo giá'] || '').trim(), 'Ngày giao dự kiến': x['Ngày giao dự kiến'] ? kiemNgay(x['Ngày giao dự kiến'], 'Ngày giao') : '', 'Tổng tiền': tong, 'Tiền tệ': tien, 'Incoterms': x['Incoterms'] || '', 'Nơi giao': String(x['Nơi giao'] || '').trim(), 'Điều khoản thanh toán': String(x['Điều khoản thanh toán'] || '').trim(), 'Tỷ lệ đặt cọc (%)': coc, 'Phí vận chuyển': phi, 'Ngày sửa': nay, 'Người sửa': nguoi.email, 'Hiệu lực (ngày)': hl, 'Duyệt giá': '', 'Ngày duyệt': '', 'PO khách': kiemPO(x['PO khách']) }; // sửa là phải duyệt lại
    // Khách trong nước trả đủ trước khi giao, khách nước ngoài trả khi hàng lên tàu. Chọn khác đi thì CEO thấy khi duyệt giá.
    o['Cách thu còn lại'] = x['Cách thu còn lại'] || (trongNuoc(kh.Thi_truong) ? CACH_THU[1] : CACH_THU[0]);
    var ghi = {}; Object.keys(o).forEach(function (c) { ghi[c] = ['Số báo giá', 'Nơi giao', 'Điều khoản thanh toán', 'Người sửa', 'PO khách'].indexOf(c) >= 0 ? chu(o[c]) : o[c]; });
    var soDon = d.ma, cu = null, cuDong = [];
    if (soDon) {
      cu = chuaHuy(timDon(b, soDon, String(d.v)));
      if (cu['Trạng thái'] !== 'Báo giá') throw loi('DA_CHOT', 'Đơn đã chốt nên không sửa được nữa. CEO có thể đưa đơn về "Báo giá" để sửa.');
      cuDong = bd.dong.filter(function (r) { return r['Số đơn'] === soDon; });
      if (x['PO khách'] === undefined) { delete ghi['PO khách']; o['PO khách'] = cu['PO khách']; } // app bản cũ không gửi PO thì giữ nguyên
      ['Hạn đặt cọc', 'Hạn thu còn lại', 'Ngày xuất giao'].concat(cotNgoaiLe()).forEach(function (c) { o[c] = cu[c]; });
      ghiO(b, cu._hang, ghi);
      o['Số'] = soDon; o['Ngày'] = cu['Ngày']; o['Trạng thái'] = cu['Trạng thái'];
    } else {
      soDon = maTiep(b.dong, 'Số', 'DBH-' + nay.slice(0, 4) + '-', 4);
      o['Số'] = ghi['Số'] = soDon; o['Ngày'] = ghi['Ngày'] = nay; o['Trạng thái'] = ghi['Trạng thái'] = 'Báo giá'; ghi['Ngày tạo'] = nay;
      themDong(b, ghi);
    }
    // Ghi dòng mới trước, xóa dòng cũ sau: nếu đứt giữa chừng thì không mất dữ liệu.
    var h = bd.s.getLastRow() + 1; duCho(bd.s, h, dong.length);
    bd.s.getRange(h, 1, dong.length, bd.cot.length).setValues(dong.map(function (l) { l['Số đơn'] = soDon; return bd.cot.map(function (c) { return l[c] === undefined ? '' : c === 'Lý do giá thấp' ? chu(l[c]) : l[c]; }); }));
    cuDong.slice().reverse().forEach(function (r) { bd.s.deleteRow(r._hang); });
    ghiNhatKy(nguoi, cu ? 'Sửa đơn' : 'Thêm đơn', soDon, cu ? JSON.stringify({ tong: cu['Tổng tiền'], dong: cuDong.map(function (r) { return [r.SKU, r['Số lượng'], r['Đơn giá']]; }) }) : '', JSON.stringify({ tong: tong, dong: dong.map(function (r) { return [r.SKU, r['Số lượng'], r['Đơn giá']]; }) }));
    return { don: locDong(nguoi, 'don', o), donDong: dong.map(function (l) { return locDong(nguoi, 'donDong', l); }) };
  });
}
function duyetGia(nguoi, d) {
  can(nguoi, ['CEO']);
  return khoa(function () {
    var b = docBang('don'), cu = b.dong.filter(function (r) { return r['Số'] === d.ma; })[0];
    if (!cu) throw loi('KHONG_THAY', 'Không tìm thấy đơn ' + d.ma + '.');
    if (phienBanDong('don', cu) !== d.v) throw loi('DA_DOI', 'Báo giá này vừa được người khác sửa. Hãy tải lại để xem bản mới rồi duyệt.');
    chuaHuy(cu);
    if (cu['Trạng thái'] !== 'Báo giá') throw loi('DU_LIEU', 'Chỉ duyệt giá khi đơn còn ở bước Báo giá.');
    cu['Duyệt giá'] = nguoi.email; cu['Ngày duyệt'] = homNay();
    ghiO(b, cu._hang, { 'Duyệt giá': chu(nguoi.email), 'Ngày duyệt': cu['Ngày duyệt'] });
    ghiNhatKy(nguoi, 'Duyệt giá', d.ma, '', cu['Tổng tiền'] + ' ' + cu['Tiền tệ']);
    return { don: locDong(nguoi, 'don', cu) };
  });
}
function chuyenTrangThai(nguoi, d) {
  return khoa(function () {
    var b = docBang('don'), cu = chuaHuy(timDon(b, d.ma));
    if (phienBanDong('don', cu) !== d.v) throw loi('DA_DOI', 'Đơn này vừa được người khác sửa. Hãy tải lại để xem bản mới.');
    var i = TRANG_THAI_DON.indexOf(cu['Trạng thái']), t, them = {}, kh = null, j = TRANG_THAI_DON.indexOf(d.sang);
    if (i < 0 || j < 0 || Math.abs(j - i) !== 1) throw loi('DU_LIEU', 'Đơn chỉ chuyển được từng bước một.');
    can(nguoi, j > i ? DUOC_CHUYEN[d.sang] : ['CEO']);
    if (d.sang === 'Đã chốt' && !cu['Duyệt giá']) throw loi('CHUA_DUYET', 'Cần duyệt giá trước khi chốt đơn.');
    if (d.sang === 'Đã chốt' && j > i && (!cu['Ngày duyệt'] || hetHieuLuc(cu))) throw loi('HET_HIEU_LUC', 'Báo giá đã hết hiệu lực nên không chốt được. Hãy duyệt lại giá, hiệu lực sẽ tính lại từ hôm nay.');
    var thieu = '';
    if (d.sang === 'Đã xuất giao' && j > i) {
      thieu = conThieu(d.ma);
      if (thieu && !(nguoi.vaiTro === 'CEO' && d.nhanThieu === true)) throw loi('CHUA_GIAO_DU', 'Đơn chưa giao đủ: ' + thieu + '. Hãy ghi số giao thật. Nếu khách đồng ý nhận thiếu thì CEO chuyển.');
    }
    if (d.sang === 'Báo giá' && dotCua(docBang('giaoHang'), d.ma).length) throw loi('CO_DOT_GIAO', 'Đơn đang có đợt giao hàng nên không đưa về Báo giá được. Hãy bỏ các đợt chưa giao trước.');
    if (j > i && d.sang !== 'Đã chốt') {
      t = thuCua(cu);
      if (d.sang === 'Đang sản xuất' && !t.choSX) throw loi('CHUA_COC', 'Chưa nhận đủ tiền đặt cọc nên chưa chuyển sang sản xuất được. Kế toán ghi tiền về trước. Trường hợp ngoại lệ thì CEO duyệt.');
      if (d.sang === 'Đã xuất giao' && !t.choGiao) throw loi('CHUA_TRA_DU', CAU_CHUA_TRA_DU);
      if (d.sang === 'Đã thu tiền' && !t.choXong) throw loi('CHUA_THU_DU', 'Khách còn thiếu ' + t.con + ' ' + cu['Tiền tệ'] + ' nên chưa chuyển được. Hãy ghi tiền về. Trường hợp ngoại lệ thì CEO duyệt.');
    }
    if (d.sang === 'Đã chốt' && j > i) { if (Number(cu['Tỷ lệ đặt cọc (%)']) > 0 && !cu['Hạn đặt cọc']) them['Hạn đặt cọc'] = congNgay(homNay(), HAN_COC); if (!cu['Cách thu còn lại']) them['Cách thu còn lại'] = CACH_THU[0]; }
    if (d.sang === 'Đã xuất giao') them['Ngày xuất giao'] = j > i ? ngayGiaoCuoi(d.ma) || homNay() : cu['Ngày xuất giao'];
    if (j < i && d.sang === 'Đã đóng gói') them['Ngày xuất giao'] = '';
    if (d.sang === 'Báo giá') ['Hạn đặt cọc'].concat(cotNgoaiLe()).forEach(function (c) { them[c] = ''; }); // giá có thể đổi, nên ngoại lệ cũ không còn giá trị
    if (d.sang === 'Báo giá' || (d.sang === 'Đã chốt' && j > i)) kh = docBang('keHoach'); // mở trước khi ghi: thiếu bảng thì dừng, không ghi dở
    var truoc = cu['Trạng thái']; Object.keys(them).forEach(function (c) { cu[c] = them[c]; }); ghiO(b, cu._hang, them); cu['Trạng thái'] = d.sang; cu['Ngày sửa'] = homNay(); cu['Người sửa'] = nguoi.email;
    ghiO(b, cu._hang, { 'Trạng thái': d.sang, 'Ngày sửa': cu['Ngày sửa'], 'Người sửa': chu(nguoi.email) });
    if (kh) { if (d.sang === 'Báo giá') boKeHoach(kh, d.ma); else themKeHoach(kh, cu); }
    ghiNhatKy(nguoi, 'Chuyển trạng thái đơn', d.ma, truoc, d.sang + (thieu ? ' (khách nhận thiếu: ' + thieu + ')' : ''));
    return traDon(nguoi, cu);
  });
}
function kiemPO(v) { v = String(v == null ? '' : v).trim(); if (v.length > 100) throw loi('DU_LIEU', 'Số PO không quá 100 ký tự.'); return v; }
/* Sửa riêng số PO: không đụng giá nên không phải duyệt lại, dùng được cả khi đơn đã chốt. */
function luuPO(nguoi, d) {
  can(nguoi, ['CEO', 'SALES']); var po = kiemPO(d.po);
  return khoa(function () {
    var b = docBang('don'), cu = chuaHuy(timDon(b, d.ma, String(d.v))), truoc = String(cu['PO khách']), kh = docBang('keHoach');
    if (truoc !== po) {
      cu['PO khách'] = po; cu['Ngày sửa'] = homNay(); cu['Người sửa'] = nguoi.email;
      ghiO(b, cu._hang, { 'PO khách': chu(po), 'Ngày sửa': cu['Ngày sửa'], 'Người sửa': chu(nguoi.email) });
      suaKeHoach(kh, d.ma, 'PO khách', chu(po));
      ghiNhatKy(nguoi, 'Sửa PO khách', d.ma, truoc, po);
    }
    return { don: locDong(nguoi, 'don', cu) };
  });
}
/* Hủy đơn: chỉ đánh dấu, không xóa gì. Đơn giữ nguyên bước lúc bị hủy để khôi phục được. */
function huyDon(nguoi, d) {
  can(nguoi, ['CEO', 'SALES']);
  var lyDo = String(d.lyDo == null ? '' : d.lyDo).trim().slice(0, 1000);
  if (lyDo.length < 3) throw loi('DU_LIEU', 'Cần ghi lý do hủy đơn.');
  return khoa(function () {
    var b = docBang('don'), cu = chuaHuy(timDon(b, d.ma, String(d.v))), buoc = cu['Trạng thái'];
    if (buoc !== 'Báo giá') can(nguoi, ['CEO']);
    if (buoc !== 'Báo giá' && DANG_LAM.indexOf(buoc) < 0) throw loi('DA_GIAO', 'Đơn đã ở bước ' + buoc + ' nên không hủy được.');
    if (dotCua(docBang('giaoHang'), d.ma).some(daGiao)) throw loi('DA_GIAO', 'Đơn đã giao một phần nên không hủy được.');
    var t = thuCua(cu), kh = docBang('keHoach'); // khách đã trả tiền thì người hủy phải biết, để hoàn lại hoặc giữ
    if (t.da > 0 && d.bietTien !== true) throw loi('CO_TIEN', 'Khách đã trả ' + t.da + ' ' + cu['Tiền tệ'] + ' cho đơn này. Hãy quyết định hoàn hay giữ, rồi xác nhận hủy.');
    cu['Ngày hủy'] = homNay(); cu['Người hủy'] = nguoi.email; cu['Lý do hủy'] = lyDo; cu['Ngày sửa'] = homNay(); cu['Người sửa'] = nguoi.email;
    ghiO(b, cu._hang, { 'Ngày hủy': cu['Ngày hủy'], 'Người hủy': chu(nguoi.email), 'Lý do hủy': chu(lyDo), 'Ngày sửa': cu['Ngày sửa'], 'Người sửa': chu(nguoi.email) });
    suaKeHoach(kh, d.ma, 'Tình trạng', 'Đã hủy');
    ghiNhatKy(nguoi, 'Hủy đơn', d.ma, buoc, lyDo + (t.da > 0 ? ' (khách đã trả ' + t.da + ' ' + cu['Tiền tệ'] + ')' : ''));
    return traDon(nguoi, cu);
  });
}
function khoiPhucDon(nguoi, d) {
  can(nguoi, ['CEO']);
  return khoa(function () {
    var b = docBang('don'), cu = timDon(b, d.ma, String(d.v));
    if (!cu['Ngày hủy']) throw loi('DU_LIEU', 'Đơn này chưa bị hủy.');
    var kh = docBang('keHoach');
    var truoc = [cu['Ngày hủy'], cu['Người hủy'], cu['Lý do hủy']].join(', ');
    cu['Ngày hủy'] = cu['Người hủy'] = cu['Lý do hủy'] = ''; cu['Ngày sửa'] = homNay(); cu['Người sửa'] = nguoi.email;
    ghiO(b, cu._hang, { 'Ngày hủy': '', 'Người hủy': '', 'Lý do hủy': '', 'Ngày sửa': cu['Ngày sửa'], 'Người sửa': chu(nguoi.email) });
    suaKeHoach(kh, d.ma, 'Tình trạng', '');
    ghiNhatKy(nguoi, 'Khôi phục đơn', d.ma, truoc, cu['Trạng thái']);
    return traDon(nguoi, cu);
  });
}

/* ---------- Đợt giao hàng: tab Giao-hang của file kế hoạch sản xuất, nơi lưu duy nhất ----------
   Mỗi dòng là một mặt hàng trong một đợt. Chỉ ghi từng ô của cột nhập tay, không ghi cả hàng, để không chạm cột công thức. */
function dotCua(b, ma, dot) { return b.dong.filter(function (r) { return r['Số đơn'] === ma && (dot === undefined || Number(r['Đợt']) === dot); }).sort(function (x, y) { return x['Đợt'] - y['Đợt'] || x['Dòng'] - y['Dòng']; }); }
function daGiao(r) { return !!r['Ngày giao thật'] || Number(r['SL giao thật']) > 0; }
function phienBanDot(ds) { return ds.map(function (r) { return phienBanDong('giaoHang', r); }).join(','); }
function dongDon(ma) { return docBang('donDong').dong.filter(function (r) { return r['Số đơn'] === ma; }); }
function conThieu(ma) { // đơn không chia đợt thì không kiểm tra số giao
  var ds = dotCua(docBang('giaoHang'), ma); if (!ds.length) return '';
  return dongDon(ma).map(function (l) {
    var giao = 0; ds.forEach(function (r) { if (Number(r['Dòng']) === Number(l['Dòng'])) giao += Number(r['SL giao thật']) || 0; });
    return giao < l['Số lượng'] ? l.SKU + ' còn ' + (l['Số lượng'] - giao) : '';
  }).filter(String).join('; ');
}
function hangTrong(b, ten) { // tìm theo cột nhập tay: cột công thức có thể làm getLastRow() trả về dòng cuối trang
  var v = b.s.getDataRange().getValues(), cot = COT[ten].map(function (c) { return b.cot.indexOf(c); }), h = v.length;
  while (h > 1 && cot.every(function (j) { return v[h - 1][j] === '' || v[h - 1][j] == null; })) h--;
  return h + 1;
}
function soNguyen(v, ten) { var n = so(v, ten, 0); if (n % 1) throw loi('DU_LIEU', ten + ' phải là số nguyên.'); return n; }
function docSoLuong(ds) { // [{dong, sl}] thành { số dòng: số lượng }
  if (!Array.isArray(ds) || !ds.length || ds.length > 200) throw loi('DU_LIEU', 'Đợt giao cần có ít nhất một mặt hàng.');
  var r = {}; ds.forEach(function (x) { var k = soNguyen(x && x.dong, 'Số dòng'); if (r[k] !== undefined) throw loi('DU_LIEU', 'Dòng ' + k + ' bị lặp.'); r[k] = soNguyen(x.sl, 'Dòng ' + k + ': số lượng'); }); return r;
}
function donDangLam(ma) { var cu = chuaHuy(timDon(docBang('don'), ma)); if (DANG_LAM.indexOf(cu['Trạng thái']) < 0) throw loi('DU_LIEU', 'Chỉ sửa đợt giao khi đơn đã chốt và chưa xuất giao xong. CEO có thể đưa đơn về bước trước để sửa.'); return cu; }
function laySoDot(v) { var n = Number(v); if (!(n >= 1) || n % 1) throw loi('DU_LIEU', 'Số đợt không đúng.'); return n; }
function layDot(b, d) {
  var ds = dotCua(b, d.ma, laySoDot(d.dot));
  if (!ds.length || phienBanDot(ds) !== d.v) throw loi('DA_DOI', 'Đợt giao này vừa được người khác sửa. Hãy tải lại để xem bản mới.');
  return ds;
}
function traDot(nguoi, ma, ds) { return { ma: ma, giaoHang: ds.map(function (r) { return locDong(nguoi, 'giaoHang', r); }) }; }
function tomTatDot(ds, thuc) { return JSON.stringify({ ngay: ds[0][thuc ? 'Ngày giao thật' : 'Ngày dự kiến'], chungTu: thuc ? ds[0]['Số chứng từ'] : undefined, dong: ds.map(function (r) { return [r['Dòng'], r[thuc ? 'SL giao thật' : 'SL dự kiến']]; }) }); }

/* Đặt hoặc sửa đợt dự kiến. Đợt mới gửi v rỗng và dot là số đợt tiếp theo app đang thấy. */
function luuDot(nguoi, d) {
  can(nguoi, ['CEO', 'SALES', 'SANXUAT']);
  var sl = docSoLuong(d.dong), ngay = kiemNgay(String(d.ngay || ''), 'Ngày giao dự kiến'), ghiChu = String(d.ghiChu == null ? '' : d.ghiChu).trim().slice(0, 1000), dot = laySoDot(d.dot);
  if (!Object.keys(sl).some(function (k) { return sl[k] > 0; })) throw loi('DU_LIEU', 'Đợt giao cần có ít nhất một mặt hàng có số lượng.');
  return khoa(function () {
    donDangLam(d.ma);
    var co = {}; dongDon(d.ma).forEach(function (l) { co[l['Dòng']] = 1; });
    Object.keys(sl).forEach(function (k) { if (!co[k]) throw loi('DU_LIEU', 'Đơn không có dòng ' + k + '.'); });
    var b = docBang('giaoHang'), tatCa = dotCua(b, d.ma), cu = [], nay = homNay();
    if (d.v) {
      cu = layDot(b, d);
      if (cu.some(daGiao)) throw loi('DA_GIAO', 'Đợt này đã giao nên không sửa phần dự kiến nữa.');
    } else if (dot !== tatCa.reduce(function (m, r) { return Math.max(m, Number(r['Đợt'])); }, 0) + 1) throw loi('DA_DOI', 'Vừa có người đặt thêm đợt giao cho đơn này. Hãy tải lại để xem bản mới.');
    cu.forEach(function (r) { if (sl[r['Dòng']] === undefined) throw loi('DU_LIEU', 'Thiếu số lượng của dòng ' + r['Dòng'] + '.'); });
    var truoc = cu.length ? tomTatDot(cu) : '', kq = [], h = 0;
    Object.keys(sl).map(Number).sort(function (x, y) { return x - y; }).forEach(function (k) {
      var r = cu.filter(function (y) { return Number(y['Dòng']) === k; })[0];
      if (!r && !sl[k]) return; // mặt hàng không đi trong đợt này
      var g = { 'Ngày dự kiến': ngay, 'SL dự kiến': sl[k], 'Ghi chú': chu(ghiChu), 'Ngày sửa': nay, 'Người sửa': chu(nguoi.email) };
      if (!r) {
        if (!h) h = hangTrong(b, 'giaoHang');
        r = { _hang: h++, 'Số đơn': d.ma, 'Dòng': k, 'Đợt': dot }; duCho(b.s, r._hang, 1);
        g['Số đơn'] = d.ma; g['Dòng'] = k; g['Đợt'] = dot; g['Ngày tạo'] = nay;
      }
      ghiO(b, r._hang, g); r['Ngày dự kiến'] = ngay; r['SL dự kiến'] = sl[k]; r['Ghi chú'] = ghiChu; r['Ngày sửa'] = nay; r['Người sửa'] = nguoi.email; kq.push(r);
    });
    ghiNhatKy(nguoi, cu.length ? 'Sửa đợt giao' : 'Thêm đợt giao', d.ma + ' đợt ' + dot, truoc, tomTatDot(kq));
    return traDot(nguoi, d.ma, tatCa.filter(function (r) { return Number(r['Đợt']) < dot; }).concat(kq, tatCa.filter(function (r) { return Number(r['Đợt']) > dot; })));
  });
}
/* Bỏ một đợt chưa giao. Nội dung cũ còn trong nhật ký. */
function boDot(nguoi, d) {
  can(nguoi, ['CEO', 'SALES', 'SANXUAT']);
  return khoa(function () {
    donDangLam(d.ma);
    var b = docBang('giaoHang'), cu = layDot(b, d);
    if (cu.some(daGiao)) throw loi('DA_GIAO', 'Đợt này đã giao nên không bỏ được.');
    ghiNhatKy(nguoi, 'Bỏ đợt giao', d.ma + ' đợt ' + Number(d.dot), tomTatDot(cu), '');
    cu.map(function (r) { return r._hang; }).sort(function (x, y) { return y - x; }).forEach(function (h) { b.s.deleteRow(h); });
    return traDot(nguoi, d.ma, dotCua(b, d.ma).filter(function (r) { return cu.indexOf(r) < 0; }));
  });
}
/* Ghi ngày và số giao thật của một đợt. Ghi nhầm thì để trống ngày và để mọi số bằng 0. */
function ghiGiao(nguoi, d) {
  can(nguoi, ['CEO', 'SANXUAT']);
  var sl = docSoLuong(d.dong), coHang = Object.keys(sl).some(function (k) { return sl[k] > 0; }), ngay = String(d.ngay || ''), ct = String(d.chungTu == null ? '' : d.chungTu).trim().slice(0, 200);
  if (coHang || ngay) {
    kiemNgay(ngay, 'Ngày giao thật');
    if (ngay > homNay()) throw loi('DU_LIEU', 'Ngày giao thật không được sau hôm nay.');
    if (!coHang) throw loi('DU_LIEU', 'Cần nhập số lượng đã giao.');
  }
  return khoa(function () {
    var don = donDangLam(d.ma);
    var b = docBang('giaoHang'), cu = layDot(b, d), truoc = tomTatDot(cu, true), nay = homNay();
    if (Object.keys(sl).length !== cu.length || cu.some(function (r) { return sl[r['Dòng']] === undefined; })) throw loi('DU_LIEU', 'Cần nhập đủ số lượng cho các mặt hàng của đợt này.');
    if (!coHang && !cu.some(daGiao)) throw loi('DU_LIEU', 'Cần nhập ngày và số lượng đã giao.');
    if (coHang && !cu.some(daGiao) && !thuCua(don).choGiao) throw loi('CHUA_TRA_DU', CAU_CHUA_TRA_DU);
    cu.forEach(function (r) {
      r['Ngày giao thật'] = ngay; r['SL giao thật'] = coHang ? sl[r['Dòng']] : ''; r['Số chứng từ'] = coHang ? ct : ''; r['Ngày sửa'] = nay; r['Người sửa'] = nguoi.email;
      ghiO(b, r._hang, { 'Ngày giao thật': ngay, 'SL giao thật': r['SL giao thật'], 'Số chứng từ': chu(r['Số chứng từ']), 'Ngày sửa': nay, 'Người sửa': chu(nguoi.email) });
    });
    ghiNhatKy(nguoi, 'Ghi giao hàng', d.ma + ' đợt ' + Number(d.dot), truoc, tomTatDot(cu, true));
    return traDot(nguoi, d.ma, dotCua(b, d.ma));
  });
}

/* ---------- Tiền thu: tab Thu-tien của file Giao dịch ----------
   Hai điều kiện CEO đặt ra: đủ tiền cọc mới sản xuất; đơn "Trước khi giao" thì trả đủ mới giao. Ngoại lệ do CEO duyệt, có lý do.
   Phí ngân hàng bị trừ vẫn tính là khách đã trả. Sản xuất chỉ biết được làm hay chưa, không thấy số tiền. */
var CAU_CHUA_TRA_DU = 'Khách chưa trả đủ tiền nên chưa giao hàng được. Kế toán ghi tiền về trước. Trường hợp ngoại lệ thì CEO duyệt.';
function cotNgoaiLe() { return Object.keys(NGOAI_LE).map(function (k) { return NGOAI_LE[k].cot; }); }
function trongNuoc(t) { return /^(vn|viet ?nam|trong nuoc|noi dia)\b/.test(String(t || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')); }
function congNgay(s, n) { return new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10); }
function tronTien(n, tien) { var k = tien === 'VND' ? 1 : 100; return Math.round((Number(n) || 0) * k) / k; }
function ngayGiaoCuoi(ma) { return dotCua(docBang('giaoHang'), ma).map(function (r) { return r['Ngày giao thật']; }).filter(Boolean).sort().pop() || ''; }
function phieuCua(ma) { return docBang('thuTien').dong.filter(function (p) { return p['Số đơn'] === ma; }); }
function thuCua(don, phieu) { return tinhThu(don, phieu || phieuCua(don['Số'])); }
function tinhThu(don, phieu) {
  var tt = don['Tiền tệ'], tong = tronTien(don['Tổng tiền'], tt), pct = Number(don['Tỷ lệ đặt cọc (%)']) || 0, coc = tronTien(tong * pct / 100, tt), da = 0;
  phieu.forEach(function (p) { if (!p['Ngày hủy']) da += (Number(p['Số tiền về']) || 0) + (Number(p['Phí ngân hàng']) || 0); });
  da = tronTien(da, tt); var con = tronTien(tong - da, tt), truoc = don['Cách thu còn lại'] === CACH_THU[1];
  return {
    tong: tong, coc: coc, da: da, con: con, truocKhiGiao: truoc, hanCoc: don['Hạn đặt cọc'] || '', hanCon: don['Hạn thu còn lại'] || don['Ngày xuất giao'] || don['Ngày giao dự kiến'] || '',
    choSX: (pct > 0 && da >= coc) || !!don[NGOAI_LE.sx.cot], choGiao: !truoc || con <= 0 || !!don[NGOAI_LE.giao.cot], choXong: con <= 0 || !!don[NGOAI_LE.thu.cot],
    v: bam(JSON.stringify(phieu.map(function (p) { return [p['Số phiếu'], p['Ngày hủy']]; }))).slice(0, 12)
  };
}
function locThu(nguoi, t) { return nguoi.vaiTro === 'SANXUAT' ? { choSX: t.choSX, choGiao: t.choGiao } : t; }
function traDon(nguoi, cu, phieu) { var r = { ma: cu['Số'], don: locDong(nguoi, 'don', cu), thu: {} }; r.thu[cu['Số']] = locThu(nguoi, thuCua(cu, phieu)); return r; }
function traThu(nguoi, cu) { var ds = phieuCua(cu['Số']), r = traDon(nguoi, cu, ds); r.thuTien = ds.map(function (p) { return locDong(nguoi, 'thuTien', p); }); return r; }
function donConThu(b, ma, v) { var cu = chuaHuy(v === undefined ? timDon(b, ma) : timDon(b, ma, v)); if (CON_THU.indexOf(cu['Trạng thái']) < 0) throw loi('DU_LIEU', 'Chỉ ghi hoặc sửa tiền thu khi đơn đã chốt và chưa chuyển sang "Đã thu tiền".'); return cu; }
function ghiThu(nguoi, d) {
  can(nguoi, ['CEO', 'KETOAN']);
  var ngay = kiemNgay(String(d.ngay || ''), 'Ngày tiền về'), ct = String(d.chungTu == null ? '' : d.chungTu).trim().slice(0, 200), gc = String(d.ghiChu == null ? '' : d.ghiChu).trim().slice(0, 1000);
  if (!ngay) throw loi('DU_LIEU', 'Cần nhập ngày tiền về.');
  if (ngay > homNay()) throw loi('DU_LIEU', 'Ngày tiền về không được sau hôm nay.');
  return khoa(function () {
    var cu = donConThu(docBang('don'), d.ma), tt = cu['Tiền tệ'], b = docBang('thuTien'), t = thuCua(cu, b.dong.filter(function (p) { return p['Số đơn'] === d.ma; })), nay = homNay();
    if (t.v !== d.v) throw loi('DA_DOI', 'Vừa có người ghi tiền cho đơn này. Hãy tải lại để xem, tránh ghi trùng.');
    var ve = tronTien(so(d.soTien, 'Số tiền về', 0), tt), phi = d.phi === '' || d.phi == null ? 0 : tronTien(so(d.phi, 'Phí ngân hàng', 0), tt), tg = tt === 'VND' ? 1 : so(d.tyGia, 'Tỷ giá', 0);
    if (!(ve > 0)) throw loi('DU_LIEU', 'Số tiền về phải lớn hơn 0.');
    if (!(tg > 0)) throw loi('DU_LIEU', 'Cần nhập tỷ giá ngân hàng.');
    if (tronTien(ve + phi - t.con, tt) > 0 && d.nhanThua !== true) throw loi('THU_THUA', 'Khách chỉ còn thiếu ' + t.con + ' ' + tt + ', số vừa nhập nhiều hơn.');
    var p = { 'Số phiếu': maTiep(b.dong, 'Số phiếu', 'PT-' + nay.slice(0, 4) + '-', 4), 'Ngày thu': ngay, 'Số đơn': d.ma, 'Số tiền về': ve, 'Phí ngân hàng': phi, 'Tiền tệ': tt, 'Tỷ giá': tg, 'Thành tiền VND': Math.round(ve * tg), 'Số chứng từ': chu(ct), 'Ghi chú': chu(gc), 'Ngày tạo': nay, 'Người tạo': chu(nguoi.email) };
    themDong(b, p); ghiNhatKy(nguoi, 'Ghi tiền về', d.ma, '', JSON.stringify([p['Số phiếu'], ngay, ve, phi, tt, tg]));
    var r = traThu(nguoi, cu); r.phieu = p['Số phiếu']; return r;
  });
}
function huyThu(nguoi, d) {
  can(nguoi, ['CEO', 'KETOAN']);
  var lyDo = String(d.lyDo == null ? '' : d.lyDo).trim().slice(0, 1000); if (lyDo.length < 3) throw loi('DU_LIEU', 'Cần ghi lý do hủy phiếu thu.');
  return khoa(function () {
    var b = docBang('thuTien'), p = b.dong.filter(function (x) { return x['Số phiếu'] === d.so; })[0]; if (!p) throw loi('KHONG_THAY', 'Không tìm thấy phiếu thu ' + d.so + '.');
    if (phienBanDong('thuTien', p) !== d.v || p['Ngày hủy']) throw loi('DA_DOI', 'Phiếu thu này vừa được người khác sửa. Hãy tải lại để xem bản mới.');
    var cu = donConThu(docBang('don'), p['Số đơn']);
    ghiO(b, p._hang, { 'Ngày hủy': homNay(), 'Người hủy': chu(nguoi.email), 'Lý do hủy': chu(lyDo) });
    ghiNhatKy(nguoi, 'Hủy phiếu thu', p['Số đơn'], JSON.stringify([d.so, p['Số tiền về'], p['Phí ngân hàng'], p['Tiền tệ']]), lyDo);
    return traThu(nguoi, cu);
  });
}
function luuHanThu(nguoi, d) {
  can(nguoi, ['CEO', 'KETOAN']);
  var g = { 'Hạn đặt cọc': d.hanCoc ? kiemNgay(String(d.hanCoc), 'Hạn đặt cọc') : '', 'Hạn thu còn lại': d.hanCon ? kiemNgay(String(d.hanCon), 'Hạn thu còn lại') : '' };
  return khoa(function () {
    var b = docBang('don'), cu = donConThu(b, d.ma, String(d.v)), truoc = [cu['Hạn đặt cọc'], cu['Hạn thu còn lại']].join(', ');
    Object.keys(g).forEach(function (c) { cu[c] = g[c]; }); ghiO(b, cu._hang, g); ghiNhatKy(nguoi, 'Sửa hạn thu', d.ma, truoc, [g['Hạn đặt cọc'], g['Hạn thu còn lại']].join(', '));
    return traDon(nguoi, cu);
  });
}
function duyetNgoaiLe(nguoi, d) {
  can(nguoi, ['CEO']);
  var n = Object.prototype.hasOwnProperty.call(NGOAI_LE, d.viec) ? NGOAI_LE[d.viec] : null, lyDo = String(d.lyDo == null ? '' : d.lyDo).trim().slice(0, 1000);
  if (!n) throw loi('DU_LIEU', 'Không có loại ngoại lệ này.');
  if (lyDo.length < 3) throw loi('DU_LIEU', 'Cần ghi lý do duyệt ngoại lệ.');
  return khoa(function () {
    var b = docBang('don'), cu = donConThu(b, d.ma, String(d.v)), g = {}; if (n.buoc.indexOf(cu['Trạng thái']) < 0) throw loi('DU_LIEU', 'Đơn đang ở bước ' + cu['Trạng thái'] + ' nên không cần ngoại lệ này.');
    cu[n.cot] = lyDo + ' (' + nguoi.email + ', ' + homNay() + ')'; g[n.cot] = chu(cu[n.cot]); ghiO(b, cu._hang, g);
    ghiNhatKy(nguoi, 'Duyệt ngoại lệ', d.ma, n.ten, lyDo);
    return traDon(nguoi, cu);
  });
}

/* ---------- Bảng kế hoạch: tab Ke-hoach của file kế hoạch sản xuất. Mỗi mặt hàng của đơn đã chốt là một dòng. Không có giá. ---------- */
var DON_VI = { piece: 'cái', set: 'bộ', kg: 'kg' };
function themKeHoach(b, don) {
  boKeHoach(b, don['Số']); b = docBang('keHoach');
  var kh = docBang('khach').dong.filter(function (k) { return k.Ma_KH === don['Mã KH']; })[0] || {}, sp = {}; docBang('sanPham').dong.forEach(function (s) { sp[s.SKU] = s; });
  var ds = dongDon(don['Số']).sort(function (x, y) { return x['Dòng'] - y['Dòng']; }), h = hangTrong(b, 'keHoach'); duCho(b.s, h, ds.length);
  ds.forEach(function (l, i) {
    var s = sp[l.SKU] || {};
    ghiO(b, h + i, { 'Số đơn': don['Số'], 'Dòng': l['Dòng'], 'PO khách': chu(don['PO khách']), 'Ngày chốt': homNay(), 'Mã KH': don['Mã KH'], 'Khách hàng': chu(kh.Ten_cong_ty), SKU: l.SKU, 'Quy cách': chu(s.Dimensions), 'SL đặt': l['Số lượng'], 'ĐVT': DON_VI[s.Unit] || '', 'Hạn giao': don['Ngày giao dự kiến'] });
  });
}
function boKeHoach(b, ma) { b.dong.filter(function (r) { return r['Số đơn'] === ma; }).map(function (r) { return r._hang; }).sort(function (x, y) { return y - x; }).forEach(function (h) { b.s.deleteRow(h); }); }
function suaKeHoach(b, ma, cot, v) { b.dong.forEach(function (r) { if (r['Số đơn'] === ma) { var g = {}; g[cot] = v; ghiO(b, r._hang, g); } }); }

/* ---------- Tiền chi: các tab De-nghi-chi, De-nghi-chi-don, Chi-tien, Chi-co-dinh của file Giao dịch ----------
   Ai cũng lập được đề nghị; chỉ CEO duyệt; Kế toán chuyển tiền ở ngân hàng rồi ghi đã trả. App không chuyển tiền.
   Sales và Sản xuất chỉ thấy khoản mình lập. Các việc ở đây không dùng khóa "ma" cho số đề nghị, vì chanKhachNguoiKhac() coi "ma" là số đơn. */
var LOAI_CHI = ['Nguyên liệu', 'Gia công', 'Vận chuyển và xuất hàng', 'Hàng mẫu', 'Dịch vụ', 'Máy móc và sửa chữa', 'Xưởng và điện nước', 'Lương', 'Thuế và bảo hiểm', 'Tạm ứng', 'Khác'];
var CHI_CAN_DON = LOAI_CHI.slice(0, 3); // phải chọn đơn hàng hoặc ghi rõ là khoản chung
var CHI_KIN = ['Lương', 'Thuế và bảo hiểm']; // chỉ CEO và Kế toán lập và thấy, không cần người nhận
var CACH_TRA = ['Chuyển khoản', 'Tiền mặt', 'Theo bảng kê']; // "Theo bảng kê" chỉ dùng cho CHI_KIN
var LOAI_NCC = ['Gia công', 'Nguyên liệu, vật tư', 'Dịch vụ', 'Khác', 'Nhân công', 'Nhân viên']; // Nhân viên luôn đứng cuối. Nhân công: người gia công nhận lương tháng, mã GC-
var NGAN_HANG = ['ACB', 'Agribank', 'BIDV', 'Eximbank', 'HDBank', 'LPBank', 'MB', 'MSB', 'OCB', 'Sacombank', 'SeABank', 'SHB', 'Techcombank', 'TPBank', 'VIB', 'Vietcombank', 'VietinBank', 'VPBank'];
var LOAI_CT = { chi: ['Hóa đơn', 'Báo giá', 'Hợp đồng', 'Biên bản', 'Ảnh hàng', 'Khác'], tra: ['Ủy nhiệm chi'], ncc: ['Hợp đồng', 'Thông tin tài khoản', 'Khác'] };

function xemHetChi(nguoi) { return nguoi.vaiTro === 'CEO' || nguoi.vaiTro === 'KETOAN'; }
function cau(v, max) { return String(v == null ? '' : v).trim().slice(0, max || 200); }
function canLyDo(v, viec) { var t = cau(v, 1000); if (t.length < 3) throw loi('DU_LIEU', 'Cần ghi lý do ' + viec + '.'); return t; }
function trongDS(v, ds, ten) { if (typeof v !== 'string' || ds.indexOf(v) < 0) throw loi('DU_LIEU', 'Cần chọn ' + ten + '.'); return v; }
function motDong(b, cot, ma, ten, v, tenBang) {
  var x = b.dong.filter(function (r) { return r[cot] === ma; })[0]; if (!x) throw loi('KHONG_THAY', 'Không tìm thấy ' + ten + '.');
  if (v !== undefined && phienBanDong(tenBang, x) !== v) throw loi('DA_DOI', 'Mục này vừa được người khác sửa. Hãy tải lại để xem bản mới.');
  return x;
}
function sua(b, x, g) { ghiO(b, x._hang, g); Object.keys(g).forEach(function (c) { x[c] = typeof g[c] === 'string' && g[c][0] === "'" ? g[c].slice(1) : g[c]; }); }

/* ----- Nhà cung cấp và tài khoản nhận tiền: file Suppliers. App không đọc giá mua, ghi chú, đánh giá. ----- */
function nccXoa(x) { return x.Trang_thai === 'Đã xóa'; } // dòng vẫn nằm trong file để giữ mã và lịch sử chi, app coi như không còn
function nccDuyet(x) { return x.Duyet === 'Đã duyệt' && x.Trang_thai !== 'Ngừng' && !nccXoa(x); }
function laToiNCC(nguoi, x) { return x.Loai_NCC === 'Nhân viên' && !nccXoa(x) && String(x.Email).trim().toLowerCase() === nguoi.phuTrach; }
function thayNCC(nguoi, x) {
  if (nccXoa(x)) return false;
  if (xemHetChi(nguoi) || laToiNCC(nguoi, x)) return true;
  return nguoi.vaiTro === 'SANXUAT' ? x.Loai_NCC !== 'Nhân viên' : x.Loai_NCC === 'Dịch vụ' && nccDuyet(x);
}
function tkCua(ds, ma, tt) { return ds.filter(function (t) { return t.Ma_NCC === ma && t.Trang_thai === tt; })[0]; }
function cheTK(s) { return '•••• ' + String(s).slice(-4); }
function timNCC(nguoi, b, ma, v) { var x = motDong(b, 'Ma_NCC', ma, 'người nhận này'); if (!thayNCC(nguoi, x)) throw loi('KHONG_THAY', 'Không tìm thấy người nhận này.'); return motDong(b, 'Ma_NCC', ma, 'người nhận này', v, 'ncc'); }
function docTK(d) {
  var t = d || {}, stk = String(t.soTK == null ? '' : t.soTK).replace(/[\s.-]/g, '').toUpperCase(), g = { Ngan_hang: cau(t.nganHang, 100), So_tai_khoan: stk, Chu_tai_khoan: cau(t.chuTK, 200).toUpperCase(), Chi_nhanh: cau(t.chiNhanh, 200), SWIFT: cau(t.swift, 20).toUpperCase() };
  if (!g.Ngan_hang && !stk && !g.Chu_tai_khoan) return null;
  if (!g.Ngan_hang || !g.Chu_tai_khoan) throw loi('DU_LIEU', 'Cần nhập đủ ngân hàng, số tài khoản và chủ tài khoản.');
  if (!/^[0-9A-Z]{6,34}$/.test(stk)) throw loi('DU_LIEU', 'Số tài khoản không đúng. Chỉ gồm chữ số hoặc chữ cái, ít nhất 6 ký tự.');
  return g;
}
/* Tài khoản mới luôn là một dòng mới. CEO nhập thì dùng ngay; người khác nhập thì chờ CEO duyệt, trong lúc đó tài khoản cũ vẫn dùng. */
function themTK(nguoi, b, ma, g) {
  var dang = tkCua(b.dong, ma, 'Đang dùng'), giong = function (t) { return t && ['Ngan_hang', 'So_tai_khoan', 'Chu_tai_khoan', 'Chi_nhanh', 'SWIFT'].every(function (c) { return String(t[c]) === g[c]; }); };
  if (giong(dang)) return;
  b.dong.forEach(function (t) { if (t.Ma_NCC === ma && t.Trang_thai === 'Chờ duyệt') sua(b, t, { Trang_thai: 'Trả lại', Ly_do: 'Đã thay bằng tài khoản nhập sau' }); });
  var ceo = nguoi.vaiTro === 'CEO', o = { Ma_TK: maTiep(b.dong, 'Ma_TK', 'TK-', 4), Ma_NCC: ma, Trang_thai: ceo ? 'Đang dùng' : 'Chờ duyệt', Nguoi_nhap: chu(nguoi.phuTrach), Ngay_nhap: homNay() };
  Object.keys(g).forEach(function (c) { o[c] = chu(g[c]); });
  if (ceo) { o.Nguoi_duyet = chu(nguoi.email); o.Ngay_duyet = homNay(); if (dang) sua(b, dang, { Trang_thai: 'Ngừng dùng' }); }
  themDong(b, o); ghiNhatKy(nguoi, 'Nhập tài khoản nhận tiền', ma, dang ? cheTK(dang.So_tai_khoan) : '', o.Ma_TK + ' ' + g.Ngan_hang + ' ' + cheTK(g.So_tai_khoan));
}
function luuNCC(nguoi, d) {
  var q = d.giaTri || {}, ceo = nguoi.vaiTro === 'CEO', g = {}, tk = docTK(d.tk);
  ['Mat_hang_dich_vu', 'Nguoi_lien_he', 'Dien_thoai', 'Email', 'Dia_chi', 'Dieu_kien_thanh_toan'].forEach(function (c) { if (q[c] !== undefined) g[c] = cau(q[c], 500); });
  if (d.ncc) return khoa(function () {
    var b = docBang('ncc'), x = timNCC(nguoi, b, d.ncc, String(d.v)), nv = x.Loai_NCC === 'Nhân viên', ten = cau(q.Ten_cong_ty), moi = {};
    if (nguoi.vaiTro === 'SALES' && !nv) throw loi('KHONG_CO_QUYEN', 'Sales không sửa được nhà cung cấp.');
    if (nv) { if (!ceo && !laToiNCC(nguoi, x)) throw loi('KHONG_CO_QUYEN', 'Chỉ CEO hoặc chính người đó sửa được mục này.'); delete g.Email; }
    if (!nv && (ceo || x.Duyet !== 'Đã duyệt')) { if (ten.length < 2) throw loi('DU_LIEU', 'Cần nhập tên nhà cung cấp.'); trungNCC(b, ten, d.ncc); moi.Ten_cong_ty = ten; moi.Loai_NCC = trongDS(q.Loai_NCC, LOAI_NCC.slice(0, -1), 'loại nhà cung cấp'); }
    else if (ten && ten !== x.Ten_cong_ty) throw loi('DU_LIEU', 'Tên đã được CEO duyệt nên chỉ CEO đổi được.');
    if (ceo && q.Trang_thai !== undefined) moi.Trang_thai = trongDS(q.Trang_thai, ['Đang dùng', 'Ngừng'], 'trạng thái');
    if (x.Duyet !== 'Đã duyệt') { moi.Duyet = ceo ? 'Đã duyệt' : 'Chờ duyệt'; moi.Ly_do_tra = ''; if (ceo) { moi.Nguoi_duyet = nguoi.email; moi.Ngay_duyet = homNay(); } }
    var truoc = JSON.stringify(Object.keys(moi).map(function (c) { return x[c]; })), viet = {}; Object.keys(g).forEach(function (c) { viet[c] = chu(g[c]); }); Object.keys(moi).forEach(function (c) { viet[c] = c === 'Ngay_duyet' ? moi[c] : chu(moi[c]); });
    sua(b, x, viet); ghiNhatKy(nguoi, 'Sửa nhà cung cấp', d.ncc, truoc, JSON.stringify(moi)); if (tk) themTK(nguoi, docBang('taiKhoan'), d.ncc, tk);
    return { ncc: d.ncc, goi: taiChi(nguoi) };
  });
  var loaiN = q.Loai_NCC === 'Nhân viên' ? 'Nhân viên' : trongDS(q.Loai_NCC, LOAI_NCC, 'loại nhà cung cấp'), ten = loaiN === 'Nhân viên' ? nguoi.ten : cau(q.Ten_cong_ty);
  if (loaiN !== 'Nhân viên') can(nguoi, ['CEO', 'KETOAN', 'SANXUAT']); else g.Email = nguoi.phuTrach; // mỗi người chỉ khai cho chính mình
  if (ten.length < 2) throw loi('DU_LIEU', 'Cần nhập tên nhà cung cấp.');
  return khoa(function () {
    var b = docBang('ncc'), o = {}; if (loaiN !== 'Nhân viên') trungNCC(b, ten); else if (b.dong.some(function (x) { return laToiNCC(nguoi, x); })) throw loi('TRUNG', 'Bạn đã có trong danh sách người nhận. Hãy sửa mục cũ.');
    Object.keys(g).forEach(function (c) { o[c] = chu(g[c]); }); o.Ma_NCC = maTiep(b.dong, 'Ma_NCC', loaiN === 'Nhân công' ? 'GC-' : 'NCC-', 4); o.Ten_cong_ty = chu(ten); o.Loai_NCC = loaiN; o.Trang_thai = 'Đang dùng'; o.Duyet = ceo ? 'Đã duyệt' : 'Chờ duyệt'; o.Nguoi_them = chu(nguoi.phuTrach);
    if (ceo) { o.Nguoi_duyet = chu(nguoi.email); o.Ngay_duyet = homNay(); }
    themDong(b, o); ghiNhatKy(nguoi, 'Thêm nhà cung cấp', o.Ma_NCC, '', JSON.stringify([ten, loaiN, o.Duyet])); if (tk) themTK(nguoi, docBang('taiKhoan'), o.Ma_NCC, tk);
    return { ncc: o.Ma_NCC, goi: taiChi(nguoi) };
  });
}
function trungNCC(b, ten, tru) { var y = b.dong.filter(function (x) { return x.Ma_NCC !== tru && !nccXoa(x) && x.Loai_NCC !== 'Nhân viên' && chuan(x.Ten_cong_ty) === chuan(ten); })[0]; if (y) { throw loi('TRUNG', 'Tên này đã có trong danh sách, mã ' + y.Ma_NCC + (nccDuyet(y) ? '.' : ', chưa được CEO duyệt hoặc đã ngừng.')); } }
/* CEO duyệt một lần cả tên và tài khoản đang chờ. d.tk là tài khoản CEO đang nhìn thấy: khác với tài khoản đang chờ thì dừng lại. */
function duyetNCC(nguoi, d) {
  can(nguoi, ['CEO']); var ok = d.dongY === true, lyDo = ok ? '' : canLyDo(d.lyDo, 'trả lại');
  return khoa(function () {
    var b = docBang('ncc'), x = timNCC(nguoi, b, d.ncc, String(d.v)), bt = docBang('taiKhoan'), cho = tkCua(bt.dong, d.ncc, 'Chờ duyệt'), dang = tkCua(bt.dong, d.ncc, 'Đang dùng');
    if ((cho ? cho.Ma_TK : '') !== String(d.tk || '')) throw loi('DA_DOI', 'Tài khoản của bên này vừa thay đổi. Hãy tải lại để xem số mới trước khi duyệt.');
    if (x.Duyet === 'Đã duyệt' && !cho) throw loi('DU_LIEU', 'Không còn gì chờ duyệt.');
    if (x.Duyet !== 'Đã duyệt') sua(b, x, { Duyet: ok ? 'Đã duyệt' : 'Trả lại', Nguoi_duyet: chu(nguoi.email), Ngay_duyet: homNay(), Ly_do_tra: chu(lyDo) });
    if (cho) { if (ok && dang) sua(bt, dang, { Trang_thai: 'Ngừng dùng' }); sua(bt, cho, { Trang_thai: ok ? 'Đang dùng' : 'Trả lại', Nguoi_duyet: chu(nguoi.email), Ngay_duyet: homNay(), Ly_do: chu(lyDo) }); }
    ghiNhatKy(nguoi, ok ? 'Duyệt nhà cung cấp' : 'Trả lại nhà cung cấp', d.ncc, cho && dang ? cheTK(dang.So_tai_khoan) : '', (cho ? cho.Ma_TK + ' ' + cheTK(cho.So_tai_khoan) + ' ' : '') + lyDo);
    return { ncc: d.ncc, goi: taiChi(nguoi) };
  });
}
/* CEO xóa khỏi danh sách: chỉ đánh dấu Đã xóa và ngừng các tài khoản. Còn khoản chi chưa xong thì chưa cho xóa. */
function xoaNCC(nguoi, d) {
  can(nguoi, ['CEO']);
  return khoa(function () {
    var b = docBang('ncc'), x = timNCC(nguoi, b, d.ncc, String(d.v)), bt = docBang('taiKhoan'), phieu = docBang('chiTien').dong;
    var con = docBang('deNghi').dong.filter(function (r) { return r['Mã NCC'] === d.ncc && r['Trạng thái'] !== 'Đã hủy' && (r['Trạng thái'] !== 'Đã duyệt' || chiCua(r, phieu).con > 0); }).map(function (r) { return r['Số']; });
    if (con.length) throw loi('CON_KHOAN_CHI', 'Chưa xóa được vì còn khoản chi chưa xong: ' + con.slice(0, 5).join(', ') + (con.length > 5 ? ' và ' + (con.length - 5) + ' khoản khác' : '') + '. Hãy trả xong hoặc hủy các khoản đó trước.');
    var cd = docBang('coDinh').dong.filter(function (r) { return r['Mã NCC'] === d.ncc && r['Trạng thái'] !== 'Ngừng'; }).map(function (r) { return r['Tên khoản']; });
    if (cd.length) throw loi('CON_KHOAN_CHI', 'Chưa xóa được vì còn chi cố định: ' + cd.join(', ') + '. Hãy ngừng khoản đó trước.');
    var cu = x.Trang_thai; bt.dong.forEach(function (t) { if (t.Ma_NCC === d.ncc && (t.Trang_thai === 'Đang dùng' || t.Trang_thai === 'Chờ duyệt')) sua(bt, t, { Trang_thai: 'Ngừng dùng', Ly_do: 'Đã xóa người nhận' }); });
    sua(b, x, { Trang_thai: 'Đã xóa' }); ghiNhatKy(nguoi, 'Xóa nhà cung cấp', d.ncc, cu, x.Ten_cong_ty); return { goi: taiChi(nguoi) };
  });
}
/* Số tài khoản đầy đủ chỉ đi qua đây, mỗi lần xem ghi nhật ký. Kế toán chỉ xem được khi có khoản chuyển khoản đã duyệt và chưa trả xong. */
function xemTaiKhoan(nguoi, d) {
  can(nguoi, ['CEO', 'KETOAN']);
  return khoa(function () {
    var ma = d.ncc, ds;
    if (nguoi.vaiTro !== 'CEO' || d.so) { var x = motDong(docBang('deNghi'), 'Số', d.so, 'đề nghị chi này'); if (nguoi.vaiTro !== 'CEO' && (x['Trạng thái'] !== 'Đã duyệt' || x['Cách trả'] !== CACH_TRA[0] || !(chiCua(x).con > 0))) throw loi('KHONG_CO_QUYEN', 'Chỉ xem số tài khoản khi khoản chi đã duyệt và chưa trả xong.'); ma = x['Mã NCC']; }
    ds = docBang('taiKhoan').dong.filter(function (t) { return t.Ma_NCC === ma && (t.Trang_thai === 'Đang dùng' || (nguoi.vaiTro === 'CEO' && t.Trang_thai === 'Chờ duyệt')); });
    ghiNhatKy(nguoi, 'Xem số tài khoản', d.so || ma, '', ds.map(function (t) { return t.Ma_TK + ' ' + cheTK(t.So_tai_khoan); }).join(', '));
    return { ds: ds.map(function (t) { return { ma: t.Ma_TK, trangThai: t.Trang_thai, nganHang: t.Ngan_hang, soTK: String(t.So_tai_khoan), chuTK: t.Chu_tai_khoan, chiNhanh: t.Chi_nhanh, swift: t.SWIFT }; }) };
  });
}

/* ----- Đề nghị chi ----- */
function tinhChi(x, phieu) {
  var da = 0, tt = x['Tiền tệ']; phieu.forEach(function (p) { if (!p['Ngày hủy']) da += Number(p['Số tiền trả']) || 0; }); da = tronTien(da, tt);
  return { da: da, con: tronTien((Number(x['Số tiền']) || 0) - da, tt), v: bam(JSON.stringify(phieu.map(function (p) { return [p['Số phiếu'], p['Ngày hủy']]; }))).slice(0, 12) };
}
function chiCua(x, ds) { return tinhChi(x, (ds || docBang('chiTien').dong).filter(function (p) { return p['Số đề nghị'] === x['Số']; })); }
function cuaToiChi(nguoi, x) { return String(x['Người lập']).toLowerCase() === nguoi.phuTrach; }
function timChi(nguoi, b, ma, v) { var x = motDong(b, 'Số', ma, 'đề nghị chi này', v, 'deNghi'); if (!xemHetChi(nguoi) && !cuaToiChi(nguoi, x)) throw loi('KHONG_THAY', 'Không tìm thấy đề nghị chi này.'); return x; }
function docTien(v, tt) { trongDS(tt, TIEN_TE, 'loại tiền'); var n = tronTien(so(v, 'Số tiền', 0), tt); if (!(n > 0)) throw loi('DU_LIEU', 'Số tiền phải lớn hơn 0.'); return n; }
/* Người nhận, loại chi, cách trả: dùng chung cho đề nghị và chi cố định. */
function docNguoiNhan(nguoi, q, g) {
  g['Loại chi'] = trongDS(q['Loại chi'], LOAI_CHI, 'loại chi'); var kin = CHI_KIN.indexOf(g['Loại chi']) >= 0; if (kin) can(nguoi, ['CEO', 'KETOAN']);
  g['Cách trả'] = trongDS(q['Cách trả'], kin ? CACH_TRA : CACH_TRA.slice(0, 2), 'cách trả'); g['Mã NCC'] = ''; g['Người nhận'] = '';
  if (!q['Mã NCC'] && kin && g['Cách trả'] === CACH_TRA[2]) return;
  if (!q['Mã NCC']) throw loi('DU_LIEU', 'Cần chọn người nhận tiền.');
  var x = timNCC(nguoi, docBang('ncc'), q['Mã NCC']); if (!nccDuyet(x)) throw loi('CHUA_DUYET', x.Ten_cong_ty + ' chưa được CEO duyệt hoặc đã ngừng, nên chưa lập khoản chi được.');
  g['Mã NCC'] = x.Ma_NCC; g['Người nhận'] = x.Ten_cong_ty;
}
function luuDeNghi(nguoi, d) {
  can(nguoi, Object.keys(VAI_TRO)); var q = d.giaTri || {}, g = {}, tt = q['Tiền tệ'] || 'VND', ceo = nguoi.vaiTro === 'CEO';
  g['Số tiền'] = docTien(q['Số tiền'], tt); g['Tiền tệ'] = tt; g['Nội dung'] = cau(q['Nội dung'], 1000); if (g['Nội dung'].length < 3) throw loi('DU_LIEU', 'Cần ghi nội dung chi.');
  g['Hạn trả'] = kiemNgay(String(q['Hạn trả'] || ''), 'Hạn trả');
  var don = Array.isArray(d.don) ? d.don.slice(0, 50) : [], tong = 0, co = {};
  don = don.map(function (l) { var ma = String(l && l.so || ''), n = don.length === 1 ? g['Số tiền'] : docTien(l && l.tien, tt); if (co['#' + ma]) throw loi('DU_LIEU', 'Đơn ' + ma + ' bị chọn hai lần.'); co['#' + ma] = 1; tong += n; return { so: ma, tien: n }; });
  if (don.length && tronTien(tong - g['Số tiền'], tt) !== 0) throw loi('DU_LIEU', 'Tổng tiền chia cho các đơn chưa bằng số tiền đề nghị.');
  if (!don.length && CHI_CAN_DON.indexOf(q['Loại chi']) >= 0 && d.chung !== true) throw loi('DU_LIEU', 'Cần chọn đơn hàng, hoặc chọn "Chung cả xưởng".');
  return khoa(function () {
    var b = docBang('deNghi'), cu = d.so ? timChi(nguoi, b, d.so, String(d.v)) : null, nay = homNay(); docNguoiNhan(nguoi, q, g);
    if (cu) {
      if (!ceo && !cuaToiChi(nguoi, cu)) throw loi('KHONG_CO_QUYEN', 'Chỉ người lập hoặc CEO sửa được đề nghị này.');
      if (cu['Trạng thái'] === 'Đã hủy') throw loi('DA_HUY', 'Đề nghị này đã hủy.');
      if (chiCua(cu).da > 0) throw loi('DA_TRA', 'Khoản này đã trả tiền nên không sửa được. Cần chi thêm thì lập đề nghị mới.');
      if (cu['Mã chi cố định']) throw loi('DU_LIEU', 'Khoản này lập từ chi cố định. Hãy hủy rồi lập lại kỳ này.');
    }
    if (don.length) {
      var ds = docBang('don').dong, cuaToi = nguoi.vaiTro === 'SALES' ? khachCua(nguoi) : null;
      don.forEach(function (l) { var x = ds.filter(function (o) { return o['Số'] === l.so; })[0]; if (!x || (cuaToi && !cuaMinh(cuaToi, x['Mã KH']))) throw loi('KHONG_THAY', 'Không tìm thấy đơn ' + l.so + ' trong danh sách của bạn.'); if (x['Ngày hủy']) throw loi('DA_HUY', 'Đơn ' + l.so + ' đã hủy.'); });
    }
    if (g['Mã NCC'] && d.nhanTrung !== true) {
      var tr = b.dong.filter(function (x) { return x !== cu && x['Trạng thái'] !== 'Đã hủy' && x['Mã NCC'] === g['Mã NCC'] && Number(x['Số tiền']) === g['Số tiền'] && x['Tiền tệ'] === tt && Math.abs(Date.parse(nay) - Date.parse(x['Ngày lập'])) <= 30 * 864e5; })[0];
      if (tr) throw loi('CO_THE_TRUNG', 'Trong 30 ngày qua đã có đề nghị cùng người nhận và cùng số tiền' + (xemHetChi(nguoi) || cuaToiChi(nguoi, tr) ? ', số ' + tr['Số'] : '') + '.');
    }
    g['Trạng thái'] = ceo ? 'Đã duyệt' : 'Chờ duyệt'; g['Người duyệt'] = ceo ? nguoi.email : ''; g['Ngày duyệt'] = ceo ? nay : ''; g['Ngày sửa'] = nay; g['Người sửa'] = nguoi.email; if (cu) g['Ý kiến CEO'] = '';
    var viet = {}; Object.keys(g).forEach(function (c) { viet[c] = ['Số tiền', 'Hạn trả', 'Ngày duyệt', 'Ngày sửa'].indexOf(c) >= 0 ? g[c] : chu(g[c]); });
    var ma, truoc = ''; if (cu) { ma = cu['Số']; truoc = JSON.stringify([cu['Mã NCC'], cu['Số tiền'], cu['Tiền tệ'], cu['Trạng thái']]); sua(b, cu, viet); }
    else { ma = viet['Số'] = maTiep(b.dong, 'Số', 'DC-' + nay.slice(0, 4) + '-', 4); viet['Ngày lập'] = nay; viet['Người lập'] = chu(nguoi.phuTrach); themDong(b, viet); }
    var bd = docBang('deNghiDon'); bd.dong.filter(function (r) { return r['Số đề nghị'] === ma; }).reverse().forEach(function (r) { bd.s.deleteRow(r._hang); }); if (don.length) { bd = docBang('deNghiDon'); don.forEach(function (l) { themDong(bd, { 'Số đề nghị': ma, 'Số đơn': l.so, 'Số tiền': l.tien }); }); }
    ghiNhatKy(nguoi, cu ? 'Sửa đề nghị chi' : 'Lập đề nghị chi', ma, truoc, JSON.stringify([g['Loại chi'], g['Mã NCC'], g['Số tiền'], tt, g['Hạn trả'], don.map(function (l) { return l.so + ':' + l.tien; }).join(' ')]));
    return { so: ma, goi: taiChi(nguoi) };
  });
}
function duyetChi(nguoi, d) {
  can(nguoi, ['CEO']); var ok = d.dongY === true, yKien = ok ? cau(d.lyDo, 1000) : canLyDo(d.lyDo, 'trả lại');
  return khoa(function () {
    var b = docBang('deNghi'), x = timChi(nguoi, b, d.so, String(d.v)); if (x['Trạng thái'] !== 'Chờ duyệt') throw loi('DU_LIEU', 'Đề nghị này không ở trạng thái chờ duyệt.');
    sua(b, x, { 'Trạng thái': ok ? 'Đã duyệt' : 'Trả lại', 'Người duyệt': chu(nguoi.email), 'Ngày duyệt': homNay(), 'Ý kiến CEO': chu(yKien) }); ghiNhatKy(nguoi, ok ? 'Duyệt chi' : 'Trả lại đề nghị chi', d.so, '', JSON.stringify([x['Số tiền'], x['Tiền tệ'], yKien]));
    return { so: d.so, goi: taiChi(nguoi) };
  });
}
function huyDeNghi(nguoi, d) {
  can(nguoi, Object.keys(VAI_TRO)); var lyDo = canLyDo(d.lyDo, 'hủy đề nghị');
  return khoa(function () {
    var b = docBang('deNghi'), x = timChi(nguoi, b, d.so, String(d.v)); if (x['Trạng thái'] === 'Đã hủy') throw loi('DA_HUY', 'Đề nghị này đã hủy.');
    if (nguoi.vaiTro !== 'CEO' && (!cuaToiChi(nguoi, x) || x['Trạng thái'] === 'Đã duyệt')) throw loi('KHONG_CO_QUYEN', 'Khoản đã duyệt thì chỉ CEO hủy được.');
    if (chiCua(x).da > 0) throw loi('DA_TRA', 'Khoản này đã trả tiền nên không hủy được. Ghi nhầm thì hủy phiếu chi trước.');
    sua(b, x, { 'Trạng thái': 'Đã hủy', 'Ngày hủy': homNay(), 'Người hủy': chu(nguoi.email), 'Lý do hủy': chu(lyDo) }); ghiNhatKy(nguoi, 'Hủy đề nghị chi', d.so, '', lyDo);
    return { so: d.so, goi: taiChi(nguoi) };
  });
}
function ghiChi(nguoi, d) {
  can(nguoi, ['CEO', 'KETOAN']); var ngay = kiemNgay(String(d.ngay || ''), 'Ngày trả tiền'); if (ngay > homNay()) throw loi('DU_LIEU', 'Ngày trả tiền không được sau hôm nay.');
  return khoa(function () {
    var x = timChi(nguoi, docBang('deNghi'), d.so), b = docBang('chiTien'), t = chiCua(x, b.dong), tt = x['Tiền tệ'], nay = homNay(), tk = null; if (x['Trạng thái'] !== 'Đã duyệt') throw loi('CHUA_DUYET', 'Khoản này chưa được CEO duyệt nên chưa ghi trả tiền được.');
    if (t.v !== d.v) throw loi('DA_DOI', 'Vừa có người ghi trả tiền cho khoản này. Hãy tải lại để xem, tránh trả trùng.');
    var n = docTien(d.soTien, tt), phi = d.phi === '' || d.phi == null ? 0 : tronTien(so(d.phi, 'Phí ngân hàng', 0), 'VND'), tg = tt === 'VND' ? 1 : so(d.tyGia, 'Tỷ giá', 0); if (!(tg > 0)) throw loi('DU_LIEU', 'Cần nhập tỷ giá ngân hàng.');
    if (tronTien(n - t.con, tt) > 0) throw loi('TRA_VUOT', 'Khoản này chỉ còn phải trả ' + t.con + ' ' + tt + '. Cần chi thêm thì lập đề nghị mới.');
    if (x['Cách trả'] === CACH_TRA[0]) { tk = tkCua(docBang('taiKhoan').dong, x['Mã NCC'], 'Đang dùng'); if (!tk) throw loi('CHUA_CO_TK', 'Người nhận chưa có tài khoản được CEO duyệt nên chưa ghi chuyển khoản được.'); if (tk.Ma_TK !== d.tk) throw loi('DA_DOI', 'Tài khoản người nhận vừa thay đổi. Hãy tải lại và kiểm tra số tài khoản trước khi chuyển tiền.'); }
    var p = { 'Số phiếu': maTiep(b.dong, 'Số phiếu', 'PC-' + nay.slice(0, 4) + '-', 4), 'Ngày trả': ngay, 'Số đề nghị': d.so, 'Số tiền trả': n, 'Phí ngân hàng (VND)': phi, 'Tiền tệ': tt, 'Tỷ giá': tg, 'Thành tiền VND': Math.round(n * tg), 'Cách trả': x['Cách trả'], 'Trả từ': chu(cau(d.traTu, 100)), 'Mã TK nhận': tk ? tk.Ma_TK : '', 'Số chứng từ': chu(cau(d.chungTu)), 'Ghi chú': chu(cau(d.ghiChu, 1000)), 'Ngày tạo': nay, 'Người tạo': chu(nguoi.email) };
    themDong(b, p); ghiNhatKy(nguoi, 'Ghi đã trả tiền', d.so, '', JSON.stringify([p['Số phiếu'], ngay, n, tt, tg, p['Mã TK nhận']]));
    return { so: d.so, phieu: p['Số phiếu'], goi: taiChi(nguoi) };
  });
}
function huyChi(nguoi, d) {
  can(nguoi, ['CEO', 'KETOAN']); var lyDo = canLyDo(d.lyDo, 'hủy phiếu chi');
  return khoa(function () {
    var b = docBang('chiTien'), p = motDong(b, 'Số phiếu', d.phieu, 'phiếu chi này', String(d.v), 'chiTien'); if (p['Ngày hủy']) throw loi('DA_HUY', 'Phiếu chi này đã hủy.');
    sua(b, p, { 'Ngày hủy': homNay(), 'Người hủy': chu(nguoi.email), 'Lý do hủy': chu(lyDo) }); ghiNhatKy(nguoi, 'Hủy phiếu chi', p['Số đề nghị'], JSON.stringify([d.phieu, p['Số tiền trả'], p['Tiền tệ']]), lyDo);
    return { so: p['Số đề nghị'], goi: taiChi(nguoi) };
  });
}

/* ----- Chi cố định hằng tháng: CEO duyệt mức chi một lần. Mỗi khoản mỗi tháng chỉ lập được một đề nghị. ----- */
function kiemKy(v, ten) { v = String(v || ''); if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(v)) throw loi('DU_LIEU', ten + ' không đúng.'); return v; }
function luuCoDinh(nguoi, d) {
  can(nguoi, ['CEO', 'KETOAN']); var q = d.giaTri || {}, ceo = nguoi.vaiTro === 'CEO', g = { 'Tên khoản': cau(q['Tên khoản']) }, tt = q['Tiền tệ'] || 'VND'; if (g['Tên khoản'].length < 2) throw loi('DU_LIEU', 'Cần nhập tên khoản chi.');
  g['Số tiền'] = docTien(q['Số tiền'], tt); g['Tiền tệ'] = tt; g['Ngày trả'] = so(q['Ngày trả'], 'Ngày trả trong tháng', 1); if (g['Ngày trả'] % 1 || g['Ngày trả'] > 31) throw loi('DU_LIEU', 'Ngày trả trong tháng phải từ 1 đến 31.');
  g['Từ kỳ'] = kiemKy(q['Từ kỳ'], 'Tháng bắt đầu'); g['Đến kỳ'] = q['Đến kỳ'] ? kiemKy(q['Đến kỳ'], 'Tháng kết thúc') : ''; if (g['Đến kỳ'] && g['Đến kỳ'] < g['Từ kỳ']) throw loi('DU_LIEU', 'Tháng kết thúc phải sau tháng bắt đầu.');
  return khoa(function () {
    var b = docBang('coDinh'), cu = d.cd ? motDong(b, 'Mã', d.cd, 'khoản chi cố định này', String(d.v), 'coDinh') : null; docNguoiNhan(nguoi, q, g);
    g['Trạng thái'] = ceo ? 'Đang dùng' : 'Chờ duyệt'; g['Người duyệt'] = ceo ? nguoi.email : ''; g['Ngày duyệt'] = ceo ? homNay() : ''; g['Người sửa'] = nguoi.email;
    var viet = {}; Object.keys(g).forEach(function (c) { viet[c] = ['Số tiền', 'Ngày trả', 'Ngày duyệt'].indexOf(c) >= 0 ? g[c] : chu(g[c]); });
    var ma = d.cd, truoc = cu ? JSON.stringify([cu['Số tiền'], cu['Trạng thái']]) : ''; if (cu) sua(b, cu, viet); else { ma = viet['Mã'] = maTiep(b.dong, 'Mã', 'CD-', 4); themDong(b, viet); }
    ghiNhatKy(nguoi, cu ? 'Sửa chi cố định' : 'Thêm chi cố định', ma, truoc, JSON.stringify([g['Tên khoản'], g['Số tiền'], tt, g['Trạng thái']])); return { cd: ma, goi: taiChi(nguoi) };
  });
}
function doiCoDinh(nguoi, d) {
  can(nguoi, ['CEO']); var sang = trongDS(d.sang, ['Đang dùng', 'Ngừng'], 'trạng thái');
  return khoa(function () {
    var b = docBang('coDinh'), x = motDong(b, 'Mã', d.cd, 'khoản chi cố định này', String(d.v), 'coDinh'), cu = x['Trạng thái'];
    sua(b, x, { 'Trạng thái': sang, 'Người duyệt': chu(nguoi.email), 'Ngày duyệt': homNay() }); ghiNhatKy(nguoi, 'Đổi trạng thái chi cố định', d.cd, cu, sang); return { cd: d.cd, goi: taiChi(nguoi) };
  });
}
function hanKy(ky, ngay) { var c = new Date(Date.UTC(+ky.slice(0, 4), +ky.slice(5), 0)).getUTCDate(), n = String(Math.min(ngay, c)); return ky + '-' + (n.length < 2 ? '0' + n : n); }
function lapKyCoDinh(nguoi, d) {
  can(nguoi, ['CEO', 'KETOAN']); var ky = kiemKy(d.ky, 'Tháng');
  return khoa(function () {
    var x = motDong(docBang('coDinh'), 'Mã', d.cd, 'khoản chi cố định này', String(d.v), 'coDinh'), b = docBang('deNghi'), nay = homNay(), tt = x['Tiền tệ'], n = docTien(d.soTien, tt), g = {}; if (x['Trạng thái'] !== 'Đang dùng') throw loi('CHUA_DUYET', 'Khoản chi cố định này chưa được CEO duyệt hoặc đã ngừng.');
    if (ky < x['Từ kỳ'] || (x['Đến kỳ'] && ky > x['Đến kỳ']) || ky > congNgay(nay, 31).slice(0, 7)) throw loi('DU_LIEU', 'Tháng này không nằm trong thời gian của khoản chi.');
    var co = b.dong.filter(function (r) { return r['Mã chi cố định'] === d.cd && r['Kỳ'] === ky && r['Trạng thái'] !== 'Đã hủy'; })[0]; if (co) throw loi('TRUNG', 'Tháng này đã lập rồi, số ' + co['Số'] + '.');
    docNguoiNhan(nguoi, x, g); var trong = n <= Number(x['Số tiền']) || nguoi.vaiTro === 'CEO', ma = maTiep(b.dong, 'Số', 'DC-' + nay.slice(0, 4) + '-', 4); // vượt mức đã duyệt thì CEO duyệt lại
    themDong(b, { 'Số': ma, 'Ngày lập': nay, 'Người lập': chu(nguoi.phuTrach), 'Loại chi': g['Loại chi'], 'Mã NCC': g['Mã NCC'], 'Người nhận': chu(g['Người nhận']), 'Nội dung': chu(x['Tên khoản'] + ', tháng ' + ky.slice(5) + '/' + ky.slice(0, 4)), 'Số tiền': n, 'Tiền tệ': tt, 'Hạn trả': hanKy(ky, Number(x['Ngày trả'])), 'Cách trả': g['Cách trả'], 'Trạng thái': trong ? 'Đã duyệt' : 'Chờ duyệt', 'Người duyệt': chu(trong ? (nguoi.vaiTro === 'CEO' ? nguoi.email : x['Người duyệt']) : ''), 'Ngày duyệt': trong ? nay : '', 'Mã chi cố định': d.cd, 'Kỳ': chu(ky), 'Ngày sửa': nay, 'Người sửa': chu(nguoi.email) });
    ghiNhatKy(nguoi, 'Lập chi cố định', ma, '', JSON.stringify([d.cd, ky, n, tt, trong ? 'trong mức' : 'vượt mức'])); return { so: ma, goi: taiChi(nguoi) };
  });
}

/* ----- Chứng từ: file nằm trong thư mục CHUNG_TU trên Drive, tab Chung-tu là mục lục. -----
   App chỉ xin quyền với file do chính nó tạo (drive.file). Không chia sẻ thư mục cho ai: mọi người xem qua máy chủ, đúng quyền của mình. */
var TM_GOC = 'CHUNG_TU', CT_MAX = 6 * 1024 * 1024;
function goiDrive(url, o) {
  o = o || {}; o.muteHttpExceptions = true; o.headers = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }; var r = UrlFetchApp.fetch('https://www.googleapis.com/' + url, o), m = r.getResponseCode();
  if (m >= 200 && m < 300) return r; console.error('Drive ' + m + ': ' + r.getContentText().slice(0, 500)); var e = loi('LOI_DRIVE', 'Chưa lưu hoặc mở được file trên Drive. Hãy thử lại sau ít phút.'); e.http = m; throw e;
}
function thuMuc(duong) { // tạo từng cấp nếu chưa có, nhớ mã thư mục để lần sau không phải tìm
  var p = PropertiesService.getScriptProperties(), khoaTM = 'TM:' + duong, id = p.getProperty(khoaTM); if (id) return id;
  var i = duong.lastIndexOf('/'), o = { name: duong.slice(i + 1), mimeType: 'application/vnd.google-apps.folder' }; if (i > 0) o.parents = [thuMuc(duong.slice(0, i))];
  id = JSON.parse(goiDrive('drive/v3/files?fields=id', { method: 'post', contentType: 'application/json', payload: JSON.stringify(o) }).getContentText()).id; p.setProperty(khoaTM, id); return id;
}
function khongDau(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60); }
function kieuFile(b64) { // xem các byte đầu, không tin tên file hay loại do trình duyệt khai
  var d = Utilities.base64Decode(b64.slice(0, 16)).map(function (x) { return x & 255; }), dau = function (k) { return k.every(function (x, i) { return d[i] === x; }); };
  if (dau([0xFF, 0xD8, 0xFF])) return ['image/jpeg', 'jpg']; if (dau([0x89, 0x50, 0x4E, 0x47])) return ['image/png', 'png']; if (dau([0x25, 0x50, 0x44, 0x46])) return ['application/pdf', 'pdf'];
  throw loi('DU_LIEU', 'Chỉ nhận ảnh JPG, PNG hoặc file PDF.');
}
function thayCT(nguoi, c, chi) { // chi: các đề nghị người này được xem, theo số
  if (xemHetChi(nguoi)) return true; if (c['Nhóm'] === 'chi') return !!chi[c['Số đề nghị']];
  return c['Nhóm'] === 'ncc' && String(c['Người tải']).toLowerCase() === nguoi.phuTrach; // ủy nhiệm chi có số tài khoản nên không gửi cho Sales, Sản xuất
}
function taiChungTu(nguoi, d) {
  can(nguoi, Object.keys(VAI_TRO)); if (typeof d.nhom !== 'string' || !Object.prototype.hasOwnProperty.call(LOAI_CT, d.nhom)) throw loi('DU_LIEU', 'Không có nhóm chứng từ này.'); var loai = trongDS(d.loai, LOAI_CT[d.nhom], 'loại chứng từ'), b64 = d.duLieu;
  if (typeof b64 !== 'string' || b64.length < 16 || !/^[A-Za-z0-9+\/]+={0,2}$/.test(b64)) throw loi('DU_LIEU', 'File gửi lên bị lỗi. Hãy chọn lại.'); if (b64.length * 0.75 > CT_MAX) throw loi('DU_LIEU', 'File lớn hơn 6 MB. Hãy chụp lại ảnh nhỏ hơn hoặc nén file.');
  var kieu = kieuFile(b64); if (d.nhom === 'tra') can(nguoi, ['CEO', 'KETOAN']);
  return khoa(function () {
    var nay = homNay(), b = docBang('chungTu'), g = { 'Nhóm': d.nhom, 'Loại': loai }, noi, ma;
    if (d.nhom === 'ncc') { var x = timNCC(nguoi, docBang('ncc'), d.ncc); if (nguoi.vaiTro === 'SALES' && !laToiNCC(nguoi, x)) throw loi('KHONG_CO_QUYEN', 'Sales không thêm được hồ sơ nhà cung cấp.'); ma = g['Mã NCC'] = x.Ma_NCC; noi = '03_NHA_CUNG_CAP/' + ma; }
    else {
      var y = timChi(nguoi, docBang('deNghi'), d.so); if (y['Trạng thái'] === 'Đã hủy') throw loi('DA_HUY', 'Đề nghị này đã hủy.'); ma = g['Số đề nghị'] = y['Số']; g['Mã NCC'] = y['Mã NCC']; noi = '02_DE_NGHI_CHI/' + String(y['Ngày lập']).slice(0, 4) + '/' + String(y['Ngày lập']).slice(0, 7);
      if (d.nhom === 'tra') { var p = motDong(docBang('chiTien'), 'Số phiếu', d.phieu, 'phiếu chi này'); if (p['Số đề nghị'] !== ma || p['Ngày hủy']) throw loi('DU_LIEU', 'Phiếu chi không đúng.'); g['Số phiếu'] = d.phieu; }
    }
    var lan = b.dong.filter(function (c) { return c['Nhóm'] !== 'ncc' === (d.nhom !== 'ncc') && (d.nhom === 'ncc' ? c['Mã NCC'] === ma : c['Số đề nghị'] === ma) && c['Loại'] === loai; }).length + 1, ten = [nay, ma].concat(g['Số phiếu'] ? [g['Số phiếu']] : [], [khongDau(loai), 'v' + (lan < 10 ? '0' : '') + lan]).join('_') + '.' + kieu[1];
    function gui() { var ranh = 'pefso' + Utilities.getUuid(); var kq = JSON.parse(goiDrive('upload/drive/v3/files?uploadType=multipart&fields=id,trashed', { method: 'post', contentType: 'multipart/related; boundary=' + ranh, payload: '--' + ranh + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: ten, parents: [thuMuc(TM_GOC + '/' + noi)] }) + '\r\n--' + ranh + '\r\nContent-Type: ' + kieu[0] + '\r\nContent-Transfer-Encoding: base64\r\n\r\n' + b64 + '\r\n--' + ranh + '--' }).getContentText()); if (kq.trashed) { var e = loi('LOI_DRIVE', 'Thư mục chứng từ đang nằm trong thùng rác.'); e.http = 404; throw e; } return kq.id; }
    // Thư mục bị xóa hoặc vào thùng rác: tạo lại các thư mục con trước, vẫn không được mới tạo lại CHUNG_TU.
    var id = ['TM:' + TM_GOC + '/', 'TM:', null].reduce(function (kq, dau) { if (kq) return kq; try { return gui(); } catch (e) { if (e.http !== 404 || !dau) throw e; var ps = PropertiesService.getScriptProperties(); Object.keys(ps.getProperties()).forEach(function (k) { if (k.indexOf(dau) === 0) ps.deleteProperty(k); }); return ''; } }, '');
    g['Mã CT'] = maTiep(b.dong, 'Mã CT', 'CT-', 6); g['Tên file'] = ten; g['Mã file'] = chu(id); g['Người tải'] = chu(nguoi.phuTrach); g['Ngày tải'] = nay; themDong(b, g); ghiNhatKy(nguoi, 'Thêm chứng từ', ma, '', g['Mã CT'] + ' ' + ten);
    return { ct: g['Mã CT'], goi: taiChi(nguoi) };
  });
}
function timCT(nguoi, b, ma) { var c = motDong(b, 'Mã CT', ma, 'chứng từ này'), chi = {}; if (!xemHetChi(nguoi)) docBang('deNghi').dong.forEach(function (x) { if (cuaToiChi(nguoi, x)) chi[x['Số']] = true; }); if (c['Ngày hủy'] || !thayCT(nguoi, c, chi)) throw loi('KHONG_THAY', 'Không tìm thấy chứng từ này.'); return c; }
function xemChungTu(nguoi, d) {
  can(nguoi, Object.keys(VAI_TRO)); var c = timCT(nguoi, docBang('chungTu'), d.ct), b64 = Utilities.base64Encode(goiDrive('drive/v3/files/' + encodeURIComponent(c['Mã file']) + '?alt=media').getBlob().getBytes());
  return { ten: c['Tên file'], kieu: kieuFile(b64)[0], duLieu: b64 };
}
function huyChungTu(nguoi, d) {
  can(nguoi, Object.keys(VAI_TRO)); var lyDo = canLyDo(d.lyDo, 'bỏ chứng từ');
  return khoa(function () {
    var b = docBang('chungTu'), c = timCT(nguoi, b, d.ct);
    if (!xemHetChi(nguoi)) { var duyet = c['Nhóm'] === 'chi' ? timChi(nguoi, docBang('deNghi'), c['Số đề nghị'])['Trạng thái'] === 'Đã duyệt' : nccDuyet(timNCC(nguoi, docBang('ncc'), c['Mã NCC'])); if (duyet || String(c['Người tải']).toLowerCase() !== nguoi.phuTrach) throw loi('KHONG_CO_QUYEN', 'CEO đã duyệt nên chỉ CEO và Kế toán bỏ được chứng từ này.'); }
    var o = JSON.parse(goiDrive('drive/v3/files/' + encodeURIComponent(c['Mã file']) + '?fields=parents').getContentText());
    goiDrive('drive/v3/files/' + encodeURIComponent(c['Mã file']) + '?addParents=' + thuMuc(TM_GOC + '/99_DA_HUY') + '&removeParents=' + (o.parents || []).join(','), { method: 'patch', contentType: 'application/json', payload: '{}' });
    sua(b, c, { 'Ngày hủy': homNay(), 'Người hủy': chu(nguoi.email), 'Lý do hủy': chu(lyDo) }); ghiNhatKy(nguoi, 'Bỏ chứng từ', c['Số đề nghị'] || c['Mã NCC'], c['Mã CT'] + ' ' + c['Tên file'], lyDo);
    return { goi: taiChi(nguoi) };
  });
}

/* ----- Phần tiền chi gửi về app, lọc theo từng dòng. Mỗi lần ghi trả lại cả phần này nên màn hình luôn khớp với Sheet. ----- */
function taiChi(nguoi) {
  var het = xemHetChi(nguoi), k = {}, chi = {}, theo = {}, bt = docBang('taiKhoan').dong, ten = {}, dsN = docBang('ncc').dong, phieu = docBang('chiTien').dong, xoa = {}; dsN.forEach(function (x) { ten[x.Ma_NCC] = x.Ten_cong_ty; if (nccXoa(x)) xoa[x.Ma_NCC] = true; });
  k.ncc = dsN.filter(function (x) { return thayNCC(nguoi, x); }).map(function (x) { var o = locDong(nguoi, 'ncc', x); o.coTK = !!tkCua(bt, x.Ma_NCC, 'Đang dùng'); o.choTK = !!tkCua(bt, x.Ma_NCC, 'Chờ duyệt'); return o; });
  k.taiKhoan = bt.filter(function (t) { return !xoa[t.Ma_NCC] && (het || String(t.Nguoi_nhap).toLowerCase() === nguoi.phuTrach); }).map(function (t) {
    var o = { ma: t.Ma_TK, ncc: t.Ma_NCC, nganHang: t.Ngan_hang, so: cheTK(t.So_tai_khoan), trangThai: t.Trang_thai, ngay: t.Ngay_nhap, nguoi: t.Nguoi_nhap, lyDo: t.Ly_do };
    if (nguoi.vaiTro === 'CEO') o.trung = bt.filter(function (y) { return y.Ma_NCC !== t.Ma_NCC && !xoa[y.Ma_NCC] && String(y.So_tai_khoan) === String(t.So_tai_khoan) && y.Trang_thai !== 'Trả lại'; }).map(function (y) { return ten[y.Ma_NCC] || y.Ma_NCC; }).join(', ');
    return o;
  });
  phieu.forEach(function (p) { (theo[p['Số đề nghị']] = theo[p['Số đề nghị']] || []).push(p); });
  k.deNghi = docBang('deNghi').dong.filter(function (x) { return het || cuaToiChi(nguoi, x); }).map(function (x) { chi[x['Số']] = tinhChi(x, theo[x['Số']] || []); return locDong(nguoi, 'deNghi', x); }); k.chi = chi;
  k.deNghiDon = docBang('deNghiDon').dong.filter(function (r) { return chi[r['Số đề nghị']]; }).map(function (r) { return { so: r['Số đề nghị'], don: r['Số đơn'], tien: r['Số tiền'] }; });
  k.chiTien = het ? phieu.map(function (p) { return locDong(nguoi, 'chiTien', p); }) : [];
  k.coDinh = het ? docBang('coDinh').dong.map(function (x) { return locDong(nguoi, 'coDinh', x); }) : [];
  k.chungTu = docBang('chungTu').dong.filter(function (c) { return !c['Ngày hủy'] && thayCT(nguoi, c, chi); }).map(function (c) { return { ma: c['Mã CT'], nhom: c['Nhóm'], loai: c['Loại'], so: c['Số đề nghị'], phieu: c['Số phiếu'], ncc: c['Mã NCC'], ten: c['Tên file'], nguoi: c['Người tải'], ngay: c['Ngày tải'] }; });
  k.dmChi = { loai: het ? LOAI_CHI : LOAI_CHI.filter(function (x) { return CHI_KIN.indexOf(x) < 0; }), canDon: CHI_CAN_DON, kin: CHI_KIN, cachTra: CACH_TRA, loaiNCC: LOAI_NCC, nganHang: NGAN_HANG, loaiCT: LOAI_CT, traTu: het ? cacGiaTri(phieu, 'Trả từ') : [] };
  return k;
}

/* ---------- Cài đặt: chạy trong trình soạn Apps Script khi cài lần đầu và khi lên bản mới, chạy lại nhiều lần không sao ---------- */
/* Thêm một lựa chọn vào danh sách chọn sẵn của cột. Ô không có danh sách, hoặc đã có lựa chọn này, thì giữ nguyên. */
function themLuaChon(ten, cot, them) {
  var s = moBang(ten).s, j = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); }).indexOf(cot) + 1, doi = 0;
  if (!j || s.getMaxRows() < 2) return;
  var o = s.getRange(2, j, s.getMaxRows() - 1, 1), moi = o.getDataValidations().map(function (r) {
    var k = r[0]; if (!k || k.getCriteriaType() !== SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) return [k];
    var ds = k.getCriteriaValues()[0]; if (ds.indexOf(them) >= 0) return [k];
    doi++; return [k.copy().requireValueInList(ds.concat([them]), true).build()];
  });
  if (doi) { o.setDataValidations(moi); console.log('Đã thêm lựa chọn ' + them + ' vào cột ' + cot); }
}
/* Thêm vào cuối tab các cột app cần mà file chưa có. Không đụng cột sẵn có. */
function themCot(ten) {
  var s = moBang(ten).s, co = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); });
  COT[ten].forEach(function (c) { if (co.indexOf(c) < 0) { var j = s.getLastColumn() + 1; if (j > s.getMaxColumns()) s.insertColumnAfter(s.getMaxColumns()); s.getRange(1, j).setValue(c); console.log('Đã thêm cột ' + c + ' vào tab ' + BANG[ten].tab); } });
}
function themTab(ten) {
  var f = moFile(ten), t = BANG[ten].tab; if (f.getSheetByName(t)) return themCot(ten);
  var s = f.insertSheet(t); s.getRange(1, 1, 1, COT[ten].length).setValues([COT[ten]]); s.setFrozenRows(1); console.log('Đã thêm tab ' + t);
}
function caiDat() {
  var p = PropertiesService.getScriptProperties();
  ['SHEET_KH', 'SHEET_SP', 'SHEET_GD', 'SHEET_KHSX', 'SHEET_NCC', 'CLIENT_ID'].forEach(thuocTinh);
  if (!p.getProperty('SHEET_CH')) {
    var f = SpreadsheetApp.create('PEFSO_App_Cau_hinh'), s = f.getSheets()[0]; s.setName('Nguoi_dung');
    s.getRange(1, 1, 2, 5).setValues([['Email', 'Ten', 'Vai_tro', 'Trang_thai', 'Ghi_chu'], [Session.getEffectiveUser().getEmail(), 'CEO', 'CEO', 'Đang dùng', 'Vai_tro nhận: CEO, SALES, KETOAN, SANXUAT']]);
    s.getRange('C2:C200').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(Object.keys(VAI_TRO), true).setAllowInvalid(false).build());
    s.getRange('D2:D200').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Đang dùng', 'Ngừng'], true).setAllowInvalid(false).build());
    s.setFrozenRows(1);
    var k = f.insertSheet('Nhat_ky'); k.getRange(1, 1, 1, 6).setValues([['Thoi_gian', 'Email', 'Viec', 'Ma', 'Truoc', 'Sau']]); k.setFrozenRows(1);
    p.setProperty('SHEET_CH', f.getId()); console.log('Đã tạo file phân quyền: ' + f.getUrl());
  }
  var ch = SpreadsheetApp.openById(p.getProperty('SHEET_CH'));
  if (!ch.getSheetByName('Cong_ty')) {
    var ct = ch.insertSheet('Cong_ty'); ct.getRange(1, 1, CONG_TY.length + 1, 2).setValues([['Muc', 'Gia_tri']].concat(CONG_TY.map(function (x) { return [x[0], chu(x[1])]; }))); ct.setFrozenRows(1);
  }
  themCot('don'); themCot('donDong'); themCot('ncc'); ['thuTien', 'deNghi', 'deNghiDon', 'chiTien', 'coDinh', 'chungTu', 'taiKhoan'].forEach(themTab);
  themLuaChon('sanPham', 'Category', 'PVC'); themLuaChon('khachDong', 'Dong_san_pham', 'Túi PVC');
  ['khach', 'khachDong', 'sanPham', 'don', 'donDong', 'giaoHang', 'thuTien', 'keHoach', 'ncc', 'taiKhoan', 'deNghi', 'deNghiDon', 'chiTien', 'coDinh', 'chungTu', 'nguoiDung', 'congTy'].forEach(function (t) { console.log(BANG[t].tab + ': ' + docBang(t).dong.length + ' dòng'); });
  console.log('Thư mục chứng từ: https://drive.google.com/drive/folders/' + thuMuc(TM_GOC) + ' . Hãy chuyển vào PEFSO_APP, app vẫn tìm thấy.');
  console.log('Cài đặt xong.');
}
