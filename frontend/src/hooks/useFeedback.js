import { useCallback } from 'react'
import { useSettings } from '../contexts/SettingsContext'
import { playTone, vibrate } from '../lib/feedback'

export function useFeedback() {
  const { settings } = useSettings()
  return useCallback(
    (kind = 'tap') => {
      if (settings.sound) playTone(kind)
      if (settings.haptics) vibrate(kind)
    },
    [settings.sound, settings.haptics],
  )
}
