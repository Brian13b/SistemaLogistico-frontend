import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: `${BASE_URL}/api`, 
  headers: {
    'Content-Type': 'application/json',
  },
});

// Token en cada pedido y cierre de sesión cuando vence
export function adjuntarSesion(cliente) {
  // Interceptor para JWT
  cliente.interceptors.request.use((config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token.trim()}`;
    }
    return config;
  }, (error) => {
    return Promise.reject(error);
  });

  // Interceptor de Respuesta Global
  cliente.interceptors.response.use(
    (response) => response,
    async (error) => {
      // Un servidor que estaba dormido puede rechazar los primeros pedidos: las consultas se reintentan solas
      const pedido = error.config;
      const sinRespuesta = !error.response && error.code !== 'ERR_CANCELED';
      if (pedido?.method === 'get' && (sinRespuesta || [502, 504].includes(error.response?.status))) {
        pedido.reintentos = (pedido.reintentos || 0) + 1;
        if (pedido.reintentos <= 4) {
          await new Promise((listo) => setTimeout(listo, 2000 * 2 ** (pedido.reintentos - 1)));
          return cliente(pedido);
        }
      }
      // Si el error es 401 (No autorizado / Token vencido)
      if (error.response && error.response.status === 401) {
      
        // Evitar bucle infinito si ya estamos en login
        if (!window.location.pathname.includes('/login')) {
        
          // Limpiar localStorage
          localStorage.removeItem('access_token');
          localStorage.removeItem('user_role'); 
        
          // Mostrar Alerta (Usamos alert nativo para asegurar que frene la ejecución)
          alert("⚠️ Tu sesión ha expirado. Por favor, inicia sesión nuevamente.");
        
          // Redirigir al login
          window.location.href = '/login';
        }
      }
      return Promise.reject(error);
    }
  );
}

adjuntarSesion(api);

export default api;
