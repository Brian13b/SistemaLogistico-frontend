// Los archivos son privados: se piden a la API con la sesión, no al enlace de Drive
export async function descargarDocumento(servicio, documento) {
  try {
    const { data } = await servicio.download(documento.id);
    const url = window.URL.createObjectURL(data);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = documento.archivo_nombre || `documento-${documento.id}`;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Error al descargar el documento', error);
    alert('No se pudo descargar el documento.');
  }
}
