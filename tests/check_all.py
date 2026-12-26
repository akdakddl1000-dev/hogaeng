#!/usr/bin/env python3
"""호갱약방 전체 검사 — 창고 · 골든 15 · 실물 정답지.

사용: python3 tests/check_all.py
골든 15는 브라우저(크롬 + playwright)가 있어야 돌아갑니다. 없으면 건너뛰고 그렇게 알립니다.
"""
import json, os, subprocess, sys, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
실패 = []


def 제목(t):
    print(f'\n━━ {t} ━━')


# 브라우저의 「오늘」을 바꿉니다 — 단가표 7일 잠금 때문에, 내장 단가표(11-16) 기한 안의 날로 화면을 엽니다
def 날짜고정(날):
    return ("(()=>{const 차=new Date('%sT11:00:00').getTime()-Date.now();const D=Date;"
            "function F(...a){ if(!new.target) return new D(D.now()+차).toString(); return a.length?new D(...a):new D(D.now()+차); }"
            "F.prototype=D.prototype;F.now=()=>D.now()+차;F.UTC=D.UTC;F.parse=D.parse;window.Date=F;})();" % 날)


# 1. 창고 검사
제목('1. 창고 검사')
r = subprocess.run([sys.executable, '-I', '검사.py'], cwd=os.path.join(ROOT, 'chamsem', '창고'),
                   capture_output=True, text=True)
끝 = [l for l in r.stdout.strip().splitlines() if l.strip()][-2:]
print('\n'.join(끝))
if r.returncode != 0 or '전부 통과' not in r.stdout:
    실패.append('창고 검사')

# 1-2. 요금제.js가 원본(carriers.json · mvno.json)과 같은지
제목('1-2. 요금제 데이터 동기화')
r = subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'tools', 'build_data.py'), '--check'], capture_output=True, text=True)
print(r.stdout.strip())
if r.returncode != 0:
    실패.append('데이터 동기화 (요금제.js · 중고.js)')
# 매장 취급 알뜰 (블랙문 11-27 · 사진 7장 → TSV → 창고·참셈 데이터·불일치 목록)
r = subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'tools', 'build_알뜰.py'), '--check'], capture_output=True, text=True)
try:
    o = json.loads(r.stdout); 수 = o['요금제수']
    print(f"알뜰매장: 요금제 {수['전체']} (일반 {수['일반']} · 선불 {수['선불']}) · 요약본↔정책서 불일치 {o['불일치칸']}칸" + (" — 만든 파일이 원본과 다름: " + ', '.join(o['다른']) if o['다른'] else " · 원본과 일치"))
    if o['다른'] or 수['전체'] != 178: 실패.append('알뜰매장 동기화 (python3 tools/build_알뜰.py)')
except Exception:
    print(r.stdout[-300:], r.stderr[-300:]); 실패.append('알뜰매장 동기화')

# 2. 골든 15 — node(엔진만) + 브라우저(손님이 보는 화면)
제목('2-1. 골든 15 — 엔진 (node)')
r = subprocess.run(['node', '-e', "const c=require('./chamsem/load.js')();const T=c.run('골든실행()');"
                    "console.log(JSON.stringify({통과:T.filter(x=>x.판정==='통과').length,틀림:T.filter(x=>x.판정==='틀림').length}))"],
                   cwd=ROOT, capture_output=True, text=True)
try:
    g = json.loads(r.stdout); print(f"통과 {g['통과']} · 틀림 {g['틀림']}")
    if g['틀림'] or g['통과'] < 14: 실패.append('골든 15 (node)')
except Exception:
    print(r.stderr[-500:]); 실패.append('골든 15 (node)')

제목('2-2. 골든 15 — 화면 (브라우저)')
try:
    from playwright.sync_api import sync_playwright
    크롬 = next((p for p in ['/usr/bin/google-chrome', '/usr/bin/chromium',
                             r'C:\Program Files\Google\Chrome\Application\chrome.exe',
                             '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'] if os.path.exists(p)), None)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=크롬) if 크롬 else p.chromium.launch()
        pg = b.new_page(); 오류 = []
        pg.on('pageerror', lambda e: 오류.append(str(e)))
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/'))
        pg.wait_for_timeout(1500)
        g = pg.evaluate('(()=>{const g=window.__골든||{};return {통과:g.통과,필요:g.필요,틀림:g.틀림}})()')
        b.close()
    print(f"통과 {g['통과']} · 확인필요 {g['필요']} · 틀림 {g['틀림']} · 화면 오류 {len(오류)}")
    if g['틀림'] or 오류 or (g['통과'] or 0) < 14:
        실패.append('골든 15 (화면)')
except ImportError:
    print('건너뜀 — playwright가 없습니다 (pip install playwright && playwright install chromium)')

# 3. 실물 정답지 — 가입안내서 계산(rules.py · calc.py)
제목('3. 실물 정답지')
sys.path.insert(0, os.path.join(ROOT, 'skill_1124'))
import rules, calc  # noqa: E402

for f in sorted(glob.glob(os.path.join(ROOT, '정답지', '*.json'))):
    d = json.load(open(f, encoding='utf-8'))
    if d.get('종류') == '위약금':      # 위약금 실물 (T world 화면) — 엔진 관문()이 원 단위까지 같은지
        js = ("const c=require('./chamsem/load.js')();c.run('기준일=" + json.dumps(d['기준일']) + "');c.ctx.__in=" + json.dumps(d['입력'], ensure_ascii=False) +
              ";const g=c.run('관문(__in,true)');const o={};g.항목.forEach(x=>o[x.이름.replace(/^\\S+ \\S+ /,'')]=x.금액);o['관문 합']=g.합;console.log(JSON.stringify(o))")
        rr = subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True)
        try: 나온 = json.loads(rr.stdout)
        except Exception: 나온 = {}; print(rr.stderr[-400:])
        print(f"· {os.path.basename(f)}")
        for 이름, 기대 in d['기대'].items():
            ok = 나온.get(이름) == 기대
            print(f"   {'✔' if ok else '✘'} {이름}: {나온.get(이름)} (기대 {기대})")
            if not ok: 실패.append(f'{os.path.basename(f)} {이름}')
        continue
    if d.get('종류') == '가입안내서묶음':   # 손님A~F 안내서 — 같은 선택을 엔진 규칙으로 다시 셈 (tools/정답지/가입안내서대조.js)
        rr = subprocess.run(['node', 'tools/정답지/가입안내서대조.js', '--check'], cwd=ROOT, capture_output=True, text=True)
        try: o = json.loads(rr.stdout)
        except Exception: o = {'같': False, '회선합': [], '어긋남': []}; print(rr.stderr[-400:])
        print(f"· {os.path.basename(f)}")
        print(f"   {'✔' if o['같'] else '✘'} docs/정답지_6명_대조.md 가 계산과 같음")
        if not o['같']: 실패.append('정답지 6명 대조 문서 (node tools/정답지/가입안내서대조.js 로 다시 만듦)')
        휴 = [x for x in o['회선합'] if x['엔진'] is not None]
        print(f"   ⚠ 휴대폰 회선 {len(휴)}개 중 {sum(abs(x['차']) < 10000 for x in 휴)}개가 2년 총액 1만 원 안 — 어긋남 {len(o['어긋남'])}칸은 보스 확인 (안내서가 틀렸을 수도 있음)")
        for a in o['어긋남']: print('      · ' + a)
        continue
    if d.get('종류') == '가족설계':   # 실제 가족 설계 — tools/정답지/가족설계대조.js (아래 검사 목록에서 따로 돎)
        rr = subprocess.run(['node', 'tools/정답지/가족설계대조.js', '--검사'], cwd=ROOT, capture_output=True, text=True)
        print(f"· {os.path.basename(f)}"); print('   ' + (rr.stdout.strip().split('\n')[-1] if rr.stdout.strip() else rr.stderr[-300:]))
        if rr.returncode: 실패.append(os.path.basename(f) + ' (node tools/정답지/가족설계대조.js --쓰기)')
        continue
    i, e = d['입력'], d['기대']
    결과 = []
    통신사 = {'LG': 'LG', 'KT': 'KT', 'SK': 'SKT', 'SKT': 'SKT'}[i['이동']]
    지원 = 'subsidy' if i['개통방식'] == '공통지원금' else 'selfpay'
    r = rules.compute(통신사, i['유형'], i['개통일'], 지원)
    결과.append(('하향 가능일', r['plan_from'].isoformat(), e['하향가능일']))
    결과.append(('회선 유지 끝', r['line_until'].isoformat(), e['회선유지끝']))
    be = calc.breakeven(i['요금제정가'], i['하향요금'], e['공통지원금'])
    결과.append(('손익분기', abs(be['diff_sel_minus_sub']), e['손익분기_공통지원금유리']))
    총2 = i['요금제정가'] * 6 + i['하향요금'] * 18
    결과.append(('2년 총액', 총2, e['2년총액']))
    if d.get('실제_도매RB'):
        # 매장지원금 = 기본 제안값 (RB − 122,093 만 원 내림 · 2026-11-27 보스 2차 정정) — 엔진 함수 그대로
        제안 = int(subprocess.run(['node', '-e', "const c=require('./chamsem/load.js')();console.log(c.run('매장지원금_제안(" + str(d['실제_도매RB']) + ", 마진설정())'))"],
                                 cwd=ROOT, capture_output=True, text=True).stdout.strip())
        기기값 = max(0, e['출고가'] - e['공통지원금'] - 제안)
        결과.append(('기기값 (실제 RB)', 기기값, e['출고가'] - e['공통지원금'] - e['추가지원금']))
    if d.get('참셈'):
        q = d['참셈']
        js = ("const c=require('./chamsem/load.js')();c.ctx.__in=" + json.dumps(q['입력'], ensure_ascii=False) +
              ";c.run('기준일=" + json.dumps(q['기준일']) + "');const R=c.run('갈래들(__in)');const x=R.계산됨.find(g=>g.이름===" + json.dumps(q['갈래'], ensure_ascii=False) + ");"
              "console.log(JSON.stringify(x?[x.유지.하향가능일,x.하향?x.하향.이름:null,x.근거.하향?x.근거.하향.개월:null,x.기기.기기값,x.총액-x.초기지출]:null))")
        rr = subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True)
        try: 엔진 = json.loads(rr.stdout)
        except Exception: 엔진 = None; print(rr.stderr[-400:])
        k = q['기대']
        for 이름, i, 기대값 in [('참셈 하향 가능일', 0, k['하향가능일']), ('참셈 하향 요금제', 1, k['하향요금제']),
                              ('참셈 고가 개월', 2, k['고개월']), ('참셈 기기값', 3, k['기기값']), ('참셈 2년 총액', 4, k['2년총액'])]:
            결과.append((이름, 엔진[i] if 엔진 else None, 기대값))
    print(f"· {os.path.basename(f)}")
    for 이름, 나온, 기대 in 결과:
        ok = 나온 == 기대
        print(f"   {'✔' if ok else '✘'} {이름}: {나온} (기대 {기대})")
        if not ok:
            실패.append(f'{os.path.basename(f)} {이름}')

# 4. 교차검사 — 유심만 이동: 엔진이 고른 요금제 = 원본 요금표에서 파이썬으로 따로 고른 것
제목('4. 교차검사 — 유심만 이동 요금제 고르기')
C = json.load(open(os.path.join(ROOT, 'data', 'carriers.json'), encoding='utf-8'))
M = json.load(open(os.path.join(ROOT, 'skill_1124', 'mvno.json'), encoding='utf-8'))
def 파이썬고르기(대상, gb, 개월=24):
    if 대상 == '알뜰':
        후 = []
        for p in M['plans']:
            if p.get('gb') is None or p['gb'] < gb: continue
            n = min(p.get('promo_months') or 0, 개월)
            후.append((round(((p.get('promo_fee') or 0) * n + p['fee'] * (개월 - n)) / 개월), p['fee'], 0, p['name']))
    else:
        후 = [(p['fee'] - (p.get('sel25') or 0), p['fee'], 0 if p.get('net') == '5G' else 1, p['name']) for p in C['plans'][대상.lower()]
             if p.get('fee') and p.get('group') and '성인' in p['group'] and (p.get('unlimited') or (p.get('gb') is not None and p['gb'] >= gb))]
    return min(후)[-1] if 후 else None
경우 = [(지금, gb) for 지금 in ('SK', 'KT', 'LG', '알뜰') for gb in (0.5, 3, 7, 10, 15, 40, 100, 200)]
js = ("const c=require('./chamsem/load.js')();const out=[];for(const [지금,gb] of " + json.dumps(경우, ensure_ascii=False) + "){"
      "c.ctx.__in={통신사:지금,결합:null,기간:24,추가할인:[],유선:{있음:false,속도:500,요금:0,iptv:0},개통방식:'공통지원금',할부개월:'24',"
      "사람:[{이름:'본인',요금제정가:69000,나이:40,선약:false,월할부금:0,할부잔액:0,약정개월:24,유예:'없음',월데이터GB:gb}]};"
      "const R=c.run('갈래들(__in)');for(const x of [...R.계산됨,...R.못함]) if(x.이름.startsWith('유심만 이동') && !x.이름.includes('(매장')) out.push([지금,gb,x.이름,x.요금제?x.요금제[0].요금제:null]);}"
      "console.log(JSON.stringify(out))")
r = subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True)
try:
    결과 = json.loads(r.stdout); 틀림 = 0
    for 지금, gb, 이름, 고른 in 결과:
        대상 = 이름.split('→ ')[1].replace('알뜰폰', '알뜰')
        기대 = 파이썬고르기(대상, gb)
        if 고른 != 기대:
            틀림 += 1; print(f'   ✘ {지금}→{대상} {gb}GB: 엔진 {고른} / 파이썬 {기대}')
    print(f'{len(결과)}건 중 틀림 {틀림}')
    if 틀림 or not 결과: 실패.append('유심만 이동 교차검사')
except Exception:
    print(r.stderr[-800:]); 실패.append('유심만 이동 교차검사')

# 5. 교차검사 — 날짜 규칙: 엔진 유지기간() = skill_1124/rules.py compute()
제목('5. 교차검사 — 하향일 · 회선 유지 (엔진 vs rules.py)')
from datetime import date as _d, timedelta as _td
날들 = set()
t = _d(2025, 1, 1)
while t <= _d(2028, 12, 31):
    날들.add(t); t += _td(days=5)
for y in range(2025, 2029):
    for m in range(1, 13):
        첫 = _d(y, m, 1); 날들.update([첫, 첫 - _td(days=1), 첫 - _td(days=2)])
날들.update([_d(2028, 2, 28), _d(2028, 2, 29), _d(2027, 2, 28), _d(2026, 11, 26), _d(2026, 8, 31), _d(2026, 12, 31)])
날들 = sorted(x.isoformat() for x in 날들)
경우 = [(c, u, d, s) for c in ('SKT', 'KT', 'LG') for u in ('신규', 'MNP', '기변', '유심') for s in ('subsidy', 'selfpay') for d in 날들]
js = ("const c=require('./chamsem/load.js')();let t='';process.stdin.on('data',d=>t+=d).on('end',()=>{"
      "const 경우=JSON.parse(t);console.log(JSON.stringify(경우.map(a=>{c.ctx.__a=a;const x=c.run('유지기간(...__a)');"
      "return [x.하향가능일,x.회선유지끝,x.기기변경가능끝,x.하향까지일수,x.하향규칙,x.회선제목,x.환수기준일]})))})")
r = subprocess.run(['node', '-e', js], cwd=ROOT, input=json.dumps(경우, ensure_ascii=False), capture_output=True, text=True)
try:
    엔진 = json.loads(r.stdout); 틀림 = 0
    for (c, u, d, s), e in zip(경우, 엔진):
        p = rules.compute(c, u, d, s)
        기대 = [p['plan_from'].isoformat(), p['line_until'].isoformat(), p['device_change_until'].isoformat(),
               p['plan_days_after'], p['plan_rule'], p['line_title'], p['dealer_from'].isoformat()]
        if e != 기대:
            틀림 += 1
            if 틀림 <= 5: print(f'   ✘ {c} {u} {d} {s}: 엔진 {e} / rules.py {기대}')
    print(f'{len(경우)}건 중 틀림 {틀림}')
    if 틀림 or len(엔진) != len(경우): 실패.append('날짜 규칙 교차검사')
except Exception:
    print(r.stderr[-800:]); 실패.append('날짜 규칙 교차검사')

# 6. 손님 화면에 마진·RB가 새지 않는지 (2026-11-26 보스 결정) — 브라우저로 화면 글자 전부 읽기
제목('6. 손님 화면 — 마진·RB 비공개')
try:
    from playwright.sync_api import sync_playwright
    크롬 = next((p for p in ['/usr/bin/google-chrome', '/usr/bin/chromium',
                             r'C:\Program Files\Google\Chrome\Application\chrome.exe',
                             '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'] if os.path.exists(p)), None)
    준비 = """(()=>{ $('carrier').value='알뜰'; 폼다시그리기(false); $('bundle').value=''; $('netOn').value='0'; 상태.추가=[]; drawExtras();
      상태.사람=[]; addPerson({이름:'손님',요금제정가:115000,나이:30,선약:false,월할부금:0,할부잔액:0,선약경과월:'',약정개월:24,공시지원금:'',
      지원금사용일수:'',약정시작:'',유예:'없음',유예금액:'',유예기존약정시작:'',월데이터GB:10});
      $('want').value='갤럭시 S26'; 폼다시그리기(true); $('wantPath').value='공통지원금'; $('wantMonths').value='24';
      $('mnp_SK').value='600000'; $('mnp_KT').value='600000'; $('mnp_LG').value='600000'; run();
      const R=갈래들(읽기()); return R.계산됨.filter(x=>x.기기).map(x=>x.기기.RB.toLocaleString('ko-KR')); })()"""
    import re as _re
    # 숫자만으로는 판단하지 않습니다 (RB와 같은 금액이 총액·중고시세에 우연히 나올 수 있음).
    # ①보스 전용 칸이 실제로 화면에 보이는 개수 ②RB·마진 금액 표시 글자
    금지 = [r'RB', r'사은품 여력', r'마진\s*[\d,]+\s*원', r'남는 돈']
    보이는보스칸 = "[...document.querySelectorAll('.bossonly')].filter(e=>e.offsetParent!==null||e.getClientRects().length).length"
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=크롬) if 크롬 else p.chromium.launch()
        cx = b.new_context(); cx.add_init_script(날짜고정('2026-11-20'))
        pg = cx.new_page()
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); pg.wait_for_timeout(800)
        RB들 = pg.evaluate(준비)
        보인것 = {}
        # 고객 화면 · 처방전 — 상담사 화면이 넘긴 데이터로 그린 글자 전부
        with cx.expect_page() as 새창: pg.evaluate('고객화면열기()')
        고 = 새창.value; 고.wait_for_timeout(700); 고.click('.건너뛰기') if 고.query_selector('.건너뛰기') else None; 고.wait_for_timeout(400)
        with cx.expect_page() as 새창: pg.evaluate('처방전열기()')
        처 = 새창.value; 처.wait_for_timeout(900)
        보인것['고객화면'] = (고.inner_text('body'), 0)
        보인것['처방전'] = (처.inner_text('body'), 0)
        for 옵 in 처.eval_on_selector_all('#갈래고르기 option', 'os=>os.map(o=>o.value)'):
            처.select_option('#갈래고르기', 옵); 보인것['처방전 ' + (옵 or '지금 그대로')] = (처.inner_text('body'), 0)
        for 탭 in ['price', 'rx', 'why', 'cal']:
            pg.evaluate(f"탭열기('{탭}')"); pg.wait_for_timeout(200)
            보인것[탭] = (pg.inner_text('body'), pg.evaluate(보이는보스칸))
        새는것 = sorted({(탭, w) for 탭, (t, n) in 보인것.items() for w in 금지 if _re.search(w, t)} |
                       {(탭, f'보스 칸 {n}개 보임') for 탭, (t, n) in 보인것.items() if n} |
                       # 손님이 보는 두 화면은 더 엄하게: 마진·도매 글자 · 이 손님 RB 금액 그대로도 안 됨
                       {(탭, w) for 탭, (t, _) in 보인것.items() if 탭.startswith(('고객', '처방'))
                        for w in ['마진', '도매', '리베이트'] if w in t})
        # (RB 금액 숫자는 화면 글자로 찾지 않습니다 — 총액과 우연히 같을 수 있음. 넘기는 데이터 자체를 12번에서 검사)
        엔진불러옴 = [x for pgx in (고, 처) for x in pgx.eval_on_selector_all('script[src]', 'ss=>ss.map(s=>s.getAttribute("src"))')
                     if not x.endswith('고객받기.js')]
        if 엔진불러옴: 새는것.append(('고객화면·처방전', f'고객받기.js 말고 다른 파일을 불러옴 {엔진불러옴}'))
        pg.click('#보스보기'); 보스 = ''
        for 탭 in ['rx', 'why']:
            pg.evaluate(f"탭열기('{탭}')"); pg.wait_for_timeout(200); 보스 += pg.inner_text('body')
        b.close()
    print(f'읽은 화면 {len(보인것)}개 (상담사 탭 4 · 고객 화면 · 처방전 갈래별)')
    print('보스 보기 꺼짐: ' + ('새는 곳 없음' if not 새는것 else '✘ ' + str(새는것)))
    보임 = bool(RB들) and any(x in 보스 for x in RB들)
    print(f'번호이동 갈래 RB {RB들}')
    print('보스 보기 켜짐: ' + ('RB 보임' if 보임 else '✘ RB가 안 보임'))
    if 새는것 or not 보임: 실패.append('마진·RB 비공개')
except ImportError:
    print('건너뜀 — playwright 없음')

# 7. 9-05 결합 정정이 엔진에 반영됐는지 — 기대값은 창고/값/결합할인표/2026-09-05_3사결합.json 원문에서 읽음
제목('7. 9-05 결합 정정 반영')
V = json.load(open(os.path.join(ROOT, 'chamsem', '창고', '값', '결합할인표', '2026-09-05_3사결합.json'), encoding='utf-8'))['값']
투 = V['LG_투게더']; 참 = V['LG_참쉬운']; 총 = V['KT_총액결합']
사 = lambda 이름, 정가, 선약=True: {'이름': 이름, '요금제정가': 정가, '나이': 40, '선약': 선약, '월할부금': 0, '할부잔액': 0, '유예': '없음'}
경우 = {
  '투게더 95,000은 결합 제외 → 3인 인당': ({'통신사': 'LG', '결합': 'LG_투게더', '사람': [사('a', 130000), 사('b', 130000), 사('c', 95000), 사('d', 85000)]},
                                  "R.사람별.map(x=>(x.할인.find(d=>d.이름.startsWith('투게더'))||{금액:0}).금액)", [투['인당_회선수별']['3']] * 2 + [0, 투['인당_회선수별']['3']]),
  '참쉬운 구간은 선약 25% 뺀 금액으로': ({'통신사': 'LG', '결합': 'LG_참쉬운', '사람': [사('a', 115000), 사('b', 88000)]},
                                  "R.사람별.map(x=>(x.할인.find(d=>d.이름.startsWith('참쉬운'))||{금액:0}).금액)", [참['표_회선수x요금구간']['2'][1], 참['표_회선수x요금구간']['2'][0]]),
  'KT 총액 22,000~64,900 구간 모바일 0 · 인터넷 상급': ({'통신사': 'KT', '결합': 'KT_총액결합', '인터넷급': '상급', '사람': [사('a', 50000)],
                                  '유선': {'있음': True, '속도': 500, '요금': 33000, 'iptv': 0}},
                                  "[R.사람별[0].할인.filter(d=>d.이름.startsWith('총액결합')).length, R.인터넷할인, R.미확보.filter(m=>m.includes('null')).length]",
                                  [0, [r for r in 총['인터넷할인_구간'] if 50000 >= r['하한']][0]['상급'], 0]),
}
for 이름, (입력, 식, 기대) in 경우.items():
    입력 = {'기간': 24, '추가할인': [], '유선': {'있음': False, '속도': 500, '요금': 0, 'iptv': 0}, **입력}
    js = ("const c=require('./chamsem/load.js')();c.ctx.__in=" + json.dumps(입력, ensure_ascii=False) +
          ";const R=c.run('결합계산(__in)');c.ctx.R=R;console.log(JSON.stringify(c.run(" + json.dumps(식, ensure_ascii=False) + ")))")
    r = subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True)
    try: 나온 = json.loads(r.stdout)
    except Exception: 나온 = r.stderr[-300:]
    ok = 나온 == 기대
    print(f"   {'✔' if ok else '✘'} {이름}: {나온} (기대 {기대})")
    if not ok: 실패.append('9-05 ' + 이름)

# 8. 교차검사 — 지금 폰 중고값: 엔진 중고가() = 파이썬이 시세표에서 직접 찾은 값
제목('8. 교차검사 — 지금 폰 중고값 (엔진 vs 시세표)')
G = json.load(open(os.path.join(ROOT, 'chamsem', '창고', '값', '중고매입시세.json'), encoding='utf-8'))['값']
열 = {'아이폰': {'A-': 0, 'B+': 1, 'B': 3, '액파': 4}, '삼성': {'A-': 0, 'B+': 1, 'B': 2, '액파': 4}, '폴더블': {'A-': 0, 'B+': 1, 'B': 2, '액파': None}}
기대들 = []
for n, 용량 in G['아이폰']['표'].items():
    for g, 줄 in 용량.items(): 기대들.append((f'{n} {g}', '아이폰', 줄))
for 계 in ('삼성', '폴더블'):
    for n, x in G[계]['표'].items(): 기대들.append((n, 계, x['등급별']))
경우 = [(이름, 상태) for 이름, _, _ in 기대들 for 상태 in ('A-', 'B+', 'B', '액파')]
js = ("const c=require('./chamsem/load.js')();let t='';process.stdin.on('data',d=>t+=d).on('end',()=>{"
      "console.log(JSON.stringify(JSON.parse(t).map(a=>{c.ctx.__a=a;const r=c.run('중고가(...__a)');return r?r.원:null})))})")
r = subprocess.run(['node', '-e', js], cwd=ROOT, input=json.dumps(경우, ensure_ascii=False), capture_output=True, text=True)
try:
    엔진 = json.loads(r.stdout); 틀림 = 0; i = 0
    for 이름, 계, 줄 in 기대들:
        for 상태 in ('A-', 'B+', 'B', '액파'):
            k = 열[계][상태]; v = None if k is None or k >= len(줄) or 줄[k] is None else round(줄[k] * G['만원단위'])
            if 엔진[i] != v:
                틀림 += 1
                if 틀림 <= 5: print(f'   ✘ {이름} {상태}: 엔진 {엔진[i]} / 시세표 {v}')
            i += 1
    print(f'{len(경우)}건 중 틀림 {틀림} (기종 {len(기대들)}개 × 상태 4)')
    if 틀림: 실패.append('중고값 교차검사')
except Exception:
    print(r.stderr[-600:]); 실패.append('중고값 교차검사')

# 9. 할부·달마다 계산 — 기대값은 손계산·검산된 문서 값
제목('9. 할부 · 25개월차 · 36개월')
사람 = {'이름': '손님', '요금제정가': 115000, '나이': 30, '선약': False, '월할부금': 0, '할부잔액': 0, '약정개월': 24, '유예': '없음', '월데이터GB': 10}
기본 = {'통신사': '알뜰', '결합': None, '추가할인': [], '유선': {'있음': False, '속도': 500, '요금': 0, 'iptv': 0}, '기종': '갤럭시 S26',
        '구간': None, '채널': 'SK-T2', '개통방식': '공통지원금', '할부개월': '24', '켜진정책': [], '사람': [사람]}
가족사람 = lambda 이름, 정가, 나이: {'이름': 이름, '요금제정가': 정가, '나이': 나이, '선약': True, '월할부금': 0, '할부잔액': 0, '약정개월': 24, '유예': '없음', '월데이터GB': 100}
가족 = {'통신사': 'KT', '결합': None, '기간': 24, '추가할인': [], '유선': {'있음': True, '속도': 500, '요금': 33000, 'iptv': 0}, '기종': None,
        '구간': None, '채널': None, '개통방식': '공통지원금', '할부개월': '24', '켜진정책': [],
        '사람': [가족사람('아빠', 90000, 45), 가족사람('엄마', 90000, 44), 가족사람('자녀1', 85000, 16), 가족사람('자녀2', 85000, 14)]}
식들 = [
  ('550,000원 24개월 월 할부금 (claude_35 카드 24,353)', "월할부금계산(550000,24)", 24353),
  ('잔액 109,696 · 월 7,700 남은 회차 (창고 할부 15회)', "남은회차({월할부금:7700,할부잔액:109696})", 15),
  ('36개월 번호이동→KT = 115,000×6 + 50,000×18 + 37,500×12', "갈래들({...__b,기간:36}).계산됨.find(x=>x.이름==='번호이동 → KT').총액", 2040000),
  ('36개월 번호이동→LG = 115,000×6 + 55,000×18 + 41,250×12', "갈래들({...__b,기간:36}).계산됨.find(x=>x.이름==='번호이동 → LG').총액", 2175000),
  # 매장지원금 = 기본 제안값 (보스 2차 정정 11-27): RB 730,000 − 122,093 → 만 원 내림 600,000 → 기기값 1,254,000 − 600,000 − 600,000 = 54,000 → 할부 월 2,391
  ('24개월 번호이동→SK = 115,000×6 + 49,000×18 + 할부 54,000원 24개월(2,391×24)', "갈래들({...__b,기간:24}).계산됨.find(x=>x.이름==='번호이동 → SK').총액", 1572000 + 2391 * 24),
  ('매장지원금 기본 제안 = (RB 730,000 − 122,093) 만 원 내림 = 600,000 · 순마진 (130,000 × 0.86 − 5,000) = 106,800', "(x=>[x.기기.매장지원금, x.기기.마진])(갈래들({...__b,기간:24}).계산됨.find(x=>x.이름==='번호이동 → SK'))", [600000, 106800]),
  ('그 길만 직접 조정 50만 → 매장지원금 500,000 · 「직접 조정」 · 순마진 (230,000 × 0.86 − 5,000) = 192,800', "(x=>[x.기기.매장지원금, x.기기.직접조정, x.기기.마진])(갈래들({...__b,기간:24,매장지원금조정들:{'번호이동 → SK':505000}}).계산됨.find(x=>x.이름==='번호이동 → SK'))", [500000, True, 192800]),
  ('목표 순마진 20만으로 바꾸면 모든 길 다시 — (730,000 − 238,372) 만 원 내림 = 490,000', "갈래들({...__b,기간:24,마진설정:{모바일:{목표순마진:200000}}}).계산됨.find(x=>x.이름==='번호이동 → SK').기기.매장지원금", 490000),
  ('SK 선약 반환금 실물 = (152,623 + 9,651.5) × 282 ÷ 550 → 83,200 × 1.1 = 91,520', "위약금_선약_SK(152623+9651.5,282,448,730)", 91520),
  ('SK 가입 180일 이하 = 누적 할인 전액 (50,000 × 1.1 = 55,000)', "위약금_선약_SK(50000,600,120,730)", 55000),
  ('SK 추가지원금 약정 실물 = 200,000 × 287 ÷ 550 → 104,360', "추가지원금위약금_SK(200000,287,448,730)", 104360),
  ('KT 구간식 14개월 = 12,250 × (6 + 6×0.6 + 2×0.3) = 124,950', "위약금_선약_KT(12250,14)", 124950),
  ('KT 약정 다 채움(24개월) = 0원', "위약금_선약_KT(12250,24)", 0),
  ('통신사별로 다른 식: 경과 14개월 49,000원 요금제 — SK 어림 94,820 · KT 124,950 · LG 포물선 95,278', "(()=>{const p={요금제정가:49000,선약:true,약정개월:24,선약경과월:14};return ['SK','KT','LG'].map(t=>선약반환금(t,p).금액)})()", [94820, 124950, 95278]),
  # 총 RB = 액면 + 별도정책 가산 + 부가 · 기본 제안 = 0원부터 만 원씩 올려 목표 순마진을 지키는 가장 큰 금액 (11-27 보스 4-2)
  ('가산 없으면 옛 식과 같음: RB 730,000 → 600,000 · 최대 720,000', "(r=>[r.제안,r.최대])(매장지원금_찾기(730000,()=>0,마진설정()))", [600000, 720000]),
  ('KT 가산(10만↑ +3만): RB 200,000 → 10만 주면 RB 230,000 · 순마진 (130,000×0.86−5,000)=106,800 ≥ 10만 → 제안 100,000 (가산 없으면 70,000)',
   "매장지원금_찾기(200000, s=>별도정책가산(창고.별도정책가산.KT,'갤럭시 S26','MNP','선택약정',s).원, 마진설정()).제안", 100000),
  ('SK 폴드8 (15만↑ +5만): RB 300,000 → 22만 주면 RB 350,000 · 순마진 (130,000×0.86−5,000)=106,800 → 제안 220,000 (가산 없으면 170,000)',
   "매장지원금_찾기(300000, s=>별도정책가산(창고.별도정책가산.SK,'갤럭시 Z 폴드8 256GB','MNP','선택약정',s).원, 마진설정()).제안", 220000),
  ('SK S26 FE는 「S26류」(15만)가 아니라 신규·MNP 20만 규칙 · S26은 15만 규칙', "['갤럭시 S26 FE','갤럭시 S26 256GB'].map(m=>[150000,200000].map(s=>별도정책가산(창고.별도정책가산.SK,m,'MNP','선택약정',s).원))", [[0, 50000], [50000, 50000]]),
  ('공통지원금 개통에는 선택약정 가산이 안 붙음', "별도정책가산(창고.별도정책가산.KT,'갤럭시 S26','MNP','공통지원금',200000).원", 0),
  ('가산은 같은 날 단가표에만 (11-16 표에는 11-27 가산 안 붙임)', "[가산규칙('SK',{취득일:'2026-11-16',값:{}}).규칙.length, 가산규칙('SK',{취득일:'2026-11-27',값:{}}).규칙.length]", [0, 6]),
  ('위약금: 앱 화면 값(92,000)이 우선 · 참셈 계산은 「예상」으로 남고 · 차이 = 앱 − 예상 자동 기록 · 앱 값이 없으면 예상 그대로',
   "(()=>{const p={이름:'a',선약:true,요금제정가:49000,약정개월:24,약정시작:'2025-08-21',선약경과월:14,선약누적할인:162274.5};const 예=선약반환금('SK',p).금액;const g=관문({통신사:'SK',사람:[{...p,앱위약금:{선약:92000}}]},true),h=관문({통신사:'SK',사람:[p]},true);return [g.항목[0].금액,g.항목[0].등급,g.차이[0].예상===예&&g.차이[0].차===92000-예,h.항목[0].금액===예&&/^예상/.test(h.항목[0].등급)&&h.차이.length===0]})()", [92000, '앱 화면(확정)', True, True]),
  ('LG 유선 사은품 반환 = 700,000 × (365 − 100) ÷ 365 = 508,219 (실사용 1년 이내) · 365일 넘으면 0 · SK·KT는 원문 없어 null', "[유선사은품반환금('LG',700000,100), 유선사은품반환금('LG',700000,365), 유선사은품반환금('SK',700000,100)]", [508219, 0, None]),
  ('LG 유선 설치비 = 홈+TV 34,100 + TV 1대 22,000 = 56,100 (손님E 안내서와 같음) · 홈단독 36,300 · KT는 null', "[유선설치비('LG',1), 유선설치비('LG',0), 유선설치비('KT',1)]", [56100, 36300, None]),
  ('SK 유선 반환금(약관설명서) 3년 약정 월 16,500 · 12개월 = 8×16,500 + 4×16,500×(1−10%) = 191,400 · 20개월 = 221,100 · 2년 10개월(11,000) = 99,000 · 1년 12개월(5,500) = 46,200 · 4년은 null',
   "[[16500,3,12],[16500,3,20],[11000,2,10],[5500,1,12],[16500,4,5]].map(a=>유선반환금_SK(...a).금액)", [191400, 221100, 99000, 46200, None]),
  ('최대치(순마진 0원 선) = (730,000 − 5,814) 만 원 내림 = 720,000', "갈래들({...__b,기간:24}).계산됨.find(x=>x.이름==='번호이동 → SK').기기.매장지원금최대", 720000),
  ('KT 4인 가족 → 유심만 이동 LG: 전원 데이터플랜MAX + 투게더 4인 (43,750×2 + 33,750×2 + 인터넷 33,000)×24',
   "갈래들(__f).계산됨.find(x=>x.이름==='유심만 이동 → LG').총액", (43750 * 2 + 33750 * 2 + 33000) * 24),
  ('KT 4인 가족 → 유심만 이동 SK: 라이트 69 + 요즘가족 휴대폰만 4회선 20,000 ((51,750−5,000)×4 + 33,000)×24',
   "갈래들(__f).계산됨.find(x=>x.이름==='유심만 이동 → SK').총액", ((51750 - 5000) * 4 + 33000) * 24),
  ('가족 할부는 남은 회차까지만: 월 7,700 · 잔액 109,696 → 15회', "가구총액({통신사:'SK',결합:null,기간:24,추가할인:[],유선:{있음:false,속도:500,요금:0,iptv:0},사람:[{이름:'a',요금제정가:50000,선약:false,월할부금:7700,할부잔액:109696}]}).기간총액", 50000 * 24 + 7700 * 15),
]
js = ("const c=require('./chamsem/load.js')();c.run('기준일=\"2026-11-26\"');c.ctx.__b=" + json.dumps(기본, ensure_ascii=False)
      + ";c.ctx.__f=" + json.dumps(가족, ensure_ascii=False) + ";console.log(JSON.stringify(" + json.dumps([식 for _, 식, _ in 식들], ensure_ascii=False) + ".map(e=>{try{return c.run(e)}catch(x){return String(x)}})))")
r = subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True)
try:
    나온들 = json.loads(r.stdout)
    for (이름, _, 기대), 나온 in zip(식들, 나온들):
        ok = 나온 == 기대
        print(f"   {'✔' if ok else '✘'} {이름}: {나온} (기대 {기대})")
        if not ok: 실패.append('할부·36개월 ' + 이름)
except Exception:
    print(r.stderr[-600:]); 실패.append('할부·36개월')

# 11. 오늘 단가표 넣기 · 7일 잠금 (2단계 1번) — node(규칙) + 브라우저(손으로 넣는 흐름)
제목('11. 오늘 단가표 — 7일 지나면 진단 잠김')
js = ("const c=require('./chamsem/load.js')();const out=[];"
      "for(const d of ['2026-11-16','2026-11-23','2026-11-24','2026-12-01']){c.run('기준일='+JSON.stringify(d));c.ctx.__d=d;out.push([d,c.run('진단잠금(__d)').잠김])}"
      "c.run('기준일=\"2026-11-20\"');out.push(['기준일 11-20 · 오늘 11-30',c.run('진단잠금(\"2026-11-30\")').잠김]);"
      "console.log(JSON.stringify(out))")
r = subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True)
기대 = [['2026-11-16', False], ['2026-11-23', False], ['2026-11-24', True], ['2026-12-01', True], ['기준일 11-20 · 오늘 11-30', True]]
try:
    나온 = json.loads(r.stdout)
    for (이름, 잠), (_, 기) in zip(나온, 기대):
        print(f"   {'✔' if 잠 == 기 else '✘'} 단가표 11-16 · {이름}: {'잠김' if 잠 else '열림'} (기대 {'잠김' if 기 else '열림'})")
    if 나온 != 기대: 실패.append('단가표 잠금 규칙')
except Exception:
    print(r.stderr[-500:]); 실패.append('단가표 잠금 규칙')
try:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        cx = b.new_context(); cx.add_init_script(날짜고정('2026-11-24'))
        pg = cx.new_page(); 오류 = []
        pg.on('pageerror', lambda e: 오류.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); pg.wait_for_timeout(700)
        잠김버튼 = pg.eval_on_selector_all('.진단버튼', 'bs=>bs.every(b=>!b.disabled)')   # 베타: 막지 않음
        pg.evaluate("preset('B01')")
        잠김화면 = pg.evaluate("(()=>{const R=window.__진단&&window.__진단.R; if(!R) return false; const 기기=[...R.계산됨,...R.못함].filter(x=>/기기변경|번호이동/.test(x.이름)); return 기기.length>0 && 기기.every(x=>x.상태!=='계산됨' && /단가표/.test((x.막는값||'')+(x.왜||''))) && !!R.기준선})()") and pg.evaluate('!!고객화면보내기()') and '오늘 단가표가 없습니다' in pg.inner_text('#rx')
        pg.click('#보스보기'); pg.evaluate("탭열기('price')")
        # LG는 첫 줄(첫 기종)만 넣고 나머지는 비움 → 빈 칸은 0이 아니라 확인 필요여야 함 · SK·KT는 전부 「지난 값과 같음」
        def 넣기(c, 줄수):
            pg.evaluate(f"단가편집시작('{c}')")
            # SK는 개통방식 × 채널마다 따로 보이는 표 — 전부 돌며 채웁니다
            보기 = pg.evaluate("(()=>{const v=단가편집.초안.값;return v.RB.유통망?[[null,null]]:Object.keys(v.RB).flatMap(m=>v.채널.map(ch=>[m,ch]))})()")
            for 방, 채 in 보기:
                if 방: pg.evaluate(f"단가편집.방식='{방}';단가편집.채널='{채}';단가편집그리기()")
                n = pg.eval_on_selector_all('#단가편집 tr button.sm', 'bs=>bs.length')
                for i in range(min(n, 줄수)): pg.evaluate(f'단가줄같음({i})')
            pg.fill('#단가출처', f'{c} 검사용'); pg.check('#단가대조'); pg.click('#단가저장'); pg.wait_for_timeout(150)
            return pg.inner_text('#단가저장결과')
        결과들 = [넣기('SK', 999), 넣기('KT', 999), 넣기('LG', 1)]
        열림 = pg.eval_on_selector_all('.진단버튼', 'bs=>bs.every(b=>!b.disabled)')
        표 = pg.evaluate("""(()=>{const T=단가표고르기('LG');const 옛=단가표들['LG_오프라인_2026-11-16'].값.RB.유통망;const m=Object.keys(옛);
            return {키:T.키, 첫:T.표.값.RB.유통망[m[0]]['115'], 옛첫:옛[m[0]]['115'], 둘째:T.표.값.RB.유통망[m[1]]['115']}})()""")
        pg.evaluate("$('carrier').value='KT';폼다시그리기(false);$('want').value='갤럭시 S26';폼다시그리기(true);$('mnp_SK').value='600000';$('mnp_LG').value='600000';run()")
        R = pg.evaluate("(()=>{const R=window.__진단.R;return {lg:[...R.계산됨,...R.못함].find(x=>x.이름==='번호이동 → LG'), sk:[...R.계산됨,...R.못함].find(x=>x.이름==='번호이동 → SK').상태}})()")
        저장됨 = pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('참셈_단가표')||'{}'))")
        b.close()
    줄 = [
        ('11-24(8일째): 진단 버튼은 막지 않음 (베타)', 잠김버튼),
        ('기한 지난 동안: 새 폰 길(기기변경·번호이동)은 「확인 필요 — 단가표」 · 기준선(지금 그대로)은 계산 · 결과 위 경고 · 손님 화면 열림', 잠김화면),
        ('세 통신사 오늘 표 저장', all('저장했습니다' in x for x in 결과들)),
        ('저장 뒤 진단 버튼 열림', 열림),
        ('오늘 표 키 = LG_오프라인_2026-11-24', 표['키'] == 'LG_오프라인_2026-11-24'),
        ('「지난 값과 같음」 줄 = 지난 표 값', 표['첫'] == 표['옛첫']),
        ('안 넣은 줄은 null (0 아님)', 표['둘째'] == [None, None, None]),
        ('빈 칸 기종(S26)의 LG 번호이동 = 확인 필요', R['lg']['상태'] == '확인필요' and 'null' in R['lg']['왜']),
        ('채운 SK 표는 계산됨', R['sk'] == '계산됨'),
        ('이 컴퓨터에 저장 (localStorage)', len(저장됨) == 3),
        ('화면 오류 0', not 오류),
    ]
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('단가표 넣기 ' + 이름)
except ImportError:
    print('   (브라우저 부분 건너뜀 — playwright 없음)')

# 12. 고객 데이터 화이트리스트 — 손님에게 넘기는 객체에 마진·RB·사은품 여력이 아예 없는지
제목('12. 고객 데이터 — 마진·RB를 넘기지 않음')
경우 = []
for 사 in ['SK', 'KT', 'LG', '알뜰']:
    for 기종 in ['갤럭시 S26', '갤럭시 S26 울트라', '아이폰 17 PRO', None]:
        for 방식 in ['공통지원금', '선택약정']:
            경우.append({**기본, '통신사': 사, '기종': 기종, '개통방식': 방식, '구간': None, '사람': [{**사람, '지금폰': 'IP 15 PRO 256G', '폰상태': 'B+'}]})
경우.append(가족)
js = ("const c=require('./chamsem/load.js')();c.run('기준일=\"2026-11-20\"');let t='';process.stdin.on('data',d=>t+=d).on('end',()=>{const out={n:0,갈래:0,기기:0,걸림:[],여유숨김:0,틀린추가:[]};"
      "for(const 입력 of JSON.parse(t)){ if(!입력.구간) 입력.구간=c.run('구간추정')(입력.통신사,입력.사람[0].요금제정가);"
      "const R=c.run('갈래들')(입력);const d=c.run('고객용결과')(입력,R,{오늘:'2026-11-20',공시취득일:'2026-11-16',공시기한:3,단가표:[]});"
      "out.n++;out.갈래+=d.갈래.length;out.걸림.push(...c.run('고객데이터검사')(d));"
      "R.계산됨.filter(g=>g.기기).forEach(g=>{out.기기++;const x=d.갈래.find(y=>y.이름===g.이름).기기;const 필요=g.기기.출고가-(g.기기.공통지원금||0);"
      "if(x.추가지원금!==Math.min(g.기기.매장지원금,필요)) out.틀린추가.push(g.이름);if(g.기기.여유>0&&x.추가지원금<g.기기.매장지원금) out.여유숨김++;"
      "if(JSON.stringify(d).includes('\"RB\"')) out.걸림.push('RB 키');});}"
      "console.log(JSON.stringify(out))})")
r = subprocess.run(['node', '-e', js], cwd=ROOT, input=json.dumps(경우, ensure_ascii=False), capture_output=True, text=True)
try:
    o = json.loads(r.stdout)
    print(f"입력 {o['n']}건 · 갈래 {o['갈래']}개 · 기기 갈래 {o['기기']}개")
    print(f"   {'✔' if not o['걸림'] else '✘'} 금지 키·말 {len(o['걸림'])}개 {o['걸림'][:5]}")
    print(f"   {'✔' if not o['틀린추가'] else '✘'} 추가지원금 = 기기값을 줄이는 데 쓴 금액만 (틀림 {len(o['틀린추가'])})")
    print(f"   · 매장지원금이 기기값보다 커서 남는 몫(보스 전용)을 뺀 갈래 {o['여유숨김']}개")
    if o['걸림'] or o['틀린추가'] or not o['기기']: 실패.append('고객 데이터 화이트리스트')
except Exception:
    print(r.stderr[-800:]); 실패.append('고객 데이터 화이트리스트')

# 13. CRM 기록 — 운영 중인 doPost(stage quote)로 가는 내용 · 패치가 사본에 그대로 붙는지
제목('13. CRM 기록 (doPost · 접수고객)')
import re as _re2
gs = open(os.path.join(ROOT, 'crm', '호갱약방_대장_캘린더.gs'), encoding='utf-8').read()
# 패치를 운영 사본에 붙이고 + 참셈문진.gs 를 더해 가짜 Apps Script에서 실제로 돌림 (tests/crm_문진시험.js)
r = subprocess.run(['node', os.path.join(ROOT, 'tests', 'crm_문진시험.js')], cwd=ROOT, capture_output=True, text=True)
try:
    o = json.loads(r.stdout)
    줄 = [
        (f"패치 {o['패치']['블록']}곳이 CRM 사본에 정확히 한 번씩 붙음", o['패치']['블록'] >= 8 and o['패치']['붙음'] == o['패치']['블록']),
        ('완성본(crm/완성본/호갱약방_대장_캘린더.gs) = 운영 사본 + 패치 8곳 (글자 하나까지 같음)', o.get('완성본같음') is True),
        ('완성본 + 참셈문진.gs 가 돎 (오류 없음)', '오류' not in o),
        ('?p=munjin → 문진 화면 · 그냥 주소는 예전 그대로', o.get('doGet') == '문진화면|호갱약방 셀프 문진' and '고객대장' in o.get('doGet옛', '')),
        ('사진: 키 없으면 멈춤 · 동의 없으면 멈춤', '켜지' in (o.get('사진키없음') or '') and '동의' in (o.get('사진동의없음') or '')),
        ('사진: 서버가 AI 부름 (Opus 5.5 · 키는 서버에만 · 주민번호 칸 없음)', o.get('사진읽음') == 'KT/1' and o.get('AI요청', {}).get('모델') == 'claude-opus-5-5' and o['AI요청']['주민칸없음']),
        ('AI 키: 새 사용자 키(sk-ant-usr…) → Authorization: Bearer(+oauth 베타) 한 번에 · 된 방식 기억', (o.get('AI요청') or {}).get('키') == 'Bearer sk-ant-usr01-test' and o['AI요청'].get('x키') is None and o['AI요청'].get('보낸수') == 1 and o['AI요청'].get('기억') == 'Bearer'),
        ('AI 키: 옛 Console 키(sk-ant-api…) → x-api-key 먼저 · 틀린 키는 둘 다 거절되면 손님에게 쉬운 말', (o.get('api키') or {}).get('읽음') and o['api키']['첫머리'] == ['x-api-key'] and o['api키']['기억'] == 'x-api-key' and '사진 읽기 설정' in (o.get('틀린키') or '')),
        ('사진 비용은 손님에게 안 보내고 「문진사진기록」에만', o.get('사진비용숨김') and o.get('비용기록') and o['비용기록'][4] == round((2400 * 4 + 1800 * 20) / 1e6 * 1450)),
        ('손님 한 명 사진 3장까지', '3장' in (o.get('사진4장째') or '')),
        ('동의 없이 제출 안 됨', o.get('동의없이제출') is False),
        ('제출 → 접수고객 「접수」 · 동의 Y/N · 문진표 요약', o.get('제출') and o['접수줄']['상태'] == '접수' and o['접수줄']['개인정보동의'] == 'Y' and o['접수줄']['혜택안내동의'] == 'N' and o['접수줄']['문진표'].startswith('셀프 문진')),
        ('손님이 보낸 모르는 칸은 버림', o.get('이상한키버림')),
        ('대기 손님 목록 (토큰 틀리면 거절)', o.get('틀린토큰') is False and o.get('목록') and o['목록'][0][0] == '홍길동' and o['목록'][0][2]),
        ('문진 확정 → 「상담」 · 목록에서 빠짐', o.get('확정') == [True, '상담', 0]),
        ('참셈 「CRM 저장」 진단 데이터도 남음', o.get('진단저장') == [True, True]),
        ('밤 정리: 확정 안 한 「접수」도 잠재고객으로', o.get('밤정리') == {'접수고객남음': 0, '잠재고객': 2}),
    ]
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('CRM ' + 이름)
    if o.get('오류'): print('   ' + o['오류'])
except Exception:
    print(r.stdout[-500:], r.stderr[-800:]); 실패.append('CRM 패치 실행')
try:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        cx = b.new_context(); cx.add_init_script(날짜고정('2026-11-20'))
        보낸 = []; 알림 = []
        def 받기(route):
            보낸.append(json.loads(route.request.post_data))
            route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'receipt_id': 'J검사', 'status': '상담'}))
        cx.route('https://script.google.com/**', 받기)
        pg = cx.new_page(); pg.on('dialog', lambda d: (알림.append(d.message), d.accept()))
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); pg.wait_for_timeout(600)
        pg.evaluate("""localStorage.setItem('참셈_CRM', JSON.stringify({url:'https://script.google.com/macros/s/검사/exec', token:'검사토큰'}));
          preset('B01'); $('고객명').value='검사손님'; $('고객연락처').value='010-0000-0000';""")
        pg.evaluate('CRM저장()'); pg.wait_for_timeout(600)
        걸림 = pg.evaluate('d=>고객데이터검사(d)', 보낸[0]['diagnosis']) if 보낸 else ['안 보냄']
        b.close()
    x = 보낸[0] if 보낸 else {}
    cu = x.get('customer', {})
    줄 = [
        ('한 번 보냄 · stage quote · 토큰', len(보낸) == 1 and x.get('stage') == 'quote' and x.get('token') == '검사토큰'),
        ('고객명·연락처·상담사', cu.get('name') == '검사손님' and cu.get('phone') == '010-0000-0000' and cu.get('staff') == '김민우'),
        ('상품요약에 참셈 결과', cu.get('summary', '').startswith('참셈 2026-11-20')),
        ('보낸 진단 데이터에 마진·RB 없음', not 걸림),
        ('저장 알림', any('저장했습니다' in m for m in 알림)),
    ]
    print(f"   상품요약: {cu.get('summary')}")
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('CRM ' + 이름)
except ImportError:
    print('   (브라우저 부분 건너뜀 — playwright 없음)')

# 14. 번호이동 공통지원금 — 통신사별 칸 (2026-11-27 보스 지시: 그 통신사 칸 값만 · 비우면 확인 필요)
# 13-2. 붙여넣기 안내 페이지 — 파일별 [복사] 버튼이 파일 전체를 그대로 복사하는지 (브라우저)
r = subprocess.run(['node', os.path.join(ROOT, 'tools', 'build_crm_완성본.js'), '--check'], cwd=ROOT, capture_output=True, text=True)
print(f"   {'✔' if r.returncode == 0 else '✘'} 완성본·붙여넣기 안내가 부품과 같음 (node tools/build_crm_완성본.js)")
if r.returncode != 0: 실패.append('CRM 완성본 동기화 (node tools/build_crm_완성본.js)')
try:
    from playwright.sync_api import sync_playwright
    원본 = {k: open(os.path.join(ROOT, p_), encoding='utf-8').read() for k, p_ in [('crm', 'crm/완성본/호갱약방_대장_캘린더.gs'), ('munjin', 'crm/참셈문진.gs'), ('page', 'crm/문진화면.html')]}
    with sync_playwright() as p:
        b = p.chromium.launch(); cx = b.new_context(permissions=['clipboard-read', 'clipboard-write'])
        pg = cx.new_page(); 오류 = []; pg.on('pageerror', lambda e: 오류.append(str(e)))
        pg.goto('file://' + os.path.join(ROOT, 'crm', '붙여넣기_안내.html').replace('\\', '/')); pg.wait_for_timeout(300)
        복사 = {}
        for k in 원본:
            pg.click(f'button.복사[data-for="t-{k}"]'); pg.wait_for_timeout(200)
            복사[k] = pg.evaluate("navigator.clipboard.readText()")
        버튼말 = pg.inner_text('button.복사[data-for="t-page"]')
        글 = pg.inner_text('main')
        폭 = pg.set_viewport_size({'width': 390, 'height': 800}) or pg.evaluate("document.documentElement.scrollWidth <= 392")
        b.close()
    줄 = [
        ('[복사] 버튼 3개가 파일 전체를 글자 하나까지 그대로 복사 (완성본 · 참셈문진 · 문진화면)', all(복사[k] == 원본[k] for k in 원본)),
        ('누르면 「복사됨」 표시', '복사됨' in 버튼말),
        ('클릭 순서: 백업 → Ctrl+A → 붙여넣기 → Ctrl+S', all(x in 글 for x in ['메모장', 'Ctrl', '+A', '+V', '+S', '백업'])),
        ('스크립트 속성 ANTHROPIC_API_KEY · TOKEN · 새 버전 배포 · showMunjinLink · QR', all(x in 글 for x in ['ANTHROPIC_API_KEY', 'TOKEN', '새 버전', 'showMunjinLink', 'QR 코드'])),
        ('깃허브 Secrets CRM_URL·CRM_TOKEN · Actions 「공개 정보 수집」 Run workflow', all(x in 글 for x in ['CRM_URL', 'CRM_TOKEN', 'New repository secret', '공개 정보 수집 (매일)', 'Run workflow'])),
        ('페이지에 키·토큰 값 없음 (sk-ant- 뒤 실제 키 없음)', not _re2.search(r'sk-ant-[A-Za-z0-9]{8,}', ''.join(원본.values()) + 글)),
        ('폰 폭(390px)에서도 옆으로 안 넘침 · 화면 오류 0', 폭 and not 오류),
    ]
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('붙여넣기 안내 ' + 이름)
except ImportError:
    print('   (브라우저 부분 건너뜀 — playwright 없음)')

제목('14. 오늘 공통지원금 — 기기변경 칸 · 번호이동 통신사별 칸 (비우면 확인 필요)')
기14 = {**기본, '통신사': 'KT', '구간': '110K', '사람': [{**사람}]}
js = ("const c=require('./chamsem/load.js')();c.run('기준일=\"2026-11-20\"');c.ctx.__b=" + json.dumps(기14, ensure_ascii=False) + ";"
      "const 찾=(R,n)=>[...R.계산됨,...R.못함].find(x=>x.이름===n);"
      "const A=c.run('갈래들({...__b,공통지원금이동:{SK:\"\",KT:\"\",LG:\"500000\"}})');"
      "const B=c.run('갈래들({...__b,공통지원금이동:{SK:\"\",KT:\"\",LG:\"\"},개통방식:\"선택약정\"})');"
      "const O=c.run('갈래들(__b)');"
      "const V=c.run('갈래들({...__b,공통지원금이동:{SK:\"\",KT:\"\",LG:\"\"},공통지원금입력:\"550000\"})');"
      "const D=c.run('고객용결과')(c.run('({...__b,공통지원금이동:{SK:\"\",KT:\"\",LG:\"500000\"}})'),A,{오늘:'2026-11-20',공시취득일:'2026-11-16',공시기한:3,단가표:[]});"
      "const lg=찾(A,'번호이동 → LG'),sk=찾(A,'번호이동 → SK'),dl=D.갈래.find(x=>x.이름==='번호이동 → LG');"
      "const DO=c.run('고객용결과')(c.ctx.__b,O,{오늘:'2026-11-20',공시취득일:'2026-11-16',공시기한:3,단가표:[]}),dv=DO.갈래.find(x=>x.이름==='기기변경 (새 폰)');"
      "console.log(JSON.stringify({sk:[sk.상태,sk.막는값],lg:[lg.상태,lg.기기&&lg.기기.공통지원금,lg.기기&&lg.기기.공통출처],"
      "선약:[찾(B,'번호이동 → SK').상태,찾(B,'번호이동 → LG').상태],옛:[찾(O,'번호이동 → LG').상태,찾(O,'번호이동 → LG').기기.공통지원금],"
      "기변빈칸:[찾(A,'기기변경 (새 폰)').상태,찾(A,'기기변경 (새 폰)').막는값],기변넣음:[찾(V,'기기변경 (새 폰)').상태,찾(V,'기기변경 (새 폰)').기기.공통지원금],"
      "lg이유:dl.확정아닌이유,기변이유:dv.확정아닌이유}))")
r = subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True)
try:
    o = json.loads(r.stdout)
    줄 = [
        ('SK 칸 비움 → 번호이동 → SK 확인 필요', o['sk'] == ['확인필요', 'SK 오늘 공통지원금']),
        ('LG 칸 500,000 → 번호이동 → LG가 그 값으로 계산', o['lg'] == ['계산됨', 500000, '직접 입력']),
        ('선택약정이면 칸을 안 씀 (확인 필요로 멈추지 않음)', o['선약'] == ['계산됨', '계산됨']),
        ('칸 객체 없는 호출(골든·정답지)은 예전 그대로', o['옛'] == ['계산됨', 600000]),
        ('기기변경 칸 비움 → 기기변경도 확인 필요', o['기변빈칸'] == ['확인필요', 'KT 오늘 공통지원금 (기기변경)']),
        ('기기변경 칸 550,000 → 그 값으로 계산', o['기변넣음'] == ['계산됨', 550000]),
        ('오늘 넣은 값이면 「공통지원금 자료 지남」 예상 사유 없음', not any('공통지원금 자료' in x for x in o['lg이유'])),
        ('(칸 없는 예전 호출) 지난 자료를 쓴 기기변경에는 그 사유가 남음', any('공통지원금 자료' in x for x in o['기변이유'])),
    ]
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('번호이동 공통지원금 ' + 이름)
except Exception:
    print(r.stdout[-300:], r.stderr[-800:]); 실패.append('번호이동 공통지원금 (node)')
try:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        cx = b.new_context(); cx.add_init_script(날짜고정('2026-11-20'))
        pg = cx.new_page(); 오류 = []; pg.on('pageerror', lambda e: 오류.append(str(e)))
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); pg.wait_for_timeout(600)
        pg.evaluate("preset('E06',false);$('carrier').value='KT';폼다시그리기(false);$('want').value='갤럭시 S26';폼다시그리기(true)")
        숨김 = pg.evaluate("[getComputedStyle($('mnpWrap_KT')).display, getComputedStyle($('mnpWrap_SK')).display]")
        pg.evaluate("탭열기('in')"); pg.fill('#mnp_LG', '500000'); pg.click('#in .진단버튼'); pg.wait_for_timeout(300)
        R = pg.evaluate("(()=>{const R=window.__진단.R,f=n=>[...R.계산됨,...R.못함].find(x=>x.이름===n);return [f('번호이동 → SK').상태,f('번호이동 → LG').상태,f('번호이동 → LG').기기.공통지원금]})()")
        화면 = pg.inner_text('#rx')
        with cx.expect_page() as 새창: pg.evaluate('고객화면열기()')
        고 = 새창.value; 고.wait_for_timeout(700); 고.click('.건너뛰기'); 고.wait_for_timeout(400); 고글 = 고.inner_text('body')
        b.close()
    줄 = [
        ('지금 통신사(KT) 칸은 숨김 · 다른 통신사 칸은 보임', 숨김 == ['none', 'block']),
        ('화면: SK 확인 필요 · LG 500,000으로 계산', R == ['확인필요', '계산됨', 500000]),
        ('상담사 결과에 「SK 오늘 공통지원금을 넣어 주십시오」', 'SK 오늘 공통지원금을 넣어 주십시오' in 화면),
        ('고객 화면: 못 센 길에 번호이동 → SK', '번호이동 → SK — 미확보' in 고글 or ('번호이동 → SK' in 고글 and 'SK 오늘 공통지원금' in 고글)),
        ('화면 오류 0', not 오류),
    ]
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('번호이동 공통지원금 ' + 이름)
except ImportError:
    print('   (브라우저 부분 건너뜀 — playwright 없음)')

# 15. 단가표 사진 읽기 — 부품(node) + 폴더 감시·사진 옆 표·저장본·되살리기(브라우저, 가짜 폴더 · 가짜 AI)
제목('15. 단가표 사진 읽기 (AI) · 폴더 연결 · 폴더 저장본')
js = r"""
const 읽기=require('./chamsem/단가표읽기.js');const c=require('./chamsem/load.js')();
const 표들=['SK','KT','LG'].map(x=>c.run('단가표고르기('+JSON.stringify(x)+').표'));
const 틀=읽기.사진읽기_틀정보(표들);
const 본문=읽기.사진읽기_요청(틀,{b64:'AAAA',종류:'image/jpeg'});
const 몸글=JSON.stringify(본문);
const R=(통신사,날짜,행,단위)=>({단가표인가:true,통신사,날짜,개통방식:'구분없음',단위:단위||'만원',표제목:'',행,못읽은것:[],메모:''});
const 초안=()=>c.run('단가표초안("LG","2026-11-27")'), 지난=c.run('단가표고르기("LG").표');
const A=읽기.사진읽기_적용(초안(),R('LG','2026-11-27',[{기종:'S26',사진글자:'S26',칸:[{구간:'115',채널:'',신규:23,MNP:79,기변:null,흐림:['신규']}]}]),지난,{오늘:'2026-11-27'});
const B=읽기.사진읽기_적용(초안(),R('LG','2026-11-26',[]),지난,{오늘:'2026-11-27'});
const C=읽기.사진읽기_적용(초안(),R('KT','2026-11-27',[]),지난,{오늘:'2026-11-27'});
const D0=초안();const D=읽기.사진읽기_적용(D0,R('LG','2026-11-27',[{기종:'S26',사진글자:'S26',칸:[{구간:'115',채널:'',신규:230000,MNP:null,기변:null,흐림:[]}]}],'원'),지난,{오늘:'2026-11-27'});
const 풀=읽기.사진읽기_풀기({model:'claude-opus-5-5',stop_reason:'end_turn',usage:{input_tokens:1000000,output_tokens:100000},content:[{type:'text',text:'{"단가표인가":false}'}]},{환율:1450});
const 큰=읽기.사진읽기_풀기({model:'claude-opus-5-5',stop_reason:'max_tokens',usage:{},content:[]});
// 11-27 LG ver.47: 못 읽은 MNP 칸은 비워 두고 「못읽음」 — 지난 값(99)을 넣지 않음
const L0=초안();const L=읽기.사진읽기_적용(L0,R('LG','2026-11-27',[{기종:'S26',사진글자:'S26',칸:[{구간:'115',채널:'',신규:23,MNP:null,기변:58,흐림:[]}]}]),지난,{오늘:'2026-11-27'});
const L칸=L0.값.RB.유통망['S26']['115'];
const 유선=읽기.사진읽기_적용(초안(),Object.assign(R('LG','2026-11-27',[]),{표종류:'유선 정책'}),지난,{오늘:'2026-11-27'});
// 여러 장 묶음: 사진1 LG 단가표 · 사진2 LG 단가표 · 사진3 LG 유선 정책
const 묶결과=Object.assign(R('LG','2026-11-27',[{사진번호:1,기종:'S26',사진글자:'S26',칸:[{구간:'115',채널:'',신규:23,MNP:81,기변:58,흐림:[]}]},{사진번호:2,기종:'플립8-256',사진글자:'플립8',칸:[{구간:'115',채널:'',신규:23,MNP:60,기변:56,흐림:[]}]}]),
  {표종류:'휴대폰 단가표',사진별:[{번호:1,표종류:'휴대폰 단가표',통신사:'LG',날짜:'2026-11-27',개통방식:'구분없음',채널:'',표제목:'LG ver.47'},{번호:2,표종류:'휴대폰 단가표',통신사:'LG',날짜:'2026-11-27',개통방식:'구분없음',채널:'',표제목:'LG ver.47'},{번호:3,표종류:'유선 정책',통신사:'LG',날짜:'2026-11-17',개통방식:'모름',채널:'',표제목:'LG 유선 정책'}]});
const 나눔=읽기.사진읽기_나누기(묶결과);
const 여럿=읽기.사진읽기_요청(틀,[{b64:'A',종류:'image/jpeg',파일이름:'a_01.png'},{b64:'B',종류:'image/jpeg',파일이름:'a_11.png'}]);
// 이통사지원금 → 공개 정보 둘째 출처 (115군 기준 → 공개 구간 ~13.5만원)
const 공=require('./chamsem/공개정보.js');
const 스=(기종,값)=>({종류:'공통지원금',통신사:'LG',기종,구간:'~13.5만원',유형:'번이',값,출처:'스마트초이스',url:'u',시각:'2026-11-27T06:40:00+09:00'});
const 스2=(기종,값)=>({...스(기종,값),구간:'~8.5만원'});
const 준비=공.공개_준비({수집시각:'2026-11-27T06:40:00+09:00',값:[스('갤럭시 S26',500000),스2('갤럭시 S26',300000),스('갤럭시 Z 플립8',450000),스('갤럭시 Z 폴드8',600000),{...스('갤럭시 Z 폴드8',650000),유형:'기변'}]},'2026-11-27');
const 지결과=Object.assign(R('LG','2026-11-27',[
  {기종:'S26',사진글자:'S26',이통사지원금:{MNP:500000,기변:500000},칸:[]},
  {기종:'플립8-256',사진글자:'플립8-256',이통사지원금:{MNP:500000,기변:500000},칸:[]},
  {기종:'폴드8-256',사진글자:'폴드8-256',이통사지원금:{MNP:600000,기변:600000},칸:[]},{기종:'플립8-256',사진글자:'플립8(사진2)',이통사지원금:{MNP:550000,기변:null},칸:[]}]),{이통사지원금기준:{글:'115군 기준',월정액:null}});
const 지=읽기.사진읽기_지원금값(지결과,준비,{공통기종:(t,m)=>c.run('공통기종('+JSON.stringify(t)+','+JSON.stringify(m)+')'),파일이름:'KakaoTalk_261127_135035.png',시각:'2026-11-27T13:50:00+09:00'});
const 준비2=공.공개_준비({수집시각:'2026-11-27T06:40:00+09:00',값:준비.원본.값,추가값:지.값},'2026-11-27');
const 판=k=>(준비2.칸[k]||{}).판정;
// 키 → 인증 머리
const 인=k=>읽기.사진읽기_인증들(k).map(a=>a.방식);
// 세로로 긴 사진은 조각으로 (LG ver.47 4154×7282 → 2조각 · 글자 62% 크기 · 통째면 35%)
const 조=읽기.사진읽기_조각계획(4154,7282), 조2=읽기.사진읽기_조각계획(2758,2164);
const 조각본문=읽기.사진읽기_요청(틀,[{b64:'A',사진번호:1,조각:'1/2',파일이름:'L.png'},{b64:'B',사진번호:1,조각:'2/2',파일이름:'L.png'}]);
console.log(JSON.stringify({모델:본문.model,형식:본문.output_config.format.type,그림:본문.messages[0].content[0].type,
 금액없음:!/"RB"|마진|\b(82|99|88)\b,/.test(JSON.stringify(본문.system).replace(/\d+만원 이상/g,'')),
 A:[A.채운,A.표시],B:B.막힘,C:C.막힘,D:[D.채운,c.run('x=>x')(D0).값.RB.유통망['S26']['115'][0]],풀:풀.비용,큰:큰.문제,
 L:{칸:L칸,MNP표시:L.표시[JSON.stringify(['유통망','S26','115',1])]||[],못읽음:L.못읽음,다른구간:L.표시[JSON.stringify(['유통망','S26','1',0])]||[]},유선:유선.막힘,
 나눔:{표:나눔.표들.map(t=>[t.통신사,t.사진번호들,t.결과.행.length,t.결과.날짜]),따로:나눔.따로.map(z=>[z.번호,z.표종류])},
 여럿:{그림:여럿.messages[0].content.filter(x=>x.type==='image').length,최대:여럿.max_tokens,글:여럿.messages[0].content.filter(x=>x.type==='text').map(x=>x.text.slice(0,12))},
 열안내:/이통사지원금/.test(본문.system)&&/출고가/.test(본문.system),스키마:Object.keys(읽기.사진읽기_요청(틀,{b64:'A'}).output_config.format.schema.properties),
 지:{값:지.값.map(v=>[v.기종,v.구간,v.유형,v.값,v.출처]),못:지.못},판:{S26번이:판('공통지원금|LG|갤럭시 S26|~13.5만원|번이'),S26기변:판('공통지원금|LG|갤럭시 S26|~13.5만원|기변'),플립번이:판('공통지원금|LG|갤럭시 Z 플립8|~13.5만원|번이'),폴드번이:판('공통지원금|LG|갤럭시 Z 폴드8|~13.5만원|번이'),폴드기변:판('공통지원금|LG|갤럭시 Z 폴드8|~13.5만원|기변'),S26아래:판('공통지원금|LG|갤럭시 S26|~8.5만원|번이')},
 조각:{n:조.length,겹침:조.length===2&&조[1].y<조[0].h,크기:Math.min(1,2576/Math.max(4154,조[0].h)),한장:조2.length,최대:조각본문.max_tokens,조각글:/조각/.test(조각본문.system)&&조각본문.messages[0].content.filter(x=>x.type==='image').length===2},
 인:{usr:인('sk-ant-usr01-x'),api:인('sk-ant-api03-x'),모양:[읽기.사진읽기_키모양('sk-ant-usr01-AbC_9-x'),읽기.사진읽기_키모양('sk-ant-api03-x'),읽기.사진읽기_키모양('sk-proj-x'),읽기.사진읽기_키모양('sk-ant-한글')]}}));
"""
r = subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True)
try:
    o = json.loads(r.stdout)
    줄 = [
        ('요청: claude-opus-5-5 · 사진 · json 형식', o['모델'] == 'claude-opus-5-5' and o['형식'] == 'json_schema' and o['그림'] == 'image'),
        ('AI에게 보내는 안내에 금액(RB)을 넣지 않음 — 이름·구간만', o['금액없음']),
        ('읽은 칸만 채움 · 못 읽은 칸(null)은 비움', o['A'][0] == 2),
        ('흐린 칸·큰 변화 칸 표시', {'흐림', '큰변화'} <= set(sum(o['A'][1].values(), []))),
        ('[LG ver.47 사고] 못 읽은 칸은 비움 + 「못읽음」 표시 — 지난 값(99)을 칸에 넣지 않음', o['L']['칸'] == [23, None, 58] and o['L']['MNP표시'] == ['못읽음'] and '못읽음' in o['L']['다른구간'] and o['L']['못읽음'] >= 1),
        ('유선(인터넷·TV) 정책 사진은 휴대폰 단가표에 안 넣음', '유선 정책' in (o['유선'] or '')),
        ('여러 장 묶음 → 통신사별로 나눔 · 유선 정책 사진은 따로', o['나눔']['표'] == [['LG', [1, 2], 2, '2026-11-27']] and o['나눔']['따로'] == [[3, '유선 정책']]),
        ('여러 장은 한 요청에 사진 여러 장(번호 붙여) · 출력 한도 늘림', o['여럿']['그림'] == 2 and o['여럿']['최대'] == 64000 and o['여럿']['글'][:2] == ['사진 1 (파일 이름:', '사진 2 (파일 이름:']),
        ('안내: 출고가·이통사지원금 열은 그룹 칸에 넣지 말 것 · 답 틀에 표종류·사진별·이통사지원금', o['열안내'] and {'표종류', '사진별', '이통사지원금기준'} <= set(o['스키마'])),
        ('이통사지원금 → 공개 정보 「카톡 단가표」 값 (115군 기준 → ~13.5만원 구간)', ['갤럭시 S26', '~13.5만원', '번이', 500000, '카톡 단가표'] in o['지']['값']),
        ('사진에서 같은 기종 값이 둘인데 다르면 대조에 안 씀 (플립8 500,000 / 550,000)', not any(v[0] == '갤럭시 Z 플립8' and v[2] == '번이' for v in o['지']['값']) and any('플립8' in x and '서로 다름' in x for x in o['지']['못'])),
        ('스마트초이스와 같으면 「확인됨」 · 다르면 「다름」 · 한 곳뿐이면 「한곳만」', o['판'] == {'S26번이': '확인됨', 'S26기변': '한곳만', '플립번이': '한곳만', '폴드번이': '확인됨', '폴드기변': '다름', 'S26아래': '한곳만'}),
        ('[LG ver.47] 세로로 긴 사진은 위→아래 조각(겹침)으로 — 글자 크기 35% → 62% · 한 장 사진이 두 장으로 세지지 않음', o['조각']['n'] == 2 and o['조각']['겹침'] and o['조각']['크기'] > 0.6 and o['조각']['한장'] == 1 and o['조각']['최대'] == 32000 and o['조각']['조각글']),
        ('AI 키: sk-ant-usr… → Bearer 먼저 · sk-ant-api… → x-api-key 먼저 · 「sk-ant-」면 통과', o['인']['usr'][0] == 'Bearer' and 'x-api-key' in o['인']['usr'] and o['인']['api'][0] == 'x-api-key' and o['인']['모양'] == [True, True, False, False]),
        ('사진 날짜가 오늘이 아니면 안 채움', '오늘' in (o['B'] or '')),
        ('다른 통신사 사진이면 안 채움', 'KT' in (o['C'] or '')),
        ('단위 「원」이면 만원으로 바꿔 넣음', o['D'] == [1, 23]),
        ('비용: 입력 100만·출력 10만 토큰 = 6달러 = 8,700원 (Opus 5.5 4/20달러 · 환율 1,450)', round(o['풀']['달러'], 4) == 6.0 and o['풀']['원'] == 8700),
        ('출력이 잘리면 「사진 나눠서 다시」', '나눠' in (o['큰'] or '')),
    ]
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('사진 읽기 ' + 이름)
except Exception:
    print(r.stdout[-300:], r.stderr[-800:]); 실패.append('사진 읽기 (node)')
try:
    from playwright.sync_api import sync_playwright
    가짜 = open(os.path.join(ROOT, 'tests', '가짜폴더.js'), encoding='utf-8').read()
    def AI응답(통신사, 날짜, 행):
        return {'model': 'claude-opus-5-5', 'stop_reason': 'end_turn', 'usage': {'input_tokens': 6900, 'output_tokens': 5400},
                'content': [{'type': 'text', 'text': json.dumps({'단가표인가': True, '통신사': 통신사, '날짜': 날짜, '개통방식': '구분없음', '단위': '만원',
                             '표제목': f'{통신사} 시험', '행': 행, '못읽은것': [], '메모': ''}, ensure_ascii=False)}]}
    with sync_playwright() as p:
        b = p.chromium.launch()
        cx = b.new_context(); cx.add_init_script(날짜고정('2026-11-27')); cx.add_init_script(가짜)
        받은 = []
        def AI(route):
            q = route.request; 몸 = json.loads(q.post_data); h = q.headers
            받은.append({'키': h.get('authorization'), 'x키': h.get('x-api-key'), '베타': h.get('anthropic-beta', ''), '판': h.get('anthropic-version'), '브라우저': h.get('anthropic-dangerous-direct-browser-access'),
                        '종류': 몸['messages'][0]['content'][0]['source']['media_type']})
            # 새 사용자 키는 Bearer + oauth 베타일 때만 받는 서버로 흉내 (11-27 「invalid x-api-key」 사고)
            if not ((h.get('authorization') or '').startswith('Bearer sk-ant-usr') and 'oauth-2025-04-20' in h.get('anthropic-beta', '')):
                route.fulfill(status=401, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'type': 'error', 'error': {'type': 'authentication_error', 'message': 'invalid x-api-key'}})); return
            LG = 'LG' in 몸['messages'][0]['content'][1]['text']
            몸2 = AI응답('LG', '2026-11-27', [{'기종': 'S26', '사진글자': 'S26', '칸': [{'구간': '115', '채널': '', '신규': 23, 'MNP': 79, '기변': 58, '흐림': ['MNP']}]}]) if LG \
                else AI응답('KT', '2026-11-26', [{'기종': '갤럭시 S26 256GB', '사진글자': 'S26', '칸': [{'구간': '120K', '채널': '', '신규': 30, 'MNP': 70, '기변': 50, '흐림': []}]}])
            route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(몸2, ensure_ascii=False))
        cx.route('https://api.anthropic.com/**', AI)
        pg = cx.new_page(); 오류 = []; pg.on('pageerror', lambda e: 오류.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); pg.wait_for_timeout(500)
        pg.evaluate("localStorage.setItem('참셈_AI키','sk-ant-usr01-test-1234')"); pg.click('#보스보기')
        pg.evaluate("(async()=>{ window.폴더 = 가짜폴더('호갱약방 단가표', [await 표사진('LG_단가표.png','LG 단가표 11/27')]); await 폴더연결됨(window.폴더, true); })()")
        pg.wait_for_timeout(1500)
        LG상태 = pg.evaluate("단가사진.목록.map(x=>x.상태)")
        나란히 = pg.evaluate("document.querySelector('.사진나란히').classList.contains('있음') && !!document.querySelector('#사진판 img')")
        기억 = pg.evaluate("localStorage.getItem('참셈_AI인증')")
        # 지난 값은 칸 밖 회색 글씨로만 — 칸 안(placeholder·value)에 없음
        지난칸 = pg.evaluate("""(()=>{ const x=[...document.querySelectorAll('input.단가칸')].find(e=>e.dataset.path===JSON.stringify(['유통망','S26','1',1]));
          return x && {값:x.value, 자리:x.getAttribute('placeholder'), 아래:(x.nextElementSibling||{}).textContent||'', 못:x.classList.contains('표-못읽음')}; })()""")
        색칸 = pg.evaluate("document.querySelectorAll('input.단가칸.표-흐림').length")
        비용 = pg.evaluate("단가사진.목록[0].비용 && 단가사진.목록[0].비용.원")
        pg.evaluate("(async()=>{ 폴더.파일들.push(await 표사진('KT_단가표.png','KT 단가표 11/26')); })()")
        pg.wait_for_timeout(6000)
        KT상태 = pg.evaluate("단가사진.목록[1] && [단가사진.목록[1].상태, 단가사진.목록[1].막힘]")
        pg.evaluate("사진날짜확인(단가사진.목록[1].id)"); pg.wait_for_timeout(300)
        KT값 = pg.evaluate("단가표칸읽기(단가편집.초안,['유통망','갤럭시 S26 256GB','120K',1])")
        pg.evaluate("단가편집시작('LG')"); 출처 = pg.input_value('#단가출처')
        pg.click('#단가저장'); pg.wait_for_timeout(300)
        안저장 = pg.evaluate("!단가표들['LG_오프라인_2026-11-27']")       # 「대조했습니다」 안 하면 저장 안 됨
        LG남음 = pg.evaluate("typeof LG확인남음==='function' ? LG확인남음() : 0")   # LG는 사진 확인 칸을 다 봐야 저장 (지시 18-2) — 여기서는 사람이 다 확인했다고 침
        pg.evaluate("if(LG확인.상태){ LG확인.상태.묶음.forEach(x=>x.끝=true); LG확인.상태.칸들.forEach(x=>x.끝=true); }")
        pg.check('#단가대조'); pg.click('#단가저장'); pg.wait_for_timeout(500)
        저장본 = pg.evaluate("(async()=>Promise.all(폴더.하위['참셈_저장본'].파일들.map(async f=>[f.name, await f.text()])))()")
        cx2 = b.new_context(); cx2.add_init_script(날짜고정('2026-11-27')); cx2.add_init_script(가짜)
        q = cx2.new_page(); q.on('dialog', lambda d: d.accept())
        q.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); q.wait_for_timeout(500)
        지운뒤 = q.evaluate("!!단가표들['LG_오프라인_2026-11-27']")
        q.evaluate("(async(글)=>{ const f=가짜폴더('호갱약방 단가표',[]); const d=await f.getDirectoryHandle('참셈_저장본',{create:true}); for(const [n,t] of 글) d.파일들.push(new File([t],n,{type:'application/json'})); await 폴더연결됨(f,true); })", 저장본)
        q.wait_for_timeout(500)
        되살림 = q.evaluate("!!단가표들['LG_오프라인_2026-11-27'] && JSON.parse(localStorage.getItem('참셈_단가표')||'{}')['LG_오프라인_2026-11-27']!=null")
        # 카톡 한 번에 받은 3장(LG 단가표 2장 + LG 유선 정책 1장) → 한 번에 묶어 읽기 · 유선 정책은 따로
        cx3 = b.new_context(); cx3.add_init_script(날짜고정('2026-11-27')); cx3.add_init_script(가짜)
        묶받음 = []
        def AI3(route):
            몸 = json.loads(route.request.post_data); 그림 = [x for x in 몸['messages'][0]['content'] if x['type'] == 'image']
            묶받음.append(len(그림))
            결과 = {'단가표인가': True, '표종류': '휴대폰 단가표', '통신사': 'LG', '날짜': '2026-11-27', '개통방식': '구분없음', '단위': '만원', '표제목': 'LG ver.47',
                  '사진별': [{'번호': 1, '표종류': '휴대폰 단가표', '통신사': 'LG', '날짜': '2026-11-27', '개통방식': '구분없음', '채널': '', '표제목': 'LG ver.47'},
                           {'번호': 2, '표종류': '휴대폰 단가표', '통신사': 'LG', '날짜': '2026-11-27', '개통방식': '구분없음', '채널': '', '표제목': 'LG ver.47'},
                           {'번호': 3, '표종류': '유선 정책', '통신사': 'LG', '날짜': '2026-11-17', '개통방식': '모름', '채널': '', '표제목': 'LG 유선 정책'}],
                  '이통사지원금기준': {'글': '115군 기준', '월정액': None},
                  '행': [{'사진번호': 1, '기종': 'S26', '사진글자': 'S26', '출고가': 1254000, '이통사지원금': {'MNP': 600000, '기변': 600000}, '칸': [{'구간': '115', '채널': '', '신규': 23, 'MNP': 81, '기변': None, '흐림': []}]},
                         {'사진번호': 2, '기종': '플립8-256', '사진글자': '플립8', '출고가': 1633000, '이통사지원금': {'MNP': 500000, '기변': 500000}, '칸': [{'구간': '115', '채널': '', '신규': 23, 'MNP': 60, '기변': 56, '흐림': []}]}],
                  '못읽은것': [], '메모': ''}
            route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'},
                          body=json.dumps({'model': 'claude-opus-5-5', 'stop_reason': 'end_turn', 'usage': {'input_tokens': 20000, 'output_tokens': 9000}, 'content': [{'type': 'text', 'text': json.dumps(결과, ensure_ascii=False)}]}, ensure_ascii=False))
        cx3.route('https://api.anthropic.com/**', AI3)
        r3 = cx3.new_page(); 오류3 = []; r3.on('pageerror', lambda e: 오류3.append(str(e))); r3.on('dialog', lambda d: d.accept())
        r3.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); r3.wait_for_timeout(500)
        r3.evaluate("localStorage.setItem('참셈_AI키','sk-ant-usr01-x'); localStorage.setItem('참셈_AI키만료','2026-12-02')"); r3.click('#보스보기')
        r3.evaluate("공개상태.묶음={수집시각:'2026-11-27T06:40:00+09:00',출처상태:{},값:[{종류:'공통지원금',통신사:'LG',기종:'갤럭시 S26',구간:'~13.5만원',유형:'번이',값:600000,출처:'스마트초이스',url:'u',시각:'2026-11-27T06:40:00+09:00'}]}; 공개_다시준비(); 사진설정그리기();")
        만료알림 = r3.evaluate("(document.getElementById('키만료알림')||{}).textContent||''")
        r3.evaluate("(async()=>{ const f=가짜폴더('호갱약방 단가표',[await 표사진('KakaoTalk_261127_135035_01.png','LG 1'), await 표사진('KakaoTalk_261127_135035_11.png','LG 2'), await 표사진('KakaoTalk_261127_135035_21.png','LG 유선')]); await 폴더연결됨(f,true); })()")
        r3.wait_for_timeout(2000)
        묶상태 = r3.evaluate("단가사진.목록.map(x=>x.상태)")
        묶값 = r3.evaluate("[단가표칸읽기(단가편집.초안,['유통망','S26','115',1]), 단가표칸읽기(단가편집.초안,['유통망','플립8-256','115',1])]")
        묶비용 = r3.evaluate("단가사진.목록.map(x=>x.비용 && (x.비용.묶음?'묶음':x.비용.원))")
        카톡판정 = r3.evaluate("(공개상태.준비.칸['공통지원금|LG|갤럭시 S26|~13.5만원|번이']||{}).판정")
        자동칸 = r3.evaluate("($('carrier').value='SK', 폼다시그리기(true), $('wantPath').value='공통지원금', $('want').value='갤럭시 S26', 상태.사람[0]=Object.assign(상태.사람[0]||{}, {요금제정가:115000}), 공개칸채우기(), [$('mnp_LG').value, ($('mnpHint_LG')||{}).textContent||''])")
        r3.evaluate("localStorage.setItem('참셈_AI키만료','2026-12-20'); 사진설정그리기();")
        먼만료 = r3.evaluate("!document.getElementById('키만료알림')")
        # 보스 보기 꺼짐이면 키·사진 칸이 안 보임
        보스끔 = pg.evaluate("document.body.classList.remove('boss'); getComputedStyle(document.getElementById('사진받기').closest('.card')).display")
        # [지시 26] 두 종류 키를 「사진 읽기 설정」 칸에 직접 넣고 저장 → 사진 읽기. 가짜 서버는 엄격: usr 키는 Bearer+oauth 베타만, api 키는 x-api-key만 받음
        두키 = {}
        for 키 in ['sk-ant-usr01-AbCd_ef-1234', 'sk-ant-api03-AbCd_ef-5678']:
            cxk = b.new_context(); cxk.add_init_script(날짜고정('2026-11-27')); cxk.add_init_script(가짜); 받k = []
            def 만들기(키, 받k):
              def AIk(route, *_):
                  h = route.request.headers; 몸 = json.loads(route.request.post_data); 받k.append({'키': h.get('authorization'), 'x키': h.get('x-api-key')})
                  됨 = ((h.get('authorization') or '') == 'Bearer ' + 키 and 'oauth-2025-04-20' in h.get('anthropic-beta', '') and not h.get('x-api-key')) if 'usr' in 키 \
                      else (h.get('x-api-key') == 키 and not h.get('authorization'))
                  if not 됨:
                      route.fulfill(status=401, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'type': 'error', 'error': {'type': 'authentication_error', 'message': 'invalid x-api-key'}})); return
                  route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'},
                                body=json.dumps(AI응답('LG', '2026-11-27', [{'기종': 'S26', '사진글자': 'S26', '칸': [{'구간': '115', '채널': '', '신규': 23, 'MNP': 79, '기변': 58, '흐림': []}]}]), ensure_ascii=False))
              return AIk
            cxk.route('https://api.anthropic.com/**', 만들기(키, 받k))
            rk = cxk.new_page(); 창k = []; 오류k = []; rk.on('dialog', lambda d, 창k=창k: (창k.append(d.message), d.accept())); rk.on('pageerror', lambda e, 오류k=오류k: 오류k.append(str(e)))
            rk.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); rk.wait_for_timeout(400)
            rk.click('#보스보기'); rk.click('#사진설정틀 summary'); rk.fill('#AI키입력', 키); rk.click('#사진설정 button:has-text("저장")'); rk.wait_for_timeout(200)
            저장키 = rk.evaluate("사진_AI키()")
            rk.evaluate("(async()=>{ const f=가짜폴더('호갱약방 단가표',[await 표사진('LG_단가표.png','LG 단가표 11/27')]); await 폴더연결됨(f, true); })()"); rk.wait_for_timeout(1500)
            두키['usr' if 'usr' in 키 else 'api'] = {'저장': 저장키 == 키, '경고창': 창k, '상태': rk.evaluate("단가사진.목록.map(x=>x.상태)"),
                '첫머리': ('Bearer' if 받k and 받k[0]['키'] else 'x-api-key' if 받k and 받k[0]['x키'] else None), '401': max(0, len(받k) - 2), '기억': rk.evaluate("localStorage.getItem('참셈_AI인증')"), '오류': 오류k,
                '안내': rk.inner_text('#사진설정')}
            cxk.close()
        b.close()
    줄 = [
        ('폴더 연결 → 오늘 사진 자동으로 읽어 채움', LG상태 == ['채움']),
        ('사진과 채운 표를 나란히', 나란히),
        (f'AI가 흐리다고 한 칸 색 표시 ({색칸}칸)', 색칸 == 1),
        ('사진 1장 비용을 원으로 표시 (LG는 같은 사진을 두 번 따로 읽어 비용 두 번 — 지시 18-2)', 비용 == 2 * round((6900 * 4 + 5400 * 20) / 1e6 * 1450)),
        ('나중에 들어온 사진도 자동으로 (폴더 감시)', KT상태 is not None and KT상태[0] == '멈춤' and '오늘' in KT상태[1]),
        ('날짜 다른 사진은 사람이 확인해야 채움', KT값 == 70),
        ('출처 자동 기록 (사진 이름 · AI 읽기)', 'LG_단가표.png' in 출처 and 'AI 읽기' in 출처),
        ('「대조했습니다」 없이는 저장 안 됨 (기존 규칙 유지)', 안저장),
        ('저장할 때 폴더 「참셈_저장본」에도 json', [n for n, _ in 저장본] == ['prices_2026-11-27_LG.json']),
        ('크롬 기록 지운 뒤 폴더 다시 연결 → 되살림', (not 지운뒤) and 되살림),
        ('AI 요청: 새 사용자 키(sk-ant-usr…) → Authorization: Bearer · API 판·브라우저 머리글·jpg로 줄여 보냄', 받은 and all(x['키'] == 'Bearer sk-ant-usr01-test-1234' and x['x키'] is None and 'oauth-2025-04-20' in x['베타'] and x['판'] == '2026-10-21' and x['브라우저'] == 'true' and x['종류'] == 'image/jpeg' for x in 받은)),
        ('된 인증 방식을 기억 (다음부터 401 없이 한 번에)', 기억 == 'Bearer'),
        ('[지시 26] 「sk-ant-usr-」 키를 설정 칸에 넣고 저장 → 받아 줌 · Authorization: Bearer로 첫 요청부터 · 사진 읽어 채움 · 경고창 0', 두키['usr']['저장'] and not 두키['usr']['경고창'] and 두키['usr']['첫머리'] == 'Bearer' and 두키['usr']['상태'] == ['채움'] and 두키['usr']['기억'] == 'Bearer' and not 두키['usr']['오류']),
        ('[지시 26] 「sk-ant-api-」 키도 그대로 → x-api-key로 첫 요청부터 · 사진 읽어 채움 · 경고창 0', 두키['api']['저장'] and not 두키['api']['경고창'] and 두키['api']['첫머리'] == 'x-api-key' and 두키['api']['상태'] == ['채움'] and 두키['api']['기억'] == 'x-api-key' and not 두키['api']['오류']),
        ('보스 보기 꺼지면 AI 키·사진 칸 안 보임', 보스끔 == 'none'),
        ('[LG ver.47 사고] 지난 값은 칸 밖 회색 글씨로만 — 칸 안(placeholder·값)에 없음 · 못 읽은 칸은 빨간 점선', 지난칸 and 지난칸['값'] == '' and 지난칸['자리'] is None and '지난' in 지난칸['아래'] and 지난칸['못']),
        ('카톡 한 번에 받은 3장 → AI 요청 한 번(사진 3장)으로 묶어 읽음 + LG라 같은 묶음을 한 번 더 따로 읽음', 묶받음 == [3, 3]),
        ('유선(인터넷·TV) 정책 사진은 「따로」 — 휴대폰 단가표 2장만 채움', 묶상태 == ['채움', '채움', '따로'] and 묶값 == [81, 60]),
        ('묶음 비용은 첫 장에 한 번만 (LG 두 번 읽기 비용 포함)', 묶비용[0] == 2 * round((20000 * 4 + 9000 * 20) / 1e6 * 1450) and 묶비용[1:] == ['묶음', '묶음']),
        ('사진의 이통사지원금 = 스마트초이스 → 「확인됨」 → 번호이동 LG 칸 자동 채움', 카톡판정 == '확인됨' and 자동칸[0] == '600000' and '확인됨' in 자동칸[1] and '카톡 단가표' in 자동칸[1]),
        ('AI 키 만료 7일 전부터 보스 보기에 알림 (5일 남음 → 알림 · 23일 남음 → 없음)', '5일 뒤' in 만료알림 and 먼만료),
        ('묶음 화면 오류 0', not 오류3),
        ('화면 오류 0', not 오류),
    ]
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('사진 읽기 ' + 이름)
except ImportError:
    print('   (브라우저 부분 건너뜀 — playwright 없음)')

# 16. 최신판 받기 (더블클릭) — 파일 모양만 검사 (윈도우에서만 실제로 돎)
제목('16. 최신판 받기 — 더블클릭 파일')
bat = open(os.path.join(ROOT, '최신판으로_바꾸기.bat'), 'rb').read()
ps1 = open(os.path.join(ROOT, 'tools', 'update.ps1'), 'rb').read()
판 = open(os.path.join(ROOT, 'chamsem', '판.js'), encoding='utf-8').read()
import re as _re3
줄 = [
    ('.bat: 영문만 · 윈도우 줄바꿈(CRLF)', all(c < 128 for c in bat) and b'\r\n' in bat and b'\n' not in bat.replace(b'\r\n', b'')),
    ('.bat: tools\\update.ps1 을 부름', b'tools\\update.ps1' in bat),
    ('update.ps1: UTF-8 BOM (윈도우 파워셸 5.1이 한글을 읽게)', ps1.startswith(b'\xef\xbb\xbf')),
    ('update.ps1: 변수·함수 이름은 영문', not _re3.findall(r'\$[가-힣]|function [가-힣]', ps1.decode('utf-8-sig'))),
    ('update.ps1: 토큰은 저장소 밖(%APPDATA%)에만', 'APPDATA' in ps1.decode('utf-8-sig') and not _re3.search(r'gh[pousr]_[A-Za-z0-9]{20,}|github_pat_', ps1.decode('utf-8-sig'))),
    ('update.ps1: 돌고 있는 .bat은 덮어쓰지 않음', "/XF '최신판으로_바꾸기.bat'" in ps1.decode('utf-8-sig')),
    ('판.js: 저장소 판은 null (받으면 덮어씀)', 'var 받은판 = null;' in 판),
    ('update.ps1: 압축은 UTF-8로 풀기(한글 파일 이름) + 받은 파일 차단 풀기', 'ExtractToDirectory($zipPath, $dest, [Text.Encoding]::UTF8)' in ps1.decode('utf-8-sig') and 'Unblock-File' in ps1.decode('utf-8-sig') and 'Expand-Archive' not in ps1.decode('utf-8-sig')),
    ('open_chamsem.bat(「참셈 열기」): 영문 · CRLF · -Open → 새 ZIP·토큰으로 최신판 → 크롬으로 참셈 · 처음에 바탕화면 아이콘 「참셈 열기」', (lambda z: all(c < 128 for c in z) and b'\n' not in z.replace(b'\r\n', b'') and b'-Open' in z)(open(os.path.join(ROOT, 'open_chamsem.bat'), 'rb').read()) and all(k in ps1.decode('utf-8-sig') for k in ['function Open-Chamsem', "참셈 열기.lnk", 'zip_applied.txt', "'open_chamsem.bat'"])),
    ('ZIP_update.bat: 토큰 없이 브라우저로 받은 ZIP으로 바꾸기 (영문 · CRLF · -Zip auto)', (lambda z: all(c < 128 for c in z) and b'\n' not in z.replace(b'\r\n', b'') and b'-Zip auto' in z and b'tools\\update.ps1' in z)(open(os.path.join(ROOT, 'ZIP_update.bat'), 'rb').read())),
]
for 이름, ok in 줄:
    print(f"   {'✔' if ok else '✘'} {이름}")
    if not ok: 실패.append('최신판 받기 ' + 이름)

# 17. 셀프 문진 — 만든 파일 동기화 · 손님 폰 화면(아이폰·갤럭시) · 상담사 대기 손님 → 불러오기 → 같이 채우기 → 문진 확정 → 진단
제목('17. 셀프 문진 (손님 폰 → CRM 「접수」 → 상담사 확정)')
r = subprocess.run(['node', os.path.join(ROOT, 'tools', 'build_munjin.js'), '--check'], cwd=ROOT, capture_output=True, text=True)
print('   ' + r.stdout.strip())
if r.returncode != 0: 실패.append('문진 파일 동기화 (node tools/build_munjin.js)')
목록글 = open(os.path.join(ROOT, 'chamsem', 'data', '문진목록.js'), encoding='utf-8').read()
if _re3.search(r'"RB"|마진|유통망', 목록글): print('   ✘ 문진목록에 단가(RB) 냄새'); 실패.append('문진목록 RB')
try:
    from playwright.sync_api import sync_playwright
    가짜서버 = open(os.path.join(ROOT, 'tests', '가짜문진서버.js'), encoding='utf-8').read()
    PNG = __import__('base64').b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')
    with sync_playwright() as p:
        b = p.chromium.launch()
        폰결과 = {}
        for 기기 in ['iPhone 13', 'Galaxy S9+']:
            cx = b.new_context(**p.devices[기기]); cx.add_init_script(가짜서버)
            pg = cx.new_page(); 오류 = []; pg.on('pageerror', lambda e: 오류.append(str(e)))
            pg.goto('file://' + os.path.join(ROOT, 'chamsem', '문진.html').replace('\\', '/')); pg.wait_for_timeout(300)
            시작막힘 = pg.is_disabled('#다음')
            pg.check('#동의1'); pg.click('#다음')
            pg.fill('#입력', '홍길동'); pg.click('#다음')
            pg.fill('#입력', '01012345678'); 전화 = pg.input_value('#입력'); pg.click('#다음')
            pg.click('.고르기 button:has-text("KT")'); pg.wait_for_timeout(400)
            전 = pg.evaluate("문진_정확도(문).정확도")
            pg.set_input_files('#사진파일', {'name': '요금.png', 'mimeType': 'image/png', 'buffer': PNG}); pg.wait_for_timeout(1500)
            후 = pg.evaluate("문진_정확도(문).정확도")
            pg.click('.고르기 button:has-text("저 혼자")'); pg.wait_for_timeout(300)
            for _ in range(14):
                h = pg.inner_text('h1')
                if '다 됐어요' in h: break
                pg.click('#모름' if '데이터' in h else '#다음'); pg.wait_for_timeout(120)
            가로넘침 = pg.evaluate("document.documentElement.scrollWidth > innerWidth")
            pg.click('#다음'); pg.wait_for_timeout(500)
            받 = pg.evaluate("window.__받은")
            완료 = '접수됐어요' in pg.inner_text('body')
            폰결과[기기] = dict(시작막힘=시작막힘, 전화=전화, 전=전, 후=후, 가로넘침=가로넘침, 완료=완료, 받=받, 오류=오류)
            cx.close()
        # 상담사 — 폰에서 제출된 문진을 가짜 CRM이 목록으로 돌려줌
        제출문진 = json.loads(json.dumps(폰결과['iPhone 13']['받']['제출'][0]))
        제출문진['답'].pop('결합', None)          # 꼭 채울 칸 하나를 비워 둠 → 확정 잠김이 보여야 함
        cx = b.new_context(viewport={'width': 1250, 'height': 1000}); cx.add_init_script(날짜고정('2026-11-20'))
        보낸 = []
        def CRM(route):
            j = json.loads(route.request.post_data); 보낸.append(j)
            몸 = {'ok': True, 'rows': [{'receipt_id': 'J1', '접수일시': '2026-11-20 10:31', '고객명': '홍길동', '연락처': '010-1234-5678', '정확도': 70, 'munjin': 제출문진}]} \
                if j.get('action') == 'munjin_list' else {'ok': True, 'status': '상담'}
            route.fulfill(status=200, content_type='application/json', body=json.dumps(몸, ensure_ascii=False))
        cx.route('https://script.google.com/**', CRM)
        pg = cx.new_page(); 오류 = []; pg.on('pageerror', lambda e: 오류.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); pg.wait_for_timeout(500)
        pg.evaluate("localStorage.setItem('참셈_CRM', JSON.stringify({url:'https://script.google.com/macros/s/T/exec', token:'tok'}))")
        pg.evaluate("탭열기('in')"); pg.click('text=대기 손님 새로 고침'); pg.wait_for_timeout(400)
        pg.click('#대기손님 button:has-text("불러오기")'); pg.wait_for_timeout(400)
        색 = pg.evaluate("Object.fromEntries([...document.querySelectorAll('[data-m][class*=\"문-\"]')].map(e=>[e.dataset.m,[...e.classList].find(c=>c.startsWith('문-'))]))")
        확정막힘 = pg.evaluate("document.querySelector('#대기손님 button.act').disabled")
        pg.evaluate('run()'); 진단막힘 = '확인 필요 — 아래 칸을 몰라' in pg.inner_text('#rx') and pg.evaluate("!!window.__진단 && window.__진단.R === null && 고객데이터만들기() !== null")
        pg.evaluate("탭열기('in')")
        남은필수 = pg.evaluate("문_남은().필수")
        for k in 남은필수:
            el = f'[data-m="{k}"]'
            if k == 'bundle': pg.select_option(el, 'KT_총액결합')
            elif k == 'netOn': pg.select_option(el, '0')
            elif k.endswith('.선약'): pg.select_option(el, '0')
            else: pg.fill(el, '0' if '할부' in k else '69000')
        확정열림 = not pg.evaluate("document.querySelector('#대기손님 button.act').disabled")
        pg.click('#대기손님 button.act'); pg.wait_for_timeout(600)
        확정보냄 = [x for x in 보낸 if x.get('action') == 'munjin_done']
        진단됨 = pg.evaluate("!!(window.__진단 && window.__진단.R)")
        b.close()
    줄 = []
    for 기기, o in 폰결과.items():
        제 = o['받']['제출'][0] if o['받']['제출'] else {'답': {}}
        줄 += [
            (f'{기기}: 동의 전에는 시작 안 됨 · 전화번호 자동 모양', o['시작막힘'] and o['전화'] == '010-1234-5678'),
            (f'{기기}: 사진 한 장 → 정확도 {o["전"]}% → {o["후"]}%', o['후'] > o['전'] + 30),
            (f'{기기}: 「모름」은 빈칸과 따로 저장', 제['답'].get('사람.0.데이터', {}).get('상태') == '모름' and '지금폰' not in 제['답']),
            (f'{기기}: 사진에서 채운 칸은 출처 「사진」', 제['답'].get('사람.0.요금제', {}).get('출처') == '사진'),
            (f'{기기}: 제출 → 접수 화면 · 가로로 안 넘침 · 화면 오류 0', o['완료'] and not o['가로넘침'] and not o['오류']),
            (f'{기기}: 사진은 줄여서 jpg로 · 동의 같이 보냄', o['받']['사진'] and o['받']['사진'][0]['종류'] == 'image/jpeg' and o['받']['사진'][0]['동의'] is True),
        ]
    줄 += [
        ('상담사: 불러오면 빈칸·모름·사진 칸 색', {'문-빈칸', '문-모름', '문-사진'} <= set(색.values())),
        ('상담사: 꼭 채울 칸이 남으면 「문진 확정」 잠김 · 진단은 멈추지 않고 「확인 필요 — 이유」 (손님 화면도 열림, 베타)', 확정막힘 and 진단막힘),
        ('상담사: 같이 채우면 확정 열림 → CRM에 확정 보냄 → 진단', 확정열림 and len(확정보냄) == 1 and 확정보냄[0]['receipt_id'] == 'J1' and 진단됨),
        ('상담사 화면 오류 0', not 오류),
    ]
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('셀프 문진 ' + 이름)
except ImportError:
    print('   (브라우저 부분 건너뜀 — playwright 없음)')

# 18. 문진 사전 — 질문마다 이름·문구·답 형식·참셈 칸·필수·가중치·사진 · 판 번호(예전 판 읽힘) · 사전에서 자동 생성 · 참셈 칸↔질문 양방향
제목('18. 문진 사전 (판 · 양방향 연결 · 대기 순번)')
js = r"""
const M=require('./chamsem/문진.js');const S=M.문진_사전;
const 형식=['글','전화','고르기','사진','요금제','할부','약정','결합','인터넷','희망폰','지금폰','확인'];
const 빠짐=[];const 이름들=new Set();
S.항목.forEach(h=>{ if(이름들.has(h.이름)) 빠짐.push('겹친 이름 '+h.이름); 이름들.add(h.이름);
  if(h.질문!==false && !['사진','확인'].includes(h.답형식) && !h.문구) 빠짐.push(h.이름+' 문구');
  if(!형식.includes(h.답형식)) 빠짐.push(h.이름+' 답형식');
  if(!Array.isArray(h.참셈칸)) 빠짐.push(h.이름+' 참셈칸');
  if(typeof h.필수!=='boolean') 빠짐.push(h.이름+' 필수');
  if(!(typeof h.가중치==='number' || (h.가중치 && typeof h.가중치.사람몫==='number'))) 빠짐.push(h.이름+' 가중치');
  if(typeof h.사진!=='boolean') 빠짐.push(h.이름+' 사진');
  if(!h.짧게) 빠짐.push(h.이름+' 짧게'); });
const 합=[1,2,3,4,5,6].map(n=>{const 문=M.문진_새로('m');M.문진_답(문,'인원',n);return Math.round(Object.values(M.문진_무게(문)).reduce((a,b)=>a+b,0)*1000)/1000;});
const v1={판:'참셈 문진 v1',세션:'mold123',시작:'2026-11-27T01:00:00Z',동의:{개인정보:true,혜택:null,시각:'x'},
  답:{이름:{값:'예전손님',상태:'답',출처:'손님'},연락처:{값:'010-1111-2222',상태:'답',출처:'손님'},통신사:{값:'SK',상태:'답',출처:'손님'},'사람.0.요금제':{값:{이름:null,정가:69000},상태:'답',출처:'손님'},'사람.0.선약':{값:null,상태:'모름',출처:'손님'}},사진:[],다름:[]};
const 다=M.문진_다듬기(v1), 입=M.문진을입력으로(v1);
const 문=M.문진_새로('m'); M.문진_답(문,'통신사','KT'); M.문진_답(문,'결합',{있음:false,이름:null}); M.문진_모름(문,'사람.0.선약');
const 요=M.문진_요약(문);
console.log(JSON.stringify({판:S.판,빠짐,합,v1:[다.판,다.원래판,다.답['사람.0.요금제']&&다.답['사람.0.요금제'].값.정가,입.사람[0].요금제정가,입.표시['사람.0.선약'],M.문진_검사(다).된다],
  요약:[요.includes('통신사 KT'),요.includes('결합 없음'),요.includes('모름 1칸')],
  사전형식:[...new Set(M.문진_질문목록((()=>{const x=M.문진_새로('m');M.문진_답(x,'인원',2);return x})()).map(q=>q.종류))]}));
"""
r = subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True)
try:
    o = json.loads(r.stdout)
    줄 = [
        (f"사전 판 {o['판']} · 질문마다 이름·문구·답 형식·참셈 칸·필수·가중치·사진 다 있음", not o['빠짐']),
        ('가중치 합 = 100 (가족 1~6명)', o['합'] == [100] * 6),
        ('예전 판(v1) 문진도 읽힘 → 올리기·다듬기·상담사 칸', o['v1'] == ['참셈 문진 v2', '참셈 문진 v1', 69000, 69000, '모름', True]),
        ('CRM 문진표 열이 사전에서 만들어짐 (짧은 이름 · 모름 수)', all(o['요약'])),
    ]
    if o['빠짐']: print('   빠짐: ' + ', '.join(o['빠짐']))
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('문진 사전 ' + 이름)
    사전형식 = o['사전형식']
except Exception:
    print(r.stdout[-300:], r.stderr[-800:]); 실패.append('문진 사전 (node)'); 사전형식 = []
try:
    from playwright.sync_api import sync_playwright
    가짜서버 = open(os.path.join(ROOT, 'tests', '가짜문진서버.js'), encoding='utf-8').read()
    with sync_playwright() as p:
        b = p.chromium.launch()
        # 손님 폰: 사전의 답 형식마다 화면 그리는 틀이 있음 · 화면 순서 = 사전 순서
        cx = b.new_context(**p.devices['iPhone 13']); cx.add_init_script(가짜서버)
        pg = cx.new_page(); pg.goto('file://' + os.path.join(ROOT, 'chamsem', '문진.html').replace('\\', '/')); pg.wait_for_timeout(300)
        폰틀 = pg.evaluate("Object.keys(입력틀)")
        폰순서 = pg.evaluate("(()=>{문.답['인원']={값:2,상태:'답',출처:'손님'};return 질문들().map(q=>q.키)})()")
        사전순서 = pg.evaluate("문진_펼친사전({답:{인원:{값:2,상태:'답'}}}).filter(h=>h.질문!==false).map(h=>h.이름)")
        cx.close()
        # 상담사: 6명 문진을 불러와 칸을 찾음 (대기 목록은 일부러 섞어서 돌려줌)
        def 문진(이름, 시각):
            return {'판': '참셈 문진 v2', '세션': 'm' + 이름, '시작': 시각, '동의': {'개인정보': True, '혜택': None, '시각': 시각},
                    '답': {'이름': {'값': 이름, '상태': '답', '출처': '손님'}, '연락처': {'값': '010-1234-5678', '상태': '답', '출처': '손님'},
                          '인원': {'값': 6, '상태': '답', '출처': '손님'}}, '사진': [], '다름': []}
        행 = [{'receipt_id': 'J3', '접수일시': '2026-11-20 10:40', '고객명': '셋째', '연락처': '010-1234-5678', '정확도': 10, 'munjin': 문진('셋째', 'c')},
             {'receipt_id': 'J1', '접수일시': '2026-11-20 10:05', '고객명': '첫째', '연락처': '010-1234-5678', '정확도': 10, 'munjin': 문진('첫째', 'a')},
             {'receipt_id': 'J2', '접수일시': '2026-11-20 10:21', '고객명': '둘째', '연락처': '010-1234-5678', '정확도': 10, 'munjin': 문진('둘째', 'b')}]
        cx = b.new_context(viewport={'width': 1250, 'height': 1000}); cx.add_init_script(날짜고정('2026-11-20'))
        cx.route('https://script.google.com/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'rows': 행}, ensure_ascii=False)))
        pg = cx.new_page(); 오류 = []; pg.on('pageerror', lambda e: 오류.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); pg.wait_for_timeout(500)
        pg.evaluate("localStorage.setItem('참셈_CRM', JSON.stringify({url:'https://script.google.com/macros/s/T/exec', token:'tok'}))")
        pg.evaluate("탭열기('in')"); pg.click('text=대기 손님 새로 고침'); pg.wait_for_timeout(400)
        순번글 = pg.evaluate("[...document.querySelectorAll('#대기손님 tr')].slice(1).map(t=>t.querySelector('.대기순번').textContent+' '+t.querySelector('td b:nth-of-type(2)').textContent)")
        pg.click('#대기손님 button:has-text(\"불러오기\")'); pg.wait_for_timeout(400)
        양방향 = pg.evaluate("""(()=>{
          const 사전칸 = new Set(문진_펼친사전({답:{인원:{값:6,상태:'답'}}}).flatMap(h=>h.참셈칸)); const 상담사만 = new Set(문진_상담사만칸());
          const 있나 = c => c==='people' ? !!document.getElementById('people') : !!(document.querySelector(`[data-m="${c}"]`) || document.getElementById(c));
          const 화면에없음 = [...사전칸].filter(c=>!있나(c));
          const 화면칸 = new Set([...document.querySelectorAll('#in [data-m]')].map(e=>e.dataset.m));
          const 사전에없음 = [...화면칸].filter(c=>!사전칸.has(c) && !상담사만.has(c));
          return {화면에없음, 사전에없음, 화면칸수:화면칸.size, 사전칸수:사전칸.size};
        })()""")
        b.close()
    줄 = [
        ('손님 폰: 사전의 답 형식마다 화면 틀이 있음', set(사전형식) <= set(폰틀)),
        ('손님 폰: 질문 순서 = 사전 순서 (가족은 한 명씩)', 폰순서 == 사전순서 and 폰순서.index('사람.0.할부') < 폰순서.index('사람.1.요금제')),
        (f"사전 → 상담사 칸: 사전의 참셈 칸 {양방향['사전칸수']}개가 전부 상담사 화면에 있음", not 양방향['화면에없음']),
        (f"상담사 칸 → 사전: 문진 칸 {양방향['화면칸수']}개가 전부 사전 질문에 이어짐", not 양방향['사전에없음']),
        ('대기 손님: 제출 순서 = 대기 순번 (1번 첫째 · 2번 둘째 · 3번 셋째)', 순번글 == ['1번 첫째', '2번 둘째', '3번 셋째']),
        ('화면 오류 0', not 오류),
    ]
    if 양방향['화면에없음'] or 양방향['사전에없음']: print(f"   화면에 없음 {양방향['화면에없음']} · 사전에 없음 {양방향['사전에없음']}")
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('문진 사전 ' + 이름)
except ImportError:
    print('   (브라우저 부분 건너뜀 — playwright 없음)')

# 19. 통신사 공개 정보 — 수집 읽기(저장한 페이지로 구조 확인) · 팩트체크 규칙 · CRM 보관 · 상담사 화면 자동값·사람이 고침·다름 멈춤·처방전 표시
제목('19. 통신사 공개 정보 (자동 수집 · 팩트체크)')
js = r"""
const P=require('./chamsem/공개정보.js');
const v=(출처,값,o={})=>({종류:'공통지원금',통신사:'KT',기종:'갤럭시 S26',구간:'~13.5만원',유형:'번이',값,출처,url:'u',시각:'2026-11-27T06:40:00+09:00',...o});
const 둘같음=P.공개_대조([v('공식',600000),v('스마트초이스',600000)]);
const 다름=P.공개_대조([v('스마트초이스',600000),v('제로노트(캡처)',550000)]);
const 하나=P.공개_대조([v('스마트초이스',600000)]);
const 변동=P.공개_대조([v('스마트초이스',600000)],[v('스마트초이스',450000)]);
const 묶=(값,날)=>({수집시각:날+'T06:40:00+09:00',출처상태:{},값});
const 구간들=['~3.9만원','~11만원','~13.5만원'].map((g,i)=>v('스마트초이스',[200000,500000,600000][i],{구간:g}));
const 준=P.공개_준비(묶(구간들,'2026-11-27'),'2026-11-27'), 지남=P.공개_준비(묶(구간들,'2026-11-23'),'2026-11-27');
const q=정가=>P.공개_공통지원금(준,{통신사:'KT',기종:'갤럭시 S26',유형:'번이',요금제정가:정가});
const 다준=P.공개_준비({...묶(구간들,'2026-11-27'),추가값:[v('제로노트(캡처)',580000)]},'2026-11-27');
const 이준=P.공개_준비(묶(['~11만원','~13.5만원'].map((g,i)=>v('스마트초이스',[500000,0][i],{통신사:'SK',구간:g})),'2026-11-27'),'2026-11-27');
const 이=P.공개_공통지원금(이준,{통신사:'SK',기종:'갤럭시 S26',유형:'번이',요금제정가:129000});
const 비=P.공개_요금제비교([{통신사:'SK',이름:'베스트 Max',월:129000},{통신사:'SK',이름:'라이트 69',월:99000},{통신사:'KT',이름:'없는요금제',월:1}],JSON.parse(require('fs').readFileSync('data/carriers.json','utf8')).plans);
const k=o=>Object.values(o)[0];
console.log(JSON.stringify({둘같음:[k(둘같음).판정,k(둘같음).값],다름:[k(다름).판정,k(다름).값],하나:k(하나).판정,변동:[k(변동).변동,k(변동).전날],
  구간:[q(39000).값,q(100000).값,q(115000).값,q(200000).값,q(null).값],지남:[P.공개_공통지원금(지남,{통신사:'KT',기종:'갤럭시 S26',유형:'번이',요금제정가:115000}).값,지남.지남],
  다른출처:[P.공개_공통지원금(다준,{통신사:'KT',기종:'갤럭시 S26',유형:'번이',요금제정가:115000}).값,P.공개_공통지원금(다준,{통신사:'KT',기종:'갤럭시 S26',유형:'번이',요금제정가:115000}).판정],
  비교:[비.같음,비.가격다름.length,비.표에없음.length], 이상:[이.값, !!이.이상]}));
"""
r = subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True)
try:
    o = json.loads(r.stdout)
    줄 = [
        ('두 출처가 같으면 「확인됨」', o['둘같음'] == ['확인됨', 600000]),
        ('하나라도 다르면 「다름」 → 값 안 씀', o['다름'] == ['다름', None]),
        ('출처 하나면 「한곳만」', o['하나'] == '한곳만'),
        ('전날보다 10만 원 넘게 바뀌면 「변동」', o['변동'] == [True, 450000]),
        ('손님 요금제 정가 → 그 요금 구간의 공통지원금 (정가 모르면 비움)', o['구간'] == [200000, 500000, 600000, 600000, None]),
        ('수집한 지 3일 넘으면 지난 값 안 씀 (확인 필요)', o['지남'] == [None, True]),
        ('제로노트 캡처가 다르면 그 칸 「다름」 → 비움', o['다른출처'] == [None, '다름']),
        ('요금표 비교: 같음·가격 다름·요금표에 없음', o['비교'] == [1, 1, 1]),
        ('윗 요금 구간이 아래보다 적으면 「이상」 → 자동으로 안 채움 (스마트초이스 SK 최고 구간 0원 같은 경우)', o['이상'] == [None, True]),
    ]
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('공개 정보 ' + 이름)
except Exception:
    print(r.stdout[-300:], r.stderr[-800:]); 실패.append('공개 정보 (node)')
r = subprocess.run(['node', os.path.join(ROOT, 'tests', 'crm_문진시험.js')], cwd=ROOT, capture_output=True, text=True)
try:
    o = json.loads(r.stdout)
    ok = o.get('공개없음') is None and o.get('공개') == [True, 1, True, 1254000, False, False]
    print(f"   {'✔' if ok else '✘'} CRM 보관: 액션이 올리고(public_put) 매장이 받음(public_get) · 토큰 틀리면·형식 틀리면 거절")
    if not ok: 실패.append('공개 정보 CRM 보관')
except Exception:
    print(r.stderr[-500:]); 실패.append('공개 정보 CRM 보관')
wf = open(os.path.join(ROOT, '.github', 'workflows', 'public-data.yml'), encoding='utf-8').read()
ok = 'schedule:' in wf and 'cron:' in wf and 'tools/공개정보/수집.js' in wf and 'secrets.CRM_TOKEN' in wf and 'sk-ant' not in wf
print(f"   {'✔' if ok else '✘'} 매일 예약 실행(깃허브 액션) · 비밀값은 저장소 비밀값에서만")
if not ok: 실패.append('공개 정보 예약 실행 파일')
try:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        # 수집이 깨졌는지: 저장해 둔 스마트초이스 결과 페이지에 수집기와 같은 뽑기()를 돌림
        pg = b.new_page()
        pg.set_content(open(os.path.join(ROOT, 'tests', '공개정보_보기', '스마트초이스_갤럭시S26.html'), encoding='utf-8').read(), wait_until='domcontentloaded')
        뽑 = pg.evaluate("(" + subprocess.run(['node', '-e', "process.stdout.write(require('./tools/공개정보/스마트초이스.js').뽑기.toString())"], cwd=ROOT, capture_output=True, text=True).stdout + ")()")
        pg.close()
        print(f"   {'✔' if not 뽑['문제'] and len(뽑['구간']) == 7 and 뽑['출고가'] == {'SK': 1254000, 'KT': 1254000, 'LG': 1254000} else '✘'} 스마트초이스 결과 표 읽기 (구조가 바뀌면 여기서 빨간불 · 매일 수집도 끝 코드 2로 알림): 구간 {len(뽑['구간'])} · 문제 {뽑['문제']}")
        if 뽑['문제'] or len(뽑['구간']) != 7: 실패.append('공개 정보 스마트초이스 구조')
        # 상담사 화면
        def 값(c, 기, g, 유, 원, 출처='스마트초이스'):
            return {'종류': '공통지원금', '통신사': c, '기종': 기, '구간': g, '유형': 유, '값': 원, '출처': 출처, 'url': 'https://www.smartchoice.or.kr/x', '시각': '2026-11-20T06:40:00+09:00', '요금제': {'이름': 'x', '월': 1}}
        묶 = {'수집시각': '2026-11-20T06:40:00+09:00', '출처상태': {'스마트초이스': {'상태': '됨', '말': '기종 1/1'}, 'KT 공식': {'상태': '막힘', '말': '봇 확인'}},
             '값': [값(c, '갤럭시 S26', g, 유, 원) for c in ['SK', 'KT', 'LG'] for g, 원 in [('~11만원', 500000), ('~13.5만원', 600000)] for 유 in ['기변', '번이']]
                  + [값('LG', '갤럭시 S26', '~13.5만원', '번이', 650000, '공식')], '전날값': [값('SK', '갤럭시 S26', '~13.5만원', '번이', 450000)]}
        cx = b.new_context(viewport={'width': 1250, 'height': 1000}); cx.add_init_script(날짜고정('2026-11-20'))
        cx.route('https://raw.githubusercontent.com/**', lambda r: r.abort())   # 진짜 오늘 수집본이 섞이지 않게
        cx.route('https://script.google.com/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'data': 묶} if 'public_get' in r.request.post_data else {'ok': True, 'rows': []}, ensure_ascii=False)))
        pg = cx.new_page(); 오류 = []; pg.on('pageerror', lambda e: 오류.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); pg.wait_for_timeout(400)
        pg.evaluate("localStorage.setItem('참셈_CRM', JSON.stringify({url:'https://script.google.com/macros/s/T/exec', token:'tok'}))")
        pg.evaluate("공개받기()"); pg.wait_for_timeout(400)
        pg.evaluate("""preset('NEW',false); $('carrier').value='KT'; $('bundle').value=''; $('netOn').value='0'; 폼다시그리기(false); 상태.사람=[];
          addPerson({이름:'손님',요금제정가:115000,나이:30,선약:false,월할부금:0,할부잔액:0,선약경과월:'',약정개월:24,공시지원금:'',지원금사용일수:'',약정시작:'',유예:'없음',유예금액:'',유예기존약정시작:'',월데이터GB:10});
          $('want').value='갤럭시 S26'; 폼다시그리기(true);""")
        자동 = pg.evaluate("[$('subsidy').value, $('mnp_SK').value, $('mnp_LG').value]")
        힌트 = pg.evaluate("[$('mnpHint_SK').innerText, $('mnpHint_LG').innerText]")
        pg.evaluate("탭열기('in')"); pg.fill('#subsidy', '550000')
        pg.evaluate('run()')
        R = pg.evaluate("(()=>{const R=window.__진단.R,f=n=>[...R.계산됨,...R.못함].find(x=>x.이름===n);return {기변:[f('기기변경 (새 폰)').상태, f('기기변경 (새 폰)').기기&&f('기기변경 (새 폰)').기기.공통출처], SK:[f('번호이동 → SK').상태, f('번호이동 → SK').기기&&f('번호이동 → SK').기기.공통출처], LG:f('번호이동 → LG').상태}})()")
        pg.click('#보스보기'); pg.evaluate("탭열기('price')"); 판 = pg.inner_text('#공개판')
        with cx.expect_page() as 새창: pg.evaluate('처방전열기()')
        처 = 새창.value; 처.wait_for_timeout(900); 처.select_option('#갈래고르기', '번호이동 → SK'); 처글 = 처.inner_text('body')
        b.close()
    줄 = [
        ('공통지원금 칸이 자동값으로 채워짐 (요금 구간 ~13.5만원)', 자동[0] == '600000' and 자동[1] == '600000'),
        ('출처끼리 다른 칸(LG)은 비워 둠 → 「확인 필요」', 자동[2] == '' and '다릅니다' in 힌트[1]),
        ('전날보다 10만 원 넘게 바뀐 칸은 「변동」 표시', '변동' in 힌트[0]),
        ('사람이 고친 값은 「사람이 고침」으로 남음', R['기변'][0] == '계산됨' and '사람이 고침' in (R['기변'][1] or '')),
        ('자동값 갈래는 출처·시각을 들고 계산', R['SK'][0] == '계산됨' and (R['SK'][1] or '').startswith('공개정보 · 스마트초이스 · 11월 20일 06:40')),
        ('다름 → 그 갈래 멈춤 (번호이동 → LG)', R['LG'] == '확인필요'),
        ('보스 보기: 출처 상태 · 다름은 출처별 값을 나란히', 'KT 공식' in 판 and '막힘' in 판 and '650,000원' in 판 and '600,000원' in 판),
        ('처방전: 「공통지원금 ○월 ○일 ○시 통신사 공개 기준」', '공통지원금: 11월 20일 06:40 통신사 공개 기준 (스마트초이스)' in 처글),
        ('화면 오류 0', not 오류),
    ]
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('공개 정보 ' + 이름)
except ImportError:
    print('   (브라우저 부분 건너뜀 — playwright 없음)')

# 20. AI 상담사 브리핑 — 숫자는 참셈 엔진만 (대본 틀에 숫자 없음 · 자막 숫자는 전부 손님 데이터에 있음) · 한약방 화면 · 목소리
제목('20. 브리핑 대본 · 한약방 화면 · 목소리 (숫자는 엔진만)')
js = r"""
const B=require('./chamsem/브리핑.js');const c=require('./chamsem/load.js')();c.run('기준일=\"2026-11-20\"');
const 말표=[[0,'영'],[1,'일'],[11,'십일'],[10000,'만'],[15000,'만 오천'],[1080000,'백팔만'],[24353,'이만 사천삼백오십삼'],[110000000,'일억 천만']].map(([n,w])=>B.브리핑_숫자말(n)===w);
const 틀에숫자=Object.entries(B.브리핑_틀).filter(([k,t])=>/\d/.test(t)).map(([k])=>k);
const 기=(통,기종,o={})=>({통신사:통,결합:null,기간:24,추가할인:[],유선:{있음:false,속도:500,요금:0,iptv:0},기종,구간:null,채널:'SK-T2',개통방식:'공통지원금',할부개월:'24',켜진정책:[],
  공통지원금이동:{SK:'600000',KT:'600000',LG:'600000'},공통지원금입력:'600000',사람:[{이름:'손님',요금제정가:115000,나이:30,선약:false,월할부금:0,할부잔액:0,약정개월:24,유예:'없음',월데이터GB:10,지금폰:'IP 15 PRO 256G',폰상태:'B+'}],...o});
const 경우=[기('KT','갤럭시 S26'),기('SK','갤럭시 S26 울트라'),기('LG',null),기('알뜰',null,{사람:[{이름:'손님',요금제정가:20000,나이:30,선약:false,월할부금:0,할부잔액:0,약정개월:24,유예:'없음',월데이터:3}]})];
const 결과=경우.map(입=>{ if(!입.구간 && 입.기종) 입.구간=c.run('구간추정')(입.통신사,115000);
  const R=c.run('갈래들')(입); const d=c.run('고객용결과')(입,R,{오늘:'2026-11-20',고객명:'홍길동',공시취득일:'2026-11-16',공시기한:3,단가표:[]});
  const 대=B.브리핑_대본(d); const 글=대.장면.map(s=>s.글).join(' '), 말=대.장면.map(s=>s.말).join(' ');
  const 데숫자=new Set(); JSON.stringify(d).replace(/\d+/g,m=>{데숫자.add(String(+m));return m;});
  [d.갈래.length,d.못함.length,(d.단서||[]).length].forEach(n=>데숫자.add(String(n)));   // 길 가짓수·못 센 수 = 엔진 목록의 개수
  const 글숫자=(글.match(/\d[\d,]*/g)||[]).map(x=>String(+x.replace(/,/g,'')));
  const 이름들=[d.기준일,...d.갈래.map(g=>g.이름),...d.갈래.filter(g=>g.기기).map(g=>g.기기.기종)].join(' ');
  const 남은말=말.replace(/[A-Za-z가-힣]*\d+[A-Za-z]*/g,m=>이름들.includes(m)?'':m);
  return {장면:대.장면.length, 빠짐:대.장면.flatMap(s=>s.빠짐), 낯선숫자:글숫자.filter(n=>!데숫자.has(n)), 말에숫자:/\d/.test(남은말),
    걸림:c.run('고객데이터검사')({글,말}), 추천:d.추천, 처방없음:대.장면.some(s=>/처방없음/.test(s.틀)), 처방:대.장면.some(s=>/^처방(초기없음)?$/.test(s.틀)),
    검사:B.브리핑_검사(대,d).통과, 종류:대.장면.map(s=>s.종류).join(','), 끝말:대.장면[대.장면.length-1].글,
    얼림:Object.isFrozen(대.장면[1])&&Object.isFrozen(대.장면[1].그래픽),
    바꿔치기:(()=>{ const d2=JSON.parse(JSON.stringify(d)); d2.기준선.총액+=1000; if(d2.갈래[0]) d2.갈래[0].아낌+=1000; return B.브리핑_검사(대,d2).통과; })(),
    영상:대.장면.filter(s=>s.영상).map(s=>s.번호+':'+s.영상).join(','), 갈래수:d.갈래.length};
});
console.log(JSON.stringify({말표,틀에숫자,결과}));
"""
r = subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True)
try:
    o = json.loads(r.stdout)
    rs = o['결과']
    줄 = [
        ('숫자를 우리말로 읽기 (영·십일·만 오천·백팔만·일억 천만 …)', all(o['말표'])),
        ('문장 틀에 숫자가 하나도 없음 — 숫자는 슬롯으로만', not o['틀에숫자']),
        (f'대본 {len(rs)}가지 손님 · 빈 슬롯 없음', all(not x['빠짐'] for x in rs)),
        ('자막의 숫자는 전부 엔진이 낸 손님 데이터에 있는 숫자', all(not x['낯선숫자'] for x in rs)),
        ('목소리 글에는 숫자가 없음 (전부 우리말로 · 기종 이름 빼고)', all(not x['말에숫자'] for x in rs)),
        ('마진·RB·도매 말 없음', all(not x['걸림'] for x in rs)),
        ('추천이 있으면 처방(1등 길·이유·주의 날짜) · 없으면 ⑤ 대신 「지금 그대로가 가장 좋습니다」', all((x['추천'] and x['처방']) or (not x['추천'] and x['처방없음']) for x in rs) and any(x['처방없음'] for x in rs)),
        ('[지시 23] 6장면 순서: ①인사·오늘 말씀 ②지금 그대로 ③○가지 길 ④총액 막대 ⑤처방 ⑥상담사와 함께', all(x['종류'] == '인사,지금,가짓수,막대,처방,마무리' for x in rs)),
        ('[지시 23] 마지막 말 「최종 금액은 개통 전 상담사와 한 번 더 확인합니다」', all('최종 금액은 개통 전 상담사와 한 번 더 확인합니다' in x['끝말'] for x in rs)),
        ('[지시 23] 읽기 전 자동 검사 통과 (숫자 = 엔진 결과) · 숫자를 바꿔치기하면 검사가 막음 · 대본은 얼려서 못 고침', all(x['검사'] and not x['바꿔치기'] and x['얼림'] for x in rs)),
        ('[지시 23] 영상 자리는 ①인사 ③약장 ⑥마무리 (+ 지금 그대로) — 숫자 없는 고정 대본만', all(x['영상'] in ('1:인사,3:약장,6:마무리', '1:인사,3:약장,5:그대로,6:마무리') for x in rs)),
    ]
    if not o['말표'] or o['틀에숫자'] or any(x['낯선숫자'] for x in rs): print('   ', o['틀에숫자'], [x['낯선숫자'] for x in rs])
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('브리핑 ' + 이름)
except Exception:
    print(r.stdout[-300:], r.stderr[-800:]); 실패.append('브리핑 (node)')
try:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        cx = b.new_context(viewport={'width': 1280, 'height': 800}); cx.add_init_script(날짜고정('2026-11-20'))
        cx.add_init_script("window.브리핑목소리={말한것:[],말하기(t){this.말한것.push(t);return new Promise(r=>setTimeout(r,60));},멈춤(){}};")
        pg = cx.new_page(); 오류 = []; pg.on('pageerror', lambda e: 오류.append(str(e)))
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); pg.wait_for_timeout(400)
        pg.evaluate("""preset('NEW',false); $('carrier').value='KT'; $('bundle').value=''; $('netOn').value='0'; 폼다시그리기(false); 상태.사람=[];
          addPerson({이름:'손님',요금제정가:115000,나이:30,선약:false,월할부금:0,할부잔액:0,선약경과월:'',약정개월:24,공시지원금:'',지원금사용일수:'',약정시작:'',유예:'없음',유예금액:'',유예기존약정시작:'',월데이터GB:10});
          $('want').value='갤럭시 S26'; 폼다시그리기(true); $('subsidy').value='600000'; $('mnp_SK').value='600000'; $('mnp_LG').value='600000'; $('고객명').value='홍길동'; run();""")
        with cx.expect_page() as 새창: pg.evaluate('브리핑열기()')
        w = 새창.value; w.on('pageerror', lambda e: 오류.append(str(e)))
        # 4.5초 고정 대기는 기계가 느릴 때 아슬아슬해 붙었다 떨어졌다 했습니다(12-06·08) — 다 읽을 때까지 최대 12초 기다립니다 (기준은 그대로: 전 장면을 읽어야 통과)
        for _ in range(40):
            w.wait_for_timeout(300)
            if w.evaluate("!!(window.브리핑목소리 && window.대본 && 대본.장면 && window.브리핑목소리.말한것.length >= 대본.장면.length)"): break
        w.wait_for_timeout(300)
        말한것 = w.evaluate("window.브리핑목소리.말한것"); 장면수 = w.evaluate("대본.장면.length")
        스크립트 = w.eval_on_selector_all('script[src]', "ss=>ss.map(s=>s.getAttribute('src'))")
        w.evaluate("멈춤(); 보이기(대본.장면.findIndex(s=>s.그래픽.종류==='약장'))"); w.wait_for_timeout(300)
        서랍 = w.evaluate("[document.querySelectorAll('.서랍').length, document.querySelectorAll('.서랍.열림').length]")
        w.evaluate("보이기(대본.장면.findIndex(s=>/^처방(초기없음)?$/.test(s.틀)))"); w.wait_for_timeout(300)
        인장 = w.evaluate("!!document.querySelector('.인장')")
        w.evaluate("보이기(대본.장면.findIndex(s=>s.종류==='막대'))"); w.wait_for_timeout(300)
        막대 = w.evaluate("[document.querySelectorAll('.막대줄').length, document.querySelectorAll('.막대줄.기준').length, document.querySelectorAll('.막대줄.추천').length]")
        w.evaluate("자세히()"); w.wait_for_timeout(200); 자세히글 = w.inner_text('#자세히판') if w.evaluate("$('자세히판').classList.contains('열림')") else ''
        n0 = len(w.evaluate("window.브리핑목소리.말한것")); w.evaluate("다시듣기()"); w.wait_for_timeout(1800)
        다시 = w.evaluate("window.브리핑목소리.말한것"); 다시들음 = len(다시) == n0 + 1 and 다시[-1] == w.evaluate("대본.장면[지금].말")
        그림장면 = w.evaluate("대본.장면.map((s,i)=>{보이기(i);return window.__브리핑.그림으로?1:0}).join('')")
        검사통과 = w.evaluate("window.__브리핑검사.통과")
        # 손님 화면 「브리핑 보기」 → 브리핑 열리고 바로 읽음 (앞서 연 브리핑 창은 닫고)
        아바타 = w.evaluate("[!!document.querySelector('.액자 .빈아바타'), document.querySelector('.아바타말').innerText]")
        글 = w.inner_text('body'); w.close()
        with cx.expect_page() as 손창: pg.evaluate('손님화면열기()')
        sw = 손창.value; sw.wait_for_timeout(1500)
        with cx.expect_page() as 브창: sw.click('#브리핑단추')
        bw = 브창.value
        for _ in range(40):
            bw.wait_for_timeout(300)
            if bw.evaluate("!!(window.브리핑목소리 && window.대본 && 대본.장면 && window.브리핑목소리.말한것.length >= 대본.장면.length)"): break
        bw.wait_for_timeout(300)
        손님브리핑 = [bw.evaluate("window.브리핑목소리.말한것.length"), bw.evaluate("대본.장면.length")]
        b.close()
    줄 = [
        (f'상담사 「브리핑」 → 장면 {장면수}개를 차례로 · 목소리가 전부 읽음', len(말한것) == 장면수 and 장면수 >= 5),
        ('브리핑 화면은 손님용 데이터만 (엔진·단가표 안 불러옴)', 스크립트 == ['고객받기.js', '브리핑.js']),
        ('약장 서랍 — 갈래마다 한 칸 · 지금 갈래만 열림', 서랍[0] >= 3 and 서랍[1] == 1),
        ('처방 장면 인장(處方)', 인장),
        (f'④ 길별 총액 막대 — 지금 그대로 + 길들 ({막대[0]}줄) · 1등 길 색', 막대[0] >= 3 and 막대[1] == 1 and 막대[2] == 1),
        ('「이 부분 자세히」 — 그 장면 숫자 표가 열림', '총액' in 자세히글 or '지금 그대로' in 자세히글),
        ('「다시 듣기」 — 지금 장면을 한 번 더 읽음', 다시들음),
        (f'영상 전에는 ①③⑥ 장면에 한의사 그림 + 글자 ({그림장면})', 그림장면 == '101001'),
        ('읽기 전 숫자 검사 통과 (화면)', 검사통과),
        ('손님 화면 「한의사 브리핑 보기」 → 브리핑이 열리고 처음부터 끝까지 읽음', 손님브리핑[0] == 손님브리핑[1] and 손님브리핑[1] == 6),
        ('아바타 자리는 비워 둠 (가상 한의사 영상 준비 중)', 아바타[0] and '가상 한의사' in 아바타[1]),
        ('화면에 마진·RB·도매 글자 없음 · 화면 오류 0', not any(x in 글 for x in ['마진', 'RB', '도매']) and not 오류),
    ]
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('브리핑 ' + 이름)
except ImportError:
    print('   (브라우저 부분 건너뜀 — playwright 없음)')

# 21. 단가표 사진 정답지 — 실제 카톡 사진 12장(2026-11-27)을 AI로 읽은 결과를 칸마다 정답과 대조 (tools/단가표정답대조.js)
제목('21. 단가표 사진 정답지 (칸별 일치율)')
import tempfile, shutil as _sh21
def _대조(폴더):
    r = subprocess.run(['node', 'tools/단가표정답대조.js', 폴더, '--json', os.path.join(폴더, '_결과.json')], cwd=ROOT, capture_output=True, text=True)
    try: return r.returncode, json.load(open(os.path.join(폴더, '_결과.json'), encoding='utf-8')), r.stdout
    except Exception: return r.returncode, None, r.stdout + r.stderr
가 = tempfile.mkdtemp()
try:
    os.makedirs(os.path.join(가, '사진')); os.makedirs(os.path.join(가, '응답'))
    for f in ['KakaoTalk_261127_000001_01.png', 'KakaoTalk_261127_000001_11.png']: open(os.path.join(가, '사진', f), 'wb').write(b'\x89PNG')
    결 = {'단가표인가': True, '표종류': '휴대폰 단가표', '통신사': 'LG', '날짜': '2026-11-27', '개통방식': '구분없음', '단위': '만원', '표제목': 'LG ver.47',
         '사진별': [{'번호': 1, '표종류': '휴대폰 단가표', '통신사': 'LG', '날짜': '2026-11-27', '개통방식': '구분없음', '채널': '', '표제목': 'LG'},
                  {'번호': 2, '표종류': '유선 정책', '통신사': 'LG', '날짜': '2026-11-17', '개통방식': '모름', '채널': '', '표제목': 'LG 유선'}],
         '이통사지원금기준': {'글': '', '월정액': None},
         '행': [{'사진번호': 1, '기종': 'S26', '사진글자': 'S26', '출고가': None, '이통사지원금': {'MNP': None, '기변': None}, '칸': [{'구간': '115', '채널': '', '신규': 23, 'MNP': 99, '기변': 58, '흐림': []}]}],
         '못읽은것': [], '메모': ''}
    json.dump({'model': 'claude-opus-5-5', 'stop_reason': 'end_turn', 'usage': {'input_tokens': 10000, 'output_tokens': 5000}, 'content': [{'type': 'text', 'text': json.dumps(결, ensure_ascii=False)}]},
              open(os.path.join(가, '응답', 'KakaoTalk_261127_000001.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    답 = {'날짜': '2026-11-27', '사진': {'KakaoTalk_261127_000001_01.png': {'표종류': '휴대폰 단가표', '통신사': 'LG'}, 'KakaoTalk_261127_000001_11.png': {'표종류': '유선 정책', '통신사': 'LG'}},
          '칸': [{'통신사': 'LG', '경로': ['유통망', 'S26', '115', 0], '값': 23}, {'통신사': 'LG', '경로': ['유통망', 'S26', '115', 1], '값': 81}, {'통신사': 'LG', '경로': ['유통망', 'S26', '1', 1], '값': 73}]}
    json.dump(답, open(os.path.join(가, '정답.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    끝1, o1, 글1 = _대조(가)
    결['행'][0]['칸'][0]['MNP'] = 81
    json.dump({'model': 'claude-opus-5-5', 'stop_reason': 'end_turn', 'usage': {'input_tokens': 10000, 'output_tokens': 5000}, 'content': [{'type': 'text', 'text': json.dumps(결, ensure_ascii=False)}]},
              open(os.path.join(가, '응답', 'KakaoTalk_261127_000001.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    끝2, o2, 글2 = _대조(가)
finally:
    _sh21.rmtree(가, ignore_errors=True)
줄 = [
    ('도구: 카톡 같은 시각 2장 = 한 묶음 · 저장된 AI 응답으로 대조 (AI 안 부름)', o1 and o1['사진'] == 2 and o1['묶음'] == 1 and o1['응답'] == 1),
    ('도구: 사진 분류 대조 (휴대폰 단가표 · 유선 정책)', o1 and all(x['맞음'] for x in o1['분류'])),
    ('도구: 칸별 맞음·틀림·못 읽음 · 틀린 칸이 있으면 빨간불', o1 and o1['통']['LG'] == {'정답': 3, '맞음': 1, '틀림': 1, '못읽음': 1} and 끝1 == 1 and '사진 81 · AI 99' in 글1),
    ('도구: 틀린 칸 0이면 통과 (못 읽은 칸은 확인 필요로 따로 셈)', o2 and o2['전체']['틀림'] == 0 and o2['못읽음'] == 1 and 끝2 == 0),
]
for 이름, ok in 줄:
    print(f"   {'✔' if ok else '✘'} {이름}")
    if not ok: 실패.append('정답지 ' + 이름)
# 실제 사진 (11-27 · 12장)
실폴더 = os.path.join(ROOT, 'tests', '정답지_단가표', '2026-11-27')
실답 = json.load(open(os.path.join(실폴더, '정답.json'), encoding='utf-8'))
실사진 = [f for f in os.listdir(os.path.join(실폴더, '사진')) if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp'))]
실응답 = os.listdir(os.path.join(실폴더, '응답')) if os.path.isdir(os.path.join(실폴더, '응답')) else []
print(f"   · 실제 사진 {len(실사진)}/{len(실답['사진'])}장 · AI 응답 {len(실응답)}/6묶음 · 정답 칸 {len(실답['칸'])}개 (LG 486칸: 보스 확인 5 + Claude 판독 481)")
if 실사진 and 실응답:
    끝, o, 글 = _대조(실폴더)
    try: os.remove(os.path.join(실폴더, '_결과.json'))
    except Exception: pass
    if o:
        for c, v in o['통'].items(): print(f"   · {c}: 정답 {v['정답']} · 맞음 {v['맞음']} · 틀림 {v['틀림']} · 못 읽음 {v['못읽음']}")
    ok = 끝 == 0
    print(f"   {'✔' if ok else '✘'} 실제 사진: 틀린 칸 0 · 사진 분류 틀림 0")
    if not ok: 실패.append('정답지 실제 사진 틀린 칸')
else:
    print('   ⚠ 실제 사진 대조는 아직 못 함 — AI 응답 없음 (이 작업 환경에 AI 키 없음) → 저장소 비밀값 ANTHROPIC_API_KEY + Actions 「단가표 사진 정답지 대조」')

# 22. 엔진 로드맵 0단계 — 경우의 수 지도 · 코드 감사(탐침) · 커버리지 2종 · 빈칸 순위 · 현황판 일곱 숫자
제목('22. 경우의 수 지도 · 커버리지 · 점수판 (엔진 로드맵 0단계)')
r = subprocess.run(['node', os.path.join(ROOT, 'tools', '지도', '점수판.js'), '--check'], cwd=ROOT, capture_output=True, text=True)
try:
    o = json.loads(r.stdout.strip().splitlines()[-1]); n = o['숫자']
    지 = n['지도커버리지']; 손 = n['손님커버리지']
    print(f"   · 지도 커버리지 {지['점수']*100:.1f}% (칸 {지['전체']}: 계산함 {지['계산함']} · 어림 {지['어림']} · 못함 {지['못함']} · 자료없음 {지['자료없음']})")
    print(f"   · 손님 커버리지 {손['완전']}/{손['유형']} 완전 · 해당 칸 평균 {손['칸평균']*100:.1f}% · 골든 {n['골든']['통과']}/{n['골든']['전체']} · 빈칸 null {n['창고빈칸']['null']} · 신선도 {n['자료신선도']['싱싱']}/{n['자료신선도']['전체']}")
    줄 = [
        (f"탐침 {n['탐침']['칸']}칸 — 엔진을 실제로 돌린 결과가 지도의 상태와 같음", n['탐침']['다름'] == 0 and n['탐침']['칸'] >= 40),
        ('지도 문서·빈칸 순위·현황판 점수판이 계산과 같음 (node tools/지도/점수판.js)', not o['문제']),
    ]
    for 이름, ok in 줄:
        print(f"   {'✔' if ok else '✘'} {이름}")
        if not ok: 실패.append('지도 ' + 이름)
    for x in o['문제']: print('     ✘ ' + x[:300])
except Exception as e:
    print(r.stdout[-500:], r.stderr[-800:]); 실패.append('지도·점수판 (node)')

# 22-2. 질문 목록 — 지도 축마다 알아야 할 것 · 문진 사전에 「있음」이 정말 있는지 · 문서가 계산과 같은지
rr = subprocess.run(['node', 'tools/지도/질문목록.js', '--check'], cwd=ROOT, capture_output=True, text=True)
try: o = json.loads(rr.stdout)
except Exception: o = {'같': False, '문제': [rr.stderr[-300:]], '있음': 0, '없음': 0}
ok = o['같'] and not o['문제']
print(f"   {'✔' if ok else '✘'} 질문 목록: 알아야 할 것 {o['있음'] + o['없음']}개 (문진에 있음 {o['있음']} · 없음 {o['없음']}) · 모든 축에 질문 · 「있음」은 문진 사전에 실제로 있음 · docs/질문_목록.md 최신" + ('' if ok else f"  {o['문제']}"))
if not ok: 실패.append('질문 목록 (node tools/지도/질문목록.js)')

# 22-3. SK 요약합산본 4장 — 칸마다 액면 + 추가지원금 정책 + 부가합산(·ZEM) = 합계 · 정책·부가가 같은 날 별도정책·부가서비스 사진과 같음
rr = subprocess.run(['node', 'tools/검산/SK요약합산.js', '--check'], cwd=ROOT, capture_output=True, text=True)
try: o = json.loads(rr.stdout)
except Exception: o = {'같': False, '칸수': 0, '맞음': 0, '틀림': [rr.stderr[-300:]]}
ok = o['같'] and not o['틀림'] and o['칸수'] > 200
print(f"   {'✔' if ok else '✘'} SK 요약합산본 검산: 칸 {o['칸수']}개 중 {o['맞음']}개 맞음 (합계 · 추가지원금 정책 = 별도정책 가산 · 부가합산 = 부가서비스) · docs/SK_요약합산_검산.md 최신" + ('' if ok else f"  {o['틀림'][:3]}"))
if not ok: 실패.append('SK 요약합산 검산 (node tools/검산/SK요약합산.js)')

# 22-4. 레인보우 요금제표 14장 판독 ↔ carriers.json
rr = subprocess.run(['node', 'tools/검산/레인보우요금제.js', '--check'], cwd=ROOT, capture_output=True, text=True)
try: o = json.loads(rr.stdout)
except Exception: o = {'같': False, '확인됨': 0, '다름': -1}
ok = o['같'] and o.get('다름') == 0
print(f"   {'✔' if ok else '✘'} 레인보우 요금제표: 확인됨 {o.get('확인됨')} · 다름 {o.get('다름')} · 목록에 없음 {o.get('목록에없음')} · 사진에 없음 {o.get('사진에없음')} · docs/레인보우_요금제_대조.md 최신")
if not ok: 실패.append('레인보우 요금제표 대조 (node tools/검산/레인보우요금제.js)')

# 23. 블랙문 BCRM 엑셀 수집기 — 가짜 BCRM 사이트로 로그인·멈춤(문자 인증·캡차·로그인 실패·차단)·쌓기·엑셀 → 단가표 (진짜 사이트에는 안 감)
제목('23. BCRM 단가표 엑셀 수집 (가짜 사이트)')
rr = subprocess.run(['node', 'tests/bcrm_검사.js'], cwd=ROOT, capture_output=True, text=True, timeout=900)
try: 목록 = json.loads(rr.stdout.strip().split('\n')[-1])
except Exception: 목록 = [{'이름': 'BCRM 검사 실행', 'ok': False, '덧': rr.stderr[-400:]}]
for x in 목록:
    print(f"   {'✔' if x['ok'] else '✘'} {x['이름']}" + ('' if x['ok'] else f"  {x['덧']}"))
    if not x['ok']: 실패.append('BCRM ' + x['이름'])

# 24. 손님 화면 한 장 (chamsem/손님화면.html) — 시험 손님 3명을 상담사 화면에 넣고 「손님에게 보여주기」 → 손님 화면 (브라우저)
제목('24. 손님 화면 한 장 — 시험 손님 3명 (상담사 → 손님 화면)')
import tempfile as _tf
_밖 = _tf.mkdtemp()
rr = subprocess.run([sys.executable, 'tools/시험화면.py', '--밖', _밖], cwd=ROOT, capture_output=True, text=True, timeout=900)
try:
    결 = json.load(open(os.path.join(_밖, '결과.json'), encoding='utf-8'))
    가 = 결[0]
    줄 = [
        ('가) 보스 SK 회선 오늘 해지 비용 = 274,776원 (91,520 + 104,360 + 78,896)', 가['엔진'] and 가['엔진']['관문합'] == 274776),
        ('세 명 모두 진단 잠금 없이 손님 화면까지 열림 · 화면 오류 0', all(not x['잠김'] and not x['화면오류'] for x in 결)),
        ('손님 화면에 RB·마진·리베이트·도매·환수·보스 글자 0', all(not x['손님화면_새는말'] for x in 결)),
        ('총액 숫자를 누르면 계산식(줄마다 출처) + 합계가 엔진 총액과 같음', all('합계' in x['계산식창'] and '출처' in x['계산식창'] for x in 결)),
        ('「예상」 위약금(앱 화면 값이 아닌 참셈 계산)이 든 처음 드는 돈·총액에는 손님 화면에도 「예상」 딱지 — 빠진 카드 0 (가·나는 딱지 있음)', all(x.get('예상빠짐', 1) == 0 for x in 결) and 결[0].get('예상딱지', 0) > 0 and 결[1].get('예상딱지', 0) > 0),
        ('「이 길은요?」 다른 매장 견적 → 몇 등 · 1등과 차이', all('등' in x['이 길은요(월 65,000·처음 0)'] for x in 결)),
        ('다) KT 싱글결합 25% → 지금 그대로가 가장 쌈 (재약정은 지원금 약정 중이라 멈춤)', 결[2]['엔진']['기준선'][1] == 4022400 and any(n.startswith('재약정') and '공통지원금 약정 중' in w for n, w in 결[2]['엔진']['못함'])),
    ]
except Exception as e:
    줄 = [('시험 손님 실행', False)]; print(rr.stdout[-600:], rr.stderr[-600:])
js = ("const m=require('./chamsem/손님화면.js');const d={기간:24,가구:{통신사:'SK'},기준선:{월:50000,총액:1200000},"
      "갈래:[{이름:'A',종류:'유심이동',대상:'KT',월:30000,총액:900000,초기지출:180000,조건:['요금제는 2027-05-01부터 내릴 수 있습니다'],식:[]},{이름:'B',종류:'유심이동',대상:'알뜰폰',월:35000,총액:950000,초기지출:110000,조건:[],식:[]}],못함:[{이름:'C',이유:'x'}],관문:{풀리는날:'2027-09-09'}};"
      "const 대=m.손님_대표길(d);const 견=m.손님_견적순위(d,{월:40000,처음:0});"
      "console.log(JSON.stringify([대.map(x=>x.길?x.길.이름:null),대[3].못함.includes('2027-09-09'),견.총액,견.등,견.차,m.손님_가짓수(d).계산함,m.손님_견적순위(d,{월:0}).오류?1:0]))")
o = json.loads(subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True).stdout)
줄.append(('대표 길 넷 = 가장 싼 A · 통신사 안 바꾸는 = 지금 그대로 · 조건 없는 B · 기다리면 = 「아직 계산 못 함」(해지 비용 0원 날 안내) · 견적 960,000 = 3등 · 1등과 60,000', o == [['A', '지금 그대로', 'B', None], True, 960000, 3, 60000, 3, 1]))
for 이름, ok in 줄:
    print(f"   {'✔' if ok else '✘'} {이름}")
    if not ok: 실패.append('손님 화면 ' + 이름)

# 25. 오늘 단가표 엑셀 넣기 (블랙문 엑셀 견본 3개) — 상담사 화면 ⓪ 「엑셀 넣기」 · 처음 보는 모양 멈춤 · 사진과 칸마다 대조
제목('25. 오늘 단가표 엑셀 넣기 (블랙문 견본 3개 · 사진 대조)')
줄 = []
o = json.loads(subprocess.run(['node', 'tools/엑셀모양만들기.js', '--check'], cwd=ROOT, capture_output=True, text=True).stdout or '{}')
줄.append(('알려진 표 모양(chamsem/data/엑셀모양.js)이 견본 3개에서 만든 것과 같음 (KT_레드 · SK_통합 · ON_LG)', o.get('같') and sorted(o.get('사업자', [])) == ['KT_레드', 'ON_LG', 'SK_통합']))
o = json.loads(subprocess.run(['node', 'tools/검산/엑셀사진대조.js', '--check'], cwd=ROOT, capture_output=True, text=True).stdout or '{}')
줄.append((f"엑셀 ↔ 같은 날 사진 칸마다: KT {o.get('KT',{}).get('같음')}/{o.get('KT',{}).get('비교')} · SK {o.get('SK',{}).get('같음')}/{o.get('SK',{}).get('비교')} · docs/엑셀_사진_대조.md 최신",
           o.get('같') and o.get('KT') == {'비교': 600, '같음': 600} and o.get('SK') == {'비교': 4032, '같음': 4032}))
js = ("const c=require('./chamsem/load.js')();const 머=['모델명','LG-오프라인','','','LG-오프라인','',''];"
      "const 표=b=>({'단가':[['공통지원금 RB','x'],머,['','115군','','',b,'',''],['','신규','MNP','기변','신규','MNP','기변'],['플립8-256 [x]',23,60,56,17,74,48]]});"
      "const a=c.ctx.엑셀로단가표(c.ctx.엑셀표읽기(표('105군')),'2026-11-28','t');"
      "const 겹={'단가':[['공통지원금 RB','x'],['모델명','LG-오프라인','',''],['','105군','95군',''],['','MNP','MNP',''],['플립8-256',74,70]]};"
      "const b=c.ctx.엑셀로단가표(c.ctx.엑셀표읽기(겹),'2026-11-28','t');"
      "console.log(JSON.stringify([a.반영&&a.표.값.RB.유통망['플립8-256']['115'],a.반영&&a.표.값.RB.유통망['플립8-256']['1'],b.반영&&b.표.값.RB.유통망['플립8-256']['1'][1],b.반영&&b.셈.합침.length]))")
o = json.loads(subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True).stdout or 'null')
줄.append(('LG 구간 이름 115군·105군 → 참셈 LG 115그룹·1그룹 · 엑셀 구간 둘(105군 74 · 95군 70)이 한 칸에 겹치면 높은 값 74 + 「구간 합침」 (지시 18-2)', o == [[23, 60, 56], [17, 74, 48], 74, 1]))
js = ("const fs=require('fs');const c=require('./chamsem/load.js')();(async()=>{const 읽=c.ctx.엑셀표읽기(await c.ctx.엑셀격자(new Uint8Array(fs.readFileSync('tests/정답지_단가표/2026-11-27/엑셀/BCRM_SK_통합_2026-11-27.xlsx'))));"
      "c.ctx.__t=c.ctx.엑셀로단가표(읽,'2026-11-27','x').표;const 셈=c.ctx.엑셀로단가표(읽,'2026-11-27','x').셈;c.run('단가표들[단가표키(__t)]=__t');"
      "console.log(JSON.stringify([셈.출고가.찾음.length,셈.출고가.못찾음,(c.run('공시찾기(\"SK\",\"갤럭시 S25 FE\")')||{}).출고가]))})()")
o = json.loads(subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True).stdout or 'null')
줄.append(('엑셀 새 기종 출고가(지시 20): SK 11개 중 9개 스마트초이스 이름과 이어 엔진이 출고가를 씀(예: S25 FE 946,000) · S26 256GB(NEW)·아이폰 17 256GB(스마트초이스에 두 판)은 「출고가 확인 필요」', o == [9, ['갤럭시 S26 256GB(NEW)', '아이폰 17 256GB'], 946000]))
try:
    import tempfile as _tf2, openpyxl as _ox
    _t = _tf2.mkdtemp(); 이상 = os.path.join(_t, '이상한표.xlsx')
    wb = _ox.Workbook(); ws = wb.active; ws.title = '통합'
    for r in [['공통지원금 RB', 'x'], ['모델명', 'SK-T9'], ['', 'Z구간'], ['', '신규'], ['갤럭시', 5]]: ws.append(r)
    wb.save(이상)
    E = os.path.join(ROOT, 'tests', '정답지_단가표', '2026-11-27', '엑셀')
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(); cx = b.new_context(); cx.add_init_script(날짜고정('2026-11-27')); pg = cx.new_page(); 오류 = []
        pg.on('pageerror', lambda e: 오류.append(str(e)))
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html')); pg.wait_for_timeout(500); pg.evaluate('사진받기그리기()')
        pg.set_input_files('#엑셀고르기', [os.path.join(E, f) for f in ['BCRM_KT_레드_2026-11-27.xlsx', 'BCRM_SK_통합_2026-11-27.xlsx', 'BCRM_ON_LG_2026-11-27.xlsx']] + [이상]); pg.wait_for_timeout(3000)
        글 = pg.inner_text('#엑셀결과'); 잠 = pg.evaluate("진단잠금(ISO(new Date())).표들.map(x=>x.통신사+':'+x.상태)")
        KT = pg.evaluate("단가표고르기('KT').표.값.RB.유통망['갤럭시 S26 256GB']['61K']"); 저장 = pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('참셈_단가표')||'{}')).sort()")
        b.close()
    줄 += [
        ('⓪ 「오늘 단가표 엑셀 넣기」: KT 300칸 · SK 3,901칸(빈칸 131 = 확인 필요) → 오늘 표로 저장 · KT·SK 잠금 풀림', '채운 칸 300' in 글 and '채운 칸 3,901' in 글 and 'SK:싱싱' in 잠 and 'KT:싱싱' in 잠 and len(저장) == 2),
        ('엑셀 값이 엔진에 그대로 (KT S26 61K = 7·31·51)', KT == [7, 31, 51]),
        ('ON_LG는 참셈 LG 단가표에 반영 안 함 (LG는 지난 표 그대로)', 'ON_LG' in 글 and 'LG:묵음' in 잠),
        ('처음 보는 표 모양 → 멈추고 머리 칸을 보여 줌', '처음 보는 표 모양이라 멈췄습니다' in 글 and 'SK-T9' in 글),
        ('화면 오류 0', not 오류),
    ]
except Exception as e:
    줄.append(('엑셀 넣기 브라우저 검사 실행', False)); print(e)
for 이름, ok in 줄:
    print(f"   {'✔' if ok else '✘'} {이름}")
    if not ok: 실패.append('엑셀 넣기 ' + 이름)

# 26. LG 단가표 사진 확인 (지시 18-2) — 오늘 사진 두 번 읽기 · 11-26 매장 엑셀 T1 기준 · 확인 필요만 · 저장 막기 · 확정 표 쌓기
제목('26. LG 사진 확인 (두 번 읽기 · 직전 확정 표 비교)')
줄 = []
o = json.loads(subprocess.run(['node', 'tools/LG기준만들기.js', '--check'], cwd=ROOT, capture_output=True, text=True).stdout or '{}')
줄.append(('첫 기준표(11-26 매장 엑셀 T1 · 115→115 · 105·95→1 · 85→2 · 70→3 · 55→4 · 37·33→5 · 겹치면 높은 값) = chamsem/data/LG확정표.js', o.get('같') and o.get('채움') == 360 and o.get('합침') == 20))
o = json.loads(subprocess.run(['node', 'tools/검산/LG사진시험.js', '--check'], cwd=ROOT, capture_output=True, text=True).stdout or '{}')
줄.append((f"오늘 사진 시험: 두 번 읽기 다른 칸 {o.get('두번다름')} · 공통 폭 {o.get('공통폭')}만 {o.get('같은폭')}/{o.get('비교')}칸 · 튀는 칸 {o.get('튐')} (기종 {len(o.get('튀는기종', []))}개) · docs/LG_사진_시험.md 최신",
           o.get('같') and o.get('두번다름') == 0 and o.get('공통폭') == -5 and o.get('같은폭') == 126 and len(o.get('튀는기종', [])) == 10))
try:
    from playwright.sync_api import sync_playwright
    정 = json.load(open(os.path.join(ROOT, 'tests', '정답지_단가표', '2026-11-27', '정답.json'), encoding='utf-8'))
    칸 = [x for x in 정['칸'] if x['통신사'] == 'LG' and x['경로'][0] == '유통망']
    with sync_playwright() as p:
        b = p.chromium.launch(); cx = b.new_context(); cx.add_init_script(날짜고정('2026-11-27')); pg = cx.new_page(); 오류 = []
        pg.on('pageerror', lambda e: 오류.append(str(e)))
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html')); pg.wait_for_timeout(500)
        r = pg.evaluate("""(칸)=>{ 단가편집시작('LG'); const 첫 = 단가편집.초안; 칸.forEach(x=>단가표칸쓰기(첫, x.경로, x.값));
          const 둘 = JSON.parse(JSON.stringify(첫)); 단가표칸쓰기(둘, ['유통망','플립8-256','115',1], 61);
          LG확인만들기(첫, 둘, '2026-11-27', ['2) 전유형 183일 유지기간 이내 해지시 리베이트 전액환수']);
          const d = document.createElement('div'); d.id = 'LG확인판'; document.body.appendChild(d); LG확인그리기();
          const s = LG확인.상태; const 막힘 = LG저장전(첫);
          s.묶음.forEach((x,i)=>LG묶음확정(i)); const 입 = document.getElementById('LG칸값0'); if(입) 입.value = '60'; LG칸확정(0);
          const 뒤 = LG저장전(첫); LG저장후(첫);
          return {묶음:s.묶음.length, 낱:s.칸들.length, 낱말:s.칸들.map(x=>x.말+'|'+x.이유.join('/')), 막힘:!!막힘, 뒤:뒤, 쌓임:Object.keys(JSON.parse(localStorage.getItem('참셈_LG확정')||'{}')), 공지:Object.keys(JSON.parse(localStorage.getItem('참셈_LG공지')||'{}')), 값:첫.값.RB.유통망['플립8-256']['115'][1], 기준:s.기준날}; }""", 칸)
        b.close()
    줄 += [
        ('직전 확정 표 = 11-26 엑셀 T1 (첫날) · 튀는 기종 10개는 「기종 전체 같은 폭」 한 줄씩 (칸 180개를 10줄로)', r['기준'] == '2026-11-26' and r['묶음'] == 10),
        ('두 번 읽기가 다른 칸(플립8-256 115 MNP 60·61)은 따로 「확인 필요」', r['낱'] == 1 and '두 번 읽은 값이 다름' in r['낱말'][0]),
        ('확인이 남으면 「오늘 LG 단가표 저장」을 막음 → 다 확인하면 저장 · 고친 값(60)이 표에 들어감', r['막힘'] and r['뒤'] is None and r['값'] == 60),
        ('저장한 LG 표·공지 글이 날짜(2026-11-27)로 쌓여 다음 날 기준이 됨', r['쌓임'] == ['2026-11-27'] and r['공지'] == ['2026-11-27']),
        ('화면 오류 0', not 오류),
    ]
except Exception as e:
    줄.append(('LG 사진 확인 브라우저 검사 실행', False)); print(e)
for 이름, ok in 줄:
    print(f"   {'✔' if ok else '✘'} {이름}")
    if not ok: 실패.append('LG 사진 확인 ' + 이름)

# 27. 베타 시험 (지시 25) — 상담사 화면에서 처음부터 끝까지 실제로 누름: ⓪ 엑셀(SK·KT)·LG 손 입력 → ① → 진단 → 손님 화면 → 처방전 → CRM 저장(가짜)
제목('27. 베타 — 시험 손님 4명 처음부터 끝까지 (⓪ → ① → 진단 → 손님 화면 → 처방전 → CRM)')
_밖2 = _tf.mkdtemp()
rr = subprocess.run([sys.executable, 'tools/베타시험.py', '--밖', _밖2], cwd=ROOT, capture_output=True, text=True, timeout=900)
try:
    결 = json.load(open(os.path.join(_밖2, '결과.json'), encoding='utf-8'))
    줄 = [
        ('⓪ SK·KT 엑셀 넣기 → 오늘 표 · LG 손 입력 저장 → 진단 잠김 없음 (4명)', len(결) == 4 and all(not x['진단잠김'] and '단가표 2026-11-27' in x['엑셀'] and '저장했습니다' in x['LG'] for x in 결)),
        ('가) 보스 SK 회선 해지 비용 274,776원 (정답지)', 결[0]['엔진'] and 결[0]['엔진']['관문합'] == 274776),
        ('나·다) 진단 계산됨 (기준선 있음)', bool(결[1]['엔진']) and bool(결[2]['엔진'])),
        ('라) 모르는 칸 — 멈추지 않고 손님 화면·처방전에 「상담사가 확인해 드릴 부분」', 결[3]['엔진'] is None and 결[3]['계산전_손님화면_이유'] and 결[3]['계산전_처방전_이유']),
        ('4명 모두 CRM 저장까지 (가짜 CRM이 받음) · CRM 내용에 RB·마진 0', all(x['CRM_보냄'] and not x['CRM_내용_새는말'] for x in 결)),
        ('손님 화면·처방전에 RB·마진·도매·환수·보스 글자 0', all(not x['손님화면_새는말'] and not x['처방전_새는말'] for x in 결)),
        ('진단 결과·손님 화면·처방전에 개발용 글자(undefined·NaN·null·json·골든·표 키) 0', all(not x['진단결과_개발글'] and not x['손님화면_개발글'] and not x['처방전_개발글'] for x in 결)),
        ('[지시 24] 한의사 그림이 실제로 뜸 — 손님 화면 맨 위 가로 · 처방전 머리 세로 (4명 모두)', all(x.get('그림') == [True, True] for x in 결)),
        ('화면 오류 0 (상담사·손님 화면·처방전 창)', all(not x['화면오류'] for x in 결)),
    ]
except Exception as e:
    줄 = [('베타 시험 실행', False)]; print(rr.stdout[-800:], rr.stderr[-800:])
for 이름, ok in 줄:
    print(f"   {'✔' if ok else '✘'} {이름}")
    if not ok: 실패.append('베타 ' + 이름)

# 28. 상담차트 (앱스 스크립트 웹앱, 12-08~) — 7장면 저장·다시 열기 · 상담차트 → CRM 대기 손님 → 참셈 진단 (12-15)
제목('28. 상담차트 — 장면 저장 · 참셈 문진으로 바꾸기 · CRM 대기 손님 · 참셈 화면에서 진단까지')
for 이름, 명령 in [('상담차트 7장면 저장·다시 열기 (가짜 시트)', [sys.executable, 'tests/상담차트/시험.py']),
                  ('상담차트 → 참셈 문진 바꾸기 (통신사별 묶음 · 요금제 정가 · 할부·약정 글 읽기 · 기종 맞추기)', ['node', 'tests/상담차트/참셈연결.js']),
                  ('청구액 맞대기 · 앱 해지 비용 우선 (손계산 대조)', ['node', 'tests/상담차트/청구맞대기.js']),
                  ('가족 설계표 — 상담차트 한 건에서 길 전부 값 매기기 (12-16 실제 가족)', ['node', 'tests/설계/가족설계표.js']),
                  ('인터넷·유심만 개통 단가표 — 사진 대조 · 구성 고르기 · 지원금 · 손님 사본 (12-26)', ['node', 'tests/설계/유선유심.js']),
                  ('조건 걸어 다시 세기 · 두 길 맞대기 · 손님용 사본 (12-16 실제 가족)', ['node', 'tests/설계/조건.js']),
                  ('상담말 — 말을 「무엇을 다시 셀지」로 (정해진 말틀 · 모르면 모름)', ['node', 'tests/설계/상담말.js']),
                  ('예상 질문 지도 — 예상 질문을 말틀에 넣어 봄 (문서 = 말틀 · 엉뚱하게 알아듣는 말 0)', ['node', 'tools/설계/질문지도.js', '--check']),
                  ('별도정책 추가·차감 — SK 요약합산본 사진 212칸 · 11-27 별도정책 사진 · 손계산과 대조', ['node', 'tests/설계/정책조건.js']),
                  ('요금제 → 단가표 구간 — 통신사 구간표 원본 · LG 단가표 군 · KT 초이스110 주의와 대조', ['node', 'tests/설계/요금제구간.js']),
                  ('정책표 → 참셈 단가표 — 12-22 실제 파일: ⓪ 엑셀 넣기와 칸마다 같음 · CRM public_get에 단가표 (실전업무처리 단가표 수집 키트 연결)', ['node', 'tests/설계/정책표.js']),
                  ('오늘 단가표 자동으로 받기 — 상담 화면·상담사 화면이 CRM에서 받아 끼움 (브라우저 · 가짜 CRM)', [sys.executable, 'tests/설계/단가표받기.py']),
                  ('브라우저용 오늘 자료 묶음 = node 도구의 자료', ['node', 'tests/설계/묶음.js']),
                  ('참셈 상담 화면 — 시험 가족을 말로 시켜 봄 (브라우저)', [sys.executable, 'tests/설계/상담화면.py']),
                  ('고르기만 하면 되는 상담 화면 — 글 없이 끝까지 · 말로 하기 한 번 누르기 (브라우저)', [sys.executable, 'tests/설계/고르기.py']),
                  ('상담 한곳 — 연결·불러오기·새 손님·저장·마이크 시험을 한 화면에서 (브라우저 · 가짜 고객대장)', [sys.executable, 'tests/설계/한곳.py']),
                  ('주소로 열기 — 이 컴퓨터 안 서버 · 설정 옮기기 (파워셸이 있으면 실제로 띄움)', [sys.executable, 'tests/설계/주소로열기.py']),
                  ('CRM 대기 손님에 상담차트 묶음 · 확정하면 빠짐 (CRM 완성본 + 참셈문진.gs 실제로 돌림)', ['node', 'tests/상담차트/CRM연결.js']),
                  ('참셈 화면: 대기 손님 → 불러오기 → 문진 확정 → 진단 (브라우저)', [sys.executable, 'tests/상담차트/참셈연결_브라우저.py'])]:
    rr = subprocess.run(명령, cwd=ROOT, capture_output=True, text=True, timeout=600)
    ok = rr.returncode == 0
    print(f"   {'✔' if ok else '✘'} {이름}")
    if not ok: print(rr.stdout[-600:], rr.stderr[-600:]); 실패.append('상담차트 ' + 이름)

제목('결과')
if 실패:
    print('✘ 실패: ' + ', '.join(실패)); sys.exit(1)
print('✔ 전부 통과')
