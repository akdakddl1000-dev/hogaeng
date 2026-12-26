// 인터넷(유선)·유심단독 단가표 → 지원금 → 가족 설계표 (2026-12-26)
// ① 옮긴 표가 원본 사진과 칸마다 같은지  ② 손님 요금(와이파이·셋톱·결합)이 실물과 같은지  ③ 지원금 계산  ④ 고른 구성이 전부 섞어 센 것과 같은지  ⑤ 새는 것
const assert = require('assert'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
const {CSV} = require(path.join(R, 'tools/설계/오늘자료.js')), J = f => JSON.parse(fs.readFileSync(path.join(R, f), 'utf8'));
const 표 = f => CSV(fs.readFileSync(path.join(R, 'tests/정답지_단가표/유선유심', f), 'utf8')).slice(1).filter(r => r[0]);
(async () => {
  // ① 원본 사진과 대조 — 사진에서 읽은 값은 여기 따로 적거나(LG·KT 유심) 11-27에 따로 판독해 둔 창고 값(SK)
  const 창 = J('chamsem/창고/값/유선정책_2026-11-27.json').값, 다름 = []; let sk칸 = 0;
  { const 줄 = 표('유선_SK_2026-12-21_0000.csv'), 속 = {'기가인터넷 1GB': '기가인터넷 1GB', '기가라이트 500MB': '기가라이트 500MB', '광랜 100MB': '광랜인터넷 100MB'};
    for(const r of 줄){ const 묶 = 창.SK.RB[`${속[r[3]]} (${r[4] === 'TV 없음' ? '단독' : '인터넷+TV'})`], 값 = 묶.TV[r[4]][창.SK.RB열.indexOf(r[1] + ' ' + r[6])]; sk칸++;
      if(Math.round(값 * 10000) !== +r[7]) 다름.push(`${r[1]} ${r[3]} ${r[4]} ${r[6]} ${값}→${+r[7] / 10000}`); } }
  assert.strictEqual(sk칸, 126);
  assert(다름.length === 6 && 다름.every(x => { const m = x.match(/^SK-T4 기가인터넷 1GB (?:BTV MAX|TV ALL|TV ALL \+) \S+ ([\d.]+)→([\d.]+)$/); return m && +m[2] - +m[1] === 1; }), 'SK: 11-27 사진과 다른 칸은 T4 1GB 위 세 등급 6칸이 나란히 1만 원 오른 것뿐 — ' + 다름.join(' / '));
  { const 사진 = {'1GB': [140, 112, 110, 82, 73, 73, 45, 50, 43, 40], '500MB': [128, 100, 98, 70, 62, 62, 35, 40, 43, 40], '100MB': [72, 72, 42, 42, 34, 34, 19, 25, 34, 31]};   // LG_유선_ver3_2026-12-11.png
    const 열 = ['IOT포함·MNP', 'IOT포함·신규', 'IOT미포함·MNP', 'IOT미포함·신규', '후결합', '미결합', '와이파이기본', '스마트이상', '재약정·M+I+T', '재약정·M+I'], 줄 = 표('유선_LG_2026-12-11_0000.csv'); assert.strictEqual(줄.length, 30);
    줄.forEach(r => assert.strictEqual(+r[7], 사진[r[3]][열.indexOf(r[6])] * 10000, r.join('|'))); }
  { const 사진 = {'37K': [18, 5], '55K': [25, 15], '61K': [25, 20], '69K': [30, 25], '90K': [35, 30], '무약정': [3, 3]};   // 창고/원문/2026-12/KT_중고가입_유심단독_정책_2026-12-01.png
    표('유심_KT_2026-12-01_1000.csv').forEach(r => assert.strictEqual(+r[7], 사진[r[5]][r[6] === 'MNP' ? 1 : 0] * 10000, r.join('|'))); }

  const 참셈 = require(path.join(R, 'chamsem/load.js'))(), 자료 = await require(path.join(R, 'tools/설계/오늘자료.js'))(참셈, '2026-12-18'), C = 참셈.ctx;
  const 옵 = 자료.옵션, 유유 = 옵.유선유심; assert.deepStrictEqual(Object.keys(유유).sort(), ['KT', 'LG', 'SK']);
  assert.strictEqual(new Set(유유.SK.유선['SK-T2'].줄.map(r => r[1])).size, 7, 'SK는 TV 등급 여섯 + 없음이 전부 있어야 함');
  // ② 손님 요금 — LG 단가표의 요금 예시 16칸 (IOT 8,800 · 안심보상 +6,600 · 사운드바2 +4,400) · KT는 12-16 가입안내서 (사운드바 +4,400)
  { const 예 = {방: {참: {1000: 52800, 500: 50600}, 투: {1000: 55000, 500: 49500}}, 프: {참: {1000: 49500, 500: 47300}, 투: {1000: 51700, 500: 46200}}}, 덧 = [0, 6600, 4400, 11000], 사진 = {방참1000: [52800, 59400, 57200, 63800], 방투1000: [55000, 61600, 59400, 66000], 방참500: [50600, 57200, 55000, 61600], 방투500: [49500, 56100, 53900, 60500]};
    const 할 = (결, 속) => { const u = {있음: true, 속도: 속, 요금: 50000, iptv: 1}; return C.결합계산({통신사: 'LG', 결합: 결, 기간: 24, 추가할인: [], 켜진정책: [], 유선: u, 사람: [1, 2].map(n => ({이름: 'p' + n, 나이: null, 베이스: n === 1, 요금제정가: 85000, 선약: true, 선약경과월: 0, 월할부금: 0, 할부잔액: 0, 약정개월: 24}))}).인터넷할인; };
    let 칸 = 0; for(const [tv, 이름] of [['방', '기본형 방송패스'], ['프', '프리미엄']]) for(const [결, 키] of [['참', 'LG_참쉬운'], ['투', 'LG_투게더']]) for(const 속 of [1000, 500]){
      const 우리 = C.설계표_유선요금(옵.유선손님요금.LG, 'LG', 속, 이름, 1, true) + 8800 - 할(키, 속); assert.strictEqual(우리, 예[tv][결][속], `LG ${이름} ${결} ${속}`);
      덧.forEach((d, i) => { 칸++; if(tv === '방') assert.strictEqual(우리 + d, 사진[tv + 결 + 속][i]); }); }
    assert.strictEqual(칸, 32); }
  assert.strictEqual(C.설계표_유선요금(옵.유선손님요금.KT, 'KT', 1000, '모든G', 1, true) + 4400, 61600);
  assert.strictEqual(C.설계표_유선요금(옵.유선손님요금.KT, 'KT', 500, '베이직', 1, true) + 4400, 49500);
  assert.strictEqual(C.설계표_유선설치(옵.유선손님요금.KT, 1), 56200, '12-16 안내서의 주중 설치비');

  // ③ 지원금 = 단가 + 조건 − (20만 + 5천)/0.86, 만 원 내림
  const 사 = (이름, 더) => Object.assign({이름, 통신사: 'LG', 요금: 60000, 요금제정가: 85000, 선약중: true, 사용GB: 30, 앱위약금: 0, 새폰: true, 기종: '갤럭시 S26', 할부개월: 24}, 더);
  const 가 = (T0, 속도, tv, 사람, 더) => Object.assign({오늘: '2026-12-18', 기간: 36, 사람, 유선: {있음: true, 통신사: T0, 속도, tv, 요금: 50000}, 자급제가: {}}, 더);
  const 구성 = (가족, T, 채널, 종류, 옵션) => { const 못 = []; const v = C.설계표_유선구성(가족, T, 옵션 || 옵, {종류, 채널, 할인은: () => 0}, 못); return {v, 못}; };
  const 찾 = (o, 이름) => o.v.find(x => x.이름 === 이름);
  { const o = 구성(가('LG', 1000, 1, [사('a')]), 'KT', '실버', 'KT_총액결합'), k = 찾(o, '1G + TV 모든G → 500M + TV 베이직'); assert.strictEqual(k.RB합, 1080000); assert.strictEqual(k.지원금, 840000); assert.strictEqual(k.단계[1].부터, 13); assert(k.순마진 >= 200000 && k.순마진 < 208600);
    assert.strictEqual(찾(구성(가('LG', 1000, 1, [사('a', {통신사: 'KT'})]), 'KT', '실버', 'KT_총액결합'), '1G + TV 모든G').지원금, 670000, '번호이동이 없으면 신규기변 칸(91만)'); }
  { const o = 구성(가('KT', 500, 1, [사('a', {통신사: 'KT'})]), 'LG', null, 'LG_투게더'); // 110 − 사운드바 없음 7 + 번호이동 3차 10 [− VOD군 10 · 미만 20]
    assert.deepStrictEqual(['기본형 방송패스', '프리미엄', '실속형'].map(t => 찾(o, '1G + TV ' + t).RB합), [1130000, 1030000, 930000]); assert.strictEqual(찾(o, '1G + TV 프리미엄 → 500M + TV 실속형').단계[1].부터, 10);
    assert.strictEqual(찾(구성(가('KT', 500, 1, [사('a', {통신사: 'KT', 새폰: false})]), 'LG', null, 'LG_투게더'), '1G + TV 기본형 방송패스').RB합, 1030000, '유심만 옮기면 3차 10만은 제외');
    assert.strictEqual(찾(구성(가('KT', 500, 0, [사('a', {통신사: 'KT'})]), 'LG', null, 'LG_참쉬운'), '500M').RB합, 490000, '단품 35 + 휴대폰 동시판매 14'); }
  { const o = 구성(가('LG', 100, 1, [사('a')]), 'SK', 'SK-T2', 'SK_요즘가족'); assert.strictEqual(찾(o, '500M + TV 스탠다드').RB합, 785000 + 80000, 'S26 번호이동 + 500M + TV = 모델별 8만'); assert.strictEqual(찾(o, '100M + TV 이코노미').RB합, 420000); assert.strictEqual(찾(o, '500M + TV 스탠다드 → 100M + TV 이코노미').단계[1].부터, 11); }
  // 못 뺄 때는 0으로 두고 이유를 말함: 기한 · 결합 없음 · 새 개통 없음
  { const 늦 = 구성(가('LG', 500, 1, [사('a')], {오늘: '2026-12-26'}), 'KT', '실버', 'KT_총액결합'); assert(늦.v.every(x => x.지원금 === 0) && /기한\(7일\)/.test(늦.못[0]), 늦.못.join());
    assert(구성(가('LG', 500, 1, [사('a')]), 'KT', '실버', null).v.every(x => x.지원금 === 0));
    assert(/새로 개통하지 않아/.test(구성(가('LG', 500, 1, [사('a', {통신사: 'KT', 새폰: false})]), 'KT', '실버', 'KT_총액결합').못[0])); }
  // 유심만: 구간표의 구간으로 칸을 찾음 · 12만 2,093원 빼고 만 원 내림 · 결합 추가금은 결합할 때만(청소년 회선은 안 붙임) · 기한
  { const 못 = [], 유 = (T, 채널, 이름, 더, 오늘) => { const p = 사('a', Object.assign({통신사: 'X', 새폰: false}, 더)); const r = C.설계표_유심지원(가('LG', 500, 1, [p], {오늘: 오늘 || '2026-12-18'}), p, T, 채널, 이름, 옵, 못); return [r.지원, r.지원결합, r.칸]; };
    assert.deepStrictEqual(유('KT', '실버', '초이스90'), [170000, 320000, '90K']); assert.deepStrictEqual(유('KT', '실버', '초이스90', {청소년: true}), [170000, 170000, '90K']);
    assert.deepStrictEqual(유('LG', null, '데이터플랜MAX').slice(0, 2), [90000, 240000]); assert.strictEqual(못.length, 0);
    assert.deepStrictEqual(유('KT', '레드', '초이스90').slice(0, 2), [0, 0]); assert(/기한/.test(못[0]), '레드 유심 표(12-01)는 12-18에 기한 지남'); }

  // ④ 결합 종류마다 고른 구성 = 구성을 하나씩 못 박아 전부 세었을 때의 가장 싼 값 (36개월 · 세 통신사)
  let 센 = 0;
  for(const [T, T0, 사람, 속, tv] of [['KT', 'LG', [사('a'), 사('b', {새폰: false, 사용GB: 200})], 1000, 1], ['LG', 'KT', [사('a', {통신사: 'KT'}), 사('b', {통신사: 'KT', 새폰: false})], 500, 1], ['SK', 'LG', [사('a', {새폰: false})], 100, 2], ['LG', 'KT', [사('a', {통신사: 'KT'})], 100, 0]]){
    const 가족 = 가(T0, 속, tv, 사람), 채널 = T === 'KT' ? '실버' : T === 'SK' ? 'SK-T2' : null, 조 = {통신사: [T], 채널}, 답 = C.가족설계표(가족, Object.assign({}, 옵, {조건: 조})).길.find(g => g.통신사 === T);
    assert.strictEqual(답.상태, '계산', JSON.stringify(답.못)); assert(답.검산.같음); let 최 = Infinity;
    const 종류 = 답.일등.결합, 전 = 구성(가족, T, 채널, 종류).v; assert(전.length >= 2);
    for(const x of 전){ const g = C.가족설계표(가족, Object.assign({}, 옵, {조건: 조, 유선옮김: {[T]: {단계: x.단계, 지원금: x.지원금 - x.설치비}}})).길.find(g => g.통신사 === T); 최 = Math.min(최, g.총); 센++; }
    assert.strictEqual(답.총, 최, `${T}: 고른 구성 ${답.유선.이름} ${답.총} · 전부 센 최저 ${최}`);
    // ⑤ 풀이 합 = 합계 · 손님 사본에 단가·마진 없음
    assert.strictEqual(Object.values(답.풀이).reduce((a, b) => a + b, 0), 답.총);
    const 손 = JSON.stringify(C.설계표_손님용(C.가족설계표(가족, Object.assign({}, 옵, {조건: 조})))); assert(!/RB|마진|연계"|조건":\["/.test(손), '손님 사본에 단가가 샘');
  }
  console.log(`✔ 인터넷·유심 단가표 — 사진 대조: LG 30칸 · KT 유심 12칸 같음, SK 126칸 중 120칸 같음(11-27 사진보다 T4 1GB 6칸이 1만 원 오름) · LG 요금 예시 16칸·KT 12-16 안내서 인터넷 요금 원 단위 같음 · 지원금 만 원 단위 · 구성 ${센}가지를 하나씩 못 박아 센 최저 = 고른 값 · 기한 지난 표는 안 뺌 · 손님 사본에 단가 없음`);
})().catch(e => { console.error(e); process.exit(1); });
