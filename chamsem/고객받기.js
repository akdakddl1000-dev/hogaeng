"use strict";
/* 고객 화면 · 처방전이 상담사 화면에서 데이터를 받는 곳.
   ★엔진·단가표 파일은 불러오지 않습니다 — 받는 것은 고객데이터.js가 만든 화이트리스트 객체 하나뿐입니다.
   길 두 개: ① 상담사 화면이 연 창이면 postMessage ② 같은 컴퓨터의 localStorage(「참셈_고객화면」) */
const 고객화면_키 = "참셈_고객화면";
const 원 = n => n==null ? "—" : Math.round(n).toLocaleString("ko-KR") + "원";
const 만원 = n => n==null ? "—" : (Math.round(n/1000)/10).toLocaleString("ko-KR") + "만 원";
const 이스 = t => String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const 날짜말 = s => { if(!s) return "—"; const [y,m,d] = s.split("-").map(Number); return `${y}년 ${m}월 ${d}일`; };

function 고객데이터받기(그리기){
  let 마지막 = null;
  const 받음 = (d, 새로) => { if(!d || d.판!=="참셈 고객 데이터 v1") return; const k = JSON.stringify(d); if(k===마지막) return; 마지막 = k; 그리기(d, 새로); };
  // 지난 손님 화면이 다음 손님에게 보이지 않도록 — 30분 넘은 것은 다시 띄우지 않습니다
  try{ const s = JSON.parse(localStorage.getItem(고객화면_키)||"null"); if(s && Date.now()-s.시각 < 30*60000) 받음(s.데이터, Date.now()-s.시각 < 60000); }catch(e){}
  window.addEventListener("message", e=>{ if(e.data && e.data.종류==="참셈진단") 받음(e.data.데이터, true); });
  window.addEventListener("storage", e=>{ if(e.key===고객화면_키){ try{ 받음(JSON.parse(e.newValue).데이터, true); }catch(x){} } });
  return () => 마지막;
}
