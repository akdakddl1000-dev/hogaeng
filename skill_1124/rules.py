#!/usr/bin/env python3
"""호갱약방 유지기간 · 하향일 계산기 + 확인서 ① HTML 생성기 (정책표 기준, 보스 확정 2026-11-24)

사용법
  python3 rules.py <통신사 SKT|KT|LG> <개통유형 신규|MNP|기변|유심> <개통일 YYYY-MM-DD> <지원 subsidy|selfpay> [하향요금제 이름] [5G|LTE]
    subsidy = 공통지원금 · 추가지원금을 받은 건 (통신사 차액정산 6개월)
    selfpay = 선택약정 + 추가지원금 0원 (매장 지원은 선납금 · 현금입금 · 유심단독) → 도매 요금제 유지기간만
  → 날짜 · 일정(payload) · 확인서 ① HTML 을 출력한다.
  --html 만 붙이면 ① HTML만, --json 이면 dict만.
  --apply=파일.html 이면 그 파일의 확인서 ① 블록을 새 블록으로 바꿔 저장한다 (나머지는 그대로).

숫자는 carriers.json 의 policy 를 따른다. 정책표가 바뀌면 carriers.json 만 고친다.
"""
import json, sys, os, calendar
from datetime import date, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
C = json.load(open(os.path.join(HERE, 'carriers.json'), encoding='utf-8'))
POL = C['policy']
PROG = POL['six_month_program']
FLOOR = POL['floor']
CNAME = {'SKT': 'SKT', 'KT': 'KT', 'LG': 'LG U+'}


def month_end(y, m):
    while m > 12: y, m = y + 1, m - 12
    return date(y, m, calendar.monthrange(y, m)[1])


def kd(d):  # 2027년 5월 20일
    return f'{d.year}년 {d.month}월 {d.day}일'


def md(d):  # 5/20
    return f'{d.month}/{d.day}'


def compute(carrier, otype, opened, support):
    carrier = carrier.upper().replace('LGU+', 'LG').replace('U+', 'LG')
    o = date.fromisoformat(opened) if isinstance(opened, str) else opened
    r = {'carrier': carrier, 'type': otype, 'opened': o.isoformat(), 'support': support,
         'program': PROG[carrier], 'floor': FLOOR[carrier]}
    # 요금제 하향 가능일
    if support == 'subsidy':
        add = POL['downgrade_notice_add_days']['subsidy']          # 184
        r['plan_from'] = o + timedelta(days=add)
        r['plan_rule'] = '공통·추가지원금 6개월 (개통일 포함 185일째)'
        r['schedule'] = {'add_days': add}
    else:
        if carrier == 'SKT':                                        # M+3 → 다음 달 1일
            r['plan_from'] = month_end(o.year, o.month + 3) + timedelta(days=1)
            r['plan_rule'] = 'SKT 정책표 요금제 유지 M+3 (개통월+3개월의 말일까지, 다음 달 1일부터)'
            r['schedule'] = {'date': r['plan_from'].isoformat()}
        else:
            ad = POL['dealer_plan_keep'][carrier]['add_days']
            add = ad.get('신규' if otype == '신규' else 'MNP') if isinstance(ad, dict) else ad
            r['plan_from'] = o + timedelta(days=add)
            r['plan_rule'] = f"{CNAME[carrier]} 정책표 요금제 유지 {POL['dealer_plan_keep'][carrier]['rule']}"
            r['schedule'] = {'add_days': add}
    # 환수 기준일 (매장 · 보스 보기 전용) = 도매 요금제 유지가 풀리는 날. 손님 안내 날짜와 다를 수 있음 (LG, 보스 2026-11-27)
    r['dealer_from'] = r['plan_from']
    cpk = POL.get('customer_plan_keep', {}).get(carrier)
    if support != 'subsidy' and cpk:
        r['plan_from'] = o + timedelta(days=cpk['add_days'])
        r['dealer_rule'] = r['plan_rule']
        r['plan_rule'] = cpk['rule']
        r['schedule'] = {'add_days': cpk['add_days']}
    # 회선 유지 (이 날까지 해지 · 정지 · 명의변경 금지)
    if carrier == 'SKT':
        m = 8 if otype in ('신규', 'MNP', '유심') else 6
        r['line_until'] = month_end(o.year, o.month + m)
        r['line_rule'] = f'SKT 정책표 M+{m} (개통월+{m}개월의 말일까지)'
        r['line_title'] = f'{m}개월'
        r['device_change_until'] = month_end(o.year, o.month + 6)   # 기기변경 제한 M+6
    else:
        days = POL['line_keep'][carrier]['guide_days']               # 185
        r['line_until'] = o + timedelta(days=days - 1)
        r['line_rule'] = f'{CNAME[carrier]} 정책표 회선 유지 ({days}일로 안내)'
        r['line_title'] = f'6개월({days}일)'
        r['device_change_until'] = r['line_until']
    r['plan_days_after'] = (r['plan_from'] - o).days
    return r


def item1_html(r, plan_name=None, net='5G'):
    """확인서 ① 블록 (div.item.key 전체). 무선 공통."""
    c = r['carrier']; pf = r['plan_from']; lu = r['line_until']
    sub = r['support'] == 'subsidy'
    if sub:
        title = (f"요금제 6개월 · 회선 {r['line_title']}을 지켜주세요" if c == 'SKT' and r['line_title'] != '6개월'
                 else '6개월을 지켜주세요' if c == 'SKT' else f"{r['line_title']}을 지켜주세요")
        lead = (f'<b>요금제</b>는 <b>{kd(pf)}</b>(개통일 포함 185일째)부터 내리실 수 있고, <b>회선</b>은 <b>{kd(lu)}</b>까지 유지하셔야 합니다. 공통지원금 · 추가지원금을 받으셨기 때문입니다.'
                if c != 'SKT' else
                f'<b>요금제</b>는 <b>{kd(pf)}</b>(개통일 포함 185일째)부터 내리실 수 있고, <b>회선</b>은 <b>{kd(lu)}</b>까지 유지하셔야 합니다. 지원금을 받으셨기 때문입니다.')
    else:
        pm = '3개월' if c == 'SKT' else ('185일째 전까지' if r.get('dealer_rule') else f"{r['plan_days_after'] - 1}일")
        title = f"요금제 {pm} · 회선 {r['line_title']}을 지켜주세요"
        lead = (f'<b>요금제</b>는 <b>{kd(pf - timedelta(days=1))}</b>까지, <b>회선</b>은 <b>{kd(lu)}</b>까지 유지하셔야 합니다. '
                '선택약정으로 가입하셔서 통신사 차액정산은 없지만, <b>매장 지원 조건</b>입니다.')
    fl = FLOOR
    rows = ['<tr><th>구분</th><th>SKT</th><th>KT</th><th>LG U+</th></tr>']
    k = '5G' if net == '5G' else 'LTE'
    rows.append(f'<tr><td>하향 가능 요금제 ({k})</td>' + ''.join(
        f'<td>{fl[x][k]:,}원 이상</td>' for x in ('SKT', 'KT', 'LG')) + '</tr>')
    prog = ''.join(
        (f'<td style="background:#FAF1EF">{PROG[x]} <span style="font-size:8.2pt">(가입 &#9634;)</span></td>' if x == c
         else f'<td style="font-weight:500;color:#8a8280">{PROG[x]}</td>') for x in ('SKT', 'KT', 'LG'))
    if sub:
        rows.append(f'<tr><td>6개월 유지 프로그램</td>{prog}</tr>')
    tbl = '<table class="mini">\n  ' + '\n  '.join(rows) + '\n</table>'
    dl = (f'<div class="dateline">요금제 변경 가능일 &nbsp; <b>{kd(pf)}</b> '
          f'<span style="font-size:9pt;font-weight:700">(개통일로부터 {r["plan_days_after"]}일 뒤)</span></div>')
    s8 = '<span style="font-size:8.2pt">'
    dc = r['device_change_until']
    acts = ('<div class="acts">\n'
            f'  <span class="act">요금제 하향 {s8}({md(pf)} 전)</span></span>'
            f'<span class="act">기기변경 {s8}({md(dc)}까지)</span></span>'
            f'<span class="act">해지 {s8}({md(lu)}까지)</span></span>\n'
            f'  <span class="act">정지 {s8}({md(lu)}까지)</span></span>'
            f'<span class="act">명의변경 {s8}({md(lu)}까지)</span></span>'
            '<span class="act">가개통·비정상사용</span>\n</div>')
    conseq = ('<div class="conseq">위약금과 함께, 받으신 지원금을 돌려내셔야 합니다</div>' if sub else
              '<div class="conseq">매장에서 드린 지원금을 돌려주셔야 합니다</div>')
    tail = ''
    if sub:
        tail = (f'<b>{PROG[c]}</b> 가입 회선만 6개월 뒤 차액정산 없이 내리실 수 있고, '
                f'내리실 때도 <b>{fl[c][k]:,}원 이상</b>으로만 바꾸세요. ')
        if plan_name:
            tail = tail.replace('내리실 때도', f'{plan_name}에서 내리실 때도')
    tail += '정지 기간은 유지기간에서 빠집니다. <b>바꾸실 일이 생기면 매장에 먼저 연락해 주세요.</b>'
    return (f'<div class="item key"><div class="no">1</div><div class="tx"><span class="ttl">{title}</span>\n'
            f'{lead}\n{tbl}\n{dl}\n<b>아래 날짜 전에 하시면</b>\n{acts}\n{conseq}\n{tail}</div>'
            '<div class="ck">확인<br>&#9634;</div></div>')


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    if len(a) < 4:
        print(__doc__); sys.exit(1)
    r = compute(a[0], a[1], a[2], a[3])
    plan = a[4] if len(a) > 4 else None
    net = a[5] if len(a) > 5 else '5G'
    ap = [x.split('=', 1)[1] for x in sys.argv if x.startswith('--apply=')]
    if ap:
        f = ap[0]; h = open(f, encoding='utf-8').read()
        st = h.index('<div class="item key"><div class="no">1</div>')
        end_mark = '<div class="ck">확인<br>&#9634;</div></div>'
        en = h.index(end_mark, st) + len(end_mark)
        open(f, 'w', encoding='utf-8').write(h[:st] + item1_html(r, plan, net) + h[en:])
        print('①번 교체 :', f); sys.exit(0)
    if '--html' in sys.argv:
        print(item1_html(r, plan, net)); sys.exit(0)
    out = {k: (v.isoformat() if isinstance(v, date) else v) for k, v in r.items()}
    print(json.dumps(out, ensure_ascii=False, indent=1))
    if '--json' not in sys.argv:
        print('\n--- 확인서 ① HTML ---')
        print(item1_html(r, plan, net))
