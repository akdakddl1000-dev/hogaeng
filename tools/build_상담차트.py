"""상담차트 새 판 Index.html 만들기 (2026-12-08)

v2 Index.html(인수인계서 부록 B 그대로) 의 홈 · 가족 화면은 두고,
상담 화면만 crm/상담차트/상담_장면.js 로 바꾸고, 3사 요금제(data/carriers.json)를 넣습니다.
Code.gs 는 v2 그대로라 시트 칸 구조가 바뀌지 않습니다.

    python3 tools/build_상담차트.py
"""
import json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
D = ROOT / "crm" / "상담차트"
v2 = (D / "v2_Index.html").read_text(encoding="utf-8")
scene = (D / "상담_장면.js").read_text(encoding="utf-8")
car = json.loads((ROOT / "data" / "carriers.json").read_text(encoding="utf-8"))

plans = {}
for k, arr in car["plans"].items():
    plans[k] = [{"n": p["name"], "g": p.get("group") or "", "f": p["fee"], "net": p["net"], "d": p["data"],
                 "gb": p.get("gb") or 0, "u": bool(p.get("unlimited")), "s": p.get("sel25") or 0} for p in arr]
PLANS = {"p": plans, "floor": car["policy"]["floor"], "src": car.get("_meta", {}).get("updated") or ""}

W = json.loads((ROOT / "chamsem" / "창고" / "값" / "유선손님요금_레인보우_2026-08.json").read_text(encoding="utf-8"))
WIRED = {"src": W.get("출처", ""), "date": W.get("취득일", "")}
for c, v in W["값"].items():
    WIRED[c] = {"tv": {k: x.get("인터넷결합") for k, x in v.get("TV", {}).items() if isinstance(x, dict)},
                "settop": {k: x for k, x in v.get("셋톱", {}).items() if isinstance(x, (int, float))},
                "net": {k: (x.get("TV결합") or x.get("결합"), x.get("단독")) for k, x in v.get("인터넷", {}).items() if isinstance(x, dict)}}
PLANS["wired"] = WIRED

A = "/* ================= 상담 ================= */"
B = "/* ================= 가족 ================= */"
i, j = v2.index(A), v2.index(B)
out = v2[:i] + scene + v2[j:]

data_js = ("var PLANS=" + json.dumps(PLANS, ensure_ascii=False, separators=(",", ":")) + ";\n"
           "(function(){var h='';['sk','kt','lg'].forEach(function(k){h+='<datalist id=\"pl-'+k+'\">'+PLANS.p[k].map(function(x){return '<option value=\"'+(x.n+' · '+x.g).replace(/\"/g,'&quot;')+'\">'+x.f.toLocaleString('ko-KR')+'원 · '+x.d+'</option>'}).join('')+'</datalist>'});['SK','KT','LG'].forEach(function(k){var W=PLANS.wired[k];h+='<datalist id=\"tv-'+k+'\">'+Object.keys(W.tv).map(function(n){return '<option value=\"'+n+'\">인터넷 결합 월 '+(W.tv[n]||0).toLocaleString('ko-KR')+'원</option>'}).join('')+'</datalist><datalist id=\"st-'+k+'\">'+Object.keys(W.settop).map(function(n){return '<option value=\"'+n+'\">월 '+W.settop[n].toLocaleString('ko-KR')+'원</option>'}).join('')+'</datalist>'});document.body.insertAdjacentHTML('beforeend',h)})();\n")
key = "var S={dirty:false};"
assert key in out
out = out.replace(key, data_js + key, 1)

css = (".steps{display:flex;gap:6px;overflow-x:auto;margin:0 0 14px;padding-bottom:4px}"
       ".st{flex:none;font:inherit;font-size:14px;white-space:nowrap;min-height:40px;padding:0 12px;border-radius:20px;border:1px solid var(--line);background:var(--paper);color:var(--mut);cursor:pointer;display:flex;gap:6px;align-items:center}"
       ".st span{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--chip);font-size:12px;font-weight:700}"
       ".st.ok span{background:var(--ok);color:#fff}.st.on{border-color:var(--ink);color:var(--ink);font-weight:700}.st.on span{background:var(--ink);color:var(--paper)}"
       ".say{font-size:17px;margin:0 0 12px;padding:10px 14px;border-left:4px solid var(--red);background:var(--chip);border-radius:0 10px 10px 0}"
       ".hint{font-size:14px;color:var(--ok);margin:8px 0 2px}.hint:empty{display:none}.pinfo{color:var(--ok);font-size:13px}.person .warn{margin-top:8px}.qk{margin-top:4px}.c.sm{min-height:30px;padding:0 10px;font-size:13px}\n")
out = out.replace("</style>", css + "</style>", 1)
out = out.replace("<title>", "<title>", 1)
(D / "Index.html").write_text(out, encoding="utf-8")
print("Index.html", len(out.encode("utf-8")), "bytes · 요금제", sum(len(v) for v in plans.values()))

# 보스 붙여넣기 안내 (복사 버튼 2개) — Code.gs · Index.html 을 그대로 담음
import html as _h
code = (D / "Code.gs").read_text(encoding="utf-8"); idx = out
def _card(n, name, where, text):
    last = text.rstrip().splitlines()[-1]
    return (f'<div class="c"><h2>{n} {name}</h2><p>{where}</p><button onclick="cp(\'t{n}\',this)">📋 {name} 복사</button> '
            f'<span class="m">{len(text.splitlines()):,}줄 · 붙여넣은 뒤 맨 끝 줄이 <code>{_h.escape(last)}</code> 이면 다 들어간 것</span>'
            f'<textarea id="t{n}" readonly>{_h.escape(text)}</textarea></div>')
EDIT = "https://script.google.com/home/projects/1r8UJQ09n6NHNAL7fsbO1A83-p_YAWD-TlJSlSwTVJp4vS1cWQk1eleLD/edit"
guide = f'''<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>상담차트 붙여넣기</title>
<style>body{{font:17px/1.6 "Malgun Gothic",sans-serif;max-width:860px;margin:30px auto;padding:0 16px;color:#1b1d21}}h1{{font-size:24px}}
.c{{border:2px solid #8C2B22;border-radius:12px;padding:16px;margin:18px 0}}h2{{margin:0 0 6px;color:#8C2B22}}
button{{font:inherit;font-weight:800;background:#8C2B22;color:#fff;border:0;border-radius:10px;padding:12px 20px;cursor:pointer}}
textarea{{width:100%;height:70px;margin-top:10px;font:12px monospace;color:#999}}.m{{color:#666;font-size:14px}}ol li{{margin:6px 0}}kbd{{background:#eee;border-radius:4px;padding:1px 6px}}</style></head><body>
<h1>상담차트 새 판 붙여넣기</h1>
<p>바꿀 곳: <b>호갱약방 상담차트</b> 편집 화면 (주소 끝 <b>…1r8UJQ09…</b>) — CRM이 아닙니다.<br><a href="{EDIT}" target="_blank">👉 상담차트 편집 화면 새 탭으로 열기</a></p>
<ol><li>① 빨간 버튼 <b>「Code.gs 복사」</b></li>
<li>편집 화면 왼쪽 <b>Code.gs</b> → 코드 칸 한 번 클릭 → <kbd>Ctrl</kbd>+<kbd>A</kbd> → <kbd>Ctrl</kbd>+<kbd>V</kbd> → <kbd>Ctrl</kbd>+<kbd>S</kbd></li>
<li>② <b>「Index 복사」</b> → 왼쪽 <b>Index</b> → 코드 칸 클릭 → <kbd>Ctrl</kbd>+<kbd>A</kbd> → <kbd>Ctrl</kbd>+<kbd>V</kbd> → <kbd>Ctrl</kbd>+<kbd>S</kbd></li>
<li><b>배포 → 배포 관리</b> → 왼쪽 목록에서 이름이 <b>「ㄴㄴ」</b>인 줄 (URL이 <b>…AKfycbztQ…</b>로 시작 — 매장에서 쓰는 주소) → <b>✏ 연필 → 버전: 새 버전 → 배포</b>.
 「새 배포」를 누르면 주소가 새로 생겨 매장 주소는 안 바뀝니다</li>
<li>상담차트 웹앱 새로 고침 → 「+ 새 상담」 위에 <b>1~7 장면 버튼</b>이 보이면 성공</li></ol>
{_card(1,"Code.gs","왼쪽 목록의 Code.gs 에 붙여넣기",code)}
{_card(2,"Index","왼쪽 목록의 Index 에 붙여넣기",idx)}
<script>function cp(id,b){{var t=document.getElementById(id);t.select();try{{document.execCommand('copy')}}catch(e){{}}
if(navigator.clipboard)navigator.clipboard.writeText(t.value);b.textContent='✔ 복사했습니다 — 편집 화면에 붙여넣으세요'}}</script></body></html>'''
(D / "붙여넣기_안내.html").write_text(guide, encoding="utf-8")
print("붙여넣기_안내.html", len(guide.encode("utf-8")), "bytes")
