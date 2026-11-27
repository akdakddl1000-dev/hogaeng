#!/usr/bin/env node
// 단가표 사진 1장을 AI로 읽어 결과·비용을 보여 줍니다 — 참셈 화면과 같은 chamsem/단가표읽기.js를 씁니다.
// 나중에 PC 카톡 자동조작을 붙이면 이 파일처럼 부르면 됩니다.
//
// 사용:  node tools/단가표읽기.js 사진.jpg [--통신사 LG] [--오늘 2026-11-27] [--저장 결과.json] [--환율 1450]
//        node tools/단가표읽기.js --응답 저장된응답.json        (AI를 부르지 않고 저장된 응답만 풀어 봄)
// 키:    환경변수 ANTHROPIC_API_KEY (저장소·문서에 넣지 않습니다)
const fs = require('fs'), path = require('path');
const 읽기 = require('../chamsem/단가표읽기.js');
const 참셈 = require('../chamsem/load.js')();

const 인자 = process.argv.slice(2), 옵 = {}, 파일 = [];
for (let i = 0; i < 인자.length; i++) {
  if (인자[i].startsWith('--')) 옵[인자[i].slice(2)] = 인자[++i]; else 파일.push(인자[i]);
}
const 종류 = f => ({'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif'})[path.extname(f).toLowerCase()];

(async () => {
  const 표들 = ['SK', 'KT', 'LG'].map(c => { const T = 참셈.run(`단가표고르기(${JSON.stringify(c)})`); return T && T.표; });
  const 틀 = 읽기.사진읽기_틀정보(표들);
  const 환율 = +옵.환율 || 읽기.사진읽기_설정.환율;
  let 응답;
  if (옵.응답) 응답 = JSON.parse(fs.readFileSync(옵.응답, 'utf8'));
  else {
    if (!파일[0]) { console.log('사진 파일을 주십시오: node tools/단가표읽기.js 사진.jpg'); process.exit(2); }
    const 형 = 종류(파일[0]);
    if (!형) { console.log('jpg·png·webp만 됩니다 (아이폰 HEIC는 jpg로 바꿔 주십시오)'); process.exit(2); }
    const 바이트 = fs.readFileSync(파일[0]);
    if (바이트.length > 5 * 1024 * 1024) console.log('⚠ 5MB가 넘습니다 — 참셈 화면은 자동으로 줄여 보내지만 이 도구는 그대로 보냅니다');
    const 본문 = 읽기.사진읽기_요청(틀, {b64: 바이트.toString('base64'), 종류: 형, 파일이름: path.basename(파일[0])}, {올해: (옵.오늘 || '').slice(0, 4) || undefined});
    const 시작 = Date.now();
    응답 = await 읽기.사진읽기_보내기(본문, {키: process.env.ANTHROPIC_API_KEY || 'x'});
    console.log(`AI 응답 ${((Date.now() - 시작) / 1000).toFixed(1)}초`);
    if (옵.응답저장) fs.writeFileSync(옵.응답저장, JSON.stringify(응답, null, 1));
  }
  const 풀린 = 읽기.사진읽기_풀기(응답, {환율});
  const c = 풀린.비용;
  console.log(`비용: 입력 ${c.입력토큰.toLocaleString()} 토큰 · 출력 ${c.출력토큰.toLocaleString()} 토큰 = ${c.달러.toFixed(4)}달러 ≈ ${c.원.toLocaleString()}원 (환율 ${환율}원 가정, ${c.모델})`);
  if (풀린.문제) { console.log('✘ ' + 풀린.문제); process.exit(1); }
  const r = 풀린.결과;
  const 칸수 = r.행.reduce((t, x) => t + x.칸.length * 3, 0);
  const 빈 = r.행.reduce((t, x) => t + x.칸.reduce((u, k) => u + ['신규', 'MNP', '기변'].filter(y => k[y] == null).length, 0), 0);
  const 흐림 = r.행.reduce((t, x) => t + x.칸.reduce((u, k) => u + k.흐림.length, 0), 0);
  console.log(`단가표=${r.단가표인가} · 통신사 ${r.통신사} · 날짜 ${r.날짜 || '(없음)'} · 개통방식 ${r.개통방식} · 단위 ${r.단위} · 「${r.표제목}」`);
  console.log(`기종 ${r.행.length}줄 · 칸 ${칸수} · 못 읽은 칸(null) ${빈} · AI가 흐리다고 한 칸 ${흐림} · 목록에 없는 기종 ${r.행.filter(x => !x.기종).map(x => x.사진글자).join(', ') || '없음'}`);
  if (r.못읽은것.length) console.log('AI 메모: ' + r.못읽은것.join(' / '));
  // 지금 표의 초안에 넣어 보고, 헷갈리는 칸 수를 셉니다
  if (['SK', 'KT', 'LG'].includes(r.통신사)) {
    참셈.ctx.__c = r.통신사; 참셈.ctx.__오늘 = 옵.오늘 || r.날짜 || '2026-11-27';
    const 초안 = 참셈.run('단가표초안(__c, __오늘)'), 지난 = 참셈.run('단가표고르기(__c).표');
    const 적 = 읽기.사진읽기_적용.call(null, 초안, r, 지난, {오늘: 참셈.ctx.__오늘, 기본방식: '선택약정'});
    if (적.막힘) console.log('채우기 멈춤: ' + 적.막힘);
    else {
      const 셈 = {}; Object.values(적.표시).flat().forEach(x => 셈[x] = (셈[x] || 0) + 1);
      console.log(`채운 칸 ${적.채운} · 색 표시 ${JSON.stringify(셈)} · 건너뜀 ${적.건너뜀.length}`);
    }
  }
  if (옵.저장) fs.writeFileSync(옵.저장, JSON.stringify(r, null, 1)), console.log('결과 저장: ' + 옵.저장);
})().catch(e => { console.log('✘ ' + e.message); process.exit(1); });
