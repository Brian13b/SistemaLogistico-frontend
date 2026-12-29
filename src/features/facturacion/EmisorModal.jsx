import { useEffect, useState } from 'react';
import Modal from '../../components/Modal';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { facturacionService } from '../../services/FacturacionService';

const VACIO = { razon_social: '', domicilio: '', ingresos_brutos: '', inicio_actividades: '' };

export default function EmisorModal({ onClose }) {
  const { darkMode } = useTheme();
  const { showSuccess, showError } = useNotification();
  const [datos, setDatos] = useState(VACIO);
  const [ocupado, setOcupado] = useState(true);

  useEffect(() => {
    facturacionService.obtenerEmisor()
      .then(({ data }) => {
        if (data) {
          // El servidor guarda dd/mm/aaaa y el campo de fecha usa aaaa-mm-dd
          setDatos({ ...data, inicio_actividades: data.inicio_actividades.split('/').reverse().join('-') });
        }
        setOcupado(false);
      })
      .catch(() => showError('No se pudieron leer los datos de la empresa'));
  }, []);

  const cambiar = (e) => setDatos((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const guardar = async (e) => {
    e.preventDefault();
    setOcupado(true);
    try {
      await facturacionService.guardarEmisor({ ...datos, inicio_actividades: datos.inicio_actividades.split('-').reverse().join('/') });
      showSuccess('Datos de la empresa guardados');
      onClose();
    } catch (error) {
      const d = error.response?.data?.detail;
      showError(Array.isArray(d) ? d.map((x) => x.msg).join(', ') : d || 'No se pudieron guardar los datos');
      setOcupado(false);
    }
  };

  const campo = (name, texto, type = 'text') => (
    <label className="block text-sm font-medium">
      {texto}
      <input type={type} name={name} value={datos[name]} onChange={cambiar} required
        className={`w-full mt-1 p-2 rounded border ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-300 text-gray-900'}`} />
    </label>
  );

  return (
    <Modal isOpen onClose={onClose} title="Datos de mi empresa" darkMode={darkMode}>
      <form onSubmit={guardar} className="space-y-3">
        <p className="text-sm text-gray-500">Se imprimen en el PDF de las facturas. El CUIT se toma de la configuración de ARCA.</p>
        {campo('razon_social', 'Razón social')}
        {campo('domicilio', 'Domicilio comercial')}
        {campo('ingresos_brutos', 'Ingresos Brutos')}
        {campo('inicio_actividades', 'Inicio de actividades', 'date')}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={`px-4 py-2 rounded ${darkMode ? 'bg-gray-600' : 'bg-gray-300'}`}>Cancelar</button>
          <button type="submit" disabled={ocupado} className="px-4 py-2 rounded bg-blue-600 text-white disabled:bg-gray-400">Guardar</button>
        </div>
      </form>
    </Modal>
  );
}
