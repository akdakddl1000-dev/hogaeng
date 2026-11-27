// 스마트초이스 「단말기 지원금 조회」 — 기종 하나의 결과 표를 읽습니다 (2026-11-27)
// · 브라우저가 페이지의 대기열(NetFUNNEL)을 정상적으로 거쳐 들어갑니다. 대기열을 건너뛰는 직접 호출은 하지 않습니다.
// · 봇 확인·캡차 화면이 나오면 그날 수집을 멈춥니다 (우회 시도 없음).
// · 뽑기()는 페이지 안에서 도는 함수입니다 — 검사(tests)는 저장해 둔 결과 페이지에 같은 함수를 돌려 구조가 바뀌었는지 봅니다.
'use strict';
const 주소 = 'https://www.smartchoice.or.kr/smc/mobile/dantongList.do';

// 페이지 안에서 실행 (직렬화되어 넘어감 — 바깥 변수 못 씀)
function 뽑기() {
  const 수 = t => { const m = String(t || '').replace(/,/g, '').match(/\d+/); return m ? +m[0] : null; };
  const 글 = e => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
  const 결과 = { 기종: 글(document.querySelector('.block_txt.txtBlue strong')), 출고가: {}, 구간: [], 문제: [] };
  const 표들 = [...document.querySelectorAll('table')];
  const 출표 = 표들.find(t => /출고가 및 이동통신사별 가격 비교/.test(글(t.querySelector('caption'))));
  if (!출표) 결과.문제.push('출고가 표 없음');
  else {
    const 줄 = [...출표.querySelectorAll('tr')].find(tr => tr.querySelectorAll('td').length >= 3);
    const 칸 = 줄 ? [...줄.querySelectorAll('td')].slice(-3) : [];
    ['SK', 'KT', 'LG'].forEach((c, i) => 결과.출고가[c] = 칸[i] ? 수(글(칸[i])) : null);
  }
  const 본 = document.querySelector('#planTable');
  if (!본) { 결과.문제.push('요금 구간 표(#planTable) 없음'); return 결과; }
  let 지금 = null;
  [...본.querySelectorAll('tr')].forEach(tr => {
    const 구간칸 = [...tr.querySelectorAll('td[rowspan]')].find(td => /만원/.test(글(td)));
    if (구간칸) { 지금 = { 구간: 글(구간칸), 요금제: {}, 선약: {}, 기변: {}, 번이: {}, 공시일: {}, 없음: [] }; 결과.구간.push(지금); }
    if (!지금) return;
    const 이름 = [...tr.querySelectorAll('th')].map(글).join(' ');
    // 「해당사항 없음(비출시 단말기, 지원금 비제공)」 통신사는 그 구간 내내 한 칸으로 합쳐져 있어, 다음 줄들은 칸이 적습니다
    const 요금줄 = /요금제 및 월정액/.test(이름);
    const 칸 = [...tr.querySelectorAll('td')].filter(td => td !== 구간칸).slice(요금줄 ? -3 : -(3 - 지금.없음.length));
    if (요금줄 && 칸.length < 3) return;
    const 통 = 요금줄 ? ['SK', 'KT', 'LG'] : ['SK', 'KT', 'LG'].filter(c => !지금.없음.includes(c));
    if (!요금줄 && 칸.length < 통.length) return;
    if (요금줄) 통.forEach((c, i) => {
      if (/해당사항 없음/.test(글(칸[i]))) { 지금.없음.push(c); 지금.요금제[c] = null; return; }
      const a = 칸[i].querySelector('a'), 월 = 글(칸[i].querySelector('span'));
      지금.요금제[c] = a ? { 이름: 글(a), 월: 수(월) } : null;
    });
    else if (/선택약정/.test(이름)) 통.forEach((c, i) => 지금.선약[c] = 수(글(칸[i])));
    else if (/기기변경/.test(이름)) 통.forEach((c, i) => 지금.기변[c] = 수(글(칸[i])));
    else if (/번호이동/.test(이름)) 통.forEach((c, i) => 지금.번이[c] = 수(글(칸[i])));
    else if (/공시일/.test(이름)) 통.forEach((c, i) => { const m = 글(칸[i]).match(/\d{4}-\d{2}-\d{2}/); 지금.공시일[c] = m ? m[0] : null; });
  });
  if (!결과.구간.length) 결과.문제.push('요금 구간이 하나도 없음');
  결과.구간.forEach(g => { if (g.없음.length < 3 && (!Object.keys(g.기변).length || !Object.keys(g.번이).length)) 결과.문제.push(`${g.구간}: 공통지원금 줄 없음`); });
  return 결과;
}

// 봇 확인·캡차 화면인지 (그러면 멈춤)
async function 막힘인가(page) {
  const t = (await page.evaluate(() => document.body ? document.body.innerText : '').catch(() => '')).slice(0, 3000);
  return /security verification|malicious bots|자동입력 방지|보안문자를 입력|captcha|로봇이 아닙니다/i.test(t) ? t.slice(0, 120) : null;
}

// 기종 목록 (제조사별) — 페이지가 쓰는 함수를 그대로 부릅니다
async function 기종목록(page) {
  await page.goto(주소, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const 막 = await 막힘인가(page); if (막) throw Object.assign(new Error('봇 확인 화면: ' + 막), { 막힘: true });
  const 목록 = [];
  for (const 제 of ['삼성전자', '애플', '기타']) {
    const 있 = await page.$(`#dan_Mau option[value="${제}"]`); if (!있) continue;
    await page.selectOption('#dan_Mau', 제);
    await page.evaluate(() => choiceProductMau('', ''));
    await page.waitForTimeout(2500);
    (await page.$$eval('#productName option', os => os.map(o => [o.value, o.textContent.trim()])))
      .filter(([v]) => v && v !== '0').forEach(([v, n]) => 목록.push({ 제조사: 제, 값: v, 이름: n }));
  }
  return 목록;
}

// 기종 하나 조회 — 대기열을 정상적으로 거쳐 결과 페이지까지
async function 기종조회(page, 기종) {
  await page.goto(주소, { waitUntil: 'domcontentloaded', timeout: 60000 });
  let 막 = await 막힘인가(page); if (막) throw Object.assign(new Error('봇 확인 화면: ' + 막), { 막힘: true });
  await page.selectOption('#dan_Mau', 기종.제조사);
  await page.evaluate(() => choiceProductMau('', ''));
  await page.waitForTimeout(2000);
  await page.evaluate(v => { const o = document.querySelector('#productName'); o.value = v.값; const n = document.querySelector('#dan_Pc_Name'); if (n) n.value = v.이름; }, 기종);
  const 탐 = page.waitForResponse(r => /dantongList\.do/.test(r.url()) && r.request().method() === 'POST', { timeout: 90000 });
  await page.evaluate(() => danAllSearch('web'));
  await 탐;
  await page.waitForLoadState('domcontentloaded');
  await page.waitForSelector('#planTable', { timeout: 30000 }).catch(() => {});
  await page.waitForLoadState('load').catch(() => {});
  // 표가 다 그려질 때까지 (줄 수가 세 번 연속 같을 때까지)
  let 앞 = -1, 같음 = 0;
  for (let i = 0; i < 30 && 같음 < 3; i++) {
    const n = await page.evaluate(() => document.querySelectorAll('#planTable tr').length).catch(() => 0);
    같음 = (n === 앞 && n > 0) ? 같음 + 1 : 0; 앞 = n; await page.waitForTimeout(700);
  }
  막 = await 막힘인가(page); if (막) throw Object.assign(new Error('봇 확인 화면: ' + 막), { 막힘: true });
  let r = await page.evaluate(뽑기);
  if (r.문제.length) { await page.waitForTimeout(4000); r = await page.evaluate(뽑기); }   // 한 번 더 — 그래도 문제면 구조가 바뀐 것
  r.url = 주소 + ' (기종: ' + 기종.이름 + ')';
  return r;
}

module.exports = { 주소, 뽑기, 막힘인가, 기종목록, 기종조회 };
