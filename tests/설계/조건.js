// 조건을 걸어 다시 세기 · 두 길 맞대기 · 손님용 사본 (node tests/설계/조건.js) — 12-16 실제 가족
// 「이러면요?」에 같은 엔진으로 답합니다: 조건을 걸면 그 조건을 지키는 안만 전부 다시 세고, 풀이(요금·폰값·위약금)의 합은 언제나 합계와 같아야 합니다.
const assert = require('assert'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
const {돌리기} = require(path.join(R, 'tools/설계/가족설계표.js'));
(async () => {
  const 차트 = JSON.parse(fs.readFileSync(path.join(R, '정답지/가족5/상담차트.json'), 'utf8')), 정정 = JSON.parse(fs.readFileSync(path.join(R, '정답지/가족5/정정.json'), 'utf8'));
  const 참셈 = require(path.join(R, 'chamsem/load.js'))([path.join(R, 'chamsem/data/문진목록.js'), path.join(R, 'chamsem/상담차트읽기.js')]);
  const 자료 = await require(path.join(R, 'tools/설계/오늘자료.js'))(참셈, '2026-12-18');
  const 가족 = (await 돌리기(차트, '2026-12-18', 정정)).가족; 참셈.ctx.__가 = 가족;
  const 돌 = (조, 더) => { 참셈.ctx.__옵 = Object.assign({}, 자료.옵션, {조건: 조}, 더 || {}); return 참셈.ctx.가족설계표(참셈.ctx.__가, 참셈.ctx.__옵); };
  const 길 = (r, 이름) => r.길.find(g => g.이름 === 이름);
  const 기본 = 돌({}), kt = 길(기본, '모두 KT로');
  // ① 전부 셈 — 사람마다 6개로 줄였을 때(12-18)의 1등(지금 자료로는 10,742,347원)보다 더 싼 안이 있었음
  assert.strictEqual(kt.전부셈, true); assert.strictEqual(kt.총, 10708723);
  const 줄인 = 길(돌({통신사: ['KT']}, {추림: 6}), '모두 KT로'); assert.strictEqual(줄인.총, 10742347, '줄여 세면 놓침'); assert.strictEqual(줄인.전부셈, false); assert(줄인.가정.some(x => /줄여 셌습니다/.test(x)));
  // ② 풀이의 합 = 합계 (모든 길)
  for(const g of 기본.길.filter(g => g.총 != null)){ assert(g.풀이, g.이름); assert.strictEqual(Object.values(g.풀이).reduce((a, b) => a + b, 0), g.총, g.이름 + ' 풀이 합'); }
  assert.strictEqual(Object.values(기본.그대로.풀이).reduce((a, b) => a + b, 0), 257848 * 24);
  // ③ 두 길 맞대기 — 줄의 차를 더하면 합계 차 · 알뜰은 요금이 싸고 폰값이 비쌈
  const m = 참셈.ctx.설계표_맞대기(기본, '모두 KT로', '자급제 + 알뜰폰');
  assert.strictEqual(m.차, 12375315 - 10708723); assert.strictEqual(m.줄.reduce((s, x) => s + x.차, 0), m.차);
  const 항 = k => m.줄.find(x => x.키 === k);
  assert(항('휴대폰요금').차 < 0 && 항('폰값').차 > 0); assert.strictEqual(항('폰값').B, 3191200 + 1235100 * 3); assert.strictEqual(항('위약금').차, 0);
  // LG에 남아 기기변경 — 아들2 요금제 정가 85,000원(12-26에 LG 공식 안내로 찾음)이 들어가 어림으로 나옴 · KT 1등은 그대로. 정가를 모르면 예전처럼 못 센다고 하고 「답이 바뀔 수 있음」을 말함
  const lg = 길(기본, 'LG에 남아 기기변경'); assert.strictEqual(lg.상태, '어림'); assert.strictEqual(lg.총, 11645640); assert(lg.총 > kt.총);
  { const 둘 = 참셈.ctx.__가.사람.find(p => p.이름 === '아들2'), 원 = 둘.요금제정가; assert.strictEqual(원, 85000); 둘.요금제정가 = null; const 모 = 돌({인터넷: '그대로'}); 둘.요금제정가 = 원;
    assert.strictEqual(길(모, 'LG에 남아 기기변경').상태, '못 셈'); assert.strictEqual(참셈.ctx.설계표_맞대기(모, '모두 KT로', 'LG에 남아 기기변경'), null, '못 센 길과는 맞대지 않음');
    참셈.ctx.__모 = 모; require('vm').runInContext(fs.readFileSync(path.join(R, 'chamsem/상담말.js'), 'utf8'), 참셈.ctx); assert(/빠진 값이 88만 원보다 작으면/.test(참셈.run('상담말_답({종류:"계산"}, __모).한줄'))); }
  // 메뚜기 (12-26 보스): 2년에는 옮길 일이 없어 길로 안 올림 · 3년은 어림(28,900 × 36 × 5) · 순위 1등은 확정 길 · 「젊고 통신에 밝은 분만」이 늘 붙음
  assert(!기본.길.some(g => g.메뚜기)); { const 삼 = 돌({기간: 36}), 메 = 삼.길.find(g => g.메뚜기), 알 = 길(삼, '자급제 + 알뜰폰');
    assert.strictEqual(메.상태, '어림'); assert.strictEqual(메.총, 28900 * 36 * 5 + 55000 * 36 + 690815 + 3191200 + 1235100 * 3); assert.strictEqual(알.총 - 메.총, (53900 - 28900) * 12 * 5); assert.strictEqual(메.이동, 5);
    assert(/젊고 통신에 밝은 분만/.test(메.가정[0]) && /어림/.test(메.가정[1])); 참셈.ctx.__삼 = 삼; const 답 = 참셈.run('상담말_답({종류:"맞대기", 대상:"알뜰폰 메뚜기"}, __삼).한줄'); assert(/어림값입니다/.test(답) && /약 150만 원 덜/.test(답) && /젊고 통신에 밝은 분만/.test(답));
    const 적 = 참셈.run('설계표_메뚜기(3, 24)'); assert(적.이동 === 3 && 적.할인달 === 7); assert.strictEqual(참셈.run('설계표_메뚜기(10, 24)').이동, 0); }
  assert.strictEqual(참셈.ctx.설계표_맞대기(기본, '그대로', '모두 KT로').차, 10708723 - 257848 * 24);
  // ④ 조건
  const 무 = 길(돌({무제한만: true}), '모두 KT로'); assert.strictEqual(무.총, kt.무제한일등.총); assert(무.일등.고른.every(c => c.무제한 !== false)); assert(무.총 > kt.총);
  const 안내 = 길(돌({내리지않음: true}), '모두 KT로'); assert(안내.일등.고른.every(c => !/개월째/.test(c.표시)), '내리는 안이 섞임'); assert(안내.총 > 무.총);
  const 남 = 길(돌({인터넷: '그대로'}), '모두 KT로'); assert(남.총 > kt.총); assert.strictEqual(남.풀이.인터넷요금, 55000 * 24); assert(남.가정.some(x => /그대로 두는 것으로/.test(x)));
  const 레 = 길(돌({채널: '레드'}), '모두 KT로'); assert.strictEqual(레.채널, '레드'); assert.strictEqual(레.총, kt.채널비교.find(c => c.채널 === '레드').총);
  const 선 = 길(돌({방식: {'*': '선약'}}), '모두 KT로'); assert(선.일등.고른.every(c => c.방식 === '선약')); assert(선.총 > kt.총);
  const 한 = 길(돌({방식: {엄마: '선약'}}), '모두 KT로'); assert.strictEqual(한.일등.고른.find(c => c.이름 === '엄마').방식, '선약'); assert(한.총 >= kt.총);
  const 빼 = 돌({새폰: {아들2: false}}); assert.strictEqual(길(빼, '그대로 두고 자급제로 사기').총, 257848 * 24 + 3191200 + 1235100 * 2); assert(길(빼, '모두 KT로').일등.고른.find(c => c.이름 === '아들2').표시.startsWith('쓰던 폰'));
  assert.strictEqual(길(빼, 'LG에 남아 기기변경').상태, '어림', '정가를 모르는 사람이 폰을 안 바꾸면 LG 남는 길이 어림으로 나옴');
  const 만 = 돌({통신사: ['KT']}); assert(!길(만, '모두 SK로') && 길(만, '모두 KT로').총 === kt.총);
  const 셋 = 돌({기간: 36}); assert.strictEqual(셋.기간, 36); assert.strictEqual(셋.그대로.총, 257848 * 36);
  // 2년·3년 함께 (가이드라인): 3년으로 보면 순위가 뒤집힘 — 새 폰을 사면 알뜰폰 길이 3등 → 꼴찌. 아무도 폰을 안 바꿔도 유심·인터넷 지원금을 빼면 2년·3년 모두 KT (12-26 · 지원금을 안 넣던 때는 2년 1등이 알뜰폰이었음)
  const 순 = r => [...r.길].filter(g => g.총 != null && g.상태 !== '어림').sort((a, b) => a.총 - b.총).map(g => String(g.이름));
  assert.deepStrictEqual(순(기본).slice(0, 3), ['모두 KT로', '모두 SK로', '자급제 + 알뜰폰']); assert.deepStrictEqual(순(셋), ['모두 KT로', '모두 SK로', '그대로 두고 자급제로 사기', '자급제 + 알뜰폰']);
  assert.strictEqual(길(셋, '모두 KT로').총, 13609603); assert.strictEqual(길(셋, '자급제 + 알뜰폰').총, 16269315); assert.strictEqual(기본.새폰수, 4);
  const 안바꿈 = {엄마: false, 아빠: false, 아들1: false, 아들2: false}, 무2 = 돌({새폰: 안바꿈}), 무3 = 돌({새폰: 안바꿈, 기간: 36});
  assert.strictEqual(무2.새폰수, 0); assert.strictEqual(순(무2)[0], '모두 KT로'); assert.strictEqual(길(무2, '모두 KT로').총, 5091435); assert.strictEqual(길(무2, '자급제 + 알뜰폰').총, 5478815); { const 뺀 = 길(돌({새폰: 안바꿈}, {유선유심: null}), '모두 KT로'); assert(뺀.총 > 무2.그대로.총 && 뺀.풀이.유심지원금 == null, '지원금을 안 넣으면 KT가 지금 그대로보다 비쌈'); assert(길(무2, '모두 KT로').풀이.유심지원금 < 0 && 길(무2, '모두 KT로').풀이.인터넷지원금 < 0); }
  assert.strictEqual(순(무3)[0], '모두 KT로'); assert.strictEqual(길(무3, '모두 KT로').총, 7962315); assert(길(무3, '자급제 + 알뜰폰').총 > 무3.그대로.총, '3년: 알뜰폰이 지금 그대로보다 비쌈');
  // 요금제 못 박기: 엄마가 끝까지 베이직80을 쓰면 — KT는 그 조건으로 다시 세고(나머지 가족은 다시 최적), SK에는 그 요금제가 없으니 못 센다고 함
  const 박 = 돌({요금제: {엄마: '베이직80'}}), 박k = 길(박, '모두 KT로'); assert.strictEqual(박k.총, 10755223); assert(/베이직80$/.test(박k.일등.고른.find(c => c.이름 === '엄마').표시)); assert(박k.검산.같음);
  assert.strictEqual(길(박, '모두 SK로').상태, '못 셈'); assert(길(박, '모두 SK로').못.some(x => /SK에는 「베이직80」 요금제가 없습니다/.test(x)));
  const 박2 = 길(돌({요금제: {엄마: '베이직80'}, 내리지않음: true}), '모두 KT로'); assert.strictEqual(박2.일등.고른.find(c => c.이름 === '엄마').표시.replace(/^.*· /, ''), '베이직80'); assert(박2.총 > 박k.총 && 박2.검산.같음);
  const 결 = 길(돌({결합: '없음'}), '모두 KT로'); assert.strictEqual(결.일등.결합, null); assert(결.총 > kt.총);
  // 검산: 조건마다 1등 안을 가족설계()로 한 달씩 다시 세어 원 단위로 같음 (가입안내서와 맞춘 함수)
  for(const 조 of [{}, {무제한만: true}, {내리지않음: true}, {인터넷: '그대로'}, {새폰: {아들2: false}}, {기간: 36}, {결합: '없음'}, {채널: '레드'}])
    for(const g of 돌(조).길.filter(g => g.일등)){ assert(g.검산 && g.검산.같음 === true && g.검산.차 === 0, `검산 ${JSON.stringify(조)} ${g.이름} ${JSON.stringify(g.검산)}`); }
  { const g = JSON.parse(JSON.stringify(kt)); g.일등.총 += 1; const r = 참셈.ctx.설계표_검산(참셈.ctx.__가, 'KT', g.급, g.유선, g.일등, 24); assert(r.같음 === false && r.차 === -1, '1원만 달라도 검산이 잡음'); }
  // 소견: 지금 새는 돈 — 시험 가족은 요금제가 쓰는 양보다 큰 사람 셋(정가 차이 × 선택약정 75%) + 청구액이 정가 그대로인 사람 하나
  { const s = JSON.parse(JSON.stringify(참셈.ctx.설계표_소견(참셈.ctx.__가)));
    assert.deepStrictEqual(s.map(x => [x.누구, x.종류, x.월]), [['엄마', '요금제큼', 50250], ['아빠', '요금제큼', 45000], ['아들1', '요금제큼', 22000], ['딸', '정가그대로', null]]);
    참셈.ctx.__소 = {사람: [{이름: '갑', 통신사: 'KT', 요금제정가: 90000, 요금: 90000, 약정없음: true, 선약중: false, 사용GB: null}, {이름: '을', 통신사: 'KT', 요금제정가: 69000, 요금: 51750, 약정없음: false, 선약중: true, 사용GB: 200}, {이름: '병', 통신사: '알뜰', 요금제정가: 20000}],
      유선: {있음: true, 통신사: 'SK', 요금: 30000}};
    const t = JSON.parse(JSON.stringify(참셈.ctx.설계표_소견(참셈.ctx.__소)));
    assert.deepStrictEqual(t.map(x => [x.누구, x.종류, x.월]), [['갑', '약정할인없음', 22500], ['인터넷·TV', '결합없음', null]], JSON.stringify(t)); }
  // ⑤ 손님용 사본 — 마진·RB·남는 지원금·몰아주기 내역이 없음 (값으로도 없음)
  const 손 = 참셈.ctx.설계표_손님용(기본), 글 = JSON.stringify(손);
  assert(!/순마진|RB|여유|마진|받음|"줌"|정함/.test(글), '금지 키');
  const 숨길 = new Set(); kt.일등.고른.forEach(c => { if(c.기기 && c.기기.RB합 != null){ 숨길.add(c.기기.RB합); 숨길.add(c.기기.순마진); } });
  for(const n of 숨길) if(n > 1000) assert(!new RegExp('[^0-9]' + n + '[^0-9]').test(글) || [...글.matchAll(/"(지원금|폰값|총|월|출고가|공통|원금)":(\d+)/g)].some(x => +x[2] === n), '숨길 값이 보임: ' + n);
  assert.strictEqual(손.길.find(g => g.이름 === '모두 KT로').일등.고른[0].폰값, kt.일등.고른[0].최종원금);
  console.log(`✔ 조건·맞대기 — 전부 셈(1등 ${kt.총.toLocaleString()}원 · 줄여 세면 ${줄인.총.toLocaleString()}원으로 놓침) · 풀이 합 = 합계 · 조건 10가지(무제한만 ${무.총.toLocaleString()} · 안 내림 ${안내.총.toLocaleString()} · 인터넷 그대로 ${남.총.toLocaleString()} · 레드 ${레.총.toLocaleString()}) · 검산(다른 계산식으로 한 달씩) 16번 전부 같음 · 소견(약정 할인 없음 · 요금제 큼 · 결합 없음) · 손님용 사본에 마진·RB 없음`);
})().catch(e => { console.error('✘', e.stack || e.message); process.exit(1); });
