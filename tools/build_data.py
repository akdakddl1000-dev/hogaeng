#!/usr/bin/env python3
"""data/carriers.json + skill_1124/mvno.json → chamsem/data/요금제.js

브라우저(file://)는 JSON 파일을 직접 못 읽으므로 같은 내용을 JS로 감싸서 넣습니다.
원본을 고친 뒤에는 반드시 다시 돌립니다:  python3 tools/build_data.py
검사(tests/check_all.py)가 원본과 요금제.js가 어긋나면 실패로 잡습니다.
"""
import csv, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'chamsem', 'data', '요금제.js')
OUT2 = os.path.join(ROOT, 'chamsem', 'data', '중고.js')


# ── 요금제 → 단가표 구간 (2026-12-26) : 통신사 구간표(CRM 「요금제구간」 탭 원본) 그대로. 정가로 짐작하지 않습니다 ──
구간원본 = os.path.join(ROOT, 'chamsem', '창고', '원문', '2026-12', '요금제구간_2026-12-23_1330.csv')
# 구간표의 구간 → 단가표에 있는 구간. KT 단가표에는 90K·69K·55K 칸이 없어 바로 아래 칸을 씁니다. None = 단가표 구간 밖(기본 수수료만)
구간바꿈 = {
    'SK': {'기본구간': None, **{f'{x}구간': x for x in 'PIFLMRS'}},
    'KT': {'120K': '120K', '110K': '110K', '100K': '100K', '90K': '61K', '69K': '61K', '61K': '61K', '55K': '37K', '37K': '37K', '37K미만': None},
    'LG': {'115K': '115', '95K': '1', '75K': '2', '61K': '3', '44K': '4', '33K': '5'},
}
# 적는 법이 다른 것 (요금제 목록 이름 → 구간표 이름)
구간별명 = {('SK', 'T플랜 시니어 (시니어)'): 'T플랜 시니어 세이브', ('KT', 'LTE 키즈 알 115'): '키즈 알115(LTE)'}


def 구간표():
    표 = {'SK': [], 'KT': [], 'LG': []}
    for r in csv.DictReader(open(구간원본, encoding='utf-8-sig')):
        T = {'SKT': 'SK', 'KT': 'KT', 'LG U+': 'LG'}[r['통신사']]
        군 = re.search(r'요금제군 (\d+)군', r['메모'])
        표[T].append((r['요금제 이름에 들어간 글자'], r['구간'], int(군.group(1)) if 군 else None))
    return 표


def 구간금액(표):   # SK만 구간표에 「108,000 이상 → P구간」 줄이 있음 (목록에 없는 옛 요금제용)
    return [[int(이름[:-3].replace(',', '')), 구간바꿈['SK'][구]] for 이름, 구, _ in 표['SK'] if re.fullmatch(r'[\d,]+ 이상', 이름)]


def 구간찾기(표, T, 이름):
    """{band, gun, bandOpt, raw} — 구간표에 없는 요금제는 band 키를 '?'로 (0이나 짐작으로 채우지 않음)"""
    고 = lambda s: re.sub(r'[\s()]', '', s).upper()
    def 찾(글):
        q = 고(글)
        return [r for r in 표[T] if 고(r[0]) == q] or [r for r in 표[T] if 고(r[0]).startswith(q) and not 고(r[0])[len(q)].isdigit()]
    줄 = 찾(구간별명.get((T, 이름), 이름)) or 찾(re.sub(r'\s*\([^)]*\)$', '', 이름))   # 「(청년)」처럼 나이만 다른 이름은 본 요금제 줄로
    if not 줄:
        return {'band': '?'}
    코드, 원 = {}, {}
    for n, 구, _ in 줄:
        원.setdefault(구간바꿈[T][구], set()).add(구)
        코드.setdefault(구간바꿈[T][구], []).append(n)
    out = {}
    if len(코드) == 1:
        out['band'] = next(iter(코드))
    else:   # KT 초이스110: 유튜브·폰케어를 고르면 110K, 나머지는 100K → 기본은 줄이 많은 쪽, 다른 쪽은 고르는 혜택 이름과 함께
        순 = sorted(코드, key=lambda k: -len(코드[k]))
        assert len(코드[순[0]]) > len(코드[순[1]]), (T, 이름, 코드)
        본 = re.sub(r'\s*\([^)]*\)$', '', 이름)
        out['band'] = 순[0]
        out['bandOpt'] = {k: [n.replace(본, '').strip() for n in 코드[k]] for k in 순[1:]}
    if T == 'KT' and 원[out['band']] != {out['band']} and out['band']:   # 유심단독 표에는 90K·69K·55K 칸이 따로 있어 구간표에 적힌 구간도 남김 (여럿이면 낮은 쪽)
        out['raw'] = min(원[out['band']], key=lambda s: int(s[:-1]))
    군 = [g for _, _, g in 줄 if g]
    if 군:
        out['gun'] = min(군)
    return out


def build():
    표 = 구간표()
    c = json.load(open(os.path.join(ROOT, 'data', 'carriers.json'), encoding='utf-8'))
    m = json.load(open(os.path.join(ROOT, 'skill_1124', 'mvno.json'), encoding='utf-8'))
    키 = ('name', 'fee', 'sel25', 'gb', 'unlimited', 'group', 'data', 'net')
    db = {
        '무엇': '3사 요금제 · 알뜰폰 비교 후보 (참셈용 사본 — 원본은 data/carriers.json · skill_1124/mvno.json)',
        '출처': c['_meta']['sources'],
        '취득일': c['_meta']['built'],
        '통신사': {k.upper(): [{**{x: p.get(x) for x in 키}, **구간찾기(표, k.upper(), p['name'])} for p in v] for k, v in c['plans'].items()},
        '구간출처': '통신사 구간표 — ' + os.path.basename(구간원본), '구간금액': {'SK': 구간금액(표)},
        '알뜰': {'취득일': m['checked'], '메모': m['note'], '목록': m['plans']},
        '정책': c['policy'],
    }
    return ('"use strict";\n/* 자동 생성 — 직접 고치지 마십시오. python3 tools/build_data.py */\n'
            'const 요금제DB = ' + json.dumps(db, ensure_ascii=False, separators=(',', ':')) + ';\n')


def build_중고():
    d = json.load(open(os.path.join(ROOT, 'chamsem', '창고', '값', '중고매입시세.json'), encoding='utf-8'))
    return ('"use strict";\n/* 자동 생성 — 직접 고치지 마십시오. 원본: chamsem/창고/값/중고매입시세.json · python3 tools/build_data.py */\n'
            'const 중고DB = ' + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    짝 = [(OUT, build()), (OUT2, build_중고())]
    if '--check' in sys.argv:
        틀림 = [os.path.basename(o) for o, s in 짝 if not (os.path.exists(o) and open(o, encoding='utf-8').read() == s)]
        print('요금제.js · 중고.js 원본과 일치' if not 틀림 else f'✘ {틀림}이 원본과 다릅니다 — python3 tools/build_data.py 를 돌리십시오')
        sys.exit(1 if 틀림 else 0)
    for o, s in 짝:
        open(o, 'w', encoding='utf-8').write(s); print('생성:', o, len(s), 'bytes')
