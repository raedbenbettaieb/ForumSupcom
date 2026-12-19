import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// /checkin is the entrance team's page; it loads on its own, without the 3D campus.
const CheckIn = lazy(() => import('./checkin/CheckIn.jsx'))
const isCheckIn = window.location.pathname.replace(/\/+$/, '') === '/checkin'

// Keeps the site's files on the device so the panel still opens offline (src/service-worker.js).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isCheckIn ? (
      <Suspense fallback={null}>
        <CheckIn />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
