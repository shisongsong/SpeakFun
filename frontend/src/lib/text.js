let segmenter = null

try {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  }
} catch {
  segmenter = null
}

export function splitGraphemes(text) {
  if (!text) return []
  if (segmenter) {
    return Array.from(segmenter.segment(text), (part) => part.segment)
  }
  return Array.from(text)
}

export function graphemeCount(text) {
  return splitGraphemes(text).length
}
