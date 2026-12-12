#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_NAME="SpeakFun"
APP="$ROOT/dist/$APP_NAME.app"

if [[ ! -d "$ROOT/frontend/node_modules" ]]; then
  echo "==> 安装前端依赖"
  npm --prefix "$ROOT/frontend" install
fi

echo "==> 构建手机端页面"
npm --prefix "$ROOT/frontend" run build

echo "==> 编译 Mac 菜单栏 App（release）"
swift build -c release --package-path "$ROOT/mac"
BIN_DIR="$(swift build -c release --package-path "$ROOT/mac" --show-bin-path)"
BIN="$BIN_DIR/SpeakFunBar"

if [[ ! -f "$BIN" ]]; then
  echo "找不到可执行文件：$BIN" >&2
  exit 1
fi

echo "==> 组装 $APP_NAME.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources/web"
cp "$ROOT/mac/Info.plist" "$APP/Contents/Info.plist"
cp "$BIN" "$APP/Contents/MacOS/SpeakFunBar"
chmod +x "$APP/Contents/MacOS/SpeakFunBar"
ditto "$ROOT/frontend/dist" "$APP/Contents/Resources/web"
if [[ -d "$ROOT/mac/Resources" ]]; then
  ditto "$ROOT/mac/Resources" "$APP/Contents/Resources"
fi
xattr -cr "$APP" 2>/dev/null || true

if [[ -f "$ROOT/scripts/local-signing.env" ]]; then
  # shellcheck disable=SC1091
  source "$ROOT/scripts/local-signing.env"
fi

SIGN_IDENTITY="${SPEAKFUN_CODESIGN_IDENTITY:-}"
SIGN_KEYCHAIN="${SPEAKFUN_SIGNING_KEYCHAIN:-}"
SIGN_PASSFILE="${SPEAKFUN_SIGNING_PASSWORD_FILE:-}"
SIGN_KEYCHAIN_ARG=()
SIGN_IDENTITY_READY=false

if [[ -n "$SIGN_IDENTITY" ]]; then
  if [[ -n "$SIGN_KEYCHAIN" && -f "$SIGN_KEYCHAIN" && -f "$SIGN_PASSFILE" ]]; then
    if security find-identity -v -p codesigning "$SIGN_KEYCHAIN" 2>/dev/null | grep -F "$SIGN_IDENTITY" >/dev/null; then
      security unlock-keychain -p "$(cat "$SIGN_PASSFILE")" "$SIGN_KEYCHAIN"
      SIGN_KEYCHAIN_ARG=(--keychain "$SIGN_KEYCHAIN")
      SIGN_IDENTITY_READY=true
    fi
  elif security find-identity -v -p codesigning 2>/dev/null | grep -F "$SIGN_IDENTITY" >/dev/null; then
    SIGN_IDENTITY_READY=true
  fi
fi

if [[ "$SIGN_IDENTITY_READY" == true ]]; then
  if codesign --force --timestamp=none "${SIGN_KEYCHAIN_ARG[@]}" --sign "$SIGN_IDENTITY" "$APP"; then
    echo "==> 已用固定证书签名（${SIGN_IDENTITY}），重装不会丢辅助功能权限"
  else
    echo "警告：固定证书签名失败，退回 ad-hoc 签名"
    codesign --force --sign - "$APP" >/dev/null 2>&1 || true
  fi
else
  if codesign --force --sign - "$APP" >/dev/null 2>&1; then
    echo "==> 已做 ad-hoc 签名（重装后需重新授权辅助功能）"
    if [[ -z "$SIGN_IDENTITY" ]]; then
      echo "    想保留辅助功能权限？参考 scripts/local-signing.env.example 配置固定证书。"
    fi
  else
    echo "提示：签名失败，本机仍可直接运行"
  fi
fi

echo ""
echo "完成：$APP"
echo "把 SpeakFun.app 拖进「应用程序」后打开，按菜单栏提示开启辅助功能权限。"
