import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Mic, RotateCcw } from 'lucide-react'
import { useI18n } from '../i18n'
import { useFeedback } from '../hooks/useFeedback'
import { cn } from '../lib/cn'
import { platformInfo } from '../lib/platform'
import { msg } from '../lib/protocol'
import { graphemeCount, splitGraphemes } from '../lib/text'
import QuickKeyBar from './QuickKeyBar'

const MAC_MODIFIERS = [
  { id: 'cmd', label: '⌘' },
  { id: 'opt', label: '⌥' },
  { id: 'ctrl', label: '⌃' },
  { id: 'shift', label: '⇧' },
]

const OTHER_MODIFIERS = [
  { id: 'ctrl', label: 'Ctrl' },
  { id: 'opt', label: 'Alt' },
  { id: 'shift', label: 'Shift' },
]

const SHORTCUTS = [
  { key: 'c', label: 'C' },
  { key: 'v', label: 'V' },
  { key: 'z', label: 'Z' },
  { key: 'a', label: 'A' },
  { key: 'x', label: 'X' },
]

export default function KeyboardPanel({ send, live, platform, onCollapse, onMessageSent }) {
  const { t } = useI18n()
  const fire = useFeedback()
  const { isMac, primaryMod, primarySymbol, primaryName } = platformInfo(platform)
  const modifierItems = isMac ? MAC_MODIFIERS : OTHER_MODIFIERS
  const textareaRef = useRef(null)
  const prevRef = useRef('')
  const composingRef = useRef(false)
  const [focused, setFocused] = useState(false)
  const [count, setCount] = useState(0)
  const [mods, setMods] = useState({ cmd: false, opt: false, ctrl: false, shift: false })

  const activeMods = useMemo(
    () => modifierItems.filter((item) => mods[item.id]).map((item) => item.id),
    [isMac, mods],
  )

  useEffect(() => {
    const timer = window.setTimeout(() => {
      textareaRef.current?.focus()
    }, 160)
    return () => clearTimeout(timer)
  }, [])

  const sync = useCallback(
    (next) => {
      const prev = prevRef.current
      if (next === prev) {
        setCount(graphemeCount(next))
        return
      }
      if (!live) {
        setCount(graphemeCount(next))
        return
      }
      const prevParts = splitGraphemes(prev)
      const nextParts = splitGraphemes(next)
      let prefix = 0
      while (
        prefix < prevParts.length &&
        prefix < nextParts.length &&
        prevParts[prefix] === nextParts[prefix]
      ) {
        prefix += 1
      }
      let suffix = 0
      while (
        suffix < prevParts.length - prefix &&
        suffix < nextParts.length - prefix &&
        prevParts[prevParts.length - 1 - suffix] === nextParts[nextParts.length - 1 - suffix]
      ) {
        suffix += 1
      }
      const removed = prevParts.length - prefix - suffix
      const added = nextParts.slice(prefix, nextParts.length - suffix).join('')
      for (let index = 0; index < removed; index += 1) {
        send(msg.key('backspace'))
      }
      if (added) send(msg.text(added))
      prevRef.current = next
      setCount(nextParts.length)
    },
    [live, send],
  )

  const handleInput = (event) => {
    const next = event.currentTarget.value
    if (composingRef.current || event.nativeEvent.isComposing) {
      setCount(graphemeCount(next))
      return
    }
    sync(next)
  }

  const handleCompositionStart = () => {
    composingRef.current = true
  }

  const handleCompositionEnd = (event) => {
    composingRef.current = false
    sync(event.currentTarget.value)
  }

  const sendKey = useCallback(
    (name, modsOverride) => {
      if (!live) return false
      const modsToSend = modsOverride ?? activeMods
      const ok = send(msg.key(name, modsToSend))
      if (ok) fire('key')
      if (modsOverride === undefined && activeMods.length) {
        setMods({ cmd: false, opt: false, ctrl: false, shift: false })
      }
      return ok
    },
    [activeMods, fire, live, send],
  )

  const resetDraft = useCallback((focus = false) => {
    if (textareaRef.current) {
      textareaRef.current.value = ''
      if (focus) textareaRef.current.focus()
      else textareaRef.current.blur()
    }
    prevRef.current = ''
    setCount(0)
  }, [])

  const handleSend = useCallback(() => {
    if (!live) return
    const text = textareaRef.current?.value.trim() ?? ''
    if (!sendKey('enter', [])) return
    setMods({ cmd: false, opt: false, ctrl: false, shift: false })
    if (text) onMessageSent?.(text)
    resetDraft()
    onCollapse?.()
  }, [live, onCollapse, onMessageSent, resetDraft, sendKey])

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      if (event.shiftKey) return
      event.preventDefault()
      handleSend()
    }
  }

  const clearDraft = () => {
    if (live) {
      const length = graphemeCount(prevRef.current)
      for (let index = 0; index < length; index += 1) {
        send(msg.key('backspace'))
      }
    }
    resetDraft(true)
  }

  const handleQuickKey = (name) => {
    if (name === 'enter') {
      handleSend()
      return
    }
    sendKey(name)
  }

  const toggleMod = (id) => {
    if (!live) return
    fire('key')
    setMods((current) => ({ ...current, [id]: !current[id] }))
  }

  const focusInput = () => {
    textareaRef.current?.focus()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col px-4">
      <QuickKeyBar onKey={handleQuickKey} />

      <div className="paper mt-2 flex min-h-[110px] flex-1 flex-col overflow-hidden">
        <textarea
          ref={textareaRef}
          onInput={handleInput}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
          onKeyDown={handleKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          readOnly={!live}
          autoCapitalize="sentences"
          autoCorrect="on"
          spellCheck={false}
          enterKeyHint="send"
          placeholder={t('在这里输入，文字会实时出现在 Mac 上…')}
          aria-label={t('输入要发送到 Mac 的文字')}
        />
        {!focused && live && (
          <button type="button" onClick={focusInput} className="focus-hint">
            {t('点一下开始输入')}
          </button>
        )}
      </div>

      <div className="compact-hide mt-1.5 flex items-center justify-between px-1">
        <span className="flex items-center gap-1.5 text-[11px] font-bold text-muted">
          <Mic size={13} />
          {t('语音输入：点系统键盘上的麦克风')}
        </span>
        <button
          type="button"
          onClick={clearDraft}
          className="flex items-center gap-1 text-[11px] font-extrabold text-muted underline underline-offset-2"
        >
          <RotateCcw size={11} />
          {t('清空草稿')}
        </button>
      </div>

      <div className="no-scrollbar mt-2 flex items-center gap-2 overflow-x-auto pb-0.5">
        {modifierItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => toggleMod(item.id)}
            className={cn('mod-chip flex-none', mods[item.id] && 'is-on')}
            aria-pressed={mods[item.id]}
          >
            {item.label}
          </button>
        ))}
        <span className="h-5 w-px flex-none bg-line/20" />
        {SHORTCUTS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => sendKey(item.key, [primaryMod])}
            className="shortcut-chip flex-none"
            aria-label={`${primaryName} ${item.label}`}
          >
            {isMac ? `${primarySymbol}${item.label}` : `${primarySymbol}+${item.label}`}
          </button>
        ))}
      </div>

      <div className="compact-hide flex items-center justify-between px-1 pb-1 pt-2 text-[10px] font-bold text-muted">
        <span className="flex items-center gap-1.5">
          <span className="live-dot" />
          {t('回车发送并回触控板 · 草稿 {count} 字符', { count })}
        </span>
        <button type="button" onClick={onCollapse} className="font-extrabold underline underline-offset-2">
          {t('返回触控板')}
        </button>
      </div>

    </div>
  )
}
