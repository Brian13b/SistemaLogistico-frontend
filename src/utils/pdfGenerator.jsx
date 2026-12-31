import { clientesService } from '../services/ClientesService';
import { nuevoDocumento, seccion, datos, tabla, guardar, MARGEN } from './pdfBase';
import { fecha, pesos, hoyISO, estadoViaje } from './formato';

const numero = (v, unidad = '') => (v || v === 0 ? `${Number(v).toLocaleString('es-AR')} ${unidad}`.trim() : '-');

const vigencia = (vencimiento) => {
  if (!vencimiento) return 'Sin vencimiento';
  return String(vencimiento).slice(0, 10) < hoyISO() ? 'VENCIDO' : 'Vigente';
};

const cargarImagen = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

async function fichaVehiculo(pdf, v, y) {
  y = seccion(pdf, 'Datos del vehículo', y);
  return datos(pdf, [
    ['Patente', v.patente], ['Estado', v.estado],
    ['Marca', v.marca], ['Modelo', v.modelo],
    ['Año', v.anio], ['Tipo', v.tipo],
    ['Tara', numero(v.tara, 'kg')], ['Carga máxima', numero(v.carga_maxima, 'kg')],
    ['Kilometraje', numero(v.kilometraje, 'km')], ['Alta', fecha(v.fecha_alta)],
  ], y);
}

async function fichaConductor(pdf, c, y) {
  y = seccion(pdf, 'Datos personales', y);
  const foto = c.foto ? await cargarImagen(c.foto) : null;
  if (foto) pdf.addImage(foto, 'JPEG', pdf.internal.pageSize.getWidth() - MARGEN - 30, y + 1, 30, 30);
  return datos(pdf, [
    ['Nombre', `${c.nombre} ${c.apellido}`], ['DNI', c.dni],
    ['Estado', c.estado], ['Nacimiento', fecha(c.fecha_nacimiento)],
    ['Teléfono', c.numero_contacto || '-'], ['Email', c.email_contacto || '-'],
    ['Dirección', c.direccion || '-'], ['', ''],
  ], y, foto ? MARGEN + 34 : MARGEN);
}

async function fichaViaje(pdf, v, y, { conductor, vehiculo }) {
  let cliente = null;
  if (v.cliente_id) {
    try {
      cliente = (await clientesService.getAll()).data.find((c) => c.id === v.cliente_id);
    } catch {
      // Sin permiso para ver clientes: la ficha sale sin esa sección
    }
  }
  y = seccion(pdf, 'Recorrido', y);
  y = datos(pdf, [
    ['Origen', v.origen], ['Destino', v.destino],
    ['Fecha de salida', fecha(v.fecha_salida)], ['Fecha de llegada', fecha(v.fecha_llegada)],
  ], y);
  y = seccion(pdf, 'Carga', y);
  y = datos(pdf, [
    ['Producto', v.producto], ['Peso', numero(v.peso, v.unidad_medida || 'Tn')],
    ['Precio acordado', pesos(v.precio)], ['', ''],
  ], y);
  if (cliente) {
    y = seccion(pdf, 'Cliente', y);
    y = datos(pdf, [
      ['Razón social', cliente.razon_social], ['CUIT', cliente.cuit],
      ['Domicilio', cliente.domicilio], ['Teléfono', cliente.telefono || '-'],
    ], y);
  }
  if (conductor || vehiculo) {
    y = seccion(pdf, 'Asignación', y);
    y = datos(pdf, [
      ['Conductor', conductor ? `${conductor.nombre} ${conductor.apellido}` : '-'], ['DNI', conductor?.dni || '-'],
      ['Vehículo', vehiculo ? `${vehiculo.marca} ${vehiculo.modelo}` : '-'], ['Patente', vehiculo?.patente || '-'],
    ], y);
  }
  return y;
}

const FICHAS = {
  vehiculo: ['Ficha de vehículo', fichaVehiculo, (d) => d.patente],
  conductor: ['Ficha de conductor', fichaConductor, (d) => `${d.apellido}_${d.nombre}`],
  viaje: ['Orden de viaje', fichaViaje, (d) => d.codigo || d.id],
};

export const generateFichaPDF = async (type, data, documentos = [], extras = {}) => {
  const [titulo, armar, nombre] = FICHAS[type];
  const estado = type === 'viaje' ? ` · ${estadoViaje(data)}` : '';
  const documento = await nuevoDocumento(titulo, `${data.codigo || ''}${estado}`);
  const { pdf } = documento;
  let y = await armar(pdf, data, documento.y, extras);

  if (documentos.length) {
    y = seccion(pdf, 'Documentación', y);
    tabla(pdf, ['Documento', 'Número', 'Emisión', 'Vencimiento', 'Estado'],
      documentos.map((d) => [d.tipo_documento, d.codigo_documento || '-', fecha(d.fecha_emision), fecha(d.fecha_vencimiento), vigencia(d.fecha_vencimiento)]), y, {
        didParseCell: (celda) => {
          if (celda.section === 'body' && celda.cell.raw === 'VENCIDO') celda.cell.styles.textColor = [185, 28, 28];
        },
      });
  }
  guardar(pdf, `${titulo}_${nombre(data)}`);
};
