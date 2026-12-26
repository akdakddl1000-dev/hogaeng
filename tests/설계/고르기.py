# 고르기만 하면 되는 상담 화면 검사 (python3 tests/설계/고르기.py) — 2026-12-23 보스: 「고르기만 하면 돼야 · 어디를 눌러야 할지 바로 보여야 · 음성이 실제로는 안 됨」
# ① 글을 한 글자도 안 치고 손님 고르기 → 지금 내는 돈 → 계산 결과 → 바꿔 보기 → 처방전까지 (진짜 마우스 클릭만)
# ② 말로 하기: 한 번 누르면 듣고 말을 마치면 알아서 끝 · 안 될 때 까닭을 그대로 말함 (가짜 음성 인식기 — 진짜 마이크는 여기서 못 봄)
import os, sys, shutil
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
크롬 = shutil.which('google-chrome') or shutil.which('chromium') or shutil.which('chromium-browser')
주소 = 'file://' + os.path.join(ROOT, 'chamsem', '상담.html').replace('\\', '/')
def 확인(조건, 글):
    if not 조건: print('✘', 글); sys.exit(1)
가짜음성 = """window.__음성 = {할일:{글:'알뜰폰이 제일 싸다던데요?'}, 시작:0, 연속:null};
window.SpeechRecognition = window.webkitSpeechRecognition = function(){ const r = this; r.start = () => { __음성.시작++; __음성.연속 = r.continuous; const h = __음성.할일;
    setTimeout(()=>{ if(h.바로오류){ r.onerror && r.onerror({error:h.바로오류}); r.onend && r.onend(); return; }
      r.onstart && r.onstart(); setTimeout(()=>{ if(h.오류){ r.onerror && r.onerror({error:h.오류}); } else if(h.글){ r.onresult && r.onresult({results:[[{transcript:h.글}]]}); } r.onend && r.onend(); }, 120); }, 30); };
  r.stop = () => {}; };"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=크롬, args=['--no-sandbox']) if 크롬 else p.chromium.launch()
    pg = b.new_page(viewport={'width': 1920, 'height': 1080}); 오류 = []
    pg.on('pageerror', lambda e: 오류.append(str(e))); pg.add_init_script(가짜음성)
    pg.goto(주소 + '?오늘=2026-12-18&목소리=끔'); pg.wait_for_function("document.body.dataset.손님목록==='1'", timeout=20000)
    # ① 누르기만
    확인(pg.locator('#vS.on').count() == 1 and pg.locator('#steps button.on').inner_text().endswith('손님 고르기') and pg.locator('#mic').is_visible() and not pg.locator('#txt').is_visible() and not pg.locator('#next').is_visible(), '열면 손님 고르기 화면 (아래에는 말로 하기만)')
    확인(pg.locator('#steps button[data-v="B"]').is_disabled(), '손님을 고르기 전에는 뒤 단계가 잠겨 있음')
    pg.click('#s_sample', timeout=5000); pg.wait_for_timeout(500)
    확인(pg.locator('#vA.on').count() == 1 and '257,848' in pg.inner_text('#vA') and pg.inner_text('#next') == '전부 계산하기 →', '손님을 누르면 「지금 내는 돈」 · 다음 단추는 하나')
    def 세고(누르기):
        n = pg.evaluate("document.body.dataset.세기||'0'"); 누르기(); pg.wait_for_function("n=>(document.body.dataset.세기||'0')!==n", arg=n, timeout=90000); pg.wait_for_timeout(500)
    세고(lambda: pg.click('#next', timeout=5000))
    확인(pg.locator('#vB.on').count() == 1 and '11,313,923' in pg.inner_text('.rk.win') and pg.inner_text('#next') == '처방전 만들기 →', '「전부 계산하기」 → 계산 결과')
    켜진 = lambda: [x.strip() for x in pg.locator('#pick button.on').all_inner_texts()]
    확인(켜진() == ['2년', '가장 싸게', '같이 옮기기', '전부', '엄마', '아빠', '아들1', '아들2'], '바꿔 보기 판의 처음 상태: ' + str(켜진()))
    세고(lambda: pg.click('#pick button[data-k="기간"][data-v="36"]', timeout=5000))
    확인('14,162,003' in pg.inner_text('.rk.win') and '3년' in 켜진() and '3년 기준' in pg.inner_text('#conds'), '「3년」을 누르면 3년으로 다시 셈')
    세고(lambda: pg.click('#pick button[data-k="기간"][data-v="24"]', timeout=5000))
    세고(lambda: pg.click('#pick button[data-k="요금"][data-v="무제한만"]', timeout=5000)); 확인('11,707,403' in pg.inner_text('.rk.win'), '「계속 무제한」')
    세고(lambda: pg.click('#pick button[data-k="요금"][data-v=""]', timeout=5000)); 확인('11,313,923' in pg.inner_text('.rk.win'), '「가장 싸게」로 되돌림')
    세고(lambda: pg.click('#pick button[data-k="인터넷"][data-v="그대로"]', timeout=5000)); 확인('11,676,263' in pg.inner_text('.rk.win'), '「인터넷 그대로 두기」')
    세고(lambda: pg.click('#pick button[data-k="인터넷"][data-v=""]', timeout=5000))
    세고(lambda: pg.click('#pick button[data-k="통신사"][data-v="SK"]', timeout=5000)); 확인(pg.locator('.rk >> text=모두 KT로').count() == 0 and pg.locator('.rk >> text=모두 SK로').count() == 1, '「SK만」')
    세고(lambda: pg.click('#pick button[data-k="통신사"][data-v=""]', timeout=5000))
    세고(lambda: pg.click('#pick button[data-k="새폰"][data-v="아들2"]', timeout=5000)); 확인('아들2' not in 켜진() and '아들2 폰 안 바꿈' in pg.inner_text('#conds'), '새 폰에서 이름을 누르면 그 사람은 안 바꿈')
    세고(lambda: pg.click('.qk >> text=바꾼 것 되돌리기', timeout=5000)); 확인('11,313,923' in pg.inner_text('.rk.win') and 켜진()[-1] == '아들2', '「바꾼 것 되돌리기」')
    pg.click('.rk >> nth=1', timeout=5000); pg.wait_for_timeout(300); 확인('1등과 맞대면' in pg.inner_text('#ans') and '+1,049,280' in pg.inner_text('#ans'), '순위 줄을 누르면 1등과 맞댐')
    확인(pg.evaluate("(()=>{const a=document.querySelector('#ans'), r=[...a.children].pop().getBoundingClientRect(), b=a.getBoundingClientRect(); return r.bottom <= b.bottom + 1})()"), '답 판의 마지막 줄이 잘리지 않음')
    pg.click('#next', timeout=5000); pg.wait_for_timeout(600); 확인(pg.locator('#vE.on').count() == 1 and '11,313,923' in pg.inner_text('#rx') and pg.inner_text('#next') == '인쇄하기', '「처방전 만들기」 → 처방전')
    pg.click('#steps button[data-v="A"]', timeout=5000); pg.wait_for_timeout(300); 확인(pg.locator('#vA.on').count() == 1, '단계 줄을 누르면 그 단계로')
    pg.click('#steps button[data-v="B"]', timeout=5000); pg.wait_for_timeout(300); 확인(pg.locator('#vB.on').count() == 1, '단계 줄 「계산 결과」')
    확인(pg.evaluate("document.activeElement.id") != 'txt' and pg.input_value('#txt') == '', '여기까지 글을 한 글자도 치지 않음')
    # ② 말로 하기 (가짜 음성 인식기)
    pg.click('#mic', timeout=5000); pg.wait_for_function("document.body.dataset.마이크==='들음'", timeout=5000); pg.wait_for_timeout(600)
    확인(pg.evaluate("__음성.시작") == 1 and pg.evaluate("__음성.연속") is False, '한 번 누르면 듣기 시작 · 말을 마치면 알아서 끝나는 방식')
    확인('106만 원 더' in pg.evaluate("document.body.dataset.답") and pg.inner_text('#mic') == '🎤 말로 하기', '알아들은 말로 답함: ' + pg.evaluate("document.body.dataset.답"))
    for 코드, 말 in [('audio-capture', '마이크를 찾지 못했습니다'), ('network', '인터넷'), ('no-speech', '아무 말도 듣지 못했습니다')]:
        pg.evaluate("c=>{__음성.할일={오류:c}}", 코드); pg.click('#mic', timeout=5000); pg.wait_for_function("c=>document.body.dataset.마이크==='오류:'+c", arg=코드, timeout=5000); pg.wait_for_timeout(300)
        확인(말 in pg.inner_text('#say'), f'{코드} → 까닭을 말함: ' + pg.inner_text('#say'))
    pg.evaluate("__음성.할일={바로오류:'not-allowed'}"); pg.click('#mic', timeout=5000); pg.wait_for_function("document.body.dataset.마이크==='오류:not-allowed'", timeout=5000); pg.wait_for_timeout(300)
    확인('마이크 허용이 안 되어' in pg.inner_text('#say') and '파일로 열려 있어' in pg.inner_text('#say'), '허용 안 됨 → 허용하는 곳 + 파일로 열면 매번 묻는다는 것까지 말함: ' + pg.inner_text('#say'))
    확인(pg.evaluate("JSON.parse(localStorage.getItem('참셈_마이크')).length") >= 5, '안 된 까닭을 이 컴퓨터에 적어 둠')
    확인(not 오류, '화면 오류: ' + ' / '.join(오류[:2])); b.close()
print('✔ 고르기만 하면 되는 상담 화면 — 글 한 글자 없이 손님 고르기 → 지금 내는 돈 → 전부 계산하기 → 바꿔 보기(3년·무제한·인터넷·통신사·새 폰) → 처방전 · 단계 줄 · 말로 하기는 한 번 누르면 듣고 알아서 끝(가짜 인식기) · 안 되면 까닭을 말함 (브라우저)')
