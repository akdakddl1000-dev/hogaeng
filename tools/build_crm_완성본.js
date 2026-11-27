#!/usr/bin/env node
// CRM 「완성본」 만들기 (2026-11-27) — 보스가 「여러 곳 고치기」 없이 파일마다 「전체 바꾸기」만 하면 되게
//   crm/완성본/호갱약방_대장_캘린더.gs  = 운영 사본(crm/호갱약방_대장_캘린더.gs) + 참셈 연결 패치 8곳(crm/참셈연결_패치.md)
//   crm/붙여넣기_안내.html              = 파일별 [복사] 버튼 + 클릭 순서 (완성본 · 참셈문진.gs · 문진화면.html 전체가 들어 있음)
// 사용: node tools/build_crm_완성본.js        (만들기)
//       node tools/build_crm_완성본.js --check (지금 파일이 부품과 같은지만 — 검사 13번)
// 손으로 고치지 않습니다. 운영 사본·패치·문진 부품을 고친 뒤 이 도구를 다시 돌립니다.
'use strict';
const fs = require('fs'), path = require('path');
const 뿌리 = path.join(__dirname, '..');
const 읽 = p => fs.readFileSync(path.join(뿌리, p), 'utf8');
const 검사만 = process.argv.includes('--check');

// 1) 완성본 — 패치 「바꾸기 전」이 사본에 정확히 한 번씩 있어야 붙입니다 (하나라도 안 맞으면 멈춤)
function 완성본만들기() {
  let gs = 읽('crm/호갱약방_대장_캘린더.gs');
  const 블록 = [...읽('crm/참셈연결_패치.md').matchAll(/```javascript\n([\s\S]*?)```/g)].map(m => m[1]);
  if (블록.length !== 16) throw new Error(`패치 블록이 ${블록.length / 2}쌍입니다 (8쌍이어야 함)`);
  for (let i = 0; i < 블록.length; i += 2) {
    const n = gs.split(블록[i]).length - 1;
    if (n !== 1) throw new Error(`패치 ${i / 2 + 1}번 「바꾸기 전」이 사본에 ${n}번 있습니다 (1번이어야 함)`);
    gs = gs.replace(블록[i], () => 블록[i + 1]);
  }
  const 머리 = '// ── 참셈 연결 완성본 (2026-11-27) — 운영 v3.0 + 참셈 연결 8곳(진단 저장 · 셀프 문진 · 공개 정보). 이 파일 전체로 바꿉니다.\n'
    + '//    만든 곳: 저장소 tools/build_crm_완성본.js (손으로 고치지 않음)\n';
  return 머리 + gs;
}

const 파일들 = () => [
  { 키: 'crm', 앱이름: '호갱약방_대장_캘린더', 종류: '스크립트 (.gs)', 할일: '있는 파일 — 전체 바꾸기', 글: 완성본만들기() },
  { 키: 'munjin', 앱이름: '참셈문진', 종류: '스크립트 (.gs)', 할일: '없으면 새로 만들기 · 있으면 전체 바꾸기', 글: 읽('crm/참셈문진.gs') },
  { 키: 'page', 앱이름: '문진화면', 종류: 'HTML', 할일: '없으면 새로 만들기 · 있으면 전체 바꾸기', 글: 읽('crm/문진화면.html') },
];

const 이스 = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const 끝줄 = s => s.trimEnd().split('\n').pop().trim().slice(0, 60);
const 줄수 = s => s.replace(/\n$/, '').split('\n').length;

function 안내만들기(목록) {
  const 카드 = (f, i) => `
  <section class="파일" id="f-${f.키}">
    <div class="파일머리">
      <div><span class="번호">${i + 1}</span> <b class="앱이름">${f.앱이름}</b> <span class="종류">${f.종류}</span>
        <div class="작게">${f.할일} · ${줄수(f.글).toLocaleString('ko-KR')}줄 · 붙여넣은 뒤 맨 끝 줄이 <code>${이스(끝줄(f.글))}</code> 이면 다 들어간 것</div></div>
      <button class="복사" data-for="t-${f.키}" type="button">📋 복사</button>
    </div>
    <details><summary>내용 보기 (고치지 마십시오)</summary>
      <textarea id="t-${f.키}" readonly spellcheck="false">${이스(f.글)}</textarea></details>
  </section>`;
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>CRM 붙여넣기 안내</title>
<style>
:root{--bg:#f7f3ea;--card:#fffdf8;--ink:#2b2620;--sub:#6d655a;--line:#e3dccd;--accent:#8a3b12;--ok:#2f7a3b;--warn:#a86200;--code:#f1ece1}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#1c1a17;--card:#26231f;--ink:#efe9de;--sub:#b3a998;--line:#3a352e;--accent:#e08a5a;--ok:#7cc287;--warn:#e3a54a;--code:#302c26}}
:root[data-theme="dark"]{--bg:#1c1a17;--card:#26231f;--ink:#efe9de;--sub:#b3a998;--line:#3a352e;--accent:#e08a5a;--ok:#7cc287;--warn:#e3a54a;--code:#302c26}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 "Malgun Gothic","Apple SD Gothic Neo",sans-serif}
main{max-width:860px;margin:0 auto;padding:24px 16px 80px}
h1{font-size:26px;margin:0 0 4px}
h2{font-size:20px;margin:36px 0 10px;padding-top:8px;border-top:2px solid var(--line)}
.작게{font-size:13px;color:var(--sub)}
.요약{background:var(--card);border:1px solid var(--line);border-left:5px solid var(--accent);border-radius:10px;padding:14px 16px;margin:16px 0}
ol.단계{padding-left:0;list-style:none;counter-reset:s}
ol.단계>li{counter-increment:s;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px 12px 52px;margin:10px 0;position:relative}
ol.단계>li::before{content:counter(s);position:absolute;left:14px;top:12px;width:26px;height:26px;border-radius:50%;background:var(--accent);color:#fff;font-weight:700;text-align:center;line-height:26px;font-size:14px}
kbd{font:600 13px/1 Consolas,monospace;background:var(--code);border:1px solid var(--line);border-bottom-width:2px;border-radius:5px;padding:2px 6px}
code{font:13px Consolas,monospace;background:var(--code);padding:1px 5px;border-radius:4px;word-break:break-all}
.클릭{font-weight:700;color:var(--accent)}
.주의{color:var(--warn);font-weight:700}
.파일{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px;margin:12px 0}
.파일머리{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap}
.번호{display:inline-block;background:var(--ink);color:var(--bg);border-radius:6px;padding:0 8px;font-weight:700}
.앱이름{font-size:18px}
.종류{font-size:13px;color:var(--sub)}
button.복사{font:700 16px inherit;font-family:inherit;padding:10px 18px;border-radius:10px;border:2px solid var(--accent);background:var(--accent);color:#fff;cursor:pointer;min-width:120px}
button.복사.됨{background:var(--ok);border-color:var(--ok)}
details{margin-top:8px} summary{cursor:pointer;color:var(--sub);font-size:14px}
textarea{width:100%;height:220px;font:12px/1.4 Consolas,monospace;background:var(--code);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:8px;margin-top:6px}
table{border-collapse:collapse;width:100%;font-size:14px} td,th{border:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}
</style></head>
<body><main>
<h1>CRM 붙여넣기 안내</h1>
<p class="작게">2026-11-27 · 호갱약방 CRM(Apps Script)에 참셈 연결(진단 저장 · 셀프 문진 · 통신사 공개 정보)을 붙입니다. 코드를 몰라도 됩니다 — <b>파일마다 「전체 바꾸기」</b>만 합니다.</p>

<div class="요약"><b>결론:</b> 파일 3개를 [복사] → Apps Script에서 <kbd>Ctrl</kbd>+<kbd>A</kbd> → <kbd>Ctrl</kbd>+<kbd>V</kbd> → <kbd>Ctrl</kbd>+<kbd>S</kbd>. 그다음 키 한 개 넣고 → 새 버전 배포 → 문진 주소·QR → 깃허브 비밀값 2개 → 첫 수집. 30분쯤 걸립니다.<br>
<span class="주의">⚠ 11월 26일 이후 CRM 코드를 직접 고치신 적이 있으면 붙이지 말고 먼저 알려 주십시오</span> — 전체 바꾸기라서 고치신 부분이 사라집니다. (그래서 1단계에서 백업부터 합니다.)</div>

<h2>1. 지금 파일 백업 (꼭 먼저)</h2>
<ol class="단계">
<li>구글 시트 <b>「호갱약방 CRM」</b>을 엽니다 → 위 메뉴 <span class="클릭">확장 프로그램</span> → <span class="클릭">Apps Script</span>. 새 탭에 코드 편집기가 열립니다.</li>
<li>왼쪽 「파일」 목록에서 <span class="클릭">호갱약방_대장_캘린더.gs</span>를 누릅니다 → 가운데 코드 칸을 아무 데나 한 번 누릅니다 → <kbd>Ctrl</kbd>+<kbd>A</kbd> (전체 선택) → <kbd>Ctrl</kbd>+<kbd>C</kbd> (복사).</li>
<li>윈도우 <span class="클릭">시작</span> → 「메모장」 입력 → 엽니다 → <kbd>Ctrl</kbd>+<kbd>V</kbd> → <kbd>Ctrl</kbd>+<kbd>S</kbd> → 바탕화면에 이름 <code>CRM백업_2026-11-27.txt</code>로 저장.</li>
<li>왼쪽 목록에 <b>참셈문진</b>이나 <b>문진화면</b>이 이미 있으면 그것도 똑같이 메모장에 백업합니다 (없으면 넘어갑니다).</li>
</ol>

<h2>2. 파일 3개 바꾸기</h2>
<ol class="단계">
<li><b>① 호갱약방_대장_캘린더</b> — 아래 ① 카드의 <span class="클릭">📋 복사</span> → Apps Script 왼쪽 목록에서 <span class="클릭">호갱약방_대장_캘린더.gs</span> → 코드 칸 한 번 누르기 → <kbd>Ctrl</kbd>+<kbd>A</kbd> → <kbd>Ctrl</kbd>+<kbd>V</kbd> → <kbd>Ctrl</kbd>+<kbd>S</kbd>. 맨 아래로 내려 카드에 적힌 「맨 끝 줄」이 보이면 다 들어간 것입니다.</li>
<li><b>② 참셈문진</b> — 목록에 없으면: 「파일」 글자 오른쪽 <span class="클릭">＋</span> → <span class="클릭">스크립트</span> → 이름 칸에 <code>참셈문진</code> (뒤의 .gs는 저절로 붙음) → 엔터. 있으면 그 파일을 누릅니다. → 아래 ② 카드 <span class="클릭">📋 복사</span> → 코드 칸 한 번 누르기 → <kbd>Ctrl</kbd>+<kbd>A</kbd> → <kbd>Ctrl</kbd>+<kbd>V</kbd> → <kbd>Ctrl</kbd>+<kbd>S</kbd>.</li>
<li><b>③ 문진화면</b> — 목록에 없으면: <span class="클릭">＋</span> → <span class="클릭">HTML</span> → 이름 <code>문진화면</code> <span class="주의">(정확히 이 네 글자)</span> → 엔터. → ③ 카드 <span class="클릭">📋 복사</span> → 코드 칸 → <kbd>Ctrl</kbd>+<kbd>A</kbd> → <kbd>Ctrl</kbd>+<kbd>V</kbd> → <kbd>Ctrl</kbd>+<kbd>S</kbd>.</li>
<li>저장할 때 빨간 오류 줄이 뜨면 거기서 멈추고 화면을 찍어 보내 주십시오. (백업이 있으니 메모장 내용을 다시 붙이면 원래대로 돌아갑니다.)</li>
</ol>
${목록.map(카드).join('\n')}

<h2>3. 스크립트 속성 (키 넣기)</h2>
<ol class="단계">
<li>Apps Script 왼쪽 맨 아래 <span class="클릭">⚙ 프로젝트 설정</span> → 화면 맨 아래 <b>스크립트 속성</b> → <span class="클릭">스크립트 속성 추가</span>.</li>
<li>속성: <code>ANTHROPIC_API_KEY</code> · 값: AI 키 (매장 참셈 「보스 보기」에 넣은 것과 같은 <code>sk-ant-…</code> 키. <code>sk-ant-usr…</code> 새 키도 됩니다) → <span class="클릭">스크립트 속성 저장</span>. 손님 폰 사진 읽기에 씁니다 (없으면 사진만 꺼지고 문진은 됩니다).</li>
<li>같은 목록에 <code>TOKEN</code>이 이미 있으면 그대로 둡니다 (연결 토큰). <b>없으면</b> 구글 시트로 돌아가 메뉴 <span class="클릭">호갱약방 → 처음 설정</span>을 한 번 누릅니다.</li>
<li>키 만료일이 있는 키라면, 만료 전에 여기 값도 새 키로 바꿔야 합니다 (참셈 「보스 보기」는 만료 7일 전부터 알려 드립니다).</li>
</ol>

<h2>4. 새 버전 배포 (주소는 그대로)</h2>
<ol class="단계">
<li>Apps Script 오른쪽 위 파란 <span class="클릭">배포</span> → <span class="클릭">배포 관리</span>.</li>
<li>지금 쓰는 웹 앱 줄의 <span class="클릭">✏ 연필(수정)</span> → 「버전」 상자 → <span class="클릭">새 버전</span> → <span class="클릭">배포</span>.</li>
<li>나오는 <b>웹 앱 URL</b> 옆 <span class="클릭">복사</span> → 메모장에 붙여 둡니다. (<code>https://script.google.com/macros/s/…/exec</code> — 5단계와 6단계의 <b>CRM_URL</b>)</li>
</ol>

<h2>5. 셀프 문진 주소 · QR 만들기</h2>
<ol class="단계">
<li>Apps Script 위쪽 가운데 함수 상자(▷ 실행 옆)를 눌러 <span class="클릭">showMunjinLink</span>를 고릅니다 → <span class="클릭">▷ 실행</span>.</li>
<li>처음이면 「권한 검토」 창 → 보스 계정 선택 → <span class="클릭">고급</span> → <span class="클릭">(안전하지 않음) 이동</span> → <span class="클릭">허용</span>. (보스가 만든 스크립트라 괜찮습니다.)</li>
<li>구글 시트 화면에 <b>셀프 문진 주소</b> 창이 뜹니다 (안 보이면 Apps Script 아래 「실행 로그」에 주소가 있습니다). 주소를 복사합니다.</li>
<li>크롬 새 탭 주소창에 붙여넣고 엔터 → 문진 첫 화면(동의)이 나오면 성공. → 크롬 오른쪽 위 <span class="클릭">⋮</span> → <span class="클릭">전송, 저장, 공유</span> → <span class="클릭">QR 코드 만들기</span> → <span class="클릭">다운로드</span> → 인쇄해서 대기석에 둡니다.</li>
<li>직원 폰으로 QR을 찍어 한 번 끝까지 제출 → 시트 「접수고객」에 상태 <b>접수</b> 줄이 생기면 됩니다.</li>
</ol>

<h2>6. 깃허브 비밀값 2개 (매일 공개 정보 수집용)</h2>
<ol class="단계">
<li>크롬에서 <code>https://github.com/akdakddl1000-dev/hogaeng</code> → 위 메뉴 <span class="클릭">⚙ Settings</span>.</li>
<li>왼쪽 <span class="클릭">Secrets and variables</span> → <span class="클릭">Actions</span> → 초록 <span class="클릭">New repository secret</span>.</li>
<li>Name: <code>CRM_URL</code> · Secret: 4단계에서 복사한 웹 앱 URL → <span class="클릭">Add secret</span>.</li>
<li>다시 <span class="클릭">New repository secret</span> → Name: <code>CRM_TOKEN</code> · Secret: 구글 시트 메뉴 <span class="클릭">호갱약방 → 연결 토큰 보기</span>에 나오는 값 → <span class="클릭">Add secret</span>.</li>
<li>(선택) 한 번 더 → Name: <code>ANTHROPIC_API_KEY</code> · Secret: AI 키 → 단가표 사진 정답지 대조(8단계)에 씁니다.</li>
</ol>

<h2>7. 첫 수집 돌리기</h2>
<ol class="단계">
<li>저장소 위 메뉴 <span class="클릭">▶ Actions</span> → 왼쪽 <span class="클릭">공개 정보 수집 (매일)</span> → 오른쪽 <span class="클릭">Run workflow</span> → 초록 <span class="클릭">Run workflow</span>.</li>
<li>10~20분 뒤 새로 고침 → 줄 앞이 <b>초록 체크 ✔</b>면 성공. 빨간 ✘면 그 줄을 눌러 화면을 찍어 보내 주십시오 (스마트초이스가 막히면 우회하지 않고 멈춥니다).</li>
<li>매장 참셈 화면 → 「보스 보기」 → <span class="클릭">공개 정보 새로 받기 (CRM)</span> → 「수집 ○월 ○일」이 오늘이면 끝. 다음부터는 매일 아침 06:37에 저절로 돕니다.</li>
</ol>

<h2>8. (선택) 단가표 사진 정답지 대조</h2>
<ol class="단계">
<li>저장소에서 <code>tests/정답지_단가표/2026-11-27/사진</code> 폴더로 들어가 → <span class="클릭">Add file</span> → <span class="클릭">Upload files</span> → 오늘 카톡 사진 12장을 끌어다 놓기 (파일 이름 그대로) → 초록 <span class="클릭">Commit changes</span>.</li>
<li><span class="클릭">▶ Actions</span> → <span class="클릭">단가표 사진 정답지 대조</span> → <span class="클릭">Run workflow</span> → <span class="클릭">Run workflow</span>. 끝나면 그 줄을 눌러 <b>Summary</b>에 칸별 일치율 표가 나옵니다 (한 번에 약 5천 원 · 예상).</li>
</ol>

<h2>막히면</h2>
<table>
<tr><th>보이는 것</th><th>할 것</th></tr>
<tr><td>저장할 때 빨간 오류 줄</td><td>백업(메모장) 내용을 다시 Ctrl+A → Ctrl+V → Ctrl+S 하면 원래대로. 화면을 찍어 보내 주십시오.</td></tr>
<tr><td>문진 주소가 「문진화면 파일이 없습니다」 같은 말</td><td>③ HTML 파일 이름이 정확히 <code>문진화면</code>인지 확인 → 4단계 새 버전 배포를 다시.</td></tr>
<tr><td>손님 폰 사진 읽기가 「설정에 문제」</td><td>3단계 ANTHROPIC_API_KEY 값을 다시 복사해 넣기 (앞뒤 빈칸 없이).</td></tr>
<tr><td>참셈 「CRM 저장」이 「토큰이 맞지 않습니다」</td><td>시트 메뉴 「호갱약방 → 연결 토큰 보기」 값을 참셈이 물을 때 다시 넣기.</td></tr>
</table>
<p class="작게">이 페이지는 저장소의 <code>tools/build_crm_완성본.js</code>가 만듭니다. 위 파일 내용에는 키·토큰이 들어 있지 않습니다 (키는 스크립트 속성에만).</p>
</main>
<script>
document.querySelectorAll('button.복사').forEach(function(b){
  b.addEventListener('click', async function(){
    var t = document.getElementById(b.dataset.for), 글 = t.value, 됨 = false;
    try{ await navigator.clipboard.writeText(글); 됨 = true; }catch(e){}
    if(!됨){ try{ t.closest('details').open = true; t.focus(); t.select(); 됨 = document.execCommand('copy'); }catch(e){} }
    b.textContent = 됨 ? '✔ 복사됨' : '✘ 복사 안 됨 — 「내용 보기」에서 Ctrl+A, Ctrl+C';
    b.classList.toggle('됨', 됨);
    setTimeout(function(){ b.textContent = '📋 복사'; b.classList.remove('됨'); }, 4000);
  });
});
</script>
</body></html>
`;
}

const 목록 = 파일들();
const 결과 = { 'crm/완성본/호갱약방_대장_캘린더.gs': 목록[0].글, 'crm/붙여넣기_안내.html': 안내만들기(목록) };
if (검사만) {
  const 다름 = Object.entries(결과).filter(([p, 글]) => !fs.existsSync(path.join(뿌리, p)) || 읽(p) !== 글).map(([p]) => p);
  if (다름.length) { console.log('부품과 다릅니다 — node tools/build_crm_완성본.js 를 돌리십시오: ' + 다름.join(', ')); process.exit(1); }
  console.log('완성본·안내 페이지가 부품과 같습니다'); process.exit(0);
}
fs.mkdirSync(path.join(뿌리, 'crm', '완성본'), { recursive: true });
Object.entries(결과).forEach(([p, 글]) => fs.writeFileSync(path.join(뿌리, p), 글));
console.log('만들었습니다: ' + Object.keys(결과).join(', '));
