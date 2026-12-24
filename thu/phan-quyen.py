"""Kiểm thử giao diện: phân quyền và xem thử vai trò."""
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
    for w,h,mob in((1280,800,False),(375,780,True)):
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=mob,has_touch=mob);g=c.new_page();g.on('pageerror',lambda e:err.append(str(e)))
        def chup(t):
            x=g.evaluate('document.documentElement.scrollWidth-innerWidth')
            if x>0:print('TRÀN',t,x)
            g.screenshot(path=O+f'{t}_{w}.png')
        g.goto(URL);g.click('[data-e=ceo]');g.click('nav >> text=Phân quyền');g.wait_for_selector('[data-nv]');g.wait_for_timeout(200);chup('quyen')
        g.click('#themnv');g.fill('[name=email]','lan@vidu.test');g.fill('[name=ten]','Lan');g.select_option('[name=vaiTro]','KETOAN');chup('them');g.click('dialog .chinh');g.wait_for_selector('#dsnv >> text=lan@vidu.test')
        g.click('[data-nv="0"]');assert g.is_disabled('[name=vaiTro]');g.fill('[name=ten]','Tony');g.click('dialog .chinh');g.wait_for_selector('#dsnv >> text=Tony')
        g.click('[data-nv="6"]');g.select_option('[name=trangThai]','Ngừng');g.click('dialog .chinh');g.wait_for_selector('text=Kế toán, đã ngừng')
        g.click('[data-thu=SANXUAT]');g.wait_for_selector('.thuvai');g.wait_for_selector('h1:has-text("Tổng quan")');chup('thu');t=g.inner_text('body');assert 'USD' not in t and 'Phân quyền' not in t
        g.click('#vethat');g.wait_for_selector('#themnv');assert g.locator('.thuvai').count()==0
        g.click('[data-thu1="sales@vidu.test"]');g.wait_for_selector('.thuvai');g.click('text=Tạo báo giá');g.click('#kh');g.click('.hopchon [data-v]');g.click('#vethat');g.wait_for_selector('dialog >> text=Bỏ và đổi vai');g.click('dialog >> text=Bỏ và đổi vai');g.wait_for_selector('#themnv')
        g.click('.toi');chup('tk')
    print('lỗi',err)
    sys.exit(1 if err else 0)
