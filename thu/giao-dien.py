"""Kiểm thử giao diện trên bản thử: khách, sản phẩm, báo giá, duyệt giá, PDF, nút quay lại; cỡ máy tính và điện thoại."""
# Cần: pip install playwright, và Chrome. Nếu Chrome nằm chỗ khác, đặt biến môi trường CHROME.
import os,sys,subprocess,shutil,tempfile
GOC=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
MO={'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {'channel':'chrome'}
if hasattr(os,'geteuid') and os.geteuid()==0: MO['args']=['--no-sandbox']
subprocess.run([sys.executable,os.path.join(GOC,'thu','dung-ban-thu.py')],check=True)
DEMO=tempfile.mkdtemp();shutil.copy(os.path.join(GOC,'thu','ban-thu.html'),os.path.join(DEMO,'index.html'))
for x in('pdf','phong'): shutil.copytree(os.path.join(GOC,'docs',x),os.path.join(DEMO,x))
URL='file:///'+DEMO.replace(os.sep,'/').lstrip('/')+'/index.html'
O=os.path.join(DEMO,'anh','');os.makedirs(O);print('Ảnh chụp:',O)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(**MO);err=[]
    def mo(w,h,vai,mob):
        c=b.new_context(viewport={'width':w,'height':h},has_touch=mob,is_mobile=mob,accept_downloads=True);g=c.new_page()
        g.on('pageerror',lambda e:err.append(str(e)));g.on('console',lambda m:m.type=='error' and err.append(m.text))
        g.goto(URL);g.wait_for_timeout(200);g.screenshot(path=O+'login_%d.png'%w);g.click('[data-e=%s]'%vai);g.wait_for_selector('main h1');return g
    def H(g): g.wait_for_timeout(80); return g.inner_text('main h1')
    for w,h,mob in((1280,800,False),(375,780,True)):
        g=mo(w,h,'sales',mob)
        def chup(t,full=False):
            x=g.evaluate('document.documentElement.scrollWidth-innerWidth')
            if x>0:print('TRÀN',t,x)
            g.screenshot(path=O+'%s_%d.png'%(t,w),full_page=full)
        def lui(): g.wait_for_timeout(80);g.click('[data-lui]')
        # 2. quay lại
        g.click('nav >> text=Khách hàng');assert g.locator('[data-lui]').count()==0
        g.fill('input[type=search]','example bakes');g.click('.ds a');chup('lui');assert 'Khách hàng' in g.inner_text('[data-lui]')
        g.click('main .ds a >> nth=0');assert H(g).startswith('DBH');assert 'Example Bakes' in g.inner_text('[data-lui]');lui();assert H(g)=='Example Bakes Ltd';lui();assert H(g)=='Khách hàng' and g.input_value('input[type=search]')=='example bakes'
        g.fill('input[type=search]','');g.click('.ds a >> nth=5');
        g.click('text=Cập nhật >> nth=0');assert g.locator('[data-lui]').count()==1;g.fill('[name=Viec_tiep_theo]','x');lui();g.wait_for_selector('dialog[open]');g.click('text=Bỏ và rời trang');assert H(g)=='Test Kitchen Supply';lui();assert H(g)=='Khách hàng'
        g.click('nav >> text=Sản phẩm');g.click('.ds a >> nth=2');lui();assert H(g)=='Sản phẩm'
        # 3. báo giá cho khách mới, sản phẩm mới
        g.click('nav >> text=Đơn hàng');g.click('text=Tạo báo giá');g.click('#khmoi');g.fill('dialog [name=Ten_cong_ty]','Boulangerie Élan Đà Nẵng')
        g.select_option('#dsp2','Banneton');g.fill('dialog [name=Nguoi_lien_he]','Zoë Nguyễn');g.fill('dialog [name=Email]','khach2@example.com');chup('khmoi');g.click('dialog .chinh');g.wait_for_selector('dialog .bao');chup('khtrung');assert 'Dùng KH-0002' in g.inner_text('dialog .bao')
        g.fill('dialog [name=Email]','zoe@example.com');g.click('dialog .chinh');g.wait_for_selector('dialog',state='detached');assert g.get_attribute('#kh','data-ma')=='KH-0009'
        g.click('#spmoi');g.fill('dialog [name="Product Name"]','Round banneton 24')
        g.select_option('dialog label:has([name=Subcategory]) select','Basket');g.select_option('dialog [name=Shape]','Round');g.fill('dialog [name=Dimensions]','Ø24 × H8 cm');g.select_option('dialog label:has([name=Material]) select','Natural rattan');assert g.input_value('dialog [name=SKU]')=='BN-R240-01',g.input_value('dialog [name=SKU]');chup('spmoi')
        g.click('dialog .chinh');g.wait_for_selector('dialog',state='detached');assert g.input_value('[data-c=SKU]')=='BN-R240-01'
        g.fill('[data-c="Số lượng"]','1200');g.fill('[data-c="Đơn giá"]','2.345');g.select_option('[name=Incoterms]','FOB');g.select_option('label:has([name="Nơi giao"]) select','__khac');g.fill('[name="Nơi giao"]','Hai Phong');g.select_option('label:has([name="Điều khoản thanh toán"]) select','__khac');g.fill('[name="Điều khoản thanh toán"]','30% deposit, balance before shipment');g.fill('[name="Phí vận chuyển"]','150');chup('don',True)
        g.click('#ld');g.wait_for_selector('.buoc');assert 'Đơn hàng' in g.inner_text('[data-lui]');chup('luu')
        # 1. PDF
        g.click('text=Báo giá PDF');g.wait_for_selector('.nhap');assert g.locator('#taipdf').count()==0;chup('nhap',True)
        c=mo(w,h,'ceo',mob);c.wait_for_timeout(300);c.screenshot(path=O+'ceo_%d.png'%w,full_page=True);c.click('.noibat .ds a >> nth=0');c.screenshot(path=O+'ceodon_%d.png'%w);c.click('[data-duyet]');c.click('dialog >> text=Duyệt giá >> nth=-1');c.wait_for_selector('text=Đã duyệt giá DBH');assert c.locator('text=Chuyển sang Đã chốt').count()==1;c.click('.toi');c.screenshot(path=O+'tk_%d.png'%w);c.click('#tk2');c.screenshot(path=O+'cai_%d.png'%w);c.click('dialog >> text=Đóng')
        c.click('nav >> text=Sản phẩm');c.click('text=Thêm sản phẩm');c.select_option('[name=Category]','Rattan');c.select_option('label:has([name=Subcategory]) select','Diffuser reeds');c.fill('[name=Dimensions]','Ø3 × 200 mm');assert c.input_value('[name=SKU]')=='RT-DR200-01',c.input_value('[name=SKU]')
        g.click('nav >> text=Đơn hàng');H(g);g.click('.ds a:has-text("Đã duyệt giá")');g.click('text=Báo giá PDF');g.wait_for_selector('#taipdf');chup('bg',True)
        with g.expect_download() as d: g.click('#taipdf')
        f=O+d.value.suggested_filename.replace('.pdf','_%d.pdf'%w);d.value.save_as(f)
        lui();assert H(g).startswith('DBH');lui();assert H(g)=='Đơn hàng'
        g.click('nav >> text=Khách hàng');assert H(g)=='Khách hàng';assert g.inner_text('.dem').startswith('7')
        s=mo(w,h,'sanxuat',mob);s.click('nav >> text=Đơn hàng');s.click('.ds a');assert s.locator('text=Báo giá PDF').count()==0;s.goto(s.url.split('#')[0]);
    # nhiều trang
    g=mo(1280,800,'ceo',False);g.click('.ds a:has-text("Đã duyệt giá")');g.click('text=Báo giá PDF');g.wait_for_selector('.to img')
    g.evaluate("""async()=>{const sp=()=>({'Product Name':'Drawstring baguette bag with a long description to wrap',Dimensions:'66 × 15 cm',Material:'Cotton fabric / beeswax',Unit:'pack'});
      const b=PEFSO_BAO_GIA.noiDung({'Số':'DBH-2026-0099','Ngày':'2026-12-23','Tiền tệ':'VND','Tổng tiền':123456789,'Tỷ lệ đặt cọc (%)':30,'Điều khoản thanh toán':'Dài '.repeat(80)},Array.from({length:45},(_,i)=>({SKU:'AC-SJ1200-02','Số lượng':1000,'Đơn giá':1250000,'Thành tiền':1250000000})),{Ten_cong_ty:'Công ty Thử Nghiệm Ưỡn Ẹo',Email:'a@example.com'},sp,{Ten_cong_ty:'PEFSO COMPANY LIMITED',},{ten:'T',email:'t@e'});
      const f=await PEFSO_BAO_GIA.pdf(b,await new Promise(k=>{const i=new Image();i.onload=()=>k(i);i.src=document.querySelector('.to img').src}));window.F=btoa(String.fromCharCode(...new Uint8Array(await f.arrayBuffer())))}""")
    import base64;open(O+'dai.pdf','wb').write(base64.b64decode(g.evaluate('F')))
    print('lỗi:',err)
    sys.exit(1 if err else 0)
