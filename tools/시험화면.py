"""시험 손님 3명을 실제 상담사 화면(참셈.html)에 넣고 진단 → 「손님에게 보여주기」 → 손님 화면 캡처.
python3 tools/시험화면.py   →  docs/시험화면/*.png + docs/시험화면/결과.json
이름·전화번호는 넣지 않습니다. 오늘(11-27) 단가표는 매장이 매일 넣는 값이라, 시험에서는 내장 11-16 표를 「오늘 넣은 표」로 넣습니다 (기기값 숫자는 오늘 단가표가 아님 — 보고에 적음)."""
import json, os, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[sys.argv.index('--밖')+1] if '--밖' in sys.argv else os.path.join(ROOT, 'docs', '시험화면')
os.makedirs(OUT, exist_ok=True)
def 날짜고정(날):
    return ("(()=>{const 차=new Date('%sT11:00:00').getTime()-Date.now();const D=Date;"
            "function F(...a){ if(!new.target) return new D(D.now()+차).toString(); return a.length?new D(...a):new D(D.now()+차); }"
            "F.prototype=D.prototype;F.now=()=>D.now()+차;F.UTC=D.UTC;F.parse=D.parse;window.Date=F;})();" % 날)
# 오늘 단가표 넣기 흉내 — 내장 표를 취득일만 오늘로 (localStorage 참셈_단가표). 시험 전용 표시를 메모에 남김
오늘표 = """(()=>{const d={};Object.keys(단가표들).forEach(k=>{const t=JSON.parse(JSON.stringify(단가표들[k]));
  t.취득일='2026-11-27';t.값.기준일='2026-11-27';t.메모='시험 전용 — 11-16 내장 표 숫자를 11-27로 넣음';d[k.replace('2026-11-16','2026-11-27')]=t;});
  localStorage.setItem('참셈_단가표',JSON.stringify(d));})()"""
사람 = lambda **o: {**{'이름': '본인', '요금제정가': None, '나이': 40, '선약': False, '월할부금': 0, '할부잔액': 0, '선약경과월': '', '약정개월': 24,
                       '공시지원금': '', '지원금사용일수': '', '약정시작': '', '유예': '없음', '유예금액': '', '유예기존약정시작': '', '월데이터GB': ''}, **o}
손님들 = [
  ('가_보스SK', '가) 보스 SK 회선 — 49,000원 · 선택약정 2025-09-05~2027-09-05 · 추가지원금 20만 · 와이드8 할부 남은 78,896',
   {'carrier': 'SK', 'bundle': '', 'netOn': '0'},
   [사람(이름='본인', 요금제정가=49000, 선약=True, 약정시작='2025-09-05', 선약누적할인=152623, 추가지원금=200000, 월할부금=7700, 할부잔액=78896, 월데이터GB=5)],
   {'관문 합': 274776}),
  ('나_손님E_LG인터넷', '나) 손님E (정답지) — LG 플러스플랜115 · 공통지원금 60만 + 추가 65.4만 개통(2026-11-20) · LG 인터넷+TV 51,700(참쉬운 할인 전) · 참쉬운 결합 · 월 1GB',
   {'carrier': 'LG', 'bundle': 'LG_참쉬운', 'netOn': '1', 'netFee': '51700', 'iptv': '1'},
   [사람(이름='손님E', 요금제정가=115000, 약정시작='2026-11-20', 공시지원금=600000, 지원금사용일수=7, 추가지원금=654000, 월데이터GB=1)],
   {}),
  ('다_손님D_KT', '다) 손님D (정답지) — KT 초이스110 · 공통 60만 + 추가 75만 개통(2026-11-17) · 할부 월 38,900 남은 928,100 · KT 인터넷+TV 46,200 · 프리미엄 싱글결합',
   {'carrier': 'KT', 'bundle': 'KT_프리미엄가족결합', 'netOn': '1', 'netFee': '46200', 'iptv': '1'},
   [사람(이름='손님D', 요금제정가=110000, 약정시작='2026-11-17', 공시지원금=600000, 지원금사용일수=10, 추가지원금=750000, 월할부금=38900, 할부잔액=928100, 월데이터GB=100)],
   {}),
]
결과 = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for 키, 설명, 폼, 사람들, 기대 in 손님들:
        cx = b.new_context(viewport={'width': 1366, 'height': 900}, device_scale_factor=1); cx.add_init_script(날짜고정('2026-11-27'))
        cx.add_init_script("window.브리핑목소리={말하기(){return new Promise(r=>setTimeout(r,10))},멈춤(){}};")   # 캡처 때는 소리 안 냄
        pg = cx.new_page(); 오류 = []; pg.on('pageerror', lambda e: 오류.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html')); pg.wait_for_timeout(300)
        pg.evaluate(오늘표); pg.reload(); pg.wait_for_timeout(500)
        js = f"""(()=>{{ $('carrier').value={json.dumps(폼['carrier'])}; 폼다시그리기(false); $('bundle').value={json.dumps(폼['bundle'])};
          $('netOn').value={json.dumps(폼['netOn'])}; $('netFee').value={json.dumps(폼.get('netFee',''))}; $('iptv').value={json.dumps(폼.get('iptv','0'))};
          $('months').value='24'; 상태.추가=[]; drawExtras(); 상태.사람=[]; {';'.join('addPerson('+json.dumps(x, ensure_ascii=False)+')' for x in 사람들)};
          $('want').value=''; 폼다시그리기(true); run(); }})()"""
        pg.evaluate(js); pg.wait_for_timeout(500)
        R = pg.evaluate("(()=>{const R=window.__진단&&window.__진단.R; if(!R) return null; return {관문합:R.관문.합, 관문:R.관문.항목.map(x=>[x.이름,x.금액,x.등급||'']), 미확보:R.관문.미확보, 기준선:[R.기준선.월,R.기준선.총액], 계산됨:R.계산됨.map(g=>[g.이름,g.총액,g.월,g.초기지출]), 못함:R.못함.map(g=>[g.이름,(g.막는값||'').replace(/<[^>]+>/g,'').slice(0,90)])}})()")
        잠김 = pg.evaluate("진단잠금(ISO(new Date())).잠김")
        pg.click('#보스보기'); pg.wait_for_timeout(200)
        pg.screenshot(path=os.path.join(OUT, f'{키}_0_상담사_보스보기.png'), full_page=False)
        with cx.expect_page() as 새창: pg.evaluate('손님화면열기()')
        sw = 새창.value; sw.set_viewport_size({'width': 1366, 'height': 900}); sw.wait_for_timeout(1800)
        sw.screenshot(path=os.path.join(OUT, f'{키}_1_손님화면.png'), full_page=True)
        글 = sw.inner_text('body')
        새는말 = [w for w in ['RB', '마진', '리베이트', '도매', '환수', '보스'] if w in 글]
        예상딱지 = sw.evaluate("document.querySelectorAll('.예상').length")
        예상빠짐 = sw.evaluate("관문예상() ? [...document.querySelectorAll('#대표칸 .길')].filter(c=>{const r=[...c.querySelectorAll('.숫자줄')].find(x=>/처음 드는 돈/.test(x.textContent)); return r && !/^0원$/.test(r.querySelector('.숫자').textContent.trim()) && !r.querySelector('.예상');}).length : 0")
        # 펼치기 + 숫자 누르기
        sw.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)"); sw.wait_for_timeout(400)
        btn = sw.query_selector('#대표칸 button.숫자')
        if btn: btn.click(); sw.wait_for_timeout(500)
        sw.screenshot(path=os.path.join(OUT, f'{키}_2_펼침_계산식.png'), full_page=True)
        식창 = sw.inner_text('#식창') if btn else ''
        sw.screenshot(path=os.path.join(OUT, f'{키}_3_계산식창.png'), full_page=False)
        sw.evaluate('식닫기()'); sw.wait_for_timeout(450)
        sw.fill('#견월', '65000'); sw.fill('#견처음', '0'); sw.click('form.견적 button'); sw.wait_for_timeout(300)
        견 = sw.inner_text('#견적결과')
        # 브리핑 6장면 (지시 23) — 장면마다 캡처 · 읽기 전 숫자 검사 결과
        with cx.expect_page() as 새창3: pg.evaluate('브리핑열기()')
        bw = 새창3.value; bw.set_viewport_size({'width': 1280, 'height': 800}); bw.wait_for_timeout(1500); bw.evaluate('멈춤()')
        장면수 = bw.evaluate('대본.장면.length'); 브리핑 = {'검사': bw.evaluate('window.__브리핑검사'), '장면': []}
        for k in range(장면수):
            bw.evaluate(f'보이기({k})'); bw.wait_for_timeout(900)
            bw.screenshot(path=os.path.join(OUT, f'{키}_브리핑_{k+1}.jpg'), type='jpeg', quality=78)
            브리핑['장면'].append(bw.evaluate('[window.__브리핑.틀, window.__브리핑.글, window.__브리핑.그림으로]'))
        브글 = bw.inner_text('body'); 브리핑['새는말'] = [w for w in ['RB', '마진', '리베이트', '도매', '환수'] if w in 브글]
        결과.append({'손님': 키, '설명': 설명, '브리핑': 브리핑, '잠김': 잠김, '엔진': R, '기대': 기대, '손님화면_새는말': 새는말, '예상딱지': 예상딱지, '예상빠짐': 예상빠짐, '화면오류': 오류,
                    '계산식창': 식창[:400], '이 길은요(월 65,000·처음 0)': 견[:300]})
        cx.close()
    b.close()
json.dump(결과, open(os.path.join(OUT, '결과.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for x in 결과:
    print('==', x['손님'], '잠김', x['잠김'], '새는말', x['손님화면_새는말'], '오류', x['화면오류'][:2])
    if x['엔진']: print('  관문', x['엔진']['관문합'], x['엔진']['관문'], '\n  기준선', x['엔진']['기준선'], '\n  계산됨', x['엔진']['계산됨'][:8], '\n  못함', x['엔진']['못함'])
    print('  브리핑 검사', x['브리핑']['검사'], '새는말', x['브리핑']['새는말']); [print('   ', i+1, t, '|', g[:90], '| 그림' if p else '') for i, (t, g, p) in enumerate(x['브리핑']['장면'])]
    print('  식창', x['계산식창'][:200].replace('\n',' | ')); print('  견적', x['이 길은요(월 65,000·처음 0)'][:200].replace('\n',' | '))
