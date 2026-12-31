// Un color por estado, el mismo en toda la app
const COLORES = {
  programado: 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200',
  'en progreso': 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200',
  completado: 'bg-green-100 text-green-800 dark:bg-green-900/60 dark:text-green-200',
  cancelado: 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  atrasado: 'bg-red-100 text-red-800 dark:bg-red-900/60 dark:text-red-200',
  activo: 'bg-green-100 text-green-800 dark:bg-green-900/60 dark:text-green-200',
  inactivo: 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  mantenimiento: 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200',
  licencia: 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200',
};

export const colorEstado = (estado) => {
  const clave = String(estado || '').toLowerCase();
  const encontrada = Object.keys(COLORES).find((c) => clave.includes(c));
  // "inactivo" contiene "activo": se busca primero la coincidencia exacta
  return COLORES[clave] || COLORES[encontrada] || COLORES.inactivo;
};

export default function Estado({ valor }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${colorEstado(valor)}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {valor || 'Sin estado'}
    </span>
  );
}
