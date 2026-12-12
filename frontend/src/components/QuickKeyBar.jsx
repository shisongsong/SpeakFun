import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Delete } from 'lucide-react'
import { useI18n } from '../i18n'
import { cn } from '../lib/cn'

const KEYS = [
  { name: 'escape', label: 'Esc' },
  { name: 'tab', label: 'Tab' },
  { name: 'backspace', icon: Delete, label: '删' },
  { name: 'enter', label: 'Enter' },
  { name: 'arrowup', icon: ArrowUp, label: '上' },
  { name: 'arrowleft', icon: ArrowLeft, label: '左' },
  { name: 'arrowdown', icon: ArrowDown, label: '下' },
  { name: 'arrowright', icon: ArrowRight, label: '右' },
]

export default function QuickKeyBar({ onKey, className }) {
  const { t } = useI18n()
  return (
    <div className={cn('no-scrollbar overflow-x-auto px-4', className)}>
      <div className="mx-auto flex w-max gap-2 pb-1.5">
        {KEYS.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.name}
              type="button"
              onClick={() => onKey(item.name)}
              className="keycap h-11 min-w-[54px] px-3 text-[12px] font-extrabold"
              aria-label={t(item.label)}
            >
              {Icon ? <Icon size={17} /> : t(item.label)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
