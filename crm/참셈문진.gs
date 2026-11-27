/* 참셈문진.gs — 자동 생성 (tools/build_munjin.js). 고치지 말고 참셈 저장소의 부품을 고친 뒤 다시 만드십시오.
   들어 있는 것: 단가표읽기.js(사진 읽기 공용) · 문진.js · 문진읽기.js · 참셈문진_서버.js(셀프 문진) · 참셈공개정보_서버.js(공개 정보 보관) */

// ===== chamsem/단가표읽기.js =====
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

// ===== chamsem/문진.js =====
/* ============================================================
   셀프 문진 — 핵심 부품 (화면 코드 없음)
   손님 폰 화면(문진.html) · CRM 서버(참셈문진.gs) · 상담사 화면(문진불러오기.js)이 같이 씁니다.

   ★ 문진 사전(문진_사전)이 정본입니다. 질문 화면 · 정확도 게이지 · 사진 채우기 대상 · 상담사 문진 탭의 칸 연결 ·
     꼭 채울 칸 · CRM 「문진표」 열이 전부 사전에서 만들어집니다. 질문을 바꾸려면 사전만 고치고 판(번호)을 올립니다.
   답 하나의 모양: {값, 상태:"답"|"모름", 출처:"손님"|"사진"}
     · 답이 없으면 그 키가 아예 없습니다 = 「빈칸」. 「모름」과 구분해서 저장합니다.
     · 주민번호·카드·계좌·신분증은 묻지도, 받지도, 저장하지도 않습니다.
   정확도: 채운 칸의 가중치 합(0~100). 결정론 — AI가 만들지 않습니다.
   ============================================================ */

const 문진_통신사 = [{값:"SK", 말:"SK텔레콤"}, {값:"KT", 말:"KT"}, {값:"LG", 말:"LG U+"}, {값:"알뜰", 말:"알뜰폰"}];
const 문진_결합 = {
  SK:[{값:"SK_요즘가족", 말:"요즘가족 결합 (가족·인터넷)"}],
  KT:[{값:"KT_총액결합", 말:"총액결합 (인터넷과 묶음)"}, {값:"KT_프리미엄가족결합", 말:"프리미엄 가족결합"}],
  LG:[{값:"LG_투게더", 말:"U+투게더 결합"}, {값:"LG_참쉬운", 말:"참쉬운 가족결합"}],
  알뜰:[]
};
// 데이터 사용량 — 손님은 대략만 고릅니다. 값은 「이 정도 이상 쓴다」는 기준 GB (상담사가 확인)
const 문진_데이터 = [
  {값:3, 말:"거의 안 써요", 설명:"와이파이 위주 · 3GB 안쪽"},
  {값:10, 말:"보통이에요", 설명:"출퇴근 때 영상 조금 · 10GB 안쪽"},
  {값:30, 말:"많이 써요", 설명:"밖에서 영상 자주 · 30GB 안쪽"},
  {값:100, 말:"아주 많이 써요", 설명:"무제한이 필요해요"}
];
const 문진_폰상태 = [
  {값:"A-", 말:"기스 거의 없음"}, {값:"B+", 말:"작은 기스·찍힘 2~3개"}, {값:"B", 말:"그 이하 · 잘 작동"}, {값:"액파", 말:"화면 깨짐"}
];


/* ── 문진 사전 (판 2 · 2026-11-27) ──
   이름: 고유 이름(답 키). 「사람.{i}.」로 시작하면 가족 한 명마다 하나씩 생깁니다.
   문구·설명: 손님에게 보이는 말 · 답형식: 화면 종류 · 참셈칸: 상담사 문진 탭의 칸(id 또는 data-m) — 첫 칸이 색 표시 칸
   필수: 진단 전에 꼭 채울 칸 · 가중치: 정확도 몫(가족 칸은 「사람몫」 50점을 가족 수로 나눈 뒤 비율)
   사진: 요금화면 사진으로 채울 수 있음 · 모름: 「모름」 버튼 · 질문: false면 화면에 안 나오는 칸(사진에서만 채움)
   짧게: CRM 열·상담사 화면에 쓰는 짧은 이름 */
const 문진_사전 = {
  판: 2,
  사람몫: 50,
  항목: [
    {이름:"이름", 짧게:"성함", 문구:"성함이 어떻게 되세요?", 설명:"상담사가 불러 드릴 때 씁니다", 답형식:"글", 참셈칸:["고객명"], 필수:true, 가중치:0, 사진:false, 모름:false},
    {이름:"연락처", 짧게:"연락처", 문구:"휴대폰 번호를 알려 주세요", 설명:"상담 결과를 이 번호로 알려 드려요", 답형식:"전화", 참셈칸:["고객연락처"], 필수:true, 가중치:0, 사진:false, 모름:false},
    {이름:"통신사", 짧게:"통신사", 문구:"지금 어느 통신사 쓰세요?", 답형식:"고르기", 선택지:"통신사", 참셈칸:["carrier"], 필수:true, 가중치:10, 사진:true, 모름:true},
    {이름:"사진", 짧게:"사진", 문구:"사진 한 장이면 대부분 채워져요", 설명:"통신사 앱의 요금 화면이나 고지서를 캡처해서 올려 주세요", 답형식:"사진", 참셈칸:[], 필수:false, 가중치:0, 사진:false, 모름:false},
    {이름:"인원", 짧게:"인원", 문구:"휴대폰을 몇 명이 같이 쓰세요?", 설명:"가족끼리 묶어서 내는 휴대폰 수", 답형식:"고르기", 선택지:"인원", 참셈칸:["people"], 필수:false, 가중치:10, 사진:true, 모름:true},
    {이름:"사람.{i}.요금제", 짧게:"요금제", 문구:"요금제가 뭐예요?", 설명:"이름을 고르거나, 한 달 요금(할인 전)을 적어 주세요", 답형식:"요금제", 참셈칸:["사람.{i}.요금제정가"], 필수:true, 가중치:{사람몫:.40}, 사진:true, 모름:true},
    {이름:"사람.{i}.데이터", 짧게:"데이터", 문구:"데이터는 얼마나 쓰세요?", 답형식:"고르기", 선택지:"데이터", 참셈칸:["사람.{i}.월데이터GB"], 필수:false, 가중치:{사람몫:.25}, 사진:true, 모름:true},
    {이름:"사람.{i}.선약", 짧게:"선약", 문구:"「선택약정 25% 할인」 받고 계세요?", 설명:"요금에서 매달 25%를 빼 주는 약정이에요", 답형식:"고르기", 선택지:"예아니오", 참셈칸:["사람.{i}.선약"], 필수:true, 가중치:{사람몫:.20}, 사진:true, 모름:true},
    {이름:"사람.{i}.할부", 짧게:"할부", 문구:"폰 할부금이 남았나요?", 설명:"폰 값을 나눠서 내고 계신지", 답형식:"할부", 참셈칸:["사람.{i}.월할부금","사람.{i}.할부잔액"], 필수:true, 가중치:{사람몫:.15}, 사진:true, 모름:true},
    {이름:"사람.{i}.약정", 짧게:"약정 남은 기간", 문구:"", 답형식:"약정", 질문:false, 참셈칸:["사람.{i}.선약경과월"], 필수:false, 가중치:0, 사진:true, 모름:false},
    {이름:"결합", 짧게:"결합", 문구:"가족이나 인터넷과 묶어서 할인 받으세요?", 답형식:"결합", 선택지:"결합", 참셈칸:["bundle"], 필수:true, 가중치:10, 사진:true, 모름:true},
    {이름:"인터넷", 짧게:"인터넷", 문구:"집 인터넷 쓰세요?", 설명:"한 달 요금을 아시면 적어 주세요", 답형식:"인터넷", 참셈칸:["netOn","netFee"], 필수:true, 가중치:8, 사진:true, 모름:true},
    {이름:"희망폰", 짧게:"바꿀 폰", 문구:"폰도 바꾸고 싶으세요?", 답형식:"희망폰", 참셈칸:["want"], 필수:false, 가중치:7, 사진:false, 모름:true},
    {이름:"지금폰", 짧게:"지금 폰", 문구:"지금 쓰는 폰은 뭐예요?", 설명:"바꾸실 때 참고 금액을 알려 드려요", 답형식:"지금폰", 참셈칸:["사람.0.지금폰","사람.0.폰상태"], 필수:false, 가중치:5, 사진:false, 모름:true},
    {이름:"확인", 짧게:"확인", 문구:"다 됐어요!", 답형식:"확인", 참셈칸:[], 필수:false, 가중치:0, 사진:false, 모름:false}
  ],
  // 일부러 묻지 않는 상담사 칸 — 이유와 함께 적어 둡니다 (양방향 검사가 이 목록도 봅니다)
  상담사만: [
    {칸:"사람.{i>0}.지금폰", 이유:"중고 참고 금액은 본인 폰만 셉니다 (엔진이 첫 사람 폰만 씀) — 가족 폰은 상담사가 필요할 때만"},
    {칸:"사람.{i>0}.폰상태", 이유:"위와 같음"}
  ]
};
// 상담사만 칸을 실제 칸 이름으로 (가족 1~5)
function 문진_상담사만칸(){
  const out = [];
  (문진_사전.상담사만||[]).forEach(x=>{ for(let i=1;i<6;i++) out.push(x.칸.replace("{i>0}", i)); });
  return out;
}
// 이 판에서 읽을 수 있는 문진 판 — 예전 판도 계속 읽힙니다 (v1 → 키가 같아 그대로 올림)
const 문진_판 = "참셈 문진 v" + 문진_사전.판;
const 문진_읽는판 = ["참셈 문진 v1", "참셈 문진 v2"];
const 문진_선택지 = {
  통신사: 문진_통신사,
  인원: [1,2,3,4,5,6].map(x=>({값:x, 말:x===1?"저 혼자":`${x}명`})),
  데이터: 문진_데이터,
  예아니오: [{값:true, 말:"네, 받아요"}, {값:false, 말:"아니요"}],
  결합: null   // 통신사마다 다름 → 문진_결합
};

/* 새 문진 · 예전 판 올리기 */
function 문진_새로(세션){
  return {판:문진_판, 세션:세션||null, 시작:null, 동의:{개인정보:false, 혜택:null, 시각:null}, 답:{}, 사진:[], 다름:[]};
}
function 문진_올리기(문){
  if(!문 || !문진_읽는판.includes(문.판)) return null;
  const 새 = JSON.parse(JSON.stringify(문));
  // v1 → v2: 답 키·모양이 같습니다. 판만 올리고 예전 판을 적어 둡니다.
  if(새.판!==문진_판){ 새.원래판 = 새.판; 새.판 = 문진_판; }
  새.사진 = 새.사진 || []; 새.다름 = 새.다름 || [];
  return 새;
}
function 문진_인원(문){ const a = 문.답["인원"]; return a && a.상태==="답" ? Math.max(1, Math.min(6, +a.값||1)) : 1; }
function 문진_사람이름(i){ return i===0 ? "본인" : `가족 ${i+1}`; }

/* 사전을 가족 수만큼 펼칩니다: 「사람.{i}.」 항목 → 사람마다 하나 */
function 문진_펼친사전(문){
  const n = 문 ? 문진_인원(문) : 1, 사람몫 = 문진_사전.사람몫 / n, out = [];
  const 바꿈 = (x, i) => typeof x==="string" ? x.replace("{i}", i) : x;
  // 이어진 「사람.{i}.」 항목 묶음은 사람 한 명씩 차례로 (본인 요금제·데이터·선약·할부 → 가족 2 …)
  const 항목 = 문진_사전.항목;
  for(let k=0;k<항목.length;){
    const h = 항목[k];
    if(!h.이름.includes("{i}")){ out.push({...h, 무게: typeof h.가중치==="number" ? h.가중치 : 0}); k++; continue; }
    let 끝 = k; while(끝<항목.length && 항목[끝].이름.includes("{i}")) 끝++;
    for(let i=0;i<n;i++) 항목.slice(k, 끝).forEach(x=>out.push({...x, 이름:바꿈(x.이름, i), 참셈칸:x.참셈칸.map(c=>바꿈(c, i)), 사람:i,
      무게: x.가중치 && x.가중치.사람몫 ? 사람몫*x.가중치.사람몫 : 0}));
    k = 끝;
  }
  // 「사람.0.」 고정 참셈칸(지금폰)은 그대로
  return out;
}
function 문진_사전항목(문, 이름){ return 문진_펼친사전(문).find(h=>h.이름===이름) || null; }

/* ── 화면 순서 — 사전 순서 그대로, 한 화면에 질문 하나 ── */
function 문진_질문목록(문){
  const n = 문진_인원(문), 사 = (문.답["통신사"]||{}).값;
  return 문진_펼친사전(문).filter(h=>h.질문!==false).map(h=>{
    const 누 = (h.사람!=null && n>1) ? `${문진_사람이름(h.사람)} — ` : "";
    const 선택지 = h.선택지==="결합" ? (문진_결합[사]||[]) : h.선택지 ? 문진_선택지[h.선택지] : undefined;
    return {키:h.이름, 종류:h.답형식, 제목:누 + h.문구, 설명:h.설명, 선택지, 모름:h.모름, 필수:h.필수, 사람:h.사람, 통신사:h.답형식==="요금제" ? 사 : undefined};
  });
}

/* ── 정확도 — 사전의 가중치 (합 100) ── */
function 문진_무게(문){ const 무 = {}; 문진_펼친사전(문).forEach(h=>{ if(h.무게) 무[h.이름] = h.무게; }); return 무; }
// 칸 하나가 얼마나 채워졌나 (0~1) — 「모름」은 0, 「있음」인데 금액 모름은 반
function 문진_채움(문, 키){
  const a = 문.답[키];
  if(!a || a.상태!=="답") return 0;
  const v = a.값;
  if(/\.요금제$/.test(키)) return v && (v.정가!=null) ? 1 : (v && v.이름 ? .5 : 0);
  if(/\.할부$/.test(키) || 키==="인터넷") return !v ? 0 : !v.있음 ? 1 : (v.월!=null ? 1 : .5);
  if(키==="결합") return !v ? 0 : !v.있음 ? 1 : (v.이름 ? 1 : .5);
  if(키==="희망폰") return !v ? 0 : !v.바꿈 ? 1 : (v.기종 ? 1 : .5);
  if(키==="지금폰") return !v ? 0 : (v.기종 ? (v.상태 ? 1 : .7) : .3);
  return 1;
}
function 문진_사진칸(문, 키){ const h = 문진_사전항목(문, 키); return !!(h && h.사진); }
function 문진_정확도(문){
  let 채 = 0, 사진더 = 0;
  문진_펼친사전(문).forEach(h=>{
    if(!h.무게) return;
    const f = 문진_채움(문, h.이름);
    채 += h.무게*f;
    if(h.사진) 사진더 += h.무게*(1-f);
  });
  return {정확도:Math.round(채), 사진으로최대:Math.round(사진더)};
}

/* ── 답 넣기 ── */
function 문진_답(문, 키, 값, 출처){ 문.답[키] = {값, 상태:"답", 출처:출처||"손님"}; }
function 문진_모름(문, 키){ 문.답[키] = {값:null, 상태:"모름", 출처:"손님"}; }
function 문진_지우기(문, 키){ delete 문.답[키]; }

/* ── 제출 전 검사·다듬기 (서버도 같은 함수로 거릅니다) ── */
function 문진_검사(문){
  const 문제 = [];
  if(!문 || !문진_읽는판.includes(문.판)) return {된다:false, 문제:["문진 형식이 아닙니다"]};
  if(!문.동의 || 문.동의.개인정보!==true) 문제.push("개인정보 수집·이용 동의가 필요합니다");
  const 이 = (문.답["이름"]||{}).값, 번 = (문.답["연락처"]||{}).값;
  if(!이 || !String(이).trim()) 문제.push("성함을 적어 주세요");
  if(!번 || !/^01[016789]-?\d{3,4}-?\d{4}$/.test(String(번).replace(/\s/g,""))) 문제.push("휴대폰 번호를 010-1234-5678 처럼 적어 주세요");
  return {된다:문제.length===0, 문제};
}
// 사전에 있는 이름·모양만 남깁니다 (서버에서 손님이 보낸 것을 그대로 믿지 않음). 예전 판은 올려서 다듬습니다.
const 문진_다듬는법 = {
  글: (v, 도) => 도.글(v, 20), 전화: (v, 도) => 도.글(v, 20),
  고르기: (v, 도, h) => h.선택지==="통신사" ? (["SK","KT","LG","알뜰"].includes(v) ? v : null)
                    : h.선택지==="인원" ? Math.max(1, Math.min(6, 도.수(v)||1))
                    : h.선택지==="예아니오" ? (v===true ? true : v===false ? false : null) : 도.수(v),
  요금제: (v, 도) => v ? {이름:도.글(v.이름, 60), 정가:도.수(v.정가)} : null,
  할부: (v, 도) => v ? {있음:!!v.있음, 월: v.있음 ? 도.수(v.월) : null, 잔액: v.있음 ? 도.수(v.잔액) : null, 남은개월: v.있음 ? 도.수(v.남은개월) : null} : null,
  약정: (v, 도) => v ? {약정개월:도.수(v.약정개월), 남은개월:도.수(v.남은개월)} : null,
  결합: v => v ? {있음:!!v.있음, 이름: v.있음 && v.이름 && /^(SK|KT|LG)_[가-힣]+$/.test(v.이름) ? v.이름 : null} : null,
  인터넷: (v, 도) => v ? {있음:!!v.있음, 월: v.있음 ? 도.수(v.월) : null} : null,
  희망폰: (v, 도) => v ? {바꿈:!!v.바꿈, 기종: v.바꿈 ? 도.글(v.기종, 40) : null} : null,
  지금폰: (v, 도) => v ? {기종:도.글(v.기종, 40), 상태: ["A-","B+","B","액파"].includes(v.상태) ? v.상태 : null} : null
};
function 문진_다듬기(원){
  const 도 = {글:(x, n) => x==null ? null : String(x).replace(/[<>]/g,"").slice(0, n||60),
             수:x => (x===null || x==="" || x===undefined || !isFinite(+x)) ? null : Math.round(+x)};
  const 문 = 문진_올리기(원) || {판:문진_판, 답:{}, 동의:{}};
  const 새 = 문진_새로(도.글(문.세션, 40));
  if(문.원래판) 새.원래판 = 도.글(문.원래판, 20);
  새.시작 = 도.글(문.시작, 30);
  새.동의 = {개인정보:문.동의 && 문.동의.개인정보===true, 혜택: 문.동의 && 문.동의.혜택===true ? true : 문.동의 && 문.동의.혜택===false ? false : null, 시각:도.글(문.동의 && 문.동의.시각, 30)};
  // 가족 6명까지 펼친 사전으로 이름을 확인합니다
  const 사전 = 문진_펼친사전({답:{인원:{값:6, 상태:"답"}}});
  Object.entries(문.답||{}).forEach(([k,a])=>{
    const h = 사전.find(x=>x.이름===k);
    if(!h || ["사진","확인"].includes(h.답형식)) return;
    if(!a || !["답","모름"].includes(a.상태)) return;
    const 출처 = a.출처==="사진" ? "사진" : "손님";
    if(a.상태==="모름"){ if(h.모름) 새.답[k] = {값:null, 상태:"모름", 출처}; return; }
    const 값 = (문진_다듬는법[h.답형식] || (()=>null))(a.값, 도, h);
    if(값===null || 값===undefined) return;
    새.답[k] = {값, 상태:"답", 출처};
  });
  새.사진 = (문.사진||[]).slice(0, 10).map(p=>({시각:도.글(p.시각,30), 채운:(p.채운||[]).slice(0,40).map(x=>도.글(x,30)), 문제:도.글(p.문제,80)}));
  새.다름 = (문.다름||[]).slice(0, 40).map(d=>({키:도.글(d.키,30), 손님:도.글(JSON.stringify(d.손님),120), 사진:도.글(JSON.stringify(d.사진),120)}));
  return 새;
}

/* ── CRM 열 — 사전 항목마다 한 칸 (짧은 이름 → 답 글) ── */
function 문진_보이기(h, a){
  if(!a) return "빈칸";
  if(a.상태==="모름") return "모름";
  const v = a.값, 원 = n => n==null ? "" : Number(n).toLocaleString("ko-KR")+"원";
  const 사진 = a.출처==="사진" ? " (사진)" : "";
  let 글;
  if(h.답형식==="고르기"){ const 목 = 문진_선택지[h.선택지]||[]; const c = 목.find(x=>JSON.stringify(x.값)===JSON.stringify(v)); 글 = c ? c.말 : String(v); }
  else if(h.답형식==="요금제") 글 = [v.이름, v.정가!=null ? 원(v.정가) : ""].filter(Boolean).join(" ");
  else if(h.답형식==="할부") 글 = !v.있음 ? "없음" : "남음" + (v.월!=null ? ` 월 ${원(v.월)}` : "");
  else if(h.답형식==="약정") 글 = v.남은개월!=null ? `${v.남은개월}개월 남음` : "";
  else if(h.답형식==="결합") 글 = !v.있음 ? "없음" : (v.이름 || "있음(이름 모름)");
  else if(h.답형식==="인터넷") 글 = !v.있음 ? "없음" : "있음" + (v.월!=null ? ` ${원(v.월)}` : "");
  else if(h.답형식==="희망폰") 글 = !v.바꿈 ? "안 바꿈" : (v.기종 || "바꾸고 싶음");
  else if(h.답형식==="지금폰") 글 = [v.기종, v.상태].filter(Boolean).join(" ");
  else 글 = String(v);
  return 글 + 사진;
}
function 문진_열(문){
  return 문진_펼친사전(문).filter(h=>!["사진","확인"].includes(h.답형식)).map(h=>({
    이름:h.이름, 열:(h.사람!=null ? 문진_사람이름(h.사람)+" " : "") + h.짧게, 값:문진_보이기(h, 문.답[h.이름])}));
}
/* ── 한 줄 요약 (CRM 「문진표」 칸) — 사전 열에서 만듭니다 ── */
function 문진_요약(문){
  const 열 = 문진_열(문).filter(x=>!["이름","연락처"].includes(x.이름));
  const 모름 = 열.filter(x=>x.값==="모름").length, 빈 = 열.filter(x=>x.값==="빈칸").length;
  return [`셀프 문진(판 ${문진_사전.판}) · 정확도 ${문진_정확도(문).정확도}%`,
    ...열.filter(x=>x.값!=="빈칸" && x.값!=="모름").map(x=>`${x.열} ${x.값}`),
    (문.사진||[]).length ? `사진 ${(문.사진||[]).length}장` : "", 모름 ? `모름 ${모름}칸` : "", 빈 ? `빈칸 ${빈}칸` : ""].filter(Boolean).join(" · ");
}

/* ── 상담사 화면용: 문진 → 참셈 입력 ──
   어느 화면 칸에 색을 칠할지 · 꼭 채울 칸은 사전(참셈칸 · 필수)에서 옵니다.
   모르는 값은 null로 둡니다 (0이나 기본값으로 채우지 않음). 표시 = 화면 칸 → "모름"|"빈칸"|"사진"|"다름" */
function 문진을입력으로(원){
  const 문 = 문진_올리기(원) || 원;
  const 표시 = {}, 필수 = [];
  const a = k => 문.답[k];
  const 값 = k => a(k) && a(k).상태==="답" ? a(k).값 : undefined;
  문진_펼친사전(문).forEach(h=>{
    if(!h.참셈칸.length || h.참셈칸[0]==="people") return;
    const 칸 = h.참셈칸[0], x = a(h.이름);
    if(h.필수 && !["고객명","고객연락처"].includes(칸)) 필수.push(칸);
    if(h.질문===false && !x) return;                 // 사진에서만 채우는 칸은 비어도 표시 안 함
    if(!x) 표시[칸] = "빈칸";
    else if(x.상태==="모름") 표시[칸] = "모름";
    else if(x.출처==="사진") 표시[칸] = "사진";
    if((문.다름||[]).some(d=>d.키===h.이름)) 표시[칸] = "다름";
  });
  if(!값("이름")) delete 표시["고객명"]; else delete 표시["고객명"];
  delete 표시["고객연락처"];
  const 가구 = {
    고객명: 값("이름") || "", 고객연락처: 값("연락처") || "",
    carrier: 값("통신사") || "",
    bundle: (()=>{ const b = 값("결합"); return b===undefined ? "?" : !b.있음 ? "" : (b.이름 || "?"); })(),
    netOn: (()=>{ const v = 값("인터넷"); return v===undefined ? "?" : v.있음 ? "1" : "0"; })(),
    netFee: (()=>{ const v = 값("인터넷"); return v && v.있음 && v.월!=null ? String(v.월) : ""; })(),
    want: (()=>{ const v = 값("희망폰"); return v && v.바꿈 && v.기종 ? v.기종 : ""; })()
  };
  if(값("인터넷") && 값("인터넷").있음 && 값("인터넷").월==null) 표시.netFee = "모름";
  if(값("결합") && 값("결합").있음 && !값("결합").이름) 표시.bundle = "모름";
  const 사람 = [];
  for(let i=0;i<문진_인원(문);i++){
    const 요 = 값(`사람.${i}.요금제`), 데 = 값(`사람.${i}.데이터`), 선 = 값(`사람.${i}.선약`), 할 = 값(`사람.${i}.할부`), 약 = 값(`사람.${i}.약정`);
    const 폰 = i===0 ? 값("지금폰") : undefined;
    사람.push({이름:문진_사람이름(i), 요금제정가: 요 && 요.정가!=null ? 요.정가 : null, 요금제이름: 요 && 요.이름 || "", 나이:null,
      선약: 선===undefined ? null : 선,
      월할부금: 할===undefined ? null : !할.있음 ? 0 : (할.월!=null ? 할.월 : null),
      할부잔액: 할===undefined ? null : !할.있음 ? 0 : (할.잔액!=null ? 할.잔액 : null),
      선약경과월: 약 && 약.약정개월!=null && 약.남은개월!=null ? Math.max(0, 약.약정개월 - 약.남은개월) : "",
      약정개월: 약 && 약.약정개월 ? 약.약정개월 : 24,
      공시지원금:"", 지원금사용일수:"", 약정시작:"", 유예:"모름", 유예금액:"", 유예기존약정시작:"",
      월데이터GB: 데===undefined ? "" : 데,
      지금폰: 폰 && 폰.기종 || "", 폰상태: 폰 && 폰.상태 || "", 폰판매:"", 기기망:""});
    if(요 && 요.정가==null) 표시[`사람.${i}.요금제정가`] = "모름";
    if(할 && 할.있음 && 할.월==null) 표시[`사람.${i}.월할부금`] = "모름";
    if(할 && 할.있음 && 할.잔액==null) 표시[`사람.${i}.할부잔액`] = "모름";
  }
  return {가구, 사람, 표시, 필수};
}

/* ── 상담사 화면 칸 이름 (사전의 짧은 이름) ── */
function 문진_칸이름(칸){
  for(const h of 문진_펼친사전({답:{인원:{값:6, 상태:"답"}}})){
    const i = h.참셈칸.indexOf(칸);
    if(i>=0) return (h.사람!=null ? 문진_사람이름(h.사람)+" " : "") + h.짧게 + (i>0 ? " (" + 칸.replace(/^사람\.\d+\./,"") + ")" : "");
  }
  return 칸;
}

/* ── 사진(요금화면·고지서)에서 읽은 것을 문진에 채우기 ──
   빈칸·모름 칸만 채웁니다. 손님이 이미 답한 칸이 사진과 다르면 바꾸지 않고 「다름」에 적어 상담사가 봅니다.
   요금제 이름은 요금표(공개 정가)에서 같은 이름을 찾아 정가를 씁니다. 못 찾으면 사진의 월정액. */
function 문진_요금제찾기(목록, 통신사, 이름){
  if(!이름 || !목록 || !목록[통신사]) return null;
  const 깎 = s => String(s).replace(/[\s()\[\]·\-_]/g,"").toLowerCase();
  const 찾 = 목록[통신사].find(p=>깎(p.이름)===깎(이름));
  return 찾 || null;
}
function 문진_사진적용(문, 읽, 요금제목록){
  const 채운 = [], 다름 = [];
  if(!읽 || !읽.요금화면인가) return {채운, 다름, 막힘:"통신사 요금 화면이나 고지서가 아닌 것 같아요"};
  const 넣 = (키, 값) => {
    const 있 = 문.답[키];
    if(!있 || 있.상태==="모름"){ 문.답[키] = {값, 상태:"답", 출처:"사진"}; 채운.push(키); return; }
    if(JSON.stringify(있.값)!==JSON.stringify(값) && 있.출처!=="사진"){ 다름.push({키, 손님:있.값, 사진:값}); }
    else if(있.출처==="사진"){ 문.답[키] = {값, 상태:"답", 출처:"사진"}; }
  };
  const 사 = ["SK","KT","LG","알뜰"].includes(읽.통신사) ? 읽.통신사 : null;
  if(사) 넣("통신사", 사);
  const 사통 = 사 || (문.답["통신사"]||{}).값;
  const 회선 = (읽.회선||[]).slice(0, 6);
  if(회선.length > 1 && !문.답["인원"]) 넣("인원", 회선.length);
  회선.forEach((l, i)=>{
    if(l.요금제이름 || l.월정액!=null){
      const 찾 = 문진_요금제찾기(요금제목록, 사통, l.요금제이름);
      넣(`사람.${i}.요금제`, {이름: 찾 ? 찾.이름 : (l.요금제이름||null), 정가: 찾 ? 찾.정가 : (l.월정액!=null ? Math.round(l.월정액) : null)});
    }
    if(l.선택약정==="있음") 넣(`사람.${i}.선약`, true); else if(l.선택약정==="없음") 넣(`사람.${i}.선약`, false);
    if(l.할부==="없음") 넣(`사람.${i}.할부`, {있음:false, 월:null, 잔액:null, 남은개월:null});
    else if(l.할부==="있음") 넣(`사람.${i}.할부`, {있음:true, 월:l.월할부금!=null?Math.round(l.월할부금):null, 잔액:l.할부잔액!=null?Math.round(l.할부잔액):null, 남은개월:l.할부남은개월!=null?Math.round(l.할부남은개월):null});
    if(l.약정개월!=null && l.약정남은개월!=null) 넣(`사람.${i}.약정`, {약정개월:Math.round(l.약정개월), 남은개월:Math.round(l.약정남은개월)});
    if(l.데이터사용GB!=null){
      // 사진은 「그달 쓴 양」 — 고르기 칸(3·10·30·100) 중 그 양 이상인 첫 칸으로 (상담사가 확인)
      const 칸 = 문진_데이터.find(d=>d.값>=l.데이터사용GB) || 문진_데이터[문진_데이터.length-1];
      넣(`사람.${i}.데이터`, 칸.값);
    }
  });
  if(읽.결합==="없음") 넣("결합", {있음:false, 이름:null});
  else if(읽.결합이름 && 사통 && (문진_결합[사통]||[]).some(b=>b.값===읽.결합이름)) 넣("결합", {있음:true, 이름:읽.결합이름});
  else if(읽.결합==="있음") 넣("결합", {있음:true, 이름:null});
  if(읽.인터넷==="있음") 넣("인터넷", {있음:true, 월:읽.인터넷월요금!=null?Math.round(읽.인터넷월요금):null});
  문.다름 = [...(문.다름||[]).filter(d=>!다름.some(x=>x.키===d.키)), ...다름];
  return {채운, 다름, 막힘:null};
}

if(typeof module!=="undefined" && module.exports)
  module.exports = {문진_판, 문진_사전, 문진_읽는판, 문진_선택지, 문진_통신사, 문진_결합, 문진_데이터, 문진_폰상태, 문진_새로, 문진_올리기, 문진_인원, 문진_사람이름,
    문진_펼친사전, 문진_상담사만칸, 문진_사전항목, 문진_질문목록, 문진_무게, 문진_채움, 문진_사진칸, 문진_정확도, 문진_답, 문진_모름, 문진_지우기, 문진_검사, 문진_다듬기,
    문진_보이기, 문진_열, 문진_요약, 문진을입력으로, 문진_칸이름, 문진_요금제찾기, 문진_사진적용};

// ===== chamsem/문진읽기.js =====
/* ============================================================
   셀프 문진 「사진으로 한 번에」 — 통신사 앱 요금 화면 · 고지서 캡처를 AI가 읽는 틀 (2026-11-27)
   단가표 사진 읽기 부품(단가표읽기.js)의 사진읽기_본문 · 사진읽기_풀기를 그대로 씁니다.
   · 읽는 것: 통신사 · 회선별 요금제 이름·월정액 · 선택약정 · 약정 남은 개월 · 할부 잔액·월 할부금 · 데이터 사용량 · 결합 · 인터넷
   · 읽지 않는 것: 주민번호 · 카드·계좌번호 · 주소 · 생년월일 · 전화번호 전체 — 틀(JSON)에 칸이 아예 없습니다.
   · 손님 폰에는 키가 없습니다. CRM(Apps Script) 서버가 이 틀로 AI를 부르고, 손님 폰에는 결과만 돌려줍니다.
   ============================================================ */
const 문진읽기_숫자 = {anyOf:[{type:"number"},{type:"null"}]};
const 문진읽기_틀 = {
  type:"object", additionalProperties:false,
  required:["요금화면인가","통신사","회선","결합","결합이름","인터넷","인터넷월요금","못읽은것"],
  properties:{
    요금화면인가:{type:"boolean", description:"휴대폰 통신사 앱의 요금·가입정보 화면이나 요금 고지서면 true"},
    통신사:{type:"string", enum:["SK","KT","LG","알뜰","모름"]},
    회선:{type:"array", description:"휴대폰 회선마다 하나 (사진에 보이는 순서대로)", items:{type:"object", additionalProperties:false,
      required:["요금제이름","월정액","선택약정","약정개월","약정남은개월","할부","월할부금","할부잔액","할부남은개월","데이터사용GB"],
      properties:{
        요금제이름:{type:"string", description:"요금제 이름 그대로. 안 보이면 빈 문자열"},
        월정액:{...문진읽기_숫자, description:"요금제 기본료(할인 전 정가), 원"},
        선택약정:{type:"string", enum:["있음","없음","모름"], description:"선택약정(요금할인 25%) 할인 줄이 보이면 있음"},
        약정개월:{...문진읽기_숫자, description:"약정 기간(12·24 등). 안 보이면 null"},
        약정남은개월:{...문진읽기_숫자, description:"약정이 끝날 때까지 남은 개월. 화면에 적힌 것만"},
        할부:{type:"string", enum:["있음","없음","모름"]},
        월할부금:{...문진읽기_숫자, description:"이번 달 단말기 할부금(원)"},
        할부잔액:{...문진읽기_숫자, description:"남은 할부 원금(원)"},
        할부남은개월:문진읽기_숫자,
        데이터사용GB:{...문진읽기_숫자, description:"이번 달(또는 지난달) 쓴 데이터 GB. MB면 GB로 바꾸지 말고 null"}
      }}},
    결합:{type:"string", enum:["있음","없음","모름"]},
    결합이름:{type:"string", description:"결합 할인 이름을 다음 중 하나로: SK_요즘가족, KT_총액결합, KT_프리미엄가족결합, LG_투게더, LG_참쉬운. 다른 결합이거나 모르면 빈 문자열"},
    인터넷:{type:"string", enum:["있음","없음","모름"], description:"같은 고지서에 집 인터넷 요금이 있으면 있음"},
    인터넷월요금:문진읽기_숫자,
    못읽은것:{type:"array", items:{type:"string"}}
  }
};
const 문진읽기_안내 = [
  "당신은 휴대폰 매장의 상담 접수를 돕습니다. 손님이 올린 통신사 앱 요금 화면이나 요금 고지서 사진에서, 정해진 칸만 옮겨 적습니다.",
  "규칙:",
  "1. 화면에 적힌 글자·숫자를 그대로 옮깁니다. 계산하거나 추정하지 않습니다. 안 보이면 null 또는 「모름」입니다. 0으로 채우지 않습니다.",
  "2. 주민번호·생년월일·주소·카드번호·계좌번호·전화번호는 어디에도 적지 않습니다 (칸도 없습니다).",
  "3. 금액은 원 단위 숫자로 (쉼표 없이). '월정액'은 할인 전 요금제 기본료입니다.",
  "4. 회선이 여러 개 보이면 보이는 순서대로 모두 적습니다.",
  "5. 요금 화면이나 고지서가 아니면 요금화면인가=false, 회선은 빈 배열."
].join("\n");

function 문진읽기_요청(이미지, 옵션){
  const 본문 = typeof 사진읽기_본문!=="undefined" ? 사진읽기_본문 : require("./단가표읽기.js").사진읽기_본문;   // 브라우저·Apps Script는 같은 전역, node는 require
  return 본문(문진읽기_안내, 문진읽기_틀, 이미지, "이 사진에서 정해진 칸을 옮겨 적어 주십시오.", Object.assign({노력:"medium", 최대토큰:16000}, 옵션||{}));
}

if(typeof module!=="undefined" && module.exports) module.exports = {문진읽기_틀, 문진읽기_안내, 문진읽기_요청};

// ===== crm/참셈문진_서버.js =====
/* ───────── 셀프 문진 서버 (호갱약방 CRM에 붙는 부분 · 2026-11-27) ─────────
   · 손님 폰 화면은 이 웹앱 주소 + ?p=munjin 으로 엽니다 (doGet 패치).
   · 사진 읽기는 여기(서버)에서 AI를 부릅니다. 키는 스크립트 속성 ANTHROPIC_API_KEY — 손님 폰에는 키가 없습니다.
     사진은 저장하지 않습니다. 읽은 칸(요금제·약정·할부 등)만 손님 화면으로 돌려줍니다.
   · 남용 막기: 손님 한 명(세션) 사진 3장 · 하루 전체 80장까지.
   · 제출하면 「접수고객」에 상태 「접수」로 한 줄 (upsertJ_ 패치). 상담사 화면이 munjin_list로 불러가고 munjin_done으로 「상담」이 됩니다.
   이 파일은 tools/build_munjin.js가 문진 부품들과 합쳐 crm/참셈문진.gs로 만듭니다. 참셈문진.gs를 Apps Script에 새 파일로 붙여넣습니다. */
const MUNJIN = { PHOTO_MAX: 3, DAY_MAX: 80, PAGE: '문진화면', LOG_SHEET: '문진사진기록' };

function munjinPage_() {
  return HtmlService.createHtmlOutputFromFile(MUNJIN.PAGE)
    .setTitle('호갱약방 셀프 문진')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1');
}

// 손님 폰 → 사진 한 장 읽기. 돌려주는 것: {결과} 또는 {문제}. 비용은 손님에게 안 보내고 「문진사진기록」 탭에만 적습니다.
function munjinPhoto(session, b64, mediaType, consent) {
  if (consent !== true) return { 문제: '개인정보 동의가 필요합니다' };
  if (!/^m[a-z0-9]{6,30}$/.test(String(session || ''))) return { 문제: '화면을 새로 고침 해 주세요' };
  if (typeof b64 !== 'string' || b64.length > 6000000) return { 문제: '사진이 너무 큽니다' };
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('ANTHROPIC_API_KEY');
  if (!key) return { 문제: '매장에서 사진 읽기를 아직 켜지 않았어요 — 질문에 답해 주세요' };
  const cache = CacheService.getScriptCache(), ck = 'munjin_' + session, n = Number(cache.get(ck) || 0);
  if (n >= MUNJIN.PHOTO_MAX) return { 문제: '사진은 ' + MUNJIN.PHOTO_MAX + '장까지예요' };
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const dk = 'MUNJIN_AI_' + Utilities.formatDate(new Date(), CFG.TZ, 'yyyyMMdd'), day = Number(props.getProperty(dk) || 0);
    if (day >= MUNJIN.DAY_MAX) return { 문제: '오늘은 사진 읽기를 더 못 해요 — 상담사에게 화면을 보여 주세요' };
    props.setProperty(dk, String(day + 1));
  } finally { lock.releaseLock(); }
  cache.put(ck, String(n + 1), 21600);
  const body = 문진읽기_요청({ b64: b64, 종류: /^image\/(jpeg|png|webp)$/.test(String(mediaType)) ? mediaType : 'image/jpeg' });
  let res;
  try {
    res = UrlFetchApp.fetch(사진읽기_설정.주소, {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-beta': 'server-side-fallback-2026-07-01' },
      payload: JSON.stringify(body)
    });
  } catch (e) { return { 문제: '사진 읽기 서버에 닿지 못했어요' }; }
  const code = res.getResponseCode();
  let j = null;
  try { j = JSON.parse(res.getContentText()); } catch (e) {}
  if (code !== 200 || !j) return { 문제: code === 429 ? '잠시 뒤 다시 해 주세요' : '사진을 읽지 못했어요 (' + code + ')' };
  const 풀 = 사진읽기_풀기(j);
  munjinCostLog_(session, 풀.비용, 풀.문제);
  if (풀.문제) return { 문제: 풀.문제 };
  return { 결과: 풀.결과 };
}

function munjinCostLog_(session, c, 문제) {
  try {
    const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
    let sh = ss.getSheetByName(MUNJIN.LOG_SHEET);
    if (!sh) { sh = ss.insertSheet(MUNJIN.LOG_SHEET); sh.appendRow(['일시', '세션', '모델', '입력토큰', '출력토큰', '달러', '원(환율 가정)', '문제']); }
    sh.appendRow([fmtDT_(new Date()), session, c.모델, c.입력토큰, c.출력토큰, Math.round(c.달러 * 10000) / 10000, c.원, 문제 || '']);
  } catch (e) {}
}

// 손님 폰 → 제출. 서버에서 다시 다듬고 검사합니다 (손님이 보낸 것을 그대로 믿지 않음).
function munjinSubmit(m) {
  const 문 = 문진_다듬기(m || {});
  const 검 = 문진_검사(문);
  if (!검.된다) return { ok: false, error: 검.문제.join(' / ') };
  const 사 = (문.답['통신사'] || {}).값;
  const cu = { name: 문.답['이름'].값, phone: 문.답['연락처'].값, kind: '무선',
               carrier: { SK: 'SKT', KT: 'KT', LG: 'LG U+', 알뜰: '알뜰' }[사] || '', type: '', summary: '', staff: '', memo: '' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const r = upsertJ_(cu, [], null, 'intake', '', null, 문);
    return { ok: !!r.ok, receipt_id: r.receipt_id };
  } finally { try { lock.releaseLock(); } catch (x) {} }
}

// 상담사 화면 → 대기 손님 (상태 「접수」 + 셀프 문진이 있는 줄) · 제출 순서대로 = 대기 순번
function munjinList_() {
  const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  const sh = jSheet_(ss), last = sh.getLastRow(), out = [];
  if (last < J_TOP) return out;
  sh.getRange(J_TOP, 1, last - J_TOP + 1, JHEAD.length).getValues().forEach(r => {
    if (String(r[J['상태'] - 1]) !== '접수') return;
    let data = {};
    try { data = JSON.parse(r[J['일정데이터'] - 1] || '{}'); } catch (e) {}
    if (!data.munjin) return;
    out.push({ receipt_id: r[J['접수ID'] - 1], 접수일시: String(r[J['접수일시'] - 1]), 고객명: r[J['고객명'] - 1], 연락처: r[J['연락처'] - 1],
               정확도: 문진_정확도(data.munjin).정확도, munjin: data.munjin });
  });
  out.sort((a, b) => a.접수일시.localeCompare(b.접수일시));
  out.forEach((r, i) => r.순번 = i + 1);
  return out;
}

// 상담사 화면 → 문진 확정: 상담사가 같이 채운 문진으로 바꾸고 상태 「상담」
function munjinDone_(id, m) {
  const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  const sh = jSheet_(ss);
  const row = findRow_(sh, J_TOP, JHEAD.length, r => String(r[J['접수ID'] - 1]) === String(id));
  if (!row) return { ok: false, error: '접수 줄을 찾지 못했습니다 (' + id + ')' };
  const rec = sh.getRange(row, 1, 1, JHEAD.length).getValues()[0];
  let data = {};
  try { data = JSON.parse(rec[J['일정데이터'] - 1] || '{}'); } catch (e) {}
  if (m) {
    const 문 = 문진_다듬기(m);
    if (문.동의.개인정보) { data.munjin = 문; rec[J['문진표'] - 1] = 문진_요약(문) + ' · 상담사 확정'; }
  }
  data.munjin_confirmed = fmtDT_(new Date());
  if (String(rec[J['상태'] - 1]) === '접수') rec[J['상태'] - 1] = '상담';
  rec[J['일정데이터'] - 1] = JSON.stringify(data);
  sh.getRange(row, 1, 1, JHEAD.length).setNumberFormat('@').setValues([rec]);
  refreshJ_(sh);
  return { ok: true, status: rec[J['상태'] - 1] };
}

// 편집기에서 한 번 실행 → 손님용 문진 주소 (이 주소로 QR을 만듭니다)
function showMunjinLink() {
  const url = ScriptApp.getService().getUrl() + '?p=munjin';
  Logger.log(url);
  try { SpreadsheetApp.getUi().alert('셀프 문진 주소', url + '\n\n크롬에서 이 주소를 열고 주소창 오른쪽 「공유 → QR 코드」로 QR을 만드세요.', SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {}
  return url;
}

// ===== crm/참셈공개정보_서버.js =====
/* ───────── 통신사 공개 정보 보관 (2026-11-27) ─────────
   · 깃허브 액션(매일 아침 수집) → doPost public_put → 드라이브 「호갱약방_가입안내서」 폴더의 참셈_공개정보.json 하나에 덮어씀
   · 매장 참셈 화면 → doPost public_get → 그 파일을 그대로 받아 감 (팩트체크·기한 판정은 화면의 chamsem/공개정보.js가)
   · 둘 다 연결 토큰이 있어야 합니다. 마진·RB는 없습니다 (공개 페이지 값만). */
const PUBLIC_FILE = '참셈_공개정보.json';

function publicPut_(data) {
  if (!data || !data.수집시각 || !Array.isArray(data.값)) return { ok: false, error: '공개 정보 형식이 아닙니다' };
  const text = JSON.stringify(data);
  if (text.length > 20000000) return { ok: false, error: '너무 큽니다' };
  const folder = folder_();
  const it = folder.getFilesByName(PUBLIC_FILE);
  if (it.hasNext()) it.next().setContent(text);
  else folder.createFile(PUBLIC_FILE, text, 'application/json');
  return { ok: true, 수집시각: data.수집시각, 값: data.값.length };
}

function publicGet_() {
  const it = folder_().getFilesByName(PUBLIC_FILE);
  if (!it.hasNext()) return { ok: true, data: null };
  return { ok: true, data: JSON.parse(it.next().getBlob().getDataAsString('UTF-8')) };
}
