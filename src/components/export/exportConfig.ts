/**
 * Configuración oficial de exportación PNG (Hoja 1 y Hoja 2).
 * Resolución fija A4 a 200 DPI equivalente (1654 × 2339 px),
 * independiente del tamaño de pantalla del dispositivo móvil.
 */
export const EXPORT_TEMPLATES_CONFIG = {
  inkColor: '#0f2d5c', // Azul oscuro legible para datos diligenciados
  headerBgColor: '#334155', // Gris pizarra oscuro para encabezados de sección
  subHeaderBgColor: '#e2e8f0', // Gris claro para sub-encabezados
  borderColor: '#1e293b', // Borde firme tipo documento impreso
  lightBorderColor: '#94a3b8', // Líneas internas suaves
  printedTextColor: '#0f172a', // Negro/azulado oscuro para texto impreso
  sheetBgColor: '#ffffff',
  sheetWidthPx: 1654,
  sheetHeightPx: 2339,
  sheet1Filename: 'inventario_andariego_hoja_1.png',
  sheet2Filename: 'inventario_andariego_hoja_2.png',
  fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
} as const;
