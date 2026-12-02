import { useEffect, useState } from 'react'

export function useMediaQuery(query) {
  const [isMatch, setIsMatch] = useState(() => Boolean(window.matchMedia?.(query).matches))

  useEffect(() => {
    const mediaQuery = window.matchMedia?.(query)
    if (!mediaQuery?.addEventListener) return
    const onChange = (ev) => setIsMatch(ev.matches)
    mediaQuery.addEventListener('change', onChange)
    return () => mediaQuery.removeEventListener('change', onChange)
  }, [query])

  return isMatch
}
