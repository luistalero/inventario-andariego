/**
 * Configuración oficial de exportación PNG (Hoja 1 y Hoja 2).
 * Resolución fija A4 a 200 DPI equivalente (1654 × 2339 px),
 * independiente del tamaño de pantalla del dispositivo móvil.
 */
export const EXPORT_TEMPLATES_CONFIG = {
  inkColor: '#2C5953', // Verde oscuro de la paleta oficial para diferenciar datos diligenciados
  headerBgColor: '#1F1B18', // Primario oscuro para encabezados y separadores
  subHeaderBgColor: '#F7E8D0', // Secundario suave cálido para sub-encabezados
  borderColor: '#1C1917', // Borde firme para lectura operativa e impresión
  lightBorderColor: '#C87D24', // Secundario naranja para casillas y detalles sutiles
  printedTextColor: '#1C1917', // Texto principal impreso
  sheetBgColor: '#FFFFFF', // Fondo blanco limpio
  sheetWidthPx: 1654,
  sheetHeightPx: 2339,
  sheet1Filename: 'inventario_andariego_hoja_1.png',
  sheet2Filename: 'inventario_andariego_hoja_2.png',
  fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
} as const;
