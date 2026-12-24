/* Kiểm thử giao diện bản 1.5: tiền thu, chặn sản xuất khi chưa đủ cọc, chặn giao khi khách trong nước chưa trả đủ, CEO duyệt ngoại lệ.
   Chạy: node thu/tien-thu.js. Cần Node có playwright, Chrome và Python. Nếu nằm chỗ khác, đặt biến môi trường PLAYWRIGHT, CHROME, PYTHON. */
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), { execFileSync } = require('child_process');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), [path.join(__dirname, 'dung-ban-thu.py')], { stdio: 'inherit' });
const URL_ = 'file:///' + path.join(__dirname, 'ban-thu.html').replace(/\\/g, '/').replace(/^\//, ''), O = (process.env.ANH || fs.mkdtempSync(path.join(os.tmpdir(), 'pefso-anh-'))) + path.sep; console.log('Ảnh chụp:', O);
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: ['--lang=vi-VN'] }), loi = [];
  try {
    await Promise.all([[1280, 800, false], [375, 780, true]].map(async ([w, h, mob]) => {
      const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, locale: 'vi-VN' }), g = await c.newPage(); g.setDefaultTimeout(8000);
      g.on('pageerror', e => loi.push(String(e))); g.on('console', m => m.type() === 'error' && !/ERR_FILE_NOT_FOUND/.test(m.text()) && loi.push(m.text()));
      const chu = s => g.innerText(s || 'main'), dem = async (s, n) => assert.strictEqual(await g.locator(s).count(), n, w + ' ' + s), bao = t => g.waitForSelector(`#thongbao >> text=${t}`);
      const chup = async t => { const x = await g.evaluate('document.documentElement.scrollWidth-innerWidth'); if (x > 0) loi.push(`TRÀN NGANG ${t} ${w}: ${x}`); await g.evaluate(() => { document.querySelector('#thongbao').innerHTML = ''; }); await g.screenshot({ path: `${O}${t}_${w}.png`, fullPage: !(await g.locator('dialog[open]').count()) }); };
      const vai = async v => { if (await g.locator('.toi').count()) { await g.click('.toi'); await g.click('#tk3'); } await g.click(`[data-e=${v}]`); await g.waitForSelector('main h1'); }; // cùng một trang nên dữ liệu còn nguyên
      const mo = async so => { await g.evaluate(s => { location.hash = '#/don/DBH-' + new Date().getFullYear() + '-000' + s; }, so); await g.waitForSelector(`main h1:has-text("-000${so}")`); };
      const luu = async t => { await g.click('dialog .chinh'); await g.waitForSelector('dialog', { state: 'detached' }).catch(async e => { throw new Error(await chu('dialog') + '\n' + e.stack); }); await bao(t); };
      const sang = async s => { await g.click(`[data-sang="${s}"]`); await g.click('dialog .chinh'); await bao('Đơn đã chuyển sang ' + s); };
      await g.goto(URL_);

      // Sản xuất: đơn chưa cọc thì không có nút, không thấy tiền, không vào được trang Tiền thu
      await vai('sanxuat'); await dem('.tienthu', 0); await mo(4); await dem('[data-sang]', 0); assert((await chu('.chan')).includes('Chưa nhận đủ tiền đặt cọc')); await dem('.thu', 0); await dem('[data-ngoaile]', 0); assert(!/USD|VND|PT-/.test(await chu())); await chup('sx_chuacoc');
      await g.evaluate(() => { location.hash = '#/thu/don'; }); await g.waitForSelector('main h1:has-text("Chào")').catch(() => {}); assert(!/Còn phải thu|USD/.test(await chu()));
      // Sales: xem được, không ghi được
      await vai('sales'); await mo(4); await dem('.thu', 1); for (const x of ['#ghithu', '#hanthu', '[data-huythu]', '[data-ngoaile]']) await dem(x, 0);
      // Kế toán: ghi tiền cọc, đơn đi tiếp được; ghi thừa thì hỏi lại; hủy phiếu ghi nhầm
      await vai('ketoan'); await dem('.tienthu', 2); /* tiền thu và tiền chi */ await chup('kt_tongquan'); await g.click('text=Xem từng khoản phải thu'); await g.waitForSelector('main h1:has-text("Tiền thu")'); assert(/đặt cọc/.test(await chu()) && /Tiền về gần đây/.test(await chu())); await chup('kt_tienthu');
      await mo(4); await dem('[data-ngoaile]', 0); await g.click('#ghithu'); const goiY = Number(await g.inputValue('[name=soTien]')); assert(goiY > 0); await g.fill('[name=phi]', '15'); await g.fill('[name=soTien]', String(goiY - 15)); await g.fill('[name=tyGia]', '25000'); await g.fill('[name=chungTu]', '<b>CT'); assert((await chu('#tinhthu')).includes('Đơn còn thiếu')); await chup('kt_ghithu'); await luu('Đã ghi tiền về'); await dem('.chan', 0); assert((await chu('.thu')).includes('Đã đủ') && (await chu('.thu')).includes('<b>CT')); await chup('kt_don');
      await g.click('#ghithu'); await g.fill('[name=soTien]', '999999'); await g.fill('[name=tyGia]', '25000'); await g.click('dialog .chinh'); await g.click('text=Vẫn ghi >> nth=-1'); await bao('Đã ghi tiền về'); assert((await chu('.thu')).includes('Khách trả thừa'));
      await g.locator('[data-huythu]').last().click(); await g.fill('[name=lyDo]', 'Ghi nhầm số'); await luu('Đã hủy phiếu'); assert((await chu('.thu')).includes('Ghi nhầm số')); await g.click('#hanthu'); await g.fill('[name=hanCon]', '2030-05-06'); await luu('Đã lưu hạn thu.'); assert((await chu('.thu')).includes('06/05/2030'));
      await vai('sanxuat'); await mo(4); await dem('.chan', 0); await sang('Đang sản xuất');
      // Khách trong nước: Sales lập báo giá, CEO chốt và duyệt ngoại lệ, sản xuất bị chặn giao tới khi CEO duyệt
      await vai('ceo'); await chup('ceo_tongquan'); await g.click('nav >> text=Khách hàng'); await g.click('text=Thêm khách'); await g.fill('[name=Ten_cong_ty]', 'Tiệm bánh thử nghiệm'); await g.selectOption('label:has([name=Thi_truong]) select', 'Việt Nam'); await g.selectOption('#dsp', { index: 1 }); await g.click('form .chinh'); await bao('Đã thêm');
      const ma = await g.evaluate(async () => { const t = localStorage.getItem('pefso_phien'), goi = (action, data) => PEFSO_MAY_CHU_THU(JSON.stringify({ action, token: t, data })).then(JSON.parse), d = (await goi('taiDuLieu')).data, k = d.khach.find(x => x.Ten_cong_ty === 'Tiệm bánh thử nghiệm'); const r = await goi('luuDon', { giaTri: { 'Mã KH': k.Ma_KH, 'Ngày đặt': d.homNay, 'Tiền tệ': 'VND', 'Tỷ lệ đặt cọc (%)': 50 }, dong: [{ SKU: 'BN-R185-01', 'Số lượng': 10, 'Đơn giá': 90000 }] }); return r.data.don['Số']; });
      await vai('ceo'); await mo(ma.slice(-1)); assert((await chu()).includes('Trước khi giao')); await g.click('[data-duyet]'); await g.click('dialog .chinh'); await bao('Đã duyệt giá'); await sang('Đã chốt'); await dem('.chan', 2); await dem('[data-sang="Đang sản xuất"]', 0); await chup('ceo_ngoaile_truoc');
      await g.click('[data-ngoaile=sx]'); await g.click('dialog .chinh'); await dem('dialog[open]', 1); await g.fill('[name=lyDo]', 'Khách quen, hẹn trả sau'); await chup('ceo_ngoaile'); await luu('Đã duyệt ngoại lệ.'); await sang('Đang sản xuất');
      await vai('sanxuat'); await mo(ma.slice(-1)); await sang('Đã đóng gói'); await dem('[data-sang]', 0); await g.click('#themdot'); await g.fill('[name=ngay]', '2030-01-15'); await g.fill('[data-mh="1"]', '10'); await luu('Đã lưu đợt 1.'); await dem('[data-ghi]', 0); assert(!/VND/.test(await chu())); await chup('sx_changiao');
      await vai('ceo'); await mo(ma.slice(-1)); await g.click('[data-ngoaile=giao]'); await g.fill('[name=lyDo]', 'CEO cho giao trước'); await luu('Đã duyệt ngoại lệ.'); await dem('[data-ghi]', 1); assert((await chu('.thu')).includes('CEO cho giao trước'));
      // Hủy đơn đã nhận tiền: hiện số khách đã trả
      await mo(4); await g.click('#huydon'); assert((await chu('dialog')).includes('Khách đã trả')); await g.fill('[name=lyDo]', 'Hoàn cọc cho khách'); await chup('ceo_huy'); await luu('Đã hủy đơn'); await dem('.thu', 1); await dem('#ghithu', 0);
      await g.click('nav >> text=Đơn hàng'); await g.click('text=Tạo báo giá'); await g.waitForSelector('[name="Cách thu còn lại"]'); await chup('ceo_baogia');
      console.log('  đạt ở bề rộng ' + w);
    }));
  } finally { await b.close(); }
  console.log('lỗi:', loi); process.exitCode = loi.length ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
