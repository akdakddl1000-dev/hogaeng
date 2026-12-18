"use strict";
/* ============================================================
   ⓪ 오늘 단가표 — 사진 받기 (브라우저 전용 · 2026-11-27)
   · 「호갱약방 단가표」 폴더(PC 카톡 받은 파일 폴더)를 한 번 연결하면 새 사진을 몇 초마다 확인해 자동으로 읽습니다.
     크롬의 폴더 접근 기능(File System Access)만 씁니다 — 따로 설치할 것 없음.
   · 끌어다 놓기도 됩니다 (사진 · 단가표 json).
   · 읽기는 단가표읽기.js가 합니다 (화면과 떨어진 부품 — 카톡 자동조작에서도 그대로 씀).
   · 저장할 때마다 같은 폴더의 「참셈_저장본」에 json을 같이 씁니다. 크롬 기록을 지워도 폴더를 다시 연결하면 되살립니다.
   · AI 키는 「보스 보기」 설정에만 보이고, 이 컴퓨터의 브라우저에만 저장됩니다 (저장소·문서에 안 넣음).
   ============================================================ */
const 사진_키저장 = "참셈_AI키", 사진_환율저장 = "참셈_환율", 사진_본것저장 = "참셈_사진_본것", 사진_만료저장 = "참셈_AI키만료", 사진_인증저장 = "참셈_AI인증";
const 사진_저장폴더 = "참셈_저장본";
const 사진_확장자 = /\.(jpe?g|png|webp)$/i;
var 단가사진 = {목록:[], 폴더:null, 폴더상태:"없음", 감시:null, 고른:null, 처리중:false};

function 사진_저장소(){ try{ return window.localStorage; }catch(e){ return null; } }
function 사진_AI키(){ const s = 사진_저장소(); return s ? (s.getItem(사진_키저장)||"") : ""; }
function 사진_키만료(){ const s = 사진_저장소(); return s ? (s.getItem(사진_만료저장)||"") : ""; }
/* 키 만료 알림 — 만료 7일 전부터 보스 보기에 (만료일은 Console에서 키를 만들 때 정한 날을 보스가 적어 둠) */
function 사진_만료남은(오늘){
  const d = 사진_키만료(); if(!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  return Math.round((new Date(d+"T00:00:00Z") - new Date((오늘||사진_오늘())+"T00:00:00Z"))/864e5);
}
function 사진_만료말(){
  const n = 사진_만료남은(); if(n==null || n > 7) return "";
  return n < 0 ? `<b class="g-stop">⚠ AI 키가 ${사진_키만료()}에 만료됐습니다 — 사진 읽기가 안 됩니다. Console에서 새 키를 만들어 아래에 넣어 주십시오.</b>`
    : `<b class="g-warn">⚠ AI 키가 ${n===0?"오늘":n+"일 뒤"}(${사진_키만료()}) 만료됩니다 — 미리 Console에서 새 키를 만들어 아래에 넣어 주십시오.</b>`;
}
function 사진_환율(){ const s = 사진_저장소(); return +(s && s.getItem(사진_환율저장)) || 사진읽기_설정.환율; }
function 사진_오늘(){ return ISO(new Date()); }
function 사진_파일날(f){ return ISO(new Date(f.lastModified)); }

/* ── 폴더 손잡이는 IndexedDB에 보관 (다음에 켜면 클릭 한 번으로 다시 허락) ── */
function 사진_IDB(){
  return new Promise((ok, no)=>{
    const r = indexedDB.open("참셈", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("폴더");
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
}
async function 사진_손잡이저장(h){ try{ const db = await 사진_IDB(); db.transaction("폴더","readwrite").objectStore("폴더").put(h, "단가표"); }catch(e){} }
async function 사진_손잡이읽기(){
  try{ const db = await 사진_IDB(); return await new Promise(ok=>{ const r = db.transaction("폴더").objectStore("폴더").get("단가표"); r.onsuccess=()=>ok(r.result||null); r.onerror=()=>ok(null); }); }
  catch(e){ return null; }
}

/* ── 설정 (보스 보기) ── */
function 사진설정그리기(){
  const 칸 = document.getElementById("사진설정"); if(!칸) return;
  const k = 사진_AI키();
  const 만 = 사진_만료말();
  const 인증 = (사진_저장소()||{getItem:()=>null}).getItem(사진_인증저장);
  칸.innerHTML = (만 ? `<div class="stop-box" id="키만료알림" style="margin-bottom:6px">${만}</div>` : "") + `<div class="row" style="align-items:end">
    <div style="grid-column:span 2"><label>AI 키 (Claude API · 사진 읽기용) ${k?`<b class="g-ok">저장됨 …${esc(k.slice(-4))}</b>`:`<b class="g-warn">없음 — 사진은 보이지만 자동으로 안 채웁니다</b>`}</label>
      <input id="AI키입력" type="password" autocomplete="off" placeholder="${k?"바꾸려면 새 키를 넣으십시오":"sk-ant-…"}"></div>
    <div><label>키 만료일 (Console에서 정한 날 · 없으면 비움)</label><input id="AI키만료" type="date" value="${esc(사진_키만료())}"></div>
    <div><label>환율 (원/달러, 비용 표시용)</label><input id="환율입력" type="number" value="${사진_환율()}"></div>
    <div style="display:flex;gap:6px"><button class="sm" onclick="사진설정저장()">저장</button>${k?`<button class="sm" onclick="사진키지우기()">키 지우기</button>`:""}</div></div>
    <p class="note" style="margin:2px 0 0">키는 이 컴퓨터의 크롬에만 저장되고, 사진을 읽을 때 Anthropic으로 직접 갑니다. 매장 컴퓨터 말고는 넣지 마십시오.
      「sk-ant-」로 시작하는 키면 됩니다 (sk-ant-api… · sk-ant-usr… 둘 다). 보내는 방식(Bearer / x-api-key)은 자동으로 맞춥니다${인증?` — 지금 키는 <b>${esc(인증)}</b>로 됨`:""}.</p>`;
}
function 사진설정저장(){
  const s = 사진_저장소(); if(!s) return;
  const k = document.getElementById("AI키입력").value.trim(), 환 = +document.getElementById("환율입력").value;
  const 만 = (document.getElementById("AI키만료")||{}).value || "";
  if(k && !사진읽기_키모양(k)){ alert("AI 키 모양이 아닙니다 — 「sk-ant-」로 시작하는 영문·숫자 키를 그대로 붙여넣어 주십시오."); return; }
  if(k){ s.setItem(사진_키저장, k); s.removeItem(사진_인증저장); }
  if(만) s.setItem(사진_만료저장, 만); else s.removeItem(사진_만료저장);
  if(환>0) s.setItem(사진_환율저장, String(환));
  사진설정그리기(); 사진받기그리기();
  if(k) 단가사진.목록.filter(p=>p.상태==="키없음").forEach(p=>{ p.상태="대기"; }), 사진처리();
}
function 사진키지우기(){ const s = 사진_저장소(); if(s){ s.removeItem(사진_키저장); s.removeItem(사진_인증저장); } 사진설정그리기(); 사진받기그리기(); }
/* AI에 보내기 — 키 · 이 컴퓨터에서 지난번에 된 인증 방식 먼저 · 된 방식을 기억 */
async function 사진_AI보내기(본문){
  const s = 사진_저장소();
  const 응답 = await 사진읽기_보내기(본문, {키:사진_AI키(), 브라우저:true, 인증방식:(s && s.getItem(사진_인증저장)) || null});
  if(s && 응답.__인증방식 && s.getItem(사진_인증저장)!==응답.__인증방식){ s.setItem(사진_인증저장, 응답.__인증방식); 사진설정그리기(); }
  return 응답;
}
/* 카톡이 한 번에 보낸 사진 묶음: 「KakaoTalk_날짜_시각_01·_11·_21」 → 같은 「KakaoTalk_날짜_시각」 */
function 사진_묶음키(이름){ return 사진읽기_묶음키(이름); }

/* ── 사진 받기 칸 (폴더 · 끌어다 놓기 · 받은 사진 목록) ── */
function 사진받기그리기(){
  const 칸 = document.getElementById("사진받기"); if(!칸) return;
  const 지원 = typeof window.showDirectoryPicker === "function";
  const 상 = 단가사진.폴더상태;
  const 오늘것 = 단가사진.목록;
  const 총원 = 오늘것.reduce((t,p)=>t+(p.비용?p.비용.원:0),0);
  칸.innerHTML = `<div class="사진받기틀">
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      ${!지원 ? `<b class="g-stop">이 브라우저는 폴더 연결이 안 됩니다 — 크롬으로 여십시오.</b> 끌어다 놓기는 됩니다.`
        : 상==="연결" ? `<b class="g-ok">📂 「${esc(단가사진.폴더.name)}」 연결됨</b> <span class="note">새 사진을 몇 초마다 확인합니다</span>
            <button class="sm" onclick="폴더지금확인()">지금 확인</button> <button class="sm" onclick="폴더연결()">다른 폴더</button>`
        : 상==="허락필요" ? `<button class="act" onclick="폴더다시허락()">📂 「${esc(단가사진.폴더.name)}」 다시 연결 (클릭 한 번)</button> <span class="note">크롬을 다시 켜면 한 번 눌러 주셔야 합니다</span>`
        : `<button class="act" onclick="폴더연결()">📂 단가표 폴더 연결</button> <span class="note">「호갱약방 단가표」 폴더를 고르고 「파일 보기·수정 허용」</span>`}
    </div>
    <div style="margin:8px 0;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      <button class="act" onclick="document.getElementById('엑셀고르기').click()">📊 오늘 단가표 엑셀 넣기</button>
      <input type="file" id="엑셀고르기" accept=".xlsx" multiple style="display:none" onchange="[...this.files].forEach(f=>엑셀파일넣기(f,'고름'));this.value=''">
      <span class="note">블랙문(BCRM)에서 받은 엑셀 — SK 통합 · KT 레드. 엑셀이 있으면 사진은 안 넣어도 됩니다.</span></div>
    <div id="엑셀결과">${단가사진.엑셀결과||""}</div>
    <div class="놓는곳" id="놓는곳">여기로 단가표 엑셀 · 사진(또는 json)을 끌어다 놓으셔도 됩니다</div>
    ${오늘것.length ? `<table class="사진목록"><tr><th style="text-align:left">사진</th><th>통신사</th><th style="text-align:left">상태</th><th>비용</th></tr>` +
      오늘것.map(p=>`<tr class="${단가사진.고른===p.id?"고름":""}" onclick="사진고르기('${p.id}')" style="cursor:pointer">
        <td style="text-align:left">${esc(p.이름)}<div class="note">${p.출처==="폴더"?"폴더":"끌어다 놓음"}</div></td>
        <td>${p.통신사||"—"}</td>
        <td style="text-align:left">${사진상태말(p)}</td>
        <td class="mono">${p.비용?(p.비용.묶음?`<span class="note">묶음</span>`:`${p.비용.원.toLocaleString("ko-KR")}원`):"—"}</td></tr>`).join("") +
      `<tr><td colspan="3" style="text-align:right" class="note">오늘 사진 읽기 비용 합계</td><td class="mono"><b>${총원.toLocaleString("ko-KR")}원</b></td></tr></table>` : ""}
  </div>`;
  const 놓 = document.getElementById("놓는곳");
  ["dragenter","dragover"].forEach(t=>놓.addEventListener(t, e=>{ e.preventDefault(); 놓.classList.add("위"); }));
  ["dragleave","drop"].forEach(t=>놓.addEventListener(t, e=>{ e.preventDefault(); 놓.classList.remove("위"); }));
  놓.addEventListener("drop", e=>사진파일들받기([...e.dataTransfer.files], "끌어다 놓음"));
}
function 사진상태말(p){
  const 표 = p.적용 && p.적용.표시 ? Object.values(p.적용.표시).flat().length : 0;
  const 말 = {
    대기:()=>`<span class="note">기다리는 중</span>`, 읽는중:()=>`<b>AI가 읽는 중…</b>`,
    키없음:()=>`<span class="g-warn">AI 키 없음 — 사진만 보임</span>`,
    채움:()=>`<b class="g-ok">${p.적용.채운}칸 채움</b>${p.적용.못읽음?` · <b class="g-stop">못 읽은 칸 ${p.적용.못읽음}</b>`:""}${표?` · <b class="g-warn">대조할 칸 ${표}</b>`:""}${p.적용.건너뜀.length?` · 건너뜀 ${p.적용.건너뜀.length}`:""}${p.묶음장수>1?` <span class="note">(${p.묶음장수}장 묶어 읽음)</span>`:""}${p.지원금칸?` · <span class="note">이통사지원금 ${p.지원금칸}칸 → 공개 정보 대조</span>`:""}`,
    따로:()=>`<b class="g-warn">「${esc(p.표종류)}」 — 휴대폰 단가표에 안 넣음</b>${p.묶음장수>1?` <span class="note">(${p.묶음장수}장 묶음 중)</span>`:""}`,
    멈춤:()=>`<b class="g-warn">멈춤: ${esc(p.막힘||"")}</b>${p.날짜다름?` <button class="sm" onclick="event.stopPropagation();사진날짜확인('${p.id}')">날짜 확인함 — 채우기</button>`:""}`,
    오류:()=>`<b class="g-stop">${esc(p.오류||"오류")}</b> <button class="sm" onclick="event.stopPropagation();사진다시('${p.id}')">다시</button>`,
    안됨:()=>`<span class="g-warn">${esc(p.오류||"")}</span>`
  }[p.상태];
  return 말 ? 말() : p.상태;
}

/* ── 폴더 연결 ── */
async function 폴더연결(){
  try{
    const h = await window.showDirectoryPicker({id:"hogaeng-prices", mode:"readwrite"});
    await 폴더연결됨(h, true);
  }catch(e){ if(e && e.name!=="AbortError") alert("폴더를 열지 못했습니다: " + e.message); }
}
async function 폴더다시허락(){
  const h = 단가사진.폴더; if(!h) return 폴더연결();
  const p = await h.requestPermission({mode:"readwrite"});
  if(p==="granted") await 폴더연결됨(h, false);
}
async function 폴더연결됨(h, 처음){
  단가사진.폴더 = h; 단가사진.폴더상태 = "연결";
  await 사진_손잡이저장(h);
  const 되살린 = await 폴더에서되살리기();
  await 폴더훑기(처음);
  if(단가사진.감시) clearInterval(단가사진.감시);
  단가사진.감시 = setInterval(()=>폴더훑기(false), 4000);
  사진받기그리기();
  if(되살린) { const r = document.getElementById("단가잠금"); if(r) 잠금그리기(); }
}
async function 폴더지금확인(){ await 폴더훑기(false); }

function 사진_본것(){ try{ return new Set(JSON.parse(사진_저장소().getItem(사진_본것저장)||"[]")); }catch(e){ return new Set(); } }
function 사진_본것더하기(k){ try{ const s = 사진_본것(); s.add(k); 사진_저장소().setItem(사진_본것저장, JSON.stringify([...s].slice(-500))); }catch(e){} }

/* 폴더 훑기 — 처음 연결 때는 「오늘 들어온 사진」만, 그다음부터는 새로 생긴 사진만 */
async function 폴더훑기(처음){
  const h = 단가사진.폴더; if(!h || 단가사진.폴더상태!=="연결") return;
  let 새것 = [];
  try{
    for await (const e of h.values()){
      if(e.kind!=="file") continue;
      if(!사진_확장자.test(e.name) && !/\.heic$/i.test(e.name) && !/\.xlsx$/i.test(e.name)) continue;
      const f = await e.getFile();
      const k = `${f.name}|${f.size}|${f.lastModified}`;
      if(사진_본것().has(k)) continue;
      사진_본것더하기(k);
      if(사진_파일날(f) !== 사진_오늘()) continue;      // 지난 사진은 건너뜀 (오늘 표만)
      새것.push(f);
    }
  }catch(e){
    단가사진.폴더상태 = "허락필요"; 사진받기그리기(); return;
  }
  if(새것.length) 사진파일들받기(새것, "폴더");
}

/* ── 사진·json 받기 ── */
function 사진파일들받기(파일들, 출처){
  // 엑셀(.xlsx)이 있으면 엑셀을 먼저 — 사진 읽기는 엑셀이 없을 때의 예비 (보스 11-27)
  const 엑셀들 = 파일들.filter(f=>/\.xlsx$/i.test(f.name));
  엑셀들.forEach(f=>엑셀파일넣기(f, 출처));
  파일들 = 파일들.filter(f=>!/\.xlsx$/i.test(f.name));
  if(!파일들.length){ 사진받기그리기(); return; }
  파일들.forEach(f=>{
    if(/\.json$/i.test(f.name)){ 사진_json넣기(f); return; }
    const p = {id:"p"+Math.random().toString(36).slice(2,9), 이름:f.name, 출처, 파일:f, url:null, 상태:"대기"};
    if(/\.heic$/i.test(f.name)){ p.상태="안됨"; p.오류="아이폰 HEIC 사진은 못 읽습니다 — 카톡으로 다시 받거나 jpg로 저장"; }
    else if(!사진_확장자.test(f.name) && !/^image\//.test(f.type)){ p.상태="안됨"; p.오류="사진 파일이 아닙니다"; }
    else p.url = URL.createObjectURL(f);
    단가사진.목록.push(p);
    if(!단가사진.고른 && p.url) 단가사진.고른 = p.id;
  });
  사진받기그리기(); 사진처리();
}
function 사진_json넣기(f){
  const r = new FileReader();
  r.onload = () => {
    try{
      const j = JSON.parse(r.result);
      if(!j.값 || !j.값.carrier) throw new Error("단가표 json이 아닙니다");
      단가표들[단가표키(j)] = j;
      try{ 단가표저장(j); }catch(e){}
      단가표상태(); 폼다시그리기(true); 잠금그리기();
    }catch(e){ alert(f.name + ": " + e.message); }
  };
  r.readAsText(f, "utf-8");
}

/* 사진 → AI가 읽기 좋은 크기의 jpg 조각들 (세로로 긴 단가표는 위→아래로 잘라 글자 크기를 지킴 — 사진읽기_조각계획) */
async function 사진준비(f, 사진번호){
  const 그림 = await createImageBitmap(f);
  const 계획 = 사진읽기_조각계획(그림.width, 그림.height);
  const 조각들 = [];
  for(let i=0;i<계획.length;i++){
    const {y, h} = 계획[i];
    const 비 = Math.min(1, 사진읽기_긴변 / Math.max(그림.width, h));
    const c = document.createElement("canvas");
    c.width = Math.round(그림.width*비); c.height = Math.round(h*비);
    c.getContext("2d").drawImage(그림, 0, y, 그림.width, h, 0, 0, c.width, c.height);
    const b = await new Promise(ok=>c.toBlob(ok, "image/jpeg", 0.92));
    const b64 = await new Promise(ok=>{ const r = new FileReader(); r.onload=()=>ok(String(r.result).split(",")[1]); r.readAsDataURL(b); });
    조각들.push({b64, 종류:"image/jpeg", 파일이름:f.name, 크기:[c.width, c.height], 사진번호:사진번호||1, 조각:계획.length>1 ? `${i+1}/${계획.length}` : null});
  }
  return 조각들;
}

/* ── 한 장씩 차례로 읽기 ── */
async function 사진처리(){
  if(단가사진.처리중) return;
  단가사진.처리중 = true;
  try{
    for(;;){
      const p = 단가사진.목록.find(x=>x.상태==="대기"); if(!p) break;
      const 키 = 사진_AI키();
      if(!키){ p.상태 = "키없음"; 사진받기그리기(); continue; }
      p.상태 = "읽는중"; 사진받기그리기();
      try{
        const 이미지들1 = await 사진준비(p.파일, 1);
        const 이미지 = 이미지들1[0];
        // 제로노트·공시 캡처 (파일 이름으로 구분) → 공통지원금 표로 읽어 팩트체크 셋째 출처로
        if(/제로|zero|공시/i.test(p.이름) && typeof 공시읽기_요청==="function"){
          const 풀 = 사진읽기_풀기(await 사진_AI보내기(공시읽기_요청(이미지들1.length===1 ? 이미지 : 이미지들1, 공통기종목록())), {환율:사진_환율()});
          p.비용 = 풀.비용;
          if(풀.문제){ p.상태 = "오류"; p.오류 = 풀.문제; continue; }
          const r = 공시읽기_값으로(풀.결과, typeof 공개상태!=="undefined" ? 공개상태.준비 : null, p.이름, new Date(Date.now()+9*3600e3).toISOString().replace("Z","+09:00").slice(0,19)+"+09:00");
          if(r.막힘){ p.상태 = "멈춤"; p.막힘 = r.막힘; continue; }
          if(typeof 공개_추가더하기==="function") 공개_추가더하기(r.값);
          p.상태 = "채움"; p.통신사 = "공시"; p.적용 = {채운:r.값.length, 건너뜀:r.못, 표시:{}};
          continue;
        }
        // 같은 카톡 묶음(같은 시각에 받은 사진)은 한 번에 묶어 읽습니다 — 한 통신사 단가표가 여러 장이어도 한 번에
        const 키묶 = 사진_묶음키(p.이름);
        const 장들 = 키묶 ? 단가사진.목록.filter(x=>x.상태==="대기" && x.url && 사진_묶음키(x.이름)===키묶 && !/제로|zero|공시/i.test(x.이름)) : [];
        const 묶 = [p, ...장들.filter(x=>x!==p)].slice(0, 6);
        묶.forEach(x=>{ x.상태 = "읽는중"; }); 사진받기그리기();
        const 이미지들 = [...이미지들1, ...(await Promise.all(묶.slice(1).map((x,i)=>사진준비(x.파일, i+2)))).flat()];
        const 틀 = 사진읽기_틀정보(["SK","KT","LG"].map(c=>{ const T = 단가표고르기(c); return T && T.표; }));
        const 풀린 = 사진읽기_풀기(await 사진_AI보내기(사진읽기_요청(틀, 이미지들, {올해:사진_오늘().slice(0,4)})), {환율:사진_환율()});
        p.비용 = 풀린.비용;
        묶.forEach(x=>{ x.묶음장수 = 묶.length; if(x!==p) x.비용 = {원:0, 묶음:true}; });
        if(풀린.문제){ 묶.forEach(x=>{ x.상태 = "오류"; x.오류 = 풀린.문제; }); continue; }
        const 나눔 = 사진읽기_나누기(풀린.결과);
        나눔.따로.forEach(z=>{ const x = 묶[z.번호-1]; if(x){ x.상태 = "따로"; x.표종류 = z.표종류; x.통신사 = z.통신사!=="모름" ? z.통신사 : null; } });
        나눔.표들.forEach(t=>{
          const 이것들 = t.사진번호들.map(n=>묶[n-1]).filter(Boolean);
          if(!이것들.length) 이것들.push(p);
          이것들.forEach(x=>{ x.결과 = t.결과; x.통신사 = t.통신사; });
          사진채우기(이것들[0], false);
        });
        묶.filter(x=>x.상태==="읽는중").forEach(x=>{ x.상태 = "멈춤"; x.막힘 = "이 사진에서 읽은 표가 없습니다"; });
        // LG는 사진으로만 받음 — 같은 사진을 한 번 더 따로 읽어 두 결과를 비교 + 직전 확정 표와 비교 (보스 11-27 지시 18-2)
        const LG표 = 나눔.표들.find(t=>t.통신사==="LG");
        if(LG표 && typeof LG확인만들기==="function"){
          let 둘째표 = null;
          try{
            const 풀2 = 사진읽기_풀기(await 사진_AI보내기(사진읽기_요청(틀, 이미지들, {올해:사진_오늘().slice(0,4)})), {환율:사진_환율()});
            if(풀2.비용 && p.비용) p.비용 = {...p.비용, 원:(p.비용.원||0) + (풀2.비용.원||0)};
            const t2 = !풀2.문제 && 사진읽기_나누기(풀2.결과).표들.find(t=>t.통신사==="LG");
            if(t2){ 둘째표 = 단가표초안("LG", 사진_오늘()); 사진읽기_적용(둘째표, t2.결과, 단가편집.지난, {오늘:사진_오늘(), 날짜무시:true, 새기종허용:true}); }
          }catch(e){ 둘째표 = null; }
          LG확인만들기(단가편집.초안들.LG || 단가편집.초안, 둘째표, 사진_오늘(), LG표.결과.공지 || null);
        }
      }catch(e){ 단가사진.목록.filter(x=>x===p || x.상태==="읽는중").forEach(x=>{ x.상태 = "오류"; x.오류 = e.message; }); }
      사진받기그리기();
    }
  } finally { 단가사진.처리중 = false; 사진받기그리기(); }
}
function 사진채우기(p, 날짜무시){
  const r = p.결과, c = r.통신사;
  if(!["SK","KT","LG"].includes(c)){ p.상태 = "멈춤"; p.막힘 = r.단가표인가 ? "어느 통신사 표인지 못 정했습니다" : "단가표 사진이 아닌 것 같습니다"; return; }
  단가편집시작(c);                       // 그 통신사의 오늘 초안(있으면 이어서)으로 화면을 옮깁니다
  if(c==="SK" && ["공통지원금","선택약정"].includes(r.개통방식)) 단가편집.방식 = r.개통방식;
  const 적 = 사진읽기_적용(단가편집.초안, r, 단가편집.지난, {오늘:사진_오늘(), 날짜무시, 기본방식:단가편집.방식||"선택약정", 새기종허용:true});
  const 같은것 = 단가사진.목록.filter(x=>x.결과===r);
  if(!같은것.includes(p)) 같은것.push(p);
  같은것.forEach(x=>{ x.적용 = 적; x.날짜다름 = false; });
  if(적.막힘){ 같은것.forEach(x=>{ x.상태 = "멈춤"; x.막힘 = 적.막힘; x.날짜다름 = /날짜/.test(적.막힘); }); 단가편집그리기(); return; }
  같은것.forEach(x=>{ x.상태 = "채움"; });
  // 사진의 「이통사지원금」 칸 → 공개 정보 둘째 출처(카톡 단가표)로 대조 — 단가표 칸에는 넣지 않음
  if(!r.__지원금넣음 && typeof 공개_추가더하기==="function" && typeof 공개상태!=="undefined"){
    const 지 = 사진읽기_지원금값(r, 공개상태.준비, {공통기종, 파일이름:p.이름, 시각:new Date(Date.now()+9*3600e3).toISOString().replace("Z","+09:00").slice(0,19)+"+09:00"});
    if(지.값.length){ 공개_추가더하기(지.값); Object.defineProperty(r, "__지원금넣음", {value:true}); }
    p.지원금칸 = 지.값.length; if(지.못.length) 적.경고.push(...지.못.map(x=>"이통사지원금: " + x));
  }
  Object.assign(단가편집.표시들[c] = 단가편집.표시들[c]||{}, 적.표시);
  if(c==="SK"){ const 첫 = (r.행.flatMap(x=>x.칸).find(k=>k.채널)||{}).채널; if(첫) 단가편집.채널 = 첫; }
  if(!단가편집.초안.출처) 단가편집.초안.출처 = `${r.표제목||c+" 단가표"} · 카톡 사진 ${p.이름} (AI 읽기${날짜무시?" · 날짜는 사람이 확인":""})`;
  단가사진.고른 = p.id;
  단가편집그리기();
}
function 사진날짜확인(id){
  const p = 단가사진.목록.find(x=>x.id===id); if(!p || !p.결과) return;
  if(!confirm(`사진 날짜가 ${p.결과.날짜||"없음"}입니다. 오늘(${사진_오늘()}) 단가표가 맞습니까?`)) return;
  사진채우기(p, true); 사진받기그리기();
}
function 사진다시(id){ const p = 단가사진.목록.find(x=>x.id===id); if(p){ p.상태 = "대기"; p.오류 = null; 사진처리(); } }
function 사진고르기(id){
  const p = 단가사진.목록.find(x=>x.id===id); if(!p) return;
  단가사진.고른 = id;
  if(p.통신사 && ["SK","KT","LG"].includes(p.통신사) && p.통신사!==단가편집.통신사) 단가편집시작(p.통신사);
  else 단가편집그리기();
  사진받기그리기();
}

/* ── 표 옆 사진 (단가편집그리기가 부름) ── */
function 사진판그리기(c){
  const 판 = document.getElementById("사진판"); if(!판) return;
  const 이것들 = 단가사진.목록.filter(p=>p.url && (p.통신사===c || !p.통신사));
  const 고른 = 이것들.find(p=>p.id===단가사진.고른) || 이것들.find(p=>p.통신사===c) || null;
  if(!고른){ 판.innerHTML = ""; 판.parentElement.classList.remove("있음"); return; }
  판.parentElement.classList.add("있음");
  판.innerHTML = `<div class="사진틀">
    ${이것들.length>1?`<div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:4px">${이것들.map(p=>`<button class="sm${p.id===고른.id?" on":""}" onclick="사진고르기('${p.id}')">${esc(p.이름.slice(0,14))}</button>`).join("")}</div>`:""}
    <div class="사진창"><img src="${고른.url}" alt="${esc(고른.이름)}" onclick="this.classList.toggle('크게')" title="누르면 크게 / 작게"></div>
    <div class="note">${esc(고른.이름)} · 누르면 크게 · 표와 한 칸씩 대조하십시오</div>
    ${c==="LG" ? `<div id="LG확인판"></div>` : ""}</div>`;
  if(c==="LG" && typeof LG확인그리기==="function") LG확인그리기();
}

/* ── 저장할 때 폴더에도 (참셈_저장본) · 폴더에서 되살리기 ── */
async function 폴더에저장(표){
  const h = 단가사진.폴더;
  if(!h || 단가사진.폴더상태!=="연결") return `<span class="g-warn">폴더가 연결 안 돼 이 컴퓨터 크롬에만 저장 — 「표 파일 내려받기」로도 보관하십시오</span>`;
  try{
    const d = await h.getDirectoryHandle(사진_저장폴더, {create:true});
    const 이름 = `prices_${표.취득일}_${표.값.carrier}.json`;
    const fh = await d.getFileHandle(이름, {create:true});
    const w = await fh.createWritable(); await w.write(JSON.stringify(표, null, 1)); await w.close();
    return `<b class="g-ok">폴더에도 저장: ${esc(h.name)}/${사진_저장폴더}/${esc(이름)}</b>`;
  }catch(e){ return `<span class="g-stop">폴더 저장 실패: ${esc(e.message)} — 「표 파일 내려받기」로 보관하십시오</span>`; }
}
async function 폴더에서되살리기(){
  const h = 단가사진.폴더; if(!h) return 0;
  let n = 0;
  try{
    const d = await h.getDirectoryHandle(사진_저장폴더, {create:false});
    for await (const e of d.values()){
      if(e.kind!=="file" || !/\.json$/i.test(e.name)) continue;
      try{
        const j = JSON.parse(await (await e.getFile()).text());
        if(!j.값 || !j.값.carrier) continue;
        const k = 단가표키(j);
        if(단가표들[k]) continue;
        단가표들[k] = j; try{ 단가표저장(j); }catch(x){}
        n++;
      }catch(x){}
    }
  }catch(e){ return 0; }   // 저장본 폴더가 아직 없음
  if(n){ 단가표상태(); 폼다시그리기(true); 잠금그리기(); 단가편집시작(단가편집.통신사);
    const r = document.getElementById("사진받기"); if(r) setTimeout(()=>alert(`폴더 「${사진_저장폴더}」에서 저장해 둔 단가표 ${n}개를 되살렸습니다.`), 50); }
  return n;
}

/* ── 시작 ── */
async function 사진시작(){
  사진설정그리기(); 사진받기그리기();
  if(typeof window.showDirectoryPicker !== "function") return;
  const h = await 사진_손잡이읽기();
  if(!h) return;
  단가사진.폴더 = h;
  try{
    const p = await h.queryPermission({mode:"readwrite"});
    if(p==="granted") await 폴더연결됨(h, false);
    else { 단가사진.폴더상태 = "허락필요"; 사진받기그리기(); }
  }catch(e){ 단가사진.폴더상태 = "허락필요"; 사진받기그리기(); }
}

/* ── 엑셀 넣기 (보스 11-27 지시 2 · 14) — 엑셀단가표.js로 읽어 참셈 단가표로. 알려진 모양이 아니면 멈추고 머리 칸을 보여 줍니다 ── */
async function 엑셀파일넣기(f, 출처){
  const 오늘 = 사진_오늘(), 말 = [];
  try{
    const 격자 = await 엑셀격자(new Uint8Array(await f.arrayBuffer()));
    const 읽 = 엑셀표읽기(격자);
    const 알 = (typeof 엑셀_알려진모양!=="undefined" && 읽.사업자) ? 엑셀_알려진모양[읽.사업자] : null;
    if(읽.문제.length || !알 || 알.모양 !== 엑셀표모양(읽)){
      말.push(`<div class="stop-box"><b>${esc(f.name)} — 처음 보는 표 모양이라 멈췄습니다 (반영 안 함).</b>
        ${읽.문제.length ? `<ul class="tight">${읽.문제.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>` : `<div class="note">${알 ? "머리 칸(채널·구간·유형)이 견본과 다릅니다" : "견본에 없는 표입니다"} — Claude에게 이 엑셀을 보내 주시면 칸을 맞춥니다.</div>`}
        ${읽.머리칸.map(m=>`<div class="note">「${esc(m.구역)}」 머리 (${m.행+1}행~)</div><table class="mono" style="font-size:11px">${m.머리.map(r=>`<tr>${r.slice(0,22).map(x=>`<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</table>`).join("")}</div>`);
    } else {
      const 결 = 엑셀로단가표(읽, 오늘, f.name);
      if(!결.반영) 말.push(`<div class="warn-box"><b>${esc(f.name)}</b> — ${esc(결.이유)}</div>`);
      else {
        단가표들[단가표키(결.표)] = 결.표;
        try{ 단가표저장(결.표); }catch(e){}
        try{ 채널표보관(읽, 오늘, f.name, 결.표); }catch(e){}
        const 폴더말 = await 폴더에저장(결.표);
        const 원본말 = await 엑셀원본쌓기(f, 오늘);
        말.push(`<div class="ok-box"><b>${esc(f.name)} → ${결.표.값.carrier} 단가표 ${오늘}</b> · 채운 칸 ${결.셈.채움.toLocaleString("ko-KR")} · 빈 칸(확인 필요) ${결.셈.빈칸}` +
          (결.셈.새기종.length ? ` · 새 기종 ${결.셈.새기종.length}개 (출고가는 확인 필요)` : "") +
          `<div class="note">${폴더말}${원본말 ? " · " + 원본말 : ""} · 별도정책·유선은 지금처럼 사진에서</div></div>`);
        단가표상태(); 폼다시그리기(true); 잠금그리기();
      }
    }
  }catch(e){ 말.push(`<div class="stop-box"><b>${esc(f.name)}</b> — 엑셀을 못 읽었습니다: ${esc(e.message)}</div>`); }
  단가사진.엑셀결과 = 말.join("") + (단가사진.엑셀결과||"");
  const 칸 = document.getElementById("엑셀결과"); if(칸) 칸.innerHTML = 단가사진.엑셀결과;
}
/* 한 엑셀에 채널이 여럿(KT 레드·실버)이면 채널마다 표를 따로 만들어 이 컴퓨터에 보관 (12-19) — 「참셈 상담」 화면이 읽어 한 건을 한 채널로 통일해 비교합니다 (12-18 보스) */
const 채널표_저장키 = "참셈_채널표";
function 채널표보관(읽, 오늘, 파일이름, 표){
  const 채널들 = 읽.채널 || []; if(채널들.length < 2 || !(표.값.RB && 표.값.RB.유통망)) return null;
  const o = {}; 채널들.forEach(c=>{ const r = 엑셀로단가표(읽, 오늘, 파일이름, c); if(r.반영) o[String(c).replace(/^[A-Z]+-/, "")] = r.표; });
  if(Object.keys(o).length < 2) return null;
  const d = JSON.parse(localStorage.getItem(채널표_저장키)||"{}"); d[표.값.carrier] = {날짜:표.취득일, 표:o}; localStorage.setItem(채널표_저장키, JSON.stringify(d)); return o;
}
/* 받은 엑셀 원본을 폴더 「참셈_저장본」에 날짜·시각을 붙여 쌓기 (덮어쓰지 않음) */
async function 엑셀원본쌓기(f, 오늘){
  const h = 단가사진.폴더; if(!h || 단가사진.폴더상태!=="연결") return "";
  try{
    const d = await h.getDirectoryHandle(사진_저장폴더, {create:true});
    const 시각 = new Date().toTimeString().slice(0,5).replace(":","");
    let 이름 = `엑셀_${오늘}_${시각}_${f.name}`, n = 2;
    for(;;){ try{ await d.getFileHandle(이름); 이름 = `엑셀_${오늘}_${시각}_${n++}_${f.name}`; }catch(e){ break; } }
    const fh = await d.getFileHandle(이름, {create:true}); const w = await fh.createWritable(); await w.write(f); await w.close();
    return `원본 보관: ${esc(사진_저장폴더)}/${esc(이름)}`;
  }catch(e){ return `<span class="g-warn">원본 보관 실패: ${esc(e.message)}</span>`; }
}
