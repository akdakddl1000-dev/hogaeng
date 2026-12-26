"use strict";
/* ============================================================
   엑셀 단가표 넣기 — 블랙문(BCRM) 엑셀(.xlsx)을 읽어 참셈 단가표로 (브라우저 · node 공용, 바깥 라이브러리 없음)
   · .xlsx = zip 안의 XML. 압축은 브라우저 DecompressionStream / node zlib으로 풀고, 칸은 정규식으로 읽습니다.
   · 표 모양(2026-11-27 견본 3개): 숫자 있는 시트는 본표 하나(레드·통합). 「공통지원금 RB」 「선택약정 RB」 두 구역,
     구역마다 머리 3줄 = 채널(KT-레드 · SK-T2/T3/T4 · LG-A3) / 구간(120K… · P구간… · 115군…) / 유형(신규·MNP·기변).
     빈 시트(공지사항 · 별도정책 및 부가서비스 · 유선)는 건너뜁니다 — 별도정책·유선은 계속 사진에서.
   · 처음 보는 모양(머리 글자·구간·유형을 못 알아봄)이면 반영하지 않고 「문제」와 머리 칸을 그대로 돌려줍니다.
   · 숫자가 아닌 칸(- · 빈칸)은 null = 확인 필요. 0으로 채우지 않습니다. 단위 만원.
   · LG도 엑셀로 (보스 11-27 지시 18): LG 구간 이름(○○군 · ○그룹)은 참셈 LG 표의 그룹으로 맞춤. 단 ON_LG(채널 LG-A3)는 매장 LG 표(사진 ver.47)와
     구간이 1:1이 아니라(105군·95군 → 1그룹, 신규 없음) 반영하지 않습니다 (보스 11-27 지시 14).
   · RB는 단가표(보스 보기 · 엔진)에만 — 손님 화면·손님 데이터는 단가표를 불러오지 않습니다.
   ============================================================ */

/* ── zip → {이름: 바이트} ── */
async function 엑셀_풀기(바이트){
  const b = 바이트 instanceof Uint8Array ? 바이트 : new Uint8Array(바이트);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let e = -1;
  for(let i=b.length-22; i>=Math.max(0, b.length-65557); i--) if(dv.getUint32(i, true)===0x06054b50){ e = i; break; }
  if(e<0) throw new Error("엑셀(.xlsx) 파일이 아닙니다 (zip 끝 표시 없음)");
  const 개수 = dv.getUint16(e+10, true); let p = dv.getUint32(e+16, true);
  const 글 = new TextDecoder("utf-8"), 결과 = {};
  for(let k=0; k<개수; k++){
    if(dv.getUint32(p, true)!==0x02014b50) throw new Error("엑셀 목차가 깨졌습니다");
    const 방식 = dv.getUint16(p+10, true), 압축크기 = dv.getUint32(p+20, true);
    const 이름길이 = dv.getUint16(p+28, true), 덧길이 = dv.getUint16(p+30, true), 말길이 = dv.getUint16(p+32, true);
    const 머리 = dv.getUint32(p+42, true);
    const 이름 = 글.decode(b.subarray(p+46, p+46+이름길이));
    p += 46 + 이름길이 + 덧길이 + 말길이;
    if(!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(이름)) continue;
    const 시작 = 머리 + 30 + dv.getUint16(머리+26, true) + dv.getUint16(머리+28, true);
    const 날 = b.subarray(시작, 시작 + 압축크기);
    결과[이름] = 방식===0 ? 날 : 방식===8 ? await 엑셀_인플레이트(날) : (()=>{ throw new Error(`압축 방식 ${방식}은 못 읽습니다`); })();
  }
  return 결과;
}
async function 엑셀_인플레이트(날){
  if(typeof window==="undefined" && typeof require==="function") return new Uint8Array(require("zlib").inflateRawSync(날));
  const s = new Blob([날]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
const 엑셀_풀글 = t => t.replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(m,n)=>String.fromCharCode(+n)).replace(/&amp;/g,"&");
const 엑셀_열번호 = s => [...s].reduce((n,ch)=>n*26 + ch.charCodeAt(0) - 64, 0) - 1;

/* ── .xlsx 바이트 → {시트이름: 줄[][]} (값: 숫자 · 글자 · null) ── */
async function 엑셀격자(바이트){
  const 파일 = await 엑셀_풀기(바이트), 글 = new TextDecoder("utf-8");
  const 읽 = n => 파일[n] ? 글.decode(파일[n]) : "";
  const 공유 = [];
  for(const m of 읽("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g))
    공유.push(엑셀_풀글([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x=>x[1]).join("")));
  const 관계 = {};
  for(const m of 읽("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b[^>]*>/g)){
    const id = (m[0].match(/Id="([^"]+)"/)||[])[1], 대상 = (m[0].match(/Target="([^"]+)"/)||[])[1];
    if(id && 대상) 관계[id] = "xl/" + 대상.replace(/^\/?xl\//,"").replace(/^\//,"");
  }
  const 격자 = {};
  for(const m of 읽("xl/workbook.xml").matchAll(/<sheet\b[^>]*>/g)){
    const 이름 = 엑셀_풀글((m[0].match(/name="([^"]*)"/)||[])[1]||""), rid = (m[0].match(/r:id="([^"]+)"/)||[])[1];
    const xml = 읽(관계[rid]||""), 줄 = [];
    for(const c of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
      const 속 = c[1], 속안 = c[2]||"";
      const r = (속.match(/\br="([A-Z]+)(\d+)"/)||[]); if(!r[1]) continue;
      const t = (속.match(/\bt="([^"]+)"/)||[])[1], v = (속안.match(/<v>([\s\S]*?)<\/v>/)||[])[1];
      let 값 = null;
      if(t==="s" && v!=null) 값 = 공유[+v] ?? null;
      else if(t==="inlineStr") 값 = 엑셀_풀글([...속안.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x=>x[1]).join(""));
      else if(t==="str" || t==="e") 값 = v!=null ? 엑셀_풀글(v) : null;
      else if(t==="b") 값 = v==="1";
      else if(v!=null) 값 = isFinite(+v) ? +v : 엑셀_풀글(v);
      const i = +r[2]-1, j = 엑셀_열번호(r[1]);
      (줄[i] = 줄[i] || [])[j] = 값;
    }
    for(let i=0;i<줄.length;i++) 줄[i] = 줄[i] || [];
    격자[이름] = 줄;
  }
  return 격자;
}

/* ── 격자 → 읽은 표 {사업자, 통신사, 구역:[{이름, 열:[{채널,구간,유형,칸}], 줄:[{기종,원이름,값:[]}]}], 빈시트, 문제, 머리칸} ── */
const 엑셀_유형 = {"신규":"010신규","010신규":"010신규","MNP":"MNP","번호이동":"MNP","기변":"기변","기기변경":"기변"};
function 엑셀표읽기(격자){
  const 문제 = [], 빈시트 = [], 구역 = [], 머리칸 = [];
  const 숫자시트 = Object.entries(격자).filter(([n,줄])=>{
    const 있음 = 줄.some(r=>(r||[]).some(v=>typeof v==="number"));
    if(!있음) 빈시트.push(n);
    return 있음;
  });
  if(숫자시트.length!==1) 문제.push(숫자시트.length ? `숫자가 있는 시트가 ${숫자시트.length}개입니다 (견본은 본표 1개)` : "숫자가 있는 시트가 없습니다");
  const [시트, 줄] = 숫자시트[0] || ["", []];
  const 글 = v => (v==null ? "" : String(v)).trim();
  const 표시 = [];
  줄.forEach((r,i)=>{ const m = 글((r||[])[0]).match(/^(공통지원금|선택약정)\s*RB/); if(m) 표시.push({행:i, 이름:m[1]}); });
  if(!표시.length) 문제.push("「공통지원금 RB」 「선택약정 RB」 구역 표시를 못 찾았습니다");
  표시.forEach((t, k)=>{
    const 채널줄 = 줄[t.행+1]||[], 구간줄 = 줄[t.행+2]||[], 유형줄 = 줄[t.행+3]||[];
    머리칸.push({구역:t.이름, 행:t.행+1, 머리:[채널줄, 구간줄, 유형줄].map(r=>(r||[]).map(글))});
    if(글(채널줄[0])!=="모델명") 문제.push(`${t.이름} 구역 ${t.행+2}행 첫 칸이 「모델명」이 아닙니다`);
    const 끝열 = Math.max(채널줄.length, 구간줄.length, 유형줄.length);
    const 열 = []; let 채널 = "", 구간 = "";
    for(let j=1;j<끝열;j++){
      if(글(채널줄[j])) 채널 = 글(채널줄[j]);
      if(글(구간줄[j])) 구간 = 글(구간줄[j]).replace(/구간$/,"");
      const 유 = 엑셀_유형[글(유형줄[j])];
      if(!글(유형줄[j])) continue;
      if(!유){ 문제.push(`${t.이름} 구역 ${t.행+4}행 ${j+1}열 유형 「${글(유형줄[j])}」을 모릅니다`); continue; }
      열.push({채널, 구간, 유형:유, 칸:j});
    }
    const 끝행 = k+1<표시.length ? 표시[k+1].행 : 줄.length;
    const 줄들 = [];
    for(let i=t.행+4;i<끝행;i++){
      const r = 줄[i]||[], 원이름 = 글(r[0]);
      if(!원이름 || !열.some(c=>r[c.칸]!=null && 글(r[c.칸])!=="")) continue;
      const 값 = 열.map(c=>{ const v = r[c.칸]; return typeof v==="number" ? v : (isFinite(+글(v)) && 글(v)!=="" ? +글(v) : null); });
      줄들.push({원이름, 기종:원이름.replace(/\s*\[[^\]]*\]\s*$/,"").trim(), 값});
    }
    구역.push({이름:t.이름, 열, 줄:줄들});
  });
  const 채널들 = [...new Set(구역.flatMap(z=>z.열.map(c=>c.채널)))];
  const 통신사 = 채널들.every(c=>/^KT-/.test(c)) ? "KT" : 채널들.every(c=>/^SK-T\d$/.test(c)) ? "SK" : 채널들.every(c=>/^LG-/.test(c)) ? "LG" : null;
  if(!통신사) 문제.push(`채널 이름(${채널들.join(", ")||"없음"})으로 통신사를 못 정합니다`);
  const 사업자 = 통신사==="LG" ? (채널들.every(c=>c==="LG-A3") ? "ON_LG" : "LG_" + (채널들[0]||"").replace(/^LG-/,"")) : 통신사==="KT" ? "KT_" + (채널들[0]||"").replace(/^KT-/,"") : 통신사==="SK" ? "SK_통합" : null;
  return {시트, 사업자, 통신사, 채널:채널들, 구역, 빈시트, 문제, 머리칸};
}

/* 표 모양 — 기종 줄은 빼고 시트·구역·머리 글자만. 처음 본 모양인지 · 바뀌었는지 비교용 */
function 엑셀표모양(읽음){
  return JSON.stringify({시트:읽음.시트, 통신사:읽음.통신사, 구역:읽음.구역.map(z=>({이름:z.이름, 열:z.열.map(c=>`${c.채널}|${c.구간}|${c.유형}`)}))});
}

/* 엑셀 기종 이름 → 참셈 표의 기종 키 (띄어쓰기·대소문자만 다르면 같은 기종으로) */
function 엑셀_기종키(이름, 있는키들, 통신사){
  // 띄어쓰기·괄호·대소문자·GB/G·NEW 차이는 같은 기종. 표 키(「플립8-256」)는 스마트초이스 별칭(「갤럭시 Z 플립8」)으로도 맞춤 — 별칭에 용량이 없으면 256GB
  const 맞 = s => String(s||"").toUpperCase().replace(/[\s()\[\]]/g,"").replace(/GB/g,"G").replace(/5G(?=\d+G$)/,"");
  const 엑 = 맞(이름);
  // 「NEW」는 표 쪽 별칭에서만 뺌 (LG 「아이폰 17 (256G) NEW」) — 엑셀의 「(NEW)」는 다른 기종일 수 있음 (SK S26 256GB(NEW))
  const 별 = k => String((통신사 && typeof 공통기종==="function") ? 공통기종(통신사, k) : k).replace(/\s*NEW$/i,"");
  return 있는키들.find(k=>맞(k)===엑) || 있는키들.find(k=>맞(별(k))===엑) || 있는키들.find(k=>{ const a = 맞(별(k)); return !/\d+G$/.test(a) && 엑===a+"256G"; }) || 이름;
}

/* ── 읽은 표 → 참셈 단가표 (단가표넣기.js와 같은 머리 8칸 · 같은 틀) ──
   틀은 그 통신사 최신 표(단가표초안: RB 칸은 전부 null, 출고가·이통사지원금은 지난 값). 엑셀에 있는 칸만 채웁니다. */
function 엑셀로단가표(읽음, 오늘, 파일이름, 채널고름){   // 채널고름: 채널이 여럿인 한 표(KT 레드·실버)에서 쓸 채널 — 안 주면 예전 그대로(첫 채널 · LG는 T1)
  if(읽음.문제.length) return {반영:false, 이유:"표 모양을 못 알아봤습니다 — " + 읽음.문제.join(" / ")};
  if(읽음.사업자==="ON_LG") return {반영:false, 이유:"ON_LG(LG-A3) 표는 매장 LG 단가표(사진 ver.47)와 다른 표라 참셈에 넣지 않습니다 (보스 11-27) — 차이표만. 매장 LG 표 엑셀을 넣어 주십시오"};
  const 표 = 단가표초안(읽음.통신사, 오늘);
  if(!표) return {반영:false, 이유:`${읽음.통신사} 틀이 될 지난 표가 없습니다`};
  const v = 표.값, 구간들 = v.그룹.map(g=>g.코드), 열번호 = {"010신규":0, MNP:1, 기변:2};
  const 셈 = {채움:0, 빈칸:0, 새기종:[], 모르는구간:[], 겹침:[]};
  // 엑셀 구간 이름 → 참셈 표 구간 코드: 코드 그대로(120K · P) · 그룹 이름(「115그룹」 「1그룹」) · LG 군 이름(「115군」 「95군」 → 그 군이 든 그룹)
  const 공 = t => String(t||"").replace(/\s+/g,"");
  const 구간맞춤 = 라벨 => {
    if(구간들.includes(라벨)) return 라벨;
    const g = v.그룹.find(g=>공(g.이름)===공(라벨) || 공(g.이름)===공(라벨)+"그룹" || (g.군||[]).some(k=>공(k)===공(라벨)));
    return g ? g.코드 : null;
  };
  const 쓴값 = new Map();   // 엑셀 구간 둘이 참셈 한 칸에 겹치면(예: 105군·95군 → 1그룹) 높은 값 + 「구간 합침」 메모 (보스 11-27 지시 18-2)
  const 있는키 = v.RB.유통망 ? Object.keys(v.RB.유통망) : [...new Set(Object.values(v.RB).flatMap(방=>Object.values(방||{}).flatMap(g=>Object.keys(g||{}))))];
  // KT·LG 참셈 표는 공통·선택 한 표(유통망) — 공통지원금 구역을 씀 (LG 선택약정 구역 = 공통 − 선택약정 차감, 차감은 표의 「선택약정차감」으로 따로)
  const 구역들 = v.RB.유통망 ? 읽음.구역.filter(z=>z.이름==="공통지원금") : 읽음.구역;
  // 채널 열이 여럿인데 참셈 표에 채널 칸이 없으면(LG 오프라인 엑셀의 LG-T1·LG-T2) 기준 채널만 — LG는 T1 (보스 11-27: T1이 매장 사진과 전 칸 같은 폭, T2는 무관)
  const 쓸채널 = v.RB.유통망 && 읽음.채널.length>1 ? (채널고름 && 읽음.채널.includes(채널고름) ? 채널고름 : 읽음.채널.includes("LG-T1") ? "LG-T1" : 읽음.채널[0]) : null;
  셈.합침 = [];
  const 쓴기종 = new Map();   // 이번 변환에서 구역마다 쓴 기종 (입력 객체에 남기지 않음)
  for(const z of 구역들){
    for(const r of z.줄){
      let 기종 = 엑셀_기종키(r.기종, 있는키, 읽음.통신사);
      const 쓴 = 쓴기종.get(z) || new Set(); 쓴기종.set(z, 쓴);
      if(쓴.has(기종) && 기종!==r.기종) 기종 = r.기종;   // 엑셀 두 줄이 한 기종으로 겹치면 뒤 줄은 엑셀 이름 그대로 (덮어쓰지 않음)
      쓴.add(기종);
      if(!있는키.includes(기종) && !셈.새기종.includes(기종)) 셈.새기종.push(기종);
      z.열.forEach((c, j)=>{
        if(쓸채널 && c.채널!==쓸채널) return;
        const 코드 = 구간맞춤(c.구간);
        if(!코드){ if(!셈.모르는구간.includes(c.구간)) 셈.모르는구간.push(c.구간); return; }
        const 경로 = v.RB.유통망 ? ["유통망", 기종, 코드, 열번호[c.유형]] : [z.이름, 코드, 기종, c.채널, 열번호[c.유형]];
        const 키 = 경로.join("|");
        if(쓴값.has(키)){
          const 전 = 쓴값.get(키), 지 = r.값[j];
          if(전!==지){ const 높 = (전==null) ? 지 : (지==null) ? 전 : Math.max(전, 지); 셈.합침.push(`${기종} ${코드}그룹 ${c.유형}: ${전}·${지} → ${높}`); 쓴값.set(키, 높); 단가표칸쓰기(표, 경로, 높); }
          return;
        }
        쓴값.set(키, r.값[j]);
        단가표칸쓰기(표, 경로, r.값[j]);
        r.값[j]==null ? 셈.빈칸++ : 셈.채움++;
      });
    }
  }
  if(셈.모르는구간.length) return {반영:false, 이유:`처음 보는 구간 ${셈.모르는구간.join(", ")} — 표 모양이 바뀌었음`};
  if(!셈.채움) return {반영:false, 이유:"채운 칸이 0개입니다"};
  if(읽음.통신사==="KT"){
    const 공 = 읽음.구역.find(z=>z.이름==="공통지원금"), 선 = 읽음.구역.find(z=>z.이름==="선택약정");
    셈.KT공통선택같음 = !!(공 && 선 && JSON.stringify(공.줄.map(r=>r.값))===JSON.stringify(선.줄.map(r=>r.값)));
    if(!셈.KT공통선택같음) 표.메모 += " ⚠ 엑셀의 공통지원금·선택약정 RB가 서로 다릅니다 — 참셈 KT 표는 공통지원금 구역을 씀.";
  }
  표.출처 = `블랙문 BCRM 엑셀 ${파일이름||""} (${오늘})`.replace(/\s+\(/," (");
  표.메모 = `엑셀 넣기로 입력 (${오늘}). 틀은 ${표.지난표}. 엑셀에 없는 칸은 null(확인 필요). 출고가·이통사지원금은 지난 표 값.` + (셈.새기종.length?` 새 기종 ${셈.새기종.length}개.`:"") + (표.메모.includes("⚠")?표.메모.slice(표.메모.indexOf(" ⚠")):"");
  // 새 기종 출고가 — 스마트초이스 이름을 찾아 표에 별칭으로 붙임 → 엔진이 스마트초이스 출고가(공시일 표시)를 씀. 못 찾으면 「출고가 확인 필요」 (지시 20)
  셈.출고가 = {찾음:[], 못찾음:[]};
  if(셈.새기종.length && typeof 공시!=="undefined"){
    const 사 = {SK:"SKT", KT:"KT", LG:"LGU"}[읽음.통신사], 표값 = ((공시.공시지원금||{}).값||{})[사] || {};
    const 맞 = s => String(s||"").toUpperCase().replace(/[\s()\[\]]/g,"").replace(/GB/g,"G").replace(/TB/g,"T");
    const 이름들 = Object.keys(표값).filter(n=>!/NEW$/i.test(n.trim()));
    v.별칭 = v.별칭 || {};
    셈.새기종.forEach(m=>{
      const e = 맞(m);
      const n = 이름들.find(n=>맞(n)===e) || 이름들.find(n=>맞(n)===e+"256G") || 이름들.find(n=>!/\d+[GT]$/.test(맞(n)) && 맞(n)+"256G"===e);
      const 새판 = n && Object.keys(표값).find(x=>/NEW$/i.test(x.trim()) && 맞(x.replace(/\s*NEW$/i,""))===맞(n));
      if(새판){ 셈.출고가.못찾음.push(m); 셈.출고가.두판 = [...(셈.출고가.두판||[]), `${m}: 스마트초이스에 「${n}」·「${새판}」 두 판이 있어 고르지 않음`]; return; }
      if(n && 표값[n] && 표값[n].출고가){ v.별칭[m] = n; 셈.출고가.찾음.push(`${m} → ${n} ${표값[n].출고가.toLocaleString("ko-KR")}원`); }
      else 셈.출고가.못찾음.push(m);
    });
    if(셈.출고가.못찾음.length) 표.빈칸 = [...(표.빈칸||[]), ...셈.출고가.못찾음.map(m=>`${m} 출고가 확인 필요 (스마트초이스에서 못 찾았거나 두 판이 있음)`)];
    if(셈.출고가.찾음.length) 표.메모 += ` 새 기종 출고가는 스마트초이스 ${(공시.공시지원금||{}).취득일||""} 값(공시일 표시) ${셈.출고가.찾음.length}개 — 매일 자동 수집이 돌면 그 값으로.`;
  }
  if(셈.합침.length) 표.메모 += ` 구간 합침 ${셈.합침.length}칸(값이 다른 두 구간 → 높은 값): ${셈.합침.slice(0,5).join(" / ")}${셈.합침.length>5?" …":""}`;
  if(쓸채널) 표.메모 += ` 채널 ${쓸채널} 줄만 씀.`;
  표.자동수집 = "BCRM 엑셀";
  셈.정책조건 = !!정책조건_지금 && 정책조건_붙이기(표, 정책조건_지금, v.RB.유통망 ? (쓸채널 || 읽음.채널[0]) : null);   // 별도정책 추가·차감 (engine.js 정책조건)
  return {반영:true, 표, 셈};
}

if(typeof module!=="undefined") module.exports = {엑셀격자, 엑셀표읽기, 엑셀표모양, 엑셀로단가표, 엑셀_기종키};
