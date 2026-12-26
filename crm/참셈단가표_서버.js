/* ───────── 오늘 단가표 내주기 (2026-12-22) ─────────
   · 단가표를 가져오는 일은 실전업무처리의 「단가표 수집 키트」(단가표수집.gs)가 합니다:
     BCRM SK·KT 통합 엑셀 + Claude가 올린 LG 안성·유선·유심·특별 CSV → 시트 「정책표」 탭 · 「정책조건」 탭 (매시간).
   · 여기는 그 탭을 읽어 참셈 상담사 화면에 내주기만 합니다. public_get 답에 「단가표」로 얹어서 Code.gs는 고칠 곳이 없습니다.
   · 통신사·채널·지원방식마다 「단가표」 시각이 가장 늦은 줄만. 같은 칸이 두 번 있으면 뒤에 들어온 줄.
   · 탭이 그대로면(줄 수·정책조건 내용 같음) 드라이브에 만들어 둔 참셈_단가표.json을 그대로 내줍니다.
   · RB가 들어 있습니다 — 연결 토큰이 있는 상담사 화면만 받습니다. 손님 화면은 public_get을 부르지 않습니다. */
const PRICE_FILE = '참셈_단가표.json';

function priceStamp_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
  const s = String(v == null ? '' : v).trim();
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s : '';
}

// 「정책표」 줄(2차원 배열 · 머리 줄 뺀 것) → 통신사별 최신 줄 묶음. 시트 없이도 돌게 떼어 둠 (검사가 이 함수를 그대로 돌림)
function priceLatest_(rows) {
  const 최신 = {};
  rows.forEach(function (r) { const s = priceStamp_(r[8]); if (!s || !r[0] || !r[1]) return; const k = r[0] + '|' + r[1] + '|' + r[2]; if (!최신[k] || s > 최신[k]) 최신[k] = s; });
  const 칸 = {}, 순서 = [];
  rows.forEach(function (r) {
    const k = r[0] + '|' + r[1] + '|' + r[2]; if (!최신[k] || priceStamp_(r[8]) !== 최신[k]) return;
    // 모델코드(r[4])까지 같아야 같은 칸 — 유선 줄은 TV 등급이 여기 있어, 빼면 등급마다 있던 줄이 마지막 것만 남음 (12-26)
    const c = k + '|' + r[3] + '|' + r[4] + '|' + r[5] + '|' + r[6]; if (!(c in 칸)) 순서.push(c); 칸[c] = r;
  });
  const 이름 = { 'SKT': 'SK', 'SK': 'SK', 'KT': 'KT', 'LG U+': 'LG', 'LGU+': 'LG', 'LG': 'LG' }, 묶 = {};
  순서.forEach(function (c) {
    const r = 칸[c], T = 이름[String(r[0]).trim()] || String(r[0]).trim();
    const m = 묶[T] = 묶[T] || { 통신사: T, 시각: {}, 파일: {}, 줄: [] };
    m.시각[r[1] + '|' + r[2]] = priceStamp_(r[8]);
    if (r[10]) m.파일[r[1] + '|' + r[2]] = String(r[10]);
    const 원 = typeof r[7] === 'number' ? r[7] : parseFloat(String(r[7]).replace(/,/g, ''));
    m.줄.push([String(r[1]), String(r[2]), String(r[3]), String(r[4] == null ? '' : r[4]), String(r[5]), String(r[6]), isNaN(원) ? null : 원]);
  });
  return Object.keys(묶).map(function (k) { return 묶[k]; });
}

function priceGet_() {
  const p = PropertiesService.getScriptProperties();
  const ss = SpreadsheetApp.openById(p.getProperty('SHEET_ID'));
  const sh = ss.getSheetByName('정책표');
  if (!sh || sh.getLastRow() < 2) return null;
  const rs = ss.getSheetByName('정책조건');
  const 조건 = rs && rs.getLastRow() > 1 ? rs.getRange(1, 1, rs.getLastRow(), Math.min(rs.getLastColumn(), 18)).getDisplayValues() : [];
  const 지문 = '판2|' + sh.getLastRow() + '|' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(조건), Utilities.Charset.UTF_8));
  const folder = folder_(), it = folder.getFilesByName(PRICE_FILE);
  const file = it.hasNext() ? it.next() : null;
  if (file && p.getProperty('PRICE_KEY') === 지문) { try { return JSON.parse(file.getBlob().getDataAsString('UTF-8')); } catch (e) {} }
  const 표 = priceLatest_(sh.getRange(2, 1, sh.getLastRow() - 1, 11).getValues());
  const out = { 판: 2, 만든때: Utilities.formatDate(new Date(), 'Asia/Seoul', "yyyy-MM-dd'T'HH:mm:ssXXX"), 표: 표, 정책조건: 조건, 수집상태: p.getProperty('BCRM_LAST') || '' };
  const text = JSON.stringify(out);
  if (file) file.setContent(text); else folder.createFile(PRICE_FILE, text, 'application/json');
  p.setProperty('PRICE_KEY', 지문);
  return out;
}
