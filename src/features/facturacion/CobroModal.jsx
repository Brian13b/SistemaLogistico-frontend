import { useState } from 'react';
import Modal from '../../components/Modal';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { facturacionService } from '../../services/FacturacionService';

const MEDIOS = { TRANSFERENCIA: 'Transferencia', ECHEQ: 'E-cheq', CHEQUE: 'Cheque', EFECTIVO: 'Efectivo', OTRO: 'Otro' };

const hoy = () => {
  const f = new Date();
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
};

export default function CobroModal({ factura, onClose }) {
  const { darkMode } = useTheme();
  const { showSuccess, showError } = useNotification();
  const [guardando, setGuardando] = useState(false);
  const [datos, setDatos] = useState({
    medio: 'TRANSFERENCIA', fecha_pago: hoy(), fecha_acreditacion: hoy(), monto: factura.imp_total,
  });

  const esCheque = datos.medio === 'ECHEQ' || datos.medio === 'CHEQUE';

  const cambiar = (e) => {
    const { name, value } = e.target;
    setDatos((prev) => {
      const nuevo = { ...prev, [name]: value };
      const cheque = nuevo.medio === 'ECHEQ' || nuevo.medio === 'CHEQUE';
      // Sin cheque, la plata está disponible el mismo día; con cheque hay que indicar cuándo
      if (name === 'medio') nuevo.fecha_acreditacion = cheque ? '' : nuevo.fecha_pago;
      if (name === 'fecha_pago' && !cheque) nuevo.fecha_acreditacion = value;
      return nuevo;
    });
  };

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      await facturacionService.registrarCobro(factura.id, { ...datos, monto: Number(datos.monto) });
      showSuccess('Cobro registrado en Finanzas');
      onClose(true);
    } catch (error) {
      const d = error.response?.data?.detail;
      showError(Array.isArray(d) ? d.map((x) => x.msg).join(', ') : d || 'No se pudo registrar el cobro');
      setGuardando(false);
    }
  };

  const input = `w-full mt-1 p-2 rounded border ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-300 text-gray-900'}`;

  return (
    <Modal isOpen onClose={() => onClose(false)} title="Registrar cobro" darkMode={darkMode}>
      <form onSubmit={guardar} className="space-y-3">
        <p className="text-sm">{factura.receptor_razon_social || factura.nro_doc} · $ {factura.imp_total.toLocaleString('es-AR')}</p>
        <label className="block text-sm font-medium">
          Cómo pagó
          <select name="medio" value={datos.medio} onChange={cambiar} className={input}>
            {Object.entries(MEDIOS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">
          {esCheque ? 'Fecha en que entregó el cheque' : 'Fecha del pago'}
          <input type="date" name="fecha_pago" max={hoy()} value={datos.fecha_pago} onChange={cambiar} className={input} required />
        </label>
        <label className="block text-sm font-medium">
          {esCheque ? 'Fecha de cobro del cheque' : 'Fecha de acreditación'}
          <input type="date" name="fecha_acreditacion" min={datos.fecha_pago} value={datos.fecha_acreditacion} onChange={cambiar} className={input} required />
        </label>
        <label className="block text-sm font-medium">
          Importe recibido (si hubo retenciones, el neto)
          <input type="number" name="monto" min="0.01" step="0.01" value={datos.monto} onChange={cambiar} className={input} required />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={() => onClose(false)} className={`px-4 py-2 rounded ${darkMode ? 'bg-gray-600' : 'bg-gray-300'}`}>Cancelar</button>
          <button type="submit" disabled={guardando} className="px-4 py-2 rounded bg-blue-600 text-white disabled:bg-gray-400">{guardando ? 'Guardando...' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  );
}
