"use strict";
/* ============================================================
   오늘 단가표 넣기 — 상담사 화면의 첫 칸 (2026-11-27 2단계)
   ── 규칙 ──
   · 단가표는 넣은 날(취득일)로부터 7일(창고.신선도.단가표)까지만 씁니다. 지나면 진단이 잠깁니다.
     (2026-11-26 주찬우 건: 10일 지난 단가표로 RB가 18만 원 틀렸습니다)
   · 새 표는 지난 표의 「틀」(기종·구간·유형)만 가져오고, 칸은 전부 비워서 시작합니다(null).
     안 채운 칸은 0이 아니라 「확인 필요」로 남습니다. 지난 값은 칸 밖(아래) 회색 글씨로 보여 주기만 합니다 — 칸 안(placeholder)에 넣지 않습니다.
     (11-27 LG ver.47 사고: 못 읽은 MNP 칸 안에 지난 값이 회색으로 떠서 읽은 값처럼 보였음)
   · 지난 값을 그대로 옮기려면 「이 줄 지난 값과 같음」을 눌러야 합니다 — 대조했다는 손의 확인.
   · 저장은 이 컴퓨터(localStorage)에 + json 파일로 내려받기. 저장소의 data/단가표.js는 고치지 않습니다.
   위쪽(순수 함수)은 node에서도 돌고, 아래쪽(화면)은 브라우저에서만 돕니다.
   ============================================================ */

const 단가표_저장키 = "참셈_단가표";
const 단가표_통신사 = ["SK","KT","LG"];

/* 날짜 사이 일수 (YYYY-MM-DD) */
function 일수차(앞, 뒤){
  const a = new Date(앞+"T00:00:00Z"), b = new Date(뒤+"T00:00:00Z");
  return Math.round((b-a)/86400000);
}

/* 진단 잠금 — 세 통신사 단가표가 전부 기한 안이어야 진단합니다 (번호이동 갈래가 세 통신사 표를 다 씁니다).
   오늘(실제 날짜)과 기준일 둘 다로 봅니다 — 기준일을 과거로 돌려 잠금을 피할 수 없습니다. */
function 진단잠금(오늘){
  const 기한 = 창고.신선도.단가표;
  const 날들 = [...new Set([오늘, 기준일].filter(Boolean))];
  const 표들 = 단가표_통신사.map(c=>{
    const T = 단가표고르기(c);
    if(!T) return {통신사:c, 키:null, 취득일:null, 경과:null, 상태:"없음"};
    const 경과 = Math.max(...날들.map(d=>일수차(T.표.취득일, d)));
    const 미래 = 일수차(T.표.취득일, 오늘) < 0;
    return {통신사:c, 키:T.키, 취득일:T.표.취득일, 경과, 남은일: 기한-경과,
      상태: 미래 ? "날짜이상" : 경과 > 기한 ? "묵음" : "싱싱"};
  });
  const 막힘 = 표들.filter(x=>x.상태!=="싱싱");
  return {잠김: 막힘.length>0, 기한, 표들, 막힘,
    이유: 막힘.map(x=> x.상태==="없음" ? `${x.통신사} 단가표가 없습니다`
      : x.상태==="날짜이상" ? `${x.통신사} 단가표 취득일 ${x.취득일}이 오늘보다 뒤입니다`
      : `${x.통신사} 단가표 ${x.취득일} — ${x.경과}일 지남 (기한 ${기한}일)`)};
}

/* 표의 칸을 전부 펼칩니다: [{경로:[…], 값}] — LG·KT: RB.유통망[기종][구간][열] · SK: RB[방식][구간][기종][채널][열] */
function 단가표칸들(표){
  const v = 표.값, 칸 = [];
  if(v.RB.유통망){
    for(const m in v.RB.유통망) for(const g in v.RB.유통망[m]) (v.RB.유통망[m][g]||[]).forEach((x,i)=>칸.push({경로:["유통망",m,g,i], 값:x}));
  } else {
    for(const 방 in v.RB){ const G=v.RB[방]||{};
      for(const g in G){ if(!G[g]) continue;
        for(const m in G[g]) for(const ch in G[g][m]) (G[g][m][ch]||[]).forEach((x,i)=>칸.push({경로:[방,g,m,ch,i], 값:x})); } }
  }
  return 칸;
}
function 단가표칸읽기(표, 경로){
  let o = 표.값.RB;
  for(const k of 경로){ if(o==null) return undefined; o = o[k]; }
  return o;
}
function 단가표칸쓰기(표, 경로, 값){
  let o = 표.값.RB;
  for(let i=0;i<경로.length-1;i++){
    const k = 경로[i];
    if(o[k]==null) o[k] = (i===경로.length-2) ? [null,null,null] : {};
    o = o[k];
  }
  o[경로[경로.length-1]] = 값;
}

/* 그리드 틀 — 화면에 그릴 줄(기종)·칸(구간×유형) */
function 단가표틀(표, 방식, 채널){
  const v = 표.값, 구간 = v.그룹.map(g=>g.코드), 열 = v.열순서;
  if(v.RB.유통망) return {종류:"유통망", 구간, 열, 기종:Object.keys(v.RB.유통망)};
  const G = v.RB[방식]||{}, 기종 = [];
  구간.forEach(g=>{ if(G[g]) Object.keys(G[g]).forEach(m=>{ if(!기종.includes(m)) 기종.push(m); }); });
  return {종류:"SK", 방식목록:Object.keys(v.RB), 채널목록:v.채널, 방식, 채널, 구간, 열, 기종};
}
function 단가표셀경로(틀, 기종, 구간, 열번호){
  return 틀.종류==="유통망" ? ["유통망",기종,구간,열번호] : [틀.방식,구간,기종,틀.채널,열번호];
}

/* 새 초안 — 지난 표의 틀만 복사, RB 칸은 전부 null. 출고가·이통사지원금·정책은 지난 값을 옮기고 「지난 값」이라고 적어 둡니다. */
function 단가표초안(통신사, 오늘){
  const T = 단가표고르기(통신사);
  if(!T) return null;
  const 새 = JSON.parse(JSON.stringify(T.표));
  단가표칸들(새).forEach(c=>단가표칸쓰기(새, c.경로, null));
  새.취득일 = 오늘; 새.값.기준일 = 오늘;
  새.확인등급 = "확보";
  새.출처 = "";
  새.메모 = `참셈 화면 「오늘 단가표 넣기」로 입력 (${오늘}). 틀은 ${T.키}에서 가져옴. 안 채운 칸은 null(확인 필요).`;
  새.지난표 = T.키;
  delete 새.값.정책조건;   // 별도정책 조건은 틀에서 물려받지 않음 — 그날 받은 것만 새로 붙임
  새.정책확인 = {};     // 정책 id → true(오늘 표와 대조함)
  return 새;
}
function 단가표키(표){ return `${표.값.carrier}_${표.값.경로||"?"}_${표.취득일||"?"}`; }

/* 초안 세기 — 채운 칸 · 전체 칸 · 지난 값과 다른 칸 */
function 단가표세기(초안, 지난){
  const 칸 = 단가표칸들(초안);
  const 채운 = 칸.filter(c=>c.값!=null);
  const 바뀐 = 채운.filter(c=>단가표칸읽기(지난, c.경로)!==c.값);
  const 지난칸 = 단가표칸들(지난).filter(c=>c.값!=null).length;
  return {전체:칸.length, 채운:채운.length, 빈:칸.length-채운.length, 바뀐:바뀐.length, 지난칸};
}

/* 저장해도 되는지 — 출처를 적고, 원본과 대조했다고 표시하고, 한 칸이라도 채워야 합니다 */
function 단가표저장검사(초안, 지난, 대조함){
  const 문제 = [];
  const n = 단가표세기(초안, 지난);
  if(!초안.출처 || !초안.출처.trim()) 문제.push("원본 출처를 적어 주십시오 (예: 단가표 이름·버전 · 몇 시 이후 개통분)");
  if(!대조함) 문제.push("「오늘 받은 원본과 한 칸씩 대조했습니다」에 표시해 주십시오");
  if(!n.채운) 문제.push("채운 칸이 0개입니다");
  return {된다: 문제.length===0, 문제, 세기:n};
}

/* 저장된 표 불러오기 — localStorage의 표를 단가표들에 끼웁니다 (같은 키면 덮어씀) */
function 저장된단가표끼우기(저장소){
  let d = {};
  try{ d = JSON.parse(저장소.getItem(단가표_저장키)||"{}"); }catch(e){ d = {}; }
  Object.keys(d).forEach(k=>{ if(d[k] && d[k].값 && d[k].값.carrier) 단가표들[k] = d[k]; });
  return Object.keys(d);
}

/* ============================================================
   화면 (브라우저)
   ============================================================ */
var 단가편집 = {통신사:"LG", 초안:null, 지난:null, 방식:null, 채널:null, 대조:false,
    초안들:{}, 표시들:{}};   // 통신사마다 오늘 초안 · 칸 색 표시(사진 읽기에서 옴: 경로 → ["흐림","큰변화",…])
  const 단가표시말 = {흐림:"AI가 흐리다고 한 칸", 큰변화:"지난 표와 20만 원 이상 차이", 이상:"이상한 값 (음수·150만 초과·0.5 단위 아님)", 새칸:"지난 표에 없던 칸", 새기종:"새 기종", 못읽음:"사진에서 못 읽은 칸 (확인 필요)"};

  function 실제오늘(){ return ISO(new Date()); }
  function 저장소(){ try{ return window.localStorage; }catch(e){ return null; } }

  function 단가표저장(표){
    const s = 저장소(); if(!s) throw new Error("이 브라우저는 저장소를 못 씁니다 — 표 파일 내려받기로 보관하십시오");
    const d = JSON.parse(s.getItem(단가표_저장키)||"{}");
    d[단가표키(표)] = 표;
    s.setItem(단가표_저장키, JSON.stringify(d));
  }

  function 잠금그리기(){
    const L = 진단잠금(실제오늘());
    const 칸 = document.getElementById("단가잠금");
    if(칸) 칸.innerHTML = `<div class="${L.잠김?"stop-box":"ok-box"}">` + (L.잠김
      ? `<b>오늘 단가표가 모자랍니다.</b> 진단은 되지만, 아래 통신사의 새 폰 값은 「확인 필요」로 나옵니다.<ul class="tight">${L.이유.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`
      : `<b>세 통신사 단가표가 모두 기한 안입니다.</b> 진단할 수 있습니다.`) +
      `<table style="margin-top:8px"><tr><th>통신사</th><th style="text-align:left">쓰는 표</th><th>넣은 날</th><th>지난 날</th><th>상태</th></tr>` +
      L.표들.map(x=>`<tr><td>${x.통신사}</td><td style="text-align:left">${x.키 ? `${x.통신사} 단가표 ${esc((단가표들[x.키]&&단가표들[x.키].취득일)||x.취득일||"")} <span class="note bossonly">(${esc(x.키)})</span>` : "없음 — ⓪에서 넣어 주십시오"}${x.키&&단가표들[x.키]&&단가표들[x.키].자동수집?` <span class="g-ok">· ${/^CRM 정책표/.test(단가표들[x.키].출처||"") ? (/LG안성/.test(단가표들[x.키].출처) ? "자동으로 받음 — LG 안성 카톡 사진을 읽은 표" : "자동으로 받음 — 블랙문 엑셀") + ((단가표들[x.키].출처.match(/단가표 (\d{4}-\d{2}-\d{2} \d{2}:\d{2})/)||[])[1] ? " (" + 단가표들[x.키].출처.match(/단가표 (\d{4}-\d{2}-\d{2} \d{2}:\d{2})/)[1].slice(5) + ")" : "") : "블랙문 엑셀로 넣음"}</span>`:""}</td><td>${x.취득일||"—"}</td><td class="mono">${x.경과==null?"—":x.경과+"일"}</td>
        <td class="${x.상태==="싱싱"?"g-ok":"g-stop"}">${x.상태==="싱싱"?`${x.남은일}일 더 씀`:x.상태==="없음"?"없음":x.상태==="날짜이상"?"날짜 이상":"기한 지남"}</td></tr>`).join("") +
      `</table></div>`;
    // 베타(11-27): 진단 버튼은 막지 않음 — 기한 지난 통신사의 새 폰 길만 「확인 필요」로 계산됨
    document.querySelectorAll(".진단버튼").forEach(b=>{
      b.disabled = false;
      b.title = L.잠김 ? `${L.막힘.map(x=>x.통신사).join("·")} 오늘 단가표가 없어 그 통신사 새 폰 값은 「확인 필요」로 나옵니다` : "";
    });
    const 표시 = document.getElementById("잠금표시");
    if(표시) 표시.innerHTML = L.잠김 ? `<b class="g-stop">${L.막힘.map(x=>x.통신사).join("·")} 오늘 단가표 없음 — 새 폰 값은 확인 필요</b>` : `<span class="g-ok">세 통신사 단가표 기한 안</span>`;
    return L;
  }

  function 단가편집시작(c, 새로){
    단가편집.통신사 = c;
    const 오늘 = 실제오늘();
    const 있던 = 단가편집.초안들[c];
    if(있던 && 있던.취득일===오늘 && !새로){          // 오늘 하던 초안(사진으로 채운 것 포함)은 그대로 이어서
      단가편집.초안 = 있던; 단가편집.지난 = 있던.__지난 || null;
    } else {
      const T = 단가표고르기(c);
      단가편집.지난 = T ? T.표 : null;
      단가편집.초안 = 단가표초안(c, 오늘);
      if(단가편집.초안) Object.defineProperty(단가편집.초안, "__지난", {value:단가편집.지난, enumerable:false, writable:true});
      단가편집.초안들[c] = 단가편집.초안; 단가편집.표시들[c] = {};
    }
    단가편집.대조 = false;
    const v = 단가편집.초안 && 단가편집.초안.값;
    단가편집.방식 = v && !v.RB.유통망 ? Object.keys(v.RB)[0] : null;
    단가편집.채널 = v && Array.isArray(v.채널) ? v.채널[0] : null;
    단가편집그리기();
  }

  function 셀표시(x){ return x==null ? "" : String(x); }

  function 단가편집그리기(){
    const 칸 = document.getElementById("단가편집");
    if(!칸) return;
    const c = 단가편집.통신사, D = 단가편집.초안, P = 단가편집.지난;
    const 머리 = 단가표_통신사.map(x=>`<button class="sm${x===c?" on":""}" onclick="단가편집시작('${x}')">${x}</button>`).join(" ");
    if(!D){ 칸.innerHTML = `<div class="row" style="display:flex;gap:6px">${머리}</div><div class="stop-box">${c} 단가표 틀이 없습니다 — json 끼우기로 처음 표를 넣어 주십시오.</div>`; return; }
    const 틀 = 단가표틀(D, 단가편집.방식, 단가편집.채널);
    const n = 단가표세기(D, P);
    const 표시수 = {}; Object.values(단가편집.표시들[c]||{}).flat().forEach(x=>표시수[x]=(표시수[x]||0)+1);
    let h = `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">${머리}
      <span class="note">틀: ${esc(D.지난표)} · 오늘 날짜 <b>${D.취득일}</b>로 저장됩니다 · 단위 <b>만원</b></span></div>`;
    if(틀.종류==="SK"){
      h += `<div class="row" style="margin-top:8px">
        <div><label>개통 방식</label><select onchange="단가편집.방식=this.value;단가편집그리기()">${틀.방식목록.map(x=>`<option${x===틀.방식?" selected":""}>${x}</option>`).join("")}</select></div>
        <div><label>채널</label><select onchange="단가편집.채널=this.value;단가편집그리기()">${틀.채널목록.map(x=>`<option${x===틀.채널?" selected":""}>${x}</option>`).join("")}</select></div></div>`;
    }
    h += `<p class="note" style="margin:8px 0">빈 칸은 <b>확인 필요</b>로 남습니다(0이 아닙니다). 칸 아래 작은 회색 「지난 ○○」은 지난 표(${P.취득일}) 값 — 칸 안에는 넣지 않습니다(보기만).
      엑셀에서 여러 칸을 복사해 한 칸에 붙여넣으면 오른쪽·아래로 채워집니다.</p>`;
    if(Object.keys(표시수).length) h += `<p class="note" style="margin:4px 0">사진에서 읽은 칸 중 <b>꼭 사진과 대조할 칸</b>: ` +
      Object.entries(표시수).map(([k,v])=>`<span class="단가칸 표-${k}" style="display:inline-block;width:auto;padding:0 6px">${단가표시말[k]} ${v}</span>`).join(" ") + ` — 칸을 고치면 표시가 사라집니다</p>`;
    h += `<div class="사진나란히"><div id="사진판"></div><div class="wrap" style="min-width:0"><table class="단가표격자"><tr><th rowspan="2" style="text-align:left">기종</th>` +
      틀.구간.map(g=>`<th colspan="${틀.열.length}" style="text-align:center;border-left:2px solid var(--line)">${esc(g)}</th>`).join("") + `<th rowspan="2"></th></tr><tr>` +
      틀.구간.map(()=>틀.열.map((e,i)=>`<th style="${i===0?"border-left:2px solid var(--line);":""}font-size:11px">${e==="010신규"?"신규":e}</th>`).join("")).join("") + `</tr>`;
    틀.기종.forEach((m,r)=>{
      h += `<tr><td style="text-align:left;white-space:nowrap">${esc(m)}</td>`;
      틀.구간.forEach((g,gi)=>틀.열.forEach((e,i)=>{
        const 경 = 단가표셀경로(틀, m, g, i);
        const 지 = 단가표칸읽기(P, 경), 지금 = 단가표칸읽기(D, 경);
        const 없는칸 = false;   // 지난 표에 없던 칸(예: SK I·F·L·M·R 구간)도 오늘 원본에 있으면 넣을 수 있습니다
        const 다름 = 지금!=null && 지금!==지;
        const 표 = (단가편집.표시들[c]||{})[JSON.stringify(경)] || [];
        h += `<td style="${i===0?"border-left:2px solid var(--line);":""}padding:2px">${없는칸 ? `<span class="note">·</span>` :
          `<input class="단가칸${다름?" 다름":""}${표.map(x=>" 표-"+x).join("")}" data-r="${r}" data-c="${gi*틀.열.length+i}" data-path='${esc(JSON.stringify(경))}'
            data-old="${셀표시(지)}" value="${셀표시(지금)}" inputmode="decimal" onchange="단가칸바꿈(this)" onpaste="단가칸붙여넣기(event,this)"
            title="${esc([m, g, e, ...표.map(x=>단가표시말[x]), 지!=null?`지난 값 ${지}`:""].filter(Boolean).join(" · "))}"><span class="지난값">${지!=null?`지난 ${셀표시(지)}`:"&nbsp;"}</span>`}</td>`;
      }));
      h += `<td><button class="sm" onclick="단가줄같음(${r})" title="이 줄을 지난 값으로 채웁니다 — 원본과 같은지 보셨을 때만">지난 값과 같음</button></td></tr>`;
    });
    h += `</table></div></div>`;
    if(틀.종류==="SK"){
      const 칸 = 단가표칸들(D);
      h += `<p class="note">SK는 개통방식 × 채널마다 표가 따로입니다 — 채운 칸: ` + 틀.방식목록.flatMap(방=>틀.채널목록.map(ch=>{
        const 여기 = 칸.filter(c=>c.경로[0]===방 && c.경로[3]===ch);
        const 채 = 여기.filter(c=>c.값!=null).length;
        return `<b class="${채?"":"g-warn"}">${방}·${ch} ${채}</b>`;
      })).join(" · ") + `</p>`;
    }
    h += `<p class="mono" id="단가세기">채운 칸 <b>${n.채운}</b> / ${n.전체} · 빈 칸 <b class="${n.빈?"g-warn":""}">${n.빈}</b> · 지난 표와 다른 칸 <b>${n.바뀐}</b></p>`;

    // 정책 — 지난 금액을 옮겨 두고, 오늘 표와 대조했는지 하나씩 표시
    const 정책 = D.값.조건부정책||[];
    if(정책.length){
      h += `<h3>오늘 정책 (원) — 오늘 표에 없는 정책은 「없음」을 켜십시오</h3><div class="wrap"><table>
        <tr><th style="text-align:left">정책</th><th>금액</th><th>안 켜면 (미유치)</th><th>오늘 없음</th></tr>` +
        정책.map((p,i)=>`<tr><td style="text-align:left">${esc(p.이름)}<div class="note">${esc(p.메모||"")}</div></td>
          <td><input type="number" value="${p.금액}" style="width:110px" onchange="단가편집.초안.값.조건부정책[${i}].금액=+this.value"></td>
          <td>${p.미유치!=null?`<input type="number" value="${p.미유치}" style="width:110px" onchange="단가편집.초안.값.조건부정책[${i}].미유치=+this.value">`:"—"}</td>
          <td><input type="checkbox" style="width:auto" ${p.오늘없음?"checked":""} onchange="단가편집.초안.값.조건부정책[${i}].오늘없음=this.checked"></td></tr>`).join("") +
        `</table></div>`;
    }
    h += `<div class="row" style="margin-top:10px">
      <div style="grid-column:span 2"><label>원본 출처 (필수)</label><input id="단가출처" value="${esc(D.출처||"")}" placeholder="예: ${c} 단가표 ver.27 · ${D.취득일} 13시 이후 개통분" oninput="단가편집.초안.출처=this.value"></div></div>
      <label style="display:flex;gap:8px;align-items:center;color:var(--ink);font-size:14px;margin:6px 0">
        <input type="checkbox" id="단가대조" style="width:auto" ${단가편집.대조?"checked":""} onchange="단가편집.대조=this.checked">
        오늘 받은 원본과 한 칸씩 대조했습니다</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="act" id="단가저장" onclick="단가편집저장()">오늘 ${c} 단가표 저장</button>
        <button class="sm" onclick="단가편집내려받기()">표 파일 내려받기</button>
        <button class="sm" onclick="단가표끼우기()">json 파일로 넣기</button>
      </div><div id="단가저장결과" class="note" style="margin-top:6px"></div>`;
    칸.innerHTML = h;
    if(typeof 사진판그리기==="function") 사진판그리기(c);
  }

  function 숫자읽기(t){
    t = String(t).trim().replace(/,/g,"");
    if(t==="" || t==="-" || t==="—") return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : NaN;
  }
  function 단가칸바꿈(el){
    const n = 숫자읽기(el.value);
    if(Number.isNaN(n)){ el.style.outline="2px solid var(--stop)"; return; }
    el.style.outline="";
    단가표칸쓰기(단가편집.초안, JSON.parse(el.dataset.path), n);
    // 사람이 칸을 고치면 그 칸의 사진 읽기 표시는 지웁니다 (사람이 봤다는 뜻)
    const 표 = 단가편집.표시들[단가편집.통신사]; if(표) delete 표[el.dataset.path];
    el.className = el.className.split(" ").filter(x=>!x.startsWith("표-")).join(" ");
    const 지 = 단가표칸읽기(단가편집.지난, JSON.parse(el.dataset.path));
    el.classList.toggle("다름", n!=null && n!==지);
    단가세기갱신();
  }
  function 단가세기갱신(){
    const n = 단가표세기(단가편집.초안, 단가편집.지난), e = document.getElementById("단가세기");
    if(e) e.innerHTML = `채운 칸 <b>${n.채운}</b> / ${n.전체} · 빈 칸 <b class="${n.빈?"g-warn":""}">${n.빈}</b> · 지난 표와 다른 칸 <b>${n.바뀐}</b>`;
  }
  function 단가칸붙여넣기(ev, el){
    const t = (ev.clipboardData||window.clipboardData).getData("text");
    if(!/[\t\n]/.test(t.trim())) return;          // 한 칸짜리는 그냥 붙여넣기
    ev.preventDefault();
    const 줄 = t.replace(/\r/g,"").replace(/\n$/,"").split("\n").map(r=>r.split("\t"));
    const r0 = +el.dataset.r, c0 = +el.dataset.c;
    줄.forEach((cols, dr)=>cols.forEach((v, dc)=>{
      const x = document.querySelector(`.단가칸[data-r="${r0+dr}"][data-c="${c0+dc}"]`);
      if(x){ x.value = v.trim(); 단가칸바꿈(x); }
    }));
  }
  function 단가줄같음(r){
    document.querySelectorAll(`.단가칸[data-r="${r}"]`).forEach(x=>{ x.value = x.dataset.old; 단가칸바꿈(x); });
  }
  function 단가편집저장(){
    const 결과 = document.getElementById("단가저장결과");
    const D = 단가편집.초안;
    const 검 = 단가표저장검사(D, 단가편집.지난, 단가편집.대조);
    if(!검.된다){ 결과.innerHTML = `<span class="g-stop">${검.문제.map(esc).join(" · ")}</span>`; return; }
    const LG막힘 = typeof LG저장전==="function" ? LG저장전(D) : null;
    if(LG막힘){ 결과.innerHTML = `<span class="g-stop">${esc(LG막힘)}</span>`; return; }
    if(검.세기.빈 && !confirm(`빈 칸이 ${검.세기.빈}개 있습니다. 빈 칸은 「확인 필요」로 남습니다 (그 기종·구간은 계산을 멈춥니다). 저장할까요?`)) return;
    if(!검.세기.바뀐 && !confirm(`지난 표(${단가편집.지난.취득일})와 숫자가 한 칸도 다르지 않습니다. 오늘 받은 원본도 정말 똑같습니까?`)) return;
    const 표 = JSON.parse(JSON.stringify(D));
    표.값.조건부정책 = (표.값.조건부정책||[]).filter(p=>!p.오늘없음);
    표.빈칸 = [...(표.빈칸||[]), ...(검.세기.빈?[`RB 빈 칸 ${검.세기.빈}개 (오늘 입력 안 함)`]:[])];
    try{ 단가표저장(표); }catch(e){ 결과.innerHTML = `<span class="g-stop">${esc(e.message)}</span>`; }
    단가표들[단가표키(표)] = 표;
    if(typeof LG저장후==="function") LG저장후(표);
    결과.innerHTML = `<b class="g-ok">저장했습니다: ${esc(단가표키(표))}</b> — 채운 칸 ${검.세기.채운} · 빈 칸 ${검.세기.빈} · 지난 표와 다른 칸 ${검.세기.바뀐}`;
    if(typeof 단가표상태==="function") 단가표상태();
    if(typeof 폼다시그리기==="function") 폼다시그리기(true);
    잠금그리기();
    if(typeof 폴더에저장==="function") 폴더에저장(표).then(m=>{ if(m) 결과.innerHTML += ` · ${m}`; });
  }
  function 단가편집내려받기(){
    const D = 단가편집.초안; if(!D) return;
    const b = new Blob([JSON.stringify(D, null, 1)], {type:"application/json"});
    const a = document.createElement("a"); a.href = URL.createObjectURL(b);
    a.download = `prices_${D.취득일}_${D.값.carrier}.json`; a.click();
  }
