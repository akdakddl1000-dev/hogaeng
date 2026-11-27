#!/usr/bin/env bash
# BCRM 받은 엑셀 · 상태 · 모양 · 화면기록을 bcrm-data 가지에 쌓습니다 (덮어쓰지 않음 — 같은 이름이 있으면 건너뜀)
set -euo pipefail
OUT="$1"
git config user.name "hogaeng-bot"; git config user.email "hogaeng-bot@users.noreply.github.com"
git worktree remove --force _data 2>/dev/null || true; rm -rf _data; git worktree prune
if git fetch -q origin bcrm-data 2>/dev/null; then git worktree add -q --detach _data FETCH_HEAD; (cd _data && git checkout -q -B bcrm-data);
else git worktree add -q --detach _data && (cd _data && git checkout -q --orphan bcrm-data && git rm -rqf . >/dev/null 2>&1 || true); fi
mkdir -p _data/엑셀 _data/화면기록
for f in "$OUT"/엑셀/*; do [ -e "$f" ] || continue; b=$(basename "$f"); [ -e "_data/엑셀/$b" ] || cp "$f" "_data/엑셀/$b"; done
for f in "$OUT"/화면기록_*.json; do [ -e "$f" ] || continue; cp -n "$f" _data/화면기록/ ; done
[ -e "$OUT/상태.json" ] && cp "$OUT/상태.json" _data/상태.json
[ -e "$OUT/기준모양.json" ] && [ ! -e _data/기준모양.json ] && cp "$OUT/기준모양.json" _data/기준모양.json
[ -e "$OUT/상태.json" ] && { cat "$OUT/상태.json" | tr -d '\n'; echo; } >> _data/기록.jsonl
cd _data && git add -A && (git diff --cached --quiet || git commit -qm "BCRM 수집 $(date -u +%FT%TZ)") && git push -q origin bcrm-data
