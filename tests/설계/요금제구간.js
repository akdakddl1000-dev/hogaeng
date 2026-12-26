// 요금제 → 단가표 구간 (node tests/설계/요금제구간.js) — 통신사 구간표 원본(CRM 「요금제구간」 2026-12-23)·단가표 사진 머리글과 대조
const assert = require('assert'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
const c = require(path.join(R, 'chamsem/load.js'))([]), J = s => JSON.parse(c.run(`JSON.stringify(${s})`));
const DB = J('요금제DB.통신사'), 구 = (T, n) => (DB[T].find(p => p.name === n) || {}).band;
// ① 구간표 원본에 이름이 그대로 있는 요금제는 전부 같은 구간 (띄어쓰기만 무시 · 만드는 도구를 거치지 않고 CSV를 다시 읽음)
const 고 = s => s.replace(/\s/g, ''), 원본 = {}; fs.readFileSync(path.join(R, 'chamsem/창고/원문/2026-12/요금제구간_2026-12-23_1330.csv'), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).slice(1).forEach(l => {
  const m = /^([^,]+),("(?:[^"]|"")*"|[^,]*),([^,]*),/.exec(l); if(m) 원본[{SKT: 'SK', KT: 'KT', 'LG U+': 'LG'}[m[1]] + '|' + 고(m[2].replace(/^"|"$/g, ''))] = m[3]; });
const KT칸 = {'90K': '61K', '69K': '61K', '55K': '37K', '37K미만': null}, LG칸 = {'115K': '115', '95K': '1', '75K': '2', '61K': '3', '44K': '4', '33K': '5'};
let 같 = 0; for(const T in DB) DB[T].forEach(p => { const o = 원본[T + '|' + 고(p.name)]; if(o === undefined) return;
  assert.strictEqual(p.band, T === 'SK' ? o.replace('구간', '') : T === 'KT' ? (o in KT칸 ? KT칸[o] : o) : LG칸[o], `${T} ${p.name}`); 같++; });
assert(같 >= 90, `이름이 그대로 맞은 요금제 ${같}`);
// ② LG: 단가표 머리글의 「군」 목록(사진 ver.47)과 구간표의 요금제군이 같은 그룹
let 군수 = 0; const LG = J('구간목록("LG")'); DB.LG.forEach(p => { if(!p.gun || p.gun < 33) return; const g = LG.find(g => g.코드 === p.band); assert(g.군.some(x => x.includes(p.gun + '군') || x.replace(/[^\d/]/g, '').split('/').includes(String(p.gun))), `${p.name} ${p.gun}군 ↔ ${g.이름}`); 군수++; });
assert(군수 > 40, `군 대조 ${군수}`);
// ③ 못 찾은 것은 짐작하지 않고 셈에서 빠짐
const 모름 = Object.keys(DB).flatMap(T => DB[T].filter(p => p.band === '?').map(p => T + ' ' + p.name)); assert.deepStrictEqual(모름, ['SK ZEM플랜 퍼펙트', 'LG LTE 표준']);
assert.deepStrictEqual([구('SK', '베스트 89'), 구('SK', '라이트 79'), 구('SK', '라이트 55 (청년)'), 구('KT', '베이직80 (65+덤)'), 구('KT', '베이직1.4GB')], ['F', 'L', 'R', '61K', null]);
// ④ KT 단가표 주의(11-27 사진): 유튜브·폰케어만 110K, 그 외 초이스110은 100K
const 초 = DB.KT.find(p => p.name === '초이스110'); assert.strictEqual(초.band, '100K'); assert.deepStrictEqual(초.bandOpt, {'110K': ['유튜브 프리미엄', '폰케어']});
const 시 = J('설계표_시작후보("KT", {사용GB:null}, false)'); assert.strictEqual(시.find(s => s.구간 === '110K').이름, '초이스110 (유튜브·폰케어 중 택1)'); assert.strictEqual(시.find(s => s.구간 === '100K').이름, '베이직100');
assert.strictEqual(J('설계표_시작후보("SK", {사용GB:null}, false)').find(s => s.구간 === 'F').이름, '베스트 89');
// ⑤ 정가만 알 때 · 이름과 정가가 어긋날 때
const 추 = (...a) => c.ctx.구간추정(...a);
assert.deepStrictEqual([추('KT', 110000), 추('KT', 115000), 추('KT', 33000), 추('SK', 79000), 추('SK', 75000), 추('SK', 20000), 추('LG', 85000)], ['100K', '110K', null, 'L', 'F', null, '2']);
assert.strictEqual(추('SK', 79000, '베스트 89'), 'L', '정가를 손으로 고쳤으면 옛 이름을 쓰지 않음');
// ⑥ LG 「85군↑ 유치 +3만」 — 데이터플랜MAX(85군)는 붙고 150GB(75군)는 안 붙음 (LG 단가표 원문: 85군(주니어포함) 이상)
(async () => { await require(path.join(R, 'tools/설계/오늘자료.js'))(c, '2026-12-18');
  const 붙 = 요 => { c.ctx.__요 = 요; return c.run(`정책조건_고르기("LG", 단가표고르기("LG").표, {기종:"S26", 구간:"2", 유형:"MNP", 개통방식:"선택약정", 요금제이름:__요, 개통일:"2026-12-18"}).구간형.some(r=>/85군/.test(r.항목))`); };
  assert.strictEqual(붙('데이터플랜MAX'), true); assert.strictEqual(붙('데이터플랜MAX (청소년)'), true); assert.strictEqual(붙('데이터플랜150GB'), false);
  console.log(`   ✔ 요금제 구간: 구간표 이름 그대로 ${같}개 같음 · LG 군 ${군수}개 같음 · 모름 ${모름.length}개(짐작 안 함) · 초이스110 유튜브·폰케어만 110K · LG 85군↑`);
})().catch(e => { console.log('✘', e.message); process.exit(1); });
