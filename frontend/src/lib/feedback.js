let audioContext = null

function getAudioContext() {
  if (typeof window === 'undefined') return null
  if (!audioContext) {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return null
    audioContext = new Ctx()
  }
  if (audioContext.state === 'suspended') {
    audioContext.resume().catch(() => {})
  }
  return audioContext
}

const TONES = {
  tap: { freq: 880, duration: 0.045, gain: 0.035, type: 'triangle' },
  click: { freq: 620, duration: 0.055, gain: 0.04, type: 'sine' },
  lock: { freq: 440, duration: 0.09, gain: 0.045, type: 'square' },
  key: { freq: 980, duration: 0.03, gain: 0.025, type: 'triangle' },
  warn: { freq: 240, duration: 0.16, gain: 0.05, type: 'sawtooth' },
}

export function playTone(kind = 'tap') {
  const ctx = getAudioContext()
  const tone = TONES[kind] || TONES.tap
  if (!ctx) return
  try {
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    oscillator.type = tone.type
    oscillator.frequency.value = tone.freq
    gain.gain.setValueAtTime(tone.gain, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + tone.duration)
    oscillator.connect(gain)
    gain.connect(ctx.destination)
    oscillator.start()
    oscillator.stop(ctx.currentTime + tone.duration)
  } catch {
    return
  }
}

const PATTERNS = {
  tap: 8,
  click: 10,
  lock: [12, 30, 12],
  key: 6,
  warn: [20, 40, 20],
}

export function vibrate(kind = 'tap') {
  if (typeof navigator === 'undefined' || !navigator.vibrate) return
  navigator.vibrate(PATTERNS[kind] || PATTERNS.tap)
}
