import { useState } from 'react';
import { trackerService } from '../../services/trackerService';
import { useNotification } from '../../context/NotificationContext';
import { useTheme } from '../../context/ThemeContext';

// Vincula o quita el rastreador GPS de un vehículo
export default function AsignarGps({ vehiculo, libres, onCambio }) {
  const { darkMode } = useTheme();
  const { showSuccess, showError } = useNotification();
  const [elegido, setElegido] = useState('');
  const [imei, setImei] = useState('');
  const [guardando, setGuardando] = useState(false);

  const ejecutar = async (accion, mensaje) => {
    setGuardando(true);
    try {
      await accion();
      showSuccess(mensaje);
      setElegido('');
      setImei('');
      await onCambio();
    } catch (error) {
      const detalle = error.response?.data?.detail;
      showError(typeof detalle === 'string' ? detalle : 'No se pudo actualizar el GPS');
    } finally {
      setGuardando(false);
    }
  };

  const campo = `p-2 rounded border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-300'}`;
  const boton = `px-3 py-2 rounded text-sm font-medium disabled:opacity-50 ${darkMode ? 'bg-yellow-500 text-gray-900' : 'bg-blue-600 text-white'}`;

  if (vehiculo.dispositivo) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span>GPS vinculado: <strong>{vehiculo.imei}</strong></span>
        <button type="button" disabled={guardando} className="text-red-600 hover:underline disabled:opacity-50"
          onClick={() => ejecutar(() => trackerService.desasignarDispositivo(vehiculo.dispositivo.id), 'GPS desvinculado')}>
          Quitar GPS
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {libres.length > 0 && (
        <>
          <select aria-label="GPS disponible" value={elegido} onChange={(e) => setElegido(e.target.value)} className={campo}>
            <option value="">Elegir un GPS disponible</option>
            {libres.map((d) => <option key={d.id} value={d.id}>{d.imei} ({d.modelo})</option>)}
          </select>
          <button type="button" disabled={!elegido || guardando} className={boton}
            onClick={() => ejecutar(() => trackerService.asignarDispositivo(elegido, vehiculo.id), 'GPS vinculado')}>
            Vincular
          </button>
          <span className="text-sm opacity-70">o</span>
        </>
      )}
      <input aria-label="IMEI de un GPS nuevo" placeholder="IMEI de un GPS nuevo" value={imei} inputMode="numeric"
        onChange={(e) => setImei(e.target.value.trim())} className={campo} />
      <button type="button" disabled={!imei || guardando} className={boton}
        onClick={() => ejecutar(() => trackerService.crearDispositivo({ imei, vehiculo_id: vehiculo.id }), 'GPS dado de alta y vinculado')}>
        Agregar
      </button>
    </div>
  );
}
