# PEFSO App: hướng dẫn cho Claude Code

App web nội bộ của Pefso (nhà máy đồ mây tre tại Hà Nội, chủ yếu xuất khẩu, sản xuất theo đơn). Người dùng: CEO, Sales, Kế toán, Quản lý sản xuất, trên cả máy tính và điện thoại. Trả lời và viết giao diện bằng **tiếng Việt**, câu ngắn, dễ hiểu với người không làm kỹ thuật.

Thông tin riêng (mã file Google Sheet, bối cảnh, việc tồn đọng) nằm ở `CLAUDE.local.md`, file này không có trên GitHub. Nếu không thấy file đó, hỏi chủ dự án.

## Kiến trúc

```
docs/ (GitHub Pages)  --POST JSON-->  apps-script/Code.gs (Web app)  -->  Google Sheets
```

- `docs/app.js`: toàn bộ giao diện. JavaScript thuần, không framework, không bước build.
- `docs/bao-gia.js`: báo giá tiếng Anh, dùng chung cho bản xem trước và PDF.
- `docs/config.js`: địa chỉ máy chủ và Client ID. Không phải mật khẩu.
- `docs/sw.js`, `docs/manifest.webmanifest`: để cài app lên điện thoại.
- `apps-script/Code.gs`: máy chủ. Mọi kiểm tra quyền và tính tiền nằm ở đây.
- `apps-script/GiaCong.gs`: phần gia công, cùng dự án Apps Script với `Code.gs` và dùng chung hàm đọc, ghi, khóa, nhật ký. `docs/gia-cong.js` là giao diện của phần này.
- `apps-script/Luong.gs`: tính lương tháng, cùng dự án với `Code.gs`. `docs/luong.js` là trang Lương, `docs/phieu-luong.js` là phiếu lương và danh sách ký nhận dạng PDF. Dữ liệu ở file riêng `Pefso_Luong` (`SHEET_LUONG`), do `caiDatLuong()` tạo.
- `apps-script/GiaThanh.gs`: giá thành, giá gợi ý, lãi của báo giá, cùng dự án với `Code.gs`. `docs/gia-thanh.js` là trang Giá thành và phần giá gợi ý trong báo giá. Dữ liệu ở file riêng `Pefso_Gia-thanh` (`SHEET_GIA`), do `caiDatGiaThanh()` tạo.
- `cham-cong/`: máy chủ chấm công (`ChamCong.gs`), là **dự án Apps Script riêng**, file dữ liệu riêng `Pefso_Cham-cong`. `docs/cham/` là trang nhân viên quét mã QR, `docs/cham-cong.js` là mục Chấm công trong app. Địa chỉ ở `API_CHAM` trong `docs/config.js`; để trống thì app ẩn mục này.
- `thu/`: máy chủ giả lập, dữ liệu hư cấu, kiểm thử.

Google Sheet là nơi lưu dữ liệu duy nhất. Không thêm cơ sở dữ liệu khác khi chủ dự án chưa đồng ý.

## Quy tắc bắt buộc

1. **Kho này công khai.** Không commit mã file Sheet, dữ liệu khách, giá, mật khẩu, Client secret, `CLAUDE.local.md`, `.clasp.json`. Dữ liệu thử phải là hư cấu.
2. **Quyền kiểm tra ở máy chủ, theo từng cột.** Ẩn nút ở giao diện là chưa đủ. Cột nào không có trong `COT` thì không gửi về app. Cột nào một vai không được xem thì khai ở `COT_THEO_VAI_TRO`.
3. **Không gửi giá mua, giá vốn, lương về app** khi chưa có yêu cầu rõ ràng của CEO. Đã cho phép từ bản 1.6: số tiền trên đề nghị chi (CEO, Kế toán thấy hết, người khác chỉ thấy khoản mình lập) và tổng lương theo tháng (chỉ CEO, Kế toán). Từ bản 1.7: tiền gia công từng người, hiện chỉ CEO. Từ bản 1.9: mức lương và bảng lương từng người; từ bản 1.10 Kế toán cũng xem được (chỉ xem). Từ bản 1.11: giá mua và giá thành, chỉ CEO và Kế toán; lãi và các mức chung chỉ CEO; Sales chỉ nhận giá gợi ý; Sản xuất không nhận gì. Không đọc tab `Gia_theo_NCC`.
4. **Sales không được gửi báo giá khi CEO chưa duyệt giá.** Sửa báo giá đã duyệt thì phải duyệt lại.
5. **Tìm cột theo tên ở dòng 1**, không theo vị trí. Không đổi tên, xóa hay chèn cột vào giữa. Cột mới thêm ở cuối, trong `caiDat()`.
6. **Không ghi đè cột công thức**: `Trang_thai` và `Dong_san_pham` của tab `Khach_hang`, `QA • kiểm tra` của Product Master, các cột tiêu đề cam của file kế hoạch sản xuất (`SKU`, `Tiến độ` ở tab `Giao-hang`; từ `Dòng hàng` đến `Năm` ở tab `Ke-hoach`).
7. **Chữ người dùng nhập phải đi qua `chu()`** trước khi ghi Sheet (chặn công thức, giữ số 0 và dấu + của điện thoại). Khi hiện ra HTML phải qua `h()`.
8. **Mọi thao tác ghi nằm trong `khoa()`**, có so phiên bản dòng (`_v`) để không đè bản người khác vừa sửa, và có `ghiNhatKy()`.
9. **Không bao giờ hiện dữ liệu mẫu trong app thật.** Lỗi máy chủ thì báo lỗi.
10. Không lưu dữ liệu khách hay giá trong service worker hoặc bộ nhớ trình duyệt.
11. **Giữ app nhanh** (từ bản 1.7.2). Mở app thì gọi song song `taiDuLieu` với `phan: 'chinh'` và `taiChi`. Phần mới nặng thì tải riêng khi mở trang, không thêm vào hai hàm này. Hành động chỉ đọc khai ở `CHI_DOC` để mỗi tab chỉ đọc một lần; hành động có ghi không khai ở đó. Không gọi dịch vụ Google (`Utilities`) cho từng dòng, đã có `ngayVN()` và `bamNhanh()`. Mỗi câu trả lời của máy chủ có `ms` (tổng, mở file, đọc Sheet) để biết chậm ở đâu.

## Quy ước nghiệp vụ

- Trạng thái đơn, đi từng bước: Báo giá, Đã chốt, Đang sản xuất, Đã đóng gói, Đã xuất giao, Đã thu tiền, Đóng. Ai được chuyển bước nào: xem `DUOC_CHUYEN`. Chỉ CEO được lùi bước.
- Số đơn `DBH-2026-0001`, mã khách `KH-0001`, do máy chủ cấp.
- Mã sản phẩm `XX-<kiểu và cỡ>-NN`: Banneton dùng `BN` (rổ), `LN` (lót), `AC` (phụ kiện); que mây `RT`; tre `BM`; túi PVC `PV`. Không dùng tiền tố `PF`.
- Chỉ có 4 nhóm hàng, lấy theo cột `Category`: `Banneton` (rổ, lót và mọi phụ kiện làm bánh), `Rattan` (que khuếch tán), `Bamboo` (bát tre), `PVC` (túi PVC). Không thêm nhóm khác. `Subcategory` chỉ là loại chi tiết, không dùng làm nhóm hay bộ lọc.
- Sản phẩm thêm từ app luôn là `Draft`, duyệt trong file Product Master.
- Báo giá có hiệu lực 30 ngày kể từ ngày duyệt, sửa được trên từng báo giá. Hết hiệu lực thì không chốt được, CEO duyệt lại là tính lại từ hôm đó.
- Hủy đơn chỉ ghi `Ngày hủy`, `Người hủy`, `Lý do hủy`; `Trạng thái` giữ bước lúc hủy. Đếm hay lọc đơn phải loại đơn có `Ngày hủy`.
- Đợt giao chỉ lưu ở tab `Giao-hang` của file kế hoạch sản xuất, nối bằng `Số đơn` + `Dòng`. Đơn đang có đợt giao thì không đưa về Báo giá, để số dòng không bị lệch.
- Tiền thu lưu ở tab `Thu-tien` của file Giao dịch, mỗi lần tiền về một dòng, số phiếu `PT-2026-0001`. Đã trả = tiền về + phí ngân hàng. Ghi nhầm thì hủy phiếu, không xóa.
- Đủ tiền cọc mới sang Đang sản xuất. `Cách thu còn lại` là `Khi hàng lên tàu` (khách nước ngoài) hoặc `Trước khi giao` (khách trong nước, trả đủ mới giao). Ngoại lệ chỉ CEO duyệt, có lý do, qua `duyetNgoaiLe`. Xem `tinhThu()`.
- Vai Sản xuất chỉ nhận `choSX`, `choGiao`, không nhận số tiền; câu báo lỗi cho vai này cũng không nêu số tiền.
- Chốt đơn thì app thêm dòng vào tab `Ke-hoach`, đưa về Báo giá thì bỏ dòng, hủy thì ghi Tình trạng `Đã hủy`. Chỉ ghi các cột trong `COT.keHoach`.
- Mỗi Sales chỉ nhận khách có `Nguoi_phu_trach` là email mình, cùng đơn, đợt giao, phiếu thu của khách đó. `chanKhachNguoiKhac()` chạy trong `doPost` trước mọi hành động của Sales và mặc định coi `ma` là số đơn; `taiDuLieu` lọc cùng quy tắc. Hành động hay bảng dữ liệu mới phải qua hai chỗ này. Câu báo lỗi cho Sales không được lộ tên, mã khách của người khác. Chỉ CEO giao khách (`giaoKhach`).
- Tiền chi: tab `De-nghi-chi`, `De-nghi-chi-don`, `Chi-tien`, `Chi-co-dinh`, `Chung-tu` của file Giao dịch. Chỉ CEO duyệt; sửa khoản đã duyệt thì duyệt lại; Kế toán ghi đã trả, không vượt số đã duyệt. App không chuyển tiền. "Đã trả" và "còn phải trả" là số tính ra (`tinhChi()`), không lưu.
- Nhà cung cấp và tài khoản nhận tiền: file Suppliers, tab `Nha_cung_cap` và `Tai_khoan_NCC`. Mới thêm thì chờ CEO duyệt mới dùng được; cột `Duyet` trống là chờ duyệt. Người gia công nhận lương tháng có loại `Nhân công`, mã `GC-0001` (GC-0001 là G1 của file gia công); các loại khác mã `NCC-0001`. Đổi tài khoản là thêm dòng mới, số cũ vẫn dùng tới khi CEO duyệt. Chỉ CEO xóa (`xoaNCC`): ghi `Trang_thai` là `Đã xóa`, không xóa dòng; còn khoản chi chưa xong hoặc chi cố định đang chạy thì không cho xóa.
- Số tài khoản đầy đủ chỉ đi qua `xemTaiKhoan` và `xuatCKGC` (file chuyển khoản gia công, chỉ CEO). `xemTaiKhoan`: CEO, hoặc Kế toán khi khoản chuyển khoản đã duyệt và chưa trả xong; mỗi lần xem ghi nhật ký. Mọi chỗ khác, kể cả nhật ký và câu báo lỗi, chỉ có 4 số cuối. Giấy tờ cá nhân không đưa vào app.
- Hành động về tiền chi dùng khóa `so`, `ncc`, `cd`, `ct`, không dùng `ma` (`ma` là số đơn). Ghi xong trả về `goi: taiChi(nguoi)`, app thay cả phần tiền chi.
- Chứng từ nằm trong thư mục `CHUNG_TU` trên Drive, quyền `drive.file`, mục lục ở tab `Chung-tu`. Mã file Drive không gửi về app. Bỏ chứng từ thì chuyển sang `99_DA_HUY`, không xóa. Ủy nhiệm chi có số tài khoản nên chỉ CEO, Kế toán xem.
- Tiền USD, EUR, VND. Ngày theo giờ `Asia/Ho_Chi_Minh`.
- MISA giữ sổ kế toán chính thức. App chỉ theo dõi công nợ.
- Gia công que (bản 1.7) hiện chỉ CEO dùng, chặn ở `gcQuyen()`. Mở cho vai khác thì sửa ở đó và viết kiểm thử cho từng vai. Dữ liệu nằm ở file `Pefso_Gia-cong` (`SHEET_GC`), do `caiDatGiaCong()` tạo.
- File gia công đang dùng (`SHEET_GC_CU`) **chỉ đọc, không bao giờ ghi**. `dongBoHangNgay` đọc lại mỗi tối; file đổi cột hoặc mất nhiều dòng thì giữ số cũ và báo lỗi. Không chép số tài khoản hay giấy tờ từ file đó.
- Số từ file cũ (`cu`) và số nhập trên app (`app`) không cộng lẫn nhau. Mỗi người một mã `GC-0001`, lấy từ Suppliers.
- Tháng tính tiền lấy theo cột tháng, không theo ngày. Tháng đã có bảng lương mà người nào trống số tiền thì tạm coi là đã chi tiền mặt, CEO ghi được cách trả thật (`giaiThichGC`).
- App không khấu trừ thuế gia công. Từ mức `MUC_NHAC_THUE` trở lên thì tô đỏ, nhắc Kế toán kiểm tra.
- File chuyển khoản theo lô (`xuatCKGC`, bản 1.7.1) chỉ cho tháng đã chốt và tài khoản đã duyệt. Mỗi lần xuất ghi tab `Xuat-CK`; xuất lại phải xác nhận, vì có thể trả hai lần. App không chuyển tiền. File Excel tạo ngay trên máy người dùng bằng `docs/sacombank.js`, theo mẫu trống của ngân hàng ở `docs/sacombank-mau.js`: không đưa file lương thật vào kho.
- Mây đang giữ là số ước tính theo định mức, chưa dùng để trừ tiền. Chỉ trừ khi CEO duyệt từng trường hợp.
- Chấm công (bản 1.8): máy chủ chấm công không đọc file nào khác của app. CEO và Quản lý sản xuất vào bằng vé dùng một lần (`veChamCong`, `doiVe` trong `Code.gs`). Nhân viên không có tài khoản: mỗi người một điện thoại, gắn bằng mã đăng ký 8 số; Sheet chỉ giữ dấu băm của mã và khóa.
- Giờ lấy theo máy chủ. Tab `Cham` chỉ thêm dòng, không sửa giờ; sửa giờ là dòng mới ở `Sua-gio`, có người duyệt và nhật ký. Quản lý không tự duyệt giờ của mình (so theo `Email` trong `Nhan-vien`). Nhật ký chỉ CEO xem.
- Không lưu tọa độ của nhân viên, chỉ lưu khoảng cách tới cổng. Xa cổng hoặc không có vị trí thì vẫn ghi, chờ quản lý xem.
- Giờ làm ngày nghỉ tuần (`nghi`) và phút ngoài giờ (`ngoai`) để riêng, không cộng vào `gio`, vì hệ số lương khác. Thêm máy quét tại cổng thì gọi `ghiCham()` với `Cách chấm` khác.
- Tăng ca (máy chủ chấm công 1.1.0): chỉ tính phần giờ có chấm thật, ngoài khung làm việc, nằm trong khoảng đã duyệt ở tab `Tang-ca`, tổng từ `TC_TOI_THIEU` (60) phút trở lên. Duyệt phải có từ giờ, đến giờ, PO, công việc; chưa giải trình thì không tính. Chủ nhật cũng phải duyệt. Bỏ thì đổi trạng thái, không xóa dòng. Xem `tinhTC()`.
- Ngày lễ ở tab `Ngay-le`, chỉ CEO đặt; không tính là vắng, giờ đi làm để riêng (`tcLe`). App chỉ ghi giờ, chưa nhân hệ số, chưa tính tiền.
- Lương: CEO làm mọi việc, chặn ở `luQuyen()`. Kế toán chỉ gọi được `taiLuong`, chặn ở `luXem()`: xem bảng lương kể cả lúc tạm tính, tải Excel, tải và gửi phiếu lương. Kế toán không nhập, không chốt, không nhận được `tk` (tài khoản nhận lương) và `daXuat`. Mức lương ở file riêng, không để trong file chấm công. Mức tiền theo quy chế nằm trong tab của file đó: **không ghi vào mã, kiểm thử hay tài liệu trong kho**. Nhật ký chung không ghi số tiền lương.
- `luTinh()` giữ toàn bộ công thức, không tính lại ở giao diện. Giờ công lấy từ máy chủ chấm công bằng vé, khi CEO bấm Lấy giờ công (`layCongLuong`), lưu ở tab `Cong-thang`.
- Hệ số làm thêm: ngày thường 2, Chủ nhật 2, ngày lễ 3 (tạm). Tính trên mức lương hợp đồng theo quy chế, CEO chưa chốt lại. Lương năng suất là thưởng KPI. Đủ 8 giờ là 1 công; giờ quá 8 chỉ hiện cảnh báo, chưa trả. Hệ số, bảo hiểm, giảm trừ để ở tab `Thiet-lap`; biểu thuế lũy tiến nằm trong mã.
- Mức lương có tháng bắt đầu; tăng lương là thêm dòng mới. Tháng chốt rồi thì đọc từ `Bang-luong`, không tính lại; mở lại phải có lý do. Chỉ chốt khi hết tháng, giờ công lấy sau khi hết tháng, không còn điều chặn (`chan`).
- Phiếu lương (bản 1.10) chỉ tạo khi tháng đã chốt, làm ngay trên máy người dùng, máy chủ không giữ bản sao. Không in ghi chú nội bộ và phần bảo hiểm công ty đóng.
- Tài khoản nhận lương ở tab `Tai-khoan` của `Pefso_Luong`, chỉ thêm dòng, dòng cuối là dòng đang dùng. Tên chủ tài khoản khác tên nhân viên thì phải có giấy ủy quyền. App và nhật ký chỉ có 4 số cuối; số đầy đủ chỉ đi qua `xuatCKLuong`, chỉ CEO.
- File Sacombank trả lương (`xuatCKLuong`) tách riêng với file gia công, chỉ cho tháng đã chốt, số tiền lấy từ `Bang-luong`. Mỗi lần xuất ghi tab `Xuat-CK` của `Pefso_Luong`; xuất lại, hoặc mở lại tháng đã xuất, phải xác nhận (`lai: true`).
- Giá thành (bản 1.11): tab `Gia-mua` và `Cong-thuc` chỉ thêm dòng, đổi giá là dòng mới. Kế toán nhập thì `Chờ duyệt`, CEO duyệt mới dùng; CEO nhập thì dùng ngay. Giá đang dùng là dòng đã duyệt có ngày áp dụng gần nhất đã tới. Giá thành luôn tính ra, không lưu, nên đổi một giá mua thì mọi sản phẩm đổi theo; báo giá đã lưu không đổi.
- `gtTinh()` và `gtDon()` giữ toàn bộ công thức: giá gợi ý = (tiền hàng + VAT đầu vào nếu hàng xuất khẩu + công xưởng + phần phí mỗi đơn) chia cho (1 trừ chi phí chung trừ lãi mong muốn), làm tròn lên. Phí mỗi đơn chia theo giá trị dòng nên đơn nhỏ có giá cao hơn. Các mức nằm ở tab `Thiet-lap`, CEO sửa trong app: **không ghi mức thật vào mã, kiểm thử hay tài liệu trong kho**.
- Mã chưa có giá thành thì không gợi ý, không đoán, Sales báo giá như cũ. Sales để giá dưới mức gợi ý phải ghi lý do (cột `Lý do giá thấp`), kiểm ở `luuDon`. Câu báo lỗi và câu trả lời cho Sales không được có giá thành, hòa vốn, lãi.
- CEO thấy lãi từng dòng (`laiDon`) khi đơn ở bước Báo giá: xanh là đạt lãi mong muốn, vàng là từ hòa vốn tới mức đó, đỏ là dưới hòa vốn. Mọi báo giá vẫn phải CEO duyệt.

## Giao diện

- Cam `#f79733` của logo là màu chủ đạo, xanh lá đậm `#12352e` cho chữ, nền trắng và xám nhạt. Chữ Be Vietnam Pro. Họa tiết đan mây chỉ dùng ở màn hình đăng nhập và menu.
- Mọi trang con có nút quay lại. Cỡ ô bấm tối thiểu 44px. Thử ở bề rộng 375px và 1280px.
- Khách, sản phẩm và các ô có giá trị quen dùng phải chọn từ danh sách (`chonKhach`, `chonSP`, `truongChon`), không bắt gõ mã.
- Không dùng `alert`, `confirm`: đã có `bao()`, `hoi()`, `hopThoai()`, `nhapNhanh()`.
- CSP trong `index.html` chỉ cho script của chính trang. Thư viện mới phải đặt trong `docs/`.

## Kiểm thử, chạy trước mỗi lần đẩy

```
node thu/kiem-thu.js             # máy chủ: quyền, ghi, tính tiền, trùng sửa
node thu/cai-dat.js              # hàm caiDat()
python3 thu/giao-dien.py         # giao diện, PDF (cần playwright và Chrome)
python3 thu/phan-quyen.py        # phân quyền, xem thử vai
python3 thu/cai-app-dang-nhap.py # cài app, đăng nhập, mất mạng
node thu/don-hang.js             # giao diện bản 1.4: PO, đợt giao, hủy đơn, hết hiệu lực, túi PVC (cần playwright cho Node)
node thu/tien-thu.js             # giao diện bản 1.5: tiền thu, chặn sản xuất và giao hàng, ngoại lệ (cần playwright cho Node)
```

Bài `node thu/tien-chi.js` kiểm giao diện bản 1.6: đề nghị chi, nhà cung cấp, tài khoản, chi cố định, chứng từ (cần playwright cho Node).

Bài `node thu/phan-khach.js` kiểm giao diện chọn từ danh sách và phân khách (cần playwright cho Node).

Bài `node thu/gia-cong.js` kiểm phần gia công, cả máy chủ và giao diện; thêm `may-chu` để chỉ chạy máy chủ.

Bài `node thu/cham-cong.js` kiểm phần chấm công: máy chủ riêng, trang quét, mục trong app, chạy đúng CSP; thêm `may-chu` để chỉ chạy máy chủ.

Bài `node thu/luong.js` kiểm phần lương, cả máy chủ và giao diện; thêm `may-chu` để chỉ chạy máy chủ. Khung giả lập hai máy chủ nằm ở `thu/khung-cham-cong.js`, dùng chung với bài chấm công.

Bài `node thu/gia-thanh.js` kiểm phần giá thành, giá gợi ý và lãi, cả máy chủ và giao diện; thêm `may-chu` để chỉ chạy máy chủ.

Máy không có Python thì các bài Node dùng `dung-ban-thu.py` sẽ dừng ngay từ đầu: đó là thiếu công cụ, không phải lỗi app. Đặt biến `PYTHON` trỏ tới bản Python khác nếu có.

Thêm chức năng thì thêm kiểm thử cho nó, nhất là: vai nào **không** được làm. Trên Windows dùng `python` thay cho `python3`. `cai-app-dang-nhap.py` luôn in lỗi `in-incognito` vì chạy trong Chrome ẩn danh; đó không phải lỗi app.

## Đưa lên bản thật

- **Giao diện:** đẩy nhánh `main`, GitHub Pages tự cập nhật từ `docs/` sau 1 đến 3 phút. Khi thêm hoặc đổi tên file, cập nhật danh sách `FILE` và tăng số ở `KHO` trong `docs/sw.js`.
- **Máy chủ:** đẩy lên GitHub **không** cập nhật Apps Script. Phải đưa `Code.gs` vào dự án Apps Script, rồi Deploy, Manage deployments, sửa bản đang dùng, chọn New version. Không tạo New deployment vì địa chỉ `/exec` sẽ khác.
- Dự án Apps Script có năm file phải khớp kho: `Code`, `GiaCong`, `Luong`, `GiaThanh`, `appsscript.json`. Sửa file nào thì dán file đó.
- Dự án chấm công (`PEFSO Cham cong`) dán và Deploy riêng, từ `cham-cong/`. Đổi địa chỉ app thì chạy lại `cham-cong/tao-qr.py` và in lại mã QR.
- Tăng `PHIEN_BAN` trong `Code.gs` mỗi lần sửa. Mở địa chỉ `/exec` để xem phiên bản đang chạy.
- Bản có cột hoặc tab mới: dán `Code.gs`, chạy `caiDat` trước, rồi mới Deploy New version. Làm ngược thì app báo thiếu cột.
- Đưa máy chủ lên trước, giao diện sau, để giao diện mới không gọi chức năng chưa có.
- Đẩy lên `main` là nhân viên dùng ngay. Hỏi chủ dự án trước khi đẩy, và trước khi chạy bất cứ thứ gì ghi vào Sheet thật.
