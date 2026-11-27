#!/usr/bin/env bash
# 수집 결과(out/*.json)를 public-data 가지에 날짜별로 커밋합니다 (깃허브 액션 전용)
set -euo pipefail
OUT="$1"
[ -f "$OUT/최신.json" ] || { echo "남길 자료 없음"; exit 0; }
git config user.name "hogaeng-bot"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
WORK=$(mktemp -d)
if git fetch origin public-data 2>/dev/null; then
  git worktree add "$WORK" FETCH_HEAD
  (cd "$WORK" && git checkout -B public-data)
else
  git worktree add --detach "$WORK"
  (cd "$WORK" && git checkout --orphan public-data && git rm -rfq . )
fi
cp "$OUT"/*.json "$WORK"/
cd "$WORK"
git add -A
git commit -qm "공개 정보 $(date -u -d '+9 hours' +%Y-%m-%d)" || { echo "바뀐 것 없음"; exit 0; }
git push origin public-data
