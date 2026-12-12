#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
INSTALL_DIR="${SPEAKFUN_INSTALL_DIR:-/Applications}"
TARGET="$INSTALL_DIR/SpeakFun.app"

fail() {
  printf '错误：%s\n' "$1" >&2
  exit 1
}

[[ "$(uname -s)" == "Darwin" ]] || fail "SpeakFun 宿主端需要 macOS 13+"
command -v npm >/dev/null 2>&1 || fail "未找到 npm，请先安装 Node.js 20.19+"
command -v swift >/dev/null 2>&1 || fail "未找到 Swift，请先安装 Xcode 15+ 或 Command Line Tools"

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
NODE_MINOR="$(node -p 'process.versions.node.split(".")[1]' 2>/dev/null || echo 0)"
if [[ ! "$NODE_MAJOR" =~ ^[0-9]+$ ]] || [[ ! "$NODE_MINOR" =~ ^[0-9]+$ ]] \
  || ! { (( NODE_MAJOR > 22 )) \
    || (( NODE_MAJOR == 20 && NODE_MINOR >= 19 )) \
    || (( NODE_MAJOR == 22 && NODE_MINOR >= 12 )); }; then
  fail "需要 Node.js 20.19+ 或 22.12+，当前是 $(node -v 2>/dev/null || echo '未安装')"
fi

OS_VERSION="$(sw_vers -productVersion)"
OS_MAJOR="${OS_VERSION%%.*}"
if [[ ! "$OS_MAJOR" =~ ^[0-9]+$ ]] || (( OS_MAJOR < 13 )); then
  fail "需要 macOS 13+，当前是 $OS_VERSION"
fi

echo "==> 安装依赖"
npm --prefix "$ROOT" run setup

echo "==> 构建 SpeakFun"
npm --prefix "$ROOT" run build

if pgrep -x SpeakFunBar >/dev/null 2>&1; then
  echo "==> 退出正在运行旧版本"
  osascript -e 'tell application "SpeakFun" to quit' >/dev/null 2>&1 || true
  sleep 1
fi

echo "==> 安装到 $TARGET"
mkdir -p "$INSTALL_DIR"
rm -rf "$TARGET"
ditto "$ROOT/dist/SpeakFun.app" "$TARGET"

if [[ "${SPEAKFUN_NO_OPEN:-0}" != "1" ]]; then
  open "$TARGET"
  sleep 2
fi

echo "==> 检查安装结果"
npm --prefix "$ROOT" run doctor

cat <<EOF

SpeakFun 已安装。

还需要确认：
1. 若辅助功能尚未授权，在「系统设置 → 隐私与安全性 → 辅助功能」勾选 SpeakFun。
2. 若 macOS 防火墙弹窗，允许传入连接。
3. 手机与 Mac 连同一个 Wi-Fi，扫描菜单栏二维码。

验证命令：
  npm run doctor
  curl -s http://127.0.0.1:8765/__diag
  端口不是 8765 时，按 8766–8769 依次尝试。
EOF
