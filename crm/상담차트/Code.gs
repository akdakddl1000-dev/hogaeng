/**
 * 호갱약방 상담차트 v3 = 새 판 (2026-12-08) — v2 + 대표 연락처로도 가족 찾기 · 제목 줄 중복 무시 · 글자 서식
 * - 「호갱약방 고객대장」 시트에 가족 · 가족구성원 · 상담기록 탭을 쓰고 읽습니다.
 * - 기존 「호갱약방 CRM」 스크립트와 따로 돌아갑니다. 기존 탭(고객대장·접수고객·잠재고객·문진표)은 읽기만 합니다.
 * - 주민번호 · 카드번호 · 계좌번호는 받지 않습니다.
 * v2 : 홈에 오늘 문진표 · 연락할 고객 / 새 손님 바로 상담(가족 자동 생성) / 상담 저장 때 구성원 정보 자동 갱신
 *      결과 · 다시 연락할 날 · 상담사 칸 추가 / 같은 번호 중복 방지
 */
const SHEET_ID = '1c6RJ5iuP00Qgg24K3g_mFPFYq1j7ggXG4dGYBC2R5u0';
const TZ = 'Asia/Seoul';

const TABS = {
  family: { name: '가족', head: ['가족ID', '가족 이름', '대표 연락처', '사는 곳', '집 인터넷·TV', '메모', '등록일', '수정일'] },
  member: { name: '가족구성원', head: ['구성원ID', '가족ID', '이름', '관계', '연락처', '통신사', '요금제', '월 청구액', '데이터 사용', '기종', '약정·할부 끝', '결합', '복지할인', '메모', '수정일'] },
  consult: { name: '상담기록', head: ['상담ID', '상담일시', '가족ID', '고객명', '연락처', '상담', '단계', '원하는 것', '지원 방식', '개통 예정일', '매장 조건', '현금선입금', '6개월 프로그램', '동의', '메모', '상담 내용(전체)', '수정일시', '결과', '다시 연락할 날', '상담사'] }
};
// 구성원 칸 ↔ 화면 키
const MKEY = { mid: '구성원ID', name: '이름', rel: '관계', phone: '연락처', carrier: '통신사', plan: '요금제', bill: '월 청구액', use: '데이터 사용', device: '기종', end: '약정·할부 끝', combo: '결합', welfare: '복지할인', memo: '메모' };
// 상담 때 구성원 정보로 다시 써 줄 칸
const MSYNC = ['carrier', 'plan', 'bill', 'use', 'device', 'end', 'combo', 'welfare'];

// 기존 탭 (읽기 전용)
const LEDGERS = [
  { name: '고객대장', headRow: 1, nameCol: '고객명', phoneCol: '연락처', show: ['구분', '통신사', '개통유형', '기준일', '상품요약', '알림일정', '메모'] },
  { name: '접수고객', headRow: 2, nameCol: '고객명', phoneCol: '연락처', show: ['접수일시', '구분', '통신사', '상태', '상품요약', '메모'] },
  { name: '잠재고객', headRow: 1, nameCol: '고객명', phoneCol: '연락처', show: ['상담일', '구분', '통신사', '상품요약', '다시 연락할 날', '메모'] },
  { name: '문진표', headRow: 1, nameCol: '성함', phoneCol: '휴대폰 번호', show: ['타임스탬프', '지금 통신사', '한 달 휴대폰 요금', '데이터 사용', '오늘 상담', '개인정보 동의', '혜택 안내 동의'] }
];

function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('호갱약방 상담차트')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ---------- 공통 ---------- */
let SS_ = null;
function ss_() { return SS_ || (SS_ = SpreadsheetApp.openById(SHEET_ID)); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function addDays_(s, n) { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function digits_(v) { return String(v || '').replace(/\D/g, ''); }
function fmtPhone_(v) {
  const d = digits_(v);
  if (d.length === 11) return d.replace(/(\d{3})(\d{4})(\d{4})/, '$1-$2-$3');
  if (d.length === 10) return d.replace(/(\d{3})(\d{3})(\d{4})/, '$1-$2-$3');
  return String(v || '');
}
function newId_(p) { return p + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + Math.random().toString(16).slice(2, 6); }
function cell_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm').replace(' 00:00', '');
  return v === null || v === undefined ? '' : String(v);
}

function tab_(key) {
  const t = TABS[key], ss = ss_();
  let sh = ss.getSheetByName(t.name);
  if (!sh) {
    sh = ss.insertSheet(t.name);
    sh.getRange(1, 1, sh.getMaxRows(), t.head.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, t.head.length).setValues([t.head]).setFontWeight('bold').setBackground('#f3f1ec');
    sh.setFrozenRows(1);
  } else {
    // v1 에서 만든 탭이면 새 칸 제목을 뒤에 붙입니다
    const have = sh.getRange(1, 1, 1, t.head.length).getValues()[0].map(String);
    if (have.join('|') !== t.head.join('|')) {
      sh.getRange(1, 1, 1, t.head.length).setValues([t.head]).setFontWeight('bold').setBackground('#f3f1ec');
      sh.getRange(1, 1, sh.getMaxRows(), t.head.length).setNumberFormat('@');
    }
  }
  const P = PropertiesService.getScriptProperties(), fk = 'fmt3_' + key;
  if (!P.getProperty(fk)) { sh.getRange(1, 1, sh.getMaxRows(), t.head.length).setNumberFormat('@'); P.setProperty(fk, '1'); }
  return sh;
}
function rows_(key) {
  const sh = tab_(key), t = TABS[key];
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, t.head.length).getValues().map((r, i) => {
    const o = { _row: i + 2 };
    t.head.forEach((h, j) => o[h] = cell_(r[j]));
    return o;
  }).filter(o => o[t.head[0]] && o[t.head[0]] !== t.head[0]); // 제목 줄이 한 번 더 들어간 줄은 건너뜀
}
function write_(key, obj, idField) {
  const sh = tab_(key), t = TABS[key];
  const vals = [t.head.map(h => obj[h] === undefined ? '' : obj[h])];
  const found = rows_(key).find(r => r[idField] === obj[idField]);
  if (found) sh.getRange(found._row, 1, 1, t.head.length).setValues(vals);
  else sh.appendRow(vals[0]);
}
function deleteById_(key, idField, id) {
  const found = rows_(key).find(r => r[idField] === id);
  if (found) tab_(key).deleteRow(found._row);
}
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function ledgerRows_(L) {
  const sh = ss_().getSheetByName(L.name);
  if (!sh || sh.getLastRow() <= L.headRow) return [];
  const all = sh.getRange(L.headRow, 1, sh.getLastRow() - L.headRow + 1, sh.getLastColumn()).getValues();
  const head = all[0].map(String);
  const ni = head.indexOf(L.nameCol), pi = head.indexOf(L.phoneCol);
  if (ni < 0 || pi < 0) return [];
  return all.slice(1).filter(r => r[ni] || r[pi]).map(r => {
    const o = { tab: L.name, name: cell_(r[ni]), phone: fmtPhone_(r[pi]), d: digits_(r[pi]), fields: [], raw: {} };
    head.forEach((h, k) => o.raw[h] = cell_(r[k]));
    L.show.forEach(h => { const k = head.indexOf(h); if (k >= 0 && r[k] !== '') o.fields.push([h, cell_(r[k])]); });
    return o;
  });
}
function memberOut_(m) { const o = {}; Object.keys(MKEY).forEach(k => o[k] = m[MKEY[k]] || ''); return o; }
function consultOut_(c) {
  let data = {}; try { data = JSON.parse(c['상담 내용(전체)'] || '{}'); } catch (e) {}
  return { cid: c['상담ID'], fid: c['가족ID'], at: c['상담일시'], name: c['고객명'], phone: c['연락처'], topic: c['상담'], stage: c['단계'], want: c['원하는 것'], memo: c['메모'], result: c['결과'], next: c['다시 연락할 날'], staff: c['상담사'], data: data };
}
function yes_(v) { v = String(v || ''); return !!v && !/미동의|동의\s*안|아니|않|^N/i.test(v); }

/* ---------- 화면에서 부르는 함수 ---------- */

/** 홈 화면 : 오늘 문진표 · 연락할 고객 · 최근 상담 */
function homeData() {
  const today = today_(), cons = rows_('consult');
  const from = addDays_(today, -2);
  const consulted = {}; cons.forEach(c => { if (String(c['상담일시']).slice(0, 10) >= from) consulted[digits_(c['연락처'])] = 1; });
  const intake = ledgerRows_(LEDGERS[3]).filter(r => String(r.raw['타임스탬프']).slice(0, 10) >= from && !consulted[r.d])
    .reverse().slice(0, 15).map(r => ({ name: r.name, phone: r.phone, at: r.raw['타임스탬프'], carrier: r.raw['지금 통신사'], fee: r.raw['한 달 휴대폰 요금'], data: r.raw['데이터 사용'], topic: r.raw['오늘 상담'], consent: yes_(r.raw['개인정보 동의']), ad: yes_(r.raw['혜택 안내 동의']) }));
  const limit = addDays_(today, 7);
  const follow = cons.filter(c => c['다시 연락할 날'] && c['다시 연락할 날'] <= limit && ['가입함', '안 함'].indexOf(c['결과']) < 0)
    .sort((a, b) => a['다시 연락할 날'] < b['다시 연락할 날'] ? -1 : 1).map(consultOut_)
    .map(c => { c.late = c.next < today; c.due = c.next === today; delete c.data; return c; });
  const recent = cons.slice(-20).reverse().map(consultOut_).map(c => { delete c.data; return c; });
  return { today: today, intake: intake, follow: follow, recent: recent };
}

/** 이름 · 번호(뒷자리 4개도 됨)로 찾기 */
function search(q) {
  q = String(q || '').trim();
  const qd = digits_(q), out = [], seen = {};
  const hit = (name, phone) => (q && name && name.indexOf(q) >= 0) || (qd.length >= 4 && digits_(phone).indexOf(qd) >= 0);
  const fams = rows_('family'), mems = rows_('member');
  const famName = {}; fams.forEach(f => famName[f['가족ID']] = f['가족 이름']);
  fams.forEach(f => {
    if (hit(f['가족 이름'], f['대표 연락처'])) { seen[f['가족ID']] = 1; out.push({ type: 'family', fid: f['가족ID'], title: f['가족 이름'], sub: f['대표 연락처'] }); }
  });
  mems.forEach(m => {
    if (hit(m['이름'], m['연락처']) && !seen[m['가족ID']]) {
      seen[m['가족ID']] = 1;
      out.push({ type: 'family', fid: m['가족ID'], title: famName[m['가족ID']] || m['이름'], sub: m['이름'] + ' ' + m['연락처'] + (m['관계'] ? ' · ' + m['관계'] : '') });
    }
  });
  const memDigits = {}; mems.forEach(m => memDigits[digits_(m['연락처'])] = 1);
  const loose = {};
  LEDGERS.forEach(L => ledgerRows_(L).forEach(r => {
    if (!hit(r.name, r.phone) || memDigits[r.d]) return;
    const k = r.d || r.name;
    if (!loose[k]) loose[k] = { type: 'person', title: r.name, sub: r.phone, phone: r.phone, tabs: [] };
    if (loose[k].tabs.indexOf(r.tab) < 0) loose[k].tabs.push(r.tab);
  }));
  Object.keys(loose).forEach(k => out.push(loose[k]));
  return out.slice(0, 40);
}

/** 번호로 이미 등록된 가족 찾기 (중복 방지) */
function findByPhone(phone) {
  const d = digits_(phone); if (d.length < 10) return null;
  const m = rows_('member').find(x => digits_(x['연락처']) === d);
  if (!m) {
    // 구성원 번호가 바뀌었어도 가족의 대표 연락처가 같으면 그 가족 (12-08 새 판: 같은 사람이 가족 두 개로 갈라지던 문제)
    const f = rows_('family').find(x => digits_(x['대표 연락처']) === d);
    return f ? { fid: f['가족ID'], title: f['가족 이름'], name: '' } : null;
  }
  const f = rows_('family').find(x => x['가족ID'] === m['가족ID']) || {};
  return { fid: m['가족ID'], title: f['가족 이름'] || m['이름'], name: m['이름'] };
}

/** 가족 한 집 전체 */
function getFamily(fid) {
  const f = rows_('family').find(r => r['가족ID'] === fid);
  if (!f) throw new Error('가족을 찾지 못했습니다');
  const members = rows_('member').filter(m => m['가족ID'] === fid).map(memberOut_);
  const consults = rows_('consult').filter(c => c['가족ID'] === fid).reverse().map(consultOut_);
  const ds = {}; members.forEach(m => { const d = digits_(m.phone); if (d) ds[d] = 1; });
  const fd = digits_(f['대표 연락처']); if (fd) ds[fd] = 1;
  const records = [];
  LEDGERS.forEach(L => ledgerRows_(L).forEach(r => { if (r.d && ds[r.d]) { delete r.raw; records.push(r); } }));
  return { fid: fid, family: { title: f['가족 이름'], phone: f['대표 연락처'], area: f['사는 곳'], net: f['집 인터넷·TV'], memo: f['메모'] }, members: members, consults: consults, records: records };
}

/** 기존 고객(가족 미등록)의 이름 · 통신사 */
function personSeed(phone) {
  const d = digits_(phone); const seed = { name: '', phone: fmtPhone_(phone), carrier: '' };
  LEDGERS.forEach(L => ledgerRows_(L).forEach(r => {
    if (r.d !== d) return;
    if (!seed.name) seed.name = r.name;
    if (!seed.carrier) seed.carrier = r.raw['통신사'] || r.raw['지금 통신사'] || '';
  }));
  return seed;
}

function saveFamily_(p) {
  const fid = p.fid || newId_('F');
  const old = rows_('family').find(r => r['가족ID'] === fid);
  const first = (p.members || []).find(m => m.name) || {};
  write_('family', {
    '가족ID': fid, '가족 이름': p.title || (first.name ? first.name + '네' : ''), '대표 연락처': fmtPhone_(p.phone || first.phone), '사는 곳': p.area || '',
    '집 인터넷·TV': p.net || '', '메모': p.memo || '', '등록일': old ? old['등록일'] : today_(), '수정일': now_()
  }, '가족ID');
  (p.removed || []).forEach(id => deleteById_('member', '구성원ID', id));
  (p.members || []).forEach(m => {
    if (!m.name && !m.phone) return;
    const o = { '가족ID': fid, '수정일': now_() };
    Object.keys(MKEY).forEach(k => o[MKEY[k]] = m[k] || '');
    o['구성원ID'] = m.mid || newId_('M');
    o['연락처'] = fmtPhone_(m.phone);
    write_('member', o, '구성원ID');
  });
  return fid;
}

/** 가족 저장. 반환: 가족ID */
function saveFamily(p) {
  return withLock_(() => {
    (p.members || []).forEach(m => {
      if (m.mid) return;
      const f = findByPhone(m.phone);
      if (f && f.fid !== p.fid) throw new Error(m.name + ' 번호는 이미 「' + f.title + '」 가족에 있습니다. 찾기에서 여세요.');
    });
    return saveFamily_(p);
  });
}

/**
 * 상담 저장 (새로 또는 수정)
 * p = { cid, fid, data, people:[구성원 화면값], family:{title,area,net,memo} }
 * - fid 가 없으면 대표 고객 번호로 기존 가족을 찾고, 없으면 가족을 새로 만듭니다
 * - people 의 현재 정보(통신사·요금제 등)를 가족구성원 탭에도 반영합니다
 * 반환: { cid, fid }
 */
function saveConsult(p) {
  return withLock_(() => {
    const d = p.data || {}, fam = p.family || {};
    const people = (p.people || []).filter(x => x.name || x.phone);
    let fid = p.fid, created = false;
    if (!fid) { const f = findByPhone(d.phone); if (f) fid = f.fid; }
    if (!fid) {
      fid = saveFamily_({ title: fam.title, phone: d.phone, area: fam.area, net: fam.net, memo: fam.memo, members: people.length ? people : [{ name: d.name, phone: d.phone, rel: '본인' }] });
      created = true;
    }
    if (!created) {
      const mems = rows_('member').filter(m => m['가족ID'] === fid);
      people.forEach(pp => {
        const cur = (pp.mid && mems.find(m => m['구성원ID'] === pp.mid)) || mems.find(m => digits_(m['연락처']) && digits_(m['연락처']) === digits_(pp.phone));
        const o = cur ? Object.assign({}, cur) : { '구성원ID': newId_('M'), '가족ID': fid };
        delete o._row;
        MSYNC.forEach(k => { if (pp[k]) o[MKEY[k]] = pp[k]; });
        ['name', 'rel'].forEach(k => { if (pp[k]) o[MKEY[k]] = pp[k]; });
        if (pp.phone) o['연락처'] = fmtPhone_(pp.phone);
        o['수정일'] = now_();
        write_('member', o, '구성원ID');
      });
      const f = rows_('family').find(r => r['가족ID'] === fid);
      if (f && ((fam.area && fam.area !== f['사는 곳']) || (fam.net && fam.net !== f['집 인터넷·TV']))) {
        if (fam.area) f['사는 곳'] = fam.area;
        if (fam.net) f['집 인터넷·TV'] = fam.net;
        f['수정일'] = now_(); delete f._row; write_('family', f, '가족ID');
      }
    }
    const cid = p.cid || newId_('S');
    const old = rows_('consult').find(r => r['상담ID'] === cid);
    d.people = people;
    write_('consult', {
      '상담ID': cid, '상담일시': old ? old['상담일시'] : now_(), '가족ID': fid, '고객명': d.name || '', '연락처': fmtPhone_(d.phone),
      '상담': d.topic || '', '단계': d.stage || '', '원하는 것': [d.type, d.want, d.toCarrier].filter(Boolean).join(' · '),
      '지원 방식': d.support || '', '개통 예정일': d.openDay || '', '매장 조건': d.gift || '', '현금선입금': d.prepay || '',
      '6개월 프로그램': d.six ? '가입 확인' : '', '동의': [d.consent ? '개인정보 Y' : '', d.ad ? '광고 Y' : ''].filter(Boolean).join(' · '),
      '메모': d.memo || '', '상담 내용(전체)': JSON.stringify(d), '수정일시': now_(),
      '결과': d.result || '', '다시 연락할 날': d.next || '', '상담사': d.staff || ''
    }, '상담ID');
    return { cid: cid, fid: fid };
  });
}

function deleteConsult(cid) { return withLock_(() => { deleteById_('consult', '상담ID', cid); return true; }); }

