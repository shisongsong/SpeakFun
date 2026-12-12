import { loadJSON, removeKey, saveJSON } from './storage'

const HISTORY_KEY = 'speakfun.history.v1'
const MAX_ITEMS = 50

function normalize(items) {
  if (!Array.isArray(items)) return []
  return items
    .filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.text === 'string' &&
        Number.isFinite(item.at),
    )
    .slice(0, MAX_ITEMS)
}

export function loadHistory() {
  return normalize(loadJSON(HISTORY_KEY, []))
}

export function addHistory(text) {
  const trimmed = text.trim()
  if (!trimmed) return loadHistory()
  const item = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    text: trimmed,
    at: Date.now(),
  }
  const next = [item, ...loadHistory()].slice(0, MAX_ITEMS)
  saveJSON(HISTORY_KEY, next)
  return next
}

export function clearHistory() {
  removeKey(HISTORY_KEY)
}
