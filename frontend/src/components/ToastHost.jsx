import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { subscribeToasts } from '../lib/toast'

const ICONS = {
  warn: AlertTriangle,
  success: CheckCircle2,
  info: Info,
}

export default function ToastHost() {
  const [items, setItems] = useState([])

  useEffect(() => {
    const unsubscribe = subscribeToasts((item) => {
      setItems((current) => [...current.slice(-2), item])
      window.setTimeout(() => {
        setItems((current) => current.filter((entry) => entry.id !== item.id))
      }, item.duration)
    })
    return unsubscribe
  }, [])

  if (!items.length) return null

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-[70] flex flex-col items-center gap-2 px-6"
      style={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}
    >
      {items.map((item) => {
        const Icon = ICONS[item.tone] || Info
        return (
          <div key={item.id} className="toast">
            <Icon size={15} />
            <span>{item.message}</span>
          </div>
        )
      })}
    </div>
  )
}
