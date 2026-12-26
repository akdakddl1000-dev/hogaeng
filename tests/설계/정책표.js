// 정책표 → 참셈 단가표 (node tests/설계/정책표.js) — 2026-12-22 실제 파일
// 실전업무처리 「단가표 수집 키트」가 시트 「정책표」에 넣는 줄을 그대로 만들어(키트의 엑셀 읽기 규칙을 옮긴 것 + 실제 LG 안성 CSV),
// CRM 내주기(crm/참셈단가표_서버.js priceLatest_ — 실제 코드)와 참셈 읽기(chamsem/정책표읽기.js)를 거친 표가
// 같은 엑셀을 ⓪ 「엑셀 넣기」로 직접 읽은 표와 칸 하나까지 같은지 봅니다.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), R = path.join(__dirname, '..', '..');
const 폴 = path.join(R, 'tests/정답지_단가표/2026-12-22'), 옛 = path.join(R, 'tests/정답지_단가표/2026-12-18/엑셀');
const 조건 = require(path.join(R, 'tools/설계/오늘자료.js')).CSV(fs.readFileSync(path.join(R, 'tests/정답지_단가표/정책조건/정책조건_2026-12-24_1945.csv'), 'utf8'));
const 새참셈 = () => require(path.join(R, 'chamsem/load.js'))([path.join(R, 'chamsem/정책표읽기.js')]);

// 키트 dangaParse_ 를 격자에 그대로 옮긴 것: 「모델명」 줄 · 위 4줄 안의 제목에서 지원방식·시각 · 채널/구간/유형 머리 3줄 · 만 원 → 원
function 키트읽기(격자){
  const rows = [];
  for(const g of Object.values(격자)){
    const cell = (r, c) => String((g[r] || [])[c] === undefined || (g[r] || [])[c] === null ? '' : g[r][c]).trim();
    for(let i = 0; i < g.length; i++){
      if(cell(i, 0) !== '모델명') continue;
      let title = '';
      for(let k = i - 1; k >= Math.max(0, i - 4) && !title; k--){ const line = (g[k] || []).filter(x => x !== undefined && x !== null).join(' '); if(/RB|지원금|약정/.test(line)) title = line; }
      const dm = title.match(/(\d{4})[-.](\d{1,2})[-.](\d{1,2})\D*(\d{1,2})?시?\s*(\d{1,2})?/);
      const stamp = dm ? dm[1] + '-' + ('0' + dm[2]).slice(-2) + '-' + ('0' + dm[3]).slice(-2) + ' ' + ('0' + (dm[4] || 0)).slice(-2) + ':' + ('0' + (dm[5] || 0)).slice(-2) : '';
      const kind = /선택/.test(title) ? '선택약정' : '공통지원금';
      const width = Math.max((g[i] || []).length, (g[i + 1] || []).length, (g[i + 2] || []).length);
      let ch = '', gr = ''; const chs = [], grs = [];
      for(let c = 1; c < width; c++){ if(cell(i, c)) ch = cell(i, c); if(cell(i + 1, c)) gr = cell(i + 1, c); chs[c] = ch; grs[c] = gr; }
      let blank = 0;
      for(let r = i + 3; r < g.length; r++){
        const name = cell(r, 0);
        if(name === '모델명' || /RB|단가표/.test(name)) break;
        if(!name){ if(++blank >= 6) break; continue; }
        blank = 0;
        const code = (name.match(/\[\s*([^\]]+?)\s*\]/) || [])[1] || '', model = name.replace(/\[[^\]]*\]/g, '').trim();
        for(let c = 1; c < width; c++){
          const t = cell(i + 2, c), v = parseFloat(cell(r, c).replace(/,/g, ''));
          if(!/^(신규|MNP|기변)$/.test(t) || isNaN(v)) continue;
          const c0 = chs[c] || '', carrier = /^SK/i.test(c0) ? 'SKT' : /^KT/i.test(c0) ? 'KT' : /^LG|U\+/i.test(c0) ? 'LG U+' : c0;
          rows.push({carrier, ch: c0, kind, model, code, grade: grs[c] || '', type: t, won: Math.abs(v) < 1000 ? Math.round(v * 10000) : Math.round(v), stamp});
        }
      }
    }
  }
  return rows;
}
(async () => {
  const 참 = 새참셈(), 정책표 = [], 직접 = {};
  const 넣기 = async (파일, id) => { const 격 = await 참.ctx.엑셀격자(fs.readFileSync(파일)); const rs = 키트읽기(격); assert(rs.length > 300, 파일 + ' 줄이 너무 적음');
    rs.forEach(r => 정책표.push([r.carrier, r.ch, r.kind, r.model, r.code, r.grade, r.type, r.won, r.stamp, id, path.basename(파일)])); return {격, stamp: rs[0].stamp}; };
  // 지난 표(12-18)가 먼저 쌓여 있고, 그 뒤에 오늘 표가 들어온 시트
  await 넣기(path.join(옛, 'KT통합_2026-12-18.xlsx'), 'old-kt'); await 넣기(path.join(옛, 'SK통합_2026-12-18.xlsx'), 'old-sk');
  const kt = await 넣기(path.join(폴, '엑셀/1471_KT통합 12월22일.xlsx'), 'kt'), sk = await 넣기(path.join(폴, '엑셀/1470_SK통합 12월22일.xlsx'), 'sk');
  const csv = fs.readFileSync(path.join(폴, 'LG안성_2026-12-21_1400.csv'), 'utf8').trim().split('\n').slice(1).map(l => l.split(','));
  csv.forEach(r => 정책표.push(r.slice(0, 11).map((x, j) => j === 7 ? Number(x) : x)));
  정책표.push(['SKT', 'SK-본점', '공통지원금', '갤럭시 S26', 'S942N', 'P구간', 'MNP', 700000, '2026-12-22 10:00', 'sp', '특별_SK본점.csv'], ['KT', 'KT-레드', '유선', '인터넷 500M + TV', '', '', '신규', 350000, '2026-12-21 19:00', 'w', '유선_KT_2026-12-21_1900.csv']);
  const 유선줄 = require(path.join(R, 'tools/설계/오늘자료.js')).CSV(fs.readFileSync(path.join(R, 'tests/정답지_단가표/유선유심/유선_SK_2026-12-21_0000.csv'), 'utf8')).slice(1).filter(r => r[0]);
  유선줄.forEach(r => 정책표.push(r.slice(0, 11).map((x, j) => j === 7 ? Number(x) : x)));
  // CRM 내주기 — 실제 서버 코드
  const 서버 = {Utilities: {formatDate: (d) => d.toISOString().slice(0, 16).replace('T', ' ')}}; vm.createContext(서버);
  vm.runInContext(fs.readFileSync(path.join(R, 'crm/참셈단가표_서버.js'), 'utf8') + '\nthis.priceLatest_ = priceLatest_;', 서버);
  const 표 = JSON.parse(JSON.stringify(서버.priceLatest_(정책표)));
  const 묶 = T => 표.find(x => x.통신사 === T);
  assert.deepStrictEqual(표.map(x => x.통신사).sort(), ['KT', 'LG', 'SK']);
  assert(Object.entries(묶('KT').시각).filter(([k]) => /공통|선택/.test(k)).every(([, s]) => s === kt.stamp) && kt.stamp.startsWith('2026-12-22'), 'KT는 12-22 표만 (12-18 줄은 안 나감): ' + JSON.stringify(묶('KT').시각));
  assert(묶('SK').줄.every(r => r[0] === 'SK-본점' || true) && 묶('SK').시각['SK-T2|공통지원금'] === sk.stamp);
  // CRM 전체로 한 번 더: 보스가 붙이는 완성본 + 참셈문진.gs 를 가짜 Apps Script에서 돌려 public_get 답에 단가표가 얹히는지 (시트 「정책표」 탭 → 드라이브 사본 → 답)
  {
    const 앱 = require('../가짜앱스크립트.js')({속성: {SHEET_ID: 'SHEET1', TOKEN: 'tok'}}), ctx = vm.createContext(앱.g);
    vm.runInContext(fs.readFileSync(path.join(R, 'crm/완성본/호갱약방_대장_캘린더.gs'), 'utf8') + '\n' + fs.readFileSync(path.join(R, 'crm/참셈문진.gs'), 'utf8') + '\n;globalThis.__부르기 = (식) => eval(식);', ctx);
    const 포스트 = 몸 => JSON.parse(ctx.__부르기(`doPost({postData:{contents:${JSON.stringify(JSON.stringify(몸))}}}).getContent()`));
    let j = 포스트({token: 'tok', action: 'public_get'}); assert(j.ok && j.단가표 === null, '정책표 탭이 없으면 단가표 null (공개 정보는 그대로): ' + JSON.stringify(j).slice(0, 200));
    const sh = 앱.ss.insertSheet('정책표'); sh.appendRow(['통신사', '채널', '지원방식', '모델', '모델코드', '구간', '유형', '금액', '단가표', '파일ID', '파일명']);
    정책표.forEach((r, i) => { sh.행[i + 1] = r.slice(); });
    const rs = 앱.ss.insertSheet('정책조건'); 조건.forEach((r, i) => { rs.행[i] = r.slice(); });
    j = 포스트({token: 'tok', action: 'public_get'});
    assert(j.ok && j.단가표 && !j.단가표.오류, 'public_get 단가표: ' + JSON.stringify(j.단가표).slice(0, 300));
    { const A = j.단가표.표, B = 표; const 다 = []; A.forEach((m, i) => { const n = B[i] || {}; if(m.통신사 !== n.통신사) 다.push('통신사 ' + m.통신사 + '/' + n.통신사); if(JSON.stringify(m.시각) !== JSON.stringify(n.시각)) 다.push(m.통신사 + ' 시각'); if(JSON.stringify(m.파일) !== JSON.stringify(n.파일)) 다.push(m.통신사 + ' 파일 ' + JSON.stringify(m.파일).slice(0,160) + ' / ' + JSON.stringify(n.파일).slice(0,160)); if(m.줄.length !== (n.줄 || []).length) 다.push(m.통신사 + ' 줄 수 ' + m.줄.length + '/' + (n.줄 || []).length); else m.줄.some((r, k) => JSON.stringify(r) !== JSON.stringify(n.줄[k]) && 다.push(m.통신사 + ' 줄 ' + k + ': ' + JSON.stringify(r) + ' / ' + JSON.stringify(n.줄[k]))); });
      assert.strictEqual(다.length, 0, 'CRM 전체로 받은 표 ≠ priceLatest_ 결과: ' + 다.slice(0, 4).join(' | ')); }
    assert.deepStrictEqual(j.단가표.정책조건.map(r => r.slice(0, 17)), 조건.map(r => r.slice(0, 17)), '정책조건 탭이 그대로 나감'); const 만든 = j.단가표.만든때;
    assert(앱.파일들.some(f => f.이름 === '참셈_단가표.json'), '드라이브 사본을 만들어 둠');
    앱.파일들.find(f => f.이름 === '참셈_단가표.json').글 = JSON.stringify(Object.assign({}, j.단가표, {만든때: '사본'}));
    assert.strictEqual(포스트({token: 'tok', action: 'public_get'}).단가표.만든때, '사본', '탭이 그대로면 사본을 그대로 내줌');
    sh.appendRow(['KT', 'KT-레드', '공통지원금', '시험폰', '', '120K', 'MNP', 100000, '2026-12-23 09:00', 'n', '새.xlsx']);
    assert.notStrictEqual(포스트({token: 'tok', action: 'public_get'}).단가표.만든때, '사본', '줄이 늘면 다시 만듦');
    assert.strictEqual(포스트({token: 'x', action: 'public_get'}).ok, false, '토큰이 틀리면 안 내줌');
  }
  // 참셈 읽기
  참.ctx.__응 = {판: 2, 표, 정책조건: 조건};
  const 끼 = JSON.parse(참.run('JSON.stringify(정책표끼우기(__응))'));
  assert.deepStrictEqual(끼.문제, [], '문제: ' + 끼.문제.join(' / '));
  assert.deepStrictEqual([끼.표날.SK, 끼.표날.KT, 끼.표날.LG], ['2026-12-22', '2026-12-22', '2026-12-21']);
  assert(끼.안쓴.SK['채널 SK-본점'] === 1 && 끼.안쓴.KT['유선'] === 1, '특별 채널·유선 줄은 세기만: ' + JSON.stringify(끼.안쓴));
  // 인터넷 줄: TV 등급마다 한 줄도 안 빠지고 옴 (12-26 전에는 상품권이 같은 등급끼리 마지막 줄만 왔음) · 옛 판 CRM이면 새로 붙여야 한다고 알림
  assert.strictEqual(['SK-T2', 'SK-T3', 'SK-T4'].reduce((s, c) => s + 끼.유선유심.SK.유선[c].줄.length, 0), 유선줄.length); assert.strictEqual(유선줄.length, 126);
  assert(끼.보고.some(x => /^SK 인터넷 2026-12-21/.test(x)), 끼.보고.join('/')); assert(끼.유선유심.KT.조건.유심.length >= 10 && 끼.유선유심.SK.조건.유선.length === 4);
  { const 옛판 = 새참셈(); 옛판.ctx.__응 = {판: 1, 표, 정책조건: 조건}; const b = JSON.parse(옛판.run('JSON.stringify(정책표끼우기(__응))')); assert(b.문제.length === 1 && /옛 판이라 인터넷/.test(b.문제[0])); }
  // 별도정책 추가·차감: 통신사·채널마다 그 채널 이름으로 붙음 · 조건을 못 받으면 문제로 알림
  const 붙음 = JSON.parse(참.run('JSON.stringify(["SK","KT","LG"].map(T=>{const p=단가표고르기(T).표.값.정책조건; return [T, p.채널, p.줄.length>10]}))'));
  assert.deepStrictEqual(붙음, [['SK', null, true], ['KT', 'KT-레드', true], ['LG', 'LG-안성', true]]);
  assert.strictEqual(끼.채널표.KT.표.실버.값.정책조건.채널, 'KT-실버');
  { const 빈 = 새참셈(); 빈.ctx.__응 = {판: 2, 표, 정책조건: []}; const b = JSON.parse(빈.run('JSON.stringify(정책표끼우기(__응))')); assert(b.문제.length === 1 && /별도정책/.test(b.문제[0]) && b.표날.KT, '조건을 못 받으면 문제로 알리고 표는 끼움'); assert.strictEqual(빈.run('단가표고르기("KT").표.값.정책조건===undefined'), true); }
  // ⓪ 엑셀 넣기로 직접 읽은 표와 칸마다 같음 (SK · KT · KT 채널마다)
  const 따 = 새참셈();
  for(const [T, x] of [['KT', kt], ['SK', sk]]){
    따.ctx.__g = x.격; 따.ctx.__d = x.stamp.slice(0, 10);
    const 직 = JSON.parse(따.run('(()=>{const 읽=엑셀표읽기(__g); const r=엑셀로단가표(읽, __d, "f"); const o={RB:r.표.값.RB, 채움:r.셈.채움, 빈칸:r.셈.빈칸, 채널:{}}; if(읽.채널.length>1 && r.표.값.RB.유통망) 읽.채널.forEach(c=>{o.채널[c.replace(/^[A-Z]+-/,"")]=엑셀로단가표(읽, __d, "f", c).표.값.RB}); return JSON.stringify(o)})()'));
    참.ctx.__T = T;
    const 자 = JSON.parse(참.run('JSON.stringify(단가표고르기(__T).표.값.RB)'));
    const 다름 = []; (function 견(a, b, p){ if(a && typeof a === 'object'){ for(const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) 견((a || {})[k], (b || {})[k], p + '/' + k); } else if((a == null ? null : a) !== (b == null ? null : b)) 다름.push(`${p}: 엑셀 ${a} · 정책표 ${b}`); })(직.RB, 자, T);
    assert.strictEqual(다름.length, 0, `${T} 다른 칸 ${다름.length}개 — ` + 다름.slice(0, 5).join(' | '));
    직접[T] = 직;
    for(const c of Object.keys(직.채널)){ const 채 = (끼.채널표[T] || {표: {}}).표[c]; assert(채, `${T} ${c} 채널표 없음`); assert.strictEqual(JSON.stringify(채.값.RB), JSON.stringify(직.채널[c]), `${T} ${c} 채널표가 엑셀과 다름`); }
  }
  assert.deepStrictEqual(Object.keys(끼.채널표.KT.표).sort(), ['레드', '실버']);
  // LG 안성: 24기종 × 6구간 × 3유형 = 432칸 · 12-18 사진 판독과 같은 자리(플립8 256 · 115 · 신규 23 / MNP 60)
  const lg = JSON.parse(참.run('(()=>{const t=단가표고르기("LG").표, v=t.값.RB.유통망; const k=Object.keys(v).find(k=>/플립8/.test(k)&&/256/.test(k)); return JSON.stringify({날:t.취득일, 출처:t.출처, 키:k, 칸:v[k]["115"], 기종:Object.keys(v).length})})()'));
  assert.strictEqual(lg.날, '2026-12-21'); assert.deepStrictEqual(lg.칸.slice(0, 2), [23, 60], 'LG 플립8 256 115군: ' + JSON.stringify(lg));
  const lg보고 = 끼.보고.find(x => /^LG/.test(x)); assert(/432칸/.test(lg보고), lg보고);
  console.log(`✔ 정책표 → 참셈 단가표 — 12-22 실제 파일: KT ${직접.KT.채움}칸 · SK ${직접.SK.채움}칸이 ⓪ 엑셀 넣기와 칸마다 같음 · KT 레드·실버 채널표 같음 · 지난 표(12-18) 줄은 안 씀 · CRM 완성본에서 public_get으로 받은 표도 같음(탭 그대로면 사본 · 토큰 틀리면 거절) · LG 안성 432칸(12-21 14:00) · 특별 채널·유선 줄은 세기만`);
  // 브라우저 검사용: CRM public_get 답 그대로 (오늘 공개 정보 + 단가표) — node tests/설계/정책표.js --응답 <파일>
  const 어디 = process.argv.indexOf('--응답');
  if(어디 > 0) fs.writeFileSync(process.argv[어디 + 1], JSON.stringify({ok: true, data: JSON.parse(fs.readFileSync(path.join(폴, '공개정보_2026-12-22.json'), 'utf8')), 단가표: {판: 1, 만든때: '2026-12-22T11:00:00+09:00', 표, 정책조건: 조건, 수집상태: '시험'}}));
  if(process.argv.includes('--보고')) console.log(끼.보고.join('\n'), '\n', JSON.stringify(끼.안쓴), '\n', JSON.stringify(lg));
})().catch(e => { console.log('✘ ' + (e.message || e)); process.exit(1); });
