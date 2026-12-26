/* ── 상담 한곳 (2026-12-26 보스: 「제각각 다른 곳에서 하지 않고 한곳에서 다 처리」) ──
   상담 화면(상담.html) 안에서 손님 불러오기 · 새 손님 적기 · 고객대장 연결 · 마이크 시험 · 결과 저장을 다 합니다. 다른 화면으로 안 나갑니다.
   · 손님 내용은 전부 「상담차트」 모양(진맥 v1) 하나로 모읍니다: 상담차트 손님 그대로 · 셀프 문진은 문진을차트로() · 새로 적은 손님은 적는 칸이 바로 이 모양.
   · 금액을 만들지 않습니다. 안 적은 칸은 빈칸으로 두고 화면이 「확인 필요」로 말합니다 (원칙 2).
   · 고객대장으로 보내는 것은 상담 화면이 그리는 손님용 사본에서만 고릅니다 — 마진·RB 없음 (원칙 4).
   · 이 컴퓨터에서 적거나 고친 손님은 이 컴퓨터(localStorage 「참셈_상담손님」)에만 14일 둡니다. */
"use strict";
const 한곳_보관날 = 14;

/* 셀프 문진(문진 사전 판 2) → 상담차트 모양. 손님이 안 적은 것은 비워 둡니다 (정가를 청구액으로 옮기지 않음) */
function 문진을차트로(문, 오늘){
  if(!문 || !문.답) return null;
  const 값 = k => { const a = 문.답[k]; return a && a.상태==="답" ? a.값 : undefined; };
  const 통말 = {SK:"SKT", KT:"KT", LG:"LG U+", 알뜰:"알뜰폰"}, 통 = 통말[값("통신사")] || "", 수 = Math.max(1, Math.min(6, 값("인원")||1));
  const 끝달 = 남 => { const m = String(오늘||"").match(/^(\d{4})-(\d{2})/); if(!m) return ""; const n = +m[1]*12 + (+m[2]-1) + 남; return Math.floor(n/12) + "-" + String(n%12+1).padStart(2,"0"); };
  const 결 = 값("결합"), 넷 = 값("인터넷"), 폰 = 값("희망폰"), 쓰던 = 값("지금폰"), people = [];
  for(let i=0;i<수;i++){ const k = "사람."+i+".", 요 = 값(k+"요금제"), 데 = 값(k+"데이터"), 선 = 값(k+"선약"), 약 = 값(k+"약정"), 할 = 값(k+"할부");
    people.push({name: i===0 ? String(값("이름")||"본인") : "가족 "+(i+1), rel: i===0 ? "본인" : "", phone: i===0 ? String(값("연락처")||"") : "", carrier:통, plan: 요 && 요.이름 || "", bill:"", use: 데==null ? "" : String(데),
      contract: 선===true ? "선택약정" : 약 && 약.남은개월===0 ? "무약정" : "모름", end: 약 && 약.남은개월!=null ? (약.남은개월===0 ? "끝남" : 끝달(약.남은개월)) : "", fee:"",
      left: 할 ? (할.있음 ? (할.잔액!=null ? String(할.잔액) : "모름") : "없음") : "", combo: 결 ? (결.있음 ? String(결.이름||"").replace(/^[A-Z]+_/,"") || "모름" : "없음") : "",
      phonePlan: i===0 && 폰 ? (폰.바꿈 ? "새 폰으로 바꿀래요" : "지금 폰 그대로 쓸래요") : "", want: i===0 && 폰 && 폰.바꿈 ? 폰.기종||"" : "", device: i===0 && 쓰던 ? 쓰던.기종||"" : ""}); }
  return {ver:"진맥 v1", 출처:"셀프 문진", name:people[0].name, phone:people[0].phone, consent: !!(문.동의 && 문.동의.개인정보), ad: !!(문.동의 && 문.동의.혜택), people,
    netHave: 넷 ? (넷.있음 ? "집에 있음" : "없음") : "", netBill: 넷 && 넷.있음 && 넷.월!=null ? String(넷.월) : ""};
}
/* 고객대장 munjin_list 답 → 손님 고르기 줄. 상담차트는 한 건 한 줄, 셀프 문진은 한 사람 한 줄. 최근 것부터 */
function 손님줄(rows, 오늘){
  const 본 = new Map();
  (rows||[]).forEach(x=>{ const 차 = x.종류==="상담차트", id = 차 ? String(x.receipt_id).split("#")[0] : String(x.receipt_id); if(본.has(id)) return;
    const 오류 = 차 && !x.munjin && !x.가족차트 && /실패|못했/.test((x.고객명||"")+(x.묶음||"")), 차트 = 차 ? (x.가족차트||null) : 문진을차트로(x.munjin, 오늘);
    본.set(id, {id, 종류: 차 ? "상담차트" : "셀프 문진", 이름: x.고객명||"이름 없음", 때:String(x.접수일시||""), 차트, 명: 차트 ? (차트.people||[]).length : null, 문제: 오류 ? String(x.묶음||x.고객명) : !차트 ? "고객대장을 새 판으로 바꿔야 열립니다" : null}); });
  return [...본.values()].sort((a,b)=>b.때.localeCompare(a.때));
}
/* 아직 비어 있어 금액이 덜 나오는 칸 */
function 빈칸들(가족){
  const L = []; if(!가족) return L;
  가족.사람.forEach(p=>{ [[!p.통신사,"통신사"],[p.요금==null,"한 달 요금"],[!p.요금제이름,"요금제"],[p.사용GB==null,"데이터"],[p.앱위약금==null,"해지 비용"],[p.새폰&&!p.기종,"새 폰 기종"]].forEach(([빔, 글])=>{ if(빔) L.push({누구:p.이름, 칸:글}); }); });
  const u = 가족.유선; if(u && u.있음) [[!u.통신사,"통신사"],[u.요금==null,"한 달 요금"],[u.속도==null,"속도"]].forEach(([빔, 글])=>{ if(빔) L.push({누구:"인터넷", 칸:글}); });
  return L;
}
/* 고객대장 「접수고객」에 저장할 내용 — 허락한 칸만 새로 담습니다 */
function 가족저장내용(결과, 일등, 그대로최선, 손님, 차트, 자료){
  const 코드 = {SK:"SKT", KT:"KT", LG:"LG U+"}, 원 = n => n==null ? "확인 필요" : Math.round(n).toLocaleString("ko-KR")+"원", 첫 = ((차트||{}).people||[])[0]||{}, 년 = 결과.기간/12, 길 = 그대로최선 ? null : 일등;
  const 유형 = !길 ? "현상유지" : /알뜰/.test(길.이름) ? "유심 번호이동" : /기기변경/.test(길.이름) ? "기기변경" : /자급제/.test(길.이름) ? "자급제" : "번호이동";
  const 사 = !길 ? 첫.carrier||"" : /알뜰/.test(길.이름) ? "알뜰" : 코드[길.통신사] || 첫.carrier || "";
  const 인 = ((차트||{}).people||[]).length, 앞 = `참셈 ${자료.오늘} · 가족 ${인}명`, 견줌 = 결과.새폰수 ? `지금 그대로(새 폰 없이) ${원(결과.그대로.총)}` : `지금 그대로 ${원(결과.그대로.총)}`;
  const summary = 길 ? `${앞} · ${길.이름}${길.상태==="어림"?"(어림)":""} · ${년}년 ${원(길.총)} · ${견줌}` : `${앞} · 권해 드릴 길 없음 · 지금 그대로 ${년}년 ${원(결과.그대로.총)}`;
  return {stage:"quote", customer:{name:손님.이름, phone:손님.연락처, kind:"무선", carrier:사, type:유형, summary, staff:"", memo:""},
    diagnosis:{종류:"가족설계", 판:1, 날짜:자료.오늘, 단가표:자료.표날||null, 공통지원금:자료.날짜||null, 기간:결과.기간, 조건:결과.조건||{}, 안수:결과.안수, 그대로:{월:결과.그대로.월, 총:결과.그대로.총}, 추천: 길 ? 길.이름 : null,
      길:결과.길.map(g=>({이름:g.이름, 상태:g.상태, 총:g.총, 다른기간총:g.곁총==null?null:g.곁총})),
      고른: 길 ? ((길.일등||{}).고른 || 길.고른 || []).map(c=>({이름:c.이름, 표시:c.표시})) : [], 달마다: 길 && 길.일등 ? 길.일등.구간값.map(x=>({부터:x.부터, 까지:x.까지, 월:x.월})) : [], 확인:((길||{}).가정||[]).concat((길||{}).못||[])}};
}
function 전화바름(v){ return /^01[016789]\d{7,8}$/.test(String(v||"").replace(/\D/g,"")); }
if(typeof module!=="undefined") module.exports = {문진을차트로, 손님줄, 빈칸들, 가족저장내용, 전화바름};

/* ================= 화면 ================= */
if(typeof document!=="undefined" && document.getElementById("stage")) var 한곳 = (function(){
  const $ = s => document.querySelector(s), esc = s => String(s==null?"":s).replace(/[&<>"]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const 읽 = (k, 없) => { try { return JSON.parse(localStorage.getItem(k)||"null") || 없; } catch(e){ return 없; } };
  const 바른주소 = u => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u||"") || /^https:\/\/script\.google\.com\/a\/macros\/[\w.-]+\/s\/[\w-]+\/exec$/.test(u||"");

  /* ① 고객대장 */
  const 연결 = () => { const c = 읽("참셈_CRM", {}); return /^https:\/\/script\.google\.com\//.test(c.url||"") && c.token ? c : null; };
  async function 부르기(내용, c){ c = c || 연결(); if(!c) throw new Error("고객대장이 아직 연결되지 않았습니다");
    let r; try { r = await fetch(c.url, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify(Object.assign({token:c.token}, 내용))}); } catch(e){ throw new Error("고객대장에 닿지 못했습니다. 인터넷과 웹앱 주소를 봐 주십시오"); }
    let j; try { j = await r.json(); } catch(e){ throw new Error("고객대장이 알 수 없는 답을 보냈습니다. 웹앱 주소가 맞는지 봐 주십시오"); }
    if(!j.ok) throw new Error(j.error || "고객대장이 거절했습니다"); return j; }
  const 연결칸 = 자리 => `<form class="cn" data-cn="${자리}"><b>고객대장 연결</b><p>한 번만 넣으면 이 컴퓨터가 기억합니다. 연결해야 대기 손님과 <u>오늘 단가표</u>가 들어옵니다.</p>`
    + `<label>웹앱 주소<input name="url" autocomplete="off" spellcheck="false" placeholder="https://script.google.com/macros/s/…/exec" value="${esc((읽("참셈_CRM",{})).url||"")}"></label>`
    + `<label>연결 토큰<input name="token" type="password" autocomplete="off" placeholder="고객대장 시트 위 메뉴 「호갱약방」 → 「연결 토큰 보기」"></label><div class="rw"><button class="go">연결하기</button><span class="st"></span></div></form>`;
  document.addEventListener("submit", async e=>{ const f = e.target.closest("form.cn"); if(!f) return; e.preventDefault(); const st = f.querySelector(".st"), b = f.querySelector("button"), 옛 = 연결();
    const c = {url:f.url.value.trim(), token:f.token.value.trim() || (옛 && 옛.url===f.url.value.trim() ? 옛.token : "")};
    if(!바른주소(c.url)){ st.className = "st r"; st.textContent = "주소는 https://script.google.com/ 으로 시작해 /exec 로 끝나야 합니다."; return; }
    if(!c.token){ st.className = "st r"; st.textContent = "연결 토큰을 넣어 주십시오."; return; }
    b.disabled = true; st.className = "st"; st.textContent = "연결해 보는 중…";
    try { await 부르기({action:"munjin_list"}, c); localStorage.setItem("참셈_CRM", JSON.stringify(c)); st.className = "st g"; st.textContent = "연결됐습니다."; document.body.dataset.연결 = "됨";
      상담.자료받기(); if($("#vS").classList.contains("on")) 상담.시작화면(); 설정그림(); } catch(x){ st.className = "st r"; st.textContent = x.message + "."; } b.disabled = false; });

  /* ② 이 컴퓨터에서 적은 손님 */
  function 내손님(){ const 끝 = Date.now() - 한곳_보관날*864e5; return 읽("참셈_상담손님", []).filter(x=>x && x.차트 && Date.parse(x.때) > 끝); }
  function 보관(손){ const L = 내손님().filter(x=>x.id!==손.id); L.unshift(Object.assign({}, 손, {때:new Date().toISOString()})); try { localStorage.setItem("참셈_상담손님", JSON.stringify(L.slice(0, 40))); } catch(e){} }
  function 지우기(id){ try { localStorage.setItem("참셈_상담손님", JSON.stringify(내손님().filter(x=>x.id!==id))); } catch(e){} }

  /* ③ 새 손님 적기 · 빈칸 채우기 — 한 줄에 한 사람, 거의 다 고르기 */
  let 지금 = null;   // {차트, id, 이름, 다시}
  const 통고름 = [["","고르기"],["SKT","SK"],["KT","KT"],["LG U+","LG"],["알뜰폰","알뜰폰"]], 약고름 = [["","고르기"],["선택약정","선택약정 25%"],["공시지원금","공시지원금"],["무약정","약정 없음·끝남"],["모름","모름"]];
  const 고름 = (목, v) => 목.map(([k, 글])=>`<option value="${esc(k)}"${k===v?" selected":""}>${esc(글)}</option>`).join("");
  const 통찾 = c => ({SK:"SKT", KT:"KT", LG:"LG U+", 알뜰:"알뜰폰"})[차트_통신사(c)] || "";
  const 돈 = v => 차트_빈(v) || 차트_모름(v) ? "" : 차트_없음(v) ? "0" : String(차트_금액(v)==null ? "" : 차트_금액(v));
  const 콤 = v => v==="" ? "" : Number(v).toLocaleString("ko-KR");
  const 새사람 = i => ({name: i ? "" : "본인", carrier: i && 지금 ? 지금.차트.people[0].carrier||"" : "", plan:"", bill:"", use:"", contract:"", fee:"", phonePlan:"", want:""});
  function 적기(손){ 지금 = 손 ? {id:손.id, 차트:JSON.parse(JSON.stringify(손.차트))} : {id:"N"+Date.now(), 차트:{ver:"진맥 v1", 출처:"참셈 상담 화면", people:[], netHave:""}}; if(!(지금.차트.people||[]).length) 지금.차트.people = [새사람(0)];
    그리기(); $("#fm").classList.add("on"); document.body.dataset.적기 = "1"; }
  function 닫기(){ $("#fm").classList.remove("on"); document.body.dataset.적기 = ""; }
  function 그리기(){ const d = 지금.차트, 기 = 공통기종목록(), 통 = d.netHave==="집에 있음";
    const 줄 = d.people.map((p,i)=>{ const 새 = /새 폰/.test(p.phonePlan||""), 기종 = 새 ? 차트_기종넓게(p.want, 기) : "", 사 = 차트_통신사(p.carrier), 폰v = 새 ? (기종 || "?") : /그대로/.test(p.phonePlan||"") ? "-" : "", 정 = ((문진목록.요금제[사]||[]).find(x=>x.이름===String(p.plan||"").split(" · ")[0].trim())||{}).정가;
      const 약 = /없음/.test(p.contract||"") || p.end==="끝남" ? "무약정" : p.contract||"", 빔 = v => v==="" ? " mt" : "";
      return `<div class="fr" data-i="${i}"><input data-k="name" list="l_name" value="${esc(p.name||"")}" placeholder="${i?"예: 엄마":"이름"}">`
        + `<select data-k="carrier" class="${빔(통찾(p.carrier))}">${고름(통고름, 통찾(p.carrier))}</select><input data-k="plan" class="${빔(p.plan||"")}" ${문진목록.요금제[사]?`list="l_${사}"`:""} value="${esc(String(p.plan||"").split(" · ")[0])}" placeholder="눌러서 고르기" title="${정?"정가 "+콤(정)+"원":""}">`
        + `<input data-k="bill" data-n="1" inputmode="numeric" class="n${빔(돈(p.bill))}" value="${콤(돈(p.bill))}" placeholder="${정?"정가 "+콤(정):"원"}"><input data-k="use" inputmode="numeric" list="l_gb" class="n${빔(String(p.use||"").replace(/[^\d.]/g,""))}" value="${esc(String(p.use||"").replace(/[^\d.]/g,""))}" placeholder="GB">`
        + `<select data-k="contract" class="${빔(약)}">${고름(약고름, 약)}</select><input data-k="fee" data-n="1" inputmode="numeric" class="n${약==="무약정"?"":빔(돈(p.fee))}" value="${약==="무약정"?"0":콤(돈(p.fee))}" placeholder="앱에 뜬 금액"${약==="무약정"?" disabled":""}>`
        + `<select data-k="phone" class="${빔(폰v)}">${고름([["","고르기"],["-","쓰던 폰 그대로"]].concat(폰v==="?" ? [["?", "새 폰 · 기종 고르기" + (p.want?" ("+p.want+")":"")]] : []).concat(기.map(x=>[x,x])), 폰v)}</select>`
        + `<label class="ck"><input type="checkbox" data-k="age"${p.age==="19세 이하"?" checked":""}>청소년</label>${i ? `<button type="button" class="x" data-x="${i}" title="이 사람 빼기">✕</button>` : "<span></span>"}</div>`; }).join("");
    $("#fm_rows").innerHTML = `<div class="fr h"><span>누구</span><span>통신사</span><span>요금제</span><span>실제 한 달 요금</span><span>데이터</span><span>약정</span><span>지금 해지하면</span><span>새 폰</span><span></span><span></span></div>` + 줄 + (d.people.length<6 ? `<button type="button" id="fm_add">＋ 가족 한 명 더</button>` : "");
    const 유통 = [["","통신사"],["SKB","SK"],["KT","KT"],["LG U+","LG"],["케이블·기타","케이블·기타"]], 속 = [["","속도"],["100M","100M"],["500M","500M"],["1G","1G"]], 티 = [["","TV"],["TV 없음","TV 없음"],["1대","TV 1대"],["2대","TV 2대"],["3대 이상","TV 3대"]];
    if(d.speed && !속.some(x=>x[0]===d.speed)) 속.push([d.speed, d.speed]);
    $("#fm_net").innerHTML = `<span class="l">집 인터넷·TV</span><div class="sg2">${[["집에 있음","있음"],["없음","없음"]].map(([v,글])=>`<button type="button" data-net="${v}" class="${d.netHave===v?"on":""}">${글}</button>`).join("")}</div>`
      + (통 ? `<select data-d="netCarrier">${고름(유통, d.netCarrier||"")}</select><select data-d="speed">${고름(속, d.speed||"")}</select><select data-d="tvCount">${고름(티, d.tvCount||"")}</select><input data-d="netBill" data-n="1" inputmode="numeric" class="n" value="${콤(돈(d.netBill))}" placeholder="실제 한 달 요금">` : "");
    $("#fm_phone").value = (d.people[0]||{}).phone || d.phone || ""; }
  function 목록만들기(){ $("#fm_lists").innerHTML = ["SK","KT","LG"].map(c=>`<datalist id="l_${c}">${(문진목록.요금제[c]||[]).map(x=>`<option value="${esc(x.이름)}">월 ${콤(x.정가)}원</option>`).join("")}</datalist>`).join("")
    + `<datalist id="l_gb">${[3,5,10,20,30,50,100].map(x=>`<option value="${x}">`).join("")}</datalist><datalist id="l_name">${["본인","엄마","아빠","배우자","아들","딸"].map(x=>`<option value="${x}">`).join("")}</datalist>`; }
  function 바뀜(el){ const d = 지금.차트, 줄 = el.closest(".fr"), k = el.dataset.k, v = el.type==="checkbox" ? el.checked : el.dataset.n ? el.value.replace(/\D/g,"") : el.value.trim();
    if(el.dataset.n) el.value = 콤(v);
    if(el.dataset.d){ d[el.dataset.d] = v; return; }
    if(!줄 || !k) return; const p = d.people[+줄.dataset.i];
    if(k==="phone"){ p.phonePlan = v==="" ? "" : v==="-" ? "지금 폰 그대로 쓸래요" : "새 폰으로 바꿀래요"; if(v!=="?") p.want = v && v!=="-" ? v : ""; }
    else if(k==="age") p.age = v ? "19세 이하" : (p.age==="19세 이하" ? "35~64세" : p.age||"");
    else if(k==="contract"){ p.contract = v; if(v==="무약정"){ p.end = "끝남"; p.fee = "없음"; } else { if(p.end==="끝남") p.end = ""; if(p.fee==="없음") p.fee = ""; } }
    else if(k==="carrier"){ if(p.carrier!==v) p.plan = ""; p.carrier = v; }
    else p[k] = v;
    // 줄을 통째로 다시 그리면 옆 칸을 누르던 손이 헛나가므로, 딸린 칸만 그 자리에서 고침
    if(el.type!=="checkbox" && k!=="name") el.classList.toggle("mt", v==="");
    const 칸 = n => 줄.querySelector(`[data-k="${n}"]`), 사 = 차트_통신사(p.carrier), 플 = 칸("plan");
    if(k==="carrier"){ 플.value = ""; 플.classList.add("mt"); if(문진목록.요금제[사]) 플.setAttribute("list", "l_"+사); else 플.removeAttribute("list"); }
    if(k==="carrier" || k==="plan"){ const x = (문진목록.요금제[사]||[]).find(x=>x.이름===p.plan); 칸("bill").placeholder = x ? "정가 "+콤(x.정가) : "원"; }
    if(k==="contract"){ const f = 칸("fee"), 무 = v==="무약정"; f.disabled = 무; f.value = 무 ? "0" : 콤(돈(p.fee)); f.classList.toggle("mt", !무 && f.value===""); } }
  function 끝내기(){ const d = 지금.차트, 본 = {}; d.people.forEach((p,i)=>{ let n = String(p.name||"").trim() || (i ? "가족 "+(i+1) : "본인"), 밑 = n, k = 2; while(본[n]) n = 밑 + (k++); 본[n] = 1; p.name = n; });   // 이름이 같으면 조건(누구 폰)이 섞이므로 번호를 붙임
    const 전 = $("#fm_phone").value.trim(); d.phone = 전; d.people[0].phone = 전; d.name = d.people[0].name;
    if(!d.people[0].carrier){ $("#fm_msg").textContent = "첫 번째 분의 통신사만은 골라 주십시오. 나머지 빈칸은 나중에 채워도 됩니다."; return; }
    const 이름 = /^(본인|가족 \d)$/.test(d.name) ? "새 손님" : d.name + "네";
    if(상담.불러오기(d, null, 이름, 지금.id)){ 보관({id:지금.id, 이름, 차트:d}); 닫기(); } }

  /* ④ 설정 — 고객대장 · 마이크 · 오늘 자료 */
  function 설정(어디){ 설정그림(); $("#menu").classList.add("on"); if(어디==="마이크") 마이크시험(); }
  function 설정닫기(){ $("#menu").classList.remove("on"); 시험끝(); }
  function 설정그림(){ const c = 연결(), S = window.상담 && 상담.S; $("#cf_crm").innerHTML = c && !$("#cf_crm").dataset.다시 ? `<b>고객대장</b><p class="g">연결돼 있습니다.</p><button type="button" id="cf_re">다시 연결하기</button>` : 연결칸("설정");
    if(S && S.자료){ const 받 = S.자료.받음; $("#cf_data").innerHTML = ["SK","KT","LG"].map(t=>`<div class="ln3"><span>${t} 단가표</span><b class="${S.자료.묵은통신사.includes(t)?"r":"g"}">${esc(S.자료.표날[t]||"없음")}${S.자료.묵은통신사.includes(t)?" · 기한 지남":""}</b></div>`).join("")
      + `<div class="ln3"><span>공통지원금</span><b class="${S.자료.공통묵음?"r":"g"}">${esc(S.자료.날짜)}${S.자료.공통묵음?" · 기한 지남":""}</b></div>` + (c ? "" : `<p class="r">고객대장을 연결하면 단가표가 자동으로 들어옵니다.</p>`) + (받 && 받.문제.length ? `<p class="r">${받.문제.map(esc).join("<br>")}</p>` : ""); } }

  /* ⑤ 마이크 — 고르기 · 소리 막대 · 알아듣기 시험 */
  let 흐름 = null, 소리판 = null;
  const 고른마이크 = () => { try { return localStorage.getItem("참셈_마이크장치")||""; } catch(e){ return ""; } };
  const 마이크열기 = id => navigator.mediaDevices.getUserMedia({audio: id ? {deviceId:{exact:id}} : true});
  function 시험끝(){ if(흐름){ 흐름.getTracks().forEach(t=>t.stop()); 흐름 = null; } if(소리판){ try { 소리판.close(); } catch(e){} 소리판 = null; } }
  async function 마이크시험(){ const st = $("#mc_st"), bar = $("#mc_bar i"), 말하 = (글, 꼴) => { st.className = 꼴||""; st.textContent = 글; };
    시험끝(); if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 말하("이 브라우저는 마이크를 쓸 수 없습니다. 크롬으로 열어 주십시오.", "r");
    말하("화면 위에 「마이크 사용」을 묻는 창이 뜨면 「허용」을 눌러 주십시오.");
    try { 흐름 = await 마이크열기(고른마이크()).catch(e=>{ if(고른마이크() && /NotFound|Overconstrained/.test(e.name)){ localStorage.removeItem("참셈_마이크장치"); return 마이크열기(""); } throw e; }); }
    catch(e){ document.body.dataset.마이크시험 = "오류:"+e.name; return 말하({NotAllowedError:"마이크가 막혀 있습니다. 주소창 왼쪽 그림을 눌러 마이크를 「허용」으로 바꾸고 다시 눌러 주십시오. 그래도 안 되면 윈도우 설정 → 개인 정보 및 보안 → 마이크를 켜 주십시오.", NotFoundError:"이 컴퓨터에서 마이크를 찾지 못했습니다. 마이크를 꽂거나 켠 뒤 다시 눌러 주십시오.", NotReadableError:"다른 프로그램이 마이크를 쓰고 있습니다. 그 프로그램을 끄고 다시 눌러 주십시오."}[e.name] || "마이크를 열지 못했습니다 ("+e.name+").", "r"); }
    const 내 = 흐름, 들 = (await navigator.mediaDevices.enumerateDevices()).filter(x=>x.kind==="audioinput" && !/^(default|communications)$/.test(x.deviceId)), 고 = 고른마이크();
    $("#mc_dev").innerHTML = `<option value="">윈도우 기본 마이크</option>` + 들.map((x,i)=>`<option value="${esc(x.deviceId)}"${x.deviceId===고?" selected":""}>${esc(x.label||"마이크 "+(i+1))}</option>`).join("");
    소리판 = new (window.AudioContext||window.webkitAudioContext)(); const 판 = 소리판, an = 판.createAnalyser(); an.fftSize = 1024; 판.createMediaStreamSource(내).connect(an); const 통 = new Float32Array(1024), t0 = performance.now(); let 큰 = 0, 됨 = false;
    말하("아무 말이나 해 보십시오. 막대가 움직이면 됩니다.");
    (function 재기(){ if(흐름!==내) return; an.getFloatTimeDomainData(통); const r = Math.sqrt(통.reduce((s,x)=>s+x*x,0)/통.length); 큰 = Math.max(큰, r); bar.style.width = Math.min(100, Math.round(r*500))+"%";
      if(!됨 && r > .02){ 됨 = true; document.body.dataset.마이크시험 = "소리"; 말하("소리가 잘 들어옵니다. 이제 「말로 하기」를 누르고 말씀하시면 됩니다.", "g"); }
      const 지남 = performance.now()-t0; if(!됨 && 지남 > 8000){ 됨 = true; document.body.dataset.마이크시험 = "조용"; 말하(들.length>1 ? "소리가 안 들어옵니다. 위 칸에서 다른 마이크를 골라 보십시오." : "소리가 안 들어옵니다. 마이크 음소거 단추와 윈도우 소리 설정의 입력 볼륨을 봐 주십시오.", "r"); }
      if(지남 > 20000){ bar.style.width = "0"; return 시험끝(); } setTimeout(재기, 60); })(); }

  /* ⑥ 고객대장에 저장 */
  function 저장칸(){ const 차 = 상담.S.차트||{}, p = (차.people||[])[0]||{}; $("#sv_name").value = p.name && !/^(본인|엄마|아빠)$/.test(p.name) ? p.name : 차.name && !/^(본인|엄마|아빠)$/.test(차.name) ? 차.name : ""; $("#sv_phone").value = p.phone||차.phone||""; $("#sv_st").textContent = ""; $("#sv_st").className = ""; $("#sv").style.display = 상담.S.정정 ? "none" : ""; }
  async function 저장(){ const st = $("#sv_st"), b = $("#sv_go"), S = 상담.S, 손 = {이름:$("#sv_name").value.trim(), 연락처:$("#sv_phone").value.trim()}, 글 = (t, c) => { st.className = c||""; st.textContent = t; };
    if(!손.이름) return 글("손님 성함을 적어 주십시오.", "r"); if(!전화바름(손.연락처)) return 글("휴대폰 번호를 010부터 끝까지 적어 주십시오.", "r");
    if(!연결()){ 글("고객대장을 먼저 연결해 주십시오.", "r"); return 설정(); }
    b.disabled = true; 글("저장하는 중…");
    try { const j = await 부르기(상담.저장할것(손)); 글("고객대장 「접수고객」에 저장했습니다.", "g"); document.body.dataset.저장 = j.receipt_id||"됨"; } catch(e){ 글("저장하지 못했습니다: " + e.message, "r"); } b.disabled = false; }

  /* 단추 걸기 */
  function 걸기(){ 목록만들기();
    $("#fm").addEventListener("change", e=>바뀜(e.target));
    $("#fm").addEventListener("click", e=>{ const b = e.target.closest("button"); if(!b) return; if(b.id==="fm_add"){ 지금.차트.people.push(새사람(지금.차트.people.length)); return 그리기(); }
      if(b.dataset.x){ 지금.차트.people.splice(+b.dataset.x, 1); return 그리기(); } if(b.dataset.net){ 지금.차트.netHave = b.dataset.net; return 그리기(); }
      if(b.id==="fm_go") return 끝내기(); if(b.id==="fm_no") return 닫기(); });
    $("#cfg").addEventListener("click", ()=>$("#menu").classList.contains("on") ? 설정닫기() : 설정()); $("#cf_x").addEventListener("click", 설정닫기); $("#datechip").addEventListener("click", ()=>설정());
    $("#cf_crm").addEventListener("click", e=>{ if(e.target.id==="cf_re"){ $("#cf_crm").dataset.다시 = "1"; 설정그림(); delete $("#cf_crm").dataset.다시; } });
    $("#mc_go").addEventListener("click", 마이크시험); $("#mc_dev").addEventListener("change", e=>{ try { if(e.target.value) localStorage.setItem("참셈_마이크장치", e.target.value); else localStorage.removeItem("참셈_마이크장치"); } catch(x){} 마이크시험(); });
    $("#cf_get").addEventListener("click", async e=>{ e.target.disabled = true; e.target.textContent = "받는 중…"; await 상담.자료받기(); 설정그림(); e.target.disabled = false; e.target.textContent = "지금 다시 받기"; });
    $("#backoffice").addEventListener("click", ()=>{ 설정닫기(); $("#office").innerHTML = `<div class="oh"><span>단가표 손으로 넣기 · 보스 보기 <small>손님이 보는 자리에서는 열지 마십시오</small></span><button type="button" id="of_x">닫고 상담으로 돌아가기</button></div><iframe src="참셈.html" title="자료 관리"></iframe>`; $("#office").classList.add("on"); $("#of_x").addEventListener("click", ()=>{ $("#office").classList.remove("on"); $("#office").innerHTML = ""; 상담.자료다시(); }); });
    $("#sv_go").addEventListener("click", 저장); $("#fixbtn").addEventListener("click", ()=>적기({id:상담.S.손님id||("N"+Date.now()), 차트:상담.S.차트}));
  }
  return {연결, 부르기, 연결칸, 내손님, 지우기, 적기, 닫기, 설정, 걸기, 저장칸, 고른마이크, 마이크열기, 시험끝};
})();
