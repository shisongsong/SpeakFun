import { useRef, useState } from 'react'
import { Command, Keyboard, MousePointer2, ScrollText, ShieldCheck } from 'lucide-react'
import { useI18n } from '../i18n'
import { cn } from '../lib/cn'

const TIPS = [
  {
    icon: MousePointer2,
    tone: 'bg-mint',
    title: '单指滑，光标跟着跑',
    text: '单指滑动移动光标，轻点一下是左键，快速点两下是双击。长按 0.3 秒再拖，就是按住拖拽。',
    hint: '1F · MOVE & CLICK',
  },
  {
    icon: ScrollText,
    tone: 'bg-sky',
    title: '双指，页面滚起来',
    text: '双指上下滑动就是滚轮，方向可以在设置里换成自然滚动。双指轻点一下就是右键。',
    hint: '2F · SCROLL & RIGHT CLICK',
  },
  {
    icon: Keyboard,
    tone: 'bg-mustard',
    title: '切到键盘，说话就行',
    text: '点「键盘」唤起手机输入法，再点键盘上的麦克风听写，文字会实时出现在 Mac 光标处。回车发送后会自动回到触控板。',
    hint: 'KEYBOARD · DICTATION',
  },
  {
    icon: Command,
    tone: 'bg-coral',
    title: '常用快捷键，少跑一趟',
    text: '触控板下方可以直接全选、复制、粘贴、剪切、撤销和重做。右上角历史按钮能找回最近发送的内容。',
    hint: 'SHORTCUTS · HISTORY',
  },
  {
    icon: ShieldCheck,
    tone: 'bg-sky',
    title: '卡住了？先看这三处',
    text: '手机和 Mac 是否同一个 Wi-Fi、Mac 菜单栏的 SpeakFun 是否在运行、辅助功能是否已勾选。设置里还有完整排查。',
    hint: 'HELP · TROUBLESHOOTING',
  },
]

export default function Onboarding({ onDone }) {
  const { t } = useI18n()
  const [index, setIndex] = useState(0)
  const scrollerRef = useRef(null)

  const handleScroll = () => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const card = scroller.querySelector('[data-tip-card]')
    if (!card) return
    const step = card.getBoundingClientRect().width + 12
    setIndex(Math.min(TIPS.length - 1, Math.max(0, Math.round(scroller.scrollLeft / step))))
  }

  const scrollTo = (next) => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const card = scroller.querySelector('[data-tip-card]')
    if (!card) return
    const step = card.getBoundingClientRect().width + 12
    scroller.scrollTo({ left: step * next, behavior: 'smooth' })
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-paper">
      <div className="safe-top flex items-center justify-between px-5 pt-3">
        <div>
          <div className="font-mono text-[9px] font-bold tracking-[0.22em] text-muted">
            QUICK START
          </div>
          <h2 className="text-[22px] font-black leading-tight">{t('30 秒上手遥控')}</h2>
        </div>
        <button
          type="button"
          onClick={onDone}
          className="keycap h-9 rounded-xl px-3 text-[11px] font-extrabold"
        >
          {t('跳过')}
        </button>
      </div>

      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="no-scrollbar flex flex-1 snap-x snap-mandatory items-center gap-3 overflow-x-auto px-5"
      >
        {TIPS.map((tip, tipIndex) => {
          const Icon = tip.icon
          return (
            <div key={tip.title} data-tip-card className="tip-card">
              <span className={cn('tip-orb', tip.tone)}>
                <Icon size={44} className="text-ink" strokeWidth={1.8} />
              </span>
              <span className="font-mono text-[9px] font-bold tracking-[0.18em] text-muted">
                {tip.hint}
              </span>
              <h3 className="text-[20px] font-black leading-tight">{t(tip.title)}</h3>
              <p className="text-[13px] font-semibold leading-relaxed text-muted">{t(tip.text)}</p>
            </div>
          )
        })}
      </div>

      <div className="safe-bottom px-5 pb-3">
        <div className="mb-3 flex justify-center gap-2">
          {TIPS.map((tip, dotIndex) => (
            <button
              key={tip.title}
              type="button"
              onClick={() => scrollTo(dotIndex)}
              className={cn(
                'h-2 rounded-full border border-line/30 transition-all',
                index === dotIndex ? 'w-7 bg-ink' : 'w-2 bg-ink/15',
              )}
              aria-label={t('第 {n} 页', { n: dotIndex + 1 })}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={onDone}
          className="keycap keycap--mint h-14 w-full rounded-2xl text-[15px] font-black tracking-wide"
        >
          {t('开始使用')}
        </button>
      </div>
    </div>
  )
}
