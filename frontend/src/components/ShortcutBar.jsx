import { CheckCheck, ClipboardCopy, ClipboardPaste, Redo2, Scissors, Undo2 } from 'lucide-react'
import { useI18n } from '../i18n'
import { cn } from '../lib/cn'
import { platformInfo } from '../lib/platform'

const SHORTCUTS = [
  { key: 'a', label: '全选', icon: CheckCheck },
  { key: 'c', label: '复制', icon: ClipboardCopy },
  { key: 'v', label: '粘贴', icon: ClipboardPaste },
  { key: 'x', label: '剪切', icon: Scissors },
  { key: 'z', label: '撤销', icon: Undo2 },
  { key: 'z', shift: true, label: '重做', icon: Redo2 },
]

export default function ShortcutBar({ onShortcut, live, platform, className }) {
  const { t } = useI18n()
  const { primaryMod, primarySymbol, isMac } = platformInfo(platform)

  return (
    <div className={cn('px-4', className)}>
      <div className="mx-auto grid w-full max-w-md grid-cols-3 gap-1.5">
        {SHORTCUTS.map((item) => {
          const Icon = item.icon
          const mods = [primaryMod, ...(item.shift ? ['shift'] : [])]
          const keys = isMac
            ? `${primarySymbol}${item.shift ? '⇧' : ''}${item.key.toUpperCase()}`
            : `${primarySymbol}+${item.shift ? 'Shift+' : ''}${item.key.toUpperCase()}`
          return (
            <button
              key={`${item.key}-${item.shift ? 'shift' : 'plain'}`}
              type="button"
              disabled={!live}
              onClick={() => onShortcut(item.key, mods)}
              className="shortcut-action justify-center"
              aria-label={`${t(item.label)} ${keys}`}
            >
              <Icon size={14} />
              <span className="text-[11px] font-extrabold">{t(item.label)}</span>
              <span className="text-[9px] font-bold opacity-55">{keys}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
