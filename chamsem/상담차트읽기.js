"use strict";
/* ============================================================
   상담차트(앱스 스크립트 「호갱약방 상담차트」 · 고객대장 「상담기록」 탭) → 참셈 문진 (2026-12-15)
   - 상담차트가 저장한 화면 값 전체(상담 내용(전체) JSON, ver "진맥 v1")를 참셈 셀프 문진과 같은 모양(문진 사전 판 2)으로 바꿉니다.
     그래서 참셈 「대기 손님」에 셀프 문진 손님과 나란히 뜨고, 불러오기 · 색 표시 · 꼭 채울 칸 · 진단이 그대로 됩니다.
   - 참셈 엔진은 한 집을 「한 통신사」로 계산합니다 → 가족이 통신사가 다르면 통신사별로 묶음을 나눕니다 (대표 손님 묶음이 먼저).
   - 엔진이 아직 계산에 못 쓰는 칸은 버리지 않고 「못쓰는칸」으로 돌려줍니다 → 상담사 화면에 몇 개인지 보입니다 (CLAUDE.md 원칙 9).
   - 숫자를 만들지 않습니다. 글에서 숫자를 읽을 수 없으면 「모름」으로 둡니다 (원칙 2).
   브라우저(참셈) · node(검사) · Apps Script(CRM, 참셈문진.gs에 묶임) 공용.
   ============================================================ */

const 차트_판 = "진맥 v1";

function 차트_통신사(c){ c = String(c||""); return /^SK/.test(c)?"SK" : /^KT/.test(c)?"KT" : /^LG/.test(c)?"LG" : /^알뜰/.test(c)?"알뜰" : ""; }
function 차트_빈(v){ return v==null || String(v).trim()===""; }
function 차트_없음(v){ return /^(없음|끝남|없어요|0)$/.test(String(v||"").trim()); }
function 차트_모름(v){ return /^모름$/.test(String(v||"").trim()); }

/* "4만" → 40000 · "60만원" → 600000 · "91,520" → 91520 · "1.5만" → 15000. 못 읽으면 null */
function 차트_금액(글){
  const s = String(글||"").replace(/,/g,"").trim(); if(!s) return null;
  const m = s.match(/(\d+(?:\.\d+)?)\s*(만)?/); if(!m) return null;
  const n = parseFloat(m[1]) * (m[2] ? 10000 : 1);
  return isFinite(n) ? Math.round(n) : null;
}
/* 남은 할부금 글 → {있음, 월, 잔액}. "월 4만 · 잔액 60만" / "없음" / "모름" / "60만"(잔액으로 봄) */
function 차트_할부(글){
  if(차트_빈(글) || 차트_모름(글)) return null;
  if(차트_없음(글)) return {있음:false, 월:null, 잔액:null, 남은개월:null};
  const s = String(글).replace(/,/g,"");
  const 월 = (s.match(/월\s*([\d.]+\s*만?)/)||[])[1], 잔 = (s.match(/잔액\s*([\d.]+\s*만?)/)||[])[1];
  const 하나 = !월 && !잔 ? 차트_금액(s) : null;
  return {있음:true, 월: 월 ? 차트_금액(월) : null, 잔액: 잔 ? 차트_금액(잔) : 하나, 남은개월:null};
}
/* 약정 끝 글 → {약정개월, 남은개월}. "끝남" → 남은 0 · "2027-05" · "2027.5" · "20270519" · "27년 5월" */
function 차트_약정(글, 오늘){
  if(차트_빈(글) || 차트_모름(글)) return null;
  if(/끝/.test(글)) return {약정개월:24, 남은개월:0};
  const s = String(글).replace(/\s/g,"");
  let y, m;
  let k = s.match(/^(\d{4})[-./]?(\d{1,2})/) || s.match(/^(\d{2})년(\d{1,2})월/);
  if(!k) return null;
  y = +k[1]; m = +k[2]; if(y < 100) y += 2000;
  if(!(m>=1 && m<=12)) return null;
  const t = String(오늘||"").match(/^(\d{4})-(\d{2})/); if(!t) return null;
  const 남 = (y - +t[1]) * 12 + (m - +t[2]);
  return {약정개월:24, 남은개월: Math.max(0, Math.min(36, 남))};
}
/* 결합 글 → 문진 결합 값. 이름은 문진 결합 목록과 맞을 때만 (추측 금지 — 못 맞추면 이름 null = 모름) */
const 차트_결합말 = {SK:[["요즘가족","SK_요즘가족"]], KT:[["총액","KT_총액결합"],["프리미엄","KT_프리미엄가족결합"]], LG:[["투게더","LG_투게더"],["참쉬운","LG_참쉬운"]]};
function 차트_결합(글, 사){
  if(차트_빈(글) || 차트_모름(글)) return null;
  if(차트_없음(글)) return {있음:false, 이름:null};
  const s = String(글).replace(/\s/g,""), 찾 = (차트_결합말[사]||[]).filter(([w])=>s.includes(w));
  return {있음:true, 이름: 찾.length===1 ? 찾[0][1] : null};
}
/* 기종 글 → 참셈 기종 이름 (정확히 하나로 좁혀질 때만). "s26" → 갤럭시 S26 · "폴드8울트라512" → 갤럭시 Z 폴드8 울트라 (512GB) */
function 차트_기종깎기(s){
  return String(s||"").toLowerCase()
    .replace(/갤럭시|galaxy|samsung|삼성/g,"").replace(/iphone|ip(?=\s|\d)/g,"아이폰")
    .replace(/플러스|plus/g,"+").replace(/ultra/g,"울트라").replace(/pro/g,"프로").replace(/max/g,"맥스").replace(/fold/g,"폴드").replace(/flip/g,"플립")
    .replace(/z\s*(?=폴드|플립)/g,"")
    .replace(/(\d+)\s*(gb|g|기가)\b/g,"$1").replace(/1tb|1t\b/g,"1024").replace(/new/g,"")
    .replace(/[\s()\[\]·\-_]/g,"");
}
function 차트_기종찾기(글, 목록){
  if(차트_빈(글) || !목록 || !목록.length) return "";
  const q = 차트_기종깎기(글); if(!q) return "";
  const 깎 = 목록.map(n=>[n, 차트_기종깎기(n)]);
  const 같 = 깎.filter(([,k])=>k===q); if(같.length===1) return 같[0][0];
  // 앞이 같을 때: 모델 번호까지 적었을 때만 (「폴드」만으로 폴드8을 고르지 않음 · 「s2」로 s26을 고르지 않음)
  if(!/\d/.test(q)) return "";
  const 시작 = 깎.filter(([,k])=>k.startsWith(q) && !/^\d/.test(k.slice(q.length))); if(!시작.length) return "";
  const 짧 = Math.min(...시작.map(([,k])=>k.length)), 가장 = 시작.filter(([,k])=>k.length===짧);
  return 가장.length===1 ? 가장[0][0] : "";
}
const 차트_폰상태 = {"깨끗함":"A-", "보통":"B", "파손·고장":"액파"};

/* 상담 한 건 → 가족 설계표에 넣을 「가족」 (가족설계표.js) — 통신사가 섞여 있어도 쪼개지 않고 한 가족으로 (2026-12-18)
   d = 상담 내용(전체) JSON · 목록 = 문진목록(요금제 정가) · 기종들 = 엔진 공통기종목록()
   적힌 그대로만 옮깁니다. 모르는 칸은 null. 요금(bill)은 손님이 적은 값이라 정가를 적었을 수 있습니다 — 청구액 맞대기가 따로 봅니다. */
function 차트_기종넓게(글, 기종들){
  const 한 = 차트_기종찾기(글, 기종들); if(한) return 한;
  if(차트_빈(글) || !기종들 || !기종들.length) return "";
  const q = 차트_기종깎기(글).replace(/(\d)(기가|gb|g)$/, "$1"); if(!q) return "";
  const 깎 = 기종들.map(n=>[n, 차트_기종깎기(n)]);
  // ① 용량을 뗀 이름이 목록의 기본판과 같을 때 — 256이라고 적었고 목록 이름에 용량이 없거나 256일 때만 ("s26 256기가" → 갤럭시 S26)
  const 용 = (q.match(/(128|256|512|1024)$/)||[])[1], 몸 = 용 ? q.slice(0, -용.length) : q;
  if(용==="256"){ const 꼭 = 깎.filter(([,k])=>k===몸); if(꼭.length===1) return 꼭[0][0]; const x = 깎.filter(([,k])=>k===몸+"256"); if(x.length===1) return x[0][0]; }
  // ② 숫자가 없는 이름인데 목록에 그 이름으로 시작하는 기종이 딱 하나이고 나머지가 용량뿐일 때 ("아이폰듀오" → 아이폰 듀오 (256GB))
  const 시 = 깎.filter(([,k])=>k.startsWith(몸) && /^\d*$/.test(k.slice(몸.length)));
  if(시.length===1 && (!용 || 시[0][1]===몸+용)) return 시[0][0];
  // ③ 용량을 안 적었는데 같은 이름이 용량만 다르게 여럿이면 기본 용량(256 · 용량 표시 없음)으로 — 통신사마다 표기가 달라 같은 기종이 두 번 나오는 것도 여기서 하나로
  if(!용 && 시.length>1){ const 기 = 시.filter(([,k])=>k===몸 || k===몸+"256"); if(기.length && new Set(시.map(([,k])=>k.slice(몸.length)||"256")).size>=1 && 기.every(([,k])=>k===몸 || k===몸+"256")) return (기.find(([n])=>/\(/.test(n)) || 기[0])[0]; }
  if(용){ const x = 시.filter(([,k])=>k===몸+용); if(x.length) return (x.find(([n])=>/\(/.test(n)) || x[0])[0]; }
  return "";
}
/* 가입이 끝나 지금 요금제 목록(242개)에는 없지만 쓰고 있는 손님이 있는 요금제의 정가 — 통신사 공식 안내로 확인한 것만 적습니다.
   LTE 프리미어 에센셜 85,000원: LG U+ 「일부 LTE 요금제 종료 안내」(2025-02-10 종료) https://www.lguplus.com/support/service/notice/2000036009
   「(청소년)」이 붙은 것도 85,000원: 공식 표에 따로 적힌 것은 못 찾았고, 12-16 가족의 앱 위약금 164,434원을 거꾸로 풀면 약 85,000원 (같은 날 엄마 130,000원 회선으로 식 확인) */
const 차트_종료요금제 = {LG:[{이름:"LTE 프리미어 에센셜", 정가:85000}]};
function 차트_종료정가(사, 이름){ const k = s=>String(s||"").replace(/\(청소년\)/,"").replace(/\s/g,"").toUpperCase(); return (차트_종료요금제[사]||[]).find(x=>k(x.이름)===k(이름)) || null; }
function 상담차트_가족(d, 오늘, 목록, 기종들){
  if(!d || d.ver!==차트_판) return null;
  const 메모 = [];
  const 사람 = (d.people||[]).map((p,i)=>{
    const 이름 = p.name || ("가족 " + (i+1)), 사 = 차트_통신사(p.carrier) || null;
    if(!사) 메모.push(`${이름}: 지금 통신사 칸이 비어 있습니다`);
    const 요금제이름 = 차트_빈(p.plan) ? null : String(p.plan).split(" · ")[0].trim();
    const 찾 = 요금제이름 && 사 && 목록 && 목록.요금제 && 목록.요금제[사] ? 목록.요금제[사].find(x=>x.이름===요금제이름) || 차트_종료정가(사, 요금제이름) : null;
    const 약 = 차트_약정(p.end, 오늘), 선약중 = p.contract==="선택약정" && !(약 && 약.남은개월===0);
    const 약정없음 = !p.contract || /없음/.test(p.contract) || !!(약 && 약.남은개월===0);
    const 위 = 차트_없음(p.fee) ? 0 : 차트_모름(p.fee) ? null : 차트_빈(p.fee) ? (약정없음 ? 0 : null) : 차트_금액(p.fee);
    const 새폰 = /새 폰/.test(p.phonePlan||""), 기종 = 새폰 ? (차트_기종넓게(p.want, 기종들) || null) : null;
    const 쓴 = String(p.use||"").replace(/[^\d.]/g,"");
    return {이름, 통신사:사, 요금: 차트_모름(p.bill) ? null : 차트_금액(p.bill), 요금제이름, 요금제정가: 찾 ? 찾.정가 : null, 선약중,
      사용GB: 쓴 ? +쓴 : null, 청소년: p.age==="19세 이하" ? true : (p.age ? false : null), 앱위약금: 위,
      새폰, 기종, 기종원글: p.want||"", 할부개월: +(String(p.months||"").replace(/\D/g,"")) || 24, 쓰던폰: p.device||"",
      약정없음: 차트_빈(p.contract) && !약 ? null : 약정없음, 약정남은: 약 ? 약.남은개월 : null};   // 소견(약정 할인 없이 쓰는 회선)용 — 약정 칸이 비어 있으면 모름(null)
  });
  let 유선 = null;
  if(d.netHave==="집에 있음"){
    const 속 = /10G/i.test(d.speed||"") ? 10000 : /1G/i.test(d.speed||"") ? 1000 : /500/.test(d.speed||"") ? 500 : /100/.test(d.speed||"") ? 100 : null;
    유선 = {있음:true, 통신사: 차트_통신사(d.netCarrier)||null, 속도:속, tv: +(String(d.tvCount||"").replace(/\D/g,"")) || 0, 요금: 차트_모름(d.netBill) ? null : 차트_금액(d.netBill)};
    if(속==null) 메모.push("인터넷 속도 칸이 비어 있습니다");
  }
  return {오늘, 기간:24, 사람, 유선, 메모};
}

/* 상담 한 건 → 통신사별 묶음 [{키, 제목, 통신사, 고객명, 연락처, 문진, 못쓰는칸}]
   d = 상담 내용(전체) JSON · 오늘 = 상담한 날 "yyyy-MM-dd" · 목록 = 문진목록 {요금제:{SK:[{이름,정가}]}, 기종:[…]} */
function 상담차트_묶음(d, 오늘, 목록){
  if(!d || d.ver!==차트_판) return [];
  const 사람 = (d.people||[]).filter(p=>p && (p.name || p.phone));
  if(!사람.length) return [];
  const 무리 = {};   // 통신사 → [사람 번호]
  사람.forEach((p,i)=>{ const 사 = 차트_통신사(p.carrier) || "?"; (무리[사] = 무리[사] || []).push(i); });
  const 순서 = Object.keys(무리).sort((a,b)=>(무리[b].includes(0)?1:0)-(무리[a].includes(0)?1:0) || 무리[a][0]-무리[b][0]);
  const 둘이상 = 순서.length > 1, 가족이름 = (사람[0].name||"") + "네";
  return 순서.map(사=>{
    const 몫 = 무리[사].slice(0, 6).map(i=>사람[i]), 첫 = 몫[0], 대표묶음 = 무리[사].includes(0);
    const 답 = {}, 넣 = (k, v, 출처) => { if(v!==undefined) 답[k] = v===null ? {값:null, 상태:"모름", 출처:출처||"상담차트"} : {값:v, 상태:"답", 출처:출처||"상담차트"}; };
    const 못 = [], 덧 = {사람: 몫.map(()=>({})), 유선실제청구: null};
    넣("이름", 첫.name || "");
    넣("연락처", 첫.phone || "");
    if(사!=="?") 넣("통신사", 사);
    넣("인원", 몫.length);
    몫.forEach((p,i)=>{
      const 누 = p.name || ("가족 " + (i+1));
      // 요금제: 상담차트는 "이름 · 묶음"으로 저장 → 이름으로 공개 정가 찾기
      if(!차트_빈(p.plan)){
        const 이름 = String(p.plan).split(" · ")[0].trim();
        const 찾 = 목록 && 목록.요금제 && 목록.요금제[사] ? 목록.요금제[사].find(x=>x.이름===이름) : null;
        넣(`사람.${i}.요금제`, {이름, 정가: 찾 ? 찾.정가 : null});
      }
      if(String(p.use||"").replace(/\D/g,"")) 넣(`사람.${i}.데이터`, +String(p.use).replace(/\D/g,""));
      if(p.contract==="선택약정") 넣(`사람.${i}.선약`, true);
      else if(p.contract==="공시지원금" || p.contract==="무약정") 넣(`사람.${i}.선약`, false);
      else if(p.contract==="모름") 넣(`사람.${i}.선약`, null);
      const 할 = 차트_할부(p.left); if(할) 넣(`사람.${i}.할부`, 할); else if(차트_모름(p.left)) 넣(`사람.${i}.할부`, null);
      if(p.contract==="선택약정" || p.contract==="공시지원금"){ const 약 = 차트_약정(p.end, 오늘); if(약) 넣(`사람.${i}.약정`, 약); }
      if(i===0){
        const 계획 = p.phonePlan || "";
        if(계획==="새 폰으로 바꿀래요"){ const 기 = 차트_기종찾기(p.want, 목록 && 목록.기종); 넣("희망폰", {바꿈:true, 기종: 기 || null}); if(p.want && !기) 못.push(`${누} 원하는 기종 「${p.want}」 — 참셈 기종 목록과 못 맞춤 (상담사가 고름)`); }
        else if(계획==="지금 폰 그대로 쓸래요") 넣("희망폰", {바꿈:false, 기종:null});
        if(!차트_빈(p.device)) 넣("지금폰", {기종:String(p.device).trim(), 상태: 차트_폰상태[p.cond] || null});
      } else if(p.phonePlan){
        못.push(`${누} 폰 계획 「${p.phonePlan}」${p.want?" · "+p.want:""} — 참셈은 대표 한 사람 폰만 바꿈`);
      }
      // 엔진이 아직 못 쓰는 사람 칸
      // 앱 화면 「오늘 해지하면 내는 돈」 → 엔진 앱위약금(앱 값이 계산보다 우선 · 11-27 보스). 약정 방식에 맞는 칸에 넣음. 「없음」·약정 「끝남」은 0원
      const 앱칸 = p.contract==="공시지원금" ? "공시" : p.contract==="선택약정" ? "선약" : null;
      if(앱칸){
        const 값 = 차트_없음(p.fee) || (차트_빈(p.fee) && /끝/.test(p.end||"")) ? 0 : (차트_빈(p.fee) || 차트_모름(p.fee)) ? null : 차트_금액(p.fee);
        if(값!=null) 덧.사람[i].앱위약금 = {[앱칸]: 값};
      }
      // 실제 청구액 → 진단 뒤 「청구액 맞대기」 (12-06 맞음의 기준: 매달 청구액 원 단위)
      const 청 = 차트_금액(p.bill); if(청!=null && !차트_모름(p.bill)) 덧.사람[i].실제청구 = 청;
      if(p.age) 못.push(`${누} 나이대 ${p.age} — 나이별 요금제 계산 없음`);
      if(p.welfare==="복지할인 받음") 못.push(`${누} 복지할인 받음 — 계산에 안 들어감`);
      if(p.owner==="다른 가족 명의") 못.push(`${누} 다른 가족 명의 — 준비할 것에만 적어야 함`);
      if(p.months || p.insure) 못.push(`${누} 새 폰값 ${p.months||"-"} · 보험 ${p.insure||"-"} — 할부 개월·보험료 고르기 없음`);
      if(i>0 && p.moveP==="이번엔 안 됨") 못.push(`${누} 이번엔 안 바꿈 — 엔진은 가족 전원이 같이 옮긴다고 셈`);
      if(사==="알뜰" && p.mvno) 못.push(`${누} 알뜰 ${p.mvno} — 알뜰 회사·망별 계산 없음`);
    });
    if(무리[사].length > 6) 못.push(`같은 통신사 가족이 ${무리[사].length}명 — 참셈은 6명까지`);
    // 결합 · 인터넷은 집 단위 (대표 손님 기준)
    if(대표묶음 || !둘이상){
      const 결 = 차트_결합(사람[0].combo, 사); if(결) 넣("결합", 결); else if(차트_모름(사람[0].combo)) 넣("결합", null);
      if(결 && 결.있음 && !결.이름) 못.push(`결합 「${사람[0].combo}」 — 참셈 결합 목록과 못 맞춤 (상담사가 고름)`);
      const h = d.netHave || "";
      if(h==="집에 있음"){ const 월 = 차트_모름(d.netBill) ? null : 차트_금액(d.netBill); 넣("인터넷", {있음:true, 월}); 덧.유선실제청구 = 월; }
      else if(h==="없음" || h==="놓을 생각 있음") 넣("인터넷", {있음:false, 월:null});
      else if(h==="가족 집에 있음"){ 넣("인터넷", {있음:false, 월:null}); 못.push("가족 집 인터넷 — 결합에 쓸 수 있는지 계산 없음"); }
      if(h==="집에 있음" || h==="가족 집에 있음"){
        const 구성 = [d.netCarrier, d.speed, d.tvCount, d.tvGrade, d.settop].filter(Boolean).join(" · ");
        if(구성) 못.push(`인터넷 구성 ${구성} — 인터넷 길(갈아타기·재약정) 계산 없음, 월 요금만 기준선에 씀`);
        if(d.netAge==="가입한 지 1년 안 됨") 못.push(`인터넷 가입 1년 안 됨${d.netGift?" · 사은품 "+d.netGift:""} — 사은품 반환 계산 안 붙음`);
      }
      if(h==="놓을 생각 있음") 못.push("인터넷 새로 놓기 — 계산 없음");
    } else {
      못.push(`결합 · 집 인터넷은 대표 손님 묶음에서만 봄 (이 묶음은 ${사} 따로 계산)`);
    }
    if(대표묶음){
      if(d.when==="오늘 꼭 (쓰던 폰 고장 등)") 못.push("오늘 꼭 개통 — 당일 개통 길 표시 없음");
      (d.otts||[]).filter(x=>x!=="없음").forEach(x=>못.push(`구독 ${x} — 요금제 포함 OTT 빼기 계산 없음`));
      (d.need||[]).forEach(x=>못.push(`사정: ${x} — 차액 옆 안내 없음`));
      if(d.card==="매달 카드 쓰는 금액 있음") 못.push("제휴카드 대상 — 「카드 쓰시면 ○원 더」 줄 없음");
    }
    const 문 = {판:"참셈 문진 v2", 세션:null, 시작:null, 출처:"상담차트",
      동의:{개인정보: !!d.consent, 혜택: d.ad ? true : null, 시각:null}, 답, 사진:[], 다름:[]};
    const 이름들 = 몫.map(p=>p.name).filter(Boolean).join("·");
    return {키: 사, 통신사: 사, 고객명: 첫.name || "", 연락처: 첫.phone || "",
      제목: 둘이상 ? `${가족이름} · ${사==="?"?"통신사 모름":사} ${몫.length}명 (${이름들})` : `${가족이름} · ${몫.length}명`,
      문진: 문, 못쓰는칸: 못, 덧};
  });
}

if(typeof module!=="undefined") module.exports = {상담차트_가족, 차트_기종넓게, 상담차트_묶음, 차트_할부, 차트_약정, 차트_결합, 차트_기종찾기, 차트_금액};
