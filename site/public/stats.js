(() => {
  const form = document.getElementById('stats-form')
  const tokenInput = document.getElementById('stats-token')
  const clearButton = document.getElementById('stats-clear')
  const errorNode = document.getElementById('stats-error')
  const resultNode = document.getElementById('stats-result')
  const daysBody = document.getElementById('stats-days')
  const updatedNode = document.getElementById('stats-updated')

  const saved = sessionStorage.getItem('speakfun-stats-token')
  if (saved) tokenInput.value = saved

  const setError = (message) => {
    errorNode.textContent = message || ''
  }

  const load = async (token) => {
    setError('')
    const response = await fetch('/api/stats', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!response.ok) {
      throw new Error(response.status === 401 ? '统计口令不正确。' : '暂时无法读取统计。')
    }
    return response.json()
  }

  const render = (data) => {
    document.getElementById('total-visits').textContent = String(data.totals.visits)
    document.getElementById('total-downloads').textContent = String(data.totals.downloads)
    document.getElementById('total-activations').textContent = String(data.totals.activations)
    updatedNode.textContent = `更新于 ${new Date(data.generatedAt).toLocaleString()} · 最近 30 天`
    daysBody.replaceChildren()
    for (const day of data.days) {
      const row = document.createElement('tr')
      for (const value of [day.day, day.visits, day.downloads, day.activations]) {
        const cell = document.createElement('td')
        cell.textContent = String(value)
        row.append(cell)
      }
      daysBody.append(row)
    }
    resultNode.hidden = false
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const token = tokenInput.value.trim()
    if (!token) return
    sessionStorage.setItem('speakfun-stats-token', token)
    try {
      render(await load(token))
    } catch (error) {
      setError(error.message)
      resultNode.hidden = true
    }
  })

  clearButton.addEventListener('click', () => {
    sessionStorage.removeItem('speakfun-stats-token')
    tokenInput.value = ''
    resultNode.hidden = true
    setError('')
  })
})()
