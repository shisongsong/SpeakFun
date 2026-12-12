import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Moon, QrCode, Sun, Wifi } from 'lucide-react'
import { useSettings } from '../contexts/SettingsContext'
import { useI18n } from '../i18n'
import { cn } from '../lib/cn'
import HelpSheet from './HelpSheet'
import LogoMark from './LogoMark'

export default function ConnectScreen({ connection }) {
  const { settings, update } = useSettings()
  const { t, locale, errorText } = useI18n()
  const [digits, setDigits] = useState(connection.code || '')
  const [focused, setFocused] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const autoTimerRef = useRef(null)
  const connecting = connection.status === 'connecting'
  const errored = connection.status === 'error'

  useEffect(() => {
    return () => clearTimeout(autoTimerRef.current)
  }, [])

  useEffect(() => {
    if (connection.status === 'connecting') {
      setFocused(false)
    }
  }, [connection.status])

  const handleChange = (event) => {
    const next = event.target.value.replace(/\D/g, '').slice(0, 6)
    setDigits(next)
    if (connection.error) connection.clearError()
    clearTimeout(autoTimerRef.current)
    if (next.length === 6) {
      autoTimerRef.current = window.setTimeout(() => {
        connection.connectWithCode(next)
      }, 240)
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    clearTimeout(autoTimerRef.current)
    if (digits.length === 6) connection.connectWithCode(digits)
  }

  const useAnother = () => {
    clearTimeout(autoTimerRef.current)
    connection.forget()
    setDigits('')
  }

  const toggleTheme = () => {
    update({ theme: settings.theme === 'night' ? 'day' : 'night' })
  }

  return (
    <div className="app-shell relative overflow-hidden">
      <div className="safe-top flex items-center justify-between px-5">
        <div className="flex items-center gap-2">
          <LogoMark size={28} />
          <span className="text-lg font-extrabold tracking-tight">SpeakFun</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => update({ language: locale === 'zh' ? 'en' : 'zh' })}
            className="keycap h-10 rounded-2xl px-3 text-[11px] font-black"
            aria-label={t('切换语言')}
          >
            {locale === 'zh' ? 'EN' : '中'}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="keycap h-10 w-10 rounded-2xl"
            aria-label={t('切换主题')}
          >
            {settings.theme === 'night' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="floating-key left-5 top-24 h-9 w-12 text-xs opacity-70">⌘</span>
        <span
          className="floating-key right-4 top-36 h-9 w-10 text-xs opacity-70"
          style={{ animationDelay: '1.2s' }}
        >
          ↑
        </span>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-y-auto px-5 py-4">
        <div className="console-shell h-[118px] w-[172px] -rotate-3 p-3">
          <div className="brand-screen flex h-[62px] flex-col justify-center px-3">
            <span className="font-mono text-[9px] tracking-widest text-mint">SPEAKFUN://REMOTE</span>
            <span className="mt-1 text-xl font-extrabold text-card">
              hello Mac<span className="animate-blink">_</span>
            </span>
          </div>
          <div className="mt-2.5 flex items-center justify-between px-1">
            <div className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-[4px] border-2 border-line bg-card" />
              <span className="h-3 w-3 rounded-full border-2 border-line bg-coral" />
            </div>
            <span className="font-mono text-[8px] font-bold tracking-widest text-line/70">
              SF-86
            </span>
            <div className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-full border-2 border-line bg-sky" />
              <span className="h-3 w-3 rounded-[4px] border-2 border-line bg-mint" />
            </div>
          </div>
        </div>

        <div className="text-center">
          <h1 className="text-[28px] font-black leading-tight tracking-tight">
            {t('手机就是遥控器')}
          </h1>
          <p className="mt-1 text-[13px] font-semibold text-muted">
            {t('触控板、键盘和语音，一起接管 Mac')}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className={cn(
            'paper-card w-full max-w-[360px] p-4',
            errored && 'animate-shake',
          )}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-extrabold tracking-wide text-muted">
              {t('输入 Mac 菜单栏上的配对码')}
            </span>
            <QrCode size={15} className="text-muted" />
          </div>

          <div className="relative">
            <div className="flex justify-between gap-1.5">
              {Array.from({ length: 6 }).map((_, index) => {
                const char = digits[index] || ''
                const active = focused && (index === digits.length || (digits.length === 6 && index === 5))
                return (
                  <span
                    key={index}
                    className={cn(
                      'code-cell flex-1',
                      char && 'is-filled',
                      active && 'is-active',
                    )}
                  >
                    {char || <span className="text-[18px] text-muted/40">·</span>}
                  </span>
                )
              })}
            </div>
            <input
              value={digits}
              onChange={handleChange}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              maxLength={6}
              disabled={connecting}
              aria-label={t('6 位配对码')}
              className="absolute inset-0 h-full w-full cursor-pointer rounded-2xl bg-transparent text-transparent caret-transparent opacity-0"
            />
          </div>

          <div className="mt-3 min-h-[20px]">
            {connecting ? (
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[12px] font-bold text-muted">
                  <span className="spinner" />
                  {t('正在呼叫 Mac…')}
                </span>
                <button
                  type="button"
                  onClick={useAnother}
                  className="text-[12px] font-extrabold text-muted underline underline-offset-2"
                >
                  {t('换一个配对码')}
                </button>
              </div>
            ) : errored ? (
              <p className="text-[12px] font-bold text-coralDeep">
                {connection.errorCode
                  ? errorText(connection.errorCode, connection.error)
                  : (connection.error || t('配对码不正确，再看看 Mac 菜单栏'))}
              </p>
            ) : (
              <p className="text-[11px] font-semibold text-muted/90">
                {t('用手机相机扫码会自动进来，也可以手动输入')}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={digits.length !== 6 || connecting}
            className="keycap keycap--coral mt-3 h-12 w-full text-[15px] font-black tracking-wide"
          >
            {connecting ? (
              <>
                <span className="spinner" />
                {t('连接中')}
              </>
            ) : (
              <>
                {t('连接遥控')}
                <ArrowRight size={17} />
              </>
            )}
          </button>
        </form>

        <div className="w-full max-w-[360px] space-y-2.5">
          {[
            ['1', t('在 Mac 菜单栏打开 SpeakFun')],
            ['2', t('扫码，或把配对码敲进来')],
            ['3', t('同一 Wi-Fi，配对一次就会记住')],
          ].map(([step, text]) => (
            <div key={step} className="flex items-center gap-3">
              <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full border-2 border-line bg-card text-[11px] font-black shadow-[0_2px_0_rgb(var(--c-shadow)/0.25)]">
                {step}
              </span>
              <span className="text-[12px] font-bold text-muted">{text}</span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          className="text-[11px] font-extrabold text-muted underline underline-offset-2"
        >
          {t('连不上？查看排查步骤')}
        </button>

        <div className="flex items-center gap-1.5 pb-2 text-[10px] font-bold tracking-wide text-muted/70">
          <Wifi size={12} />
          {t('局域网直连 · 数据不离开 Wi-Fi')}
        </div>
      </div>

      <HelpSheet open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  )
}
