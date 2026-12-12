import { useEffect, useRef, useState } from 'react'
import ConnectScreen from './components/ConnectScreen'
import Controller from './components/Controller'
import Onboarding from './components/Onboarding'
import SettingsSheet from './components/SettingsSheet'
import ToastHost from './components/ToastHost'
import { I18nProvider } from './i18n'
import { SettingsProvider, useSettings } from './contexts/SettingsContext'
import { useConnection } from './hooks/useConnection'
import { useGestureGuards, useViewportHeight } from './hooks/useViewport'
import { useWakeLock } from './hooks/useWakeLock'

function Shell() {
  const connection = useConnection()
  const { settings, update } = useSettings()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [onboardingOpen, setOnboardingOpen] = useState(false)
  const onboardingShownRef = useRef(false)

  useViewportHeight()
  useGestureGuards()
  useWakeLock(settings.wakeLock && connection.status === 'connected')

  useEffect(() => {
    if (connection.status === 'connected' && !settings.onboarded && !onboardingShownRef.current) {
      onboardingShownRef.current = true
      setOnboardingOpen(true)
    }
  }, [connection.status, settings.onboarded])

  const finishOnboarding = () => {
    setOnboardingOpen(false)
    if (!settings.onboarded) update({ onboarded: true })
  }

  const inControl = connection.status === 'connected' || connection.status === 'reconnecting'

  return (
    <>
      {inControl ? (
        <Controller
          connection={connection}
          onOpenSettings={() => setSettingsOpen(true)}
          autoKeyboardSignal={connection.textFocus && settings.autoKeyboard && !onboardingOpen}
          autoKeyboardPaused={settingsOpen}
        />
      ) : (
        <ConnectScreen connection={connection} />
      )}

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        connection={connection}
        onShowOnboarding={() => {
          setSettingsOpen(false)
          setOnboardingOpen(true)
        }}
      />

      {onboardingOpen && <Onboarding onDone={finishOnboarding} />}

      <ToastHost />
    </>
  )
}

export default function App() {
  return (
    <SettingsProvider>
      <I18nProvider>
        <Shell />
      </I18nProvider>
    </SettingsProvider>
  )
}
