import { useEffect } from 'react'

const SPOTLIGHT_SELECTOR = '.entry-card, .recent-card'

export function useSpotlight () {
  useEffect(() => {
    const move = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) return
      const card = event.target.closest<HTMLElement>(SPOTLIGHT_SELECTOR)
      if (!card) return
      const rect = card.getBoundingClientRect()
      card.style.setProperty('--mx', `${event.clientX - rect.left}px`)
      card.style.setProperty('--my', `${event.clientY - rect.top}px`)
    }
    document.addEventListener('pointermove', move)
    return () => document.removeEventListener('pointermove', move)
  }, [])
}
