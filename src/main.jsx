import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { Provider } from 'react-redux'
import store from './store/store.js'
import { ThemeProvider } from './context/ThemeContext.jsx'

// Tras publicar una versión nueva, una pestaña ya abierta pide archivos que no existen más:
// se recarga sola (como mucho una vez cada 10 s, para no quedar en un bucle)
window.addEventListener('vite:preloadError', (evento) => {
  const ultima = Number(sessionStorage.getItem('recargaPorVersion') || 0)
  if (Date.now() - ultima < 10000) return
  sessionStorage.setItem('recargaPorVersion', Date.now())
  evento.preventDefault()
  window.location.reload()
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </Provider>
  </StrictMode>,
)
