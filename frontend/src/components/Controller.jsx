import { useCallback, useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import { useFeedback } from '../hooks/useFeedback'
import { addHistory, clearHistory, loadHistory } from '../lib/history'
import { msg } from '../lib/protocol'
import ActionDock from './ActionDock'
import HistorySheet from './HistorySheet'
import KeyboardPanel from './KeyboardPanel'
import ModeToggle from './ModeToggle'
import QuickKeyBar from './QuickKeyBar'
import ShortcutBar from './ShortcutBar'
import StatusBar from './StatusBar'
import Trackpad from './Trackpad'

export default function Controller({
  connection,
  onOpenSettings,
  autoKeyboardSignal,
  autoKeyboardPaused,
}) {
  const { t } = useI18n()
  const [mode, setMode] = useState('trackpad')
  const [dragLock, setDragLock] = useState(false)
  const [history, setHistory] = useState(loadHistory)
  const [historyOpen, setHistoryOpen] = useState(false)
  const dragLockRef = useRef(false)
  const autoPausedRef = useRef(autoKeyboardPaused)
  const fire = useFeedback()
  const live = connection.status === 'connected'
  const send = connection.send

  useEffect(() => {
    if (!live && dragLock) setDragLock(false)
  }, [live, dragLock])

  useEffect(() => {
    dragLockRef.current = dragLock
  }, [dragLock])

  useEffect(() => {
    autoPausedRef.current = autoKeyboardPaused || historyOpen
  }, [autoKeyboardPaused, historyOpen])

  useEffect(() => {
    if (!autoKeyboardSignal || !live || autoPausedRef.current) return
    if (dragLockRef.current) {
      send(msg.dragEnd())
      setDragLock(false)
    }
    setMode((current) => (current === 'keyboard' ? current : 'keyboard'))
  }, [autoKeyboardSignal, live, send])

  useEffect(() => {
    const releaseOnHide = () => {
      if (document.visibilityState !== 'hidden') return
      if (dragLock) {
        send(msg.dragEnd())
        setDragLock(false)
      }
    }
    document.addEventListener('visibilitychange', releaseOnHide)
    return () => document.removeEventListener('visibilitychange', releaseOnHide)
  }, [dragLock, send])

  const handleSendKey = useCallback(
    (name) => {
      if (!live) return
      if (send(msg.key(name))) fire('key')
    },
    [fire, live, send],
  )

  const handleShortcut = useCallback(
    (name, mods) => {
      if (!live) return
      if (send(msg.key(name, mods))) fire('key')
    },
    [fire, live, send],
  )

  const recordMessage = useCallback((text) => {
    setHistory(addHistory(text))
  }, [])

  const clearAllHistory = useCallback(() => {
    clearHistory()
    setHistory([])
  }, [])

  const handleLeft = () => {
    if (!live) return
    if (send(msg.click('left', 1))) fire('click')
  }

  const handleRight = () => {
    if (!live) return
    if (send(msg.click('right', 1))) fire('click')
  }

  const toggleDragLock = () => {
    if (!live) return
    if (dragLock) {
      send(msg.dragEnd())
      setDragLock(false)
    } else {
      send(msg.dragStart())
      setDragLock(true)
    }
    fire('lock')
  }

  const changeMode = (next) => {
    if (next === mode) return
    if (dragLock && next !== 'trackpad') {
      send(msg.dragEnd())
      setDragLock(false)
    }
    setMode(next)
  }

  return (
    <>
      <div className="app-shell">
        <StatusBar
          status={connection.status}
          macName={connection.macName}
          latency={connection.latency}
          onSettings={onOpenSettings}
          onHistory={() => setHistoryOpen(true)}
        />

        {!live && (
          <div className="mx-4 mb-2 flex items-center gap-2 rounded-2xl border-2 border-line bg-mustard/90 px-3 py-2 text-[12px] font-extrabold">
            <span className="spinner" />
            <span className="min-w-0 flex-1 truncate">{t('连接断开，正在自动重连…')}</span>
            <button
              type="button"
              onClick={connection.reconnectNow}
              className="flex-none rounded-full border-2 border-line bg-card px-3 py-1 text-[11px] font-black"
            >
              {t('立即重连')}
            </button>
          </div>
        )}

        <ModeToggle mode={mode} onChange={changeMode} />

        {mode === 'trackpad' ? (
          <>
            <div className="flex min-h-0 flex-1 px-4">
              <Trackpad send={send} live={live} dragLock={dragLock} />
            </div>
            <ShortcutBar onShortcut={handleShortcut} live={live} platform={connection.platform} className="mt-2" />
            <QuickKeyBar onKey={handleSendKey} className="mt-1.5" />
            <ActionDock
              live={live}
              dragLock={dragLock}
              onLeft={handleLeft}
              onRight={handleRight}
              onToggleDrag={toggleDragLock}
              onKeyboard={() => changeMode('keyboard')}
            />
          </>
        ) : (
          <KeyboardPanel
            send={send}
            live={live}
            platform={connection.platform}
            onCollapse={() => changeMode('trackpad')}
            onMessageSent={recordMessage}
          />
        )}
      </div>

      <HistorySheet
        open={historyOpen}
        items={history}
        onClose={() => setHistoryOpen(false)}
        onClear={clearAllHistory}
      />
    </>
  )
}
