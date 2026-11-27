/* ───────── 셀프 문진 서버 (호갱약방 CRM에 붙는 부분 · 2026-11-27) ─────────
   · 손님 폰 화면은 이 웹앱 주소 + ?p=munjin 으로 엽니다 (doGet 패치).
   · 사진 읽기는 여기(서버)에서 AI를 부릅니다. 키는 스크립트 속성 ANTHROPIC_API_KEY — 손님 폰에는 키가 없습니다.
     키 모양: 「sk-ant-」로 시작하면 됨 (sk-ant-api… · sk-ant-usr…). 보내는 방식(Bearer / x-api-key)은 자동으로 맞춥니다.
     사진은 저장하지 않습니다. 읽은 칸(요금제·약정·할부 등)만 손님 화면으로 돌려줍니다.
   · 남용 막기: 손님 한 명(세션) 사진 3장 · 하루 전체 80장까지.
   · 제출하면 「접수고객」에 상태 「접수」로 한 줄 (upsertJ_ 패치). 상담사 화면이 munjin_list로 불러가고 munjin_done으로 「상담」이 됩니다.
   이 파일은 tools/build_munjin.js가 문진 부품들과 합쳐 crm/참셈문진.gs로 만듭니다. 참셈문진.gs를 Apps Script에 새 파일로 붙여넣습니다. */
const MUNJIN = { PHOTO_MAX: 3, DAY_MAX: 80, PAGE: '문진화면', LOG_SHEET: '문진사진기록' };

function munjinPage_() {
  return HtmlService.createHtmlOutputFromFile(MUNJIN.PAGE)
    .setTitle('호갱약방 셀프 문진')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1');
}

// 손님 폰 → 사진 한 장 읽기. 돌려주는 것: {결과} 또는 {문제}. 비용은 손님에게 안 보내고 「문진사진기록」 탭에만 적습니다.
function munjinPhoto(session, b64, mediaType, consent) {
  if (consent !== true) return { 문제: '개인정보 동의가 필요합니다' };
  if (!/^m[a-z0-9]{6,30}$/.test(String(session || ''))) return { 문제: '화면을 새로 고침 해 주세요' };
  if (typeof b64 !== 'string' || b64.length > 6000000) return { 문제: '사진이 너무 큽니다' };
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('ANTHROPIC_API_KEY');
  if (!key) return { 문제: '매장에서 사진 읽기를 아직 켜지 않았어요 — 질문에 답해 주세요' };
  const cache = CacheService.getScriptCache(), ck = 'munjin_' + session, n = Number(cache.get(ck) || 0);
  if (n >= MUNJIN.PHOTO_MAX) return { 문제: '사진은 ' + MUNJIN.PHOTO_MAX + '장까지예요' };
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const dk = 'MUNJIN_AI_' + Utilities.formatDate(new Date(), CFG.TZ, 'yyyyMMdd'), day = Number(props.getProperty(dk) || 0);
    if (day >= MUNJIN.DAY_MAX) return { 문제: '오늘은 사진 읽기를 더 못 해요 — 상담사에게 화면을 보여 주세요' };
    props.setProperty(dk, String(day + 1));
  } finally { lock.releaseLock(); }
  cache.put(ck, String(n + 1), 21600);
  const body = 문진읽기_요청({ b64: b64, 종류: /^image\/(jpeg|png|webp)$/.test(String(mediaType)) ? mediaType : 'image/jpeg' });
  // 인증: 「sk-ant-usr…」 같은 사용자 키는 Authorization: Bearer, 「sk-ant-api…」는 x-api-key — 401이면 다음 방식 (사진읽기_인증들)
  //       된 방식은 스크립트 속성 ANTHROPIC_AUTH_MODE에 기억해 다음부터 먼저 씁니다
  const 기억 = props.getProperty('ANTHROPIC_AUTH_MODE');
  let 시도 = 사진읽기_인증들(key);
  if (기억) 시도 = 시도.filter(a => a.방식 === 기억).concat(시도.filter(a => a.방식 !== 기억));
  let res = null, code = 0, j = null;
  for (let i = 0; i < 시도.length; i++) {
    const a = 시도[i];
    const headers = Object.assign({ 'anthropic-version': '2026-10-21', 'anthropic-beta': 사진읽기_기본베타 + (a.베타 ? ',' + a.베타 : '') }, a.머리);
    try {
      res = UrlFetchApp.fetch(사진읽기_설정.주소, { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: headers, payload: JSON.stringify(body) });
    } catch (e) { return { 문제: '사진 읽기 서버에 닿지 못했어요' }; }
    code = res.getResponseCode(); j = null;
    try { j = JSON.parse(res.getContentText()); } catch (e) {}
    if (code === 200) { if (기억 !== a.방식) props.setProperty('ANTHROPIC_AUTH_MODE', a.방식); break; }
    if (code !== 401) break;
  }
  if (code === 401) munjinCostLog_(session, { 모델: '', 원: 0, 달러: 0, 입력토큰: 0, 출력토큰: 0 }, 'AI 키 거절 (Bearer·x-api-key 모두) — 스크립트 속성 ANTHROPIC_API_KEY 확인');
  if (code === 401) return { 문제: '매장 사진 읽기 설정에 문제가 있어요 — 질문에 답해 주세요 (상담사에게 알려 주세요)' };
  if (code !== 200 || !j) return { 문제: code === 429 ? '잠시 뒤 다시 해 주세요' : '사진을 읽지 못했어요 (' + code + ')' };
  const 풀 = 사진읽기_풀기(j);
  munjinCostLog_(session, 풀.비용, 풀.문제);
  if (풀.문제) return { 문제: 풀.문제 };
  return { 결과: 풀.결과 };
}

function munjinCostLog_(session, c, 문제) {
  try {
    const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
    let sh = ss.getSheetByName(MUNJIN.LOG_SHEET);
    if (!sh) { sh = ss.insertSheet(MUNJIN.LOG_SHEET); sh.appendRow(['일시', '세션', '모델', '입력토큰', '출력토큰', '달러', '원(환율 가정)', '문제']); }
    sh.appendRow([fmtDT_(new Date()), session, c.모델, c.입력토큰, c.출력토큰, Math.round(c.달러 * 10000) / 10000, c.원, 문제 || '']);
  } catch (e) {}
}

// 손님 폰 → 제출. 서버에서 다시 다듬고 검사합니다 (손님이 보낸 것을 그대로 믿지 않음).
function munjinSubmit(m) {
  const 문 = 문진_다듬기(m || {});
  const 검 = 문진_검사(문);
  if (!검.된다) return { ok: false, error: 검.문제.join(' / ') };
  const 사 = (문.답['통신사'] || {}).값;
  const cu = { name: 문.답['이름'].값, phone: 문.답['연락처'].값, kind: '무선',
               carrier: { SK: 'SKT', KT: 'KT', LG: 'LG U+', 알뜰: '알뜰' }[사] || '', type: '', summary: '', staff: '', memo: '' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const r = upsertJ_(cu, [], null, 'intake', '', null, 문);
    return { ok: !!r.ok, receipt_id: r.receipt_id };
  } finally { try { lock.releaseLock(); } catch (x) {} }
}

// 상담사 화면 → 대기 손님 (상태 「접수」 + 셀프 문진이 있는 줄) · 제출 순서대로 = 대기 순번
function munjinList_() {
  const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  const sh = jSheet_(ss), last = sh.getLastRow(), out = [];
  if (last < J_TOP) return out;
  sh.getRange(J_TOP, 1, last - J_TOP + 1, JHEAD.length).getValues().forEach(r => {
    if (String(r[J['상태'] - 1]) !== '접수') return;
    let data = {};
    try { data = JSON.parse(r[J['일정데이터'] - 1] || '{}'); } catch (e) {}
    if (!data.munjin) return;
    out.push({ receipt_id: r[J['접수ID'] - 1], 접수일시: String(r[J['접수일시'] - 1]), 고객명: r[J['고객명'] - 1], 연락처: r[J['연락처'] - 1],
               정확도: 문진_정확도(data.munjin).정확도, munjin: data.munjin });
  });
  out.sort((a, b) => a.접수일시.localeCompare(b.접수일시));
  out.forEach((r, i) => r.순번 = i + 1);
  return out;
}

// 상담사 화면 → 문진 확정: 상담사가 같이 채운 문진으로 바꾸고 상태 「상담」
function munjinDone_(id, m) {
  const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  const sh = jSheet_(ss);
  const row = findRow_(sh, J_TOP, JHEAD.length, r => String(r[J['접수ID'] - 1]) === String(id));
  if (!row) return { ok: false, error: '접수 줄을 찾지 못했습니다 (' + id + ')' };
  const rec = sh.getRange(row, 1, 1, JHEAD.length).getValues()[0];
  let data = {};
  try { data = JSON.parse(rec[J['일정데이터'] - 1] || '{}'); } catch (e) {}
  if (m) {
    const 문 = 문진_다듬기(m);
    if (문.동의.개인정보) { data.munjin = 문; rec[J['문진표'] - 1] = 문진_요약(문) + ' · 상담사 확정'; }
  }
  data.munjin_confirmed = fmtDT_(new Date());
  if (String(rec[J['상태'] - 1]) === '접수') rec[J['상태'] - 1] = '상담';
  rec[J['일정데이터'] - 1] = JSON.stringify(data);
  sh.getRange(row, 1, 1, JHEAD.length).setNumberFormat('@').setValues([rec]);
  refreshJ_(sh);
  return { ok: true, status: rec[J['상태'] - 1] };
}

// 편집기에서 한 번 실행 → 손님용 문진 주소 (이 주소로 QR을 만듭니다)
function showMunjinLink() {
  const url = ScriptApp.getService().getUrl() + '?p=munjin';
  Logger.log(url);
  try { SpreadsheetApp.getUi().alert('셀프 문진 주소', url + '\n\n크롬에서 이 주소를 열고 주소창 오른쪽 「공유 → QR 코드」로 QR을 만드세요.', SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
  return url;
}
