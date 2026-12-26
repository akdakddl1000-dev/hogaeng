#!/usr/bin/env node
// 통신사 공개 정보 매일 수집 (2026-11-27) — 깃허브 액션(.github/workflows/public-data.yml)이 매일 아침 돌립니다.
//   1) 통신사 공식 홈페이지(기준) — SK·KT·LG: 봇 확인·캡차·대기열을 못 넘으면 그날 그 출처는 멈춤 (우회 없음)
//   2) 스마트초이스(대조) — 기종마다 「단말기 지원금 조회」 결과 표 (대기열을 정상적으로 거침 · 기종 사이 3초 쉼)
//   3) 제로노트(셋째) — 여기서는 안 함. 매장 PC 캡처 → 사진 읽기로 (chamsem/공시읽기.js)
//   → 값마다 출처 URL·수집 시각 · 전날 대비 변동 · 요금표(data/carriers.json)와 요금제 비교
//   → <밖>/날짜.json · <밖>/최신.json 쓰고, CRM_URL·CRM_TOKEN이 있으면 CRM에 올림 (public_put)
// 사용: node tools/공개정보/수집.js --밖 out [--전날 prev/최신.json] [--기종 "갤럭시 S26,갤럭시 S26+"] [--공식 끔]
// 끝 코드: 0 정상 · 2 구조가 바뀜(읽기 실패) · 3 스마트초이스가 막힘/실패 — 액션이 빨간불로 알려 줍니다
'use strict';
const fs = require('fs'), path = require('path');
const 뿌리 = path.join(__dirname, '..', '..');
const 스 = require('./스마트초이스.js');
const 공 = require(path.join(뿌리, 'chamsem', '공개정보.js'));

const 인자 = {}; process.argv.slice(2).forEach((a, i, all) => { if (a.startsWith('--')) 인자[a.slice(2)] = all[i + 1]; });
const 밖 = 인자['밖'] || path.join(뿌리, 'out');
fs.mkdirSync(밖, { recursive: true });
const 지금 = () => new Date(Date.now() + 9 * 3600e3).toISOString().replace('Z', '+09:00').slice(0, 19) + '+09:00';
const 기록 = (...a) => console.log(지금().slice(11, 19), ...a);
const 쉼 = ms => new Promise(r => setTimeout(r, ms));

async function 공식시도(ctx) {
  const 상태 = {};
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  // KT — 공시지원금 목록. 목록 호출 전에 reCAPTCHA(봇 확인)를 거칩니다 → 거절되면 멈춤
  try {
    let 응답 = null;
    p.on('response', async r => { if (/retvSuFuList\.json/.test(r.url())) { try { 응답 = await r.json(); } catch (e) {} } });
    await p.goto('https://shop.kt.com/smart/supportAmtList.do', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(12000);
    const 막 = await 스.막힘인가(p);
    if (막) 상태.KT = { 상태: '막힘', 말: '봇 확인 화면 — 우회하지 않고 멈춤', url: p.url() };
    else if (!응답) 상태.KT = { 상태: '실패', 말: '목록 응답이 없음', url: p.url() };
    else if (응답.responseCode && 응답.responseCode !== '0000' && !응답.LIST_DATA) 상태.KT = { 상태: '막힘', 말: `목록 거절 (${응답.responseCode} ${String(응답.responseMessage || '').slice(0, 40)}) — reCAPTCHA 봇 확인으로 보임 · 우회하지 않음`, url: p.url() };
    else { 상태.KT = { 상태: '받음(해석 전)', 말: `목록 ${((응답.LIST_DATA || []).length)}줄 받음 — 칸 해석은 다음 판`, url: p.url() }; fs.writeFileSync(path.join(밖, 'KT공식_원본.json'), JSON.stringify(응답).slice(0, 2e6)); }
  } catch (e) { 상태.KT = { 상태: '실패', 말: e.message.slice(0, 120) }; }
  // SK — T다이렉트샵 지원금 공지. 대기열(NetFUNNEL) 화면을 60초 안에 못 넘으면 멈춤
  try {
    await p.goto('https://shop.tworld.co.kr/notice?tab=subsidy', { waitUntil: 'domcontentloaded', timeout: 60000 });
    let 넘음 = false;
    for (let i = 0; i < 12 && !넘음; i++) { await p.waitForTimeout(5000); 넘음 = !/\/nf\//.test(p.url()); }
    const 막 = await 스.막힘인가(p);
    상태.SK = 막 ? { 상태: '막힘', 말: '봇 확인 화면 — 우회하지 않고 멈춤', url: p.url() }
      : !넘음 ? { 상태: '막힘', 말: '대기열 화면을 60초 안에 못 넘음 — 우회하지 않고 멈춤', url: p.url() }
      : { 상태: '받음(해석 전)', 말: '지원금 공지 화면 열림 — 칸 해석은 다음 판', url: p.url() };
  } catch (e) { 상태.SK = { 상태: '실패', 말: e.message.slice(0, 120) }; }
  // LG — 공시지원금 화면. 보안 확인 화면이 뜨면 멈춤
  try {
    const r = await p.goto('https://www.lguplus.com/mobile/financing-model', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(6000);
    const 막 = await 스.막힘인가(p);
    상태.LG = 막 || (r && r.status() === 403) ? { 상태: '막힘', 말: '보안 확인(봇 차단) 화면 — 우회하지 않고 멈춤', url: p.url() }
      : { 상태: '받음(해석 전)', 말: '공시지원금 화면 열림 — 칸 해석은 다음 판', url: p.url() };
  } catch (e) { 상태.LG = { 상태: '실패', 말: e.message.slice(0, 120) }; }
  await p.close();
  return 상태;
}

(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  const ctx = await b.newContext({ locale: 'ko-KR', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
  const 시작 = 지금();
  const 출처상태 = {}, 값 = [], 수집요금제 = [], 기종결과 = [];
  let 구조바뀜 = false;

  // 1) 공식
  if (인자['공식'] !== '끔') {
    const s = await 공식시도(ctx);
    Object.entries(s).forEach(([c, v]) => 출처상태[c + ' 공식'] = v);
    기록('공식', JSON.stringify(s));
  }

  // 2) 스마트초이스 — 참셈이 아는 기종(공통 이름)만
  const 참셈 = require(path.join(뿌리, 'chamsem', 'load.js'))();
  const 우리기종 = new Set(인자['기종'] ? 인자['기종'].split(',').map(s => s.trim()) : 참셈.run('공통기종목록()'));
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  try {
    const 목록 = (await 스.기종목록(p)).filter(k => 우리기종.has(k.이름));
    기록('스마트초이스 기종', 목록.length, '/ 참셈 기종', 우리기종.size);
    let 된 = 0;
    for (const 기종 of 목록) {
      try {
        const r = await 스.기종조회(p, 기종);
        const 시각 = 지금();
        if (r.문제.length) { 구조바뀜 = true; 기종결과.push({ 기종: 기종.이름, 문제: r.문제 }); 기록('구조 문제', 기종.이름, r.문제.join(' / ')); continue; }
        ['SK', 'KT', 'LG'].forEach(c => { if (r.출고가[c] != null) 값.push({ 종류: '출고가', 통신사: c, 기종: 기종.이름, 값: r.출고가[c], 출처: '스마트초이스', url: r.url, 시각 }); });
        r.구간.forEach(g => ['SK', 'KT', 'LG'].forEach(c => {
          const 요 = g.요금제[c];
          if (요) 수집요금제.push({ 통신사: c, 이름: 요.이름, 월: 요.월, 구간: g.구간 });
          ['기변', '번이'].forEach(유 => { if (g[유][c] != null) 값.push({ 종류: '공통지원금', 통신사: c, 기종: 기종.이름, 구간: g.구간, 유형: 유, 요금제: 요, 값: g[유][c], 출처: '스마트초이스', url: r.url, 시각, 공시일: g.공시일[c] }); });
        }));
        된++; 기종결과.push({ 기종: 기종.이름, 구간: r.구간.length });
        기록('✔', 기종.이름, r.구간.length + '구간');
      } catch (e) {
        if (e.막힘) { 출처상태['스마트초이스'] = { 상태: '막힘', 말: e.message.slice(0, 120) + ' — 우회하지 않고 멈춤' }; 기록('막힘 — 멈춤', e.message); break; }
        기종결과.push({ 기종: 기종.이름, 오류: e.message.slice(0, 100) }); 기록('✘', 기종.이름, e.message.slice(0, 100));
      }
      await 쉼(3000);
    }
    if (!출처상태['스마트초이스']) 출처상태['스마트초이스'] = 된 ? { 상태: 구조바뀜 ? '구조바뀜' : '됨', 말: `기종 ${된}/${목록.length}`, url: 스.주소 } : { 상태: '실패', 말: '한 기종도 못 읽음', url: 스.주소 };
  } catch (e) {
    출처상태['스마트초이스'] = { 상태: e.막힘 ? '막힘' : '실패', 말: e.message.slice(0, 120) };
  }
  출처상태['제로노트'] = { 상태: '캡처로', 말: '자동 수집 안 함 — 매장 PC에서 캡처를 「호갱약방 단가표」 폴더에 넣으면 사진 읽기로 대조' };
  await b.close();

  // 3) 전날 · 대조 · 요금제 비교
  let 전날 = null;
  try { if (인자['전날'] && fs.existsSync(인자['전날'])) 전날 = JSON.parse(fs.readFileSync(인자['전날'], 'utf8')); } catch (e) {}
  const 칸 = 공.공개_대조(값, 전날 ? 전날.값 : []);
  const 요약 = 공.공개_요약(칸);
  const 요금표 = JSON.parse(fs.readFileSync(path.join(뿌리, 'data', 'carriers.json'), 'utf8')).plans;
  const 요금제비교 = 공.공개_요금제비교(수집요금제, 요금표);
  const 묶음 = { 판: 1, 수집시각: 지금(), 시작: 시작, 출처상태, 값, 전날값: 전날 ? 전날.값 : [], 기종결과,
    요약: { 칸: 요약.칸, 확인됨: 요약.확인됨, 한곳만: 요약.한곳만, 다름: 요약.다름, 변동: 요약.변동 }, 요금제비교 };
  const 날 = 묶음.수집시각.slice(0, 10);
  fs.writeFileSync(path.join(밖, `${날}.json`), JSON.stringify(묶음));
  fs.writeFileSync(path.join(밖, '최신.json'), JSON.stringify(묶음));
  기록('출처', JSON.stringify(출처상태));
  기록('요약', JSON.stringify(묶음.요약), '· 요금제 비교', `같음 ${요금제비교.같음} · 가격 다름 ${요금제비교.가격다름.length} · 요금표에 없음 ${요금제비교.표에없음.length}`);

  // 4) CRM에도 올리기 (비밀값이 있을 때만 · 매장 화면은 public-data 가지를 직접 받으므로 없어도 됨 — chamsem/공개정보.js 공개_직접받기)
  if (process.env.CRM_URL && process.env.CRM_TOKEN) {
    try {
      const r = await fetch(process.env.CRM_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ token: process.env.CRM_TOKEN, action: 'public_put', data: { ...묶음, 전날값: 묶음.전날값.filter(v => v.종류 === '공통지원금') } }) });
      기록('CRM', r.status, (await r.text()).slice(0, 120));
    } catch (e) { 기록('CRM 실패', e.message); }
  }
  const 스상 = 출처상태['스마트초이스'].상태;
  process.exit(구조바뀜 ? 2 : (스상 === '됨' ? 0 : 3));
})().catch(e => { console.log('수집 오류', e.stack); process.exit(1); });
