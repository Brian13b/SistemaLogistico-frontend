import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { finanzasService } from '../../services/finanzasService';

const PERIODOS = [[1, 'Este mes'], [3, 'Últimos 3 meses'], [6, 'Últimos 6 meses'], [12, 'Último año']];

const pesos = (n) => `$ ${Number(n || 0).toLocaleString('es-AR', { maximumFractionDigits: 2 })}`;

export default function ResumenPeriodo({ darkMode, version }) {
  const [meses, setMeses] = useState(1);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    finanzasService.obtenerResumen(meses)
      .then(({ data }) => { if (vigente) { setDatos(data); setError(false); } })
      .catch(() => vigente && setError(true));
    return () => { vigente = false; };
  }, [meses, version]);

  const tarjeta = (titulo, valor, color) => (
    <div className={`p-3 rounded-lg border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
      <p className="text-xs text-gray-500">{titulo}</p>
      <p className={`text-xl font-bold ${color}`}>{pesos(valor)}</p>
    </div>
  );

  return (
    <div className={`mb-6 p-4 rounded-lg shadow-md ${darkMode ? 'bg-gray-800' : 'bg-white'}`}>
      <div className="flex flex-wrap gap-2 mb-4">
        {PERIODOS.map(([valor, texto]) => (
          <button key={valor} onClick={() => setMeses(valor)} aria-pressed={meses === valor}
            className={`px-3 py-1 rounded text-sm ${meses === valor ? 'bg-blue-600 text-white' : darkMode ? 'bg-gray-700' : 'bg-gray-200'}`}>
            {texto}
          </button>
        ))}
      </div>
      {error && <p className="text-red-500 text-sm">No se pudo calcular el resumen.</p>}
      {datos && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            {tarjeta('Cobrado (con IVA)', datos.metricas.ingresos_mes, 'text-green-500')}
            {tarjeta('Gastos', datos.metricas.gastos_mes, 'text-red-500')}
            {tarjeta('Resultado', datos.metricas.balance, datos.metricas.balance >= 0 ? 'text-green-500' : 'text-red-500')}
            {tarjeta('A acreditar (cheques)', datos.metricas.por_acreditar, 'text-blue-500')}
          </div>
          {meses > 1 && (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={datos.graficos.ingresos_gastos}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="mes" fontSize={12} />
                <YAxis fontSize={12} width={80} />
                <Tooltip formatter={pesos} />
                <Legend />
                <Bar dataKey="ingresos" name="Cobrado" fill="#16a34a" />
                <Bar dataKey="gastos" name="Gastos" fill="#dc2626" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </>
      )}
    </div>
  );
}
