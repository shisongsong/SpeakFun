# SpeakFun Agent Guide

本文件写给 AI Agent 和自动化脚本。目标是让 Agent 在不猜测架构、不破坏用户环境的前提下，安装、验证、修改并发布 SpeakFun。

## 项目是什么

SpeakFun 把手机浏览器变成 Mac 的无线触控板、键盘和语音输入器。

- Mac 端：Swift 菜单栏 App，内嵌 HTTP + WebSocket 服务，用 CGEvent 注入输入。
- 手机端：React + Vite + Tailwind 单页应用，由 Mac App 静态托管，手机无需安装 App。
- 连接：同一 Wi-Fi 局域网直连，扫码或输入 6 位配对码。
- 输入：无账号、无数据库、无云端输入；官网只做匿名聚合统计，安装统计可选且默认关闭。

## 给 Agent 的硬性约束

- 宿主端当前只支持 macOS 13+，手机端支持现代 iOS Safari / Android Chrome。
- 手机输入、配对码和发送历史不得上传，也不要为输入功能引入账号体系、数据库、分析 SDK 或远程日志。
- 官网/下载页和可选的匿名安装计数可以使用 Cloudflare；安装计数必须默认关闭、说明用途，并且只发送随机安装 ID、版本和系统版本。
- 不要在日志、异常上报或测试快照中记录用户输入内容。
- 不要默认把服务暴露到公网；只允许局域网访问。
- 不要 `kill` 占用 8765 的其他进程。SpeakFun 会自动顺延到 8766–8769，端口以菜单或 `/__diag` 为准。
- 不要提交 `node_modules/`、`frontend/node_modules/`、`frontend/dist/`、`dist/`、`mac/.build/`、`scripts/local-signing.env`。
- `/__diag` 只允许本机 loopback 访问；不要把它改回局域网可访问。
- 修改协议字段时同步更新：Swift `ServerMessage`、`scripts/mock-mac-server.js`、`frontend/src/hooks/useConnection.js`、README、设计文档和测试。
- 错误提示使用稳定 `code`（如 `invalidCode`、`missingAccessibility`），前端通过 `frontend/src/i18n.jsx` 翻译；不要在协议里只放中文文案。
- 新增手机端可见文案时使用 `useI18n()`，同步补充英文词典；新增 Mac 菜单文案时使用 `L(...)`，同步更新 `mac/Resources/*.lproj/Localizable.strings`。
- 辅助功能（Accessibility）授权不能被 Agent 静默完成，必须明确提示用户手动勾选。
- 仓库只保留遥控器相关功能与文档，不添加无关产品线的描述或代码。

## 最短安装路径

在仓库根目录执行：

```bash
bash scripts/install-mac.sh
```

脚本会完成：环境检查 → 安装依赖 → 构建前端 → 编译 Swift → 覆盖安装到 `/Applications` → 打开 App。

安装后必须由用户完成：

1. 在「系统设置 → 隐私与安全性 → 辅助功能」勾选 SpeakFun。
2. 允许 macOS 防火墙的传入连接（若弹出）。
3. 手机与 Mac 连接同一个 Wi-Fi，扫描菜单栏二维码。

## 手动安装（不能执行脚本时）

```bash
npm run setup
npm run doctor
npm run build
osascript -e 'tell application "SpeakFun" to quit' 2>/dev/null || true
rm -rf /Applications/SpeakFun.app
ditto dist/SpeakFun.app /Applications/SpeakFun.app
open /Applications/SpeakFun.app
```

环境要求：

- macOS 13+
- Xcode 15+ 或 Swift 5.9+
- Node.js 20.19+ 或 22.12+

## 验收命令

```bash
npm run doctor
npm run test
npm run verify
```

预期：

- `npm run test` 通过全部 Swift 单元测试。
- `npm run verify` 通过单元测试并完成前端生产构建。
- `npm run doctor` 输出 `[ok]`；辅助功能未授权时只应有 `[warn]`。
- `curl -s http://127.0.0.1:8765/__diag` 返回 JSON，且从局域网 IP 访问返回 404。

运行中的服务端口可能不是 8765，先按 8765–8769 依次探测。

### 验证配对与 WebSocket

```bash
CODE=$(defaults read com.speakfun.bar speakfun.pairingCode.v1)
node -e '
const WebSocket = require("./node_modules/ws");
const ws = new WebSocket("ws://127.0.0.1:8765/ws");
ws.on("open", () => ws.send(JSON.stringify({type:"hello",code:process.argv[1],name:"agent"})));
ws.on("message", (raw) => { console.log(String(raw)); ws.close(); });
setTimeout(() => process.exit(2), 3000);
' "$CODE"
```

预期收到 `{"type":"hello","ok":true,...}`。

配对码保存在 `UserDefaults` 的 `speakfun.pairingCode.v1`，重启和覆盖安装后保持不变；只有用户点击「刷新配对码」才会变化。

## 开发模式

```bash
npm run dev
```

启动 Mock Mac 服务 + Vite 热更新：

- 手机页面：`http://localhost:3000`
- Mock WebSocket：8765 起自动顺延
- Mock 配对码：`123456`

真机联调：

```bash
npm run mac:dev
```

构建 DMG 安装包：

```bash
npm run dmg
```

发布官网与统计 Worker（需先 `npx wrangler login`）：

```bash
npm run deploy:site
```

只看统计：

```bash
npm run stats
```

官网地址是 `https://speakfun.openanthropic.com/`，统计口令在 `site/.stats-token`（已 gitignore）。`site/public/downloads/*.dmg` 是构建产物，不要提交。

只构建前端：

```bash
npm run web:build
```

只构建 Mac App：

```bash
npm run build
```

## 目录说明

```
frontend/src/components/  手机端界面与手势
frontend/src/hooks/       连接、唤醒锁、反馈
frontend/src/lib/         协议、存储、历史、文本分段、平台能力
frontend/src/i18n.jsx     手机端中英文词典与语言上下文
mac/Sources/SpeakFunCore/ 协议解析、键位映射、配对码、文本分块
mac/Sources/SpeakFunBar/  菜单栏、HTTP/WS 服务、输入注入、辅助功能、本地化
mac/Resources/            中英文 Localizable.strings / InfoPlist.strings
scripts/                  安装、诊断、构建、Mock、开发脚本
site/                     Cloudflare Worker 官网、下载与统计
scripts/                  安装、诊断、构建、Mock、开发脚本
docs/plans/               设计文档
README.md / README.en.md  中文 / 英文说明
```

## 关键运行参数

- `SPEAKFUN_PORT`：起始端口，默认 8765。
- `SPEAKFUN_CODE`：固定 6 位数字配对码，仅调试用。
- `SPEAKFUN_DRY_RUN=1`：不注入真实按键，只打印输入。
- `SPEAKFUN_WEB_ROOT`：手机页面静态目录。
- `MOCK_PLATFORM`：Mock 宿主平台，默认 `macOS`；可设为 `Windows` 验证 Ctrl 文案。
- `SPEAKFUN_CODESIGN_IDENTITY`：可选固定签名证书名。
- `SPEAKFUN_SIGNING_KEYCHAIN`：可选签名 keychain 路径。
- `SPEAKFUN_SIGNING_PASSWORD_FILE`：可选 keychain 密码文件。

固定签名配置放在 `scripts/local-signing.env`（已 gitignore），模板见 `scripts/local-signing.env.example`。没有固定签名时会回退 ad-hoc，重装后 macOS 可能重新要求辅助功能权限。

## 常见故障

- **手机连不上**：同一 Wi-Fi、Mac 防火墙、配对码是否一致。
- **连上但无法控制**：辅助功能未授权，或 App 不是最新构建。看 `/__diag` 的 `trusted`。
- **Electron 应用不自动切键盘**：首次聚焦后等待一次检测；仍无效时点一下输入框或重启该应用。
- **端口不是 8765**：端口被占用，服务已自动顺延；菜单「监听地址」显示实际地址。
- **重装后权限丢失**：使用固定签名或重新勾选辅助功能；ad-hoc 签名会触发重授权。
- **手机仍显示旧页面**：确认构建后已覆盖安装 App；服务对静态资源使用 `no-cache`。

## 修改与验证约定

1. 改前端后运行 `npm run web:build`。
2. 改 Swift 后运行 `npm run test`。
3. 改协议后同步 Swift、Mock、前端、测试和 README。
4. 改安装流程后运行 `bash -n scripts/*.sh` 和 `npm run doctor`。
5. 发布前运行 `npm run verify`，再执行 `bash scripts/install-mac.sh` 做一次真机验收。
6. 改官网后运行 `npm run deploy:site`；如果只改文案可加 `SPEAKFUN_SKIP_DMG=1`。
7. 改统计表结构后同步 `site/schema.sql`、`site/worker/index.js` 和统计页。
8. 未经用户明确要求，不要提交、打 tag 或发布。

## 当前平台边界

- 宿主端只有 macOS 实现。
- 协议已支持 `cmd/opt/ctrl/shift`，并在 `hello.platform` 暴露宿主平台；手机端已按平台显示 Command / Ctrl，快捷键协议不写死 macOS。
- 手机端已支持简体中文 / English；Mac 菜单通过 `.lproj` 跟随系统语言。新增语言或宿主系统时不要伪造“已支持”，同步更新 README 和测试。
