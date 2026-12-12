#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONFIG="$ROOT/site/wrangler.jsonc"
TOKEN_FILE="$ROOT/site/.stats-token"

if [[ ! -f "$TOKEN_FILE" ]]; then
  umask 077
  openssl rand -hex 32 > "$TOKEN_FILE"
  echo "已生成新的统计口令：$TOKEN_FILE"
fi

echo "==> 同步 D1 表结构"
npx --no-install wrangler d1 execute speakfun-stats --remote --config "$CONFIG" --file "$ROOT/site/schema.sql" >/dev/null
echo "    ok"

echo "==> 更新 STATS_TOKEN secret"
cat "$TOKEN_FILE" | npx --no-install wrangler secret put STATS_TOKEN --config "$CONFIG" >/dev/null
echo "    ok"

if [[ "${SPEAKFUN_SKIP_DMG:-0}" != "1" ]]; then
  echo "==> 构建 DMG 与站点下载文件"
  npm --prefix "$ROOT" run dmg
fi

echo "==> 发布 Cloudflare Worker"
npx --no-install wrangler deploy --config "$CONFIG"

cat <<EOF

官网：https://speakfun.openanthropic.com/
英文：https://speakfun.openanthropic.com/en/
统计：npm run stats
D1：speakfun-stats
EOF
