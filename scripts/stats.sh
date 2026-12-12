#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TOKEN_FILE="$ROOT/site/.stats-token"
URL="${STATS_URL:-https://speakfun.openanthropic.com/api/stats}"

if [[ ! -f "$TOKEN_FILE" ]]; then
  echo "缺少统计口令：$TOKEN_FILE" >&2
  echo "先运行 npm run deploy:site，或向站点管理员索取 STATS_TOKEN。" >&2
  exit 1
fi

curl --http1.1 -fsS --max-time 30 \
  -H "Authorization: Bearer $(cat "$TOKEN_FILE")" \
  "$URL" | python3 -m json.tool
