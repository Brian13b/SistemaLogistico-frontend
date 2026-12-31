export function Bloque({ className = '' }) {
  return <div className={`animate-pulse rounded bg-gray-200 dark:bg-gray-700 ${className}`} />;
}

export function SkeletonTabla({ filas = 5 }) {
  return (
    <div className="p-4 space-y-4" role="status" aria-label="Cargando">
      <Bloque className="h-8 w-full" />
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="flex gap-4">
          <Bloque className="h-5 w-1/6" />
          <Bloque className="h-5 w-2/6" />
          <Bloque className="h-5 w-2/6" />
          <Bloque className="h-5 w-1/6" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonPagina() {
  return (
    <div className="space-y-6">
      <Bloque className="h-8 w-64" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => <Bloque key={i} className="h-24" />)}
      </div>
      <div className="rounded-lg bg-white dark:bg-gray-800 shadow-md"><SkeletonTabla /></div>
    </div>
  );
}
