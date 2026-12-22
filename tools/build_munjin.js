#!/usr/bin/env node
// 셀프 문진 만들기 — 참셈 부품에서 세 파일을 만듭니다 (손으로 고치지 않습니다)
//   chamsem/data/문진목록.js   요금제 이름·정가(공개) · 바꿀 폰 이름 · 지금 폰 이름  ← 단가표(RB)는 안 넣음
//   crm/문진화면.html           chamsem/문진.html + 문진목록 + 문진.js 를 한 파일로 (Apps Script HTML)
//   crm/참셈문진.gs             단가표읽기.js + 문진.js + 문진읽기.js + crm/참셈문진_서버.js (Apps Script 스크립트)
// 사용: node tools/build_munjin.js          (만들기)
//       node tools/build_munjin.js --check  (지금 파일이 부품과 같은지만 — 검사용)
const fs = require('fs'), path = require('path');
const 뿌리 = path.join(__dirname, '..');
const 읽 = p => fs.readFileSync(path.join(뿌리, p), 'utf8');
const 참셈 = require(path.join(뿌리, 'chamsem', 'load.js'))();

// 1) 목록 — 요금제는 carriers.json 공개 정가 · 기종은 이름만
const C = JSON.parse(읽('data/carriers.json'));
const 요금제 = {};
for (const [k, 사] of [['sk', 'SK'], ['kt', 'KT'], ['lg', 'LG']])
  요금제[사] = C.plans[k].filter(p => p.fee && p.name).map(p => ({ 이름: p.name, 정가: p.fee }));
const 목록 = { 요금제, 기종: 참셈.run('공통기종목록()'), 중고: 참셈.run('중고목록()') };
const 목록글 = '"use strict";\n/* 셀프 문진 목록 — tools/build_munjin.js가 만듭니다. 요금제 정가는 공개 요금표(data/carriers.json). 도매 단가(RB)는 넣지 않습니다. */\n' +
  'var 문진목록 = ' + JSON.stringify(목록) + ';\n';

// 2) 손님 폰 화면 — script src 두 개를 내용으로 바꿔 넣음
const 넣기 = (html, src, 내용) => {
  const 태그 = `<script src="${src}"></script>`;
  if (!html.includes(태그)) throw new Error(`문진.html에 ${태그}가 없습니다`);
  return html.replace(태그, () => `<script>\n${내용.replace(/<\/script/gi, '<\\/script')}\n</script>`);
};
let 화면 = 읽('chamsem/문진.html');
화면 = 넣기(화면, 'data/문진목록.js', 목록글);
화면 = 넣기(화면, '문진.js', 읽('chamsem/문진.js'));
화면 = '<!-- 자동 생성 (tools/build_munjin.js) — 고치지 말고 chamsem/문진.html을 고친 뒤 다시 만드십시오 -->\n' + 화면;

// 3) Apps Script 스크립트
const 머리 = '/* 참셈문진.gs — 자동 생성 (tools/build_munjin.js). 고치지 말고 참셈 저장소의 부품을 고친 뒤 다시 만드십시오.\n' +
             '   들어 있는 것: 단가표읽기.js(사진 읽기 공용) · 문진목록 · 문진.js · 문진읽기.js · 상담차트읽기.js · 참셈문진_서버.js(셀프 문진 + 상담차트 손님) · 참셈공개정보_서버.js(공개 정보 보관) */\n';
const 스크립트 = 머리 + '\n// ===== chamsem/data/문진목록.js =====\n' + 목록글.replace(/^"use strict";\n/, '') + ['chamsem/단가표읽기.js', 'chamsem/문진.js', 'chamsem/문진읽기.js', 'chamsem/상담차트읽기.js', 'crm/참셈문진_서버.js', 'crm/참셈공개정보_서버.js', 'crm/참셈단가표_서버.js']
  .map(p => `\n// ===== ${p} =====\n` + 읽(p).replace(/^"use strict";\n/, '')).join('');

const 만들 = [['chamsem/data/문진목록.js', 목록글], ['crm/문진화면.html', 화면], ['crm/참셈문진.gs', 스크립트]];
if (process.argv.includes('--check')) {
  const 다름 = 만들.filter(([p, t]) => !fs.existsSync(path.join(뿌리, p)) || 읽(p) !== t).map(([p]) => p);
  if (다름.length) { console.log('✘ 부품과 다릅니다 — node tools/build_munjin.js 를 돌리십시오: ' + 다름.join(', ')); process.exit(1); }
  console.log(`문진 파일 3개가 부품과 같음 (요금제 ${Object.values(요금제).reduce((t, x) => t + x.length, 0)}개 · 기종 ${목록.기종.length} · 지금 폰 ${목록.중고.length})`);
} else {
  만들.forEach(([p, t]) => fs.writeFileSync(path.join(뿌리, p), t));
  console.log('만들었습니다: ' + 만들.map(([p]) => p).join(', '));
  // 붙여넣기 안내 페이지(crm/붙여넣기_안내.html)가 참셈문진.gs·문진화면.html 전체를 담고 있어 같이 다시 만듭니다
  require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'build_crm_완성본.js')], { stdio: 'inherit' });
}
