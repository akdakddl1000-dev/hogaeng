// BCRM 엑셀 → 참셈 단가표 (상담사 화면 「엑셀 넣기」와 같은 부품 chamsem/엑셀단가표.js · 같은 「알려진 모양」 chamsem/data/엑셀모양.js)
//  · 알려진 모양이 아니면 아무것도 안 만들고 「표 모양이 바뀌었음」으로 멈춤 · ON_LG는 반영 안 함(보스 11-27)
//  · 못 찾은 칸 · 숫자가 아닌 칸은 null (= 확인 필요). 0으로 채우지 않습니다.
// node tools/bcrm/단가표만들기.js <오늘 YYYY-MM-DD> <출력 단가표_자동.js> <엑셀...>
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const [오늘, 출력, ...엑셀들] = process.argv.slice(2);
const 뿌리 = path.join(__dirname, '..', '..');
const c = require(path.join(뿌리, 'chamsem', 'load.js'))([path.join(뿌리, 'chamsem', 'data', '엑셀모양.js')]);
(async () => {
  const 새표 = {}, 결과 = [];
  let 멈춤 = false;
  for (const f of 엑셀들) {
    const 이름 = path.basename(f);
    try {
      const 읽 = c.ctx.엑셀표읽기(await c.ctx.엑셀격자(new Uint8Array(fs.readFileSync(f))));
      const 알 = 읽.사업자 && c.run('엑셀_알려진모양')[읽.사업자];
      if (읽.문제.length || !알 || 알.모양 !== c.ctx.엑셀표모양(읽)) { 멈춤 = true; 결과.push({ 파일: 이름, 결과: '표 모양이 바뀌었음', 사유: 읽.문제.join(' / ') || (알 ? '머리 칸이 견본과 다름' : '견본에 없는 표') }); continue; }
      const 결 = c.ctx.엑셀로단가표(읽, 오늘, 이름);
      if (!결.반영) { 결과.push({ 파일: 이름, 결과: '반영 안 함', 사유: 결.이유 }); continue; }
      c.ctx.__t = 결.표; 새표[c.run('단가표키(__t)')] = 결.표;
      결과.push({ 파일: 이름, 결과: '반영', 통신사: 결.표.값.carrier, 채움: 결.셈.채움, 빈칸: 결.셈.빈칸, 새기종: 결.셈.새기종.length });
    } catch (e) { 멈춤 = true; 결과.push({ 파일: 이름, 결과: '오류', 사유: String(e.message || e) }); }
  }
  if (Object.keys(새표).length)
    fs.writeFileSync(출력, `"use strict";\n/* 블랙문 BCRM 엑셀 자동 수집 단가표 — tools/bcrm/단가표만들기.js가 만듭니다 (손으로 고치지 않음). ${오늘} */\n` +
      `Object.assign(단가표들, ${JSON.stringify(새표)});\n`);
  console.log(JSON.stringify({ 결과: 멈춤 ? '멈춤' : Object.keys(새표).length ? '반영' : '반영 없음', 파일들: 결과 }));
  process.exit(멈춤 ? 1 : 0);
})();
