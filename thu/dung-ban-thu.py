"""Gộp app + Code.gs + dữ liệu hư cấu thành một trang chạy thử: thu/ban-thu.html"""
import base64,json,os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
R=lambda p:open(p,encoding='utf-8').read()
logo='data:image/png;base64,'+base64.b64encode(open('docs/logo.png','rb').read()).decode()
noi='''
(function(){
  var nay=new Date(Date.now()+252e5).toISOString().slice(0,10),g=taoGoogle(duLieuThu(nay,true),{SHEET_KH:'kh',SHEET_SP:'sp',SHEET_GD:'gd',SHEET_KHSX:'kx',SHEET_NCC:'nc',SHEET_CH:'ch',SHEET_GC:'gc',SHEET_GC_CU:'gcu',SHEET_GIA:'gt',CLIENT_ID:'thu'});
  var api=(function(SpreadsheetApp,PropertiesService,CacheService,LockService,ContentService,UrlFetchApp,Utilities,ScriptApp){%s
  ;return doPost})(g.SpreadsheetApp,g.PropertiesService,g.CacheService,g.LockService,g.ContentService,g.UrlFetchApp,g.Utilities,g.ScriptApp);
  window.PEFSO_MAY_CHU_THU=function(t){return new Promise(function(k){setTimeout(function(){k(api({postData:{contents:t}}).t)},250)})};
  window.PEFSO_TAI_FILE=function(ten,f){
    if(!window.claude||!window.claude.use){var a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=ten;document.body.appendChild(a);a.click();a.remove();return Promise.resolve();}
    return window.claude.use('downloads').then(function(d){if(!d)throw new Error('Trang này chưa cho tải file.');return d.save({filename:ten,data:f}).catch(function(){throw new Error('File chưa được tải. Hãy bấm lại và chọn đồng ý.')})});
  };
  window.PEFSO_DANG_NHAP_THU=function(o,vao){
    o.style.display='grid';o.style.gap='10px';o.innerHTML=[['ceo','CEO'],['sales','Sales'],['sales2','Sales thứ hai'],['ketoan','Kế toán'],['sanxuat','Quản lý sản xuất']].map(function(x){return '<button class="nut" data-e="'+x[0]+'">Vào thử vai '+x[1]+'</button>'}).join('');
    o.parentNode.querySelector('p').textContent='Bản dùng thử với dữ liệu hư cấu. Chọn một vai trò để xem.';
    o.onclick=function(e){var v=e.target.dataset.e;if(v)vao(JSON.stringify({aud:'thu',iss:'accounts.google.com',exp:Date.now()/1000+3600,email_verified:'true',email:v+'@vidu.test'}))};
  };
})();'''%(R('apps-script/Code.gs')+R('apps-script/GiaCong.gs')+R('apps-script/Luong.gs')+R('apps-script/GiaThanh.gs'))
trang='data:image/png;base64,'+base64.b64encode(open('docs/logo-trang.png','rb').read()).decode()
js=R('docs/app.js').replace('src="logo.png"','src="'+logo+'"').replace("LOGO.src = 'logo.png'","LOGO.src = '"+logo+"'").replace('src="logo-trang.png"','src="'+trang+'"')
css=R('docs/style.css')+'\n.bandung{background:#12352e;color:#fff;text-align:center;font-size:13px;padding:5px 12px}'
html='<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PEFSO App (bản dùng thử)</title><meta name="claude:search" content="Bản dùng thử app quản trị PEFSO với dữ liệu hư cấu. Người xem chọn vai trò CEO, Sales, Kế toán hoặc Quản lý sản xuất, rồi thử khách hàng, sản phẩm, báo giá và trạng thái đơn hàng. Web app, CRM, quản lý đơn hàng."><style>'+css+'</style></head><body><div class="bandung">Bản dùng thử, dữ liệu hư cấu. Tải lại trang là về như ban đầu.</div><div id="app"></div><div id="thongbao" role="status" aria-live="polite"></div><script>'+R('thu/gia-lap-google.js')+noi+'</script><script>'+R('docs/bao-gia.js')+R('docs/sacombank.js')+R('docs/sacombank-mau.js')+R('docs/gia-cong.js')+R('docs/cham-cong.js')+R('docs/phieu-luong.js')+R('docs/luong.js')+R('docs/gia-thanh.js')+'</script><script>'+js+'</script></body></html>'
open('thu/ban-thu.html','w',encoding='utf-8').write(html);print(len(html))
