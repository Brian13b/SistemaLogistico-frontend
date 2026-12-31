// Formatos únicos para toda la app

// "2026-12-20", "2026-12-20T10:00:00" o "20261220" -> "20/12/2026"
export const fecha = (valor) => {
  const m = String(valor || '').match(/^(\d{4})-?(\d{2})-?(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '-';
};

export const pesos = (valor) =>
  valor === undefined || valor === null || valor === ''
    ? '-'
    : `$ ${Number(valor).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const hoyISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

// Los clientes no guardan código: sale de su número interno
export const codigoCliente = (id) => `CLI-${String(id).padStart(3, '0')}`;

export const ESTADOS_VIAJE = ['Programado', 'En Progreso', 'Completado', 'Cancelado'];

const normalizar = (estado) => ESTADOS_VIAJE.find((e) => e.toLowerCase() === String(estado).toLowerCase()) || estado;

// "Atrasado" no se guarda: es un viaje programado cuya fecha de salida ya pasó
export const estadoViaje = (viaje) => {
  const estado = normalizar(viaje.estado);
  const salida = String(viaje.fecha_salida || '').slice(0, 10);
  return estado === 'Programado' && salida && salida < hoyISO() ? 'Atrasado' : estado;
};
