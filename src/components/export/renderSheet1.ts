import { INVENTORY_CATEGORIES } from '../../data/inventorySchema';
import type { InventoryRecord } from '../../types/inventory';
import { formatQuantityWithConversion } from '../../utils/densityConversion';
import {
  createSheetCanvas,
  drawFittedText,
  drawRect,
  waitForFontsReady,
} from './canvasPrimitives';
import { EXPORT_TEMPLATES_CONFIG } from './exportConfig';

function formatSheetDate(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  return trimmed;
}

export async function renderSheet1Canvas(
  record: InventoryRecord,
): Promise<HTMLCanvasElement> {
  await waitForFontsReady();

  const { canvas, ctx } = createSheetCanvas();
  const marginX = 52;
  const contentW = EXPORT_TEMPLATES_CONFIG.sheetWidthPx - marginX * 2; // 1550
  let y = 48;

  // 1. ENCABEZADO (2 filas de 54 px)
  const headerRowH = 54;
  // Fila 1: SEDE | valor | FECHA | valor | HORA DE INICIO | valor
  const f1Cols = [
    { w: 120, label: 'SEDE', isInput: false },
    { w: 410, label: record.header.sede, isInput: true },
    { w: 120, label: 'FECHA', isInput: false },
    { w: 230, label: formatSheetDate(record.header.fecha), isInput: true },
    { w: 250, label: 'HORA DE INICIO', isInput: false },
    { w: 420, label: record.header.horaInicio, isInput: true },
  ];

  let x = marginX;
  for (const col of f1Cols) {
    drawRect(
      ctx,
      { x, y, w: col.w, h: headerRowH },
      {
        fill: col.isInput ? '#ffffff' : EXPORT_TEMPLATES_CONFIG.subHeaderBgColor,
        stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
        lineWidth: 1.5,
      },
    );
    drawFittedText(ctx, col.label, { x, y, w: col.w, h: headerRowH }, {
      color: col.isInput
        ? EXPORT_TEMPLATES_CONFIG.inkColor
        : EXPORT_TEMPLATES_CONFIG.printedTextColor,
      baseSize: col.isInput ? 22 : 18,
      weight: 'bold',
      align: 'center',
    });
    x += col.w;
  }

  y += headerRowH;

  // Fila 2: A CARGO DE: | valor | HORA DE CIERRE | valor
  const f2Cols = [
    { w: 220, label: 'A CARGO DE:', isInput: false },
    { w: 660, label: record.header.responsable, isInput: true },
    { w: 250, label: 'HORA DE CIERRE', isInput: false },
    { w: 420, label: record.header.horaCierre, isInput: true },
  ];

  x = marginX;
  for (const col of f2Cols) {
    drawRect(
      ctx,
      { x, y, w: col.w, h: headerRowH },
      {
        fill: col.isInput ? '#ffffff' : EXPORT_TEMPLATES_CONFIG.subHeaderBgColor,
        stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
        lineWidth: 1.5,
      },
    );
    drawFittedText(ctx, col.label, { x, y, w: col.w, h: headerRowH }, {
      color: col.isInput
        ? EXPORT_TEMPLATES_CONFIG.inkColor
        : EXPORT_TEMPLATES_CONFIG.printedTextColor,
      baseSize: col.isInput ? 22 : 18,
      weight: 'bold',
      align: 'center',
    });
    x += col.w;
  }

  y += headerRowH + 18;

  // 2. TABLA PRINCIPAL: PRODUCTO (izq) | separador | CANTIDAD (der)
  const sepW = 36;
  const blockW = (contentW - sepW) / 2; // 757 px cada lado
  const subColW = blockW / 2; // 378.5 px
  const leftBlockX = marginX;
  const sepX = marginX + blockW;
  const rightBlockX = sepX + sepW;

  const mainTitleH = 42;
  drawRect(
    ctx,
    { x: leftBlockX, y, w: blockW, h: mainTitleH },
    {
      fill: EXPORT_TEMPLATES_CONFIG.subHeaderBgColor,
      stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
      lineWidth: 1.5,
    },
  );
  drawFittedText(
    ctx,
    'PRODUCTO',
    { x: leftBlockX, y, w: blockW, h: mainTitleH },
    { baseSize: 20, weight: 'bold' },
  );

  drawRect(
    ctx,
    { x: sepX, y, w: sepW, h: mainTitleH },
    {
      fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
      stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
      lineWidth: 1.5,
    },
  );

  drawRect(
    ctx,
    { x: rightBlockX, y, w: blockW, h: mainTitleH },
    {
      fill: EXPORT_TEMPLATES_CONFIG.subHeaderBgColor,
      stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
      lineWidth: 1.5,
    },
  );
  drawFittedText(
    ctx,
    'CANTIDAD',
    { x: rightBlockX, y, w: blockW, h: mainTitleH },
    { baseSize: 20, weight: 'bold' },
  );

  y += mainTitleH;

  const sectionHeaderH = 32;
  const rowH = 40;

  for (const category of INVENTORY_CATEGORIES) {
    const sheet1Items = category.items.filter((item) => item.sheet === 1);
    if (sheet1Items.length === 0) continue;

    // Encabezados de sección
    drawRect(
      ctx,
      { x: leftBlockX, y, w: blockW, h: sectionHeaderH },
      {
        fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
        stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
        lineWidth: 1.5,
      },
    );
    drawFittedText(
      ctx,
      category.titleLeft,
      { x: leftBlockX, y, w: blockW, h: sectionHeaderH },
      { color: '#ffffff', baseSize: 18, weight: 'bold' },
    );

    drawRect(
      ctx,
      { x: sepX, y, w: sepW, h: sectionHeaderH },
      {
        fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
        stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
        lineWidth: 1.5,
      },
    );

    drawRect(
      ctx,
      { x: rightBlockX, y, w: blockW, h: sectionHeaderH },
      {
        fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
        stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
        lineWidth: 1.5,
      },
    );
    drawFittedText(
      ctx,
      category.titleRight,
      { x: rightBlockX, y, w: blockW, h: sectionHeaderH },
      { color: '#ffffff', baseSize: 18, weight: 'bold' },
    );

    y += sectionHeaderH;

    // Filas de productos (2 por fila)
    for (let i = 0; i < sheet1Items.length; i += 2) {
      const leftItem = sheet1Items[i];
      const rightItem = sheet1Items[i + 1];

      // Celdas de nombres de productos
      drawRect(
        ctx,
        { x: leftBlockX, y, w: subColW, h: rowH },
        { fill: '#ffffff', stroke: EXPORT_TEMPLATES_CONFIG.borderColor, lineWidth: 1.2 },
      );
      drawFittedText(
        ctx,
        leftItem.name,
        { x: leftBlockX, y, w: subColW, h: rowH },
        { baseSize: 18, weight: '600', align: 'center' },
      );

      drawRect(
        ctx,
        { x: leftBlockX + subColW, y, w: subColW, h: rowH },
        { fill: '#ffffff', stroke: EXPORT_TEMPLATES_CONFIG.borderColor, lineWidth: 1.2 },
      );
      if (rightItem) {
        drawFittedText(
          ctx,
          rightItem.name,
          { x: leftBlockX + subColW, y, w: subColW, h: rowH },
          { baseSize: 18, weight: '600', align: 'center' },
        );
      }

      // Separador central
      drawRect(
        ctx,
        { x: sepX, y, w: sepW, h: rowH },
        {
          fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
          stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
          lineWidth: 1.2,
        },
      );

      // Celdas de cantidades
      const leftQty = formatQuantityWithConversion(
        record.quantities[leftItem.id] ?? '',
        record.liquidConversions?.[leftItem.id],
      );
      drawRect(
        ctx,
        { x: rightBlockX, y, w: subColW, h: rowH },
        { fill: '#ffffff', stroke: EXPORT_TEMPLATES_CONFIG.borderColor, lineWidth: 1.2 },
      );
      drawFittedText(
        ctx,
        leftQty,
        { x: rightBlockX, y, w: subColW, h: rowH },
        {
          color: EXPORT_TEMPLATES_CONFIG.inkColor,
          baseSize: 19,
          weight: 'bold',
          align: 'center',
        },
      );

      const rightQty = rightItem
        ? formatQuantityWithConversion(
            record.quantities[rightItem.id] ?? '',
            record.liquidConversions?.[rightItem.id],
          )
        : '';
      drawRect(
        ctx,
        { x: rightBlockX + subColW, y, w: subColW, h: rowH },
        { fill: '#ffffff', stroke: EXPORT_TEMPLATES_CONFIG.borderColor, lineWidth: 1.2 },
      );
      if (rightItem) {
        drawFittedText(
          ctx,
          rightQty,
          { x: rightBlockX + subColW, y, w: subColW, h: rowH },
          {
            color: EXPORT_TEMPLATES_CONFIG.inkColor,
            baseSize: 19,
            weight: 'bold',
            align: 'center',
          },
        );
      }

      y += rowH;
    }
  }

  return canvas;
}
