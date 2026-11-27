"""BCRM 엑셀 → 칸 격자(JSON) + 표 모양(시트 이름 · 머리줄 글자).
python3 -I tools/bcrm/엑셀읽기.py <엑셀> <격자.json 출력> <모양.json 출력>
모양은 숫자를 뺀 글자만 (시트 이름 + 시트마다 첫 숫자 줄 전까지의 머리줄) — 기종 줄이 늘어도 모양은 그대로, 칸 이름이 바뀌면 다름."""
import json, sys, re
import openpyxl

def 글(v):
    if v is None: return None
    if isinstance(v, float) and v.is_integer(): return int(v)
    return v if isinstance(v, (int, float)) else str(v).strip()

def 읽기(경로):
    wb = openpyxl.load_workbook(경로, data_only=True, read_only=True)
    격자, 모양 = {}, {'시트': []}
    for ws in wb.worksheets:
        줄들 = [[글(v) for v in row] for row in ws.iter_rows(values_only=True)]
        while 줄들 and all(v in (None, '') for v in 줄들[-1]): 줄들.pop()
        격자[ws.title] = 줄들
        머리 = []
        for row in 줄들[:15]:
            칸 = [v for v in row if v not in (None, '')]
            if not 칸: continue
            숫자 = sum(isinstance(v, (int, float)) for v in 칸)
            if 숫자 >= max(2, len(칸) // 2): break          # 첫 숫자 줄 = 머리 끝
            머리.append([re.sub(r'\s+', ' ', v) for v in 칸 if isinstance(v, str) and not re.search(r'\d{2,}', v)])
        모양['시트'].append({'이름': ws.title, '머리': 머리})
    return 격자, 모양

if __name__ == '__main__':
    격자, 모양 = 읽기(sys.argv[1])
    json.dump(격자, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False)
    json.dump(모양, open(sys.argv[3], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
