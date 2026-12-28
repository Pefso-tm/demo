"""Tạo mã QR hai cổng và bản in A4 trong docs/cham/. Chỉ chạy lại khi đổi địa chỉ app. Cần reportlab."""
import os,sys
from reportlab.graphics.barcode import qrencoder as q
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','docs','cham'))
GOC='https://pefso-tm.github.io/demo/cham/?c='
def ma(t):
    k=q.QRCode(None,q.QRErrorCorrectLevel.Q); k.addData(t); k.make(); n=k.getModuleCount(); return [[bool(k.isDark(r,c)) for c in range(n)] for r in range(n)]
F=os.environ.get('WINDIR','C:/Windows')+'/Fonts/'
pdfmetrics.registerFont(TTFont('A',F+'arial.ttf')); pdfmetrics.registerFont(TTFont('AB',F+'arialbd.ttf'))
W,H=A4; c=canvas.Canvas('bang-qr.pdf',pagesize=A4,invariant=1); c.setTitle('Pefso: mã QR chấm công')
for cong in (1,2):
    m=ma(GOC+str(cong)); n=len(m)
    d=''.join('M%d %dh1v1h-1z'%(x+4,y+4) for y in range(n) for x in range(n) if m[y][x])
    open('cong-%d.svg'%cong,'w',encoding='utf-8').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h%dv%dH0z"/><path d="%s"/></svg>'%(n+8,n+8,n+8,n+8,d))
    c.setFillColorRGB(.969,.592,.2); c.rect(0,H-150,W,150,stroke=0,fill=1); c.setFillColorRGB(.071,.208,.18)
    c.setFont('AB',44); c.drawCentredString(W/2,H-78,'CHẤM CÔNG'); c.setFont('AB',28); c.drawCentredString(W/2,H-122,'Cổng %d'%cong)
    s=360; o=s/n; x0=(W-s)/2; y0=H-190-s; c.setFillColorRGB(0,0,0)
    for y in range(n):
        for x in range(n):
            if m[y][x]: c.rect(x0+x*o,y0+s-(y+1)*o,o+.15,o+.15,stroke=0,fill=1)
    c.setFillColorRGB(.071,.208,.18); y=y0-52
    for i,t in enumerate(['Mở máy ảnh, quét mã, bấm đường dẫn hiện ra.','Bấm Chấm VÀO khi đến, Chấm RA khi về.','Chờ hiện chữ "Đã ghi giờ" rồi mới đóng.']):
        c.setFont('AB',19); c.drawString(62,y,str(i+1)); c.setFont('A',19); c.drawString(88,y,t); y-=34
    c.setFont('A',14); c.drawString(62,y-10,'Không quét bằng Zalo. Quên chấm thì báo giờ đúng ngay trên trang này.')
    c.drawImage('../logo.png',62,34,width=90,height=34,preserveAspectRatio=True,mask='auto'); c.showPage()
c.save()
# Tự đọc lại: bỏ mặt nạ, ghép các khối, so với địa chỉ gốc.
def docLai(m):
    n=len(m); v=(n-17)//4; fmt=0
    for i in range(6): fmt|=m[8][i]<<(14-i)
    for i,(r,c_) in enumerate([(8,7),(8,8),(7,8)]): fmt|=m[r][c_]<<(8-i)
    for i in range(6): fmt|=m[5-i][8]<<(5-i)
    fmt^=0b101010000010010; mask=(fmt>>10)&7; ec=fmt>>13
    f=[lambda r,c:(r+c)%2==0,lambda r,c:r%2==0,lambda r,c:c%3==0,lambda r,c:(r+c)%3==0,lambda r,c:(r//2+c//3)%2==0,lambda r,c:r*c%2+r*c%3==0,lambda r,c:(r*c%2+r*c%3)%2==0,lambda r,c:((r+c)%2+r*c%3)%2==0][mask]
    al=4*v+10
    def bo(r,c): return (r<9 and c<9) or (r<9 and c>=n-8) or (r>=n-8 and c<9) or r==6 or c==6 or (v>1 and abs(r-al)<=2 and abs(c-al)<=2)
    b=[];c=n-1;len_=1
    while c>0:
        if c==6:c-=1
        for r in (range(n-1,-1,-1) if len_ else range(n)):
            for k in (c,c-1):
                if not bo(r,k): b.append(m[r][k]^f(r,k))
        len_^=1;c-=2
    cw=[int(''.join('01'[x] for x in b[i:i+8]),2) for i in range(0,len(b)//8*8,8)]
    khoi=[x.data_count if hasattr(x,'data_count') else x.dataCount for x in q.QRRSBlock.getRSBlocks(v,{0:0,1:1,2:2,3:3}[ec])]
    ds=[[] for _ in khoi];i=0
    for j in range(max(khoi)):
        for t,k in enumerate(khoi):
            if j<k: ds[t].append(cw[i]);i+=1
    s=''.join(format(x,'08b') for t in ds for x in t); L=int(s[4:12],2); return bytes(int(s[12+8*i:20+8*i],2) for i in range(L)).decode()
for cong in (1,2):
    r=docLai(ma(GOC+str(cong))); print(cong,r); assert r==GOC+str(cong)
