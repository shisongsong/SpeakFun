import { useState } from 'react'
import {
  HelpCircle,
  Info,
  Keyboard,
  Laptop,
  Moon,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Unlink,
  Vibrate,
  Volume2,
  Wifi,
  X,
  Zap,
} from 'lucide-react'
import { useSettings } from '../contexts/SettingsContext'
import { useI18n } from '../i18n'
import { cn } from '../lib/cn'
import { toast } from '../lib/toast'
import HelpSheet from './HelpSheet'

function Toggle({ checked, onChange, label, description, icon: Icon, tone = 'bg-mustard/80' }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="row-card w-full text-left"
    >
      <span
        className={cn(
          'flex h-9 w-9 flex-none items-center justify-center rounded-xl border-2 border-line',
          tone,
        )}
      >
        <Icon size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-extrabold">{label}</span>
        <span className="block text-[11px] font-semibold text-muted">{description}</span>
      </span>
      <span className={cn('switch', checked && 'is-on')} aria-hidden="true" />
    </button>
  )
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl border-[1.5px] border-line/15 bg-card/70 px-3 py-2.5">
      <Icon size={15} className="flex-none text-muted" />
      <div className="min-w-0">
        <div className="text-[9px] font-extrabold tracking-widest text-muted">{label}</div>
        <div className="truncate text-[13px] font-extrabold">{value}</div>
      </div>
    </div>
  )
}

export default function SettingsSheet({ open, onClose, connection, onShowOnboarding }) {
  const { settings, update } = useSettings()
  const { t } = useI18n()
  const [confirmForget, setConfirmForget] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  if (!open) return null

  const forget = () => {
    if (!confirmForget) {
      setConfirmForget(true)
      window.setTimeout(() => setConfirmForget(false), 3000)
      return
    }
    setConfirmForget(false)
    connection.forget()
    onClose()
    toast(t('已解除配对'))
  }

  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <section className="sheet" role="dialog" aria-modal="true" aria-label={t('控制台设置')}>
        <div className="sheet-handle" />
        <div className="flex items-center justify-between px-5 pb-1 pt-2">
          <div>
            <h2 className="text-[19px] font-black leading-tight">{t('控制台设置')}</h2>
            <p className="text-[11px] font-semibold text-muted">{t('把遥控器调成顺手的样子')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="keycap h-9 w-9 rounded-xl"
            aria-label={t('关闭设置')}
          >
            <X size={16} />
          </button>
        </div>

        <div className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-5 pb-8 pt-3">
          <section className="space-y-2.5">
            <div className="section-label">{t('手感')}</div>

            <div className="row-card flex-col items-stretch gap-2">
              <div className="flex w-full items-center gap-2.5">
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border-2 border-line bg-coral/80">
                  <Zap size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-extrabold">{t('指针速度')}</div>
                  <div className="text-[11px] font-semibold text-muted">
                    {t('单指滑动时 Mac 光标的跟手程度')}
                  </div>
                </div>
                <span className="chip">{settings.speed}</span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                step="1"
                value={settings.speed}
                onChange={(event) => update({ speed: Number(event.target.value) })}
                className="range"
                aria-label={t('指针速度')}
              />
              <div className="flex w-full justify-between text-[10px] font-bold text-muted">
                <span>{t('慢慢来')}</span>
                <span>{t('起飞')}</span>
              </div>
            </div>

            <Toggle
              checked={settings.tapClick}
              onChange={(value) => update({ tapClick: value })}
              label={t('轻点点击')}
              description={t('单指轻点触控板就是左键单击')}
              icon={Sparkles}
              tone="bg-sky/80"
            />
            <Toggle
              checked={settings.naturalScroll}
              onChange={(value) => update({ naturalScroll: value })}
              label={t('自然滚动')}
              description={t('双指滑动方向与页面内容一致')}
              icon={RefreshCw}
              tone="bg-mint/80"
            />
            <Toggle
              checked={settings.autoKeyboard}
              onChange={(value) => update({ autoKeyboard: value })}
              label={t('光标闪烁时切键盘')}
              description={t('Mac 上进入输入框时自动打开键盘面板')}
              icon={Keyboard}
              tone="bg-mustard/80"
            />
          </section>

          <section className="space-y-2.5">
            <div className="section-label">{t('反馈')}</div>
            <Toggle
              checked={settings.sound}
              onChange={(value) => update({ sound: value })}
              label={t('按键音')}
              description={t('点击和按键时的细小机械音')}
              icon={Volume2}
              tone="bg-mustard/80"
            />
            <Toggle
              checked={settings.haptics}
              onChange={(value) => update({ haptics: value })}
              label={t('触觉反馈')}
              description={t('支持的手机型号上会有轻微震动')}
              icon={Vibrate}
              tone="bg-coral/80"
            />
            <Toggle
              checked={settings.wakeLock}
              onChange={(value) => update({ wakeLock: value })}
              label={t('屏幕常亮')}
              description={t('用遥控时不让手机自动锁屏')}
              icon={Zap}
              tone="bg-sky/80"
            />
          </section>

          <section className="space-y-2.5">
            <div className="section-label">{t('外观')}</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => update({ theme: 'day' })}
                className={cn(
                  'keycap h-11 rounded-xl text-[12px] font-extrabold',
                  settings.theme === 'day' && 'is-pressed',
                )}
              >
                <Sun size={15} />
                {t('日间塑料')}
              </button>
              <button
                type="button"
                onClick={() => update({ theme: 'night' })}
                className={cn(
                  'keycap h-11 rounded-xl text-[12px] font-extrabold',
                  settings.theme === 'night' && 'is-pressed',
                )}
              >
                <Moon size={15} />
                {t('午夜塑料')}
              </button>
            </div>
          </section>

          <section className="space-y-2.5">
            <div className="section-label">{t('连接')}</div>
            <div className="grid grid-cols-2 gap-2">
              <Stat icon={Laptop} label="MAC" value={connection.macName} />
              <Stat
                icon={Wifi}
                label={t('延迟')}
                value={connection.latency != null ? `${connection.latency} ms` : '--'}
              />
              <Stat
                icon={Smartphone}
                label={t('在线设备')}
                value={t('{count} 台', { count: connection.deviceCount || 1 })}
              />
              <Stat icon={ShieldCheck} label={t('配对码')} value={connection.code || '------'} />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  connection.reconnectNow()
                  toast(t('正在重新连接…'))
                }}
                className="keycap h-11 flex-1 rounded-xl text-[12px] font-extrabold"
              >
                <RefreshCw size={14} />
                {t('重新连接')}
              </button>
              <button
                type="button"
                onClick={forget}
                className={cn(
                  'keycap h-11 flex-1 rounded-xl text-[12px] font-extrabold',
                  confirmForget && 'keycap--coral',
                )}
              >
                <Unlink size={14} />
                {confirmForget ? t('再点一次确认') : t('解除配对')}
              </button>
            </div>
            <p className="px-1 text-[10px] font-semibold leading-relaxed text-muted/80">
              {t('配对码长期有效，多台手机可以同时连接。想换码就在 Mac 菜单里刷新。')}
            </p>
          </section>


          <section className="space-y-2.5">
            <div className="section-label">{t('语言')}</div>
            <div className="grid grid-cols-3 gap-2">
              {[
                ['auto', '跟随系统'],
                ['zh', '简体中文'],
                ['en', 'English'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={settings.language === id}
                  onClick={() => update({ language: id })}
                  className={cn(
                    'keycap h-11 rounded-xl text-[12px] font-extrabold',
                    settings.language === id && 'is-pressed',
                  )}
                >
                  {id === 'en' ? label : t(label)}
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-2.5">
            <div className="section-label">{t('帮助')}</div>
            <button
              type="button"
              onClick={onShowOnboarding}
              className="row-card w-full text-left"
            >
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border-2 border-line bg-mint/80">
                <Sparkles size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-extrabold">{t('重看手势教学')}</span>
                <span className="block text-[11px] font-semibold text-muted">
                  {t('单指、双指、长按拖拽都在这')}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="row-card w-full text-left"
            >
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border-2 border-line bg-sky/80">
                <HelpCircle size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-extrabold">{t('连不上或无法控制')}</span>
                <span className="block text-[11px] font-semibold text-muted">
                  {t('按 Wi-Fi、权限、端口顺序排查')}
                </span>
              </span>
            </button>
            <div className="row-card">
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border-2 border-line bg-sunken">
                <Info size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-extrabold">SpeakFun Remote</span>
                <span className="block text-[11px] font-semibold text-muted">
                  {t('版本 2.0 · 输入只在局域网内')}
                </span>
              </span>
            </div>
          </section>
        </div>
      </section>

      {helpOpen && (
        <div className="relative z-[55]">
          <HelpSheet open onClose={() => setHelpOpen(false)} />
        </div>
      )}
    </>
  )
}
