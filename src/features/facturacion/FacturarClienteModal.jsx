import { useEffect, useState } from 'react';
import Modal from '../../components/Modal';
import Estado from '../../components/common/Estado';
import { SkeletonTabla } from '../../components/common/Skeleton';
import { useNotification } from '../../context/NotificationContext';
import { facturacionService } from '../../services/FacturacionService';
import { viajesService } from '../../services/ViajesService';
import { fecha, pesos, estadoViaje } from '../../utils/formato';
import FacturaFormModal from './FacturaFormModal';
import FacturaExternaModal from './FacturaExternaModal';

// Viajes sin facturar de un cliente. Sale una factura por viaje, revisando cada una antes de emitirla.
export default function FacturarClienteModal({ cliente, onClose }) {
  const { showError } = useNotification();
  const [viajes, setViajes] = useState(null);
  const [elegidos, setElegidos] = useState([]);
  const [cola, setCola] = useState([]);
  const [externa, setExterna] = useState(null);

  const cargar = async () => {
    try {
      const [v, f] = await Promise.all([viajesService.getAll(), facturacionService.viajesFacturados()]);
      setViajes(v.data.filter((x) => x.cliente_id === cliente.id && x.estado !== 'Cancelado' && !f.data.includes(x.id)));
    } catch {
      showError('No se pudieron cargar los viajes del cliente');
      setViajes([]);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const alternar = (id) => setElegidos((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const total = (viajes || []).filter((v) => elegidos.includes(v.id)).reduce((s, v) => s + (v.precio || 0), 0);

  // Si cancela una factura, se frena la tanda
  const terminarUna = (emitida) => {
    setCola((p) => (emitida ? p.slice(1) : []));
    if (emitida) {
      setElegidos((p) => p.filter((x) => x !== cola[0]));
      cargar();
    }
  };

  if (cola.length) return <FacturaFormModal key={cola[0]} isOpen viajeInicialId={cola[0]} onClose={terminarUna} />;
  if (externa) {
    return <FacturaExternaModal viajeInicialId={externa} onClose={(guardada) => { setExterna(null); if (guardada) cargar(); }} />;
  }

  return (
    <Modal isOpen onClose={onClose} title={`Facturar a ${cliente.razon_social}`}>
      {!viajes ? (
        <SkeletonTabla filas={3} />
      ) : !viajes.length ? (
        <p className="py-6 text-center text-gray-500">
          No tiene viajes sin facturar. Para que un viaje aparezca acá, asignale este cliente al crearlo o editarlo.
        </p>
      ) : (
        <>
          <label className="flex items-center gap-2 text-sm mb-3">
            <input type="checkbox" checked={elegidos.length === viajes.length}
              onChange={(e) => setElegidos(e.target.checked ? viajes.map((v) => v.id) : [])} />
            Seleccionar todos
          </label>
          <ul className="divide-y divide-gray-200 dark:divide-gray-700">
            {viajes.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-3 py-3">
                <input type="checkbox" aria-label={`Elegir ${v.codigo}`} checked={elegidos.includes(v.id)} onChange={() => alternar(v.id)} />
                <div className="flex-1 min-w-40">
                  <p className="font-medium">{v.origen} → {v.destino}</p>
                  <p className="text-xs text-gray-500">{v.codigo} · {fecha(v.fecha_salida)} · {v.producto}</p>
                </div>
                <Estado valor={estadoViaje(v)} />
                <span className="w-32 text-right font-medium">{pesos(v.precio)}</span>
                <button type="button" onClick={() => setExterna(v.id)} className="text-xs text-blue-600 dark:text-yellow-500 hover:underline">
                  Ya la facturé
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <p className="text-sm">Neto elegido: <strong>{pesos(total)}</strong></p>
            <button type="button" disabled={!elegidos.length} onClick={() => setCola(elegidos)}
              className="px-4 py-2 rounded bg-blue-600 text-white disabled:bg-gray-400">
              Facturar {elegidos.length || ''} {elegidos.length === 1 ? 'viaje' : 'viajes'}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
