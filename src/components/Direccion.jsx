import { useState, useEffect } from 'react';

export default function Direccion({ lat, lng }) {
  const [direccion, setDireccion] = useState('Cargando ubicación...');

  useEffect(() => {
    let montado = true;
    
    const obtenerDireccion = async () => {
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`;
        const resp = await fetch(url, { headers: { 'User-Agent': 'SistemaLogisticoTUP/1.0' } });
        const data = await resp.json();

        if (montado && data.address) {
          const a = data.address;
          const ciudad = a.city || a.town || a.village || a.municipality || a.county || a.state_district;
          const provincia = data.address.state || '';
          setDireccion([ciudad, provincia].filter(Boolean).join(', '));
        }
      } catch (error) {
        if (montado) setDireccion(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
      }
    };

    obtenerDireccion();

    return () => { montado = false; };
  }, [lat, lng]);

  return <span>{direccion}</span>;
}