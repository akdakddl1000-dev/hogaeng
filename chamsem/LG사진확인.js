"use strict";
/* ============================================================
   LG 단가표 사진 확인 (보스 11-27 지시 18-2) — LG는 앞으로 사진으로만 받습니다. 브라우저·node 공용, 화면 코드 없음.
   ① 같은 사진을 서로 모르게 두 번 읽음 → 두 결과가 다른 칸 = 「확인 필요」
   ② 읽은 표를 직전에 확정된 LG 표(첫날은 11-26 매장 엑셀 T1)와 칸마다 비교 →
      가장 많은 칸이 움직인 폭(공통 폭)과 같은 칸은 정상, 혼자 튀는 칸만 「확인 필요」
   ③ 상담사 화면은 「확인 필요」 칸만 사진 옆에 띄움 → 고치거나 「확인」 → 반영 · 확정 표는 날짜 붙여 쌓고 다음 날 기준
   ④ 공지·유지 조건 글이 전날과 바뀌면 보스 보기에 알림
   새 금액을 만들지 않습니다 — 두 읽기 · 기준표의 값을 비교만 합니다. 「예상 값」(기준 + 공통 폭)은 참고로 보여 줄 뿐 자동으로 채우지 않습니다.
   ============================================================ */

/* 표(참셈 LG 유통망 모양) → {"기종|구간|열": 값} */
function LG_칸들(표){
  const 칸 = {}, R = ((표||{}).값||{}).RB || {};
  for(const m in (R.유통망||{})) for(const g in R.유통망[m]) (R.유통망[m][g]||[]).forEach((v,i)=>{ 칸[`${m}|${g}|${i}`] = v; });
  return 칸;
}
const LG_열이름 = ["010신규","MNP","기변"];
const LG_칸말 = k => { const [m,g,i] = k.split("|"); return `${m} · ${g==="115"?"115":g}그룹 · ${LG_열이름[+i]}`; };

/* ① 두 번 읽기 비교 — 한쪽만 읽힌 칸 · 값이 다른 칸 */
function LG_두번비교(A, B){
  const a = LG_칸들(A), b = LG_칸들(B), 다름 = [];
  for(const k of new Set([...Object.keys(a), ...Object.keys(b)])){
    const x = a[k] ?? null, y = b[k] ?? null;
    if(x===null && y===null) continue;
    if(x!==y) 다름.push({칸:k, 말:LG_칸말(k), 첫째:x, 둘째:y});
  }
  return 다름;
}

/* ② 직전 확정 표와 비교 — 공통 폭(가장 많은 차이) · 같은 폭 칸 · 튀는 칸 · 새 칸(기준에 없음) */
function LG_이동분석(오늘, 기준){
  const t = LG_칸들(오늘), b = LG_칸들(기준), 차들 = {};
  const 짝 = Object.keys(t).filter(k=>t[k]!=null && b[k]!=null);
  짝.forEach(k=>{ const d = t[k]-b[k]; 차들[d] = (차들[d]||0)+1; });
  const 공통폭 = 짝.length ? +Object.entries(차들).sort((x,y)=>y[1]-x[1] || Math.abs(+x[0])-Math.abs(+y[0]))[0][0] : null;
  const 튐 = 짝.filter(k=>t[k]-b[k]!==공통폭).map(k=>({칸:k, 말:LG_칸말(k), 오늘:t[k], 기준:b[k], 차:t[k]-b[k], 예상:b[k]+공통폭}));
  const 새칸 = Object.keys(t).filter(k=>t[k]!=null && b[k]==null).map(k=>({칸:k, 말:LG_칸말(k), 오늘:t[k]}));
  const 빠진칸 = Object.keys(b).filter(k=>b[k]!=null && t[k]==null).map(k=>({칸:k, 말:LG_칸말(k), 기준:b[k]}));
  return {공통폭, 비교칸:짝.length, 같은폭:짝.length-튐.length, 튐, 새칸, 빠진칸, 차분포:차들};
}

/* ①+② → 상담사가 볼 「확인 필요」 칸 목록 (중복 없이 · 이유 붙여) */
function LG_확인필요(첫째, 둘째, 기준){
  const 목 = new Map();
  const 넣 = (k, 이유, 덧) => { const x = 목.get(k) || {칸:k, 말:LG_칸말(k), 이유:[]}; x.이유.push(이유); Object.assign(x, 덧); 목.set(k, x); };
  LG_두번비교(첫째, 둘째).forEach(d=>넣(d.칸, `두 번 읽은 값이 다름 (${d.첫째 ?? "못 읽음"} · ${d.둘째 ?? "못 읽음"})`, {첫째:d.첫째, 둘째:d.둘째}));
  const 분 = 기준 ? LG_이동분석(첫째, 기준) : null;
  if(분) 분.튐.forEach(d=>넣(d.칸, `혼자 튐 — 기준 ${d.기준} → ${d.오늘} (${d.차>0?"+":""}${d.차}, 다른 칸은 ${분.공통폭>0?"+":""}${분.공통폭})`, {기준:d.기준, 예상:d.예상, 첫째:d.오늘}));
  return {칸:[...목.values()], 분석:분};
}

/* 「확인 필요」 묶기 — 한 기종의 모든 칸이 같은 폭으로 움직였으면(정책이 그 기종만 바뀐 것) 한 줄로 · 나머지는 칸마다 */
function LG_묶기(확){
  const 분 = 확.분석, 묶음 = [], 낱 = [];
  if(!분) return {묶음, 낱:확.칸};
  const 기종칸 = {};
  분.튐.forEach(t=>{ const m = t.칸.split("|")[0]; (기종칸[m] = 기종칸[m] || []).push(t); });
  const 묶인 = new Set();
  for(const [m, 튐들] of Object.entries(기종칸)){
    const 폭 = new Set(튐들.map(t=>t.차));
    const 두번다름 = 확.칸.some(x=>x.칸.startsWith(m+"|") && x.둘째!==undefined && x.첫째!==x.둘째);
    if(폭.size===1 && 튐들.length>=3 && !두번다름){ 묶음.push({기종:m, 칸수:튐들.length, 차:[...폭][0], 공통폭:분.공통폭, 칸들:튐들.map(t=>t.칸)}); 튐들.forEach(t=>묶인.add(t.칸)); }
  }
  확.칸.forEach(x=>{ if(!묶인.has(x.칸)) 낱.push(x); });
  return {묶음, 낱};
}

/* ④ 공지·유지 조건 글 비교 — 띄어쓰기만 다른 줄은 같은 줄 */
function LG_공지비교(오늘, 어제){
  const 맞 = s => String(s||"").replace(/\s+/g,"");
  const 어 = new Set((어제||[]).map(맞)), 오 = new Set((오늘||[]).map(맞));
  return {새로:(오늘||[]).filter(x=>!어.has(맞(x))), 없어짐:(어제||[]).filter(x=>!오.has(맞(x))), 첫날:!어제};
}

/* 확정 표 쌓기 — 날짜 키로 (덮어쓰지 않고 같은 날 다시 확정하면 그날 것을 바꿈) · 가장 최근 날짜가 다음 날 기준 */
function LG_직전확정(쌓인, 오늘){
  const 날 = Object.keys(쌓인||{}).filter(d=>!오늘 || d < 오늘).sort();
  return 날.length ? {날:날[날.length-1], 표:쌓인[날[날.length-1]]} : null;
}

if(typeof module!=="undefined") module.exports = {LG_칸들, LG_두번비교, LG_이동분석, LG_확인필요, LG_묶기, LG_공지비교, LG_직전확정};
