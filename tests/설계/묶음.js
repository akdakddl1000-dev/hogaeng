// 브라우저용 오늘 자료 묶음이 node 도구가 끼우는 자료와 같은지 (node tests/설계/묶음.js) — 다르면 node tools/설계/오늘자료_묶음.js <날짜> 로 다시 만듦
const assert = require('assert'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
(async () => {
  const {오늘자료_묶음: M} = require(path.join(R, 'chamsem/data/오늘자료.js'));
  const 참셈 = require(path.join(R, 'chamsem/load.js'))(), 자료 = await require(path.join(R, 'tools/설계/오늘자료.js'))(참셈, M.날짜);
  for(const [k, 표] of Object.entries(M.단가표)){ 참셈.ctx.__k = k; assert.deepStrictEqual(표, JSON.parse(참셈.run('JSON.stringify(단가표들[__k])')), '단가표 ' + k + ' 가 다릅니다'); }
  assert.deepStrictEqual(Object.keys(M.단가표).map(k => k.split('_')[0]).sort(), ['KT', 'LG', 'SK']);
  assert.deepStrictEqual(M.채널표, JSON.parse(JSON.stringify(자료.옵션.채널표))); assert.deepStrictEqual(M.유선손님요금, 자료.옵션.유선손님요금);
  // 공통지원금: 묶음의 찾기 = node 도구의 찾기 (표본)
  const 폴더 = path.join(R, 'tests/정답지_단가표', M.날짜), 공파 = fs.readdirSync(폴더).find(f => /^공개정보.*\.json$/.test(f));
  assert.strictEqual(M.공개.length, JSON.parse(fs.readFileSync(path.join(폴더, 공파), 'utf8')).값.filter(x => x.종류 === '공통지원금' && x.값 != null).length);
  const vm = require('vm'), ctx = 참셈.ctx; vm.runInContext(fs.readFileSync(path.join(R, 'chamsem/data/오늘자료.js'), 'utf8').replace(/if\(typeof module[^\n]*\n?$/, ''), ctx);
  ctx.__d = M.날짜; const 브 = ctx.오늘자료_끼우기(M.날짜);
  for(const [T, 기종, 유형, 정가] of [['KT', '갤럭시 S26', 'MNP', 110000], ['KT', '아이폰 듀오 (256GB)', 'MNP', 110000], ['SK', '갤럭시 S26', 'MNP', 109000], ['LG', '갤럭시 S26', '기변', 85000], ['KT', '없는 기종', 'MNP', 90000]])
    assert.strictEqual(브.옵션.공통표(T, 기종, 유형, 정가), 자료.옵션.공통표(T, 기종, 유형, 정가), `공통표 ${T} ${기종} ${유형} ${정가}`);
  assert.deepStrictEqual([...브.묵은통신사], 자료.묵은통신사);
  assert.deepStrictEqual([...ctx.오늘자료_끼우기('2026-12-30').묵은통신사], ['SK', 'KT', 'LG'], '7일이 지나면 묵은 통신사');
  assert.strictEqual(ctx.오늘자료_끼우기('2026-12-23').옵션.공통표('KT', '갤럭시 S26', 'MNP', 110000), null, '공통지원금은 3일이 지나면 안 씀');
  const 시 = require(path.join(R, 'chamsem/data/시험가족.js')).시험가족; assert.deepStrictEqual(시.차트, JSON.parse(fs.readFileSync(path.join(R, '정답지/가족5/상담차트.json'), 'utf8')));
  assert(!JSON.stringify(시).includes('보스가_정한_것'));
  console.log(`✔ 브라우저용 오늘 자료 묶음(${M.날짜}) = node 도구의 자료 · 공통지원금 찾기 같음 · 7일·3일 기한 · 시험 가족 = 정답지 상담차트`);
})().catch(e => { console.error('✘', e.message); process.exit(1); });
