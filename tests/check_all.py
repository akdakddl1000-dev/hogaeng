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
    print(f"· {os.path.basename(f)}")
    for 이름, 나온, 기대 in 결과:
        ok = 나온 == 기대
        print(f"   {'✔' if ok else '✘'} {이름}: {나온} (기대 {기대})")
        if not ok:
            실패.append(f'{os.path.basename(f)} {이름}')

제목('결과')
if 실패:
    print('✘ 실패: ' + ', '.join(실패)); sys.exit(1)
print('✔ 전부 통과')
