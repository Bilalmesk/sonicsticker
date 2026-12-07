import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { initSharedLibrary } from './lib/shared-library'
import { initialTheme } from './lib/theme'

document.documentElement.dataset.theme = initialTheme()
initSharedLibrary()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
