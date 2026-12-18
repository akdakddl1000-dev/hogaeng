// 예상 질문 지도 (node tools/설계/질문지도.js [--쓰기]) → docs/예상질문_지도.md
// 예상 질문을 말틀(상담말.js)에 실제로 넣어 보고 셋으로 가릅니다: ① 계산식으로 바로 ② AI가 옮기면 됨 ③ 아직 못 함(무엇이 필요한지). 말틀이 엉뚱하게 알아듣는 말도 잡습니다.
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
function 만들기(){
  const 참셈 = require(path.join(R, 'chamsem/load.js'))([path.join(R, 'chamsem/data/문진목록.js'), path.join(R, 'chamsem/상담차트읽기.js'), path.join(R, 'chamsem/상담말.js')]);
  참셈.ctx.__가 = {사람: [{이름: '엄마'}, {이름: '아빠'}, {이름: '아들1'}, {이름: '아들2'}, {이름: '딸'}]};
  const 목 = JSON.parse(fs.readFileSync(path.join(__dirname, '예상질문.json'), 'utf8')).질문, 줄 = [], 위험 = [];
  for(const q of 목){ 참셈.ctx.__말 = q.말; const x = JSON.parse(참셈.run('JSON.stringify(상담말_뜻(__말, __가, 공통기종목록()))'));
    let 갈래 = q.없음 ? '못함' : x.종류 !== '모름' ? '바로' : q.AI ? 'AI' : '미정';
    if(q.없음 && x.종류 !== '모름' && x.종류 !== '못함') 위험.push(`「${q.말}」 — 엔진에 없는 질문인데 말틀이 「${x.알아들음.join(' · ')}」로 알아들음`);
    if(!q.없음 && !q.AI && x.종류 === '모름') 위험.push(`「${q.말}」 — 받아야 하는 말인데 말틀이 못 알아들음`);
    줄.push({...q, 갈래, 알: x.알아들음.join(' · ')}); }
  const 수 = k => 줄.filter(x => x.갈래 === k).length, 묶 = [...new Set(줄.map(x => x.묶))];
  const 글 = `# 예상 질문 지도 (참셈 상담 화면)

> \`tools/설계/질문지도.js\`가 \`tools/설계/예상질문.json\`의 말을 말틀(\`chamsem/상담말.js\`)에 실제로 넣어 보고 만든 문서입니다. 손으로 고치지 않습니다.
> 손님 반응을 기다리지 않고, 나올 만한 말을 미리 뽑아 어디까지 답하는지 재는 자리입니다 (12-18 보스: 예상해서 80%까지 먼저).

| 갈래 | 개수 | 뜻 |
|---|---|---|
| ① 계산식으로 바로 | ${수('바로')} | 말틀이 알아듣고, 엔진이 조건을 걸어 다시 세어 답함 |
| ② AI가 옮기면 됨 | ${수('AI')} | 말틀 밖의 말이지만 엔진에 있는 조건 — AI 키가 있으면 AI가 뜻으로 옮기고 엔진이 셈 |
| ③ 아직 못 함 | ${수('못함')} | 엔진에 없는 계산이거나 계산이 아닌 안내 |
| 합계 | ${줄.length} | **지금 답하는 비율 ${Math.round((수('바로') + 수('AI')) / 줄.length * 100)}%** (①+②) |

${묶.map(m => `## ${m}\n\n| 말 | 갈래 | 알아들은 것 · 필요한 것 |\n|---|---|---|\n` + 줄.filter(x => x.묶 === m).map(x => `| ${x.말} | ${x.갈래 === '바로' ? '① 바로' : x.갈래 === 'AI' ? '② AI' : x.갈래 === '못함' ? '③ 못 함' : '?'} | ${x.갈래 === '못함' ? x.없음 + (x.알 ? ' · 화면이 「' + x.알 + '」을 못 센다고 말함' : ' · 화면은 「못 알아들음」으로 답함') : x.갈래 === 'AI' ? 'AI가 「' + x.AI + '」로 옮김' : x.알}${x.주 ? ' — ' + x.주 : ''} |`).join('\n')).join('\n\n')}

## 말틀이 엉뚱하게 알아듣는 말

${위험.length ? 위험.map(x => '- ' + x).join('\n') : '- 없음'}

## ③을 줄이는 순서 (필요한 것이 같은 것끼리)

${Object.entries(줄.filter(x => x.갈래 === '못함').reduce((o, x) => { const k = x.묶; (o[k] = o[k] || []).push(x.말); return o; }, {})).map(([k, v]) => `- **${k}** ${v.length}개: ${v.join(' / ')}`).join('\n')}
`;
  return {글, 위험, 줄};
}
module.exports = {만들기};
if(require.main === module){ const r = 만들기();
  if(process.argv.includes('--check')){ const 지금 = fs.existsSync(path.join(R, 'docs/예상질문_지도.md')) ? fs.readFileSync(path.join(R, 'docs/예상질문_지도.md'), 'utf8') : ''; const 수 = k => r.줄.filter(x => x.갈래 === k).length;
    if(지금 !== r.글){ console.log('✘ docs/예상질문_지도.md 가 말틀과 다릅니다 — node tools/설계/질문지도.js --쓰기'); process.exit(1); }
    if(r.위험.length){ console.log('✘ 말틀이 엉뚱하게 알아듣는 말 ' + r.위험.length + '개: ' + r.위험[0]); process.exit(1); }
    console.log(`✔ 예상 질문 지도 — 질문 ${r.줄.length}개 · 계산식으로 바로 ${수('바로')} · AI가 옮기면 ${수('AI')} · 아직 못 함 ${수('못함')} · 엉뚱하게 알아듣는 말 0 · 문서가 말틀과 같음`); process.exit(0); }
  if(process.argv.includes('--쓰기')) fs.writeFileSync(path.join(R, 'docs/예상질문_지도.md'), r.글); else console.log(r.글);
  console.error(`질문 ${r.줄.length} · 바로 ${r.줄.filter(x => x.갈래 === '바로').length} · AI ${r.줄.filter(x => x.갈래 === 'AI').length} · 못 함 ${r.줄.filter(x => x.갈래 === '못함').length} · 위험 ${r.위험.length}`); r.위험.forEach(x => console.error('  ⚠', x)); }
