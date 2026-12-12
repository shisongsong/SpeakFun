import { History, Settings, Signal } from 'lucide-react'
import { useI18n } from '../i18n'
import { cn } from '../lib/cn'
import LogoMark from './LogoMark'

export default function StatusBar({ status, macName, latency, onSettings, onHistory }) {
  const { t } = useI18n()
  const live = status === 'connected'
  const reconnecting = status === 'reconnecting'

  return (
    <div className="safe-top flex items-center gap-2.5 px-4 pb-2 pt-2">
      <LogoMark size={30} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={cn('led', !live && 'led--off', reconnecting && 'led--warn animate-pulse')} />
          <span className="truncate text-[15px] font-extrabold leading-tight">
            {live ? macName : reconnecting ? t('正在重连…') : 'Mac'}
          </span>
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-bold tracking-wide text-muted">
          {live ? t('已连接 · 局域网直连') : reconnecting ? t('信号断开，别急') : t('准备就绪')}
        </div>
      </div>

      {live && latency != null && (
        <span className="chip shrink-0">
          <Signal size={12} />
          {latency}ms
        </span>
      )}

      <button
        type="button"
        onClick={onHistory}
        className="keycap h-10 w-10 flex-none rounded-2xl"
        aria-label={t('查看发送历史')}
      >
        <History size={17} />
      </button>

      <button
        type="button"
        onClick={onSettings}
        className="keycap h-10 w-10 flex-none rounded-2xl"
        aria-label={t('打开设置')}
      >
        <Settings size={17} />
      </button>
    </div>
  )
}
