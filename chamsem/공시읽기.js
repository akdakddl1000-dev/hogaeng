"use strict";
/* ============================================================
   제로노트 등 「공통지원금 표」 화면 캡처 읽기 — 팩트체크 셋째 출처 (2026-11-27)
   · 제로노트 자동 수집은 하지 않습니다(로그인이 필요한 사이트 · 비밀번호를 코드에 넣지 않음).
     보스가 매장 PC에서 제로노트 화면을 캡처해 「호갱약방 단가표」 폴더에 넣으면(파일 이름에 「제로노트」 또는 「공시」)
     단가표 사진 읽기 부품(사진읽기_본문·풀기)으로 읽어 「제로노트(캡처)」 출처 값으로 더합니다.
   · 사진에 적힌 숫자만 옮깁니다. 못 읽은 칸은 null.
   ============================================================ */
const 공시읽기_숫자 = {anyOf:[{type:"number"},{type:"null"}]};
const 공시읽기_틀 = {
  type:"object", additionalProperties:false, required:["공시표인가","출처","기준시각","줄","못읽은것"],
  properties:{
    공시표인가:{type:"boolean", description:"휴대폰 공통지원금(공시지원금)·출고가 표 화면이면 true"},
    출처:{type:"string", description:"화면에 보이는 사이트·서비스 이름 (예: 제로노트). 모르면 빈 문자열"},
    기준시각:{type:"string", description:"화면에 적힌 기준 날짜·시각 YYYY-MM-DD 또는 YYYY-MM-DD HH:MM. 없으면 빈 문자열"},
    줄:{type:"array", items:{type:"object", additionalProperties:false, required:["통신사","기종","요금제이름","월정액","유형","공통지원금","출고가"],
      properties:{
        통신사:{type:"string", enum:["SK","KT","LG","모름"]},
        기종:{type:"string", description:"아래 「기종 목록」의 이름 그대로. 없으면 화면 글자 그대로"},
        요금제이름:{type:"string"}, 월정액:공시읽기_숫자,
        유형:{type:"string", enum:["기변","번이","신규","공통","모름"], description:"공통 = 가입 유형 구분 없이 같은 금액"},
        공통지원금:{...공시읽기_숫자, description:"원 단위"}, 출고가:{...공시읽기_숫자, description:"원 단위"}
      }}},
    못읽은것:{type:"array", items:{type:"string"}}
  }
};
function 공시읽기_요청(이미지, 기종목록, 옵션){
  const 안내 = ["당신은 휴대폰 매장 직원을 돕습니다. 통신사 공통지원금(공시지원금)·출고가 표 화면 캡처에서 숫자를 그대로 옮깁니다.",
    "계산·추정 금지. 안 보이면 null. 금액은 원 단위 숫자(만원으로 적혀 있으면 원으로 바꾸지 말고 null로 두고 못읽은것에 적기).",
    "기종 목록: " + (기종목록||[]).join(" | ")].join("\n");
  const 본문 = typeof 사진읽기_본문!=="undefined" ? 사진읽기_본문 : require("./단가표읽기.js").사진읽기_본문;
  return 본문(안내, 공시읽기_틀, 이미지, "이 화면의 공통지원금·출고가를 옮겨 적어 주십시오.", Object.assign({노력:"medium", 최대토큰:16000}, 옵션||{}));
}
/* 읽은 결과 → 공개 정보 값 (구간은 그 기종·통신사의 공개 구간 중 월정액이 들어가는 곳) */
function 공시읽기_값으로(읽, 공개준비, 파일이름, 시각){
  if(!읽 || !읽.공시표인가) return {값:[], 막힘:"공통지원금 표 화면이 아닌 것 같습니다"};
  const 출처 = "제로노트(캡처)", 값 = [], 못 = [];
  const 칸들 = 공개준비 ? Object.values(공개준비.칸) : [];
  (읽.줄||[]).forEach(z=>{
    if(!["SK","KT","LG"].includes(z.통신사)) { 못.push(`${z.기종}: 통신사 모름`); return; }
    if(z.출고가!=null) 값.push({종류:"출고가", 통신사:z.통신사, 기종:z.기종, 값:Math.round(z.출고가), 출처, url:"캡처: "+파일이름, 시각});
    if(z.공통지원금==null) return;
    const 구간들 = [...new Set(칸들.filter(c=>c.종류==="공통지원금" && c.통신사===z.통신사 && c.기종===z.기종).map(c=>c.구간))]
      .map(g=>({g, 윗:공개_구간윗선(g)})).filter(x=>x.윗!=null).sort((a,b)=>a.윗-b.윗);
    const 구 = z.월정액!=null ? (구간들.find(x=>z.월정액<=x.윗)||{}).g : null;
    if(!구){ 못.push(`${z.통신사} ${z.기종}: 요금 구간을 못 정함`); return; }
    (z.유형==="공통" ? ["기변","번이"] : ["기변","번이"].includes(z.유형) ? [z.유형] : []).forEach(유=>
      값.push({종류:"공통지원금", 통신사:z.통신사, 기종:z.기종, 구간:구, 유형:유, 요금제:{이름:z.요금제이름, 월:z.월정액}, 값:Math.round(z.공통지원금), 출처, url:"캡처: "+파일이름, 시각}));
  });
  return {값, 못, 막힘:null};
}
if(typeof module!=="undefined" && module.exports) module.exports = {공시읽기_틀, 공시읽기_요청, 공시읽기_값으로};
