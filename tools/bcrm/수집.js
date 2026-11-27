// 블랙문 BCRM 단가표 엑셀 받기 — 읽기만 (2026-11-27 보스 허락)
//  · 아이디·비밀번호는 환경변수 BCRM_ID · BCRM_PW (깃허브 비밀값)에서만 읽습니다. 화면·로그·파일에 절대 안 씁니다.
//  · 캡처·녹화·추적 파일을 만들지 않습니다 (screenshot · video · trace 안 씀).
//  · 문자 인증 · 캡차 · 로그인 실패 · 차단이 보이면 즉시 멈추고 상태.json에 「멈춤」을 적습니다. 우회하지 않습니다.
//  · 누르는 것은 로그인 버튼 · 설정.json의 메뉴 글자 · 엑셀 내려받기 버튼뿐. 「신청·저장·삭제·등록·수정·변경·승인·주문·개통·전송」 글자가 든 것은 절대 안 누릅니다.
//  · 설정.json에 메뉴가 아직 없으면(첫 실행) 화면 이름·메뉴 글자만 기록합니다 — 숫자·@·긴 글은 버립니다 (개인정보·금액 안 남김).
// node tools/bcrm/수집.js --밖 <폴더> [--살피기] [--상태 <이전 상태.json>] [--지금 YYYY-MM-DDTHH:MM]
'use strict';
const fs = require('fs'), path = require('path');
const 인자 = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const 밖 = 인자('--밖', 'bcrm_out'); fs.mkdirSync(path.join(밖, '엑셀'), { recursive: true });
const 설정 = JSON.parse(fs.readFileSync(인자('--설정', path.join(__dirname, '설정.json')), 'utf8'));   // --설정은 검사(가짜 사이트)용

// 한국 시간 날짜·시각
const 지금 = 인자('--지금') ? new Date(인자('--지금') + ':00+09:00') : new Date();
const 한국 = new Date(지금.getTime() + 9 * 3600e3).toISOString();
const 오늘 = 한국.slice(0, 10), 시각 = 한국.slice(11, 16).replace(':', '');

const 금지버튼 = /신청|저장|삭제|등록|수정|변경|승인|주문|개통|전송|탈퇴|결제|발송|요청|접수/;
const 막힘글 = [
  ['문자 인증', /인증\s*번호|문자\s*인증|휴대폰\s*인증|본인\s*인증|SMS|OTP|2단계\s*인증|인증코드/i],
  ['캡차', /캡차|captcha|자동\s*입력\s*방지|보안\s*문자|로봇이\s*아닙니다|recaptcha|hcaptcha/i],
  ['차단', /접근이\s*(차단|제한|거부)|차단되었습니다|허용되지\s*않은\s*(IP|아이피|접근)|해외\s*(IP|접속)|Access\s*Denied|Forbidden|too\s*many\s*requests/i],
  ['로그인 실패', /(아이디|비밀번호|ID|PW).{0,15}(일치하지|틀렸|잘못|확인해\s*주|올바르지)|로그인에\s*실패|계정이\s*(잠|정지)/i],
];

// 이전 상태 — 「재시도는 하루 1번」 (2026-11-27 내가 정함: 보안 막힘은 그날 더 안 함, 다음 날 1번 · 로그인 실패는 보스가 다시 켤 때까지 안 함)
const 이전 = (() => { try { return JSON.parse(fs.readFileSync(인자('--상태', ''), 'utf8')); } catch (e) { return null; } })();
const 상태 = { 날짜: 오늘, 시각, 결과: null, 사유: null, 받은파일: [], 다음: null, 이번오늘시도: 1 };
function 끝(결과, 사유, 코드) {
  Object.assign(상태, { 결과, 사유 });
  fs.writeFileSync(path.join(밖, '상태.json'), JSON.stringify(상태, null, 1));
  console.log(`${결과 === '받음' ? '✔' : 결과 === '살핌' ? '·' : '✘'} BCRM ${결과}${사유 ? ' — ' + 사유 : ''}`);
  process.exit(코드);
}
if (이전 && !process.argv.includes('--다시시작')) {
  if (이전.결과 === '멈춤' && 이전.사유 && 이전.사유.startsWith('로그인 실패'))
    { 상태.다음 = 이전.다음; 끝('멈춤', '로그인 실패가 있었습니다 — 비밀값을 다시 넣고 「다시시작」으로 돌릴 때까지 안 합니다 (계정 잠김 방지)', 1); }
  if (이전.결과 === '멈춤' && 이전.날짜 === 오늘)
    { 끝('멈춤', `오늘 이미 멈춤(${이전.사유}) — 재시도는 내일 한 번`, 1); }
  if (이전.결과 === '오류' && 이전.날짜 === 오늘 && (이전.이번오늘시도 || 1) >= 2)
    { 끝('오류', '오늘 두 번 실패 — 재시도는 하루 1번까지', 1); }
  if (이전.결과 === '오류' && 이전.날짜 === 오늘) 상태.이번오늘시도 = (이전.이번오늘시도 || 1) + 1;
  if (이전.결과 === '받음' && 이전.날짜 === 오늘 && 이전.시각 && 시각 < '1200' && 이전.시각 < '1200')
    { /* 같은 오전에 이미 받음 — 그래도 한 번 더 받아 쌓습니다 (덮어쓰지 않음) */ }
}

const 아이디 = process.env.BCRM_ID, 비번 = process.env.BCRM_PW;
if (!아이디 || !비번) 끝('멈춤', '비밀값 BCRM_ID · BCRM_PW가 아직 없습니다 (보스가 넣으면 바로 돕니다)', 1);

// 화면 글자 거르기 — 숫자·@·아이디가 든 글, 30자 넘는 글은 버림
const 깨끗 = t => { t = (t || '').replace(/\s+/g, ' ').trim(); if (!t || t.length > 30 || /\d|@/.test(t) || t.includes(아이디)) return null; return t; };

async function 화면글(page) { return (await page.evaluate(() => document.body ? document.body.innerText : '')) || ''; }
async function 막힘검사(page, 응답) {
  if (응답 && [401, 403, 429, 451, 503].includes(응답.status())) return `차단 (HTTP ${응답.status()})`;
  const 글 = await 화면글(page);
  const 틀 = await page.$('iframe[src*="recaptcha"], iframe[src*="hcaptcha"], iframe[src*="captcha"], .g-recaptcha, .h-captcha');
  if (틀) return '캡차';
  for (const [이름, re] of 막힘글) if (re.test(글)) return 이름;
  return null;
}
async function 기록(page, 단계) {
  const 메뉴 = await page.evaluate(() => [...document.querySelectorAll('nav a, nav button, header a, aside a, [role=menuitem], .menu a, .gnb a, .lnb a, ul li > a, button')]
    .map(e => (e.innerText || e.value || e.title || '').trim()).filter(Boolean));
  const 엑셀 = await page.evaluate(() => [...document.querySelectorAll('a, button, input[type=button]')]
    .map(e => (e.innerText || e.value || e.title || '').trim()).filter(t => /엑셀|excel|xlsx|다운|내려받/i.test(t)));
  const 제목 = await page.evaluate(() => [...document.querySelectorAll('h1, h2, h3, .title, .tit')].map(e => (e.innerText || '').trim()));
  const u = new URL(page.url());
  return { 단계, 화면이름: 깨끗(await page.title()), 주소: u.origin + u.pathname,
    제목: [...new Set(제목.map(깨끗).filter(Boolean))].slice(0, 30),
    메뉴: [...new Set(메뉴.map(깨끗).filter(Boolean))].slice(0, 150),
    엑셀버튼: [...new Set(엑셀.map(깨끗).filter(Boolean))] };
}
async function 누르기(page, 글자, 종류) {
  if (금지버튼.test(글자)) throw new Error(`금지 글자가 든 ${종류}는 안 누릅니다`);
  const 후보 = page.getByText(글자, { exact: true });
  if (await 후보.count() === 0) return false;
  const 실제 = ((await 후보.first().innerText().catch(() => '')) || '').trim();
  if (금지버튼.test(실제)) throw new Error(`금지 글자가 든 ${종류}는 안 누릅니다`);
  await 후보.first().click();
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  return true;
}

(async () => {
  let 브라우저;
  try {
    const { chromium } = require('playwright');
    브라우저 = await chromium.launch();
    const ctx = await 브라우저.newContext({ acceptDownloads: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const page = await ctx.newPage();
    const 응답 = await page.goto(설정.주소, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => null);
    if (!응답) 끝('오류', '사이트에 닿지 못했습니다 (해외 서버에서 막혔을 수 있음 → 매장 PC 예약 작업으로)', 1);
    let 막 = await 막힘검사(page, 응답);
    if (막) 끝('멈춤', 막 + ' — 로그인 전 화면', 1);
    const 비번칸 = await page.$('input[type=password]');
    if (!비번칸) 끝('멈춤', '표 모양이 바뀌었음 — 로그인 칸(비밀번호 칸)을 못 찾았습니다', 1);
    const 아이디칸 = await page.evaluateHandle(pw => {
      const f = pw.form || document;
      const 칸들 = [...f.querySelectorAll('input')].filter(i => ['text', 'email', 'tel', ''].includes((i.getAttribute('type') || '').toLowerCase()) && i.offsetParent !== null);
      return 칸들[0] || null;
    }, 비번칸);
    if (!아이디칸 || !(await 아이디칸.asElement())) 끝('멈춤', '표 모양이 바뀌었음 — 아이디 칸을 못 찾았습니다', 1);
    await 아이디칸.asElement().fill(아이디);
    await 비번칸.fill(비번);
    await Promise.all([page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {}), 비번칸.press('Enter')]);
    await page.waitForTimeout(3000);
    막 = await 막힘검사(page, null);
    if (막) { if (막 === '로그인 실패') 상태.다음 = '보스: 비밀값 BCRM_ID·BCRM_PW 확인 → 「다시시작」'; 끝('멈춤', 막 + ' — 로그인 직후', 1); }
    if (await page.$('input[type=password]:visible')) 끝('멈춤', '로그인 실패 — 로그인 뒤에도 비밀번호 칸이 그대로입니다', 1);

    const 기록들 = [await 기록(page, '로그인 뒤 첫 화면')];
    if (process.argv.includes('--살피기') || !설정.메뉴 || !설정.내려받기) {
      fs.writeFileSync(path.join(밖, `화면기록_${오늘}_${시각}.json`), JSON.stringify(기록들, null, 1));
      끝('살핌', '로그인 성공 · 화면 이름·메뉴만 기록 (엑셀 받는 길은 이 기록을 보고 설정.json에 채움)', 0);
    }
    for (const 글자 of 설정.메뉴) {
      if (!(await 누르기(page, 글자, '메뉴'))) { 기록들.push(await 기록(page, `「${글자}」 못 찾음`)); fs.writeFileSync(path.join(밖, `화면기록_${오늘}_${시각}.json`), JSON.stringify(기록들, null, 1)); 끝('멈춤', `표 모양이 바뀌었음 — 메뉴 「${글자}」가 없습니다`, 1); }
      막 = await 막힘검사(page, null); if (막) 끝('멈춤', `${막} — 메뉴 「${글자}」 뒤`, 1);
    }
    const 받기 = page.waitForEvent('download', { timeout: 60000 });
    if (!(await 누르기(page, 설정.내려받기, '내려받기 버튼'))) 끝('멈춤', `표 모양이 바뀌었음 — 내려받기 「${설정.내려받기}」가 없습니다`, 1);
    const 내 = await 받기;
    const 원이름 = (내.suggestedFilename() || 'bcrm.xlsx').replace(/[^\w.가-힣-]/g, '_');
    let 이름 = `${오늘}_${시각}_${원이름}`, n = 2;
    while (fs.existsSync(path.join(밖, '엑셀', 이름))) 이름 = `${오늘}_${시각}_${n++}_${원이름}`;   // 덮어쓰지 않음
    await 내.saveAs(path.join(밖, '엑셀', 이름));
    상태.받은파일.push('엑셀/' + 이름);
    끝('받음', null, 0);
  } catch (e) {
    // 오류 글에는 입력값이 섞일 수 있어 종류만 남깁니다
    끝('오류', `${(e && e.name) || '오류'} — ${String((e && e.message) || '').split('\n')[0].replace(아이디 || '\u0000', '***').replace(비번 || '\u0000', '***').slice(0, 120)}`, 1);
  } finally { if (브라우저) await 브라우저.close().catch(() => {}); }
})();
