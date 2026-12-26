/* ── 참셈 상담 화면 (2026-12-19) — 상담사가 말로 시키고, 화면이 숫자를 보여 줍니다 (자비스형 · 12-18 보스) ──
   손님과 같이 보는 화면입니다. 그리는 것은 설계표_손님용() 사본뿐 — 마진·RB·남는 지원금은 이 화면 어디에도 그리지 않습니다 (원칙 4).
   금액은 전부 가족설계표()가 낸 값입니다. 목소리는 결론 한 줄만, 숫자는 화면으로. 못 알아들은 말은 적어 둡니다(localStorage 「참셈_못받은말」). */
(function(){
  const $ = s => document.querySelector(s), 원 = n => n==null ? "확인 필요" : Math.round(n).toLocaleString("ko-KR") + "원", 수 = n => Math.round(n).toLocaleString("ko-KR");
  const esc = s => String(s==null?"":s).replace(/[&<>"]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const Q = new URLSearchParams(location.search);
  const 오늘날 = () => Q.get("오늘") || (d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"))(new Date());
  let 오늘 = 오늘날();   // 화면을 밤새 켜 두어도 자료를 받을 때마다 다시 봄
  const 엔 = 한곳;   // 손님 적기 · 고객대장 연결 · 설정 · 저장 (상담한곳.js)
  const S = {차트:null, 정정:null, 손님id:null, 줄:[], 오늘, 자료:null, 가족:null, 가족이름:"", 조건:{}, 기준:null, 결과:null, 보기:null, 고른길:null, 목소리:Q.get("목소리")!=="끔", 바쁨:false, 마지막:null};

  /* 크기 맞추기: 1920×1080 한 장을 창에 맞게 줄이거나 늘림 */
  function 맞춤(){ const k = Math.min(innerWidth/1920, innerHeight/1080), st = $("#stage"); st.style.transform = "scale("+k+")"; st.style.left = ((innerWidth-1920*k)/2)+"px"; st.style.top = ((innerHeight-1080*k)/2)+"px"; }
  addEventListener("resize", 맞춤); 맞춤();

  /* 자료 */
  try { 저장된단가표끼우기(window.localStorage); } catch(e){}   // 매장에서 ⓪ 「오늘 단가표」로 넣어 둔 표
  // 오늘 단가표는 CRM(정책표 탭) · 공통지원금은 매일 수집본(공개정보.js 공개_직접받기)에서 받은 것이 먼저, 못 받으면 이 컴퓨터에 보관한 마지막 것, 그것도 없으면 묶어 둔 표 (2026-12-22)
  const 받은글 = 받 => 받 ? JSON.stringify([받.단가표, 받.공개]) : "";
  function 자료끼우기(){
    const 받 = typeof 정책표_꺼내기==="function" ? 정책표_꺼내기() : null;
    S.자료 = 오늘자료_끼우기(오늘, 받 ? {단가표:받.단가표, 공개:받.공개} : null); S.기준 = null; S.끼운것 = 받은글(받);
    const 날들 = ["SK","KT","LG"].map(c=>[c, S.자료.표날[c]]), 한날 = 날들.every(x=>x[1]===날들[0][1]), 칩 = $("#datechip"), 문 = S.자료.받음 ? S.자료.받음.문제 : [];
    칩.textContent = "단가표 " + (한날 ? (날들[0][1]||"없음").slice(5) : 날들.map(x=>x[0]+" "+(x[1]||"없음").slice(5)).join(" · ")) + (S.자료.받음 ? " · 자동" : "");
    칩.classList.toggle("warn", !!(S.자료.묵은통신사.length || S.자료.공통묵음 || 문.length));
    if(S.자료.묵은통신사.length) 칩.textContent += " · 단가표 기한 지남: " + S.자료.묵은통신사.join("·");
    if(S.자료.공통묵음) 칩.textContent += " · 공통지원금 기한 지남 (" + S.자료.날짜.slice(5) + ")";
    if(문.length) 칩.textContent += " · 못 받은 표 " + 문.length;
    if(S.자료.묵은통신사.length || S.자료.공통묵음) 칩.textContent = (S.자료.묵은통신사.length ? "단가표 기한 지남: " + S.자료.묵은통신사.join("·") : "공통지원금 기한 지남") + " · " + 칩.textContent;   // 좁은 자리라 급한 말을 앞에
    칩.title = "단가표 " + 날들.map(x=>x[0]+" "+(x[1]||"없음")).join(" · ") + " · 공통지원금 " + S.자료.날짜 + (S.자료.받음 ? "\n" + S.자료.받음.보고.concat(문).join("\n") + (받 && 받.받은때 ? "\n받은 때 " + 받.받은때.slice(0,16).replace("T"," ") : "") : "\nCRM에서 받은 단가표 없음 — 묶어 둔 표");
    document.body.dataset.공통지원금 = S.자료.날짜 + (S.자료.공통묵음 ? " · 기한 지남" : "");
    document.body.dataset.단가표 = 날들.map(x=>x[0]+" "+(x[1]||"없음")).join(" · ") + (S.자료.받음 ? " · 자동" : "");
  }
  자료끼우기();
  async function CRM자료(){
    const c = 엔.연결(); if(!c || typeof 정책표_보관!=="function") return null;
    const j = await (await fetch(c.url, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify({token:c.token, action:"public_get"})})).json();
    return j && j.ok ? j : null;
  }
  async function 자료받기(){   // 두 길을 따로 받음 — 한쪽이 안 돼도 다른 쪽은 끼움
    const [crm, 공개] = await Promise.all([CRM자료().catch(()=>null), 공개_직접받기().catch(()=>null)]);
    const 새날 = 오늘날() !== 오늘;
    if(crm || 공개) 정책표_보관({단가표:crm && crm.단가표, data:공개_새것(공개, crm && crm.data)});
    const 바뀜 = 받은글(정책표_꺼내기()) !== S.끼운것;
    if(!S.바쁨 && (바뀜 || 새날)){ 오늘 = S.오늘 = 오늘날(); 자료끼우기(); if(S.결과) 말("오늘 자료를 새로 받았습니다. 다시 계산하려면 「전부 계산」이라고 하십시오.", "참셈"); }
    document.body.dataset.받기 = String((+document.body.dataset.받기||0)+1);
  }
  자료받기(); setInterval(자료받기, 30*60*1000);   // 열 때 한 번 · 30분마다
  $("#foot").textContent = "숫자는 전부 계산식이 센 값입니다" + (typeof 받은판!=="undefined" && 받은판 ? " · 판 " + 받은판 : "");

  /* 말하기(목소리) · 눈 */
  let 말끝 = 0, 듣는중 = false;
  function 상태(글, 듣기){ $("#pillt").textContent = 글; $("#pill").className = "tb" + (듣기 ? " l" : ""); }
  function 말(글, 누구){
    const who = $("#who"), say = $("#say"); who.style.opacity = 1; who.className = 누구==="참셈" ? "a" : "c"; who.textContent = 누구; say.className = 누구==="참셈" ? "a" : ""; say.textContent = 글;
    if(누구!=="참셈") return;
    S.마지막 = 글; 말끝 = performance.now() + Math.min(9000, 900 + 글.length*95);
    if(S.목소리 && window.speechSynthesis){ try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(글.replace(/(\d),(\d)/g,"$1$2")); u.lang = "ko-KR"; u.rate = 1.05;
      const v = speechSynthesis.getVoices().find(v=>/ko/i.test(v.lang)); if(v) u.voice = v; u.onend = ()=>{ 말끝 = performance.now(); }; speechSynthesis.speak(u); } catch(e){} }
  }
  (function 눈(){ const cv = $("#orb"), g = cv.getContext("2d"), NB = 72; let t0 = performance.now();
    (function 그림(now){ const t = (now-t0)/1000, 말중 = now < 말끝, amp = 듣는중 ? .35+.25*Math.sin(t*9) : 말중 ? .45+.35*Math.sin(t*13)*Math.sin(t*5.1) : 0, br = .5+.5*Math.sin(t*1.6);
      const col = 듣는중 ? [120,214,186] : [241,214,153]; g.clearRect(0,0,360,360); g.save(); g.translate(180,180); g.scale(.6,.6);
      let gr = g.createRadialGradient(0,0,40,0,0,290); gr.addColorStop(0,"rgba("+col+","+(.2+.28*amp+.05*br)+")"); gr.addColorStop(.45,"rgba("+col+","+(.07+.1*amp)+")"); gr.addColorStop(1,"rgba("+col+",0)"); g.fillStyle = gr; g.beginPath(); g.arc(0,0,290,0,7); g.fill();
      for(let i=0;i<NB;i++){ const an = i/NB*Math.PI*2-Math.PI/2, n = .55+.45*Math.sin(i*2.3+t*11)*Math.cos(i*.7-t*7), L = amp>0.02 ? 6+(18+120*amp)*Math.abs(n) : 6+4*br;
        g.strokeStyle = "rgba("+col+","+(.35+.6*Math.min(1,amp*1.4+.1)).toFixed(3)+")"; g.lineWidth = 3.4; g.lineCap = "round"; g.beginPath(); g.moveTo(Math.cos(an)*132,Math.sin(an)*132); g.lineTo(Math.cos(an)*(132+L),Math.sin(an)*(132+L)); g.stroke(); }
      if(S.바쁨) for(let k=0;k<2;k++){ const r = 176+k*26, a0 = t*(k?-3.1:2.4)+k; g.strokeStyle = "rgba(241,214,153,"+(.75-.3*k)+")"; g.lineWidth = 5; g.beginPath(); g.arc(0,0,r,a0,a0+1.5); g.stroke(); g.beginPath(); g.arc(0,0,r,a0+Math.PI,a0+Math.PI+.8); g.stroke(); }
      g.strokeStyle = "rgba("+col+",.55)"; g.lineWidth = 2; g.beginPath(); g.arc(0,0,116,0,7); g.stroke();
      gr = g.createRadialGradient(-26,-30,6,0,0,100); gr.addColorStop(0,듣는중?"#E9FFF8":"#FFF6DC"); gr.addColorStop(.35,듣는중?"#57B79C":"#E2BD72"); gr.addColorStop(1,듣는중?"#123A31":"#4A3512"); g.fillStyle = gr; g.beginPath(); g.arc(0,0,96+6*amp,0,7); g.fill();
      g.fillStyle = "rgba(11,16,15,.82)"; g.beginPath(); g.arc(0,0,58-10*amp,0,7); g.fill(); g.fillStyle = "rgba("+col+","+(.5+.5*amp)+")"; g.beginPath(); g.arc(0,0,10+20*amp,0,7); g.fill(); g.restore();
      requestAnimationFrame(그림); })(t0); })();

  /* 화면은 네 단계 — 손님 고르기(S) → 지금 내는 돈(A) → 계산 결과(B) → 처방전(E). 단계마다 「다음」 단추는 하나 (2026-12-23: 고르기만 하면 되게) */
  const 다음말 = {S:"", A:"전부 계산하기 →", B:"처방전 만들기 →", E:"인쇄하기"};
  function 보기(v){ S.보기 = v; ["S","A","B","E"].forEach(k=>$("#v"+k).classList.toggle("on", k===v));
    document.querySelectorAll("#steps button").forEach(b=>{ b.classList.toggle("on", b.dataset.v===v); b.classList.toggle("done", "SABE".indexOf(b.dataset.v) < "SABE".indexOf(v)); b.disabled = b.dataset.v!=="S" && !S.가족; });
    const n = $("#next"); n.textContent = 다음말[v]; n.style.display = 다음말[v] ? "" : "none";
    $("#strip").classList.toggle("start", v==="S"); if(v==="B") 고르기그림(); document.body.dataset.보기 = v; }
  function 다음(){ if(S.보기==="A") return 말받기("갈 수 있는 길을 전부 계산해 줘", "상담사"); if(S.보기==="B") return 말받기("처방전으로 정리해 줘", "상담사"); if(S.보기==="E") return print(); }
  function 단계로(v){ if(v==="S") return 시작화면(); if(!S.가족) return; if(v==="A"){ 진맥그림(); return 보기("A"); }
    if(v==="B") return S.결과 ? 보기("B") : 말받기("갈 수 있는 길을 전부 계산해 줘", "상담사");
    if(v==="E") return S.결과 ? 말받기("처방전으로 정리해 줘", "상담사") : 말받기("갈 수 있는 길을 전부 계산해 줘", "상담사"); }

  /* 손님 고르기 — 열면 고객대장의 상담차트 손님이 바로 뜹니다. 누르면 시작 */
  let 시작번호 = 0;
  async function 시작화면(){ 엔.닫기(); 보기("S"); const box = $("#s_list"), 번 = ++시작번호, 연결됨 = !!엔.연결();
    const 새 = `<button class="cu new" id="s_new"><b>＋ 새 손님 적기</b><small>통신사 · 요금제 · 새 폰을 고르기만</small></button>`, 시험 = `<button class="cu test" id="s_sample"><b>시험 가족</b><small>연습용 · 12-16 실제 가족(이름 없음)</small></button>`;
    const 그림 = (가운데, 줄, 못받음) => { const 내 = 엔.내손님(), 고친 = new Map(내.map(x=>[x.id, x])), 있는 = new Set((줄||[]).map(x=>x.id));
      // 고객대장 손님을 여기서 고쳐 두었으면 고친 것으로 엶
      S.줄 = (줄||[]).map(x=>고친.has(x.id) ? Object.assign({}, x, {차트:고친.get(x.id).차트, 고침:true, 문제:null}) : x).concat(내.filter(x=>!있는.has(x.id) && (줄 || 못받음 || /^N/.test(x.id))).map(x=>({id:x.id, 종류:"이 컴퓨터", 이름:x.이름, 때:x.때, 차트:x.차트, 명:(x.차트.people||[]).length, 내것:true})));
      box.innerHTML = 새 + S.줄.map((x,i)=>`<div class="cuw"><button class="cu" data-i="${i}"><b>${esc(/네$|손님$/.test(x.이름) ? x.이름 : x.이름+"네")}</b><small>${esc(x.종류)}${x.명 ? " · "+x.명+"명" : ""}${x.내것 ? "" : " · "+esc(x.때.slice(5,16))}${x.고침 ? " · 고쳐 둠" : ""}${x.문제 ? " · "+esc(x.문제) : ""}</small></button>${x.내것 ? `<button class="cx" data-del="${esc(x.id)}" title="이 컴퓨터에서 지우기">✕</button>` : ""}</div>`).join("") + 가운데 + 시험; };
    그림(연결됨 ? `<div class="cu wait">고객대장에서 손님 목록을 불러오는 중…</div>` : `<div class="cu wait cnw">${엔.연결칸("시작")}</div>`);
    말("상담할 손님을 골라 주십시오.", "참셈");
    if(연결됨) try { const j = await 엔.부르기({action:"munjin_list"}), 줄 = 손님줄(j.rows, 오늘); if(번!==시작번호) return;
      그림(줄.length ? "" : `<div class="cu wait">고객대장에 기다리는 손님이 없습니다. 「새 손님 적기」로 바로 시작하실 수 있습니다.</div>`, 줄);
    } catch(e){ if(번!==시작번호) return; 그림(`<div class="cu wait r"><span>${esc(e.message)}. <button class="lk" id="s_cfg">설정 열기</button> <button class="lk" id="s_again">다시 불러오기</button></span></div>`, null, true); }
    document.body.dataset.손님목록 = String((+document.body.dataset.손님목록||0)+1); }
  function 줄열기(x){ if(!x.차트){ 말(x.문제 || "이 손님은 열 수 없습니다.", "참셈"); return; } 불러오기(x.차트, null, /네$|손님$/.test(x.이름) ? x.이름 : x.이름+"네", x.id); }
  $("#s_list").addEventListener("click", e=>{ const b = e.target.closest("button"); if(!b) return;
    if(b.id==="s_new") return 엔.적기(); if(b.id==="s_sample") return 불러오기(시험가족.차트, 시험가족.정정, "시험 가족");
    if(b.id==="s_cfg") return 엔.설정(); if(b.id==="s_again") return 시작화면();
    if(b.dataset.del){ if(b.dataset.한번){ 엔.지우기(b.dataset.del); return 시작화면(); } b.dataset.한번 = "1"; b.textContent = "지울까요?"; return; }
    if(b.dataset.i!=null) 줄열기(S.줄[+b.dataset.i]); });
  /* 첫 화면에서 한 말 — 이름을 부르면 그 손님을 엶 */
  function 시작말(글들){ const 깎 = t => String(t).replace(/\s|님|씨/g, ""); for(const 글 of 글들){ const g = 깎(글);
      const 맞 = S.줄.filter(x=>{ const n = 깎(x.이름).replace(/네$/,""); return n.length>=2 && g.includes(n); });
      if(맞.length===1) return 줄열기(맞[0]); if(맞.length>1) return 말("같은 이름이 " + 맞.length + "명 있습니다. 눌러서 골라 주십시오.", "참셈");
      if(/새손님|새로|처음|적기/.test(g)){ 엔.적기(); return 말("손님 내용을 골라 주십시오.", "참셈"); }
      if(/시험|연습/.test(g)) return 불러오기(시험가족.차트, 시험가족.정정, "시험 가족"); }
    말("「" + 글들[0] + "」 손님은 목록에 없습니다. 눌러서 고르시거나 「새 손님」이라고 하십시오.", "참셈"); }

  /* 바꿔 보기 — 손님이 「이러면요?」 할 때 치지 않고 누르기만. 누르면 그 조건으로 전부 다시 셉니다 */
  function 조건으로(조){ 계산(조, ()=>{ const a = 상담말_답({종류:Object.keys(조).length?"조건":"조건지움"}, S.결과, S.기준); if(Object.keys(조).length) 답_조건(a); else 답_일등(); 말(a.한줄, "참셈"); }); }
  function 고르기그림(){ const 조 = S.조건||{}, 가 = S.가족; if(!가) return;
    const 줄 = (이름, 단추들) => `<div class="pr2"><span>${이름}</span><div>${단추들.map(([글, 켜짐, 키, 값])=>`<button class="${켜짐?"on":""}" data-k="${키}" data-v="${esc(값)}">${esc(글)}</button>`).join("")}</div></div>`;
    const 통 = (조.통신사||[])[0] || "";
    $("#pick").innerHTML = `<div class="k">바꿔 보기 <small>누르면 그 조건으로 전부 다시 셉니다</small></div>`
      + 줄("기간", [["2년", 조.기간!==36, "기간", "24"], ["3년", 조.기간===36, "기간", "36"]])
      + 줄("요금제", [["가장 싸게", !조.무제한만 && !조.내리지않음, "요금", ""], ["계속 무제한", !!조.무제한만, "요금", "무제한만"], ["안 내리기", !!조.내리지않음, "요금", "내리지않음"]])
      + (가.유선 && 가.유선.있음 ? 줄("인터넷", [["같이 옮기기", 조.인터넷!=="그대로", "인터넷", ""], ["그대로 두기", 조.인터넷==="그대로", "인터넷", "그대로"]]) : "")
      + 줄("통신사", [["전부", !통, "통신사", ""], ["SK만", 통==="SK", "통신사", "SK"], ["KT만", 통==="KT", "통신사", "KT"], ["LG만", 통==="LG", "통신사", "LG"]])
      + (S.새폰이름.length ? 줄("새 폰", S.새폰이름.map(n=>[n, (조.새폰||{})[n]!==false, "새폰", n])) + `<div class="hint">이름을 누르면 그 사람은 폰을 안 바꾸는 것으로 셉니다</div>` : ""); }
  function 고르기누름(k, v){ const 조 = JSON.parse(JSON.stringify(S.조건||{}));
    if(k==="기간"){ if(v==="36") 조.기간 = 36; else delete 조.기간; }
    else if(k==="요금"){ delete 조.무제한만; delete 조.내리지않음; if(v) 조[v] = true; }
    else if(k==="인터넷"){ if(v) 조.인터넷 = v; else delete 조.인터넷; }
    else if(k==="통신사"){ if(v) 조.통신사 = [v]; else delete 조.통신사; }
    else if(k==="새폰"){ 조.새폰 = 조.새폰 || {}; if(조.새폰[v]===false) delete 조.새폰[v]; else 조.새폰[v] = false; if(!Object.keys(조.새폰).length) delete 조.새폰; }
    조건으로(조); }


  /* 가족 불러오기 */
  function 불러오기(차트, 정정, 이름, id){
    const 가족 = 상담차트_가족(차트, 오늘, 문진목록, 공통기종목록());
    if(!가족){ 말("상담차트 내용을 읽지 못했습니다. 「진맥 v1」 상담차트가 맞는지 봐 주십시오.", "참셈"); return false; }
    if(정정){ for(const [n, v] of Object.entries(정정.사람||{})){ const p = 가족.사람.find(x=>x.이름===n); if(p) Object.assign(p, v); }
      if(정정.유선) Object.assign(가족.유선 || (가족.유선 = {}), 정정.유선); if(정정.자급제가) 가족.자급제가 = 정정.자급제가; }
    가족.묵은통신사 = S.자료.묵은통신사;
    엔.닫기(); S.차트 = 차트; S.정정 = 정정||null; S.손님id = id||null;
    S.가족 = 가족; S.가족이름 = 이름 || "가족"; S.조건 = {}; S.기준 = S.결과 = null; S.고른길 = null; S.새폰이름 = 가족.사람.filter(p=>p.새폰).map(p=>p.이름);
    $("#famchip").textContent = S.가족이름 + " · " + 가족.사람.length + "명" + (가족.유선 && 가족.유선.있음 ? " + 인터넷" : "");
    진맥그림(); 보기("A");
    const 합 = 가족.사람.every(p=>p.요금!=null) && (!가족.유선 || !가족.유선.있음 || 가족.유선.요금!=null) ? 가족.사람.reduce((s,p)=>s+p.요금,0) + (가족.유선&&가족.유선.있음?가족.유선.요금:0) : null;
    말((합==null ? `${가족.사람.length}분의 내용을 읽었습니다. 요금을 모르는 칸이 있어 한 달 합계는 아직 못 냅니다.` : `가족 ${가족.사람.length}명${가족.유선&&가족.유선.있음?"과 인터넷까지":""}, 지금 한 달에 ${수(합)}원을 내고 계십니다.`) + (S.소견.length ? ` 소견이 ${S.소견.length}가지 있습니다.` : ""), "참셈");
    return true;
  }
  function 진맥그림(){
    const 가 = S.가족, R = [];
    가.사람.forEach((p,i)=>R.push(`<div class="pr" style="animation-delay:${i*70}ms"><span class="nm">${esc(p.이름)}</span><span class="cp">${esc(p.통신사||"?")}</span><span class="pl">${esc(p.요금제이름||"요금제 확인 필요")}${p.사용GB!=null?" · 월 "+p.사용GB+"GB":""}</span>`
      + `<span class="am num ${p.요금==null?"q":""}">${p.요금==null?"확인 필요":수(p.요금)+"<small>원</small>"}</span><span class="fe num ${p.앱위약금==null?"q":""}">${p.앱위약금==null?"확인 필요":수(p.앱위약금)+"원"}</span>`
      + `<span class="ph ${p.새폰&&!p.기종?"q":""}">${p.새폰 ? esc(p.기종 || ("「"+(p.기종원글||"")+"」 못 찾음")) : "쓰던 폰 그대로"}</span></div>`));
    if(가.유선 && 가.유선.있음) R.push(`<div class="pr" style="animation-delay:${가.사람.length*70}ms"><span class="nm">인터넷·TV</span><span class="cp">${esc(가.유선.통신사||"?")}</span><span class="pl">${가.유선.속도?가.유선.속도+"M":"속도 확인 필요"} · TV ${가.유선.tv||0}대</span><span class="am num ${가.유선.요금==null?"q":""}">${가.유선.요금==null?"확인 필요":수(가.유선.요금)+"<small>원</small>"}</span><span class="fe"></span><span class="ph"></span></div>`);
    $("#rows").innerHTML = R.join("");
    const 다 = 가.사람.every(p=>p.요금!=null) && (!가.유선 || !가.유선.있음 || 가.유선.요금!=null), 합 = 다 ? 가.사람.reduce((s,p)=>s+p.요금,0) + (가.유선&&가.유선.있음?가.유선.요금:0) : null;
    $("#totv").innerHTML = 합==null ? "확인 필요" : 수(합) + "<small style='font-size:.45em;color:var(--dim);margin-left:6px'>원</small>";
    const 위 = 가.사람.every(p=>p.앱위약금!=null) ? 가.사람.reduce((s,p)=>s+p.앱위약금,0) : null, 새 = 가.사람.filter(p=>p.새폰).length;
    $("#tots").innerHTML = `지금 모두 해지하면 <b class="num">${위==null?"확인 필요":원(위)}</b> · 새 폰 <b>${새}대</b>`;
    $("#memo").innerHTML = (가.메모||[]).map(esc).join("<br>");
    const 빈 = 빈칸들(가), fx = $("#fixbtn"); fx.style.display = S.정정 ? "none" : ""; fx.textContent = 빈.length ? `빈칸 ${빈.length}개 채우기` : "내용 고치기"; fx.classList.toggle("on", !!빈.length);
    S.소견 = 설계표_소견(가); const 샘 = S.소견.reduce((s,x)=>s+(x.월||0),0);
    $("#sogyeon").innerHTML = S.소견.length ? `<div class="sh"><b>소견</b> 옮기기 전에, 지금 새고 있는 돈${샘?` · 한 달 최대 약 <em class="num">${수(샘)}원</em> (어림)`:""}</div>` + S.소견.slice(0,4).map(x=>`<div class="sg"><i>${esc(x.누구)}</i><b class="num">${x.월?"월 "+수(x.월)+"원":"확인"}</b><span>${esc(x.글)}</span></div>`).join("") + (S.소견.length>4?`<div class="sg"><span>그 밖에 ${S.소견.length-4}가지</span></div>`:"") : `<div class="sh"><b>소견</b> 지금 요금에서 새는 돈은 찾지 못했습니다 (약정 할인 · 요금제 크기 · 결합을 봤습니다)</div>`;
  }
  function 소견말(){ const s = S.소견||[]; if(!s.length) return "지금 요금에서 새는 돈은 찾지 못했습니다."; const 합 = s.reduce((a,x)=>a+(x.월||0),0);
    return `소견이 ${s.length}가지 있습니다.${합?` 지금 그대로 두어도 한 달 최대 약 ${수(합)}원을 줄일 수 있습니다. 어림값입니다.`:""} 가장 큰 것은 ${s[0].누구}, ${s[0].글.split(". ")[0]}.`; }

  /* 세기 */
  function 한번(조){ return 설계표_손님용(가족설계표(S.가족, Object.assign({}, S.자료.옵션, {조건:조}))); }
  // 2년과 3년을 늘 함께 셉니다 (가이드라인: 3년으로 보면 순위가 뒤집히는 경우가 있음). 곁 = 보고 있지 않은 쪽 기간 — 길마다 그 기간에 가장 싼 안
  function 세기(조){ const 주 = 한번(조), 곁기간 = 주.기간===36 ? 24 : 36; let 곁 = null;
    try { 곁 = 한번(Object.assign({}, 조, {기간:곁기간})); } catch(e){ 곁 = null; }
    if(곁){ const 일 = x => { const 나 = 상담말_나눔(x); return (나.확정[0] || 나.어림[0] || {}).이름 || null; }, 안글 = g => g && g.일등 ? g.일등.고른.map(c=>c.이름+":"+c.표시).join("|") : null;
      const 줄 = x => { const 나 = 상담말_나눔(x); return 나.확정.map(g=>g.이름); }, 주줄 = 줄(주), 곁줄 = 줄(곁);
      주.곁 = {기간:곁기간, 그대로:곁.그대로.총, 일등:일(곁), 뒤집힘: 일(곁)!==일(주), 순위:곁줄, 바뀐: 주줄.filter((n,i)=>곁줄.indexOf(n)>=0 && 곁줄.indexOf(n)!==i).map(n=>({이름:n, 앞:주줄.indexOf(n)+1, 뒤:곁줄.indexOf(n)+1}))};
      const 메 = 곁.길.find(g=>g.메뚜기), 알 = 곁.길.find(g=>g.이름==="자급제 + 알뜰폰"); 주.곁.메뚜기 = 메 && 알 && 알.총!=null ? {총:메.총, 덜:알.총-메.총} : null;
      주.길.forEach(g=>{ const o = 곁.길.find(x=>x.이름===g.이름); g.곁총 = o && o.총!=null ? o.총 : null; g.곁안다름 = !!(o && o.일등 && g.일등 && 안글(o)!==안글(g)); g.곁검산 = o && o.검산 ? o.검산.같음 : null; }); }
    return 주; }
  function 계산(조건, 뒤){
    if(!S.가족){ 말("먼저 가족을 불러와 주십시오.", "참셈"); return; }
    S.바쁨 = true; 상태("계산 중"); 보기("B"); $("#busy").classList.add("on"); $("#busyn").textContent = "0";
    setTimeout(()=>{ const t = performance.now();
      try { if(!S.기준) S.기준 = 세기({}); S.결과 = Object.keys(조건).length ? 세기(조건) : S.기준; S.조건 = 조건; }
      catch(e){ S.바쁨 = false; $("#busy").classList.remove("on"); 상태("대기"); 말("계산하다 멈췄습니다: " + e.message, "참셈"); return; }
      const 걸 = Math.max(.1, (performance.now()-t)/1000), N = S.결과.안수, s0 = performance.now();
      (function 올림(now){ const u = Math.min(1, (now-s0)/650); $("#busyn").textContent = 수(N*(1-Math.pow(1-u,3))); if(u<1) return requestAnimationFrame(올림);
        S.바쁨 = false; $("#busy").classList.remove("on"); 상태("대기"); S.걸림 = 걸; 순위그림(); 뒤 && 뒤(); document.body.dataset.세기 = String((+document.body.dataset.세기||0)+1); })(s0);
    }, 40);
  }
  const 센길 = r => { const 나 = 상담말_나눔(r); return 나.확정.length ? 나.확정 : 나.어림; };   // 1등·순위는 확정(「계산」) 길끼리 — 어림은 따로
  // 원칙 5: 현상유지는 갈래가 아니라 기준선 — 새 폰을 사는 사람이 없고 지금 그대로가 가장 싸면 권할 길이 없음
  const 그대로최선 = r => { const g = 센길(r)[0]; return !r.새폰수 && r.그대로.총!=null && !!g && r.그대로.총 <= g.총; };
  // 얼마를 아끼나: 새 폰이 없으면 「지금 그대로」와, 새 폰이 있으면 「같은 폰을 사서 지금처럼 쓰기」와 견줌
  function 아낌(r, g){ if(!g || r.그대로.총==null) return null; if(!r.새폰수) return r.그대로.총 > g.총 ? {글:"지금 그대로보다", 원:r.그대로.총-g.총} : null;
    const 같 = r.길.find(x=>x.이름==="그대로 두고 자급제로 사기" && x.총!=null); return 같 && 같.이름!==g.이름 && 같.총 > g.총 ? {글:"같은 폰을 사서 지금처럼 쓸 때보다", 원:같.총-g.총} : null; }
  function 순위그림(){
    const r = S.결과, 나 = 상담말_나눔(r), 확 = 센길(r), 센 = 확.concat(나.확정.length ? 나.어림 : []), 못 = 나.못, 기 = r.그대로.총, 큰 = 센.length ? Math.max(...센.map(g=>g.총-(기||0)), 1) : 1;
    $("#bline").innerHTML = 기==null ? "지금 요금을 모르는 칸이 있어 「지금 그대로」와는 견주지 못합니다" : `막대 = 「지금 그대로」(${r.기간/12}년 <b class="num">${원(기)}</b>)보다 더 드는 돈 · 값 매긴 안 <b class="num">${수(r.안수)}</b>가지${S.걸림?" · "+S.걸림.toFixed(1)+"초":""}`;
    const 줄 = [], 기최 = 그대로최선(r);
    if(기최) 줄.push(`<div class="rk win" data-g="그대로"><div class="no">★</div><div class="nm">지금 그대로<small>기준선 — 옮기는 길이 모두 이보다 비쌉니다</small></div><div class="bw"><div class="bar" style="width:2%"></div><div class="ex" style="left:2%">권해 드릴 길이 없습니다</div></div><div class="v num">${수(기)}<small>원</small>${r.곁 && r.곁.그대로!=null ? `<em>${r.곁.기간/12}년 ${수(r.곁.그대로)}</em>` : ""}</div></div>`);
    센.forEach((g,i)=>{ const 더 = 기==null ? null : g.총-기, w = 더==null ? 0 : Math.max(2, Math.round(Math.max(0,더)/큰*1000)/10), 어 = g.상태==="어림" && 나.확정.length;
      줄.push(`<div class="rk ${i===0&&!기최?"win":""} ${어?"est":""} ${S.고른길===g.이름?"sel":""}" data-g="${esc(g.이름)}" style="animation-delay:${i*90}ms"><div class="no">${어?"어림":i+1}</div><div class="nm">${esc(g.이름)}<small>${어?(g.메뚜기?"어림 · 젊고 통신에 밝은 분만":"어림값 — 순위에 넣지 않음 · 확인 필요"):g.안수>1?수(g.안수)+"가지 중 가장 싼 안":g.상태==="어림"?"어림값":""}${g.채널?" · "+esc(String(g.채널).replace(/^SK-/,""))+" 채널":""}</small></div>`
        + `<div class="bw"><div class="bar" style="width:${w}%;animation-delay:${i*90+150}ms"></div><div class="ex" style="${w>84?"right:"+(100-w)+"%;padding:0 10px 0 0;color:"+(i?"#F6EFE1":"#1B1915")+";font-weight:600":"left:"+w+"%"}">${더==null?"":(더>=0?"+":"−")+수(Math.abs(더))}</div></div><div class="v num">${어?"약 ":""}${수(g.총)}<small>원</small>${r.곁 && g.곁총!=null ? `<em>${r.곁.기간/12}년 ${어?"약 ":""}${수(g.곁총)}${(r.곁.바뀐.find(x=>x.이름===g.이름)||{}).뒤 ? ` · <u>${r.곁.기간/12}년엔 ${r.곁.바뀐.find(x=>x.이름===g.이름).뒤}등</u>` : ""}</em>` : r.곁 ? `<em>${g.메뚜기 ? `${r.곁.기간/12}년엔 옮길 일 없음` : `${r.곁.기간/12}년 확인 필요`}</em>` : ""}</div></div>`); });
    못.forEach(g=>줄.push(`<div class="rk q" data-g="${esc(g.이름)}"><div class="no">–</div><div class="nm">${esc(g.이름)}</div><div class="bw"><div class="bar" style="width:40%;background:none;border:1.5px dashed rgba(233,220,196,.4)"></div><div class="ex" style="left:40%">${esc(String((g.못||[])[0]||"").slice(0,44))}</div></div><div class="v">확인 필요${센[0] && g.부분합!=null && g.부분합 < 센[0].총 ? `<em style="color:var(--brass2)">답이 바뀔 수 있음</em>` : ""}</div></div>`));
    $("#rank").innerHTML = 줄.join("");
    const 곁기최 = r.곁 && !r.새폰수 && r.곁.그대로!=null && 센.every(g=>g.곁총==null || g.곁총 >= r.곁.그대로);
    if(r.곁 && 기최!==곁기최) $("#bline").innerHTML += ` · <b style="color:var(--brass2)">${r.곁.기간/12}년으로 보면 ${곁기최 ? "지금 그대로가 가장 쌉니다" : "옮기는 길이 지금 그대로보다 쌉니다"}</b>`;
    else if(r.곁) $("#bline").innerHTML += r.곁.뒤집힘 ? ` · <b style="color:var(--seal2,#E0705F)">${r.곁.기간/12}년으로 보면 1등이 「${esc(r.곁.일등||"?")}」로 바뀝니다</b>` : ` · ${r.곁.기간/12}년으로 봐도 1등은 같습니다${r.곁.바뀐.length ? " (아래 순위는 바뀜)" : ""}`;
    고르기그림();
    $("#conds").innerHTML = 상담말_조건이름(S.조건).map(c=>`<span class="cc">${esc(c.글)}<b data-k="${c.키}" data-n="${esc(c.안||"")}">✕</b></span>`).join("") || "";

  }
  /* 답 판 */
  function 답_일등(머리){ const r = S.결과, 센 = 센길(r), g = 센[0]; if(!g){ $("#ans").innerHTML = `<div class="k">값을 매긴 길이 없습니다</div><div class="nt r">${r.길.map(x=>esc(x.이름+": "+((x.못||[])[0]||""))).join("<br>")}</div>`; return; }
    const d = g.일등, 달 = d ? d.구간값.map(x=>`<div class="ln"><span>한 달 · ${x.부터}~${x.까지}개월</span><b class="num">${원(x.월)}</b></div>`).join("") : "";
    const 못 = r.길.filter(x=>x.총==null).length, 아 = 아낌(r, g);
    if(그대로최선(r)){ $("#ans").innerHTML = `<div class="k">${수(r.안수)}가지를 세어 봤지만</div><div class="t">지금 그대로가 가장 쌉니다</div><div class="big num">${수(r.그대로.총)}<small>원</small></div><div class="lst">`
      + `<div class="ln"><span>한 달 (지금)</span><b class="num">${원(r.그대로.월)}</b></div><div class="ln w"><span>가장 가까운 길 · ${esc(g.이름)}</span><b class="num">+${원(g.총-r.그대로.총)}</b></div>`
      + (r.곁 && r.곁.그대로!=null && g.곁총!=null ? `<div class="ln ${g.곁총<r.곁.그대로?"j":""}"><span>${r.곁.기간/12}년으로 보면 · ${esc(g.이름)}</span><b class="num">${g.곁총<r.곁.그대로?"−":"+"}${원(Math.abs(g.곁총-r.곁.그대로))}</b></div>` : "")
      + `</div><div class="nt">· 권해 드릴 길이 없습니다. 옮기지 않고 줄일 수 있는 것은 「소견」에 있습니다.</div>`; return; }
    $("#ans").innerHTML = `<div class="k">${esc(머리 || (수(r.안수)+"가지 중 1등"))}</div><div class="t">${esc(g.이름)}</div><div class="big num">${수(g.총)}<small>원</small></div><div class="lst">`
      + (아 ? `<div class="ln j"><span>${아.글}</span><b class="num">−${원(아.원)}</b></div>` : "")
      + (센[1] ? `<div class="ln w"><span>둘째 길(${esc(센[1].이름)})과 차이</span><b class="num">−${원(센[1].총-g.총)}</b></div>` : "") + 달
      + (r.곁 && g.곁총!=null ? `<div class="ln"><span>${r.곁.기간/12}년으로 보면${g.곁안다름?" (안이 달라짐)":""}</span><b class="num">${원(g.곁총)}</b></div>` : "")
      + (r.곁 && r.곁.뒤집힘 ? `<div class="ln w"><span>${r.곁.기간/12}년 기준 1등</span><b>${esc(r.곁.일등||"")}</b></div>` : "")
      + (g.검산 ? `<div class="ln ${g.검산.같음?"j":"w"}"><span>검산 · 달마다 다시 셈</span><b>${g.검산.같음 ? "같음 ✔" : "다름 — 확정 아님"}</b></div>` : "")
      + `<div class="ln"><span>못 센 길</span><b>${못 ? 못+"개 · 숨기지 않음" : "없음"}</b></div></div>`
      + (g.가정||[]).slice(0,2).map(x=>`<div class="nt">· ${esc(x)}</div>`).join("") + ((g.못||[]).length ? `<div class="nt r">· 빼거나 못 센 것 ${g.못.length}가지 — ${esc(g.못[0])}</div>` : ""); }
  function 답_맞대기(m, 머리){ if(!m) return 답_일등();
    $("#ans").innerHTML = `<div class="k">${esc(머리||"두 길을 맞대면")}</div><div class="t">${esc(m.B)}</div><table${m.줄.length>4?' class="many"':""}><tr><th>어디서</th><th>${esc(m.A)}</th><th>${esc(m.B)}</th><th>차이</th></tr>`
      + m.줄.map(x=>`<tr><td>${esc(x.항목)}</td><td class="num">${수(x.A)}</td><td class="num">${수(x.B)}</td><td class="num ${x.차>0?"p":x.차<0?"m":""}">${x.차===0?"같음":(x.차>0?"+":"−")+수(Math.abs(x.차))}</td></tr>`).join("")
      + `<tr><td><b>합계</b></td><td class="num">${수(m.A총)}</td><td class="num">${수(m.B총)}</td><td class="num p">${m.차>=0?"+":"−"}${수(Math.abs(m.차))}</td></tr></table>`
      + `<div class="res"><div class="a">그래서 ${esc(m.B)}${/기$/.test(m.B)?"가":"이"}</div><div class="b num">${m.차>=0?"+":"−"}${수(Math.abs(m.차))}<small>원 ${m.차>=0?"더 듭니다":"덜 듭니다"}</small></div></div>`
      + ((S.결과.길.find(g=>g.메뚜기 && g.이름===m.B)||{}).가정||[]).slice(1).map(x=>`<div class="nt r" style="margin-top:3px;font-size:14px;line-height:1.3">· ${esc(x)}</div>`).join(""); }
  function 답_조건(a){ if(그대로최선(S.결과)) return 답_일등(); const r = S.결과, g = 센길(r)[0], 이름 = 상담말_조건이름(S.조건).map(c=>c.글).join(" · "), d = g.일등;
    $("#ans").innerHTML = `<div class="k">이러면요? · ${esc(이름)}</div><div class="t">${esc(g.이름)}</div><div class="big num">${수(g.총)}<small>원</small></div><div class="lst">`
      + (a.기준총!=null && S.기준.기간===r.기간 ? `<div class="ln"><span>조건 없을 때 1등 (${esc(a.기준이름)})</span><b class="num">${원(a.기준총)}</b></div><div class="ln ${a.차>0?"w":"j"}"><span>차이</span><b class="num">${a.차===0?"같음":(a.차>0?"+":"−")+원(Math.abs(a.차))}</b></div>` : "")
      + (d ? d.구간값.map(x=>`<div class="ln"><span>한 달 · ${x.부터}~${x.까지}개월</span><b class="num">${원(x.월)}</b></div>`).join("") : "") + `</div>`
      + (g.가정||[]).slice(0,2).map(x=>`<div class="nt">· ${esc(x)}</div>`).join(""); }
  function 답_견적(q){ $("#ans").innerHTML = `<div class="k">이 길은요? · 다른 곳 견적</div><div class="t">가져오신 견적과 맞대면</div><div class="big num">${q.차>=0?"+":"−"}${수(Math.abs(q.차))}<small>원 ${q.차>=0?"더 듭니다":"쌉니다"}</small></div><div class="lst">`
    + `<div class="ln"><span>가져오신 견적 (합계)</span><b class="num">${원(q.금액)}</b></div><div class="ln w"><span>참셈 1등 · ${esc(q.일등)}</span><b class="num">${원(q.일등총)}</b></div><div class="ln"><span>참셈 표에서</span><b>${q.등}등 자리</b></div></div>`
    + `<div class="nt ${q.차<0?"r":""}">${q.차<0 ? "· 참셈보다 싼 견적입니다. 기종·용량·요금제·기간·인터넷이 같은 조건인지 줄마다 확인해야 합니다. 같은 조건인데도 더 싸면 참셈이 놓친 길입니다 — 적어 두었습니다." : "· 합계끼리만 견줬습니다. 폰값·요금·위약금을 따로 알려 주시면 어디서 차이 나는지 줄마다 보여 드립니다."}</div>`; }
  function 답_못센(g){ const 일 = 센길(S.결과)[0], 뒤 = 일 && g.부분합!=null && g.부분합 < 일.총 ? `<div class="lst"><div class="ln"><span>값을 낸 사람만 더하면</span><b class="num">${원(g.부분합)}</b></div><div class="ln w"><span>1등(${esc(일.이름)})과 차이</span><b class="num">${원(일.총-g.부분합)}</b></div></div><div class="nt r">· 빠진 값이 ${원(일.총-g.부분합)}보다 작으면 이 길이 더 쌉니다 — <b>확인되면 답이 바뀔 수 있습니다.</b></div>` : "";
    $("#ans").innerHTML = `<div class="k">아직 못 센 길</div><div class="t">${esc(g.이름)}</div>${뒤}<div class="nt r" style="font-size:19px">${(g.못||[]).slice(0,6).map(x=>"· "+esc(x)).join("<br>")}</div>${g.부분메모?`<div class="nt">${esc(g.부분메모)}</div>`:""}<div class="nt">비어 있는 값을 채우면 이 길도 같은 표에 올라옵니다.</div>`; }

  /* 처방전 */
  function 처방그림(){ const r = S.결과, g = 센길(r)[0], d = g.일등, 센 = 센길(r), 조 = 상담말_조건이름(S.조건).map(c=>c.글);
    const 줄 = d ? d.고른.map((c,i)=>`<tr><td class="n">${esc(c.이름)}</td><td class="d">${esc(c.표시)}${c.기기&&c.기기.출고가?`<br><span class="sm">폰값 ${원(c.폰값)} = 출고가 ${원(c.기기.출고가)}${c.기기.공통?" − 공통지원금 "+원(c.기기.공통):""} − 매장 지원금 ${원(c.지원금)}</span>`:""}${c.유심지원?`<br><span class="sm">유심 개통 지원금 ${원(c.유심지원)}을 드립니다</span>`:""}</td><td class="m num">${d.구간값.every(x=>x.사람[i]===d.구간값[0].사람[i]) ? 수(d.구간값[0].사람[i]) : d.구간값.map((x,k)=>k===d.구간값.length-1?`<b>${수(x.사람[i])}</b>`:수(x.사람[i])).join("<i>→</i>")}</td></tr>`).join("")
      : (g.고른||[]).map(c=>`<tr><td class="n">${esc(c.이름)}</td><td class="d">${esc(c.표시)}</td><td></td></tr>`).join("");
    // 인터넷·TV 줄: 무엇으로 가입해 언제 무엇으로 내리는지 · 지원금 · 기본 상품으로 쓰는 길과의 차이 (12-08 보스 — 두 길을 같이 보여 줌)
    const 유 = d && g.유선 && g.유선.옮김 && g.유선.이름 ? g.유선 : null, 유칸 = 유 ? d.구간값.map(x=>x.유선) : [];
    const 유줄 = 유 ? `<tr><td class="n">인터넷</td><td class="d">${유.단계.map((x,k)=>(k ? ` → ${x.부터}개월째 ` : "")+esc(x.이름)).join("")}<br><span class="sm">${유.지원금 ? `인터넷 지원금 ${원(유.지원금)}을 드립니다` : "인터넷 지원금 없음"}${유.설치비 ? ` · 설치비 ${원(유.설치비)}` : ""}${유.기본 && 유.기본.차>0 ? ` · 처음부터 ${esc(유.기본.이름)}이면 ${원(유.기본.차)} 더` : ""}</span></td><td class="m num">${유칸.every(x=>x===유칸[0]) ? 수(유칸[0]) : 유칸.map((x,k)=>k===유칸.length-1?`<b>${수(x)}</b>`:수(x)).join("<i>→</i>")}</td></tr>` : "";
    const 가정 = (g.가정||[]).filter(x=>!(유 && /^인터넷·TV도|^처음부터 끝까지/.test(x)) && !/^쓰던 폰으로 옮기는/.test(x));
    const 아 = 아낌(r, g);
    if(그대로최선(r)){ const so = S.소견||[];
      $("#rx").innerHTML = `<div class="top"><b>처방전</b><span style="margin-right:150px">호갱약방 참셈 · ${esc(S.자료.날짜)} 자료 · ${r.기간/12}년 기준</span></div><h2>지금 그대로</h2>`
        + `<div class="big"><div class="a">${r.기간/12}년 합계<b class="num">${원(r.그대로.총)}</b></div><div class="s">옮기는 길 ${수(r.안수)}가지가 모두 이보다 비쌉니다</div></div>`
        + `<table>${센.slice(0,4).map(x=>`<tr><td class="n" style="width:auto">${esc(x.이름)}</td><td class="d"></td><td class="m num">+${수(x.총-r.그대로.총)}</td></tr>`).join("")}</table>`
        + `<div class="mon"><span>한 달 (지금)</span><span class="num"><b>${원(r.그대로.월)}</b></span></div>`
        + `<div class="keep"><span>권해 드릴 길이 없습니다</span>${so.slice(0,4).map(x=>`<span class="q">소견 · ${esc(x.누구)} ${esc(String(x.글).split(". ")[0].slice(0,40))}${x.월?" (월 "+수(x.월)+"원 어림)":""}</span>`).join("")}</div>`;
      엔.저장칸(); 보기("E"); 처방맞춤(); return; }
    // 가이드라인 「내놓는 것」 1(기준선)·4(이유)·9(자료 날짜와 유효기간)를 처방전에 — 유효기간은 원칙 6의 기한(단가표 7일 · 공통지원금 3일)을 날짜에 더하기만 함
    const 표날 = g.통신사 && S.자료.표날[g.통신사] || S.자료.날짜, 공통씀 = !!(d && d.고른.some(c=>/^공통지원금/.test(c.표시)));
    const 더한날 = (날, n) => { const t = new Date(날 + "T00:00:00Z"); if(isNaN(t)) return null; t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(5,10); };
    const 까지 = 공통씀 ? 더한날(S.자료.날짜, 3) : 더한날(표날, 7), 맞 = 센[1] ? 설계표_맞대기(r, g.이름, 센[1].이름) : null;
    const 큰 = 맞 ? 맞.줄.filter(x=>x.차).sort((a,b)=>Math.abs(b.차)-Math.abs(a.차)) : [], 덜 = 큰.find(x=>x.차>0), 더 = 큰.find(x=>x.차<0);
    const 이유 = 맞 && 덜 ? `<div class="rsn"><b>왜 이 길인가</b>둘째 길(${esc(센[1].이름)})보다 ${더 ? `${esc(더.항목.replace(/ \(.*\)/,""))}은 <span class="num">${수(-더.차)}원</span> 더 들지만, ` : ""}${esc(덜.항목.replace(/ \(.*\)/,""))}이 <span class="num">${수(덜.차)}원</span> 덜 듭니다.</div>` : "";
    $("#rx").innerHTML = `<div class="top"><b>처방전</b><span style="margin-right:150px">호갱약방 참셈 · ${esc(표날)} 자료${까지 ? ` · ${까지}까지 맞는 값` : ""} · ${r.기간/12}년 기준</span></div><h2>${esc(g.이름)}</h2>`
      + `<div class="big"><div class="a">${r.기간/12}년 합계<b class="num">${원(g.총)}</b></div>${r.곁 && g.곁총!=null ? `<div class="a">${r.곁.기간/12}년 합계<b class="num" style="font-size:32px">${원(g.곁총)}</b></div>` : ""}</div><div class="bdg">${아?`<span class="num">${아.글} −${원(아.원)}</span>`:""}${센[1]?`<span class="num k">둘째 길(${esc(센[1].이름)})보다 −${원(센[1].총-g.총)}</span>`:""}</div><table>${줄}${유줄}</table>`
      + (d ? `<div class="mon"><span>한 달${g.유선&&g.유선.있음?" (인터넷·TV 포함)":""}</span><span class="num">${d.구간값.map(x=>`${x.부터}~${x.까지}개월 <b>${원(x.월)}</b>`).join("<i>→</i>")}</span></div>` : "")
      + 이유
      + `<div class="keep">${r.그대로.총!=null ? `<span>기준선 · 지금 그대로${r.새폰수?"(새 폰 없이)":""} ${r.기간/12}년 ${수(r.그대로.총)}원${r.곁 && r.곁.그대로!=null ? ` · ${r.곁.기간/12}년 ${수(r.곁.그대로)}원` : ""}</span>` : ""}${d && d.구간값.length>1 ? `<span>${d.구간값[1].부터}개월째 요금제 내리기</span>`:""}${d && d.결합 ? `<span>${esc(d.결합.replace(/^[A-Z]+_/,""))} 유지${d.베이스?" · 베이스 "+esc(d.베이스):""}</span>`:""}${조.map(x=>`<span>${esc(x)}</span>`).join("")}`
      + 가정.slice(0,2).map(x=>`<span class="q">확인 · ${esc(x.length>56?x.slice(0,56)+"…":x)}</span>`).join("") + (가정.length>2 ? `<span class="q">확인 ${가정.length-2}가지 더</span>` : "") + r.길.filter(x=>x.총==null).map(x=>`<span class="q">못 센 길 · ${esc(x.이름)}${x.부분합!=null && x.부분합 < g.총 ? ` — 빠진 값이 ${수(g.총-x.부분합)}원보다 작으면 답이 바뀜` : ""}</span>`).join("") + `</div>`;
    엔.저장칸(); 보기("E"); 처방맞춤(); }
  // 가족이 많아 처방전이 길어지면 아래 말 띠에 닿지 않을 만큼만 줄임 (인쇄는 줄이지 않음)
  function 처방맞춤(){ const w = document.querySelector("#vE .rxw"), h = $("#rx").offsetHeight; w.style.transform = h*0.9 > 776 ? `scale(${(776/h).toFixed(3)})` : ""; }

  /* 말 받기 */
  function 못받음(글, AI뜻){ try { const a = JSON.parse(localStorage.getItem("참셈_못받은말")||"[]"); a.push({말:글, 때:new Date().toISOString(), AI:AI뜻||null}); localStorage.setItem("참셈_못받은말", JSON.stringify(a.slice(-200))); } catch(e){} }
  function AI키(){ try { return localStorage.getItem("참셈_AI키") || ""; } catch(e){ return ""; } }
  function 말받기(글, 누구){
    글 = String(글||"").trim(); if(!글) return;
    말(글, 누구 || "상담사");
    뜻처리(상담말_뜻(글, S.가족, 공통기종목록()), 글);
  }
  function 뜻처리(뜻, 글){
    document.body.dataset.뜻 = 뜻.종류 + (뜻.AI ? "(AI)" : "");
    const 답하기 = () => { const a = 상담말_답(뜻, S.결과, S.기준); S.고른길 = a.길; 순위그림();
      if(a.견적){ 보기("B"); 답_견적(a.견적); if(a.견적.차 < 0){ try { const z = JSON.parse(localStorage.getItem("참셈_놓친길")||"[]"); z.push({때:new Date().toISOString(), 견적:a.견적.금액, 일등:a.견적.일등총, 말:글}); localStorage.setItem("참셈_놓친길", JSON.stringify(z.slice(-100))); } catch(e){} } }
      else if(뜻.종류==="처방"){ 처방그림(); } else if(a.못센){ 보기("B"); 답_못센(a.못센); } else if(a.맞대기){ 보기("B"); 답_맞대기(a.맞대기, 뜻.종류==="왜" ? "왜 이 길인가 · 둘째 길과 맞대면" : "이 길은요? · 1등과 맞대면"); }
      else if(뜻.종류==="조건" && Object.keys(S.조건).length){ 보기("B"); 답_조건(a); } else if(뜻.종류==="진맥"){ 보기("A"); } else { 보기("B"); 답_일등(); }
      setTimeout(()=>말(a.한줄, "참셈"), 350); document.body.dataset.답 = a.한줄; };
    if(!S.가족){ setTimeout(()=>말("먼저 손님을 골라 주십시오.", "참셈"), 300); return; }
    if(뜻.종류==="모름"){
      const 모름 = () => { 못받음(글); 상태("대기"); setTimeout(()=>말("그 말은 아직 못 알아듣습니다. 적어 두었습니다. 다른 말로 한 번 더 해 주십시오.", "참셈"), 200); document.body.dataset.답 = "모름"; };
      // 처음 듣는 말만 AI에게 — 말을 뜻으로 옮기기만 하고(금액 없음), 검사를 통과한 뜻만 씁니다
      const 키 = AI키(); if(뜻.AI시도 || !키 || typeof 상담AI_묻기!=="function") return 모름();
      상태("AI에게 묻는 중");
      상담AI_묻기(글, S.가족, {키}).then(x=>{ if(!x) return 모름(); 못받음(글, x); 뜻처리(Object.assign(x, {AI:true, AI시도:true}), 글); }).catch(()=>모름());
      return; }
    if(뜻.종류==="못함"){ 못받음(글, {못함:뜻.이유}); const g2 = `그 길은 아직 못 셉니다 — ${뜻.이유}. 적어 두었습니다.`; setTimeout(()=>말(g2, "참셈"), 250); document.body.dataset.답 = g2; return; }
    if(뜻.종류==="소견"){ 보기("A"); const 글2 = 소견말(); setTimeout(()=>말(글2, "참셈"), 300); document.body.dataset.답 = 글2; return; }
    if(뜻.종류==="진맥"){ 보기("A"); if(S.결과) 답하기(); else setTimeout(()=>말(S.마지막||"", "참셈"), 300); return; }
    if(뜻.종류==="조건" || 뜻.종류==="조건지움") return 계산(상담말_조건합치기(S.조건, 뜻), 답하기);
    if(!S.결과) return 계산(S.조건, 답하기);
    답하기();
  }

  /* 단추들 */
  $("#txt").addEventListener("keydown", e=>{ if(e.key==="Enter"){ const v = e.target.value; e.target.value = ""; 말받기(v); } });
  document.querySelectorAll(".qk").forEach(b=>b.addEventListener("click", ()=>말받기(b.dataset.q)));
  $("#rank").addEventListener("click", e=>{ const el = e.target.closest(".rk"); if(!el || !S.결과) return; const g = S.결과.길.find(x=>x.이름===el.dataset.g); if(!g) return;
    S.고른길 = g.이름; 순위그림(); if(g.총==null) return 답_못센(g); const 센 = 센길(S.결과); if(센[0].이름===g.이름) return 답_일등(); 답_맞대기(설계표_맞대기(S.결과, 센[0].이름, g.이름), "이 길은요? · 1등과 맞대면"); });
  $("#conds").addEventListener("click", e=>{ const b = e.target.closest("b[data-k]"); if(!b) return; const 조 = JSON.parse(JSON.stringify(S.조건)), k = b.dataset.k, n = b.dataset.n;
    if(n && n!=="*" && 조[k]){ delete 조[k][n]; if(!Object.keys(조[k]).length) delete 조[k]; } else delete 조[k];
    조건으로(조); });
  $("#pick").addEventListener("click", e=>{ const b = e.target.closest("button[data-k]"); if(b && !S.바쁨) 고르기누름(b.dataset.k, b.dataset.v); });
  $("#steps").addEventListener("click", e=>{ const b = e.target.closest("button[data-v]"); if(b && !b.disabled && !S.바쁨) 단계로(b.dataset.v); });
  $("#next").addEventListener("click", ()=>{ if(!S.바쁨) 다음(); });
  $("#loadbtn").addEventListener("click", ()=>시작화면());
  $("#voicebtn").textContent = S.목소리 ? "목소리 켬" : "목소리 끔";
  $("#voicebtn").addEventListener("click", ()=>{ S.목소리 = !S.목소리; $("#voicebtn").textContent = S.목소리 ? "목소리 켬" : "목소리 끔"; if(!S.목소리 && window.speechSynthesis) speechSynthesis.cancel(); });
  $("#e_print").addEventListener("click", ()=>print()); $("#e_back").addEventListener("click", ()=>{ 보기("B"); });

  /* 말로 하기 (크롬 음성 인식 · 2026-12-23 다시 만듦)
     예전 방식(누르고 있는 동안만 듣기)은 실제 매장 PC에서 안 됐습니다: 화면을 파일로 열면 크롬이 누를 때마다 「마이크 허용」을 묻는데, 허용을 누르려고 손을 떼는 순간 듣기가 끝났기 때문입니다.
     지금: 한 번 누르면 듣기 시작 → 말을 마치면(잠깐 조용하면) 알아서 끝 → 알아들은 말을 화면에 보여 주고 계산. 다시 누르면 그만 듣습니다.
     안 될 때는 「잘 못 들었습니다」로 뭉개지 않고 까닭(마이크 없음 · 허용 안 됨 · 인터넷)을 그대로 말합니다. 까닭은 이 컴퓨터에 적어 둡니다(「참셈_마이크」). */
  (function(){ const SR = window.SpeechRecognition || window.webkitSpeechRecognition, b = $("#mic");
    const 까닭말 = {"not-allowed":"마이크 허용이 안 되어 있습니다. 주소창 왼쪽 자물쇠(또는 ⓘ)를 눌러 마이크를 「허용」으로 바꿔 주십시오.", "service-not-allowed":"이 브라우저에서 음성 인식이 막혀 있습니다. 크롬으로 열어 주십시오.",
      "audio-capture":"이 컴퓨터에서 마이크를 찾지 못했습니다. 마이크가 꽂혀 있는지, 윈도우 소리 설정에서 켜져 있는지 봐 주십시오.", "network":"음성 인식은 인터넷이 있어야 합니다. 인터넷 연결을 봐 주십시오.", "no-speech":"아무 말도 듣지 못했습니다. 🎤 단추를 누르고 바로 말씀해 주십시오.", "aborted":""};
    const 적기 = (무엇, 값) => { document.body.dataset.마이크 = 무엇 + (값 ? ":" + 값 : ""); try { const a = JSON.parse(localStorage.getItem("참셈_마이크")||"[]"); a.push({때:new Date().toISOString(), 무엇, 값:값||null, 주소:location.protocol}); localStorage.setItem("참셈_마이크", JSON.stringify(a.slice(-50))); } catch(e){} };
    if(!SR){ b.disabled = true; b.textContent = "🎤 말로 하기 (이 브라우저는 안 됨)"; b.title = "크롬에서 열면 말로 시킬 수 있습니다. 지금은 단추와 글로 쓰시면 됩니다."; 적기("없음"); return; }
    let rec = null, 글들 = [], 오류 = "", 흐름 = null, 지킴 = 0, 준비 = false;
    const 보이기 = 글 => { $("#who").style.opacity = 1; $("#who").className = "c"; $("#who").textContent = "듣는 중"; $("#say").className = ""; $("#say").textContent = 글; };   // 듣는 동안에는 소리 내어 말하지 않음 — 스피커 소리가 마이크로 들어가 참셈이 자기 말을 받아 적었음 (12-26)
    const 놓기 = () => { clearTimeout(지킴); if(흐름){ 흐름.getTracks().forEach(t=>t.stop()); 흐름 = null; } };
    const 끝 = () => { if(rec) try { rec.stop(); } catch(e){} };
    async function 시작(){ if(rec) return 끝(); if(준비 || S.바쁨) return; 준비 = true; 글들 = []; 오류 = ""; 엔.시험끝(); 말끝 = 0; if(window.speechSynthesis) try { speechSynthesis.cancel(); } catch(e){}
      // 설정에서 고른 마이크가 있으면 그 마이크로, 없으면 윈도우 기본 마이크로
      const 고 = 엔.고른마이크(); if(고) try { 흐름 = await 엔.마이크열기(고); } catch(e){ 흐름 = null; }
      준비 = false; rec = new SR(); const 나 = rec; rec.lang = "ko-KR"; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 3;
      rec.onstart = () => { clearTimeout(지킴); 듣는중 = true; b.classList.add("on"); b.textContent = "🎤 듣는 중… (다시 누르면 끝)"; 상태("듣는 중", true); 보이기(S.보기==="S" ? "손님 이름을 말씀하십시오." : "말씀하십시오."); 적기("듣는중"); };
      rec.onresult = e => { const 줄 = [...e.results], 몇 = Math.max(1, ...줄.map(r=>r.length||1)); 글들 = []; for(let i=0;i<Math.min(3,몇);i++) 글들.push(줄.map(r=>(r[i]||r[0]).transcript).join(" ").trim()); 말(글들[0], "알아들은 말"); };
      rec.onerror = e => { 오류 = e.error || "모름"; 적기("오류", 오류); };
      rec.onend = () => { if(rec!==나) return; rec = null; 놓기(); 듣는중 = false; b.classList.remove("on"); b.textContent = "🎤 말로 하기"; 상태("대기");
        글들 = 글들.filter(Boolean); if(글들.length){ 적기("들음"); if(S.보기==="S") return 시작말(글들); return 말받기(글들.find(g=>S.가족 && 상담말_뜻(g, S.가족, 공통기종목록()).종류!=="모름") || 글들[0]); }
        const m = 오류 in 까닭말 ? 까닭말[오류] : 오류 ? "음성 인식이 멈췄습니다 (" + 오류 + "). 단추나 글로 계속하실 수 있습니다." : 까닭말["no-speech"];
        if(m) 말(m + (location.protocol==="file:" && /not-allowed/.test(오류) ? " 이 화면은 파일로 열려 있어 크롬이 누를 때마다 허용을 묻습니다. 바탕화면 「참셈 열기」로 열면 한 번만 허용하면 됩니다." : /no-speech|audio-capture/.test(오류) || !오류 ? " 「설정」의 「마이크 시험」에서 소리가 들어오는지 볼 수 있습니다." : ""), "참셈"); };
      const 안됨 = e => { rec = null; 놓기(); 적기("오류", "start:" + e.message); 말("음성 인식을 시작하지 못했습니다. 단추나 글로 계속하실 수 있습니다.", "참셈"); };
      try { const 길 = 흐름 && 흐름.getAudioTracks()[0]; if(길) try { rec.start(길); } catch(e){ rec.start(); } else rec.start(); } catch(e){ return 안됨(e); }
      지킴 = setTimeout(()=>{ if(rec===나 && !듣는중) 보이기("화면 위에 마이크를 묻는 창이 떠 있으면 「허용」을 눌러 주십시오."); }, 1500); }
    b.addEventListener("click", e=>{ e.preventDefault(); 시작(); });
    addEventListener("keydown", e=>{ if(e.code==="Space" && !e.repeat && !/^(INPUT|SELECT|TEXTAREA|BUTTON|IFRAME)$/.test((document.activeElement||{}).tagName) && !$("#fm").classList.contains("on") && !$("#office").classList.contains("on")){ e.preventDefault(); 시작(); } });
  })();

  window.상담 = {S, 말받기, 불러오기, 계산, 시작화면, 자료받기, 자료다시(){ try { 저장된단가표끼우기(window.localStorage); } catch(e){} 자료끼우기(); },
    저장할것: 손 => 가족저장내용(S.결과, 센길(S.결과)[0], 그대로최선(S.결과), 손, S.차트, {오늘, 날짜:S.자료.날짜, 표날:S.자료.표날})};
  엔.걸기();
  if(Q.get("가족")==="시험") 불러오기(시험가족.차트, 시험가족.정정, "시험 가족"); else 시작화면();
})();
