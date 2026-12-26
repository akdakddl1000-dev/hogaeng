"use strict";
/* ============================================================
   상담사 화면 — 통신사 공개 정보 (매일 아침 자동 수집 · 2026-11-27)
   · 매일 수집본(깃허브 public-data 가지)을 직접 받고, CRM(public_get)에 더 새것이 있으면 그것을 씀 (2026-12-26) · 이 컴퓨터에 보관 → chamsem/공개정보.js로 팩트체크·기한 판정
   · 공통지원금 칸(기기변경 · 번호이동 SK/KT/LG)을 자동값으로 채워 둡니다. 사람이 고치면 「사람이 고침」으로 남깁니다.
   · 출처끼리 「다름」이면 칸을 비워 둡니다 → 그 갈래는 「확인 필요」로 멈춤. 수집 실패·3일 지남도 비워 둠.
   · 카톡 단가표 사진의 이통사지원금 칸 · 제로노트 캡처(사진 읽기)로 읽은 값은 이 컴퓨터에만 더해 대조합니다(추가값).
   ============================================================ */
const 공개_저장키 = "참셈_공개정보", 공개_추가키 = "참셈_공개_추가";
var 공개상태 = {묶음:null, 준비:null, 받은때:null, 말:"", 고침:{}};   // 고침: 칸 id → {자동, 사람, 시각}

function 공개_오늘(){ return ISO(new Date()); }
function 공개_때(시각){ const m = String(시각||"").match(/(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); return m ? `${+m[2]}월 ${+m[3]}일 ${m[4]}:${m[5]}` : "—"; }
function 공개_추가값(){ try{ const d = JSON.parse(localStorage.getItem(공개_추가키)||"{}"); return d.날===공개_오늘() ? (d.값||[]) : []; }catch(e){ return []; } }
function 공개_추가더하기(값들){
  try{ const 지금 = 공개_추가값(); localStorage.setItem(공개_추가키, JSON.stringify({날:공개_오늘(), 값:[...지금, ...값들]})); }catch(e){}
  공개_다시준비();
}
function 공개_다시준비(){
  공개상태.준비 = 공개상태.묶음 ? 공개_준비({...공개상태.묶음, 추가값:공개_추가값()}, 공개_오늘()) : null;
  공개칸채우기(); 공개판그리기();
  try{ if(typeof 공시신선그리기==="function") 공시신선그리기(); }catch(e){}
}
/* CRM 「정책표」 탭에서 받은 오늘 단가표를 엔진에 끼우고, ⓪ 엑셀 넣기와 똑같이 이 컴퓨터에 보관 · 화면 다시 그림 (2026-12-22) */
function 공개_단가표반영(받){
  const r = 정책표끼우기(받.단가표); r.받은때 = 받.받은때; 공개상태.단가표 = r;
  Object.values(r.키||{}).forEach(k=>{ try{ 단가표저장(단가표들[k]); }catch(e){} });
  try{ const d = JSON.parse(localStorage.getItem("참셈_채널표")||"{}"); Object.assign(d, r.채널표); localStorage.setItem("참셈_채널표", JSON.stringify(d)); }catch(e){}
  try{ 단가표상태(); 폼다시그리기(true); 잠금그리기(); }catch(e){}
}
function 공개_불러두기(){
  try{ const 받 = typeof 정책표_꺼내기==="function" ? 정책표_꺼내기() : null; if(받 && 받.단가표) 공개_단가표반영(받); }catch(e){}
  try{ const d = JSON.parse(localStorage.getItem(공개_저장키)||"null"); if(d){ 공개상태.묶음 = d.묶음; 공개상태.받은때 = d.받은때; } }catch(e){}
  공개_다시준비();
}
async function 공개받기(조용히){
  공개상태.말 = "받는 중…"; 공개판그리기();
  const 직접 = 공개_직접받기().catch(e=>({오류:e.message}));
  let 말 = "", CRM것 = null, 연결 = false;
  try{ 연결 = !!JSON.parse(localStorage.getItem("참셈_CRM")||"{}").url; }catch(e){}
  if(연결 || !조용히) try{   // 열 때 저절로 받는 것이면 CRM 주소를 묻지 않음
    const j = await CRM부르기({action:"public_get"}); CRM것 = j.data;
    // 같은 답에 오늘 단가표(CRM 「정책표」 탭)가 같이 옴 — 이 컴퓨터에 보관하고 엔진에 끼움 (chamsem/정책표읽기.js · 2026-12-22)
    try{ if(typeof 정책표_보관==="function"){ const 받 = 정책표_보관(j); if(받.단가표) 공개_단가표반영(받); else if(받.오류) 공개상태.단가표 = {보고:[], 문제:["CRM이 정책표를 못 읽었습니다: " + 받.오류]}; } }catch(e){ 공개상태.단가표 = {보고:[], 문제:["단가표를 끼우다 멈췄습니다: " + e.message]}; }
  }catch(e){ 말 = "CRM에 닿지 못했습니다: " + e.message; }
  const 받 = await 직접, 새 = 공개_새것(받, CRM것), 전 = 공개상태.묶음;
  if(!새) 말 = [말, "공개 정보를 새로 받지 못했습니다" + (받.오류 ? ": " + 받.오류 : "")].filter(Boolean).join(" · ");
  else if(공개_새것(새, 전)===새){
    공개상태.묶음 = 새; 공개상태.받은때 = new Date().toISOString();
    try{ localStorage.setItem(공개_저장키, JSON.stringify({묶음:새, 받은때:공개상태.받은때})); }catch(e){}
  }
  공개상태.말 = 말;
  공개_다시준비();
}

/* 공통지원금 칸 4개: 기기변경(지금 통신사) · 번호이동 SK/KT/LG */
function 공개_칸들(){
  const c = $("carrier").value;
  return [{id:"subsidy", 통신사:c, 유형:"기변"}, ...["SK","KT","LG"].map(x=>({id:"mnp_"+x, 통신사:x, 유형:"번이"}))]
    .filter(x=>["SK","KT","LG"].includes(x.통신사));
}
function 공개칸채우기(){
  if(typeof $!=="function" || !$("subsidy")) return;
  const 기종 = $("want").value, 정가 = (상태.사람[0]||{}).요금제정가, 방식 = $("wantPath").value;
  공개_칸들().forEach(k=>{
    const el = $(k.id), 힌트 = $(k.id==="subsidy" ? "subHint" : "mnpHint_"+k.통신사);
    if(!el) return;
    const 고침 = 공개상태.고침[k.id];
    if(방식!=="공통지원금" || !기종){ if(el.dataset.자동!=null && !고침){ el.value = ""; } delete el.dataset.자동; return; }
    const r = 공개_공통지원금(공개상태.준비, {통신사:k.통신사, 기종, 유형:k.유형, 요금제정가:정가});
    el.dataset.공개 = JSON.stringify({판정:r.판정, 구간:r.구간, 시각:r.시각, 출처:(r.출처들[0]||{}).출처, 변동:r.변동, 전날:r.전날});
    if(고침){ 힌트 && (힌트.innerHTML = `<b class="g-warn">사람이 고침</b> (자동값 ${won(고침.자동)} → ${won(고침.사람)})`); return; }
    if(r.값!=null){
      el.value = r.값; el.dataset.자동 = r.값;
      if(힌트) 힌트.innerHTML = `<b class="${r.판정==="확인됨"?"g-ok":"g-warn"}">${r.판정==="확인됨"?"확인됨 ("+r.출처들.map(x=>x.출처).join(" = ")+")":esc((r.출처들[0]||{}).출처||"한 곳")+"만 — 다른 출처와 대조 못 함 · 손님 화면은 예상"}</b> · ${공개_때(r.시각)} · ${esc(r.구간)}${r.변동?` <b class="g-stop">변동 (전날 ${won(r.전날)})</b>`:""}`;
    } else {
      if(el.dataset.자동!=null) el.value = "";
      delete el.dataset.자동;
      if(힌트 && 공개상태.준비) 힌트.innerHTML = `<b class="g-stop">${esc(r.이유||"확인 필요")}</b>`;
    }
  });
}
// 사람이 자동값을 고치면 기록
document.addEventListener("input", e=>{
  const el = e.target; if(!el || !el.id || !/^(subsidy|mnp_(SK|KT|LG))$/.test(el.id)) return;
  if(el.dataset.자동==null && !공개상태.고침[el.id]) return;
  const 자동 = 공개상태.고침[el.id] ? 공개상태.고침[el.id].자동 : +el.dataset.자동;
  if(el.value==="" || +el.value===자동){ delete 공개상태.고침[el.id]; return; }
  공개상태.고침[el.id] = {자동, 사람:+el.value, 시각:new Date().toISOString()};
}, true);

/* 읽기()에 붙일 출처 글: 「공개정보 · 스마트초이스 · 11월 27일 06:40 · 한곳만」 / 「공개정보(사람이 고침 …)」 */
function 공개_출처들(){
  const out = {};
  공개_칸들().forEach(k=>{
    const el = $(k.id); if(!el || el.value==="") return;
    const 키 = k.id==="subsidy" ? "기변" : k.통신사;
    const 고침 = 공개상태.고침[k.id];
    let 공 = null; try{ 공 = JSON.parse(el.dataset.공개||"null"); }catch(e){}
    if(고침) out[키] = `직접 입력 (사람이 고침 · 자동값 ${won(고침.자동)} · ${공개_때(고침.시각)})`;
    else if(el.dataset.자동!=null && 공) out[키] = `공개정보 · ${공.출처||"스마트초이스"} · ${공개_때(공.시각)} 통신사 공개 기준 · ${공.판정}`;
  });
  return out;
}

/* 보스 보기 판 — 출처 상태 · 요약 · 다름/변동은 출처별 값·출처·시각을 나란히 */
function 공개판그리기(){
  const 칸 = document.getElementById("공개판"); if(!칸) return;
  const P = 공개상태.준비;
  let h = `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="sm" onclick="공개받기()">공개 정보 새로 받기 (CRM)</button>
    <span class="note">${esc(공개상태.말||"")}</span></div>`;
  const 단 = 공개상태.단가표;
  h += 단 ? `<div class="${단.문제.length ? "warn-box" : "ok-box"}" id="자동단가표" style="margin-top:8px"><b>오늘 단가표 — CRM 「정책표」에서 자동으로 받음</b>${단.받은때 ? ` <span class="note">(받은 때 ${esc(String(단.받은때).slice(0,16).replace("T"," "))})</span>` : ""}
      <ul class="tight">${단.보고.map(x=>`<li>${esc(x)}</li>`).join("")}${단.문제.map(x=>`<li class="g-stop">${esc(x)}</li>`).join("")}</ul>
      <div class="note">단가표를 가져오는 일은 CRM의 「단가표 수집」이 매시간 합니다. 별도정책 추가·차감도 같이 받아 계산합니다. 유선·유심단독·특별 채널은 아직 계산에 안 씁니다.</div></div>`
    : `<p class="note" id="자동단가표">오늘 단가표(자동): 아직 받은 것이 없습니다 — CRM에 연결되면 「정책표」 탭의 최신 표를 받아 옵니다.</p>`;
  if(!P){ 칸.innerHTML = h + `<p class="note">아직 받은 공개 정보가 없습니다. 매일 아침 모은 것을 화면을 열 때 저절로 받습니다 — 인터넷 연결을 확인하고 위 단추를 눌러 보십시오.</p>`; return; }
  const 요 = 공개_요약(P.칸);
  h += `<p style="margin:8px 0 4px"><b>수집 ${공개_때(P.수집시각)}</b> ${P.지남?`<b class="g-stop">· ${P.지난일<0 ? "이 컴퓨터 날짜가 틀림" : P.지난일+"일 지남"} — 지난 값 안 씀 (확인 필요)</b>`:`<span class="g-ok">· 기한 안</span>`}</p>
    <table><tr><th style="text-align:left">출처</th><th style="text-align:left">상태</th></tr>` +
    Object.entries(P.출처상태).map(([k,v])=>`<tr><td style="text-align:left">${esc(k)}</td><td style="text-align:left" class="${v.상태==="됨"?"g-ok":v.상태==="캡처로"?"":"g-warn"}">${esc(v.상태)} — ${esc(v.말||"")}</td></tr>`).join("") +
    [...new Set(공개_추가값().map(v=>v.출처))].map(출=>`<tr><td style="text-align:left">${esc(출)} · 이 컴퓨터</td><td style="text-align:left" class="g-ok">오늘 ${공개_추가값().filter(v=>v.출처===출).length}칸</td></tr>`).join("") +
    `</table><p class="mono" style="margin:6px 0">칸 ${요.칸} · <span class="g-ok">확인됨 ${요.확인됨}</span> · 한곳만 ${요.한곳만} · <b class="${요.다름?"g-stop":""}">다름 ${요.다름}</b> · <b class="${요.변동?"g-warn":""}">변동 ${요.변동}</b> · <b class="${요.이상?"g-warn":""}">이상 ${요.이상}</b></p>`;
  const 줄 = (c) => `<tr><td style="text-align:left">${esc(c.통신사)} · ${esc(c.기종||"")} ${esc(c.구간||"")} ${esc(c.유형||c.종류)}</td>` +
    `<td style="text-align:left">${c.출처들.map(s=>`${esc(s.출처)} <b>${won(s.값)}</b> <span class="note">${공개_때(s.시각)}${s.url?` · <a href="${esc(String(s.url).split(" ")[0])}" target="_blank" rel="noopener">출처</a>`:""}</span>`).join("<br>")}</td>` +
    `<td>${c.변동?`전날 ${won(c.전날)}`:""}</td></tr>`;
  if(요.다름) h += `<h3 class="g-stop">다름 — 이 칸들은 쓰지 않고 그 갈래를 멈춥니다</h3><table>${요.다름목록.slice(0,30).map(줄).join("")}</table>`;
  if(요.이상) h += `<h3 class="g-warn">이상 — 윗 요금 구간이 아래보다 적음 (자동으로 안 채움)</h3><table>${요.이상목록.slice(0,30).map(줄).join("")}</table>`;
  if(요.변동) h += `<h3 class="g-warn">변동 — 전날보다 10만 원 넘게 바뀜</h3><table>${요.변동목록.slice(0,30).map(줄).join("")}</table>`;
  const 비 = P.요금제비교;
  if(비) h += `<h3>요금표(carriers.json)와 비교</h3><p class="note">같음 ${비.같음} · 가격 다름 ${비.가격다름.length} · 요금표에 없음 ${비.표에없음.length}</p>` +
    (비.가격다름.length ? `<table>${비.가격다름.slice(0,20).map(p=>`<tr><td style="text-align:left">${esc(p.통신사)} ${esc(p.이름)}</td><td>공개 ${won(p.월)} · 요금표 ${won(p.표가격)}</td></tr>`).join("")}</table>` : "") +
    (비.표에없음.length ? `<p class="note">요금표에 없음: ${비.표에없음.slice(0,20).map(p=>`${esc(p.통신사)} ${esc(p.이름)} ${won(p.월)}`).join(" · ")}</p>` : "");
  칸.innerHTML = h;
}
