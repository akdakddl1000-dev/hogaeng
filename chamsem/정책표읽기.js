"use strict";
/* ============================================================
   정책표 읽기 — CRM 시트 「정책표」에서 온 오늘 단가표를 참셈 단가표로 (브라우저 · node 공용 · 2026-12-22)
   · 단가표를 가져오는 일은 실전업무처리의 「단가표 수집 키트」가 합니다 (BCRM SK·KT 통합 엑셀 · LG 안성 카톡 사진 → 「정책표」 탭).
     CRM이 그 탭의 최신 줄을 public_get 답의 「단가표」로 내주고(crm/참셈단가표_서버.js), 여기서 참셈 표로 바꿉니다.
   · 새 변환 규칙을 만들지 않습니다: 줄을 「엑셀표읽기()」가 내는 것과 같은 모양(읽음)으로 되돌린 뒤 기존 「엑셀로단가표()」에 넣습니다.
     → 기종 이름 맞추기 · 구간 맞추기 · 처음 보는 구간이면 멈춤 · 새 기종 출고가 찾기가 손으로 엑셀을 넣을 때와 똑같이 돕니다.
   · 표의 날짜는 「오늘」이 아니라 그 단가표의 시각입니다 — 7일 기한(원칙 6)이 진짜 단가표 날짜에서 셉니다.
   · 금액은 원 → 만 원(참셈 표 단위). 줄이 없는 칸은 null(확인 필요) — 0으로 채우지 않습니다.
   · LG 안성 표의 구간 이름(115K·95K·75K·61K·44K·33K)은 참셈 LG 표의 군(115군·95군…)으로 읽습니다.
   · 아직 안 쓰는 것(2단계): 유선·유심단독 줄, SK-본점 같은 특별 채널, 「정책조건」 탭(별도정책 가산·차감). 받아서 그대로 들고만 있습니다.
   · RB가 들어 있습니다 — 손님 화면은 이 파일을 불러오지 않습니다.
   ============================================================ */
const 정책표_무선방식 = ["공통지원금", "선택약정"];
const 정책표_쓰는채널 = {SK: c => /^SK-T\d$/.test(c), KT: c => /^KT-/.test(c), LG: c => c === "LG-안성"};
const 정책표_사업자 = {SK: () => "SK_통합", KT: 채널들 => "KT_" + (채널들[0]||"").replace(/^KT-/, ""), LG: 채널들 => "LG_" + (채널들[0]||"").replace(/^LG-/, "")};

/* 통신사 묶음 하나({통신사, 시각:{채널|방식: 시각}, 파일:{채널|방식: 파일 이름}, 줄:[[채널, 지원방식, 모델, 모델코드, 구간, 유형, 금액(원)]]}) → 엑셀표읽기()와 같은 모양 */
function 정책표_읽음(묶음){
  const T = 묶음.통신사, 쓰나 = 정책표_쓰는채널[T], 문제 = [];
  if(!쓰나) return {통신사:T, 문제:[`통신사 「${T}」를 모릅니다`], 구역:[], 채널:[], 안쓴:{}};
  const 안쓴 = {};   // 무선 단가가 아닌 줄(유선·유심단독) · 참셈 표에 자리가 없는 채널 — 지금은 세기만
  const 무선 = (묶음.줄||[]).filter(r=>{
    if(!정책표_무선방식.includes(r[1])){ 안쓴[r[1]||"(방식 없음)"] = (안쓴[r[1]||"(방식 없음)"]||0) + 1; return false; }
    if(!쓰나(r[0])){ 안쓴["채널 " + r[0]] = (안쓴["채널 " + r[0]]||0) + 1; return false; }
    return true;
  });
  const 구간글 = g => { const s = String(g||"").trim().replace(/구간$/, ""); return T==="LG" && /^\d+K$/.test(s) ? s.replace(/K$/, "군") : s; };
  const 채널들 = [...new Set(무선.map(r=>r[0]))];
  const 구역 = 정책표_무선방식.map(방식=>{
    const 줄들 = 무선.filter(r=>r[1]===방식); if(!줄들.length) return null;
    const 열 = [], 열번 = new Map(), 기종들 = new Map();
    for(const r of 줄들){
      const 유 = 엑셀_유형[String(r[5]).trim()];
      if(!유){ const m = `${방식} 유형 「${r[5]}」을 모릅니다`; if(!문제.includes(m)) 문제.push(m); continue; }
      const k = r[0] + "|" + 구간글(r[4]) + "|" + 유;
      if(!열번.has(k)){ 열번.set(k, 열.length); 열.push({채널:r[0], 구간:구간글(r[4]), 유형:유, 칸:열.length}); }
      const 이름 = String(r[2]).trim();
      if(!기종들.has(이름)) 기종들.set(이름, {원이름: r[3] ? `${이름} [${r[3]}]` : 이름, 기종:이름, 칸:new Map()});
      기종들.get(이름).칸.set(열번.get(k), r[6]==null ? null : Math.round(r[6]/100)/100);   // 원 → 만 원 (소수 둘째 자리까지)
    }
    return {이름:방식, 열, 줄:[...기종들.values()].map(g=>({원이름:g.원이름, 기종:g.기종, 값:열.map((c,j)=>g.칸.has(j) ? g.칸.get(j) : null)}))};
  }).filter(Boolean);
  if(!구역.length) 문제.push(`${T} 무선 단가 줄이 없습니다`);
  const 쓴키 = k => { const [채, 방] = String(k).split("|"); return 쓰나(채) && 정책표_무선방식.includes(방); };
  const 시각들 = Object.entries(묶음.시각||{}).filter(([k])=>쓴키(k)).map(x=>x[1]).sort();
  const 파일들 = [...new Set(Object.entries(묶음.파일||{}).filter(([k])=>쓴키(k)).map(x=>x[1]))];
  return {시트:"정책표", 사업자:(정책표_사업자[T]||(()=>null))(채널들), 통신사:T, 채널:채널들, 구역, 빈시트:[], 문제, 머리칸:[],
    시각:{가장이른:시각들[0]||null, 가장늦은:시각들[시각들.length-1]||null}, 파일:파일들, 안쓴};
}

/* CRM 답(단가표) → 단가표들에 끼움. 돌려주는 것: {표날:{SK,KT,LG}, 시각:{}, 채널표:{KT:{레드,실버}}, 보고:[…], 문제:[…]} */
function 정책표끼우기(응답){
  const out = {표날:{}, 시각:{}, 키:{}, 채널표:{}, 보고:[], 문제:[], 안쓴:{}};
  if(!응답 || 응답.오류 || !Array.isArray(응답.표)){ out.문제.push(응답 && 응답.오류 ? "CRM이 정책표를 못 읽었습니다: " + 응답.오류 : "CRM 답에 단가표가 없습니다"); return out; }
  for(const 묶음 of 응답.표){
    const T = 묶음.통신사; if(!정책표_쓰는채널[T]) continue;
    const 읽 = 정책표_읽음(묶음); out.안쓴[T] = 읽.안쓴;
    if(!읽.구역.length){ out.문제.push(`${T}: 무선 단가 줄이 없습니다`); continue; }
    // 한 통신사 안에서 채널·방식마다 시각이 다르면(새 표가 일부만 들어옴) 섞어 쓰지 않고 멈춤
    if(읽.시각.가장이른 !== 읽.시각.가장늦은){ out.문제.push(`${T}: 채널·방식마다 단가표 시각이 다릅니다 (${읽.시각.가장이른} ~ ${읽.시각.가장늦은}) — 반영 안 함`); continue; }
    const 시각 = 읽.시각.가장늦은, 날 = 시각 ? 시각.slice(0, 10) : null;
    if(!날){ out.문제.push(`${T}: 단가표 시각을 모릅니다 — 반영 안 함`); continue; }
    const 파일 = 읽.파일.slice(-1)[0] || "정책표", r = 엑셀로단가표(읽, 날, 파일);
    if(!r.반영){ out.문제.push(`${T}: 반영 안 함 — ${r.이유}`); continue; }
    r.표.출처 = `CRM 정책표 · ${파일} (단가표 ${시각})`; r.표.자동수집 = true;
    r.표.메모 = `정책표에서 자동으로 받음 (단가표 ${시각}). ` + String(r.표.메모||"").replace(/^엑셀 넣기로 입력 \([^)]*\)\.\s*/, "");
    단가표들[단가표키(r.표)] = r.표;
    out.표날[T] = 날; out.시각[T] = 시각; out.키[T] = 단가표키(r.표);
    out.보고.push(`${T} 단가표 ${시각} · ${r.셈.채움}칸${r.셈.빈칸 ? " · 빈칸 " + r.셈.빈칸 : ""}${r.셈.새기종.length ? " · 새 기종 " + r.셈.새기종.length : ""} (${파일})`);
    // 채널이 여럿인 한 표(KT 레드·실버): 채널마다 따로 — 가족 설계표가 한 건을 한 채널로 셈 (12-18 보스)
    if(읽.채널.length > 1 && r.표.값.RB && r.표.값.RB.유통망){
      const o = {}; 읽.채널.forEach(c=>{ const x = 엑셀로단가표(읽, 날, 파일, c); if(x.반영){ x.표.출처 = r.표.출처; o[String(c).replace(/^[A-Z]+-/, "")] = x.표; } });
      if(Object.keys(o).length > 1) out.채널표[T] = {날짜:날, 표:o};
    }
  }
  return out;
}

/* 공개 정보 묶음(public_get의 data) → 공통지원금 줄 + 날짜 (오늘자료 묶음의 「공개」와 같은 모양) */
function 정책표_공개(data){
  if(data && Array.isArray(data.공개) && data.날짜) return data;   // 이미 줄인 것(이 컴퓨터에 보관한 사본)
  if(!data || !Array.isArray(data.값) || !data.수집시각) return null;
  return {날짜:String(data.수집시각).slice(0, 10),
    공개:data.값.filter(x=>x.종류==="공통지원금" && x.값!=null).map(x=>({통신사:x.통신사, 기종:x.기종, 유형:x.유형, 구간:x.구간, 월:x.요금제 ? x.요금제.월 : null, 값:x.값}))};
}

/* 이 컴퓨터에 보관 — 참셈 상담사 화면(참셈.html)과 상담 화면(상담.html)이 같이 씀. CRM에 못 닿으면 마지막으로 받은 것으로 (기한은 단가표 날짜에서 그대로 셈) */
const 정책표_보관키 = "참셈_받은자료";
function 정책표_보관(답){   // 답 = public_get 답 {data, 단가표}
  const 전 = 정책표_꺼내기() || {}, 새 = {받은때:new Date().toISOString(), 단가표:답.단가표 && !답.단가표.오류 && Array.isArray(답.단가표.표) ? 답.단가표 : (전.단가표||null), 공개:정책표_공개(답.data) || 전.공개 || null, 오류:답.단가표 && 답.단가표.오류 || null};
  try { localStorage.setItem(정책표_보관키, JSON.stringify(새)); } catch(e){ try { localStorage.setItem(정책표_보관키, JSON.stringify(Object.assign({}, 새, {공개:null}))); } catch(e2){} }
  return 새;
}
function 정책표_꺼내기(){ try { return JSON.parse(localStorage.getItem(정책표_보관키)||"null"); } catch(e){ return null; } }

if(typeof module!=="undefined") module.exports = {정책표_읽음, 정책표끼우기, 정책표_공개, 정책표_보관, 정책표_꺼내기};
