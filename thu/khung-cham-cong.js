/* Khung chung cho thu/cham-cong.js, thu/luong.js và thu/gia-thanh.js: máy chủ app và máy chủ chấm công chạy giả, gọi được sang nhau. Dữ liệu hư cấu. */
require('./gia-lap-google.js'); const fs = require('fs'), path = require('path'), assert = require('assert');
const RealDate = Date; let gioThu = null; class Ngay extends RealDate { constructor(...a) { if (a.length) super(...a); else super(Ngay.now()); } static now() { return gioThu === null ? RealDate.now() : gioThu; } } global.Date = Ngay;
const dat = s => { gioThu = RealDate.parse(s.replace(' ', 'T') + ':00+07:00'); };
const moFile = (k, id, them) => { const f = k.F[id]; if (!f) throw Error('mở'); return { getId: () => id, getUrl: () => 'u', setSpreadsheetTimeZone() {}, getSheets: () => f.slice(), getSheetByName: t => f.find(s => s.ten === t) || null, insertSheet: t => { const s = them(t); f.push(s); return s; }, deleteSheet: s => f.splice(f.indexOf(s), 1) }; };
function mayChu() {
  const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8'), nhatKy = [], con = { error: x => nhatKy.push(String(x)), log() {} };
  const g = taoGoogle(duLieuThu('2026-12-28', true), { SHEET_KH: 'kh', SHEET_SP: 'sp', SHEET_GD: 'gd', SHEET_KHSX: 'kx', SHEET_NCC: 'nc', SHEET_CH: 'ch', SHEET_GC: 'gc', SHEET_GC_CU: 'gcu', CLIENT_ID: 'app' }), ten = Object.keys(g).filter(k => /[A-Z]\w+(App|Service|ities)$/.test(k));
  const P = Object.getPrototypeOf(g.F.gc[0]); let mang = true;
  const them = t => { const s = Object.create(P); Object.assign(s, { ten: t, d: [], max: 1000, cam: [], luaChon: {} }); s.getLastColumn = function () { return (this.d[0] || []).length; }; const cu = s.getRange; s.getRange = function (...a) { const r = cu.apply(this, a), sv = r.setValues; r.setValues = v => { sv.call(r, v); return r; }; r.setFontWeight = () => r; return r; }; return s; };
  const moLuong = g.SpreadsheetApp.openById, urlCu = g.UrlFetchApp.fetch; g.SpreadsheetApp.openById = id => id === 'lu' || id === 'gt' ? moFile(g, id, them) : moLuong(id); g.SpreadsheetApp.create = t => { const id = t === 'Pefso_Gia-thanh' ? 'gt' : 'lu'; g.F[id] = [them('Trang tính1')]; return moFile(g, id, them); }; g.F.lu = [];
  g.UrlFetchApp.fetch = (u, o) => { if (!/^https:\/\/script\.google\.com\//.test(u)) return urlCu(u, o); const t = mang ? m.doPost({ postData: { contents: o.payload } }).t : '<html>'; return { getResponseCode: () => 200, getContentText: () => t }; };
  const A = new Function(...ten, 'console', R('apps-script/Code.gs') + '\n' + R('apps-script/GiaCong.gs') + '\n' + R('apps-script/Luong.gs') + '\n' + R('apps-script/GiaThanh.gs') + ';return { doPost, caiDatLuong, caiDatGiaThanh, gtDon, gtTronLen, luThueLuyTien, luCongChuan }')(...ten.map(k => g[k]), con), app = A.doPost;
  const goiApp = y => JSON.parse(app({ postData: { contents: JSON.stringify(y) } }).t);
  const tt = {}, k = taoGoogle({}, tt); let taoFile = 0;
  const mo = id => moFile(k, id, them);
  k.SpreadsheetApp = { flush() {}, openById: mo, create: () => { taoFile++; k.F.cc = [them('Trang tính1')]; return mo('cc'); } };
  k.UrlFetchApp = { fetch: (u, o) => { assert(/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)); if (!mang) return { getResponseCode: () => 500, getContentText: () => '<html>' }; const t = o.payload ? app({ postData: { contents: o.payload } }).t : '{"ok":true}'; return { getResponseCode: () => 200, getContentText: () => t }; } };
  const tenK = ['SpreadsheetApp', 'PropertiesService', 'CacheService', 'LockService', 'ContentService', 'UrlFetchApp', 'Utilities'], m = new Function(...tenK, 'console', R('cham-cong/ChamCong.gs') + ';return { doPost, caiDatChamCong }')(...tenK.map(x => k[x]), con);
  const goi = y => JSON.parse(m.doPost({ postData: { contents: JSON.stringify(y) } }).t);
  const vao = e => { const r = goiApp({ action: 'dangNhap', credential: JSON.stringify({ aud: 'app', iss: 'https://accounts.google.com', exp: Date.now() / 1000 + 999, email_verified: 'true', email: e }) }); assert(r.ok, r.loi); return r.data.token; };
  return { A, g, goi, goiApp, vao, m, k, nhatKy, tab: t => k.F.cc.find(s => s.ten === t).d, cat: v => { mang = v; }, soFile: () => taoFile };
}
module.exports = { mayChu, dat, RealDate, thoiGianThat: () => { gioThu = null; }, layGio: () => gioThu, datGio: v => { gioThu = v; } };
