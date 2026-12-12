#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$ROOT/dist/SpeakFun.app"
VERSION="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$ROOT/mac/Info.plist")"
DMG="$ROOT/dist/SpeakFun-${VERSION}.dmg"
SITE_DOWNLOAD_DIR="$ROOT/site/public/downloads"
STAGE="$ROOT/dist/dmg-staging"

npm --prefix "$ROOT" run build

rm -rf "$STAGE"
mkdir -p "$STAGE"
ditto "$APP" "$STAGE/SpeakFun.app"
ln -s /Applications "$STAGE/Applications"

cat > "$STAGE/READ ME.txt" <<EOF
SpeakFun ${VERSION}

简体中文
1. 把 SpeakFun 拖进 Applications（应用程序）文件夹。
2. 首次打开：在「应用程序」里右键 SpeakFun，选择「打开」，再点一次「打开」。
3. 打开「系统设置 > 隐私与安全性 > 辅助功能」，勾选 SpeakFun。
4. 手机和 Mac 连接同一个 Wi-Fi，扫描 Mac 菜单栏里的二维码。

English
1. Drag SpeakFun into Applications.
2. First launch: right-click SpeakFun, choose Open, then Open again.
3. Enable SpeakFun in System Settings > Privacy & Security > Accessibility.
4. Keep the phone and Mac on the same Wi-Fi, then scan the QR code in the Mac menu bar.

This build is not notarized by Apple. The right-click Open step is required once.
Website: https://speakfun.openanthropic.com
EOF

rm -f "$DMG"
hdiutil create \
  -volname "SpeakFun" \
  -srcfolder "$STAGE" \
  -ov \
  -format UDZO \
  "$DMG" >/dev/null

rm -rf "$STAGE"

mkdir -p "$SITE_DOWNLOAD_DIR"
cp "$DMG" "$SITE_DOWNLOAD_DIR/SpeakFun.dmg"
shasum -a 256 "$DMG" | awk '{print $1}' > "$DMG.sha256"
cp "$DMG.sha256" "$SITE_DOWNLOAD_DIR/SpeakFun.dmg.sha256"

echo "DMG: $DMG"
echo "Site asset: $SITE_DOWNLOAD_DIR/SpeakFun.dmg"
echo "SHA-256: $(cat "$DMG.sha256")"
echo ""
echo "注意：当前构建没有 Apple Developer ID 公证，首次打开需要右键 → 打开。"
