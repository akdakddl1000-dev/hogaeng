# 이 컴퓨터 안 주소(http://localhost)로 열기 검사 (python3 tests/설계/주소로열기.py) — 2026-12-23
# 왜: 파일로 열면 크롬이 마이크 허용을 기억하지 못함 → tools/serve.ps1 이 chamsem 폴더를 이 컴퓨터 안에서만 주소로 내줌.
# 보는 것: ① 서버가 chamsem 안의 파일만, 이 컴퓨터 이름으로 온 요청에만 내줌  ② 파일로 열던 때의 설정이 새 주소로 한 번만 넘어감(열쇠 필요)
#          ③ 새 주소에서 상담 화면이 끝까지 돎  ④ 스크립트 모양(윈도우 파워셸 5.1 · BOM · 영문 이름 · 못 띄우면 파일로 엶)
# 파워셸(pwsh)이 없는 컴퓨터에서는 ①~③을 건너뛰고 그렇게 적습니다. 윈도우 파워셸 5.1과 진짜 마이크는 여기서 못 봅니다.
import os, re, sys, json, time, shutil, socket, subprocess, tempfile, urllib.request, urllib.error
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def 확인(조건, 글):
    if not 조건: print('✘', 글); sys.exit(1)
ps = open(os.path.join(ROOT, 'tools', 'serve.ps1'), 'rb').read(); up = open(os.path.join(ROOT, 'tools', 'update.ps1'), 'rb').read().decode('utf-8-sig'); 글 = ps.decode('utf-8-sig')
확인(ps.startswith(b'\xef\xbb\xbf'), 'serve.ps1: UTF-8 BOM')
확인(not re.findall(r'\$[가-힣]|function [가-힣]', 글), 'serve.ps1: 변수·함수 이름은 영문')
코드 = '\n'.join(l.split('#')[0] if l.lstrip().startswith('#') else l for l in 글.split('\n'))
확인(not re.search(r'\?\?|\s\?\s[^:\n]*\s:\s|&&|\|\||-AsHashtable|Join-String|\?\.', 코드), 'serve.ps1: 윈도우 파워셸 5.1에 없는 문법을 안 씀')
확인('[Net.IPAddress]::Loopback' in 글 and 'IPAddress]::Any' not in 글, 'serve.ps1: 이 컴퓨터(127.0.0.1)에서만 받음')
확인('WriteAllBytes' not in 글 and 'Set-Content' not in 글 and 'Remove-Item' not in 글, 'serve.ps1: chamsem 파일을 고치거나 지우지 않음')
확인('function Start-Server' in up and "return $null" in up and "chamsem\\참셈.html" in up and 'catch { return $null }' in up, 'update.ps1: 서버를 못 띄우면 예전처럼 파일로 엶')
확인('-WindowStyle Hidden' in up and '$env:TEMP' in up and 'moved.txt' in up and '옮기기.html' in up, 'update.ps1: 숨은 창 · 폴더 밖에서 돎 · 처음 한 번만 설정 옮기기')
확인(not re.findall(r'\$[가-힣]|function [가-힣]', up), 'update.ps1: 변수·함수 이름은 영문')
for f in ['상담.html', '참셈.html']:
    h = open(os.path.join(ROOT, 'chamsem', f), encoding='utf-8').read(); 확인(h.index('옮기기.js') < h.index('판.js'), f + ': 옮기기.js가 맨 먼저')
pwsh = shutil.which('pwsh') or ('/opt/pwsh/pwsh' if os.path.exists('/opt/pwsh/pwsh') else None)
if not pwsh:
    print('⚠ 주소로 열기 — 파워셸(pwsh)이 없어 서버를 실제로 띄우는 검사 3묶음은 건너뜀 · 스크립트 모양 9가지만 통과'); sys.exit(0)
s = socket.socket(); s.bind(('127.0.0.1', 0)); 포트 = s.getsockname()[1]; s.close()
상태 = tempfile.mkdtemp(prefix='참셈상태_'); 열쇠 = 'a1b2c3d4e5f60718293a4b5c6d7e8f90'
환경 = dict(os.environ, DOTNET_SYSTEM_GLOBALIZATION_INVARIANT='1')
서버 = subprocess.Popen([pwsh, '-NoProfile', '-File', os.path.join(ROOT, 'tools', 'serve.ps1'), '-Folder', ROOT, '-Port', str(포트), '-Key', 열쇠, '-StateDir', 상태], env=환경, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
바탕 = f'http://localhost:{포트}'
여는이 = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def 받기(길, 방법='GET', 몸=None, 머리=None):
    r = urllib.request.Request(바탕 + 길, data=몸, method=방법, headers=머리 or {})
    try:
        with 여는이.open(r, timeout=10) as a: return a.status, a.read(), dict(a.headers)
    except urllib.error.HTTPError as e: return e.code, e.read(), dict(e.headers)
def 날것(요청):
    c = socket.create_connection(('127.0.0.1', 포트), timeout=10); c.sendall(요청.encode()); d = b''
    while True:
        x = c.recv(65536)
        if not x: break
        d += x
    c.close(); return d.decode('utf-8', 'replace')
try:
    for _ in range(80):
        try:
            if 받기('/_alive')[0] == 200: break
        except Exception: time.sleep(0.25)
    else: 확인(False, '서버가 안 뜸: ' + (서버.stdout.read(400).decode('utf-8', 'replace') if 서버.poll() is not None else '답 없음'))
    # ① 무엇을 내주나
    c, b, h = 받기('/_alive'); 확인(b.decode().split('\n') == ['hogaeng-chamsem', ROOT], '/_alive: 이름 + 내주는 폴더')
    c, b, h = 받기('/' + urllib.request.quote('상담.html')); 확인(c == 200 and h['Content-Type'].startswith('text/html') and h['Cache-Control'] == 'no-store' and b == open(os.path.join(ROOT, 'chamsem', '상담.html'), 'rb').read(), '한글 이름 파일을 그대로 내줌 · 캐시 안 함(새 판이 바로 보임)')
    c, b, h = 받기('/data/' + urllib.request.quote('오늘자료.js')); 확인(c == 200 and 'javascript' in h['Content-Type'] and len(b) == os.path.getsize(os.path.join(ROOT, 'chamsem', 'data', '오늘자료.js')), '하위 폴더 · 큰 파일')
    확인(받기('/')[1] == open(os.path.join(ROOT, 'chamsem', '상담.html'), 'rb').read(), '주소만 치면 상담 화면')
    for 나쁜 in ['GET /../tools/update.ps1 HTTP/1.1', 'GET /..%2Ftools%2Fupdate.ps1 HTTP/1.1', 'GET /%2e%2e/CLAUDE.md HTTP/1.1', 'GET /..%5Ctools%5Cupdate.ps1 HTTP/1.1', 'GET //etc/passwd HTTP/1.1', 'GET /C:%5CWindows%5Cwin.ini HTTP/1.1']:
        r = 날것(나쁜 + f'\r\nHost: localhost:{포트}\r\n\r\n'); 확인(r.startswith('HTTP/1.1 403') or r.startswith('HTTP/1.1 404'), 'chamsem 폴더 밖은 안 내줌: ' + 나쁜 + ' → ' + r[:20])
    확인(날것(f'GET /_alive HTTP/1.1\r\nHost: evil.example:{포트}\r\n\r\n').startswith('HTTP/1.1 403'), '다른 이름(Host)으로 온 요청은 안 받음')
    확인(받기('/' + urllib.request.quote('상담.html'), 'POST', b'x')[0] == 405 and 받기('/' + urllib.request.quote('없는파일.html'))[0] == 404, '읽기만 · 없는 파일은 404')
    c1 = socket.create_connection(('127.0.0.1', 포트)); t = time.time(); 확인(받기('/_alive')[0] == 200 and time.time() - t < 2, '말 없이 붙어만 있는 연결이 있어도 다른 요청이 안 막힘'); c1.close()
    # ② 설정 옮기기 + ③ 새 주소에서 끝까지
    from playwright.sync_api import sync_playwright
    크롬 = shutil.which('google-chrome') or shutil.which('chromium') or shutil.which('chromium-browser')
    확인(받기('/_move?key=0000', 'POST', b'{"x":"x"}')[0] == 403 and 받기('/_move', 'POST', b'{}')[0] == 403, '열쇠가 틀리면 설정을 안 받음')
    확인(받기('/_move', 'GET', None, {'Origin': 'https://evil.example'})[0] == 403 and 받기('/_stop?key=x', 'POST', b'')[0] == 403, '다른 사이트는 설정을 못 읽음 · 열쇠 없이 못 끔')
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=크롬, args=['--no-sandbox']) if 크롬 else p.chromium.launch()
        ctx = b.new_context(viewport={'width': 1920, 'height': 1080}); pg = ctx.new_page(); 오류 = []; pg.on('pageerror', lambda e: 오류.append(str(e)))
        pg.route('https://script.google.com/**', lambda r: r.abort())
        옛 = 'file://' + os.path.join(ROOT, 'chamsem')
        pg.goto(옛 + '/옮기기.html#0.zz'); pg.wait_for_timeout(300); 확인('옮기지 못했습니다' in pg.inner_text('#m'), '쪽지: 주소가 이상하면 예전 화면으로 가는 길을 보여 줌')
        pg.evaluate("""()=>{ localStorage.setItem('참셈_CRM', JSON.stringify({url:'https://script.google.com/macros/s/TEST/exec', token:'시험'})); localStorage.setItem('참셈_AI키', '시험키'); localStorage.setItem('브리핑_목소리', '끔'); localStorage.setItem('딴것', '안옮김'); }""")
        pg.wait_for_timeout(6000)   # 크롬이 방금 적은 값을 디스크에 남길 때까지 (매장에서는 예전에 저장된 값)
        pg.goto('about:blank'); pg.goto(옛 + f'/옮기기.html#{포트}.{열쇠}'); pg.wait_for_url(바탕 + '/**', timeout=15000); pg.wait_for_function("document.body && document.body.dataset.손님목록==='1'", timeout=20000)
        확인(pg.evaluate("document.documentElement.dataset.옮김") == '3' and pg.evaluate("JSON.parse(localStorage.getItem('참셈_CRM')).token") == '시험' and pg.evaluate("localStorage.getItem('딴것')") is None, '파일로 열던 때의 설정 3개가 새 주소로 넘어옴 (참셈 것만): ' + str(pg.evaluate("[document.documentElement.dataset.옮김, Object.keys(localStorage).join()]")))
        확인(pg.url == 바탕 + '/' + urllib.request.quote('상담.html') and os.path.exists(os.path.join(상태, 'moved.txt')), '옮긴 뒤 주소가 깨끗해짐 · 옮겼다는 표시를 남김')
        확인(받기('/_move')[1] == b'{}' and 받기('/_move?key=' + 열쇠, 'POST', b'{"x":"x"}')[0] == 403, '한 번 넘긴 뒤에는 다시 안 줌 · 다시 받지도 않음')
        확인(pg.evaluate("isSecureContext") is True, '새 주소는 크롬이 마이크 허용을 기억하는 곳(secure context)')
        pg.goto(바탕 + '/' + urllib.request.quote('상담.html') + '?오늘=2026-12-18&목소리=끔'); pg.wait_for_function("document.body.dataset.손님목록==='1'", timeout=20000)
        pg.click('#s_sample'); pg.wait_for_timeout(400); n = pg.evaluate("document.body.dataset.세기||'0'"); pg.click('#next'); pg.wait_for_function("n=>(document.body.dataset.세기||'0')!==n", arg=n, timeout=90000); pg.wait_for_timeout(400)
        확인('11,313,923' in pg.inner_text('.rk.win'), '새 주소에서 전부 계산 → 1등 11,313,923'); pg.click('#next'); pg.wait_for_timeout(500); 확인(pg.locator('#vE.on').count() == 1, '새 주소에서 처방전까지')
        pg.click('#cfg'); pg.click('#backoffice'); 틀 = pg.frame_locator('#office iframe'); 틀.locator('text=오늘 단가표 넣기').first.wait_for(timeout=20000); pg.click('#of_x'); 확인(pg.locator('#vE.on').count() == 1 and pg.locator('#office iframe').count() == 0, '설정 → 단가표 손으로 넣기가 같은 화면 안에서 열리고, 닫으면 하던 상담 그대로')
        확인(not 오류, '화면 오류: ' + ' / '.join(오류[:2])); b.close()
    확인(받기('/_stop?key=' + 열쇠, 'POST', b'')[0] == 200, '열쇠로 끔'); 서버.wait(timeout=10)
finally:
    if 서버.poll() is None: 서버.kill()
    shutil.rmtree(상태, ignore_errors=True)
print('✔ 주소로 열기 — 이 컴퓨터 안 서버가 chamsem 파일만 내줌(폴더 밖 6가지·다른 이름·쓰기 막음) · 파일로 열던 때의 설정이 열쇠로 한 번만 새 주소로 · 새 주소에서 손님 고르기 → 계산 → 처방전 · 못 띄우면 파일로 엶 (파워셸 7로 시험 · 윈도우 파워셸 5.1과 진짜 마이크는 매장 PC에서 확인)')
