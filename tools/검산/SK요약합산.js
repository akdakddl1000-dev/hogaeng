// SK 요약합산본 4장 검산 — 칸마다 「액면 + 추가지원금 정책 + 부가합산(·ZEM) = 합계」 + 정책·부가 값이 같은 날 별도정책·부가서비스 사진과 맞는지
// node tools/검산/SK요약합산.js [--check]  → docs/SK_요약합산_검산.md
'use strict';
const fs = require('fs'), path = require('path');
const 뿌리 = path.join(__dirname, '..', '..');
const 자료 = JSON.parse(fs.readFileSync(path.join(뿌리, 'tests', '정답지_단가표', '2026-11-27', 'SK_요약합산.json'), 'utf8'));
const c = require(path.join(뿌리, 'chamsem', 'load.js'))();
// 같은 날 SK 부가서비스 (KakaoTalk_261127_134946_11 「부가서비스」 — 유치 시 만원): 마이스마트콜3 · 우주패스(공통약정 개통 제외) · T ALL CARE
const 부가 = { 'SK-T2': { 마이스마트콜: 1, 우주패스: 1, TALLCARE: 1 }, 'SK-T3': { 마이스마트콜: 1, 우주패스: 1, TALLCARE: 0.5 }, 'SK-T4': { 마이스마트콜: 1, 우주패스: 1, TALLCARE: 1 } };
const ZEM = 15;   // 같은 사진 「I♥ZEM 정책」 신규(선택약정) M·R·S구간 +15만
const 유형 = 열 => (/MNP/.test(열) ? 'MNP' : /기변/.test(열) ? '기변' : '010신규');
const 방식 = 열 => (/공통/.test(열) ? '공통지원금' : '선택약정');
const 합 = a => Math.round(a.reduce((t, x) => t + (x || 0), 0) * 10) / 10;

const 줄 = [], 틀림 = [];
let 칸수 = 0, 맞음 = 0;
for (const 표 of 자료.표) {
  for (const [기종, 칸들] of Object.entries(표.줄)) {
    칸들.forEach((v, i) => {
      if (!v) return;
      칸수++;
      const 열 = 표.열[i], 채널 = 열.split(' ')[0];
      const [계, ...몫] = v;
      const 문제 = [];
      if (합(몫) !== 계) 문제.push(`합 ${합(몫)} ≠ 합계 ${계}`);
      const 이름 = 표.칸모양;
      const 추 = 이름.indexOf('추가지원금 정책') - 1, 부 = 이름.indexOf('부가합산') - 1, 젬 = 이름.indexOf('ZEM 정책') - 1;
      if (추 >= 0) {
        const 기대 = 방식(열) === '선택약정' ? c.run(`별도정책가산(창고.별도정책가산.SK, ${JSON.stringify(기종)}, '${유형(열)}', '선택약정', 200000).원`) / 10000 : 0;
        if ((몫[추] || 0) !== 기대) 문제.push(`추가지원금 정책 ${몫[추] || 0} ≠ 별도정책 사진 ${기대}`);
      }
      if (부 >= 0) {
        const p = 부가[채널], 기대 = 합([p.마이스마트콜, 방식(열) === '공통지원금' ? 0 : p.우주패스, p.TALLCARE]);
        if (몫[부] !== 기대) 문제.push(`부가합산 ${몫[부]} ≠ 부가서비스 사진 ${기대}`);
      }
      if (젬 >= 0 && 몫[젬] !== ZEM) 문제.push(`ZEM ${몫[젬]} ≠ ${ZEM}`);
      if (문제.length) 틀림.push({ 표: 표.제목, 기종, 열, 문제 }); else 맞음++;
    });
  }
}
const L = ['# SK 요약합산본 검산 (2026-11-27 사진 4장)', '',
  '> `node tools/검산/SK요약합산.js`가 만듭니다. 판독 원본 `tests/정답지_단가표/2026-11-27/SK_요약합산.json` (Claude 눈 판독 · 보스 확인 전).', '',
  `- 칸 **${칸수}개** 중 **${맞음}개 맞음** · 어긋남 **${틀림.length}개**`,
  '- 검산 세 가지: ① 액면 + 추가지원금 정책 + 부가합산(·ZEM) = 합계 ② 추가지원금 정책 값 = 같은 날 별도정책 사진의 기종별 가산(창고 `별도정책가산_2026-11-27.json`, 엔진 `별도정책가산()`) ③ 부가합산 = 같은 날 부가서비스 사진(마이스마트콜 1 · 우주패스 1(공통지원금 개통 제외) · T ALL CARE T2·T4 1 / T3 0.5)',
  '- 이 표의 합계는 「추가지원금을 가산 기준 이상 설정 + 부가서비스 전부 유치」를 가정한 최대치입니다. 엔진은 액면에서 시작해 매장지원금에 따라 가산을 붙이고(3번 항목), 부가는 켠 것만 더합니다.', ''];
if (틀림.length) { L.push('## 어긋난 칸', '', '| 표 | 기종 | 열 | 문제 |', '|---|---|---|---|'); 틀림.forEach(x => L.push(`| ${x.표} | ${x.기종} | ${x.열} | ${x.문제.join(' · ')} |`)); }
else L.push('모든 칸이 세 가지 검산을 통과했습니다.');
const 글 = L.join('\n') + '\n', 파일 = path.join(뿌리, 'docs', 'SK_요약합산_검산.md');
if (process.argv.includes('--check')) console.log(JSON.stringify({ 같: fs.existsSync(파일) && fs.readFileSync(파일, 'utf8') === 글, 칸수, 맞음, 틀림 }));
else { fs.writeFileSync(파일, 글); console.log(글); }
