"""상담차트 → 참셈 화면 (2026-12-15)
CRM이 보낸 대기 손님(tests/상담차트/CRM연결.js가 만든 /tmp/상담차트시험/대기손님.json)을 참셈.html에 넣고
「대기 손님 새로 고침 → 상담차트 손님 불러오기 → 문진 확정 → 진단」까지 실제로 누릅니다.
    node tests/상담차트/CRM연결.js && python3 tests/상담차트/참셈연결_브라우저.py
"""
import json, os, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'tests'))
고정 = ("(()=>{const 차=new Date('2026-11-20T11:00:00').getTime()-Date.now();const D=Date;"
        "function F(...a){ if(!new.target) return new D(D.now()+차).toString(); return a.length?new D(...a):new D(D.now()+차); }"
        "F.prototype=D.prototype;F.now=()=>D.now()+차;F.UTC=D.UTC;F.parse=D.parse;window.Date=F;})();")
rows = json.load(open('/tmp/상담차트시험/대기손님.json'))
틀 = 0
def 봐(이름, 조건, 값=None):
    global 틀
    print(('✔ ' if 조건 else '✘ ') + 이름 + ('' if 조건 else '  ' + json.dumps(값, ensure_ascii=False)[:600]))
    if not 조건: 틀 += 1
with sync_playwright() as p:
    b = p.chromium.launch(); cx = b.new_context(viewport={'width': 1250, 'height': 1000}); cx.add_init_script(고정)
    보낸 = []
    def CRM(route):
        j = json.loads(route.request.post_data); 보낸.append(j)
        몸 = {'ok': True, 'rows': rows} if j.get('action') == 'munjin_list' else {'ok': True, 'status': '상담차트 확정'}
        route.fulfill(status=200, content_type='application/json', body=json.dumps(몸, ensure_ascii=False))
    cx.route('https://script.google.com/**', CRM)
    pg = cx.new_page(); 오류 = []; pg.on('pageerror', lambda e: 오류.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html')); pg.wait_for_timeout(500)
    pg.evaluate("localStorage.setItem('참셈_CRM', JSON.stringify({url:'https://script.google.com/macros/s/T/exec', token:'tok'}))")
    pg.evaluate("탭열기('in')"); pg.click('text=대기 손님 새로 고침'); pg.wait_for_timeout(400)
    목록 = pg.inner_text('#대기손님')
    봐('대기 손님에 상담차트 묶음 2개가 뜸', 목록.count('상담차트') >= 2 and 'LG 2명' in 목록 and 'SK 1명' in 목록, 목록)
    i = next(k for k, r in enumerate(rows) if r.get('종류') == '상담차트' and r['receipt_id'].endswith('#LG'))
    pg.locator('#대기손님 button:has-text("불러오기")').nth(i).click(); pg.wait_for_timeout(400)
    칸 = pg.evaluate("({c:$('carrier').value, b:$('bundle').value, n:$('netOn').value, f:$('netFee').value, w:$('want').value, 사람:상태.사람.map(p=>[p.요금제정가,p.선약,p.월할부금,p.할부잔액,p.선약경과월,p.월데이터GB])})")
    봐('가구 칸: LG · 참쉬운 결합 · 인터넷 50,000 · 바꿀 폰 갤럭시 S26', 칸['c'] == 'LG' and 칸['b'] == 'LG_참쉬운' and 칸['n'] == '1' and 칸['f'] == '50000' and 칸['w'] == '갤럭시 S26', 칸)
    봐('사람 2명: 정가 59,000 · 105,000 · 선약 · 큰아들 할부 40,000/600,000', len(칸['사람']) == 2 and 칸['사람'][0][0] == 59000 and 칸['사람'][1][0] == 105000 and 칸['사람'][1][2] == 40000 and 칸['사람'][1][3] == 600000, 칸['사람'])
    판 = pg.inner_text('#대기손님')
    봐('못 쓰는 칸 N개가 보임', '참셈이 아직 계산에 못 쓰는 칸' in 판, 판[-400:])
    열림 = not pg.evaluate("document.querySelector('#대기손님 button.act').disabled")
    봐('꼭 채울 칸이 다 차서 「문진 확정」이 열림', 열림, pg.evaluate("문_남은()"))
    pg.click('#대기손님 button.act'); pg.wait_for_timeout(800)
    봐('확정 → CRM에 munjin_done (상담ID#LG)', any(x.get('action') == 'munjin_done' and x.get('receipt_id', '').endswith('#LG') for x in 보낸), 보낸[-1])
    rx = pg.inner_text('#rx') if pg.locator('#rx').count() else ''
    봐('진단이 나옴 (처방 칸에 글이 있음)', len(rx.strip()) > 50, rx[:300])
    pg.screenshot(path='/tmp/상담차트시험/참셈_진단.png', full_page=False)
    봐('화면 오류 없음', not 오류, 오류)
    print('--- 진단 첫 부분 ---\n' + rx[:700])
    b.close()
print('✘ %d개 틀림' % 틀 if 틀 else '✔ 상담차트 → 참셈 화면 통과'); sys.exit(1 if 틀 else 0)
