/* ───────── 통신사 공개 정보 보관 (2026-11-27) ─────────
   · 깃허브 액션(매일 아침 수집) → doPost public_put → 드라이브 「호갱약방_가입안내서」 폴더의 참셈_공개정보.json 하나에 덮어씀
   · 매장 참셈 화면 → doPost public_get → 그 파일을 그대로 받아 감 (팩트체크·기한 판정은 화면의 chamsem/공개정보.js가)
   · 둘 다 연결 토큰이 있어야 합니다. 마진·RB는 없습니다 (공개 페이지 값만). */
const PUBLIC_FILE = '참셈_공개정보.json';

function publicPut_(data) {
  if (!data || !data.수집시각 || !Array.isArray(data.값)) return { ok: false, error: '공개 정보 형식이 아닙니다' };
  const text = JSON.stringify(data);
  if (text.length > 20000000) return { ok: false, error: '너무 큽니다' };
  const folder = folder_();
  const it = folder.getFilesByName(PUBLIC_FILE);
  if (it.hasNext()) it.next().setContent(text);
  else folder.createFile(PUBLIC_FILE, text, 'application/json');
  return { ok: true, 수집시각: data.수집시각, 값: data.값.length };
}

function publicGet_() {
  const it = folder_().getFilesByName(PUBLIC_FILE);
  const data = it.hasNext() ? JSON.parse(it.next().getBlob().getDataAsString('UTF-8')) : null;
  // 오늘 단가표(시트 「정책표」 — 실전업무처리 단가표 수집 키트가 채움)를 같이 얹음. 못 읽어도 공개 정보는 그대로 나감
  let 단가표 = null;
  try { 단가표 = priceGet_(); } catch (e) { 단가표 = { 오류: String(e && e.message || e) }; }
  return { ok: true, data: data, 단가표: 단가표 };
}
