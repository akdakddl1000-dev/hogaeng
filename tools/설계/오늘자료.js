// 오늘 자료를 엔진에 끼우기 — 단가표(KT 엑셀 · LG 사진 판독) · 공개 공통지원금 · 유선 손님 요금표 (node 전용 도구)
// 쓰는 법: const 자료 = await require('./오늘자료.js')(참셈, '2026-12-18');  → {옵션, 묵은통신사, 보고}
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
// 따옴표로 묶인 칸("" = 따옴표)을 읽는 CSV
function CSV(글){
  const 줄 = []; let 칸 = [], 값 = '', 안 = false; 글 = 글.replace(/^\uFEFF/, '');
  for(let i = 0; i < 글.length; i++){ const c = 글[i];
    if(안){ if(c !== '"') 값 += c; else if(글[i + 1] === '"'){ 값 += '"'; i++; } else 안 = false; }
    else if(c === '"') 안 = true; else if(c === ','){ 칸.push(값); 값 = ''; } else if(c === '\n'){ 칸.push(값.replace(/\r$/, '')); 줄.push(칸); 칸 = []; 값 = ''; } else 값 += c; }
  if(값 || 칸.length){ 칸.push(값); 줄.push(칸); }
  return 줄;
}
module.exports = async function 오늘자료(참셈, 날짜){
  const 폴더 = path.join(R, 'tests/정답지_단가표', 날짜), 보고 = [], 채널표 = {};
  const J = c => JSON.parse(참셈.run(`JSON.stringify(${c})`));
  // 별도정책 추가·차감 (CRM 「정책조건」 탭에 들어간 CSV 원본 · 줄마다 적용 기간이 있어 가장 최신 파일 하나만 씀) — 엑셀로단가표()가 표마다 붙임
  const 조폴 = path.join(R, 'tests/정답지_단가표/정책조건'), 조파 = fs.readdirSync(조폴).filter(f => /^정책조건_.*\.csv$/.test(f)).sort().pop();
  참셈.ctx.__조 = CSV(fs.readFileSync(path.join(조폴, 조파), 'utf8')); 참셈.run('정책조건_지금 = __조');
  보고.push(`별도정책 추가·차감: ${조파}`);
  // KT · SK 엑셀
  const 엑폴 = path.join(폴더, '엑셀');
  for(const f of (fs.existsSync(엑폴) ? fs.readdirSync(엑폴) : []).filter(f => /\.xlsx$/.test(f))){
    참셈.ctx.__g = await 참셈.ctx.엑셀격자(fs.readFileSync(path.join(엑폴, f)));
    참셈.ctx.__f = f; 참셈.ctx.__d = 날짜;
    const r = J('(()=>{const 읽=엑셀표읽기(__g); const r=엑셀로단가표(읽, __d, __f); if(r.반영) 단가표들[단가표키(r.표)]=r.표; return {반영:r.반영, 이유:r.이유||null, 통신사:읽.통신사, 채움:r.셈&&r.셈.채움, 새기종:r.셈&&r.셈.새기종.length}})()');
    보고.push(r.반영 ? `${r.통신사} 단가표: 엑셀 ${f} 반영 (${r.채움}칸)` : `엑셀 ${f}: 반영 안 함 — ${r.이유}`);
    // 한 표에 채널이 여럿(KT 레드·실버)이면 채널마다 표를 따로 만들어 둠 — 가족 설계표가 한 건을 한 채널로 통일해 비교 (12-18 보스: 단가 좋은 채널로 · 인터넷을 같이 팔면 전 회선 같은 채널)
    const 채널들 = J('(()=>{const 읽=엑셀표읽기(__g); return 단가표들[Object.keys(단가표들).find(k=>단가표들[k].값.carrier===읽.통신사)].값.RB.유통망 ? 읽.채널 : []})()');
    if(r.반영 && 채널들.length > 1){ 채널표[r.통신사] = {};
      for(const c of 채널들){ 참셈.ctx.__c = c; 채널표[r.통신사][c.replace(/^[A-Z]+-/, '')] = J('(()=>{const r=엑셀로단가표(엑셀표읽기(__g), __d, __f, __c); return r.반영 ? r.표 : null})()'); }
      보고.push(`${r.통신사} 채널 ${Object.keys(채널표[r.통신사]).join('·')} 따로 준비`); }
  }
  // LG 사진 판독
  const lg = path.join(폴더, 'LG_무선_ver26_판독.json');
  const 판독들 = fs.existsSync(폴더) ? fs.readdirSync(폴더).filter(f => /^LG_무선.*판독\.json$/.test(f)) : [];
  if(판독들.length){
    참셈.ctx.__lg = JSON.parse(fs.readFileSync(path.join(폴더, 판독들[0]), 'utf8'));
    const r = J(`(()=>{
      const 옛키 = Object.keys(단가표들).filter(k=>단가표들[k].값.carrier==="LG").sort().pop(); if(!옛키) return {반영:false, 이유:"LG 틀이 될 표가 없음"};
      const 표 = JSON.parse(JSON.stringify(단가표들[옛키])); const v = 표.값;
      표.취득일 = __lg.취득일; v.기준일 = __lg.취득일; 표.출처 = __lg.출처; 표.메모 = __lg.판독; 표.확인등급 = "확인 필요(한 번 읽음)";
      v.RB.유통망 = {}; v.출고가 = {}; v.이통사지원금115군 = {}; v.별칭 = Object.assign({}, v.별칭||{}, __lg.별칭||{});
      for(const [기종, 줄] of Object.entries(__lg.줄)){ v.RB.유통망[기종] = 줄.RB; v.출고가[기종] = 줄.출고가; v.이통사지원금115군[기종] = 줄.이통사지원금115군; }
      delete v.정책조건; 정책조건_붙이기(표, 정책조건_지금, "LG-안성");
      단가표들[단가표키(표)] = 표; return {반영:true, 줄:Object.keys(__lg.줄).length};
    })()`);
    보고.push(r.반영 ? `LG 단가표: 사진 판독 ${r.줄}기종 반영 (한 번 읽음 — 확인 필요 등급)` : `LG 사진 판독 반영 안 함 — ${r.이유}`);
  }
  // 묵은 통신사 (단가표 7일)
  const 묵은통신사 = ['SK', 'KT', 'LG'].filter(c => { 참셈.ctx.__c = c; const t = J('(()=>{const T=단가표고르기(__c); return T?T.표.취득일:null})()'); return !t || (new Date(날짜) - new Date(t)) / 864e5 > 7; });
  if(묵은통신사.length) 보고.push(`오늘 단가표 없음(7일 넘음): ${묵은통신사.join('·')}`);
  // 공개 공통지원금 (스마트초이스 매일 수집) — 요금제 구간 상한 이하에서 가장 가까운 칸
  let 공개 = [];
  const 공파 = fs.existsSync(폴더) ? fs.readdirSync(폴더).find(f => /^공개정보.*\.json$/.test(f)) : null;
  if(공파){ 공개 = JSON.parse(fs.readFileSync(path.join(폴더, 공파), 'utf8')).값; 공개 = JSON.parse(JSON.stringify(참셈.ctx.공개_줄이기({수집시각:날짜, 값:공개}))).공개; 보고.push(`공개 공통지원금 ${공개.length}칸 (${공파})`); }
  const 상한 = s => { const m = String(s || '').match(/([\d.]+)만원/); return m ? Math.round(parseFloat(m[1]) * 10000) : null; };
  const 공통표 = (T, 기종, 유형, 정가) => {
    const 줄 = 공개.filter(x => x.통신사 === T && x.기종 === 기종 && x.유형 === (유형 === '기변' ? '기변' : '번이'));
    if(!줄.length) return null;
    const 같 = 줄.find(x => x.월 === 정가); if(같) return 같.값;
    const 위 = 줄.map(x => [상한(x.구간), x]).filter(([b]) => b != null && b >= 정가).sort((a, b) => a[0] - b[0])[0];
    return 위 ? 위[1].값 : 줄.sort((a, b) => (상한(b.구간) || 0) - (상한(a.구간) || 0))[0].값;
  };
  const 유선손님요금 = JSON.parse(fs.readFileSync(path.join(R, 'chamsem/창고/값/유선손님요금_레인보우_2026-08.json'), 'utf8')).값;
  // 유선(인터넷·TV)·유심단독 단가표 — 유선유심/기간.json이 그날 살아 있던 파일을 정함. 브라우저가 CRM 「정책표」에서 받은 줄과 같은 함수(유선유심_묶기)로 묶음
  const 유폴 = path.join(R, 'tests/정답지_단가표/유선유심'), 이름 = {SKT:'SK', KT:'KT', 'LG U+':'LG'}, 묶 = {};
  for(const x of JSON.parse(fs.readFileSync(path.join(유폴, '기간.json'), 'utf8')).파일.filter(x => x.부터 <= 날짜 && (!x.까지 || 날짜 <= x.까지))){
    CSV(fs.readFileSync(path.join(유폴, x.파일), 'utf8')).slice(1).forEach(r => { if(!r[0]) return; const T = 이름[r[0]], 채 = x.채널 || r[1], m = 묶[T] = 묶[T] || {통신사:T, 시각:{}, 줄:[]};
      m.시각[채 + '|' + r[2]] = x.시각 || r[8]; m.줄.push([채, r[2], r[3], r[4], r[5], r[6], r[7] === '' ? null : +r[7]]); });
    보고.push(`인터넷·유심 단가표: ${x.파일}${x.근거 ? ' — ' + x.근거 : ''}`);
  }
  참셈.ctx.__묶 = Object.values(묶); const 유선유심 = J('유선유심_묶기(__묶, 정책조건_지금)');
  return {옵션: {공통표, 유선손님요금, 채널표, 유선유심}, 묵은통신사, 보고};
};
module.exports.CSV = CSV;
