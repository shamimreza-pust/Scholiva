import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { SocialProvider } from './context/SocialContext'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SocialProvider>
      <App />
    </SocialProvider>
  </StrictMode>,
)
