import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { facturacionService } from '../services/FacturacionService';
import { fecha, hoyISO } from './formato';

export const MARGEN = 14;
export const AZUL = [30, 64, 175];
export const GRIS = [107, 114, 128];

// Encabezado común: empresa a la izquierda, documento a la derecha
export async function nuevoDocumento(titulo, subtitulo = '') {
  const pdf = new jsPDF('p', 'mm', 'a4');
  const ancho = pdf.internal.pageSize.getWidth();
  let empresa = null;
  try {
    empresa = (await facturacionService.obtenerEmisor()).data;
  } catch {
    // Sin permiso o sin datos cargados: el documento sale sin los datos de la empresa
  }

  pdf.setFillColor(...AZUL);
  pdf.rect(0, 0, ancho, 3, 'F');
  pdf.setFont('helvetica', 'bold').setFontSize(14).setTextColor(17, 24, 39);
  pdf.text(empresa?.razon_social || 'Blogistica', MARGEN, 17);
  pdf.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRIS);
  if (empresa) pdf.text(pdf.splitTextToSize(empresa.domicilio, 90), MARGEN, 22);

  pdf.setFont('helvetica', 'bold').setFontSize(14).setTextColor(...AZUL);
  pdf.text(titulo, ancho - MARGEN, 17, { align: 'right' });
  pdf.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRIS);
  if (subtitulo) pdf.text(subtitulo, ancho - MARGEN, 22, { align: 'right' });
  pdf.setDrawColor(209, 213, 219).line(MARGEN, 31, ancho - MARGEN, 31);
  return { pdf, y: 40 };
}

export function seccion(pdf, texto, y) {
  if (y > pdf.internal.pageSize.getHeight() - 40) {
    pdf.addPage();
    y = 20;
  }
  pdf.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...AZUL);
  pdf.text(texto, MARGEN, y);
  return y + 3;
}

// Pares etiqueta/valor en dos columnas
export function datos(pdf, pares, y, margenDerecho = MARGEN) {
  const filas = [];
  for (let i = 0; i < pares.length; i += 2) {
    const [a, b] = [pares[i], pares[i + 1] || ['', '']];
    filas.push([a[0], a[1] ?? '-', b[0], b[1] ?? '-'].map((v, j) => (v === '' && j !== 2 && j !== 3 ? '-' : v)));
  }
  autoTable(pdf, {
    startY: y,
    body: filas,
    theme: 'plain',
    margin: { left: MARGEN, right: margenDerecho },
    styles: { fontSize: 10, cellPadding: 1.8, textColor: [17, 24, 39] },
    columnStyles: { 0: { textColor: GRIS, cellWidth: 34 }, 2: { textColor: GRIS, cellWidth: 34 } },
  });
  return pdf.lastAutoTable.finalY + 9;
}

export function tabla(pdf, encabezados, filas, y, extra = {}) {
  autoTable(pdf, {
    startY: y,
    head: [encabezados],
    body: filas,
    margin: { left: MARGEN, right: MARGEN },
    styles: { fontSize: 9, cellPadding: 2.5, textColor: [17, 24, 39] },
    headStyles: { fillColor: AZUL, textColor: 255 },
    alternateRowStyles: { fillColor: [243, 244, 246] },
    ...extra,
  });
  return pdf.lastAutoTable.finalY + 9;
}

export function guardar(pdf, nombre) {
  const paginas = pdf.getNumberOfPages();
  const ancho = pdf.internal.pageSize.getWidth();
  const alto = pdf.internal.pageSize.getHeight();
  for (let i = 1; i <= paginas; i += 1) {
    pdf.setPage(i);
    pdf.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...GRIS);
    pdf.text(`Generado el ${fecha(hoyISO())}`, MARGEN, alto - 8);
    pdf.text(`Página ${i} de ${paginas}`, ancho - MARGEN, alto - 8, { align: 'right' });
  }
  pdf.save(`${nombre.replace(/[^\p{L}\p{N}_-]+/gu, '_')}.pdf`);
}
