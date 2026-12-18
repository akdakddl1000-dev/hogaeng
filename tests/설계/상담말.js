// 상담말 검사 (node tests/설계/상담말.js) — 말 → 무엇을 다시 셀지. 정해진 말틀로만 알아듣고, 모르는 말은 「모름」.
const assert = require('assert'), path = require('path'), R = path.join(__dirname, '..', '..');
const 참셈 = require(path.join(R, 'chamsem/load.js'))([path.join(R, 'chamsem/data/문진목록.js'), path.join(R, 'chamsem/상담차트읽기.js'), path.join(R, 'chamsem/단가표읽기.js'), path.join(R, 'chamsem/상담말.js'), path.join(R, 'chamsem/상담AI.js')]);
const 가족 = {사람: [{이름: '엄마'}, {이름: '아빠'}, {이름: '아들1'}, {이름: '아들2'}, {이름: '딸'}]};
참셈.ctx.__가 = 가족;
const 뜻 = 말 => { 참셈.ctx.__말 = 말; return JSON.parse(참셈.run('JSON.stringify(상담말_뜻(__말, __가, 공통기종목록()))')); };
const 표 = [
  ['참셈, 이 가족 진맥부터 하자', '진맥'], ['갈 수 있는 길을 전부 계산해 줘', '계산'], ['처방전으로 정리해 줘', '처방'], ['왜 이 길이야?', '왜'],
  ['알뜰폰이 제일 싸다던데요?', '맞대기', x => x.대상 === '자급제 + 알뜰폰'], ['에스케이로 가면요?', '맞대기', x => x.대상 === 'SK'], ['그냥 엘지에 있으면요', '맞대기', x => x.대상 === 'LG'],
  ['자급제로 사서 쓰던 데 그대로 쓰면요', '맞대기', x => x.대상 === '그대로 두고 자급제로 사기'],
  ['계속 무제한으로 쓰면요?', '조건', x => x.조건.무제한만 === true && !x.조건.내리지않음],
  ['요금제는 안 내리고 계속 무제한으로 쓰면요?', '조건', x => x.조건.무제한만 === true && x.조건.내리지않음 === true],
  ['요금제 안 내리면요', '조건', x => x.조건.내리지않음 === true], ['무제한 말고요', '조건', x => x.지움.includes('무제한만')],
  ['인터넷은 그대로 두면요?', '조건', x => x.조건.인터넷 === '그대로'], ['인터넷도 같이 옮기면', '조건', x => x.지움.includes('인터넷')],
  ['아들2는 폰 안 바꾸면요?', '조건', x => x.조건.새폰.아들2 === false], ['아버님 폰은 빼고요', '조건', x => x.조건.새폰.아빠 === false], ['딸도 폰 새로 하면', '조건', x => x.조건.새폰.딸 === true],
  ['엄마는 선택약정으로 하면', '조건', x => x.조건.방식.엄마 === '선약'], ['전부 공통지원금 받으면', '조건', x => x.조건.방식['*'] === '공통'],
  ['3년으로 보면요', '조건', x => x.조건.기간 === 36], ['레드로 팔면', '조건', x => x.조건.채널 === '레드'], ['결합 없이 하면', '조건', x => x.조건.결합 === '없음'],
  ['인터넷은 그대로 두고 무제한으로', '조건', x => x.조건.인터넷 === '그대로' && x.조건.무제한만 === true],
  ['조건 없이 처음으로', '조건지움'], ['오늘 날씨 어때', '모름'], ['', '모름'],
];
for(const [말, 종류, 더] of 표){ const x = 뜻(말); assert.strictEqual(x.종류, 종류, `「${말}」 → ${x.종류} (기대 ${종류})`); if(더) assert(더(x), `「${말}」 내용: ${JSON.stringify(x)}`); }
// 기종 바꾸기: 기종 목록에 있는 이름으로
{ const x = 뜻('아빠는 갤럭시 S26 울트라로 바꾸면요'); assert.strictEqual(x.종류, '조건'); assert.strictEqual(x.조건.기종.아빠, '갤럭시 S26 울트라', JSON.stringify(x));
  const y = 뜻('어머님은 s26으로 하면요'); assert.strictEqual(y.조건.기종.엄마, '갤럭시 S26', JSON.stringify(y)); }
// 조건 합치기 · 지우기
const 합 = (지금, 말) => { 참셈.ctx.__지 = 지금; 참셈.ctx.__말 = 말; return JSON.parse(참셈.run('JSON.stringify(상담말_조건합치기(__지, 상담말_뜻(__말, __가, null)))')); };
let 조 = 합({}, '계속 무제한으로 쓰면요?'); 조 = 합(조, '인터넷은 그대로 두면요?'); assert.deepStrictEqual(조, {무제한만: true, 인터넷: '그대로'});
조 = 합(조, '아들2는 폰 안 바꾸면'); 조 = 합(조, '아빠도 폰 빼고'); assert.deepStrictEqual(조.새폰, {아들2: false, 아빠: false});
조 = 합(조, '무제한 말고요'); assert(!('무제한만' in 조)); assert.deepStrictEqual(합(조, '조건 없이 처음으로'), {});
assert.deepStrictEqual(합({기간: 36}, '2년으로 보면'), {});
// AI가 준 뜻 검사: 허락된 것만 통과 · 하나라도 어긋나면 버림 (금액·모르는 키·가족에 없는 이름)
const 검 = x => { 참셈.ctx.__x = x; return JSON.parse(참셈.run('JSON.stringify(상담말_뜻검사(__x, __가))')); };
assert.deepStrictEqual(검({종류: '조건', 조건: {무제한만: true, 새폰: {아들2: false}}}).조건, {무제한만: true, 새폰: {아들2: false}});
assert.deepStrictEqual(검({종류: '맞대기', 대상: 'SK'}).대상, 'SK'); assert.strictEqual(검({종류: '조건', 지움: ['인터넷']}).지움[0], '인터넷');
for(const 나쁨 of [{종류: '조건', 조건: {무제한만: true, 총: 9000000}}, {종류: '조건', 조건: {마진: 0}}, {종류: '조건', 조건: {새폰: {옆집: false}}}, {종류: '조건', 조건: {기간: 12}}, {종류: '맞대기', 대상: '성지'}, {종류: '할인해줘'}, {종류: '조건', 조건: {}}, {종류: '조건', 조건: {무제한만: 'yes'}}, null, '무제한', [1]])
  assert.strictEqual(검(나쁨), null, 'AI 답을 걸러야 함: ' + JSON.stringify(나쁨));
// AI로 가는 글: 말 한 줄 + 가족 호칭 + 조건 목록뿐 — 금액·전화·단가표 없음
참셈.ctx.__가2 = {사람: [{이름: '엄마', 요금: 72498, 앱위약금: 289891, 전화: '010-0000-0000'}]};
const 본 = JSON.parse(참셈.run('JSON.stringify(상담AI_본문("데이터 걱정 없이 쓰고 싶어요", __가2))')), 글 = JSON.stringify(본);
assert(글.includes('엄마') && !/72498|289891|010-0000/.test(글) && 본.model === 'claude-haiku-5-5' && 본.max_tokens <= 300);
(async () => {
  const 가짜 = 답 => async (u, o) => ({ok: true, status: 200, json: async () => ({content: [{type: 'text', text: 답}]})});
  참셈.ctx.__f = 가짜('{"종류":"조건","조건":{"무제한만":true}}'); assert.deepStrictEqual(JSON.parse(JSON.stringify(await 참셈.run('상담AI_묻기("데이터 걱정 없이", __가, {키:"sk-ant-api-x", fetch:__f})'))).조건, {무제한만: true});
  참셈.ctx.__f = 가짜('네! 계산해 보니 2년에 900만 원입니다.'); assert.strictEqual(await 참셈.run('상담AI_묻기("x", __가, {키:"sk-ant-api-x", fetch:__f})'), null, '글로만 답하면 버림');
  참셈.ctx.__f = 가짜('{"종류":"조건","조건":{"무제한만":true,"할인":500000}}'); assert.strictEqual(await 참셈.run('상담AI_묻기("x", __가, {키:"sk-ant-api-x", fetch:__f})'), null, '금액을 끼워 넣으면 버림');
  console.log(`✔ 상담말 — 말 ${표.length + 1}가지를 종류·조건으로 · 여러 조건 한 번에 · 합치기·지우기 · 모르는 말은 「모름」 · AI가 준 뜻 검사(허락된 것만 · 금액·모르는 키·없는 이름은 버림) · AI로 가는 글에 금액·전화 없음`);
})().catch(e => { console.error('✘', e.message); process.exit(1); });
