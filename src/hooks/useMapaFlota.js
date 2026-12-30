import { useState, useEffect, useRef, useCallback } from 'react';
import { vehiculosService } from '../services/VehiculosService';
import { trackerService } from '../services/trackerService';
import { conductoresService } from '../services/ConductoresService';

// El servidor guarda la hora en UTC sin indicarlo: se aclara para mostrarla en hora local
const enUtc = (fecha) => (/(Z|[+-]\d\d:?\d\d)$/.test(fecha) ? fecha : `${fecha}Z`);

const MINUTOS_EN_LINEA = 10;

export const useMapaFlota = () => {
  const [flota, setFlota] = useState([]);
  const [libres, setLibres] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const baseRef = useRef([]);

  const actualizarUbicaciones = useCallback(async () => {
    if (baseRef.current.length === 0) return;
    try {
      const res = await trackerService.obtenerFlotaTiempoReal();
      const posiciones = res.data || [];

      setFlota(baseRef.current.map((vehiculo) => {
        const match = vehiculo.imei && posiciones.find((p) => p.dispositivo_imei === vehiculo.imei);
        if (!match?.ubicacion?.latitud) return vehiculo;

        const ubicacion = { ...match.ubicacion, timestamp: enUtc(match.ubicacion.timestamp) };
        const enLinea = (Date.now() - new Date(ubicacion.timestamp)) / 60000 <= MINUTOS_EN_LINEA;
        return {
          ...vehiculo,
          ubicacion,
          estadoTracking: enLinea ? 'EN_LINEA' : 'ULTIMA_POSICION',
          enMovimiento: enLinea && ubicacion.velocidad > 2,
        };
      }));
    } catch (err) {
      console.error('Error consultando posiciones:', err);
    }
  }, []);

  const cargar = useCallback(async () => {
    try {
      const [vehiculosRes, conductoresRes, dispositivosRes] = await Promise.all([
        vehiculosService.getAll(),
        // Si el usuario no puede ver conductores, el mapa se muestra igual
        conductoresService.getAll().catch(() => ({ data: [] })),
        trackerService.obtenerDispositivos().catch(() => null),
      ]);

      const conductores = conductoresRes.data || [];
      const dispositivos = (dispositivosRes?.data || []).filter((d) => d.activo);

      baseRef.current = (vehiculosRes.data || []).map((v) => {
        const conductor = conductores.find((c) => c.id === v.id_conductor);
        const dispositivo = dispositivos.find((d) => d.vehiculo_id === v.id);
        return {
          ...v,
          conductorNombre: conductor ? `${conductor.nombre} ${conductor.apellido}` : 'Sin conductor',
          dispositivo: dispositivo || null,
          imei: dispositivo?.imei || null,
          ubicacion: null,
          estadoTracking: dispositivo ? 'SIN_SENAL' : 'SIN_GPS',
          enMovimiento: false,
        };
      });

      setLibres(dispositivos.filter((d) => !d.vehiculo_id));
      setFlota(baseRef.current);
      setError(dispositivosRes ? null : 'No se pudo consultar el servicio de GPS.');
      await actualizarUbicaciones();
    } catch (err) {
      console.error('Error cargando la flota:', err);
      setError('No se pudieron cargar los vehículos.');
    } finally {
      setLoading(false);
    }
  }, [actualizarUbicaciones]);

  useEffect(() => {
    cargar();
    const intervalo = setInterval(actualizarUbicaciones, 10000);
    return () => clearInterval(intervalo);
  }, [cargar, actualizarUbicaciones]);

  return { flota, libres, loading, error, recargar: cargar };
};
