import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollText } from 'lucide-react'
import { useSettings } from '../contexts/SettingsContext'
import { useI18n } from '../i18n'
import { useFeedback } from '../hooks/useFeedback'
import { cn } from '../lib/cn'
import { msg } from '../lib/protocol'

const LONG_PRESS_MS = 340
const TAP_SLOP = 10
const DOUBLE_TAP_MS = 300

export default function Trackpad({ send, live, dragLock }) {
  const { settings } = useSettings()
  const { t } = useI18n()
  const fire = useFeedback()
  const surfaceRef = useRef(null)
  const pointersRef = useRef(new Map())
  const gestureRef = useRef({
    longTimer: null,
    startedAt: 0,
    startX: 0,
    startY: 0,
    moved: false,
    ignored: false,
    twoFinger: false,
    twoMoved: false,
    twoStartedAt: 0,
    lastTap: null,
  })
  const moveAccRef = useRef({ x: 0, y: 0 })
  const scrollAccRef = useRef({ x: 0, y: 0 })
  const scrollActiveRef = useRef(false)
  const frameRef = useRef(0)
  const rippleIdRef = useRef(0)
  const momentaryRef = useRef(false)
  const sendRef = useRef(send)
  const settingsRef = useRef(settings)

  const [ripples, setRipples] = useState([])
  const [momentary, setMomentary] = useState(false)
  const [scrolling, setScrolling] = useState(false)
  const [dragLockState, setDragLockState] = useState(dragLock)

  useEffect(() => {
    sendRef.current = send
  }, [send])

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  useEffect(() => {
    setDragLockState(dragLock)
  }, [dragLock])

  const flush = useCallback(() => {
    frameRef.current = 0
    const move = moveAccRef.current
    if (Math.abs(move.x) > 0.05 || Math.abs(move.y) > 0.05) {
      sendRef.current({
        type: 'move',
        dx: Math.round(move.x * 10) / 10,
        dy: Math.round(move.y * 10) / 10,
      })
      moveAccRef.current = { x: 0, y: 0 }
    }
    const scroll = scrollAccRef.current
    if (Math.abs(scroll.x) > 0.05 || Math.abs(scroll.y) > 0.05) {
      const natural = settingsRef.current.naturalScroll
      sendRef.current({
        type: 'scroll',
        dx: (Math.round(scroll.x * 10) / 10) * (natural ? 1 : -1),
        dy: (Math.round(scroll.y * 10) / 10) * (natural ? 1 : -1),
      })
      scrollAccRef.current = { x: 0, y: 0 }
    }
  }, [])

  const scheduleFlush = useCallback(() => {
    if (frameRef.current) return
    frameRef.current = requestAnimationFrame(flush)
  }, [flush])

  useEffect(() => {
    return () => {
      cancelAnimationFrame(frameRef.current)
      clearTimeout(gestureRef.current.longTimer)
      if (momentaryRef.current) {
        momentaryRef.current = false
        sendRef.current(msg.dragEnd())
      }
    }
  }, [])

  const pushRipple = (event) => {
    const surface = surfaceRef.current
    if (!surface) return
    const rect = surface.getBoundingClientRect()
    const id = ++rippleIdRef.current
    const ripple = {
      id,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    }
    setRipples((current) => [...current.slice(-4), ripple])
    window.setTimeout(() => {
      setRipples((current) => current.filter((entry) => entry.id !== id))
    }, 500)
  }

  const clearLongPress = () => {
    clearTimeout(gestureRef.current.longTimer)
    gestureRef.current.longTimer = null
  }

  const handlePointerDown = (event) => {
    if (!live) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.preventDefault()
    try {
      surfaceRef.current?.setPointerCapture(event.pointerId)
    } catch {
      return
    }

    const now = performance.now()
    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      startedAt: now,
    })
    pushRipple(event)

    const gesture = gestureRef.current

    if (pointersRef.current.size === 1) {
      gesture.moved = false
      gesture.ignored = false
      gesture.twoFinger = false
      gesture.twoMoved = false
      gesture.startedAt = now
      gesture.startX = event.clientX
      gesture.startY = event.clientY
      clearLongPress()
      if (!dragLockState) {
        gesture.longTimer = setTimeout(() => {
          if (pointersRef.current.size === 1 && !gesture.moved && !gesture.ignored) {
            momentaryRef.current = true
            setMomentary(true)
            sendRef.current(msg.dragStart())
            fire('lock')
          }
        }, LONG_PRESS_MS)
      }
    } else if (pointersRef.current.size === 2) {
      clearLongPress()
      gesture.ignored = true
      gesture.moved = true
      gesture.twoFinger = true
      gesture.twoMoved = false
      gesture.twoStartedAt = now
      gesture.lastTap = null
    } else {
      clearLongPress()
      gesture.ignored = true
      gesture.moved = true
    }
  }

  const handlePointerMove = (event) => {
    const gesture = gestureRef.current
    const pointer = pointersRef.current.get(event.pointerId)
    if (!pointer) return

    const dx = event.clientX - pointer.x
    const dy = event.clientY - pointer.y
    pointer.x = event.clientX
    pointer.y = event.clientY

    if (pointersRef.current.size === 2) {
      const moved = Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY)
      if (moved > 8) gesture.twoMoved = true
      if (gesture.twoMoved) {
        scrollAccRef.current.x += dx * 1.6
        scrollAccRef.current.y += dy * 1.6
        scheduleFlush()
        if (!scrollActiveRef.current) {
          scrollActiveRef.current = true
          setScrolling(true)
        }
      }
      return
    }

    if (gesture.ignored) return
    if (pointersRef.current.size !== 1) return

    const distance = Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY)
    if (!gesture.moved && distance > TAP_SLOP) {
      gesture.moved = true
      clearLongPress()
    }

    if (gesture.moved || momentaryRef.current || dragLockState) {
      const gain = 0.55 + settingsRef.current.speed * 0.24
      moveAccRef.current.x += dx * gain
      moveAccRef.current.y += dy * gain
      scheduleFlush()
    }
  }

  const handlePointerEnd = (event) => {
    const gesture = gestureRef.current
    const pointer = pointersRef.current.get(event.pointerId)
    if (!pointer) return
    pointersRef.current.delete(event.pointerId)

    if (pointersRef.current.size > 0) return

    clearLongPress()
    if (scrollActiveRef.current) {
      scrollActiveRef.current = false
      setScrolling(false)
    }

    const wasMomentary = momentaryRef.current
    if (wasMomentary) {
      momentaryRef.current = false
      setMomentary(false)
      sendRef.current(msg.dragEnd())
      fire('lock')
    }

    const now = performance.now()

    if (gesture.ignored) {
      if (
        gesture.twoFinger &&
        !gesture.twoMoved &&
        now - gesture.twoStartedAt < 320 &&
        !dragLockState
      ) {
        sendRef.current(msg.click('right', 1))
        fire('click')
      }
    } else if (
      !wasMomentary &&
      !gesture.moved &&
      now - gesture.startedAt < 320 &&
      settingsRef.current.tapClick &&
      !dragLockState
    ) {
      const last = gesture.lastTap
      if (last && now - last.time < DOUBLE_TAP_MS && Math.hypot(event.clientX - last.x, event.clientY - last.y) < 30) {
        sendRef.current(msg.click('left', 2))
        gesture.lastTap = null
      } else {
        sendRef.current(msg.click('left', 1))
        gesture.lastTap = { time: now, x: event.clientX, y: event.clientY }
      }
      fire('click')
    }

    gesture.ignored = false
    gesture.moved = false
    gesture.twoFinger = false
    gesture.twoMoved = false
  }

  const handlePointerCancel = (event) => {
    pointersRef.current.delete(event.pointerId)
    if (pointersRef.current.size > 0) return
    clearLongPress()
    if (momentaryRef.current) {
      momentaryRef.current = false
      setMomentary(false)
      sendRef.current(msg.dragEnd())
    }
    if (scrollActiveRef.current) {
      scrollActiveRef.current = false
      setScrolling(false)
    }
    gestureRef.current.moved = false
    gestureRef.current.ignored = false
    gestureRef.current.twoFinger = false
    gestureRef.current.twoMoved = false
  }

  return (
    <div
      ref={surfaceRef}
      className={cn('trackpad', !live && 'is-off', dragLockState && 'is-locked')}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerCancel}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="screw left-3 top-3" />
      <span className="screw right-3 top-3" />
      <span className="screw bottom-3 left-3" />
      <span className="screw bottom-3 right-3" />

      <div className="trackpad-label">
        <span>TRACKPAD</span>
        <span>{dragLockState ? 'DRAG · LOCK' : momentary ? 'DRAGGING' : '2F · SCROLL'}</span>
      </div>

      <span className="trackpad-cross" aria-hidden="true" />

      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          className="ripple-dot"
          style={{ left: ripple.x, top: ripple.y }}
        />
      ))}

      {dragLockState ? (
        <div className="drag-flag">{t('拖拽已锁定 · 再点一下结束')}</div>
      ) : momentary ? (
        <div className="drag-flag">{t('拖拽中 · 松手结束')}</div>
      ) : scrolling ? (
        <div className="scroll-flag">
          <ScrollText size={13} />
          {t('滚动中')}
        </div>
      ) : (
        <div className="trackpad-foot">{t('轻点左键 · 双指轻点右键 · 双指滑动滚动')}</div>
      )}
    </div>
  )
}
