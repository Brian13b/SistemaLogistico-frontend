export const MAXIMO_PDF = 5 * 1024 * 1024;

// El PDF viaja como texto dentro del pedido
export const leerPdf = (archivo) =>
  new Promise((resolve, reject) => {
    if (archivo.size > MAXIMO_PDF) return reject(new Error('El PDF no puede superar los 5 MB'));
    const lector = new FileReader();
    lector.onload = () => resolve({ archivo_nombre: archivo.name, archivo_base64: String(lector.result).split(',')[1] });
    lector.onerror = () => reject(new Error('No se pudo leer el archivo'));
    lector.readAsDataURL(archivo);
  });

export const mensajeDeError = (error, porDefecto) => {
  const d = error.response?.data?.detail;
  if (Array.isArray(d)) return d.map((x) => `${x.loc?.at(-1)}: ${x.msg}`).join(', ');
  return d || error.message || porDefecto;
};
