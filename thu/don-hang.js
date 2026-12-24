/* Kiểm thử giao diện bản 1.4: túi PVC, số PO, đợt giao hàng, hủy đơn, báo giá hết hiệu lực; cỡ máy tính và điện thoại.
   Chạy: node thu/don-hang.js. Cần Node có playwright, Chrome và Python (chỉ thư viện chuẩn, để dựng ban-thu.html).
   Nếu nằm chỗ khác, đặt biến môi trường PLAYWRIGHT, CHROME, PYTHON. */
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), { execFileSync } = require('child_process');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright'), eq = assert.strictEqual;
execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), [path.join(__dirname, 'dung-ban-thu.py')], { stdio: 'inherit' });
const URL_ = 'file:///' + path.join(__dirname, 'ban-thu.html').replace(/\\/g, '/').replace(/^\//, ''), O = fs.mkdtempSync(path.join(os.tmpdir(), 'pefso-anh-')) + path.sep; console.log('Ảnh chụp:', O);
(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), loi = [];
  try {
    await Promise.all([[1280, 800, false], [375, 780, true]].map(async ([w, h, mob]) => {
      const mo = async vai => {
        const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob }), g = await c.newPage(); g.setDefaultTimeout(8000);
        g.on('pageerror', e => loi.push(vai + ' ' + e)); g.on('console', m => m.type() === 'error' && !/ERR_FILE_NOT_FOUND/.test(m.text()) && loi.push(vai + ' ' + m.text()));
        // __lech: dịch đồng hồ của trang, để thử báo giá hết hiệu lực
        await g.addInitScript(() => { const G = Date; window.__lech = 0; window.Date = class extends G { constructor(...a) { a.length ? super(...a) : super(G.now() + window.__lech); } static now() { return G.now() + window.__lech; } }; });
        await g.goto(URL_); await vao(g, vai); return g;
      };
      const vao = async (g, vai) => { await g.click(`[data-e=${vai}]`); await g.waitForSelector('main h1'); };
      const chup = async (g, t) => { const x = await g.evaluate('document.documentElement.scrollWidth-innerWidth'); if (x > 0) loi.push(`TRÀN NGANG ${t} ${w}: ${x}`); await g.screenshot({ path: `${O}${t}_${w}.png`, fullPage: !(await g.locator('dialog[open]').count()) }); };
      const bao = (g, t) => g.waitForSelector(`#thongbao >> text=${t}`), co = (g, s) => g.locator(s).count(), dem = async (g, s, n) => eq(await co(g, s), n, s);
      const tim = async (g, q) => { await g.click('nav >> text=Đơn hàng'); await g.fill('input[type=search]', q); await g.click('#kq .ds a >> nth=0'); await g.waitForSelector('.buoc'); };
      const luu = async (g, cau) => { await g.click('dialog .chinh'); await g.waitForSelector('dialog', { state: 'detached' }).catch(async e => { throw new Error('Hộp thoại không đóng: ' + await g.innerText('dialog') + '\n' + e.stack); }); await bao(g, cau); };

      await Promise.all([async () => {
      // Sales: tìm theo PO, sửa PO, đặt đợt; không ghi giao thật, không hủy đơn đang làm, không chuyển xuất giao
      const s = await mo('sales'); await tim(s, 'po-thu-001'); assert((await s.innerText('main h1')).endsWith('-0002')); await chup(s, 'sales_don');
      await s.click('#suapo'); await s.fill('[name=po]', 'PO-THU-002'); await luu(s, 'Đã lưu số PO.'); assert((await s.innerText('.po')).includes('PO-THU-002'));
      await dem(s, '[data-ghi]', 0); await dem(s, '#huydon', 0); await dem(s, '[data-dot]', 2); await dem(s, '[data-suadot]', 1);
      await s.click('#themdot'); await s.waitForSelector('dialog[open]'); eq(await s.inputValue('[data-mh="1"]'), '0'); await s.fill('[name=ngay]', '2030-01-15'); await s.fill('[data-mh="1"]', '10'); await s.fill('[name=ghiChu]', 'Giao bù <b>'); await chup(s, 'sales_themdot'); await luu(s, 'Đã lưu đợt 3.'); await dem(s, '[data-dot]', 3); assert((await s.innerText('[data-dot="3"]')).includes('Giao bù <b>'));
      await s.click('[data-dot="3"] [data-suadot]'); await s.fill('[data-mh="1"]', '20'); await luu(s, 'Đã lưu đợt 3.'); assert((await s.innerText('.gh')).includes('vượt số đặt 20')); await s.click('[data-dot="3"] [data-bo]'); await s.click('dialog >> text=Bỏ đợt >> nth=-1'); await bao(s, 'Đã bỏ đợt 3.'); await dem(s, '[data-dot]', 2);
      await tim(s, 'panaderia'); await s.click('#huydon'); await s.fill('[name=lyDo]', 'Khách chưa cần'); await chup(s, 'sales_huy'); await luu(s, 'Đã hủy đơn'); await chup(s, 'sales_dahuy'); assert((await s.innerText('.bao')).includes('Khách chưa cần')); for (const x of ['#khoiphuc', '#suapo', 'text=Báo giá PDF', '[data-sang]']) await dem(s, x, 0);
      await s.click('nav >> text=Đơn hàng'); await s.fill('input[type=search]', ''); await s.selectOption('[data-l=tt]', 'Đã hủy'); await dem(s, '#kq .ds li', 1); await s.selectOption('[data-l=tt]', 'Đã đóng gói'); await s.click('#kq .ds a'); await dem(s, '[data-sang]', 0);
      }, async () => {
      // Quản lý sản xuất: ghi giao thật, bị chặn khi thiếu; không thấy giá, không sửa PO, không hủy
      const x = await mo('sanxuat'); await chup(x, 'sx_tongquan'); assert((await x.innerText('main')).includes('Đợt 2 giao')); await tim(x, 'po-thu-001'); for (const y of ['#suapo', '#huydon']) await dem(x, y, 0); assert(!(await x.innerText('main')).includes('USD'));
      await x.click('[data-dot="2"] [data-ghi]'); eq(await x.inputValue('[data-mh="1"]'), '320'); await x.fill('[data-mh="1"]', '300'); await x.fill('[name=chungTu]', 'CT-THU-02'); await chup(x, 'sx_ghi'); await luu(x, 'Đã lưu số giao của đợt 2.'); await dem(x, '[data-bo]', 0); await chup(x, 'sx_don');
      await x.click('[data-sang]'); await x.click('dialog .chinh'); await bao(x, 'Đơn đã chuyển sang Đã đóng gói.'); await x.click('[data-sang]'); await bao(x, 'Đơn chưa giao đủ: BN-R220-01 còn 20'); await dem(x, 'dialog', 0);
      await x.click('#thongbao div'); await dem(x, '#thongbao div', 0); /* chạm vào thông báo là tắt */ await x.click('[data-dot="2"] [data-ghi]'); await x.fill('[data-mh="1"]', '320'); await luu(x, 'Đã lưu số giao của đợt 2.'); await x.click('[data-sang]'); await x.click('dialog .chinh'); await bao(x, 'Đơn đã chuyển sang Đã xuất giao.'); await dem(x, '[data-ghi]', 0); await dem(x, '#themdot', 0);
      }, async () => {
      // Kế toán: chỉ xem
      const k = await mo('ketoan'); await tim(k, 'po-thu-001'); await dem(k, '.gh', 1); assert((await k.innerText('main')).includes('PO-THU-001')); for (const y of ['#suapo', '#huydon', '#themdot', '[data-ghi]', '[data-suadot]', '[data-bo]']) await dem(k, y, 0);
      }, async () => {
      // CEO: hủy và khôi phục, chuyển khi khách nhận thiếu, túi PVC
      const c = await mo('ceo'); await tim(c, 'BN-B380'); await c.click('#huydon'); await c.fill('[name=lyDo]', 'Thử hủy'); await luu(c, 'Đã hủy đơn'); await c.click('#khoiphuc'); await c.click('dialog .chinh'); await bao(c, 'Đã khôi phục đơn'); await dem(c, '#huydon', 1);
      await tim(c, 'po-thu-001'); await dem(c, '#huydon', 0); await c.click('[data-sang="Đã đóng gói"]'); await c.click('dialog .chinh'); await bao(c, 'Đơn đã chuyển sang Đã đóng gói.'); await c.click('[data-sang="Đã xuất giao"]'); assert((await c.innerText('dialog')).includes('Khách đồng ý nhận thiếu')); await chup(c, 'ceo_nhanthieu'); await c.click('dialog .chinh'); await bao(c, 'Đơn đã chuyển sang Đã xuất giao.');
      await c.click('nav >> text=Sản phẩm'); await c.click('text=Thêm sản phẩm'); await c.selectOption('[name=Category]', 'PVC'); await c.selectOption('label:has([name=Subcategory]) select', 'Tote bag'); await c.fill('[name="Product Name"]', 'PVC tote bag'); await c.fill('[name=Dimensions]', '30 × 25 cm'); eq(await c.inputValue('[name=SKU]'), 'PV-TB300-01'); await chup(c, 'ceo_pvc'); await c.click('form .chinh'); await bao(c, 'Đã thêm sản phẩm PV-TB300-01.');
      // Chỉ có 4 nhóm hàng; phụ kiện nằm trong Banneton
      await c.click('nav >> text=Sản phẩm'); await c.waitForSelector('[data-l=nhom]'); eq((await c.locator('[data-l=nhom] option').allInnerTexts()).join('|'), 'Mọi nhóm hàng|Banneton|Que khuếch tán|Bát tre|Túi PVC');
      await c.selectOption('[data-l=nhom]', 'PVC'); await dem(c, '#kq li', 1); await c.selectOption('[data-l=nhom]', 'Banneton'); assert(/AC-BS150-01/.test(await c.innerText('#kq')) && /LN-R220-01/.test(await c.innerText('#kq')) && !/PV-/.test(await c.innerText('#kq'))); await chup(c, 'ceo_nhom');
      await c.click('#kq >> text=AC-BS150-01'); await c.waitForSelector('h1:has-text("AC-BS150-01")'); assert(/Nhóm hàng\s+Banneton\s+Loại\s+Accessory/.test(await c.innerText('main')));

      // Báo giá hết hiệu lực: đồng hồ chạy thêm 31 ngày, phiên hết nên đăng nhập lại, dữ liệu vẫn còn
      await c.evaluate(() => { window.__lech = 31 * 864e5; }); await c.click('.toi'); await c.click('#tk1'); await c.waitForSelector('[data-e=ceo]'); await vao(c, 'ceo'); await c.click('nav >> text=Tổng quan'); await c.waitForSelector('main >> text=Báo giá đã hết hiệu lực'); await chup(c, 'ceo_tongquan');
      await c.click('.ds a:has-text("Hết hiệu lực")'); await dem(c, '[data-sang]', 0); assert((await c.innerText('.bao')).includes('không chốt được')); await chup(c, 'ceo_hethan'); await c.click('[data-duyet]'); await c.click('dialog .chinh'); await bao(c, 'Đã duyệt giá'); await dem(c, '[data-sang="Đã chốt"]', 1);
      }].map(f => f()));
      console.log('  đạt ở bề rộng ' + w);
    }));
  } finally { await b.close(); }
  console.log('lỗi:', loi); process.exitCode = loi.length ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
