import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { fecha, estadoViaje } from '../../utils/formato';
import { useNotification } from '../../context/NotificationContext';
import { facturacionService } from '../../services/FacturacionService';
import { viajesService } from '../../services/ViajesService';
import { clientesService, CONDICIONES_IVA } from '../../services/ClientesService';

const PLAZOS = [0, 15, 30, 45, 60];

const fechaEnDias = (dias) => {
  const f = new Date();
  f.setDate(f.getDate() + dias);
  return [f.getFullYear(), String(f.getMonth() + 1).padStart(2, '0'), String(f.getDate()).padStart(2, '0')].join('-');
};

const diasHasta = (fecha) => Math.round((new Date(`${fecha}T00:00`) - new Date(`${fechaEnDias(0)}T00:00`)) / 86400000);

export default function FacturaFormModal({ isOpen, onClose, viajeInicialId }) {
  const { darkMode } = useTheme();
  const { showSuccess, showError, showInfo, showWarning } = useNotification();
  const [loading, setLoading] = useState(false);
  const [loadingParams, setLoadingParams] = useState(true);
  
  const [calculadora, setCalculadora] = useState({
    cantidad: 1,
    precioUnitario: 0,
    unidad: 'Toneladas', 
    alicuotaIVA: 21 
  });

  const [formData, setFormData] = useState({
    viaje_id: null,
    cliente_id: null,
    receptor_razon_social: '',
    receptor_domicilio: '',
    sales_point: 1,
    voucher_type: 1, 
    concept: 2, 
    doc_type: 80,
    doc_number: '',
    condicion_iva_receptor_id: 1,
    can_mis_mon_ext: 'N',
    
    total_amount: 0,
    net_amount: 0,
    vat_amount: 0,
    
    non_taxable_amount: 0,
    exempt_amount: 0,
    tributes_amount: 0,
    
    currency: 'PES',
    currency_rate: 1.0,
    
    service_start_date: '',
    service_end_date: '',
    payment_due_date: fechaEnDias(0),
  });

  const [parametros, setParametros] = useState({
    tiposComprobante: [],
    puntosVenta: [],
    tiposDocumento: [],
    tiposIVA: [], 
    tiposConcepto: [],
    condicionesIVA: [],
  });

  const [viajes, setViajes] = useState([]);
  const [clientes, setClientes] = useState([]);

  useEffect(() => {
    if (isOpen) {
      cargarParametros();
      cargarViajesYClientes();
    }
  }, [isOpen]);

  const cargarViajesYClientes = async () => {
    try {
      const [viajesRes, clientesRes, facturadosRes] = await Promise.all([
        viajesService.getAll(),
        clientesService.getAll(),
        facturacionService.viajesFacturados(),
      ]);
      const facturados = new Set(facturadosRes.data);
      setViajes(viajesRes.data.filter(v => v.estado !== 'Cancelado' && !facturados.has(v.id)));
      setClientes(clientesRes.data);
      const inicial = viajesRes.data.find(v => v.id === viajeInicialId);
      if (inicial) seleccionarViaje(inicial, clientesRes.data);
    } catch (error) {
      console.error('Error al cargar viajes y clientes:', error);
      showError('No se pudieron cargar los viajes y clientes');
    }
  };

  const aplicarCliente = (cliente) => {
    if (!cliente) {
      setFormData(prev => ({ ...prev, cliente_id: null, receptor_razon_social: '', receptor_domicilio: '', doc_number: '' }));
      return;
    }
    setFormData(prev => ({
      ...prev,
      cliente_id: cliente.id,
      receptor_razon_social: cliente.razon_social,
      receptor_domicilio: cliente.domicilio,
      doc_type: 80,
      doc_number: cliente.cuit,
      condicion_iva_receptor_id: cliente.condicion_iva,
      // La C (emisor monotributista) se respeta; si no, A para inscriptos y monotributistas, B para el resto
      voucher_type: Number(prev.voucher_type) === 11 ? 11 : ([1, 6, 13].includes(cliente.condicion_iva) ? 1 : 6),
    }));
  };

  const elegirViaje = (e) => seleccionarViaje(viajes.find(v => v.id === Number(e.target.value)), clientes);

  function seleccionarViaje(viaje, listaClientes) {
    if (!viaje) {
      setFormData(prev => ({ ...prev, viaje_id: null }));
      return;
    }
    setFormData(prev => ({
      ...prev,
      viaje_id: viaje.id,
      service_start_date: viaje.fecha_salida || '',
      service_end_date: viaje.fecha_llegada || '',
      description: `Flete ${viaje.origen} - ${viaje.destino} (${viaje.codigo || `viaje ${viaje.id}`})`,
    }));
    setCalculadora(prev => ({ ...prev, cantidad: 1, unidad: 'Viaje', precioUnitario: viaje.precio || 0 }));
    aplicarCliente(listaClientes.find(c => c.id === viaje.cliente_id));
  }

  const viajeElegido = viajes.find(v => v.id === formData.viaje_id);
  const clienteFijado = Boolean(viajeElegido?.cliente_id);

  useEffect(() => {
    recalcularTotales();
  }, [calculadora, formData.voucher_type, formData.tributes_amount, formData.exempt_amount]);

  const cargarParametros = async () => {
    setLoadingParams(true);
    try {
      const [
        tiposComprobante, puntosVenta, tiposDocumento, tiposIVA, tiposConcepto, condicionesIVA
      ] = await Promise.all([
        facturacionService.obtenerTiposComprobante(),
        facturacionService.obtenerPuntosVenta(),
        facturacionService.obtenerTiposDocumento(),
        facturacionService.obtenerTiposIVA(),
        facturacionService.obtenerTiposConcepto(),
        facturacionService.obtenerCondicionesIvaReceptor().catch(() => ({ data: [] }))
      ]);

      setParametros({
        tiposComprobante: tiposComprobante.data || [],
        puntosVenta: puntosVenta.data || [],
        tiposDocumento: tiposDocumento.data || [],
        tiposIVA: tiposIVA.data || [],
        tiposConcepto: tiposConcepto.data || [],
        condicionesIVA: condicionesIVA.data || []
      });
    } catch (error) {
      console.error('Error al cargar parámetros:', error);
      showError('Error al cargar parámetros de AFIP');
    } finally {
      setLoadingParams(false);
    }
  };

  const recalcularTotales = () => {
    const cant = parseFloat(calculadora.cantidad) || 0;
    const precio = parseFloat(calculadora.precioUnitario) || 0;
    const netoCalculado = cant * precio;

    let ivaCalculado = 0;
    const esFacturaA = parseInt(formData.voucher_type) === 1;

    if (esFacturaA) {
      ivaCalculado = netoCalculado * (calculadora.alicuotaIVA / 100);
    } else {
      ivaCalculado = netoCalculado * (calculadora.alicuotaIVA / 100);
    }

    const otrosTributos = parseFloat(formData.tributes_amount) || 0;
    const exento = parseFloat(formData.exempt_amount) || 0;
    const noGravado = parseFloat(formData.non_taxable_amount) || 0;

    const totalFinal = netoCalculado + ivaCalculado + otrosTributos + exento + noGravado;

    setFormData(prev => ({
      ...prev,
      net_amount: parseFloat(netoCalculado.toFixed(2)),
      vat_amount: parseFloat(ivaCalculado.toFixed(2)),
      total_amount: parseFloat(totalFinal.toFixed(2))
    }));
  };

  const handleCalculadoraChange = (e) => {
    const { name, value } = e.target;
    setCalculadora(prev => ({
      ...prev,
      [name]: parseFloat(value) || 0
    }));
  };
  
  const handleUnitChange = (e) => {
      setCalculadora(prev => ({ ...prev, unidad: e.target.value }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      if (name === 'voucher_type' && !prev.cliente_id) {
        const tipo = parseInt(value);
        return {
            ...prev,
            [name]: tipo,
            doc_type: tipo === 1 ? 80 : 96, // 80 CUIT para A, 96 DNI para B
            condicion_iva_receptor_id: tipo === 1 ? 1 : 5 // 1 Resp Inscripto, 5 Consumidor Final
        };
      }
      return { ...prev, [name]: value };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (formData.viaje_id && !formData.cliente_id) {
          showError("Elegí el cliente al que corresponde el viaje");
          setLoading(false);
          return;
      }

      if (!formData.doc_number) {
          showError("Debe ingresar un número de documento");
          setLoading(false);
          return;
      }

      const plazo = formData.payment_due_date ? diasHasta(formData.payment_due_date) : 0;

      const facturaData = {
        ...formData,
        condicion_venta: plazo > 0 ? `Cuenta corriente ${plazo} días` : 'Contado',
        sales_point: parseInt(formData.sales_point),
        voucher_type: parseInt(formData.voucher_type),
        concept: parseInt(formData.concept),
        doc_type: parseInt(formData.doc_type),
        doc_number: formData.doc_number.toString(),
        condicion_iva_receptor_id: parseInt(formData.condicion_iva_receptor_id),
        
        total_amount: parseFloat(formData.total_amount),
        net_amount: parseFloat(formData.net_amount),
        vat_amount: parseFloat(formData.vat_amount),
        
        cantidad: parseFloat(calculadora.cantidad),
        unidad_medida: calculadora.unidad || 'Unidad',
        precio_unitario: parseFloat(calculadora.precioUnitario),
        alicuota_iva: parseFloat(calculadora.alicuotaIVA),
        description: formData.description || `Facturación de ${calculadora.unidad}`,
        
        non_taxable_amount: 0,
        exempt_amount: 0,
        tributes_amount: 0,
        
        currency: 'PES',
        currency_rate: 1.0,
        service_start_date: formatearFecha(formData.service_start_date),
        service_end_date: formatearFecha(formData.service_end_date),
        payment_due_date: formatearFecha(formData.payment_due_date) || formatearFecha(new Date()),
        
        vat_details: (formData.vat_amount > 0) ? [{
            id: [21, 10.5, 27].includes(calculadora.alicuotaIVA) ? {21:5, 10.5:4, 27:6}[calculadora.alicuotaIVA] : 5,
            base_imp: parseFloat(formData.net_amount),
            importe: parseFloat(formData.vat_amount),
        }] : null,
        tributes_details: []
      };

      const response = await facturacionService.emitirFactura(facturaData);
      const nuevaFactura = response.data;
      showSuccess(`Factura ${nuevaFactura.numero} emitida. CAE: ${nuevaFactura.cae}`);

      // El viaje no tenía cliente: queda asociado al que se facturó
      if (viajeElegido && !viajeElegido.cliente_id) {
        try {
          await viajesService.update(viajeElegido.id, { ...viajeElegido, cliente_id: formData.cliente_id });
        } catch (err) {
          console.warn("No se pudo asociar el cliente al viaje", err);
          showWarning("La factura salió bien, pero no se pudo asociar el cliente al viaje. Editá el viaje.");
        }
      }
      
      try {
        showInfo("Descargando PDF...");
        await facturacionService.descargarFactura(nuevaFactura.id, nuevaFactura.numero);
      } catch (err) {
        console.warn("No se pudo descargar el PDF automaticamente", err);
      }

      onClose(true);
    } catch (error) {
      console.error('Error:', error);
      let msg = "Error al emitir";
      if (error.response?.data?.detail) {
        const d = error.response.data.detail;
        msg = Array.isArray(d) ? d.map(x => x.msg).join(', ') : String(d);
      }
      showError(msg);
    } finally {
      setLoading(false);
    }
  };

  const formatearFecha = (fecha) => {
    if (!fecha) return null;
    if (typeof fecha === 'string' && fecha.length === 8 && /^\d+$/.test(fecha)) return fecha;
    if (/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return fecha.replaceAll('-', '');
    const date = new Date(fecha);
    if (!isNaN(date.getTime())) {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}${month}${day}`;
    }
    return fecha;
  };

  if (!isOpen) return null;

  const inputClass = `w-full px-3 py-2 rounded border ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-300 text-gray-900'}`;
  const labelClass = `block text-sm font-medium mb-1 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className={`${darkMode ? 'bg-gray-800' : 'bg-white'} rounded-lg shadow-xl w-full max-w-5xl max-h-[95vh] overflow-y-auto m-4`}>
        <div className={`p-4 border-b ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
          <div className="flex justify-between items-center">
            <h2 className={`text-xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
              Emitir Factura ARCA
            </h2>
            <button onClick={() => onClose(false)} className="text-2xl">&times;</button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {loadingParams ? (
            <p className="text-center">Cargando parámetros...</p>
          ) : (
            <>
              {/* DATOS DEL COMPROBANTE */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Punto de Venta *</label>
                  <select name="sales_point" value={formData.sales_point} onChange={handleChange} className={inputClass} required>
                    {parametros.puntosVenta.map(p => <option key={p.codigo} value={p.codigo}>{p.descripcion}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Tipo Comprobante *</label>
                  <select name="voucher_type" value={formData.voucher_type} onChange={handleChange} className={inputClass} required>
                    {parametros.tiposComprobante.map(t => <option key={t.codigo} value={t.codigo}>{t.descripcion}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Concepto *</label>
                  <select name="concept" value={formData.concept} onChange={handleChange} className={inputClass} required>
                    {parametros.tiposConcepto.map(c => <option key={c.codigo} value={c.codigo}>{c.descripcion}</option>)}
                  </select>
                </div>
              </div>

              {/* VIAJE Y CLIENTE */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass} htmlFor="factura-viaje">Viaje a facturar</label>
                  <select id="factura-viaje" value={formData.viaje_id || ''} onChange={elegirViaje} className={inputClass}>
                    <option value="">Sin viaje asociado</option>
                    {viajes.map(v => (
                      <option key={v.id} value={v.id}>
                        {v.codigo || `#${v.id}`} · {v.origen} → {v.destino} · {fecha(v.fecha_salida)} · {estadoViaje(v)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="factura-cliente">Cliente</label>
                  <select id="factura-cliente" value={formData.cliente_id || ''} disabled={clienteFijado}
                    onChange={e => aplicarCliente(clientes.find(c => c.id === Number(e.target.value)))} className={inputClass}>
                    <option value="">{formData.viaje_id ? 'Elegí un cliente' : 'Otro receptor (cargar a mano)'}</option>
                    {clientes.filter(c => c.activo || c.id === formData.cliente_id).map(c => (
                      <option key={c.id} value={c.id}>{c.razon_social} ({c.cuit})</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* DATOS DEL CLIENTE */}
              <div className={`p-4 rounded ${darkMode ? 'bg-gray-700' : 'bg-gray-50'}`}>
                <h3 className="text-md font-semibold mb-3">Datos del Cliente</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className={labelClass}>Razón Social *</label>
                    <input type="text" name="receptor_razon_social" value={formData.receptor_razon_social} onChange={handleChange} readOnly={!!formData.cliente_id} className={inputClass} required />
                  </div>
                  <div>
                    <label className={labelClass}>Domicilio *</label>
                    <input type="text" name="receptor_domicilio" value={formData.receptor_domicilio} onChange={handleChange} readOnly={!!formData.cliente_id} className={inputClass} required />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className={labelClass}>Condición IVA *</label>
                    <select name="condicion_iva_receptor_id" value={formData.condicion_iva_receptor_id} onChange={handleChange} disabled={!!formData.cliente_id} className={inputClass} required>
                      {parametros.condicionesIVA.length > 0 
                        ? parametros.condicionesIVA.map(c => <option key={c.codigo} value={c.codigo}>{c.descripcion}</option>)
                        : Object.entries(CONDICIONES_IVA).map(([v, t]) => <option key={v} value={v}>{t}</option>)
                      }
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Tipo Documento *</label>
                    <select name="doc_type" value={formData.doc_type} onChange={handleChange} disabled={!!formData.cliente_id} className={inputClass} required>
                      {parametros.tiposDocumento.map(t => <option key={t.codigo} value={t.codigo}>{t.descripcion}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Número Documento *</label>
                    <input type="text" name="doc_number" value={formData.doc_number} onChange={handleChange} readOnly={!!formData.cliente_id} className={inputClass} placeholder="Sin guiones" required />
                  </div>
                </div>
              </div>

              {/* CALCULADORA DE ÍTEMS */}
              <div className={`p-4 rounded border-2 border-blue-500 ${darkMode ? 'bg-blue-900/20' : 'bg-blue-50'}`}>
                <h3 className="text-md font-bold mb-3 text-blue-600">Detalle de Facturación</h3>
                
                <div className="mb-4">
                    <label className={labelClass}>Descripción del Servicio/Producto</label>
                    <input 
                        type="text" 
                        name="description" 
                        value={formData.description || ''} 
                        onChange={handleChange}
                        className={inputClass}
                        placeholder="Ej: Flete Rosario - Córdoba (Carta de Porte 1234)"
                    />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className={labelClass}>Cantidad *</label>
                    <input type="number" name="cantidad" value={calculadora.cantidad} onChange={handleCalculadoraChange} min="0.01" step="0.01" className={inputClass} required />
                  </div>
                  <div>
                    <label className={labelClass}>Unidad</label>
                    <input type="text" name="unidad" value={calculadora.unidad} onChange={handleUnitChange} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Precio Unitario (Neto) *</label>
                    <div className="relative">
                      <span className="absolute left-3 top-2 text-gray-500">$</span>
                      <input type="number" name="precioUnitario" value={calculadora.precioUnitario} onChange={handleCalculadoraChange} className={`${inputClass} pl-8`} step="0.01" required />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Alícuota IVA</label>
                    <select name="alicuotaIVA" value={calculadora.alicuotaIVA} onChange={handleCalculadoraChange} className={inputClass}>
                      <option value={21}>21%</option>
                      <option value={10.5}>10.5%</option>
                      <option value={27}>27%</option>
                      <option value={0}>0% (Exento)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* TOTALES */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-right">
                <div className="p-2">
                  <label className="text-xs text-gray-500 uppercase">Neto Gravado</label>
                  <div className="text-xl font-mono">{formData.net_amount.toFixed(2)}</div>
                </div>
                <div className="p-2">
                  <label className="text-xs text-gray-500 uppercase">IVA</label>
                  <div className="text-xl font-mono">{formData.vat_amount.toFixed(2)}</div>
                </div>
                <div className={`p-2 rounded ${darkMode ? 'bg-green-900' : 'bg-green-100'}`}>
                  <label className="text-xs font-bold uppercase text-green-700">Total a Pagar</label>
                  <div className="text-2xl font-bold text-green-700">$ {formData.total_amount.toFixed(2)}</div>
                </div>
              </div>

              {/* FECHAS */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t pt-4 border-gray-200">
                <div>
                  <label className={labelClass}>Inicio Servicio</label>
                  <input type="date" name="service_start_date" value={formData.service_start_date} onChange={handleChange} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Fin Servicio</label>
                  <input type="date" name="service_end_date" value={formData.service_end_date} onChange={handleChange} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass} htmlFor="factura-plazo">Plazo de pago</label>
                  <div className="flex gap-2">
                    <select id="factura-plazo" className={inputClass}
                      value={PLAZOS.includes(diasHasta(formData.payment_due_date)) ? diasHasta(formData.payment_due_date) : 'otro'}
                      onChange={e => e.target.value !== 'otro' && setFormData(prev => ({ ...prev, payment_due_date: fechaEnDias(Number(e.target.value)) }))}>
                      {PLAZOS.map(d => <option key={d} value={d}>{d ? `${d} días` : 'Contado'}</option>)}
                      <option value="otro">Otra fecha</option>
                    </select>
                    <input type="date" aria-label="Vencimiento del pago" name="payment_due_date" min={fechaEnDias(0)} value={formData.payment_due_date} onChange={handleChange} className={inputClass} required />
                  </div>
                </div>
              </div>

              {/* Botones */}
              <div className="flex justify-end gap-4 pt-4 border-t border-gray-200">
                <button type="button" onClick={() => onClose(false)} className={`px-6 py-2 rounded ${darkMode ? 'bg-gray-700' : 'bg-gray-200'} hover:opacity-80`}>Cancelar</button>
                <button type="submit" disabled={loading} className="px-6 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-400">
                  {loading ? 'Procesando...' : 'Emitir Factura'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}