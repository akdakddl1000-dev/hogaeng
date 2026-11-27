// 레인보우 요금제표 14장 판독 ↔ data/carriers.json 요금제 — 이름·월정액이 같으면 「확인됨」, 한쪽만 있으면 「예상」(사진에 없음/목록에 없음), 값이 다르면 「다름」
// node tools/검산/레인보우요금제.js [--check]  → docs/레인보우_요금제_대조.md
'use strict';
const fs = require('fs'), path = require('path');
const 뿌리 = path.join(__dirname, '..', '..');
const 판독 = JSON.parse(fs.readFileSync(path.join(뿌리, 'chamsem', '창고', '값', '레인보우_요금제표_2609.json'), 'utf8'));
const 목록 = JSON.parse(fs.readFileSync(path.join(뿌리, 'data', 'carriers.json'), 'utf8')).plans;
const 키 = s => String(s || '').replace(/\s+/g, '').replace(/[()（）\[\]]/g, '').replace(/[+＋]/g, '+').toLowerCase();
const 원 = n => (n == null ? '—' : Number(n).toLocaleString('ko-KR'));
const 결과 = { 확인됨: [], 다름: [], 목록에없음: [], 사진에없음: [], 못읽음: [] };
// 사진의 구분 → carriers.json group (이름이 다른 것만)
const 구분맞춤 = { KT: { '키즈(어린이)': ['키즈'], 'LTE Y 군인': ['LTE Y군인'], 'LTE 성인': ['LTE 성인', 'LTE Y'], 'LTE 청소년/어린이': ['LTE 청소년', 'LTE 어린이'] },
  LG: { 'LTE 청소년/어린이': ['LTE 어린이'] }, SK: {} };
const 바탕 = s => 키(String(s || '').replace(/\s*\([^)]*\)\s*$/, ''));   // 끝 괄호(청년·Y덤·시니어+3GB 등) 뺀 이름
for (const [통, 사진들] of Object.entries(판독.값)) {
  const 목 = 목록[{ SK: 'sk', KT: 'kt', LG: 'lg' }[통]];
  const 본 = new Set();
  for (const r of 사진들) {
    if (!r.요금제) continue;
    const 그룹 = (구분맞춤[통] || {})[r.구분] || [r.구분];
    let 짝 = 목.filter(p => 그룹.includes(p.group) && !본.has(p.name) && (키(p.name) === 키(r.요금제) || 바탕(p.name) === 바탕(r.요금제)));
    if (짝.length > 1) 짝 = 짝.filter(p => p.fee === r.월정액).slice(0, 1).concat(짝.filter(p => p.fee !== r.월정액)).slice(0, 1);
    if (r.월정액 == null) { 결과.못읽음.push({ 통, ...r }); 짝.forEach(p => 본.add(p.name)); continue; }
    if (!짝.length) { 결과.목록에없음.push({ 통, ...r }); continue; }
    짝.forEach(p => 본.add(p.name));
    (짝[0].fee === r.월정액 ? 결과.확인됨 : 결과.다름).push({ 통, ...r, 목록이름: 짝[0].name, 목록값: [짝[0].fee] });
  }
  목.filter(p => !본.has(p.name)).forEach(p => 결과.사진에없음.push({ 통, 요금제: p.name, 구분: p.group, 목록값: p.fee }));
}
const 수 = k => 결과[k].length;
const L = ['# 레인보우 요금제표 대조 (2026-09판 14장 ↔ data/carriers.json)', '',
  '> `node tools/검산/레인보우요금제.js`가 만듭니다. 판독 원본 `chamsem/창고/값/레인보우_요금제표_2609.json` (Claude 판독 · 보스 확인 전).', '',
  `- 사진 요금제 ${수('확인됨') + 수('다름') + 수('목록에없음') + 수('못읽음')}줄 · **확인됨 ${수('확인됨')}** · **다름 ${수('다름')}** · 목록에 없음 ${수('목록에없음')} · 못 읽음 ${수('못읽음')}`,
  `- 목록(242개) 중 사진에서 못 찾은 것 ${수('사진에없음')}개 → 「예상」으로 둠 (이름 표기 차이일 수 있음)`,
  '- 주의: carriers.json도 같은 레인보우 9월판에서 옮긴 것이라 이 대조는 「옮겨 적기 재확인」입니다. 스마트초이스 대조는 매일 수집(`public-data` 가지)이 처음 돈 뒤에 붙입니다 (아직 수집 기록 없음).', ''];
const 표 = (제목, 줄들, 머리, 행) => { if (!줄들.length) return; L.push(`## ${제목} (${줄들.length})`, '', 머리, '|' + '---|'.repeat(머리.split('|').length - 2)); 줄들.forEach(x => L.push(행(x))); L.push(''); };
표('다름 — 사진 값과 목록 값이 다름', 결과.다름, '| 통신사 | 요금제 | 사진 | 목록 | 사진 파일 |', x => `| ${x.통} | ${x.요금제} | ${원(x.월정액)} | ${x.목록값.map(원).join(', ')} | ${x.파일} |`);
표('목록에 없음 — 사진에만 있음', 결과.목록에없음, '| 통신사 | 요금제 | 사진 월정액 | 구분 | 사진 파일 |', x => `| ${x.통} | ${x.요금제} | ${원(x.월정액)} | ${x.구분 || ''} | ${x.파일} |`);
표('못 읽음', 결과.못읽음, '| 통신사 | 요금제 | 비고 | 사진 파일 |', x => `| ${x.통} | ${x.요금제} | ${x.비고 || ''} | ${x.파일} |`);
표('사진에서 못 찾음 — 목록에만 있음 (예상)', 결과.사진에없음, '| 통신사 | 요금제 | 목록 월정액 |', x => `| ${x.통} | ${x.요금제} (${x.구분}) | ${원(x.목록값)} |`);
const 글 = L.join('\n') + '\n', 파일 = path.join(뿌리, 'docs', '레인보우_요금제_대조.md');
const 요약 = Object.fromEntries(Object.keys(결과).map(k => [k, 수(k)]));
if (process.argv.includes('--check')) console.log(JSON.stringify({ 같: fs.existsSync(파일) && fs.readFileSync(파일, 'utf8') === 글, ...요약 }));
else { fs.writeFileSync(파일, 글); console.log(JSON.stringify(요약)); }
