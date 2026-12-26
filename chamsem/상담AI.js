/* ── 상담 AI (2026-12-19) — 정해진 말틀이 못 알아들은 말만 AI에게 물어 「무엇을 다시 셀지」로 바꿉니다 (12-18 보스: 자주 쓰는 말은 계산식으로 바로, 처음 듣는 질문만 AI로) ──
   AI는 금액을 만들지 않습니다. 말을 뜻(종류·조건)으로 옮기기만 하고, 계산은 그 뜻으로 엔진이 다시 합니다 (원칙 1).
   AI의 답은 그대로 믿지 않습니다: 상담말_뜻검사()가 허락된 종류·조건·가족 이름만 남기고, 하나라도 어긋나면 「모름」으로 버립니다.
   AI로 가는 것: 손님·상담사가 한 말 한 줄, 가족의 호칭(이름), 조건 목록. 전화번호·요금·단가표·마진은 보내지 않습니다.
   키는 참셈(상담사 화면) 「보스 보기」에서 넣어 둔 것을 같이 씁니다(localStorage 「참셈_AI키」). 키가 없으면 AI를 부르지 않습니다. */
const 상담AI_설정 = {모델:"claude-haiku-5-5", 최대토큰:300};
const 상담AI_대상 = ["자급제 + 알뜰폰", "알뜰폰 메뚜기", "그대로 두고 자급제로 사기", "SK", "KT", "LG"];

function 상담AI_안내(가족){
  const 이름 = (가족 ? 가족.사람 : []).map(p=>p.이름);
  return `너는 통신 매장 상담 화면의 「말 해석기」다. 상담사나 손님이 한 말 한 줄을 아래 JSON 하나로만 바꿔라. 설명·인사·금액·계산은 쓰지 마라. JSON 한 개만 출력한다.
가족: ${JSON.stringify(이름)}
형식: {"종류": "...", "대상": "...", "조건": {...}, "지움": [...]}
종류는 다음 중 하나:
- "진맥" (지금 내는 요금·명단을 보여 달라) · "소견" (지금 새는 돈) · "계산" (갈 수 있는 길을 전부 계산) · "왜" (1등인 이유) · "처방" (처방전으로 정리)
- "맞대기": 다른 길과 견줘 달라. "대상"은 ${JSON.stringify(상담AI_대상)} 중 하나
- "조건": 조건을 걸어 다시 세어 달라. "조건"에 쓸 수 있는 키만:
  "무제한만": true (데이터를 계속 무제한으로) · "내리지않음": true (요금제를 중간에 내리지 않음) · "인터넷": "그대로" (인터넷은 안 옮김)
  "결합": "없음" · "기간": 36 (3년으로) · "채널": "레드" 또는 "실버" · "통신사": ["SK"|"KT"|"LG"] (그 통신사로만)
  "새폰": {"가족이름": true|false} (그 사람이 폰을 바꾸는지) · "방식": {"가족이름" 또는 "*": "공통"|"선약"} (공통지원금/선택약정)
  풀어야 하는 조건은 "지움"에 키 이름으로: ["무제한만","내리지않음","인터넷","결합","기간","채널","통신사"]
- "조건지움": 조건을 전부 없애고 처음으로
- "모름": 위 어느 것도 아니거나 확실하지 않을 때. 추측하지 마라.`;
}
function 상담AI_본문(말, 가족){
  return {model:상담AI_설정.모델, max_tokens:상담AI_설정.최대토큰, system:상담AI_안내(가족), messages:[{role:"user", content:String(말).slice(0, 300)}]};
}
/* AI가 준 뜻을 검사 — 허락된 것만 남긴 새 객체를 돌려주고, 어긋나면 null */
function 상담말_뜻검사(x, 가족){
  if(!x || typeof x!=="object" || Array.isArray(x)) return null;
  const 종류들 = ["진맥","소견","계산","왜","처방","맞대기","조건","조건지움"]; if(!종류들.includes(x.종류)) return null;
  const 이름 = new Set((가족 ? 가족.사람 : []).map(p=>p.이름));
  if(x.종류==="맞대기") return 상담AI_대상.includes(x.대상) ? {종류:"맞대기", 대상:x.대상, 알아들음:[x.대상]} : null;
  if(x.종류!=="조건") return {종류:x.종류, 알아들음:[x.종류]};
  const c = x.조건 && typeof x.조건==="object" ? x.조건 : {}, o = {}, 알 = [];
  for(const [k, v] of Object.entries(c)){
    if(k==="무제한만" || k==="내리지않음"){ if(v!==true) return null; o[k] = true; }
    else if(k==="인터넷"){ if(v!=="그대로") return null; o.인터넷 = "그대로"; }
    else if(k==="결합"){ if(v!=="없음") return null; o.결합 = "없음"; }
    else if(k==="기간"){ if(v!==36 && v!==24) return null; o.기간 = v; }
    else if(k==="채널"){ if(v!=="레드" && v!=="실버") return null; o.채널 = v; }
    else if(k==="통신사"){ if(!Array.isArray(v) || !v.length || !v.every(t=>["SK","KT","LG"].includes(t))) return null; o.통신사 = [...new Set(v)]; }
    else if(k==="새폰"){ if(!v || typeof v!=="object") return null; o.새폰 = {}; for(const [n, b] of Object.entries(v)){ if(!이름.has(n) || typeof b!=="boolean") return null; o.새폰[n] = b; } }
    else if(k==="방식"){ if(!v || typeof v!=="object") return null; o.방식 = {}; for(const [n, b] of Object.entries(v)){ if((n!=="*" && !이름.has(n)) || !["공통","선약"].includes(b)) return null; o.방식[n] = b; } }
    else return null;   // 모르는 키가 하나라도 있으면 버림
  }
  const 지움 = Array.isArray(x.지움) ? x.지움 : []; if(!지움.every(k=>["무제한만","내리지않음","인터넷","결합","기간","채널","통신사"].includes(k))) return null;
  if(!Object.keys(o).length && !지움.length) return null;
  return {종류:"조건", 조건:o, 지움, 알아들음:Object.keys(o).concat(지움.map(k=>k+" 풂"))};
}
/* 묻기 — 돌려주는 값: 검사를 통과한 뜻 또는 null. 옵션 = {키, fetch, 브라우저} */
async function 상담AI_묻기(말, 가족, 옵션){
  const j = await 사진읽기_보내기(상담AI_본문(말, 가족), Object.assign({브라우저:true}, 옵션));
  const 글 = ((j && j.content) || []).filter(c=>c && c.type==="text").map(c=>c.text).join("").trim(), m = 글.match(/\{[\s\S]*\}/);
  if(!m) return null; let x = null; try { x = JSON.parse(m[0]); } catch(e){ return null; }
  return 상담말_뜻검사(x, 가족);
}
if(typeof module!=="undefined") module.exports = {상담AI_본문, 상담말_뜻검사, 상담AI_묻기, 상담AI_안내};
