#!/usr/bin/env python3
"""
호갱약방 고객대장 기록기
안내서 PDF를 만든 뒤 실행하면, 구글 시트(고객대장·발송예약)에 기록하고 PDF를 드라이브에 저장한다.

사용법:
    python3 ledger_post.py payload.json 안내서.pdf

payload.json 형식 (토큰·주소는 넣지 않는다 — ledger_config.json에서 읽는다):
  "stage": "quote"(처방전 → 접수고객) | "signup"(가입안내서 → 접수고객, 개통완료 때 고객대장) | "active"(바로 고객대장)
  signup 일정은 개통일 기준 규칙으로 : {"add_days":94,...} / {"add_months":24,"add_days":-14,...}
  문구 치환 : {날짜}=M/D  {연월}=YYYY.M  {만기연월}=개통일+add_months 의 YYYY.M
  유선 지원금 : "support":"...", "pay_rule":"next_month_end" (개통일 익월 말일)
{
  "customer": {"name":"조선경","phone":"01047431271","kind":"무선","carrier":"SKT",
               "type":"기기변경","base_date":"2026-11-19","summary":"...","staff":"김민우","memo":""},
  "schedule": [{"date":"2027-02-24","kind":"정보","item":"요금제 하향 안내","text":"..."}, ...]
}
"""
import base64, json, os, sys, urllib.request, urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
CONFIG = os.path.join(HERE, "ledger_config.json")


def main():
    if len(sys.argv) < 2:
        print("사용법: python3 ledger_post.py payload.json [안내서.pdf]")
        return 2
    try:
        cfg = json.load(open(CONFIG, encoding="utf-8"))
    except FileNotFoundError:
        cfg = {}
    url, token = (cfg.get("url") or "").strip(), (cfg.get("token") or "").strip()
    if not url.startswith("https://script.google.com/") or not token or "여기에" in url + token:
        print("SKIP: 고객대장이 아직 연결되지 않았습니다 (ledger_config.json 미설정). PDF만 전달합니다.")
        return 0

    payload = json.load(open(sys.argv[1], encoding="utf-8"))
    payload["token"] = token
    if len(sys.argv) >= 3 and os.path.exists(sys.argv[2]):
        with open(sys.argv[2], "rb") as f:
            payload["pdf"] = {"name": os.path.basename(sys.argv[2]),
                              "base64": base64.b64encode(f.read()).decode()}

    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(url, data=data, method="POST",
                                 headers={"Content-Type": "application/json"})
    try:
        # 앱스 스크립트 웹앱은 302로 결과 주소를 돌려주며, urllib가 GET으로 따라간다
        with urllib.request.urlopen(req, timeout=60) as r:
            body = r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        print("FAIL: HTTP", e.code, e.read().decode("utf-8", "replace")[:300])
        return 1
    except Exception as e:
        print("FAIL:", e)
        return 1

    try:
        res = json.loads(body)
    except Exception:
        print("FAIL: 응답을 읽을 수 없습니다 —", body[:300])
        return 1
    if not res.get("ok"):
        print("FAIL:", res.get("error"))
        return 1
    if res.get("receipt_id"):
        print("OK: 접수고객 · 상태 {} · 동의 {} · 문진표 {}{}".format(
            res.get("status"), res.get("consent"), "있음" if res.get("intake") else "없음",
            " · " + res["back"] if res.get("back") else ""))
    else:
        print("OK: 고객대장 {} · 캘린더 알림 {}건 · 고객ID {}".format(
            "수정" if res.get("updated") else "등록", res.get("scheduled"), res.get("customer_id")))
    if res.get("pdf"):
        print("PDF:", res["pdf"])
    return 0


if __name__ == "__main__":
    sys.exit(main())

