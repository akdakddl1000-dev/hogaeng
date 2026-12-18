# 참셈 상담 화면 검사 (python3 tests/설계/상담화면.py) — 시험 가족(12-16 실제 가족)을 불러 말로 시켜 봄 (브라우저)
# 화면 숫자 = 엔진 값 · 「이러면요?」 조건 · 어림은 순위 밖 · 모르는 말은 적어 둠 · 마진·RB 글자 0 · 단가표 기한이 지나면 새 폰 길을 확정으로 말하지 않음
import os, sys, re, shutil
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
크롬 = shutil.which('google-chrome') or shutil.which('chromium') or shutil.which('chromium-browser')
주소 = 'file://' + os.path.join(ROOT, 'chamsem', '상담.html').replace('\\', '/')
def 확인(조건, 글):
    if not 조건: print('✘', 글); sys.exit(1)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=크롬, args=['--no-sandbox']) if 크롬 else p.chromium.launch()
    pg = b.new_page(viewport={'width': 1920, 'height': 1080}); 오류 = []
    pg.on('pageerror', lambda e: 오류.append(str(e))); pg.on('console', lambda m: 오류.append(m.text) if m.type == 'error' else None)
    pg.goto(주소 + '?오늘=2026-12-18&가족=시험&목소리=끔'); pg.wait_for_timeout(700)
    본 = []
    def 글(): t = pg.inner_text('#stage'); 본.append(t); return t
    def 말(t, 세기=False):
        n = pg.evaluate("document.body.dataset.세기||'0'"); pg.evaluate("document.body.dataset.답=''"); pg.evaluate("t=>상담.말받기(t)", t)
        if 세기: pg.wait_for_function("n=>(document.body.dataset.세기||'0')!==n", arg=n, timeout=60000)
        pg.wait_for_function("document.body.dataset.답!==''", timeout=60000); pg.wait_for_timeout(450)
        return pg.evaluate("document.body.dataset.답")
    t = 글(); 확인('257,848' in t and '690,815' in t and '아이폰 듀오' in t, '진맥: 한 달 합계·해지 비용·새 폰')
    답 = 말('갈 수 있는 길을 전부 계산해 줘', True); t = 글()
    확인('691,490가지' in 답 and '1,132만 원' in 답 and '못 센 길이 1개' in 답, '계산 답: ' + 답)
    확인(all(x in t for x in ['11,316,095', '12,375,315', '12,421,535', '13,084,852', '확인 필요', '−1,059,220']), '순위표 금액')
    확인(pg.inner_text('.rk.win .nm').startswith('모두 KT로'), '1등 = 모두 KT로')
    답 = 말('알뜰폰이 제일 싸다던데요?'); t = pg.inner_text('#ans'); 본.append(t)
    확인('106만 원 더' in 답 and all(x in t for x in ['6,855,360', '3,468,000', '2,529,120', '6,896,500', '+4,367,380', '−3,387,360', '+1,059,220']), '알뜰 맞대기: ' + 답)
    답 = 말('계속 무제한으로 쓰면요?', True); t = 글()
    확인('11,739,275' in t and '+423,180' in t and '전부 무제한' in pg.inner_text('#conds') and '42만 원 더' in 답, '무제한 조건: ' + 답)
    답 = 말('조건 없이 처음으로', True); 확인(pg.inner_text('#conds').strip() == '' and '11,316,095' in 글(), '조건 지우기')
    답 = 말('아들2는 폰 안 바꾸면요?', True); t = 글()
    확인(pg.locator('.rk.est').count() == 1 and 'LG에 남아 기기변경' in pg.inner_text('.rk.est') and not pg.inner_text('.rk.win .nm').startswith('LG'), '어림 길은 순위 밖')
    확인('어림으로는' in 답 and '확인이 필요합니다' in 답, '어림 답: ' + 답)
    말('조건 없이 처음으로', True)
    답 = 말('오늘 날씨 어때'); 확인(답 == '모름' and pg.evaluate("JSON.parse(localStorage.getItem('참셈_못받은말')||'[]').length") == 1, '모르는 말은 적어 둠')
    답 = 말('왜 이 길이야?'); 확인('폰값에서' in 답 and '휴대폰 요금만 보면' in 답, '왜: ' + 답)
    답 = 말('처방전으로 정리해 줘'); t = pg.inner_text('#rx'); 본.append(t)
    확인(pg.locator('#vE.on').count() == 1 and all(x in t for x in ['11,316,095', '초이스 더블', '438,590', '303,590', '7개월째 요금제 내리기', '2,380,000']), '처방전')
    # 손님과 같이 보는 화면 — 마진·RB 글자와 값이 어디에도 없음
    전 = '\n'.join(본)
    for 금 in ['마진', 'RB', '리베이트', '환수', '도매', '106,800', 'undefined', 'NaN', 'null']: 확인(금 not in 전, '화면에 나오면 안 되는 글자: ' + 금)
    # 단가표 7일이 지난 날: 새 폰 길은 확정으로 말하지 않음 (원칙 6)
    pg.goto(주소 + '?오늘=2026-12-30&가족=시험&목소리=끔'); pg.wait_for_timeout(700)
    확인('기한 지남' in pg.inner_text('#datechip'), '자료 기한 표시')
    답 = 말('전부 계산', True); t = 글()
    확인(pg.locator('.rk.q').count() >= 3 and '11,316,095' not in t and '기한 지남' in t, '기한 지난 단가표로는 새 폰 길을 안 셈')
    확인(not 오류, '화면 오류: ' + ' / '.join(오류[:3]))
    b.close()
print('✔ 참셈 상담 화면 — 진맥 257,848 · 691,490가지 1등 11,316,095 · 알뜰 맞대기(요금 −3,387,360 · 폰값 +4,367,380) · 무제한 +423,180 · 어림은 순위 밖 · 모르는 말 적어 둠 · 처방전 · 마진·RB 글자 0 · 기한 지난 단가표는 안 씀 (브라우저)')
