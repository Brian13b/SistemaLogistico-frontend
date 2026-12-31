import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell } from 'recharts';
import { FaFileCsv, FaFilePdf } from 'react-icons/fa';
import api from '../services/api';
import { viajesService } from '../services/ViajesService';
import { clientesService } from '../services/ClientesService';
import { useTheme } from '../context/ThemeContext';
import Estado from '../components/common/Estado';
import { SkeletonPagina } from '../components/common/Skeleton';
import { fecha, pesos, estadoViaje, hoyISO } from '../utils/formato';
import { nuevoDocumento, seccion, datos as bloque, tabla, guardar } from '../utils/pdfBase';

const PERIODOS = [[1, 'Este mes'], [3, '3 meses'], [6, '6 meses'], [12, '12 meses']];
const COLORES = ['#2563eb', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#6b7280'];
const capitalizar = (t) => String(t).charAt(0) + String(t).slice(1).toLowerCase().replaceAll('_', ' ');

const inicioDelPeriodo = (meses) => {
  const [anio, mes] = hoyISO().split('-').map(Number);
  const indice = anio * 12 + mes - 1 - (meses - 1);
  return `${Math.floor(indice / 12)}-${String((indice % 12) + 1).padStart(2, '0')}-01`;
};

function SinDatos({ texto }) {
  return <div className="h-64 flex items-center justify-center text-center text-sm text-gray-500">{texto}</div>;
}

export default function Reportes() {
  const { darkMode } = useTheme();
  const [meses, setMeses] = useState(3);
  const [reporte, setReporte] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    setReporte(null);
    setError(false);
    Promise.all([api.get('/finanzas/dashboard', { params: { meses } }), viajesService.getAll(), clientesService.getAll()])
      .then(([finanzas, viajes, clientes]) => {
        if (!vigente) return;
        const desde = inicioDelPeriodo(meses);
        const nombres = Object.fromEntries(clientes.data.map((c) => [c.id, c.razon_social]));
        const finDeMes = `${hoyISO().slice(0, 7)}-31`;
        setReporte({
          ...finanzas.data,
          viajes: viajes.data
            .filter((v) => v.fecha_salida >= desde && v.fecha_salida <= finDeMes)
            .sort((a, b) => b.fecha_salida.localeCompare(a.fecha_salida))
            .map((v) => ({ ...v, cliente: nombres[v.cliente_id] || '-', estado: estadoViaje(v) })),
        });
      })
      .catch(() => vigente && setError(true));
    return () => { vigente = false; };
  }, [meses]);

  const etiquetaPeriodo = `${fecha(inicioDelPeriodo(meses))} al ${fecha(hoyISO())}`;

  const exportarPDF = async () => {
    const { metricas, graficos, viajes } = reporte;
    const documento = await nuevoDocumento('Reporte de gestión', etiquetaPeriodo);
    const { pdf } = documento;
    let y = seccion(pdf, 'Resumen', documento.y);
    y = bloque(pdf, [
      ['Ingresos cobrados', pesos(metricas.ingresos_mes)], ['Gastos', pesos(metricas.gastos_mes)],
      ['Resultado', pesos(metricas.balance)], ['Viajes', metricas.total_viajes],
    ], y);
    if (graficos.gastos_por_tipo.length) {
      y = seccion(pdf, 'Gastos por categoría', y);
      y = tabla(pdf, ['Categoría', 'Importe'], graficos.gastos_por_tipo.map((g) => [capitalizar(g.nombre), pesos(g.valor)]), y);
    }
    if (viajes.length) {
      y = seccion(pdf, 'Viajes del período', y);
      tabla(pdf, ['Código', 'Salida', 'Recorrido', 'Cliente', 'Estado', 'Precio'],
        viajes.map((v) => [v.codigo, fecha(v.fecha_salida), `${v.origen} - ${v.destino}`, v.cliente, v.estado, pesos(v.precio)]), y);
    }
    guardar(pdf, `Reporte_${hoyISO()}`);
  };

  const exportarCSV = () => {
    const celda = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const filas = [
      ['Código', 'Salida', 'Origen', 'Destino', 'Cliente', 'Estado', 'Precio'],
      ...reporte.viajes.map((v) => [v.codigo, fecha(v.fecha_salida), v.origen, v.destino, v.cliente, v.estado, String(v.precio ?? '').replace('.', ',')]),
    ];
    // Punto y coma y BOM: así Excel en español lo abre en columnas y con acentos
    const blob = new Blob(['\ufeff' + filas.map((f) => f.map(celda).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = `viajes_${hoyISO()}.csv`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  };

  const tarjeta = `rounded-lg shadow-sm p-5 ${darkMode ? 'bg-gray-800' : 'bg-white'}`;
  const boton = `flex items-center gap-2 px-3 py-2 rounded-lg text-sm border disabled:opacity-50 ${darkMode ? 'border-gray-600 hover:bg-gray-800' : 'bg-white border-gray-300 hover:bg-gray-50'}`;
  const eje = darkMode ? '#9ca3af' : '#6b7280';
  const hayMovimientos = reporte?.graficos.ingresos_gastos.some((m) => m.ingresos || m.gastos);
  const margen = reporte?.metricas.ingresos_mes ? Math.round((reporte.metricas.balance / reporte.metricas.ingresos_mes) * 100) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Reportes y análisis</h1>
          <p className="text-sm text-gray-500">{etiquetaPeriodo}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className={`flex rounded-lg border overflow-hidden text-sm ${darkMode ? 'border-gray-600' : 'border-gray-300'}`}>
            {PERIODOS.map(([valor, texto]) => (
              <button key={valor} type="button" onClick={() => setMeses(valor)}
                className={`px-3 py-2 ${meses === valor ? (darkMode ? 'bg-yellow-500 text-gray-900' : 'bg-blue-600 text-white') : darkMode ? 'bg-gray-800' : 'bg-white'}`}>
                {texto}
              </button>
            ))}
          </div>
          <button type="button" onClick={exportarPDF} disabled={!reporte} className={boton}><FaFilePdf /> PDF</button>
          <button type="button" onClick={exportarCSV} disabled={!reporte?.viajes.length} className={boton}><FaFileCsv /> Excel (CSV)</button>
        </div>
      </div>

      {error ? (
        <p className={`${tarjeta} text-red-500`}>No se pudo armar el reporte. Probá de nuevo en unos segundos.</p>
      ) : !reporte ? (
        <SkeletonPagina />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['Ingresos cobrados', pesos(reporte.metricas.ingresos_mes), 'text-green-600'],
              ['Gastos', pesos(reporte.metricas.gastos_mes), 'text-red-600'],
              ['Resultado', pesos(reporte.metricas.balance), reporte.metricas.balance < 0 ? 'text-red-600' : ''],
              ['Viajes', reporte.metricas.total_viajes, ''],
            ].map(([titulo, valor, color]) => (
              <div key={titulo} className={tarjeta}>
                <p className="text-sm text-gray-500">{titulo}</p>
                <p className={`text-base sm:text-xl lg:text-2xl font-bold break-words ${color}`}>{valor}</p>
                {titulo === 'Resultado' && margen !== null && <p className="text-xs text-gray-500">Margen {margen}%</p>}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className={`${tarjeta} lg:col-span-2`}>
              <h2 className="font-semibold mb-3">Ingresos y gastos por mes</h2>
              {hayMovimientos ? (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={reporte.graficos.ingresos_gastos}>
                    <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#374151' : '#e5e7eb'} vertical={false} />
                    <XAxis dataKey="mes" stroke={eje} />
                    <YAxis stroke={eje} width={70} tickFormatter={(v) => v.toLocaleString('es-AR', { notation: 'compact' })} />
                    <Tooltip formatter={pesos} />
                    <Legend />
                    <Bar dataKey="ingresos" name="Ingresos" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="gastos" name="Gastos" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <SinDatos texto="No hay cobros ni gastos en este período." />}
            </div>
            <div className={tarjeta}>
              <h2 className="font-semibold mb-3">Gastos por categoría</h2>
              {reporte.graficos.gastos_por_tipo.length ? (
                <>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie data={reporte.graficos.gastos_por_tipo} dataKey="valor" nameKey="nombre" innerRadius={50} outerRadius={80} paddingAngle={3}>
                        {reporte.graficos.gastos_por_tipo.map((g, i) => <Cell key={g.nombre} fill={COLORES[i % COLORES.length]} />)}
                      </Pie>
                      <Tooltip formatter={(v, n) => [pesos(v), capitalizar(n)]} />
                    </PieChart>
                  </ResponsiveContainer>
                  <ul className="mt-2 space-y-1 text-sm">
                    {reporte.graficos.gastos_por_tipo.map((g, i) => (
                      <li key={g.nombre} className="flex justify-between gap-2">
                        <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: COLORES[i % COLORES.length] }} />{capitalizar(g.nombre)}</span>
                        <span className="font-medium">{pesos(g.valor)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : <SinDatos texto="Sin gastos cargados en este período." />}
            </div>
          </div>

          <div className={tarjeta}>
            <h2 className="font-semibold mb-3">Viajes del período ({reporte.viajes.length})</h2>
            {reporte.viajes.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-gray-500">
                    <tr>{['Código', 'Salida', 'Recorrido', 'Cliente', 'Estado', 'Precio'].map((t) => <th key={t} className="py-2 px-3 font-medium">{t}</th>)}</tr>
                  </thead>
                  <tbody className={`divide-y ${darkMode ? 'divide-gray-700' : 'divide-gray-200'}`}>
                    {reporte.viajes.map((v) => (
                      <tr key={v.id}>
                        <td className="py-2 px-3 whitespace-nowrap">{v.codigo}</td>
                        <td className="py-2 px-3">{fecha(v.fecha_salida)}</td>
                        <td className="py-2 px-3">{v.origen} → {v.destino}</td>
                        <td className="py-2 px-3">{v.cliente}</td>
                        <td className="py-2 px-3"><Estado valor={v.estado} /></td>
                        <td className="py-2 px-3 whitespace-nowrap font-medium">{pesos(v.precio)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="py-6 text-center text-sm text-gray-500">No hay viajes en este período.</p>}
          </div>
        </>
      )}
    </div>
  );
}
