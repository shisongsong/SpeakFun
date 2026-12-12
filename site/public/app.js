(() => {
  const isLocal = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)
  const doNotTrack = navigator.doNotTrack === '1' || window.doNotTrack === '1'
  const isStatsPage = window.location.pathname.startsWith('/stats')

  const sendVisit = () => {
    if (isLocal || doNotTrack || isStatsPage) return
    const payload = JSON.stringify({
      path: window.location.pathname,
      lang: document.documentElement.lang || 'unknown',
    })
    try {
      const blob = new Blob([payload], { type: 'application/json' })
      if (navigator.sendBeacon && navigator.sendBeacon('/api/visit', blob)) return
    } catch {
      // Fall back to fetch below.
    }
    fetch('/api/visit', {
      method: 'POST',
      body: payload,
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
    }).catch(() => {})
  }

  window.addEventListener('load', sendVisit, { once: true })

  for (const node of document.querySelectorAll('[data-year]')) {
    node.textContent = String(new Date().getFullYear())
  }
})()
