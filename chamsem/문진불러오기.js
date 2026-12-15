"use strict";
/* ============================================================
   상담사 화면 ① 문진 — 셀프 문진 「대기 손님」 (2026-11-27)
   CRM(munjin_list)에서 「접수」 손님을 불러와 문진 칸에 채우고, 같이 채울 칸을 색으로 보여 줍니다.
     빨강 = 빈칸(손님이 안 적음) · 노랑 = 모름 · 보라 = 사진과 손님 답이 다름 · 파란 테 = 사진에서 읽음
   칸을 고치면 색이 사라집니다. 꼭 채울 칸(통신사·결합·인터넷·사람별 요금제·선약·할부)이 남으면 「문진 확정」이 안 됩니다.
   확정하면 CRM(munjin_done)이 「상담」으로 바꾸고, 바로 진단합니다.
   12-15: 상담차트(앱스 스크립트) 손님도 같은 목록에 「상담차트」 표시로 뜹니다 (통신사별 묶음 · CRM이 chamsem/상담차트읽기.js로 바꿔 보냄).
          엔진이 아직 못 쓰는 칸은 「못 쓰는 칸 N개」로 펼쳐 볼 수 있습니다.
   ============================================================ */
var 대기 = {목록:[], 상태:"", 고른:null};
const 문색말 = {빈칸:"빈칸", 모름:"모름", 사진:"사진에서 읽음", 다름:"사진과 답이 다름"};

// drawPeople이 칸마다 부릅니다: data-m 과 색 class
function 문표(키){
  const 표 = 상태.문진 && 상태.문진.표시 ? 상태.문진.표시[키] : null;
  return `data-m="${esc(키)}"${표?` class="문-${표}" title="셀프 문진: ${esc(문색말[표]||표)}"`:""}`;
}
// 가구 칸(id로 찾는 칸)에 색 칠하기
const 문_가구칸 = ["고객명","고객연락처","carrier","bundle","netOn","netFee","want"];
function 문진표시칠하기(){
  문_가구칸.forEach(id=>{
    const el = $(id); if(!el) return;
    el.dataset.m = id;
    el.className = el.className.split(" ").filter(x=>!x.startsWith("문-")).join(" ");
    const 표 = 상태.문진 && 상태.문진.표시 ? 상태.문진.표시[id] : null;
    if(표){ el.classList.add("문-"+표); el.title = "셀프 문진: " + (문색말[표]||표); } else el.title = "";
  });
  대기손님그리기();
}
// 칸을 고치면 그 칸 표시를 지웁니다
document.addEventListener("input", 문표지우기, true);
document.addEventListener("change", 문표지우기, true);
function 문표지우기(e){
  const el = e.target; if(!el || !el.dataset || !el.dataset.m || !상태.문진) return;
  const 표 = 상태.문진.표시;
  if(표 && 표[el.dataset.m]){ delete 표[el.dataset.m]; el.className = el.className.split(" ").filter(x=>!x.startsWith("문-")).join(" "); el.title = ""; 대기손님그리기(); }
}

function 문_남은(){
  const m = 상태.문진; if(!m) return {필수:[], 나머지:[]};
  const 남 = Object.keys(m.표시).filter(k=>m.표시[k]!=="사진");
  return {필수:남.filter(k=>m.필수.includes(k)), 나머지:남.filter(k=>!m.필수.includes(k))};
}
const 문_칸이름 = k => 문진_칸이름(k);   // 이름은 문진 사전의 「짧게」에서 옵니다

function 대기손님그리기(){
  const 칸 = $("대기손님"); if(!칸) return;
  const m = 상태.문진, 남 = 문_남은();
  let h = `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
    <button class="sm" onclick="대기손님새로고침()">대기 손님 새로 고침</button>
    <span class="note">${esc(대기.상태)}</span></div>`;
  if(대기.목록.length) h += `<table style="margin-top:8px"><tr><th style="text-align:left">손님</th><th>접수</th><th>정확도</th><th></th></tr>` +
    대기.목록.map((r,i)=>`<tr${m && m.접수ID===r.receipt_id?' style="background:var(--chip)"':""}><td style="text-align:left"><b class="대기순번">${i+1}번</b> ${r.종류==="상담차트"?`<span class="note" style="border:1px solid var(--line);border-radius:6px;padding:0 5px">상담차트</span> <b>${esc(r.묶음||r.고객명)}</b>`:`<b>${esc(r.고객명)}</b>`} <span class="note">${esc(String(r.연락처).replace(/(\d{3})-?(\d{3,4})-?(\d{4})/, "$1-****-$3"))}</span></td>
      <td class="note">${esc(String(r.접수일시).slice(11,16))}</td><td class="mono">${r.정확도}%</td>
      <td><button class="sm" onclick="문진불러오기(${i})">불러오기</button></td></tr>`).join("") + `</table>`;
  if(m){
    h += `<div class="${남.필수.length?"warn-box":"ok-box"}" style="margin-top:10px">
      <b>${esc(m.묶음||m.고객명)}</b> ${m.종류==="상담차트"?"상담차트를":"문진을"} 불러왔습니다 · 정확도 ${m.정확도}% ${m.사진?`· 사진 ${m.사진}장`:""}<br>
      <span class="문범례"><span class="문-빈칸">빈칸</span><span class="문-모름">모름</span><span class="문-다름">사진과 다름</span><span class="문-사진" style="border-color:#3b6fd8">사진에서 읽음</span></span><br>` +
      (남.필수.length ? `<b>꼭 같이 채울 칸 ${남.필수.length}개:</b> ${남.필수.map(문_칸이름).map(esc).join(" · ")}<br>` : `꼭 채울 칸은 다 찼습니다.<br>`) +
      (남.나머지.length ? `<span class="note">더 채우면 좋은 칸 ${남.나머지.length}개: ${남.나머지.map(문_칸이름).map(esc).join(" · ")}</span><br>` : "") +
      ((m.못쓰는칸||[]).length ? `<details style="margin-top:6px"><summary><b>상담차트에서 받았지만 참셈이 아직 계산에 못 쓰는 칸 ${m.못쓰는칸.length}개</b> — 처방 때 상담사가 말로 챙김</summary><ul style="margin:4px 0 0;padding-left:18px">${m.못쓰는칸.map(x=>`<li class="note">${esc(x)}</li>`).join("")}</ul></details>` : "") +
      `<button class="act" style="margin-top:8px" onclick="문진확정()" ${남.필수.length?"disabled":""}>문진 확정 → 진단</button>
      <button class="sm" onclick="상태.문진=null;drawPeople();문진표시칠하기()">불러오기 취소</button></div>`;
  }
  칸.innerHTML = h;
}

async function CRM부르기(내용){
  let c = {}; try{ c = JSON.parse(localStorage.getItem(CRM_설정키)||"{}"); }catch(e){}
  if(!c.url || !c.token) c = CRM설정() || {};
  if(!/^https:\/\/script\.google\.com\//.test(c.url||"") || !c.token) throw new Error("CRM 주소·토큰이 없습니다");
  const r = await fetch(c.url, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify({token:c.token, ...내용})});
  const j = await r.json();
  if(!j.ok){ if(/토큰/.test(j.error||"")) localStorage.removeItem(CRM_설정키); throw new Error(j.error||"CRM이 거절했습니다"); }
  return j;
}
async function 대기손님새로고침(){
  대기.상태 = "불러오는 중…"; 대기손님그리기();
  try{
    const j = await CRM부르기({action:"munjin_list"});
    // 제출 순서 = 대기 순번 (먼저 낸 손님이 1번)
    대기.목록 = (j.rows||[]).slice().sort((a,b)=>String(a.접수일시).localeCompare(String(b.접수일시)) || String(a.receipt_id).localeCompare(String(b.receipt_id)));
    대기.상태 = 대기.목록.length ? `셀프 문진 ${대기.목록.length}명 대기 (${new Date().toTimeString().slice(0,5)})` : "대기 손님 없음";
  }catch(e){ 대기.상태 = "CRM에 닿지 못했습니다: " + e.message; }
  대기손님그리기();
}

function 문진불러오기(i){
  const r = 대기.목록[i]; if(!r) return;
  const 문 = r.munjin, 입 = 문진을입력으로(문);
  if(상태.사람.length && !confirm(`${r.고객명} 고객님 문진으로 ① 문진 칸을 바꿉니다. 지금 칸에 적힌 것은 사라집니다. 불러올까요?`)) return;
  const g = 입.가구;
  $("고객명").value = g.고객명; $("고객연락처").value = g.고객연락처;
  $("carrier").value = g.carrier; 폼다시그리기(false);
  $("bundle").value = g.bundle;
  $("netOn").value = g.netOn; if(g.netFee) $("netFee").value = g.netFee; else if(g.netOn==="1") $("netFee").value = "";
  if(g.want){ $("want").value = g.want; 폼다시그리기(true); } else { $("want").value = ""; }
  ["SK","KT","LG"].forEach(x=>$("mnp_"+x).value=""); $("subsidy").value = "";
  상태 = {사람: 입.사람, 추가: []};
  // 상담차트 손님: 앱 화면 해지 비용 · 실제 청구액 (문진 사전에는 없는 칸 — CRM이 「덧」으로 보냄)
  const 덧 = r.덧 || null;
  if(덧) (덧.사람||[]).forEach((x,i)=>{ if(!상태.사람[i]) return; if(x.앱위약금) 상태.사람[i].앱위약금 = {...x.앱위약금}; if(x.실제청구!=null) 상태.사람[i].실제청구 = x.실제청구; });
  상태.유선실제청구 = 덧 && 덧.유선실제청구!=null ? 덧.유선실제청구 : null;
  상태.문진 = {접수ID:r.receipt_id, 고객명:r.고객명, 종류:r.종류||"셀프 문진", 묶음:r.묶음||"", 못쓰는칸:r.못쓰는칸||[], 표시:입.표시, 필수:입.필수, 원본:문, 정확도:문진_정확도(문).정확도, 사진:(문.사진||[]).length};
  drawPeople(); drawExtras(); 문진표시칠하기();
  탭열기("in"); window.scrollTo(0,0);
}

// 상담사가 같이 채운 칸을 문진에 되돌려 적습니다 (CRM에 남는 최종 문진)
function 문진되돌려적기(문){
  const 새 = JSON.parse(JSON.stringify(문));
  const 넣 = (k, v) => { if(v!==undefined) 새.답[k] = {값:v, 상태:"답", 출처:(문.답[k]&&문.답[k].출처==="사진"&&JSON.stringify(문.답[k].값)===JSON.stringify(v))?"사진":"상담사"}; };
  const c = $("carrier").value; if(c) 넣("통신사", c);
  const b = $("bundle").value; if(b!=="?") 넣("결합", b ? {있음:true, 이름:b} : {있음:false, 이름:null});
  const n = $("netOn").value; if(n!=="?") 넣("인터넷", n==="1" ? {있음:true, 월:$("netFee").value===""?null:+$("netFee").value} : {있음:false, 월:null});
  넣("인원", 상태.사람.length);
  상태.사람.forEach((p,i)=>{
    if(p.요금제정가!=null) 넣(`사람.${i}.요금제`, {이름:p.요금제이름||null, 정가:p.요금제정가});
    if(p.선약!=null) 넣(`사람.${i}.선약`, p.선약);
    if(p.월할부금!=null) 넣(`사람.${i}.할부`, p.월할부금>0 ? {있음:true, 월:p.월할부금, 잔액:p.할부잔액, 남은개월:null} : {있음:false, 월:null, 잔액:null, 남은개월:null});
    if(p.월데이터GB!=="" && p.월데이터GB!=null) 넣(`사람.${i}.데이터`, +p.월데이터GB);
  });
  // 출처 「상담사」는 문진_다듬기가 「손님」으로 묶어 저장합니다 (손님·상담사가 같이 적은 칸)
  return 새;
}
async function 문진확정(){
  const m = 상태.문진; if(!m) return;
  const 남 = 문_남은();
  if(남.필수.length){ alert("꼭 채울 칸이 남았습니다: " + 남.필수.map(문_칸이름).join(", ")); return; }
  if(남.나머지.length && !confirm(`더 채우면 좋은 칸 ${남.나머지.length}개가 남았습니다 (${남.나머지.map(문_칸이름).join(", ")}). 이대로 확정할까요?`)) return;
  try{
    await CRM부르기({action:"munjin_done", receipt_id:m.접수ID, munjin:문진되돌려적기(m.원본)});
    대기.목록 = 대기.목록.filter(r=>r.receipt_id!==m.접수ID);
    대기.상태 = m.종류==="상담차트" ? `${m.묶음||m.고객명} 상담차트 확정 → 대기 손님에서 뺌` : `${m.고객명} 문진 확정 → CRM 「상담」`;
    상태.문진 = null; drawPeople(); 문진표시칠하기();
    run();
  }catch(e){ alert("문진 확정을 CRM에 저장하지 못했습니다: " + e.message + "\n(진단은 그대로 할 수 있습니다 — 「진단하기」)"); }
}
