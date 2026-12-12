#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ ! -d "$ROOT/frontend/node_modules" ]]; then
  echo "==> 安装前端依赖"
  npm --prefix "$ROOT/frontend" install
fi

echo "==> 构建手机端页面"
npm --prefix "$ROOT/frontend" run build

export SPEAKFUN_WEB_ROOT="$ROOT/frontend/dist"
export SPEAKFUN_PORT="${SPEAKFUN_PORT:-8765}"

echo "==> 准备本地化资源"
BIN_DIR="$(cd "$ROOT/mac" && swift build --show-bin-path)"
ditto "$ROOT/mac/Resources" "$BIN_DIR"

echo "==> 启动 Mac 菜单栏 App（swift run）"
cd "$ROOT/mac"
exec swift run SpeakFunBar
