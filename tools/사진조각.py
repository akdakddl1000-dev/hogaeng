#!/usr/bin/env python3
# 단가표 사진 → AI용 jpg 조각들 (참셈 화면 사진준비()와 같은 규칙 — chamsem/단가표읽기.js 사진읽기_조각계획)
# 사용: python3 tools/사진조각.py 사진.png  → JSON [{b64, 종류, 크기, 조각}] 를 표준출력으로
import sys, json, base64, io, math
from PIL import Image
긴변 = 2576
def 계획(w, h):
    if h <= w * 1.4: return [(0, h)]
    조각높이 = round(w * 1.1); 겹침 = round(조각높이 * 0.06)
    n = math.ceil((h - 겹침) / (조각높이 - 겹침)); 실 = math.ceil((h + 겹침 * (n - 1)) / n)
    return [(max(0, min(h - 실, i * (실 - 겹침))), 실) for i in range(n)]
im = Image.open(sys.argv[1]).convert('RGB'); w, h = im.size; p = 계획(w, h); out = []
for i, (y, hh) in enumerate(p):
    c = im.crop((0, y, w, y + hh)); 비 = min(1, 긴변 / max(w, hh))
    if 비 < 1: c = c.resize((round(w * 비), round(hh * 비)), Image.LANCZOS)
    b = io.BytesIO(); c.save(b, 'JPEG', quality=92)
    out.append({'b64': base64.b64encode(b.getvalue()).decode(), '종류': 'image/jpeg', '크기': list(c.size), '조각': f'{i+1}/{len(p)}' if len(p) > 1 else None})
print(json.dumps(out))
