import axios from 'axios';
import { adjuntarSesion } from './api';

// Siempre a través del gateway: es quien valida la sesión
const FACTURACION_API_URL = import.meta.env.VITE_FACTURACION_API_URL
  || `${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api/facturas`;

const facturacionApi = axios.create({
  baseURL: FACTURACION_API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

adjuntarSesion(facturacionApi);

export const facturacionService = {
  emitirFactura: (data) => facturacionApi.post('/emitir', data),
  
  listarFacturas: (params = {}) => {
    const { skip = 0, limit = 50, viaje_id } = params;
    const queryParams = new URLSearchParams({ skip, limit });
    if (viaje_id) queryParams.append('viaje_id', viaje_id);
    return facturacionApi.get(`/?${queryParams}`);
  },
  
  viajesFacturados: () => facturacionApi.get('/viajes-facturados'),

  cargarExterna: (datos) => facturacionApi.post('/externa', datos),
  borrarExterna: (id) => facturacionApi.delete(`/externa/${id}`),
  adjuntarArchivo: (id, datos) => facturacionApi.put(`/${id}/archivo`, datos),
  obtenerEmisor: () => facturacionApi.get('/emisor'),
  guardarEmisor: (datos) => facturacionApi.put('/emisor', datos),
  registrarCobro: (id, cobro) => facturacionApi.put(`/${id}/cobro`, cobro),
  anularCobro: (id) => facturacionApi.delete(`/${id}/cobro`),

  obtenerFactura: (id) => facturacionApi.get(`/${id}`),
  
  consultarFactura: (data) => facturacionApi.post('/consultar', data),
  
  obtenerTiposComprobante: () => facturacionApi.get('/parametros/tipos-comprobante'),
  obtenerPuntosVenta: () => facturacionApi.get('/parametros/puntos-venta'),
  obtenerTiposDocumento: () => facturacionApi.get('/parametros/tipos-documento'),
  obtenerTiposIVA: () => facturacionApi.get('/parametros/tipos-iva'),
  obtenerTiposConcepto: () => facturacionApi.get('/parametros/tipos-concepto'),
  obtenerCondicionesIvaReceptor: () => facturacionApi.get('/parametros/condiciones-iva-receptor'),
  
  estadoServidores: () => facturacionApi.get('/estado/servidores'),

  obtenerCotizacion: (monedaId) => facturacionApi.get(`/parametros/cotizacion/${monedaId}`),

  obtenerUltimoComprobante: (ptoVta, tipoCbte) => facturacionApi.get(`/ultimo-comprobante/${ptoVta}/${tipoCbte}`),

  descargarFactura: async (id, numero) => {
        try {
            const response = await facturacionApi.get(`/${id}/pdf`, {
                responseType: 'blob' 
            });
            
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `Factura-${numero}.pdf`);
            document.body.appendChild(link);
            link.click();
            
            link.parentNode.removeChild(link);
            window.URL.revokeObjectURL(url);
            
            return true;
        } catch (error) {
            console.error("Error al descargar PDF", error);
            throw error;
        }
    },
};