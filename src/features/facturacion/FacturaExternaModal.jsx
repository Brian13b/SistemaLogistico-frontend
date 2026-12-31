import { useEffect, useState } from 'react';
import Modal from '../../components/Modal';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { facturacionService } from '../../services/FacturacionService';
import { viajesService } from '../../services/ViajesService';
import { clientesService } from '../../services/ClientesService';
import { leerPdf, mensajeDeError } from '../../utils/archivos';
import { fecha, hoyISO } from '../../utils/formato';

// Registra una factura hecha en la web de ARCA u otro sistema, sin volver a emitirla
export default function FacturaExternaModal({ viajeInicialId, onClose }) {
  const { darkMode } = useTheme();
  const { showSuccess, showError } = useNotification();
  const [viajes, setViajes] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [archivo, setArchivo] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [form, setForm] = useState({
    viaje_id: viajeInicialId || '', cliente_id: '', tipo_cbte: 1, punto_vta: 1, numero: '', fecha: hoyISO(),
    total: '', cae: '', fecha_vto_cae: '', fecha_vto_pago: '',
  });

  const completar = (viaje) => ({
    viaje_id: viaje?.id || '',
    cliente_id: viaje?.cliente_id || '',
  });

  useEffect(() => {
    Promise.all([viajesService.getAll(), clientesService.getAll(), facturacionService.viajesFacturados()])
      .then(([v, c, f]) => {
        const libres = v.data.filter((x) => x.estado !== 'Cancelado' && !f.data.includes(x.id));
        setViajes(libres);
        setClientes(c.data);
        const inicial = libres.find((x) => x.id === viajeInicialId);
        if (inicial) setForm((p) => ({ ...p, ...completar(inicial) }));
      })
      .catch(() => showError('No se pudieron cargar los viajes y clientes'));
  }, []);

  const cambiar = (e) => {
    const { name, value } = e.target;
    if (name === 'viaje_id') {
      const viaje = viajes.find((v) => v.id === Number(value));
      setForm((p) => ({ ...p, ...completar(viaje) }));
    } else setForm((p) => ({ ...p, [name]: value }));
  };

  const guardar = async (e) => {
    e.preventDefault();
    const cliente = clientes.find((c) => c.id === Number(form.cliente_id));
    const viaje = viajes.find((v) => v.id === Number(form.viaje_id));
    if (!cliente || !viaje) return showError('Elegí el viaje y el cliente');
    setGuardando(true);
    try {
      await facturacionService.cargarExterna({
        ...form,
        viaje_id: viaje.id,
        cliente_id: cliente.id,
        tipo_cbte: Number(form.tipo_cbte),
        punto_vta: Number(form.punto_vta),
        numero: Number(form.numero),
        total: Number(form.total),
        fecha_vto_cae: form.fecha_vto_cae || null,
        fecha_vto_pago: form.fecha_vto_pago || null,
        doc_numero: cliente.cuit,
        condicion_iva_receptor_id: cliente.condicion_iva,
        receptor_razon_social: cliente.razon_social,
        receptor_domicilio: cliente.domicilio,
        descripcion: `Flete ${viaje.origen} - ${viaje.destino}`,
        ...(archivo ? await leerPdf(archivo) : {}),
      });
      showSuccess('Factura cargada: el viaje quedó como facturado');
      onClose(true);
    } catch (error) {
      showError(mensajeDeError(error, 'No se pudo cargar la factura'));
    } finally {
      setGuardando(false);
    }
  };

  const input = `w-full mt-1 p-2 rounded border ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-300 text-gray-900'}`;
  const campo = (name, etiqueta, extra = {}) => (
    <label className="block text-sm font-medium">
      {etiqueta}
      <input name={name} value={form[name]} onChange={cambiar} className={input} {...extra} />
    </label>
  );

  return (
    <Modal isOpen onClose={() => onClose(false)} title="Cargar factura hecha por fuera">
      <p className="text-sm text-gray-500 mb-4">
        Para facturas que ya emitiste en ARCA u otro sistema. No se emite nada: el viaje queda marcado como facturado.
      </p>
      <form onSubmit={guardar} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-sm font-medium">
          Viaje
          <select name="viaje_id" value={form.viaje_id} onChange={cambiar} className={input} required>
            <option value="">Elegí un viaje sin facturar</option>
            {viajes.map((v) => (
              <option key={v.id} value={v.id}>{v.codigo} · {v.origen} → {v.destino} · {fecha(v.fecha_salida)}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Cliente
          <select name="cliente_id" value={form.cliente_id} onChange={cambiar} className={input} required>
            <option value="">Elegí un cliente</option>
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.razon_social}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Tipo
          <select name="tipo_cbte" value={form.tipo_cbte} onChange={cambiar} className={input}>
            <option value={1}>Factura A</option>
            <option value={6}>Factura B</option>
            <option value={11}>Factura C</option>
          </select>
        </label>
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          {campo('punto_vta', 'Punto venta', { type: 'number', min: 1, required: true })}
          {campo('numero', 'Número', { type: 'number', min: 1, required: true })}
        </div>
        {campo('fecha', 'Fecha de emisión', { type: 'date', max: hoyISO(), required: true })}
        {campo('total', 'Importe total (con IVA)', { type: 'number', min: '0.01', step: '0.01', required: true })}
        {campo('cae', 'CAE (14 números)', { inputMode: 'numeric', pattern: '\\d{14}', maxLength: 14, required: true })}
        {campo('fecha_vto_cae', 'Vencimiento del CAE', { type: 'date' })}
        {campo('fecha_vto_pago', 'Vencimiento del pago', { type: 'date' })}
        <label className="block text-sm font-medium">
          PDF de la factura (opcional)
          <input type="file" accept="application/pdf" onChange={(e) => setArchivo(e.target.files[0] || null)} className={input} />
        </label>
        <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
          <button type="button" onClick={() => onClose(false)} className={`px-4 py-2 rounded ${darkMode ? 'bg-gray-600' : 'bg-gray-200'}`}>Cancelar</button>
          <button type="submit" disabled={guardando} className="px-4 py-2 rounded bg-blue-600 text-white disabled:bg-gray-400">
            {guardando ? 'Guardando...' : 'Guardar factura'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
