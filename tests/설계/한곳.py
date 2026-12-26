# 상담 한곳 검사 (python3 tests/설계/한곳.py) — 2026-12-26 보스: 「제각각 다른 곳에서 하지 않고 한곳에서 다 처리」
# 상담 화면 하나에서: 고객대장 연결 → 손님 불러오기(상담차트 + 셀프 문진) · 새 손님 적기 · 빈칸 채우기 → 계산 → 처방전 → 고객대장 저장 · 마이크 시험
# 가짜 고객대장 · 가짜 음성 인식기 · 크롬의 가짜 마이크로 봄. 진짜 마이크는 매장 PC에서만 확인됨
import os, sys, json, shutil
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
크롬 = shutil.which('google-chrome') or shutil.which('chromium') or shutil.which('chromium-browser')
주소 = 'file://' + os.path.join(ROOT, 'chamsem', '상담.html').replace('\\', '/') + '?오늘=2026-12-18'
def 확인(조건, 글):
    if not 조건: print('✘', 글); sys.exit(1)
답 = lambda v: {'값': v, '상태': '답', '출처': '손님'}
문진 = {'판': '참셈 문진 v2', '동의': {'개인정보': True, '혜택': False}, '사진': [], '다름': [], '답': {'이름': 답('이영희'), '연락처': 답('010-1111-2222'), '통신사': 답('KT'), '인원': 답(2), '사람.0.요금제': 답({'이름': '베이직 80', '정가': 80000}),
    '사람.0.데이터': 답(30), '사람.0.선약': 답(True), '사람.0.약정': 답({'약정개월': 24, '남은개월': 5}), '사람.1.선약': 답(False), '인터넷': 답({'있음': True, '월': 33000}), '희망폰': 답({'바꿈': True, '기종': '갤럭시 S26'})}}
차트 = {'ver': '진맥 v1', 'name': '박철수', 'people': [{'name': '박철수', 'phone': '010-3333-4444', 'carrier': 'SKT', 'plan': '베스트 89 · 5G 성인', 'bill': '66750', 'use': '40', 'contract': '선택약정', 'fee': '91520', 'phonePlan': '지금 폰 그대로 쓸래요'}], 'netHave': '없음'}
줄 = [{'receipt_id': 'J1', '접수일시': '2026-12-18 10:00', '고객명': '이영희', '연락처': '010-1111-2222', 'munjin': 문진}, {'receipt_id': 'S7#SK', '종류': '상담차트', '접수일시': '2026-12-18 11:00', '고객명': '박철수', 'munjin': {}, '가족차트': 차트}, {'receipt_id': 'S7#KT', '종류': '상담차트', '접수일시': '2026-12-18 11:00', '고객명': '박철수', 'munjin': {}, '가족차트': 차트}]
가짜 = """window.__말 = []; window.__들 = {답:[['이영희']], 시작:0, 말할때듣기:0};
speechSynthesis.speak = u => { __말.push(u.text); if(window.__듣) __들.말할때듣기++; };
window.SpeechRecognition = window.webkitSpeechRecognition = function(){ const r = this; r.stop = () => {}; r.start = t => { __들.시작++; __들.길 = t ? t.kind : null; window.__듣 = true; setTimeout(()=>{ r.onstart(); setTimeout(()=>{ r.onresult({results:[__들.답[0].map(x=>({transcript:x}))]}); window.__듣 = false; r.onend(); }, 150); }, 30); }; };"""
with sync_playwright() as p:
    옵 = ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']
    b = p.chromium.launch(executable_path=크롬, args=옵) if 크롬 else p.chromium.launch(args=옵)
    cx = b.new_context(viewport={'width': 1536, 'height': 864}); 오류 = []; 온것 = []
    def 대장(route):
        q = json.loads(route.request.post_data); 온것.append(q)
        if q.get('token') != 'good': r = {'ok': False, 'error': '토큰이 맞지 않습니다'}
        elif q.get('action') == 'munjin_list': r = {'ok': True, 'rows': 줄}
        elif q.get('stage') == 'quote': r = {'ok': True, 'receipt_id': 'J9', 'status': '상담'}
        else: r = {'ok': True}
        route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps(r))
    cx.route('https://script.google.com/**', 대장); cx.route('https://raw.githubusercontent.com/**', lambda r: r.abort()); cx.add_init_script(가짜)
    pg = cx.new_page(); pg.on('pageerror', lambda e: 오류.append(str(e))); pg.goto(주소); pg.wait_for_selector('form.cn[data-cn="시작"]')
    def 목록으로():
        n = pg.evaluate("document.body.dataset.손님목록||'0'"); pg.click('#loadbtn'); pg.wait_for_function("n=>document.body.dataset.손님목록!==n", arg=n)
    # ① 연결 — 첫 화면에서 바로
    pg.fill('form.cn [name=url]', 'http://example.com'); pg.fill('form.cn [name=token]', 'bad'); pg.click('form.cn .go'); 확인('/exec' in pg.inner_text('form.cn .st'), '주소가 이상하면 보내지 않고 알려 줌'); 확인(not 온것, '이상한 주소로는 안 보냄')
    pg.fill('form.cn [name=url]', 'https://script.google.com/macros/s/abc_1/exec'); pg.click('form.cn .go'); pg.wait_for_function("document.querySelector('form.cn .st').textContent.includes('토큰이 맞지')"); 확인(pg.evaluate("localStorage.getItem('참셈_CRM')") is None, '틀린 토큰은 저장 안 함')
    pg.fill('form.cn [name=token]', 'good'); pg.click('form.cn .go'); pg.wait_for_selector('#s_list button.cu[data-i]')
    t = pg.inner_text('#s_list'); 확인('이영희네' in t and '셀프 문진 · 2명' in t and '박철수네' in t and pg.locator('#s_list button.cu[data-i]').count() == 2, '셀프 문진 손님과 상담차트 손님이 한 목록에: ' + t)
    확인(any(q.get('action') == 'public_get' for q in 온것), '연결하자마자 오늘 단가표도 받으러 감')
    # ② 말로 손님 부르기 · 듣는 동안 참셈은 소리를 안 냄
    pg.click('#mic'); pg.wait_for_function("document.querySelector('#vA').classList.contains('on')"); 확인('이영희네' in pg.inner_text('#famchip'), '첫 화면에서 이름을 말하면 그 손님을 엶')
    확인(pg.evaluate("__들.말할때듣기") == 0 and not any('말씀하십시오' in x for x in pg.evaluate("__말")), '듣는 동안 스피커로 말하지 않음 (자기 목소리를 받아 적지 않게)')
    t = pg.inner_text('#vA'); 확인('베이직 80' in t and '80,000' not in t and '확인 필요' in t and '갤럭시 S26' in t and '33,000' in t, '셀프 문진: 정가를 청구액으로 옮기지 않고 확인 필요')
    # ③ 빈칸 채우기
    확인('빈칸' in pg.inner_text('#fixbtn'), '빈칸 수'); pg.click('#fixbtn'); 확인(pg.input_value('.fr[data-i="0"] [data-k=plan]') == '베이직 80' and pg.input_value('.fr[data-i="0"] [data-k=phone]') == '갤럭시 S26' and pg.input_value('#fm_phone') == '010-1111-2222', '적힌 것이 그대로 들어 있음')
    pg.fill('.fr[data-i="0"] [data-k=bill]', '60000'); pg.fill('.fr[data-i="0"] [data-k=fee]', '50000'); pg.select_option('.fr[data-i="1"] [data-k=contract]', '무약정'); pg.fill('.fr[data-i="1"] [data-k=name]', '이영희')
    pg.fill('.fr[data-i="1"] [data-k=plan]', '베이직 80'); pg.fill('.fr[data-i="1"] [data-k=bill]', '80,000'); pg.fill('.fr[data-i="1"] [data-k=use]', '20'); pg.select_option('.fr[data-i="1"] [data-k=phone]', '-')
    pg.select_option('[data-d=netCarrier]', 'KT'); pg.select_option('[data-d=speed]', '500M'); pg.select_option('[data-d=tvCount]', 'TV 없음'); pg.click('#fm_go'); pg.wait_for_timeout(400)
    t = pg.inner_text('#vA'); 확인('173,000' in t and '이영희2' in t and pg.inner_text('#fixbtn') == '내용 고치기', '채운 값으로 한 달 합계 60,000+80,000+33,000 · 같은 이름에는 번호: ' + t[:300])
    # ④ 계산 → 처방전 → 고객대장 저장
    pg.click('#next'); pg.wait_for_function("document.body.dataset.세기", timeout=90000); pg.wait_for_timeout(400); 확인(pg.locator('.rk.win').count() == 1, '계산됨'); pg.click('#next'); pg.wait_for_timeout(400)
    확인(pg.input_value('#sv_name') == '이영희' and pg.input_value('#sv_phone') == '010-1111-2222', '저장 칸이 채워져 있음'); pg.fill('#sv_phone', '010-12'); pg.click('#sv_go'); 확인('번호를' in pg.inner_text('#sv_st') and not any(q.get('stage') for q in 온것), '번호가 모자라면 안 보냄')
    pg.fill('#sv_phone', '010-1111-2222'); pg.click('#sv_go'); pg.wait_for_function("document.body.dataset.저장==='J9'"); 보냄 = [q for q in 온것 if q.get('stage')]; 확인(len(보냄) == 1 and 보냄[0]['stage'] == 'quote' and 보냄[0]['customer']['name'] == '이영희' and '2년' in 보냄[0]['customer']['summary'], '접수고객에 한 번 저장: ' + str(보냄)[:200])
    길 = pg.evaluate("상담.S.결과.길.map(g=>[g.이름,g.총])"); 확인([[g['이름'], g['총']] for g in 보냄[0]['diagnosis']['길']] == 길, '저장한 금액 = 화면 금액')
    몸 = json.dumps(보냄[0], ensure_ascii=False); 확인(not any(x in 몸 for x in ['마진', 'RB', '리베이트', '환수', '도매']), '고객대장으로 가는 내용에 마진·RB 없음')
    # ⑤ 알아듣기 후보 여럿 중 아는 말을 고름
    pg.evaluate("__들.답=[['외 이 기리야','왜 이 길이야']]"); pg.click('#mic'); pg.wait_for_function("(document.body.dataset.뜻||'')==='왜'", timeout=5000)
    # ⑥ 고친 손님은 이 컴퓨터에 남음 · 새 손님 적기 · 지우기
    목록으로(); 확인('고쳐 둠' in pg.inner_text('#s_list'), '고친 손님 표시'); pg.click('#s_new'); pg.click('#fm_go'); 확인('통신사만은' in pg.inner_text('#fm_msg'), '통신사가 없으면 알려 줌')
    pg.fill('.fr[data-i="0"] [data-k=name]', '최민수'); pg.keyboard.press('Space'); 확인(pg.evaluate("__들.시작") == 2, '적는 중에 띄어쓰기를 쳐도 마이크가 안 켜짐'); pg.select_option('.fr[data-i="0"] [data-k=carrier]', 'LG U+'); pg.click('#fm_go'); pg.wait_for_timeout(300); 확인('최민수네' in pg.inner_text('#famchip'), '새 손님으로 시작')
    목록으로(); pg.click('#s_list .cx'); 확인(pg.inner_text('#s_list .cx') == '지울까요?', '한 번 더 물음'); pg.click('#s_list .cx'); pg.wait_for_function("!document.querySelector('#s_list').textContent.includes('최민수')")
    # ⑦ 마이크 시험 — 소리가 들어오는지 · 고른 마이크로 듣기
    pg.click('#cfg'); pg.click('#mc_go'); pg.wait_for_function("document.body.dataset.마이크시험==='소리'", timeout=15000); 확인(pg.locator('#mc_dev option').count() >= 2, '마이크 목록')
    pg.select_option('#mc_dev', index=1); pg.wait_for_timeout(500); 확인(pg.evaluate("localStorage.getItem('참셈_마이크장치')"), '고른 마이크를 기억'); pg.click('#cf_x'); pg.evaluate("__들.답=[['박철수 님']]"); pg.click('#mic'); pg.wait_for_function("document.querySelector('#famchip').textContent.includes('박철수')", timeout=8000); 확인(pg.evaluate("__들.길") == 'audio', '고른 마이크 소리로 알아들음')
    # ⑧ 위 줄이 겹치지 않음 (단가표 기한이 지나 글이 길 때)
    pg.goto(주소.replace('12-18', '12-30') + '&가족=시험&목소리=끔'); pg.wait_for_timeout(500)
    확인(pg.evaluate("document.querySelector('#steps').getBoundingClientRect().right < document.querySelector('#bar').getBoundingClientRect().left") and '기한 지남' in pg.inner_text('#datechip'), '단계 줄과 위 단추가 안 겹침')
    확인(not 오류, '화면 오류: ' + ' / '.join(오류[:3])); b.close()
print('✔ 상담 한곳 — 첫 화면에서 고객대장 연결 · 상담차트와 셀프 문진 손님 한 목록 · 이름을 말해서 열기 · 빈칸 채우기 · 계산 · 처방전 · 고객대장 저장(화면 금액 그대로, 마진·RB 0) · 새 손님 적기 · 마이크 고르기와 소리 시험 (브라우저 · 가짜 고객대장)')
