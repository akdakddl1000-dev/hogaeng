// 가짜 Apps Script (브라우저 안) — Code.gs를 그대로 돌림
(function(){
function pad(n){return String(n).padStart(2,'0')}
window.Utilities={formatDate:function(d,tz,f){return f.replace('yyyy',d.getFullYear()).replace('yy',String(d.getFullYear()).slice(2)).replace('MM',pad(d.getMonth()+1)).replace('dd',pad(d.getDate())).replace('HH',pad(d.getHours())).replace('mm',pad(d.getMinutes())).replace('ss',pad(d.getSeconds()))}};
window.LockService={getScriptLock:function(){return{waitLock:function(){},releaseLock:function(){}}}};
function Sheet(name,rows){this.name=name;this.d=rows||[]}
Sheet.prototype={getLastRow:function(){return this.d.length},getLastColumn:function(){return Math.max.apply(null,[0].concat(this.d.map(r=>r.length)))},getMaxRows:function(){return 1000},
 setFrozenRows:function(){},appendRow:function(r){this.d.push(r.slice())},deleteRow:function(i){this.d.splice(i-1,1)},
 getRange:function(r,c,nr,nc){var s=this;nr=nr||1;nc=nc||1;var R={getValues:function(){var o=[];for(var i=0;i<nr;i++){var row=s.d[r-1+i]||[];var x=[];for(var j=0;j<nc;j++)x.push(row[c-1+j]===undefined?'':row[c-1+j]);o.push(x)}return o},
  setValues:function(v){for(var i=0;i<v.length;i++){while(s.d.length<r+i)s.d.push([]);for(var j=0;j<v[i].length;j++)s.d[r-1+i][c-1+j]=v[i][j]}return R},setNumberFormat:function(){return R},setFontWeight:function(){return R},setBackground:function(){return R}};return R}};
var today=Utilities.formatDate(new Date(),'','yyyy-MM-dd HH:mm');
var SH={'문진표':new Sheet('문진표',[['타임스탬프','성함','휴대폰 번호','지금 통신사','한 달 휴대폰 요금','데이터 사용','오늘 상담','개인정보 동의','혜택 안내 동의'],[today,'시험손님','010-1234-5678','KT','7만원대','보통','휴대폰','동의','동의']])};
window.__SH=SH;
var ss={getSheetByName:function(n){return SH[n]||null},insertSheet:function(n){return SH[n]=new Sheet(n,[])}};
window.SpreadsheetApp={openById:function(){return ss}};
window.HtmlService={};var PR={};window.PropertiesService={getScriptProperties:function(){return{getProperty:function(k){return PR[k]||null},setProperty:function(k,v){PR[k]=v}}}};
window.__boot=function(code){(0,eval)(code);
 window.google={script:{run:(function mk(ok,no){var o={withSuccessHandler:function(f){return mk(f,no)},withFailureHandler:function(f){return mk(ok,f)}};
  ['homeData','search','findByPhone','getFamily','personSeed','saveFamily','saveConsult','deleteConsult'].forEach(function(fn){o[fn]=function(){var a=JSON.parse(JSON.stringify([].slice.call(arguments)));setTimeout(function(){try{var r=window[fn].apply(null,a);ok&&ok(JSON.parse(JSON.stringify(r===undefined?null:r)))}catch(e){console.error(e);no&&no(e)}},10)}});return o})()}};
};
})();
