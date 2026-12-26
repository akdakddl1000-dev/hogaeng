// 오늘 자료를 브라우저용 한 파일로 묶기 (node tools/설계/오늘자료_묶음.js <날짜>) → chamsem/data/오늘자료.js · chamsem/data/시험가족.js
// 「참셈 상담」 화면(chamsem/상담.html)이 이 묶음을 읽어 가족 설계표를 브라우저에서 바로 셉니다. node 도구 오늘자료.js가 끼운 것과 같은 자료입니다.
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
(async () => {
  const 날짜 = process.argv[2]; if(!/^\d{4}-\d\d-\d\d$/.test(날짜 || '')){ console.error('날짜를 주십시오 (예: 2026-12-18)'); process.exit(1); }
  const 참셈 = require(path.join(R, 'chamsem/load.js'))();
  const 자료 = await require('./오늘자료.js')(참셈, 날짜);
  const J = c => JSON.parse(참셈.run(`JSON.stringify(${c})`));
  const 단가표 = {};
  for(const T of ['SK', 'KT', 'LG']){ 참셈.ctx.__c = T; const x = J('(()=>{const t=단가표고르기(__c); return t ? {키:t.키, 표:단가표들[t.키]} : null})()'); if(x) 단가표[x.키] = x.표; }
  const 폴더 = path.join(R, 'tests/정답지_단가표', 날짜), 공파 = fs.existsSync(폴더) ? fs.readdirSync(폴더).find(f => /^공개정보.*\.json$/.test(f)) : null;
  const 공개 = 공파 ? JSON.parse(JSON.stringify(참셈.ctx.공개_줄이기(JSON.parse(fs.readFileSync(path.join(폴더, 공파), 'utf8'))))).공개 : [];
  const 묶음 = {날짜, 보고:자료.보고, 단가표, 채널표:자료.옵션.채널표, 공개, 유선손님요금:자료.옵션.유선손님요금, 유선유심:자료.옵션.유선유심};
  const 글 = `/* 자동 생성 — node tools/설계/오늘자료_묶음.js ${날짜} · 손으로 고치지 않습니다. 단가표(RB 포함)가 들어 있어 손님 화면에 값을 그리지 않습니다 */
const 오늘자료_묶음 = ${JSON.stringify(묶음)};
/* 엔진에 끼우고, 가족설계표()에 넘길 옵션을 돌려줍니다. 오늘 = "YYYY-MM-DD" — 단가표가 7일을 넘기면 그 통신사는 「묵은 통신사」가 되어 새 폰 길을 세지 않습니다 (원칙 6) */
function 오늘자료_끼우기(오늘, 새){
  const M = 오늘자료_묶음; for(const k in M.단가표) if(!단가표들[k]) 단가표들[k] = M.단가표[k];   // 매장에서 넣은 같은 날 표가 있으면 그것을 씀
  // 새 = {단가표: CRM 정책표에서 받은 것, 공개: CRM 공개 정보} (2026-12-22 · chamsem/정책표읽기.js) — 받은 것이 있으면 그것이 먼저 (묶어 둔 표는 CRM에 못 닿을 때의 예비)
  const 받음 = 새 && 새.단가표 && typeof 정책표끼우기==="function" ? 정책표끼우기(새.단가표) : null;
  const 새공개 = 새 && 새.공개 && typeof 정책표_공개==="function" ? 정책표_공개(새.공개) : null;
  const 공 = 새공개 && 새공개.날짜 >= M.날짜 && 새공개.날짜 <= 오늘 ? 새공개 : {날짜:M.날짜, 공개:M.공개};
  // 채널표(KT 레드·실버): 지금 쓰는 표와 같은 날 것만 — 매장에서 엑셀을 넣으며 보관한 것(localStorage 「참셈_채널표」)이 먼저, 없으면 이 묶음 것
  let 보관 = {}; try { 보관 = JSON.parse((typeof localStorage!=="undefined" && localStorage.getItem("참셈_채널표")) || "{}"); } catch(e){ 보관 = {}; }
  const 채널표 = {}; ["SK","KT","LG"].forEach(c=>{ const t = 단가표고르기(c), 날 = t ? t.표.취득일 : null; if(!날) return;
    if(받음 && 받음.채널표[c] && 받음.채널표[c].날짜===날) 채널표[c] = 받음.채널표[c].표; else if(보관[c] && 보관[c].날짜===날) 채널표[c] = 보관[c].표; else if(M.채널표[c] && M.날짜===날) 채널표[c] = M.채널표[c]; });
  const 묵은통신사 = ["SK","KT","LG"].filter(c=>{ const t = 단가표고르기(c); const 날 = t ? t.표.취득일 : null; return !날 || (new Date(오늘) - new Date(날))/864e5 > 7; });
  const 상한 = s => { const m = String(s||"").match(/([\\d.]+)만원/); return m ? Math.round(parseFloat(m[1])*10000) : null; };
  const 공통표 = (T, 기종, 유형, 정가) => {
    if((new Date(오늘) - new Date(공.날짜))/864e5 > 3) return null;   // 공통지원금 3일
    const 줄 = 공.공개.filter(x=>x.통신사===T && x.기종===기종 && x.유형===(유형==="기변"?"기변":"번이"));
    if(!줄.length) return null;
    const 같 = 줄.find(x=>x.월===정가); if(같) return 같.값;
    const 위 = 줄.map(x=>[상한(x.구간), x]).filter(([b])=>b!=null && b>=정가).sort((a,b)=>a[0]-b[0])[0];
    return 위 ? 위[1].값 : 줄.slice().sort((a,b)=>(상한(b.구간)||0)-(상한(a.구간)||0))[0].값;
  };
  const 표날 = {}; ["SK","KT","LG"].forEach(c=>{ const t = 단가표고르기(c); 표날[c] = t ? t.표.취득일 : null; });
  return {옵션:{공통표, 유선손님요금:M.유선손님요금, 채널표, 유선유심:Object.assign({}, M.유선유심, 받음 && 받음.유선유심)}, 묵은통신사, 날짜:공.날짜, 공통묵음:(new Date(오늘) - new Date(공.날짜))/864e5 > 3, 표날, 보고:받음 ? 받음.보고 : M.보고, 받음:받음 ? {보고:받음.보고, 문제:받음.문제, 시각:받음.시각, 안쓴:받음.안쓴} : null};
}
if(typeof module!=="undefined") module.exports = {오늘자료_묶음, 오늘자료_끼우기};
`;
  fs.writeFileSync(path.join(R, 'chamsem/data/오늘자료.js'), 글);
  // 시험 가족 (12-16 실제 가족 · 이름 없음) — 화면 「시험 가족」 단추
  const 차트 = JSON.parse(fs.readFileSync(path.join(R, '정답지/가족5/상담차트.json'), 'utf8')), 정정 = JSON.parse(fs.readFileSync(path.join(R, '정답지/가족5/정정.json'), 'utf8'));
  const 정 = {사람:정정.사람 || {}, 유선:정정.유선 || null, 자급제가:정정.자급제가 || null};   // 보스가_정한_것(그날 지원금)은 넣지 않음 — 화면은 엔진 기본 규칙으로 셈
  fs.writeFileSync(path.join(R, 'chamsem/data/시험가족.js'), `/* 자동 생성 — node tools/설계/오늘자료_묶음.js · 12-16 실제 가족(이름·전화 없음)의 상담차트와 상담 뒤 확인된 값 */\nconst 시험가족 = ${JSON.stringify({이름:'시험 가족 (12-16 실제 가족 · 이름 없음)', 날짜:'2026-12-18', 차트, 정정:정})};\nif(typeof module!=="undefined") module.exports = {시험가족};\n`);
  console.log('오늘자료.js', (글.length / 1024).toFixed(0) + 'KB', '· 단가표', Object.keys(단가표).join(' '), '· 공개', 공개.length, '· 채널표', Object.keys(자료.옵션.채널표).join(' '));
})().catch(e => { console.error(e); process.exit(1); });
