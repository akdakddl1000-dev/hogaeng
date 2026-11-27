"""베타 시험 (지시 25) — 시험 손님 3명을 상담사 화면에서 처음부터 끝까지 실제로 누릅니다.
⓪ 오늘 단가표(SK·KT 엑셀 파일을 「엑셀 넣기」로 · LG는 사진 대신 손으로 「지난 값과 같음」) → ① 손님 정보 → 진단하기
→ 손님에게 보여주기(손님 화면) → 처방전 → CRM 저장(가짜 CRM 주소로 받음).
python3 tools/베타시험.py  →  docs/베타시험/*.png + docs/베타시험/결과.json + docs/베타시험/README.md
이름·전화번호는 가짜(시험손님·010-0000-000x). 단계마다 떠 있는 경고창(alert) 글은 전부 「막힌 곳」으로 적습니다."""
import json, os, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[sys.argv.index('--밖')+1] if '--밖' in sys.argv else os.path.join(ROOT, 'docs', '베타시험'); os.makedirs(OUT, exist_ok=True)
엑셀 = os.path.join(ROOT, 'tests', '정답지_단가표', '2026-11-27', '엑셀')
def 날짜고정(날):
    return ("(()=>{const 차=new Date('%sT11:00:00').getTime()-Date.now();const D=Date;"
            "function F(...a){ if(!new.target) return new D(D.now()+차).toString(); return a.length?new D(...a):new D(D.now()+차); }"
            "F.prototype=D.prototype;F.now=()=>D.now()+차;F.UTC=D.UTC;F.parse=D.parse;window.Date=F;})();" % 날)
사람 = lambda **o: {**{'이름': '본인', '요금제정가': None, '나이': 40, '선약': False, '월할부금': 0, '할부잔액': 0, '선약경과월': '', '약정개월': 24,
                       '공시지원금': '', '지원금사용일수': '', '약정시작': '', '유예': '없음', '유예금액': '', '유예기존약정시작': '', '월데이터GB': ''}, **o}
손님들 = [
  ('가_보스SK', '보스 SK 회선 (49,000원 · 선택약정 2025-09-05 · 추가지원금 20만 · 할부 남은 78,896)', '시험손님가', '010-0000-0001',
   {'carrier': 'SK', 'bundle': '', 'netOn': '0'},
   [사람(이름='본인', 요금제정가=49000, 선약=True, 약정시작='2025-09-05', 선약누적할인=152623, 추가지원금=200000, 월할부금=7700, 할부잔액=78896, 월데이터GB=5)],
   {'관문 합': 274776}),
  ('나_손님E_LG인터넷', '손님E (LG 플러스플랜115 · 개통 2026-11-20 · LG 인터넷+TV 51,700 · 참쉬운 결합)', '시험손님나', '010-0000-0002',
   {'carrier': 'LG', 'bundle': 'LG_참쉬운', 'netOn': '1', 'netFee': '51700', 'iptv': '1'},
   [사람(이름='손님E', 요금제정가=115000, 약정시작='2026-11-20', 공시지원금=600000, 지원금사용일수=7, 추가지원금=654000, 월데이터GB=1)],
   {}),
  ('다_손님D_KT', '손님D (KT 초이스110 · 개통 2026-11-17 · 할부 남은 928,100 · KT 인터넷+TV 46,200 · 프리미엄 싱글결합)', '시험손님다', '010-0000-0003',
   {'carrier': 'KT', 'bundle': 'KT_프리미엄가족결합', 'netOn': '1', 'netFee': '46200', 'iptv': '1'},
   [사람(이름='손님D', 요금제정가=110000, 약정시작='2026-11-17', 공시지원금=600000, 지원금사용일수=10, 추가지원금=750000, 월할부금=38900, 할부잔액=928100, 월데이터GB=100)],
   {}),
  ('라_모르는칸', '모르는 칸이 남은 손님 (통신사만 SK · 결합·인터넷 모름 · 요금제 정가 모름) — 멈추지 않고 「확인 필요 — 이유」로 끝까지', '시험손님라', '010-0000-0004',
   {'carrier': 'SK', 'bundle': '?', 'netOn': '?'},
   [사람(이름='본인')],
   {'계산 전': True}),
]
개발글 = ['undefined', 'NaN', 'null', 'json', 'JSON', '골든', '_2026-', 'TODO', 'console', 'Error', 'error']
def 개발글찾기(글): return [w for w in 개발글 if w in 글]
결과 = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for 키, 설명, 이름, 전화, 폼, 사람들, 기대 in 손님들:
        cx = b.new_context(viewport={'width': 1366, 'height': 900}, device_scale_factor=1, accept_downloads=True)
        cx.add_init_script(날짜고정('2026-11-27'))
        받은CRM = []
        def CRM(route):
            j = json.loads(route.request.post_data or '{}'); 받은CRM.append(j)
            route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'receipt_id': 'BETA1', 'status': '상담'}))
        cx.route('https://script.google.com/**', CRM)
        pg = cx.new_page(); 오류 = []; 경고창 = []; 새창오류 = []
        pg.on('pageerror', lambda e: 오류.append(str(e)))
        pg.on('dialog', lambda d: (경고창.append(d.message), d.accept()))
        단계 = []
        def 찍기(n, 이름_, 쪽=None, 전체=True):
            경 = os.path.join(OUT, f'{키}_{n}_{이름_}.png'); (쪽 or pg).screenshot(path=경, full_page=전체)
            단계.append({'단계': f'{n} {이름_}', '경고창': list(경고창), '그림': os.path.basename(경)}); 경고창.clear()
            (쪽 or pg).wait_for_timeout(400)   # 전체 캡처 뒤 스크롤이 늦게 돌아옴 — 바로 누르면 클릭이 엉뚱한 곳에 떨어짐(시험 도구 문제)
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html')); pg.wait_for_timeout(600)
        pg.evaluate("localStorage.setItem('참셈_CRM', JSON.stringify({url:'https://script.google.com/macros/s/BETA/exec', token:'tok'}))")
        안내0 = pg.inner_text('#안내줄')
        찍기(0, '처음_단가표없음', 전체=False)
        # ⓪ 보스 보기 → 엑셀 두 개 넣기 (SK 통합 · KT 레드)
        pg.click('#보스보기'); pg.wait_for_timeout(200)
        pg.set_input_files('#엑셀고르기', [os.path.join(엑셀, f) for f in ['BCRM_SK_통합_2026-11-27.xlsx', 'BCRM_KT_레드_2026-11-27.xlsx']]); pg.wait_for_timeout(3000)
        엑셀말 = pg.inner_text('#엑셀결과')
        # LG — 사진 읽기는 AI 키가 필요해 시험에서는 손으로: 직전 확정 표를 「지난 값과 같음」으로 전부 넣음
        pg.evaluate("단가편집시작('LG')"); pg.wait_for_timeout(200)
        n = pg.eval_on_selector_all('#단가편집 tr button.sm', 'bs=>bs.length')
        for i in range(n): pg.evaluate(f'단가줄같음({i})')
        pg.fill('#단가출처', 'LG 베타 시험 (손으로)'); pg.check('#단가대조'); pg.click('#단가저장'); pg.wait_for_timeout(300)
        LG말 = pg.inner_text('#단가저장결과')
        잠김 = pg.evaluate("진단잠금(ISO(new Date())).잠김")
        pg.click('#보스보기'); pg.wait_for_timeout(200)
        찍기(1, '단가표_넣은뒤', 전체=False)
        # ① 손님 정보 — 화면 칸에 직접
        pg.click('nav button[data-t="in"]'); pg.wait_for_timeout(200)
        pg.click('text=새 손님 — 칸 전부 비우기'); pg.wait_for_timeout(200)
        안내1 = pg.inner_text('#안내줄')
        pg.fill('#고객명', 이름); pg.fill('#고객연락처', 전화)
        pg.select_option('#carrier', 폼['carrier']); pg.select_option('#bundle', 폼['bundle']); pg.select_option('#months', '24')
        pg.select_option('#netOn', 폼['netOn'])
        if 폼['netOn'] == '1': pg.fill('#netFee', 폼['netFee']); pg.fill('#iptv', 폼['iptv'])
        pg.evaluate(f"상태.사람=[]; {';'.join('addPerson('+json.dumps(x, ensure_ascii=False)+')' for x in 사람들)}")
        찍기(2, '손님정보')
        # 진단하기 (맨 위 바 — 항상 보이는 버튼)
        pg.evaluate('scrollTo(0,0)'); pg.wait_for_timeout(300); pg.click('button.진단버튼 >> nth=0'); pg.wait_for_timeout(800)
        안내2 = pg.inner_text('#안내줄')
        R = pg.evaluate("(()=>{const R=window.__진단&&window.__진단.R; if(!R) return null; return {관문합:R.관문.합, 기준선:[R.기준선.월,R.기준선.총액], 계산됨:R.계산됨.map(g=>[g.이름,g.총액]), 못함:R.못함.map(g=>[g.이름,(g.막는값||'').replace(/<[^>]+>/g,'').slice(0,80)])}})()")
        rx글 = pg.inner_text('#rx')
        찍기(3, '진단결과')
        # 손님에게 보여주기
        with cx.expect_page() as 새창: pg.click('button:has-text("손님에게 보여주기")')
        sw = 새창.value; sw.on('pageerror', lambda e: 새창오류.append(str(e))); sw.set_viewport_size({'width': 1366, 'height': 900}); sw.wait_for_timeout(1800)
        손님글 = sw.inner_text('body')
        새는말 = [w for w in ['RB', '마진', '리베이트', '도매', '환수', '보스'] if w in 손님글]
        확인칸 = '상담사가 확인해 드릴 부분' in 손님글
        손님그림 = sw.evaluate("[...document.images].some(i=>/한의사_가로/.test(decodeURIComponent(i.src)) && i.naturalWidth>0)")
        찍기(4, '손님화면', 쪽=sw)
        # 처방전
        with cx.expect_page() as 새창2: pg.click('button:has-text("처방전")')
        rxw = 새창2.value; rxw.on('pageerror', lambda e: 새창오류.append(str(e))); rxw.wait_for_timeout(1500)
        처방글 = rxw.inner_text('body')
        처방확인칸 = '상담사가 확인해 드릴 부분' in 처방글 or bool(R)
        처방그림 = rxw.evaluate("[...document.images].some(i=>/한의사_세로/.test(decodeURIComponent(i.src)) && i.naturalWidth>0)")
        처방새는말 = [w for w in ['RB', '마진', '리베이트', '도매', '환수', '보스'] if w in 처방글]
        찍기(5, '처방전', 쪽=rxw)
        # CRM 저장
        pg.click('button:has-text("CRM 저장")'); pg.wait_for_timeout(1200)
        CRM말 = list(경고창)
        찍기(6, 'CRM저장', 전체=False)
        보낸 = [x for x in 받은CRM if x.get('stage') == 'quote']
        결과.append({'손님': 키, '설명': 설명, '단계': 단계, '안내줄': [안내0, 안내1, 안내2], '엑셀': 엑셀말[:500], 'LG': LG말[:300], '진단잠김': 잠김,
                    '엔진': R, '기대': 기대, '진단결과_개발글': 개발글찾기(rx글), '손님화면_새는말': 새는말, '손님화면_개발글': 개발글찾기(손님글),
                    '처방전_새는말': 처방새는말, '처방전_개발글': 개발글찾기(처방글), 'CRM_경고창': CRM말,
                    'CRM_보냄': bool(보낸), 'CRM_내용_새는말': [w for w in ['RB', '마진', '리베이트'] if 보낸 and w in json.dumps(보낸[0], ensure_ascii=False)],
                    '화면오류': 오류 + 새창오류, '그림': [손님그림, 처방그림], '계산전_손님화면_이유': 확인칸 if not R else None, '계산전_처방전_이유': 처방확인칸 if not R else None})
        cx.close()
    b.close()
json.dump(결과, open(os.path.join(OUT, '결과.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for x in 결과:
    print('==', x['손님'], '| 계산전 이유(손님·처방)', x['계산전_손님화면_이유'], x['계산전_처방전_이유'], '| 잠김', x['진단잠김'], '| CRM 보냄', x['CRM_보냄'], x['CRM_경고창'], '| 오류', x['화면오류'][:2])
    print('  새는말 손님/처방/CRM', x['손님화면_새는말'], x['처방전_새는말'], x['CRM_내용_새는말'], '| 개발글 진단/손님/처방', x['진단결과_개발글'], x['손님화면_개발글'], x['처방전_개발글'])
    print('  엑셀', x['엑셀'][:160].replace('\n', ' | ')); print('  LG', x['LG'][:120].replace('\n', ' | '))
    if x['엔진']: print('  관문', x['엔진']['관문합'], '기준선', x['엔진']['기준선'], '\n  계산됨', x['엔진']['계산됨'], '\n  못함', x['엔진']['못함'])
    for s in x['단계']:
        if s['경고창']: print('  경고창', s['단계'], s['경고창'])
