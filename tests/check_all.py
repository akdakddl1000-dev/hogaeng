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
        마진 = json.load(open(os.path.join(ROOT, 'chamsem', '창고', '값', '마진정책.json'),
                            encoding='utf-8'))['값']['정책']['MARGIN']['mobile']
        기기값 = max(0, e['출고가'] - e['공통지원금'] - (d['실제_도매RB'] - 마진))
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
      "const R=c.run('갈래들(__in)');for(const x of [...R.계산됨,...R.못함]) if(x.이름.startsWith('유심만 이동')) out.push([지금,gb,x.이름,x.요금제?x.요금제[0].요금제:null]);}"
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
      "return [x.하향가능일,x.회선유지끝,x.기기변경가능끝,x.하향까지일수,x.하향규칙,x.회선제목]})))})")
r = subprocess.run(['node', '-e', js], cwd=ROOT, input=json.dumps(경우, ensure_ascii=False), capture_output=True, text=True)
try:
    엔진 = json.loads(r.stdout); 틀림 = 0
    for (c, u, d, s), e in zip(경우, 엔진):
        p = rules.compute(c, u, d, s)
        기대 = [p['plan_from'].isoformat(), p['line_until'].isoformat(), p['device_change_until'].isoformat(),
               p['plan_days_after'], p['plan_rule'], p['line_title']]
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
      $('want').value='갤럭시 S26'; 폼다시그리기(true); $('wantPath').value='공통지원금'; $('wantMonths').value='24'; run();
      const R=갈래들(읽기()); return R.계산됨.filter(x=>x.기기).map(x=>x.기기.RB.toLocaleString('ko-KR')); })()"""
    import re as _re
    # 숫자만으로는 판단하지 않습니다 (RB와 같은 금액이 총액·중고시세에 우연히 나올 수 있음).
    # ①보스 전용 칸이 실제로 화면에 보이는 개수 ②RB·마진 금액 표시 글자
    금지 = [r'RB', r'사은품 여력', r'마진\s*[\d,]+\s*원', r'남는 돈']
    보이는보스칸 = "[...document.querySelectorAll('.bossonly')].filter(e=>e.offsetParent!==null||e.getClientRects().length).length"
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=크롬) if 크롬 else p.chromium.launch()
        pg = b.new_page()
        pg.goto('file://' + os.path.join(ROOT, 'chamsem', '참셈.html').replace('\\', '/')); pg.wait_for_timeout(800)
        RB들 = pg.evaluate(준비)
        보인것 = {}
        for 탭 in ['rx', 'why', 'cal']:
            pg.click(f'nav button[data-t="{탭}"]'); pg.wait_for_timeout(200)
            보인것[탭] = (pg.inner_text('body'), pg.evaluate(보이는보스칸))
        새는것 = sorted({(탭, w) for 탭, (t, n) in 보인것.items() for w in 금지 if _re.search(w, t)} |
                       {(탭, f'보스 칸 {n}개 보임') for 탭, (t, n) in 보인것.items() if n})
        pg.click('#보스보기'); 보스 = ''
        for 탭 in ['rx', 'why']:
            pg.click(f'nav button[data-t="{탭}"]'); pg.wait_for_timeout(200); 보스 += pg.inner_text('body')
        b.close()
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
  ('24개월 번호이동→SK = 115,000×6 + 49,000×18 + 할부 24,000원 24개월(1,063×24)', "갈래들({...__b,기간:24}).계산됨.find(x=>x.이름==='번호이동 → SK').총액", 1572000 + 1063 * 24),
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

제목('결과')
if 실패:
    print('✘ 실패: ' + ', '.join(실패)); sys.exit(1)
print('✔ 전부 통과')
