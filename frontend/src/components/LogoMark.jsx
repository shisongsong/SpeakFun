import { cn } from '../lib/cn'

export default function LogoMark({ size = 34, className }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={cn('text-ink', className)}
      aria-hidden="true"
    >
      <rect
        x="3"
        y="15"
        width="58"
        height="34"
        rx="12"
        className="fill-mustard stroke-current"
        strokeWidth="3.5"
      />
      <rect x="11" y="22" width="31" height="20" rx="6" className="fill-ink" />
      <rect x="16" y="27" width="12" height="3" rx="1.5" className="fill-mint" />
      <rect x="16" y="33" width="18" height="2.5" rx="1.25" className="fill-card" fillOpacity="0.6" />
      <circle cx="50" cy="29" r="3.6" className="fill-coral stroke-current" strokeWidth="2" />
      <circle cx="50" cy="38" r="3.6" className="fill-sky stroke-current" strokeWidth="2" />
    </svg>
  )
}
