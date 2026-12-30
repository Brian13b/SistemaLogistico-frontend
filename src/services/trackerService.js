import api from './api'; 

export const trackerService = {
    obtenerUbicacionActual: (dispositivoId) => 
        api.get(`/tracker/tracker/dispositivo/${dispositivoId}/actual`),

    obtenerFlotaTiempoReal: () => api.get('/tracker/tracker/tiempo-real'),

    obtenerHistorialUbicaciones: (dispositivoId, fechaInicio, fechaFin) => 
        api.get(`/tracker/tracker/dispositivo/${dispositivoId}/historial`, {
            params: {
                fechaInicio,
                fechaFin
            }
        }),

    obtenerVehiculos: () => api.get('/vehiculos'),
    
    obtenerVehiculoPorId: (vehiculoId) => api.get(`/vehiculos/${vehiculoId}`),

    obtenerDispositivos: () => api.get('/dispositivos'),
    
    crearDispositivo: (datos) => api.post('/dispositivos/', datos),

    asignarDispositivo: (dispositivoId, vehiculoId) => api.post(`/dispositivos/${dispositivoId}/asignar/${vehiculoId}`),

    desasignarDispositivo: (dispositivoId) => api.post(`/dispositivos/${dispositivoId}/desasignar`),

    obtenerDispositivoPorId: (dispositivoId) => api.get(`/dispositivos/${dispositivoId}`),
};