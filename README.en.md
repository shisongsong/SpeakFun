# SpeakFun

[简体中文](README.md) · [English](README.en.md) · [GitHub](https://github.com/shisongsong/SpeakFun)

Turn your phone into a wireless trackpad, keyboard, and voice input device for your Mac.

Scan a QR code on the same Wi-Fi and start. No phone app, no account, and no cloud.

```
Phone browser  ──  local WebSocket  ──  Mac menu bar app  ──  CGEvent input
```

## What it does

- **Trackpad**: one-finger move, tap to click, double-tap, press-and-drag, two-finger right-click, two-finger scroll, plus a drag lock.
- **Keyboard and voice**: use the phone's own keyboard; tap its microphone to dictate into the current Mac text field.
- **Automatic keyboard switch**: when a text field gets focus on the Mac, the phone switches to keyboard mode.
- **Shortcuts**: select all, copy, paste, cut, undo, and redo from the trackpad.
- **Sent history**: the last 50 messages sent with Enter are stored only on the phone and can be viewed, copied, or cleared.
- **Multiple phones**: several phones can connect at once without kicking each other off.
- **Input stays local**: no account, database, or cloud input. Optional anonymous install stats are off by default and can be enabled from the Mac menu.

## Install in 30 seconds

Requirements: macOS 13+, Xcode 15+ or Swift 5.9+, and Node.js 20.19+ or 22.12+.

```bash
git clone https://github.com/shisongsong/SpeakFun.git SpeakFun
cd SpeakFun
bash scripts/install-mac.sh
```

The script installs dependencies, builds the phone app, compiles the Mac app, replaces `/Applications/SpeakFun.app`, and opens it.

Manual install:

```bash
npm run setup
npm run doctor
npm run build
osascript -e 'tell application "SpeakFun" to quit' 2>/dev/null || true
rm -rf /Applications/SpeakFun.app
ditto dist/SpeakFun.app /Applications/SpeakFun.app
open /Applications/SpeakFun.app
```

## First run

Two steps must be confirmed by the user:

1. **Enable Accessibility**
   Open System Settings → Privacy & Security → Accessibility and enable SpeakFun.
   If it is not listed, add it from Applications.
2. **Allow incoming connections**
   If macOS asks about the firewall, choose Allow.

Then:

1. Make sure the phone and Mac are on the same Wi-Fi.
2. Click the SpeakFun icon in the Mac menu bar and scan the QR code with the phone camera.
3. The phone connects automatically, or you can type the 6-digit code.
4. The first visit shows five quick-start cards.

> The pairing code is saved. Restarting the app, replacing it, or upgrading does not require pairing again. Only “Refresh pairing code” in the Mac menu changes it.

### Check permissions

If the phone says connected but input does nothing:

```bash
curl -s http://127.0.0.1:8765/__diag
```

Check that `trusted` is `true`. If the service is not on 8765, try 8766–8769. The Mac menu shows the actual listening address.

`/__diag` is available only from the local machine; phones on the LAN cannot read it.

## For AI agents

[`AGENTS.md`](AGENTS.md) contains the architecture, constraints, non-interactive install path, verification commands, protocol sync rules, and troubleshooting. It is written in Simplified Chinese.

Short path:

```bash
bash scripts/install-mac.sh
npm run doctor
npm run test
npm run verify
```

Agents must remember:

- Accessibility permission cannot be granted silently; ask the user to enable it manually.
- Do not kill other processes using port 8765; SpeakFun automatically tries 8766–8769.
- Do not expose the service to the public internet or commit build artifacts.
- When changing the protocol, update Swift, mock server, frontend, README, and tests.
- The native host currently supports macOS only. Do not claim Windows or Linux support prematurely.

## Website and download

- Chinese site: https://speakfun.openanthropic.com/
- English site: https://speakfun.openanthropic.com/en/
- Direct download: https://speakfun.openanthropic.com/download/SpeakFun.dmg

The DMG is about 500 KB. Open it, drag SpeakFun into Applications, right-click Open on first launch, then enable Accessibility. Keep the phone and Mac on the same Wi-Fi and scan the menu bar QR code.

The current public build is not notarized with an Apple Developer ID, so the first right-click Open is required. A proper release should add Developer ID signing and notarization.

## Visit and install stats

The website uses a Cloudflare Worker and D1 for anonymous aggregate visit and download counts. The Mac app can optionally report one install activation; it is off by default and can be enabled from the menu. No input, hostname, or IP address is stored.

```bash
npm run stats
```

The stats token is stored in `site/.stats-token` (gitignored). You can also open https://speakfun.openanthropic.com/stats and enter the token. Delete the file and run `npm run deploy:site` to rotate it.

- **Visits**: landing page loads. Respects Do Not Track and sets no cookies.
- **Downloads**: DMG download requests.
- **Activations**: distinct Mac installs that enabled anonymous stats, keyed by a random install ID.

## Deploying the website

Install Wrangler and log in to Cloudflare once:

```bash
npx wrangler login
```

Then:

```bash
npm run dmg
npm run deploy:site
```

`deploy:site` applies the D1 schema, updates the `STATS_TOKEN` secret, builds the DMG, and deploys the Worker. To update copy only:

```bash
SPEAKFUN_SKIP_DMG=1 npm run deploy:site
```

Cloudflare's Managed robots.txt / Content Signals on the zone may append AI crawler rules. Disable or adjust it in the Cloudflare dashboard if the GEO policy needs full control.

## Using the phone

### Trackpad

| Gesture | Action |
| --- | --- |
| One-finger slide | Move the Mac cursor |
| One-finger tap | Left click |
| Double-tap | Double-click |
| Press and drag | Drag; release to end |
| Two-finger tap | Right click |
| Two-finger slide | Scroll |

### Keyboard

- Tap **Keyboard** and use the phone input method.
- After IME composition finishes, text is synced to the Mac cursor.
- Press Enter to send: the draft clears, a history entry is saved, and the phone returns to the trackpad.
- Use `Shift + Enter` for a newline.
- Tap the microphone on the system keyboard for dictation; no extra permission is needed.

### Shortcuts

- Below the trackpad: select all, copy, paste, cut, undo, redo.
- Quick keys: `Esc`, `Tab`, `Backspace`, `Enter`, and arrow keys.
- History button at the top right: view, copy, or clear recent messages.

The shortcut labels follow the host platform reported by the Mac. macOS uses Command; future hosts can use Ctrl.

## Development

```bash
npm run setup
npm run dev
```

`npm run dev` starts the mock Mac server and Vite:

- Phone page: `http://localhost:3000` (or the next free port)
- Mock WebSocket: starts at 8765 and moves to the next free port
- Mock pairing code: `123456`
- `MOCK_PLATFORM=Windows npm run dev` simulates a non-macOS host to verify Ctrl shortcut labels.

Run against the real Mac app:

```bash
npm run mac:dev
```

Build only the phone page:

```bash
npm run web:build
```

Build only the Mac app:

```bash
npm run build
```

Run unit tests:

```bash
npm run test
```

## Layout

```
SpeakFun/
├── frontend/                  Phone web app (React + Vite + Tailwind)
│   └── src/
│       ├── components/        UI, trackpad gestures, keyboard, history
│       ├── hooks/             Connection, wake lock, feedback
│       ├── lib/               Protocol, storage, text segmentation
│       └── i18n.jsx           Chinese/English dictionaries and context
├── mac/
│   ├── Sources/
│   │   ├── SpeakFunCore/      Protocol, key map, pairing code, text chunking
│   │   └── SpeakFunBar/       Menu bar, HTTP/WS, CGEvent injection
│   └── Resources/             Chinese/English menu localization
├── scripts/                   Install, doctor, build, DMG, deploy, stats scripts
├── site/                      Cloudflare Worker site, download, and stats
├── docs/plans/                Design notes
├── AGENTS.md                  Agent install and editing guide
├── README.en.md               English guide
└── dist/                      Build output (gitignored)
```

## Protocol

JSON over WebSocket at `/ws`. The first message must be `hello`.

Phone → Mac:

| Message | Description |
| --- | --- |
| `hello {code, name}` | Pair |
| `ping {t}` | Latency measurement |
| `move {dx, dy}` | Relative cursor move |
| `click {button, count}` | Left/right, count 1–3 |
| `dragStart` / `dragEnd` | Start/end drag |
| `scroll {dx, dy}` | Pixel scroll |
| `text {text}` | Inject text at the current focus |
| `key {name, mods[]}` | Special key or shortcut; mods: `cmd`, `opt`, `ctrl`, `shift` |

Mac → Phone:

| Message | Description |
| --- | --- |
| `hello {ok, serverName, deviceCount, error, errorCode, platform}` | Pair result |
| `pong {t}` | Heartbeat reply |
| `status {deviceCount}` | Connected device count changed |
| `textFocus {focused}` | Mac text field focus changed |
| `error {message, code}` | Error with a stable code for translation |

Heartbeat every 5 seconds; clients are removed after 15 seconds without messages. The phone reconnects with exponential backoff.

Stable error codes: `invalidCode`, `notPaired`, `missingAccessibility`, `unsupportedKey`, `invalidMessage`. The phone translates them by `code` and falls back to `message` only when needed.

## Ports and pairing

- Default port 8765; tries 8766–8769 when occupied.
- The QR code and “Listening address” always use the real port.
- The pairing code is stored in `~/Library/Preferences/com.speakfun.bar.plist` under `speakfun.pairingCode.v1`.
- The phone stores pairing data in browser localStorage. Clearing browser data, switching browsers, or changing the service port requires scanning again.

## Optional: stable signing

The default build uses ad-hoc signing. It works, but macOS may ask for Accessibility permission again after each replacement.

To keep the permission across reinstalls, configure a stable local signing identity:

```bash
cp scripts/local-signing.env.example scripts/local-signing.env
```

Prepare the certificate and keychain as described in that file, then rebuild. `scripts/local-signing.env` is gitignored.

## Troubleshooting

**The page opens but the phone cannot connect**

- Make sure both devices are on the same Wi-Fi.
- Allow incoming connections for SpeakFun in the macOS firewall.
- Check that the pairing code matches the menu bar.
- Guest networks and router “AP isolation” block device-to-device traffic; use the main network.

**Connected, but input does nothing**

- Recheck System Settings → Privacy & Security → Accessibility.
- Open `/__diag` and verify `trusted` is `true`.
- Make sure `/Applications/SpeakFun.app` is the latest build.

**Permission is requested again after an upgrade**

- This is expected with ad-hoc signing.
- Configure stable signing or enable Accessibility once more.

**Electron apps do not switch to keyboard automatically**

- SpeakFun enables the accessibility tree for the frontmost Electron app.
- Click a text field once and wait for detection; restart the app if needed.
- Use `/__diag` to inspect `detectedTextInput` and the focused role.

**The port is not 8765**

- Another process is using 8765 and SpeakFun moved on.
- Use the “Listening address” in the menu bar or `/__diag`.
- Do not kill the other process just to get 8765 back.

**The phone shows an old page**

- Rebuild and replace the installed app.
- Static assets use `no-cache`; if it is still stale, close the page and scan again.

**Dictation does not insert text**

- Enable dictation in iPhone Settings → General → Keyboard.
- Tap the microphone on the phone keyboard, not a SpeakFun button.

**The URL changes after switching Wi-Fi**

- Reopen the menu bar; the QR code uses the current LAN IP.
- Scan again if the page is still open.

## Privacy and security

- Input events travel only between the local Mac and phones on the same LAN.
- The input product has no account, database, cloud sync, or analytics SDK.
- The website counts anonymous visits and downloads without storing IP addresses. Anonymous install stats are off by default and can be enabled from the Mac menu.
- The pairing code prevents accidental connections; it is not a public-internet security boundary.
- HTTP/WebSocket traffic is not additionally encrypted on the LAN. Use trusted Wi-Fi and never expose the port to the internet.
- `/__diag` is restricted to local loopback access.
- The current public DMG is not notarized with an Apple Developer ID; right-click Open is required on first launch.

## Platform status

- **Host**: macOS 13+, implemented.
- **Phone**: modern iOS Safari / Android Chrome, implemented.
- **UI languages**: Simplified Chinese and English, implemented. Switch on the phone; the Mac menu follows the system language (Chinese/English).
- **Windows / Linux host**: planned, not implemented.

The protocol supports `cmd`, `opt`, `ctrl`, and `shift`. The macOS host maps them to CGEvent flags. A new host must implement its own input injection and modifier mapping; do not claim support before it exists.

## License

[MIT](LICENSE) © 2026 SpeakFun contributors
