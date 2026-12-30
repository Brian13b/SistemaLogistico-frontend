import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';

// La primera vez que hay posiciones, encuadra el mapa para que se vean todas
export default function AjustarVista({ puntos }) {
  const map = useMap();
  const hecho = useRef(false);
  useEffect(() => {
    if (hecho.current || puntos.length === 0) return;
    hecho.current = true;
    map.fitBounds(puntos, { padding: [40, 40], maxZoom: 13 });
  }, [puntos, map]);
  return null;
}
