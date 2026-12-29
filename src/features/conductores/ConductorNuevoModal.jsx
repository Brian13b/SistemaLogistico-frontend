import React, { useState, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { conductoresService } from '../../services/ConductoresService'; 
import { createConductor, updateConductor } from '../../store/conductoresSlice';
import Modal from '../../components/Modal'; 
import { useNotification } from '../../context/NotificationContext';

// La foto se guarda dentro de la base: se achica antes de enviarla para que no pese megas
const achicarImagen = (archivo, lado = 400) => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
        const escala = Math.min(1, lado / Math.max(img.width, img.height));
        const lienzo = document.createElement('canvas');
        lienzo.width = Math.round(img.width * escala);
        lienzo.height = Math.round(img.height * escala);
        lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
        URL.revokeObjectURL(url);
        resolve(lienzo.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = reject;
    img.src = url;
});

function ConductorNuevoModal({ isOpen, onClose, conductorId, darkMode }) {
    const dispatch = useDispatch();
    const { showSuccess, showError, showWarning } = useNotification();
    const [conductor, setConductorData] = useState({
        codigo: '',
        nombre: '',
        apellido: '',
        dni: '',
        foto: '',
        numero_contacto: '',
        email_contacto: '',
        direccion: '',
        estado: 'Activo',
        fecha_nacimeinto: ''
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);

    useEffect(() => {
        if (!isOpen) {
            setConductorData({
                codigo: '',
                nombre: '',
                apellido: '',
                dni: '',
                foto: '',
                numero_contacto: '',
                email_contacto: '',
                direccion: '',
                estado: 'Activo',
                fecha_nacimeinto: ''
            });
            setImagePreview(null);
            setError(null);
            return;
        }
        
        if (isOpen && conductorId) {
            const fetchConductorData = async () => {
                try {
                    setLoading(true);
                    const response = await conductoresService.getById(conductorId);
                    const conductorData = response.data;
                    
                    setConductorData({
                        ...conductorData,
                        codigo: conductorData.codigo || `C-${String(conductorId).padStart(3, '0')}`,
                        fecha_nacimiento: conductorData.fecha_nacimiento || ''
                    });
                    
                    setImagePreview(conductorData.foto || null);
                    setError(null);
                    showSuccess("Datos del conductor cargados correctamente");
                } catch (err) {
                    setError("Error al cargar los datos del conductor.");
                    showError("Error al cargar los datos del conductor");
                } finally {
                    setLoading(false);
                }
            };

            fetchConductorData();
        }
    }, [isOpen, conductorId]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setConductorData(prevData => ({
            ...prevData,
            [name]: value,
        }));
    };

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            achicarImagen(file)
                .then((foto) => {
                    setConductorData(prevData => ({ ...prevData, foto }));
                    setImagePreview(foto);
                })
                .catch(() => showError("No se pudo leer la imagen"));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const dataToSend = { ...conductor };

        if (!dataToSend.codigo) dataToSend.codigo = null;
        if (!dataToSend.fecha_nacimiento) dataToSend.fecha_nacimiento = null;
        if (!dataToSend.numero_contacto) dataToSend.numero_contacto = null;
        if (!dataToSend.email_contacto) dataToSend.email_contacto = null;
        if (!dataToSend.foto) dataToSend.foto = null;

        try {
            setLoading(true);
            if (conductorId) {
                await dispatch(updateConductor({ id: conductorId, conductorData: dataToSend })).unwrap();
                showSuccess("Conductor actualizado correctamente");
            } else {
                await dispatch(createConductor(dataToSend)).unwrap();
                showSuccess("Conductor creado correctamente");
            }
            onClose();
        } catch (err) {
            console.error("Error en submit:", err.response?.data);
            const errorMessage = err.response?.data?.detail 
                ? JSON.stringify(err.response.data.detail) 
                : (err.response?.data?.message || "Error al guardar el conductor");
            setError(errorMessage);
            showError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal 
            isOpen={isOpen} 
            onClose={() => onClose()} 
            title={conductorId ? "Editar Conductor" : "Nuevo Conductor"} 
            darkMode={darkMode}
        >
            {loading && conductorId ? (
                <div className="flex justify-center items-center p-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-500"></div>
                    <p className="ml-2">Cargando datos...</p>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && (
                        <div className={`p-3 rounded-md ${darkMode ? 'bg-red-900 text-red-100' : 'bg-red-100 text-red-800'}`}>
                            {error}
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium mb-1" htmlFor="codigo">
                                Código
                            </label>
                            <input
                                id="codigo"
                                name="codigo"
                                type="text"
                                value={conductor.codigo}
                                onChange={handleChange}
                                className={`w-full p-2 rounded border ${
                                    darkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-300'
                                }`}
                            />
                        </div>
                        
                        <div>
                            <label className="block text-sm font-medium mb-1" htmlFor="estado">
                                Estado
                            </label>
                            <select
                                id="estado"
                                name="estado"
                                value={conductor.estado}
                                onChange={handleChange}
                                className={`w-full p-2 rounded border ${
                                    darkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-300'
                                }`}
                            >
                                <option value="Activo">Activo</option>
                                <option value="Inactivo">Inactivo</option>
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium mb-1" htmlFor="nombre">
                                Nombre
                            </label>
                            <input
                                id="nombre"
                                name="nombre"
                                type="text"
                                value={conductor.nombre}
                                onChange={handleChange}
                                required
                                className={`w-full p-2 rounded border ${
                                    darkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-300'
                                }`}
                            />
                        </div>
                        
                        <div>
                            <label className="block text-sm font-medium mb-1" htmlFor="apellido">
                                Apellido
                            </label>
                            <input
                                id="apellido"
                                name="apellido"
                                type="text"
                                value={conductor.apellido}
                                onChange={handleChange}
                                required
                                className={`w-full p-2 rounded border ${
                                    darkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-300'
                                }`}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium mb-1" htmlFor="fecha_nacimiento">Fecha Nacimiento</label>
                            <input
                                type="date"
                                name="fecha_nacimiento"
                                value={conductor.fecha_nacimiento}
                                onChange={handleChange}
                                className={`w-full p-2 rounded border ${darkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-300'}`}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1" htmlFor="dni">
                                DNI
                            </label>
                            <input
                                id="dni"
                                name="dni"
                                type="text"
                                value={conductor.dni}
                                onChange={handleChange}
                                required
                                className={`w-full p-2 rounded border ${
                                    darkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-300'
                                }`}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium mb-1" htmlFor="numero_contacto">
                                Número de Contacto
                            </label>
                            <input
                                id="numero_contacto"
                                name="numero_contacto"
                                type="tel"
                                value={conductor.numero_contacto}
                                onChange={handleChange}
                                required
                                className={`w-full p-2 rounded border ${
                                    darkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-300'
                                }`}
                            />
                        </div>
                        
                        <div>
                            <label className="block text-sm font-medium mb-1" htmlFor="email_contacto">
                                Email de Contacto
                            </label>
                            <input
                                id="email_contacto"
                                name="email_contacto"
                                type="email"
                                value={conductor.email_contacto}
                                onChange={handleChange}
                                required
                                className={`w-full p-2 rounded border ${
                                    darkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-300'
                                }`}
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1" htmlFor="direccion">
                            Dirección
                        </label>
                        <input
                            id="direccion"
                            name="direccion"
                            type="text"
                            value={conductor.direccion}
                            onChange={handleChange}
                            required
                            className={`w-full p-2 rounded border ${
                                darkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-300'
                            }`}
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1" htmlFor="foto">
                            Foto
                        </label>
                        <input
                            id="foto"
                            name="foto"
                            type="file"
                            accept="image/*"
                            onChange={handleImageChange}
                            className={`w-full p-2 rounded border ${
                                darkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-300'
                            }`}
                        />
                        {imagePreview && (
                            <div className="mt-2">
                                <img 
                                    src={imagePreview} 
                                    alt="Preview" 
                                    className="w-20 h-20 object-cover rounded"
                                />
                            </div>
                        )}
                    </div>

                    <div className="flex justify-end space-x-2 pt-4">
                        <button
                            type="button"
                            onClick={() => onClose()}
                            className={`px-4 py-2 rounded ${
                                darkMode 
                                    ? 'bg-gray-600 hover:bg-gray-700 text-white' 
                                    : 'bg-gray-300 hover:bg-gray-400 text-gray-800'
                            }`}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className={`px-4 py-2 rounded ${
                                loading
                                    ? 'bg-gray-400 cursor-not-allowed'
                                    : darkMode
                                        ? 'bg-blue-600 hover:bg-blue-700 text-white'
                                        : 'bg-blue-500 hover:bg-blue-600 text-white'
                            }`}
                        >
                            {loading ? 'Guardando...' : (conductorId ? 'Actualizar' : 'Guardar')}
                        </button>
                    </div>
                </form>
            )}
        </Modal>
    );
}

export default ConductorNuevoModal;