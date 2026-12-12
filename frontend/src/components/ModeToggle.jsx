import { Keyboard, MousePointerClick } from 'lucide-react'
import { cn } from '../lib/cn'
import { useI18n } from '../i18n'
import { useFeedback } from '../hooks/useFeedback'

const MODES = [
  { id: 'trackpad', label: '触控板', icon: MousePointerClick },
  { id: 'keyboard', label: '键盘', icon: Keyboard },
]

export default function ModeToggle({ mode, onChange, disabled }) {
  const { t } = useI18n()
  const fire = useFeedback()

  return (
    <div className="mx-4 mb-2.5 grid grid-cols-2 gap-1 rounded-2xl border-2 border-line bg-sunken p-1 shadow-[inset_0_2px_6px_rgb(var(--c-shadow)/0.14)]">
      {MODES.map((item) => {
        const Icon = item.icon
        const active = mode === item.id
        return (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            onClick={() => {
              if (active) return
              fire('tap')
              onChange(item.id)
            }}
            className={cn(
              'flex h-10 items-center justify-center gap-2 rounded-xl text-[13px] font-extrabold transition-all duration-150',
              active
                ? 'border-2 border-line bg-card shadow-[0_3px_0_rgb(var(--c-shadow)/0.3)]'
                : 'text-muted active:translate-y-0.5',
            )}
          >
            <Icon size={16} />
            {t(item.label)}
          </button>
        )
      })}
    </div>
  )
}
