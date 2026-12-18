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
    확인('117,250' in pg.inner_text('#sogyeon') and '월 50,250원' in pg.inner_text('#sogyeon') and '어림' in pg.inner_text('#sogyeon'), '소견: 지금 새는 돈')
    답 = 말('소견 말해 줘'); 확인('소견이 4가지' in 답 and '117,250원' in 답 and '어림값' in 답, '소견 답: ' + 답)
    답 = 말('갈 수 있는 길을 전부 계산해 줘', True); t = 글()
    확인('691,490가지' in 답 and '1,132만 원' in 답 and '못 센 길이 1개' in 답, '계산 답: ' + 답)
    확인(all(x in t for x in ['11,316,095', '12,375,315', '12,421,535', '13,084,852', '확인 필요', '−1,059,220']), '순위표 금액')
    확인(pg.inner_text('.rk.win .nm').startswith('모두 KT로'), '1등 = 모두 KT로')
    확인('검산' in pg.inner_text('#ans') and '같음' in pg.inner_text('#ans'), '답 판에 검산 결과')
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
    # 처음 듣는 말만 AI에게 (가짜 AI) — AI는 말을 뜻으로만 옮기고, 금액은 엔진이 다시 셈. 검사를 못 넘는 AI 답은 버림. 키가 없으면 안 부름
    pg.evaluate("""()=>{ window.__ai = []; window.__aians = '{"종류":"조건","조건":{"무제한만":true}}'; const 옛 = window.fetch;
      window.fetch = async (u, o) => { if(String(u).includes('api.anthropic.com')){ window.__ai.push(JSON.parse(o.body)); return {ok:true, status:200, json: async () => ({content:[{type:'text', text:window.__aians}]})}; } return 옛(u, o); }; }""")
    답 = 말('데이터 걱정 없이 쓰고 싶어요'); 확인(답 == '모름' and pg.evaluate("window.__ai.length") == 0, '키가 없으면 AI를 안 부름')
    pg.evaluate("localStorage.setItem('참셈_AI키', 'sk-ant-api-test')")
    답 = 말('데이터 걱정 없이 쓰고 싶어요', True); t = 글()
    확인(pg.evaluate("window.__ai.length") == 1 and '11,739,275' in t and '전부 무제한' in pg.inner_text('#conds') and pg.evaluate("document.body.dataset.뜻") == '조건(AI)', 'AI가 옮긴 뜻으로 엔진이 다시 셈: ' + 답)
    보낸 = pg.evaluate("JSON.stringify(window.__ai[0])"); 확인('엄마' in 보낸 and '72498' not in 보낸 and '257848' not in 보낸 and 'claude-haiku-5-5' in 보낸, 'AI로 가는 글에 금액 없음')
    말('조건 없이 처음으로', True)
    pg.evaluate("a=>{window.__aians=a}", '{"종류":"조건","조건":{"무제한만":true,"총":9000000}}')
    답 = 말('데이터 걱정 없이 쓰고 싶어요'); 확인(답 == '모름' and pg.inner_text('#conds').strip() == '', '금액을 끼운 AI 답은 버림')
    pg.evaluate("localStorage.removeItem('참셈_AI키')")
    답 = 말('처방전으로 정리해 줘'); t = pg.inner_text('#rx'); 본.append(t)
    확인(pg.locator('#vE.on').count() == 1 and all(x in t for x in ['11,316,095', '초이스 더블', '438,590', '303,590', '7개월째 요금제 내리기', '2,380,000']), '처방전')
    # 손님과 같이 보는 화면 — 마진·RB 글자와 값이 어디에도 없음
    전 = '\n'.join(본)
    for 금 in ['마진', 'RB', '리베이트', '환수', '도매', '106,800', 'undefined', 'NaN', 'null']: 확인(금 not in 전, '화면에 나오면 안 되는 글자: ' + 금)
    # 대기 손님: 고객대장(가짜)에서 상담차트 가족을 통째로 불러옴 — 정정 전 상담차트 그대로라 못 맞춘 칸은 「확인 필요」
    pg.evaluate("""()=>{ localStorage.setItem('참셈_CRM', JSON.stringify({url:'https://script.google.com/macros/s/x/exec', token:'t'}));
      window.fetch = async (u, o) => ({json: async () => ({ok:true, rows:[{receipt_id:'S1#LG', 종류:'상담차트', 접수일시:'2026-12-16 15:00', 고객명:'시험', 가족차트:시험가족.차트}, {receipt_id:'S1#?', 종류:'상담차트', 접수일시:'2026-12-16 15:00', 고객명:'시험', 가족차트:시험가족.차트}, {receipt_id:'S0#KT', 종류:'상담차트', 접수일시:'2026-12-15 11:00', 고객명:'옛판'}, {receipt_id:'M1', 종류:'셀프', 고객명:'셀프'}]})}); }""")
    pg.click('#loadbtn', timeout=5000); pg.click('#m_wait', timeout=5000); pg.wait_for_selector('#m_list button')   # 진짜 마우스로 누름 — 다른 층에 가려 안 눌리면 여기서 걸림
    확인(pg.locator('#m_list button').count() == 2 and '옛 판' in pg.inner_text('#m_list'), '대기 손님: 상담차트만 · 한 건 한 줄 · 옛 판 표시')
    pg.click('#m_list button >> nth=0', timeout=5000); pg.wait_for_timeout(500); t = 글()
    확인('시험네 · 5명 + 인터넷' in pg.inner_text('#famchip') and '통신사 칸이 비어' in t, '대기 손님 가족 불러오기')
    # 매장에서 엑셀을 넣으며 보관한 채널표(같은 날)가 묶음 것보다 먼저
    pg.evaluate("()=>localStorage.setItem('참셈_채널표', JSON.stringify({KT:{날짜:'2026-12-18', 표:{레드:오늘자료_묶음.채널표.KT.레드, 실버:오늘자료_묶음.채널표.KT.레드}}}))")
    pg.goto(주소 + '?오늘=2026-12-18&가족=시험&목소리=끔'); pg.wait_for_timeout(700)
    말('전부 계산', True); 확인('11,872,991' in pg.inner_text('.rk.win') , '매장 채널표 우선 (레드만 넣으면 레드 값)')
    pg.click('.rk >> nth=1', timeout=5000); pg.wait_for_timeout(200); 확인('1등과 맞대면' in pg.inner_text('#ans') and pg.locator('.rk.sel').count() == 1, '순위 줄을 누르면 1등과 맞대기')
    pg.click('.qk >> text=처방전', timeout=5000); pg.wait_for_timeout(600); 확인(pg.locator('#vE.on').count() == 1, '빠른 단추 「처방전」'); pg.click('#e_back', timeout=5000)
    pg.evaluate("()=>localStorage.removeItem('참셈_채널표')")
    # 단가표 7일이 지난 날: 새 폰 길은 확정으로 말하지 않음 (원칙 6)
    pg.goto(주소 + '?오늘=2026-12-30&가족=시험&목소리=끔'); pg.wait_for_timeout(700)
    확인('기한 지남' in pg.inner_text('#datechip'), '자료 기한 표시')
    답 = 말('전부 계산', True); t = 글()
    확인(pg.locator('.rk.q').count() >= 3 and '11,316,095' not in t and '기한 지남' in t, '기한 지난 단가표로는 새 폰 길을 안 셈')
    확인(not 오류, '화면 오류: ' + ' / '.join(오류[:3]))
    b.close()
print('✔ 참셈 상담 화면 — 진맥 257,848 · 691,490가지 1등 11,316,095 · 알뜰 맞대기(요금 −3,387,360 · 폰값 +4,367,380) · 무제한 +423,180 · 어림은 순위 밖 · 모르는 말 적어 둠 · 처방전 · 마진·RB 글자 0 · 기한 지난 단가표는 안 씀 (브라우저)')
