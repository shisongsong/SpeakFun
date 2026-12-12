# SpeakFun

[简体中文](README.md) · [English](README.en.md) · [GitHub](https://github.com/shisongsong/SpeakFun)

把手机变成 Mac 的无线触控板、键盘和语音输入器。

同一 Wi-Fi 下扫码即用。手机不需要安装 App，不需要账号，也不经过云端。

```
手机浏览器  ──  局域网 WebSocket  ──  Mac 菜单栏 App  ──  CGEvent 输入
```

## 能做什么

- **触控板**：单指移动、轻点左键、快速双击、长按拖拽、双指轻点右键、双指滚动，另有拖拽锁。
- **键盘与语音**：直接使用手机系统键盘；点键盘上的麦克风，用系统听写把文字实时送到 Mac 光标处。
- **自动切键盘**：Mac 上进入输入框、光标开始闪烁时，手机自动切到键盘模式。
- **触控板快捷键**：全选、复制、粘贴、剪切、撤销、重做，一键触发。
- **发送历史**：最近 50 条回车发送的内容只保存在手机本地，可查看、复制、清空。
- **多设备**：多台手机可以同时连接，不互相顶号。
- **中英双语**：手机端可在设置里切换中文 / English；Mac 菜单跟随系统语言（中/英）。
- **输入完全本地**：没有账号、数据库或云端输入；可选的匿名安装统计默认关闭，可在 Mac 菜单开启。

## 30 秒安装

要求：macOS 13+、Xcode 15+ 或 Swift 5.9+、Node.js 20.19+ 或 22.12+。

```bash
git clone https://github.com/shisongsong/SpeakFun.git SpeakFun
cd SpeakFun
bash scripts/install-mac.sh
```

脚本会自动安装依赖、构建前端、编译 Mac App、覆盖安装到 `/Applications` 并打开。

没有克隆仓库时，也可以手动执行：

```bash
npm run setup
npm run doctor
npm run build
osascript -e 'tell application "SpeakFun" to quit' 2>/dev/null || true
rm -rf /Applications/SpeakFun.app
ditto dist/SpeakFun.app /Applications/SpeakFun.app
open /Applications/SpeakFun.app
```

## 第一次使用

安装脚本只能完成构建和安装，下面两步需要你亲手确认：

1. **打开辅助功能权限**
   打开「系统设置 → 隐私与安全性 → 辅助功能」，勾选 SpeakFun。
   如果列表里没有它，点「+」从「应用程序」中添加。
2. **允许防火墙传入连接**
   如果 macOS 弹出防火墙提示，选择「允许」。

然后：

1. 确认手机和 Mac 连的是同一个 Wi-Fi。
2. 点 Mac 菜单栏的 SpeakFun 图标，用手机相机扫描二维码。
3. 手机浏览器打开后会自动连接；也可以手动输入菜单里的 6 位配对码。
4. 首次进入控制台会有 5 张上手卡；之后可在设置里重看。

> 配对码会长期保存。重启 App、覆盖安装、升级版本都不需要重新配对；只有点击菜单里的「刷新配对码」才会更换。

### 权限检查

如果手机显示已连接，但鼠标和键盘没有反应：

```bash
curl -s http://127.0.0.1:8765/__diag
```

看返回 JSON 里的 `trusted` 是否为 `true`。如果服务不在 8765，按 8766–8769 依次尝试；菜单栏「监听地址」会显示实际端口。

`/__diag` 只允许本机访问，局域网里的手机无法读取它。

## AI Agent 安装

仓库根目录提供 [`AGENTS.md`](AGENTS.md)，包含架构、约束、非交互安装、验收命令、协议同步规则和常见故障处理。

最短路径：

```bash
bash scripts/install-mac.sh
npm run doctor
npm run test
npm run verify
```

Agent 必须注意：

- 辅助功能授权不能被静默完成，必须提示用户手动勾选。
- 不要结束占用 8765 的其他进程；SpeakFun 会自动顺延端口。
- 不要把服务暴露到公网，不要提交构建产物。
- 修改协议时同步 Swift、Mock、前端、README 和测试。
- 当前宿主端只有 macOS 实现，不要声称已支持其他桌面系统。

## 官网与安装包

- 中文官网：https://speakfun.openanthropic.com/
- English：https://speakfun.openanthropic.com/en/
- 直接下载：https://speakfun.openanthropic.com/download/SpeakFun.dmg

安装包是一个 DMG，体积约 500 KB。打开后把 SpeakFun 拖进 Applications，首次打开在应用程序里右键 → 打开，然后开启辅助功能。手机与 Mac 连同一个 Wi-Fi，扫描菜单栏二维码即可。

当前公开构建还没有使用 Apple Developer ID 公证，Gatekeeper 会要求首次右键打开。正式发布前应补充 Developer ID 签名和 notarization。

## 访问与安装统计

官网和下载量由 Cloudflare Worker + D1 做匿名聚合统计；安装统计由 Mac 端可选上报，默认关闭，可在菜单栏开启。统计不包含输入内容、Hostname 或 IP 地址。

```bash
npm run stats
```

统计口令保存在 `site/.stats-token`（已 gitignore）。也可以访问 https://speakfun.openanthropic.com/stats 输入口令查看页面。删除该文件后重新运行 `npm run deploy:site` 会轮换口令。

统计含义：

- **Visits**：落地页加载次数，尊重 Do Not Track，不写 Cookie。
- **Downloads**：DMG 下载请求次数。
- **Activations**：开启「发送匿名安装统计」的 Mac 安装数，按随机安装 ID 去重。

## 发布官网

首次发布前需要安装 Wrangler 并登录 Cloudflare：

```bash
npx wrangler login
```

然后：

```bash
npm run dmg
npm run deploy:site
```

`deploy:site` 会同步 D1 表结构、更新 `STATS_TOKEN` secret、构建 DMG 并发布 Cloudflare Worker。只想更新文案时可以跳过 DMG：

```bash
SPEAKFUN_SKIP_DMG=1 npm run deploy:site
```

Cloudflare zone 的 Managed robots.txt / Content Signals 可能会追加 AI 爬虫规则；如果 GEO 策略需要完全自定义，请在 Cloudflare Dashboard 关闭该功能或调整规则。

## 手机端怎么用

### 触控板

| 手势 | 行为 |
| --- | --- |
| 单指滑动 | 移动 Mac 光标 |
| 单指轻点 | 左键单击 |
| 快速双击 | 左键双击 |
| 长按后拖动 | 拖拽，松手结束 |
| 双指轻点 | 右键单击 |
| 双指滑动 | 滚动页面 |

### 键盘

- 点底部「键盘」进入输入模式，使用手机输入法打字。
- 输入法选词完成后，文字会增量同步到 Mac 当前光标处。
- 按回车发送：清空草稿、记录一条历史，并自动回到触控板。
- 需要换行时用 `Shift + Enter`。
- 点键盘上的麦克风即可使用系统听写，不需要额外权限。

### 快捷操作

- 触控板下方：全选、复制、粘贴、剪切、撤销、重做。
- 快捷按键条：`Esc`、`Tab`、`Backspace`、`Enter` 和方向键。
- 右上角历史按钮：查看、复制或清空最近发送的内容。

## 开发

```bash
npm run setup
npm run dev
```

`npm run dev` 会同时启动 Mock Mac 服务和 Vite 热更新：

- 手机页面：`http://localhost:3000`
- Mock WebSocket：8765 起自动顺延
- Mock 配对码：`123456`
- `MOCK_PLATFORM=Windows npm run dev` 可模拟非 macOS 宿主，验证 Ctrl 快捷键文案。

真机联调：

```bash
npm run mac:dev
```

只构建前端：

```bash
npm run web:build
```

只构建 Mac App：

```bash
npm run build
```

运行单元测试：

```bash
npm run test
```

## 目录

```
SpeakFun/
├── frontend/                  手机端 Web 应用（React + Vite + Tailwind）
│   └── src/
│       ├── components/        界面、触控板手势、键盘、历史
│       ├── hooks/             连接、唤醒锁、反馈
│       └── lib/               协议、存储、文本分段
├── mac/
│   ├── Sources/
│   │   ├── SpeakFunCore/      协议、键位映射、配对码、文本分块
│   │   └── SpeakFunBar/       菜单栏、HTTP/WS、CGEvent 注入
│   └── Resources/             中英文菜单本地化
├── scripts/                   安装、诊断、构建、DMG、发布、统计脚本
├── site/                      Cloudflare Worker 官网、下载与统计
├── docs/plans/                设计文档
├── AGENTS.md                  Agent 安装与修改指南
├── README.en.md               英文说明
└── dist/                      构建产物（gitignore）
```

## 通信协议

JSON over WebSocket，路径 `/ws`。连接后先发 `hello` 完成配对。

手机 → Mac：

| 消息 | 说明 |
| --- | --- |
| `hello {code, name}` | 配对 |
| `ping {t}` | 延迟测量 |
| `move {dx, dy}` | 相对移动光标 |
| `click {button, count}` | 左/右键，count 1–3 |
| `dragStart` / `dragEnd` | 开始/结束拖拽 |
| `scroll {dx, dy}` | 像素滚动 |
| `text {text}` | 向当前焦点注入文字 |
| `key {name, mods[]}` | 特殊键 / 组合键；mods: `cmd`、`opt`、`ctrl`、`shift` |

Mac → 手机：

| 消息 | 说明 |
| --- | --- |
| `hello {ok, serverName, deviceCount, error, errorCode, platform}` | 配对结果；`platform` 当前为 `macOS` |
| `pong {t}` | 心跳回包 |
| `status {deviceCount}` | 连接设备数量变化 |
| `textFocus {focused}` | Mac 输入框获得/失去焦点 |
| `error {message, code}` | 错误提示；`code` 供客户端翻译 |

心跳每 5 秒一次，15 秒无消息自动清理；手机端断线后指数退避重连。

稳定错误码：`invalidCode`、`notPaired`、`missingAccessibility`、`unsupportedKey`、`invalidMessage`。手机端按 `code` 翻译，缺失时才回退到 `message`。

## 端口与配对码

- 默认端口 8765；被占用时自动尝试 8766–8769。
- 二维码和菜单里的「监听地址」始终使用实际端口。
- 配对码保存在 `~/Library/Preferences/com.speakfun.bar.plist` 的 `speakfun.pairingCode.v1`。
- 手机端把配对信息保存在浏览器 localStorage；清除浏览器数据、换浏览器或服务端口变化后需要重新扫码。

## 可选：固定签名

默认构建使用 ad-hoc 签名，功能正常，但 macOS 可能在每次重装后重新要求辅助功能权限。

如果希望覆盖安装后保留权限，可以配置固定签名：

```bash
cp scripts/local-signing.env.example scripts/local-signing.env
```

按文件内注释准备本地证书和 keychain，然后重新构建。`scripts/local-signing.env` 已被 gitignore，不会提交。

## 常见问题

**手机能打开页面，但一直连不上**

- 确认手机和 Mac 在同一个 Wi-Fi。
- 确认 Mac 防火墙允许 SpeakFun 的传入连接。
- 确认配对码与菜单栏一致。
- 如果使用访客网络或路由器开了「AP 隔离」，手机和 Mac 无法互访，请换到主网络。

**显示已连接，但鼠标键盘没反应**

- 重新检查「系统设置 → 隐私与安全性 → 辅助功能」。
- 访问 `/__diag`，确认 `trusted` 为 `true`。
- 确认 `/Applications/SpeakFun.app` 是最新构建，而不是旧副本。

**升级或重装后又要重新授权**

- 这是 ad-hoc 签名的系统行为。
- 配置固定签名，或重新勾选一次辅助功能。

**WorkBuddy、Slack、VS Code 不自动切键盘**

- SpeakFun 会自动为前台 Electron 应用开启辅助功能树。
- 先点一下应用里的输入框，等一次检测；仍无效时重启该应用。
- 用 `/__diag` 查看 `detectedTextInput` 和焦点角色。

**端口不是 8765**

- 8765 被其他程序占用，SpeakFun 已自动顺延。
- 以菜单栏「监听地址」或 `/__diag` 的实际端口为准。
- 不要为了抢回 8765 去结束其他进程。

**手机还显示旧页面**

- 确认已经重新执行 `npm run build` 并覆盖安装 App。
- 服务对静态资源使用 `no-cache`；仍然异常时关闭页面重新扫码。

**听写没有文字**

- 在 iPhone「设置 → 通用 → 键盘 → 启用听写」中开启。
- 在手机输入页点键盘上的麦克风，而不是 SpeakFun 页面里的按钮。

**换 Wi-Fi 后地址变了**

- 重新打开菜单栏，二维码会按当前局域网 IP 生成。
- 如果 IP 变化但页面仍开着，重新扫码即可。

## 隐私与安全

- 所有输入事件只在本机和同一局域网内的手机之间传输。
- 输入功能没有账号、数据库、云同步或分析 SDK。
- 官网只做匿名聚合访问和下载计数，统计代码不保存 IP 地址；匿名安装统计默认关闭，可在 Mac 菜单开启。
- 配对码用于阻止误连，不是公网安全边界。
- HTTP/WebSocket 在局域网内未额外加密，请使用可信 Wi-Fi，不要把端口映射到公网。
- `/__diag` 只允许本机 loopback 访问。
- 当前公开 DMG 尚未使用 Apple Developer ID 公证，首次打开需要右键 → 打开。

## 平台状态

- **宿主端**：macOS 13+，已实现。
- **手机端**：现代 iOS Safari / Android Chrome，已实现。
- **多语言**：简体中文 + English 已支持；手机端设置里可切换，Mac 菜单跟随系统语言（中/英）。
- **Windows / Linux 宿主**：规划中，尚未实现。

快捷键协议已支持 `cmd`、`opt`、`ctrl`、`shift`；当前 Mac 端界面统一显示 Command。新增宿主系统时需要实现对应的输入注入和修饰键映射，不要在文档里提前声称“已支持”。

## License

[MIT](LICENSE) © 2026 SpeakFun contributors
