import { Studio } from '@sonicsticker/studio'
import '@sonicsticker/studio/styles.css'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createPanelAdapter } from './adapter'
import './panel.css'

const adapter = createPanelAdapter()
const THEME_KEY = 'sonicsticker:theme'

function initialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // storage may be blocked
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

const startTheme = initialTheme()
document.documentElement.dataset.theme = startTheme

function Panel() {
  const [theme, setTheme] = useState<'light' | 'dark'>(startTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      // ignore
    }
  }, [theme])

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[560px] p-2 pb-4 sm:p-3">
      <Studio
        variant="panel"
        adapter={adapter}
        themeToggle={{ theme, onToggle: () => setTheme((value) => (value === 'dark' ? 'light' : 'dark')) }}
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Panel />
  </StrictMode>,
)
