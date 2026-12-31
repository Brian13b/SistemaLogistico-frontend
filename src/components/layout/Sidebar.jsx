import { FaHome, FaTruck, FaUser, FaRoute, FaClipboardList, FaMapMarkedAlt, FaFileInvoiceDollar, FaArrowUp, FaBuilding } from 'react-icons/fa';
import NavItem from './NavItems';
import PerfilMenu from './PerfilMenu';
import { useTheme } from '../../context/ThemeContext';

const GRUPOS = [
  { items: [[FaHome, 'Dashboard', 'dashboard']] },
  { titulo: 'Operación', items: [[FaRoute, 'Viajes', 'viajes'], [FaMapMarkedAlt, 'Seguimiento', 'seguimiento']] },
  { titulo: 'Flota', items: [[FaTruck, 'Vehículos', 'vehiculos'], [FaUser, 'Conductores', 'conductores']] },
  { titulo: 'Administración', items: [[FaBuilding, 'Clientes', 'clientes'], [FaFileInvoiceDollar, 'Facturación', 'facturacion'], [FaArrowUp, 'Finanzas', 'finanzas']] },
  { titulo: 'Análisis', items: [[FaClipboardList, 'Reportes', 'reportes']] },
];

function Sidebar({ isSidebarCollapsed, isSidebarOpenMobile, onSidebarCloseMobile, user, onLogout }) {
  const { darkMode } = useTheme();

  const isMobile = window.innerWidth < 768;
  const colapsado = isSidebarCollapsed && !isMobile;

  let sidebarClass = `transition-all duration-300 flex flex-col border-r z-40 fixed md:static top-0 left-0 h-full ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`;

  if (isMobile) {
    sidebarClass += ` w-48 ${isSidebarOpenMobile ? 'translate-x-0' : '-translate-x-full'} shadow-lg`;
  } else {
    sidebarClass += ` ${isSidebarCollapsed ? 'w-16' : 'w-48'}`;
  }

  return (
    <div className={sidebarClass} style={{ minWidth: isMobile ? undefined : isSidebarCollapsed ? '4rem' : '8rem' }}>
      <div className="flex flex-col h-full">
        <div className="mt-12 md:mt-0 flex-1 min-h-0 flex flex-col">
          <nav className="mt-5 px-2 overflow-y-auto">
            {GRUPOS.map(({ titulo, items }) => (
              <div key={titulo || 'inicio'} className="mb-3">
                {titulo && (colapsado
                  ? <hr className={`mx-2 mb-3 ${darkMode ? 'border-gray-700' : 'border-gray-200'}`} />
                  : <p className={`px-3 mb-1 text-xs font-semibold ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>{titulo}</p>)}
                {items.map(([Icono, text, path]) => (
                  <NavItem key={path} icon={<Icono />} text={text} path={`/logged-in/${path}`} isCollapsed={colapsado} />
                ))}
              </div>
            ))}
          </nav>
        </div>
        <div className={`p-4 border-t ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
          <PerfilMenu 
            onLogout={onLogout}
            isSidebarCollapsed={isSidebarCollapsed && !isMobile}
            user={user}
          />
        </div>
      </div>
      {isMobile && isSidebarOpenMobile && (
        <button
          onClick={onSidebarCloseMobile}
          className={`absolute top-4 right-4 z-50 p-2 rounded-full ${darkMode ? 'bg-gray-700 text-white' : 'bg-gray-100 text-gray-900'} shadow`}
        >
          X
        </button>
      )}
    </div>
  );
}

export default Sidebar;