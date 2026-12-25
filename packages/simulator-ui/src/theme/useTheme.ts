import { useEffect, useState } from 'react'

const KEY = 'digital-lab-theme'

export function useTheme() {
  const [theme, setTheme] = useState(() => (localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'))

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(KEY, theme)
  }, [theme])

  return { theme, toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark') }
}
