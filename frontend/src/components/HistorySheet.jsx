import { useEffect, useState } from 'react'
import { History, Trash2, X } from 'lucide-react'
import { useI18n } from '../i18n'
import { cn } from '../lib/cn'
import { graphemeCount } from '../lib/text'
import { toast } from '../lib/toast'

function formatTime(timestamp, t, locale) {
  const date = new Date(timestamp)
  const now = new Date()
  const diff = now.getTime() - timestamp
  const hm = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`

  if (diff < 60_000) return t('刚刚')
  if (diff < 3_600_000) return t('{count} 分钟前', { count: Math.floor(diff / 60_000) })
  if (date.toDateString() === now.toDateString()) return t('今天 {time}', { time: hm })

  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) return t('昨天 {time}', { time: hm })
  return locale === 'zh'
    ? `${date.getMonth() + 1} 月 ${date.getDate()} 日 ${hm}`
    : `${date.getMonth() + 1}/${date.getDate()} ${hm}`
}

export default function HistorySheet({ open, items, onClose, onClear }) {
  const { t, locale } = useI18n()
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    if (!open) setConfirmClear(false)
  }, [open])

  if (!open) return null

  const clear = () => {
    if (!items.length) return
    if (!confirmClear) {
      setConfirmClear(true)
      window.setTimeout(() => setConfirmClear(false), 3000)
      return
    }
    setConfirmClear(false)
    onClear()
    toast(t('已清空发送历史'))
  }

  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <section className="sheet" role="dialog" aria-modal="true" aria-label={t('发送历史')}>
        <div className="sheet-handle" />
        <div className="flex items-center justify-between gap-2 px-5 pb-2 pt-2">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-[19px] font-black leading-tight">
              <History size={18} />
              {t('发送历史')}
            </h2>
            <p className="text-[11px] font-semibold text-muted">
              {t('最近 {count} 条 · 长按文字可复制', { count: items.length })}
            </p>
          </div>
          <div className="flex flex-none items-center gap-2">
            <button
              type="button"
              onClick={clear}
              className={cn('keycap h-9 rounded-xl px-3 text-[11px] font-extrabold', confirmClear && 'keycap--coral')}
              aria-label={t('清空发送历史')}
            >
              <Trash2 size={13} />
              {confirmClear ? t('确认清空') : t('清空')}
            </button>
            <button type="button" onClick={onClose} className="keycap h-9 w-9 rounded-xl" aria-label={t('关闭历史')}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto px-5 pb-8 pt-2">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line/15 px-6 py-12 text-center">
              <History size={26} className="text-muted/50" />
              <p className="text-[13px] font-extrabold">{t('还没有发送记录')}</p>
              <p className="text-[11px] font-semibold text-muted">
                {t('在键盘模式按回车发送后，消息会留在这里')}
              </p>
            </div>
          ) : (
            items.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border-[1.5px] border-line/15 bg-card/70 px-3.5 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-extrabold tracking-wide text-muted">
                    {formatTime(item.at, t, locale)}
                  </span>
                  <span className="text-[10px] font-bold text-muted/60">
                    {t('{count} 字', { count: graphemeCount(item.text) })}
                  </span>
                </div>
                <p className="mt-1 select-text whitespace-pre-wrap break-words text-[13px] font-semibold leading-relaxed">
                  {item.text}
                </p>
              </article>
            ))
          )}
        </div>
      </section>
    </>
  )
}
