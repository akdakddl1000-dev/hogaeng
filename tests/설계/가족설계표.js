// 가족 설계표 검사 (node tests/설계/가족설계표.js) — 12-16 실제 가족: 상담차트 한 건에서 스스로 낸 표가 그날 실제 설계를 찾아내는지
const assert = require('assert'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
const {돌리기, 글쓰기} = require(path.join(R, 'tools/설계/가족설계표.js'));
(async () => {
  const 차트 = JSON.parse(fs.readFileSync(path.join(R, '정답지/가족5/상담차트.json'), 'utf8')), 정정 = JSON.parse(fs.readFileSync(path.join(R, '정답지/가족5/정정.json'), 'utf8'));
  // ① 상담차트에 적힌 그대로 (오타·빈 칸 포함) — 죽지 않고, 못 맞춘 것은 못 맞췄다고 말함
  const 날 = await 돌리기(차트, '2026-12-18', null);
  assert.strictEqual(날.가족.사람.length, 5, '통신사 칸이 빈 사람도 한 가족으로');
  assert.strictEqual(날.가족.사람[0].기종, '아이폰 듀오 (256GB)'); assert.strictEqual(날.가족.사람[1].기종, '갤럭시 S26');
  assert(날.가족.메모.some(x => /통신사 칸이 비어/.test(x)));
  { const 늦 = await 돌리기(차트, '2026-12-18', null); 늦.가족.묵은통신사 = ['SK', 'KT', 'LG']; }   // (묵은 통신사는 도구가 날짜로 정함 — 아래 ②에서 세 통신사 모두 오늘 표로 셈)
  // ② 캡처로 확인된 값으로 고친 뒤 — 그대로 = 실제 청구액 합
  const 규 = await 돌리기(차트, '2026-12-18', 정정);
  assert.strictEqual(규.표.그대로.총, 257848 * 24);
  const kt = 규.표.길.find(x => x.이름 === '모두 KT로'); assert.strictEqual(kt.상태, '계산'); assert(kt.안수 > 10000, '안 ' + kt.안수);
  assert.strictEqual(규.표.길.find(x => x.이름 === '모두 SK로').상태, '계산', 'SK 엑셀(12-18)로 SK 길도 셈');
  // 채널: 한 건은 한 채널 — 손님에게 더 싼 실버를 고르고 레드와 비교를 남김 (12-18 보스)
  assert.strictEqual(kt.채널, '실버'); assert.deepStrictEqual(kt.채널비교.map(c => c.채널), ['레드', '실버']); assert(kt.채널비교[1].총 < kt.채널비교[0].총);
  // 몰아주기: 폰값 0원을 만들고 남은 지원금이 폰값이 남은 가족에게 — 준 합 ≥ 받은 합 · 받은 사람의 폰값이 그만큼 줄어듦 · 순마진(단가 기준)은 회선마다 그대로
  const 받 = kt.일등.고른.filter(c => c.받음 > 0), 줌 = kt.일등.고른.reduce((s, c) => s + (c.줌 || 0), 0);
  assert(받.length >= 1 && 줌 >= 받.reduce((s, c) => s + c.받음, 0)); 받.forEach(c => { assert.strictEqual(c.최종원금, c.기기.원금 - c.받음); assert.strictEqual(c.받음 % 10000, 0); });
  assert.strictEqual(규.표.길.find(x => x.이름 === '그대로 두고 자급제로 사기').총, 257848 * 24 + 3191200 + 1235100 * 3);
  // ③ 그날 보스가 정한 지원금·인터넷 구성을 넣으면 — 「모두 완전 무제한」 1등이 그날 실제 설계(엄마만 선택약정이 더 쌈)와 같은 모양
  process.argv.push('--보스값'); const 보 = await 돌리기(차트, '2026-12-18', 정정); process.argv.pop();
  const b = 보.표.길.find(x => x.이름 === '모두 KT로'), 무 = b.무제한일등;
  assert.strictEqual(무.결합, 'KT_프리미엄가족결합'); assert.strictEqual(무.베이스, '엄마');
  ['아빠', '아들1', '아들2'].forEach(n => { const c = 무.고른.find(x => x.이름 === n); assert.strictEqual(c.표시, '공통지원금 · 초이스110 (유튜브·폰케어 중 택1) → 7개월째 베이직80', n + ' ' + c.표시); });
  assert.strictEqual(무.고른.find(x => x.이름 === '딸').표시, '쓰던 폰 · 선택약정 · 베이직80');
  // 가입안내서 금액(정답지 기대)과 같은 달 요금: 아빠 82,500 → 60,000 · 아들 77,000 → 54,500 · 딸 34,500 · 인터넷 56,100 → 44,000
  const 달 = (m) => 무.구간값.find(g => g.부터 <= m && m <= g.까지);
  assert.deepStrictEqual([달(1).사람[1], 달(7).사람[1], 달(1).사람[2], 달(7).사람[2], 달(1).사람[4], 달(1).유선, 달(13).유선], [82500, 60000, 77000, 54500, 34500, 56100, 44000]);
  assert(b.일등.총 <= 무.총);
  // ④ 문서가 계산과 같은지
  for(const [r, f, 제] of [[규, 'docs/가족설계표_가족5.md', '가족 설계표 — 12-16 가족5 (엔진 기본 규칙)'], [보, 'docs/가족설계표_가족5_보스값.md', '가족 설계표 — 12-16 가족5 (그날 보스가 정한 지원금으로)']]){
    const 글 = 글쓰기(r, 제).replace(/· [\d.]+초\./, ''), 지금 = fs.readFileSync(path.join(R, f), 'utf8').replace(/· [\d.]+초\./, '');
    assert.strictEqual(지금, 글, f + ' 가 계산과 다릅니다 — tools/설계/가족설계표.js 로 다시 만드십시오');
  }
  console.log(`✔ 가족 설계표 — 상담차트 한 건에서 스스로: 안 ${규.표.안수.toLocaleString()}개 · 그날 지원금을 넣으면 「완전 무제한」 1등이 실제 설계와 같은 모양(요금 7칸 일치) · 문서 2개가 계산과 같음`);
})().catch(e => { console.error('✘', e.message); process.exit(1); });
