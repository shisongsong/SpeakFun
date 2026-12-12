import { Laptop, RefreshCw, ShieldCheck, Wifi, X } from 'lucide-react'
import { useI18n } from '../i18n'

const CHECKS = [
  {
    icon: Wifi,
    title: '手机和 Mac 在同一个 Wi-Fi',
    text: '访客网络、公司网络或路由器开启「AP 隔离」时，设备之间不能互访。',
  },
  {
    icon: Laptop,
    title: 'Mac 菜单栏的 SpeakFun 正在运行',
    text: '点开菜单栏图标，应该能看到二维码、配对码和「监听地址」。',
  },
  {
    icon: ShieldCheck,
    title: '辅助功能已经打开',
    text: '系统设置 → 隐私与安全性 → 辅助功能，勾选 SpeakFun。',
  },
  {
    icon: RefreshCw,
    title: '配对码或页面过期了',
    text: '配对码会长期保留。如果刚点过「刷新配对码」，重新扫码即可。',
  },
]

export default function HelpSheet({ open, onClose }) {
  const { t } = useI18n()
  if (!open) return null

  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <section className="sheet" role="dialog" aria-modal="true" aria-label={t('连接帮助')}>
        <div className="sheet-handle" />
        <div className="flex items-center justify-between px-5 pb-2 pt-2">
          <div>
            <h2 className="text-[19px] font-black leading-tight">{t('连不上？按顺序看看')}</h2>
            <p className="text-[11px] font-semibold text-muted">
              {t('大部分问题都在 Wi-Fi、权限和端口这三步')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="keycap h-9 w-9 rounded-xl"
            aria-label={t('关闭连接帮助')}
          >
            <X size={16} />
          </button>
        </div>

        <div className="no-scrollbar flex-1 space-y-2.5 overflow-y-auto px-5 pb-8 pt-3">
          {CHECKS.map((item, index) => {
            const Icon = item.icon
            return (
              <div key={item.title} className="row-card items-start">
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border-2 border-line bg-mint/70">
                  <Icon size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-extrabold">
                    {index + 1}. {t(item.title)}
                  </span>
                  <span className="mt-0.5 block text-[11px] font-semibold leading-relaxed text-muted">
                    {t(item.text)}
                  </span>
                </span>
              </div>
            )
          })}

          <div className="rounded-2xl border-2 border-dashed border-line/15 px-3.5 py-3 text-[11px] font-semibold leading-relaxed text-muted">
            {t('仍然连不上？在 Mac 浏览器打开')}
            <code className="mx-1 rounded bg-sunken px-1.5 py-0.5 font-mono text-[10px] text-ink">
              127.0.0.1:8765/__diag
            </code>
            {t('看 trusted 是否为 true。端口不是 8765 时，按 8766–8769 依次尝试。')}
          </div>

          <p className="px-1 text-[10px] font-semibold leading-relaxed text-muted/80">
            {t('配对码会保存在手机和 Mac 上，重启、覆盖安装后通常不需要重新配对。如果服务端口变化，重新扫码即可。')}
          </p>
        </div>
      </section>
    </>
  )
}
