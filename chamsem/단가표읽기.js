"use strict";
/* ============================================================
   단가표 사진 읽기 — AI(Claude)가 사진을 읽어 표 칸으로 바꿉니다 (2026-11-27)
   ── 이 파일은 화면 코드가 없습니다. 브라우저(참셈 ⓪)와 node(tools/단가표읽기.js) 둘 다 씁니다.
      나중에 「PC 카톡 자동조작」을 붙여도 이 파일의 함수를 그대로 부르면 됩니다:
        틀 = 사진읽기_틀정보([LG표, KT표, SK표])         // 지금 쓰는 단가표들에서 구간·기종·채널 목록
        본문 = 사진읽기_요청(틀, {b64, 종류:"image/jpeg"})
        응답 = await 사진읽기_보내기(본문, {키, fetch})
        풀린 = 사진읽기_풀기(응답)                       // {결과, 사용량, 비용}
        적용 = 사진읽기_적용(초안, 풀린.결과, 지난표, {오늘})  // 초안 칸 채우기 + 헷갈리는 칸 표시
   ── 원칙
      · AI는 사진의 숫자를 「옮겨 적기」만 합니다. 못 읽은 칸은 null → 「확인 필요」. 추정 금지.
      · 날짜가 오늘이 아니거나 통신사를 모르면 자동으로 채우지 않습니다 (사람이 고름).
      · 저장은 여전히 사람: 원본 출처 + 「대조했습니다」 체크가 있어야 저장됩니다 (단가표넣기.js).
   ============================================================ */

const 사진읽기_설정 = {
  주소: "https://api.anthropic.com/v1/messages",
  모델: "claude-opus-5-5",          // 숫자를 정확히 옮겨야 하는 일이라 가장 정확한 기본 모델
  노력: "high",
  최대토큰: 32000,
  // 비용 계산용 (2026-11 기준 Claude Opus 5.5: 입력 100만 토큰당 4달러 · 출력 20달러)
  단가: {"claude-opus-5-5": {입력: 4, 출력: 20}, "claude-sonnet-5-5": {입력: 2, 출력: 10}, "claude-haiku-5-5": {입력: 0.1, 출력: 0.5}},
  환율: 1450                         // 원/달러 — 가정값. 화면 설정에서 바꿀 수 있음
};

/* 지금 쓰는 단가표들에서 AI에게 알려 줄 「틀」을 뽑습니다 — 금액은 넣지 않습니다(이름·구간만) */
function 사진읽기_틀정보(표들){
  const 틀 = {};
  (표들||[]).filter(Boolean).forEach(t=>{
    const v = t.값, c = v.carrier;
    const 기종 = v.RB.유통망 ? Object.keys(v.RB.유통망)
      : [...new Set(Object.values(v.RB).flatMap(방=>Object.values(방||{}).flatMap(g=>g?Object.keys(g):[])))];
    틀[c] = {
      구간: v.그룹.map(g=>({코드:g.코드, 이름:g.이름, 군:g.군||null, 요금제:g.요금제||null, 하한:g.하한})),
      열: v.열순서, 채널: Array.isArray(v.채널) ? v.채널 : null,
      개통방식: v.RB.유통망 ? null : Object.keys(v.RB),
      기종, 모델명: v.모델명 || null
    };
  });
  return 틀;
}

const 사진읽기_숫자칸 = {anyOf:[{type:"number"},{type:"null"}]};
const 사진읽기_틀 = {
  type:"object", additionalProperties:false,
  required:["단가표인가","통신사","날짜","개통방식","단위","표제목","행","못읽은것","메모"],
  properties:{
    단가표인가:{type:"boolean", description:"휴대폰 판매점 단가표(리베이트표) 사진이면 true"},
    통신사:{type:"string", enum:["SK","KT","LG","모름"]},
    날짜:{type:"string", description:"사진에 적힌 적용 날짜 YYYY-MM-DD. 안 적혀 있으면 빈 문자열"},
    개통방식:{type:"string", enum:["공통지원금","선택약정","구분없음","모름"], description:"표가 공시(공통)지원금용인지 선택약정용인지. 둘 다 같은 표면 구분없음"},
    단위:{type:"string", enum:["만원","원","모름"]},
    표제목:{type:"string"},
    행:{type:"array", items:{type:"object", additionalProperties:false, required:["기종","사진글자","칸"],
      properties:{
        기종:{type:"string", description:"아래 「기종 목록」의 이름 그대로. 목록에 없으면 빈 문자열"},
        사진글자:{type:"string", description:"사진에 적힌 기종 글자 그대로"},
        칸:{type:"array", items:{type:"object", additionalProperties:false, required:["구간","채널","신규","MNP","기변","흐림"],
          properties:{
            구간:{type:"string", description:"아래 「구간 코드」 중 하나"},
            채널:{type:"string", description:"SK만: 채널 이름(예: SK-T2). 나머지는 빈 문자열"},
            신규:사진읽기_숫자칸, MNP:사진읽기_숫자칸, 기변:사진읽기_숫자칸,
            흐림:{type:"array", items:{type:"string", enum:["신규","MNP","기변"]}, description:"글자가 흐리거나 가려져 확신이 없는 칸"}
          }}}
      }}},
    못읽은것:{type:"array", items:{type:"string"}, description:"읽지 못한 부분·이상한 점"},
    메모:{type:"string"}
  }
};

function 사진읽기_안내(틀){
  const 줄 = [];
  Object.entries(틀).forEach(([c, t])=>{
    줄.push(`■ ${c}`);
    줄.push(`  구간 코드: ` + t.구간.map(g=>`${g.코드}(${g.이름}${g.군?" · "+g.군.join("/"):""}${g.요금제?" · "+g.요금제.join("/"):""}${g.하한!=null?` · ${g.하한/10000}만원 이상`:""})`).join(" | "));
    if(t.채널) 줄.push(`  채널: ${t.채널.join(", ")}`);
    if(t.개통방식) 줄.push(`  개통방식별로 표가 따로 있음: ${t.개통방식.join(", ")}`);
    줄.push(`  기종 목록: ${t.기종.join(" | ")}`);
    if(t.모델명) 줄.push(`  모델명(사진에 모델명만 있을 때 참고): ` + Object.entries(t.모델명).map(([k,m])=>`${k}=${m}`).join(", "));
  });
  return 줄.join("\n");
}

/* Messages API 요청 본문 — 이미지 1장 */
function 사진읽기_요청(틀, 이미지, 옵션){
  옵션 = 옵션 || {};
  const 시스템 = [
    "당신은 한국 휴대폰 판매점의 「단가표(리베이트표)」 사진을 표 데이터로 옮겨 적는 사람입니다.",
    "규칙:",
    "1. 사진에 적힌 숫자를 그대로 옮깁니다. 계산하거나 추정하지 않습니다. 단위를 바꾸지 않습니다.",
    "2. 읽을 수 없거나 가려진 칸은 null로 두고, 흐리거나 확신이 없는 칸은 「흐림」에 넣습니다. 0으로 채우지 않습니다.",
    "3. 칸이 비어 있거나 '-'이면 null입니다.",
    "4. 기종은 아래 「기종 목록」의 이름으로 맞춥니다. 확실히 같은 폰일 때만 맞추고, 목록에 없으면 기종은 빈 문자열, 사진글자에 그대로 적습니다.",
    "5. 구간(요금제 그룹)은 아래 「구간 코드」로 맞춥니다. 표 머리글의 군·요금제·금액으로 판단합니다. 맞출 수 없으면 그 칸은 넣지 말고 못읽은것에 적습니다.",
    "6. 유형은 010신규(신규) · 번호이동(MNP) · 기기변경(기변) 세 칸입니다.",
    "7. 단가표가 아니면 단가표인가=false, 행은 빈 배열.",
    "8. 날짜는 사진에 적힌 적용일(예: '11/27 13시 이후')을 YYYY-MM-DD로. 연도가 없으면 " + (옵션.올해||"올해") + "년으로 봅니다.",
    "",
    "지금 쓰는 표의 틀:",
    사진읽기_안내(틀)
  ].join("\n");
  return 사진읽기_본문(시스템, 사진읽기_틀, 이미지, "이 단가표 사진을 위 규칙대로 옮겨 적어 주십시오.", 옵션);
}

/* 사진 1장 + 안내 + JSON 틀 → Messages API 본문 (단가표·요금화면 공용) */
function 사진읽기_본문(시스템, 스키마, 이미지, 글, 옵션){
  옵션 = 옵션 || {};
  return {
    model: 옵션.모델 || 사진읽기_설정.모델,
    max_tokens: 옵션.최대토큰 || 사진읽기_설정.최대토큰,
    output_config: {effort: 옵션.노력 || 사진읽기_설정.노력, format: {type:"json_schema", schema: 스키마}},
    fallbacks: "default",
    system: 시스템,
    messages: [{role:"user", content:[
      {type:"image", source:{type:"base64", media_type:이미지.종류 || "image/jpeg", data:이미지.b64}},
      {type:"text", text: 글 + (이미지.파일이름 ? ` (파일 이름: ${이미지.파일이름})` : "")}
    ]}]
  };
}

/* 보내기 — fetch를 넘겨받습니다(브라우저·node 공용). 키는 부르는 쪽이 보관합니다 */
async function 사진읽기_보내기(본문, 옵션){
  const f = 옵션.fetch || (typeof fetch!=="undefined" ? fetch : null);
  if(!f) throw new Error("fetch가 없습니다");
  const 머리 = {"content-type":"application/json", "anthropic-version":"2026-10-21",
    "anthropic-beta":"server-side-fallback-2026-07-01"};
  if(옵션.키) 머리["x-api-key"] = 옵션.키;
  if(옵션.브라우저) 머리["anthropic-dangerous-direct-browser-access"] = "true";
  const r = await f(옵션.주소 || 사진읽기_설정.주소, {method:"POST", headers:머리, body:JSON.stringify(본문)});
  const j = await r.json().catch(()=>null);
  if(!r.ok){
    const 말 = j && j.error ? `${j.error.type}: ${j.error.message}` : `HTTP ${r.status}`;
    const e = new Error(r.status===401 ? "AI 키가 맞지 않습니다 (" + 말 + ")" : r.status===429 ? "잠시 뒤 다시 — 요청이 많습니다 (" + 말 + ")" : "AI 읽기 실패: " + 말);
    e.상태 = r.status; throw e;
  }
  return j;
}

/* 응답 풀기 — 결과 JSON · 사용 토큰 · 비용(달러·원) */
function 사진읽기_풀기(응답, 옵션){
  옵션 = 옵션 || {};
  const 사용 = 응답.usage || {};
  const 모델 = 응답.model || 사진읽기_설정.모델;
  const 단 = 사진읽기_설정.단가[모델] || 사진읽기_설정.단가[사진읽기_설정.모델];
  const 입력 = (사용.input_tokens||0) + (사용.cache_creation_input_tokens||0) + (사용.cache_read_input_tokens||0);
  const 달러 = (입력*단.입력 + (사용.output_tokens||0)*단.출력) / 1e6;
  const 비용 = {입력토큰:입력, 출력토큰:사용.output_tokens||0, 달러, 원:Math.round(달러*(옵션.환율||사진읽기_설정.환율)), 모델};
  if(응답.stop_reason==="refusal") return {결과:null, 비용, 문제:"AI가 이 사진을 거절했습니다"};
  if(응답.stop_reason==="max_tokens") return {결과:null, 비용, 문제:"표가 너무 커서 다 못 옮겼습니다 — 사진을 위아래로 나눠 다시 넣어 주십시오"};
  const 글 = (응답.content||[]).filter(b=>b.type==="text").map(b=>b.text).join("");
  let 결과 = null;
  try{ 결과 = JSON.parse(글); }catch(e){ return {결과:null, 비용, 문제:"AI 답을 표로 못 바꿨습니다"}; }
  return {결과, 비용, 문제:null};
}

/* 칸 읽기·쓰기 — 단가표넣기.js와 같은 경로 규칙이지만, 이 파일만 따로 써도 되도록 따로 둡니다 */
function 사진읽기_칸읽기(표, 경로){ let o = 표.값.RB; for(const k of 경로){ if(o==null) return undefined; o = o[k]; } return o; }
function 사진읽기_칸쓰기(표, 경로, 값){
  let o = 표.값.RB;
  for(let i=0;i<경로.length-1;i++){ const k = 경로[i]; if(o[k]==null) o[k] = (i===경로.length-2) ? [null,null,null] : {}; o = o[k]; }
  o[경로[경로.length-1]] = 값;
}

/* 읽은 결과를 초안에 채웁니다.
   표시(칸 색): 흐림(AI가 확신 없음) · 큰변화(지난 표와 20만 원 이상 차이) · 이상(음수·150만 초과·0.5 단위 아님) · 새칸(지난 표에 없던 칸) · 새기종
   반환: {채운, 건너뜀:[이유], 표시:{경로문자열:[표시…]}, 경고:[…], 막힘:이유|null} */
function 사진읽기_적용(초안, 결과, 지난, 옵션){
  옵션 = 옵션 || {};
  const 경고 = [], 건너뜀 = [], 표시 = {};
  if(!결과 || !결과.단가표인가) return {채운:0, 건너뜀, 표시, 경고, 막힘:"단가표 사진이 아닌 것 같습니다"};
  const v = 초안.값;
  if(결과.통신사!==v.carrier) return {채운:0, 건너뜀, 표시, 경고, 막힘:`사진은 ${결과.통신사} 표인데 지금 편집 중인 표는 ${v.carrier}입니다`};
  if(!옵션.날짜무시){
    if(!결과.날짜) return {채운:0, 건너뜀, 표시, 경고, 막힘:"사진에서 날짜를 못 찾았습니다 — 오늘 표가 맞는지 확인하고 「날짜 확인함」으로 채우십시오"};
    if(결과.날짜!==옵션.오늘) return {채운:0, 건너뜀, 표시, 경고, 막힘:`사진 날짜 ${결과.날짜} — 오늘(${옵션.오늘}) 표가 아닙니다`};
  }
  const 유통망 = !!v.RB.유통망;
  let 방식 = null;
  if(!유통망){
    방식 = ["공통지원금","선택약정"].includes(결과.개통방식) ? 결과.개통방식 : 옵션.기본방식;
    if(!["공통지원금","선택약정"].includes(결과.개통방식)) 경고.push(`개통방식을 사진에서 못 정해 「${방식}」 표에 넣었습니다 — 확인하십시오`);
    if(!v.RB[방식]) return {채운:0, 건너뜀, 표시, 경고, 막힘:`${방식} 표가 없습니다`};
  }
  let 곱 = 1;
  if(결과.단위==="원") { 곱 = 1/10000; 경고.push("사진 단위가 「원」이라 만원으로 바꿔 넣었습니다"); }
  const 구간들 = v.그룹.map(g=>g.코드), 채널들 = Array.isArray(v.채널) ? v.채널 : [];
  const 알기종 = new Set(유통망 ? Object.keys(v.RB.유통망) : Object.values(v.RB).flatMap(방=>Object.values(방||{}).flatMap(g=>g?Object.keys(g):[])));
  let 채운 = 0;
  (결과.행||[]).forEach(행=>{
    let 기종 = 행.기종;
    if(!기종 || !알기종.has(기종)){
      if(!옵션.새기종허용 || !행.사진글자){ 건너뜀.push(`표에 없는 기종: ${행.사진글자||행.기종||"?"}`); return; }
      기종 = 행.사진글자.trim(); 경고.push(`새 기종 「${기종}」 줄을 만들었습니다 — 출고가·별칭이 없어 계산은 확인 필요로 멈춥니다`);
    }
    (행.칸||[]).forEach(칸=>{
      if(!구간들.includes(칸.구간)){ 건너뜀.push(`${기종}: 모르는 구간 「${칸.구간}」`); return; }
      if(!유통망 && !채널들.includes(칸.채널)){ 건너뜀.push(`${기종} ${칸.구간}: 모르는 채널 「${칸.채널}」`); return; }
      ["신규","MNP","기변"].forEach((유,i)=>{
        let 값 = 칸[유];
        if(값==null) return;                                   // 못 읽은 칸은 비워 둠 → 확인 필요
        값 = Math.round(값*곱*100)/100;
        const 경로 = 유통망 ? ["유통망",기종,칸.구간,i] : [방식,칸.구간,기종,칸.채널,i];
        사진읽기_칸쓰기(초안, 경로, 값);
        채운++;
        const 지 = 지난 ? 사진읽기_칸읽기(지난, 경로) : undefined;
        const 표 = [];
        if((칸.흐림||[]).includes(유)) 표.push("흐림");
        if(지==null) 표.push(알기종.has(기종) ? "새칸" : "새기종");
        else if(Math.abs(값-지) >= 20) 표.push("큰변화");
        if(값<0 || 값>150 || Math.round(값*2)!==값*2) 표.push("이상");
        if(표.length) 표시[JSON.stringify(경로)] = 표;
      });
    });
  });
  (결과.못읽은것||[]).forEach(x=>경고.push("AI: " + x));
  return {채운, 건너뜀, 표시, 경고, 막힘:null, 방식};
}

/* 한 번에: 사진 1장 → 결과·비용 */
async function 사진읽기(이미지, 틀, 옵션){
  const 본문 = 사진읽기_요청(틀, 이미지, 옵션);
  const 응답 = await 사진읽기_보내기(본문, 옵션);
  return 사진읽기_풀기(응답, 옵션);
}

if(typeof module!=="undefined" && module.exports)
  module.exports = {사진읽기_설정, 사진읽기_틀정보, 사진읽기_요청, 사진읽기_본문, 사진읽기_보내기, 사진읽기_풀기, 사진읽기_적용, 사진읽기};
