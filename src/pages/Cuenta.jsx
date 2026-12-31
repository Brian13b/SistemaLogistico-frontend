import { useEffect, useState } from 'react';
import { FaBuilding, FaUsersCog } from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import { cuentaService } from '../services/CuentaService';
import { facturacionService } from '../services/FacturacionService';
import EmisorModal from '../features/facturacion/EmisorModal';
import { SkeletonTabla } from '../components/common/Skeleton';
import { mensajeDeError } from '../utils/archivos';

export default function Cuenta() {
  const { user } = useAuth();
  const { darkMode } = useTheme();
  const { showSuccess, showError } = useNotification();
  const [perfil, setPerfil] = useState(null);
  const [clave, setClave] = useState({ actual: '', nueva: '', repetida: '' });
  const [emisor, setEmisor] = useState(undefined);
  const [verEmisor, setVerEmisor] = useState(false);
  const esAdmin = user.role === 'ADMINISTRADOR';

  const cargarEmisor = () => facturacionService.obtenerEmisor().then(({ data }) => setEmisor(data)).catch(() => setEmisor(null));

  useEffect(() => {
    Promise.all([cuentaService.obtenerUsuario(user.username), cuentaService.obtenerPerfil()])
      .then(([u, p]) => setPerfil({ email: u.data.email || '', nombre: p.data.nombre || '', telefono: p.data.telefono || '' }))
      .catch(() => showError('No se pudieron cargar tus datos'));
    if (esAdmin) cargarEmisor();
  }, []);

  const guardarDatos = async (e) => {
    e.preventDefault();
    try {
      await cuentaService.actualizarUsuario({ email: perfil.email });
      await cuentaService.guardarPerfil({ nombre: perfil.nombre || null, telefono: perfil.telefono || null });
      showSuccess('Datos guardados');
    } catch (error) {
      showError(mensajeDeError(error, 'No se pudieron guardar los datos'));
    }
  };

  const cambiarClave = async (e) => {
    e.preventDefault();
    if (clave.nueva !== clave.repetida) return showError('Las contraseñas nuevas no coinciden');
    try {
      await cuentaService.actualizarUsuario({ current_password: clave.actual, new_password: clave.nueva });
      setClave({ actual: '', nueva: '', repetida: '' });
      showSuccess('Contraseña actualizada');
    } catch (error) {
      showError(mensajeDeError(error, 'No se pudo cambiar la contraseña'));
    }
  };

  const tarjeta = `rounded-lg shadow-sm p-5 ${darkMode ? 'bg-gray-800' : 'bg-white'}`;
  const input = `w-full mt-1 p-2 rounded border ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-300 text-gray-900'}`;
  const primario = `px-4 py-2 rounded-lg text-sm font-medium ${darkMode ? 'bg-yellow-500 text-gray-900' : 'bg-blue-600 text-white hover:bg-blue-700'}`;
  const campo = (valores, cambiar, name, texto, extra = {}) => (
    <label className="block text-sm font-medium">
      {texto}
      <input value={valores[name]} onChange={(e) => cambiar({ ...valores, [name]: e.target.value })} className={input} {...extra} />
    </label>
  );
  const dato = (texto, valor) => (
    <div>
      <dt className="text-xs text-gray-500">{texto}</dt>
      <dd>{valor}</dd>
    </div>
  );
  const iniciales = (perfil?.nombre || user.username).split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex items-center gap-4">
        <span className={`flex h-14 w-14 items-center justify-center rounded-full text-lg font-bold ${darkMode ? 'bg-yellow-500 text-gray-900' : 'bg-blue-600 text-white'}`}>{iniciales}</span>
        <div>
          <h1 className="text-2xl font-bold">{perfil?.nombre || user.username}</h1>
          <p className="text-sm text-gray-500">@{user.username} · {esAdmin ? 'Administrador' : 'Conductor'}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={tarjeta}>
          <h2 className="font-semibold mb-3">Mis datos</h2>
          {!perfil ? <SkeletonTabla filas={3} /> : (
            <form onSubmit={guardarDatos} className="space-y-3">
              {campo(perfil, setPerfil, 'nombre', 'Nombre y apellido', { maxLength: 100 })}
              {campo(perfil, setPerfil, 'telefono', 'Teléfono', { maxLength: 30, type: 'tel' })}
              {campo(perfil, setPerfil, 'email', 'Correo electrónico', { type: 'email', required: true })}
              <button type="submit" className={primario}>Guardar</button>
            </form>
          )}
        </div>

        <div className={tarjeta}>
          <h2 className="font-semibold mb-3">Contraseña</h2>
          <form onSubmit={cambiarClave} className="space-y-3">
            {campo(clave, setClave, 'actual', 'Contraseña actual', { type: 'password', required: true, autoComplete: 'current-password' })}
            {campo(clave, setClave, 'nueva', 'Contraseña nueva', { type: 'password', required: true, minLength: 8, autoComplete: 'new-password' })}
            {campo(clave, setClave, 'repetida', 'Repetir contraseña nueva', { type: 'password', required: true, minLength: 8, autoComplete: 'new-password' })}
            <button type="submit" className={primario}>Cambiar contraseña</button>
          </form>
        </div>
      </div>

      {esAdmin && (
        <div className={tarjeta}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="font-semibold flex items-center gap-2"><FaBuilding /> Mi empresa</h2>
            <button type="button" onClick={() => setVerEmisor(true)} className={primario}>{emisor ? 'Editar' : 'Completar datos'}</button>
          </div>
          {emisor ? (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {dato('Razón social', emisor.razon_social)}
              {dato('Domicilio comercial', emisor.domicilio)}
              {dato('Ingresos Brutos', emisor.ingresos_brutos)}
              {dato('Inicio de actividades', emisor.inicio_actividades)}
            </dl>
          ) : (
            <p className="text-sm text-gray-500">{emisor === undefined ? 'Cargando...' : 'Todavía no cargaste los datos que salen en facturas, fichas y reportes.'}</p>
          )}
          <p className="mt-4 text-sm text-gray-500 flex items-center gap-2"><FaUsersCog /> Los usuarios se administran desde el menú de abajo, en "Usuarios".</p>
        </div>
      )}

      {verEmisor && <EmisorModal onClose={() => { setVerEmisor(false); cargarEmisor(); }} />}
    </div>
  );
}
