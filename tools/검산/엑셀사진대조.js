// 블랙문 엑셀 ↔ 같은 날 카톡 단가표 사진(Claude 보조 판독) — 칸마다 대조해 일치율 (보스 11-27 지시 14)
// + ON_LG 엑셀 ↔ 매장 LG 사진(ver.47) 차이표 (참셈 LG 단가표에는 반영 안 함)
// node tools/검산/엑셀사진대조.js [--check]  → docs/엑셀_사진_대조.md
'use strict';
const fs = require('fs'), path = require('path');
const 뿌리 = path.join(__dirname, '..', '..'), 폴더 = path.join(뿌리, 'tests', '정답지_단가표', '2026-11-27');
const c = require(path.join(뿌리, 'chamsem', 'load.js'))();
const 맞 = s => String(s || '').replace(/\s*\[[^\]]*\]\s*$/, '').replace(/\s+/g, '').toUpperCase();
const 유형 = { 신규: '010신규', '010신규': '010신규', MNP: 'MNP', 기변: '기변' };

function 사진칸(사진) {   // {구역|기종키|채널|구간|유형 → 값}
  const 칸 = new Map(), 이름들 = [];
  for (const z of 사진.구역) {
    const 구역 = /선택/.test(z.이름) ? '선택약정' : '공통지원금';
    const 열 = z.열.map(x => (typeof x === 'string' ? { 채널: null, 구간: x.split(' ')[0], 유형: 유형[x.split(' ')[1]] } : { 채널: x.채널, 구간: String(x.구간).replace(/구간$/, ''), 유형: 유형[x.유형] }));
    for (const r of z.줄) { 이름들.push(r.기종); 열.forEach((k, j) => 칸.set([구역, 맞(r.기종), k.채널 || '', k.구간, k.유형].join('|'), r.값[j])); }
  }
  return { 칸, 이름들: [...new Set(이름들)] };
}

async function 대조(통, 엑셀파일, 사진파일) {
  if (!fs.existsSync(path.join(폴더, 사진파일))) return { 통, 없음: `사진 판독 ${사진파일} 없음` };
  const 읽 = c.ctx.엑셀표읽기(await c.ctx.엑셀격자(new Uint8Array(fs.readFileSync(path.join(폴더, '엑셀', 엑셀파일)))));
  const 사 = 사진칸(JSON.parse(fs.readFileSync(path.join(폴더, 사진파일), 'utf8')));
  let 같음 = 0, 다름 = [], 사진에없음 = 0;
  for (const z of 읽.구역) for (const r of z.줄) {
    // 사진 이름이 잘린 경우(「…울트라 25」) — 엑셀 이름이 사진 이름으로 시작하면 같은 기종
    const 사진이름 = 사.이름들.find(n => 맞(n) === 맞(r.기종)) || 사.이름들.find(n => 맞(r.기종).startsWith(맞(n)) && 맞(n).length >= 6);
    z.열.forEach((k, j) => {
      const 키 = [z.이름, 사진이름 ? 맞(사진이름) : '?', 통 === 'KT' ? '' : k.채널, k.구간, k.유형].join('|');
      if (!사진이름 || !사.칸.has(키)) { 사진에없음++; return; }
      const a = r.값[j], b = 사.칸.get(키);
      if (a === b) 같음++; else 다름.push({ 구역: z.이름, 기종: r.기종, 채널: k.채널, 구간: k.구간, 유형: k.유형, 엑셀: a, 사진: b });
    });
  }
  return { 통, 같음, 다름, 사진에없음, 비교: 같음 + 다름.length };
}

async function LG차이() {
  const 읽 = c.ctx.엑셀표읽기(await c.ctx.엑셀격자(new Uint8Array(fs.readFileSync(path.join(폴더, '엑셀', 'BCRM_ON_LG_2026-11-27.xlsx')))));
  const 정답 = JSON.parse(fs.readFileSync(path.join(폴더, '정답.json'), 'utf8'));
  // 사진 LG ver.47 정답 칸: 경로 [유통망, 기종, 구간, 열] — 엑셀 115군 ↔ 사진 115 그룹, 105군·95군 ↔ 사진 1그룹
  const 칸 = new Map();
  const 사진 = (정답.묶음 || 정답.사진 || []).flatMap ? null : null;
  const 모든 = [];
  const 걷 = o => { if (Array.isArray(o)) return o.forEach(걷); if (o && typeof o === 'object') { if (Array.isArray(o.경로) && o.경로[0] === '유통망') 모든.push(o); Object.values(o).forEach(걷); } };
  걷(정답);
  // 사진 표의 기종 이름(「플립8-256」)을 공통 이름(스마트초이스 별칭 「갤럭시 Z 플립8 256GB」)으로 바꿔 엑셀 이름과 맞춤
  const 공통 = k => c.run(`공통기종('LG', ${JSON.stringify(k)})`);
  모든.forEach(x => { 칸.set([맞(공통(x.경로[1])), x.경로[2], x.경로[3]].join('|'), x.값); 칸.set([맞(x.경로[1]), x.경로[2], x.경로[3]].join('|'), x.값); });
  const 그룹 = { '115군': '115', '105군': '1', '95군': '1' }, 열 = { MNP: 1, 기변: 2 };
  const 줄 = [];
  for (const z of 읽.구역) for (const r of z.줄) z.열.forEach((k, j) => {
    const 키 = [맞(r.기종), 그룹[k.구간], 열[k.유형]].join('|');
    줄.push({ 구역: z.이름, 기종: r.기종, 구간: k.구간, 유형: k.유형, ON_LG: r.값[j], 매장사진: 칸.has(키) ? 칸.get(키) : '사진에 없음' });
  });
  return { 줄, 사진칸수: 모든.length };
}

(async () => {
  const kt = await 대조('KT', 'BCRM_KT_레드_2026-11-27.xlsx', 'KT_사진판독.json');
  const sk = await 대조('SK', 'BCRM_SK_통합_2026-11-27.xlsx', 'SK_사진판독.json');
  const lg = await LG차이();
  const 율 = x => (x.비교 ? (100 * x.같음 / x.비교).toFixed(1) + '%' : '—');
  const L = ['# 블랙문 엑셀 ↔ 카톡 단가표 사진 대조 (2026-11-27)', '',
    '> `node tools/검산/엑셀사진대조.js`가 만듭니다. 사진 값은 Claude 보조 판독(엑셀을 보지 않고 따로 읽음) · 엑셀은 `tests/정답지_단가표/2026-11-27/엑셀/`.', '',
    '| 통신사 | 비교한 칸 | 같음 | 다름 | 일치율 | 사진에 없는 엑셀 칸 |', '|---|---|---|---|---|---|'];
  for (const x of [kt, sk]) L.push(x.없음 ? `| ${x.통} | — | — | — | — | ${x.없음} |` : `| ${x.통} | ${x.비교} | ${x.같음} | ${x.다름.length} | **${율(x)}** | ${x.사진에없음} |`);
  for (const x of [kt, sk]) if (!x.없음 && x.다름.length) {
    L.push('', `## ${x.통} 다른 칸 (${x.다름.length})`, '', '| 구역 | 기종 | 채널 | 구간 | 유형 | 엑셀 | 사진 |', '|---|---|---|---|---|---|---|');
    x.다름.slice(0, 200).forEach(d => L.push(`| ${d.구역} | ${d.기종} | ${d.채널} | ${d.구간} | ${d.유형} | ${d.엑셀 ?? '빈칸'} | ${d.사진 ?? '빈칸'} |`));
  }
  const lg같 = lg.줄.filter(x => x.ON_LG === x.매장사진).length, lg비 = lg.줄.filter(x => typeof x.매장사진 === 'number').length;
  L.push('', '## ON_LG 엑셀 ↔ 매장 LG 사진(ver.47) 차이표 — 참셈 LG 단가표에는 반영 안 함 (보스 11-27)', '',
    `- ON_LG는 채널 LG-A3 · 구간 3개(115군·105군·95군) · 신규 칸 없음. 매장 사진은 그룹 6개(115·1~5) · 신규/MNP/기변.`,
    `- 같은 기종·비슷한 구간(115군↔115그룹 · 105군·95군↔1그룹)으로 맞춰 본 칸 ${lg비}개 중 같은 값 ${lg같}개. 사진 정답 칸 ${lg.사진칸수}개.`, '',
    '| 구역 | 기종 | 구간 | 유형 | ON_LG 엑셀 | 매장 사진 |', '|---|---|---|---|---|---|');
  lg.줄.forEach(x => L.push(`| ${x.구역} | ${x.기종} | ${x.구간} | ${x.유형} | ${x.ON_LG ?? '빈칸'} | ${x.매장사진 ?? '빈칸'} |`));
  const 글 = L.join('\n') + '\n', 파일 = path.join(뿌리, 'docs', '엑셀_사진_대조.md');
  const 요약 = { KT: kt.없음 ? null : { 비교: kt.비교, 같음: kt.같음 }, SK: sk.없음 ? null : { 비교: sk.비교, 같음: sk.같음 }, LG비교: lg비, LG같음: lg같 };
  if (process.argv.includes('--check')) console.log(JSON.stringify({ 같: fs.existsSync(파일) && fs.readFileSync(파일, 'utf8') === 글, ...요약 }));
  else { fs.writeFileSync(파일, 글); console.log(JSON.stringify(요약)); }
})();
