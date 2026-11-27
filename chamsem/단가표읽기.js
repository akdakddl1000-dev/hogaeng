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
const 사진읽기_표종류 = ["휴대폰 단가표","요약본","유선 정책","공시표","기타"];
const 사진읽기_틀 = {
  type:"object", additionalProperties:false,
  required:["단가표인가","표종류","통신사","날짜","개통방식","단위","표제목","사진별","이통사지원금기준","행","못읽은것","메모"],
  properties:{
    단가표인가:{type:"boolean", description:"사진 중 휴대폰 판매점 단가표(리베이트표)가 한 장이라도 있으면 true"},
    표종류:{type:"string", enum:사진읽기_표종류, description:"첫 사진(또는 한 장뿐인 사진)의 종류"},
    사진별:{type:"array", description:"보낸 사진마다 한 줄 (사진 순서대로, 번호는 1부터)", items:{type:"object", additionalProperties:false,
      required:["번호","표종류","통신사","날짜","개통방식","채널","표제목"],
      properties:{
        번호:{type:"integer"},
        표종류:{type:"string", enum:사진읽기_표종류, description:"휴대폰 단가표 = 휴대폰 기종별·요금 구간별 리베이트 표 · 요약본 = 「요약합산본」처럼 액면·추가지원금·부가 정책을 더해 보여 주는 요약표 · 유선 정책 = 인터넷·TV(유선) 단가표·정책표 · 공시표 = 통신사 공통지원금(공시) 표 · 기타 = 별도정책·부가서비스·공지만 있는 페이지 등"},
        통신사:{type:"string", enum:["SK","KT","LG","모름"]},
        날짜:{type:"string", description:"이 사진에 적힌 적용 날짜 YYYY-MM-DD. 없으면 빈 문자열"},
        개통방식:{type:"string", enum:["공통지원금","선택약정","구분없음","모름"]},
        채널:{type:"string", description:"SK만: 이 사진의 채널 이름. 나머지는 빈 문자열"},
        표제목:{type:"string"}
      }}},
    공지:{type:"array", items:{type:"string"}, description:"사진에 적힌 공지·유지 조건·환수 조건 글을 한 줄씩 원문 그대로 (예: 「전유형 183일 유지기간 이내 해지시 리베이트 전액환수」). 없으면 빈 배열"},
    이통사지원금기준:{type:"object", additionalProperties:false, required:["글","월정액"],
      description:"표에 「이통사지원금(공통지원금)」 칸이 있으면 그 칸이 어느 요금제 기준인지 (예: '115군 기준'). 칸이 없으면 글은 빈 문자열",
      properties:{글:{type:"string"}, 월정액:{anyOf:[{type:"number"},{type:"null"}], description:"기준 요금제 월정액(원). 사진에 금액이 안 적혀 있으면 null"}}},
    통신사:{type:"string", enum:["SK","KT","LG","모름"]},
    날짜:{type:"string", description:"사진에 적힌 적용 날짜 YYYY-MM-DD. 안 적혀 있으면 빈 문자열"},
    개통방식:{type:"string", enum:["공통지원금","선택약정","구분없음","모름"], description:"표가 공시(공통)지원금용인지 선택약정용인지. 둘 다 같은 표면 구분없음"},
    단위:{type:"string", enum:["만원","원","모름"]},
    표제목:{type:"string"},
    행:{type:"array", items:{type:"object", additionalProperties:false, required:["사진번호","기종","사진글자","출고가","이통사지원금","칸"],
      properties:{
        사진번호:{type:"integer", description:"이 줄이 있는 사진 번호(사진별의 번호)"},
        출고가:{anyOf:[{type:"number"},{type:"null"}], description:"이 줄의 출고가 칸(원). 없으면 null"},
        이통사지원금:{type:"object", additionalProperties:false, required:["MNP","기변"], description:"이 줄의 「이통사지원금」(공통지원금) 칸 — 원 단위 그대로. 없으면 null",
          properties:{MNP:{anyOf:[{type:"number"},{type:"null"}]}, 기변:{anyOf:[{type:"number"},{type:"null"}]}}},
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

/* Messages API 요청 본문 — 사진 1장 또는 여러 장(같은 통신사 단가표가 여러 장이면 묶어서 한 번에) */
function 사진읽기_요청(틀, 이미지, 옵션){
  옵션 = 옵션 || {};
  const 장들0 = Array.isArray(이미지) ? 이미지 : [이미지];
  const 장수 = new Set(장들0.map((g,i)=>g.사진번호 || i+1)).size;
  const 조각있음 = 장들0.some(g=>g.조각);
  const 시스템 = [
    "당신은 한국 휴대폰 판매점의 「단가표(리베이트표)」 사진을 표 데이터로 옮겨 적는 사람입니다.",
    "규칙:",
    "1. 사진에 적힌 숫자를 그대로 옮깁니다. 계산하거나 추정하지 않습니다. 단위를 바꾸지 않습니다.",
    "2. 읽을 수 없거나 가려진 칸은 null로 두고, 흐리거나 확신이 없는 칸은 「흐림」에 넣습니다. 0으로 채우지 않습니다. 사진에 0이라고 적혀 있으면 0입니다.",
    "3. 칸이 비어 있거나 '-'이면 null입니다.",
    "4. 기종은 아래 「기종 목록」의 이름으로 맞춥니다. 확실히 같은 폰일 때만 맞추고(모델명 SM-…·용량으로 확인), 목록에 없으면 기종은 빈 문자열, 사진글자에 그대로 적습니다.",
    "5. 구간(요금제 그룹)은 아래 「구간 코드」로 맞춥니다. 표 머리글의 그룹 이름·군·요금제·금액으로 판단합니다. 맞출 수 없으면 그 칸은 넣지 말고 못읽은것에 적습니다.",
    "6. 유형은 010신규(신규) · 번호이동(MNP) · 기기변경(기변) 세 칸입니다. 그룹마다 머리글의 순서(보통 010 · MNP · 기변)를 사진에서 직접 확인하고 그 순서대로 옮깁니다.",
    "7. 【열 맞추기 — 가장 중요】 표 왼쪽에는 그룹 칸이 아닌 열이 있습니다: 모델명·펫네임·출고가·「이통사지원금(MNP·기변)」·비고·재고 등.",
    "   · 출고가와 이통사지원금은 원 단위의 큰 금액(예: 1,633,000 · 500,000)입니다. 이것은 그룹 칸(만원 단위 작은 숫자)에 넣지 말고, 그 줄의 「출고가」 「이통사지원금」에 원 단위 그대로 적습니다.",
    "   · 첫 그룹(예: 115그룹)의 010 칸은 이통사지원금 열 바로 오른쪽부터입니다. 한 칸씩 밀려 읽지 않도록 머리글과 세로줄을 따라 칸마다 확인합니다.",
    "   · 강조색(빨강·굵게)으로 칠해진 칸도 같은 그룹의 칸입니다. 색 때문에 건너뛰지 않습니다.",
    "   · 한 줄에 칸이 모자라면(재고문의 등) 어느 칸이 비었는지 머리글 위치로 판단하고, 모르면 null.",
    "8. 사진 종류를 사진별로 적습니다: 휴대폰 단가표 / 요약본(「요약합산본」 등 액면에 추가지원금·부가 정책을 더한 요약표 — 본 단가표가 아님) / 유선 정책(인터넷·TV·결합 같은 유선 상품 정책표 — 휴대폰 단가표가 아님) / 공시표 / 기타(별도정책·부가서비스·공지 페이지). 휴대폰 단가표가 아닌 사진의 내용은 행에 넣지 않습니다. 「유선 단가표」(인터넷·TV 상품별 금액)는 유선 정책입니다.",
    "9. 날짜는 사진에 적힌 적용일(예: '11/27 13시 이후', '11월27일 이후')을 YYYY-MM-DD로. 연도가 없으면 " + (옵션.올해||"올해") + "년으로 봅니다.",
    "10. 「이통사지원금」 칸이 어느 요금제 기준인지(예: '115군 기준') 이통사지원금기준에 적습니다. 월정액이 사진에 금액으로 안 적혀 있으면 null.",
    (조각있음 ? "12. 세로로 긴 사진은 글자가 작아지지 않도록 위→아래 「조각」으로 잘라 보냈습니다. 같은 사진의 조각들은 이어 붙여 한 표로 읽고, 조각 경계에서 겹쳐 보이는 줄은 한 번만 적습니다. 머리글(그룹·010/MNP/기변)은 첫 조각에만 있을 수 있으니 아래 조각도 같은 열 순서로 읽습니다.\n" : "") +
    (장수>1 ? `11. 사진이 ${장수}장입니다. 같은 매장이 같은 날 보낸 단가표 묶음입니다. 사진별 번호는 보낸 순서(1부터)이고, 각 행에 어느 사진의 줄인지 사진번호를 적습니다. 같은 기종·구간이 두 사진에 있으면 둘 다 적습니다(개통방식·채널이 다른 표일 수 있음).` : "11. 사진은 1장입니다. 사진번호는 1."),
    "",
    "지금 쓰는 표의 틀:",
    사진읽기_안내(틀)
  ].join("\n");
  return 사진읽기_본문(시스템, 사진읽기_틀, 이미지, (장수>1?`이 단가표 사진 ${장수}장을`:"이 단가표 사진을") + " 위 규칙대로 옮겨 적어 주십시오.",
    Object.assign({최대토큰: 장수>1 ? 64000 : 사진읽기_설정.최대토큰}, 옵션));
}

/* 사진(1장 또는 여러 장) + 안내 + JSON 틀 → Messages API 본문 (단가표·요금화면 공용) */
function 사진읽기_본문(시스템, 스키마, 이미지, 글, 옵션){
  옵션 = 옵션 || {};
  const 장들 = Array.isArray(이미지) ? 이미지 : [이미지];
  const 내용 = [];
  장들.forEach((g, i)=>{
    if(장들.length>1) 내용.push({type:"text", text:`사진 ${g.사진번호 || i+1}` + (g.조각 ? ` · 조각 ${g.조각} (같은 사진을 위→아래로 자른 것)` : "") + (g.파일이름 ? ` (파일 이름: ${g.파일이름})` : "")});
    내용.push({type:"image", source:{type:"base64", media_type:g.종류 || "image/jpeg", data:g.b64}});
  });
  내용.push({type:"text", text: 글 + (장들.length===1 && 장들[0].파일이름 ? ` (파일 이름: ${장들[0].파일이름})` : "")});
  return {
    model: 옵션.모델 || 사진읽기_설정.모델,
    max_tokens: 옵션.최대토큰 || 사진읽기_설정.최대토큰,
    output_config: {effort: 옵션.노력 || 사진읽기_설정.노력, format: {type:"json_schema", schema: 스키마}},
    fallbacks: "default",
    system: 시스템,
    messages: [{role:"user", content:내용}]
  };
}

/* 세로로 긴 사진 → 조각 계획 (글자가 작아지지 않게). AI는 긴 변 약 2576px로 줄여 보므로
   4154×7282 같은 단가표를 통째로 보내면 숫자가 1/3 크기가 됩니다 (11-27 LG ver.47).
   돌려줌: [{y, h}] — 높이가 너비의 1.4배 이하면 한 조각 */
const 사진읽기_긴변 = 2576;
function 사진읽기_조각계획(너비, 높이){
  if(높이 <= 너비*1.4) return [{y:0, h:높이}];
  const 조각높이 = Math.round(너비*1.1), 겹침 = Math.round(조각높이*0.06);
  const n = Math.ceil((높이 - 겹침) / (조각높이 - 겹침));
  const 실높이 = Math.ceil((높이 + 겹침*(n-1)) / n);
  return Array.from({length:n}, (_, i)=>{ const y = Math.max(0, Math.min(높이 - 실높이, i*(실높이 - 겹침))); return {y, h:실높이}; });
}

/* AI 키 → 인증 머리 (시도 순서)
   · 「sk-ant-api…」(Console API 키) → x-api-key 먼저
   · 그 밖의 「sk-ant-…」(예: sk-ant-usr… 새 사용자 키 · sk-ant-oat… 토큰) → Authorization: Bearer 먼저
   · 401(키 거절)이면 다음 방식으로 — 401은 돈이 들지 않습니다 */
const 사진읽기_기본베타 = "server-side-fallback-2026-07-01";
function 사진읽기_키모양(키){ return /^sk-ant-[\x21-\x7e]+$/.test(String(키||"")); }
function 사진읽기_인증들(키){
  if(!키) return [{방식:"없음", 머리:{}}];
  const x = {방식:"x-api-key", 머리:{"x-api-key":키}};
  const b = {방식:"Bearer", 머리:{"authorization":"Bearer " + 키}, 베타:"oauth-2025-04-20"};   // 사용자 토큰은 이 베타 값이 있어야 받음
  const b2 = {방식:"Bearer(베타 없이)", 머리:{"authorization":"Bearer " + 키}};
  return /^sk-ant-api/.test(키) ? [x, b2, b] : [b, b2, x];
}

/* 보내기 — fetch를 넘겨받습니다(브라우저·node 공용). 키는 부르는 쪽이 보관합니다.
   옵션.인증방식 = "Bearer"|"x-api-key" 이면 그것만 씁니다. 성공한 방식은 응답의 __인증방식에 적어 둡니다 */
async function 사진읽기_보내기(본문, 옵션){
  const f = 옵션.fetch || (typeof fetch!=="undefined" ? fetch : null);
  if(!f) throw new Error("fetch가 없습니다");
  let 시도 = 사진읽기_인증들(옵션.키);
  if(옵션.인증방식) 시도 = 시도.filter(a=>a.방식===옵션.인증방식).concat(시도.filter(a=>a.방식!==옵션.인증방식));
  let 마지막 = null;
  for(let i=0; i<시도.length; i++){
    const a = 시도[i];
    const 머리 = Object.assign({"content-type":"application/json", "anthropic-version":"2026-10-21", "anthropic-beta":사진읽기_기본베타 + (a.베타 ? "," + a.베타 : "")}, a.머리);
    if(옵션.브라우저) 머리["anthropic-dangerous-direct-browser-access"] = "true";
    const r = await f(옵션.주소 || 사진읽기_설정.주소, {method:"POST", headers:머리, body:JSON.stringify(본문)});
    const j = await r.json().catch(()=>null);
    if(r.ok){ if(j && typeof j==="object") Object.defineProperty(j, "__인증방식", {value:a.방식, enumerable:false}); return j; }
    const 말 = j && j.error ? `${j.error.type}: ${j.error.message}` : `HTTP ${r.status}`;
    마지막 = {상태:r.status, 말, 방식:a.방식};
    if(r.status===401 && i<시도.length-1) continue;         // 키 거절 → 다른 인증 방식으로 한 번 더
    break;
  }
  const {상태, 말} = 마지막;
  const e = new Error(상태===401 ? `AI 키가 맞지 않습니다 (${시도.map(a=>a.방식).join(" · ")} 모두 거절 — ${말}) — 키를 다시 복사해 넣거나 Console에서 새 키를 만드십시오`
    : 상태===403 ? "이 키로는 쓸 수 없습니다 (" + 말 + ") — 키 권한·사용 한도를 Console에서 확인하십시오"
    : 상태===429 ? "잠시 뒤 다시 — 요청이 많습니다 (" + 말 + ")" : "AI 읽기 실패: " + 말);
  e.상태 = 상태; throw e;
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
  if(결과 && 결과.표종류 && 결과.표종류!=="휴대폰 단가표") return {채운:0, 건너뜀, 표시, 경고, 막힘:`「${결과.표종류}」 사진입니다 — 휴대폰 단가표에 넣지 않습니다`};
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
  const 읽은줄 = [];          // [기종, 채널] — AI가 읽은 줄. 이 줄에서 값이 안 나온 칸은 「못읽음」(확인 필요)으로 표시
  (결과.행||[]).forEach(행=>{
    let 기종 = 행.기종;
    if(!기종 || !알기종.has(기종)){
      if(!옵션.새기종허용 || !행.사진글자){ 건너뜀.push(`표에 없는 기종: ${행.사진글자||행.기종||"?"}`); return; }
      기종 = 행.사진글자.trim(); 경고.push(`새 기종 「${기종}」 줄을 만들었습니다 — 출고가·별칭이 없어 계산은 확인 필요로 멈춥니다`);
    }
    if(유통망) 읽은줄.push([기종, ""]);
    else [...new Set((행.칸||[]).map(k=>k.채널).filter(ch=>채널들.includes(ch)))].forEach(ch=>읽은줄.push([기종, ch]));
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
  // 읽은 줄인데 값이 비어 있는 칸 → 「못읽음」. 지난 값은 칸 안에 넣지 않습니다(칸 밖 회색 글씨로만)
  let 못읽음 = 0;
  읽은줄.forEach(([기종, ch])=>구간들.forEach(g=>[0,1,2].forEach(i=>{
    const 경로 = 유통망 ? ["유통망",기종,g,i] : [방식,g,기종,ch,i];
    if(사진읽기_칸읽기(초안, 경로)!=null) return;
    const k = JSON.stringify(경로);
    표시[k] = [...(표시[k]||[]), "못읽음"]; 못읽음++;
  })));
  if(못읽음) 경고.push(`사진에서 읽은 줄 가운데 값이 안 나온 칸 ${못읽음}개 — 「못 읽음」으로 표시했습니다 (확인 필요 · 지난 값으로 채우지 않음)`);
  (결과.못읽은것||[]).forEach(x=>경고.push("AI: " + x));
  return {채운, 건너뜀, 표시, 경고, 막힘:null, 방식, 못읽음};
}

/* 카톡이 한 번에 보낸 사진 묶음: 「KakaoTalk_261127_134931_01·_11·_21」 → 「KakaoTalk_261127_134931」 (같은 시각 = 같은 묶음) */
function 사진읽기_묶음키(이름){ const m = String(이름||"").match(/^(KakaoTalk_\d{6,8}_\d{6})/i); return m ? m[1] : null; }

/* 여러 장을 묶어 읽은 결과 → 통신사·개통방식별 결과로 나누기
   돌려줌: {표들:[{통신사, 개통방식, 사진번호들, 결과}], 따로:[{번호, 표종류, 통신사, 날짜, 표제목}]}
   · 휴대폰 단가표가 아닌 사진(유선 정책·공시표·기타)은 「따로」 — 휴대폰 단가표에 넣지 않습니다 */
function 사진읽기_나누기(결과){
  const 표들 = [], 따로 = [];
  if(!결과) return {표들, 따로};
  const 사진별 = (결과.사진별 && 결과.사진별.length) ? 결과.사진별
    : [{번호:1, 표종류:결과.표종류 || (결과.단가표인가 ? "휴대폰 단가표" : "기타"), 통신사:결과.통신사, 날짜:결과.날짜, 개통방식:결과.개통방식, 채널:"", 표제목:결과.표제목}];
  const 묶 = {};
  사진별.forEach(z=>{
    if(z.표종류!=="휴대폰 단가표"){ 따로.push({번호:z.번호, 표종류:z.표종류, 통신사:z.통신사, 날짜:z.날짜, 표제목:z.표제목}); return; }
    const k = z.통신사 + "|" + z.개통방식;
    (묶[k] = 묶[k] || {통신사:z.통신사, 개통방식:z.개통방식, 날짜들:new Set(), 사진번호들:[], 표제목:z.표제목}).사진번호들.push(z.번호);
    if(z.날짜) 묶[k].날짜들.add(z.날짜);
  });
  const 하나뿐 = 사진별.length===1;
  Object.values(묶).forEach(m=>{
    const 행 = (결과.행||[]).filter(r=>하나뿐 || m.사진번호들.includes(r.사진번호==null ? 1 : r.사진번호));
    const 날짜들 = [...m.날짜들];
    표들.push({통신사:m.통신사, 개통방식:m.개통방식, 사진번호들:m.사진번호들, 결과:Object.assign({}, 결과, {
      단가표인가:true, 표종류:"휴대폰 단가표", 통신사:m.통신사, 개통방식:m.개통방식, 표제목:m.표제목 || 결과.표제목,
      날짜: 날짜들.length===1 ? 날짜들[0] : 날짜들.length ? "" : 결과.날짜,          // 사진끼리 날짜가 다르면 비움 → 사람이 확인
      행})});
    if(날짜들.length>1) 표들[표들.length-1].날짜다름 = 날짜들;
  });
  return {표들, 따로};
}

/* 단가표 사진의 「이통사지원금」(공통지원금) 칸 → 공개 정보 값 (팩트체크 둘째 출처 「카톡 단가표」)
   · 그 칸의 기준 요금제(예: 115군 기준)가 들어가는 공개 구간에 붙입니다. 기준 월정액을 모르면 「모름」 → 넣지 않음
   · 기종은 공통 이름으로 (공통기종 함수를 넘겨받음). 사진 글자 그대로 옮긴 원 단위 숫자만 씁니다. */
function 사진읽기_지원금값(결과, 공개준비, 옵션){
  옵션 = 옵션 || {};
  const 값 = [], 못 = [];
  if(!결과 || 결과.표종류==="유선 정책") return {값, 못};
  const c = 결과.통신사; if(!["SK","KT","LG"].includes(c)) return {값, 못};
  const 기준 = 결과.이통사지원금기준 || {};
  let 월 = 기준.월정액;
  // 「115군 기준」 → 115,000원 (군 숫자 = 요금제 월정액 천 원 단위 · 글자를 그대로 옮기기만)
  if(월==null){ const m = String(기준.글||"").match(/(\d{2,3})\s*군/); if(m) 월 = +m[1]*1000; }
  const 공통 = 옵션.공통기종 || ((통, m)=>m);
  const 칸들 = 공개준비 && 공개준비.칸 ? Object.values(공개준비.칸) : [];
  const 출처 = "카톡 단가표", url = "사진: " + (옵션.파일이름||""), 시각 = 옵션.시각 || null;
  (결과.행||[]).forEach(r=>{
    const 지 = r.이통사지원금 || {};
    if(지.MNP==null && 지.기변==null) return;
    if(!r.기종){ 못.push(`${r.사진글자}: 기종을 못 맞춤`); return; }
    const 기종 = 공통(c, r.기종);
    if(월==null){ 못.push(`${c} ${기종}: 이통사지원금 기준 요금제를 모름 (${기준.글||"기준 글 없음"})`); return; }
    const 구간들 = [...new Set(칸들.filter(k=>k.종류==="공통지원금" && k.통신사===c && k.기종===기종).map(k=>k.구간))]
      .map(g=>({g, 윗:공개_구간윗선_(g)})).filter(x=>x.윗!=null).sort((a,b)=>a.윗-b.윗);
    const 구 = (구간들.find(x=>월<=x.윗) || {}).g;
    if(!구){ 못.push(`${c} ${기종}: 공개 정보에 맞는 요금 구간이 없음`); return; }
    [["기변","기변"],["MNP","번이"]].forEach(([k, 유])=>{
      if(지[k]==null) return;
      값.push({종류:"공통지원금", 통신사:c, 기종, 구간:구, 유형:유, 요금제:{이름:기준.글||"", 월}, 값:Math.round(지[k]), 출처, url, 시각, 사진글자:r.사진글자});
    });
  });
  // 같은 기종·구간·유형 값이 사진에서 둘 이상 나왔는데 서로 다르면(여러 장 묶음 등) 어느 쪽이 맞는지 모름 → 둘 다 빼고 알림
  const 묶 = {};
  값.forEach(v=>{ const k = [v.기종, v.구간, v.유형].join("|"); (묶[k] = 묶[k] || []).push(v); });
  const 남 = [];
  Object.values(묶).forEach(줄=>{
    if(new Set(줄.map(v=>v.값)).size > 1){ 못.push(`${c} ${줄[0].기종} ${줄[0].유형}: 사진에서 값이 서로 다름 (${줄.map(v=>v.사진글자+" "+v.값.toLocaleString("ko-KR")).join(" / ")}) — 대조에 안 씀`); return; }
    남.push(줄[0]);
  });
  남.forEach(v=>delete v.사진글자);
  return {값:남, 못};
}
function 공개_구간윗선_(구간){ const m = String(구간||"").match(/([\d.]+)\s*만원/); return m ? Math.round(parseFloat(m[1])*10000) : null; }

/* 한 번에: 사진 1장 → 결과·비용 */
async function 사진읽기(이미지, 틀, 옵션){
  const 본문 = 사진읽기_요청(틀, 이미지, 옵션);
  const 응답 = await 사진읽기_보내기(본문, 옵션);
  return 사진읽기_풀기(응답, 옵션);
}

if(typeof module!=="undefined" && module.exports)
  module.exports = {사진읽기_설정, 사진읽기_틀정보, 사진읽기_요청, 사진읽기_본문, 사진읽기_키모양, 사진읽기_인증들, 사진읽기_보내기, 사진읽기_풀기, 사진읽기_적용, 사진읽기_나누기, 사진읽기_지원금값, 사진읽기_묶음키, 사진읽기_조각계획, 사진읽기_긴변, 사진읽기};
