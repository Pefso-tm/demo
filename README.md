# PEFSO App

App web nội bộ: khách hàng, sản phẩm, đơn hàng. Mở bằng trình duyệt trên máy tính, hoặc cài lên màn hình chính điện thoại Android và iPhone.

- `docs/`: giao diện, đưa lên GitHub Pages.
- `apps-script/`: máy chủ, chạy trong Google Apps Script, đọc và ghi Google Sheet.
- `thu/`: bản chạy thử và kiểm thử với dữ liệu hư cấu.

**Không đưa vào kho này:** dữ liệu khách, giá, mật khẩu, mã file Google Sheet. Kho công khai thì ai cũng đọc được.

## Cài đặt lần đầu

Làm bằng tài khoản Google sở hữu các file Sheet.

### 1. Tạo Client ID để đăng nhập bằng Google
1. Mở https://console.cloud.google.com, tạo dự án "PEFSO App".
2. Vào Google Auth Platform, điền tên app và email hỗ trợ. Nếu có lựa chọn **Internal** thì chọn, để chỉ tài khoản công ty đăng nhập được.
3. Vào Clients, tạo client loại **Web application**. Ở **Authorized redirect URIs** nhập đúng địa chỉ app, có tên kho và dấu `/` ở cuối, ví dụ `https://pefso-tm.github.io/ten-kho/`. Sai một ký tự là Google từ chối.
4. Chép Client ID. Không cần Client secret.

### 2. Tạo máy chủ Apps Script
1. Mở https://script.google.com, tạo dự án mới "PEFSO App".
2. Dán `apps-script/Code.gs` vào file Code.gs.
3. Trong Project Settings, bật hiển thị `appsscript.json`, rồi dán nội dung file cùng tên.
4. Trong Project Settings, phần Script Properties, thêm:

| Tên | Giá trị |
|---|---|
| `SHEET_KH` | mã file Customers |
| `SHEET_SP` | mã file Product Master |
| `SHEET_GD` | mã file Giao dịch |
| `SHEET_KHSX` | mã file Kế hoạch sản xuất |
| `SHEET_NCC` | mã file Suppliers |
| `CLIENT_ID` | Client ID ở bước 1 |

5. Chọn hàm `caiDat`, bấm Run và cấp quyền. Hàm này tạo file `PEFSO_App_Cau_hinh`, thêm các cột app cần vào cuối tab `Don-ban-hang` nếu chưa có (`Hiệu lực (ngày)`, `Duyệt giá`, `Ngày duyệt`, `PO khách`, `Ngày hủy`, `Người hủy`, `Lý do hủy`), thêm lựa chọn `PVC` và `Túi PVC` vào danh sách chọn sẵn của Product Master và Customers, tạo các tab tiền thu, tiền chi, chứng từ và tài khoản nhà cung cấp, tạo thư mục `CHUNG_TU` trên Drive, rồi in số dòng đọc được.
6. Bấm Deploy, New deployment, Web app. Execute as: **Me**. Who has access: **Anyone**. Chép địa chỉ kết thúc bằng `/exec`.

"Anyone" cho phép trình duyệt gọi tới máy chủ. Máy chủ vẫn từ chối mọi yêu cầu không có phiên đăng nhập hợp lệ. Nếu không thấy lựa chọn "Anyone", quản trị viên Google Workspace đang chặn.

### 3. Bật trang web
1. Điền `API_URL` và `CLIENT_ID` vào `docs/config.js`.
2. Trong kho GitHub: Settings, Pages, Deploy from a branch, nhánh `main`, thư mục `/docs`.

### 4. Cấp quyền cho nhân viên
CEO mở mục **Phân quyền** trong app: thêm nhân viên, đổi vai trò, cho ngừng, hoặc xem thử app dưới từng vai trò. Danh sách được lưu ở tab `Nguoi_dung` của file `PEFSO_App_Cau_hinh`. **Không chia sẻ file này cho nhân viên**, vì ai sửa được file là tự nâng quyền được.

Nhân viên không cần quyền vào các file Sheet gốc. Nếu họ đang có quyền, họ vẫn mở thẳng được file và thấy cả cột giá, nên cần gỡ quyền đó.

## Cài app lên điện thoại

- **Android:** mở địa chỉ app bằng Chrome, bấm "Cài app vào điện thoại" trên màn hình đăng nhập, hoặc nút ba chấm rồi "Cài đặt ứng dụng".
- **iPhone, iPad:** mở bằng Safari, bấm nút Chia sẻ, chọn "Thêm vào MH chính".
- **Link gửi qua Zalo, Facebook:** phải chọn "Mở bằng trình duyệt" trước. Google không cho đăng nhập trong trình duyệt của các app đó.

Mỗi máy đăng nhập một lần dùng được 7 ngày. App cần mạng để xem và lưu dữ liệu; điện thoại không giữ dữ liệu khách hay giá.

## Nhiều Sales: phân khách

Mỗi Sales chỉ nhận khách được giao cho mình, cùng đơn, đợt giao và tiền thu của khách đó. CEO vào **Khách hàng**, bấm **Phân khách**, đánh dấu nhiều khách rồi chọn Sales. Người phụ trách được ghi bằng email ở cột `Nguoi_phu_trach` của tab `Khach_hang`. Ô trống thì không Sales nào thấy. Khách do Sales thêm tự thuộc về Sales đó.

Khi thêm trùng khách của người khác, Sales chỉ thấy câu báo đã có, không thấy tên hay mã khách. CEO bấm **Xem thử** cạnh tên từng Sales ở mục Phân quyền để kiểm tra.

## Duyệt giá

Sales lưu báo giá, CEO bấm "Duyệt giá", sau đó mới tải PDF và gửi khách được. Sửa báo giá đã duyệt thì phải duyệt lại. Hiệu lực mặc định 30 ngày kể từ ngày duyệt, sửa được trên từng báo giá. Hết hiệu lực thì không chốt được đơn, CEO duyệt lại thì hiệu lực tính lại từ hôm đó.

## Giao nhiều đợt và hủy đơn

- Đơn đã chốt chia được nhiều đợt giao, mỗi đợt có ngày và số lượng dự kiến, rồi ngày và số lượng thật. Giao một lần thì không cần chia đợt.
- Đơn có chia đợt phải giao đủ mới chuyển sang "Đã xuất giao". Khách đồng ý nhận thiếu thì chỉ CEO chuyển được.
- Hủy đơn phải ghi lý do, không xóa dữ liệu. Đơn đã giao một phần thì không hủy được.

## Tiền thu

- Chưa nhận đủ tiền đặt cọc thì đơn chưa chuyển sang sản xuất được. Đơn không ghi % đặt cọc cũng phải CEO duyệt ngoại lệ.
- Phần còn lại thu khi hàng lên tàu, hoặc trước khi giao với khách trong nước. Loại "trước khi giao" thì trả đủ mới ghi giao hàng được.
- Còn thiếu tiền thì chưa sang "Đã thu tiền" được. Mọi trường hợp ngoại lệ do CEO duyệt, có ghi lý do.
- Phí ngân hàng bị trừ vẫn tính là khách đã trả. Ghi nhầm thì hủy phiếu thu, không xóa.
- App chỉ theo dõi. Sổ kế toán chính thức ở MISA.

## Tiền chi

- Ai cũng lập được đề nghị chi: người nhận, số tiền, hạn trả, đơn hàng, ảnh chứng từ. Sales và Sản xuất chỉ thấy khoản mình lập.
- Chỉ CEO duyệt. Sửa khoản đã duyệt thì phải duyệt lại. Kế toán chuyển tiền ở ngân hàng rồi ghi đã trả, trả nhiều lần được, không ghi vượt số đã duyệt. App không chuyển tiền.
- Nhà cung cấp mới, tài khoản mới hoặc đổi tài khoản: chờ CEO duyệt mới dùng được. Nhà cung cấp có sẵn trong file mà cột `Duyet` trống cũng tính là chờ duyệt.
- Số tài khoản đầy đủ chỉ CEO xem, và Kế toán xem khi có khoản đã duyệt chưa trả xong. Mỗi lần xem đều ghi nhật ký.
- Chi cố định hằng tháng: CEO duyệt mức một lần, tháng nào kế toán lập vượt mức thì duyệt lại.
- Chứng từ lưu trong thư mục `CHUNG_TU` trên Drive, app tự đặt tên và chia thư mục. App chỉ có quyền với file do chính nó tạo. Bỏ chứng từ thì file chuyển sang `99_DA_HUY`, không xóa.

## Mã sản phẩm

Banneton: `BN` (rổ), `LN` (lót), `AC` (phụ kiện). Que mây: `RT`. Tre: `BM`. Túi PVC: `PV`. Máy chủ từ chối mã sai đầu.

## Dữ liệu được lưu ở đâu

| Việc trong app | Ghi vào |
|---|---|
| Lưu báo giá, đơn | file Giao dịch, tab `Don-ban-hang` và `Don-ban-hang-dong` |
| Số PO, hủy đơn | file Giao dịch, tab `Don-ban-hang` |
| Đợt giao hàng | file Kế hoạch sản xuất, tab `Giao-hang`. App không ghi vào cột tiêu đề cam |
| Tiền khách trả | file Giao dịch, tab `Thu-tien`, mỗi lần tiền về một dòng |
| Chốt đơn, đổi PO, hủy đơn | file Kế hoạch sản xuất, tab `Ke-hoach`, mỗi mặt hàng một dòng, không có giá |
| Đề nghị chi, tiền đã trả, chi cố định | file Giao dịch, tab `De-nghi-chi`, `De-nghi-chi-don`, `Chi-tien`, `Chi-co-dinh` |
| Ảnh, file chứng từ | thư mục `CHUNG_TU` trên Drive, mục lục ở tab `Chung-tu` của file Giao dịch |
| Nhà cung cấp, tài khoản nhận tiền | file Suppliers, tab `Nha_cung_cap` và `Tai_khoan_NCC`. App không đọc tab giá mua |
| Thêm, sửa khách | file Customers, tab `Khach_hang` và `KH_theo_dong_hang` |
| Thêm sản phẩm | file Product Master, tab `Product Master`, trạng thái `Draft` |

File PDF báo giá được tạo từ dữ liệu đơn mỗi lần bấm nút, app không lưu bản sao. Địa chỉ, điện thoại và ghi chú chung in trên báo giá nằm ở tab `Cong_ty` của file `PEFSO_App_Cau_hinh`.

## Quyền trong bản 1.6.2

Với Sales, "có" chỉ áp dụng cho khách được giao và đơn của các khách đó.

| Việc | CEO | Sales | Kế toán | Sản xuất |
|---|---|---|---|---|
| Xem khách | có | có | có | tên, thị trường |
| Thêm, sửa khách | có | có | | |
| Phân khách cho Sales | có | | | |
| Thêm sản phẩm mới (bản nháp, chờ duyệt) | có | có | | |
| Xem giá bán, tổng tiền | có | có | có | |
| Lập, sửa báo giá | có | có | | |
| Duyệt giá | có | | | |
| Tải, gửi báo giá PDF (chỉ sau khi CEO duyệt) | có | có | có | |
| Chốt đơn | có | | | |
| Đang sản xuất, Đã đóng gói | có | | | có |
| Đã xuất giao | có | | | có |
| Nhập, sửa số PO của khách | có | có | xem | xem |
| Đặt, sửa, bỏ đợt giao dự kiến | có | có | xem | có |
| Ghi ngày và số giao thật | có | xem | xem | có |
| Hủy báo giá | có | có | | |
| Hủy đơn đã chốt, khôi phục đơn đã hủy | có | | | |
| Xem lý do hủy | có | có | có | |
| Xem tiền thu, khoản còn nợ | có | có | có | chỉ biết được làm, được giao hay chưa |
| Ghi tiền về, hủy phiếu thu, sửa hạn thu | có | | có | |
| Duyệt ngoại lệ về tiền | có | | | |
| Đã thu tiền, Đóng | có | | có | |
| Đưa đơn về bước trước | có | | | |
| Lập đề nghị chi | có | có, đơn của khách mình | có | có |
| Xem đề nghị chi | tất cả | mình lập | tất cả | mình lập |
| Duyệt chi, duyệt nhà cung cấp và tài khoản | có | | | |
| Ghi đã trả tiền, hủy phiếu chi | có | | có | |
| Xóa nhà cung cấp khỏi danh sách | có | | | |
| Chi cố định | khai, duyệt | | khai | |
| Thêm nhà cung cấp | có | | có, chờ duyệt | có, chờ duyệt |
| Xem số tài khoản đầy đủ | có | | khi khoản chi đã duyệt, chưa trả xong | |

## Khi cập nhật
- Sửa giao diện: đẩy lên GitHub là xong.
- Sửa `Code.gs`: dán lại, rồi Deploy, Manage deployments, sửa bản đang dùng, chọn **New version**. Địa chỉ `/exec` giữ nguyên. Chỉ lưu mà không tạo phiên bản mới thì app vẫn chạy mã cũ.
- Khi thêm hoặc đổi tên file giao diện, tăng số ở `KHO` trong `docs/sw.js`.
- Không đổi tên cột ở dòng 1 của các file Sheet. App tìm cột theo tên và sẽ báo thiếu cột.

## Chạy thử và kiểm thử
Xem mục Kiểm thử trong `CLAUDE.md`. `python3 thu/dung-ban-thu.py` tạo `thu/ban-thu.html`, bản chạy thử với dữ liệu hư cấu.
