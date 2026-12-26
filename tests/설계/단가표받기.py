# 오늘 단가표 자동으로 받기 검사 (python3 tests/설계/단가표받기.py) — 2026-12-22 실제 파일 · 가짜 CRM (브라우저)
# CRM public_get 답(공개 정보 + 「정책표」 탭의 최신 단가표)을 상담 화면·상담사 화면이 받아 끼우는지: 날짜 · 기한 · 못 받을 때 예비 · 마진·RB 글자 0
import os, sys, json, shutil, subprocess, tempfile
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
크롬 = shutil.which('google-chrome') or shutil.which('chromium') or shutil.which('chromium-browser')
def 확인(조건, 글):
    if not 조건: print('✘', 글); sys.exit(1)
응답파일 = os.path.join(tempfile.mkdtemp(), '응답.json')
r = subprocess.run(['node', 'tests/설계/정책표.js', '--응답', 응답파일], cwd=ROOT, capture_output=True, text=True, timeout=300)
확인(r.returncode == 0 and os.path.exists(응답파일), '응답 만들기: ' + r.stdout[-300:] + r.stderr[-300:])
응답 = open(응답파일, encoding='utf-8').read()
상담 = 'file://' + os.path.join(ROOT, 'chamsem', '상담.html').replace('\\', '/')
연결 = "localStorage.setItem('참셈_CRM', JSON.stringify({url:'https://script.google.com/macros/s/x/exec', token:'t'}));"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=크롬, args=['--no-sandbox']) if 크롬 else p.chromium.launch()
    def 새(답, 초기=연결, 수집=None):   # 수집 = 깃허브 public-data 「최신.json」 (None = 안 닿음)
        cx = b.new_context(viewport={'width': 1920, 'height': 1080}); pg = cx.new_page(); 오류 = []
        pg.on('pageerror', lambda e: 오류.append(str(e)))
        요청 = []
        def 가짜(route):
            요청.append(json.loads(route.request.post_data or '{}'))
            if 답 is None: route.abort()
            else: route.fulfill(status=200, content_type='application/json', body=답)
        cx.route('https://raw.githubusercontent.com/**', lambda r: r.abort() if 수집 is None else r.fulfill(status=200, content_type='text/plain', headers={'Access-Control-Allow-Origin': '*'}, body=수집))
        cx.route('https://script.google.com/**', 가짜); cx.add_init_script(초기)
        return cx, pg, 오류, 요청
    def 말(pg, t, 세기=False):
        n = pg.evaluate("document.body.dataset.세기||'0'"); pg.evaluate("document.body.dataset.답=''"); pg.evaluate("t=>상담.말받기(t)", t)
        if 세기: pg.wait_for_function("n=>(document.body.dataset.세기||'0')!==n", arg=n, timeout=90000)
        pg.wait_for_function("document.body.dataset.답!==''", timeout=90000); pg.wait_for_timeout(450)
        return pg.evaluate("document.body.dataset.답")
    # ① 상담 화면: 열자마자 받아 끼움
    cx, pg, 오류, 요청 = 새(응답)
    pg.goto(상담 + '?오늘=2026-12-22&가족=시험&목소리=끔'); pg.wait_for_function("document.body.dataset.받기==='1'", timeout=30000)
    확인(요청 and 요청[0].get('action') == 'public_get' and 요청[0].get('token') == 't', 'CRM에 public_get을 부름')
    단 = pg.evaluate("document.body.dataset.단가표"); 확인(단 == 'SK 2026-12-22 · KT 2026-12-22 · LG 2026-12-21 · 자동', '받은 단가표 날짜: ' + str(단))
    확인('자동' in pg.inner_text('#datechip') and '기한 지남' not in pg.inner_text('#datechip'), '위 칩: ' + pg.inner_text('#datechip'))
    답 = 말(pg, '전부 계산해 줘', True); t = pg.inner_text('#stage')
    확인('1등은' in 답 and pg.locator('.rk.win').count() == 1, '12-22 단가표로 계산: ' + 답)
    일등 = pg.inner_text('.rk.win').replace('\n', ' ')
    말(pg, '처방전으로 정리해 줘'); rx = pg.inner_text('#rx')
    확인('2026-12-22 자료' in rx and '12-25까지 맞는 값' in rx, '처방전의 자료 날짜·유효기간: ' + rx[:120].replace('\n', ' '))
    for 금지 in ['마진', 'RB', '리베이트', '순마진']: 확인(금지 not in t and 금지 not in rx, '손님이 보는 화면에 「' + 금지 + '」 글자')
    확인(not 오류, '화면 오류: ' + ' / '.join(오류[:2]))
    # ② 같은 컴퓨터에서 CRM이 안 닿아도 마지막으로 받은 것으로 — 그리고 7일이 지나면 새 폰 길을 확정으로 말하지 않음
    보관 = pg.evaluate("localStorage.getItem('참셈_받은자료')"); cx.close()
    cx, pg, 오류, 요청 = 새(None, 연결 + "localStorage.setItem('참셈_받은자료', " + json.dumps(보관) + ");")
    pg.goto(상담 + '?오늘=2026-12-23&가족=시험&목소리=끔'); pg.wait_for_function("document.body.dataset.받기==='1'", timeout=30000)
    확인(pg.evaluate("document.body.dataset.단가표").endswith('자동'), 'CRM이 안 닿으면 보관한 것으로')
    pg.goto(상담 + '?오늘=2026-12-31&가족=시험&목소리=끔'); pg.wait_for_function("document.body.dataset.받기==='1'", timeout=30000)
    확인('기한 지남' in pg.inner_text('#datechip'), '7일 지난 날: ' + pg.inner_text('#datechip')); cx.close()
    # ③ CRM이 정책표를 못 읽었다고 답하면: 묶어 둔 표(12-18)로 — 「자동」이라고 하지 않음
    cx, pg, 오류, 요청 = 새(json.dumps({'ok': True, 'data': None, '단가표': {'오류': '정책표 탭이 없습니다'}}))
    pg.goto(상담 + '?오늘=2026-12-22&가족=시험&목소리=끔'); pg.wait_for_function("document.body.dataset.받기==='1'", timeout=30000)
    확인(pg.evaluate("document.body.dataset.단가표") == 'SK 2026-12-18 · KT 2026-12-18 · LG 2026-12-18', '못 받으면 묶어 둔 표: ' + pg.evaluate("document.body.dataset.단가표")); cx.close()
    # ③-2 매장의 실제 모습(12-26): CRM에는 공개 정보가 없고(data 없음) 매일 수집본만 있음 → 상담 화면이 수집본을 직접 받아 씀
    공개22 = open(os.path.join(ROOT, 'tests/정답지_단가표/2026-12-22/공개정보_2026-12-22.json'), encoding='utf-8').read(); 원 = json.loads(공개22)
    빈CRM = json.dumps({**json.loads(응답), 'data': None}, ensure_ascii=False)
    cx, pg, 오류, 요청 = 새(빈CRM, 수집=공개22)
    pg.goto(상담 + '?오늘=2026-12-22&가족=시험&목소리=끔'); pg.wait_for_function("document.body.dataset.받기==='1'", timeout=30000)
    확인(pg.evaluate("document.body.dataset.공통지원금") == '2026-12-22' and '기한 지남' not in pg.inner_text('#datechip'), 'CRM에 공개 정보가 없어도 수집본을 직접: ' + pg.evaluate("document.body.dataset.공통지원금"))
    칸 = [v for v in 원['값'] if v['종류'] == '공통지원금']
    본 = pg.evaluate("칸=>{ const f = 오늘자료_끼우기('2026-12-22', 정책표_꺼내기()).옵션.공통표; return 칸.map(v=>f(v.통신사, v.기종, v.유형==='기변'?'기변':'MNP', v.요금제.월)); }", 칸)
    다름 = [(v, x) for v, x in zip(칸, 본) if x != v['값']]
    확인(len(칸) == 1264 and len(다름) == 18 and all(x is None and v['통신사'] == 'SK' and v['값'] == 0 for v, x in 다름), f'수집본 {len(칸)}칸과 대조 — 다른 것은 SK 최고 구간 0원(이상) 18칸만 「모름」이어야 함: {len(다름)}')
    보관2 = pg.evaluate("localStorage.getItem('참셈_받은자료')"); 확인(not 오류, '화면 오류: ' + ' / '.join(오류[:2])); cx.close()
    # ③-3 CRM 연결이 없는 컴퓨터도 공통지원금은 받음 · 수집본이 막히고 3일이 지나면 조용히 넘어가지 않고 위 칩에 표시
    cx, pg, 오류, 요청 = 새(None, '', 공개22)
    pg.goto(상담 + '?오늘=2026-12-22&목소리=끔'); pg.wait_for_function("document.body.dataset.받기==='1'", timeout=30000)
    확인(not 요청 and pg.evaluate("document.body.dataset.공통지원금") == '2026-12-22', 'CRM 연결이 없어도 공통지원금'); cx.close()
    cx, pg, 오류, 요청 = 새(None, 연결 + "localStorage.setItem('참셈_받은자료', " + json.dumps(보관2) + ");")
    pg.goto(상담 + '?오늘=2026-12-26&목소리=끔'); pg.wait_for_function("document.body.dataset.받기==='1'", timeout=30000)
    확인('공통지원금 기한 지남 (12-22)' in pg.inner_text('#datechip'), '3일 지남 표시: ' + pg.inner_text('#datechip')); cx.close()
    # ④ 상담사 화면(참셈.html): 같은 답을 받아 ⓪에 「자동으로 받음」 · 엔진이 12-22 표를 씀
    날짜 = "const __D=Date; Date=class extends __D{constructor(...a){ if(a.length) super(...a); else super('2026-12-22T12:00:00+09:00'); } static now(){ return new __D('2026-12-22T12:00:00+09:00').getTime(); }};"
    cx, pg, 오류, 요청 = 새(응답, 연결 + 날짜)
    pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); pg.wait_for_function("document.getElementById('자동단가표') && /KT 단가표 2026-12-22/.test(document.getElementById('자동단가표').innerText)", timeout=30000)
    판 = pg.inner_text('#자동단가표'); 확인('SK 단가표 2026-12-22' in 판 and 'LG 단가표 2026-12-21 14:00' in 판 and '432칸' in 판, '상담사 화면 ⓪: ' + 판[:200].replace('\n', ' '))
    화면 = pg.inner_text('body'); 확인('자동으로 받음 — LG 안성 카톡 사진을 읽은 표 (12-21 14:00)' in 화면 and '자동으로 받음 — 블랙문 엑셀 (12-22 00:00)' in 화면, '⓪ 표의 출처 문구 (LG는 카톡 사진 · SK·KT는 블랙문 엑셀)')
    확인(pg.locator('#공시자동').count() == 1 and '2026-12-22 07:24' in pg.inner_text('#공시자동') and '37일 지남' not in pg.inner_text('#공시신선'), '공통지원금 안내가 자동 수집 날짜로: ' + pg.inner_text('#공시신선')[:120])
    날 = pg.evaluate("['SK','KT','LG'].map(c=>단가표고르기(c).표.취득일).join(' ')"); 확인(날 == '2026-12-22 2026-12-22 2026-12-21', '상담사 화면 엔진이 쓰는 표: ' + 날)
    확인(not 오류, '상담사 화면 오류: ' + ' / '.join(오류[:2])); cx.close()
    # ⑤ 상담사 화면도: CRM 연결 없이 열면 주소를 묻는 창 없이 수집본을 받음
    cx, pg, 오류, 요청 = 새(None, 날짜, 공개22); 창 = []; pg.on('dialog', lambda d: (창.append(d.message), d.dismiss()))
    pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); pg.wait_for_selector('#공시자동', timeout=30000)
    확인(not 창 and not 요청 and '2026-12-22 07:24' in pg.inner_text('#공시자동') and not 오류, '상담사 화면이 수집본을 직접: ' + str(창 + 오류)); cx.close(); b.close()
print('✔ 오늘 단가표 자동으로 받기 — CRM 답(정책표 탭)을 상담 화면·상담사 화면이 받아 끼움: SK·KT 12-22 · LG 12-21 14:00 · 처방전 「2026-12-22 자료 · 12-25까지」 · 못 닿으면 보관한 것 · 7일 지나면 기한 지남 · 정책표를 못 읽으면 묶어 둔 표 · 공통지원금은 매일 수집본을 직접(1,264칸 대조 · 0원 이상 18칸은 모름) · 3일 지나면 표시 · 마진·RB 글자 0 (브라우저)')
print('   12-22 단가표로 본 시험 가족 1등: ' + 일등[:120])
