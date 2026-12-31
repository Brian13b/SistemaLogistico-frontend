import { FaEdit, FaFileInvoiceDollar, FaPlus, FaSearch, FaTrash } from 'react-icons/fa';
import DataTable from '../components/common/DataTable';
import { Pagination } from '../components/common/Paginacion';
import { useEffect, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import Modal from '../components/Modal';
import { clientesService, CONDICIONES_IVA } from '../services/ClientesService';
import { SkeletonTabla } from '../components/common/Skeleton';
import FacturarClienteModal from '../features/facturacion/FacturarClienteModal';
import { codigoCliente } from '../utils/formato';

const VACIO = {
  razon_social: '', nombre_comercial: '', cuit: '', condicion_iva: 1, domicilio: '',
  telefono: '', email: '', activo: true,
};

const mensajeDe = (error, porDefecto) => {
  const d = error.response?.data?.detail;
  return Array.isArray(d) ? d.map((x) => x.msg).join(', ') : d || porDefecto;
};

const POR_PAGINA = 5;

export default function Clientes() {
  const { darkMode } = useTheme();
  const { showSuccess, showError } = useNotification();
  const [clientes, setClientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [paginaActual, setPaginaActual] = useState(1);
  const [form, setForm] = useState(null); // null = modal cerrado
  const [guardando, setGuardando] = useState(false);
  const [aFacturar, setAFacturar] = useState(null);

  const cargar = async () => {
    try {
      const { data } = await clientesService.getAll();
      setClientes(data);
    } catch (error) {
      showError(mensajeDe(error, 'No se pudieron cargar los clientes'));
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const cambiar = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    const datos = { ...form, condicion_iva: Number(form.condicion_iva) };
    try {
      if (form.id) await clientesService.update(form.id, datos);
      else await clientesService.create(datos);
      showSuccess('Cliente guardado');
      setForm(null);
      cargar();
    } catch (error) {
      showError(mensajeDe(error, 'No se pudo guardar el cliente'));
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (cliente) => {
    if (!window.confirm(`¿Eliminar a ${cliente.razon_social}?`)) return;
    try {
      await clientesService.remove(cliente.id);
      showSuccess('Cliente eliminado');
      cargar();
    } catch (error) {
      showError(mensajeDe(error, 'No se pudo eliminar el cliente'));
    }
  };

  const texto = busqueda.toLowerCase();
  const visibles = clientes.filter((c) =>
    [c.razon_social, c.nombre_comercial, c.cuit, codigoCliente(c.id)].some((v) => v?.toLowerCase().includes(texto)));

  const totalPaginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA));
  const pagina = Math.min(paginaActual, totalPaginas);
  const icono = `p-1 rounded ${darkMode ? 'hover:bg-gray-700 text-yellow-500' : 'hover:bg-gray-200 text-blue-600'}`;

  const filas = visibles.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((c) => ({
    id: c.id,
    codigo: codigoCliente(c.id),
    razon_social: c.razon_social + (c.activo ? '' : ' (inactivo)'),
    cuit: c.cuit,
    condicion: CONDICIONES_IVA[c.condicion_iva],
    contacto: c.email || c.telefono || '-',
    original: c,
    acciones: (
      <div className="flex items-center space-x-2">
        <button type="button" onClick={(e) => { e.stopPropagation(); setAFacturar(c); }}
          className="flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium bg-blue-600 text-white hover:bg-blue-700">
          <FaFileInvoiceDollar /> Facturar
        </button>
        <button type="button" title="Editar" aria-label="Editar" onClick={(e) => { e.stopPropagation(); setForm(c); }} className={icono}>
          <FaEdit size={16} />
        </button>
        <button type="button" title="Eliminar" aria-label="Eliminar" onClick={(e) => { e.stopPropagation(); eliminar(c); }} className={icono}>
          <FaTrash size={16} />
        </button>
      </div>
    ),
  }));

  const input = `w-full p-2 rounded border ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-300 text-gray-900'}`;

  const campo = (name, etiqueta, extra = {}) => (
    <label className="block text-sm font-medium">
      {etiqueta}
      <input name={name} value={form[name] ?? ''} onChange={cambiar} className={`${input} mt-1`} {...extra} />
    </label>
  );

  return (
    <div>
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <h1 className="text-2xl font-bold">Gestión de Clientes</h1>
        <button type="button" onClick={() => setForm(VACIO)}
          className={`px-4 py-2 rounded flex items-center gap-2 ${darkMode ? 'bg-yellow-500 text-gray-900' : 'bg-blue-600 text-white'}`}>
          <FaPlus /> Nuevo Cliente
        </button>
      </div>

      <div className={`mb-6 p-4 rounded-lg shadow-md ${darkMode ? 'bg-gray-800' : 'bg-white'}`}>
        <div className="relative max-w-md">
          <FaSearch className={`absolute left-3 top-3 ${darkMode ? 'text-white' : 'text-gray-500'}`} />
          <input type="text" aria-label="Buscar clientes" placeholder="Buscar clientes..." value={busqueda}
            onChange={(e) => { setBusqueda(e.target.value); setPaginaActual(1); }}
            className={`w-full pl-10 pr-4 py-2 rounded-lg ${darkMode ? 'bg-gray-700 text-white' : 'bg-gray-100 text-gray-800'}`} />
        </div>
      </div>

      <div className={`rounded-lg overflow-hidden mb-6 shadow-md ${darkMode ? 'bg-gray-800' : 'bg-white'}`}>
        {cargando ? (
          <SkeletonTabla />
        ) : !filas.length ? (
          <p className="p-4 text-center">No hay clientes para mostrar.</p>
        ) : (
          <>
            <DataTable
              columns={[
                { header: 'Código', accessor: 'codigo' },
                { header: 'Razón social', accessor: 'razon_social' },
                { header: 'CUIT', accessor: 'cuit' },
                { header: 'Condición IVA', accessor: 'condicion' },
                { header: 'Contacto', accessor: 'contacto' },
                { header: 'Acciones', accessor: 'acciones' },
              ]}
              data={filas}
              onRowClick={(fila) => setForm(fila.original)}
            />
            <Pagination paginaActual={pagina} totalPaginas={totalPaginas} onPageChange={setPaginaActual}
              totalItems={visibles.length} currentItems={filas} />
          </>
        )}
      </div>

      {aFacturar && <FacturarClienteModal cliente={aFacturar} onClose={() => setAFacturar(null)} />}

      {form && (
        <Modal isOpen onClose={() => setForm(null)} title={form.id ? 'Editar cliente' : 'Nuevo cliente'} darkMode={darkMode}>
          <form onSubmit={guardar} className="space-y-3">
            {campo('razon_social', 'Razón social', { required: true })}
            {campo('nombre_comercial', 'Nombre comercial')}
            {campo('cuit', 'CUIT', { required: true, inputMode: 'numeric' })}
            <label className="block text-sm font-medium">
              Condición frente al IVA
              <select name="condicion_iva" value={form.condicion_iva} onChange={cambiar} className={`${input} mt-1`}>
                {Object.entries(CONDICIONES_IVA).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
            {campo('domicilio', 'Domicilio fiscal', { required: true })}
            {campo('telefono', 'Teléfono')}
            {campo('email', 'Email', { type: 'email' })}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="activo" checked={form.activo} onChange={cambiar} /> Activo
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setForm(null)} className={`px-4 py-2 rounded ${darkMode ? 'bg-gray-600' : 'bg-gray-300'}`}>Cancelar</button>
              <button type="submit" disabled={guardando} className="px-4 py-2 rounded bg-blue-600 text-white disabled:bg-gray-400">{guardando ? 'Guardando...' : 'Guardar'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
