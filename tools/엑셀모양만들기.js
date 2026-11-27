// 블랙문 엑셀 견본(tests/정답지_단가표/2026-11-27/엑셀/)에서 「알려진 표 모양」을 만듭니다 → chamsem/data/엑셀모양.js
// 이 모양과 다른 엑셀은 상담사 화면이 반영하지 않고 멈춥니다 (머리 칸을 보여 줌). --check 는 파일이 최신인지만.
'use strict';
const fs = require('fs'), path = require('path');
const 뿌리 = path.join(__dirname, '..'), 폴더 = path.join(뿌리, 'tests', '정답지_단가표', '2026-11-27', '엑셀');
const c = require(path.join(뿌리, 'chamsem', 'load.js'))();
(async () => {
  const 모양 = {};
  for (const f of fs.readdirSync(폴더).filter(f => f.endsWith('.xlsx')).sort()) {
    const 읽 = c.ctx.엑셀표읽기(await c.ctx.엑셀격자(new Uint8Array(fs.readFileSync(path.join(폴더, f)))));
    if (읽.문제.length) throw new Error(f + ': ' + 읽.문제.join(' / '));
    모양[읽.사업자] = { 견본: f, 모양: c.ctx.엑셀표모양(읽) };
  }
  const 글 = `"use strict";\n/* 블랙문 엑셀 「알려진 표 모양」 — node tools/엑셀모양만들기.js 가 견본에서 만듭니다 (손으로 고치지 않음).\n   여기 없는 모양의 엑셀은 반영하지 않고 멈춥니다. */\nconst 엑셀_알려진모양 = ${JSON.stringify(모양, null, 1)};\n`;
  const 파일 = path.join(뿌리, 'chamsem', 'data', '엑셀모양.js');
  if (process.argv.includes('--check')) console.log(JSON.stringify({ 같: fs.existsSync(파일) && fs.readFileSync(파일, 'utf8') === 글, 사업자: Object.keys(모양) }));
  else { fs.writeFileSync(파일, 글); console.log(Object.keys(모양).join(', ')); }
})();
