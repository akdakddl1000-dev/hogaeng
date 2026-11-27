// 오늘 LG 사진(KakaoTalk_261127_135035) 시험 — ① 두 번 따로 읽은 결과 비교 ② 11-26 매장 엑셀 T1과 이동 분석 ④ 공지 글 (보스 11-27 지시 18-2)
// 첫째 읽기 = tests/정답지_단가표/2026-11-27/정답.json (LG 486칸) · 둘째 읽기 = LG_사진판독2.json (서로 모르게 읽음)
// node tools/검산/LG사진시험.js [--check]  → docs/LG_사진_시험.md
'use strict';
const fs = require('fs'), path = require('path');
const 뿌리 = path.join(__dirname, '..', '..'), 폴더 = path.join(뿌리, 'tests', '정답지_단가표', '2026-11-27');
const c = require(path.join(뿌리, 'chamsem', 'load.js'))(['data/LG확정표.js', 'LG사진확인.js']);
const 빈표 = () => ({ 값: { RB: { 유통망: {} } } });
const 넣 = (표, m, g, i, v) => { const R = 표.값.RB.유통망; ((R[m] = R[m] || {})[g] = R[m][g] || [null, null, null])[i] = v; };
// 첫째
const 첫 = 빈표();
for (const x of JSON.parse(fs.readFileSync(path.join(폴더, '정답.json'), 'utf8')).칸) if (x.통신사 === 'LG' && x.경로[0] === '유통망') 넣(첫, x.경로[1], x.경로[2], x.경로[3], x.값);
// 둘째 — 모델 코드로 표 키를 찾고, 열 머리 「115그룹 … 010/MNP/기변」을 그룹 코드·열 번호로
const 코드키 = Object.fromEntries(Object.entries(c.run("단가표고르기('LG').표.값.모델명")).map(([k, v]) => [v, k]));
const 둘원 = JSON.parse(fs.readFileSync(path.join(폴더, 'LG_사진판독2.json'), 'utf8'));
const 열 = 둘원.열.map(h => ({ 그룹: (h.match(/^(115|\d)그룹/) || [])[1], 열: /MNP\s*$/.test(h) ? 1 : /기변\s*$/.test(h) ? 2 : 0 }));
const 둘 = 빈표(); const 못맞춘줄 = [];
for (const r of 둘원.줄) { const k = 코드키[r.기종]; if (!k) { 못맞춘줄.push(r.기종); continue; } r.값.forEach((v, j) => 넣(둘, k, 열[j].그룹, 열[j].열, v)); }
c.ctx.__a = 첫; c.ctx.__b = 둘;
const 다름 = c.run('LG_두번비교(__a, __b)');
const 분 = c.run('LG_이동분석(__a, LG_확정표들["2026-11-26"])');
const 확 = c.run('LG_확인필요(__a, __b, LG_확정표들["2026-11-26"])');
const 공 = c.run(`LG_공지비교(${JSON.stringify(둘원.공지 || [])}, null)`);
const 기종별 = {}; 분.튐.forEach(t => { const m = t.칸.split('|')[0]; (기종별[m] = 기종별[m] || { 칸: 0, 차: new Set() }); 기종별[m].칸++; 기종별[m].차.add(t.차); });
const L = ['# LG 사진 시험 — 오늘 사진(ver.47 · KakaoTalk_261127_135035) (2026-11-27)', '',
  '> `node tools/검산/LG사진시험.js`가 만듭니다. 부품 `chamsem/LG사진확인.js` · 기준 `chamsem/data/LG확정표.js`(11-26 매장 엑셀 T1).', '',
  '## 한눈에', '',
  `- ① 두 번 따로 읽기: 칸 ${Object.keys(c.run('LG_칸들(__a)')).length} · ${Object.keys(c.run('LG_칸들(__b)')).length}개 중 **다른 칸 ${다름.length}개**${못맞춘줄.length ? ` · 표에 없는 줄 ${못맞춘줄.join(', ')}(중고정책 줄 — 단가표 칸 아님)` : ''}`,
  `- ② 11-26 엑셀 T1과 비교: 둘 다 있는 칸 ${분.비교칸}개 · **공통 폭 ${분.공통폭 > 0 ? '+' : ''}${분.공통폭}만 = ${분.같은폭}칸** · **튀는 칸 ${분.튐.length}개** · 엑셀에 없던 칸 ${분.새칸.length}개(기종 ${[...new Set(분.새칸.map(x => x.칸.split('|')[0]))].length}개) · 사진에 없는 칸 ${분.빠진칸.length}개`,
  `- 차이 분포: ${Object.entries(분.차분포).sort((a, b) => b[1] - a[1]).map(([d, n]) => `${+d > 0 ? '+' : ''}${d}만 ${n}칸`).join(' · ')}`,
  `- ③ 상담사 화면에 띄울 「확인 필요」 칸: **${확.칸.length}개**`,
  `- ④ 공지·유지 조건 글 ${둘원.공지 ? 둘원.공지.length : 0}줄 — 첫날이라 비교할 전날 글이 없음 (오늘 글을 기준으로 저장, 내일부터 바뀐 줄을 보스 보기에 알림)`, '',
  '## 튀는 칸 — 기종별 (같은 기종은 모두 같은 폭으로 움직임)', '', '| 기종 | 칸 수 | 11-26 T1 → 오늘 사진 |', '|---|---|---|'];
Object.entries(기종별).forEach(([m, x]) => L.push(`| ${m} | ${x.칸} | ${[...x.차].map(d => (d > 0 ? '+' : '') + d + '만').join(', ')} (다른 기종은 ${분.공통폭}만) |`));
if (다름.length) { L.push('', '## 두 번 읽기가 다른 칸', '', '| 칸 | 첫째 | 둘째 |', '|---|---|---|'); 다름.forEach(d => L.push(`| ${d.말} | ${d.첫째 ?? '—'} | ${d.둘째 ?? '—'} |`)); }
L.push('', '## 공지·유지 조건 (오늘 사진 — 다음 날 비교 기준)', '');
(둘원.공지 || []).forEach(t => L.push(`- ${t}`));
const 글 = L.join('\n') + '\n', 파일 = path.join(뿌리, 'docs', 'LG_사진_시험.md');
const 요약 = { 두번다름: 다름.length, 공통폭: 분.공통폭, 같은폭: 분.같은폭, 비교: 분.비교칸, 튐: 분.튐.length, 확인필요: 확.칸.length, 튀는기종: Object.keys(기종별) };
if (process.argv.includes('--check')) console.log(JSON.stringify({ 같: fs.existsSync(파일) && fs.readFileSync(파일, 'utf8') === 글, ...요약 }));
else { fs.writeFileSync(파일, 글); console.log(JSON.stringify(요약)); }
