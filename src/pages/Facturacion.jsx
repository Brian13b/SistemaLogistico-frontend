import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import { useState, useEffect, useMemo } from 'react';
import FacturaFormModal from '../features/facturacion/FacturaFormModal';
import CobroModal from '../features/facturacion/CobroModal';
import EmisorModal from '../features/facturacion/EmisorModal';
import { facturacionService } from '../services/FacturacionService';
import { FaBuilding, FaFilePdf, FaPlug, FaPlus, FaSearch, FaTimes, FaTrash, FaUpload } from 'react-icons/fa';
import FacturaExternaModal from '../features/facturacion/FacturaExternaModal';
import { SkeletonTabla } from '../components/common/Skeleton';
import { pesos } from '../utils/formato';
import { leerPdf, mensajeDeError } from '../utils/archivos';
import { Pagination } from '../components/common/Paginacion';

// Fecha local en formato AAAAMMDD, igual que la que guarda el servidor
const hoyCompacto = () => {
  const f = new Date();
  return `${f.getFullYear()}${String(f.getMonth() + 1).padStart(2, '0')}${String(f.getDate()).padStart(2, '0')}`;
};

const aFecha = (c) => new Date(Number(c.slice(0, 4)), Number(c.slice(4, 6)) - 1, Number(c.slice(6, 8)));

const estadoCobro = (factura) => {
  // El cliente ya pagó: no está vencida aunque la plata (e-cheq) llegue más tarde
  if (factura.fecha_acreditacion) {
    if (factura.fecha_acreditacion <= hoyCompacto()) return { texto: 'Cobrada', clase: 'bg-green-100 text-green-800' };
    const c = factura.fecha_acreditacion;
    return { texto: `Se acredita ${c.slice(6, 8)}/${c.slice(4, 6)}/${c.slice(0, 4)}`, clase: 'bg-blue-100 text-blue-800' };
  }
  if (!factura.fecha_vto_pago) return { texto: 'Sin vencimiento', clase: 'bg-gray-100 text-gray-700' };
  const dias = Math.round((aFecha(factura.fecha_vto_pago) - aFecha(hoyCompacto())) / 86400000);
  if (dias < 0) return { texto: `Vencida hace ${-dias} d`, clase: 'bg-red-100 text-red-800', vencida: true };
  return { texto: dias === 0 ? 'Vence hoy' : `Vence en ${dias} d`, clase: 'bg-yellow-100 text-yellow-800' };
};

export default function Facturacion() {
  const { darkMode } = useTheme();
  const { showSuccess, showError, showWarning, showInfo } = useNotification();
  const [showFormModal, setShowFormModal] = useState(false);
  const [facturas, setFacturas] = useState([]);
  const [loadingFacturas, setLoadingFacturas] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [paginaActual, setPaginaActual] = useState(1);
  const itemsPorPagina = 10;
  const [soloVencidas, setSoloVencidas] = useState(false);
  const [facturaACobrar, setFacturaACobrar] = useState(null);
  const [verEmisor, setVerEmisor] = useState(false);
  const [verExterna, setVerExterna] = useState(false);

  useEffect(() => {
    cargarFacturas();
  }, []);

  const cargarFacturas = async () => {
    setLoadingFacturas(true);
    try {
      const response = await facturacionService.listarFacturas({ limit: 1000 });
      setFacturas(response.data || []);
    } catch (error) {
      console.error('Error al cargar facturas:', error);
    } finally {
      setLoadingFacturas(false);
    }
  };

  const facturasFiltradas = useMemo(() => {
    return facturas.filter(factura => {
      if (soloVencidas && !estadoCobro(factura).vencida) return false;
      if (!searchTerm) return true;
      
      const termino = searchTerm.toLowerCase();
      const numeroCompleto = `${String(factura.punto_vta).padStart(4,'0')}-${String(factura.numero).padStart(8,'0')}`;
      
      return (
        numeroCompleto.includes(termino) ||
        factura.nro_doc.includes(termino) ||
        factura.receptor_razon_social?.toLowerCase().includes(termino) ||
        (factura.cae && factura.cae.includes(termino)) ||
        factura.imp_total.toString().includes(termino)
      );
    });
  }, [facturas, searchTerm, soloVencidas]);

  const indiceUltimoItem = paginaActual * itemsPorPagina;
  const indicePrimerItem = indiceUltimoItem - itemsPorPagina;
  const currentItems = facturasFiltradas.slice(indicePrimerItem, indiceUltimoItem);
  const totalPaginas = Math.ceil(facturasFiltradas.length / itemsPorPagina);

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setPaginaActual(1); 
  };

  const handleGenerarFactura = () => {
    setShowFormModal(true);
  };

  const handleCloseModal = (facturaEmitida) => {
    setShowFormModal(false);
    if (facturaEmitida) {
      cargarFacturas(); 
    }
  };

  const anularCobro = async (factura) => {
    if (!window.confirm('¿Deshacer el cobro? También se quita el ingreso de Finanzas.')) return;
    try {
      await facturacionService.anularCobro(factura.id);
      cargarFacturas();
    } catch (error) {
      showError(error.response?.data?.detail || 'No se pudo deshacer el cobro');
    }
  };

  const adjuntar = async (factura, archivo) => {
    if (!archivo) return;
    try {
      await facturacionService.adjuntarArchivo(factura.id, await leerPdf(archivo));
      showSuccess('PDF adjuntado');
      cargarFacturas();
    } catch (error) {
      showError(mensajeDeError(error, 'No se pudo adjuntar el PDF'));
    }
  };

  const borrarExterna = async (factura) => {
    if (!window.confirm('¿Borrar esta factura cargada a mano? El viaje vuelve a quedar sin facturar.')) return;
    try {
      await facturacionService.borrarExterna(factura.id);
      cargarFacturas();
    } catch (error) {
      showError(mensajeDeError(error, 'No se pudo borrar la factura'));
    }
  };

  const handleDescargarPdf = async (factura) => {
    try {
        await facturacionService.descargarFactura(factura.id, factura.numero);
        showSuccess('Factura descargada correctamente');
    } catch (error) {
        // La respuesta llega como archivo: hay que leerla para ver el motivo
        let motivo;
        try { motivo = JSON.parse(await error.response.data.text()).detail; } catch { /* sin detalle */ }
        showError(motivo || 'Error al descargar la factura');
    }
  };

  const handleVerificarSync = async () => {
    try {
        const response = await facturacionService.obtenerUltimoComprobante(1, 1);
        const ultimoAfip = response.data.ultimo_numero;
        
        showInfo(`Sincronizado: El último comprobante en AFIP es el N° ${ultimoAfip}`);
    } catch (error) {
        showError("Error al consultar AFIP");
    }
  };

  const formatearFecha = (fecha) => {
    if (!fecha) return '';
    
    if (typeof fecha === 'string' && fecha.length === 8 && /^\d+$/.test(fecha)) {
      const anio = fecha.substring(0, 4);
      const mes = fecha.substring(4, 6);
      const dia = fecha.substring(6, 8);
      return `${dia}/${mes}/${anio}`;
    }

    const date = new Date(fecha);
    if (!isNaN(date.getTime())) {
      return date.toLocaleDateString('es-AR');
    }
    
    return fecha; 
  };

  const formatearNumeroFactura = (tipo, puntoVta, numero) => {
    return `${String(puntoVta).padStart(4, '0')}-${String(numero).padStart(8, '0')}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className={`text-3xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
            Facturación
          </h1>
          <p className={`${darkMode ? 'text-gray-300' : 'text-gray-600'} mt-1`}>
            Gestión de facturas electrónicas integradas con AFIP/ARCA
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleGenerarFactura} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${darkMode ? 'bg-yellow-500 text-gray-900' : 'bg-blue-600 text-white hover:bg-blue-700'}`}>
            <FaPlus /> Generar factura
          </button>
          <button type="button" onClick={() => setVerExterna(true)} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border ${darkMode ? 'border-gray-600 hover:bg-gray-800' : 'bg-white border-gray-300 hover:bg-gray-50'}`}>
            <FaUpload /> Cargar factura hecha por fuera
          </button>
          <button type="button" onClick={() => setVerEmisor(true)} title="Los datos que se imprimen en tus facturas" className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border ${darkMode ? 'border-gray-600 hover:bg-gray-800' : 'bg-white border-gray-300 hover:bg-gray-50'}`}>
            <FaBuilding /> Datos de mi empresa
          </button>
          <button type="button" onClick={handleVerificarSync} title="Consulta el último comprobante en ARCA" className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border ${darkMode ? 'border-gray-600 hover:bg-gray-800' : 'bg-white border-gray-300 hover:bg-gray-50'}`}>
            <FaPlug /> Probar ARCA
          </button>
        </div>
      </div>

      <div className={`p-4 sm:p-6 rounded-lg shadow-sm ${darkMode ? 'bg-gray-800' : 'bg-white'}`}>
        {/* Historial de facturas */}
        <div>
          <div className="flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
            <h2 className={`text-xl font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
              Historial de Facturas
            </h2>
            <div className={`relative w-full md:w-80 ${darkMode ? 'text-white' : 'text-gray-700'}`}>
                <FaSearch className={`absolute left-3 top-3 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`} />
                <input
                    type="text"
                    placeholder="Buscar por número, cliente, CUIT o importe..."
                    value={searchTerm}
                    onChange={handleSearchChange}
                    className={`w-full pl-10 pr-10 py-2 rounded-lg border focus:ring-2 focus:ring-blue-500 outline-none transition-all ${
                        darkMode 
                        ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-400' 
                        : 'bg-gray-50 border-gray-300 text-gray-900'
                    }`}
                />
                {searchTerm && (
                    <button 
                        onClick={() => { setSearchTerm(''); setPaginaActual(1); }}
                        className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                    >
                        <FaTimes />
                    </button>
                )}
            </div>
          </div>

          <label className={`flex items-center gap-2 mb-3 text-sm ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
            <input type="checkbox" checked={soloVencidas} onChange={e => { setSoloVencidas(e.target.checked); setPaginaActual(1); }} />
            Solo vencidas sin cobrar ({facturas.filter(f => estadoCobro(f).vencida).length})
          </label>

          {loadingFacturas ? (
            <SkeletonTabla />
          ) : facturas.length === 0 ? (
            <div className={`p-4 rounded-lg border ${darkMode ? 'border-gray-700 bg-gray-700' : 'border-gray-200 bg-gray-50'}`}>
              <p className={`${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                No hay facturas registradas aún. Genera tu primera factura haciendo clic en "Generar Factura".
              </p>
            </div>
          ) : (
            <>
              <div className={`overflow-x-auto rounded-lg border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
                <table className="w-full">
                  <thead className={darkMode ? 'bg-gray-700' : 'bg-gray-100'}>
                    <tr>
                      <th className={`px-4 py-3 text-left text-sm font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>Número</th>
                      <th className={`px-4 py-3 text-left text-sm font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>Fecha</th>
                      <th className={`px-4 py-3 text-left text-sm font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>Cliente</th>
                      <th className={`px-4 py-3 text-left text-sm font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>Importe</th>
                      <th className={`px-4 py-3 text-left text-sm font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>Vencimiento</th>
                      <th className={`px-4 py-3 text-left text-sm font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>Cobro</th>
                      <th className={`px-4 py-3 text-left text-sm font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentItems.length > 0 ? (
                        currentItems.map((factura) => (
                        <tr
                            title={`CAE ${factura.cae}`}
                            key={factura.id}
                            className={`border-t ${darkMode ? 'border-gray-700 hover:bg-gray-700' : 'border-gray-200 hover:bg-gray-50'}`}
                        >
                            <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                            {formatearNumeroFactura(factura.tipo_cbte, factura.punto_vta, factura.numero)}
                            {factura.externa && <span className="block text-xs text-gray-500">Cargada a mano</span>}
                            </td>
                            <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                            {formatearFecha(factura.fecha_cbte)}
                            </td>
                            <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                            {factura.receptor_razon_social || factura.nro_doc}
                            </td>
                            <td className={`px-4 py-3 text-sm font-medium ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                            {pesos(factura.imp_total)}
                            </td>
                            <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                            {factura.fecha_vto_pago ? formatearFecha(factura.fecha_vto_pago) : '-'}
                            </td>
                            <td className="px-4 py-3 text-sm whitespace-nowrap">
                            <span className={`px-2 py-1 rounded text-xs ${estadoCobro(factura).clase}`}>{estadoCobro(factura).texto}</span>
                            <button onClick={() => factura.fecha_acreditacion ? anularCobro(factura) : setFacturaACobrar(factura)} className="block mt-1 text-xs text-blue-600 hover:underline">
                              {factura.fecha_acreditacion ? 'Deshacer cobro' : 'Registrar cobro'}
                            </button>
                            </td>
                            <td className="px-4 py-3 text-sm">
                            <div className="flex items-center gap-3">
                              {(!factura.externa || factura.tiene_archivo) && (
                                <button onClick={() => handleDescargarPdf(factura)} className="text-red-600 hover:text-red-800" title="Descargar PDF" aria-label="Descargar PDF">
                                  <FaFilePdf size={20} />
                                </button>
                              )}
                              {factura.externa && (
                                <label className="cursor-pointer text-blue-600 hover:text-blue-800" title={factura.tiene_archivo ? 'Reemplazar PDF' : 'Adjuntar PDF'}>
                                  <FaUpload size={18} />
                                  <input type="file" accept="application/pdf" className="hidden" onChange={(e) => adjuntar(factura, e.target.files[0])} />
                                </label>
                              )}
                              {factura.externa && !factura.fecha_acreditacion && (
                                <button onClick={() => borrarExterna(factura)} className="text-gray-500 hover:text-red-600" title="Borrar carga" aria-label="Borrar carga">
                                  <FaTrash size={16} />
                                </button>
                              )}
                            </div>
                            </td>
                        </tr>
                        ))
                    ) : (
                        <tr>
                            <td colSpan="7" className={`px-4 py-8 text-center ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                                No se encontraron facturas con esa búsqueda.
                            </td>
                        </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {facturasFiltradas.length > 0 && (
                  <Pagination 
                    paginaActual={paginaActual}
                    totalPaginas={totalPaginas}
                    onPageChange={setPaginaActual}
                    darkMode={darkMode}
                    totalItems={facturasFiltradas.length}
                    currentItems={currentItems}
                  />
              )}
            </>
          )}
        </div>

        <p className={`mt-4 text-sm ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
          <strong>Modo homologación:</strong> las facturas que emite el sistema son de prueba.
        </p>
      </div>

      {verExterna && <FacturaExternaModal onClose={(guardada) => { setVerExterna(false); if (guardada) cargarFacturas(); }} />}

      {verEmisor && <EmisorModal onClose={() => setVerEmisor(false)} />}

      {facturaACobrar && (
        <CobroModal
          factura={facturaACobrar}
          onClose={(guardado) => {
            setFacturaACobrar(null);
            if (guardado) cargarFacturas();
          }}
        />
      )}

      {/* Modal de formulario */}
      {showFormModal && (
        <FacturaFormModal
          isOpen={showFormModal}
          onClose={handleCloseModal}
        />
      )}
    </div>
  );
}