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

A = "/* ================= 상담 ================= */"
B = "/* ================= 가족 ================= */"
i, j = v2.index(A), v2.index(B)
out = v2[:i] + scene + v2[j:]

data_js = ("var PLANS=" + json.dumps(PLANS, ensure_ascii=False, separators=(",", ":")) + ";\n"
           "(function(){var h='';['sk','kt','lg'].forEach(function(k){h+='<datalist id=\"pl-'+k+'\">'+PLANS.p[k].map(function(x){return '<option value=\"'+(x.n+' · '+x.g).replace(/\"/g,'&quot;')+'\">'+x.f.toLocaleString('ko-KR')+'원 · '+x.d+'</option>'}).join('')+'</datalist>'});document.body.insertAdjacentHTML('beforeend',h)})();\n")
key = "var S={dirty:false};"
assert key in out
out = out.replace(key, data_js + key, 1)

css = (".steps{display:flex;gap:6px;overflow-x:auto;margin:0 0 14px;padding-bottom:4px}"
       ".st{font:inherit;font-size:14px;white-space:nowrap;min-height:40px;padding:0 12px;border-radius:20px;border:1px solid var(--line);background:var(--paper);color:var(--mut);cursor:pointer;display:flex;gap:6px;align-items:center}"
       ".st span{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--chip);font-size:12px;font-weight:700}"
       ".st.ok span{background:var(--ok);color:#fff}.st.on{border-color:var(--ink);color:var(--ink);font-weight:700}.st.on span{background:var(--ink);color:var(--paper)}"
       ".say{font-size:17px;margin:0 0 12px;padding:10px 14px;border-left:4px solid var(--red);background:var(--chip);border-radius:0 10px 10px 0}"
       ".hint{font-size:14px;color:var(--ok);margin:8px 0 2px}.hint:empty{display:none}.pinfo{color:var(--ok);font-size:13px}.person .warn{margin-top:8px}\n")
out = out.replace("</style>", css + "</style>", 1)
out = out.replace("<title>", "<title>", 1)
(D / "Index.html").write_text(out, encoding="utf-8")
print("Index.html", len(out.encode("utf-8")), "bytes · 요금제", sum(len(v) for v in plans.values()))
