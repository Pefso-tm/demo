"""Kiểm thử bản thật trong docs/: cài app, đăng nhập Google (giả lập), mất mạng, mở trong Zalo."""
# Cần: pip install playwright, và Chrome. Nếu Chrome nằm chỗ khác, đặt biến môi trường CHROME.
import os,sys,subprocess,shutil,tempfile
GOC=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
MO={'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {'channel':'chrome'}
if hasattr(os,'geteuid') and os.geteuid()==0: MO['args']=['--no-sandbox']
import time,json,base64,urllib.parse as U
from playwright.sync_api import sync_playwright
TAM=tempfile.mkdtemp();shutil.copytree(os.path.join(GOC,'docs'),os.path.join(TAM,'app'))
open(os.path.join(TAM,'app','config.js'),'w').write("window.PEFSO_CAU_HINH={API_URL:'https://script.google.com/macros/s/x/exec',CLIENT_ID:'cid'}")
KHO=open(os.path.join(GOC,'docs','sw.js'),encoding='utf-8').read().split("KHO = '")[1].split("'")[0]
sv=subprocess.Popen([sys.executable,'-m','http.server','8123','-d',TAM],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL);time.sleep(1)
G='http://localhost:8123/app/'
try:
  with sync_playwright() as p:
    b=p.chromium.launch(**MO);c=b.new_context(viewport={'width':375,'height':780});g=c.new_page();log=[]
    g.on('console',lambda m:log.append(m.text));g.on('pageerror',lambda e:log.append(str(e)))
    goi=[]
    def api(r):
        d=json.loads(r.request.post_data);goi.append(d['action'])
        o={'dangNhap':{'ok':True,'data':{'token':'T'*70}}}.get(d['action'],{'ok':False,'ma':'LOI_MAY_CHU','loi':'Máy chủ thử.'})
        r.fulfill(headers={'access-control-allow-origin':'*'},content_type='application/json',body=json.dumps(o))
    c.route('https://script.google.com/**',api)
    q={}
    def gg(r):
        q.update({k:v[0] for k,v in U.parse_qs(U.urlparse(r.request.url).query).items()})
        n=gg.nonce or q['nonce'];t='h.'+base64.urlsafe_b64encode(json.dumps({'nonce':n,'email':'á'}).encode()).decode().rstrip('=')+'.s'
        r.fulfill(status=302,headers={'location':q['redirect_uri']+'#state='+q['state']+'&id_token='+t})
    gg.nonce=''
    c.route('https://accounts.google.com/**',gg)
    g.goto(G);g.wait_for_timeout(2500);assert g.evaluate('!!navigator.serviceWorker.controller');cdp=c.new_cdp_session(g)
    print('lỗi cài app:',cdp.send('Page.getInstallabilityErrors')['installabilityErrors']);m=cdp.send('Page.getAppManifest');print('lỗi manifest:',m['errors'])
    g.click('#gg');g.wait_for_selector('#lai');print('đăng nhập:',goi,q['redirect_uri'],q['response_type'],'| url sạch:',g.url,'| còn khóa tạm:',g.evaluate("localStorage.pefso_dn"))
    g.evaluate("localStorage.clear()");gg.nonce='gia';goi.clear();g.goto(G);g.click('#gg');g.wait_for_selector('.bao');print('nonce giả:',g.inner_text('.bao'),goi)
    g.goto(G+'#id_token=a.b.c&state=x');g.reload();g.wait_for_selector('.bao');print('gắn link lạ:',g.inner_text('.bao'),goi)
    sv.terminate();sv.wait();g.goto(G);g.wait_for_selector('#gg');print('mất mạng vẫn mở:',g.inner_text('h1'),g.evaluate("getComputedStyle(document.querySelector('.vao')).backgroundColor"))
    kho=g.evaluate("caches.open('"+KHO+"').then(c=>c.keys()).then(k=>k.map(x=>x.url))");print('lưu trong máy:',len(kho),[x for x in kho if 'google' in x]);print([x for x in log if 'Failed to load' not in x])
    z=b.new_context(user_agent='Mozilla/5.0 (Linux; Android 14) Zalo android/1',viewport={'width':375,'height':780})
    sv2=subprocess.Popen([sys.executable,'-m','http.server','8123','-d',TAM],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL);time.sleep(1)
    y=z.new_page();y.goto(G);print('Zalo:',y.inner_text('.bao'));sv2.terminate()
finally: sv.terminate()
