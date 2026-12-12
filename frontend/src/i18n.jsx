import { createContext, useCallback, useContext, useEffect, useMemo } from 'react'
import { useSettings } from './contexts/SettingsContext'

const EN = {
  'SpeakFun · 手机遥控 Mac': 'SpeakFun · Phone remote for Mac',
  '把手机变成 Mac 的无线触控板、键盘和语音输入器':
    'Turn your phone into a wireless trackpad, keyboard, and voice input for your Mac',
  '切换主题': 'Toggle theme',
  '切换语言': 'Switch language',
  '手机就是遥控器': 'Your phone is the remote',
  '触控板、键盘和语音，一起接管 Mac': 'Trackpad, keyboard, and voice for your Mac',
  '输入 Mac 菜单栏上的配对码': 'Enter the pairing code from your Mac menu bar',
  '6 位配对码': '6-digit pairing code',
  '正在呼叫 Mac…': 'Calling your Mac…',
  '换一个配对码': 'Use another code',
  '配对码不正确，再看看 Mac 菜单栏': 'Incorrect code. Check your Mac menu bar.',
  '用手机相机扫码会自动进来，也可以手动输入':
    'Scan with your phone camera, or type the code',
  '连接中': 'Connecting',
  '连接遥控': 'Connect',
  '在 Mac 菜单栏打开 SpeakFun': 'Open SpeakFun from the Mac menu bar',
  '扫码，或把配对码敲进来': 'Scan the QR code or type the pairing code',
  '同一 Wi-Fi，配对一次就会记住': 'Same Wi-Fi. Pair once and it remembers.',
  '连不上？查看排查步骤': "Can't connect? See troubleshooting",
  '局域网直连 · 数据不离开 Wi-Fi': 'Direct on your LAN · data stays on Wi-Fi',
  '第 {n} 页': 'Page {n}',
  '请输入 6 位数字配对码': 'Enter the 6-digit pairing code',
  '配对码不正确': 'Incorrect pairing code',
  '请先完成配对': 'Pair first',
  '需要辅助功能权限': 'Accessibility permission is required',
  '不支持的按键': 'Unsupported key',
  '消息不合法': 'Invalid message',
  'Mac 端出了点问题': 'Something went wrong on your Mac',
  '已解除配对': 'Unpaired',
  '正在重新连接…': 'Reconnecting…',
  '查看发送历史': 'View sent history',
  '打开设置': 'Open settings',
  '连接断开，正在自动重连…': 'Disconnected. Reconnecting automatically…',
  '立即重连': 'Reconnect now',
  '正在重连…': 'Reconnecting…',
  '已连接 · 局域网直连': 'Connected · local network',
  '信号断开，别急': 'Signal lost, hang tight',
  '准备就绪': 'Ready',
  '触控板': 'Trackpad',
  '键盘': 'Keyboard',
  '拖拽中 · 松手结束': 'Dragging · release to end',
  '拖拽已锁定 · 再点一下结束': 'Drag locked · tap again to end',
  '轻点左键 · 双指轻点右键 · 双指滑动滚动':
    'Tap left · two-finger tap right · two-finger scroll',
  '滚动中': 'Scrolling',
  '全选': 'Select all',
  '复制': 'Copy',
  '粘贴': 'Paste',
  '剪切': 'Cut',
  '撤销': 'Undo',
  '重做': 'Redo',
  '删': 'Del',
  '上': 'Up',
  '左': 'Left',
  '下': 'Down',
  '右': 'Right',
  '左键': 'Left',
  '右键': 'Right',
  '拖拽': 'Drag',
  '已锁': 'Locked',
  '语音输入：点系统键盘上的麦克风': 'Voice: tap the mic on your keyboard',
  '清空草稿': 'Clear draft',
  '点一下开始输入': 'Tap to start typing',
  '在这里输入，文字会实时出现在 Mac 上…': 'Type here — text appears on your Mac…',
  '输入要发送到 Mac 的文字': 'Text to send to your Mac',
  '回车发送并回触控板 · 草稿 {count} 字符': 'Enter sends & returns · {count} chars',
  '返回触控板': 'Back to trackpad',
  '30 秒上手遥控': 'Learn the remote in 30 seconds',
  '跳过': 'Skip',
  '开始使用': 'Get started',
  '单指滑，光标跟着跑': 'One finger moves the cursor',
  '单指滑动移动光标，轻点一下是左键，快速点两下是双击。长按 0.3 秒再拖，就是按住拖拽。':
    'Slide to move. Tap for left click, double-tap to double-click. Press for 0.3s, then drag.',
  '双指，页面滚起来': 'Two fingers scroll',
  '双指上下滑动就是滚轮，方向可以在设置里换成自然滚动。双指轻点一下就是右键。':
    'Slide up or down to scroll. Two-finger tap for right click. Direction can be changed in Settings.',
  '切到键盘，说话就行': 'Switch to keyboard and speak',
  '点「键盘」唤起手机输入法，再点键盘上的麦克风听写，文字会实时出现在 Mac 光标处。回车发送后会自动回到触控板。':
    'Tap Keyboard to open your phone keyboard, then use its mic. Text appears at the Mac cursor. Enter sends and returns to the trackpad.',
  '常用快捷键，少跑一趟': 'Shortcuts, one tap away',
  '触控板下方可以直接全选、复制、粘贴、剪切、撤销和重做。右上角历史按钮能找回最近发送的内容。':
    'Use the bar below the trackpad for select all, copy, paste, cut, undo, and redo. History keeps what you sent.',
  '卡住了？先看这三处': 'Stuck? Check these three',
  '手机和 Mac 是否同一个 Wi-Fi、Mac 菜单栏的 SpeakFun 是否在运行、辅助功能是否已勾选。设置里还有完整排查。':
    'Same Wi-Fi, SpeakFun running in the Mac menu bar, and Accessibility enabled. More help is in Settings.',
  '控制台设置': 'Remote settings',
  '把遥控器调成顺手的样子': 'Tune the remote to your liking',
  '关闭设置': 'Close settings',
  '手感': 'Feel',
  '指针速度': 'Pointer speed',
  '单指滑动时 Mac 光标的跟手程度': 'How closely the cursor follows your finger',
  '慢慢来': 'Slow',
  '起飞': 'Fast',
  '轻点点击': 'Tap to click',
  '单指轻点触控板就是左键单击': 'Tap with one finger for a left click',
  '自然滚动': 'Natural scrolling',
  '双指滑动方向与页面内容一致': 'Two-finger scrolling follows content direction',
  '光标闪烁时切键盘': 'Open keyboard when editing',
  'Mac 上进入输入框时自动打开键盘面板':
    'Open the keyboard panel when a text field gets focus',
  '反馈': 'Feedback',
  '按键音': 'Key sounds',
  '点击和按键时的细小机械音': 'Subtle mechanical sounds on taps and keys',
  '触觉反馈': 'Haptics',
  '支持的手机型号上会有轻微震动': 'Light vibration on supported phones',
  '屏幕常亮': 'Keep screen awake',
  '用遥控时不让手机自动锁屏': 'Prevent the phone from sleeping while in use',
  '外观': 'Appearance',
  '日间塑料': 'Day',
  '午夜塑料': 'Midnight',
  '语言': 'Language',
  '跟随系统': 'System',
  '简体中文': '简体中文',
  '连接': 'Connection',
  '延迟': 'Latency',
  '在线设备': 'Online devices',
  '{count} 台': '{count} online',
  '配对码': 'Pairing code',
  '重新连接': 'Reconnect',
  '解除配对': 'Unpair',
  '再点一次确认': 'Tap again to confirm',
  '配对码长期有效，多台手机可以同时连接。想换码就在 Mac 菜单里刷新。':
    'The code stays valid and multiple phones can connect. Refresh it from the Mac menu.',
  '帮助': 'Help',
  '重看手势教学': 'Replay the tour',
  '单指、双指、长按拖拽都在这': 'Tap, scroll, drag, and more',
  '连不上或无法控制': "Can't connect or control",
  '按 Wi-Fi、权限、端口顺序排查': 'Check Wi-Fi, permissions, then ports',
  '版本 2.0 · 输入只在局域网内': 'Version 2.0 · Input stays on your LAN',
  '发送历史': 'Sent history',
  '最近 {count} 条 · 长按文字可复制': '{count} recent · press and hold to copy',
  '清空发送历史': 'Clear sent history',
  '清空': 'Clear',
  '确认清空': 'Confirm clear',
  '关闭历史': 'Close history',
  '还没有发送记录': 'Nothing sent yet',
  '在键盘模式按回车发送后，消息会留在这里':
    'Messages sent with Enter will appear here',
  '已清空发送历史': 'Sent history cleared',
  '刚刚': 'Just now',
  '{count} 分钟前': '{count} min ago',
  '今天 {time}': 'Today {time}',
  '昨天 {time}': 'Yesterday {time}',
  '{count} 字': '{count} chars',
  '连接帮助': 'Connection help',
  '连不上？按顺序看看': "Can't connect? Check these in order",
  '大部分问题都在 Wi-Fi、权限和端口这三步':
    'Most issues are Wi-Fi, permissions, or ports',
  '关闭连接帮助': 'Close help',
  '手机和 Mac 在同一个 Wi-Fi': 'Phone and Mac are on the same Wi-Fi',
  '访客网络、公司网络或路由器开启「AP 隔离」时，设备之间不能互访。':
    'Guest networks, corporate networks, or AP isolation can block device-to-device access.',
  'Mac 菜单栏的 SpeakFun 正在运行': 'SpeakFun is running in the Mac menu bar',
  '点开菜单栏图标，应该能看到二维码、配对码和「监听地址」。':
    'Open the menu bar icon; you should see the QR code, pairing code, and listening address.',
  '辅助功能已经打开': 'Accessibility is enabled',
  '系统设置 → 隐私与安全性 → 辅助功能，勾选 SpeakFun。':
    'System Settings → Privacy & Security → Accessibility, then enable SpeakFun.',
  '配对码或页面过期了': 'The code or page is out of date',
  '配对码会长期保留。如果刚点过「刷新配对码」，重新扫码即可。':
    'The code stays valid. If you just refreshed it, scan again.',
  '仍然连不上？在 Mac 浏览器打开': 'Still stuck? Open this in a browser on your Mac:',
  '看 trusted 是否为 true。端口不是 8765 时，按 8766–8769 依次尝试。':
    "Check whether trusted is true. If the port isn't 8765, try 8766–8769.",
  '配对码会保存在手机和 Mac 上，重启、覆盖安装后通常不需要重新配对。如果服务端口变化，重新扫码即可。':
    'The code is saved on both devices; restarts and reinstall usually keep it. If the port changes, scan again.',
}

const ERROR_KEYS = {
  invalidCode: '配对码不正确',
  notPaired: '请先完成配对',
  missingAccessibility: '需要辅助功能权限',
  unsupportedKey: '不支持的按键',
  invalidMessage: '消息不合法',
}

const I18nContext = createContext(null)

function detectLocale() {
  const languages = typeof navigator === 'undefined'
    ? []
    : navigator.languages || [navigator.language || '']
  return languages.some((language) => /^zh\b/i.test(language)) ? 'zh' : 'en'
}

function resolveLocale(language) {
  if (language === 'zh' || language === 'en') return language
  return detectLocale()
}

function interpolate(template, vars) {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, key) => (
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match
  ))
}

export function I18nProvider({ children }) {
  const { settings } = useSettings()
  const locale = resolveLocale(settings.language)

  const t = useCallback((source, vars) => {
    const text = locale === 'en' ? (EN[source] ?? source) : source
    return interpolate(text, vars)
  }, [locale])

  const errorText = useCallback((code, fallback) => {
    const source = ERROR_KEYS[code]
    return source ? t(source) : fallback
  }, [t])

  useEffect(() => {
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en'
    document.title = t('SpeakFun · 手机遥控 Mac')
    const meta = document.querySelector('meta[name="description"]')
    if (meta) {
      meta.setAttribute(
        'content',
        t('把手机变成 Mac 的无线触控板、键盘和语音输入器'),
      )
    }
  }, [locale, t])

  const value = useMemo(
    () => ({ locale, t, errorKey: ERROR_KEYS, errorText }),
    [errorText, locale, t],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const context = useContext(I18nContext)
  if (!context) {
    throw new Error('useI18n 必须在 I18nProvider 内使用')
  }
  return context
}
