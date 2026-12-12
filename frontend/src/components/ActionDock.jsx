import { Hand, Keyboard, MousePointer2, MousePointerClick } from 'lucide-react'
import { useI18n } from '../i18n'
import { cn } from '../lib/cn'

export default function ActionDock({ live, dragLock, onLeft, onRight, onToggleDrag, onKeyboard }) {
  const { t } = useI18n()
  return (
    <div className="safe-bottom grid grid-cols-4 gap-2.5 px-4 pt-2.5">
      <button
        type="button"
        disabled={!live}
        onClick={onLeft}
        className="keycap keycap--coral h-[62px] flex-col gap-0.5 rounded-2xl"
      >
        <MousePointerClick size={19} />
        <span className="text-[10px] font-black tracking-wide">{t('左键')}</span>
      </button>
      <button
        type="button"
        disabled={!live}
        onClick={onRight}
        className="keycap keycap--mustard h-[62px] flex-col gap-0.5 rounded-2xl"
      >
        <MousePointer2 size={19} />
        <span className="text-[10px] font-black tracking-wide">{t('右键')}</span>
      </button>
      <button
        type="button"
        disabled={!live}
        onClick={onToggleDrag}
        className={cn(
          'keycap keycap--mint h-[62px] flex-col gap-0.5 rounded-2xl',
          dragLock && 'is-pressed',
        )}
        aria-pressed={dragLock}
      >
        <Hand size={19} />
        <span className="text-[10px] font-black tracking-wide">{dragLock ? t('已锁') : t('拖拽')}</span>
      </button>
      <button
        type="button"
        disabled={!live}
        onClick={onKeyboard}
        className="keycap keycap--sky h-[62px] flex-col gap-0.5 rounded-2xl"
      >
        <Keyboard size={19} />
        <span className="text-[10px] font-black tracking-wide">{t('键盘')}</span>
      </button>
    </div>
  )
}
