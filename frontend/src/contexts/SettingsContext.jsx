import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { loadJSON, saveJSON } from '../lib/storage'

const SETTINGS_KEY = 'speakfun.settings.v2'

const DEFAULTS = {
  speed: 5,
  naturalScroll: true,
  tapClick: true,
  autoKeyboard: true,
  sound: true,
  haptics: true,
  wakeLock: true,
  theme: 'day',
  language: 'auto',
  onboarded: false,
}

const SettingsContext = createContext(null)

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => ({ ...DEFAULTS, ...loadJSON(SETTINGS_KEY, {}) }))

  useEffect(() => {
    saveJSON(SETTINGS_KEY, settings)
    document.documentElement.classList.toggle('night', settings.theme === 'night')
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', settings.theme === 'night' ? '#17131C' : '#F7F0E4')
    }
  }, [settings])

  const update = useCallback((patch) => {
    setSettings((current) => ({ ...current, ...patch }))
  }, [])

  const value = useMemo(() => ({ settings, update }), [settings, update])

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  const context = useContext(SettingsContext)
  if (!context) {
    throw new Error('useSettings 必须在 SettingsProvider 内使用')
  }
  return context
}
