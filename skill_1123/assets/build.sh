#!/usr/bin/env bash
# 사용법: bash build.sh wired.html "변민우_인터넷TV"
# HTML -> A4 2장 PDF (1장 처방전 + 2장 가입확인서) + 미리보기 PNG 생성
set -e

HTML="${1:-summary.html}"
NAME="${2:-고객}"
case "$NAME" in
  *.pdf) OUT="$NAME" ;;
  *)     OUT="/home/claude/${NAME}_가입안내서.pdf" ;;
esac

CHROME=""
for p in /opt/pw-browsers/chromium*/chrome-linux64/chrome \
         /opt/pw-browsers/chromium*/chrome-linux/chrome; do
  [ -x "$p" ] && CHROME="$p" && break
done
if [ -z "$CHROME" ]; then
  CHROME=$(command -v chromium || command -v chromium-browser || command -v google-chrome)
fi

"$CHROME" --headless --disable-gpu --no-sandbox --no-pdf-header-footer \
  --print-to-pdf="$OUT" "$HTML" 2>/dev/null

PAGES=$(pdfinfo "$OUT" | awk '/^Pages:/{print $2}')
echo "생성 완료: $OUT (${PAGES}페이지)"
[ "$PAGES" = "2" ] || echo "⚠️  2페이지가 아닙니다 (현재 ${PAGES}p). 폰트 크기나 여백을 조절하세요."

rm -f preview-*.png
pdftoppm -png -r 110 "$OUT" preview
echo "미리보기: preview-1.png / preview-2.png  → Read 도구로 직접 열어서 확인할 것"

