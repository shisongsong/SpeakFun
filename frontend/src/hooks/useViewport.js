import { useEffect } from 'react'

export function useViewportHeight() {
  useEffect(() => {
    const viewport = window.visualViewport
    const root = document.documentElement
    const apply = () => {
      const height = viewport ? viewport.height : window.innerHeight
      root.style.setProperty('--app-height', `${Math.round(height)}px`)
    }
    apply()
    viewport?.addEventListener('resize', apply)
    viewport?.addEventListener('scroll', apply)
    window.addEventListener('orientationchange', apply)
    return () => {
      viewport?.removeEventListener('resize', apply)
      viewport?.removeEventListener('scroll', apply)
      window.removeEventListener('orientationchange', apply)
    }
  }, [])
}

export function useGestureGuards() {
  useEffect(() => {
    const preventGesture = (event) => event.preventDefault()
    const preventMultiTouch = (event) => {
      if (event.touches && event.touches.length > 1) event.preventDefault()
    }
    document.addEventListener('gesturestart', preventGesture)
    document.addEventListener('gesturechange', preventGesture)
    document.addEventListener('touchmove', preventMultiTouch, { passive: false })
    return () => {
      document.removeEventListener('gesturestart', preventGesture)
      document.removeEventListener('gesturechange', preventGesture)
      document.removeEventListener('touchmove', preventMultiTouch)
    }
  }, [])
}
