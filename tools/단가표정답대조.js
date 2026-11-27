#!/usr/bin/env node
// 단가표 사진 정답지 대조 — 실제 카톡 단가표 사진을 AI로 읽어(참셈 화면과 같은 부품) 정답과 칸마다 맞춰 봅니다 (2026-11-27)
//
// 폴더 모양 (예: tests/정답지_단가표/2026-11-27/)
//   사진/      카톡에서 받은 사진 그대로 (KakaoTalk_261127_134931_01.png …) — 같은 시각 묶음은 한 번에 읽음 (화면과 같음)
//   정답.json  {날짜, 사진:{파일이름:{표종류, 통신사}}, 칸:[{통신사, 경로, 값, 근거}]}
//              경로 = 참셈 단가표 칸 경로: LG·KT ["유통망", 기종, 구간, 0|1|2] · SK [개통방식, 구간, 기종, 채널, 0|1|2]  (0 신규 · 1 MNP · 2 기변)
//   응답/      AI 응답을 묶음마다 저장 (다음부터는 AI를 다시 부르지 않고 이것으로 대조 — 검사 21번)
//
// 사용:
//   node tools/단가표정답대조.js tests/정답지_단가표/2026-11-27            # 저장된 응답으로 대조 (AI 안 부름)
//   ANTHROPIC_API_KEY=… node tools/단가표정답대조.js <폴더> --읽기          # 응답이 없는 묶음만 AI로 읽어 저장
//   ANTHROPIC_API_KEY=… node tools/단가표정답대조.js <폴더> --다시          # 전부 다시 읽기 (프롬프트를 고친 뒤)
//   node tools/단가표정답대조.js <폴더> --정답만들기 prices_2026-11-27_LG.json   # 보스가 사진과 대조해 저장한 표 → 정답 칸
//   … --요약 out.md   (깃허브 액션 요약용 표)  · --json out.json
// 끝 코드: 0 = 틀린 칸 0 · 1 = 틀린 칸·분류 틀림 있음 · 2 = 사용법/폴더 문제
'use strict';
const fs = require('fs'), path = require('path');
const 읽기 = require('../chamsem/단가표읽기.js');
const 참셈 = require('../chamsem/load.js')();

const 인자 = process.argv.slice(2), 옵 = {}, 남 = [];
for (let i = 0; i < 인자.length; i++) {
  const a = 인자[i];
  if (a.startsWith('--')) { const k = a.slice(2); if (['읽기', '다시'].includes(k)) 옵[k] = true; else 옵[k] = 인자[++i]; } else 남.push(a);
}
const 폴더 = 남[0];
if (!폴더 || !fs.existsSync(폴더)) { console.log('폴더를 주십시오: node tools/단가표정답대조.js tests/정답지_단가표/2026-11-27'); process.exit(2); }
const 사진폴더 = path.join(폴더, '사진'), 응답폴더 = path.join(폴더, '응답'), 정답파일 = path.join(폴더, '정답.json');
const 정답 = fs.existsSync(정답파일) ? JSON.parse(fs.readFileSync(정답파일, 'utf8')) : { 날짜: null, 사진: {}, 칸: [] };
const 형 = f => ({ '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' })[path.extname(f).toLowerCase()];
const 칸읽기 = (표, 경로) => { let o = 표.값.RB; for (const k of 경로) { if (o == null) return undefined; o = o[k]; } return o; };
const 유형말 = ['신규', 'MNP', '기변'];
const 경로말 = (c, 경) => c === 'SK' ? `${경[0]} ${경[1]}구간 ${경[2]} ${경[3]} ${유형말[경[4]]}` : `${경[1]} ${경[2]} ${유형말[경[3]]}`;

// ── 정답 만들기: 보스가 사진과 대조해 저장한 단가표 json → 정답 칸 (그 통신사 칸을 바꿔 넣음)
if (옵.정답만들기) {
  const 표 = JSON.parse(fs.readFileSync(옵.정답만들기, 'utf8'));
  const c = 표.값.carrier, 칸 = [];
  const 걷기 = (o, 경) => { if (Array.isArray(o) && o.length === 3 && o.every(x => x == null || typeof x === 'number')) { o.forEach((v, i) => { if (v != null) 칸.push({ 통신사: c, 경로: [...경, i], 값: v, 근거: `보스 대조 저장본 ${path.basename(옵.정답만들기)} (${표.출처 || ''})` }); }); return; }
    if (o && typeof o === 'object') Object.entries(o).forEach(([k, v]) => 걷기(v, [...경, k])); };
  걷기(표.값.RB, []);
  정답.날짜 = 정답.날짜 || 표.취득일;
  정답.칸 = (정답.칸 || []).filter(x => x.통신사 !== c).concat(칸);
  fs.writeFileSync(정답파일, JSON.stringify(정답, null, 1));
  console.log(`정답.json: ${c} 칸 ${칸.length}개를 넣었습니다 (${path.basename(옵.정답만들기)})`);
  process.exit(0);
}

(async () => {
  const 사진들 = fs.existsSync(사진폴더) ? fs.readdirSync(사진폴더).filter(f => 형(f)).sort() : [];
  // 묶음 — 화면(단가표사진.js)과 같은 규칙: 카톡 같은 시각 = 한 묶음 · 그 밖은 한 장씩 · 이름에 제로/공시는 따로(공시 캡처)
  const 묶음 = {};
  사진들.forEach(f => { const k = 읽기.사진읽기_묶음키(f) || f.replace(/\.[^.]+$/, ''); (묶음[k] = 묶음[k] || []).push(f); });
  const 표들 = ['SK', 'KT', 'LG'].map(c => { const T = 참셈.run(`단가표고르기(${JSON.stringify(c)})`); return T && T.표; });
  const 틀 = 읽기.사진읽기_틀정보(표들);
  const 오늘 = 정답.날짜 || 옵.오늘 || '2026-11-27';
  const 초안들 = {};            // 통신사 → 초안 (묶음 여러 개가 같은 통신사면 이어서 채움 — 화면과 같음)
  const 표시들 = {}, 분류 = [], 비용 = [], 문제 = [];
  if (!fs.existsSync(응답폴더) && (옵.읽기 || 옵.다시)) fs.mkdirSync(응답폴더, { recursive: true });

  for (const [k, 파일들] of Object.entries(묶음)) {
    const 응답파일 = path.join(응답폴더, k + '.json');
    let 응답 = null;
    if (fs.existsSync(응답파일) && !옵.다시) 응답 = JSON.parse(fs.readFileSync(응답파일, 'utf8'));
    else if (옵.읽기 || 옵.다시) {
      if (!process.env.ANTHROPIC_API_KEY) { console.log('ANTHROPIC_API_KEY가 없습니다 (키는 저장소에 넣지 않습니다)'); process.exit(2); }
      // 화면과 같게: 세로로 긴 사진은 조각으로 (tools/사진조각.py · 파이썬 PIL). PIL이 없으면 통째로
      const 조각 = (f, n) => {
        const r = require('child_process').spawnSync('python3', [path.join(__dirname, '사진조각.py'), path.join(사진폴더, f)], { encoding: 'utf8', maxBuffer: 1 << 28 });
        if (r.status === 0) return JSON.parse(r.stdout).map(x => ({ ...x, 파일이름: f, 사진번호: n }));
        console.log(`⚠ 조각 못 냄 (${f}) — 통째로 보냄: ${(r.stderr || '').slice(-120)}`);
        return [{ b64: fs.readFileSync(path.join(사진폴더, f)).toString('base64'), 종류: 형(f), 파일이름: f, 사진번호: n }];
      };
      const 이미지들 = 파일들.flatMap((f, i) => 조각(f, i + 1));
      const 본문 = 읽기.사진읽기_요청(틀, 이미지들.length === 1 ? 이미지들[0] : 이미지들, { 올해: 오늘.slice(0, 4) });
      const 시작 = Date.now();
      try { 응답 = await 읽기.사진읽기_보내기(본문, { 키: process.env.ANTHROPIC_API_KEY }); }
      catch (e) { 문제.push(`${k}: ${e.message}`); console.log(`✘ ${k} (${파일들.length}장): ${e.message}`); continue; }
      fs.writeFileSync(응답파일, JSON.stringify(응답, null, 1));
      console.log(`AI ${k} (${파일들.length}장) ${((Date.now() - 시작) / 1000).toFixed(0)}초`);
    } else { 문제.push(`${k}: 저장된 AI 응답 없음`); continue; }
    const 풀 = 읽기.사진읽기_풀기(응답, { 환율: +옵.환율 || 읽기.사진읽기_설정.환율 });
    비용.push({ 묶음: k, 장수: 파일들.length, 원: 풀.비용.원, 입력: 풀.비용.입력토큰, 출력: 풀.비용.출력토큰 });
    if (풀.문제) { 문제.push(`${k}: ${풀.문제}`); continue; }
    const 나눔 = 읽기.사진읽기_나누기(풀.결과);
    // 사진마다 분류 대조
    const 사진별 = (풀.결과.사진별 && 풀.결과.사진별.length) ? 풀.결과.사진별 : [{ 번호: 1, 표종류: 풀.결과.표종류, 통신사: 풀.결과.통신사, 날짜: 풀.결과.날짜 }];
    파일들.forEach((f, i) => {
      const z = 사진별.find(x => x.번호 === i + 1) || {}, 답 = (정답.사진 || {})[f] || null;
      분류.push({ 파일: f, 읽음: { 표종류: z.표종류 || null, 통신사: z.통신사 || null, 날짜: z.날짜 || null }, 정답: 답,
        맞음: 답 ? (z.표종류 === 답.표종류 && (!답.통신사 || z.통신사 === 답.통신사) && (!답.날짜 || z.날짜 === 답.날짜)) : null });
    });
    나눔.표들.forEach(t => {
      const c = t.통신사; if (!['SK', 'KT', 'LG'].includes(c)) { 문제.push(`${k}: 통신사 모름`); return; }
      if (!초안들[c]) { 참셈.ctx.__c = c; 참셈.ctx.__오늘 = 오늘; 초안들[c] = 참셈.run('단가표초안(__c, __오늘)'); }
      const 지난 = 참셈.run(`단가표고르기(${JSON.stringify(c)}).표`);
      const 적 = 읽기.사진읽기_적용(초안들[c], t.결과, 지난, { 오늘, 기본방식: '선택약정', 새기종허용: false });
      if (적.막힘) { 문제.push(`${k} ${c}: ${적.막힘}`); return; }
      Object.assign(표시들[c] = 표시들[c] || {}, 적.표시);
    });
  }

  // 칸마다 대조
  const 통 = {};
  const 틀린 = [], 못 = [];
  (정답.칸 || []).forEach(a => {
    const s = 통[a.통신사] = 통[a.통신사] || { 정답: 0, 맞음: 0, 틀림: 0, 못읽음: 0 };
    s.정답++;
    const 초 = 초안들[a.통신사], v = 초 ? 칸읽기(초, a.경로) : undefined;
    if (v == null) { s.못읽음++; 못.push({ ...a, 읽음: null }); }
    else if (v === a.값) s.맞음++;
    else { s.틀림++; 틀린.push({ ...a, 읽음: v, 표시: ((표시들[a.통신사] || {})[JSON.stringify(a.경로)] || []) }); }
  });
  const 분류틀림 = 분류.filter(x => x.맞음 === false);
  const 전체 = Object.values(통).reduce((t, s) => ({ 정답: t.정답 + s.정답, 맞음: t.맞음 + s.맞음, 틀림: t.틀림 + s.틀림, 못읽음: t.못읽음 + s.못읽음 }), { 정답: 0, 맞음: 0, 틀림: 0, 못읽음: 0 });
  const 율 = s => s.정답 ? (100 * s.맞음 / s.정답).toFixed(1) + '%' : '—';

  const 줄 = [];
  줄.push(`### 단가표 사진 정답지 대조 — ${path.basename(path.resolve(폴더))}`);
  줄.push(`사진 ${사진들.length}장 · 묶음 ${Object.keys(묶음).length}개 · AI 응답 있음 ${비용.length}개 · 비용 합계 ${비용.reduce((t, x) => t + x.원, 0).toLocaleString('ko-KR')}원`);
  줄.push('');
  줄.push('| 사진 | AI 분류 | 정답 분류 | |');
  줄.push('|---|---|---|---|');
  분류.forEach(x => 줄.push(`| ${x.파일} | ${x.읽음.표종류 || '?'} · ${x.읽음.통신사 || '?'} · ${x.읽음.날짜 || '-'} | ${x.정답 ? `${x.정답.표종류} · ${x.정답.통신사 || '-'}${x.정답.날짜 ? ' · ' + x.정답.날짜 : ''}` : '(정답 없음)'} | ${x.맞음 == null ? '' : x.맞음 ? '✔' : '✘'} |`));
  줄.push('');
  줄.push('| 통신사 | 정답 칸 | 맞음 | 틀림 | 못 읽음 | 일치율 |');
  줄.push('|---|---|---|---|---|---|');
  Object.entries(통).forEach(([c, s]) => 줄.push(`| ${c} | ${s.정답} | ${s.맞음} | ${s.틀림} | ${s.못읽음} | ${율(s)} |`));
  줄.push(`| 합계 | ${전체.정답} | ${전체.맞음} | ${전체.틀림} | ${전체.못읽음} | ${율(전체)} |`);
  if (틀린.length) { 줄.push('', '**틀린 칸**', ''); 틀린.slice(0, 80).forEach(x => 줄.push(`- ${x.통신사} ${경로말(x.통신사, x.경로)}: 사진 ${x.값} · AI ${x.읽음}${x.표시.length ? ' (표시: ' + x.표시.join(',') + ')' : ' (표시 없음 — 사람이 놓치기 쉬움)'}`)); }
  if (못.length) { 줄.push('', `**못 읽은 칸 ${못.length}개** (확인 필요로 남음 — 틀린 값은 아님)`, ''); 못.slice(0, 30).forEach(x => 줄.push(`- ${x.통신사} ${경로말(x.통신사, x.경로)}: 사진 ${x.값}`)); }
  if (문제.length) { 줄.push('', '**멈춘 것**', ''); 문제.forEach(x => 줄.push('- ' + x)); }
  const 글 = 줄.join('\n');
  console.log(글);
  if (옵.요약) fs.appendFileSync(옵.요약, 글 + '\n');
  if (옵.json) fs.writeFileSync(옵.json, JSON.stringify({ 사진: 사진들.length, 묶음: Object.keys(묶음).length, 응답: 비용.length, 비용, 분류, 통, 전체, 틀린, 못읽음: 못.length, 문제 }, null, 1));
  process.exit(틀린.length || 분류틀림.length ? 1 : 0);
})().catch(e => { console.log('✘ ' + e.stack); process.exit(2); });
