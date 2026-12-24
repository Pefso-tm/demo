/* Kiểm thử giao diện bản 1.5.1: chọn khách, sản phẩm từ danh sách khi làm báo giá; phân khách cho nhiều Sales.
   Chạy: node thu/phan-khach.js. Cần Node có playwright, Chrome và Python. Nếu nằm chỗ khác, đặt biến môi trường PLAYWRIGHT, CHROME, PYTHON. */
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), { execFileSync } = require('child_process'), eq = assert.strictEqual;
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), [path.join(__dirname, 'dung-ban-thu.py')], { stdio: 'inherit' });
const URL_ = 'file:///' + path.join(__dirname, 'ban-thu.html').replace(/\\/g, '/').replace(/^\//, ''), O = (process.env.ANH || fs.mkdtempSync(path.join(os.tmpdir(), 'pefso-anh-'))) + path.sep; console.log('Ảnh chụp:', O);
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: ['--lang=vi-VN'] }), loi = [];
  try {
    await Promise.all([[1280, 800, false], [375, 780, true]].map(async ([w, h, mob]) => {
      const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, locale: 'vi-VN' }), g = await c.newPage(); g.setDefaultTimeout(8000);
      g.on('pageerror', e => loi.push(String(e))); g.on('console', m => m.type() === 'error' && !/ERR_FILE_NOT_FOUND/.test(m.text()) && loi.push(m.text()));
      const chu = s => g.innerText(s || 'main'), dem = async (s, n) => { for (let i = 0; i < 30 && await g.locator(s).count() !== n; i++) await g.waitForTimeout(100); eq(await g.locator(s).count(), n, w + ' ' + s); }, bao = async t => { await g.waitForSelector(`#thongbao >> text=${t}`); await g.evaluate(() => { document.querySelector('#thongbao').innerHTML = ''; }); }, sel = n => `label:has([name="${n}"]) select`;
      const chup = async t => { const x = await g.evaluate('document.documentElement.scrollWidth-innerWidth'); if (x > 0) loi.push(`TRÀN NGANG ${t} ${w}: ${x}`); await g.evaluate(() => { document.querySelector('#thongbao').innerHTML = ''; }); await g.screenshot({ path: `${O}${t}_${w}.png`, fullPage: !(await g.locator('dialog[open]').count()) }); };
      const vai = async v => { if (await g.locator('.toi').count()) { await g.click('.toi'); await g.click('#tk3'); } await g.click(`[data-e=${v}]`); await g.waitForSelector('main h1'); };
      await g.goto(URL_);

      // Sales: chọn khách, chọn nhiều sản phẩm một lần, chọn điều khoản thì tự điền cọc và lúc thu
      await vai('sales'); await g.click('text=Tạo báo giá'); await g.click('#ld'); await bao('Hãy chọn khách hàng.');
      await g.click('#kh'); await g.waitForSelector('.hopchon'); assert(!/Atelier Exemple|Sample Garden/.test(await chu('.hopchon'))); await chup('chonkhach'); await g.fill('.hopchon input[type=search]', 'anh example'); await dem('.hopchon [data-v]', 1); await g.click('.hopchon [data-v]'); await dem('dialog', 0); assert((await chu('#kh')).includes('Example Bakes Ltd'));
      await g.click('#ld'); await bao('Đơn cần ít nhất một sản phẩm.'); await g.click('#themdong'); assert(await g.isDisabled('.hopchon .chinh')); await g.selectOption('.hopchon select', 'PVC'); assert((await chu('.hopchon')).includes('Không tìm thấy')); await g.selectOption('.hopchon select', 'Banneton');
      await g.click('.hopchon .tich:has-text("BN-R185-01")'); await g.fill('.hopchon input[type=search]', 'liner'); await g.click('.hopchon .tich:has-text("LN-R220-01")'); await g.fill('.hopchon input[type=search]', ''); await dem('.hopchon input:checked', 2); await chup('chonsp'); await g.click('text=Thêm 2 mục đã chọn'); await dem('.dongdon', 2);
      await g.locator('.dongdon .ochon').last().click(); await g.click('.hopchon [data-v="AC-BS150-01"]'); assert((await g.locator('.dongdon').last().innerText()).includes('Bench scraper')); await g.click('.dongdon >> nth=1 >> .xoa'); await dem('.dongdon', 1); await g.fill('[data-c="Số lượng"]', '100'); await g.fill('[data-c="Đơn giá"]', '2.5');
      await g.selectOption(sel('Điều khoản thanh toán'), '50% deposit, 50% balance before delivery'); eq(await g.inputValue('[name="Tỷ lệ đặt cọc (%)"]'), '50'); eq(await g.inputValue('[name="Cách thu còn lại"]'), 'Trước khi giao'); await g.selectOption(sel('Điều khoản thanh toán'), '30% deposit, 70% balance when goods are on board'); eq(await g.inputValue('[name="Cách thu còn lại"]'), 'Khi hàng lên tàu');
      await g.selectOption(sel('Nơi giao'), '__khac'); await g.fill('[name="Nơi giao"]', 'Da Nang port'); await chup('baogia'); await g.click('#ld'); await bao('Đã lưu DBH-'); assert(/Da Nang port/.test(await chu()) && /250,00 USD/.test(await chu()) && /30% deposit/.test(await chu()));
      await g.click('text=Sửa >> nth=0'); await g.waitForSelector('#kh'); assert((await chu('#kh')).includes('KH-0002')); eq(await g.inputValue(sel('Nơi giao')), 'Da Nang port'); await g.click('#ld'); await bao('Đã lưu DBH-');
      // Khách của Sales: chọn sản phẩm quan tâm từ danh mục, không đổi được người phụ trách, không thấy khách người khác
      await g.click('nav >> text=Khách hàng'); await dem('text=Phân khách', 0); await g.click('text=Example Bakes'); await g.click('[data-suadong=Banneton]'); await g.click('#chonsp'); await g.click('.hopchon .tich >> nth=0'); await g.click('.hopchon .chinh'); eq(await g.inputValue('[name=San_pham]'), 'BN-R185-01'); await g.click('form .chinh'); await bao('Đã lưu.'); await g.click('text=Sửa >> nth=0'); await dem('[name=Nguoi_phu_trach]', 0); await g.evaluate(() => { location.hash = '#/khach/KH-0007'; }); await g.waitForSelector('text=Không tìm thấy');
      await vai('sales2'); await g.click('nav >> text=Khách hàng'); await dem('#kq li', 1); await g.click('nav >> text=Đơn hàng'); assert(!/DBH-/.test(await chu()));
      // CEO: phân khách hàng loạt, xem thử đúng một Sales
      await vai('ceo'); await g.click('nav >> text=Khách hàng'); await g.click('text=Phân khách'); await g.waitForSelector('#pds li'); assert((await chu()).includes('Còn 1 khách chưa giao')); await g.click('#pgiao'); await bao('Hãy chọn ít nhất một khách.'); await g.selectOption('#pcu', 'sales@vidu.test'); await g.click('.tatca'); assert((await chu('#psl')).includes('Đã chọn 6')); await g.selectOption('#pcu', ''); assert((await chu('#psl')).includes('Đã chọn 0')); await g.selectOption('#pcu', '*'); await g.click('#pds .tich:has-text("KH-0002")'); await g.click('#pds .tich:has-text("KH-0006")'); await g.selectOption('#pnhan', 'sales2@vidu.test'); await chup('phankhach'); await g.click('#pgiao'); await g.click('dialog .chinh'); await bao('Đã giao 2 khách cho Sales hai (thử).');
      await g.click('nav >> text=Phân quyền'); await g.click('[data-thu1="sales2@vidu.test"]'); await g.waitForSelector('.thuvai'); assert((await chu('.thuvai')).includes('Sales hai')); await g.click('nav >> text=Khách hàng'); await dem('#kq li', 3); await g.click('#vethat'); await g.waitForSelector('[data-thu1]'); await dem('[data-thu=SALES]', 0); await chup('quyen');
      await vai('sales'); await g.click('nav >> text=Khách hàng'); assert(!/Example Bakes/.test(await chu())); await g.click('nav >> text=Đơn hàng'); assert(!/Example Bakes/.test(await chu()));
      console.log('  đạt ở bề rộng ' + w);
    }));
  } finally { await b.close(); }
  console.log('lỗi:', loi); process.exitCode = loi.length ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
