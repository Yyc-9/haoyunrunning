'use client'

import { useLayoutEffect } from 'react'

// iOS Safari's 100dvh can be shorter than the visible viewport. Publish the
// real visual viewport so the phone admin shell fills the screen the user sees.
export function useAdminVisualViewport() {
  useLayoutEffect(() => {
    const root = document.documentElement
    const query = window.matchMedia('(max-width: 767px)')
    let frame = 0

    const write = () => {
      if (!query.matches) {
        root.style.removeProperty('--admin-visual-height')
        root.style.removeProperty('--admin-visual-offset')
        return
      }
      const viewport = window.visualViewport
      const height = viewport?.height ?? window.innerHeight
      const offset = viewport?.offsetTop ?? 0
      root.style.setProperty('--admin-visual-height', `${Math.round(height)}px`)
      root.style.setProperty('--admin-visual-offset', `${Math.round(offset)}px`)
    }

    const apply = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(write)
    }

    write()
    query.addEventListener('change', apply)
    window.visualViewport?.addEventListener('resize', apply)
    window.visualViewport?.addEventListener('scroll', apply)
    window.addEventListener('resize', apply)
    window.addEventListener('orientationchange', apply)

    return () => {
      cancelAnimationFrame(frame)
      query.removeEventListener('change', apply)
      window.visualViewport?.removeEventListener('resize', apply)
      window.visualViewport?.removeEventListener('scroll', apply)
      window.removeEventListener('resize', apply)
      window.removeEventListener('orientationchange', apply)
      root.style.removeProperty('--admin-visual-height')
      root.style.removeProperty('--admin-visual-offset')
    }
  }, [])
}
