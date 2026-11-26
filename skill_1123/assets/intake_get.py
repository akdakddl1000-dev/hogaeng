#!/usr/bin/env python3
"""
호갱약방 문진표 조회기 — 고객대장 웹앱에서 문진표 응답을 가져온다.

사용법:
    python3 intake_get.py 01093328417     # 연락처로 (최신 5건)
    python3 intake_get.py 김성준           # 이름으로
    python3 intake_get.py --links         # 문진표 주소
    python3 intake_get.py --find 01012345678   # 접수고객·잠재고객·고객대장에서 찾기
"""
import json, os, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
SKIP = {"타임스탬프", "Timestamp"}


def call(payload):
    cfg = json.load(open(os.path.join(HERE, "ledger_config.json"), encoding="utf-8"))
    payload["token"] = cfg["token"]
    req = urllib.request.Request(cfg["url"], data=json.dumps(payload, ensure_ascii=False).encode(),
                                 method="POST", headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def main():
    if len(sys.argv) < 2:
        print(__doc__); return 2
    if sys.argv[1] == "--links":
        print(json.dumps(call({"action": "intake_links"}), ensure_ascii=False, indent=1)); return 0
    if sys.argv[1] == "--find" and len(sys.argv) > 2:
        res = call({"action": "find", "q": sys.argv[2]})
        for r in res.get("rows") or []:
            print("── " + r.pop("탭", ""))
            for k, v in r.items():
                if v not in ("", None): print(f"  {k}: {v}")
        if not res.get("rows"): print("없음:", sys.argv[2])
        return 0
    res = call({"action": "intake", "q": sys.argv[1]})
    if not res.get("ok"):
        print("FAIL:", res.get("error")); return 1
    rows = res.get("rows") or []
    if not rows:
        print("문진표 없음:", sys.argv[1]); return 0
    for i, r in enumerate(rows):
        print(f"── 문진표 {i+1} ({r.get('타임스탬프') or r.get('Timestamp') or ''})")
        for k, v in r.items():
            if k in SKIP or v in ("", None): continue
            print(f"  {k}: {v}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

