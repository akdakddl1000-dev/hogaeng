// BCRM 수집기 검사 — 가짜 BCRM 사이트(이 컴퓨터 안)로 로그인·멈춤·쌓기·엑셀 → 단가표를 실제로 돌립니다. 진짜 사이트에는 안 갑니다.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync, spawnSync } = require('child_process');
const 뿌리 = path.join(__dirname, '..');
const 임시 = fs.mkdtempSync(path.join(os.tmpdir(), 'bcrm-'));
const 아이디 = 'fakeid_7Qx', 비번 = 'fakepw_Zz9!';
const 결과 = [];
const 검 = (이름, ok, 덧 = '') => 결과.push({ 이름, ok: !!ok, 덧 });

// 가짜 엑셀 두 개 (같은 모양 · 다른 모양)
const 엑셀 = (파일, 머리) => execFileSync('python3', ['-I', '-c', `
import openpyxl,sys
wb=openpyxl.Workbook();ws=wb.active;ws.title='LG'
ws.append(['LG 단가표']);ws.append(${JSON.stringify(머리)})
ws.append(['플립8-256',85,40]);ws.append(['폴드8-256',90,'-']);wb.save(sys.argv[1])`, 파일]);
엑셀(path.join(임시, 'a.xlsx'), ['모델', '115 MNP', '115 기변']);
엑셀(path.join(임시, 'b.xlsx'), ['모델명', '115군 번호이동', '115 기변']);

let 모드 = 'ok', 로그인시도 = 0;
const 서버 = http.createServer((q, s) => {
  const 쿠키 = (q.headers.cookie || '').includes('s=1');
  const html = b => { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); s.end(`<!doctype html><html><head><title>BCRM 파트너</title></head><body>${b}</body></html>`); };
  if (모드 === 'block') { s.writeHead(403); return s.end('Forbidden'); }
  const 로그인화면 = 덧 => html(`<form method=post action=/login>${모드 === 'captcha' ? '<div class="g-recaptcha"></div><p>자동입력 방지</p>' : ''}<input name=id type=text><input name=pw type=password><button>로그인</button></form>${덧 || ''}`);
  if (q.url === '/' ) return 로그인화면();
  if (q.url === '/login' && q.method === 'POST') {
    let b = ''; q.on('data', d => (b += d)); q.on('end', () => {
      로그인시도++;
      const p = new URLSearchParams(b);
      if (p.get('id') === 아이디 && p.get('pw') === 비번) { s.writeHead(302, { Location: 모드 === 'sms' ? '/sms' : '/home', 'Set-Cookie': 's=1' }); return s.end(); }
      로그인화면('<p>아이디 또는 비밀번호가 일치하지 않습니다.</p>');
    }); return;
  }
  if (q.url === '/sms') return html('<p>휴대폰으로 받은 인증번호를 입력하세요</p><input type=text>');
  if (!쿠키) { s.writeHead(302, { Location: '/' }); return s.end(); }
  if (q.url === '/home') return html(`<nav><a href=/notice>공지사항</a><a href=/price>단가표</a><a href=/apply>개통신청</a></nav><header><a>${아이디}님</a><a>잔액 1,200,000원</a></header><h2>메인</h2>`);
  if (q.url === '/price') return html(`<h2>단가표 조회</h2><a href=/x.xlsx>엑셀 다운로드</a><button>정책 신청</button>`);
  if (q.url === '/x.xlsx') { s.writeHead(200, { 'Content-Disposition': 'attachment; filename="price.xlsx"', 'Content-Type': 'application/octet-stream' }); return s.end(fs.readFileSync(path.join(임시, 'a.xlsx'))); }
  if (q.url === '/apply') { 검('「신청」 화면에 들어가지 않음', false); return html('신청'); }
  s.writeHead(404); s.end();
});

const 설정 = (o = {}) => { const f = path.join(임시, `설정_${Math.random().toString(36).slice(2)}.json`); fs.writeFileSync(f, JSON.stringify({ 주소: `http://127.0.0.1:${서버.address().port}/`, 메뉴: null, 내려받기: null, 칸맞춤: null, ...o })); return f; };
const 돌림 = (밖, 설, 덧 = [], 비밀 = true, 지금 = '2026-11-28T08:40') => {
  const env = { ...process.env }; delete env.BCRM_ID; delete env.BCRM_PW;
  if (비밀) Object.assign(env, { BCRM_ID: 아이디, BCRM_PW: 비밀 === 'wrong' ? 'nope' : 비번 });
  return new Promise(ok => {
    const p = require('child_process').spawn('node', [path.join(뿌리, 'tools', 'bcrm', '수집.js'), '--밖', 밖, '--설정', 설, '--지금', 지금, ...덧], { env });
    let 글 = ''; p.stdout.on('data', d => (글 += d)); p.stderr.on('data', d => (글 += d));
    const 끝 = setTimeout(() => p.kill(), 90000);
    p.on('close', 코드 => { clearTimeout(끝); try { fs.rmSync(path.join(밖, '상태.json.읽음'), { force: true }); } catch (e) {}
      const 상 = (() => { try { return JSON.parse(fs.readFileSync(path.join(밖, '상태.json'), 'utf8')); } catch (e) { return {}; } })();
      로그 += 글; ok({ ...상, 코드, 글 }); });
  });
};
let 로그 = '';
const 모든글 = 폴더 => { let t = ''; const 걷 = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); e.isDirectory() ? 걷(p) : !p.endsWith('.xlsx') && (t += fs.readFileSync(p, 'utf8')); }); 걷(폴더); return t; };

서버.listen(0, '127.0.0.1', async () => {
  try {
    const 밖 = n => path.join(임시, 'out' + n);
    let r = await 돌림(밖(1), 설정(), [], false);
    검('비밀값이 없으면 멈춤 (로그인 안 함)', r.결과 === '멈춤' && /비밀값/.test(r.사유) && 로그인시도 === 0);

    r = await 돌림(밖(2), 설정(), ['--살피기']);
    const 기록파일 = fs.readdirSync(밖(2)).find(f => f.startsWith('화면기록_'));
    const 기 = 기록파일 ? JSON.parse(fs.readFileSync(path.join(밖(2), 기록파일), 'utf8'))[0] : {};
    검('첫 실행(살피기): 로그인 → 화면 이름·메뉴만 기록', r.결과 === '살핌' && (기.메뉴 || []).includes('단가표') && (기.메뉴 || []).includes('공지사항') && 기.화면이름 === 'BCRM 파트너', JSON.stringify(기.메뉴));
    검('화면 기록에 숫자·아이디가 든 글은 버림 (잔액·「아이디님」 없음)', !/\d/.test(JSON.stringify(기.메뉴)) && !JSON.stringify(기).includes(아이디));
    { const r2 = await 돌림(밖(3), 설정()); 검('설정에 메뉴가 없으면 살피기만 (엑셀 안 받음)', r2.결과 === '살핌' && !fs.readdirSync(path.join(밖(3), '엑셀')).length); }

    const 설정됨 = 설정({ 메뉴: ['단가표'], 내려받기: '엑셀 다운로드' });
    r = await 돌림(밖(4), 설정됨);
    검('메뉴 → 엑셀 내려받기 → 날짜 붙인 이름으로 저장', r.결과 === '받음' && r.받은파일[0] === '엑셀/2026-11-28_0840_price.xlsx' && fs.existsSync(path.join(밖(4), r.받은파일[0])), JSON.stringify(r.받은파일));
    r = await 돌림(밖(4), 설정됨);
    검('같은 시각에 또 받아도 덮어쓰지 않음 (_2)', r.받은파일 && r.받은파일[0] === '엑셀/2026-11-28_0840_2_price.xlsx' && fs.readdirSync(path.join(밖(4), '엑셀')).length === 2);

    const 금지 = await 돌림(밖(5), 설정({ 메뉴: ['개통신청'], 내려받기: '엑셀 다운로드' }));
    검('「신청」 글자가 든 메뉴는 안 누름 (설정에 있어도)', 금지.결과 === '오류' && /금지 글자/.test(금지.사유));

    const 시도전 = 로그인시도;
    r = await 돌림(밖(6), 설정됨, [], 'wrong');
    검('로그인 실패 → 즉시 멈춤', r.결과 === '멈춤' && /로그인 실패/.test(r.사유) && r.코드 === 1);
    const 다음 = await 돌림(밖(6) + 'b', 설정됨, ['--상태', path.join(밖(6), '상태.json')], true, '2026-11-29T08:40');
    검('로그인 실패 뒤에는 다음 날에도 로그인 안 함 (보스가 「다시시작」할 때까지 · 계정 잠김 방지)', 다음.결과 === '멈춤' && 로그인시도 === 시도전 + 1);
    const 재 = await 돌림(밖(6) + 'c', 설정됨, ['--상태', path.join(밖(6), '상태.json'), '--다시시작'], true, '2026-11-29T08:40');
    검('「다시시작」이면 다시 로그인', 재.결과 === '받음');

    모드 = 'captcha'; r = await 돌림(밖(7), 설정됨);
    검('캡차 → 즉시 멈춤 (우회 안 함)', r.결과 === '멈춤' && /캡차/.test(r.사유));
    모드 = 'ok';
    const 같은날 = await 돌림(밖(7) + 'b', 설정됨, ['--상태', path.join(밖(7), '상태.json')], true, '2026-11-28T14:40');
    검('멈춘 날에는 다시 안 함 (재시도는 다음 날 한 번)', 같은날.결과 === '멈춤' && /내일/.test(같은날.사유));
    const 다음날 = await 돌림(밖(7) + 'c', 설정됨, ['--상태', path.join(밖(7), '상태.json')], true, '2026-11-29T08:40');
    검('다음 날에는 한 번 시도', 다음날.결과 === '받음');

    모드 = 'sms'; r = await 돌림(밖(8), 설정됨);
    검('문자 인증 → 즉시 멈춤', r.결과 === '멈춤' && /문자 인증/.test(r.사유));
    모드 = 'block'; r = await 돌림(밖(9), 설정됨);
    검('차단(403) → 즉시 멈춤', r.결과 === '멈춤' && /차단/.test(r.사유));
    모드 = 'ok';

    const 전부 = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => 모든글(밖(n))).join('') + 결과.map(x => x.덧).join('') + 로그;
    검('아이디·비밀번호가 어떤 파일·로그에도 없음', !전부.includes(비번) && !전부.includes(아이디));
    const 코드글 = ['수집.js', '단가표만들기.js', '남기기.sh', '설정.json'].map(f => fs.readFileSync(path.join(뿌리, 'tools', 'bcrm', f), 'utf8')).join('') + fs.readFileSync(path.join(뿌리, '.github', 'workflows', 'bcrm.yml'), 'utf8');
    검('캡처·녹화·추적을 만들지 않음 (screenshot·video·trace 없음)', !/screenshot\(|recordVideo|tracing\.start/.test(코드글));

    // 엑셀 → 단가표 (상담사 화면과 같은 부품 · 견본 3개의 알려진 모양)
    const 견본 = path.join(뿌리, 'tests', '정답지_단가표', '2026-11-27', '엑셀');
    const 만들기 = (파일들) => {
      const 출 = path.join(임시, `자동_${Math.random().toString(36).slice(2)}.js`);
      const r = spawnSync('node', [path.join(뿌리, 'tools', 'bcrm', '단가표만들기.js'), '2026-11-28', 출, ...파일들], { encoding: 'utf8' });
      return { ...JSON.parse(r.stdout.trim().split('\n').pop()), 코드: r.status, 출 };
    };
    const 반 = 만들기(['BCRM_KT_레드', 'BCRM_SK_통합', 'BCRM_ON_LG'].map(n => path.join(견본, n + '_2026-11-27.xlsx')));
    const 파 = n => 반.파일들.find(x => x.파일.startsWith(n)) || {};
    검('견본 엑셀 3개 → KT 300칸 · SK 3,901칸(빈칸 131 = 확인 필요) 반영 · ON_LG는 반영 안 함', 반.결과 === '반영' && 파('BCRM_KT').채움 === 300 && 파('BCRM_SK').채움 === 3901 && 파('BCRM_SK').빈칸 === 131 && 파('BCRM_ON_LG').결과 === '반영 안 함', JSON.stringify(반));
    execFileSync('python3', ['-I', '-c', `
import openpyxl,sys
wb=openpyxl.Workbook();ws=wb.active;ws.title='통합'
ws.append(['공통지원금 RB','x']);ws.append(['모델명','SK-T9']);ws.append(['','Z구간']);ws.append(['','신규']);ws.append(['갤럭시',5]);wb.save(sys.argv[1])`, path.join(임시, '바뀐표.xlsx')]);
    const 바뀜 = 만들기([path.join(임시, '바뀐표.xlsx')]);
    검('머리 칸이 견본과 다른 엑셀 → 「표 모양이 바뀌었음」으로 멈춤 (반영 안 함)', 바뀜.결과 === '멈춤' && 바뀜.코드 === 1 && 바뀜.파일들[0].결과 === '표 모양이 바뀌었음' && !fs.existsSync(바뀜.출));
    // 참셈에 끼우면: KT·SK가 자동 표를 씀, 엑셀 값 그대로
    const vm = require('vm'), c = require(path.join(뿌리, 'chamsem', 'load.js'))();
    vm.runInContext(fs.readFileSync(반.출, 'utf8'), c.ctx);
    const T = c.run("단가표고르기('KT')"), S = c.run("단가표고르기('SK')");
    검('참셈이 자동 표를 씀 (KT·SK · 2026-11-28 · BCRM 엑셀) · KT S26 61K = 7·31·51 · SK 플립8 P구간 T2 선택약정 = 38·46·66',
      T.표.취득일 === '2026-11-28' && T.표.자동수집 === 'BCRM 엑셀' && JSON.stringify(T.표.값.RB.유통망['갤럭시 S26 256GB']['61K']) === '[7,31,51]' &&
      JSON.stringify(S.표.값.RB.선택약정.P['갤럭시 Z 플립8 256GB']['SK-T2']) === '[38,46,66]');
    검('손님 데이터에 자동 표 RB가 안 들어감 (고객데이터 화이트리스트)', !/단가표들|RB/.test(fs.readFileSync(path.join(뿌리, 'chamsem', '고객.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '').match(/<script src="[^"]+"/g).join('')));
  } catch (e) { 검('검사 도중 오류', false, String(e.stack || e)); }
  서버.close();
  console.log(JSON.stringify(결과));
});
