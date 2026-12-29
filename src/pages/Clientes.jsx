import { useEffect, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import Modal from '../components/Modal';
import { clientesService, CONDICIONES_IVA } from '../services/ClientesService';

const VACIO = {
  razon_social: '', nombre_comercial: '', cuit: '', condicion_iva: 1, domicilio: '',
  telefono: '', email: '', activo: true,
};

const mensajeDe = (error, porDefecto) => {
  const d = error.response?.data?.detail;
  return Array.isArray(d) ? d.map((x) => x.msg).join(', ') : d || porDefecto;
};

export default function Clientes() {
  const { darkMode } = useTheme();
  const { showSuccess, showError } = useNotification();
  const [clientes, setClientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [form, setForm] = useState(null); // null = modal cerrado
  const [guardando, setGuardando] = useState(false);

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
    [c.razon_social, c.nombre_comercial, c.cuit].some((v) => v?.toLowerCase().includes(texto)));

  const input = `w-full p-2 rounded border ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-300 text-gray-900'}`;
  const celda = `px-4 py-3 text-sm ${darkMode ? 'text-gray-300' : 'text-gray-700'}`;

  const campo = (name, etiqueta, extra = {}) => (
    <label className="block text-sm font-medium">
      {etiqueta}
      <input name={name} value={form[name] ?? ''} onChange={cambiar} className={`${input} mt-1`} {...extra} />
    </label>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row justify-between gap-3">
        <h1 className={`text-2xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Clientes</h1>
        <div className="flex gap-2">
          <input type="search" aria-label="Buscar clientes" placeholder="Buscar por nombre o CUIT" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className={input} />
          <button onClick={() => setForm(VACIO)} className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap">Nuevo cliente</button>
        </div>
      </div>

      <div className={`overflow-x-auto rounded-lg border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
        <table className="w-full">
          <thead className={darkMode ? 'bg-gray-700' : 'bg-gray-100'}>
            <tr>
              {['Razón social', 'CUIT', 'Condición IVA', 'Contacto', 'Acciones'].map((t) => (
                <th key={t} className={`${celda} text-left font-semibold`}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibles.map((c) => (
              <tr key={c.id} className={`border-t ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
                <td className={celda}>{c.razon_social}{!c.activo && ' (inactivo)'}</td>
                <td className={celda}>{c.cuit}</td>
                <td className={celda}>{CONDICIONES_IVA[c.condicion_iva]}</td>
                <td className={celda}>{c.email || c.telefono || '-'}</td>
                <td className={celda}>
                  <button onClick={() => setForm(c)} className="text-blue-600 hover:underline mr-3">Editar</button>
                  <button onClick={() => eliminar(c)} className="text-red-600 hover:underline">Eliminar</button>
                </td>
              </tr>
            ))}
            {!visibles.length && (
              <tr><td colSpan="5" className={`${celda} text-center py-8`}>{cargando ? 'Cargando...' : 'No hay clientes para mostrar.'}</td></tr>
            )}
          </tbody>
        </table>
      </div>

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
