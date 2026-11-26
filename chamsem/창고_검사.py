#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""참셈 창고 전수 검사 — 하위 폴더까지 전부 봅니다.
   2026-11-10: 프로젝트 업로드가 새 파일을 claude/ 밑에 넣으므로 그 경로도 훑습니다."""
import json, os, sys

머리 = ['무엇','출처','확인등급','취득일','단위','메모','빈칸','값']
등급허용 = ['★','확보','추정','⬜','원칙','우리만']

def leaves(o, path=''):
    if isinstance(o, dict):
        for k,v in o.items(): yield from leaves(v, f'{path}/{k}')
    elif isinstance(o, list):
        for i,v in enumerate(o): yield from leaves(v, f'{path}[{i}]')
    else:
        yield path, o

def main(root='.'):
    파일들, 탈 = [], []
    for dp,_,fns in os.walk(os.path.join(root,'값')):
        for fn in sorted(fns):
            if fn.endswith('.json'): 파일들.append(os.path.join(dp,fn))
    import glob as _g
    for pat in ('창고_값_*.json','prices_*.json','*스마트초이스*.json',
                'claude/창고_값_*.json','claude/prices_*.json'):
        파일들 += _g.glob(os.path.join(root, pat))
    파일들 = sorted(set(파일들))
    if not 파일들:
        print('✘ 값 파일을 하나도 찾지 못했습니다 — 검사 실패.')
        raise SystemExit(2)
    총널 = 총잎 = 0
    for p in 파일들:
        rel = os.path.relpath(p, root)
        try: d = json.load(open(p, encoding='utf-8'))
        except Exception as e:
            탈.append((rel,'JSON이 깨졌습니다: %s'%e)); print('✘',rel); continue
        빠짐 = [k for k in 머리 if k not in d]
        if 빠짐: 탈.append((rel,'머리 없음: '+', '.join(빠짐)))
        if not isinstance(d.get('값'), (dict,list)):
            탈.append((rel,'값이 비었거나 형태가 아닙니다'))
        등 = str(d.get('확인등급',''))
        if not any(t in 등 for t in 등급허용):
            탈.append((rel,'확인등급이 이상합니다: '+등))
        if not isinstance(d.get('빈칸'), list):
            탈.append((rel,'빈칸이 목록이 아닙니다'))
        ls = list(leaves(d.get('값')))
        널 = sum(1 for _,v in ls if v is None)
        총널 += 널; 총잎 += len(ls)
        print('%s %-40s 잎%5d  ⬜%3d  빈칸%2d  %s' % (
              '✔' if not 빠짐 else '✘', rel, len(ls), 널, len(d.get('빈칸') or []), 등[:14]))
    print('\n파일 %d개 · 잎 %d개 · ⬜null %d개 (0으로 채우지 마십시오)' % (len(파일들), 총잎, 총널))
    if 탈:
        print('\n★탈락 %d건' % len(탈))
        for r,w in 탈: print('  -', r, ':', w)
        return 1
    print('\n전부 통과했습니다.')
    return 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv)>1 else '.'))
