#!/usr/bin/env python3
"""호갱약방 상담 계산기 — 손익분기 한 줄 · 알뜰폰 비교 요금제 고르기

1) 선택약정 vs 공통지원금 손익분기 (처방전 ④ 카드 아래 한 줄)
   python3 calc.py be <높은요금> <하향요금> <공통지원금> [방식 subsidy|prepay] [하향개월=6]
   - subsidy : 선택약정 + 추가지원금 → 양쪽 모두 6개월 뒤 하향
   - prepay  : 선택약정 + 매장지원금(선납금) → 선택약정 쪽은 도매 유지기간 뒤 일찍 하향 (하향개월 = 3, KT는 4)
   - 매장 지원은 양쪽에 똑같이 들어간다고 보고 뺀다
   예) python3 calc.py be 115000 47000 600000            → 공통지원금이 216,000원 유리
       python3 calc.py be 115000 47000 600000 prepay 3   → 공통지원금이 63,000원 유리

2) 알뜰폰 비교 요금제 고르기 (처방전 ⑥ · 문진표 데이터 사용량)
   python3 calc.py mvno <월 데이터 GB 또는 "3기가" "무제한"> [통화 많음 y]
   - mvno.json 후보 중 기본 제공량 >= 사용량 인 것 중 2년 총액이 가장 싼 것
   - 「매일 2GB」형 '사실상 무제한'은 월 70GB 넘게 쓰는 고객에게 고르지 않는다
   - 가격은 프로모션이 자주 바뀐다 → 상담 당일 모요 · 알뜰폰허브에서 다시 확인하고 mvno.json 의 checked 날짜를 고친다
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def won(x):
    return f'{int(round(x)):,}원'


def breakeven(high, low, common, mode='subsidy', down_m=6):
    high, low, common = int(high), int(low), int(common)
    p_sub = high * 6 + low * 18                       # 공통지원금 쪽 24개월 요금 (6개월 뒤 하향)
    if mode == 'prepay':
        n = int(down_m)
        p_sel = (high * n + low * (24 - n)) * 0.75    # 선택약정 쪽 : 일찍 내리고 25% 할인
        diff = (p_sub - common) - p_sel
    else:
        sel_disc = p_sub * 0.25                       # 선택약정 할인 총액 (같은 6개월 하향)
        diff = sel_disc - common                      # + 면 선택약정 유리
        p_sel = p_sub - sel_disc
    if diff < 0:
        line = f'공통지원금이 {won(-diff)} 유리합니다'
    elif diff > 0:
        line = f'선택약정이 {won(diff)} 유리합니다'
    else:
        line = '두 방식이 같습니다'
    return {'mode': mode, 'sub_total': p_sub - common, 'sel_total': round(p_sel), 'diff_sel_minus_sub': round(-diff), 'line': line}


def parse_gb(t):
    t = str(t)
    if '무제한' in t:
        return 999.0
    m = re.search(r'([\d.]+)\s*(GB|G|기가|gb|g)?', t)
    if not m:
        raise SystemExit('데이터 사용량을 읽지 못했습니다: ' + t)
    v = float(m.group(1))
    if re.search(r'MB|메가', t):
        v /= 1000
    return v


def pick_mvno(usage, heavy_call=False):
    data = json.load(open(os.path.join(HERE, 'mvno.json'), encoding='utf-8'))
    gb = parse_gb(usage)
    out = []
    for p in data['plans']:
        if p['gb'] < gb:
            continue
        if p.get('daily_type') and gb > 70:
            continue
        if heavy_call and not p.get('call_unlimited', True):
            continue
        promo_m = p.get('promo_months', 0)
        total24 = p['promo_fee'] * promo_m + p['fee'] * (24 - promo_m)
        out.append((total24, p))
    out.sort(key=lambda x: x[0])
    return gb, data.get('checked'), out[:3]


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a:
        print(__doc__); sys.exit(1)
    if a[0] == 'be':
        r = breakeven(*a[1:4], *(a[4:6]))
        print(json.dumps(r, ensure_ascii=False))
        print('처방전 한 줄 →', r['line'])
    elif a[0] == 'mvno':
        gb, checked, top = pick_mvno(a[1], len(a) > 2 and a[2].lower().startswith('y'))
        print(f'월 {gb:g}GB 이상 · 후보 가격 확인일 {checked}')
        for t, p in top:
            pr = f"{p['promo_months']}개월 {p['promo_fee']:,}원 → " if p.get('promo_months') else ''
            print(f"  {p['name']} ({p['net']}망) {p['data']} · {pr}{p['fee']:,}원 · 2년 요금 {t:,}원")
        if not top:
            print('  후보 없음 → 모요에서 사용량 이상 요금제를 직접 찾아 mvno.json 에 추가')
