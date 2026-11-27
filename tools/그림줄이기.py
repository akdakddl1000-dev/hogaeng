"""AI 한의사 그림 원본(chamsem/그림/한의사_가로.jpg 2400×1355 · 한의사_세로.jpg 1500×1990 — 보스 11-27 드라이브) → 화면용 줄인 사본(_화면.jpg).
python3 tools/그림줄이기.py   (원본은 그대로 둡니다 · 가로 긴 변 1600px · 세로 긴 변 1400px · JPG 품질 85)"""
import os
from PIL import Image
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'chamsem', '그림')
for 이름, 긴변 in [('한의사_가로', 1600), ('한의사_세로', 1400)]:
    원 = next((os.path.join(D, 이름 + x) for x in ('.jpg', '.png') if os.path.exists(os.path.join(D, 이름 + x))), None)   # 11-27 보스가 올린 jpg가 정본
    if not 원: print('없음:', 이름); continue
    im = Image.open(원).convert('RGB'); im.thumbnail((긴변, 긴변))
    출 = os.path.join(D, 이름 + '_화면.jpg'); im.save(출, 'JPEG', quality=85, optimize=True)
    print(출, im.size, os.path.getsize(출) // 1024, 'KB')
