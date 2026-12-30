// Chạy: node thu/cai-dat.js. Kiểm tra hàm caiDat() trên cấu trúc file chưa có các cột và tab của bản 1.3, 1.4, 1.5 và 1.6.
require('./gia-lap-google.js');const fs=require('fs'),path=require('path'),assert=require('assert');
const nay=new Date(Date.now()+252e5).toISOString().slice(0,10),d=duLieuThu(nay),I={kh:'F_KH',sp:'F_SP',gd:'F_GD',kx:'F_KX',nc:'F_NC'};
d.gd={'Don-ban-hang':[d.gd['Don-ban-hang'][0].slice(0,17)],'Don-ban-hang-dong':[d.gd['Don-ban-hang-dong'][0].slice(0,6)]};
d.nc={Nha_cung_cap:[d.nc.Nha_cung_cap[0].slice(0,13),['NCC-0001','Bên cũ (thử)','Mua hàng','','','','','','','','Đang báo giá','','GHI-CHU']]};
const tt={},g=taoGoogle({[I.nc]:d.nc,[I.kh]:d.kh,[I.sp]:d.sp,[I.gd]:d.gd,[I.kx]:d.kx},tt),log=[];Object.assign(tt,{SHEET_KH:I.kh,SHEET_SP:I.sp,SHEET_GD:I.gd,SHEET_KHSX:I.kx,SHEET_NCC:I.nc,CLIENT_ID:'app'});
g.PropertiesService={getScriptProperties:()=>({getProperty:k=>tt[k]||null,setProperty:(k,v)=>{tt[k]=v},setProperties:o=>Object.assign(tt,o),getProperties:()=>({...tt}),deleteProperty:k=>{delete tt[k]}})};
const P=Object.getPrototypeOf(g.F[I.kh][0]),gr=P.getRange;P.getMaxColumns=function(){return this.mc||(this.mc=this.d[0].length)};P.insertColumnAfter=function(c){assert.strictEqual(c,this.mc);this.mc++};
P.getRange=function(r,c,a,b){if(typeof r==='string')return{setDataValidation(){}};if(this.mc&&c+(b||1)-1>this.mc)throw Error('ngoài cột');return gr.call(this,r,c,a,b)};
const tab=t=>{const s=Object.create(P);s.ten=t;s.d=[];s.max=1000;s.luaChon={};s.mc=26;return s};
const mo=id=>{const s=g.F[id];return{getSheets:()=>s,getSheetByName:t=>s.find(x=>x.ten===t)||null,insertSheet:t=>{const x=tab(t);s.push(x);return x},getId:()=>id,getUrl:()=>'u/'+id,getSpreadsheetTimeZone:()=>'Etc/GMT'}};
const lc=(f,t,cot,ds)=>{const s=g.F[f].find(x=>x.ten===t),j=s.d[0].indexOf(cot)+1;if(ds)s.luaChon[j]=ds;return s.luaChon[j]};
lc(I.sp,'Product Master','Category',['Banneton','Rattan','Bamboo']);lc(I.sp,'Product Master','Status',['Draft','Active']);lc(I.kh,'KH_theo_dong_hang','Dong_san_pham',['Banneton','Que mây','Tre','Khác']);
g.SpreadsheetApp={DataValidationCriteria:{VALUE_IN_LIST:'DS'},flush(){},openById:id=>{assert(g.F[id],id);return mo(id)},create:t=>{g.F.moi=[tab('Sheet1')];return mo('moi')},newDataValidation:()=>{const o={requireValueInList:()=>o,setAllowInvalid:()=>o,build:()=>1};return o}};
g.Session={getEffectiveUser:()=>({getEmail:()=>'ceo@vidu.test'})};
const ten=Object.keys(g).filter(k=>k!=='F'&&k!=='cache');
const m=new Function(...ten,'console',fs.readFileSync(path.join(__dirname,'../apps-script/Code.gs'),'utf8')+';return {caiDat,doPost}')(...ten.map(k=>g[k]),{log:x=>log.push(x),error:x=>log.push('LỖI '+x)});
m.caiDat();m.caiDat();console.log(log.join('\n'));
const h=g.F[I.gd][0].d[0];assert.strictEqual(h.length,31);assert.deepStrictEqual(h.slice(17),['Hiệu lực (ngày)','Duyệt giá','Ngày duyệt','PO khách','Ngày hủy','Người hủy','Lý do hủy','Cách thu còn lại','Hạn đặt cọc','Hạn thu còn lại','Ngày xuất giao','Cho sản xuất khi chưa đủ cọc','Cho giao khi chưa trả đủ','Cho thu thiếu']);
assert.deepStrictEqual(g.F[I.gd].map(s=>s.ten),['Don-ban-hang','Don-ban-hang-dong','Thu-tien','De-nghi-chi','De-nghi-chi-don','Chi-tien','Chi-co-dinh','Chung-tu']);assert.strictEqual(g.F[I.gd][1].d[0][6],'Lý do giá thấp');assert.strictEqual(g.F[I.gd][1].d[0].length,7);assert.strictEqual(g.F[I.gd][2].d.length,1);assert.strictEqual(g.F[I.gd][2].d[0][0],'Số phiếu');
assert.deepStrictEqual(g.F[I.nc].map(s=>s.ten),['Nha_cung_cap','Tai_khoan_NCC']);assert.deepStrictEqual(g.F[I.nc][0].d[0].slice(13),['Duyet','Nguoi_them','Nguoi_duyet','Ngay_duyet','Ly_do_tra']);assert.strictEqual(g.F[I.nc][0].d[1][12],'GHI-CHU');assert.strictEqual(Object.values(g.FILE).filter(x=>x.name==='CHUNG_TU').length,1);
// chạy hai lần vẫn chỉ thêm một lần; danh sách của cột khác giữ nguyên
assert.deepStrictEqual(lc(I.sp,'Product Master','Category'),['Banneton','Rattan','Bamboo','PVC']);assert.deepStrictEqual(lc(I.kh,'KH_theo_dong_hang','Dong_san_pham'),['Banneton','Que mây','Tre','Khác','Túi PVC']);assert.deepStrictEqual(lc(I.sp,'Product Master','Status'),['Draft','Active']);
assert.strictEqual(g.F.moi.length,3);
const goi=y=>JSON.parse(m.doPost({postData:{contents:JSON.stringify(y)}}).t),r=goi({action:'dangNhap',credential:JSON.stringify({aud:tt.CLIENT_ID,iss:'https://accounts.google.com',exp:Date.now()/1000+99,email_verified:'true',email:'ceo@vidu.test'})});assert(r.ok,r.loi);
const q=(a,x)=>{const k=goi({action:a,token:r.data.token,data:x});assert(k.ok,k.loi);return k.data};console.log(q('taiDuLieu').congTy);
let o=q('luuDon',{giaTri:{'Mã KH':'KH-0001','Tiền tệ':'USD'},dong:[{SKU:'BN-R185-01','Số lượng':5,'Đơn giá':2}]}).don;o=q('duyetGia',{ma:o['Số'],v:o._v}).don;console.log(o['Số'],o['Hiệu lực (ngày)'],o['Duyệt giá'],o['Ngày duyệt']);
