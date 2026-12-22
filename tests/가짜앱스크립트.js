// 검사용 가짜 Google Apps Script — 시트·속성·캐시·잠금·외부 호출·캘린더를 흉내 냅니다.
// 운영 CRM 코드(패치 적용본) + crm/참셈문진.gs 를 node에서 그대로 돌려 「접수 → 목록 → 확정 → 밤 정리」를 확인합니다.
'use strict';
const pad = n => String(n).padStart(2, '0');
function 날짜글(d, fmt) {
  const t = { yyyy: d.getFullYear(), yy: String(d.getFullYear()).slice(2), MM: pad(d.getMonth() + 1), M: d.getMonth() + 1, dd: pad(d.getDate()), d: d.getDate(), HH: pad(d.getHours()), mm: pad(d.getMinutes()), ss: pad(d.getSeconds()) };
  return fmt.replace(/yyyy|yy|MM|M|dd|d|HH|mm|ss/g, k => t[k]);
}
class 범위 {
  constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
  getDisplayValues() { return this.getValues().map(r => r.map(x => x instanceof Date ? 날짜글(x, 'yyyy-MM-dd HH:mm') : String(x == null ? '' : x))); }
  getValues() { const o = []; for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) row.push(this.sh.칸(this.r + i, this.c + j)); o.push(row); } return o; }
  setValues(v) { v.forEach((row, i) => row.forEach((x, j) => this.sh.쓰기(this.r + i, this.c + j, x))); return this; }
  setValue(x) { this.sh.쓰기(this.r, this.c, x); return this; }
  clearContent() { for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) this.sh.쓰기(this.r + i, this.c + j, ''); return this; }
}
['setNumberFormat', 'setBackground', 'setBackgrounds', 'setDataValidation', 'setFontWeight', 'setFontColor'].forEach(m => 범위.prototype[m] = function () { return this; });
class 시트 {
  constructor(ss, name, id) { this.ss = ss; this.name = name; this.id = id; this.행 = []; }
  칸(r, c) { return (this.행[r - 1] || [])[c - 1] ?? ''; }
  쓰기(r, c, x) { while (this.행.length < r) this.행.push([]); this.행[r - 1][c - 1] = x; }
  getLastRow() { for (let i = this.행.length; i > 0; i--) if ((this.행[i - 1] || []).some(x => x !== '' && x != null)) return i; return 0; }
  getRange(r, c, nr, nc) { return new 범위(this, r, c, nr || 1, nc || 1); }
  getLastColumn() { return Math.max(0, ...this.행.map(r => { let n = r.length; while (n > 0 && (r[n - 1] === '' || r[n - 1] == null)) n--; return n; })); }
  deleteRow(r) { this.행.splice(r - 1, 1); }
  appendRow(v) { const r = this.getLastRow() + 1; v.forEach((x, j) => this.쓰기(r, j + 1, x)); }
  getName() { return this.name; } setName(n) { this.name = n; } getSheetId() { return this.id; } getParent() { return this.ss; }
  setFrozenRows() {} hideColumns() {} setColumnWidth() {} getFormUrl() { return ''; }
  getDataRange() { return this.getRange(1, 1, Math.max(this.getLastRow(), 1), Math.max(1, ...this.행.map(r => r.length))); }
}
module.exports = function 만들기(옵션 = {}) {
  const 속성 = Object.assign({}, 옵션.속성 || {}), 캐시 = {}, 시트들 = [], 보낸 = [], 기록 = [];
  const ss = {
    getId: () => 'SHEET1',
    getSheetByName: n => 시트들.find(s => s.name === n) || null,
    insertSheet: (n, i) => { const s = new 시트(ss, n, 1000 + 시트들.length); i === 0 ? 시트들.unshift(s) : 시트들.push(s); return s; },
    getSheets: () => 시트들.slice(), deleteSheet: s => 시트들.splice(시트들.indexOf(s), 1), toast: () => {}
  };
  const 반복 = arr => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
  const 파일들 = [];
  const 폴더 = { getId: () => 'FOLDER1', getFilesByName: n => 반복(파일들.filter(f => f.이름 === n)),
    createFile: (n, t) => { const f = { 이름: n, 글: String(t), getName() { return this.이름; }, setContent(x) { this.글 = String(x); return this; },
      getBlob() { const 글 = this.글; return { getDataAsString: () => 글 }; }, getUrl: () => 'https://drive/' + n }; 파일들.push(f); return f; } };
  const 캘린더 = { getId: () => 'CAL1', createEvent: () => ({ removeAllReminders() {}, addPopupReminder() {}, setColor() {}, getId: () => 'EV' + Math.random() }) };
  const g = {
    console, JSON, Math, Date, String, Number, Object, Array, RegExp, Error, Set, Promise, isFinite, encodeURIComponent,
    SpreadsheetApp: { openById: () => ss, getActiveSpreadsheet: () => ss, flush() {}, getUi() { throw new Error('UI 없음'); },
      newDataValidation: () => ({ requireValueInList() { return this; }, build: () => ({}) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => 속성[k] ?? null, setProperty: (k, v) => { 속성[k] = String(v); }, deleteProperty: k => { delete 속성[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: k => 캐시[k] ?? null, put: (k, v) => { 캐시[k] = String(v); } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { formatDate: (d, tz, f) => 날짜글(d, f), getUuid: () => 'xxxxxxxx-xxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)), sleep() {},
      base64Decode: s => Buffer.from(s, 'base64'), newBlob: () => ({}),
      DigestAlgorithm: { MD5: 'md5' }, Charset: { UTF_8: 'utf8' }, computeDigest: (a, v) => [...require('crypto').createHash(a).update(String(v), 'utf8').digest()], base64Encode: b => Buffer.from(b).toString('base64') },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ 글: t, setMimeType() { return this; }, getContent() { return this.글; } }) },
    HtmlService: { createHtmlOutputFromFile: n => ({ 파일: n, 제목: '', setTitle(t) { this.제목 = t; return this; }, addMetaTag() { return this; } }) },
    UrlFetchApp: { fetch: (url, o) => { 보낸.push({ url, o }); const r = 옵션.AI응답 ? 옵션.AI응답(url, o) : { code: 500, body: '{}' };
      return { getResponseCode: () => r.code, getContentText: () => r.body }; } },
    ScriptApp: { getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/TEST/exec' }), getProjectTriggers: () => [] },
    CalendarApp: { getCalendarById: () => 캘린더, getCalendarsByName: () => [캘린더], createCalendar: () => 캘린더, Color: {}, EventColor: {} },
    DriveApp: { getFolderById: () => 폴더, getFoldersByName: () => 반복([폴더]), createFolder: () => 폴더 }, FormApp: {}, Logger: { log: x => 기록.push(x) }, Session: {}
  };
  return { g, ss, 속성, 캐시, 보낸, 기록, 파일들 };
};
