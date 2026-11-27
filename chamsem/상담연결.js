"use strict";
/* ============================================================
   상담사 화면 → 고객 화면 · 처방전 · CRM
   · 셋 다 고객데이터.js의 「고객용결과」만 받습니다 (마진·도매 RB 없는 객체).
   · 보내기 전에 「고객데이터검사」로 한 번 더 걸러, 금지 키·말이 하나라도 있으면 보내지 않습니다.
   · CRM: 운영 중인 Apps Script 「호갱약방 CRM」 v3.0 doPost — stage "quote"(처방전 → 접수고객).
     웹앱 주소·토큰은 이 컴퓨터(localStorage)에만 둡니다. 저장소에 넣지 않습니다.
   ============================================================ */
const CRM_설정키 = "참셈_CRM";
const 통신사코드 = {SK:"SKT", KT:"KT", LG:"LG U+", 알뜰:"알뜰"};

/* CRM에 보낼 내용 (순수 함수 — node 검사용) */
function CRM내용(d, 손님){
  const 일 = d.갈래.find(g=>g.이름===d.추천) || null;
  const 종류 = 일 ? ({재약정:"재약정", 기기변경:"기기변경", 번호이동:"번호이동", 유심이동:"유심 번호이동"}[일.종류] || 일.종류) : "현상유지";
  const 사 = 일 && 일.대상 ? (일.대상==="알뜰폰" ? "알뜰" : 일.대상) : d.가구.통신사;
  const 요약 = 일
    ? `참셈 ${d.기준일} · ${일.이름}${일.확정?"":"(예상)"} · ${d.기간}개월 ${일.총액.toLocaleString("ko-KR")}원 · 지금 그대로 ${d.기준선.총액.toLocaleString("ko-KR")}원 · ${일.아낌.toLocaleString("ko-KR")}원 아낌` + (일.기기 ? ` · ${일.기기.기종}` : "")
    : !d.기준선 ? `참셈 ${d.기준일} · 아직 계산 못 함 (확인 필요: ${(d.단서||[]).slice(0,3).join(" / ")})`
    : `참셈 ${d.기준일} · 권해 드릴 갈래 없음 · 지금 그대로 ${d.기간}개월 ${d.기준선.총액.toLocaleString("ko-KR")}원` + (d.못함.length ? ` · 못 센 갈래 ${d.못함.length}개` : "");
  const 차이 = ((d.관문||{}).차이||[]).map(x=>`${x.이름} 앱 ${x.앱.toLocaleString("ko-KR")} · 예상 ${x.예상.toLocaleString("ko-KR")} (차이 ${x.차.toLocaleString("ko-KR")})`);
  const 요약끝 = 요약 + (차이.length ? ` · 위약금 앱/예상 차이: ${차이.join(" / ")}` : "");
  return {
    stage: "quote",
    customer: {name:(손님.이름||"").trim(), phone:(손님.연락처||"").trim(), kind:"무선",
      carrier: 통신사코드[사] || 사, type: 종류, summary: 요약끝, staff:(손님.상담사||"").trim(), memo:(손님.메모||"").trim()},
    diagnosis: d    // CRM 패치(crm/참셈연결_패치.md)를 붙이면 「일정데이터」에 통째로 남습니다. 안 붙여도 위 summary는 남습니다.
  };
}

/* 손님 화면 자료 날짜 — 요금제표 판 · 매장 알뜰 · 알뜰 요금 확인일 (엔진 자료에서 날짜만 옮김) */
function 손님화면메타(입력){
  const m = {가구통신사: 입력 && 입력.통신사};
  try{ const t = String(((요금제DB||{}).출처||{}).plans||""); const d = t.match(/(\d{4})\.(\d{2})\.\d{2}~(\d{2})\.(\d{2})/); m.요금제표 = d ? `${d[1]}-${d[3]}-${d[4]}` : null; }catch(e){}
  try{ m.매장알뜰 = (typeof 알뜰매장DB!=="undefined" && 알뜰매장DB.취득일) || null; }catch(e){}
  try{ m.알뜰 = ((요금제DB||{}).알뜰||{}).취득일 || null; }catch(e){}
  return m;
}
function 손님정보(){
  const v = id => (document.getElementById(id)||{}).value || "";
  return {이름:v("고객명"), 연락처:v("고객연락처"), 상담사:v("상담사"), 메모:v("상담메모")};
}
function 고객데이터만들기(){
  const 진 = window.__진단;
  if(!진) return null;
  const L = 진단잠금(ISO(new Date()));   // 기한 지난 통신사는 엔진이 새 폰 길을 「확인 필요」로 둠 (베타 11-27)
  const d = 고객용결과(진.입력, 진.R, {오늘:ISO(new Date()), 고객명:손님정보().이름.trim()||null, 빈값:진.빈값||[],
    공시취득일:공시.공시지원금.취득일, 공시기한:창고.신선도.공통지원금,
    단가표:L.표들.map(x=>({통신사:x.통신사, 취득일:x.취득일})), ...손님화면메타(진.입력)});
  const 걸림 = 고객데이터검사(d);
  if(걸림.length){ alert("손님에게 넘기면 안 되는 값이 섞여 보내지 않았습니다:\n" + 걸림.join("\n")); return null; }
  return d;
}

let 고객창 = null, 처방창 = null, 브리핑창 = null, 손님창 = null;
function 고객화면보내기(){
  const d = 고객데이터만들기();
  if(!d) return null;
  try{ localStorage.setItem("참셈_고객화면", JSON.stringify({데이터:d, 시각:Date.now()})); }catch(e){}
  [고객창, 처방창, 브리핑창, 손님창].forEach(w=>{ try{ if(w && !w.closed) w.postMessage({종류:"참셈진단", 데이터:d}, "*"); }catch(e){} });
  return d;
}
function 진단먼저(){
  if(!window.__진단){ alert("먼저 위쪽 「진단하기」를 눌러 주십시오."); return false; }
  return true;
}
function 고객화면열기(){
  고객창 = window.open("고객.html", "참셈고객");
  if(진단먼저()) setTimeout(고객화면보내기, 600);
}
/* 「손님에게 보여주기」 — 손님 화면 한 장(손님화면.html)을 이 손님 결과로 엽니다.
   두 번째 모니터가 오른쪽에 있으면 그쪽에 띄웁니다 (창을 끌어 옮기고 F11로 전체 화면도 됩니다). */
function 손님화면열기(){
  if(!진단먼저()) return;
  const 넓 = (screen.availWidth||1280), 옆 = (window.screenX||0) + (window.outerWidth||넓);
  const 특징 = `popup=yes,left=${옆},top=0,width=${Math.min(1400, 넓)},height=${screen.availHeight||900}`;
  손님창 = window.open("손님화면.html", "참셈손님화면", 특징) || window.open("손님화면.html", "참셈손님화면");
  고객화면보내기();
  setTimeout(고객화면보내기, 600); setTimeout(고객화면보내기, 1500);
}
function 브리핑열기(){
  브리핑창 = window.open("브리핑.html", "참셈브리핑");
  if(진단먼저()) setTimeout(고객화면보내기, 600);
}
function 처방전열기(){
  if(!진단먼저()) return;
  처방창 = window.open("처방전.html", "참셈처방전");
  setTimeout(고객화면보내기, 600);
  CRM자동저장();
}
/* 처방전을 열면 CRM 「접수고객」에 자동 저장 — CRM 주소·토큰과 손님 이름·연락처가 있을 때만, 창을 띄우지 않고 바에 결과만 (같은 진단은 한 번만) */
let CRM_자동_마지막 = null;
async function CRM자동저장(){
  let c = {}; try{ c = JSON.parse(localStorage.getItem(CRM_설정키)||"{}"); }catch(e){}
  const 손 = 손님정보(), 표시 = t => { const el = document.getElementById("CRM상태"); if(el) el.textContent = t; };
  if(!c.url || !c.token){ 표시("CRM 미연결 — 「CRM 저장」을 한 번 눌러 주소·토큰을 넣으면 다음부터 자동"); return; }
  if(!손.이름.trim() || !손.연락처.trim()){ 표시("CRM 자동 저장 안 함 — 고객명·연락처 없음"); return; }
  const d = 고객데이터만들기(); if(!d) return;
  const 키 = 손.연락처 + "|" + JSON.stringify(d.갈래.map(g=>g.총액));
  if(키===CRM_자동_마지막) return;
  try{
    const r = await fetch(c.url, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify({token:c.token, ...CRM내용(d, 손)})});
    const j = await r.json();
    if(j.ok){ CRM_자동_마지막 = 키; 표시(`CRM 접수고객에 저장됨 (${j.receipt_id||""})`); } else 표시("CRM 저장 실패: " + (j.error||"이유 모름"));
  }catch(e){ 표시("CRM에 닿지 못함: " + e.message); }
}

function CRM설정(){
  let c = {}; try{ c = JSON.parse(localStorage.getItem(CRM_설정키)||"{}"); }catch(e){}
  const url = prompt("CRM 웹앱 주소 (https://script.google.com/macros/s/…/exec)", c.url||"");
  if(url==null) return null;
  const token = prompt("연결 토큰 (시트 메뉴 「호갱약방 → 연결 토큰 보기」)", c.token||"");
  if(token==null) return null;
  c = {url:url.trim(), token:token.trim()};
  localStorage.setItem(CRM_설정키, JSON.stringify(c));
  return c;
}
async function CRM저장(){
  if(!진단먼저()) return;
  const 손 = 손님정보();
  if(!손.이름.trim() || !손.연락처.trim()){ alert("① 문진 맨 위 「손님」 칸에 고객명과 연락처를 넣어 주십시오 (CRM은 둘 다 있어야 받습니다)."); return; }
  let c = {}; try{ c = JSON.parse(localStorage.getItem(CRM_설정키)||"{}"); }catch(e){}
  if(!c.url || !c.token) c = CRM설정() || {};
  if(!/^https:\/\/script\.google\.com\//.test(c.url||"") || !c.token){ alert("CRM 주소·토큰이 없어 저장하지 않았습니다."); return; }
  const d = 고객데이터만들기(); if(!d) return;
  const 내용 = {token:c.token, ...CRM내용(d, 손)};
  try{
    // text/plain 이라 미리 묻기(preflight) 없이 Apps Script로 바로 갑니다
    const r = await fetch(c.url, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify(내용)});
    const j = await r.json();
    if(j.ok) alert(`CRM 「접수고객」에 저장했습니다 (${j.receipt_id||""} · ${j.status||""}${j.back?" · "+j.back:""}).`);
    else alert("CRM이 거절했습니다: " + (j.error||"이유 모름") + (/토큰/.test(j.error||"") ? "\n→ 바 오른쪽 「CRM 저장」을 다시 누르면 주소·토큰을 새로 묻습니다." : ""));
    if(!j.ok && /토큰/.test(j.error||"")) localStorage.removeItem(CRM_설정키);
  }catch(e){
    alert("CRM에 닿지 못했습니다: " + e.message + "\n인터넷 연결과 웹앱 주소를 확인해 주십시오.");
  }
}
