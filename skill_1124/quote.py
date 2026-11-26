#!/usr/bin/env python3
"""견적(처방전 1장) 만들기 — 가입 전 상담 단계에서 고객에게 주는 1페이지 견적서

사용법
  python3 quote.py 처방전.html 견적.html [기준일 YYYY-MM-DD] [유효일수=7]
  bash build.sh 견적.html "/home/claude/이름_견적.pdf"     ← 1페이지가 정상 (2페이지 경고는 무시)

하는 일
  ① 2페이지(가입 확인서 .pg2)를 통째로 뺀다 — 서명 · 개인정보 동의는 가입할 때만 받는다
  ② 제목을 「○○○ 고객님 견적」으로, 상단에 「견적 · ○/○ 기준 · ○/○까지 유효」 띠를 단다
  ③ 맨 아래 문구를 「지원금 · 단가는 매주 바뀔 수 있어 기준일 이후엔 다시 확인」으로 바꾼다
  ④ 날짜가 들어간 하향일 · 회선 유지 문구는 "개통일 기준 예상"으로 읽히도록 안내 한 줄을 덧붙인다

기록 : ledger_post.py 에 "stage":"quote" 로 보낸다 (접수고객 · 처방전 칸). 가입하면 같은 줄이 가입서로 바뀐다.
"""
import re, sys
from datetime import date, timedelta

if len(sys.argv) < 3:
    print(__doc__); sys.exit(1)
src, dst = sys.argv[1], sys.argv[2]
base = date.fromisoformat(sys.argv[3]) if len(sys.argv) > 3 else date.today()
valid = int(sys.argv[4]) if len(sys.argv) > 4 else 7
until = base + timedelta(days=valid - 1)

s = open(src, encoding='utf-8').read()

# ① 2페이지 제거
i = s.find('<div class="pg2">')
if i < 0:
    sys.exit('2페이지(.pg2)를 찾지 못했습니다')
j = s.rfind('</body>')
s = s[:i] + s[j:]

# ② 제목 · 상단 띠
s, n = re.subn(r'(<h1>[^<]*고객님 <span>)처방전(</span></h1>)', r'\1견적\2', s, count=1)
s = re.sub(r'(<div class="sub">)[^<]*?접수',
           lambda m: m.group(1) + f'<b style="color:#8C2B22">견적</b> · {base.month}/{base.day} 기준 · <b>{until.month}/{until.day}까지 유효</b>',
           s, count=1)
# 하향일 등 날짜는 오늘 개통 가정 → 꼬리말에 적는다

# ③ 꼬리말
s = re.sub(r'<div class="foot">.*?</div>',
           f'<div class="foot">{base.month}/{base.day} 기준 견적 · <b>지원금 · 단가는 매주 바뀔 수 있습니다</b> · '
           '날짜는 오늘 개통 가정 &nbsp;|&nbsp; 호갱약방 010-2543-0190</div>', s, count=1, flags=re.S)

open(dst, 'w', encoding='utf-8').write(s)
print('견적 생성 :', dst, f'({base} 기준, {until}까지 유효)')
