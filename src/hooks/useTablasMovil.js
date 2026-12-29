import { useEffect } from 'react';

// Copia el título de cada columna a sus celdas, para mostrar las tablas como tarjetas en celular
export function useTablasMovil() {
  useEffect(() => {
    const etiquetar = () => {
      document.querySelectorAll('table').forEach((tabla) => {
        const titulos = [...tabla.querySelectorAll('thead th')].map((th) => th.textContent.trim());
        tabla.querySelectorAll('tbody tr').forEach((fila) => {
          [...fila.children].forEach((celda, i) => {
            if (celda.colSpan === 1 && titulos[i] && celda.dataset.label !== titulos[i]) celda.dataset.label = titulos[i];
          });
        });
      });
    };
    etiquetar();
    const observador = new MutationObserver(etiquetar);
    observador.observe(document.body, { childList: true, subtree: true });
    return () => observador.disconnect();
  }, []);
}
