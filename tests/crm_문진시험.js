// CRM 패치(crm/참셈연결_패치.md)를 운영 사본에 붙이고 + crm/참셈문진.gs 를 더해, 가짜 Apps Script에서 실제로 돌려 봅니다.
// 결과를 JSON 한 줄로 찍습니다 — tests/check_all.py 13번이 읽습니다.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const 뿌리 = path.join(__dirname, '..');
const 만들기 = require('./가짜앱스크립트.js');
const 결과 = {};

let gs = fs.readFileSync(path.join(뿌리, 'crm', '호갱약방_대장_캘린더.gs'), 'utf8');
const 블록 = [...fs.readFileSync(path.join(뿌리, 'crm', '참셈연결_패치.md'), 'utf8').matchAll(/```javascript\n([\s\S]*?)```/g)].map(m => m[1]);
결과.패치 = { 블록: 블록.length / 2, 붙음: 0 };
for (let i = 0; i < 블록.length; i += 2) {
  const 전 = 블록[i], 후 = 블록[i + 1];
  if (gs.split(전).length === 2) { gs = gs.replace(전, () => 후); 결과.패치.붙음++; }
}
// 보스가 실제로 붙이는 것은 「완성본」 전체 — 패치를 붙인 사본과 글자 하나까지 같은지 본 뒤, 완성본 그 자체를 돌립니다
const 완성본 = fs.readFileSync(path.join(뿌리, 'crm', '완성본', '호갱약방_대장_캘린더.gs'), 'utf8');
결과.완성본같음 = 완성본.split('\n').slice(2).join('\n') === gs;
gs = 완성본;
const 문진gs = fs.readFileSync(path.join(뿌리, 'crm', '참셈문진.gs'), 'utf8');

const AI글 = JSON.stringify({ 요금화면인가: true, 통신사: 'KT', 회선: [{ 요금제이름: '베이직', 월정액: 80000, 선택약정: '있음', 약정개월: 24, 약정남은개월: 15,
  할부: '있음', 월할부금: 41500, 할부잔액: 400000, 할부남은개월: 10, 데이터사용GB: 12 }], 결합: '있음', 결합이름: 'KT_총액결합', 인터넷: '있음', 인터넷월요금: 33000, 못읽은것: [] });
const 앱 = 만들기({
  속성: { SHEET_ID: 'SHEET1', TOKEN: 'tok123' },
  // 키 시험: 「sk-ant-api…」는 x-api-key만 받고, 그 밖의 키(sk-ant-usr…)는 Bearer + oauth 베타만 받는 서버로 흉내
  AI응답: (url, o) => (/^sk-ant-api/.test(o.headers['x-api-key'] || '') || (/^Bearer sk-ant-usr/.test(o.headers['authorization'] || '') && /oauth-2025-04-20/.test(o.headers['anthropic-beta']))) ? ({ code: 200, body: JSON.stringify({ model: 'claude-opus-5-5', stop_reason: 'end_turn', usage: { input_tokens: 2400, output_tokens: 1800 }, content: [{ type: 'text', text: AI글 }] }) }) : ({ code: 401, body: JSON.stringify({ error: { type: 'authentication_error', message: 'invalid x-api-key' } }) })
});
const ctx = vm.createContext(앱.g);
vm.runInContext(gs + '\n' + 문진gs + '\n;globalThis.__부르기 = (식) => eval(식);', ctx, { filename: 'CRM+문진.gs' });
const 부 = 식 => ctx.__부르기(식);
const 포스트 = 몸 => JSON.parse(부(`doPost({postData:{contents:${JSON.stringify(JSON.stringify(몸))}}}).getContent()`));

// 손님 폰이 보내는 문진 (문진.js로 만듦)
const M = require(path.join(뿌리, 'chamsem', '문진.js'));
const 문 = M.문진_새로('mtest1234'); 문.시작 = new Date().toISOString();
문.동의 = { 개인정보: true, 혜택: false, 시각: 문.시작 };
M.문진_답(문, '이름', '홍길동'); M.문진_답(문, '연락처', '010-1234-5678'); M.문진_답(문, '통신사', 'KT'); M.문진_모름(문, '사람.0.데이터');
문.답['이상한키'] = { 값: '<script>', 상태: '답', 출처: '손님' };

try {
  결과.doGet = 부(`(()=>{const o=doGet({parameter:{p:'munjin'}});return o.파일+'|'+o.제목})()`);
  결과.doGet옛 = 부(`doGet({parameter:{}}).getContent()`);
  // 사진: 키 없음 → 멈춤 / 키 넣으면 읽음 / 3장 넘으면 멈춤 / 동의 없으면 멈춤
  결과.사진키없음 = 부(`munjinPhoto('mtest1234','AAAA','image/jpeg',true)`).문제;
  앱.속성.ANTHROPIC_API_KEY = 'sk-ant-usr01-test';
  결과.사진동의없음 = 부(`munjinPhoto('mtest1234','AAAA','image/jpeg',false)`).문제;
  const p1 = 부(`munjinPhoto('mtest1234','AAAA','image/jpeg',true)`);
  결과.사진읽음 = p1.결과 ? p1.결과.통신사 + '/' + p1.결과.회선.length : p1.문제;
  결과.사진비용숨김 = !('비용' in p1);
  const 보낸 = 앱.보낸[0];
  결과.AI요청 = 보낸 ? { 주소: 보낸.url, 키: 보낸.o.headers['authorization'], x키: 보낸.o.headers['x-api-key'] || null, 판: 보낸.o.headers['anthropic-version'], 모델: JSON.parse(보낸.o.payload).model,
    보낸수: 앱.보낸.length, 기억: 앱.속성.ANTHROPIC_AUTH_MODE,
    주민칸없음: !/주민|계좌|카드번호/.test(JSON.stringify(JSON.parse(보낸.o.payload).output_config.format.schema)) } : null;
  부(`munjinPhoto('mtest1234','AAAA','image/jpeg',true)`); 부(`munjinPhoto('mtest1234','AAAA','image/jpeg',true)`);
  결과.사진4장째 = 부(`munjinPhoto('mtest1234','AAAA','image/jpeg',true)`).문제;
  const 로그 = 앱.ss.getSheetByName('문진사진기록');
  결과.비용기록 = 로그 ? 로그.getRange(2, 1, 1, 8).getValues()[0].slice(2, 7) : null;
  // 옛 Console 키(sk-ant-api…)도 됨 — Bearer가 거절되면 x-api-key로 (새 손님 세션)
  앱.속성.ANTHROPIC_API_KEY = 'sk-ant-api03-test'; delete 앱.속성.ANTHROPIC_AUTH_MODE;
  const n0 = 앱.보낸.length;
  const p2 = 부(`munjinPhoto('mtest5678','AAAA','image/jpeg',true)`);
  결과.api키 = { 읽음: !!p2.결과, 첫머리: Object.keys(앱.보낸[n0].o.headers).filter(h => /x-api-key|authorization/.test(h)), 기억: 앱.속성.ANTHROPIC_AUTH_MODE };
  // 틀린 키 → 손님에게는 쉬운 말, 「문진사진기록」에 원인
  앱.속성.ANTHROPIC_API_KEY = 'sk-ant-zzz-wrong'; delete 앱.속성.ANTHROPIC_AUTH_MODE;
  const p3 = 부(`munjinPhoto('mtest9999','AAAA','image/jpeg',true)`);
  결과.틀린키 = p3.문제 || null;
  // 제출
  결과.동의없이제출 = 부(`munjinSubmit(${JSON.stringify({ ...문, 동의: { 개인정보: false } })})`).ok;
  const s1 = 부(`munjinSubmit(${JSON.stringify(문)})`);
  결과.제출 = s1.ok;
  const 접 = 앱.ss.getSheetByName('접수고객');
  const 줄 = 접.getRange(3, 1, 1, 23).getValues()[0], H = 부('JHEAD');
  const 칸 = h => 줄[H.indexOf(h)];
  결과.접수줄 = { 상태: 칸('상태'), 고객명: 칸('고객명'), 연락처: 칸('연락처'), 통신사: 칸('통신사'), 개인정보동의: 칸('개인정보동의'), 혜택안내동의: 칸('혜택안내동의'), 문진표: String(칸('문진표')).slice(0, 12) };
  결과.이상한키버림 = !JSON.parse(칸('일정데이터')).munjin.답['이상한키'];
  // 목록 · 토큰
  결과.틀린토큰 = 포스트({ token: 'x', action: 'munjin_list' }).ok;
  const 목 = 포스트({ token: 'tok123', action: 'munjin_list' });
  결과.목록 = 목.rows.map(r => [r.고객명, r.정확도, !!r.munjin]);
  // 확정
  const 확 = 포스트({ token: 'tok123', action: 'munjin_done', receipt_id: 목.rows[0].receipt_id, munjin: 목.rows[0].munjin });
  결과.확정 = [확.ok, 확.status, 포스트({ token: 'tok123', action: 'munjin_list' }).rows.length];
  // 진단 저장 (참셈 「CRM 저장」) — 같은 연락처 줄에 진단 데이터
  const q = 포스트({ token: 'tok123', stage: 'quote', customer: { name: '홍길동', phone: '01012345678', kind: '무선', summary: '참셈 시험' }, diagnosis: { 판: '참셈 고객 데이터 v1' } });
  결과.진단저장 = [q.ok, !!JSON.parse(접.getRange(3, H.indexOf('일정데이터') + 1).getValues()[0][0]).chamsem];
  // 밤 정리: 확정 안 한 「접수」도 잠재고객으로
  const 문2 = JSON.parse(JSON.stringify(문)); 문2.답['이름'].값 = '김접수'; 문2.답['연락처'].값 = '010-2222-3333';
  부(`munjinSubmit(${JSON.stringify(문2)})`);
  부('nightly()');
  const 잠 = 앱.ss.getSheetByName('잠재고객');
  결과.밤정리 = { 접수고객남음: 접.getLastRow() - 2, 잠재고객: 잠 ? 잠.getLastRow() - 1 : 0 };
  결과.링크 = 부('showMunjinLink()');
  // 공개 정보: 깃허브 액션 → public_put → 드라이브 파일 → 매장 화면 public_get
  결과.공개없음 = 포스트({ token: 'tok123', action: 'public_get' }).data;
  const 넣 = 포스트({ token: 'tok123', action: 'public_put', data: { 수집시각: '2026-11-27T06:40:00+09:00', 값: [{ 종류: '출고가', 통신사: 'SK', 기종: '갤럭시 S26', 값: 1254000, 출처: '스마트초이스' }] } });
  const 받 = 포스트({ token: 'tok123', action: 'public_get' });
  결과.공개 = [넣.ok, 넣.값, 받.ok, 받.data && 받.data.값[0].값, 포스트({ token: 'x', action: 'public_get' }).ok, 포스트({ token: 'tok123', action: 'public_put', data: { 아무거나: 1 } }).ok];
} catch (e) { 결과.오류 = String(e && e.stack || e).slice(0, 600); }
console.log(JSON.stringify(결과));
