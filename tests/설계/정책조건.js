// 별도정책 추가·차감 (node tests/설계/정책조건.js) — CRM 「정책조건」 탭 원본(12-24)을 엔진에 붙였을 때
// 실물 대조: SK 요약합산본 사진 4장(2026-11-27)의 칸마다 적힌 「추가지원금 정책 + 부가합산 + ZEM」과 조건으로 낸 합이 같은지. 조건 표와 사진은 서로 다른 때 따로 옮긴 것입니다.
const assert = require('assert'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
const {CSV} = require(path.join(R, 'tools/설계/오늘자료.js'));
const 폴 = path.join(R, 'tests/정답지_단가표/정책조건'), 조 = CSV(fs.readFileSync(path.join(폴, fs.readdirSync(폴).filter(f => /^정책조건_/.test(f)).sort().pop()), 'utf8'));
const 참 = require(path.join(R, 'chamsem/load.js'))(), 부 = (식, 값) => { 참.ctx.__v = 값; return JSON.parse(참.run(`JSON.stringify(${식})`)); };
참.ctx.__조 = 조;
const 붙 = (줄, 채널) => { 참.ctx.__줄 = 줄; 참.run(`["SK","KT","LG"].forEach(T=>{const t=단가표고르기(T).표; delete t.값.정책조건; 정책조건_붙이기(t, __줄, (${JSON.stringify(채널 || {})})[T]||null)})`); };
const 채 = {KT: 'KT-레드', LG: 'LG-안성'};
붙(조, 채);

// ① SK 요약합산본 사진 (추가지원금 20만 · 「부가합산」 칸이 있는 표는 부가 전부 가입, 제목이 「부가서비스 별도」인 저가 표는 부가를 빼고 비교)
const 요 = JSON.parse(fs.readFileSync(path.join(R, 'tests/정답지_단가표/2026-11-27/SK_요약합산.json'), 'utf8'));
let 칸 = 0; const 다 = [];
for(const 표 of 요.표) for(const [기종, 칸들] of Object.entries(표.줄)) 칸들.forEach((v, i) => { if(!v) return; 칸++;
  const 열 = 표.열[i], 젬 = 표.칸모양.includes('ZEM 정책'), 부가 = 표.칸모양.includes('부가합산'), 구간 = (표.제목.match(/([PIFLMRS])구간/) || [])[1] || 'M';
  const c = {기종, 구간, 채널: 열.split(' ')[0], 유형: /MNP/.test(열) ? 'MNP' : /기변/.test(열) ? '기변' : '010신규', 개통방식: /공통/.test(열) ? '공통지원금' : '선택약정', 요금제이름: 젬 ? 'ZEM플랜 스마트' : '', 개통일: '2026-11-27', 부가};
  const 합 = 부(`(()=>{const 표=단가표고르기("SK").표, 켜진정책=표.값.정책조건.줄.filter(r=>r.가입형 && __v.부가).map(r=>r.id), g=정책조건_고르기("SK", 표, {...__v, 켜진정책}); return g.고정.filter(r=>__v.부가 || !r.미유치).reduce((s,r)=>s+r.금액,0)+정책조건_지원금(g.구간형, 200000).원})()`, c) / 10000;
  const 기대 = Math.round((v[0] - v[1]) * 10) / 10; if(합 !== 기대) 다.push(`${표.제목} ${기종} ${열}: 사진 ${기대} · 조건 ${합}`); });
assert.strictEqual(다.length, 0, `SK 요약합산 다른 칸 ${다.length}/${칸}: ` + 다.slice(0, 4).join(' | ')); assert(칸 > 200);

// ② 11-27 별도정책 사진을 따로 옮긴 창고 값과 — 기종 × 유형 × 추가지원금 0~40만 원이 전부 같은지 (KT · SK)
let 견 = 0; const 다2 = 부(`(()=>{const o=[]; for(const T of ["SK","KT"]) for(const m of 기종목록값(T)) for(const u of ["010신규","MNP","기변"]) for(const w of ["선택약정","공통지원금"]) for(let s=0;s<=400000;s+=10000){
  const a=별도정책가산(창고.별도정책가산[T], m, u, w, s).원, b=정책조건_지원금(정책조건_고르기(T, 단가표고르기(T).표, {기종:m, 구간:T==="SK"?"L":"61K", 채널:"SK-T2", 유형:u, 개통방식:w, 요금제이름:"성인 요금제", 개통일:"2026-11-27"}).구간형, s).원;
  o.n=(o.n||0)+1; if(a!==b) o.push([T,m,u,w,s,a,b].join(" ")); } return {n:o.n, 다:o}; })()`);
견 = 다2.n; const 남 = 다2.다.filter(x => !/아이폰 AIR/.test(x));   // 아이폰 AIR: 11-27 창고 판독에는 없고 조건 표에는 있음 (정책④)
assert.strictEqual(남.length, 0, `11-27 창고 값과 다름 ${남.length}: ` + 남.slice(0, 4).join(' | '));

// ③ 손으로 센 값: RB 액면에서 원문 조건을 더하고 뺀 값 · 두 번 세지 않음
const 셈 = (c, 유형) => 부(`기기값계산({켜진정책:[], 공통지원금입력:100000, 출고가입력:1254000, 개통일:"2026-12-24", ...__v}, ${JSON.stringify(유형)})`, c), 차 = r => r.RB합 - r.RB;
const LG = {통신사: 'LG', 기종: 'S26', 구간: '1', 요금제이름: '플러스플랜95'};
assert.strictEqual(차(셈({...LG, 개통방식: '선택약정'}, 'MNP')), -60000 - 30000 + 30000, 'LG S26 번호이동 선약: 차감 6만 · 부가 셋 안 함 3만 · 유통망 20만↑ +3만');
assert.strictEqual(차(셈({...LG, 개통방식: '공통지원금'}, '기변')), -20000 - 30000 + 30000, 'LG S26 기변 공통: 95군 −2만 · 부가 −3만 · 유치 +3만');
assert.strictEqual(차(셈({...LG, 요금제이름: '플러스플랜105', 개통방식: '공통지원금'}, '기변')), 0, '105군은 95군 차감이 없음');
assert.strictEqual(차(셈({...LG, 개통방식: '공통지원금', 매장지원금조정: 90000}, 'MNP')), -30000 - 20000, 'LG 추가지원금 10만 미만이면 −2만');
assert.strictEqual(차(셈({...LG, 개통방식: '공통지원금', 출고가입력: 150000}, 'MNP')), -30000 - 20000, '남은 기기값이 5만 원이면 적을 수 있는 추가지원금도 5만 원 → 10만 미만');
const KT = {통신사: 'KT', 기종: '갤럭시 S26 256GB', 구간: '110K', 요금제이름: '초이스110', 개통방식: '선택약정'};
assert.strictEqual(차(셈(KT, 'MNP')), -40000 + 30000, 'KT 선약: 필수팩·보험 안 함 −4만 · 추가지원금 10만↑ +3만');
const 필 = 부(`단가표고르기("KT").표.값.정책조건.줄.find(r=>r.항목==="부가 필수팩 유치").id`);
assert.strictEqual(차(셈({...KT, 켜진정책: [필]}, 'MNP')), 40000 - 10000 + 30000, '필수팩을 켜면 +4만이고 미유치 −3만은 없음');
assert.strictEqual(차(셈({...KT, 요금제이름: ''}, 'MNP')), -10000, '요금제 이름을 몰라도 정해지는 것은 셈');
assert(!/단말 차감/.test(JSON.stringify(셈(KT, 'MNP').내역)) && 셈(KT, 'MNP').정책직접확인.some(x => /13개월 미만/.test(x)), '사용 N은 세지 않고 직접 확인으로');
const SK = {통신사: 'SK', 기종: '갤럭시 S26 256GB', 구간: 'P', 채널: 'SK-T2', 요금제이름: '베스트 109', 개통방식: '선택약정', 매장지원금조정: 100000};
const sk = c => 부(`(()=>{const g=정책조건_고르기("SK", 단가표고르기("SK").표, {개통일:"2026-12-24", 유형:"MNP", ...__v}); return g.고정.reduce((s,r)=>s+r.금액,0)+정책조건_지원금(g.구간형, __v.s).원})()`, c);
assert.deepStrictEqual([sk({...SK, s: 140000}), sk({...SK, s: 150000}), sk({...SK, s: 150000, 채널: 'SK-T4'}), sk({...SK, s: 150000, 채널: 'SK-본점'})], [-20000, 30000, 50000, -50000], 'SK 15만 경계 · T4는 미유치 차감 없음 · 본점은 본점 조건만(20만 미설정 −5만)');
assert.deepStrictEqual(['2026-12-07', '2026-12-08', '2026-12-21', '2026-12-22'].map(개통일 => sk({...SK, 유형: '010신규', 구간: 'S', 요금제이름: 'ZEM플랜 스마트', 기종: 'ZEM폰 포켓몬 에디션 3', 개통일, s: 0})), [150000, 100000, 100000, 200000], 'ZEM플랜 스마트: 적용 기간대로');

// ④ 못 읽은 줄이 걸리면 0으로 세지 않음 · 전액무효 · 조건 표가 아니면 안 붙음
const 고친 = (f) => 조.map((r, i) => { const x = r.slice(); if(i) f(x); return x; });
붙(고친(x => { if(x[4] === '부가 보험 미유치') x[5] = '문의'; }), 채);
{ const r = 셈(KT, 'MNP'); assert(r.확인필요 && /부가 보험 미유치/.test(r.왜), '금액을 못 읽으면 확인 필요'); }
붙(고친(x => { if(x[4] === '부가 보험 미유치') x[11] = '보험(('; }), 채); assert(셈(KT, 'MNP').확인필요, '조건식을 못 읽으면 확인 필요');
붙(고친(x => { if(x[4] === '부가 보험 미유치') x[5] = '전액무효'; }), 채); { const r = 셈(KT, 'MNP'); assert.deepStrictEqual([r.RB합, r.매장지원금], [0, 0], '전액무효면 정책 0'); }
붙([['사용', '통신사'], ['Y', 'KT']], 채); assert.strictEqual(부('단가표고르기("KT").표.값.정책조건===undefined'), true);
console.log(`✔ 별도정책 추가·차감 — SK 요약합산본 사진 ${칸}칸과 같음 · 11-27 별도정책 사진(KT·SK) ${견.toLocaleString()}번 같음 · LG·KT·SK 손계산 · 경계 금액 · 적용 기간 · 못 읽은 줄은 확인 필요`);
