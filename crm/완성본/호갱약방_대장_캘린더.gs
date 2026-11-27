// ── 참셈 연결 완성본 (2026-11-27) — 운영 v3.0 + 참셈 연결 8곳(진단 저장 · 셀프 문진 · 공개 정보). 이 파일 전체로 바꿉니다.
//    만든 곳: 저장소 tools/build_crm_완성본.js (손으로 고치지 않음)
/**
 * 호갱약방 매장 CRM : 문진표 → 접수고객 → 고객대장 / 잠재고객 + 알림 캘린더 + 알림문자  (v3.0)
 *
 *  클로드가 가입안내서를 만들면 → 이 시트 「고객대장」에 한 줄 저장
 *                               → 구글 캘린더 「호갱약방 알림」에 알림 날짜 등록 (보낼 문구 포함)
 *                               → 안내서 PDF는 드라이브 「호갱약방_가입안내서/연도/월」 폴더에 보관
 *
 *                               → 「발송예약」 탭에 보낼 문자 예약 → 매일 10시 솔라피로 자동 발송
 *
 *  처음 한 번 : 시트 메뉴 「호갱약방 → 처음 설정」 → 권한 허용
 *  자동 발송  : 스크립트 속성에 SOLAPI_KEY · SOLAPI_SECRET · FROM_NUMBER · OWNER_PHONE (광고는 OPTOUT_080 도)
 *               → 「대표님 번호로 시험 문자」 → 「자동 발송 켜기」. 처음엔 테스트 모드(실제 발송 없음)
 *               → 확인 후 「테스트 모드 끄기」
 *  CRM (v3)   : 「접수·잠재고객 설정 (처음 한 번)」 → 문진표 새로 만들기 + 접수고객·잠재고객 탭 + 트리거
 *               처방전·가입안내서 → 「접수고객」 (가입서 작성 줄은 맨 위 노란색)
 *               처리 드롭다운 「개통완료」 → 실제 개통일로 알림 재계산 → 「고객대장」
 *               처리 드롭다운 「가입취소」 · 밤 11시 상담만 받은 줄 → 「잠재고객」
 *               잠재고객 : 혜택 안내 동의 Y → 1년 보관 + 다시 연락할 날 캘린더 / 아니면 30일 뒤 삭제
 */

const CFG = {
  SHEET: '고객대장',
  CAL_NAME: '호갱약방 알림',
  FOLDER_NAME: '호갱약방_가입안내서',
  EVENT_HOUR: 10,          // 캘린더 일정 시각 (오전 10시)
  TZ: 'Asia/Seoul',
  SEND_SHEET: '발송예약',
  LOG_SHEET: '발송기록',
  SEND_HOUR: 10,           // 매일 자동 발송 시각
  QUIET_FROM: 21, QUIET_TO: 8,   // 이 시간대에는 어떤 문자도 보내지 않는다
  MAX_PER_RUN: 50,
  SOLAPI_URL: 'https://api.solapi.com/messages/v4/send-many/detail'
};
const SHEAD = ['예약ID', '발송일', '고객ID', '고객명', '연락처', '종류', '항목', '문구', '상태', '처리일시', '결과'];
const S = {}; SHEAD.forEach((h, i) => S[h] = i + 1);
const LHEAD = ['일시', '예약ID', '고객명', '연락처', '종류', '결과', '응답'];

const HEAD = ['등록일시', '고객ID', '고객명', '연락처', '구분', '통신사', '개통유형', '기준일', '상품요약', '상담사',
              '개인정보동의', '광고동의', '알림일정', '안내서 PDF', '파기예정', '메모', '일정ID',
              '지원금', '지급예정일', '입금계좌', '지급완료'];
// 입금계좌·지급완료는 직원이 시트에 직접 입력한다. 클로드 기록으로 덮어쓰지 않는다.
const C = {}; HEAD.forEach((h, i) => C[h] = i + 1);

// 접수고객 : 1행 안내 배너, 2행 제목, 3행부터 고객
const JSHEET = '접수고객', J_TOP = 3;
const JHEAD = ['접수일시', '접수ID', '고객명', '연락처', '구분', '통신사', '개통유형', '상품요약', '상담사', '상태', '처리',
               '개통일', '대기', '처방전', '가입안내서', '개인정보동의', '혜택안내동의', '메모', '문진표', '지원금', '입금계좌',
               '일정데이터', '확인서날짜'];
const J = {}; JHEAD.forEach((h, i) => J[h] = i + 1);
// 잠재고객
const PSHEET = '잠재고객';
const PHEAD = ['이동일', '접수ID', '고객명', '연락처', '구분', '통신사', '상품요약', '상담사', '상담일', '처방전',
               '혜택안내동의', '다시 연락할 날', '보관기한', '메모', '문진표', '일정ID'];
const P = {}; PHEAD.forEach((h, i) => P[h] = i + 1);

/* ───────── 메뉴 · 설정 ───────── */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('호갱약방')
    .addItem('처음 설정', 'setup')
    .addItem('연결 토큰 보기', 'showToken')
    .addItem('연결 토큰 새로 발급 (직원 퇴사 시)', 'resetToken')
    .addSeparator()
    .addItem('발송 설정 확인', 'showStatus')
    .addItem('대표님 번호로 시험 문자', 'sendTest')
    .addItem('자동 발송 켜기 (매일 10시)', 'enableDaily')
    .addItem('자동 발송 끄기', 'disableDaily')
    .addItem('지금 발송 실행', 'runNow')
    .addItem('테스트 모드 끄기 (실제 발송 시작)', 'testModeOff')
    .addItem('테스트 모드 켜기', 'testModeOn')
    .addSeparator()
    .addItem('접수·잠재고객 설정 (처음 한 번)', 'setupCrm')
    .addItem('문진표 링크 보기', 'showIntakeLinks')
    .addItem('밤 정리 지금 실행', 'nightlyNow')
    .addToUi();
}

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const p = PropertiesService.getScriptProperties();
  p.setProperty('SHEET_ID', ss.getId());
  if (!p.getProperty('TOKEN')) p.setProperty('TOKEN', newToken_());

  let sh = ss.getSheetByName(CFG.SHEET);
  if (!sh) {
    const first = ss.getSheets()[0];
    if (first.getLastRow() === 0 && first.getName() !== CFG.SHEET) { sh = first; sh.setName(CFG.SHEET); }
    else sh = ss.insertSheet(CFG.SHEET, 0);
  }
  sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD])
    .setFontWeight('bold').setBackground('#2B2F36').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  sh.hideColumns(C['고객ID']); sh.hideColumns(C['일정ID']);
  const rule = SpreadsheetApp.newDataValidation().requireValueInList(['확인필요', 'Y', 'N'], true).build();
  sh.getRange(2, C['개인정보동의'], 2000, 2).setDataValidation(rule);
  const payRule = SpreadsheetApp.newDataValidation().requireValueInList(['대기', '완료'], true).build();
  sh.getRange(2, C['지급완료'], 2000, 1).setDataValidation(payRule);
  sh.getRange(1, C['입금계좌'], 1, 1).setBackground('#8C2B22');
  [[C['등록일시'], 130], [C['고객명'], 70], [C['연락처'], 115], [C['상품요약'], 260], [C['알림일정'], 260], [C['안내서 PDF'], 120], [C['메모'], 200], [C['지원금'], 170], [C['지급예정일'], 90], [C['입금계좌'], 190], [C['지급완료'], 70]]
    .forEach(([c, w]) => sh.setColumnWidth(c, w));

  sendSheet_(ss); logSheet_(ss);
  cal_();
  folder_();
  SpreadsheetApp.getUi().alert('설정 완료',
    '연결 토큰 : ' + p.getProperty('TOKEN') + '\n\n이 토큰과 웹앱 주소를 클로드에게 알려주세요.', SpreadsheetApp.getUi().ButtonSet.OK);
}

function showToken() {
  SpreadsheetApp.getUi().alert('연결 토큰 : ' + (PropertiesService.getScriptProperties().getProperty('TOKEN') || '없음 — 처음 설정을 먼저 누르세요'));
}
function resetToken() {
  const t = newToken_();
  PropertiesService.getScriptProperties().setProperty('TOKEN', t);
  SpreadsheetApp.getUi().alert('새 토큰 : ' + t + '\n\n클로드에게 새 토큰을 알려주세요. 예전 토큰은 더 이상 쓸 수 없습니다.');
}

/* ───────── 클로드 → 기록 ───────── */

function doGet(e) {
  if (e && e.parameter && e.parameter.p === 'munjin') return munjinPage_();
  return ContentService.createTextOutput('호갱약방 고객대장 연결 주소입니다.');
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse(e.postData.contents);
    const p = PropertiesService.getScriptProperties();
    if (!body.token || body.token !== p.getProperty('TOKEN')) return json_({ ok: false, error: '토큰이 맞지 않습니다' });
    if (body.action === 'intake') return json_({ ok: true, rows: intakeFind_(body.q || '') });
    if (body.action === 'intake_links') return json_(Object.assign({ ok: true }, intakeLinks_()));
    if (body.action === 'find') return json_({ ok: true, rows: crmFind_(body.q || '') });
    if (body.action === 'munjin_list') return json_({ ok: true, rows: munjinList_() });
    if (body.action === 'munjin_done') { lock.waitLock(20000); return json_(munjinDone_(body.receipt_id, body.munjin)); }
    if (body.action === 'public_put') { lock.waitLock(20000); return json_(publicPut_(body.data)); }
    if (body.action === 'public_get') return json_(publicGet_());
    const cu = body.customer || {};
    if (!cu.name || !cu.phone) return json_({ ok: false, error: '고객명·연락처가 필요합니다' });
    const stage = body.stage || 'signup';          // quote(처방전) · signup(가입안내서) · active(바로 고객대장)
    if (stage !== 'quote' && !parseDate_(cu.base_date)) return json_({ ok: false, error: '개통(설치) 예정일 base_date 형식 오류 (YYYY-MM-DD)' });
    lock.waitLock(20000);
    if (stage === 'active') {
      const base = parseDate_(cu.base_date);
      const pdf = savePdf_(body.pdf, base, cu.name);
      const iq = intakeFind_(fmtPhone_(cu.phone))[0];
      return json_(registerCustomer_(cu, body.schedule || [], pdf.url, pdf.note, { consent: iq ? intakeConsent_(iq) : null }));
    }
    return json_(upsertJ_(cu, body.schedule || [], body.pdf, stage, body.recontact || '', body.diagnosis || null));
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function savePdf_(pdf, d, name) {
  if (!pdf || !pdf.base64) return { url: '', note: '' };
  try {
    const blob = Utilities.newBlob(Utilities.base64Decode(pdf.base64), 'application/pdf', pdf.name || (name + '_가입안내서.pdf'));
    return { url: monthFolder_(d).createFile(blob).getUrl(), note: '' };
  } catch (err) { return { url: '', note: 'PDF 저장 실패: ' + err.message }; }
}

// 고객대장에 등록 (개통완료 또는 stage=active). opt.consent = [개인정보, 광고] ('Y'/'N'/''), opt.acct = 입금계좌
function registerCustomer_(cu, schedule, pdfUrl, pdfNote, opt) {
  opt = opt || {};
  const p = PropertiesService.getScriptProperties();
  const base = parseDate_(cu.base_date);
  const phone = fmtPhone_(cu.phone);
  const kind = cu.kind || '무선';
  const sh = SpreadsheetApp.openById(p.getProperty('SHEET_ID')).getSheetByName(CFG.SHEET);
    // 같은 고객(연락처 + 기준일 + 구분)이면 그 줄을 고친다
    const last = sh.getLastRow();
    let row = 0;
    if (last >= 2) {
      const v = sh.getRange(2, 1, last - 1, HEAD.length).getValues();
      for (let i = 0; i < v.length; i++) {
        if (fmtPhone_(v[i][C['연락처'] - 1]) === phone && ymd_(v[i][C['기준일'] - 1]) === ymd_(base) && v[i][C['구분'] - 1] === kind) { row = i + 2; break; }
      }
    }
    const updated = row > 0;
    let cid = 'C' + Utilities.formatDate(new Date(), CFG.TZ, 'yyMMddHHmmss') + Utilities.getUuid().slice(0, 4);
    let consent = ['확인필요', '확인필요'], oldPdf = '', keepAcct = '', keepPaid = '';
    if (updated) {
      const r = sh.getRange(row, 1, 1, HEAD.length).getValues()[0];
      cid = r[C['고객ID'] - 1] || cid;
      consent = [r[C['개인정보동의'] - 1] || '확인필요', r[C['광고동의'] - 1] || '확인필요'];
      oldPdf = r[C['안내서 PDF'] - 1];
      keepAcct = r[C['입금계좌'] - 1] || '';
      keepPaid = r[C['지급완료'] - 1] || '';
      deleteEvents_(String(r[C['일정ID'] - 1] || ''));
    } else {
      row = Math.max(last, 1) + 1;
    }
    if (opt.consent) {
      if (consent[0] === '확인필요' && opt.consent[0]) consent[0] = opt.consent[0];
      if (consent[1] === '확인필요' && opt.consent[1]) consent[1] = opt.consent[1];
    }
    if (!keepAcct && opt.acct) keepAcct = opt.acct;

    // 캘린더 등록
    const cal = cal_();
    const ids = [], lines = [];
    const rowLink = 'https://docs.google.com/spreadsheets/d/' + p.getProperty('SHEET_ID') + '/edit#gid=' + sh.getSheetId() + '&range=A' + row;
    const payDate = parseDate_(cu.pay_date);
    if (payDate && cu.support) {
      const ps = new Date(payDate.getFullYear(), payDate.getMonth(), payDate.getDate(), CFG.EVENT_HOUR, 0);
      const pev = cal.createEvent('[지원금 입금] ' + cu.name + ' · ' + cu.support, ps, new Date(ps.getTime() + 20 * 60000), { description: [
        '고객 : ' + cu.name + '  ' + phone,
        '지원금 : ' + cu.support,
        '',
        '입금계좌는 고객대장 「입금계좌」 칸에 있습니다 (아래 링크 → 그 줄).',
        '입금 후 「지급완료」를 「완료」로 바꾸고, 입금계좌 칸은 지워주세요.',
        '',
        '고객대장 바로가기 : ' + rowLink
      ].join('\n') });
      pev.removeAllReminders(); pev.addPopupReminder(0);
      pev.setColor(CalendarApp.EventColor.YELLOW);
      ids.push(pev.getId());
      lines.push(Utilities.formatDate(ps, CFG.TZ, 'yy.M.d') + ' 지원금 입금');
    }
    (schedule || []).forEach(s => {
      const d = parseDate_(s.date);
      if (!d || !s.text) return;
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), CFG.EVENT_HOUR, 0);
      const end = new Date(start.getTime() + 20 * 60000);
      const ad = s.kind === '광고';
      const title = (ad ? '[광고문자] ' : '[안내문자] ') + cu.name + ' · ' + (s.item || '알림');
      const desc = [
        '고객 : ' + cu.name + '  ' + phone,
        '구분 : ' + kind + ' · ' + (cu.carrier || '') + ' · ' + (cu.type || ''),
        (kind === '유선' ? '설치일 : ' : '개통일 : ') + ymd_(base),
        '상담사 : ' + (cu.staff || ''),
        '',
        '── 보낼 문구 ──',
        String(s.text).replace(/\{OPTOUT\}/g, '080-___-____'),
        '',
        ad ? '※ 광고 문자 : 확인서에 「광고 문자 수신 동의」가 체크된 고객만 보낼 수 있습니다. 맨 앞 (광고), 끝에 080 무료수신거부 번호 필수. 밤 9시~아침 8시 발송 금지.'
           : '※ 안내 문자 : 확인서에 개인정보 동의가 있는 고객에게 보냅니다. 권유 문구를 덧붙이면 광고가 됩니다.',
        '※ 자동 발송이 켜져 있으면 이 날 10시에 자동으로 나갑니다 (동의 Y 고객만 · 「발송예약」 탭에서 보류 가능).',
        pdfUrl || oldPdf ? '\n안내서 PDF : ' + (pdfUrl || oldPdf) : '',
        '고객대장 바로가기 : ' + rowLink
      ].join('\n');
      const ev = cal.createEvent(title, start, end, { description: desc });
      ev.removeAllReminders(); ev.addPopupReminder(0);
      if (ad) ev.setColor(CalendarApp.EventColor.RED);
      ids.push(ev.getId());
      lines.push(Utilities.formatDate(start, CFG.TZ, 'yy.M.d') + ' ' + (ad ? '광고' : '안내') + ' · ' + (s.item || ''));
    });

    // 발송예약 : 이 고객의 대기·보류 예약을 지우고 새로 넣는다 (완료·실패·테스트 기록은 남긴다)
    const sq = sendSheet_(sh.getParent());
    const sl = sq.getLastRow();
    if (sl >= 2) {
      const sv = sq.getRange(2, 1, sl - 1, SHEAD.length).getValues();
      for (let i = sv.length - 1; i >= 0; i--) {
        if (sv[i][S['고객ID'] - 1] === cid && ['대기', '보류'].indexOf(sv[i][S['상태'] - 1]) >= 0) sq.deleteRow(i + 2);
      }
    }
    const newRows = [];
    (schedule || []).forEach((s, k) => {
      const d = parseDate_(s.date);
      if (!d || !s.text) return;
      newRows.push(['R' + Utilities.formatDate(new Date(), CFG.TZ, 'yyMMddHHmmss') + Utilities.getUuid().slice(0, 4) + k, ymd_(d), cid, cu.name, phone,
                    s.kind === '광고' ? '광고' : '정보', s.item || '', String(s.text), '대기', '', '']);
    });
    if (newRows.length) {
      const at = sq.getLastRow() + 1;
      sq.getRange(at, 1, newRows.length, SHEAD.length).setNumberFormat('@').setValues(newRows);
      sq.getRange(at, S['상태'], newRows.length, 1).setNumberFormat('General');
    }

    const purge = new Date(base.getFullYear() + 5, base.getMonth(), 1);
    const rec = [];
    rec[C['등록일시'] - 1] = Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM-dd HH:mm');
    rec[C['고객ID'] - 1] = cid;
    rec[C['고객명'] - 1] = cu.name;
    rec[C['연락처'] - 1] = phone;
    rec[C['구분'] - 1] = kind;
    rec[C['통신사'] - 1] = cu.carrier || '';
    rec[C['개통유형'] - 1] = cu.type || '';
    rec[C['기준일'] - 1] = ymd_(base);
    rec[C['상품요약'] - 1] = cu.summary || '';
    rec[C['상담사'] - 1] = cu.staff || '';
    rec[C['개인정보동의'] - 1] = consent[0];
    rec[C['광고동의'] - 1] = consent[1];
    rec[C['알림일정'] - 1] = lines.join('\n');
    rec[C['안내서 PDF'] - 1] = pdfUrl || oldPdf || pdfNote;
    rec[C['파기예정'] - 1] = Utilities.formatDate(purge, CFG.TZ, 'yyyy-MM');
    rec[C['메모'] - 1] = cu.memo || '';
    rec[C['일정ID'] - 1] = ids.join(',');
    rec[C['지원금'] - 1] = cu.support || '';
    rec[C['지급예정일'] - 1] = payDate ? ymd_(payDate) : '';
    rec[C['입금계좌'] - 1] = keepAcct;
    rec[C['지급완료'] - 1] = keepPaid || (cu.support ? '대기' : '');
    sh.getRange(row, 1, 1, HEAD.length).setNumberFormat('@').setValues([rec]);
    sh.getRange(row, C['개인정보동의'], 1, 2).setNumberFormat('General');
    sh.getRange(row, C['지급완료'], 1, 1).setNumberFormat('General');

    return { ok: true, customer_id: cid, updated: updated, scheduled: ids.length, pdf: pdfUrl || pdfNote, consent: consent.join('/') };
}

/* ───────── 알림문자 자동 발송 ───────── */

function dailyRun() { runSend_(false); }
function runNow() {
  const r = runSend_(true);
  SpreadsheetApp.getUi().alert('발송 실행 결과', r, SpreadsheetApp.getUi().ButtonSet.OK);
}

function runSend_(manual) {
  const p = PropertiesService.getScriptProperties();
  const testMode = p.getProperty('TEST_MODE') !== 'N';
  const hour = Number(Utilities.formatDate(new Date(), CFG.TZ, 'H'));
  if (hour >= CFG.QUIET_FROM || hour < CFG.QUIET_TO) return '밤 9시~아침 8시에는 보내지 않습니다. 내일 다시 실행됩니다.';
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.openById(p.getProperty('SHEET_ID'));
    const cs = ss.getSheetByName(CFG.SHEET), sq = sendSheet_(ss), lg = logSheet_(ss);
    const cust = {};
    if (cs.getLastRow() >= 2) cs.getRange(2, 1, cs.getLastRow() - 1, HEAD.length).getValues().forEach(r => {
      cust[r[C['고객ID'] - 1]] = { privacy: String(r[C['개인정보동의'] - 1]).trim(), ad: String(r[C['광고동의'] - 1]).trim() };
    });
    const today = ymd_(new Date());
    const hasKey = p.getProperty('SOLAPI_KEY') && p.getProperty('SOLAPI_SECRET') && p.getProperty('FROM_NUMBER');
    const optout = p.getProperty('OPTOUT_080') || '';
    const n = { sent: 0, test: 0, fail: 0, skip: 0, wait: 0 };
    const last = sq.getLastRow();
    if (last < 2) return '보낼 문자가 없습니다.';
    const v = sq.getRange(2, 1, last - 1, SHEAD.length).getValues();
    for (let i = 0; i < v.length; i++) {
      const r = v[i];
      if (r[S['상태'] - 1] !== '대기' || ymd_(r[S['발송일'] - 1]) > today) continue;
      if (n.sent + n.test + n.fail >= CFG.MAX_PER_RUN) break;
      const row = i + 2, c = cust[r[S['고객ID'] - 1]], ad = r[S['종류'] - 1] === '광고';
      let text = String(r[S['문구'] - 1]);
      const hold = note => { sq.getRange(row, S['결과']).setValue(note); n.wait++; };
      const skip = note => { setSend_(sq, row, '제외', note); n.skip++; };
      if (!c) { skip('고객대장에 없음'); continue; }
      if (c.privacy === 'N') { skip('개인정보 미동의'); continue; }
      if (c.privacy !== 'Y') { hold('동의 확인 전 — 시트에서 개인정보동의를 고르면 다음 날 나갑니다'); continue; }
      if (ad) {
        if (c.ad === 'N') { skip('광고 미동의'); continue; }
        if (c.ad !== 'Y') { hold('광고동의 확인 전'); continue; }
        if (!optout) { hold('080 수신거부 번호 설정 전 — 광고 문자 보류'); continue; }
        if (text.indexOf('(광고)') !== 0 || text.indexOf('무료수신거부') < 0) { hold('광고 문구 형식 오류 — (광고)·무료수신거부 확인'); continue; }
      }
      text = text.replace(/\{OPTOUT\}/g, optout);
      if (testMode) {
        setSend_(sq, row, '테스트', '테스트 모드 — 실제로 보내지 않음');
        log_(lg, r, '테스트', '');
        n.test++; continue;
      }
      if (!hasKey) { hold('솔라피 설정 전'); continue; }
      const res = sendSms_(String(r[S['연락처'] - 1]), text, r[S['항목'] - 1]);
      setSend_(sq, row, res.ok ? '완료' : '실패', res.msg);
      log_(lg, r, res.ok ? '완료' : '실패', res.raw);
      res.ok ? n.sent++ : n.fail++;
    }
    return (testMode ? '[테스트 모드] ' : '') + '발송 ' + n.sent + ' · 테스트 ' + n.test + ' · 실패 ' + n.fail + ' · 제외 ' + n.skip + ' · 보류 ' + n.wait;
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function sendTest() {
  const ui = SpreadsheetApp.getUi(), p = PropertiesService.getScriptProperties();
  const to = p.getProperty('OWNER_PHONE');
  if (!to) return ui.alert('스크립트 속성에 OWNER_PHONE(대표님 번호)을 먼저 넣어주세요.');
  if (!(p.getProperty('SOLAPI_KEY') && p.getProperty('SOLAPI_SECRET') && p.getProperty('FROM_NUMBER'))) return ui.alert('스크립트 속성에 SOLAPI_KEY · SOLAPI_SECRET · FROM_NUMBER 를 먼저 넣어주세요.');
  const res = sendSms_(to, '[호갱약방] 알림문자 연결 시험입니다. 이 문자가 오면 정상입니다.', '시험');
  ui.alert(res.ok ? '시험 문자를 보냈습니다. 휴대폰을 확인해 주세요.' : '실패 : ' + res.msg);
}

function enableDaily() {
  disableDaily_();
  ScriptApp.newTrigger('dailyRun').timeBased().atHour(CFG.SEND_HOUR).everyDays(1).inTimezone(CFG.TZ).create();
  const t = PropertiesService.getScriptProperties().getProperty('TEST_MODE') !== 'N';
  SpreadsheetApp.getUi().alert('매일 ' + CFG.SEND_HOUR + '시 자동 발송을 켰습니다.' + (t ? '\n\n지금은 테스트 모드라 고객에게는 나가지 않고 「발송예약」 탭에 「테스트」로만 표시됩니다.' : ''));
}
function disableDaily() { disableDaily_(); SpreadsheetApp.getUi().alert('자동 발송을 껐습니다.'); }
function disableDaily_() { ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'dailyRun') ScriptApp.deleteTrigger(t); }); }
function testModeOff() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('테스트 모드를 끄면 동의 Y 고객에게 실제로 문자가 나갑니다. 끌까요?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  PropertiesService.getScriptProperties().setProperty('TEST_MODE', 'N');
  ui.alert('테스트 모드를 껐습니다. 다음 발송부터 실제로 나갑니다.');
}
function testModeOn() { PropertiesService.getScriptProperties().setProperty('TEST_MODE', 'Y'); SpreadsheetApp.getUi().alert('테스트 모드를 켰습니다.'); }

function showStatus() {
  const p = PropertiesService.getScriptProperties();
  const ok = k => (p.getProperty(k) ? '✓' : '✗') + ' ' + k;
  const on = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'dailyRun');
  const sq = sendSheet_(SpreadsheetApp.getActiveSpreadsheet());
  const wait = sq.getLastRow() < 2 ? 0 : sq.getRange(2, S['상태'], sq.getLastRow() - 1, 1).getValues().filter(r => r[0] === '대기').length;
  SpreadsheetApp.getUi().alert('발송 설정 확인', [
    ok('SOLAPI_KEY'), ok('SOLAPI_SECRET'), ok('FROM_NUMBER'), ok('OWNER_PHONE'), ok('OPTOUT_080') + '  (광고 문자에만 필요)', '',
    '자동 발송 : ' + (on ? '켜짐 (매일 ' + CFG.SEND_HOUR + '시)' : '꺼짐'),
    '테스트 모드 : ' + (p.getProperty('TEST_MODE') !== 'N' ? '켜짐 (실제 발송 없음)' : '꺼짐 (실제 발송)'),
    '대기 중인 문자 : ' + wait + '건'
  ].join('\n'), SpreadsheetApp.getUi().ButtonSet.OK);
}

function sendSms_(to, text, subject) {
  const p = PropertiesService.getScriptProperties();
  const msg = { to: String(to).replace(/\D/g, ''), from: String(p.getProperty('FROM_NUMBER')).replace(/\D/g, ''), text: text };
  if (bytes_(text) > 90) { msg.type = 'LMS'; msg.subject = '[호갱약방] ' + (subject || '안내'); } else msg.type = 'SMS';
  try {
    const res = UrlFetchApp.fetch(CFG.SOLAPI_URL, {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: authHeader_(p.getProperty('SOLAPI_KEY'), p.getProperty('SOLAPI_SECRET')) },
      payload: JSON.stringify({ messages: [msg] })
    });
    const code = res.getResponseCode(), raw = res.getContentText().slice(0, 500);
    let ok = code >= 200 && code < 300, why = 'HTTP ' + code;
    try {
      const j = JSON.parse(raw);
      if (j.failedMessageList && j.failedMessageList.length) { ok = false; why = j.failedMessageList[0].statusMessage || '발송 실패'; }
      else if (j.errorMessage) { ok = false; why = j.errorMessage; }
      else if (ok) why = '발송 접수';
    } catch (x) {}
    return { ok: ok, msg: why, raw: raw };
  } catch (e) { return { ok: false, msg: String(e.message || e), raw: '' }; }
}
function authHeader_(key, secret) {
  const date = new Date().toISOString();
  const salt = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const sig = Utilities.computeHmacSha256Signature(date + salt, secret)
    .map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
  return 'HMAC-SHA256 apiKey=' + key + ', date=' + date + ', salt=' + salt + ', signature=' + sig;
}
function bytes_(s) { let n = 0; for (const ch of String(s)) n += ch.charCodeAt(0) > 127 ? 2 : 1; return n; }
function setSend_(sq, row, status, note) {
  sq.getRange(row, S['상태'], 1, 3).setValues([[status, Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM-dd HH:mm'), note]]);
}
function log_(lg, r, result, raw) {
  lg.appendRow([Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM-dd HH:mm'), r[S['예약ID'] - 1], r[S['고객명'] - 1], r[S['연락처'] - 1], r[S['종류'] - 1], result, raw]);
}
function sendSheet_(ss) {
  let sh = ss.getSheetByName(CFG.SEND_SHEET);
  if (!sh) {
    sh = ss.insertSheet(CFG.SEND_SHEET);
    sh.getRange(1, 1, 1, SHEAD.length).setValues([SHEAD]).setFontWeight('bold').setBackground('#2B2F36').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.hideColumns(S['예약ID']); sh.hideColumns(S['고객ID']);
    sh.getRange(2, S['상태'], 2000, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['대기', '보류', '완료', '실패', '제외', '테스트'], true).build());
    [[S['발송일'], 90], [S['고객명'], 70], [S['연락처'], 115], [S['항목'], 140], [S['문구'], 420], [S['처리일시'], 120], [S['결과'], 260]].forEach(([c, w]) => sh.setColumnWidth(c, w));
  }
  return sh;
}
function logSheet_(ss) {
  let sh = ss.getSheetByName(CFG.LOG_SHEET);
  if (!sh) {
    sh = ss.insertSheet(CFG.LOG_SHEET);
    sh.getRange(1, 1, 1, LHEAD.length).setValues([LHEAD]).setFontWeight('bold').setBackground('#2B2F36').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}

/* ───────── 도우미 ───────── */

function cal_() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('CAL_ID');
  let cal = id ? CalendarApp.getCalendarById(id) : null;
  if (!cal) {
    cal = CalendarApp.getCalendarsByName(CFG.CAL_NAME)[0] || CalendarApp.createCalendar(CFG.CAL_NAME, { color: CalendarApp.Color.RED, timeZone: CFG.TZ });
    p.setProperty('CAL_ID', cal.getId());
  }
  return cal;
}
function deleteEvents_(csv) {
  if (!csv) return;
  const cal = cal_();
  csv.split(',').forEach(id => { try { const ev = cal.getEventById(id.trim()); if (ev) ev.deleteEvent(); } catch (e) {} });
}
function folder_() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const it = DriveApp.getFoldersByName(CFG.FOLDER_NAME);
  const f = it.hasNext() ? it.next() : DriveApp.createFolder(CFG.FOLDER_NAME);
  p.setProperty('FOLDER_ID', f.getId());
  return f;
}
function sub_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}
function monthFolder_(d) { return sub_(sub_(folder_(), String(d.getFullYear())), (d.getMonth() + 1) + '월'); }

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function newToken_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 24); }
function fmtPhone_(v) {
  const d = String(v || '').replace(/\D/g, '');
  if (d.length === 11) return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
  if (d.length === 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
  return String(v || '');
}
function parseDate_(v) {
  if (v instanceof Date) return new Date(v.getFullYear(), v.getMonth(), v.getDate());
  const m = String(v || '').match(/(\d{4})\D(\d{1,2})\D(\d{1,2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}
function ymd_(v) {
  const d = parseDate_(v);
  return d ? Utilities.formatDate(d, CFG.TZ, 'yyyy-MM-dd') : '';
}


/* ───────── 문진표 (구글폼) ───────── */

const INTAKE = { SHEET: '문진표', KEEP_DAYS: 30 };

function rebuildIntakeForm_(ss) {
  const p = PropertiesService.getScriptProperties();
  const fid = p.getProperty('FORM_ID');
  let f;
  if (fid) {
    f = FormApp.openById(fid);
    try { f.removeDestination(); } catch (e) {}
    const old = intakeSheet_(ss);
    if (old) ss.deleteSheet(old);
    f.deleteAllResponses();
    f.getItems().forEach(it => f.deleteItem(it));
  } else {
    f = FormApp.create('호갱약방 상담 문진표');
  }
  f.setTitle('호갱약방 상담 문진표')
   .setDescription('기다리시는 동안 1분만 적어주세요. 모르시는 칸은 비워두셔도 괜찮습니다.\n주민번호·카드번호는 묻지 않습니다.')
   .setConfirmationMessage('감사합니다. 곧 상담사가 불러드릴게요.')
   .setShowLinkToRespondAgain(true)
   .setAllowResponseEdits(false)
   .setProgressBar(false);
  try { f.setCollectEmail(false); } catch (x) {}

  const phoneRule = FormApp.createTextValidation().setHelpText('010-1234-5678 처럼 적어주세요')
    .requireTextMatchesPattern('^\\s*01[016789][- ]?\\d{3,4}[- ]?\\d{4}\\s*$').build();
  const mc = (t, choices, help) => { const it = f.addMultipleChoiceItem().setTitle(t).setChoiceValues(choices); if (help) it.setHelpText(help); return it; };

  f.addTextItem().setTitle('성함').setRequired(true);
  f.addTextItem().setTitle('휴대폰 번호').setRequired(true).setValidation(phoneRule);
  mc('지금 통신사', ['SKT', 'KT', 'LG U+', '알뜰폰', '모름']);
  mc('한 달 휴대폰 요금', ['3만원 이하', '3~5만원', '5~7만원', '7~9만원', '9만원 이상', '모름'], '대략 내시는 금액이면 됩니다');
  mc('데이터 사용', ['거의 안 써요 (와이파이 위주)', '보통이에요', '영상을 많이 봐요', '무제한이 필요해요', '잘 모르겠어요']);
  mc('오늘 상담', ['휴대폰', '인터넷·TV', '둘 다']);
  f.addSectionHeaderItem().setTitle('동의');
  f.addCheckboxItem().setTitle('개인정보 동의').setRequired(true).setChoiceValues(['개인정보 수집·이용에 동의합니다 (필수)'])
   .setHelpText('수집 항목 : 성함 · 휴대폰 번호 · 위에 적으신 이용 정보\n'
              + '이용 목적 : 요금 상담 · 처방전 작성 · 가입 처리 · 지원금 지급 · 상품 변경 시점 안내 · 사후 관리\n'
              + '보유 기간 : 가입하시면 5년 · 가입하지 않으시면 ' + INTAKE.KEEP_DAYS + '일 뒤 파기 (아래 혜택 안내에 동의하시면 1년)\n'
              + '동의하지 않으실 수 있으며, 이 경우 상담 접수가 어렵습니다.');
  mc('혜택 안내 동의', ['동의합니다', '동의하지 않습니다'],
     '(선택) 상담 내용을 1년간 보관하고, 약정 만료 · 새 혜택 시기에 문자나 전화로 안내해 드립니다. 동의하지 않으셔도 상담·가입에는 지장이 없습니다.');

  f.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
  SpreadsheetApp.flush();
  Utilities.sleep(2000);
  const sh = ss.getSheets().filter(x => { try { return String(x.getFormUrl() || '').indexOf(f.getId()) >= 0; } catch (e) { return false; } })[0];
  if (sh) { sh.setName(INTAKE.SHEET); sh.setFrozenRows(1); p.setProperty('INTAKE_GID', String(sh.getSheetId())); }
  let short = f.getPublishedUrl();
  try { short = f.shortenFormUrl(short); } catch (e) {}
  p.setProperty('FORM_ID', f.getId());
  p.setProperty('FORM_SELF_URL', short);
  p.setProperty('FORM_EDIT_URL', f.getEditUrl());
  p.deleteProperty('FORM_STAFF_URL');
  return short;
}

function intakeLinks_() {
  const p = PropertiesService.getScriptProperties();
  return { self: p.getProperty('FORM_SELF_URL') || '', edit: p.getProperty('FORM_EDIT_URL') || '' };
}

function showIntakeLinks() {
  const l = intakeLinks_();
  const msg = l.self ? '문진표 (고객 QR · 상담석 공용)\n' + l.self + '\n\n문항 고치기\n' + l.edit
                     : '문진표가 아직 없습니다. 「접수·잠재고객 설정」을 먼저 실행해 주세요.';
  Logger.log(msg);
  try { SpreadsheetApp.getUi().alert('문진표 링크', msg, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
}

function intakeSheet_(ss) {
  ss = ss || SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  const gid = PropertiesService.getScriptProperties().getProperty('INTAKE_GID');
  return ss.getSheets().filter(x => String(x.getSheetId()) === gid)[0] || ss.getSheetByName(INTAKE.SHEET);
}

// 연락처(숫자 8자리 이상) 또는 이름으로 찾는다. 최신 응답부터 최대 5건.
function intakeFind_(q) {
  const sh = intakeSheet_();
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getDataRange().getValues(), h = v[0].map(String);
  const iName = h.indexOf('성함'), iPhone = h.indexOf('휴대폰 번호');
  const digits = String(q).replace(/\D/g, ''), name = String(q).trim();
  const out = [];
  for (let i = v.length - 1; i >= 1 && out.length < 5; i--) {
    const r = v[i];
    const hit = digits.length >= 8 ? String(r[iPhone]).replace(/\D/g, '').slice(-8) === digits.slice(-8)
                                   : name && String(r[iName]).replace(/\s/g, '') === name.replace(/\s/g, '');
    if (!hit) continue;
    const o = {};
    h.forEach((k, j) => { const x = r[j]; o[k] = x instanceof Date ? Utilities.formatDate(x, CFG.TZ, 'yyyy-MM-dd HH:mm') : x; });
    out.push(o);
  }
  return out;
}
function intakeConsent_(o) {
  const ad = String(o['혜택 안내 동의'] || o['광고 문자 동의'] || '');
  return [String(o['개인정보 동의'] || '').indexOf('동의') >= 0 ? 'Y' : '', ad ? (ad.indexOf('않') >= 0 ? 'N' : 'Y') : ''];
}
function intakeSummary_(o) {
  return [o['지금 통신사'], o['한 달 휴대폰 요금'], o['데이터 사용'], o['오늘 상담'] ? '상담 ' + o['오늘 상담'] : '']
    .filter(x => x).join(' · ');
}

/* ───────── 접수고객 · 잠재고객 ───────── */

function setupCrm() {
  const p = PropertiesService.getScriptProperties();
  const ss = SpreadsheetApp.openById(p.getProperty('SHEET_ID'));
  jSheet_(ss); pSheet_(ss);
  ScriptApp.getProjectTriggers().forEach(t => { if (['onEditCrm', 'nightly'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('onEditCrm').forSpreadsheet(ss).onEdit().create();
  ScriptApp.newTrigger('nightly').timeBased().atHour(23).everyDays(1).inTimezone(CFG.TZ).create();
  const link = rebuildIntakeForm_(ss);
  refreshJ_(jSheet_(ss));
  const msg = '설정 완료\n\n· 접수고객 · 잠재고객 탭\n· 처리 드롭다운(개통완료 · 가입취소) 자동 처리\n· 밤 11시 자동 정리\n· 새 문진표 : ' + link;
  Logger.log(msg);
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) {}
}

function jSheet_(ss) {
  let sh = ss.getSheetByName(JSHEET);
  if (sh) return sh;
  sh = ss.insertSheet(JSHEET, 0);
  sh.getRange(2, 1, 1, JHEAD.length).setValues([JHEAD]).setFontWeight('bold').setBackground('#2B2F36').setFontColor('#ffffff');
  sh.getRange(1, 1).setFontWeight('bold').setFontColor('#8C2B22');
  sh.setFrozenRows(2);
  ['접수ID', '일정데이터', '확인서날짜'].forEach(h => sh.hideColumns(J[h]));
  sh.getRange(2, J['처리']).setBackground('#8C2B22');
  sh.getRange(2, J['입금계좌']).setBackground('#8C2B22');
  [[J['접수일시'], 120], [J['고객명'], 70], [J['연락처'], 115], [J['상품요약'], 240], [J['상태'], 90], [J['처리'], 90], [J['개통일'], 90],
   [J['대기'], 170], [J['처방전'], 90], [J['가입안내서'], 90], [J['메모'], 200], [J['문진표'], 230], [J['지원금'], 170], [J['입금계좌'], 180]]
    .forEach(([c, w]) => sh.setColumnWidth(c, w));
  return sh;
}

function pSheet_(ss) {
  let sh = ss.getSheetByName(PSHEET);
  if (sh) return sh;
  sh = ss.insertSheet(PSHEET);
  sh.getRange(1, 1, 1, PHEAD.length).setValues([PHEAD]).setFontWeight('bold').setBackground('#2B2F36').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  ['접수ID', '일정ID'].forEach(h => sh.hideColumns(P[h]));
  [[P['고객명'], 70], [P['연락처'], 115], [P['상품요약'], 240], [P['처방전'], 90], [P['혜택안내동의'], 110], [P['다시 연락할 날'], 100], [P['메모'], 220], [P['문진표'], 230]]
    .forEach(([c, w]) => sh.setColumnWidth(c, w));
  return sh;
}

function findRow_(sh, top, width, pred) {
  const last = sh.getLastRow();
  if (last < top) return 0;
  const v = sh.getRange(top, 1, last - top + 1, width).getValues();
  for (let i = 0; i < v.length; i++) if (pred(v[i])) return top + i;
  return 0;
}
function fmtDT_(d) { return Utilities.formatDate(d, CFG.TZ, 'yyyy-MM-dd HH:mm'); }
function today_() { const d = new Date(); return parseDate_(Utilities.formatDate(d, CFG.TZ, 'yyyy-MM-dd')); }

// 처방전(quote) · 가입안내서(signup) → 접수고객 한 줄 (연락처 + 구분이 같으면 그 줄을 고친다)
function upsertJ_(cu, schedule, pdf, stage, recontact, diagnosis, munjin) {
  const p = PropertiesService.getScriptProperties();
  const ss = SpreadsheetApp.openById(p.getProperty('SHEET_ID'));
  const sh = jSheet_(ss), ps = pSheet_(ss);
  const phone = fmtPhone_(cu.phone), kind = cu.kind || '무선';
  const now = new Date();
  const saved = savePdf_(pdf, now, cu.name);

  let row = findRow_(sh, J_TOP, JHEAD.length, r => fmtPhone_(r[J['연락처'] - 1]) === phone && r[J['구분'] - 1] === kind);
  let rec, back = '';
  if (row) {
    rec = sh.getRange(row, 1, 1, JHEAD.length).getValues()[0];
  } else {
    rec = JHEAD.map(() => '');
    rec[J['접수일시'] - 1] = fmtDT_(now);
    rec[J['접수ID'] - 1] = 'J' + Utilities.formatDate(now, CFG.TZ, 'yyMMddHHmmss') + Utilities.getUuid().slice(0, 4);
    const prow = findRow_(ps, 2, PHEAD.length, r => fmtPhone_(r[P['연락처'] - 1]) === phone && r[P['구분'] - 1] === kind);
    if (prow) {   // 잠재고객이 다시 왔다
      const pr = ps.getRange(prow, 1, 1, PHEAD.length).getValues()[0];
      rec[J['메모'] - 1] = '[이전 상담 ' + ymd_(pr[P['상담일'] - 1]) + '] ' + String(pr[P['메모'] - 1] || '');
      deleteEvents_(String(pr[P['일정ID'] - 1] || ''));
      ps.deleteRow(prow);
      back = '잠재고객에서 접수고객으로 되돌림';
    }
  }
  const signup = stage === 'signup' || String(rec[J['상태'] - 1]).indexOf('가입서') === 0;
  rec[J['고객명'] - 1] = cu.name;
  rec[J['연락처'] - 1] = phone;
  rec[J['구분'] - 1] = kind;
  if (cu.carrier) rec[J['통신사'] - 1] = cu.carrier;
  if (cu.type) rec[J['개통유형'] - 1] = cu.type;
  if (cu.summary) rec[J['상품요약'] - 1] = cu.summary;
  if (cu.staff) rec[J['상담사'] - 1] = cu.staff;
  rec[J['상태'] - 1] = signup ? '가입서 작성' : (stage === 'intake' ? '접수' : '상담');
  rec[J['처리'] - 1] = '';
  if (saved.url || saved.note) rec[J[stage === 'signup' ? '가입안내서' : '처방전'] - 1] = saved.url || saved.note;
  let data = {};
  try { data = JSON.parse(rec[J['일정데이터'] - 1] || '{}'); } catch (e) {}
  if (recontact) data.recontact = ymd_(recontact);
  if (diagnosis) { data.chamsem = diagnosis; data.chamsem_at = fmtDT_(now); }
  if (munjin) { data.munjin = munjin; data.munjin_at = fmtDT_(now); }
  if (stage === 'signup') {
    data.cu = cu; data.schedule = schedule;
    rec[J['개통일'] - 1] = ymd_(cu.base_date);
    rec[J['확인서날짜'] - 1] = ymd_(cu.base_date);
    rec[J['지원금'] - 1] = cu.support || '';
  }
  rec[J['일정데이터'] - 1] = JSON.stringify(data);
  const iq = intakeFind_(phone)[0];
  if (iq) {
    const c = intakeConsent_(iq);
    if (c[0]) rec[J['개인정보동의'] - 1] = c[0];
    if (c[1]) rec[J['혜택안내동의'] - 1] = c[1];
    rec[J['문진표'] - 1] = intakeSummary_(iq);
  }
  if (!rec[J['개인정보동의'] - 1]) rec[J['개인정보동의'] - 1] = '확인필요';
  if (!rec[J['혜택안내동의'] - 1]) rec[J['혜택안내동의'] - 1] = '확인필요';
  if (munjin) {
    rec[J['문진표'] - 1] = 문진_요약(munjin);
    if (munjin.동의 && munjin.동의.개인정보) rec[J['개인정보동의'] - 1] = 'Y';
    if (munjin.동의 && (munjin.동의.혜택 === true || munjin.동의.혜택 === false)) rec[J['혜택안내동의'] - 1] = munjin.동의.혜택 ? 'Y' : 'N';
  }
  if (cu.memo && String(rec[J['메모'] - 1]).indexOf(cu.memo) < 0) rec[J['메모'] - 1] = [rec[J['메모'] - 1], cu.memo].filter(x => x).join(' / ');

  if (!row) row = Math.max(sh.getLastRow() + 1, J_TOP);
  sh.getRange(row, 1, 1, JHEAD.length).setNumberFormat('@').setValues([rec]);
  refreshJ_(sh);
  return { ok: true, receipt_id: rec[J['접수ID'] - 1], status: rec[J['상태'] - 1], back: back,
           consent: rec[J['개인정보동의'] - 1] + '/' + rec[J['혜택안내동의'] - 1], intake: !!iq, pdf: saved.url || saved.note };
}

// 정렬(가입서 작성 맨 위 → 최신순) · 대기일수 · 색 · 1행 안내
function refreshJ_(sh) {
  const last = sh.getLastRow();
  const n = Math.max(last - J_TOP + 1, 0);
  let v = n ? sh.getRange(J_TOP, 1, n, JHEAD.length).getValues().filter(r => r.some(x => x !== '')) : [];
  const today = today_();
  let nSign = 0, nQuote = 0;
  v.forEach(r => {
    const sign = String(r[J['상태'] - 1]).indexOf('가입서') === 0;
    ['개통일', '확인서날짜'].forEach(h => { if (r[J[h] - 1] instanceof Date) r[J[h] - 1] = ymd_(r[J[h] - 1]); });
    if (!sign) { nQuote++; r[J['대기'] - 1] = ''; return; }
    nSign++;
    const t = parseDate_(String(r[J['접수일시'] - 1]).slice(0, 10)) || today;
    const days = Math.round((today - t) / 864e5);
    const notes = [days + '일째'];
    if (r[J['확인서날짜'] - 1] && r[J['개통일'] - 1] && ymd_(r[J['개통일'] - 1]) !== ymd_(r[J['확인서날짜'] - 1])) notes.push('확인서 날짜 다름 → 재발행');
    if (days > 3) notes.push('개통 확인');
    r[J['대기'] - 1] = notes.join(' · ');
  });
  v.sort((a, b) => {
    const sa = String(a[J['상태'] - 1]).indexOf('가입서') === 0 ? 0 : 1, sb = String(b[J['상태'] - 1]).indexOf('가입서') === 0 ? 0 : 1;
    if (sa !== sb) return sa - sb;
    return String(b[J['접수일시'] - 1]).localeCompare(String(a[J['접수일시'] - 1]));
  });
  if (n) sh.getRange(J_TOP, 1, n, JHEAD.length).clearContent().setBackground(null);
  if (v.length) {
    const rg = sh.getRange(J_TOP, 1, v.length, JHEAD.length);
    rg.setNumberFormat('@').setValues(v);
    rg.setBackgrounds(v.map(r => {
      const sign = String(r[J['상태'] - 1]).indexOf('가입서') === 0;
      const warn = String(r[J['대기'] - 1]).indexOf('·') >= 0;
      const c = !sign ? null : warn ? '#F6CFCB' : '#FFF2BF';
      return JHEAD.map(() => c);
    }));
  }
  const rule = SpreadsheetApp.newDataValidation().requireValueInList(['개통완료', '가입취소'], true).build();
  sh.getRange(J_TOP, J['처리'], Math.max(v.length, 1) + 50, 1).setDataValidation(rule);
  sh.getRange(1, 1).setValue('개통 대기 ' + nSign + '명  ·  오늘 상담 ' + nQuote + '명 (밤 11시 잠재고객으로)     |     개통되면 「처리」 → 개통완료  ·  안 하기로 하면 가입취소');
}

function onEditCrm(e) {
  try {
    const sh = e.range.getSheet();
    if (sh.getName() !== JSHEET) return;
    const row = e.range.getRow(), col = e.range.getColumn();
    if (row < J_TOP || e.range.getNumRows() > 1 || e.range.getNumColumns() > 1) return;
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      let msg = '';
      if (col === J['처리']) {
        const v = String(e.value || '');
        if (v === '개통완료') msg = activate_(sh, row);
        else if (v === '가입취소') msg = cancel_(sh, row);
      } else if (col === J['개통일']) {
        refreshJ_(sh);
      }
      if (msg) e.source.toast(msg, '호갱약방', 8);
    } finally { lock.releaseLock(); }
  } catch (err) {
    try { e.source.toast('처리 실패 : ' + err.message, '호갱약방', 10); } catch (x) {}
  }
}

// 개통완료 : 실제 개통일로 알림을 다시 계산해 고객대장에 등록하고 접수고객에서 뺀다
function activate_(sh, row) {
  const rec = sh.getRange(row, 1, 1, JHEAD.length).getValues()[0];
  let data = {};
  try { data = JSON.parse(rec[J['일정데이터'] - 1] || '{}'); } catch (e) {}
  if (String(rec[J['상태'] - 1]).indexOf('가입서') !== 0 || !data.cu) {
    sh.getRange(row, J['처리']).setValue('');
    return rec[J['고객명'] - 1] + ' : 가입안내서가 아직 없습니다. 클로드에게 「가입」을 먼저 요청하세요.';
  }
  const base = parseDate_(rec[J['개통일'] - 1]) || today_();
  const cu = Object.assign({}, data.cu, { base_date: ymd_(base) });
  const schedule = (data.schedule || []).map(s => resolveSched_(s, base)).filter(x => x);
  if (cu.pay_rule === 'next_month_end') cu.pay_date = ymd_(new Date(base.getFullYear(), base.getMonth() + 2, 0));
  const yn = v => (v === 'Y' || v === 'N') ? v : '';
  const res = registerCustomer_(cu, schedule, String(rec[J['가입안내서'] - 1] || ''), '',
    { consent: [yn(rec[J['개인정보동의'] - 1]), yn(rec[J['혜택안내동의'] - 1])], acct: String(rec[J['입금계좌'] - 1] || '') });
  if (!res.ok) throw new Error(res.error || '고객대장 등록 실패');
  const diff = rec[J['확인서날짜'] - 1] && ymd_(rec[J['확인서날짜'] - 1]) !== ymd_(base);
  sh.deleteRow(row);
  refreshJ_(sh);
  return cu.name + ' 개통완료 → 고객대장 (개통일 ' + ymd_(base) + ' · 알림 ' + res.scheduled + '건)' + (diff ? '\n확인서 날짜(' + ymd_(rec[J['확인서날짜'] - 1]) + ')와 다릅니다 → 클로드에게 재발행 요청' : '');
}

// 일정 : add_months / add_days 가 있으면 개통일 기준으로 다시 계산. 문구의 {날짜} {연월} {만기연월} 을 채운다
function resolveSched_(s, base) {
  let d, end = null;
  if (s.add_months != null || s.add_days != null) {
    const m = Number(s.add_months || 0);
    const lastDay = new Date(base.getFullYear(), base.getMonth() + m + 1, 0).getDate();
    end = new Date(base.getFullYear(), base.getMonth() + m, Math.min(base.getDate(), lastDay));
    d = new Date(end.getFullYear(), end.getMonth(), end.getDate() + Number(s.add_days || 0));
  } else {
    d = parseDate_(s.date);
  }
  if (!d || !s.text) return null;
  const ym = x => x.getFullYear() + '.' + (x.getMonth() + 1);
  const text = String(s.text).replace(/\{날짜\}/g, (d.getMonth() + 1) + '/' + d.getDate())
    .replace(/\{연월\}/g, ym(d)).replace(/\{만기연월\}/g, ym(end || d));
  return { date: ymd_(d), kind: s.kind, item: s.item, text: text };
}

function cancel_(sh, row) {
  const rec = sh.getRange(row, 1, 1, JHEAD.length).getValues()[0];
  toPotential_(sh.getParent(), rec, '가입취소');
  sh.deleteRow(row);
  refreshJ_(sh);
  return rec[J['고객명'] - 1] + ' 가입취소 → 잠재고객 (입금계좌 삭제)';
}

// 잠재고객으로 옮긴다. 입금계좌는 옮기지 않는다.
function toPotential_(ss, rec, why) {
  const ps = pSheet_(ss);
  const consult = parseDate_(String(rec[J['접수일시'] - 1]).slice(0, 10)) || today_();
  const agree = rec[J['혜택안내동의'] - 1] === 'Y';
  const keep = agree ? new Date(consult.getFullYear() + 1, consult.getMonth(), consult.getDate())
                     : new Date(consult.getFullYear(), consult.getMonth(), consult.getDate() + INTAKE.KEEP_DAYS);
  let data = {};
  try { data = JSON.parse(rec[J['일정데이터'] - 1] || '{}'); } catch (e) {}
  const out = PHEAD.map(() => '');
  out[P['이동일'] - 1] = ymd_(today_());
  out[P['접수ID'] - 1] = rec[J['접수ID'] - 1];
  ['고객명', '연락처', '구분', '통신사', '상품요약', '상담사', '문진표'].forEach(h => out[P[h] - 1] = rec[J[h] - 1]);
  out[P['상담일'] - 1] = ymd_(consult);
  out[P['처방전'] - 1] = rec[J['처방전'] - 1] || rec[J['가입안내서'] - 1];
  out[P['혜택안내동의'] - 1] = agree ? 'Y' : 'N (연락 불가)';
  out[P['다시 연락할 날'] - 1] = agree ? (data.recontact || '') : '';
  out[P['보관기한'] - 1] = ymd_(keep);
  out[P['메모'] - 1] = [why ? '[' + why + ']' : '', rec[J['메모'] - 1]].filter(x => x).join(' ');
  const at = Math.max(ps.getLastRow() + 1, 2);
  ps.getRange(at, 1, 1, PHEAD.length).setNumberFormat('@').setValues([out]);
}

// 밤 11시 : 상담만 받은 줄 → 잠재고객 · 잠재고객 보관기한 · 다시 연락할 날 알림 · 문진표 정리
function nightly() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
    const sh = jSheet_(ss), ps = pSheet_(ss);
    const n = { moved: 0, purged: 0, events: 0 };
    const last = sh.getLastRow();
    if (last >= J_TOP) {
      const v = sh.getRange(J_TOP, 1, last - J_TOP + 1, JHEAD.length).getValues();
      for (let i = v.length - 1; i >= 0; i--) {
        if (['상담', '접수'].indexOf(String(v[i][J['상태'] - 1])) >= 0) { toPotential_(ss, v[i], ''); sh.deleteRow(J_TOP + i); n.moved++; }
      }
    }
    refreshJ_(sh);

    const today = today_(), cal = cal_();
    const pl = ps.getLastRow();
    if (pl >= 2) {
      const v = ps.getRange(2, 1, pl - 1, PHEAD.length).getValues();
      for (let i = v.length - 1; i >= 0; i--) {
        const r = v[i], keep = parseDate_(r[P['보관기한'] - 1]);
        if (keep && keep < today) { deleteEvents_(String(r[P['일정ID'] - 1] || '')); ps.deleteRow(i + 2); n.purged++; continue; }
        const when = parseDate_(r[P['다시 연락할 날'] - 1]);
        if (r[P['혜택안내동의'] - 1] === 'Y' && when && when >= today && !r[P['일정ID'] - 1]) {
          const st = new Date(when.getFullYear(), when.getMonth(), when.getDate(), CFG.EVENT_HOUR, 0);
          const ev = cal.createEvent('[잠재고객 연락] ' + r[P['고객명'] - 1] + ' · ' + r[P['구분'] - 1], st, new Date(st.getTime() + 20 * 60000), { description: [
            '고객 : ' + r[P['고객명'] - 1] + '  ' + r[P['연락처'] - 1],
            '상담일 : ' + ymd_(r[P['상담일'] - 1]) + ' · ' + (r[P['통신사'] - 1] || '') + ' · ' + (r[P['상품요약'] - 1] || ''),
            '문진표 : ' + (r[P['문진표'] - 1] || ''),
            '메모 : ' + (r[P['메모'] - 1] || ''),
            '처방전 : ' + (r[P['처방전'] - 1] || ''),
            '',
            '※ 혜택 안내 동의 고객입니다. 문자로 보낼 때는 (광고) 표시와 무료수신거부 번호가 필요합니다.'
          ].join('\n') });
          ev.removeAllReminders(); ev.addPopupReminder(0);
          ps.getRange(i + 2, P['일정ID']).setValue(ev.getId());
          n.events++;
        }
      }
    }
    const q = purgeIntake_(ss);
    return '잠재고객으로 ' + n.moved + '명 · 보관기한 지나 삭제 ' + n.purged + '명 · 연락 알림 ' + n.events + '건 · 문진표 정리 ' + q.rows + '건';
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
function nightlyNow() {
  const r = nightly();
  Logger.log(r);
  try { SpreadsheetApp.getUi().alert('밤 정리', r, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
}

// 문진표 : 폼 보관본은 하루 지나면 지운다(시트에 사본이 있음). 시트는 30일 지난 응답 중
//          접수고객 · 잠재고객 · 고객대장 어디에도 없는 사람만 지운다.
function purgeIntake_(ss) {
  const p = PropertiesService.getScriptProperties();
  const n = { rows: 0, resp: 0 };
  const fid = p.getProperty('FORM_ID');
  if (!fid) return n;
  const f = FormApp.openById(fid);
  const day = new Date(Date.now() - 864e5);
  f.getResponses().forEach(r => { if (r.getTimestamp() < day) { f.deleteResponse(r.getId()); n.resp++; } });

  const sh = intakeSheet_(ss);
  if (!sh || sh.getLastRow() < 2) return n;
  const known = {};
  const add = (s, top, col) => { if (s && s.getLastRow() >= top) s.getRange(top, col, s.getLastRow() - top + 1, 1).getValues().forEach(r => known[String(r[0]).replace(/\D/g, '').slice(-8)] = 1); };
  add(ss.getSheetByName(CFG.SHEET), 2, C['연락처']);
  add(ss.getSheetByName(JSHEET), J_TOP, J['연락처']);
  add(ss.getSheetByName(PSHEET), 2, P['연락처']);
  const cut = new Date(Date.now() - INTAKE.KEEP_DAYS * 864e5);
  const v = sh.getDataRange().getValues(), iPhone = v[0].map(String).indexOf('휴대폰 번호');
  for (let i = v.length - 1; i >= 1; i--) {
    const t = v[i][0];
    if (!(t instanceof Date) || t >= cut) continue;
    if (known[String(v[i][iPhone]).replace(/\D/g, '').slice(-8)]) continue;
    sh.deleteRow(i + 1); n.rows++;
  }
  return n;
}

// 클로드 조회용 : 접수고객 · 잠재고객에서 이름/번호로 찾는다 (입금계좌 · 내부 데이터 제외)
function crmFind_(q) {
  const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  const digits = String(q).replace(/\D/g, ''), name = String(q).replace(/\s/g, '');
  const hit = (nm, ph) => digits.length >= 8 ? String(ph).replace(/\D/g, '').slice(-8) === digits.slice(-8) : name && String(nm).replace(/\s/g, '') === name;
  const out = [];
  [[jSheet_(ss), J_TOP, JHEAD, J, '접수고객'], [pSheet_(ss), 2, PHEAD, P, '잠재고객'], [ss.getSheetByName(CFG.SHEET), 2, HEAD, C, '고객대장']].forEach(([sh, top, H, M, tab]) => {
    if (!sh || sh.getLastRow() < top) return;
    sh.getRange(top, 1, sh.getLastRow() - top + 1, H.length).getValues().forEach(r => {
      if (!hit(r[M['고객명'] - 1], r[M['연락처'] - 1])) return;
      const o = { 탭: tab };
      H.forEach((h, j) => { if (['입금계좌', '일정데이터', '일정ID', '고객ID', '접수ID'].indexOf(h) < 0) o[h] = r[j] instanceof Date ? ymd_(r[j]) : r[j]; });
      out.push(o);
    });
  });
  return out;
}

