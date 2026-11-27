"use strict";
/* ============================================================
   LG 단가표 사진 확인 화면 (보스 11-27 지시 18-2) — 상담사 화면 ⓪ LG 사진 옆에 「확인 필요」 칸만 띄웁니다.
   흐름: LG 사진을 읽으면(첫째) → 같은 사진을 한 번 더 따로 읽음(둘째) → 직전에 확정한 LG 표와 비교(LG사진확인.js)
        → 다른 칸·튀는 칸만 여기 → 고치거나 「확인」 → 다 끝나야 「오늘 LG 단가표 저장」 → 저장하면 그 표가 날짜 붙어 쌓이고 내일의 기준.
   공지·유지 조건 글이 직전 날과 다르면 보스 보기에만 알림.
   ============================================================ */
const LG확정_키 = "참셈_LG확정", LG공지_키 = "참셈_LG공지";
const LG확인 = {상태:null};   // {칸들:[{칸,말,이유,첫째,둘째,기준,예상,끝}], 묶음:[{기종,칸수,차,공통폭,끝}], 기준날, 공지:{새로,없어짐,첫날}, 둘째상태}

function LG_쌓인확정(){
  let s = {}; try{ s = JSON.parse(localStorage.getItem(LG확정_키)||"{}"); }catch(e){}
  return Object.assign({}, typeof LG_확정표들!=="undefined" ? LG_확정표들 : {}, s);
}
function LG_쌓인공지(){ try{ return JSON.parse(localStorage.getItem(LG공지_키)||"{}"); }catch(e){ return {}; } }

/* 첫째 읽기(오늘 초안) · 둘째 읽기(따로 채운 표) → 확인 목록 */
function LG확인만들기(첫째표, 둘째표, 오늘, 공지){
  const 직 = LG_직전확정(LG_쌓인확정(), 오늘);
  const 확 = LG_확인필요(첫째표, 둘째표, 직 ? 직.표 : null);
  const 묶 = LG_묶기(확);
  const 지난공지 = (()=>{ const 모 = LG_쌓인공지(); const 날 = Object.keys(모).filter(d=>d<오늘).sort().pop(); return 날 ? 모[날] : null; })();
  LG확인.상태 = {칸들:묶.낱.map(x=>({...x, 끝:false})), 묶음:묶.묶음.map(x=>({...x, 끝:false})), 기준날:직?직.날:null,
    분석:확.분석 ? {공통폭:확.분석.공통폭, 같은폭:확.분석.같은폭, 비교칸:확.분석.비교칸} : null,
    공지:공지 ? LG_공지비교(공지, 지난공지) : null, 오늘공지:공지||null, 둘째있음:!!둘째표};
  return LG확인.상태;
}
function LG확인남음(){
  const s = LG확인.상태; if(!s) return 0;
  return s.칸들.filter(x=>!x.끝).length + s.묶음.filter(x=>!x.끝).length;
}

/* 칸 고치기 · 확인 — 초안(단가편집.초안)에 반영 */
function LG칸확정(i){
  const s = LG확인.상태, x = s && s.칸들[i]; if(!x) return;
  const 입 = document.getElementById("LG칸값" + i), v = 입 && 입.value!=="" ? +입.value : null;
  const [m, g, j] = x.칸.split("|");
  if(단가편집.초안 && 단가편집.초안.값.carrier==="LG") 단가표칸쓰기(단가편집.초안, ["유통망", m, g, +j], v);
  x.끝 = true; x.확정값 = v;
  LG확인그리기(); if(typeof 단가편집그리기==="function") 단가편집그리기();
}
function LG묶음확정(i){ const s = LG확인.상태; if(s && s.묶음[i]){ s.묶음[i].끝 = true; LG확인그리기(); } }

function LG확인그리기(){
  const 칸 = document.getElementById("LG확인판"); if(!칸) return;
  const s = LG확인.상태;
  if(!s){ 칸.innerHTML = ""; return; }
  const 남 = LG확인남음();
  칸.innerHTML = `<div class="${남?"warn-box":"ok-box"}" style="margin-top:8px">
    <b>LG 사진 확인 — ${남 ? `확인 필요 ${남}개 남음` : "확인 끝 — 저장할 수 있습니다"}</b>
    <div class="note">두 번 따로 읽기 ${s.둘째있음 ? "함" : "<b class='g-warn'>못 함(둘째 읽기 실패)</b>"} · 비교 기준: ${s.기준날 ? `${s.기준날} 확정 LG 표` : "없음"}${s.분석 ? ` · 같은 폭 ${s.분석.공통폭>0?"+":""}${s.분석.공통폭}만 ${s.분석.같은폭}/${s.분석.비교칸}칸 (정상)` : ""}</div>
    ${s.묶음.map((b,i)=>`<div style="margin:4px 0">${b.끝?"✔":"□"} <b>${esc(b.기종)}</b> — ${b.칸수}칸 모두 ${b.차>0?"+":""}${b.차}만 (다른 기종은 ${b.공통폭>0?"+":""}${b.공통폭}만) · 그 기종만 정책이 바뀐 것으로 보임
      ${b.끝?"":`<button class="sm" onclick="LG묶음확정(${i})">사진과 같음 — 확인</button>`}</div>`).join("")}
    ${s.칸들.map((x,i)=>`<div style="margin:4px 0">${x.끝?"✔":"□"} ${esc(x.말)} — <span class="note">${esc(x.이유.join(" · "))}</span>
      ${x.끝 ? ` → ${x.확정값==null?"빈칸(확인 필요)":x.확정값}` : `<input id="LG칸값${i}" type="number" style="width:70px" value="${x.첫째==null?"":x.첫째}"> <button class="sm" onclick="LG칸확정(${i})">이 값으로</button>`}</div>`).join("")}
    ${s.공지 && !s.공지.첫날 && (s.공지.새로.length || s.공지.없어짐.length) ? `<div class="bossonly"><b>보스: LG 공지·유지 조건 글이 ${esc(s.기준날||"전날")}과 다릅니다</b>
      ${s.공지.새로.length?`<div>새로: ${s.공지.새로.map(esc).join(" / ")}</div>`:""}${s.공지.없어짐.length?`<div>없어짐: ${s.공지.없어짐.map(esc).join(" / ")}</div>`:""}</div>` : ""}
    ${s.공지 && s.공지.첫날 ? `<div class="note">공지·유지 조건 글 ${s.오늘공지.length}줄 — 처음이라 비교할 전날 글이 없어 저장만 합니다</div>` : ""}
  </div>`;
}

/* 저장할 때 (단가표넣기.js 단가편집저장이 부름) — 확인이 남으면 막고, 끝났으면 확정 표·공지를 날짜 붙여 쌓음 */
function LG저장전(표){
  if(!표 || 표.값.carrier!=="LG" || !LG확인.상태) return null;
  const 남 = LG확인남음();
  return 남 ? `LG 사진 확인 필요 ${남}개가 남아 있습니다 — 사진 옆 목록에서 확인하거나 고쳐 주십시오` : null;
}
function LG저장후(표){
  if(!표 || 표.값.carrier!=="LG") return;
  try{
    const s = JSON.parse(localStorage.getItem(LG확정_키)||"{}"); s[표.취득일] = 표; localStorage.setItem(LG확정_키, JSON.stringify(s));
    if(LG확인.상태 && LG확인.상태.오늘공지){ const n = LG_쌓인공지(); n[표.취득일] = LG확인.상태.오늘공지; localStorage.setItem(LG공지_키, JSON.stringify(n)); }
  }catch(e){}
}
