// 매장 LG 엑셀(이번 한 번뿐 · BCRM_LG_오프라인_2026-11-26.xlsx)의 T1 줄 → LG 사진 비교의 첫 기준표 → chamsem/data/LG확정표.js
// 기준표는 엔진 단가표(단가표들)에 넣지 않습니다 — 매일 LG 사진을 확정할 때 「직전 확정 표」로만 씀 (보스 11-27 지시 18-2)
'use strict';
const fs = require('fs'), path = require('path');
const 뿌리 = path.join(__dirname, '..'), 파일 = path.join(뿌리, 'tests', '정답지_단가표', '2026-11-26', '엑셀', 'BCRM_LG_오프라인_2026-11-26.xlsx');
const c = require(path.join(뿌리, 'chamsem', 'load.js'))();
(async () => {
  const 읽 = c.ctx.엑셀표읽기(await c.ctx.엑셀격자(new Uint8Array(fs.readFileSync(파일))));
  const 결 = c.ctx.엑셀로단가표(읽, '2026-11-26', path.basename(파일));
  if (!결.반영) throw new Error(결.이유);
  const 표 = 결.표;
  표.확인등급 = '확보'; 표.출처 = '블랙문 매장 LG 엑셀 BCRM_LG_오프라인_2026-11-26.xlsx · 채널 LG-T1 줄 (보스 11-27: 매장 사진 ver.47과 전 칸 같은 폭 +5만 · 날짜 차이)';
  표.메모 += ' LG 사진 확정의 첫 기준표 — 엔진 단가표로는 쓰지 않음.';
  delete 표.자동수집;
  const 글 = `"use strict";\n/* LG 확정 표 — 매일 LG 사진을 확정할 때 비교하는 「직전 확정 표」 (첫날 = 11-26 매장 LG 엑셀 T1).\n   tools/LG기준만들기.js가 만듭니다 (손으로 고치지 않음). 상담사 화면에서 확정한 표는 그 컴퓨터(localStorage 참셈_LG확정)에 날짜 붙여 쌓입니다. */\nconst LG_확정표들 = {"2026-11-26": ${JSON.stringify(표)}};\n`;
  const 출 = path.join(뿌리, 'chamsem', 'data', 'LG확정표.js');
  if (process.argv.includes('--check')) console.log(JSON.stringify({ 같: fs.existsSync(출) && fs.readFileSync(출, 'utf8') === 글, 채움: 결.셈.채움, 합침: 결.셈.합침.length }));
  else { fs.writeFileSync(출, 글); console.log(JSON.stringify({ 채움: 결.셈.채움, 빈칸: 결.셈.빈칸, 합침: 결.셈.합침.length, 새기종: 결.셈.새기종 })); }
})();
