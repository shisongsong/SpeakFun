import { useCallback, useEffect, useRef, useState } from 'react'
import { msg } from '../lib/protocol'
import { useI18n } from '../i18n'
import { loadJSON, saveJSON, removeKey } from '../lib/storage'
import { toast } from '../lib/toast'

const PAIRING_KEY = 'speakfun.pairing.v2'
const CODE_RE = /^\d{6}$/

function detectDeviceName(locale) {
  const ua = navigator.userAgent || ''
  const zh = locale === 'zh'
  if (/iPhone/.test(ua)) return 'iPhone'
  if (/iPad/.test(ua)) return 'iPad'
  if (/Android/.test(ua)) {
    const model = ua.match(/Android[^;]*;\s*([^;)]+?)(?:\s+Build|\))/)
    const name = model?.[1]?.trim()
    return name && name.length <= 24 ? name : (zh ? 'Android 手机' : 'Android')
  }
  if (/Macintosh/.test(ua)) return zh ? 'Mac 浏览器' : 'Mac browser'
  return zh ? '手机' : 'Phone'
}

function readInitialPairing() {
  try {
    const params = new URLSearchParams(window.location.search)
    const fromUrl = (params.get('code') || '').replace(/\D/g, '').slice(0, 6)
    if (CODE_RE.test(fromUrl)) {
      saveJSON(PAIRING_KEY, { code: fromUrl })
      params.delete('code')
      const search = params.toString()
      const clean = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`
      window.history.replaceState({}, '', clean)
      return fromUrl
    }
  } catch {
    return ''
  }
  const stored = loadJSON(PAIRING_KEY, null)
  if (stored && CODE_RE.test(stored.code || '')) return stored.code
  return ''
}

export function useConnection() {
  const { t, errorKey, locale } = useI18n()
  const initialRef = useRef(null)
  if (initialRef.current === null) {
    initialRef.current = { code: readInitialPairing(), name: detectDeviceName(locale) }
  }

  const [code, setCode] = useState(initialRef.current.code)
  const [status, setStatus] = useState(initialRef.current.code ? 'connecting' : 'idle')
  const [latency, setLatency] = useState(null)
  const [macName, setMacName] = useState('Mac')
  const [deviceCount, setDeviceCount] = useState(0)
  const [platform, setPlatform] = useState('macOS')
  const [textFocus, setTextFocus] = useState(false)
  const [error, setError] = useState(null)
  const [errorCode, setErrorCode] = useState(null)

  const tRef = useRef(t)
  const errorKeyRef = useRef(errorKey)
  const wsRef = useRef(null)
  const codeRef = useRef(initialRef.current.code)
  const statusRef = useRef(status)
  const everConnectedRef = useRef(false)
  const authFailedRef = useRef(false)
  const closedByUsRef = useRef(false)
  const retryRef = useRef(0)
  const retryTimerRef = useRef(null)
  const pingTimerRef = useRef(null)

  useEffect(() => {
    statusRef.current = status
  }, [status])

  useEffect(() => {
    tRef.current = t
    errorKeyRef.current = errorKey
  }, [errorKey, t])

  useEffect(() => {
    initialRef.current.name = detectDeviceName(locale)
  }, [locale])

  const clearTimers = useCallback(() => {
    clearTimeout(retryTimerRef.current)
    clearInterval(pingTimerRef.current)
    retryTimerRef.current = null
    pingTimerRef.current = null
  }, [])

  const send = useCallback((message) => {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return false
    try {
      ws.send(JSON.stringify(message))
      return true
    } catch {
      return false
    }
  }, [])

  const open = useCallback(
    (pairCode) => {
      clearTimers()
      if (wsRef.current) {
        closedByUsRef.current = true
        try {
          wsRef.current.close()
        } catch {
          return
        }
        wsRef.current = null
      }
      closedByUsRef.current = false
      authFailedRef.current = false

      if (!CODE_RE.test(pairCode || '')) {
        setStatus('idle')
        return
      }

      setError(null)
      setErrorCode(null)
      setLatency(null)
      setStatus(everConnectedRef.current ? 'reconnecting' : 'connecting')

      const scheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      let ws
      try {
        ws = new WebSocket(`${scheme}//${window.location.host}/ws`)
      } catch {
        scheduleRetry(pairCode)
        return
      }
      wsRef.current = ws

      ws.onopen = () => {
        try {
          ws.send(JSON.stringify(msg.hello(pairCode, initialRef.current.name)))
        } catch {
          return
        }
      }

      ws.onmessage = (event) => {
        let data
        try {
          data = JSON.parse(event.data)
        } catch {
          return
        }
        if (data.type === 'hello') {
          if (data.ok) {
            everConnectedRef.current = true
            retryRef.current = 0
            setStatus('connected')
            setError(null)
            setErrorCode(null)
            setMacName(data.serverName || 'Mac')
            setDeviceCount(data.deviceCount ?? 1)
            setPlatform(data.platform || 'macOS')
            clearInterval(pingTimerRef.current)
            pingTimerRef.current = setInterval(() => send(msg.ping()), 5000)
            send(msg.ping())
          } else {
            authFailedRef.current = true
            removeKey(PAIRING_KEY)
            setErrorCode(data.errorCode || null)
            setError(data.errorCode && errorKeyRef.current[data.errorCode]
              ? tRef.current(errorKeyRef.current[data.errorCode])
              : (data.error || tRef.current('配对码不正确')))
            setStatus('error')
            try {
              ws.close()
            } catch {
              return
            }
          }
        } else if (data.type === 'pong') {
          const rtt = Math.max(0, Math.round(performance.now() - Number(data.t || 0)))
          setLatency((prev) => (prev == null ? rtt : Math.round(prev * 0.72 + rtt * 0.28)))
        } else if (data.type === 'status') {
          setDeviceCount(data.deviceCount ?? 0)
        } else if (data.type === 'textFocus') {
          setTextFocus(Boolean(data.focused))
        } else if (data.type === 'error') {
          const message = data.code && errorKeyRef.current[data.code]
            ? tRef.current(errorKeyRef.current[data.code])
            : (data.message || tRef.current('Mac 端出了点问题'))
          toast(message, { tone: 'warn', duration: 3200 })
        }
      }

      ws.onclose = () => {
        clearInterval(pingTimerRef.current)
        pingTimerRef.current = null
        if (wsRef.current !== ws) return
        wsRef.current = null
        setTextFocus(false)
        if (closedByUsRef.current) return
        if (authFailedRef.current) return
        if (!codeRef.current) {
          setStatus('idle')
          return
        }
        scheduleRetry(codeRef.current)
      }

      ws.onerror = () => {}

      function scheduleRetry(pairCode) {
        setStatus(everConnectedRef.current ? 'reconnecting' : 'connecting')
        clearTimeout(retryTimerRef.current)
        const delay = Math.min(8000, 600 * 2 ** retryRef.current)
        retryRef.current += 1
        retryTimerRef.current = setTimeout(() => open(pairCode), delay)
      }
    },
    [clearTimers, send],
  )

  useEffect(() => {
    if (initialRef.current.code) open(initialRef.current.code)
    return () => {
      closedByUsRef.current = true
      clearTimers()
      const ws = wsRef.current
      wsRef.current = null
      try {
        ws?.close()
      } catch {
        return
      }
    }
  }, [clearTimers, open])

  useEffect(() => {
    const wake = () => {
      if (document.visibilityState !== 'visible') return
      const current = statusRef.current
      if (!codeRef.current || current === 'connected' || current === 'error') return
      if (wsRef.current) return
      clearTimeout(retryTimerRef.current)
      retryRef.current = 0
      open(codeRef.current)
    }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    return () => {
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
    }
  }, [open])

  const connectWithCode = useCallback(
    (raw) => {
      const next = String(raw || '').replace(/\D/g, '').slice(0, 6)
      if (!CODE_RE.test(next)) {
        setErrorCode(null)
        setError(t('请输入 6 位数字配对码'))
        return false
      }
      codeRef.current = next
      setCode(next)
      saveJSON(PAIRING_KEY, { code: next })
      everConnectedRef.current = false
      retryRef.current = 0
      open(next)
      return true
    },
    [open, t],
  )

  const reconnectNow = useCallback(() => {
    if (!codeRef.current) return
    retryRef.current = 0
    clearTimers()
    open(codeRef.current)
  }, [clearTimers, open])

  const forget = useCallback(() => {
    closedByUsRef.current = true
    codeRef.current = ''
    everConnectedRef.current = false
    retryRef.current = 0
    removeKey(PAIRING_KEY)
    clearTimers()
    const ws = wsRef.current
    wsRef.current = null
    try {
      ws?.close()
    } catch {
      return
    }
    setCode('')
    setStatus('idle')
    setError(null)
    setErrorCode(null)
    setLatency(null)
    setDeviceCount(0)
    setTextFocus(false)
  }, [clearTimers])

  return {
    code,
    status,
    latency,
    macName,
    deviceCount,
    platform,
    textFocus,
    error,
    errorCode,
    connectWithCode,
    reconnectNow,
    forget,
    send,
    clearError: () => {
      setError(null)
      setErrorCode(null)
    },
  }
}
