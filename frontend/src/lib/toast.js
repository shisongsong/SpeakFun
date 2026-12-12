const listeners = new Set()
let nextId = 0

export function toast(message, options = {}) {
  const item = {
    id: ++nextId,
    message,
    tone: options.tone || 'info',
    duration: options.duration || 2600,
  }
  listeners.forEach((listener) => listener(item))
}

export function subscribeToasts(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
