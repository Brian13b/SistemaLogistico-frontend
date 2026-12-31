import axios from 'axios';
import { adjuntarSesion } from './api';

const cuentaApi = axios.create({ baseURL: `${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/auth` });
adjuntarSesion(cuentaApi);

export const cuentaService = {
  obtenerUsuario: (username) => cuentaApi.get(`/users/${username}`),
  actualizarUsuario: (datos) => cuentaApi.put('/me', datos),
  obtenerPerfil: () => cuentaApi.get('/perfil'),
  guardarPerfil: (datos) => cuentaApi.put('/perfil', datos),
};
