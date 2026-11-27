// BCRM 엑셀 격자 → 참셈 단가표 (단가표넣기.js와 같은 머리 8칸 · 같은 틀)
//  · 틀은 지금 쓰는 그 통신사 최신 표에서 가져오고 RB 칸은 전부 null로 비운 뒤, 설정.json 「칸맞춤」이 가리키는 엑셀 칸만 채웁니다.
//  · 못 찾은 칸 · 숫자가 아닌 칸은 null (= 확인 필요). 0으로 채우지 않습니다.
//  · 모양이 기준과 다르면 아무것도 안 만들고 「표 모양이 바뀌었음」.
// node tools/bcrm/단가표만들기.js <격자.json> <모양.json> <기준모양.json|없음> <오늘 YYYY-MM-DD> <출력 단가표_자동.js>
// 칸맞춤 예: {"LG": {"시트": "LG", "기종열": "A", "줄": [5, 80], "기종이름": {"엑셀 이름": "표 기종 키"}, "단위": "만원",
//            "칸": [{"열": "C", "경로": ["유통망", "{기종}", "115", 1]}]}}
'use strict';
const fs = require('fs'), path = require('path');
const [격자파일, 모양파일, 기준파일, 오늘, 출력] = process.argv.slice(2);
const 뿌리 = path.join(__dirname, '..', '..');
const 설정 = JSON.parse(fs.readFileSync(process.env.BCRM_SETTING || path.join(__dirname, '설정.json'), 'utf8'));   // BCRM_SETTING은 검사용
const 결과 = r => { console.log(JSON.stringify(r)); process.exit(r.결과 === '반영' ? 0 : 1); };

const 모양 = JSON.parse(fs.readFileSync(모양파일, 'utf8'));
const 기준 = 기준파일 && fs.existsSync(기준파일) ? JSON.parse(fs.readFileSync(기준파일, 'utf8')) : null;
if (!기준) 결과({ 결과: '처음 본 표', 사유: '기준 모양이 없어 이번 모양을 기준으로 저장 — Claude가 칸맞춤을 채우면 다음부터 자동 반영' });
if (JSON.stringify(기준) !== JSON.stringify(모양)) {
  const 다른 = 모양.시트.map(s => s.이름).filter((n, i) => JSON.stringify(모양.시트[i]) !== JSON.stringify(기준.시트[i]));
  결과({ 결과: '표 모양이 바뀌었음', 사유: `시트 이름·머리줄이 기준과 다름 (${다른.join(', ') || '시트 수'}) — 반영 안 함` });
}
if (!설정.칸맞춤) 결과({ 결과: '칸맞춤 전', 사유: '모양은 기준과 같지만 칸맞춤이 아직 없음 — 엑셀은 쌓아 두고 반영 안 함' });

const 격자 = JSON.parse(fs.readFileSync(격자파일, 'utf8'));
const c = require(path.join(뿌리, 'chamsem', 'load.js'))();
const 열번호 = s => [...s.toUpperCase()].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const 새표들 = {}, 셈 = {};
for (const [통신사, 맞] of Object.entries(설정.칸맞춤)) {
  const 줄들 = 격자[맞.시트];
  if (!줄들) 결과({ 결과: '표 모양이 바뀌었음', 사유: `시트 「${맞.시트}」 없음` });
  c.ctx.__a = [통신사, 오늘];
  const 표 = c.run('단가표초안(...__a)');
  if (!표) 결과({ 결과: '오류', 사유: `${통신사} 틀이 될 표가 없음` });
  표.출처 = `블랙문 BCRM 엑셀 자동 수집 (${오늘})`;
  표.메모 = `tools/bcrm 자동 수집 · 틀은 ${표.지난표}. 엑셀에서 못 찾은 칸은 null(확인 필요).`;
  표.자동수집 = 'BCRM 엑셀';
  const 칸수 = { 채움: 0, 빈칸: 0 };
  const [첫, 끝] = 맞.줄 || [1, 줄들.length];
  for (let r = 첫 - 1; r < Math.min(끝, 줄들.length); r++) {
    const 줄 = 줄들[r] || [], 원 = 줄[열번호(맞.기종열)];
    if (원 == null || 원 === '') continue;
    const 기종 = (맞.기종이름 || {})[원] || 원;
    for (const k of 맞.칸) {
      const v = 줄[열번호(k.열)];
      const 경로 = k.경로.map(p => (p === '{기종}' ? 기종 : p));
      const 값 = typeof v === 'number' ? (맞.단위 === '원' ? v / 10000 : v) : null;
      c.ctx.__a = [표, 경로, 값]; c.run('단가표칸쓰기(...__a)');
      값 == null ? 칸수.빈칸++ : 칸수.채움++;
    }
  }
  if (!칸수.채움) 결과({ 결과: '표 모양이 바뀌었음', 사유: `${통신사}: 채운 칸 0 — 칸맞춤이 엑셀과 안 맞음` });
  c.ctx.__a = [표]; 새표들[c.run('단가표키(...__a)')] = 표; 셈[통신사] = 칸수;
}
fs.writeFileSync(출력, `"use strict";\n/* 블랙문 BCRM 엑셀 자동 수집 단가표 — tools/bcrm/단가표만들기.js가 만듭니다 (손으로 고치지 않음). ${오늘} */\n` +
  `Object.assign(단가표들, ${JSON.stringify(새표들)});\n`);
결과({ 결과: '반영', 셈 });
