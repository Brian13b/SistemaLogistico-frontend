import { useState, useEffect, useMemo } from 'react';
import DataTable from '../../components/common/DataTable';
import { viajesService } from '../../services/ViajesService';
import { conductoresService } from '../../services/ConductoresService';
import { vehiculosService } from '../../services/VehiculosService';
import ViajeModal from '../../features/viajes/ViajesModal';
import { FaPlus, FaEdit, FaEye, FaFile, FaSearch, FaTimes, FaFilter } from 'react-icons/fa';
import ViajeNuevoModal from '../../features/viajes/ViajeNuevoModal';
import ViajesDocumentosModal from '../../features/viajes/DocumentoViajesModal';
import { useTableControls } from '../../hooks/useTableControls';
import { Pagination } from '../../components/common/Paginacion';
import { AdvancedFilters } from '../../components/common/FiltrosAvanzados';
import { clientesService } from '../../services/ClientesService';
import Estado, { colorEstado } from '../../components/common/Estado';
import { SkeletonTabla } from '../../components/common/Skeleton';
import { useNotification } from '../../context/NotificationContext';
import { fecha, estadoViaje, ESTADOS_VIAJE } from '../../utils/formato';
import { useTheme } from '../../context/ThemeContext';

function Viajes() {
  const { darkMode } = useTheme();
  const [viajes, setViajes] = useState([]);
  const [conductores, setConductores] = useState([]);
  const [vehiculos, setVehiculos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const { showSuccess, showError } = useNotification();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [documentosModalOpen, setDocumentosModalOpen] = useState(false);
  const [selectedViajeId, setSelectedViajeId] = useState(null);
  const [selectedViajeInfo, setSelectedViajeInfo] = useState('');

  const {
    searchTerm,
    setSearchTerm,
    filters,
    setFilters,
    paginaActual,
    setPaginaActual,
    showAdvancedFilters,
    setShowAdvancedFilters,
    resetFilters,
    filteredData,
    paginateData
  } = useTableControls({
    origen: '',
    destino: '',
    conductor: '',
    vehiculo: '',
    estado: ''
  }, 5);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [viajesRes, conductoresRes, vehiculosRes] = await Promise.all([
        viajesService.getAll(),
        conductoresService.getAll(),
        vehiculosService.getAll()
      ]);
      
      // Los conductores no tienen permiso para ver clientes: la lista sigue sin ese dato
      clientesService.getAll().then(({ data }) => setClientes(data)).catch(() => {});
      setViajes(viajesRes.data);
      setConductores(conductoresRes.data);
      setVehiculos(vehiculosRes.data);
      setError(null);
    } catch (err) {
      setError("Error al cargar los datos");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filterConfig = [
    { name: 'origen', label: 'Origen' },
    { name: 'destino', label: 'Destino' },
    { name: 'conductor', label: 'Conductor' },
    { name: 'vehiculo', label: 'Vehículo' },
    { name: 'estado', label: 'Estado' }
  ];

  const viajesData = useMemo(() => {
    const getConductorInfo = (conductorId) => {
      if (!conductorId) return null;
      return conductores.find(c => c.id === conductorId);
    };

    const getVehiculoInfo = (vehiculoId) => {
      if (!vehiculoId) return null;
      return vehiculos.find(v => v.id === vehiculoId);
    };

    return viajes.map(viaje => {
      const conductor = getConductorInfo(viaje.conductor_id);
      const vehiculo = getVehiculoInfo(viaje.vehiculo_id);

      const cliente = clientes.find(c => c.id === viaje.cliente_id);

      return {
        id: viaje.id,
        codigo: viaje.codigo || `VJ-${String(viaje.id).padStart(4, '0')}`,
        origen: viaje.origen,
        destino: viaje.destino,
        cliente: cliente?.razon_social || '',
        fechaInicio: fecha(viaje.fecha_salida),
        fechaFin: fecha(viaje.fecha_llegada),
        conductor: conductor ? `${conductor.nombre} ${conductor.apellido}` : 'Sin asignar',
        vehiculo: vehiculo ? vehiculo.patente : 'Sin asignar',
        estado: estadoViaje(viaje),
        guardado: ESTADOS_VIAJE.find(e => e.toLowerCase() === viaje.estado?.toLowerCase()) || viaje.estado,
        acciones: (
          <div className="flex items-center space-x-2">
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setSelectedViajeId(viaje.id);
                setSelectedViajeInfo(`Viaje ${viaje.origen} - ${viaje.destino}`);
                setEditModalOpen(true);
              }} 
              className={`p-1 rounded ${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-200'}`}
              title="Editar"
            >
              <FaEdit size={16} className={darkMode ? 'text-yellow-500' : 'text-blue-600'} />
            </button>
            <button 
              onClick={() => {
                setSelectedViajeId(viaje.id);
                setSelectedViajeInfo(`Viaje ${viaje.origen} - ${viaje.destino}`);
                setViewModalOpen(true);
              }} 
              className={`p-1 rounded ${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-200'}`}
              title="Ver detalles"
            >
              <FaEye size={16} className={darkMode ? 'text-yellow-500' : 'text-blue-600'} />
            </button>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setSelectedViajeId(viaje.id);
                setSelectedViajeInfo(`Viaje ${viaje.origen} - ${viaje.destino}`);
                setDocumentosModalOpen(true);
              }} 
              className={`p-1 rounded ${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-200'}`}
              title="Gestionar Documentos"
            >
              <FaFile size={16} className={darkMode ? 'text-yellow-500' : 'text-blue-600'} />
            </button>
          </div>
        )
      };
    }).sort((a, b) => b.id - a.id);
  }, [viajes, conductores, vehiculos, clientes, darkMode]);

  const filteredViajes = filteredData(viajesData);
  const { paginatedData: currentViajes, totalPaginas, totalItems } = paginateData(filteredViajes);

  const handleNewViajeClick = () => {
    setSelectedViajeId(null);
    setEditModalOpen(true);
  };

  const cambiarEstado = async (id, estado) => {
    try {
      const { data } = await viajesService.cambiarEstado(id, estado);
      setViajes(prev => prev.map(v => (v.id === id ? data : v)));
      showSuccess(`Viaje marcado como ${estado}`);
    } catch (err) {
      showError(err.response?.data?.detail || 'No se pudo cambiar el estado');
    }
  };

  const handleFilterChange = (name, value) => {
    setFilters(prev => ({ ...prev, [name]: value }));
    setPaginaActual(1);
  };

  const handleApplyFilters = () => {
    setShowAdvancedFilters(false);
  };

  return (
    <div>
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Gestión de Viajes</h1>
        </div>
        <button 
          className={`px-4 py-2 rounded flex items-center gap-2 ${
            darkMode ? 'bg-yellow-500 text-gray-900' : 'bg-blue-600 text-white'
          }`} 
          onClick={handleNewViajeClick}
        >
          <FaPlus /> Nuevo Viaje
        </button>
      </div>
      
      {/* Filtros */}
      <div className={`mb-6 p-4 rounded-lg ${darkMode ? 'bg-gray-800' : 'bg-white'} shadow-md`}>
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div className={`relative flex-grow max-w-md ${darkMode ? 'text-white' : 'text-gray-700'}`}>
            <FaSearch className={`absolute left-3 top-3 ${darkMode ? 'text-white' : 'text-gray-500'}`} />
            <input
              type="text"
              placeholder="Buscar viajes..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPaginaActual(1);
              }}
              className={`w-full pl-10 pr-4 py-2 rounded-lg ${darkMode ? 'bg-gray-700 text-white' : 'bg-gray-100 text-gray-800'}`}
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-3"
              >
                <FaTimes />
              </button>
            )}
          </div>
          
          {/* Botón para mostrar/ocultar filtros avanzados */}
          <div className="relative sm:ml-4">
            <button 
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className={`px-4 py-2 rounded flex items-center gap-2 ${
                darkMode ? 'bg-gray-700 hover:bg-gray-600' : 'bg-gray-200 hover:bg-gray-300'
              } ${
                Object.values(filters).some(filter => filter !== '') ? 
                  (darkMode ? 'bg-yellow-500 text-gray-900' : 'bg-blue-100 text-blue-800') : ''
              }`}
            >
              <FaFilter />
              Filtros avanzados
            </button>
            
            <AdvancedFilters 
              filters={filters}
              onFilterChange={handleFilterChange}
              onReset={resetFilters}
              onApply={handleApplyFilters}
              onClose={() => setShowAdvancedFilters(false)}
              show={showAdvancedFilters}
              darkMode={darkMode}
              filterConfig={filterConfig}
            />
          </div>
        </div>
      </div>
      
      <div className="flex flex-wrap gap-2 mb-4">
        {['', 'Programado', 'Atrasado', 'En Progreso', 'Completado', 'Cancelado'].map(estado => {
          const cantidad = estado ? viajesData.filter(v => v.estado === estado).length : viajesData.length;
          const activo = filters.estado === estado;
          return (
            <button key={estado || 'todos'} type="button" onClick={() => handleFilterChange('estado', estado)}
              className={`flex items-center gap-2 rounded-full px-3 py-1 text-sm border-2 ${activo ? 'border-blue-600 dark:border-yellow-500' : 'border-transparent'} ${darkMode ? 'bg-gray-800' : 'bg-white'} shadow-sm`}>
              {estado ? <Estado valor={estado} /> : 'Todos'}
              <span className="font-semibold">{cantidad}</span>
            </button>
          );
        })}
      </div>

      {/* Tabla de datos */}
      <div className={`rounded-lg ${darkMode ? 'bg-gray-800' : 'bg-white'} overflow-hidden mb-6 shadow-md`}>
        {loading ? (
          <SkeletonTabla />
        ) : error ? (
          <div className="p-4 text-red-500">
            <p>{error}</p>
          </div>
        ) : (
          <>
            <DataTable 
              darkMode={darkMode}
              columns={[
                { header: 'Código', accessor: 'codigo' },
                { header: 'Recorrido', accessor: 'origen', cell: (_, v) => (
                  <div className="whitespace-normal">
                    <p className="font-medium">{v.origen} → {v.destino}</p>
                    {v.cliente && <p className="text-xs text-gray-500">{v.cliente}</p>}
                  </div>
                ) },
                { header: 'Salida / Llegada', accessor: 'fechaInicio', cell: (_, v) => (
                  <div><p>{v.fechaInicio}</p><p className="text-xs text-gray-500">{v.fechaFin}</p></div>
                ) },
                { header: 'Asignado', accessor: 'conductor', cell: (_, v) => (
                  <div><p>{v.conductor}</p><p className="text-xs text-gray-500">{v.vehiculo}</p></div>
                ) },
                { header: 'Estado', accessor: 'estado', cell: (estado, v) => (
                  <select
                    aria-label={`Estado de ${v.codigo}`}
                    value={v.guardado}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => cambiarEstado(v.id, e.target.value)}
                    className={`cursor-pointer rounded-full border-0 px-2.5 py-1 text-xs font-medium ${colorEstado(estado)}`}
                  >
                    {ESTADOS_VIAJE.map(e => (
                      <option key={e} value={e} className="bg-white text-gray-900">
                        {e === v.guardado && estado === 'Atrasado' ? 'Atrasado' : e}
                      </option>
                    ))}
                  </select>
                ) },
                { header: 'Acciones', accessor: 'acciones' }
              ]}
              data={currentViajes}
              onRowClick={(viaje) => {
                setSelectedViajeId(viaje.id);
                setSelectedViajeInfo(`Viaje ${viaje.origen} - ${viaje.destino}`);
                setViewModalOpen(true);
              }}
            />
            
            <Pagination 
              paginaActual={paginaActual}
              totalPaginas={totalPaginas}
              onPageChange={setPaginaActual}
              darkMode={darkMode}
              currentItems={currentViajes}
              totalItems={totalItems}
            />
          </>
        )}
      </div>

      {/* Modales */}
      <ViajeModal 
        isOpen={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        viajeId={selectedViajeId}
        darkMode={darkMode}
      />

      <ViajeNuevoModal 
        isOpen={editModalOpen}
        onClose={() => {
          setEditModalOpen(false);
          fetchData();
        }}
        viajeId={selectedViajeId}
        darkMode={darkMode}
      />

      <ViajesDocumentosModal 
        isOpen={documentosModalOpen}
        onClose={() => {
          setDocumentosModalOpen(false);
          fetchData();
        }}
        viajeId={selectedViajeId}
        viajeInfo={selectedViajeInfo}
        darkMode={darkMode}
      />
    </div>
  );
}

export default Viajes;