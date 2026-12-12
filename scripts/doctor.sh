#!/usr/bin/env bash
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FAILURES=0
WARNINGS=0

info() { printf '  %s\n' "$1"; }
ok() { printf '  [ok] %s\n' "$1"; }
warn() { printf '  [warn] %s\n' "$1"; WARNINGS=$((WARNINGS + 1)); }
fail() { printf '  [fail] %s\n' "$1"; FAILURES=$((FAILURES + 1)); }
section() { printf '\n%s\n' "$1"; }

section "SpeakFun doctor"

if [[ "$(uname -s)" != "Darwin" ]]; then
  fail "This host app currently requires macOS 13+."
else
  OS_VERSION="$(sw_vers -productVersion 2>/dev/null || echo 0)"
  OS_MAJOR="${OS_VERSION%%.*}"
  if [[ "$OS_MAJOR" =~ ^[0-9]+$ ]] && (( OS_MAJOR >= 13 )); then
    ok "macOS $OS_VERSION ($(uname -m))"
  else
    fail "macOS 13+ required, found $OS_VERSION"
  fi
fi

section "Build tools"
if command -v swift >/dev/null 2>&1; then
  ok "$(swift --version 2>/dev/null | head -n 1)"
else
  fail "Swift 5.9+ not found. Install Xcode 15+ or Command Line Tools."
fi

if command -v node >/dev/null 2>&1; then
  NODE_VERSION="$(node -p 'process.versions.node')"
  NODE_MAJOR="${NODE_VERSION%%.*}"
  NODE_REST="${NODE_VERSION#*.}"
  NODE_MINOR="${NODE_REST%%.*}"
  if (( NODE_MAJOR > 22 )) \
    || (( NODE_MAJOR == 20 && NODE_MINOR >= 19 )) \
    || (( NODE_MAJOR == 22 && NODE_MINOR >= 12 )); then
    ok "Node.js $NODE_VERSION"
  else
    fail "Node.js 20.19+ or 22.12+ required, found $NODE_VERSION"
  fi
else
  fail "Node.js 20.19+ not found."
fi

if command -v npm >/dev/null 2>&1; then
  ok "npm $(npm -v)"
else
  fail "npm not found."
fi

section "Dependencies"
if [[ -d "$ROOT/frontend/node_modules" ]]; then
  ok "frontend dependencies installed"
else
  warn "frontend dependencies missing. Run: npm run setup"
fi
if [[ -d "$ROOT/node_modules/ws" ]]; then
  ok "mock server dependencies installed"
else
  warn "mock server dependencies missing. Run: npm run setup"
fi
if [[ -f "$ROOT/scripts/local-signing.env" ]]; then
  ok "local signing config found (stable Accessibility permission)"
else
  warn "no scripts/local-signing.env; ad-hoc signing is used and permission may reset after rebuilds"
fi

section "Installed app"
if [[ -d "/Applications/SpeakFun.app" ]]; then
  ok "/Applications/SpeakFun.app exists"
  if codesign --verify --deep --strict "/Applications/SpeakFun.app" >/dev/null 2>&1; then
    ok "code signature is valid"
  else
    warn "code signature verification failed"
  fi
else
  warn "/Applications/SpeakFun.app not installed yet. Run: npm run build"
fi

section "Running host"
FOUND_PORT=""
SERVICE_UP=0
ACCESS_OK=0
for port in 8765 8766 8767 8768 8769; do
  if curl -fsS --max-time 1 "http://127.0.0.1:${port}/__diag" >/tmp/speakfun-diag.json 2>/dev/null; then
    FOUND_PORT="$port"
    SERVICE_UP=1
    break
  fi
done

if [[ -n "$FOUND_PORT" ]]; then
  ok "local service is running on 127.0.0.1:$FOUND_PORT"
  if grep -Eq '"trusted"[[:space:]]*:[[:space:]]*true' /tmp/speakfun-diag.json; then
    ACCESS_OK=1
    ok "Accessibility permission is granted"
  else
    warn "Accessibility permission is NOT granted. Enable SpeakFun in System Settings > Privacy & Security > Accessibility."
  fi
else
  info "service is not running (open /Applications/SpeakFun.app to start it)"
fi
rm -f /tmp/speakfun-diag.json

if (( FAILURES > 0 )); then
  printf '\n  请先修复上面的 [fail] 项，然后重新运行：npm run doctor\n'
  exit 1
fi

if (( SERVICE_UP == 1 && ACCESS_OK == 1 )); then
  printf '\n  环境就绪：手机与 Mac 连同一 Wi-Fi，扫描菜单栏二维码即可。\n'
  exit 0
fi

section "Next steps"
cat <<'EOF'
  1. npm run setup
  2. npm run build
  3. open dist/SpeakFun.app
  4. Enable SpeakFun in System Settings > Privacy & Security > Accessibility
  5. Scan the QR code from the menu bar with your phone
EOF

if (( WARNINGS > 0 )); then
  printf '\n  %s warning(s). The app can still run.\n' "$WARNINGS"
fi
