#!/usr/bin/env python3
"""data/carriers.json + skill_1124/mvno.json → chamsem/data/요금제.js

브라우저(file://)는 JSON 파일을 직접 못 읽으므로 같은 내용을 JS로 감싸서 넣습니다.
원본을 고친 뒤에는 반드시 다시 돌립니다:  python3 tools/build_data.py
검사(tests/check_all.py)가 원본과 요금제.js가 어긋나면 실패로 잡습니다.
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'chamsem', 'data', '요금제.js')


def build():
    c = json.load(open(os.path.join(ROOT, 'data', 'carriers.json'), encoding='utf-8'))
    m = json.load(open(os.path.join(ROOT, 'skill_1124', 'mvno.json'), encoding='utf-8'))
    키 = ('name', 'fee', 'sel25', 'gb', 'unlimited', 'group', 'data', 'net')
    db = {
        '무엇': '3사 요금제 · 알뜰폰 비교 후보 (참셈용 사본 — 원본은 data/carriers.json · skill_1124/mvno.json)',
        '출처': c['_meta']['sources'],
        '취득일': c['_meta']['built'],
        '통신사': {k.upper(): [{x: p.get(x) for x in 키} for p in v] for k, v in c['plans'].items()},
        '알뜰': {'취득일': m['checked'], '메모': m['note'], '목록': m['plans']},
        '정책': c['policy'],
    }
    return ('"use strict";\n/* 자동 생성 — 직접 고치지 마십시오. python3 tools/build_data.py */\n'
            'const 요금제DB = ' + json.dumps(db, ensure_ascii=False, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    s = build()
    if '--check' in sys.argv:
        ok = os.path.exists(OUT) and open(OUT, encoding='utf-8').read() == s
        print('요금제.js 원본과 일치' if ok else '✘ 요금제.js가 원본과 다릅니다 — python3 tools/build_data.py 를 돌리십시오')
        sys.exit(0 if ok else 1)
    open(OUT, 'w', encoding='utf-8').write(s)
    print('생성:', OUT, len(s), 'bytes')
